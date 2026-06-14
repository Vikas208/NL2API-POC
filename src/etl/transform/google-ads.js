function normalizeChannel(campaignType) {
  const map = {
    'SEARCH':  'search',
    'DISPLAY': 'display',
    'SHOPPING':'shopping',
    'VIDEO':   'video',
  };
  return map[campaignType] ?? campaignType.toLowerCase();
}

function transformGoogleAdsReport(raw, orgId) {
  if (!raw.date) throw new Error('Missing date');

  // Google Ads stores cost in micros (millionths of currency unit)
  const spend = raw.cost_micros / 1_000_000;

  return {
    org_id:      orgId,
    source:      'google_ads',
    metric_date: raw.date,
    channel:     normalizeChannel(raw.campaign_type),
    impressions: parseInt(raw.impressions) || 0,
    clicks:      parseInt(raw.clicks) || 0,
    spend:       parseFloat(spend.toFixed(2)),
    conversions: parseInt(raw.conversions) || 0,
    currency:    raw.currency_code ?? 'USD',
    raw:         raw,
  };
}

function transformGoogleAds(data, orgId) {
  const results = [];
  const errors  = [];

  for (const report of data.reports) {
    try {
      results.push(transformGoogleAdsReport(report, orgId));
    } catch (err) {
      errors.push({ date: report.date, error: err.message });
    }
  }

  return { entity: 'marketing_metrics', records: results, errors };
}

export { transformGoogleAds };