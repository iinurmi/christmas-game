// Pure game rules: which minigames exist, round order, scoring and awards. No I/O here.
import { HALF_SPEED_AT, SCORING, TEAM_GAMES, TYPES } from '../public/scoring.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const bad = (message) => new HttpError(400, message);

export const MAX_PLAYERS = 10; // public/art.js needs a colour for each, and giveAwards enough titles
export const ROUNDS = 10;
export const TEAM_ROUNDS = 3; // team challenges in a team game. More would leave too few rounds for the best and lowest rules.
export const TEAM_SIZES = [2, 3]; // what the host can choose, besides no teams
export const TEAM_NAMES = ['Red team', 'Green team', 'Blue team', 'Gold team', 'Purple team']; // in the order of COLORS in public/art.js
export const MIN_TEAM_PLAYERS = 4; // two teams of two
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O: they look like 1 and 0

// ms: play time at normal speed. minMs: nobody can finish faster than this, so faster claims are rejected.
// teams: only in team games, where the teams play one shared challenge live. See livePoints.
// pace: how early bots finish, as shares of the play time: the quickest and the slowest. Without it, they play to the end.
// How each one gives points is in public/scoring.js.
export const GAMES = {
  drop: { ms: 8000, minMs: 3000 },
  roof: { ms: 7000, minMs: 0, pace: [0.1, 1] },
  list: { ms: 8000, minMs: 500, pace: [0.25, 0.8] },
  lights: { ms: 7000, minMs: 400, pace: [0.2, 0.7] },
  candles: { ms: 7000, minMs: 400, pace: [0.25, 0.75] },
  tree: { ms: 8500, minMs: 1200, pace: [0.3, 0.65] },
  globe: { ms: 6500, minMs: 500, pace: [0.3, 1] },
  wrap: { ms: 8000, minMs: 600, pace: [0.3, 0.9] },
  board: { ms: 8000, minMs: 3000 },
  chute: { ms: 7000, minMs: 2500 },
  shop: { ms: 10000, minMs: 500, pace: [0.25, 1] },
  deer: { ms: 8000, minMs: 3000 },
  snowball: { ms: 9000, minMs: 1500, pace: [0.25, 1] },
  draw: { ms: 10500, minMs: 1500, pace: [0.4, 1] },
  brush: { ms: 8500, minMs: 500, pace: [0.35, 1] },
  ham: { ms: 8500, minMs: 2500 },
  sprout: { ms: 8500, minMs: 3000 },
  hockey: { ms: 9000, minMs: 1300, pace: [0.25, 1] },
  candy: { ms: 7000, minMs: 1300, pace: [0.4, 1] },
  traffic: { ms: 8500, minMs: 3000 },
  railway: { ms: 10500, minMs: 1500, pace: [0.35, 1] }, // includes the train's 1.3 second lap
  porridge: { ms: 9000, minMs: 1300, pace: [0.4, 1] },
  swap: { ms: 10500, minMs: 4500, pace: [0.78, 1] }, // most of it is watching three shuffles
  pekoni: { ms: 8500, minMs: 1300, pace: [0.3, 1] },
  wine: { ms: 10000, minMs: 1800, pace: [0.72, 1] },
  saw: { ms: 10000, minMs: 1500, pace: [0.3, 1] },
  delivery: { ms: 9500, minMs: 3000 },
  photo: { ms: 9000, minMs: 1500, pace: [0.35, 1] }, // includes a second to look at the photo
  nose: { ms: 9500, minMs: 1300 },
  mug: { ms: 10500, minMs: 2500, pace: [0.6, 1] },
  tug: { ms: 9500, minMs: 3000, teams: true },
  curling: { ms: 9500, minMs: 3000, teams: true },
  fight: { ms: 9500, minMs: 3500, teams: true },
  shovel: { ms: 9000, minMs: 3500, teams: true, yards: true }, // yards: players throw snow at each other. See yardStrengths.
  flight: { ms: 9000, minMs: 3500 }, // over when the last missile has hit or burst
};

const cleanText = (input) => [...input.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 14).join('').trim();

export function cleanName(input) {
  if (typeof input !== 'string') throw bad('Please type a nickname');
  const name = cleanText(input);
  if (!name) throw bad('Please type a nickname');
  return name;
}

/** A team's new name. An empty one brings back the original. `others` are the names of the other teams. */
export function cleanTeamName(input, id, others) {
  if (typeof input !== 'string') throw bad('Please type a team name');
  const name = cleanText(input) || TEAM_NAMES[id];
  if (others.some((x) => x.toLowerCase() === name.toLowerCase())) throw new HttpError(409, 'Another team has that name');
  return name;
}

