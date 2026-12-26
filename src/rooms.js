// Rooms live in memory only: a restart ends running games, and nothing about players is stored.
import crypto from 'node:crypto';
import {
  BOT_NAMES, BOT_SKILLS, CODE_LETTERS, GAMES, HttpError, MAX_PLAYERS, botResult, buildRounds, checkResult, cleanGames, cleanName, giveAwards, ranking, scoreResult, uniqueName,
} from './logic.js';

export const CHARACTER_COUNT = 10; // must match CHARACTERS in public/art.js, and be at least MAX_PLAYERS

const DEFAULTS = {
  countdownMs: 3000, // "get ready" before each minigame
  bonusMs: 1800, // extra time for the BONUS animation
  graceMs: 1500, // wait for slow phones after time is up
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
      round: r && room.phase !== 'lobby'
        ? { index: room.index, total: room.rounds.length, ...r, startAt: room.startAt, seenOther: me.seenOther }
        : null,
      awards: room.phase === 'final' ? room.awards : null,
      players: room.players.map((p) => ({
        id: p.id, name: p.name, color: p.color, character: p.character, score: p.score, wins: p.wins,
        bot: p.bot, connected: p.bot || Boolean(p.send), waiting: p.waiting, done: Boolean(p.result), progress: p.progress,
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
    room.gameNo++;
    room.rounds = buildRounds(Math.random, room.games).map((r) => ({ ...r, duration: Math.round(r.duration * t.durationScale) }));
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
      Object.assign(p, { result: null, progress: 0, points: 0 });
      if (p.waiting) continue;
      // The card mentions what changed only if this player has seen the other version in this room.
      p.seenOther = p.seen[r.game] !== undefined && p.seen[r.game] !== r.twist;
      p.seen[r.game] = r.twist;
    }
    playBots(room);
    later(room, intro + r.duration + t.graceMs, () => endRound(room));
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
      for (let i = 1; i <= 4; i++) at((timeMs * i) / 5, () => showProgress(room, p, (quality * i) / 5));
      at(timeMs, () => { finishBot(p); broadcast(room); });
    }
  }

  function finishBot(p) {
    p.result = p.plan;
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
    for (const p of list) {
      p.points = scoreResult(r, p.result);
      p.score += p.points;
      p.stats.best = Math.max(p.stats.best, p.points);
      if (p.result) {
        p.stats.oops += p.result.oops;
        if (p.result.quality === 1) p.stats.perfect++;
      }
    }
    const top = Math.max(0, ...list.map((p) => p.points));
    if (top > 0) for (const p of list) if (p.points === top) p.wins++;
    const quickest = list.filter((p) => p.result?.quality > 0.6).sort((a, b) => a.result.timeMs - b.result.timeMs)[0];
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
      character: pickCharacter(room),
      joined: ++room.joins, waiting: room.phase === 'play' || room.phase === 'scores',
      score: 0, wins: 0, points: 0, progress: 0, result: null, send: null, close: null, goneTimer: null,
      stats: { oops: 0, fast: 0, perfect: 0, best: 0 }, seen: {}, seenOther: false,
    };
  }

  function addPlayer(room, name) {
    const player = newPlayer(room, name);
    room.players.push(player);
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
      code, phase: 'lobby', players: [], host: null, games: Object.keys(GAMES), gameNo: 0, rounds: [], index: -1, startAt: 0, endsAt: 0,
      awards: null, timer: null, botTimers: [], closing: false, joins: 0, touched: Date.now(),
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
    player.close?.(); // the same player in a new tab replaces the old connection
    clearTimeout(player.goneTimer);
    player.send = send;
    player.close = close;
    if (!room.players.some((p) => p.id === room.host && p.send)) {
      const host = room.players.find((p) => p.id === room.host);
      if (!host) room.host = player.id;
    }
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

  function requestStart({ room, player }) {
    if (room.host !== player.id) throw new HttpError(403, 'Only the host can start the game');
    if (room.phase !== 'lobby' && room.phase !== 'final') throw new HttpError(409, 'The game is already running');
    if (!room.players.some((p) => p.send)) throw new HttpError(409, 'Nobody is connected');
    start(room);
  }

  function currentRound(room, player, body) {
    if (room.phase !== 'play' || player.waiting || body.round !== room.index || body.game !== room.gameNo) {
      throw new HttpError(409, 'That round is over');
    }
    return room.rounds[room.index];
  }

  function progress({ room, player }, body) {
    currentRound(room, player, body);
    if (typeof body.progress !== 'number' || !(body.progress >= 0 && body.progress <= 1)) throw new HttpError(400, 'invalid progress');
    if (player.result) return;
    showProgress(room, player, body.progress);
  }

  function showProgress(room, player, value) {
    player.progress = value;
    for (const p of room.players) p.send?.({ type: 'progress', id: player.id, progress: value });
  }

  function result({ room, player }, body) {
    const r = currentRound(room, player, body);
    if (player.result) throw new HttpError(409, 'Already finished this round');
    player.result = checkResult(r, body, Date.now() - room.startAt);
    player.progress = player.result.quality;
    broadcast(room);
    closeIfAllDone(room);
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
    leave: ({ room, player }) => remove(room, player),
    size: () => rooms.size,
    standings: (code) => ranking(get(code).players),
    close() {
      clearInterval(sweeper);
      for (const room of [...rooms.values()]) destroy(room);
    },
  };
}
