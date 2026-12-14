const express = require('express');
const path = require('node:path');
const watchlist = require('./routes/watchlist');

module.exports = function createApp(Watch) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8kb' }));
  app.use('/api/watchlist', watchlist(Watch));
  app.use(express.static(path.join(__dirname, 'public')));
  app.use((err, req, res, next) => {
    const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 503;
    if (status === 503) console.error('Watchlist error:', err.name);
    res.status(status).json({ error: status === 503
      ? 'Could not reach your watchlist. Please try again.'
      : 'Check the data you entered.' });
  });
  return app;
};
