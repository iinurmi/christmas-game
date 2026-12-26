import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { FAST, startApp } from './helpers.js';

const root = new URL('..', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), 'utf8');

test('every room action needs the right player token', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('A');
  const other = await s.player('Other');
  for (const action of ['start', 'progress', 'result', 'leave', 'games']) {
    assert.equal((await s.post(`/${a.code}/${action}`)).status, 401);
    assert.equal((await s.post(`/${a.code}/${action}`, {}, other.token)).status, 401, 'a token from another room');
  }
  assert.equal((await fetch(`${s.base}/api/rooms/${a.code}/events`)).status, 401);
  await s.stop();
});

test('players never receive each other\'s tokens', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  await a.until((x) => x.players.length === 2);
  assert.ok(!a.raw.includes(b.token) && !b.raw.includes(a.token));
  assert.ok(!a.raw.includes(a.token));
  await s.stop();
});

test('the live stream asks proxies not to compress or delay it', async () => {
  const s = await startApp({ rooms: FAST });
  const seat = (await s.post('', { name: 'A' })).body;
  const res = await fetch(`${s.base}/api/rooms/${seat.code}/events`, { headers: { 'X-Player-Token': seat.token } });
  assert.match(res.headers.get('cache-control'), /no-transform/);
  await res.body.cancel();
  await s.stop();
});

test('bad requests are refused', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('A');
  assert.equal((await s.post('', { name: 'X' }, null, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await s.post('', { name: 'X' }, null, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await s.post('', '{broken')).status, 400);
  assert.equal((await s.post('', '[]')).status, 400);
  assert.equal((await s.post('', { name: 'x'.repeat(9000) })).status, 413);
  assert.equal((await s.post('/ZZZZ/join', { name: 'X' })).status, 404);
  assert.equal((await a.post('progress', { round: 0, game: 0, progress: 1 })).status, 409);
  assert.equal((await fetch(`${s.base}/api/rooms`)).status, 405);
  await s.stop();
});

test('only the game\'s own address and the listed extra ones may act', async () => {
  const s = await startApp({ rooms: FAST, extraOrigins: ['http://localhost:3200'] });
  assert.equal((await s.post('', { name: 'X' }, null, { Origin: s.origin })).status, 200);
  assert.equal((await s.post('', { name: 'X' }, null, { Origin: 'http://localhost:3200' })).status, 200);
  assert.equal((await s.post('', { name: 'X' }, null, { Origin: 'http://localhost:3201' })).status, 403);
  assert.equal((await s.post('', { name: 'X' }, null, { Origin: 'https://evil.example' })).status, 403);
  await s.stop();
});

test('creating rooms and guessing codes are rate limited', async () => {
  const s = await startApp({ rooms: FAST, createMax: 2, joinMax: 2 });
  for (const want of [200, 200, 429]) assert.equal((await s.post('', { name: 'A' })).status, want);
  for (const want of [404, 404, 429]) assert.equal((await s.post('/ZZZZ/join', { name: 'A' })).status, want);
  await s.stop();
});

test('only listed files are served, with security headers', async () => {
  const s = await startApp();
  const res = await fetch(`${s.base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  const raw = (path) => new Promise((r) => { http.get({ port: new URL(s.origin).port, host: '127.0.0.1', path }, (x) => { x.resume(); r(x.statusCode); }); });
  for (const p of ['/../package.json', '/src/app.js', '/.env', '/__proto__', '/constructor', '//']) assert.notEqual(await raw(p), 200, p);
  await s.stop();
});

test('works under a sub-path', async () => {
  const s = await startApp({ basePath: '/christmas-game', rooms: FAST });
  const r = await fetch(`${s.base}?room=ABCD`, { redirect: 'manual' });
  assert.equal(r.headers.get('location'), '/christmas-game/?room=ABCD');
  assert.equal((await fetch(`${s.base}/games.js`)).status, 200);
  assert.equal((await fetch(`${s.origin}/games.js`)).status, 404);
  const a = await s.player('A');
  assert.equal(a.code.length, 4);
  await s.stop();
});

test('guardrails: no unsafe HTML, no root-absolute links, no packages', () => {
  for (const f of ['app.js', 'games.js', 'podium.js', 'art.js', 'audio.js', 'face.js']) {
    const src = read(`public/${f}`);
    assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, f);
    assert.doesNotMatch(src, /fetch\(\s*['"`]\//, f);
  }
  assert.doesNotMatch(read('public/index.html'), /(src|href)="\/|style=|onclick=/);
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies ?? pkg.devDependencies, undefined);
});
