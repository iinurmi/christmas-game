// Team against team: fair points, whatever the phone or the network is like.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, ROUNDS, botResult, buildRounds, checkThrown, livePoints, yardStrengths } from '../src/logic.js';
import { INFO, makeGame, rawGame, seeded, yardSnow } from '../public/games.js';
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
    teams: () => [0, 1].map((t) => ({ id: t, mine: !t, color: `#${t}`, name: `T${t}`, members: [{ name: 'A', color: '#fff', character: t, me: !t, pull: rivals(now) }, { name: 'B', color: '#fff', character: t + 2, me: false, pull: rivals(now) }] })),
  };
  const game = makeGame(id, env);
  // The same intentions for everyone: steady tugs, swipes at a steady pace, and taps at fixed times and places.
  const r = seeded(9);
  const acts = [];
  if (id === 'tug') for (let at = 100; at < env.duration - 200; at += 160) acts.push([at, () => game.down(180, 430)]);
  if (id === 'curling') for (let at = 100; at < env.duration * 0.45; at += 40) acts.push([at, () => { game.down(100, 300); game.move(150, 300); game.up(); }]);
  if (id === 'shovel') for (let at = 300; at < env.duration - 200; at += 330) acts.push([at, () => { game.down(180, 400); game.move(180, 300); game.up(); }]);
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
    // A shovelful at the very edge of an umbrella can go either way: at most two of about 30 here.
    if (id !== 'fight') assert.ok(Math.abs(play(id, seed, twist, { delay: 55 }) - fast) < (id === 'shovel' ? 0.065 : 0.06));
  }
});

test('late or missing news about the rivals never changes your own result', () => {
  for (const id of VERSUS) for (let seed = 1; seed <= 20; seed++) {
    const smooth = play(id, seed, true, { rivals: (t) => t / 9000 });
    assert.equal(play(id, seed, true, { rivals: () => 0 }), smooth);
    assert.equal(play(id, seed, true, { rivals: (t) => Math.floor(t / 3000) / 3 }), smooth);
  }
});

/** Not My Snow with three rivals, for swiping at will. */
function snowGame(twist, seed = 1) {
  const s = { now: 0, oops: 0 };
  s.env = {
    seed, twist, speed: 1.2, duration: 8000, color: '#fff', sfx() {}, good() {}, oops() { s.oops++; }, progress() {}, finish() {}, time: () => s.now,
    teams: () => [4, 7, 2, 5].map((id) => ({ id, mine: id === 7, name: 'T' + id, color: '#' + id, members: [{ me: id === 7, name: 'A', color: '#fff', character: 1, pull: 0.5, thrown: {} }] })),
  };
  s.game = rawGame('shovel', s.env);
  s.swipe = (from, to) => { s.now += 250; s.game.down(...from); s.game.move(...to); s.game.up(); };
  return s;
}

test('shovel: the snow lands in the yard you swipe at', () => {
  const s = snowGame(false);
  s.swipe([180, 430], [130, 330]); // towards the left yard
  s.swipe([180, 430], [180, 330]); // straight up
  s.swipe([180, 430], [230, 330]); // towards the right yard
  s.swipe([300, 430], [300, 340]); // straight up, on the right
  const n = s.game.quality() / 4;
  assert.deepEqual(s.game.thrown(), { 4: n, 2: n, 5: 2 * n }, 'rivals from left to right are 4, 2 and 5');
  s.swipe([180, 430], [180, 420]);
  s.swipe([180, 330], [180, 430]);
  assert.equal(s.game.quality(), 4 * n, 'too short, and the wrong way');
  for (const d of ['left', 'left', 'left', 'up']) { s.now += 250; s.game.key(d); }
  assert.equal(s.game.thrown()[4], 2 * n, 'arrow keys choose a yard too');
});

test('shovel: snow bounces off an open umbrella, and another yard is always free', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = snowGame(true, seed);
    let blocked = 0;
    while (s.now < 7400) {
      const before = s.oops;
      s.swipe([180, 430], [180, 330]);
      if (s.oops === before) continue;
      blocked++;
      const done = s.game.quality();
      s.swipe([60, 430], [60, 330]);
      assert.ok(s.game.quality() > done, 'the next yard is open');
    }
    const thrown = Object.values(s.game.thrown()).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(thrown - s.game.quality()) < 1e-9, 'blocked snow counts for nothing');
    assert.equal(s.oops, blocked);
  }
});

