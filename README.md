# Service Monitor

A morning triage dashboard for 30 days of service usage. It uses a small Node HTTP API and a browser UI with an EvilCharts trend powered by Apache ECharts.

[Open the dashboard](https://service-monitor-xi.vercel.app/)

## Data flow

```mermaid
flowchart LR
    A["Bundled usage snapshot"] --> B["Normalize and deduplicate"]
    B --> C["GET /api/usage"]
    C --> D["Filter in the browser"]
    D --> E["Metrics and service breakdown"]
    D --> F["ECharts trend and error watch"]
```

## Run

With Node.js 22 or newer, install dependencies and start the app:

```sh
npm ci && npm start
```

Open [http://localhost:3000](http://localhost:3000). Run `npm test` for the data-handling tests. The server reads the bundled hiring dataset at startup. `GET /api/usage` returns the cleaned records and data quality counts. The page filters this small snapshot locally.

## What to look at

- **Failed requests** shows the absolute volume of failures. The breakdown ranks services by that count.
- **Error rate** divides total failures by total requests, so high- and low-traffic days contribute in proportion to their traffic.
- **Reported spend** sums known costs in integer cents. The card includes how many records contributed.
- **Error rate watch** flags the biggest increase of at least 0.10 percentage points. It compares the final seven days of the selected range with the seven before them, and requires both windows to have a record every day for that service. This is a triage heuristic.

Service, inclusive dates, and service or region search filter the numbers, table, trend, and watch together. The daily chart uses traffic-weighted error rates and leaves gaps when there are no requests to compute a rate.

## Data decisions

- Normalize service names with whitespace trimming and lowercase. Use date, normalized service, and region as the record key.
- Drop the exact payments duplicate on October 12. On October 19, retain the canonical `payments-api` row and discard the conflicting `Payments-API` row. The case variant resembles gateway traffic, but its intended service is unverified. October 19 therefore remains a gap for `web-gateway`.
- Exclude the negative October 9 search cost from spend because the snapshot gives no credit or adjustment context. Keep the row's request and error counts.
- Preserve the two missing latency values as null. The dashboard makes no aggregate latency claim from daily p95s.
- Report days with observations in the breakdown. The source has 241 rows and the API returns 239.

Source: [service-usage.json](https://hiring.id8devhub.com/datasets/service-usage.json).

The area chart and shared modules come from the [EvilCharts registry](https://evilcharts.com/r/echarts-area-chart.json). The upstream MIT license is included under `src/registry`.

## What I'd change next

Add a producer-supplied record ID and revision timestamp so conflicting records can be resolved from provenance. Until then, this dashboard uses canonical spelling as its tie-breaker.
