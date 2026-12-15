const $ = id => document.getElementById(id);
const money = cents => cents == null ? 'No price' : '$' + (cents / 100).toFixed(2);
const onList = () => location.hash === '#watchlist';
const currentQuery = () => new URLSearchParams(location.hash.slice(1)).get('q') || '';
let saved = new Map();
let games = [];
let limit = 12;
let pageVersion = 0;
let activeGame;
let statusTimer;

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function notify(message) {
  $('status').textContent = message;
  $('status').hidden = false;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => $('status').hidden = true, 3000);
}

function warn(message) {
  $('warning').textContent = message;
  $('warning').hidden = !message;
}

async function database(path = '', options = {}) {
  const response = await fetch('/api/watchlist' + path, { ...options, signal: AbortSignal.timeout(15000) });
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function showMessage(text, action, handler) {
  const box = element('section', null, 'empty');
  box.append(element('p', text));
  if (action) {
    const button = element('button', action);
    button.onclick = handler;
    box.append(button);
  }
  $('results').replaceChildren(box);
  $('more').hidden = true;
}

async function loadPage() {
  const version = ++pageVersion;
  const list = onList();
  const q = currentQuery();
  limit = 12;
  $('query').value = q;
  $('search').hidden = list;
  $('refresh').hidden = !list;
  $('instructions').textContent = list
    ? 'Select a game to change its target or note. This watchlist is saved for this browser.'
    : 'Select a game to compare store prices or add it to your watchlist.';
  $('sort').options[0].textContent = list ? 'Recently saved' : q ? 'Relevance' : 'Recommended';
  $('heading').textContent = list ? 'My Watchlist' : q ? 'Results for "' + q + '"' : 'Game Deals';
  document.title = 'PriceQuest - ' + $('heading').textContent;
  $('sort').disabled = true;
  games = [];
  warn('');
  showMessage(list ? 'Loading your watchlist…' : 'Finding deals…');
  const records = database().catch(() => null);
  const catalog = list ? null : Promise.all([
    prices.browse(q, $('budget').value), prices.loadStores().catch(() => {})
  ]).catch(error => error);
  const rows = await records;
  if (version !== pageVersion) return;
  if (rows) {
    saved = new Map(rows.map(g => [g.gameId,g]));
    $('count').textContent = saved.size;
  } else {
    warn('Your watchlist could not be loaded. Check the connection and try again.');
    if (list) return showMessage('Could not read saved games.', 'Retry', loadPage);
  }
  if (list) {
    if (!rows.length) return showMessage('Open a game and set a target price to start tracking it.', 'Find games', home);
    try {
      const refreshed = await prices.refresh(rows);
      if (version !== pageVersion) return;
      games = refreshed;
    } catch {
      if (version !== pageVersion) return;
      games = rows;
      warn('Prices are unavailable. Your saved targets and notes are still here.');
    }
  } else {
    const result = await catalog;
    if (version !== pageVersion) return;
    if (result instanceof Error) {
      const reason = result.message.includes('limiting') ? result.message : 'Could not reach CheapShark. Check your connection and try again.';
      return showMessage(reason, 'Try again', loadPage);
    }
    games = result[0];
  }
  $('sort').disabled = false;
  draw();
}

function draw() {
  const max = $('budget').value;
  const visible = games.filter(g => onList() || !max || (g.price != null && g.price <= Number(max)*100));
  if ($('sort').value === 'name') visible.sort((a,b) => a.title.localeCompare(b.title));
  if ($('sort').value === 'price') visible.sort((a,b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  if (!visible.length) return showMessage('No games matched. Try a shorter title or a higher price.', 'Reset search', home);
  const table = element('table');
  table.setAttribute('aria-labelledby', 'heading');
  const header = table.createTHead().insertRow();
  let columns = ['Game', 'Store', 'Regular', 'Sale price'];
  if (onList()) columns = ['Game', 'Current', 'Target'];
  else if (currentQuery()) columns = ['Game', 'Lowest price'];

  for (const label of columns) {
    const cell = element('th', label);
    cell.scope = 'col';
    if (!['Game', 'Store'].includes(label)) cell.className = 'amount';
    header.append(cell);
  }

  const body = table.createTBody();
  for (const game of visible.slice(0, limit)) addGameRow(body, game);
  $('results').replaceChildren(table);
  $('more').hidden = visible.length <= limit;
}

function addGameRow(body, game) {
  const row = body.insertRow();
  const titleCell = row.insertCell();
  const button = element('button', game.title, 'title');
  button.onclick = () => openGame(game);
  titleCell.append(button);

  if (!onList() && saved.has(game.gameId)) {
    titleCell.append(element('small', 'On watchlist', 'saved'));
  }
  if (!onList() && !currentQuery()) {
    row.append(element('td', prices.storeName(game.store), 'store'));
    row.append(element('td', money(game.regular), 'amount'));
  }

  const price = element('td', null, 'amount');
  price.append(element('strong', money(game.price)));
  if (game.price != null && game.regular > game.price) {
    const percent = Math.round(100 * (1 - game.price / game.regular));
    price.append(element('small', percent + '% off', 'discount'));
  }
  row.append(price);

  if (onList()) {
    const target = element('td', money(game.targetCents), 'amount');
    if (game.price != null && game.price <= game.targetCents) {
      target.append(element('small', 'Target met', 'met'));
    }
    row.append(target);
    if (game.note) titleCell.append(element('small', game.note, 'note'));
  }
}

async function openGame(game) {
  activeGame = game;
  const previous = saved.get(game.gameId);
  $('gameTitle').textContent = game.title;
  const cover = $('cover');
  cover.hidden = true;
  if (game.thumb?.startsWith('https://') || game.steamId) {
    cover.onload = () => cover.hidden = false;
    cover.onerror = () => cover.hidden = true;
    cover.src = game.thumb?.startsWith('https://') ? game.thumb :
      'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' + game.steamId + '/header.jpg';
  } else {
    cover.removeAttribute('src');
  }
  $('target').value = previous ? (previous.targetCents / 100).toFixed(2) : '';
  $('note').value = previous?.note || '';
  $('save').textContent = previous ? 'Save changes' : 'Add to watchlist';
  $('remove').hidden = !previous;
  $('formError').hidden = true;
  $('summary').textContent = 'Checking prices…';
  $('offers').replaceChildren();
  $('details').showModal();
  try {
    const data = await prices.details(game.gameId);
    if (activeGame !== game) return;
    const best = data.offers[0];
    $('summary').textContent = (best ? 'Current low ' + money(best.price) : 'No current offers') +
      (data.low == null ? '' : '. All-time low ' + money(data.low));
    if (!best) $('offers').textContent = 'No stores are listing this game right now.';
    for (const offer of data.offers) {
      const link = element('a',null,'offer');
      link.href = offer.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.append(element('span',offer.store),element('strong',money(offer.price)));
      $('offers').append(link);
    }
  } catch {
    if (activeGame !== game) return;
    $('summary').textContent = 'Store prices are unavailable.';
    $('offers').textContent = 'Please try again later. You can still save a target.';
  }
}

async function changeList(remove) {
  const game = activeGame;
  const wasSaved = saved.has(game.gameId);
  const { gameId, title, steamId } = game;
  const body = { title, steamId, target: $('target').value, note: $('note').value };
  $('save').disabled = $('remove').disabled = true;
  try {
    const entry = await database('/' + gameId, remove ? { method: 'DELETE' } : {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    if (remove) saved.delete(gameId);
    else saved.set(gameId,entry);
    $('count').textContent = saved.size;
    if (activeGame === game) $('details').close();
    notify(remove ? 'Removed from watchlist' : wasSaved ? 'Target updated' : 'Added to watchlist');
    if (onList()) loadPage();
    else if (games.length) draw();
  } catch (error) {
    $('formError').textContent = error.message || 'Could not save changes.';
    $('formError').hidden = false;
  } finally {
    $('save').disabled = $('remove').disabled = false;
  }
}

function home() {
  $('budget').value = $('sort').value = '';
  if (location.hash) location.hash = '';
  else loadPage();
}
$('track').onsubmit = event => { event.preventDefault(); changeList(false); };
$('remove').onclick = () => { if (confirm('Remove this game and its note from your watchlist?')) changeList(true); };
$('closeDialog').onclick = () => $('details').close();
$('details').onclose = () => { activeGame = null; };
$('search').onsubmit = event => {
  event.preventDefault();
  const value = $('query').value.trim();
  if (!value) {
    if (location.hash) location.hash = '';
    else loadPage();
    return;
  }
  const hash = '#q=' + encodeURIComponent(value);
  if (hash === location.hash) loadPage();
  else location.hash = hash;
};
$('more').onclick = () => { limit += 12; draw(); };
$('clear').onclick = home;
$('homeLink').onclick = event => {
  event.preventDefault();
  home();
};
$('sort').onchange = draw;
$('budget').onchange = () => $('search').requestSubmit();
$('refresh').onclick = loadPage;
window.onhashchange = () => {
  $('details').close();
  $('sort').value = '';
  window.scrollTo(0,0);
  loadPage();
};
loadPage();
