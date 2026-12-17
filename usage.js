export function cleanUsage(raw) {
  const byKey = new Map();
  const issues = { duplicates: 0, conflicts: 0, missingLatency: 0, excludedCosts: 0 };
  for (const row of raw) {
    const service = row.service.trim().toLowerCase();
    const normalized = { ...row, service };
    const key = JSON.stringify([row.date, service, row.region]);
    const canonical = row.service === service;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { row: normalized, canonical });
      continue;
    }
    const fields = ['requests', 'errors', 'p95_ms', 'cost_usd'];
    if (fields.every(field => normalized[field] === existing.row[field])) {
      issues.duplicates++;
    } else {
      issues.conflicts++;
    }
    if (canonical && !existing.canonical) byKey.set(key, { row: normalized, canonical });
  }
  const rows = [...byKey.values()].map(({row}) => {
    if (row.p95_ms == null) issues.missingLatency++;
    if (row.cost_usd < 0) {
      issues.excludedCosts++;
      return { ...row, cost_usd: null };
    }
    return row;
  });
  return { rows, issues };
}

export function dayOffset(day, offset) {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function totals(rows) {
  const result = { requests: 0, errors: 0, costCents: 0, costRows: 0 };
  for (const row of rows) {
    result.requests += row.requests;
    result.errors += row.errors;
    if (row.cost_usd != null) {
      result.costCents += Math.round(row.cost_usd * 100);
      result.costRows++;
    }
  }
  return { ...result, rate: result.requests ? result.errors / result.requests : null };
}

export function compareWeeks(rows, end) {
  const recentStart = dayOffset(end, -6);
  const previousStart = dayOffset(end, -13);
  const recent = rows.filter(row => row.date >= recentStart && row.date <= end);
  const previous = rows.filter(row => row.date >= previousStart && row.date < recentStart);
  if ([recent, previous].some(week => new Set(week.map(row => row.date)).size < 7)) return null;
  const current = totals(recent).rate;
  const baseline = totals(previous).rate;
  return current == null || baseline == null ? null : { current, baseline, delta: current - baseline };
}
