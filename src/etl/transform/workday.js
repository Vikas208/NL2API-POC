function normalizeEmploymentType(workerType) {
  const map = {
    'Employee':   'full_time',
    'Contractor': 'contractor',
    'Part_Time':  'part_time',
  };
  return map[workerType] ?? 'full_time';
}

function transformWorkdayWorker(raw, orgId) {
  if (!raw.Worker_ID) throw new Error('Missing Worker_ID');

  return {
    org_id:          orgId,
    source:          'workday',
    external_id:     raw.Worker_ID,
    full_name:       raw.Legal_Name ?? null,
    email:           raw.Email_Address ?? null,
    department:      raw.Department ?? null,
    role:            raw.Business_Title ?? null,
    employment_type: normalizeEmploymentType(raw.Worker_Type),
    status:          raw.Active ? 'active' : 'inactive',
    start_date:      raw.Hire_Date ?? null,
    salary:          parseFloat(raw.Annual_Salary) || null,
    currency:        raw.Currency ?? 'USD',
    raw:             raw,
  };
}

function transformWorkday(data, orgId) {
  const results = [];
  const errors  = [];

  for (const worker of data.workers) {
    try {
      results.push(transformWorkdayWorker(worker, orgId));
    } catch (err) {
      errors.push({ id: worker.Worker_ID, error: err.message });
    }
  }

  return { entity: 'employees', records: results, errors };
}

export { transformWorkday };