import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../../functions/api/genlayer.js';

test('forwards an RPC request without changing method, body, or content type', async () => {
  const original = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, init) => {
    captured = { url, init };
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: 7, result: { status: 'ACCEPTED' } }), {
      status: 200,
      headers: { 'content-type': 'application/json', 'x-genlayer-rpc': 'studionet' },
    });
  };
  try {
    const payload = { jsonrpc: '2.0', id: 7, method: 'gen_getTransactionStatus', params: ['0xabc'] };
    const request = new Request('https://fairprice-terminal.pages.dev/api/genlayer', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-client-trace': 'rpc-regression' },
      body: JSON.stringify(payload),
    });
    const response = await onRequest({ request });
    assert.equal(captured.url, 'https://studio.genlayer.com/api');
    assert.equal(captured.init.method, 'POST');
    assert.equal(captured.init.headers.get('content-type'), 'application/json');
    assert.equal(captured.init.headers.get('x-client-trace'), 'rpc-regression');
    assert.deepEqual(JSON.parse(Buffer.from(captured.init.body).toString()), payload);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-genlayer-rpc'), 'studionet');
    assert.equal((await response.json()).result.status, 'ACCEPTED');
  } finally {
    globalThis.fetch = original;
  }
});

test('returns a stable JSON 502 when the upstream RPC is unavailable', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('offline'); };
  try {
    const request = new Request('https://fairprice-terminal.pages.dev/api/genlayer', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 8, method: 'gen_getTransactionStatus', params: ['0xdef'] }),
    });
    const response = await onRequest({ request });
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'Studionet is temporarily unavailable. Please try again.' });
  } finally {
    globalThis.fetch = original;
  }
});
