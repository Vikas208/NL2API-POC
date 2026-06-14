import db from '../db/client.js';
import { load } from './load.js';
import { transformXero } from './transform/xero.js';
import { transformWorkday } from './transform/workday.js';
import { transformGoogleAds } from './transform/google-ads.js';

import xeroData from '../../mock-data/xero.json' with { type: 'json' };
import workdayData from '../../mock-data/workday.json' with { type: 'json' };
import googleAdsData from '../../mock-data/google-ads.json' with { type: 'json' };

const SOURCES = [
  {
    name:      'xero',
    data:      xeroData,
    transform: transformXero,
  },
  {
    name:      'workday',
    data:      workdayData,
    transform: transformWorkday,
  },
  {
    name:      'google_ads',
    data:      googleAdsData,
    transform: transformGoogleAds,
  },
];

async function getOrCreateOrg(name) {
  // Check if demo org already exists
  const existing = await db.query(
    `SELECT id FROM organisations WHERE name = $1`, [name]
  );
  if (existing.rows.length > 0) return existing.rows[0].id;

  // Create it
  const result = await db.query(
    `INSERT INTO organisations (name, currency) VALUES ($1, 'USD') RETURNING id`,
    [name]
  );
  return result.rows[0].id;
}

async function runETL() {
  console.log('\n=============================');
  console.log('  BI Platform ETL Pipeline');
  console.log('=============================\n');

  const orgId = await getOrCreateOrg('Demo Company');
  console.log(`Organisation ID: ${orgId}\n`);

  for (const source of SOURCES) {
    console.log(`--- Processing: ${source.name} ---`);

    // Transform
    const { entity, records, errors } = source.transform(source.data, orgId);

    console.log(`  Transformed : ${records.length} records`);
    if (errors.length > 0) {
      console.warn(`  Skipped     : ${errors.length} records with errors`);
      errors.forEach(e => console.warn(`    ✗ ${e.id || e.date}: ${e.error}`));
    }

    // Load
    const { loaded } = await load(orgId, source.name, entity, records);
    console.log(`  Loaded      : ${loaded} records into [${entity}]\n`);
  }

  console.log('ETL complete. Verifying counts:\n');

  // Verification queries
  const counts = await Promise.all([
    db.query(`SELECT COUNT(*) FROM invoices   WHERE org_id = $1`, [orgId]),
    db.query(`SELECT COUNT(*) FROM employees  WHERE org_id = $1`, [orgId]),
    db.query(`SELECT COUNT(*) FROM marketing_metrics WHERE org_id = $1`, [orgId]),
  ]);

  console.log(`  invoices          : ${counts[0].rows[0].count}`);
  console.log(`  employees         : ${counts[1].rows[0].count}`);
  console.log(`  marketing_metrics : ${counts[2].rows[0].count}`);

  // Sample business query
  console.log('\nSample query — revenue by status:\n');
  const revenue = await db.query(`
    SELECT
      status,
      COUNT(*)        AS invoice_count,
      SUM(amount)     AS total_amount,
      currency
    FROM invoices
    WHERE org_id = $1
    GROUP BY status, currency
    ORDER BY total_amount DESC
  `, [orgId]);

  revenue.rows.forEach(row => {
    console.log(`  ${row.status.padEnd(10)} | ${row.invoice_count} invoices | $${parseFloat(row.total_amount).toLocaleString()} ${row.currency}`);
  });

  await db.end();
}

runETL().catch(err => {
  console.error('ETL failed:', err);
  process.exit(1);
});