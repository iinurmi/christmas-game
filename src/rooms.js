// Rooms live in memory only: a restart ends running games, and nothing about players is stored.
import crypto from 'node:crypto';
import {
  BOT_NAMES, BOT_SKILLS, CODE_LETTERS, GAMES, HttpError, MAX_PLAYERS, MIN_TEAM_PLAYERS, TEAM_NAMES, TEAM_SIZES, bad, botResult, buildRounds, checkResult, checkThrown, cleanFace, cleanGames, cleanName, cleanTeamName, giveAwards, livePoints, playable, ranking,
  fastestTime, scoreResult, settleTeams, shuffleTeams, teamPoints, uniqueName, yardStrengths,
} from './logic.js';

export const CHARACTER_COUNT = 10; // must match CHARACTERS in public/art.js, and be at least MAX_PLAYERS

const DEFAULTS = {
  countdownMs: 3000, // "get ready" before each minigame
  bonusMs: 1800, // extra time for the BONUS animation
  graceMs: 1500, // wait for slow phones after time is up
  teamGraceMs: 3500, // the same when teams play live, where a missing result changes everyone's points
  reactionMs: 1300, // let the last finisher see their reaction
  scoresMs: 2500,
  hostGraceMs: 6000, // a host who reloads the page keeps the role
  lobbyGraceMs: 20000, // a disconnected player's place in the lobby
  emptyMs: 2 * 60 * 1000, // room with nobody connected
  idleMs: 30 * 60 * 1000, // room where nothing happens
  maxRooms: 200,
  durationScale: 1, // tests make rounds shorter
};

