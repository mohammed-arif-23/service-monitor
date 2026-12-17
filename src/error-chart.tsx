import { createRoot } from 'react-dom/client';
import { EChartsAreaChart, type ChartConfig } from '@/registry/charts/echarts-area-chart';
import { dayOffset, totals } from '../usage.js';

type UsageRow = { date: string; requests: number; errors: number; cost_usd: number | null };

const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const config = {
  rate: { label: 'Error rate (%)', colors: { light: ['#5eead4'], dark: ['#5eead4'] } },
} satisfies ChartConfig;

export function mountErrorChart(container: HTMLElement) {
  const root = createRoot(container);
  const accessibleSummary = document.getElementById("trend-summary");

  return (rows: UsageRow[], from: string, through: string) => {
    const grouped = Map.groupBy(rows, row => row.date);
    const data = [];
    for (let date = from; date <= through; date = dayOffset(date, 1)) {
      const rate = totals(grouped.get(date) ?? []).rate;
      data.push({ date: dateFormat.format(new Date(date)), rate: rate === null ? null : Number((rate * 100).toFixed(3)) });
    }
    const observed = data.filter(point => point.rate !== null);
    if (!observed.length) {
      accessibleSummary.textContent = '';
      root.render(<p className="chart-empty">No daily error rates for these filters.</p>);
      return;
    }
    const peak = observed.reduce((highest, point) => point.rate > highest.rate ? point : highest);
    accessibleSummary.textContent = 'Peak ' + peak.rate.toFixed(2) + '% on ' + peak.date;
    root.render(
      <EChartsAreaChart data={data} config={config} className="error-chart" animation={false}>
        <EChartsAreaChart.Grid />
        <EChartsAreaChart.XAxis dataKey="date" hideDots />
        <EChartsAreaChart.YAxis tickFormatter={(value) => value + '%'} hideDots />
        <EChartsAreaChart.Tooltip />
        <EChartsAreaChart.Area dataKey="rate" variant="gradient" strokeWidth={2}>
          <EChartsAreaChart.Dot variant="default" />
          <EChartsAreaChart.ActiveDot variant="default" />
        </EChartsAreaChart.Area>
      </EChartsAreaChart>,
    );
  };
}