test('shovel: the cleanest yard wins, and phones and the server agree on it', () => {
  const team = (id, work, thrown = {}) => ({ id, work, thrown });
  const same = (teams) => {
    const strengths = yardStrengths(teams);
    yardSnow(teams).forEach((snow, i) => { if (teams[i].work) assert.ok(Math.abs(1 - snow - strengths[i]) < 0.011); });
    return strengths;
  };
  const [a, b] = same([team(0, 0.6, { 1: 0.6 }), team(1, 0.5, { 0: 0.5 })]);
  assert.ok(a > b, 'with two teams the better shoveller wins');
  const aimed = same([team(0, 0.6, { 1: 0.6 }), team(1, 0.6, { 0: 0.6 }), team(2, 0.6, { 0: 0.6 })]);
  assert.ok(aimed[2] > aimed[1] && aimed[1] > aimed[0], 'being aimed at costs');
  const ganged = same([team(0, 0.9, { 1: 0.9 }), team(1, 0.2, { 0: 0.2 }), team(2, 0.2, { 0: 0.2 })]);
  assert.equal(Math.max(...ganged), ganged[0], 'a much better shoveller wins anyway');
  assert.deepEqual(yardStrengths([team(0, 0), team(1, 0)]), [0, 0], 'doing nothing gives nothing');
  const r = seeded(3);
  for (let i = 0; i < 300; i++) {
    const teams = [0, 1, 2, 3].map((id) => { const work = r(); return team(id, work, { [(id + 1) % 4]: work / 2, [(id + 2) % 4]: work / 2 }); });
    for (const x of same(teams)) assert.ok(x >= 0 && x <= 1);
  }
});

test('shovel: throwing twice as fast as the other team empties your yard, and less snow gives more points', () => {
  const two = [{ id: 0, work: 0.5, thrown: { 1: 0.5 } }, { id: 1, work: 0.25, thrown: { 0: 0.25 } }];
  assert.deepEqual(yardSnow(two), [0.31, 0.5]);
  assert.deepEqual(livePoints({ game: 'shovel', times: 1 }, yardStrengths(two)), [69, 50]);
  assert.deepEqual(livePoints({ game: 'shovel', times: 2 }, yardStrengths(two)), [138, 100]);
});

test('tug: the harder version stops once or twice, long enough to notice and never at the very end', () => {
  const counts = new Set();
  for (let seed = 1; seed <= 200; seed++) for (const duration of [7480, 8260]) {
    let now = 0;
    const sounds = [];
    const game = rawGame('tug', { seed, twist: true, speed: 1.3, duration, color: '#fff', sfx: (x) => sounds.push([now, x]), good() {}, oops() {}, progress() {}, finish() {}, time: () => now });
    for (; now <= duration; now += 20) game.draw(g, now);
    const starts = sounds.filter(([, x]) => x === 'oops').map(([t]) => t);
    const ends = sounds.filter(([, x]) => x === 'good').map(([t]) => t);
    counts.add(starts.length);
    assert.equal(starts.length, ends.length, 'every stop ends in time');
    starts.forEach((t, i) => {
      assert.ok(t >= 1200 && ends[i] - t >= 960 && ends[i] - t <= 1440 && ends[i] <= duration - 600, `${seed}: ${t}-${ends[i]}`);
      if (i) assert.ok(t - ends[i - 1] >= 460, 'time to pull in between');
    });
  }
  assert.deepEqual([...counts].sort(), [1, 2]);
});

test('fight: the quicker the hit, the more points, down to every 0.02 seconds', () => {
  for (const twist of [false, true]) for (let seed = 1; seed <= 20; seed++) {
    // The first one to peek out is always a rival, at 300 ms.
    const hitAfter = (ms) => Math.max(...[64, 180, 296].flatMap((x) => [172, 344].map((y) => { // one of the six holes, each tried in a new game
      let now = 0;
      const game = rawGame('fight', { seed, twist, speed: 1, duration: 9000, color: '#fff', sfx() {}, good() {}, oops() {}, progress() {}, finish() {}, time: () => now, teams: () => [] });
      now = 300 + ms;
      game.down(x, y);
      return game.quality();
    })));
    for (let ms = 20; ms < 580; ms += 20) assert.ok(hitAfter(ms) > hitAfter(ms + 20) && hitAfter(ms + 20) > 0, `${seed}: ${ms}`);
  }
});

