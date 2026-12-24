// Plays the real minigame code without a screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { INFO, makeGame } from '../public/games.js';
import { GAMES } from '../src/logic.js';

// A stand-in canvas that accepts every drawing command.
const g = new Proxy({}, {
  get: (_, k) => (k === 'measureText' ? () => ({ width: 50 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}),
  set: () => true,
});
function setup(id, seed, twist) {
  let now = 0;
  const log = { finished: false, oops: 0 };
  const env = {
    seed, twist, speed: 1.45, duration: Math.round(GAMES[id].ms / 1.27), color: '#fff', sfx() {}, good() {}, progress() {},
    time: () => now, oops: () => { log.oops++; }, finish: () => { log.finished = true; },
  };
  const game = makeGame(id, env);
  return { game, log, env, tick: (t) => { now = t; game.update?.(t); game.draw(g, t); } };
}

for (const id of Object.keys(INFO)) {
  test(`${id}: draws, scores 0 when nothing is done, and stays between 0 and 1`, () => {
    for (let seed = 1; seed <= 60; seed++) for (const twist of [false, true]) {
      const { game, tick, env } = setup(id, seed, twist);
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
