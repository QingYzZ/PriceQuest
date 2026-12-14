// CheapShark supports CORS. Requests are made by the visitor's browser on demand.
const prices = (() => {
  const base = 'https://www.cheapshark.com/api/1.0/';
  let stores;
  async function get(endpoint, params) {
    const url = new URL(endpoint, base);
    url.search = new URLSearchParams(params);
    const options = { signal: AbortSignal.timeout(12000) };
    if (typeof window === 'undefined') options.headers = { 'User-Agent': 'PriceQuest/1.0 (API check)' };
    const response = await fetch(url, options);
    if (!response.ok) throw new Error(response.status === 429
      ? 'CheapShark is limiting requests. Try again in a few minutes.'
      : 'Prices are temporarily unavailable.');
    return response.json();
  }

  function cents(value) {
    if (value == null || value === '' || !Number.isFinite(Number(value)) || Number(value) < 0) return null;
    return Math.round(Number(value) * 100);
  }

  function toGame(row) {
    const steam = String(row.steamAppID || '');
    return {
      gameId: String(row.gameID), title: row.external || row.title,
      steamId: /^[1-9]\d{0,9}$/.test(steam) ? steam : '',
      thumb: row.thumb, price: cents(row.salePrice ?? row.cheapest),
      regular: cents(row.normalPrice), store: row.storeID
    };
  }

  async function browse(query, budget) {
    if (query) {
      const rows = await get('games', { title: query, limit: 60 });
      return rows.map(toGame);
    }
    const params = { onSale: 1, pageSize: 60, sortBy: 'DealRating' };
    if (budget) params.upperPrice = budget;
    const rows = await get('deals', params);
    const games = new Map();
    for (const game of rows.map(toGame)) {
      const other = games.get(game.gameId);
      if (!other || game.price < other.price) games.set(game.gameId, game);
    }
    return [...games.values()];
  }

  async function loadStores() {
    if (stores) return;
    const data = await get('stores', {});
    stores = new Map(data.map(store => [String(store.storeID), store.storeName]));
  }

  function storeName(id) {
    return stores?.get(String(id)) || 'Store ' + id;
  }

  function sortedDeals(game) {
    return (game?.deals || []).map(deal => ({
      store: storeName(deal.storeID), price: cents(deal.price), regular: cents(deal.retailPrice),
      // CheapShark returns percent-encoded deal IDs. Avoid double encoding them.
      url: 'https://www.cheapshark.com/redirect?dealID=' + encodeURIComponent(decodeURIComponent(deal.dealID))
    })).filter(deal => deal.price !== null).sort((a,b) => a.price-b.price);
  }

  async function details(id) {
    const [data] = await Promise.all([get('games', { id }), loadStores().catch(() => {})]);
    return { low: cents(data.cheapestPriceEver?.price), offers: sortedDeals(data) };
  }

  async function refresh(games) {
    // The multi-game endpoint accepts up to 25 IDs in a request.
    const result = [];
    for (let i = 0; i < games.length; i += 25) {
      const batch = games.slice(i, i+25);
      const single = batch.length === 1;
      const data = await get('games', single ? { id: batch[0].gameId } : { ids: batch.map(g=>g.gameId).join(',') });
      for (const game of batch) {
        const record = single ? data : data[game.gameId];
        const best = sortedDeals(record)[0];
        result.push({ ...game, price: best?.price ?? null, thumb: record?.info?.thumb });
      }
    }
    return result;
  }
  return { browse, loadStores, storeName, details, refresh };
})();

if (typeof module !== 'undefined') module.exports = prices;
