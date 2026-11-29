const express = require('express');
const os = require('os');

// 1 to 30 characters, letters and spaces only, must start with a letter
const NAME_PATTERN = /^[A-Za-z][A-Za-z ]{0,29}$/;

function createApp() {
  const app = express();

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/info', (req, res) => {
    res.json({
      service: 'backend',
      version: process.env.APP_VERSION || '1.1.0',
      hostname: os.hostname(),
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.get('/api/greeting', (req, res) => {
    const name = String(req.query.name ?? '').trim();

    if (!NAME_PATTERN.test(name)) {
      return res.status(400).json({
        error: 'invalid_name',
        message: 'Name must be 1-30 letters or spaces and start with a letter.',
      });
    }

    res.json({ message: `Hello, ${name}!`, servedBy: os.hostname() });
  });

  // no route matched
  app.use((req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  // something crashed inside a route
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'internal_error' });
  });

  return app;
}

module.exports = { createApp };
