const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../app');

let server;
let base;

before(async () => {
  // port 0 = "pick any free port", so tests never clash with a running app
  await new Promise((resolve) => {
    server = createApp().listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  server.closeAllConnections();
});

test('GET /health returns ok', async () => {
  const res = await fetch(`${base}/health`);
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), { status: 'ok' });
});

test('GET /info identifies the backend', async () => {
  const res = await fetch(`${base}/info`);
  const body = await res.json();
  assert.strictEqual(body.service, 'backend');
});

test('GET /api/greeting greets a valid name', async () => {
  const res = await fetch(`${base}/api/greeting?name=Abdul`);
  assert.strictEqual(res.status, 200);
  assert.strictEqual((await res.json()).message, 'Hello, Abdul!');
});

test('GET /api/greeting rejects an invalid name with 400', async () => {
  const res = await fetch(`${base}/api/greeting?name=${encodeURIComponent('<script>')}`);
  assert.strictEqual(res.status, 400);
  assert.strictEqual((await res.json()).error, 'invalid_name');
});

test('unknown routes return 404 JSON', async () => {
  const res = await fetch(`${base}/nope`);
  assert.strictEqual(res.status, 404);
});
