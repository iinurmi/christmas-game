import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, buildRounds, checkResult, cleanName, giveAwards, ranking, scoreResult, uniqueName } from '../src/logic.js';

test('a game has 10 rounds: all 8 minigames, then 2 different repeats with a twist, last one double', () => {
  for (let i = 0; i < 200; i++) {
    const r = buildRounds();
    assert.equal(r.length, 10);
    assert.equal(new Set(r.slice(0, 8).map((x) => x.game)).size, 8);
    assert.notEqual(r[8].game, r[9].game);
    assert.notEqual(r[7].game, r[8].game);
    assert.deepEqual(r.map((x) => x.twist), [...Array(8).fill(false), true, true]);
    assert.deepEqual(r.map((x) => x.double), [...Array(9).fill(false), true]);
    assert.ok(r[9].speed > r[0].speed);
    assert.ok(r.every((x) => x.duration >= 5000 && x.duration <= 8500));
  }
});

test('scoring: 80 for quality, 20 for speed, double in the last round', () => {
  const r = { game: 'wrap', duration: 8000, double: false };
  assert.equal(scoreResult(r, { quality: 1, timeMs: 0 }), 100);
  assert.equal(scoreResult(r, { quality: 1, timeMs: 8000 }), 80);
  assert.equal(scoreResult(r, { quality: 0.5, timeMs: 4000 }), 45);
  assert.equal(scoreResult({ ...r, double: true }, { quality: 1, timeMs: 0 }), 200);
  assert.equal(scoreResult(r, null), 0);
  assert.equal(scoreResult({ ...r, game: 'drop' }, { quality: 1, timeMs: 8000 }), 100, 'Present Drop lasts the whole round, so speed does not count');
});

test('impossible results are rejected', () => {
  const r = { game: 'wrap', duration: 8000 };
  const ok = { quality: 1, timeMs: 3000, oops: 0 };
  assert.equal(checkResult(r, ok, 3100).quality, 1);
  assert.throws(() => checkResult(r, { ...ok, quality: 1.01 }, 3100));
  assert.throws(() => checkResult(r, { ...ok, quality: '1' }, 3100));
  assert.throws(() => checkResult(r, { ...ok, quality: null }, 3100));
  assert.throws(() => checkResult(r, { ...ok, oops: -1 }, 3100));
  assert.throws(() => checkResult(r, { ...ok, timeMs: 100 }, 3100), /fast/);
  assert.throws(() => checkResult(r, ok, 1000), /early/);
  assert.throws(() => checkResult(r, { quality: 0, timeMs: 0 }, -2000), /early/);
});

test('nicknames are cleaned, shortened and made unique', () => {
  assert.equal(cleanName('  Pekka \n  P\u202e '), 'Pekka P');
  assert.equal([...cleanName('🎄'.repeat(40))].length, 14);
  for (const x of ['', '   ', '\u200b', null, 5, {}]) assert.throws(() => cleanName(x));
  assert.equal(uniqueName('Aino', ['Aino', 'Aino 2']), 'Aino 3');
});

test('ties go to the player with more round wins, and everyone gets their own award', () => {
  const p = (id, score, wins) => ({ id, score, wins, joined: 1, stats: { oops: 5, fast: 1, perfect: 1, best: 90 } });
  const list = [p('a', 500, 2), p('b', 500, 4), p('c', 10, 0), p('d', 9, 0), p('e', 8, 0), p('f', 7, 0)];
  assert.equal(ranking(list)[0].id, 'b');
  const awards = giveAwards(list);
  assert.equal(new Set(Object.values(awards)).size, 6);
  assert.equal(awards.b, 'Saviour of Christmas');
});

test('every minigame on the server exists in the browser code', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  const { INFO } = await import('../public/games.js');
  assert.deepEqual(Object.keys(INFO).sort(), Object.keys(GAMES).sort());
});
