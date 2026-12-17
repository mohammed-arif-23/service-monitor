import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { cleanUsage } from './usage.js';

const usage = cleanUsage(JSON.parse(readFileSync(new URL('./data/service-usage.json', import.meta.url))));
const assets = new Map([
  ['/', ['text/html', './public/index.html']],
  ['/styles.css', ['text/css', './public/styles.css']],
  ['/dashboard.js', ['text/javascript', './public/dashboard.js']],
  ['/error-chart.js', ['text/javascript', './public/error-chart.js']],
  ['/usage.js', ['text/javascript', './usage.js']],
]);
const routes = new Map([...assets].map(([route, [type, file]]) => [
  route, [type, readFileSync(new URL(file, import.meta.url))],
]));
routes.set('/api/usage', ['application/json', JSON.stringify(usage)]);

const port = Number(process.env.PORT || 3000);
createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const route = routes.get(path);
  if (!route) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }
  const [type, body] = route;
  res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
  res.end(req.method === 'HEAD' ? undefined : body);
}).listen(port, '127.0.0.1', () => console.log('Service Monitor available at http://localhost:' + port));
