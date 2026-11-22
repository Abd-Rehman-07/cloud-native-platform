const express = require('express');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 5000;

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/info', (req, res) => {
  res.json({
    service: 'backend',
    version: process.env.APP_VERSION || '1.0.0',
    hostname: os.hostname(),
    uptimeSeconds: Math.round(process.uptime()),
  });
});

app.listen(PORT, '0.0.0.0', () => console.log(`backend listening on ${PORT}`));
