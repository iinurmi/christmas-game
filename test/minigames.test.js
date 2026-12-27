// Plays the real minigame code without a screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { INFO, NAMES, SHAPES, cardText, drawGuide, lift, likeness, makeGame, rawGame, seeded } from '../public/games.js';
import { GAMES } from '../src/logic.js';

// A stand-in canvas that accepts every drawing command.
const g = new Proxy({}, {
  get: (_, k) => (k === 'measureText' ? () => ({ width: 50 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}),
  set: () => true,
});
function setup(id, seed, twist, make = rawGame) {
  let now = 0;
  const log = { finished: false, oops: 0 };
  const env = {
    seed, twist, speed: 1.45, duration: Math.round(GAMES[id].ms / 1.27), color: '#fff', sfx() {}, good() {}, progress() {},
    teams: () => [0, 1, 2].map((id) => ({ id, name: `T${id}`, mine: id === 1, color: `#${id}`, members: [0, 1].map((k) => ({ name: `P${id}${k}`, color: '#fff', character: id * 2 + k, me: id === 1 && !k, pull: Math.min(1, now / 20000) })) })),
    time: () => now, oops: () => { log.oops++; }, finish: () => { log.finished = true; },
  };
  const game = make(id, env);
  return { game, log, env, tick: (t, paint = true) => { now = t; game.update?.(t); if (paint) game.draw(g, t); } };
}

for (const id of Object.keys(INFO)) {
  test(`${id}: draws, scores 0 when nothing is done, and stays between 0 and 1`, () => {
    for (let seed = 1; seed <= 60; seed++) for (const twist of [false, true]) {
      const { game, tick, env } = setup(id, seed, twist, makeGame);
      for (let t = 0; t <= env.duration; t += 100) tick(t);
      if (id !== 'drop') assert.equal(game.quality(), 0);
      let r = seed;
      const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 80; i++) {
        game.down?.(rnd() * 360, rnd() * 520);
        game.move?.(rnd() * 360, rnd() * 520);
        game.up?.();
        game.key?.(['left', 'right', 'up', 'down', 'space'][i % 5]);
        assert.ok(game.quality() >= 0 && game.quality() <= 1);
      }
    }
  });
}

test('trying always gives some points, and a better result always gives more', () => {
  for (const id of Object.keys(INFO).filter((x) => !INFO[x].teams)) for (const twist of [false, true]) {
    const { game } = setup(id, 1, twist, makeGame);
    game.down(5, 5, 1);
    game.up?.(1);
    assert.ok(game.quality() >= 0.2 && game.quality() <= 1, `${id} ${game.quality()}`);
  }
  assert.equal(lift(1), 1);
  for (let q = 0; q < 1; q += 0.01) assert.ok(lift(q + 0.01) > lift(q));
});

test('ham: a mouse bonked early gives more than one bonked next to the ham', () => {
  const tapAt = (when) => {
    let least = 1; // of the hits: other mice may still be further away
    for (let x = 20; x < 360; x += 40) for (let y = 20; y < 520; y += 40) {
      const s = setup('ham', 3, false);
      s.tick(when);
      s.game.down(x, y);
      if (s.game.quality()) least = Math.min(least, s.game.quality());
    }
    return least;
  };
  const [early, late] = [tapAt(600), tapAt(250 + 2300 / 1.45 - 60)];
  assert.ok(late > 0 && early > late * 1.4, `${early} ${late}`);
});

test('games that can be solved by trying reach a full or near-full score', () => {
  for (let seed = 1; seed <= 40; seed++) for (const twist of [false, true]) {
    // Try each input on a fresh copy, keep the ones that don't cause a mistake.
    const inputs = {
      list: Array.from({ length: 10 }, (_, i) => (x) => x.down(60 + (i % 2) * 166, 100 + Math.floor(i / 2) * 86)),
      wrap: ['up', 'right', 'down', 'left'].map((d) => (x) => x.key(d)),
      candles: Array.from({ length: 12 }, (_, i) => (x) => x.down(15 + i * 30, 300)),
      tree: [0, 1, 2, 3, 4].map((i) => (x) => x.down(36 + i * 72, 450)),
    };
    for (const [id, options] of Object.entries(inputs)) {
      const done = [];
      for (let step = 0; step < 12; step++) {
        const good = options.find((o) => {
          const s = setup(id, seed, twist);
          s.tick(3000);
          done.forEach((d) => d(s.game));
          const before = s.game.quality();
          o(s.game);
          return s.log.oops === 0 && s.game.quality() > before;
        });
        if (!good) break;
        done.push(good);
      }
      const s = setup(id, seed, twist);
      s.tick(3000);
      done.forEach((d) => d(s.game));
      assert.equal(s.game.quality(), 1, `${id} seed ${seed}`);
      assert.ok(s.log.finished);
    }
  }
});

test('roof: a perfect stop is possible in every layout', () => {
  for (let seed = 1; seed <= 100; seed++) for (const twist of [false, true]) {
    let best = 0;
    for (let t = 0; t < 5500; t += 4) {
      const s = setup('roof', seed, twist);
      s.tick(t);
      s.game.down(0, 0);
      best = Math.max(best, s.game.quality());
    }
    assert.equal(best, 1);
  }
});

test('the same seed gives the same layout on every phone', () => {
  const play = () => { const s = setup('lights', 77, false); s.tick(500); for (let x = 0; x < 360; x += 30) for (let y = 0; y < 520; y += 30) s.game.down(x, y); return [s.game.quality(), s.log.oops]; };
  assert.deepEqual(play(), play());
});

