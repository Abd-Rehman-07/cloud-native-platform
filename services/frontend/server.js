const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 3000;
const BACKEND_URL = process.env.BACKEND_URL || 'http://127.0.0.1:5000';

const server = createApp({ backendUrl: BACKEND_URL }).listen(PORT, '0.0.0.0', () => {
  console.log(`frontend listening on ${PORT}, backend at ${BACKEND_URL}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
