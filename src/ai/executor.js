import db from '../db/client.js';

// ── Revenue ──────────────────────────────────────────────────────────────────

async function queryRevenue(orgId, { start_date, end_date, status = 'paid', group_by = 'none' }) {
  let groupCol = '';
  let groupClause = '';

  if (group_by === 'status') {
    groupCol    = ', status';
    groupClause = 'GROUP BY status, currency';
  } else if (group_by === 'contact_name') {
    groupCol    = ', contact_name';
    groupClause = 'GROUP BY contact_name, currency';
  } else if (group_by === 'month') {
    groupCol    = ", DATE_TRUNC('month', issued_at) AS month";
    groupClause = "GROUP BY DATE_TRUNC('month', issued_at), currency";
  } else {
    groupClause = 'GROUP BY currency';
  }

  const statusFilter = status === 'all' ? '' : `AND status = '${status}'`;

  const result = await db.query(`
    SELECT
      COUNT(*)    AS invoice_count,
      SUM(amount) AS total_amount,
      currency
      ${groupCol}
    FROM invoices
    WHERE org_id    = $1
      AND issued_at >= $2
      AND issued_at <= $3
      ${statusFilter}
    ${groupClause}
    ORDER BY total_amount DESC NULLS LAST
  `, [orgId, start_date, end_date]);
  
  return {
    data:   result.rows,
    period: `${start_date} to ${end_date}`,
    filter: status === 'all' ? 'all invoices' : `${status} invoices only`,
  };
}

// ── Employees ─────────────────────────────────────────────────────────────────

async function queryEmployees(orgId, { status = 'active', group_by = 'none', department }) {
  let groupCol    = '';
  let groupClause = '';

  if (group_by === 'department') {
    groupCol    = ', department';
    groupClause = 'GROUP BY department';
  } else if (group_by === 'employment_type') {
    groupCol    = ', employment_type';
    groupClause = 'GROUP BY employment_type';
  } else if (group_by === 'status') {
    groupCol    = ', status';
    groupClause = 'GROUP BY status';
  } else {
    groupClause = '';
  }

  const statusFilter = status === 'all' ? '' : `AND status = '${status}'`;
  const deptFilter   = department ? `AND department = '${department}'` : '';

  if (group_by === 'none') {
    // Return individual records when no grouping
    const result = await db.query(`
      SELECT full_name, email, department, role, employment_type, status, start_date
      FROM employees
      WHERE org_id = $1
        ${statusFilter}
        ${deptFilter}
      ORDER BY department, full_name
    `, [orgId]);
    return { data: result.rows, filter: status };
  }

  const result = await db.query(`
    SELECT
      COUNT(*)        AS headcount,
      AVG(salary)     AS avg_salary,
      currency
      ${groupCol}
    FROM employees
    WHERE org_id = $1
      ${statusFilter}
      ${deptFilter}
    ${groupClause}
    ORDER BY headcount DESC
  `, [orgId]);

  return { data: result.rows, filter: status };
}

// ── Marketing ─────────────────────────────────────────────────────────────────

async function queryMarketing(orgId, { start_date, end_date, channel = 'all', group_by = 'channel' }) {
  let groupCol    = '';
  let groupClause = '';

  if (group_by === 'channel') {
    groupCol    = ', channel';
    groupClause = 'GROUP BY channel, currency';
  } else if (group_by === 'month') {
    groupCol    = ", DATE_TRUNC('month', metric_date) AS month";
    groupClause = "GROUP BY DATE_TRUNC('month', metric_date), currency";
  } else {
    groupClause = 'GROUP BY currency';
  }

  const channelFilter = channel === 'all' ? '' : `AND channel = '${channel}'`;

  const result = await db.query(`
    SELECT
      SUM(impressions)  AS total_impressions,
      SUM(clicks)       AS total_clicks,
      SUM(spend)        AS total_spend,
      SUM(conversions)  AS total_conversions,
      ROUND(
        SUM(spend) / NULLIF(SUM(clicks), 0), 2
      )                 AS cost_per_click,
      ROUND(
        SUM(spend) / NULLIF(SUM(conversions), 0), 2
      )                 AS cost_per_conversion,
      currency
      ${groupCol}
    FROM marketing_metrics
    WHERE org_id      = $1
      AND metric_date >= $2
      AND metric_date <= $3
      ${channelFilter}
    ${groupClause}
    ORDER BY total_spend DESC NULLS LAST
  `, [orgId, start_date, end_date]);

  return {
    data:   result.rows,
    period: `${start_date} to ${end_date}`,
  };
}

// ── Custom SQL ────────────────────────────────────────────────────────────────

function validateSQL(orgId, sql) {
  const upper = sql.toUpperCase().trim();

  const forbidden = ['INSERT', 'UPDATE', 'DELETE', 'DROP',
                     'TRUNCATE', 'ALTER', 'CREATE', 'GRANT'];
  for (const keyword of forbidden) {
    if (upper.includes(keyword)) {
      throw new Error(`Forbidden SQL keyword detected: ${keyword}`);
    }
  }

  if (!upper.startsWith('SELECT') && !upper.startsWith('WITH')) {
    throw new Error('Only SELECT queries are allowed');
  }

  // Prevent multiple statements
  const statements = sql.split(';').filter(s => s.trim());
  if (statements.length > 1) {
    throw new Error('Multiple statements not allowed');
  }
}

async function querySQL(orgId, { sql, explanation }) {
  console.log(`[SQL] ${explanation}`);
  console.log(`[SQL] ${sql}`);

  validateSQL(orgId, sql);

  // Hard row limit regardless of what the model wrote
  const safeSql = `SELECT * FROM (${sql}) AS _result LIMIT 200`;

  try {
    const result = await db.query(safeSql);
    return {
      data:        result.rows,
      row_count:   result.rowCount,
      explanation,
      truncated:   result.rowCount === 200,
    };
  } catch (err) {
    return {
      error:       err.message,
      sql,
      explanation,
    };
  }
}

// ── Dispatcher ────────────────────────────────────────────────────────────────

async function executeTool(orgId, toolName, toolArgs) {
  console.log(`[Tool] ${toolName}`, JSON.stringify(toolArgs, null, 2));

  switch (toolName) {
    case 'query_revenue':
      return await queryRevenue(orgId, toolArgs);
    case 'query_employees':
      return await queryEmployees(orgId, toolArgs);
    case 'query_marketing':
      return await queryMarketing(orgId, toolArgs);
    case 'query_sql':
      return await querySQL(orgId, toolArgs);
    default:
      return { error: `Unknown tool: ${toolName}` };
  }
}

export { executeTool };