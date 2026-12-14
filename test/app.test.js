const test = require('node:test');
const assert = require('node:assert/strict');
const createApp = require('../app');
const fakeModel = require('./fake');

async function setup(t) {
  const server = createApp(fakeModel()).listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/api/watchlist';
  const first = await fetch(url);
  const cookie = first.headers.get('set-cookie').split(';')[0];
  assert.deepEqual(await first.json(), []);
  return (path = '', method = 'GET', data, own = true) => fetch(url + path, {
    method, headers: { 'Content-Type': 'application/json', cookie: own ? cookie : '' },
    body: JSON.stringify(data)
  });
}
const game = { title: 'Test game', steamId: '123', target: '7.50', note: '  sale  ' };

test('save, reload, edit to zero and delete', async t => {
  const request = await setup(t);
  const result = await request('/88', 'PUT', game);
  assert.equal(result.status,200);
  assert.deepEqual(await (await request()).json(),[
    { title: 'Test game', steamId: '123', targetCents: 750, note: 'sale', gameId: '88' }
  ]);
  await request('/88','PUT',{ ...game, target: '0' });
  const list = await (await request()).json();
  assert.equal(list.length,1);
  assert.equal(list[0].targetCents,0);
  assert.equal((await request('/88','DELETE')).status,204);
  assert.deepEqual(await (await request()).json(),[]);
});

test('different browser cannot see or remove an entry', async t => {
  const request = await setup(t);
  await request('/88','PUT',game);
  assert.deepEqual(await (await request('', 'GET', undefined, false)).json(),[]);
  await request('/88','DELETE',undefined,false);
  assert.equal((await (await request()).json()).length,1);
});

test('reject invalid input before writing', async t => {
  const request = await setup(t);
  for (const target of ['-1', '0.999', '10000', '', null, 'NaN', {}, '1e2']) {
    assert.equal((await request('/88','PUT',{ ...game, target })).status,400);
  }
  for (const change of [{ title:' ' },{ steamId:'abc' },{ note:'x'.repeat(201) }]) {
    assert.equal((await request('/88','PUT',{ ...game, ...change })).status,400);
  }
  assert.equal((await request('/abc','PUT',game)).status,400);
  assert.deepEqual(await (await request()).json(),[]);
});
