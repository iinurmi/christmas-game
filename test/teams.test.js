import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, buildRounds, livePoints, settleTeams, shuffleTeams, teamPoints } from '../src/logic.js';
import { CURLING_AIM, closeness, makeGame } from '../public/games.js';
import { drawPodium, podiumLength } from '../public/podium.js';
import { FAST, sleep, startApp } from './helpers.js';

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

const TUG = { game: 'tug', times: 1, duration: 9000 };
test('tug: only in team games, always there when it is the only one chosen, and never with a best or lowest rule', () => {
  for (let i = 0; i < 300; i++) {
    assert.ok(buildRounds().every((r) => r.game !== 'tug'));
    const rounds = buildRounds(Math.random, undefined, true);
    assert.equal(new Set(rounds.map((r) => r.game)).size, 10);
    assert.ok(rounds.every((r) => r.game !== 'tug' || !r.rule));
  }
  for (const games of [['tug'], ['tug', 'drop'], ['tug', 'drop', 'roof']]) {
    const rounds = buildRounds(Math.random, games, true);
    assert.equal(rounds.length, 10);
    assert.ok(rounds.some((r) => r.game === 'tug'));
    assert.ok(rounds.every((r) => r.game !== 'tug' || !r.rule));
  }
});

test('tug: the strongest team gets full points and the others up to 70', () => {
  assert.deepEqual(livePoints(TUG, [0.6, 0.3, 0]), [100, 35, 0]);
  assert.deepEqual(livePoints({ ...TUG, times: 3 }, [0.5, 0.5]), [300, 300]);
  assert.deepEqual(livePoints(TUG, [0, 0]), [0, 0]);
});

function tugOfWar(twist, rivals = [0.3]) {
  let now = 0;
  const log = { oops: 0 };
  const game = makeGame('tug', {
    seed: 5, twist, speed: 1, duration: 9000, color: '#fff', sfx() {}, good() {}, progress() {}, finish() {},
    time: () => now, oops: () => { log.oops++; },
    teams: () => [...rivals.map((pull) => ({ name: 'Rival', color: '#000', mine: false, members: [{ pull, color: '#000' }] })),
      { name: 'Mine', color: '#fff', mine: true, members: [{ me: true, pull: 0, color: '#fff' }, { pull: 0.4, color: '#fff' }] }],
  });
  return { game, log, at: (t) => { now = t; } };
}
test('tug: your own taps count at once, together with your team', () => {
  const s = tugOfWar(false);
  assert.equal(s.game.won(), false, 'the average with an idle player is 0.2');
  for (let i = 0; i < 45; i++) { s.at(i * 150); s.game.down(); }
  assert.ok(s.game.quality() > 0.3 && s.game.quality() < 0.5);
  assert.equal(s.game.won(), true);
  assert.equal(tugOfWar(false, [0.1, 0.9]).game.won(), false);
});
test('tug: in the harder version, tapping on red costs strength', () => {
  const s = tugOfWar(true);
  let red = 0;
  for (let t = 0; t < 9000; t += 100) {
    const before = [s.game.quality(), s.log.oops];
    s.at(t);
    s.game.down();
    if (s.log.oops > before[1]) { red++; assert.ok(s.game.quality() < before[0] || before[0] === 0); }
  }
  assert.ok(red >= 5 && red < 45, `${red} red taps`);
});

test('a live tug of war: rivals see each pull, and everyone in a team gets the same points', async () => {
  const s = await startApp({ rooms: { ...FAST, durationScale: 0.1, scoresMs: 300 } });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  await a.post('games', { games: ['tug'] });
  assert.equal((await a.post('start')).status, 409, 'needs teams');
  await a.post('teams', { size: 2 });
  await a.post('addbot'); await a.post('addbot');
  assert.equal((await a.post('start')).status, 200);
  const st = await a.until((x) => x.phase === 'play');
  await sleep(Math.max(0, st.round.startAt - Date.now()));
  await a.post('progress', { round: 0, game: 1, progress: 0.3 });
  const id = st.players.find((p) => p.name === 'A').id;
  const x = await b.until((y) => y.phase === 'scores');
  assert.ok(b.states.some((m) => m.type === 'progress' && m.id === id && m.progress === 0.3));
  assert.equal(Math.max(...x.teams.map((team) => team.points)), 100);
  for (const team of x.teams) for (const p of x.players.filter((q) => q.team === team.id)) assert.equal(p.points, team.points);
  await s.stop();
});

