const express = require('express');
const { randomBytes, createHash } = require('node:crypto');
const validId = /^[1-9]\d{0,9}$/;

function parseEntry(body) {
  if (!body || typeof body.title !== 'string') return null;
  const { target, note = '', steamId = '' } = body;
  const title = body.title.trim();
  if (!title || title.length > 300 || typeof note !== 'string' || note.length > 200) return null;
  if (typeof steamId !== 'string' || (steamId && !validId.test(steamId))) return null;
  if (typeof target !== 'string' || !/^\d{1,4}(\.\d{1,2})?$/.test(target)) return null;
  const [dollars, cents = ''] = target.split('.');
  const targetCents = Number(dollars) * 100 + Number(cents.padEnd(2, '0'));
  return { title, steamId, targetCents, note: note.trim() };
}

module.exports = function watchlist(Watch) {
  const router = express.Router();

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    // An opaque browser cookie keeps visitors' lists separate. Only its hash is stored.
    const cookie = req.headers.cookie || '';
    let key = cookie.match(/(?:^|;\s*)pq_key=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (!key) {
      key = randomBytes(32).toString('hex');
      res.cookie('pq_key', key, {
        httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
        maxAge: 365 * 24 * 60 * 60 * 1000
      });
    }
    req.owner = createHash('sha256').update(key).digest('hex');
    next();
  });

  router.param('gameId', (req, res, next, gameId) => {
    if (!validId.test(gameId)) return res.status(400).json({ error: 'Invalid game ID.' });
    req.key = { owner: req.owner, gameId };
    next();
  });

  router.get('/', async (req, res) => {
    const games = await Watch.find({ owner: req.owner })
      .select('gameId title targetCents steamId note -_id').sort({ updatedAt: -1 }).lean();
    res.json(games);
  });

  router.put('/:gameId', async (req, res) => {
    const entry = parseEntry(req.body);
    if (!entry) return res.status(400).json({ error: 'Enter a title, a target from $0 to $9,999.99 and a note up to 200 characters.' });
    await Watch.updateOne(req.key, { $set: entry }, { upsert: true, runValidators: true });
    res.json({ ...entry, gameId: req.key.gameId });
  });

  router.delete('/:gameId', async (req, res) => {
    await Watch.deleteOne(req.key);
    res.sendStatus(204);
  });

  return router;
};
