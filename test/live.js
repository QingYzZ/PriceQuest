const assert = require('node:assert/strict');
const prices = require('../public/prices');

async function run() {
  const matches = await prices.browse('Portal', '');
  assert.ok(matches.length > 0, 'No results for Portal');
  const game = matches.find(g => g.price != null);
  assert.ok(game, 'No current price in search results');
  await prices.loadStores();
  const { low, offers } = await prices.details(game.gameId);
  assert.ok(offers.length > 0, 'No store offers');
  assert.ok(offers[0].url.startsWith('https://www.cheapshark.com/redirect?dealID='));
  console.log('Found', game.title, 'at', offers[0].store, 'for', offers[0].price, 'cents. Historical low in cents:', low);
  const deals = await prices.browse('', '10');
  assert.ok(deals.length, 'No deals under $10');
  const pair = await prices.refresh([game, ...deals.filter(g => g.gameId !== game.gameId).slice(0,1)]);
  assert.ok(pair[0].price != null, 'Watchlist price missing');
  console.log('CheapShark checks passed.');
}

run().catch(error => {
  console.error('Live API check failed:', error.cause?.code || error.message);
  process.exitCode = 1;
});
