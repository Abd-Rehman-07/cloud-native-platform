const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 5000;

const server = createApp().listen(PORT, '0.0.0.0', () => {
  console.log(`backend listening on ${PORT}`);
});

// Docker and Kubernetes send SIGTERM when they want the container to stop.
// Finish current requests, then exit cleanly.
function shutdown() {
  server.close(() => process.exit(0));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