test('picture guides draw for both versions', () => {
  for (const id of Object.keys(INFO)) for (const twist of [false, true]) for (let t = 0; t < 3200; t += 50) drawGuide(g, id, twist, 326, t);
});

test('only the less obvious challenges have a picture', () => {
  const has = (twist) => Object.keys(INFO).filter((id) => drawGuide(g, id, twist, 326, 0)).sort();
  assert.deepEqual(has(false), ['candles', 'curling', 'delivery', 'drop', 'globe', 'lights', 'list', 'shop']);
  assert.deepEqual(has(true), ['candles', 'curling', 'delivery', 'drop', 'fight', 'globe', 'ham', 'lights', 'list', 'pekoni', 'shop', 'shovel', 'tug', 'wrap']);
});

test('cards stay short, and only mention a change to players who saw the other version', () => {
  for (const id of Object.keys(INFO)) for (const twist of [false, true]) {
    const fresh = cardText(id, twist, false);
    assert.equal(fresh.note, '');
    assert.ok(fresh.line.split(' ').length <= 3, fresh.line);
    assert.ok(cardText(id, twist, true).note.split(' ').length <= 3);
    assert.ok(cardText(id, true, true).note, 'a changed version always says what changed');
  }
  assert.equal(cardText('candles', true, false).line, 'tallest first', 'a different rule is always explained');
});

test('board: jumping just before each cliff clears them all, never jumping clears none', () => {
  for (let seed = 1; seed <= 60; seed++) for (const twist of [false, true]) {
    // Find the cliffs by watching where a run without jumps fails.
    const probe = setup('board', seed, twist);
    const cliffs = [];
    for (let t = 0, seen = 0; t < probe.env.duration; t += 5) { probe.tick(t); if (probe.log.oops > seen) { seen++; cliffs.push(t); } }
    assert.equal(cliffs.length, 6);
    const s = setup('board', seed, twist);
    for (let t = 0; t < s.env.duration; t += 10) { s.tick(t); if (cliffs.some((c) => Math.abs(c - 110 - t) <= 5)) s.game.down(0, 0); }
    assert.equal(s.game.quality(), 1, `seed ${seed}`);
    assert.ok(s.log.finished);
  }
});

/** The rider's lean, read from the drawing like a player does. The first rotation is the rider; the face may rotate after it. */
function leanOf(game, t) {
  let lean = null;
  game.draw(new Proxy({}, {
    get: (_, k) => (k === 'rotate' ? (a) => { lean ??= a / 1.15; } : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}),
    set: () => true,
  }), t);
  return lean;
}

test('deer: a player with ordinary, imprecise reactions can hold on', () => {
  const run = (seed, twist) => {
    const s = setup('deer', seed, twist);
    const rnd = seeded(seed * 7919);
    const wobble = () => (rnd() + rnd() + rnd() - 1.5) * 1.4;
    const leans = [];
    let held = 0;
    let last = -999;
    let stayed = 0;
    for (let t = 0; t <= s.env.duration && !s.log.finished; t += 16) {
      s.tick(t);
      stayed = Math.max(0, (t - 1600) / (s.env.duration - 1610));
      leans.push(leanOf(s.game, t));
      if (t < 440 || t % 64) continue;
      const i = leans.length - 1 - Math.round((290 * (1 + wobble() * 0.2)) / 16);
      const old = leans[i] ?? 0;
      const guess = old + (old - (leans[i - 5] ?? old)) * 2.1 + wobble() * 0.18;
      const want = Math.abs(guess) > 0.15 ? -Math.sign(guess) : 0;
      if (want === held || t - last <= 150) continue;
      if (held) s.game.up(1);
      if (want) s.game.down(want < 0 ? 0 : 360, 0, 1);
      held = want;
      last = t;
    }
    return { stayed, quality: s.game.quality() };
  };
  const avg = (twist, what) => Array.from({ length: 60 }, (_, i) => run(i + 1, twist)[what]).reduce((a, b) => a + b) / 60;
  const result = { easy: avg(false, 'stayed'), hard: avg(true, 'stayed') };
  const points = { easy: avg(false, 'quality'), hard: avg(true, 'quality') };
  console.log('deer average', { stayed: result, points });
  assert.ok(points.easy > 0.55 && points.hard > 0.4 && points.hard < points.easy, JSON.stringify(points));
  assert.ok(result.easy > 0.7, JSON.stringify(result));
  assert.ok(result.hard > 0.4 && result.hard < result.easy, JSON.stringify(result));
});

test('deer: of two riders who both stay on, the steadier one gets more points', () => {
  // Both react to the same lean; one corrects early, the other only when already far over.
  const ride = (seed, limit) => {
    const s = setup('deer', seed, false);
    let held = 0;
    for (let t = 0; t <= s.env.duration && !s.log.finished; t += 5) {
      s.tick(t);
      const lean = leanOf(s.game, t);
      const want = Math.abs(lean) > limit ? -Math.sign(lean) : 0;
      if (want === held) continue;
      if (held) s.game.up(1);
      if (want) s.game.down(want < 0 ? 0 : 360, 0, 1);
      held = want;
    }
    return { fell: s.log.finished, quality: s.game.quality() };
  };
  for (let seed = 1; seed <= 20; seed++) {
    const steady = ride(seed, 0.05);
    const wobbly = ride(seed, 0.4);
    assert.ok(!steady.fell && !wobbly.fell, `seed ${seed}`);
    assert.ok(steady.quality > wobbly.quality + 0.03 && wobbly.quality >= 0.5, `seed ${seed} ${steady.quality} ${wobbly.quality}`);
  }
});

