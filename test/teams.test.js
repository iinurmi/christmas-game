import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRounds, settleTeams, teamPoints } from '../src/logic.js';
import { drawPodium, podiumLength } from '../public/podium.js';
import { FAST, startApp } from './helpers.js';

const people = (n, bots = 0) => Array.from({ length: n }, (_, i) => ({ id: i, team: null, bot: i >= n - bots, joined: i }));
const sizes = (players) => Object.values(Object.groupBy(players, (p) => p.team)).map((x) => x.length).sort().join('');

test('every group of 4 to 10 splits into teams of 2 or 3, also one by one', () => {
  const pairs = { 4: '22', 5: '23', 6: '222', 7: '223', 8: '2222', 9: '2223', 10: '22222' };
  const trios = { 4: '22', 5: '23', 6: '33', 7: '223', 8: '233', 9: '333', 10: '2233' };
  for (const [size, expected] of [[2, pairs], [3, trios]]) {
    const growing = [];
    for (let n = 1; n <= 10; n++) {
      growing.push({ id: n, team: null, bot: false, joined: n });
      settleTeams(growing, size);
      if (n < 4) continue;
      const fresh = people(n);
      settleTeams(fresh, size);
      assert.equal(sizes(fresh), expected[n], `${n} at once, size ${size}`);
      assert.equal(sizes(growing), expected[n], `${n} one by one, size ${size}`);
      assert.ok(growing.every((p) => p.team >= 0 && p.team < 5), 'every team has a colour and a name');
    }
    while (growing.length > 4) {
      growing.splice(1, 1);
      settleTeams(growing, size);
      assert.equal(sizes(growing), expected[growing.length], `down to ${growing.length}, size ${size}`);
    }
  }
});

test('bots make room when people choose a team, and people stay', () => {
  const p = people(4, 2);
  Object.assign(p[0], { team: 0 }); Object.assign(p[1], { team: 0 });
  Object.assign(p[2], { team: 0 }); Object.assign(p[3], { team: 1 });
  settleTeams(p, 2, { botsOnly: true });
  assert.deepEqual(p.map((x) => x.team), [0, 0, 1, 1]);
  const humans = people(4).map((x) => ({ ...x, team: 0 }));
  assert.deepEqual(settleTeams(humans, 2, { botsOnly: true }), [0, 1], 'the empty team can still be joined');
  assert.ok(humans.every((x) => x.team === 0));
});

test('team points: average, best and lowest', () => {
  assert.equal(teamPoints(undefined, [100, 50, 0]), 50);
  assert.equal(teamPoints('best', [100, 50, 0]), 100);
  assert.equal(teamPoints('lowest', [100, 50, 20]), 20);
  assert.equal(teamPoints('lowest', []), 0);
});

test('team games have two best and two lowest rounds, never first, bonus or last', () => {
  for (let i = 0; i < 200; i++) {
    const rounds = buildRounds(Math.random, undefined, true);
    for (const rule of ['best', 'lowest']) assert.equal(rounds.filter((r) => r.rule === rule).length, 2);
    assert.ok(rounds.every((r, n) => !r.rule || (n > 0 && r.times === 1)));
    assert.ok(buildRounds().every((r) => !r.rule));
  }
});

test('teams in the lobby, a whole team game, and back to the lobby', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  assert.equal((await b.post('teams', { size: 2 })).status, 403);
  for (const size of [1, 4, '2', null]) assert.equal((await a.post('teams', { size })).status, 400);
  assert.equal((await b.post('team', { team: 0 })).status, 409, 'teams are off');
  assert.equal((await a.post('teams', { size: 2 })).status, 200);
  assert.equal((await a.post('start')).status, 409, 'too few players');
  await a.post('addbot'); await a.post('addbot');
  const me = (x, name) => x.players.find((p) => p.name === name);
  const st = await b.until((x) => x.players.length === 4);
  assert.equal((await b.post('shuffle')).status, 403);
  assert.equal((await b.post('team', { team: 4 })).status, 400);
  assert.equal((await b.post('team', { team: '__proto__' })).status, 400);
  assert.equal((await b.post('team', { team: me(st, 'A').team })).status, 200);
  const together = await b.until((x) => me(x, 'A').team === me(x, 'B').team);
  assert.equal(sizes(together.players), '22');
  assert.equal(me(together, 'A').color, me(together, 'B').color, 'a team dresses alike');
  assert.equal((await a.post('start')).status, 200);
  assert.equal((await b.post('team', { team: 0 })).status, 409, 'not during a game');
  const late = await s.player('Late', a.code);
  assert.equal(me(await late.until(() => true), 'Late').team, null);
  const end = await a.until((x) => x.phase === 'final');
  assert.equal(end.teams.length, 2);
  const total = {};
  const rounds = new Map(a.states.filter((x) => x.phase === 'scores').map((x) => [x.round.index, x]));
  assert.equal(rounds.size, 10);
  for (const x of rounds.values()) {
    for (const team of x.teams) {
      assert.equal(team.points, teamPoints(x.round.rule, x.players.filter((p) => p.team === team.id).map((p) => p.points)));
      total[team.id] = (total[team.id] || 0) + team.points;
    }
  }
  for (const team of end.teams) assert.equal(team.score, total[team.id]);
  assert.equal((await b.post('lobby')).status, 403);
  assert.equal((await a.post('lobby')).status, 200);
  const lobby = await a.until((x) => x.phase === 'lobby');
  assert.equal(sizes(lobby.players), '23', 'the latecomer got a team');
  await a.post('shuffle');
  await a.post('teams', { size: 0 });
  const off = await a.until((x) => x.teamSize === 0);
  assert.ok(off.players.every((p) => p.team === null) && off.teams.length === 0);
  assert.equal(new Set(off.players.map((p) => p.color)).size, 5, 'own colours again');
  await s.stop();
});

test('someone who loses the connection does not pull the team down', async () => {
  const s = await startApp({ rooms: { ...FAST, scoresMs: 400 } });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  await a.post('teams', { size: 2 });
  await a.post('addbot'); await a.post('addbot');
  await a.post('start');
  b.disconnect();
  const x = await a.until((y) => y.phase === 'scores');
  const lone = x.players.find((p) => p.name === 'B');
  const mates = x.players.filter((p) => p.team === lone.team && p !== lone).map((p) => p.points);
  assert.equal(x.teams.find((y) => y.id === lone.team).points, teamPoints(x.round.rule, mates));
  await s.stop();
});

test('the podium shows team names', () => {
  const words = new Set();
  const g = new Proxy({}, {
    get: (_, k) => (k === 'measureText' ? () => ({ width: 50 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} })
      : k === 'fillText' ? (t) => words.add(t) : () => {}),
    set: () => true,
  });
  const teams = [2, 3].map((n, i) => ({ name: `Team ${i}`, members: people(n).map((p) => ({ color: i, character: p.id })) }));
  drawPodium(g, teams, podiumLength(2) - 1, 0);
  assert.ok(words.has('Team 0') && words.has('Team 1'));
});
