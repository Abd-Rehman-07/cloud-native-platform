const express = require('express');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.send(`
    <html>
      <body style="font-family: sans-serif; max-width: 480px; margin: 4rem auto;">
        <h1>Frontend service</h1>
        <p>Running in container: <code>${os.hostname()}</code></p>
        <p><a href="/health">/health</a> | <a href="/info">/info</a></p>
      </body>
    </html>
  `);
});

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.get('/info', (req, res) =>
  res.json({
    service: 'frontend',
    version: process.env.APP_VERSION || '1.0.0',
    hostname: os.hostname(),
  })
);

app.listen(PORT, '0.0.0.0', () => console.log(`frontend listening on ${PORT}`));
