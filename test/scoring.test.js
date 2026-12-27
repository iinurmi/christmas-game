// Catches typos and impossible numbers in public/scoring.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GAMES, fastestTime, scoreResult, speedPointsOf } from '../src/logic.js';
import { INFO } from '../public/games.js';
import { HALF_SPEED_AT, SCORING, TEAM_GAMES, TRYING, TYPES } from '../public/scoring.js';

const GENERAL = ['type', 'how', 'speedPoints'];
const number = (v, min, max, name) => assert.ok(typeof v === 'number' && v >= min && v <= max, `${name} must be a number from ${min} to ${max}, not ${v}`);

test('scoring.js: every challenge is there with a known type and an explanation', () => {
  assert.deepEqual(Object.keys(SCORING).sort(), Object.keys(GAMES).sort());
  for (const [id, x] of Object.entries(SCORING)) {
    assert.ok(Object.hasOwn(TYPES, x.type), `${id}: unknown type ${x.type}`);
    assert.equal(x.type === 'team', Boolean(INFO[id].teams), `${id}: only team challenges have the type team`);
    assert.ok(x.how, `${id}: how is missing`);
  }
});

test('scoring.js: numbers are possible', () => {
  number(TRYING, 0, 30, 'TRYING');
  number(TEAM_GAMES.winner, 1, 100, 'winner');
  number(TEAM_GAMES.others, 0, TEAM_GAMES.winner, 'others');
  for (const [type, x] of Object.entries(TYPES)) number(x.speedPoints, 0, 100, `${type} speedPoints`);
  for (const [id, x] of Object.entries(SCORING)) {
    for (const [key, v] of Object.entries(x)) if (!['type', 'how'].includes(key)) for (const one of [v].flat()) number(one, 0, 200, `${id} ${key}`);
    if (x.perfectWithin !== undefined && x.zeroAt !== undefined) assert.ok(x.perfectWithin < x.zeroAt, `${id}: perfectWithin must be less than zeroAt`);
    if (x.perfectFrom !== undefined) assert.ok(x.zeroAt < x.perfectFrom, `${id}: zeroAt must be less than perfectFrom`);
    // 100 % or more here would turn the scoring upside down.
    for (const key of ['atLeast', 'stayingOn', 'lateMouse', 'overAtMost', 'crushedAtMost', 'crushedAtLeast', 'target']) if (key in x) number(x[key], 0, 100, `${id} ${key}`);
    if (id === 'ham') number(x.quickBefore, 0, 99, 'ham quickBefore');
    if (id === 'wine') number(x.perfectTo, 100, 130, 'wine perfectTo');
    if (id === 'photo') number(x.slow, 0, 100, 'photo slow');
    if (id === 'fight') number(x.halfAt, 0.05, 5, 'fight halfAt');
    if (id === 'shovel') { number(x.startPoints, 0, 99, 'shovel startPoints'); number(x.mostOut, 1, x.startSnow, 'shovel mostOut'); }
    if (id === 'curling') number(x.target, 1, 100, 'curling target');
  }
  const { spoilt } = SCORING.photo;
  assert.ok(spoilt.every((v, i) => v <= 100 && (!i || v <= spoilt[i - 1])), 'photo: more silly faces must not give more');
});

test('scoring.js: every number is used by the game, and no number is missing', () => {
  const code = ['../public/games.js', '../src/logic.js'].map((f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
  const used = new Set([...code.matchAll(/SCORING\.(\w+)\.(\w+)/g)].map((m) => `${m[1]}.${m[2]}`));
  const written = Object.entries(SCORING).flatMap(([id, x]) => Object.keys(x).filter((key) => !GENERAL.includes(key)).map((key) => `${id}.${key}`));
  assert.deepEqual(written.sort(), [...used].sort());
});

test('scoring.js: the fastest gets full points, small differences count, and slow players are not left far behind', () => {
  number(HALF_SPEED_AT, 0.1, 10, 'HALF_SPEED_AT');
  for (const id of Object.keys(SCORING)) {
    const most = speedPointsOf(id);
    const at = (behind, quality = 1) => scoreResult({ game: id, duration: 9000, times: 1 }, { quality, timeMs: 2000 + behind }, 2000);
    assert.equal(at(0), 100, id);
    for (let ms = 0; ms < 6900; ms += 50) assert.ok(at(ms) >= at(ms + 50) && at(ms) >= 100 - most, `${id} ${ms}`);
    assert.equal(at(7000), 100 - most, `${id}: running out of time gives no speed points`);
    if (!most) continue;
    assert.ok(at(0) > at(50) && at(50) > at(300), `${id}: 0.05 seconds must show`);
    if (most >= 20) assert.ok(at(50) > at(100) && at(100) > at(150), `${id}: every 0.05 seconds must show near the top`);
    assert.ok(at(0) - at(1000) > at(1000) - at(2000), `${id}: the first second costs the most`);
    assert.ok(at(0, 0.6) < at(5000), `${id}: quick but bad must not beat slow and perfect`);
  }
});

test('only a decent result can be the fastest one that the others are compared with', () => {
  const r = (quality, timeMs) => ({ quality, timeMs });
  assert.equal(fastestTime([r(0.2, 500), null, r(1, 3000), r(0.8, 2500)]), 2500);
  assert.equal(fastestTime([r(0.2, 900), r(0.3, 1200)]), 900, 'if nobody did well, the fastest of all');
  assert.equal(scoreResult({ game: 'roof', duration: 7000, times: 1 }, null, fastestTime([])), 0);
});
