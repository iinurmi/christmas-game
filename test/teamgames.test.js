// Team against team: fair points, whatever the phone or the network is like.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, ROUNDS, botResult, buildRounds, livePoints } from '../src/logic.js';
import { INFO, makeGame, seeded } from '../public/games.js';
import { FAST, sleep, startApp } from './helpers.js';

const VERSUS = Object.keys(GAMES).filter((g) => GAMES[g].teams);
const g = new Proxy({}, {
  get: (_, k) => (k === 'measureText' ? () => ({ width: 50 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}),
  set: () => true,
});

test('every team game has three different team-against-team challenges, and other games none', () => {
  assert.deepEqual(VERSUS, ['tug', 'curling', 'fight', 'shovel']);
  for (const id of Object.keys(INFO)) assert.equal(Boolean(INFO[id].teams), Boolean(GAMES[id].teams), id);
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const rounds = buildRounds(Math.random, undefined, true);
    const live = rounds.map((r) => r.game).filter((x) => VERSUS.includes(x));
    assert.equal(live.length, 3);
    live.forEach((x) => seen.add(x));
    assert.equal(new Set(rounds.map((r) => r.game)).size, ROUNDS);
    for (const rule of ['best', 'lowest']) assert.equal(rounds.filter((r) => r.rule === rule).length, 2);
    assert.ok(buildRounds().every((r) => !GAMES[r.game].teams));
  }
  assert.equal(seen.size, VERSUS.length, 'all of them get their turn');
});

/** Plays with a given frame time, touch delay and network: `rivals` is how strong the others look. */
function play(id, seed, twist, { frame = 16, delay = 0, rivals = () => 0 }) {
  let now = 0;
  let finished = false;
  const env = {
    seed, twist, speed: 1.2, duration: Math.round(GAMES[id].ms / 1.15), color: '#fff', sfx() {}, good() {}, oops() {}, progress() {}, time: () => now, finish: () => { finished = true; },
    teams: () => [0, 1].map((t) => ({ mine: !t, color: `#${t}`, name: `T${t}`, members: [{ name: 'A', color: '#fff', character: t, me: !t, pull: rivals(now) }, { name: 'B', color: '#fff', character: t + 2, me: false, pull: rivals(now) }] })),
  };
  const game = makeGame(id, env);
  // The same intentions for everyone: steady tugs, swipes at a steady pace, and taps at fixed times and places.
  const r = seeded(9);
  const acts = [];
  if (id === 'tug') for (let at = 100; at < env.duration - 200; at += 160) acts.push([at, () => game.down(180, 430)]);
  if (id === 'curling') for (let at = 100; at < env.duration * 0.45; at += 40) acts.push([at, () => { game.down(100, 300); game.move(150, 300); game.up(); }]);
  if (id === 'shovel') for (let at = 300; at < env.duration - 200; at += 330) acts.push([at, () => { game.down(180, 400); game.move(twist ? 260 : 180, 300); game.up(); }]);
  if (id === 'fight') for (let at = 500; at < env.duration - 200; at += 260) { const spot = [64 + Math.floor(r() * 3) * 116, r() < 0.5 ? 172 : 344]; acts.push([at, () => game.down(...spot)]); }
  const events = [...acts.map(([at, fn]) => [at + delay, fn]), ...Array.from({ length: Math.floor(env.duration / frame) }, (_, i) => [i * frame, () => { game.update?.(now); game.draw(g, now); }])].sort((a, b) => a[0] - b[0]);
  for (const [at, fn] of events) { if (finished) break; now = at; fn(); }
  return game.quality();
}

test('a slow phone gives the same result as a fast one', () => {
  for (const id of VERSUS) for (const twist of [false, true]) for (let seed = 1; seed <= 20; seed++) {
    const fast = play(id, seed, twist, { frame: 8 });
    const slow = play(id, seed, twist, { frame: 66 });
    if (id === 'curling') assert.ok(fast > 0.3 && Math.abs(slow - fast) < 0.005, `${slow} ${fast}`); // the ham glides, so the last picture matters a hair
    else assert.equal(slow, fast, `${id}: 15 pictures a second instead of 120`);
    if (id !== 'fight') assert.ok(Math.abs(play(id, seed, twist, { delay: 55 }) - fast) < 0.06);
  }
});

test('late or missing news about the rivals never changes your own result', () => {
  for (const id of VERSUS) for (let seed = 1; seed <= 20; seed++) {
    const smooth = play(id, seed, true, { rivals: (t) => t / 9000 });
    assert.equal(play(id, seed, true, { rivals: () => 0 }), smooth);
    assert.equal(play(id, seed, true, { rivals: (t) => Math.floor(t / 3000) / 3 }), smooth);
  }
});

test('fight: throwing wildly does not win', () => {
  for (const twist of [false, true]) for (let seed = 1; seed <= 20; seed++) {
    const id = 'fight';
    let now = 0;
    const env = { seed, twist, speed: 1.2, duration: 8000, color: '#fff', sfx() {}, good() {}, oops() {}, progress() {}, finish() {}, time: () => now, teams: () => [] };
    const game = makeGame(id, env);
    const r = seeded(seed + 50);
    for (now = 0; now < 8000; now += 80) { game.update(now); game.down(r() * 360, 90 + r() * 330); }
    assert.ok(game.quality() < 0.35, `${id} ${game.quality()}`);
  }
});

test('a result that arrives late or never still counts, and everyone gets the same team points', async () => {
  const s = await startApp({ rooms: { ...FAST, teamGraceMs: 700, scoresMs: 300 } });
  const a = await s.player('A');
  await a.post('games', { games: ['tug'] });
  const others = [];
  for (const name of ['B', 'C', 'D']) others.push(await s.player(name, a.code));
  const all = [a, ...others];
  assert.equal((await a.post('start')).status, 409, 'needs teams');
  await a.post('teams', { size: 2 });
  await a.post('start');
  const st = await a.until((x) => x.phase === 'play');
  const where = { round: 0, game: st.gameNo };
  await sleep(st.round.startAt - st.now + 30);
  // B's connection is bad: nothing but one progress message gets through. C's result comes long after time is up.
  await others[0].post('progress', { ...where, progress: 0.4 });
  const early = { ...where, quality: 0.5, timeMs: 20, oops: 0 };
  await a.post('result', early);
  await others[2].post('result', early);
  await sleep(500);
  assert.equal((await others[1].post('result', { ...early, quality: 0.3 })).status, 200, 'late, but in time');
  const quality = { A: 0.5, B: 0.4, C: 0.3, D: 0.5 };
  const seen = await Promise.all(all.map((p) => p.until((x) => x.phase === 'scores' && x.round.index === 0)));
  for (const x of seen) {
    const strengths = x.teams.map((team) => { const m = x.players.filter((p) => p.team === team.id); return m.reduce((sum, p) => sum + quality[p.name], 0) / m.length; });
    assert.deepEqual(x.teams.map((team) => team.points), livePoints(x.round, strengths));
  }
  await s.stop();
});

test('bots play the new team challenges at full strength', () => {
  const round = { game: 'fight', twist: true, duration: 9000 };
  const average = Array.from({ length: 400 }, () => botResult(round, 0.85).quality).reduce((a, b) => a + b) / 400;
  assert.ok(average > 0.7, String(average));
});