test('deer: holding one side all the time falls off, and lifting one thumb keeps the other', () => {
  const at = (steps) => {
    const s = setup('deer', 3, false);
    for (let t = 0; t <= 1500 && !s.log.finished; t += 5) { s.tick(t); steps[t]?.(s.game); }
    return { lean: leanOf(s.game, 1500), fell: s.log.finished };
  };
  for (const start of [(d) => d.down(0, 0, 1), (d) => d.key('left')]) {
    const { lean, fell } = at({ 0: start });
    assert.ok(fell && lean < 0);
  }
  for (const start of [(d) => d.down(360, 0, 1), (d) => d.key('right')]) {
    const { lean, fell } = at({ 0: start });
    assert.ok(fell && lean > 0);
  }
  // Letting go stops the pull: this rider would have fallen to the right.
  assert.ok(at({ 0: (d) => d.key('right'), 50: (d) => d.keyUp('right') }).lean < 0);
  // The left thumb lands before the right one lifts.
  assert.ok(at({ 0: (d) => d.down(360, 0, 1), 50: (d) => d.down(0, 0, 2), 100: (d) => d.up(1) }).lean < 0);
});

test('chute: steering at the chimney lands on it, not steering scores nothing', () => {
  let total = 0;
  for (let seed = 1; seed <= 60; seed++) for (const twist of [false, true]) {
    const target = 80 + seeded(seed)() * 200;
    const s = setup('chute', seed, twist);
    s.game.down(target, 0);
    for (let t = 0; t <= s.env.duration; t += 16) s.tick(t);
    assert.ok(s.log.finished);
    total += s.game.quality();
  }
  console.log('chute average when only holding on the chimney', total / 120);
  assert.ok(total / 120 > 0.7);
});

test('shop: only the cheapest of each kind fits the budget, and it can always be solved', () => {
  for (let seed = 1; seed <= 100; seed++) for (const twist of [false, true]) {
    const n = twist ? 4 : 3;
    const cells = Array.from({ length: n * 3 }, (_, i) => [60 + (i % 3) * 114, 150 + Math.floor(i / 3) * (twist ? 88 : 112)]);
    let ways = 0;
    const pick = (start, chosen) => {
      if (chosen.length === n) {
        const s = setup('shop', seed, twist);
        chosen.forEach((c) => s.game.down(...c));
        if (s.game.quality() === 1) { ways++; assert.ok(s.log.finished); }
        return;
      }
      for (let i = start; i < cells.length; i++) pick(i + 1, [...chosen, cells[i]]);
    };
    pick(0, []);
    assert.equal(ways, 1, `seed ${seed}`);
  }
});

test('snowball: leading the target hits it, so a full score is possible', () => {
  for (let seed = 1; seed <= 60; seed++) for (const twist of [false, true]) {
    const s = setup('snowball', seed, twist);
    const r = seeded(seed);
    const [a, b, sp] = [r() * 6, r() * 6, 1.45];
    const at = (t) => [180 + Math.sin(a + (t / 1500) * sp) * 95 + Math.sin(b + (t / 640) * sp) * (twist ? 45 : 22), 170 + Math.sin(b + (t / 900) * sp) * (twist ? 75 : 30)];
    for (let t = 0; t < s.env.duration && !s.log.finished; t += 16) { s.tick(t); s.game.down(...at(t + 420)); }
    assert.equal(s.game.quality(), 1);
  }
});

test('draw: good copies score high, wrong shapes and scribbles score low', () => {
  const r = seeded(5);
  const names = Object.keys(SHAPES);
  const table = {};
  for (const name of names) {
    const shape = SHAPES[name];
    assert.ok(likeness([shape], shape) > 0.98, name);
    const small = shape.map(([x, y]) => [x * 0.6 + 90, y * 0.6 + 40]);
    assert.ok(likeness([small], shape) > 0.95, 'size and place do not matter');
    const shaky = shape.map(([x, y]) => [x + (r() - 0.5) * 18, y + (r() - 0.5) * 18]);
    const others = names.filter((n) => n !== name).map((n) => likeness([SHAPES[n]], shape));
    const scribble = Array.from({ length: 60 }, () => [r() * 200, r() * 200]);
    table[name] = { shaky: likeness([shaky], shape), bestWrong: Math.max(...others), scribble: likeness([scribble], shape), line: likeness([[[0, 100], [200, 100]]], shape) };
    assert.ok(table[name].shaky > 0.7, `${name} shaky ${table[name].shaky}`);
    assert.ok(table[name].scribble < 0.5 && table[name].line < 0.3, `${name} ${JSON.stringify(table[name])}`);
    assert.ok(table[name].bestWrong < table[name].shaky - 0.1, `${name} ${JSON.stringify(table[name])}`);
  }
  console.log(JSON.stringify(table));
});

test('list: 10 different names per round, and everyone gets a turn at nice and naughty', () => {
  const nice = new Set();
  const naughty = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const shown = [];
    const pen = new Proxy({}, { get: (_, k) => (k === 'fillText' ? (x) => { if (NAMES.includes(x)) shown.push(x); } : k === 'measureText' ? () => ({ width: 50 }) : () => {}), set: () => true });
    setup('list', seed, false).game.draw(pen, 0);
    assert.equal(new Set(shown).size, 10);
    shown.forEach((name, i) => {
      const s = setup('list', seed, false);
      s.game.down(60 + (i % 2) * 166, 100 + Math.floor(i / 2) * 86);
      (s.log.oops ? naughty : nice).add(name);
    });
  }
  assert.equal(nice.size, NAMES.length);
  assert.equal(naughty.size, NAMES.length);
});