test('fight: of two teams that hit everybody, the one that is a bit faster per throw wins', () => {
  const playAll = (seed, reaction) => {
    let now = 0;
    const game = rawGame('fight', { seed, twist: false, speed: 1.2, duration: 8000, color: '#fff', sfx() {}, good() {}, oops() {}, progress() {}, finish() {}, time: () => now, teams: () => [] });
    const step = 620 / 1.2;
    const r = seeded(seed); // the same layout as in the game
    const holes = [];
    for (let at = 300; at + 1250 / 1.2 < 7900; at += step) {
      const free = [0, 1, 2, 3, 4, 5].filter((h) => !holes.slice(-3).includes(h));
      holes.push(free[Math.floor(r() * free.length)]);
      r();
      r();
      now = at + reaction;
      game.down(64 + (holes.at(-1) % 3) * 116, holes.at(-1) < 3 ? 172 : 344);
    }
    return game.quality();
  };
  for (let seed = 1; seed <= 20; seed++) {
    const [fast, slow] = [playAll(seed, 380), playAll(seed, 400)];
    assert.ok(slow > 0.5 && fast > slow, `${seed}: ${fast} ${slow}`);
    assert.equal(livePoints({ game: 'fight', times: 1 }, [slow, fast])[1], 100);
  }
});

test('shovel: impossible throws are refused', () => {
  assert.deepEqual(checkThrown(undefined, 0.5, [1, 2]), {});
  assert.deepEqual(checkThrown({ 1: 0.2, 2: 0.3 }, 0.5, [1, 2]), { 1: 0.2, 2: 0.3 });
  for (const wrong of [{ 1: 0.6 }, { 0: 0.1 }, { 1: -0.1 }, { 1: '0.1' }, { 1: null }, [0.1], 'x', null, { 1: 0.3, 2: 0.3 }]) assert.throws(() => checkThrown(wrong, 0.5, [1, 2]));
});

test('shovel: aimed snow decides the points on the server', async () => {
  const s = await startApp({ rooms: { ...FAST, teamGraceMs: 700, scoresMs: 300 } });
  const a = await s.player('A');
  await a.post('games', { games: ['shovel'] });
  const all = [a];
  for (const name of ['B', 'C', 'D', 'E', 'F']) all.push(await s.player(name, a.code));
  await a.post('teams', { size: 2 });
  await a.post('start');
  const st = await a.until((x) => x.phase === 'play');
  const where = { round: 0, game: st.gameNo };
  await sleep(st.round.startAt - st.now + 30);
  const [first, second, third] = st.teams.map((x) => x.id);
  const teamOf = (p) => st.players.find((x) => x.name === 'ABCDEF'[all.indexOf(p)]).team;
  const wrong = await a.post('progress', { ...where, progress: 0.2, thrown: { [teamOf(a)]: 0.1 } });
  assert.equal(wrong.status, 400, 'nobody throws into their own yard');
  // Everybody shovels as much, but the first team gets the snow of both others.
  const target = { [first]: second, [second]: first, [third]: first };
  await a.post('progress', { ...where, progress: 0.2, thrown: { [target[teamOf(a)]]: 0.2 } });
  await sleep(50);
  assert.ok(all[1].states.some((x) => x.type === 'progress' && x.thrown[target[teamOf(a)]] === 0.2), 'the others see it live');
  for (const p of all) assert.equal((await p.post('result', { ...where, quality: 0.5, timeMs: 20, oops: 0, thrown: { [target[teamOf(p)]]: 0.5 } })).status, 200);
  const end = await a.until((x) => x.phase === 'scores' && x.round.index === 0);
  const points = Object.fromEntries(end.teams.map((x) => [x.id, x.points]));
  await s.stop();
  // 50 at the start, 25 more for shovelling at half of the top speed, and less for what the others threw in.
  assert.deepEqual([points[third], points[second], points[first]], [75, 69, 63].map((x) => x * end.round.times));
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
  assert.ok(average > 0.42 && average < 0.6, String(average)); // like a person who hits most of them in about 0.4 seconds
});
