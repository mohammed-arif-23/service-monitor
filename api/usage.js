import dataset from '../data/service-usage.json' with { type: 'json' };
import { cleanUsage } from '../usage.js';

const payload = cleanUsage(dataset);

export default {
  fetch(request) {
    const headers = { 'X-Content-Type-Options': 'nosniff' };
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
    }
    if (request.method === 'HEAD') {
      return new Response(null, { headers: { ...headers, 'Content-Type': 'application/json' } });
    }
    return Response.json(payload, { headers });
  },
};