test('brush: rubbing every tooth cleans them all, holding still cleans nothing', () => {
  for (let seed = 1; seed <= 30; seed++) for (const twist of [false, true]) {
    const s = setup('brush', seed, twist);
    s.tick(100);
    s.game.down(180, 300);
    for (let i = 0; i < 20; i++) s.game.move(180, 300);
    assert.equal(s.game.quality(), 0);
    for (let t = 200, i = 0; t < s.env.duration && !s.log.finished; t += 16, i++) {
      s.tick(t);
      const across = Math.abs(((i * 30) % 640) - 320); // slow sweeps, a bit lower each time
      s.game.move(20 + across, [280, 312, 354, 386][Math.floor((i * 30) / 320) % 4]);
    }
    assert.equal(s.game.quality(), 1, `seed ${seed}`);
    assert.ok(s.log.finished);
  }
});

test('ham: bonking every mouse and no kitten gives a full score', () => {
  for (let seed = 1; seed <= 6; seed++) for (const twist of [false, true]) {
    const s = setup('ham', seed, twist);
    // Finds the mice like a player does: by tapping on a copy and seeing if it helps.
    const taps = [];
    for (let t = 0; t < s.env.duration && !s.log.finished; t += 100) {
      s.tick(t);
      const before = s.game.quality();
      for (let x = 20; x < 360 && t % 300 === 0; x += 40) for (let y = 20; y < 520; y += 40) {
        const c = setup('ham', seed, twist);
        taps.forEach(([at, a, b]) => { c.tick(at); c.game.down(a, b); });
        c.tick(t);
        const was = c.game.quality();
        c.game.down(x, y);
        if (c.game.quality() > was) { s.game.down(x, y); taps.push([t, x, y]); }
      }
      assert.ok(s.game.quality() >= before);
    }
    assert.ok(s.game.quality() > 0.99, `seed ${seed} ${s.game.quality()}`);
    assert.ok(s.log.finished);
  }
});

test('sprout: good timing gives a full score, tapping wildly does not', () => {
  let wild = 0;
  for (let seed = 1; seed <= 60; seed++) for (const twist of [false, true]) {
    const r = seeded(seed);
    if (twist) for (let i = 0; i < 5; i++) r(); // the shuffle of the high throws
    const s = setup('sprout', seed, twist);
    const gap = (s.env.duration - 2000) / 5;
    const times = Array.from({ length: 6 }, (_, i) => 1500 + i * gap + (i ? (r() - 0.5) * 160 : 0));
    const m = setup('sprout', seed, twist);
    for (let t = 0; t < s.env.duration; t += 10) {
      if (!s.log.finished) { s.tick(t); if (times.some((k) => Math.abs(k - t) <= 5)) s.game.down(0, 0); }
      if (!m.log.finished) { m.tick(t); if (t % 130 === 0) m.game.down(0, 0); }
    }
    assert.equal(s.game.quality(), 1, `seed ${seed}`);
    assert.ok(s.log.finished);
    wild += m.game.quality() / 120;
  }
  console.log('sprout average when tapping wildly', wild);
  assert.ok(wild < 0.5);
});

test('sprout: the closer to the right moment, the more points, both early and late', () => {
  const play = (off) => {
    const s = setup('sprout', 1, false);
    const r = seeded(1);
    const gap = (s.env.duration - 2000) / 5;
    const times = Array.from({ length: 6 }, (_, i) => Math.round(1500 + i * gap + (i ? (r() - 0.5) * 160 : 0)) + off);
    for (let t = 0; t < s.env.duration && !s.log.finished; t++) { s.tick(t); if (times.includes(t)) s.game.down(0, 0); }
    return s.game.quality();
  };
  for (const dir of [-1, 1]) {
    const [perfect, close, far, missed] = [0, 100, 160, 200].map((ms) => play(dir * ms));
    assert.equal(perfect, 1);
    assert.ok(perfect > close && close > far && far > 0.2, `${perfect} ${close} ${far}`);
    assert.equal(missed, 0);
  }
});

test('hockey: a corner is always open for a player who waits, and wide shots never score', () => {
  for (let seed = 1; seed <= 60; seed++) for (const twist of [false, true]) {
    const a = seeded(seed)() * 6;
    const s = setup('hockey', seed, twist);
    const w = setup('hockey', seed, twist);
    const flick = (game, dx) => { game.down(180, 420); game.move(180 + dx, 320); game.up(); };
    for (let t = 0; t < s.env.duration; t += 16) {
      w.tick(t);
      flick(w.game, 90);
      if (s.log.finished) continue;
      s.tick(t);
      const goalie = Math.sin(a + ((t + 400) / (twist ? 360 : 560)) * 1.45);
      if (Math.abs(goalie) > 0.3) flick(s.game, goalie > 0 ? -25 : 25);
    }
    assert.equal(s.game.quality(), 1, `seed ${seed}`);
    assert.ok(s.log.finished);
    assert.equal(w.game.quality(), 0);
  }
});

test('candy: 7 taps a second finishes in time, and no one is faster than the server allows', () => {
  for (const twist of [false, true]) {
    const s = setup('candy', 1, twist);
    for (let t = 0; t < s.env.duration && !s.log.finished; t += 143) { s.tick(t); s.game.down(0, 0); }
    assert.equal(s.game.quality(), 1);
    const quick = setup('candy', 1, twist);
    let t = 0;
    for (; !quick.log.finished; t += 5) { quick.tick(t); quick.game.down(0, 0); }
    assert.ok(t >= GAMES.candy.minMs, `${t}`);
  }
});

