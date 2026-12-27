import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS } from '../public/art.js';
import { CHARACTER_COUNT } from '../src/rooms.js';
import { FAST, sleep, startApp } from './helpers.js';

test('three players play a whole game and get a winner', async () => {
  const s = await startApp({ rooms: { ...FAST, durationScale: 0.1 } });
  const a = await s.player('Aino');
  const b = await s.player('Bram', a.code);
  const c = await s.player('Aino', a.code);
  await a.until((x) => x.players.length === 3);
  assert.equal((await b.post('start')).status, 403, 'only the host starts');
  assert.equal((await a.post('start')).status, 200);
  assert.equal((await a.post('start')).status, 409);
  let seeds;
  for (let i = 0; i < 10; i++) {
    const states = await Promise.all([a, b, c].map((p) => p.until((x) => x.phase === 'play' && x.round.index === i)));
    seeds = states.map((x) => x.round.seed);
    assert.equal(new Set(seeds).size, 1, 'same layout for everyone');
    const { duration, startAt } = states[0].round;
    await sleep(Math.max(0, startAt - Date.now()) + duration);
    const where = { round: i, game: 1, timeMs: duration };
    // Short test rounds are quicker than any human, so quality stays at or below 0.5.
    assert.equal((await a.post('result', { ...where, quality: 0.5 })).status, 200);
    assert.equal((await b.post('result', { ...where, quality: 0.3 })).status, 200);
    if (i === 0) assert.equal((await a.post('result', { ...where, quality: 0.5 })).status, 409, 'one result per round');
    if (i % 2) await c.post('result', { ...where, quality: 0.1 });
  }
  const end = await a.until((x) => x.phase === 'final');
  const by = Object.fromEntries(end.players.map((p) => [p.name, p]));
  assert.ok(by.Aino.score > by.Bram.score && by.Bram.score > by['Aino 2'].score);
  assert.equal(by.Aino.wins, 10);
  assert.equal(end.awards[by.Aino.id], 'Saviour of Christmas');
  assert.equal((await a.post('start')).status, 200, 'play again');
  const again = await b.until((x) => x.gameNo === 2);
  assert.ok(again.players.every((p) => p.score === 0));
  await s.stop();
});

test('room is full at 10, everyone has their own colour, and latecomers wait for the next game', async () => {
  const s = await startApp({ rooms: { ...FAST, durationScale: 1 } });
  const a = await s.player('A');
  await a.post('start');
  const late = await s.player('Late', a.code);
  const st = await late.until((x) => x.phase === 'play');
  assert.equal(st.players.find((p) => p.name === 'Late').waiting, true);
  assert.equal((await late.post('result', { round: 0, game: 1, quality: 0, timeMs: 0 })).status, 409);
  for (let i = 0; i < 8; i++) await s.player(`P${i}`, a.code);
  const full = await a.until((x) => x.players.length === 10);
  assert.deepEqual(full.players.map((p) => p.color).sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal((await s.post(`/${a.code}/join`, { name: 'Eleventh' })).status, 409);
  await s.stop();
});

test('a dropped player keeps their place, the host role moves on, and the lobby is tidied', async () => {
  const s = await startApp({ rooms: { ...FAST, durationScale: 1 } });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  await a.post('start');
  await b.until((x) => x.phase === 'play');
  a.disconnect();
  const moved = await b.until((x) => x.host === b.states.findLast((m) => m.type === 'state').you);
  assert.equal(moved.players.length, 2, 'still in the game');
  await a.connect();
  await b.until((x) => x.players.every((p) => p.connected));

  const c = await s.player('C');
  const d = await s.player('D', c.code);
  d.disconnect();
  await c.until((x) => x.players.length === 1);
  await s.stop();
});

test('empty rooms are deleted, and the number of rooms is limited', async () => {
  const s = await startApp({ rooms: { ...FAST, maxRooms: 1, emptyMs: 0, lobbyGraceMs: 60000 } });
  assert.equal((await s.post('', { name: 'A' })).status, 200);
  assert.equal((await s.post('', { name: 'B' })).status, 503);
  s.app.rooms.sweep();
  assert.equal(s.app.rooms.size(), 0);
  await s.stop();
});

test('each player is told about a changed version only after playing the other one', async () => {
  const s = await startApp({ rooms: { ...FAST, countdownMs: 15, graceMs: 15, scoresMs: 10, durationScale: 0.002 } });
  const a = await s.player('A');
  await a.post('start');
  await a.until((x) => x.phase === 'final');
  const b = await s.player('B', a.code);
  for (let game = 2; game <= 4; game++) {
    assert.equal((await a.post('start')).status, 200);
    await a.until((x) => x.phase === 'final' && x.gameNo === game);
  }
  await b.until((x) => x.phase === 'final' && x.gameNo === 4);
  let told = 0;
  for (const [p, first] of [[a, 1], [b, 2]]) {
    const seen = {};
    const rounds = new Map(p.states.filter((x) => x.phase === 'play').map((x) => [`${x.gameNo}:${x.round.index}`, x]));
    for (const { round: r, gameNo } of rounds.values()) {
      assert.equal(r.seenOther, seen[r.game] !== undefined && seen[r.game] !== r.twist);
      if (gameNo === first) assert.equal(r.seenOther, false);
      if (r.seenOther) told++;
      seen[r.game] = r.twist;
    }
  }
  assert.ok(told > 0);
  await s.stop();
});

test('everyone in a room gets a different character and keeps it', async () => {
  assert.equal(CHARACTERS.length, CHARACTER_COUNT);
  const s = await startApp({ rooms: { ...FAST, durationScale: 1 } });
  const a = await s.player('A');
  for (let i = 0; i < 9; i++) await s.player(`P${i}`, a.code);
  const before = (await a.until((x) => x.players.length === 10)).players.map((p) => p.character);
  assert.equal(new Set(before).size, 10);
  assert.ok(before.every((c) => CHARACTERS[c]));
  await a.post('start');
  const after = (await a.until((x) => x.phase === 'play')).players.map((p) => p.character);
  assert.deepEqual(after, before);
  await s.stop();
});

test('the host chooses the challenges between games, and everyone sees it', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  const games = ['drop', 'roof', 'list'];
  assert.equal((await b.post('games', { games })).status, 403);
  assert.equal((await a.post('games', { games: [] })).status, 400);
  assert.equal((await a.post('games', { games })).status, 200);
  await b.until((x) => x.games.length === 3);
  await a.post('start');
  await a.until((x) => x.phase === 'play');
  assert.equal((await a.post('games', { games: ['tree'] })).status, 409);
  await a.until((x) => x.phase === 'final');
  const played = new Set(a.states.filter((x) => x.phase === 'play').map((x) => x.round.game));
  assert.deepEqual([...played].sort(), [...games].sort());
  assert.equal((await a.post('games', { games: ['tree'] })).status, 200);
  await a.post('start');
  assert.equal((await a.until((x) => x.phase === 'play' && x.gameNo === 2)).round.game, 'tree');
  await s.stop();
});

