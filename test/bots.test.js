import test from 'node:test';
import assert from 'node:assert/strict';
import { BOT_SKILLS, GAMES, botResult, buildRounds, checkResult } from '../src/logic.js';
import { FAST, sleep, startApp } from './helpers.js';

test('made-up results are always possible, and stronger bots do better', () => {
  const average = BOT_SKILLS.map((skill) => {
    let sum = 0;
    let n = 0;
    for (let i = 0; i < 300; i++) {
      for (const r of buildRounds()) {
        const res = botResult(r, skill);
        assert.deepEqual(checkResult(r, res, r.duration), res);
        assert.ok(res.timeMs >= GAMES[r.game].minMs);
        sum += res.quality;
        n++;
      }
    }
    return sum / n;
  });
  assert.ok(average[0] < average[1] && average[1] < average[2], String(average));
});

test('only the host changes bots, only in the lobby, up to a full room', async () => {
  const s = await startApp({ rooms: { ...FAST, durationScale: 1 } });
  const a = await s.player('Nutmeg');
  const b = await s.player('B', a.code);
  assert.equal((await b.post('addbot')).status, 403);
  assert.equal((await b.post('removebot')).status, 403);
  assert.equal((await a.post('removebot')).status, 409);
  for (let i = 0; i < 8; i++) assert.equal((await a.post('addbot')).status, 200);
  assert.equal((await a.post('addbot')).status, 409, 'full');
  const full = await a.until((x) => x.players.length === 10);
  for (const key of ['name', 'color', 'character']) assert.equal(new Set(full.players.map((p) => p[key])).size, 10, key);
  assert.equal(full.players.filter((p) => p.bot && p.connected).length, 8);
  assert.ok(!('skill' in full.players[9]) && !('token' in full.players[9]));
  await sleep(200); // longer than the time a missing person keeps a place
  assert.equal((await a.post('removebot')).status, 200);
  await a.until((x) => x.players.length === 9);
  await a.post('start');
  await a.until((x) => x.phase === 'play');
  assert.equal((await a.post('addbot')).status, 409);
  assert.equal((await a.post('removebot')).status, 409);
  await s.stop();
});

test('one person plays a whole game against bots, and again', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('A');
  for (let i = 0; i < 3; i++) await a.post('addbot');
  await a.post('start');
  const end = await a.until((x) => x.phase === 'final');
  assert.equal(end.players.length, 4);
  for (const p of end.players) {
    assert.ok(end.awards[p.id]);
    if (p.bot) assert.ok(p.score > 0);
  }
  assert.ok(a.states.some((m) => m.type === 'progress'), 'bots move during the round');
  await a.post('start');
  assert.equal((await a.until((x) => x.phase === 'play' && x.gameNo === 2)).players.length, 4);
  await s.stop();
});

test('nobody waits for bots', async () => {
  const s = await startApp({ rooms: { ...FAST, durationScale: 1 } });
  const a = await s.player('A');
  for (let i = 0; i < 3; i++) await a.post('addbot');
  await a.post('start');
  const { round } = await a.until((x) => x.phase === 'play');
  await sleep(round.startAt - Date.now() + 5);
  await a.post('result', { round: 0, game: 1, quality: 0.1, timeMs: 5 });
  const done = await a.until((x) => x.phase === 'scores', 1000);
  assert.ok(done.players.filter((p) => p.bot).every((p) => p.points > 0));
  await s.stop();
});

test('a bot never becomes host, and a room with only bots closes', async () => {
  const s = await startApp({ rooms: { ...FAST, durationScale: 1 } });
  const a = await s.player('A');
  await a.post('addbot');
  const b = await s.player('B', a.code);
  await a.post('leave');
  const st = await b.until((x) => x.players.length === 2);
  assert.equal(st.host, st.you);
  await b.post('start');
  await b.until((x) => x.phase === 'play');
  await b.post('leave');
  assert.equal(s.app.rooms.size(), 0);
  await s.stop();
});