test('traffic: steering to the gap in time clears every wave, also on ice', () => {
  for (let seed = 1; seed <= 100; seed++) for (const twist of [false, true]) {
    const r = seeded(seed);
    let free = 1;
    const lanes = Array.from({ length: 7 }, () => { free = [0, 1, 2].filter((k) => k !== free)[Math.floor(r() * 2)]; r(); r(); r(); return free; });
    const s = setup('traffic', seed, twist);
    const gap = (s.env.duration - 1950) / 6;
    for (let t = 0; t <= s.env.duration && !s.log.finished; t += 16) {
      s.tick(t);
      const next = lanes.findIndex((_, i) => 1500 + i * gap > t - 20);
      if (next >= 0 && t > 1500 + (next - 1) * gap + 150) s.game.down([60, 180, 300][lanes[next]], 0); // reacts 150 ms after the last wave
    }
    assert.equal(s.game.quality(), 1, `seed ${seed} ${twist}`);
    assert.ok(s.log.finished);
  }
});

test('traffic: a player who needs 0.45 seconds to react can still clear the fastest icy road', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const r = seeded(seed);
    let free = 1;
    const lanes = Array.from({ length: 7 }, () => { free = [0, 1, 2].filter((k) => k !== free)[Math.floor(r() * 2)]; r(); r(); r(); return free; });
    const s = setup('traffic', seed, true);
    const gap = (s.env.duration - 1950) / 6;
    const steerAt = (i) => 1500 + i * gap - 900 / s.env.speed + 450; // the traffic comes into view, and 0.45 s later the player steers
    for (let t = 0; t <= s.env.duration && !s.log.finished; t += 16) {
      s.tick(t);
      const seen = lanes.findLastIndex((_, i) => t >= steerAt(i));
      if (seen >= 0) s.game.down([60, 180, 300][lanes[seen]], 0);
    }
    assert.equal(s.game.quality(), 1, `seed ${seed}`);
  }
});

test('railway: every track can be repaired with a few taps, and then the train does its lap', () => {
  for (let seed = 1; seed <= 300; seed++) for (const twist of [false, true]) {
    const s = setup('railway', seed, twist);
    s.tick(100);
    let taps = 0;
    for (let i = 0; i < 20; i++) {
      const at = [54 + (i % 4) * 84, 118 + Math.floor(i / 4) * 84];
      // Turns each piece on a copy first, to see how many taps it needs (0 for pieces that are fine).
      const c = setup('railway', seed, twist);
      let need = 0;
      for (let k = 1; k <= 3 && !need; k++) { c.game.down(...at); if (c.game.quality() > 0) need = k; }
      for (let k = 0; k < need; k++) s.game.down(...at);
      taps += need;
    }
    assert.equal(s.game.quality(), 1, `seed ${seed}`);
    assert.equal(s.log.oops, 0);
    assert.ok(taps >= (twist ? 6 : 5) && taps <= (twist ? 9 : 8), `${taps} taps`);
    s.tick(1300);
    assert.ok(!s.log.finished, 'the train is still on its way');
    s.game.down(54, 118); // tapping during the lap changes nothing
    assert.equal(s.game.quality(), 1);
    s.tick(1450);
    assert.ok(s.log.finished);
  }
});

test('porridge: an ordinary player fills the pot in time, spilling loses milk, and nobody beats the server limit', () => {
  // Drags each carton to `aim`, taking `carry` ms, and shakes it by `jerk` units per frame.
  const cook = (seed, twist, { carry, jerk, aim }) => {
    const s = setup('porridge', seed, twist);
    let t = 0;
    for (let i = 0; i < 6 && !s.log.finished; i++) {
      for (const end = t + carry; t < end; t += 16) s.tick(t);
      s.game.down(35 + i * 58, 100);
      for (const end = t + carry; t < end; t += 16) s.tick(t);
      s.game.move(132, 260);
      s.tick((t += 16));
      for (let n = 0; n < 200 && !s.log.finished && t < s.env.duration; n++) {
        const before = s.game.quality();
        s.game.move(aim, 260 + (n % 2 ? jerk : 0));
        s.tick((t += 16));
        if (aim === 132 && s.game.quality() === before) break; // this one is empty
        if (aim !== 132 && n > 70) break;
      }
      s.game.up();
      if (t >= s.env.duration) break;
    }
    return { ...s, t };
  };
  for (let seed = 1; seed <= 40; seed++) for (const twist of [false, true]) {
    const ok = cook(seed, twist, { carry: 350, jerk: 14, aim: 132 });
    assert.equal(ok.game.quality(), 1, `seed ${seed}`);
    assert.ok(ok.log.finished && ok.log.oops === 0);
    const best = cook(seed, twist, { carry: 0, jerk: 40, aim: 132 });
    assert.ok(best.log.finished && best.t >= GAMES.porridge.minMs, `${best.t}`);
    const messy = cook(seed, twist, { carry: 100, jerk: 14, aim: 330 });
    assert.ok(messy.game.quality() < 0.3 && messy.log.oops > 0, `${messy.game.quality()}`);
  }
});

