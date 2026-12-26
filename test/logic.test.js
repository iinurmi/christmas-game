import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, MAX_PLAYERS, buildRounds, checkResult, cleanGames, cleanName, giveAwards, playable, ranking, scoreResult, uniqueName } from '../src/logic.js';

test('a game has 10 different challenges, one bonus in the middle, and a triple last round', () => {
  const seen = new Set();
  const bonusAt = new Set();
  for (let i = 0; i < 500; i++) {
    const r = buildRounds();
    assert.equal(r.length, 10);
    assert.equal(new Set(r.map((x) => x.game)).size, 10);
    r.forEach((x) => seen.add(x.game));
    assert.deepEqual(r.map((x) => x.twist), [...Array(5).fill(false), ...Array(5).fill(true)], 'trickier versions later');
    const at = r.findIndex((x) => x.bonus);
    bonusAt.add(at);
    assert.deepEqual(r.map((x) => x.times), r.map((_, k) => (k === at ? 2 : k === 9 ? 3 : 1)));
    assert.ok(r[9].speed > r[0].speed);
    assert.ok(r.every((x) => x.duration >= 5000 && x.duration <= 10500));
    assert.ok(r.every((x) => GAMES[x.game].minMs < x.duration * 0.55));
  }
  assert.deepEqual([...seen].sort(), playable(Object.keys(GAMES), false).sort(), 'every challenge gets played');
  assert.deepEqual([...bonusAt].sort(), [3, 4, 5, 6]);
});

test('scoring: 60 for quality, 40 for speed, multiplied in special rounds', () => {
  const r = { game: 'wrap', duration: 8000, times: 1 };
  assert.equal(scoreResult(r, { quality: 1, timeMs: 0 }), 100);
  assert.equal(scoreResult(r, { quality: 1, timeMs: 8000 }), 60);
  assert.equal(scoreResult(r, { quality: 0.5, timeMs: 4000 }), 39);
  assert.equal(scoreResult({ ...r, times: 3 }, { quality: 1, timeMs: 0 }), 300);
  assert.equal(scoreResult(r, null), 0);
  assert.equal(scoreResult({ ...r, game: 'drop' }, { quality: 1, timeMs: 8000 }), 100, 'Present Drop lasts the whole round, so speed does not count');
});

test('where the answer is easy, tapping some tenths of a second faster gives clearly more points', () => {
  for (const round of buildRounds(Math.random, ['tree', 'swap'])) {
    const base = GAMES[round.game].pace[0] * round.duration;
    const at = (ms) => scoreResult({ ...round, times: 1 }, { quality: 1, timeMs: base + ms });
    assert.equal(at(0), 100);
    // 100 ms slower on each of the 3 picks, and then 300 ms slower.
    assert.ok(at(0) - at(300) >= 7, `${round.game} ${at(300)}`);
    assert.ok(at(0) - at(900) >= 18, `${round.game} ${at(900)}`);
    assert.ok(at(900) >= 60);
  }
});

test('every pace is a sensible part of the round', () => {
  for (const [id, { pace, minMs, ms }] of Object.entries(GAMES)) if (pace) {
    assert.ok(pace[0] > 0 && pace[0] < pace[1] && pace[1] <= 1, id);
    assert.ok(id === 'roof' || pace[0] * ms >= minMs, `${id}: full speed points must be possible`);
  }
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
  // A full room where nobody earned a special award still has enough titles.
  const idle = Array.from({ length: MAX_PLAYERS }, (_, i) => ({ id: `p${i}`, score: 0, wins: 0, joined: i, stats: { oops: 0, fast: 0, perfect: 0, best: 0 } }));
  const titles = Object.values(giveAwards(idle));
  assert.ok(titles.every(Boolean));
  assert.equal(new Set(titles).size, MAX_PLAYERS);
});

test('there is a different colour for every player', async () => {
  const { COLORS } = await import('../public/art.js');
  assert.equal(new Set(COLORS).size, MAX_PLAYERS);
});

test('every minigame on the server exists in the browser code', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  const { INFO } = await import('../public/games.js');
  assert.deepEqual(Object.keys(INFO).sort(), Object.keys(GAMES).sort());
});

test('only chosen challenges are played, evenly and never twice in a row', () => {
  const all = playable(Object.keys(GAMES), false);
  for (let n = 1; n <= all.length; n++) {
    for (let i = 0; i < 50; i++) {
      const games = all.slice(-n);
      const list = buildRounds(Math.random, games).map((x) => x.game);
      assert.equal(list.length, 10);
      assert.ok(list.every((g) => games.includes(g)));
      assert.equal(new Set(list).size, Math.min(n, 10));
      if (n > 1) assert.ok(list.every((g, k) => g !== list[k - 1]), String(list));
    }
  }
});

test('the choice of challenges is checked', () => {
  assert.deepEqual(cleanGames(['roof', 'drop', 'roof']), ['drop', 'roof']);
  for (const wrong of [undefined, 'drop', {}, [], ['nope'], ['toString'], [1], [['drop']]]) assert.throws(() => cleanGames(wrong));
});
