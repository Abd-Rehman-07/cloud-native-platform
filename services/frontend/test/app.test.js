const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { createApp } = require('../app');

const servers = [];

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      servers.push(server);
      resolve(`http://127.0.0.1:${server.address().port}`);
    });
  });
}

let frontendUrl;     // frontend connected to a pretend backend
let deadFrontendUrl; // frontend pointing at a port where nothing listens

before(async () => {
  // a tiny fake backend, so we can test the frontend on its own
  const fakeBackend = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ message: 'Hello, Abdul!', servedBy: 'fake-backend' }));
  });
  const backendUrl = await listen(fakeBackend);

  frontendUrl = await listen(http.createServer(createApp({ backendUrl })));
  deadFrontendUrl = await listen(
    http.createServer(createApp({ backendUrl: 'http://127.0.0.1:1' }))
  );
});

after(() => {
  for (const server of servers) {
    server.close();
    server.closeAllConnections();
  }
});

test('GET /health returns ok', async () => {
  const res = await fetch(`${frontendUrl}/health`);
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), { status: 'ok' });
});

test('GET / serves the web page', async () => {
  const res = await fetch(`${frontendUrl}/`);
  assert.strictEqual(res.status, 200);
  assert.match(await res.text(), /Cloud-Native Platform/);
});

test('GET /api/greeting passes the backend answer through', async () => {
  const res = await fetch(`${frontendUrl}/api/greeting?name=Abdul`);
  assert.strictEqual(res.status, 200);
  assert.strictEqual((await res.json()).message, 'Hello, Abdul!');
});

test('GET /api/greeting returns 502 when the backend is down', async () => {
  const res = await fetch(`${deadFrontendUrl}/api/greeting?name=Abdul`);
  assert.strictEqual(res.status, 502);
  assert.strictEqual((await res.json()).error, 'backend_unavailable');
});