test('only the host can end a running game, and everyone goes back to the lobby', async () => {
  const s = await startApp({ rooms: { ...FAST, durationScale: 1 } }); // rounds far too long to end by themselves
  const a = await s.player('Aino');
  const b = await s.player('Bram', a.code);
  const gone = await s.player('Gone', a.code);
  await a.post('addbot');
  assert.equal((await a.post('end')).status, 409, 'nothing to end in the lobby');
  await a.post('start');
  await a.until((x) => x.phase === 'play');
  const late = await s.player('Late', a.code);
  gone.disconnect();
  await a.until((x) => x.players.some((p) => p.name === 'Gone' && !p.connected));
  assert.equal((await b.post('end')).status, 403);
  assert.equal((await a.post('end')).status, 200);
  for (const p of [a, b, late]) {
    const x = await p.until((y) => y.phase === 'lobby');
    assert.ok(x.round === null && x.players.every((y) => !y.waiting));
  }
  await a.until((x) => !x.players.some((p) => p.name === 'Gone')); // no ghost left in the lobby
  await sleep(200);
  assert.equal(a.states.findLast((x) => x.type === 'state').phase, 'lobby', 'no timer from the old game');
  assert.equal((await a.post('start')).status, 200);
  const again = await a.until((x) => x.phase === 'play' && x.gameNo === 2);
  assert.equal(again.round.index, 0);
  await s.stop();
});

test('the same player in a second tab takes over, and the first is told why it closed', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('Aino');
  const first = a.states.length;
  const res = await fetch(`${s.base}/api/rooms/${a.code}/events`, { headers: { 'X-Player-Token': a.token } });
  assert.equal(res.status, 200);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  const { value } = await reader.read();
  assert.match(value, /"type":"(faces|state)"/, 'the new tab gets the room');
  for (let i = 0; i < 50 && !a.states.slice(first).some((m) => m.type === 'replaced'); i++) await sleep(10);
  assert.ok(a.states.slice(first).some((m) => m.type === 'replaced'), 'the old tab hears it was replaced, so it does not reconnect and take the seat back');
  await reader.cancel();
  await s.stop();
});

test('the live connection says hello often, so a phone notices a dead one within seconds', async () => {
  const { HEARTBEAT_MS } = await import('../src/app.js');
  const src = await import('node:fs').then((fs) => fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8'));
  const watchdog = Number(src.match(/abort\.abort\(\), (\d+)\); \/\/ the server says hello/)[1]);
  assert.ok(HEARTBEAT_MS <= 5000, 'hello at least every 5 s');
  assert.ok(watchdog >= 2 * HEARTBEAT_MS && watchdog <= 15000, `the phone waits ${watchdog} ms: long enough to miss one hello, short enough not to lose a round`);
});

test('of two perfect results, the one that is 0.1 seconds faster gets more points', async () => {
  const s = await startApp({ rooms: { ...FAST, durationScale: 0.5, scoresMs: 2000 } });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  assert.equal((await a.post('games', { games: ['roof'] })).status, 200);
  await a.post('start');
  const { round, gameNo } = await a.until((x) => x.phase === 'play');
  await sleep(Math.max(0, round.startAt - Date.now()) + 20);
  for (const [p, timeMs] of [[b, 500], [a, 400]]) assert.equal((await p.post('result', { round: round.index, game: gameNo, quality: 1, timeMs, oops: 0 })).status, 200);
  const { players } = await a.until((x) => x.phase === 'scores');
  const points = Object.fromEntries(players.map((p) => [p.name, p.points]));
  assert.deepEqual(points, { A: 100, B: 99 }, 'who was faster decides, not whose message came first');
  await s.stop();
});