export function createRooms(options = {}) {
  const t = { ...DEFAULTS, ...options };
  const rooms = new Map();
  const newId = (bytes) => crypto.randomBytes(bytes).toString('base64url');

  // ---------- telling players what's going on ----------
  function publicState(room, me) {
    const r = room.rounds[room.index];
    return {
      type: 'state',
      now: Date.now(),
      code: room.code,
      phase: room.phase,
      gameNo: room.gameNo,
      you: me.id,
      host: room.host,
      games: room.games, // the challenges the host has chosen
      endsAt: room.endsAt,
      teamSize: room.teamSize, // 0: no teams
      teams: room.teams.filter((x) => room.phase === 'lobby' || room.players.some((p) => p.team === x.id)),
      round: r && room.phase !== 'lobby'
        ? { index: room.index, total: room.rounds.length, ...r, startAt: room.startAt, seenOther: me.seenOther }
        : null,
      awards: room.phase === 'final' ? room.awards : null,
      players: room.players.map((p) => ({
        id: p.id, name: p.name, team: p.team, color: p.team ?? p.color, // a team dresses alike
        character: p.character, face: p.face ? p.faceNo : 0, // the photo itself comes in a 'faces' message
        score: p.score, wins: p.wins,
        bot: p.bot, connected: p.bot || Boolean(p.send), waiting: p.waiting, done: Boolean(p.result), progress: p.progress, thrown: p.thrown,
        points: room.phase === 'scores' || room.phase === 'final' ? p.points : null,
      })),
    };
  }
  const broadcast = (room) => { for (const p of room.players) p.send?.(publicState(room, p)); };

  // ---------- game flow ----------
  function later(room, ms, fn) {
    clearTimeout(room.timer);
    room.timer = setTimeout(fn, ms);
  }
  const active = (room) => room.players.filter((p) => !p.waiting);

  function start(room) {
    room.players = room.players.filter((p) => p.send || p.bot);
    settle(room);
    room.gameNo++;
    room.rounds = buildRounds(Math.random, room.games, Boolean(room.teamSize)).map((r) => ({ ...r, duration: Math.round(r.duration * t.durationScale) }));
    room.index = -1;
    for (const p of room.players) {
      Object.assign(p, { waiting: false, score: 0, wins: 0, points: 0, stats: { oops: 0, fast: 0, perfect: 0, best: 0 } });
    }
    nextRound(room);
  }

  function nextRound(room) {
    room.index++;
    if (room.index >= room.rounds.length) return finish(room);
    const r = room.rounds[room.index];
    room.phase = 'play';
    const intro = t.countdownMs + (r.bonus ? t.bonusMs : 0);
    room.startAt = Date.now() + intro;
    room.endsAt = room.startAt + r.duration;
    room.closing = false;
    for (const p of room.players) {
      Object.assign(p, { result: null, progress: 0, thrown: {}, points: 0 });
      if (p.waiting) continue;
      // The card mentions what changed only if this player has seen the other version in this room.
      p.seenOther = p.seen[r.game] !== undefined && p.seen[r.game] !== r.twist;
      p.seen[r.game] = r.twist;
    }
    playBots(room);
    later(room, intro + r.duration + (GAMES[r.game].teams ? t.teamGraceMs : t.graceMs), () => endRound(room));
    broadcast(room);
  }

  // ---------- bots ----------
  function stopBots(room) {
    for (const timer of room.botTimers) clearTimeout(timer);
    room.botTimers = [];
  }

  /** Decide each bot's result now, and show it bit by bit during the round. */
  function playBots(room) {
    stopBots(room);
    const at = (ms, fn) => room.botTimers.push(setTimeout(fn, room.startAt + ms - Date.now()));
    for (const p of active(room).filter((x) => x.bot)) {
      p.plan = botResult(room.rounds[room.index], p.skill);
      const { quality, timeMs } = p.plan;
      p.plan.thrown = botThrows(room, p, quality);
      const part = (share) => Object.fromEntries(Object.entries(p.plan.thrown).map(([id, x]) => [id, x * share]));
      const steps = GAMES[room.rounds[room.index].game].teams ? 16 : 5; // everyone watches a live challenge move
      for (let i = 1; i < steps; i++) at((timeMs * i) / steps, () => showProgress(room, p, (quality * i) / steps, part(i / steps)));
      at(timeMs, () => { finishBot(p); broadcast(room); });
    }
  }

  const rivalsOf = (room, player) => room.teams.map((x) => x.id).filter((id) => id !== player.team);

  /** A bot has a favourite target, but throws a little at everyone. */
  function botThrows(room, bot, quality) {
    if (!GAMES[room.rounds[room.index].game].yards) return {};
    const rivals = rivalsOf(room, bot).filter((id) => active(room).some((p) => p.team === id));
    const likes = rivals.map(() => 0.1 + Math.random() ** 2);
    const sum = likes.reduce((a, b) => a + b, 0);
    return Object.fromEntries(rivals.map((id, i) => [id, (quality * likes[i]) / sum]));
  }

  function finishBot(p) {
    p.result = p.plan;
    p.thrown = p.plan.thrown;
    p.progress = p.plan.quality;
  }

  /** Nobody should have to wait for a bot: the ones still going finish at once. */
  function finishBots(room) {
    stopBots(room);
    for (const p of active(room)) if (p.bot && !p.result) finishBot(p);
  }

  function closeIfAllDone(room) {
    if (room.phase !== 'play' || room.closing) return;
    const people = active(room).filter((p) => !p.bot);
    if (people.some((p) => p.send && !p.result) || !people.some((p) => p.result)) return;
    room.closing = true;
    finishBots(room);
    broadcast(room);
    later(room, t.reactionMs, () => endRound(room));
  }

  function endRound(room) {
    finishBots(room);
    const r = room.rounds[room.index];
    const list = active(room);
    // Someone who lost the connection doesn't pull the team down.
    const counted = (team) => list.filter((p) => p.team === team.id && (p.bot || p.send || p.result));
    const live = GAMES[r.game].teams;
    // Still connected, but the result is stuck on a bad connection: what the others already saw counts.
    if (live) for (const p of list) if (p.send && !p.result && p.progress) p.result = { quality: p.progress, thrown: p.thrown, timeMs: r.duration, oops: 0 };
    const average = (team, key) => {
      const values = counted(team).map((p) => (p.result && key(p.result)) || 0);
      return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
    };
    const playing = room.teams.filter((team) => counted(team).length);
    const work = playing.map((team) => average(team, (x) => x.quality));
    const strengths = GAMES[r.game].yards
      ? yardStrengths(playing.map((team, i) => ({ id: team.id, work: work[i], thrown: Object.fromEntries(playing.map((x) => [x.id, average(team, (res) => res.thrown?.[x.id])])) })))
      : work;
    const shared = new Map(live && livePoints(r, strengths).map((points, i) => [playing[i].id, points]));
    const fastest = fastestTime(list.map((p) => p.result));
    for (const p of list) {
      p.points = live ? shared.get(p.team) ?? 0 : scoreResult(r, p.result, fastest);
      p.score += p.points;
      p.stats.best = Math.max(p.stats.best, p.points);
      if (p.result) {
        p.stats.oops += p.result.oops;
        if (p.result.quality === 1) p.stats.perfect++;
      }
    }
    const top = Math.max(0, ...list.map((p) => p.points));
    if (top > 0) for (const p of list) if (p.points === top) p.wins++;
    for (const team of room.teams) {
      team.points = teamPoints(r.rule, counted(team).map((p) => p.points));
      team.score += team.points;
    }
    const topTeam = Math.max(0, ...room.teams.map((x) => x.points));
    if (topTeam > 0) for (const team of room.teams) if (team.points === topTeam) team.wins++;
    const quickest = !live && list.filter((p) => p.result?.quality > 0.6).sort((a, b) => a.result.timeMs - b.result.timeMs)[0];
    if (quickest) quickest.stats.fast++;
    room.phase = 'scores';
    room.endsAt = Date.now() + t.scoresMs;
    later(room, t.scoresMs, () => nextRound(room));
    broadcast(room);
  }

  function finish(room) {
    room.phase = 'final';
    room.index = room.rounds.length - 1;
    room.endsAt = 0;
    room.awards = giveAwards(active(room));
    for (const p of room.players) p.waiting = false;
    broadcast(room);
  }

  function remove(room, player) {
    clearTimeout(player.goneTimer);
    player.send = null;
    player.close?.();
    room.players = room.players.filter((p) => p !== player);
    if (room.players.every((p) => p.bot)) return destroy(room);
    pickHost(room, player.id);
    settleLobby(room);
    broadcast(room);
    closeIfAllDone(room);
  }

  function pickHost(room, leavingId) {
    if (room.host !== leavingId) return;
    const next = room.players.find((p) => p.id !== leavingId && p.send);
    if (next) room.host = next.id;
  }

  function destroy(room) {
    clearTimeout(room.timer);
    stopBots(room);
    for (const p of room.players) {
      clearTimeout(p.goneTimer);
      p.close?.();
    }
    rooms.delete(room.code);
  }

  // ---------- what the API calls ----------
  /** Keeps the teams even when someone comes or goes. During a game nobody changes team. */
  function settle(room, options) {
    room.teams = room.teamSize ? settleTeams(room.players, room.teamSize, options).map((id) => ({ id, name: room.teamNames[id], score: 0, wins: 0, points: 0 })) : [];
  }
  const settleLobby = (room, options) => { if (room.phase === 'lobby') settle(room, options); };

  /** A random character nobody else in the room has. */
  function pickCharacter(room) {
    const free = Array.from({ length: CHARACTER_COUNT }, (_, i) => i).filter((c) => !room.players.some((p) => p.character === c));
    return free[crypto.randomInt(free.length)];
  }

  function newPlayer(room, name) {
    const used = room.players.map((p) => p.color);
    return {
      id: newId(6), bot: false, token: newId(24), name: uniqueName(name, room.players.map((p) => p.name)),
      color: Array.from({ length: MAX_PLAYERS }, (_, c) => c).find((c) => !used.includes(c)),
      character: pickCharacter(room), team: null, face: null, faceNo: 0,
      joined: ++room.joins, waiting: room.phase === 'play' || room.phase === 'scores',
      score: 0, wins: 0, points: 0, progress: 0, thrown: {}, result: null, send: null, close: null, goneTimer: null,
      stats: { oops: 0, fast: 0, perfect: 0, best: 0 }, seen: {}, seenOther: false,
    };
  }

  function addPlayer(room, name) {
    const player = newPlayer(room, name);
    room.players.push(player);
    settleLobby(room);
    // Someone who joins but never connects doesn't keep the place.
    player.goneTimer = setTimeout(() => remove(room, player), t.lobbyGraceMs);
    room.touched = Date.now();
    broadcast(room);
    return { code: room.code, token: player.token };
  }

  function create(nameInput) {
    const name = cleanName(nameInput);
    if (rooms.size >= t.maxRooms) throw new HttpError(503, 'The workshop is full. Try again in a few minutes.');
    let code;
    do code = Array.from({ length: 4 }, () => CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)]).join('');
    while (rooms.has(code));
    const room = {
      code, phase: 'lobby', players: [], host: null, games: Object.keys(GAMES), teamSize: 0, teams: [], teamNames: [...TEAM_NAMES], gameNo: 0, rounds: [], index: -1, startAt: 0, endsAt: 0,
      awards: null, timer: null, botTimers: [], closing: false, joins: 0, faces: 0, touched: Date.now(),
    };
    rooms.set(code, room);
    const joined = addPlayer(room, name);
    room.host = room.players[0].id;
    return joined;
  }

  function get(code) {
    const room = rooms.get(code);
    if (!room) throw new HttpError(404, 'No room with that code');
    return room;
  }

  function join(code, nameInput) {
    const name = cleanName(nameInput);
    const room = get(code);
    if (room.players.length >= MAX_PLAYERS) throw new HttpError(409, `That room is full (${MAX_PLAYERS} players)`);
    return addPlayer(room, name);
  }

  function auth(code, token) {
    const room = get(code);
    const player = typeof token === 'string' && token ? room.players.find((p) => p.token === token) : null;
    if (!player) throw new HttpError(401, 'You are not in this room');
    room.touched = Date.now();
    return { room, player };
  }

  /** Attach a live connection. Returns a function to call when it drops. */
  function connect({ room, player }, send, close) {
    player.close?.('replaced'); // the same player in a new tab replaces the old connection, which is told so and stops
    clearTimeout(player.goneTimer);
    player.send = send;
    player.close = close;
    if (!room.players.some((p) => p.id === room.host && p.send)) {
      const host = room.players.find((p) => p.id === room.host);
      if (!host) room.host = player.id;
    }
    // Everyone's photos first, so the first state can already show the faces.
    send({ type: 'faces', faces: Object.fromEntries(room.players.filter((p) => p.face).map((p) => [p.id, p.face])) });
    broadcast(room);
    return () => {
      if (player.send !== send) return; // already replaced
      player.send = null;
      player.close = null;
      broadcast(room);
      closeIfAllDone(room);
      player.goneTimer = setTimeout(() => {
        pickHost(room, player.id);
        broadcast(room);
        if (room.phase === 'lobby' || room.phase === 'final') {
          player.goneTimer = setTimeout(() => remove(room, player), Math.max(0, t.lobbyGraceMs - t.hostGraceMs));
        }
      }, t.hostGraceMs);
    };
  }

  function lobbyHostOnly({ room, player }) {
    if (room.host !== player.id) throw new HttpError(403, 'Only the host can change the bots');
    if (room.phase !== 'lobby') throw new HttpError(409, 'Bots can only be changed in the lobby');
  }

  function addBot(who) {
    lobbyHostOnly(who);
    const { room } = who;
    if (room.players.length >= MAX_PLAYERS) throw new HttpError(409, `The room is full (${MAX_PLAYERS} players)`);
    const free = BOT_NAMES.filter((n) => !room.players.some((p) => p.name === n));
    const name = uniqueName(free[crypto.randomInt(free.length || 1)] ?? 'Bot', room.players.map((p) => p.name));
    // The least used skill level, so a group of bots is always a mix.
    const count = (skill) => room.players.filter((p) => p.skill === skill).length;
    const fewest = Math.min(...BOT_SKILLS.map(count));
    const skills = BOT_SKILLS.filter((s) => count(s) === fewest);
    // No token: nobody can act as a bot.
    room.players.push({ ...newPlayer(room, name), bot: true, token: null, skill: skills[crypto.randomInt(skills.length)] });
    settleLobby(room);
    broadcast(room);
  }

  function removeBot(who) {
    lobbyHostOnly(who);
    const bot = who.room.players.findLast((p) => p.bot);
    if (!bot) throw new HttpError(409, 'There are no bots to remove');
    remove(who.room, bot);
  }

  function setGames({ room, player }, body) {
    if (room.host !== player.id) throw new HttpError(403, 'Only the host can choose the challenges');
    if (room.phase !== 'lobby' && room.phase !== 'final') throw new HttpError(409, 'Challenges can only be changed between games');
    room.games = cleanGames(body.games);
    broadcast(room);
  }

  // ---------- teams ----------
  function teamHostOnly({ room, player }) {
    if (room.host !== player.id) throw new HttpError(403, 'Only the host can change the teams');
    if (room.phase !== 'lobby') throw new HttpError(409, 'Teams can only be changed in the lobby');
  }

  function setTeams(who, body) {
    teamHostOnly(who);
    if (body.size !== 0 && !TEAM_SIZES.includes(body.size)) throw bad('Unknown team size');
    const { room } = who;
    room.teamSize = body.size;
    if (!body.size) for (const p of room.players) p.team = null;
    settleLobby(room);
    broadcast(room);
  }

  function shuffleRoom(who) {
    teamHostOnly(who);
    const { room } = who;
    if (!room.teamSize) throw new HttpError(409, 'Teams are off');
    shuffleTeams(room.players, room.teamSize);
    settle(room);
    broadcast(room);
  }

  /** Players name their own team, and the host any team. A name stays with its colour while the room is open. */
  function renameTeam({ room, player }, body) {
    if (!room.teamSize || room.phase !== 'lobby') throw new HttpError(409, 'Teams can only be changed in the lobby');
    const team = room.teams.find((x) => x.id === body.team);
    if (!team) throw bad('Unknown team');
    if (player.team !== team.id && room.host !== player.id) throw new HttpError(403, 'Only the team or the host can rename it');
    team.name = room.teamNames[team.id] = cleanTeamName(body.name, team.id, room.teamNames.filter((_, id) => id !== team.id));
    broadcast(room);
  }

  /** Players choose their own team. Bots make room, and what is still uneven is evened out at the start. */
  function joinTeam({ room, player }, body) {
    if (!room.teamSize || room.phase !== 'lobby') throw new HttpError(409, 'Teams can only be changed in the lobby');
    if (!room.teams.some((x) => x.id === body.team)) throw bad('Unknown team');
    player.team = body.team;
    settleLobby(room, { botsOnly: true });
    broadcast(room);
  }

  /** From the final scores back to the lobby, to change the teams or the bots. */
  function backToLobby({ room, player }) {
    if (room.host !== player.id) throw new HttpError(403, 'Only the host can do that');
    if (room.phase !== 'final') throw new HttpError(409, 'The game is still running');
    room.phase = 'lobby';
    settleLobby(room);
    broadcast(room);
  }

  /** The host stops a running game: everyone goes back to the lobby, and there is no winner. */
  function endGame({ room, player }) {
    if (room.host !== player.id) throw new HttpError(403, 'Only the host can end the game');
    if (room.phase !== 'play' && room.phase !== 'scores') throw new HttpError(409, 'No game is running');
    clearTimeout(room.timer);
    stopBots(room);
    room.phase = 'lobby';
    room.endsAt = 0;
    for (const p of room.players) {
      p.waiting = false;
      if (p.send || p.bot) continue;
      // Someone who dropped out during the game gets the usual time to come back to the lobby.
      clearTimeout(p.goneTimer);
      p.goneTimer = setTimeout(() => remove(room, p), t.lobbyGraceMs);
    }
    settleLobby(room);
    broadcast(room);
  }

  function requestStart({ room, player }) {
    if (room.host !== player.id) throw new HttpError(403, 'Only the host can start the game');
    if (room.phase !== 'lobby' && room.phase !== 'final') throw new HttpError(409, 'The game is already running');
    if (!room.players.some((p) => p.send)) throw new HttpError(409, 'Nobody is connected');
    if (room.teamSize && room.players.filter((p) => p.send || p.bot).length < MIN_TEAM_PLAYERS) {
      throw new HttpError(409, `Teams need at least ${MIN_TEAM_PLAYERS} players`);
    }
    if (!playable(room.games, room.teamSize > 0).length) throw new HttpError(409, 'The challenges you picked need teams');
    start(room);
  }

  function currentRound(room, player, body) {
    if (room.phase !== 'play' || player.waiting || body.round !== room.index || body.game !== room.gameNo) {
      throw new HttpError(409, 'That round is over');
    }
    return room.rounds[room.index];
  }

  function progress({ room, player }, body) {
    const r = currentRound(room, player, body);
    if (typeof body.progress !== 'number' || !(body.progress >= 0 && body.progress <= 1)) throw new HttpError(400, 'invalid progress');
    if (player.result) return;
    showProgress(room, player, body.progress, GAMES[r.game].yards ? checkThrown(body.thrown, body.progress, rivalsOf(room, player)) : {});
  }

  function showProgress(room, player, value, thrown) {
    player.progress = value;
    player.thrown = thrown;
    for (const p of room.players) p.send?.({ type: 'progress', id: player.id, progress: value, thrown });
  }

  function result({ room, player }, body) {
    const r = currentRound(room, player, body);
    if (player.result) throw new HttpError(409, 'Already finished this round');
    const checked = checkResult(r, body, Date.now() - room.startAt);
    checked.thrown = GAMES[r.game].yards ? checkThrown(body.thrown, checked.quality, rivalsOf(room, player)) : {};
    player.result = checked;
    player.thrown = checked.thrown;
    player.progress = player.result.quality;
    broadcast(room);
    closeIfAllDone(room);
  }

  // ---------- face photos ----------
  /** Sets or removes your own photo. The host can also remove anyone's photo, but never set one. Works in every phase. */
  function setFace({ room, player }, body) {
    let target = player;
    if (body.id !== undefined && body.id !== null && body.id !== player.id) {
      if (room.host !== player.id || body.face !== null) throw new HttpError(403, 'You can only change your own photo');
      // Someone who already left took their photo along, so there is nothing left to do.
      target = room.players.find((p) => p.id === body.id);
      if (!target) return;
    }
    const face = cleanFace(body.face);
    if (face === target.face) return;
    target.face = face;
    target.faceNo = face ? ++room.faces : 0; // a new number tells phones that the photo changed
    for (const p of room.players) p.send?.({ type: 'faces', faces: { [target.id]: face } });
    broadcast(room);
  }

  const sweep = () => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.players.some((p) => p.send)) room.emptySince = 0;
      else room.emptySince ||= now;
      if ((room.emptySince && now - room.emptySince >= t.emptyMs) || now - room.touched >= t.idleMs) destroy(room);
    }
  };
  const sweeper = setInterval(sweep, 30000);
  sweeper.unref();

  return {
    create, join, auth, connect, progress, result, sweep, start: requestStart, addbot: addBot, removebot: removeBot, games: setGames,
    teams: setTeams, team: joinTeam, shuffle: shuffleRoom, rename: renameTeam, lobby: backToLobby, end: endGame, face: setFace,
    leave: ({ room, player }) => remove(room, player),
    size: () => rooms.size,
    standings: (code) => ranking(get(code).players),
    close() {
      clearInterval(sweeper);
      for (const room of [...rooms.values()]) destroy(room);
    },
  };
}
