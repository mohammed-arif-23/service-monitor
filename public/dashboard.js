import { compareWeeks, totals } from '/usage.js';
import { mountErrorChart } from '/error-chart.js';

const get = id => document.getElementById(id);
const number = new Intl.NumberFormat('en-US');
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const dateLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const percentage = rate => rate == null ? '—' : (rate * 100).toFixed(2) + '%';
const deltaLabel = delta => (delta > 0 ? '+' : '') + (delta * 100).toFixed(2) + ' pp';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderMetrics(summary) {
  const cards = [
    ['Failed requests', number.format(summary.errors), 'Of ' + number.format(summary.requests) + ' requests'],
    ['Error rate', percentage(summary.rate), 'Failed requests ÷ total requests'],
    ['Reported spend', summary.costRows ? dollars.format(summary.costCents / 100) : '—',
      'Valid costs on ' + number.format(summary.costRows) + ' records'],
  ];
  get('metrics').replaceChildren(...cards.map(([label, value, caption]) => {
    const card = element('article', null, 'metric');
    card.append(element('h2', label), element('strong', value), element('p', caption));
    return card;
  }));
}

function renderTable(groups, expectedDays) {
  const rows = groups.map(group => {
    const row = element('tr');
    const label = element('th', group.service);
    label.scope = 'row';
    label.append(element('span', group.region, 'region'));
    const delta = group.week?.delta;
    row.append(label, element('td', number.format(group.requests)),
      element('td', number.format(group.errors)), element('td', percentage(group.rate)),
      element('td', delta == null ? '—' : deltaLabel(delta), delta > 0 ? 'up' : delta < 0 ? 'down' : ''),
      element('td', group.costRows ? dollars.format(group.costCents / 100) : '—'),
      element('td', group.days + ' / ' + expectedDays));
    return row;
  });
  if (!rows.length) {
    const row = element('tr');
    const cell = element('td', 'No service data matches these filters.');
    cell.colSpan = 7;
    row.append(cell);
    rows.push(row);
  }
  get('services').replaceChildren(...rows);
}

async function start() {
  const response = await fetch('/api/usage');
  if (!response.ok) throw new Error('Usage API returned ' + response.status);
  const { rows, issues } = await response.json();
  const days = [...new Set(rows.map(row => row.date))].sort();
  const first = days[0];
  const last = days.at(-1);
  const services = [...new Set(rows.map(row => row.service))].sort();
  const from = get('from');
  const to = get('to');
  const service = get('service');
  const search = get('search');
  for (const field of [from, to]) {
    field.min = first;
    field.max = last;
  }
  for (const name of services) service.add(new Option(name, name));
  get('snapshot').textContent = 'Data through ' + dateLabel.format(new Date(last));
  get('quality-text').textContent = [
    issues.duplicates + ' duplicate removed.',
    issues.conflicts + ' conflicting case variant discarded in favor of the canonical service spelling.',
    issues.excludedCosts + ' negative cost excluded from reported spend.',
    issues.missingLatency + ' missing latency values kept as null.',
    'Missing service days remain gaps. Weekly comparisons require seven reported days in each window.',
  ].join(' ');

  const renderErrorChart = mountErrorChart(get('error-chart'));

  function render() {
    const valid = from.validity.valid && to.validity.valid && from.value <= to.value;
    get('metrics').hidden = !valid;
    get('insight').hidden = !valid;
    get('trend-title').closest('section').hidden = !valid;
    get('breakdown').closest('section').hidden = !valid;
    if (!valid) {
      get('filter-status').textContent = 'Choose an ordered date range within the dataset.';
      return;
    }
    const query = search.value.trim().toLowerCase();
    const selected = rows.filter(row => row.date >= from.value && row.date <= to.value &&
      (!service.value || row.service === service.value) &&
      (row.service.includes(query) || row.region.includes(query)));
    const dayCount = (Date.parse(to.value) - Date.parse(from.value)) / 86400000 + 1;
    const grouped = Map.groupBy(selected, row => row.service);
    const groups = [...grouped].map(([name, records]) => ({
      service: name,
      region: [...new Set(records.map(row => row.region))].join(', '),
      days: new Set(records.map(row => row.date)).size,
      ...totals(records),
      week: compareWeeks(records, to.value),
    })).sort((a, b) => b.errors - a.errors || a.service.localeCompare(b.service));
    const largestRise = groups.filter(group => group.week?.delta >= 0.001)
      .sort((a, b) => b.week.delta - a.week.delta)[0];
    get('filter-status').textContent = groups.length + ' of ' + services.length + ' services · ' + dayCount + ' calendar days';
    get('insight-text').textContent = largestRise
      ? 'Review ' + largestRise.service + '. Its error rate rose from ' + percentage(largestRise.week.baseline) +
        ' to ' + percentage(largestRise.week.current) + ' (' + deltaLabel(largestRise.week.delta) +
        ') over the latest seven days versus the prior seven.'
      : groups.some(group => group.week)
        ? 'No comparable service rose by 0.10 percentage points or more across the latest two seven-day windows.'
        : 'Select at least 14 days with complete reporting for a weekly comparison.';
    renderErrorChart(selected, from.value, to.value);
    renderMetrics(totals(selected));
    renderTable(groups, dayCount);
  }

  function reset() {
    from.value = first;
    to.value = last;
    service.value = '';
    search.value = '';
    render();
  }
  get('filters').addEventListener('submit', event => event.preventDefault());
  get('filters').addEventListener('input', render);
  get('reset').addEventListener('click', reset);
  reset();
  get('status').hidden = true;
  get('report').hidden = false;
}

start().catch(error => {
  console.error(error);
  get('status').textContent = 'Usage data could not be loaded. Refresh to try again.';
});
