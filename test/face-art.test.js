// Elves with a photo as the face, drawn without a screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { CHARACTERS, elf, setMyCharacter, setMyFace } from '../public/art.js';
import { makeGame } from '../public/games.js';
import { clampView, dataBytes } from '../public/face.js';

// A stand-in canvas that accepts every drawing command and remembers which pictures were drawn.
function pen() {
  const drawn = [];
  const g = new Proxy({}, {
    get: (_, k) => {
      if (k === 'measureText') return () => ({ width: 50 });
      if (k === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'drawImage') return (img) => drawn.push(img);
      if (k === 'arc') return (x, y, r) => assert.ok(r >= 0, 'a real canvas refuses a negative radius');
      return () => {};
    },
    set: () => true,
  });
  return { g, drawn };
}
const photo = { complete: true, naturalWidth: 128, width: 128, height: 128 };
const loading = { complete: false, naturalWidth: 0, width: 0, height: 0 };
const MOODS = ['happy', 'sad'];
const PROPS = [null, 'snow', 'lights', 'ribbon', 'stars', 'soot'];
const characters = [null, ...CHARACTERS.keys()];

test('every elf can wear a photo as its face, in every mood and with every prop', () => {
  for (const character of characters) for (const mood of MOODS) for (const prop of PROPS) for (const t of [0, 400, 1234]) {
    const { g, drawn } = pen();
    elf(g, 100, 100, 1, { character, mood, prop, t, face: photo });
    assert.deepEqual(drawn, [photo], `character ${character}, ${mood}, ${prop}`);
  }
});

test('without a photo, or before it has loaded, the drawn face is used', () => {
  for (const character of characters) for (const mood of MOODS) for (const face of [null, loading]) {
    const { g, drawn } = pen();
    elf(g, 100, 100, 1, { character, mood, face });
    assert.equal(drawn.length, 0);
  }
});

// Every drawing command of every elf without a photo, as one fingerprint. Taken from the elves before photos existed.
// If you change how elves look on purpose, put the new fingerprint from the failing test here.
const DRAWN_ELVES = '58842baf5dc2cf507c5e20c142db00b368b56faf9f6c7542edbfff8f910aa803';
test('elves without a photo still draw exactly as before', () => {
  const round = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : typeof v === 'string' ? v : '?');
  const hash = createHash('sha256');
  for (const character of characters) for (const mood of MOODS) for (const prop of PROPS) for (const t of [0, 400, 1234]) {
    const log = [];
    const g = new Proxy({}, {
      get: (_, k) => (k === 'measureText' ? () => ({ width: 50 }) : (...a) => log.push(`${String(k)}(${a.map(round).join(',')})`)),
      set: (_, k, v) => { log.push(`${String(k)}=${round(v)}`); return true; },
    });
    elf(g, 100, 100, 1, { character, mood, prop, t, face: null });
    hash.update(log.join(';') + '\n');
  }
  assert.equal(hash.digest('hex'), DRAWN_ELVES);
});

test('elves drawn without a face get this player\'s own photo, and others can be shown without it', () => {
  setMyFace(photo);
  try {
    let { g, drawn } = pen();
    elf(g, 0, 0, 1, { mood: 'sad' });
    assert.deepEqual(drawn, [photo]);
    ({ g, drawn } = pen());
    elf(g, 0, 0, 1, { face: null });
    assert.equal(drawn.length, 0);
  } finally {
    setMyFace(null);
  }
});

test('Candy Cruncher shows the player\'s photo as the big face', () => {
  for (const character of characters) for (const face of [photo, loading, null]) {
    setMyCharacter(character);
    setMyFace(face);
    let now = 0;
    const env = { seed: 3, twist: false, speed: 1, duration: 8000, color: '#fff', sfx() {}, good() {}, progress() {}, oops() {}, finish() {}, time: () => now };
    const game = makeGame('candy', env);
    const { g, drawn } = pen();
    for (; now <= 6000; now += 70) {
      game.down(180, 450);
      game.draw(g, now);
    }
    assert.equal(drawn.length > 0, face === photo, `character ${character}`);
  }
  setMyCharacter(null);
  setMyFace(null);
});

test('photo sizes are counted from the data URL', () => {
  assert.equal(dataBytes('data:image/jpeg;base64,AAAA'), 3);
  assert.equal(dataBytes('data:image/jpeg;base64,AAA='), 2);
  assert.equal(dataBytes('data:image/jpeg;base64,AA=='), 1);
  assert.equal(dataBytes(`data:image/jpeg;base64,${'A'.repeat(21848)}`), 16386);
});

test('the framed photo always covers the whole circle', () => {
  for (const [w, h] of [[1024, 768], [768, 1024], [500, 500]]) {
    const small = clampView({ s: 0.0001, x: -500, y: 900 }, w, h);
    const big = clampView({ s: 99, x: 150, y: 150 }, w, h);
    assert.ok(big.s > small.s && big.s <= small.s * 5 + 1e-9);
    for (const v of [small, big, clampView({ s: big.s, x: 9999, y: -9999 }, w, h)]) {
      // The guide circle is 118 units around (150, 150).
      assert.ok(v.x - (w * v.s) / 2 <= 150 - 118 + 1e-9 && v.x + (w * v.s) / 2 >= 150 + 118 - 1e-9, `${w}x${h}`);
      assert.ok(v.y - (h * v.s) / 2 <= 150 - 118 + 1e-9 && v.y + (h * v.s) / 2 >= 150 + 118 - 1e-9, `${w}x${h}`);
    }
  }
});

test('elves with their own character never borrow this player\'s photo, and a funny face is never hidden by one', () => {
  setMyFace(photo);
  try {
    let { g, drawn } = pen();
    elf(g, 0, 0, 1, { character: 3 }); // someone else, e.g. in Family Photo
    assert.equal(drawn.length, 0);
    ({ g, drawn } = pen());
    elf(g, 0, 0, 1, { character: 3, face: photo }); // a teammate with a photo
    assert.deepEqual(drawn, [photo]);
    ({ g, drawn } = pen());
    let looked = 0;
    elf(g, 0, 0, 1, { look: () => looked++ }); // pulling a face in Family Photo
    assert.equal(drawn.length, 0);
    assert.equal(looked, 1);
  } finally {
    setMyFace(null);
  }
});
