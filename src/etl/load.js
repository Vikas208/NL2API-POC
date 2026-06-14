import db from '../db/client.js';

async function loadInvoices(records) {
  let loaded = 0;

  for (const r of records) {
    await db.query(`
      INSERT INTO invoices
        (org_id, source, external_id, invoice_number, status,
         amount, tax_amount, currency, contact_name, contact_email,
         issued_at, due_at, paid_at, raw)
      VALUES
        ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
      ON CONFLICT (org_id, source, external_id)
      DO UPDATE SET
        status        = EXCLUDED.status,
        amount        = EXCLUDED.amount,
        tax_amount    = EXCLUDED.tax_amount,
        contact_name  = EXCLUDED.contact_name,
        paid_at       = EXCLUDED.paid_at,
        synced_at     = now()
    `, [
      r.org_id, r.source, r.external_id, r.invoice_number,
      r.status, r.amount, r.tax_amount, r.currency,
      r.contact_name, r.contact_email,
      r.issued_at, r.due_at, r.paid_at,
      JSON.stringify(r.raw),
    ]);
    loaded++;
  }

  return loaded;
}

async function loadEmployees(records) {
  let loaded = 0;

  for (const r of records) {
    await db.query(`
      INSERT INTO employees
        (org_id, source, external_id, full_name, email,
         department, role, employment_type, status,
         start_date, salary, currency, raw)
      VALUES
        ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      ON CONFLICT (org_id, source, external_id)
      DO UPDATE SET
        full_name       = EXCLUDED.full_name,
        department      = EXCLUDED.department,
        role            = EXCLUDED.role,
        status          = EXCLUDED.status,
        salary          = EXCLUDED.salary,
        synced_at       = now()
    `, [
      r.org_id, r.source, r.external_id, r.full_name,
      r.email, r.department, r.role, r.employment_type,
      r.status, r.start_date, r.salary, r.currency,
      JSON.stringify(r.raw),
    ]);
    loaded++;
  }

  return loaded;
}

async function loadMarketingMetrics(records) {
  let loaded = 0;

  for (const r of records) {
    await db.query(`
      INSERT INTO marketing_metrics
        (org_id, source, metric_date, channel,
         impressions, clicks, spend, conversions, currency, raw)
      VALUES
        ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      ON CONFLICT (org_id, source, metric_date, channel)
      DO UPDATE SET
        impressions = EXCLUDED.impressions,
        clicks      = EXCLUDED.clicks,
        spend       = EXCLUDED.spend,
        conversions = EXCLUDED.conversions,
        synced_at   = now()
    `, [
      r.org_id, r.source, r.metric_date, r.channel,
      r.impressions, r.clicks, r.spend,
      r.conversions, r.currency,
      JSON.stringify(r.raw),
    ]);
    loaded++;
  }

  return loaded;
}

async function writeSyncLog(orgId, source, entity, status, synced, failed, error) {
  await db.query(`
    INSERT INTO sync_logs
      (org_id, source, entity, status, records_synced,
       records_failed, error_detail, started_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7, now())
  `, [
    orgId, source, entity, status,
    synced, failed,
    error ? JSON.stringify(error) : null,
  ]);
}

const loaders = {
  invoices:          loadInvoices,
  employees:         loadEmployees,
  marketing_metrics: loadMarketingMetrics,
};

async function load(orgId, source, entity, records) {
  const loader = loaders[entity];
  if (!loader) throw new Error(`No loader for entity: ${entity}`);

  try {
    const loaded = await loader(records);
    await writeSyncLog(orgId, source, entity, 'success', loaded, 0, null);
    return { loaded, failed: 0 };
  } catch (err) {
    await writeSyncLog(orgId, source, entity, 'failed', 0, records.length, { message: err.message });
    throw err;
  }
}

export { load };