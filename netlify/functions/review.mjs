// Online storage for the component review (docs/review.html).
// GET  -> { data: {key: {verdict, comment, at}}, idx }
// POST -> same shape, merged per item by timestamp, returns merged.
import { getStore } from '@netlify/blobs';

const KEY = 'enganim-review-7f3a';
const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,X-Review-Key',
};

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response('', { headers });
  if (req.headers.get('x-review-key') !== KEY)
    return new Response(JSON.stringify({ error: 'bad key' }), { status: 403, headers });
  const store = getStore({ name: 'enganim-review', consistency: 'strong' });
  const current = (await store.get('state', { type: 'json' })) || { data: {}, idx: 0 };
  if (req.method === 'GET')
    return new Response(JSON.stringify(current), { headers });
  if (req.method === 'POST') {
    const incoming = await req.json();
    for (const [k, v] of Object.entries(incoming.data || {})) {
      const old = current.data[k];
      if (!old || (v.at || 0) >= (old.at || 0)) current.data[k] = v;
    }
    for (const k of incoming.delete || []) delete current.data[k];
    if (typeof incoming.idx === 'number') current.idx = incoming.idx;
    current.updated = new Date().toISOString();
    await store.setJSON('state', current);
    return new Response(JSON.stringify(current), { headers });
  }
  return new Response(JSON.stringify({ error: 'method' }), { status: 405, headers });
};
