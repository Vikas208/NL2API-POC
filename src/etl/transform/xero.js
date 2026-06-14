function normalizeStatus(xeroStatus) {
  const map = {
    'PAID':       'paid',
    'AUTHORISED': 'approved',
    'DRAFT':      'draft',
    'VOIDED':     'void',
    'DELETED':    'void',
  };
  return map[xeroStatus] ?? 'unknown';
}

function transformXeroInvoice(raw, orgId) {
  if (!raw.InvoiceID) throw new Error('Missing InvoiceID');

  const amount = parseFloat(raw.AmountPaid) || parseFloat(raw.SubTotal) || 0;
  const taxAmount = parseFloat(raw.TotalTax) || 0;

  return {
    org_id:         orgId,
    source:         'xero',
    external_id:    raw.InvoiceID,
    invoice_number: raw.InvoiceNumber ?? null,
    status:         normalizeStatus(raw.Status),
    amount:         amount,
    tax_amount:     taxAmount,
    currency:       raw.CurrencyCode ?? 'USD',
    contact_name:   raw.Contact?.Name ?? null,
    contact_email:  raw.Contact?.EmailAddress ?? null,
    issued_at:      raw.DateString ? new Date(raw.DateString) : null,
    due_at:         raw.DueDateString ? new Date(raw.DueDateString) : null,
    paid_at:        raw.FullyPaidOnDate ? new Date(raw.FullyPaidOnDate) : null,
    raw:            raw,
  };
}

function transformXero(data, orgId) {
  const results = [];
  const errors  = [];

  for (const invoice of data.invoices) {
    try {
      results.push(transformXeroInvoice(invoice, orgId));
    } catch (err) {
      errors.push({ id: invoice.InvoiceID, error: err.message });
    }
  }

  return { entity: 'invoices', records: results, errors };
}

export { transformXero };