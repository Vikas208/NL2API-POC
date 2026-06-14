CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Organisations (multi-tenant root)
CREATE TABLE IF NOT EXISTS organisations (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  currency   CHAR(3) DEFAULT 'USD',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Integrations (which sources are connected)
CREATE TABLE IF NOT EXISTS integrations (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         UUID NOT NULL REFERENCES organisations(id),
  source         TEXT NOT NULL,
  status         TEXT DEFAULT 'active',
  last_synced_at TIMESTAMPTZ,
  UNIQUE (org_id, source)
);

-- Invoices (from Xero, MYOB etc.)
CREATE TABLE IF NOT EXISTS invoices (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         UUID NOT NULL REFERENCES organisations(id),
  source         TEXT NOT NULL,
  external_id    TEXT NOT NULL,
  invoice_number TEXT,
  status         TEXT,
  amount         NUMERIC(14,2),
  tax_amount     NUMERIC(14,2),
  currency       CHAR(3),
  contact_name   TEXT,
  contact_email  TEXT,
  issued_at      TIMESTAMPTZ,
  due_at         TIMESTAMPTZ,
  paid_at        TIMESTAMPTZ,
  synced_at      TIMESTAMPTZ DEFAULT now(),
  raw            JSONB,
  UNIQUE (org_id, source, external_id)
);

CREATE INDEX IF NOT EXISTS idx_invoices_org_issued
  ON invoices(org_id, issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_status
  ON invoices(org_id, status);

-- Employees (from Workday, BambooHR etc.)
CREATE TABLE IF NOT EXISTS employees (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          UUID NOT NULL REFERENCES organisations(id),
  source          TEXT NOT NULL,
  external_id     TEXT NOT NULL,
  full_name       TEXT,
  email           TEXT,
  department      TEXT,
  role            TEXT,
  employment_type TEXT,
  status          TEXT,
  start_date      DATE,
  salary          NUMERIC(14,2),
  currency        CHAR(3),
  synced_at       TIMESTAMPTZ DEFAULT now(),
  raw             JSONB,
  UNIQUE (org_id, source, external_id)
);

CREATE INDEX IF NOT EXISTS idx_employees_org_dept
  ON employees(org_id, department);

-- Marketing metrics (from Google Ads, Meta etc.)
CREATE TABLE IF NOT EXISTS marketing_metrics (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id       UUID NOT NULL REFERENCES organisations(id),
  source       TEXT NOT NULL,
  metric_date  DATE NOT NULL,
  channel      TEXT,
  impressions  BIGINT,
  clicks       BIGINT,
  spend        NUMERIC(14,2),
  conversions  INT,
  currency     CHAR(3),
  synced_at    TIMESTAMPTZ DEFAULT now(),
  raw          JSONB,
  UNIQUE (org_id, source, metric_date, channel)
);

CREATE INDEX IF NOT EXISTS idx_marketing_org_date
  ON marketing_metrics(org_id, metric_date DESC);

-- Sync logs (audit trail)
CREATE TABLE IF NOT EXISTS sync_logs (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id         UUID NOT NULL REFERENCES organisations(id),
  source         TEXT NOT NULL,
  entity         TEXT NOT NULL,
  status         TEXT NOT NULL,
  records_synced INT DEFAULT 0,
  records_failed INT DEFAULT 0,
  error_detail   JSONB,
  started_at     TIMESTAMPTZ,
  finished_at    TIMESTAMPTZ DEFAULT now()
);