test('swap: the star can be followed to the end, taps during the shuffle do nothing, and the time is enough', () => {
  for (let seed = 1; seed <= 25; seed++) for (const twist of [false, true]) {
    const n = twist ? 4 : 3;
    // Plays with the given picks and returns the state after the last one.
    const play = (picks) => {
      const s = setup('swap', seed, twist);
      let t = 0;
      for (const slot of picks) {
        const taps = s.log.oops + Math.round(s.game.quality() * 3);
        for (; s.log.oops + Math.round(s.game.quality() * 3) === taps && t < s.env.duration; t += 20) { s.tick(t); s.game.down((slot + 0.5) * (360 / n), 280); }
      }
      for (; !s.log.finished && t < s.env.duration; t += 20) s.tick(t);
      return { ...s, t };
    };
    const picks = [];
    for (let k = 0; k < 3; k++) picks.push(Array.from({ length: n }, (_, i) => i).find((i) => play([...picks, i]).log.oops === 0));
    const s = play(picks);
    assert.equal(s.game.quality(), 1, `seed ${seed}`);
    assert.ok(s.log.finished && s.t >= GAMES.swap.minMs, `${s.t}`);
    assert.ok(s.t + 3 * 600 < s.env.duration, `${s.t} leaves no time to think`);
  }
});

test('pekoni: three taps on the ham catch it, misses cost a little, and nobody beats the server limit', () => {
  for (let seed = 1; seed <= 8; seed++) for (const twist of [false, true]) {
    const spots = [];
    for (let y = 150; y <= 440; y += 40) for (let x = 40; x <= 320; x += 40) spots.push([x, y]);
    const taps = [];
    const play = (extra) => {
      const s = setup('pekoni', seed, twist);
      let t = 0;
      for (const [at, x, y] of [...taps, ...(extra ? [extra] : [])]) { for (; t <= at; t += 20) s.tick(t); s.game.down(x, y); }
      return { ...s, t };
    };
    for (let k = 0; k < 3; k++) {
      const at = k * 500;
      const hit = spots.find(([x, y]) => play([at, x, y]).game.quality() > k / 3 + 0.01);
      assert.ok(hit, `seed ${seed}: the ham is on the screen`);
      taps.push([at, ...hit]);
    }
    const s = play();
    assert.equal(s.game.quality(), 1);
    assert.equal(s.log.oops, 0);
    for (; !s.log.finished; s.t += 20) s.tick(s.t);
    assert.ok(s.t >= GAMES.pekoni.minMs, `${s.t}`);
    const miss = play([1000, 5, 5]); // the third tap has landed already, so nothing changes
    assert.equal(miss.game.quality(), 1);
    const wild = setup('pekoni', seed, twist);
    wild.tick(0);
    wild.game.down(5, 5);
    assert.ok(wild.log.oops === 1 && wild.game.quality() === 0);
  }
});

test('wine: stopping in time fills all three cups, and pouring too much or too little loses points', () => {
  for (let seed = 1; seed <= 40; seed++) for (const twist of [false, true]) {
    // Holds for these times, one for each cup.
    const pour = (times) => {
      const s = setup('wine', seed, twist);
      let t = 0;
      for (const ms of times) {
        const until = t + 850 / 1.45 + 40;
        s.tick(t);
        s.game.down(0, 0);
        for (const end = t + ms; t < end; t += 10) s.tick(t);
        s.tick(t);
        s.game.up();
        for (const end = Math.max(until, t + 850 / 1.45 + 20); t < end; t += 10) s.tick(t);
      }
      return { ...s, t };
    };
    // The same layout as in the game: which line and how big a cup.
    const r = seeded(seed);
    const mix = (list) => { const m = [...list]; for (let i = m.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [m[i], m[j]] = [m[j], m[i]]; } return m; };
    const lines = mix([0.4, 0.55, 0.7, 0.8]);
    const best = mix([850, 1350, 2000]).map((base, i) => ((base * (0.88 + r() * 0.24)) / 1.45) * (twist ? lines[i] : 0.99));
    const s = pour(best);
    assert.ok(s.game.quality() > 0.99, `seed ${seed} ${s.game.quality()}`);
    assert.ok(s.log.finished && s.t >= GAMES.wine.minMs, `${s.t}`);
    assert.ok(s.t + 1500 < s.env.duration, `${s.t} leaves no time to react`);
    assert.ok(pour(best.map((ms) => ms * 1.5)).game.quality() < 0.4);
    assert.ok(pour(best.map((ms) => ms * 0.4)).game.quality() < 0.4);
    const [near, far, over] = [0.85, 0.6, 1.12].map((part) => pour(best.map((ms) => ms * part)).game.quality());
    assert.ok(near < 1 && near > far && far > over && over > 0, `closer is better and going over is worst: ${near} ${far} ${over}`);
  }
});

test('saw: lifting on the mark gives a full score, sawing on gets you crushed but not to zero', () => {
  // Rubs each tree for this many frames and then lifts the finger. Infinity: never lifts.
  const cut = (seed, twist, frames) => {
    const s = setup('saw', seed, twist);
    let t = 0;
    for (const f of frames) {
      const before = s.log.oops;
      s.game.down(100, 390);
      for (let i = 0; i < f && s.log.oops === before && t < s.env.duration; i++) { s.game.move(i % 2 ? 100 : 130, 390); s.tick((t += 16), false); }
      s.game.up();
      for (const end = t + 600; t < end;) s.tick((t += 16), false);
    }
    return { ...s, t };
  };
  for (let seed = 1; seed <= 20; seed++) for (const twist of [false, true]) {
    const n = twist ? 3 : 2;
    const never = cut(seed, twist, Array(n).fill(Infinity));
    assert.equal(never.log.oops, n, 'crushed by every tree');
    assert.ok(never.game.quality() >= 0.15 && never.game.quality() <= 0.5, `${never.game.quality()}`);
    assert.ok(never.log.finished && never.t >= GAMES.saw.minMs, `${never.t}`);
    assert.ok(never.t + 700 < never.env.duration, `${never.t} is too slow`);
    const best = [];
    for (let k = 0; k < n; k++) { // finds the best moment to lift for each tree
      let top = [0, 0];
      for (let f = 20; f < 130; f++) { const q = cut(seed, twist, [...best, f]).game.quality(); if (q > top[0]) top = [q, f]; }
      best.push(top[1]);
    }
    const s = cut(seed, twist, best);
    assert.ok(s.game.quality() > 0.95 && s.log.oops === 0 && s.log.finished, `seed ${seed} ${s.game.quality()}`);
    assert.ok(cut(seed, twist, best.map((f) => f - 4)).game.quality() < s.game.quality(), 'stopping early gives less');
  }
});

