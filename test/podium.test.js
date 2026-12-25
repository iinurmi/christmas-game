// The winners' podium, drawn without a screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawPodium, podiumCues, podiumLength } from '../public/podium.js';

function pen() {
  const words = new Set();
  const g = new Proxy({}, {
    get: (_, k) => {
      if (k === 'measureText') return () => ({ width: 50 });
      if (k === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (k === 'fillText') return (s) => words.add(s);
      if (k === 'arc') return (x, y, r) => assert.ok(r >= 0, 'a real canvas refuses a negative radius');
      return () => {};
    },
    set: () => true,
  });
  return { g, words };
}
const people = ['Gold', 'Silver', 'Bronze', 'Fourth'].map((name, i) => ({ name, color: i, character: i }));

for (const count of [2, 3, 4]) {
  test(`${count} players: names appear from last to first, and only the top three`, () => {
    const players = people.slice(0, count);
    const seen = [];
    for (let t = 0; t <= podiumLength(count); t += 20) {
      const { g, words } = pen();
      drawPodium(g, players, t, t);
      for (const p of players) if (words.has(p.name) && !seen.includes(p.name)) seen.push(p.name);
    }
    assert.deepEqual(seen, players.slice(0, 3).map((p) => p.name).reverse());
  });
}

test('sounds are in order and all play before the podium ends', () => {
  for (const count of [2, 3, 4]) {
    const at = podiumCues(Math.min(3, count)).map((c) => c.at);
    assert.deepEqual(at, [...at].sort((a, b) => a - b));
    assert.ok(at[0] > 0 && at.at(-1) < podiumLength(count));
  }
});
