import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanUsage, compareWeeks, dayOffset, totals } from '../usage.js';

test('deduplicates and prefers canonical rows without turning unknown cost into zero', () => {
  const canonical = { date: '2026-10-19', service: 'payments-api', region: 'a',
    requests: 100, errors: 2, p95_ms: null, cost_usd: -1 };
  const variant = { ...canonical, service: 'Payments-API', requests: 1000 };
  const { rows, issues } = cleanUsage([variant, canonical, { ...canonical }]);
  assert.deepEqual(rows, [{ ...canonical, cost_usd: null }]);
  assert.deepEqual(issues, { duplicates: 1, conflicts: 1, missingLatency: 1, excludedCosts: 1 });
  assert.equal(totals(rows).costRows, 0);
});

test('weekly comparisons weight by traffic and require both seven-day windows', () => {
  const rows = Array.from({ length: 14 }, (_, i) => ({
    date: dayOffset('2026-10-01', i),
    requests: i === 13 ? 400 : 100,
    errors: i === 13 ? 14 : 1,
    cost_usd: 1.01,
  }));
  assert.equal(totals(rows).costCents, 1414);
  const trend = compareWeeks(rows, '2026-10-14');
  assert.equal(trend.baseline, 0.01);
  assert.equal(trend.current, 0.02);
  assert.equal(compareWeeks(rows.slice(1), '2026-10-14'), null);
});