test('shuffle: everyone lands in a random team, with new teammates whenever possible', () => {
  const mates = (list) => new Set(list.flatMap((p) => list.filter((q) => q.id > p.id && q.team === p.team).map((q) => `${p.id}-${q.id}`)));
  for (const size of [2, 3]) for (let n = 4; n <= 10; n++) {
    const list = people(n, 2);
    settleTeams(list, size);
    const expected = sizes(list);
    const seen = new Set();
    for (let i = 0; i < 60; i++) {
      const before = mates(list);
      shuffleTeams(list, size);
      assert.equal(sizes(list), expected);
      const again = [...mates(list)].filter((x) => before.has(x)).length;
      if (size === 2 && n % 2 === 0) assert.equal(again, 0, `${n} players`);
      else assert.ok(again < before.size, `${n} players in teams of ${size} are mixed`);
      seen.add(list[0].team);
    }
    assert.ok(seen.size > 1, 'the first player changes team too');
  }
});

test('teams can be renamed by their members and the host, and names stay with the room', async () => {
  const s = await startApp({ rooms: { ...FAST, durationScale: 1 } });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  assert.equal((await a.post('rename', { team: 0, name: 'X' })).status, 409, 'teams are off');
  await a.post('teams', { size: 2 });
  const st = await b.until((x) => x.teams.length === 2);
  const own = st.players.find((p) => p.name === 'B').team;
  const other = 1 - own;
  assert.equal((await b.post('rename', { team: other, name: 'Mine now' })).status, 403);
  assert.equal((await b.post('rename', { team: own, name: '  Ham \n Squad ' })).status, 200);
  await a.until((x) => x.teams[own].name === 'Ham Squad');
  assert.equal((await a.post('rename', { team: other, name: 'ham squad' })).status, 409, 'taken');
  assert.equal((await a.post('rename', { team: other, name: 'x'.repeat(40) })).status, 200);
  await a.until((x) => x.teams[other].name.length === 14);
  assert.equal((await a.post('rename', { team: other, name: ' ' })).status, 200);
  await a.until((x) => x.teams[other].name === ['Red team', 'Green team'][other]);
  for (const body of [{ team: own }, { team: own, name: 5 }, { team: 9, name: 'X' }, { name: 'X' }]) assert.equal((await a.post('rename', body)).status, 400);
  await a.post('addbot'); await a.post('addbot');
  await a.post('shuffle');
  await a.post('start');
  const play = await a.until((x) => x.phase === 'play');
  assert.equal(play.teams[own].name, 'Ham Squad');
  assert.equal((await a.post('rename', { team: own, name: 'Late' })).status, 409, 'not during a game');
  await s.stop();
});

const CURL = { game: 'curling', times: 1, duration: 9000 };
test('curling: the team closest to the target wins, and too far is as bad as too short', () => {
  const { aim } = GAMES.curling;
  assert.equal(CURLING_AIM, aim);
  assert.deepEqual(livePoints(CURL, [aim, 1, 0]), [100, Math.round(70 * closeness(1)), 0]);
  const [short, far] = livePoints(CURL, [aim - 0.1, aim + 0.1, aim].slice(0, 3));
  assert.equal(short, far);
  for (let x = 0; x <= 1; x += 0.01) assert.equal(livePoints(CURL, [x, aim])[0], closeness(x) === 1 ? 100 : Math.round(70 * closeness(x)), 'phones and server agree');
  assert.deepEqual(livePoints(CURL, [0, 0]), [0, 0]);
});
/** Rubs `perSecond` units until `until` ms, and lets the ham glide. */
function curl(twist, perSecond, until, rival = 0.3) {
  let now = 0;
  const duration = twist ? 7600 : 9000;
  const game = makeGame('curling', {
    seed: 5, twist, speed: 1, duration, color: '#fff', sfx() {}, good() {}, progress() {}, finish() {}, oops() {}, time: () => now,
    teams: () => [{ name: 'Rival', color: '#000', mine: false, members: [{ pull: rival, color: '#000' }] }, { name: 'Mine', color: '#fff', mine: true, members: [{ me: true, pull: 0, color: '#fff' }] }],
  });
  game.down(100, 300);
  let atStop = 0;
  let x = 100;
  for (; now <= duration; now += 16) {
    if (now < until) { x = x === 100 ? 100 + perSecond * 0.016 : 100; game.move(x, 300); }
    if (now < until) atStop = game.quality();
    game.update(now);
  }
  return { quality: game.quality(), atStop, won: game.won() };
}
test('curling: the ham glides on after the last rub, further on slippery ice, and rubbing all the time goes too far', () => {
  for (const twist of [false, true]) {
    const all = curl(twist, 2200, 99999);
    assert.ok(all.quality > 0.85, `${all.quality}`);
    assert.equal(curl(twist, 2200, 99999, 0.6).won, false);
  }
  const [easy, hard] = [false, true].map((twist) => curl(twist, 1500, 3000));
  assert.ok(easy.quality > easy.atStop + 0.08, JSON.stringify(easy));
  assert.ok(hard.quality - hard.atStop > easy.quality - easy.atStop);
  assert.equal(curl(false, 1500, 3700).won, true);
  assert.equal(curl(false, 0, 0).quality, 0);
});
