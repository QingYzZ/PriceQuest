const $ = id => document.getElementById(id);
const money = cents => cents == null ? 'No price' : '$' + (cents / 100).toFixed(2);
const onList = () => location.hash === '#watchlist';
const currentQuery = () => new URLSearchParams(location.hash.slice(1)).get('q') || '';
let saved = new Map();
let games = [];
let limit = 12;
let pageVersion = 0;
let activeGame;
let toastTimer;

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function notify(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').hidden = true, 3000);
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
  $('hero').hidden = list;
  $('listInfo').hidden = !list;
  $('refresh').hidden = !list;
  $('budget').hidden = list;
  $('sort').options[0].textContent = list ? 'Recently saved' : q ? 'Relevance' : 'Recommended';
  $('clear').hidden = !q;
  $('topicIcon').querySelector('use').setAttribute('href', list ? '#heart' : q ? '#glass' : '#bolt');
  $('heading').textContent = list ? 'My watchlist' : q ? 'Results for “' + q + '”' : 'Top deals';
  $('listLink').classList.toggle('active',list);
  $('homeLink').classList.toggle('active',!list);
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
  $('results').replaceChildren(...visible.slice(0,limit).map(card));
  $('more').hidden = visible.length <= limit;
}

function card(game) {
  const item = element('button', null, 'card');
  const art = element('div', null, 'art');
  const fallback = element('span', game.title, 'fallback');
  fallback.setAttribute('aria-hidden','true');
  art.append(fallback);
  const sources = [];
  if (game.steamId) sources.push('https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' + game.steamId + '/header.jpg');
  if (game.thumb?.startsWith('https://')) sources.push(game.thumb);
  if (sources.length) {
    const img = element('img');
    img.alt = '';
    img.loading = 'lazy';
    img.onload = () => img.classList.add('loaded');
    img.onerror = () => sources.length ? img.src = sources.shift() : img.remove();
    img.src = sources.shift();
    art.append(img);
  }
  if (saved.has(game.gameId)) {
    const icon = $('listLink').querySelector('svg').cloneNode(true);
    icon.classList.add('saved');
    art.append(icon);
  }
  const body = element('div', null, 'cardBody');
  const title = element('h3', game.title);
  title.title = game.title;
  body.append(title);
  if (onList()) {
    const met = game.price != null && game.price <= game.targetCents;
    body.append(element('div', (met ? 'Target met · ' : 'Target ') + money(game.targetCents), met ? 'met' : 'muted'));
    if (game.note) body.append(element('p',game.note,'note'));
  } else {
    body.append(element('div',game.store ? prices.storeName(game.store) : 'Best price','muted'));
  }
  const row = element('div',null,'price');
  row.append(element('strong', money(game.price)));
  if (game.price != null && game.regular > game.price) {
    row.append(element('s',money(game.regular)),element('span','−' + Math.round(100*(1-game.price/game.regular)) + '%','discount'));
  }
  const arrow = $('topicIcon').cloneNode(true);
  arrow.removeAttribute('id');
  arrow.querySelector('use').setAttribute('href','#arrow');
  row.append(arrow);
  body.append(row);
  item.append(art,body);
  item.onclick = () => openGame(game);
  return item;
}

async function openGame(game) {
  activeGame = game;
  const previous = saved.get(game.gameId);
  $('gameTitle').textContent = game.title;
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
    $('summary').textContent = (best ? 'Best now ' + money(best.price) : 'No current offers') +
      (data.low == null ? '' : '   ·   All-time low ' + money(data.low));
    if (!best) $('offers').textContent = 'No stores are listing this game right now.';
    for (const offer of data.offers) {
      const link = element('a',null,'offer');
      link.href = offer.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.append(element('span',offer.store),element('strong',money(offer.price) + ' ↗'));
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
  if (!value) return home();
  const hash = '#q=' + encodeURIComponent(value);
  if (hash === location.hash) loadPage();
  else location.hash = hash;
};
$('more').onclick = () => { limit += 12; draw(); };
$('clear').onclick = home;
$('sort').onchange = draw;
$('budget').onchange = loadPage;
$('refresh').onclick = loadPage;
window.onhashchange = () => {
  $('details').close();
  $('sort').value = '';
  window.scrollTo(0,0);
  loadPage();
};
loadPage();