test('delivery: the right thing at the right moment gives a full score, and only presents never do', () => {
  for (let seed = 1; seed <= 100; seed++) for (const twist of [false, true]) {
    // Works out who comes when, like the game does.
    const r = seeded(seed);
    const n = twist ? 9 : 8;
    const bad = Array.from({ length: n }, (_, i) => i % 2 === 1);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bad[i], bad[j]] = [bad[j], bad[i]]; }
    const play = (side, late = 0) => {
      const s = setup('delivery', seed, twist);
      const D = s.env.duration;
      const raw = (t) => t + ((twist ? 1.9 : 0) * t * t) / (2 * D);
      const first = 1700 / 1.45 + 300;
      const v = ((n - 1) * 152) / (raw(D - 700) - raw(first));
      const r2 = seeded(seed);
      for (let i = 1; i < n; i++) r2();
      const xs = bad.map((_, i) => raw(first) * v + i * 152 + (i && i < n - 1 ? (r2() - 0.5) * 44 : 0));
      let next = 0;
      let t = 0;
      for (; t <= D && !s.log.finished; t += 10) {
        s.tick(t, false);
        if (next < n && raw(t + 330 - late) * v >= xs[next]) { s.game.down(side(bad[next]), 460); next++; }
      }
      return { ...s, t };
    };
    const good = play((b) => (b ? 270 : 90));
    assert.equal(good.game.quality(), 1, `seed ${seed}`);
    assert.ok(good.log.finished && good.log.oops === 0 && good.t >= GAMES.delivery.minMs);
    assert.ok(play((b) => (b ? 270 : 90), 50).game.quality() > 0.6, 'being a little late is fine');
    assert.ok(play((b) => (b ? 270 : 90), 330).game.quality() < 0.5, 'dropping right above them is too late');
    assert.ok(play(() => 90).game.quality() < 0.6);
  }
});

test('photo: a perfect photo is possible more than once, and most moments are not perfect', () => {
  for (let seed = 1; seed <= 60; seed++) for (const twist of [false, true]) {
    const s0 = setup('photo', seed, twist);
    let good = 0;
    let moments = 0;
    let runs = 0;
    let was = false;
    let last = 0;
    let n = 0;
    for (let t = 600; t < s0.env.duration - 1000; t += 40, n++) {
      const s = setup('photo', seed, twist);
      s.tick(t, false);
      s.game.down(0, 0);
      const q = s.game.quality();
      const ok = q >= 0.9;
      if (ok && was) assert.ok(q < last, `seed ${seed}: every moment later gives less`);
      if (ok && !was) assert.ok(q > 0.98, `seed ${seed}: right after everybody smiles gives nearly everything`);
      last = q;
      if (ok) { good++; runs++; }
      if (ok && !was) moments++;
      if (!ok && was) { assert.ok(runs * 40 >= 300 || twist, `seed ${seed}: long enough to react`); runs = 0; }
      was = ok;
    }
    assert.ok(moments >= 2, `seed ${seed} ${twist}: ${moments}`);
    assert.ok(good / n < 0.45, `seed ${seed}: ${good / n}`);
  }
});

test('nose: sniffing just in time gives a full score, too early gives little and too late nothing', () => {
  for (let seed = 1; seed <= 40; seed++) for (const twist of [false, true]) {
    const run = (wait) => { // sniffs `wait` ms before each drop falls, found on a copy where nobody sniffs from then on
      const taps = [];
      const replay = () => {
        const s = setup('nose', seed, twist);
        let i = 0;
        const step = (t) => { s.tick(t, false); while (i < taps.length && taps[i][0] <= t) { s.game.down(taps[i][1], 0); i++; } };
        return { s, step };
      };
      for (let k = 0; k < (twist ? 6 : 4); k++) {
        const { s, step } = replay();
        let fell = null;
        let seen = 0;
        for (let t = 0; t < s.env.duration && fell === null; t += 5) { step(t); const now = s.log.oops; if (now > seen) { seen = now; if (!taps.some(([a]) => Math.abs(a - t) < 6)) fell = t; } }
        if (fell === null) break;
        const before = twist ? [90, 270].find((x) => { const c = replay(); for (let t = 0; t <= fell - wait; t += 5) c.step(t); const q = c.s.game.quality(); c.s.game.down(x, 0); const gained = c.s.game.quality() - q; if (gained <= 0) return false; for (let t = fell - wait; t <= fell + 5; t += 5) c.step(t); return c.s.log.oops <= seen - 1 + (gained < 0.09 ? 1 : 0); }) : 180;
        taps.push([fell - wait, before ?? 90]);
        taps.sort((a, b) => a[0] - b[0]);
      }
      const { s, step } = replay();
      for (let t = 0; t < s.env.duration && !s.log.finished; t += 5) step(t);
      return s;
    };
    const just = run(25);
    assert.ok(just.game.quality() > 0.9, `seed ${seed} ${twist}: ${just.game.quality()}`);
    assert.ok(just.log.finished);
    if (!twist) assert.ok(run(500).game.quality() < 0.65);
  }
  const mash = setup('nose', 1, false);
  for (let t = 0; t < mash.env.duration && !mash.log.finished; t += 60) { mash.tick(t, false); mash.game.down(180, 0); }
  assert.ok(mash.game.quality() <= 0.11, 'tapping all the time does not pay');
});

