// Catches typos and impossible numbers in public/scoring.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GAMES, scoreResult, speedOf } from '../src/logic.js';
import { INFO } from '../public/games.js';
import { SCORING, TEAM_GAMES, TRYING, TYPES } from '../public/scoring.js';

const GENERAL = ['type', 'how', 'speedPoints', 'fullSpeedAt', 'noSpeedAt'];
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

test('faster is better wherever a challenge can be finished early, but never by more than its speed points', () => {
  for (const [id, x] of Object.entries(SCORING)) {
    const { points, quick, slow } = speedOf(id);
    if (!points) continue;
    assert.ok(quick > 0 && quick < slow && slow <= 1, `${id}: fullSpeedAt must be less than noSpeedAt, both 1-100`);
    assert.ok(id === 'roof' || quick * GAMES[id].ms >= GAMES[id].minMs, `${id}: full speed points must be possible`);
    const at = (share) => scoreResult({ game: id, duration: 8000, times: 1 }, { quality: 1, timeMs: share * 8000 });
    assert.equal(at(quick), 100, id);
    assert.equal(at(slow), Math.round(100 - points), id);
    if (points >= 5) assert.ok(at(quick) > at((quick + slow) / 2) && at((quick + slow) / 2) > at(slow), `${id} ${x.type}`);
  }
});