export function uniqueName(name, taken) {
  let out = name;
  for (let n = 2; taken.includes(out); n++) out = `${[...name].slice(0, 12).join('')} ${n}`;
  return out;
}

export const cleanCode = (input) => String(input ?? '').trim().toUpperCase();

// A face photo: a small JPEG made on the phone (128 px), sent as a data URL.
export const MAX_FACE_BYTES = 16 * 1024;
const FACE_START = 'data:image/jpeg;base64,';
const FACE_MAX_LENGTH = FACE_START.length + Math.ceil(MAX_FACE_BYTES / 3) * 4; // the longest base64 text a photo can have

/** Checks a face photo. Returns the data URL, or null to remove the photo. Throws if it is not a small JPEG. */
export function cleanFace(input) {
  if (input === null) return null;
  // The message never repeats the input: photos must not end up in errors or logs.
  const fail = () => bad('That photo did not work');
  // Length first, so a huge string is never decoded.
  if (typeof input !== 'string' || input.length > FACE_MAX_LENGTH || !input.startsWith(FACE_START)) throw fail();
  const text = input.slice(FACE_START.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(text) || text.length % 4) throw fail();
  const bytes = Buffer.from(text, 'base64');
  // Encoding the bytes again must give the same text: this rejects odd padding and leftover bits.
  if (bytes.toString('base64') !== text) throw fail();
  if (bytes.length > MAX_FACE_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw fail();
  return input;
}

function shuffle(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The host's choice of challenges, checked and in our own order. */
export function cleanGames(input) {
  if (!Array.isArray(input) || !input.every((g) => typeof g === 'string' && Object.hasOwn(GAMES, g))) throw bad('Unknown challenge');
  if (!input.length) throw bad('Pick at least one challenge');
  return Object.keys(GAMES).filter((g) => input.includes(g));
}

/** Every challenge comes once before any comes again, and never twice in a row (unless there is only one). */
function pickGames(games, rand) {
  const out = [];
  while (out.length < ROUNDS) {
    const next = shuffle(games, rand);
    if (next[0] === out.at(-1)) next.push(next.shift());
    out.push(...next);
  }
  return out.slice(0, ROUNDS);
}

/** The chosen challenges that can come up: the team ones need teams. */
export const playable = (games, teams) => games.filter((g) => teams || !GAMES[g].teams);

/** 10 challenges out of the chosen ones, all different if at least 10 are chosen. The trickier version (twist) is used in the second half.
 * One surprise bonus round in the middle (4-7) gives double points, and the last round gives triple.
 * With teams, three team challenges come up (if chosen), and two other rounds count only the team's best score and two only its lowest. */
export function buildRounds(rand = Math.random, games = Object.keys(GAMES), teams = false) {
  const bonus = 3 + Math.floor(rand() * 4);
  const pool = playable(games, teams);
  const live = shuffle(pool.filter((g) => GAMES[g].teams), rand);
  const others = shuffle(pool.filter((g) => !GAMES[g].teams), rand);
  const rounds = pickGames([...live.slice(0, TEAM_ROUNDS), ...others, ...live.slice(TEAM_ROUNDS)].slice(0, ROUNDS), rand).map((game, i) => ({
    game,
    twist: i >= ROUNDS / 2,
    bonus: i === bonus,
    times: i === bonus ? 2 : i === ROUNDS - 1 ? 3 : 1, // points are multiplied by this
    seed: Math.floor(rand() * 2 ** 31),
    speed: Number((1 + i * 0.05).toFixed(2)),
    duration: Math.round(GAMES[game].ms / (1 + i * 0.03)),
  }));
  if (teams) {
    const plain = rounds.filter((r, i) => i > 0 && r.times === 1 && !GAMES[r.game].teams);
    const special = shuffle(plain, rand);
    ['best', 'lowest', 'best', 'lowest'].forEach((rule, i) => { if (special[i]) special[i].rule = rule; });
  }
  return rounds;
}

/** Checks a reported result. Returns clean values or throws if the claim is impossible. */
export function checkResult(round, body, elapsedMs) {
  const { quality, timeMs, oops = 0 } = body;
  for (const v of [quality, timeMs, oops]) if (typeof v !== 'number' || !Number.isFinite(v)) throw bad('invalid result');
  if (quality < 0 || quality > 1 || timeMs < 0 || oops < 0) throw bad('invalid result');
  // 750 ms of slack for clock differences between phone and server.
  if (elapsedMs < -750 || timeMs > elapsedMs + 750) throw bad('result sent too early');
  if (quality > 0.5 && timeMs < GAMES[round.game].minMs) throw bad('impossibly fast');
  return { quality, timeMs: Math.min(timeMs, round.duration), oops: Math.min(99, Math.floor(oops)) };
}

/** How many of the 100 points depend on speed in a challenge. */
export const speedPointsOf = (game) => SCORING[game].speedPoints ?? TYPES[SCORING[game].type].speedPoints;

/** The time the others are compared with: the fastest one who did at least half of it, so rushing through badly sets no record. */
export function fastestTime(results) {
  const done = results.filter(Boolean);
  const good = done.filter((r) => r.quality >= 0.5);
  return Math.min(...(good.length ? good : done).map((r) => r.timeMs));
}

/** 0-100 points for how well and how fast, by public/scoring.js. Then multiplied in the bonus and last rounds.
 * Speed is compared with the fastest player of the round. Running out of time gives no speed points. */
export function scoreResult(round, r, fastestMs = r?.timeMs) {
  if (!r) return 0;
  const most = speedPointsOf(round.game);
  const behind = Math.max(0, r.timeMs - fastestMs) / 1000;
  const speed = r.timeMs >= round.duration ? 0 : 1 / (1 + behind / HALF_SPEED_AT);
  return Math.round(r.quality * (100 - most + most * speed)) * round.times;
}

/** Points for a team, from its members' points. The average is fair to teams of different sizes. */
export function teamPoints(rule, points) {
  if (!points.length) return 0;
  if (rule === 'best') return Math.max(...points);
  if (rule === 'lowest') return Math.min(...points);
  return Math.round(points.reduce((a, b) => a + b, 0) / points.length);
}

/** How much of the snow a player shovelled went to each rival team, as shares like `quality`. Nobody can throw more than they shovelled. */
export function checkThrown(thrown, quality, rivals) {
  if (thrown === undefined) return {};
  if (typeof thrown !== 'object' || thrown === null || Array.isArray(thrown)) throw bad('invalid throws');
  const out = {};
  let sum = 0;
  for (const [id, share] of Object.entries(thrown)) {
    if (!rivals.some((x) => String(x) === id) || typeof share !== 'number' || !(share >= 0 && share <= 1)) throw bad('invalid throws');
    out[id] = share;
    sum += share;
  }
  if (sum > quality + 0.001) throw bad('invalid throws');
  return out;
}

/** How clean each yard is (0-1), from teams as { id, work, thrown }: averages of what the members shovelled and threw at each team.
 * Every yard starts at `startPoints`. Shovelling makes it cleaner, and a part (`rivalSnow`) of what the others throw in makes it worse,
 * shared by the number of rivals: so even if everybody picks the same team, good shovelling still helps. A team that does nothing gets 0.
 * Keep the same as `yardSnow` in public/games.js. */
export function yardStrengths(teams) {
  const start = SCORING.shovel.startPoints / 100;
  const part = SCORING.shovel.rivalSnow / 100;
  return teams.map((team) => {
    if (!team.work) return 0;
    const landed = teams.reduce((sum, x) => sum + (x === team ? 0 : x.thrown[team.id] ?? 0), 0) / Math.max(1, teams.length - 1);
    return Math.max(0, Math.round(100 * (start + (1 - start) * (team.work - part * landed))) / 100);
  });
}

/** Points for each team in a shared live challenge, from how hard each one pulled (0-1).
 * In curling, the closest to the target wins instead of the strongest. The points are TEAM_GAMES in public/scoring.js. */
export function livePoints(round, strengths) {
  // In Not My Snow the points are how clean the yard is.
  if (GAMES[round.game].yards) return strengths.map((x) => Math.round(100 * x) * round.times);
  const aim = round.game === 'curling' && SCORING.curling.target / 100;
  // Rounded, so teams that look equally close share the win. public/games.js has the same sum in `closeness`.
  const pulls = aim ? strengths.map((x) => Math.round(100 * Math.max(0, 1 - Math.abs(x - aim) / aim)) / 100) : strengths;
  const best = Math.max(0, ...pulls);
  return pulls.map((x) => (best ? Math.round(x === best ? TEAM_GAMES.winner : (TEAM_GAMES.others * x) / best) * round.times : 0));
}

/** Puts everyone in a team and evens the teams out, moving as few people as possible: bots first, then the newest.
 * With `botsOnly`, people stay where they chose to be, so a team can be empty.
 * Changes `team` on the players and returns the teams. */
export function settleTeams(players, size, { botsOnly = false } = {}) {
  const wanted = Math.max(2, size === 2 ? Math.floor(players.length / 2) : Math.ceil(players.length / size));
  const members = (team) => players.filter((p) => p.team === team);
  const used = () => [...new Set(players.map((p) => p.team).filter((t) => t !== null))].sort((a, b) => a - b);
  const bySize = (teams) => [...teams].sort((a, b) => members(a).length - members(b).length || a - b);
  if (!botsOnly) while (used().length > wanted) for (const p of members(bySize(used())[0])) p.team = null;
  const teams = used();
  for (let t = 0; teams.length < wanted; t++) if (!teams.includes(t)) teams.push(t);
  for (const p of players) if (p.team === null) p.team = bySize(teams)[0];
  for (;;) {
    const order = bySize(teams);
    const small = order[0];
    const from = order.reverse().find((t) => members(t).length - members(small).length > 1 && (!botsOnly || members(t).some((p) => p.bot)));
    if (from === undefined) return teams.sort((a, b) => a - b);
    members(from).sort((a, b) => b.bot - a.bot || b.joined - a.joined)[0].team = small;
  }
}

/** Random new teams. Of many tries, the one with the fewest old teammates together wins, so a shuffle always feels like one. */
export function shuffleTeams(players, size, rand = Math.random) {
  const before = players.map((p) => p.team);
  let best = null;
  for (let i = 0; i < 40 && best?.repeats !== 0; i++) {
    for (const p of players) p.team = null;
    settleTeams(shuffle(players, rand), size);
    let repeats = 0;
    players.forEach((p, a) => players.forEach((q, b) => {
      if (a < b && p.team === q.team && before[a] !== null && before[a] === before[b]) repeats++;
    }));
    if (!best || repeats < best.repeats) best = { repeats, teams: players.map((p) => p.team) };
  }
  players.forEach((p, i) => { p.team = best.teams[i]; });
}

// Bots don't play the minigames: they get a believable made-up result instead.
export const BOT_NAMES = ['Nutmeg', 'Tinsel', 'Pickle', 'Mitten', 'Fudge', 'Sprout', 'Clove', 'Marzipan', 'Icicle'];
export const BOT_SKILLS = [0.45, 0.65, 0.85]; // rough average quality of a weak, a normal and a strong bot

export function botResult(round, skill, rand = Math.random) {
  const flop = rand() < 0.25 * (1 - skill);
  const raw = flop ? rand() * 0.25 : skill + (rand() - 0.5) * 0.5;
  const { pace, minMs } = GAMES[round.game];
  const aim = round.game === 'curling' && SCORING.curling.target / 100;
  // Full marks in Tug of War are 14 taps a second, in Not My Snow 5 swipes, and in Snowball Fight hits in no time: more than people manage. Elsewhere trying gives something, as for people.
  const quality = aim ? Math.min(1, Math.max(0.05, aim + (rand() - 0.5) * (1.3 - skill)))
    : round.game === 'tug' ? Math.max(0.05, raw) * (round.twist ? 0.55 : 0.75) : round.game === 'shovel' ? Math.max(0.15, raw) * 0.8 : round.game === 'fight' ? Math.max(0.1, raw) * 0.6 : raw > 0.95 ? 1 : Math.max(0.2, raw);
  const share = pace ? pace[1] - (pace[1] - pace[0]) * (skill * 0.6 + rand() * 0.35) : 0.9 + rand() * 0.1;
  const timeMs = Math.min(round.duration, Math.max(minMs, Math.round(round.duration * share)));
  return { quality, timeMs, oops: Math.floor(rand() * (1 - quality) * 6) };
}

export const ranking = (players) => [...players].sort((a, b) => b.score - a.score || b.wins - a.wins || a.joined - b.joined);

/** One playful award per player, each used once. */
export function giveAwards(players) {
  const ranked = ranking(players);
  const out = {};
  const give = (p, title) => { if (p && !out[p.id]) out[p.id] = title; };
  const best = (key, min = 0) => {
    const left = ranked.filter((p) => !out[p.id] && key(p) > min);
    return left.sort((a, b) => key(b) - key(a))[0];
  };
  give(ranked[0], 'Saviour of Christmas');
  give(best((p) => p.stats.oops, 3), 'Coal Collector');
  give(best((p) => p.stats.fast, 0), 'Fastest Mittens');
  give(best((p) => p.stats.perfect, 0), 'Perfectionist Elf');
  give(best((p) => p.stats.best, 60), 'One-Hit Wonder');
  const rest = ['Head of Cocoa', 'Moral Support Elf', 'Napping Reindeer', 'Glitter Inspector', 'Sock Quality Control',
    'Gingerbread Taster', 'Bauble Polisher', 'Sleigh Parking Attendant', 'Keeper of the Stapler'];
  for (const p of ranked) if (!out[p.id]) out[p.id] = rest.shift();
  return out;
}

export function rateLimiter({ windowMs, max }) {
  const hits = new Map();
  return (key) => {
    const now = Date.now();
    let e = hits.get(key);
    if (!e || now > e.reset) hits.set(key, (e = { count: 0, reset: now + windowMs }));
    e.count++;
    if (hits.size > 10000) for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
    return e.count <= max;
  };
}