test('nose: the drops fit in the time also at normal speed', () => {
  for (const [round, twist] of [[0, false], [5, true], [9, true]]) for (let seed = 1; seed <= 30; seed++) {
    let now = 0;
    let finished = false;
    const env = { seed, twist, speed: 1 + round * 0.05, duration: Math.round(GAMES.nose.ms / (1 + round * 0.03)), color: '#fff', sfx() {}, good() {}, oops() {}, progress() {}, time: () => now, finish: () => { finished = true; } };
    const game = rawGame('nose', env);
    for (; now < env.duration; now += 10) game.update(now);
    assert.ok(finished, `round ${round} seed ${seed}`);
  }
});

/** Swipes up `length` units in `ms`, then waits for the mug to stop. */
function slide(s, t, length, ms) {
  s.tick(t, false);
  s.game.down(140, 430);
  for (let i = 1; i <= 5; i++) { s.tick(t + (ms * i) / 5, false); s.game.move(140, 430 - (length * i) / 5); }
  s.game.up();
  for (let k = t + ms; k < t + ms + 960; k += 10) s.tick(k, false);
  return t + ms + 960;
}
test('mug: the right strength gives a full score, all soft or all hard swipes do not', () => {
  for (let seed = 1; seed <= 15; seed++) for (const twist of [false, true]) {
    const s = setup('mug', seed, twist);
    const best = [];
    let t = 50;
    for (let n = 0; n < 4; n++) {
      let top = [-1];
      for (let v = 0.3; v < 4; v *= 1.06) {
        const c = setup('mug', seed, twist);
        let u = 50;
        for (const b of best) u = slide(c, u, b * 60, 60);
        slide(c, u, v * 60, 60);
        if (c.game.quality() > top[0]) top = [c.game.quality(), v];
      }
      best.push(top[1]);
      t = slide(s, t, top[1] * 60, 60);
    }
    assert.ok(s.game.quality() > 0.99, `seed ${seed} ${s.game.quality()}`);
    assert.ok(s.log.finished);
    for (const v of [0.3, 6]) {
      const c = setup('mug', seed, twist);
      let u = 50;
      for (let n = 0; n < 4; n++) u = slide(c, u, v * 60, 60);
      assert.ok(c.game.quality() < 0.4, `${v}: ${c.game.quality()}`);
    }
  }
});
test('mug: a tap or a slow drag does not throw, and the keyboard works too', () => {
  const s = setup('mug', 1, false);
  s.tick(100);
  s.game.down(140, 430);
  s.game.up();
  s.game.down(140, 430);
  s.game.move(140, 300);
  s.tick(600);
  s.game.up();
  s.tick(2000);
  assert.equal(s.log.oops, 0);
  s.game.key('space');
  s.tick(2400);
  s.game.keyUp('space');
  s.tick(3300);
  assert.ok(s.game.quality() > 0 || s.log.oops === 1);
});
test('flight: a player who watches the missiles dodges every one, and a sleigh that stays still is hit by every one', () => {
  // Drags the finger by [dx, dy] at each given time, then plays on until `until`.
  const play = (seed, twist, moves, until) => {
    const s = setup('flight', seed, twist);
    let t = 0;
    for (const [at, dx, dy] of moves) {
      for (; t < at; t += 20) s.tick(t, false);
      s.game.down(180, 300);
      s.game.move(180 + dx, 300 + dy);
      s.game.up();
    }
    for (; t <= until && !s.log.finished; t += 20) s.tick(t, false);
    return { ...s, t };
  };
  const steps = [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60], [50, 50], [-50, 50], [50, -50], [-50, -50]];
  for (let seed = 1; seed <= 30; seed++) for (const twist of [false, true]) {
    const { duration } = setup('flight', seed, twist).env;
    const last = duration - 2400 / 1.45;
    const launches = Array.from({ length: 7 }, (_, i) => 1100 + ((last - 1100) * i) / 6);
    // Every 150 ms, about a human reaction, takes the move that gets hit least by the missiles already flying.
    // A missile that is not up yet cannot hit for at least 300 ms after it fires.
    const moves = [];
    for (let at = 150; at < duration; at += 150) {
      const until = Math.min(at + 1500, (launches.find((l) => l > at) ?? Infinity) + 300);
      const oops = steps.map(([dx, dy]) => play(seed, twist, dx || dy ? [...moves, [at, dx, dy]] : moves, until).log.oops);
      const best = oops.indexOf(Math.min(...oops));
      if (best) moves.push([at, ...steps[best]]);
    }
    const s = play(seed, twist, moves, duration);
    assert.equal(s.game.quality(), 1, `seed ${seed} ${twist}`);
    assert.ok(s.log.finished && s.t >= GAMES.flight.minMs && s.t <= duration, `${s.t}`);
    const still = play(seed, twist, [[150, 0, 0]], duration);
    assert.equal(still.log.oops, 7, 'every missile hits a sleigh that stays still');
    assert.equal(still.game.quality(), 0);
    assert.ok(still.log.finished);
  }
});
