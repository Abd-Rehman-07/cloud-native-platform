const express = require('express');
const os = require('os');
const path = require('path');

function createApp({ backendUrl }) {
  const app = express();

  // serve the web page files from the "public" folder
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/info', (req, res) => {
    res.json({
      service: 'frontend',
      version: process.env.APP_VERSION || '1.1.0',
      hostname: os.hostname(),
    });
  });

  // ask the backend something and pass its answer back to the browser
  async function callBackend(pathAndQuery, res) {
    try {
      const response = await fetch(`${backendUrl}${pathAndQuery}`, {
        signal: AbortSignal.timeout(3000), // give up after 3 seconds
      });
      const body = await response.json();
      return res.status(response.status).json(body);
    } catch (err) {
      console.error('backend call failed:', err.message);
      return res.status(502).json({
        error: 'backend_unavailable',
        message: 'The backend service could not be reached.',
      });
    }
  }

  app.get('/api/backend-info', (req, res) => callBackend('/info', res));

  app.get('/api/greeting', (req, res) => {
    const query = new URLSearchParams({ name: String(req.query.name ?? '') });
    return callBackend(`/api/greeting?${query}`, res);
  });

  app.use((req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'internal_error' });
  });

  return app;
}

module.exports = { createApp };
