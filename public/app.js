// Screens, the live connection and the minigame runner.
import { CHARACTERS, COLORS, CREAM, H, INK, W, box, elf, fitText, poly, setMyCharacter, setMyFace, star, text, trophy } from './art.js';
import { isSoundOn, setMusic, setSound, setTempo, sfx, unlock } from './audio.js';
import { chooseFace, closeFace } from './face.js';
import { INFO, cardText, drawGuide, makeGame } from './games.js';
import { drawPodium, podiumCues, podiumLength } from './podium.js';

const main = document.getElementById('main');
const $ = (id) => document.getElementById(id);
/** Build an element. Text always goes in as text, never as HTML. */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
let noticeTimer;
function notice(msg, ms = 3500) {
  $('notice').textContent = msg;
  $('notice').hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $('notice').hidden = true; }, ms);
}

// ---------- talking to the server ----------
const load = (store) => { try { return JSON.parse(store.getItem('tr-seat')); } catch { return null; } };
let seat = load(sessionStorage); // { code, token }: this tab's place in a room
let state = null;
let offset = Infinity; // this device's clock minus the server's
let connection = 0;
const serverNow = () => Date.now() - offset;

async function api(path, body = {}, signal = undefined) {
  const res = await fetch(`api/rooms${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(seat ? { 'X-Player-Token': seat.token } : {}) },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong'), { status: res.status });
  return data;
}
const send = (action, body, signal) => api(`/${seat.code}/${action}`, body, signal);

function takeSeat(s, name) {
  seat = { code: s.code, token: s.token, name };
  sessionStorage.setItem('tr-seat', JSON.stringify(seat));
  localStorage.setItem('tr-seat', JSON.stringify(seat));
  history.replaceState(null, '', `?room=${s.code}`);
  connect();
  sendStartFace();
}
function dropSeat(message) {
  connection++;
  seat = null;
  state = null;
  round = null;
  podium = null;
  picker = null;
  renaming = null;
  faces.clear();
  setMyFace(null);
  startFace = null;
  closeFace();
  sessionStorage.removeItem('tr-seat');
  localStorage.removeItem('tr-seat');
  setMusic(false);
  showEnd();
  startScreen();
  if (message) notice(message);
}

let live = null; // the open live connection, so it can be dropped and opened again
let heardAt = 0; // when the server last said anything, even just hello
let hurry = false; // the next try starts at once
async function connect() {
  const mine = ++connection;
  hurry = false;
  let wait = 500;
  while (mine === connection) {
    const abort = new AbortController();
    live = abort;
    let watchdog;
    let replaced = false;
    const alive = () => {
      heardAt = Date.now();
      clearTimeout(watchdog);
      watchdog = setTimeout(() => abort.abort(), 12000); // the server says hello every 5 s
    };
    try {
      alive();
      const res = await fetch(`api/rooms/${seat.code}/events`, { headers: { 'X-Player-Token': seat.token }, signal: abort.signal });
      if (mine !== connection) return abort.abort();
      if (res.status === 401 || res.status === 404) return dropSeat('That room has closed.');
      if (!res.ok) throw new Error('busy');
      wait = 500;
      offset = Infinity;
      faces.clear(); // the server sends all the photos again first
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (mine !== connection) { abort.abort(); return; }
        if (done) break;
        alive();
        buffer += value;
        const parts = buffer.split('\n\n');
        buffer = parts.pop();
        for (const part of parts) {
          if (!part.startsWith('data: ')) continue;
          const msg = JSON.parse(part.slice(6));
          if (msg.type === 'replaced') replaced = true;
          else receive(msg);
        }
      }
    } catch { /* try again below */ }
    clearTimeout(watchdog);
    if (mine !== connection) return;
    if (replaced) return elsewhere();
    notice('Reconnecting…', 1500);
    if (hurry) {
      hurry = false;
      continue;
    }
    await new Promise((r) => setTimeout(r, wait));
    wait = Math.min(5000, wait * 2);
  }
}
/** Drop the live connection and open a new one at once. */
function reconnect() {
  if (!seat || !live) return;
  hurry = true;
  live.abort();
}
// A connection can die without a word: Wi-Fi hiccups, the phone switches network or comes back from the lock screen.
// Each state says by when the next one is due, so a phone that hears nothing by then reconnects at once instead of waiting.
let chased = null;
setInterval(() => {
  if (!state || chased === state || document.hidden || !['play', 'scores'].includes(state.phase)) return;
  const due = state.endsAt + (state.phase === 'play' ? 6000 : 2500); // the server moves on by endsAt + its grace time
  if (state.now < state.endsAt && serverNow() > due) {
    chased = state; // once per state, so a slow reconnect isn't cut short
    reconnect();
  }
}, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - heardAt > 7000) reconnect(); });
addEventListener('online', reconnect);
/** The same seat opened in another tab or window took over: stop here instead of taking it back and forth. */
function elsewhere() {
  live = null;
  state = null;
  round = null;
  podium = null;
  picker = null;
  renaming = null;
  setMusic(false);
  showEnd();
  show('', h('h2', {}, 'Playing in another tab'),
    h('p', { class: 'lead' }, 'This room opened in another tab or window, so this one stopped.'),
    h('div', { class: 'stack' }, h('button', { type: 'button', class: 'main', onclick: () => { show('', h('p', { class: 'lead' }, 'Connecting…')); connect(); } }, 'Play here')));
}

function receive(msg) {
  if (msg.type === 'progress') {
    const p = state?.players.find((x) => x.id === msg.id);
    if (p) { p.progress = msg.progress; p.thrown = msg.thrown; drawProgress(); }
    return;
  }
  if (msg.type === 'faces') return takeFaces(msg.faces);
  // The fastest message seen so far gives the best estimate of the clock difference.
  offset = Math.min(offset, Date.now() - msg.now);
  const before = state;
  state = msg;
  setMyCharacter(msg.players.find((p) => p.id === msg.you)?.character ?? null);
  dropOldFaces();
  applyMusic();
  render(before);
  showEnd();
  if (state.phase === 'lobby' && ['play', 'scores'].includes(before?.phase)) notice(isHost() ? 'Game ended' : 'The host ended the game');
}

// ---------- face photos ----------
// The photos only live in memory: player id → Image. The elves are redrawn every frame, so a photo shows once it has loaded.
const faces = new Map();
const faceOf = (id) => faces.get(id) || null;
function takeFaces(list) {
  for (const [id, url] of Object.entries(list || {})) {
    if (typeof url === 'string' && url.startsWith('data:image/jpeg;base64,')) {
      const img = new Image();
      img.src = url;
      faces.set(id, img);
    } else faces.delete(id);
  }
  if (state) setMyFace(faceOf(state.you));
}
/** Forgets the photos of players who left or removed theirs. */
function dropOldFaces() {
  for (const id of faces.keys()) {
    const p = state.players.find((x) => x.id === id);
    if (!p || p.face === 0) faces.delete(id);
  }
  setMyFace(faceOf(state.you));
}

// A photo is never saved on the phone. One taken on the start screen waits only in this variable, until you create or join a room.
let startFace = null;
localStorage.removeItem('tr-face'); // earlier versions remembered the photo: forget it
sessionStorage.removeItem('tr-face-room');
function sendStartFace() {
  const face = startFace;
  startFace = null;
  if (face) send('face', { face }).catch((e) => notice(e.message));
}
async function addFace() {
  const code = seat?.code;
  let face;
  try {
    const me = state.players.find((p) => p.id === state.you);
    face = await chooseFace(() => seat?.code === code && state?.phase === 'lobby', { color: COLORS[me.color], character: me.character });
  } catch (e) {
    return notice(e.message);
  }
  if (!face || seat?.code !== code) return;
  try {
    await send('face', { face });
    takeFaces({ [state.you]: face });
  } catch (e) {
    notice(e.message);
  }
}
async function removeFace() {
  try {
    await send('face', { face: null });
    takeFaces({ [state.you]: null });
  } catch (e) {
    notice(e.message);
  }
}
const PRIVACY = 'It is not saved anywhere and is gone when you leave.';
/** Your own photo buttons, under the elves in the lobby. */
const faceButtons = (me) => h('div', { class: 'faceset' },
  me.face > 0 ? h('div', { class: 'row even' },
    h('button', { type: 'button', class: 'quiet', onclick: addFace }, 'Change photo'),
    h('button', { type: 'button', class: 'quiet', onclick: removeFace }, 'Remove photo'))
    : h('button', { type: 'button', onclick: addFace }, 'Add your face'),
  h('p', { class: 'fine' }, `Only players in this room see it. ${PRIVACY}`));
/** The photo on the start screen. `looks` are the big elf's: it wears the photo, and so does a small one when the big one is hidden on short screens. */
function startFaceButtons(looks) {
  const set = h('div', { class: 'faceset' });
  const take = async () => {
    let face;
    try {
      face = await chooseFace(() => !seat, { color: looks.color, character: looks.character });
    } catch (e) {
      return notice(e.message);
    }
    if (!face || seat) return;
    startFace = face;
    fill();
  };
  const fill = () => {
    let img = null;
    if (startFace) {
      img = new Image();
      img.src = startFace;
    }
    looks.face = img;
    set.replaceChildren(
      img ? h('div', { class: 'row even' },
        elfCanvas(56, { ...looks }, 'peek'),
        h('button', { type: 'button', class: 'quiet', onclick: take }, 'Change photo'),
        h('button', { type: 'button', class: 'quiet', onclick: () => { startFace = null; fill(); } }, 'Remove photo'))
        : h('button', { type: 'button', onclick: take }, 'Add your face'),
      h('p', { class: 'fine' }, `Only players in your room see it. ${PRIVACY}`));
  };
  fill();
  return set;
}
/** The host can take down anyone's photo. */
const hostRemovesFace = (p) => (isHost() && p.id !== state.you && p.face > 0
  ? h('button', { type: 'button', class: 'quiet tiny', 'aria-label': `Remove ${p.name}'s photo`, onclick: () => act('face', { face: null, id: p.id }) }, 'Remove photo')
  : null);

// ---------- header ----------
const isHost = () => state && state.host === state.you;
function applyMusic() {
  // Six phones playing music slightly out of step sounds messy, so only the host's plays unless you choose.
  const choice = localStorage.getItem('tr-music');
  const on = Boolean(state) && (choice ? choice === 'on' : isHost());
  $('music').textContent = on ? 'Music on' : 'Music off';
  $('music').dataset.on = on ? '1' : '';
  setMusic(on);
}
$('music').addEventListener('click', () => {
  localStorage.setItem('tr-music', $('music').dataset.on ? 'off' : 'on');
  applyMusic();
});
const showSound = () => { $('sound').textContent = isSoundOn() ? 'Sound on' : 'Sound off'; };
$('sound').addEventListener('click', () => { setSound(!isSoundOn()); showSound(); });
addEventListener('pointerdown', unlock);
addEventListener('pointerup', unlock); // iPhones accept the end of a tap, not the start
addEventListener('keydown', unlock);
showSound();

// ---------- ending a running game ----------
// Only for the host, and hard to do by accident: hold the dots for a second, then confirm. The game never pauses.
const HOLD_MS = 1000;
let holding = 0;
function stopHold() {
  clearTimeout(holding);
  $('end').classList.remove('holding');
}
function showEnd() {
  const can = isHost() && gameOn();
  $('end').hidden = !can;
  if (can) return;
  stopHold();
  $('ending').close();
}
const askEnd = () => { stopHold(); if (!$('ending').open) $('ending').showModal(); };
$('end').addEventListener('pointerdown', () => {
  stopHold();
  $('end').classList.add('holding');
  holding = setTimeout(askEnd, HOLD_MS);
});
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) $('end').addEventListener(type, stopHold);
$('end').addEventListener('contextmenu', (e) => e.preventDefault());
$('end').addEventListener('click', (e) => {
  if (e.detail === 0) askEnd(); // a keyboard or a screen reader can't hold
  else if (!$('ending').open) notice('Hold to end the game', 1500);
});
$('keep').addEventListener('click', () => $('ending').close());
$('endnow').addEventListener('click', async () => {
  $('endnow').disabled = true;
  await send('end').catch((e) => notice(e.message));
  $('endnow').disabled = false;
  $('ending').close();
});

// ---------- elves outside the minigames ----------
const elves = new Set();
function elfCanvas(size, opts, cls = 'elf') {
  const c = h('canvas', { class: `elf ${cls}`, 'aria-hidden': 'true' });
  const dpr = Math.min(3, devicePixelRatio || 1);
  c.width = c.height = size * dpr;
  c.style.width = c.style.height = `${size}px`;
  elves.add({ c, opts, scale: (size * dpr) / 170, born: performance.now() });
  return c;
}
function trophyCanvas(place, size) {
  const c = h('canvas', { class: 'trophy', role: 'img', 'aria-label': ['Gold', 'Silver', 'Bronze'][place - 1] + ' trophy' });
  const dpr = Math.min(3, devicePixelRatio || 1);
  c.width = c.height = size * dpr;
  c.style.width = c.style.height = `${size}px`;
  trophy(c.getContext('2d'), place, c.width / 2, c.height * 0.53, c.height / 116);
  return c;
}
function animateElves(t) {
  for (const e of elves) {
    // Gone from the page: forget it. One replaced before it was ever shown (two updates in one frame, or while the phone was locked) too.
    if (!e.c.isConnected) { if (e.seen || t - e.born > 2000) elves.delete(e); continue; }
    e.seen = true;
    const g = e.c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, e.c.width, e.c.height);
    const face = e.opts.who ? { face: faceOf(e.opts.who) } : {}; // looked up every frame, as photos come and go
    elf(g, e.c.width / 2, 112 * e.scale, e.scale, { ...e.opts, ...face, t: t + (e.opts.shift || 0) });
  }
}

// ---------- screens ----------
function show(where, ...children) {
  main.className = '';
  $('where').textContent = where;
  main.replaceChildren(...children.flat().filter(Boolean));
  main.scrollTop = 0;
}

function startScreen() {
  const linked = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const old = load(localStorage);
  const name = h('input', { id: 'name', maxlength: 14, autocomplete: 'nickname', enterkeyhint: 'done', value: localStorage.getItem('tr-name') || '' });
  const code = h('input', { id: 'code', maxlength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: linked });
  let busy = false;
  const go = async (path) => {
    if (busy) return;
    const nick = name.value.trim();
    if (!nick) { name.focus(); return notice('Type a nickname first'); }
    if (path === 'join' && !/^[A-Za-z]{4}$/.test(code.value.trim())) { code.focus(); return notice('The room code has 4 letters'); }
    busy = true;
    try {
      localStorage.setItem('tr-name', nick);
      takeSeat(await api(path === 'join' ? `/${code.value.trim().toUpperCase()}/join` : '', { name: nick }), nick);
    } catch (e) {
      notice(e.message);
    }
    busy = false;
  };
  // Two separate choices. Someone who opened an invite link sees joining first.
  const create = h('button', { type: 'button', class: linked ? '' : 'main', onclick: () => go('create') }, 'Create a new room');
  const join = h('div', { class: 'panel' },
    h('label', { for: 'code' }, 'Room code'),
    h('div', { class: 'row' }, code, h('button', { type: 'button', class: 'main', onclick: () => go('join') }, 'Join')));
  const hero = { color: COLORS[0], character: Math.floor(Math.random() * CHARACTERS.length), face: null };
  show('',
    elfCanvas(150, hero, 'hero'),
    h('h1', {}, 'Tonttu Rush'),
    h('p', { class: 'lead' }, 'Ten frantic Christmas jobs. One best elf.'),
    old && !seat ? h('div', { class: 'stack' }, h('button', { type: 'button', class: 'main', onclick: () => takeSeat(old, old.name) }, `Back to room ${old.code}`)) : null,
    h('label', { for: 'name' }, 'Nickname'), name,
    startFaceButtons(hero),
    h('div', { class: 'stack choices' }, linked ? [join, create] : [create, join]));
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') go('join'); });
}

const looks = (p) => ({ color: COLORS[p.color], character: p.character, who: p.id });
const label = (p) => [
  p.id === state.you ? 'you' : null, p.id === state.host ? 'host' : null, p.bot ? 'bot' : null, p.connected ? null : 'away',
].filter(Boolean).join(', ');

async function share() {
  const url = `${location.origin}${location.pathname}?room=${state.code}`;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Tonttu Rush', text: `Join my room ${state.code}`, url });
    else { await navigator.clipboard.writeText(url); notice('Link copied'); }
  } catch (e) {
    if (e.name !== 'AbortError') notice(url, 9000);
  }
}
const startGame = (ev) => {
  ev.currentTarget.disabled = true;
  const b = ev.currentTarget;
  send('start').catch((e) => { b.disabled = false; notice(e.message); });
};
const leaveButton = () => h('button', { type: 'button', class: 'quiet', onclick: async () => {
  await send('leave').catch(() => {});
  history.replaceState(null, '', location.pathname);
  dropSeat();
} }, 'Leave room');
const hostName = () => state.players.find((p) => p.id === state.host)?.name || 'the host';

const botButton = (action, words, disabled) => h('button', { type: 'button', disabled, onclick: () => act(action) }, words);
/** The host can fill empty places with bots. Both buttons always show, so they never move under a tapping finger. */
const botButtons = () => h('div', { class: 'row even' },
  botButton('removebot', 'Remove bot', !state.players.some((p) => p.bot)),
  botButton('addbot', 'Add bot', state.players.length >= COLORS.length));

// ---------- choosing the challenges ----------
let picker = null; // the challenges ticked so far, while the host has the list open
const gamesText = () => {
  const all = Object.keys(INFO).length;
  return state.games.length === all ? `all ${all}` : `${state.games.length} of ${all}`;
};
const pickerButton = () => h('button', { type: 'button', onclick: openPicker }, `Challenges: ${gamesText()}`);

function openPicker() {
  const picked = new Set(state.games);
  picker = picked;
  renaming = null;
  const count = h('p', { class: 'lead', role: 'status' });
  const done = h('button', { type: 'button', class: 'main', onclick: async () => {
    done.disabled = true;
    try {
      await send('games', { games: [...picked] });
      if (picker !== picked) return; // the screen has already changed
      picker = null;
      state.games = [...picked];
      render(state);
    } catch (e) {
      notice(e.message);
      update();
    }
  } }, 'Done');
  const ticks = Object.entries(INFO).map(([game, info]) => {
    const tick = h('input', { type: 'checkbox', onchange: () => {
      if (tick.checked) picked.add(game);
      else picked.delete(game);
      update();
    } });
    return { game, tick, row: h('li', {}, h('label', {}, tick, h('span', {}, info.title, info.teams ? h('small', {}, 'Only with teams') : null))) };
  });
  const update = () => {
    for (const { game, tick } of ticks) tick.checked = picked.has(game);
    const n = picked.size;
    count.textContent = n === 0 ? 'Pick at least one' : n < 10 ? `${n} picked. Some will repeat.` : `${n} picked`;
    done.disabled = n === 0;
  };
  const setAll = (on) => { for (const { game } of ticks) { if (on) picked.add(game); else picked.delete(game); } update(); };
  show('',
    h('h2', {}, 'Challenges'),
    h('div', { class: 'row even' },
      h('button', { type: 'button', class: 'quiet', onclick: () => setAll(true) }, 'Pick all'),
      h('button', { type: 'button', class: 'quiet', onclick: () => setAll(false) }, 'Clear all')),
    h('ul', { class: 'picks' }, ticks.map((x) => x.row)),
    h('div', { class: 'bottom' }, count, done));
  update();
}

// ---------- teams ----------
const RULES = { best: 'Best score counts', lowest: 'Lowest score counts' };
const MIN_TEAM_PLAYERS = 4; // must match src/logic.js
const membersOf = (team) => state.players.filter((p) => p.team === team.id);
const rankedTeams = () => [...state.teams].sort((a, b) => b.score - a.score || b.wins - a.wins);
const act = (action, body) => { renaming = null; return send(action, body).catch((e) => notice(e.message)); };

const teamSizes = () => h('div', { class: 'row even sizes', role: 'group', 'aria-label': 'Teams' },
  [[0, 'No teams'], [2, 'Teams of 2'], [3, 'Teams of 3']].map(([size, words]) => h('button', {
    type: 'button', 'aria-pressed': String(state.teamSize === size), onclick: () => act('teams', { size }),
  }, words)));

let renaming = null; // the team whose name is being typed
function renameForm(team) {
  const name = h('input', { id: 'teamname', maxlength: 14, autocomplete: 'off', enterkeyhint: 'done', 'aria-label': 'Team name', value: team.name });
  const close = () => { renaming = null; if (state?.phase === 'lobby') lobby(); };
  const save = async () => {
    try {
      await send('rename', { team: team.id, name: name.value });
      close();
    } catch (e) {
      notice(e.message);
      if (e.status === 403) close(); // moved to another team meanwhile
    }
  };
  name.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') save();
    if (e.key === 'Escape') close();
  });
  return h('div', { class: 'row rename' }, name, h('button', { type: 'button', class: 'main', onclick: save }, 'Save'));
}

function teamList() {
  const mine = state.players.find((p) => p.id === state.you).team;
  return h('ul', { class: 'teams' }, state.teams.map((team) => h('li', {},
    renaming === team.id ? renameForm(team) : h('div', { class: 'teamhead' },
      h('span', {}, teamName(team), team.id === mine ? h('small', {}, 'Your team') : null),
      team.id === mine || isHost() ? h('button', { type: 'button', class: 'quiet', 'aria-label': `Rename ${team.name}`, onclick: () => {
        renaming = team.id;
        lobby();
        $('teamname').select();
      } }, 'Rename') : null,
      team.id === mine ? null : h('button', { type: 'button', class: 'quiet', 'aria-label': `Join ${team.name}`, onclick: () => act('team', { team: team.id }) }, 'Join')),
    h('div', { class: 'members' }, membersOf(team).map((p, i) => h('div', { class: p.connected ? '' : 'away' },
      elfCanvas(56, { ...looks(p), shift: i * 90 }), p.name, h('small', {}, label(p)), hostRemovesFace(p)))))));
}
function teamName(team) {
  const el = h('strong', {}, team.name);
  el.style.color = `color-mix(in srgb, ${COLORS[team.id]} 70%, white)`;
  return el;
}
const teamRow = (team, extra, points) => h('li', { class: membersOf(team).some((p) => p.id === state.you) ? 'me' : '' },
  h('span', { class: 'group' }, membersOf(team).map((p) => elfCanvas(38, { ...looks(p), mood: extra.mood }))),
  h('span', { class: 'plus' }, extra.plus || ''), extra.secret ? null : h('span', { class: 'total' }, String(team.score)),
  h('span', { class: 'name' }, teamName(team), h('small', {}, membersOf(team).map((p) => (points ? `${p.name} ${p.points}` : p.name)).join(', '))));

/** More than 6 players: smaller elves and rows, so everyone fits on a phone screen. */
const crowded = () => state.players.length > 6;

function lobby() {
  const n = state.players.length;
  const few = state.teamSize > 0 && n < MIN_TEAM_PLAYERS;
  const sizes = state.teams.map((team) => membersOf(team).length);
  const uneven = !few && Math.max(...sizes) - Math.min(...sizes) > 1;
  const scrolled = main.querySelector('.lobby') ? main.scrollTop : 0; // stay in place when someone comes or goes
  // The list of players grows downwards, so everything to tap is above it or in the bar at the bottom.
  show('',
    h('p', { class: 'lead' }, 'Room code'),
    h('div', { class: 'code' }, state.code),
    h('div', { class: 'stack' },
      h('div', { class: 'row even slim' },
        h('button', { type: 'button', onclick: share }, 'Invite friends'),
        isHost() ? pickerButton() : null),
      isHost() ? teamSizes() : h('p', { class: 'lead' }, `Challenges: ${gamesText()}`),
      isHost() && state.teamSize ? h('div', { class: 'row even slim' }, h('button', { type: 'button', onclick: () => act('shuffle') }, 'Shuffle teams')) : null),
    faceButtons(state.players.find((p) => p.id === state.you)),
    state.teamSize ? teamList() : h('ul', { class: crowded() ? 'elves crowd' : 'elves' }, state.players.map((p, i) => h('li', { class: p.connected ? '' : 'away' },
      elfCanvas(crowded() ? 60 : 92, { ...looks(p), shift: i * 90 }), p.name,
      h('small', { class: 'character' }, CHARACTERS[p.character]), h('small', {}, label(p)), hostRemovesFace(p)))),
    h('div', { class: 'stack' }, leaveButton()),
    h('div', { class: 'bottom lobby' },
      few ? h('p', { class: 'lead' }, `Teams need at least ${MIN_TEAM_PLAYERS} players`) : uneven ? h('p', { class: 'lead' }, 'Uneven teams are evened out at the start') : null,
      isHost() ? botButtons() : null,
      isHost() ? h('button', { type: 'button', class: 'main', disabled: few, onclick: startGame }, n === 1 ? 'Play solo' : `Start with ${n} players`)
        : h('p', { class: 'lead' }, `Waiting for ${hostName()} to start`)));
  main.scrollTop = scrolled;
}

const ranked = () => [...state.players].filter((p) => !p.waiting).sort((a, b) => b.score - a.score || b.wins - a.wins);
const scoreRow = (p, small, extra) => h('li', { class: p.id === state.you ? 'me' : '' },
  elfCanvas(crowded() ? 38 : 52, { ...looks(p), mood: extra.mood }), h('span', { class: 'name' }, p.name, small ? h('small', {}, small) : null),
  h('span', { class: 'plus' }, extra.plus || ''), extra.secret ? null : h('span', { class: 'total' }, String(p.score)));

function scores() {
  const r = state.round;
  // After the last round the totals stay secret, so they don't give the podium away.
  const secret = r.index === r.total - 1 && ranked().length > 1;
  const list = secret ? ranked().sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)) : ranked();
  const best = Math.max(...state.players.map((p) => p.points || 0));
  const mood = (points, top) => (points >= 50 || (points && points === top) ? 'happy' : 'sad');
  const teams = secret ? rankedTeams().sort((a, b) => b.points - a.points || a.id - b.id) : rankedTeams();
  const bestTeam = Math.max(...teams.map((x) => x.points));
  show(`Round ${r.index + 1} of ${r.total}`,
    h('h2', {}, INFO[r.game].title + (r.times > 1 ? ` (${r.times}× points)` : '')),
    r.rule ? h('p', { class: 'lead rule' }, RULES[r.rule]) : null,
    state.teamSize ? h('ol', { class: 'scores byteam' }, teams.map((x) => teamRow(x, { secret, plus: `+${x.points}`, mood: mood(x.points, bestTeam) }, !INFO[r.game].teams)))
      : h('ol', { class: crowded() ? 'scores crowd' : 'scores' }, list.map((p) => scoreRow(p, null, { secret, plus: `+${p.points}`, mood: mood(p.points, best) }))),
    h('p', { class: 'lead' }, r.index === r.total - 2 ? 'Last round next. Triple points!' : r.index < r.total - 1 ? 'Next job coming up' : 'Counting the presents'));
}

/** Everyone who played this game. Someone who joined after it ended has no award. */
const finishers = () => ranked().filter((p) => state.awards[p.id]);

/** Who can stand on the podium, best first: teams, or players when there are none. */
const contenders = () => (state.teamSize ? rankedTeams().map((x) => ({ name: x.name, members: membersOf(x) })) : finishers());

let podium = null;
function startPodium() {
  const players = contenders().slice(0, 3);
  const canvas = h('canvas', { role: 'img', 'aria-label': players.map((p, i) => `${i + 1}. ${p.name}`).join(', ') });
  const stage = h('div', { id: 'stage' }, canvas);
  const self = { gameNo: state.gameNo, players, canvas, stage, start: null, played: 0, cues: podiumCues(players.length) };
  // Someone may still be tapping from the last minigame.
  stage.addEventListener('click', () => { if (podium === self && performance.now() - self.start > 1000) endPodium(); });
  show('', stage, h('button', { type: 'button', class: 'quiet skip', onclick: endPodium }, 'Skip to scores'));
  main.className = 'playing';
  podium = self;
}
function endPodium() {
  podium = null;
  finalScreen();
}
function runPodium(self, now) {
  self.start ??= now;
  const t = now - self.start;
  if (t >= podiumLength(self.players.length)) return endPodium();
  // After the page was in the background, only the latest sound plays.
  const due = self.cues.filter((c) => c.at <= t).length;
  if (due > self.played) { self.played = due; sfx(self.cues[due - 1].sound); }
  drawPodium(fitCanvas(self.stage, self.canvas), self.players, t, now, faceOf);
}

const finalButtons = () => h('div', { class: 'stack' },
  isHost() ? h('button', { type: 'button', class: 'main', onclick: startGame }, 'Play again')
    : h('p', { class: 'lead' }, `Waiting for ${hostName()} to start again`),
  isHost() ? h('button', { type: 'button', onclick: () => act('lobby') }, 'Change teams or bots') : null,
  isHost() ? pickerButton() : null,
  h('button', { type: 'button', onclick: share }, 'Invite friends'),
  leaveButton());

function teamFinal() {
  const teams = rankedTeams();
  show('',
    h('div', { class: 'winners' }, membersOf(teams[0]).map((p, i) => elfCanvas(100, { ...looks(p), prop: 'stars', shift: i * 130 }))),
    h('h2', {}, `${teams[0].name} wins!`),
    h('ol', { class: 'scores byteam' }, teams.map((x, i) => teamRow(x, { mood: 'happy', plus: i < 3 && teams.length > 1 ? trophyCanvas(i + 1, 38) : null }))),
    h('h2', { class: 'next' }, 'Best elves'),
    h('ol', { class: crowded() ? 'scores crowd' : 'scores' }, finishers().map((p) => scoreRow(p, state.awards[p.id], { mood: 'happy' }))),
    finalButtons());
}

function finalScreen() {
  if (state.teams.length) return teamFinal();
  const list = ranked();
  const winner = list[0];
  const prizes = finishers().length > 1 ? finishers().slice(0, 3) : [];
  let best = null;
  if (list.length === 1 && winner.id === state.you) {
    best = Math.max(winner.score, Number(localStorage.getItem('tr-best')) || 0);
    localStorage.setItem('tr-best', String(best));
  }
  show('',
    elfCanvas(150, { ...looks(winner), prop: 'stars' }, 'hero'),
    h('h2', {}, list.length === 1 ? `${winner.score} points` : `${winner.name} wins!`),
    best !== null ? h('p', { class: 'lead' }, best > winner.score ? `Your best is ${best}` : 'Your best so far!') : null,
    h('ol', { class: crowded() ? 'scores crowd' : 'scores' }, list.map((p) => {
      const place = prizes.indexOf(p) + 1;
      return scoreRow(p, state.awards[p.id], { mood: 'happy', plus: place ? trophyCanvas(place, crowded() ? 34 : 46) : null });
    })),
    finalButtons());
}

function render(before) {
  const me = state.players.find((p) => p.id === state.you);
  const changed = before?.phase !== state.phase;
  if (picker && !changed && isHost()) return; // someone came or left: keep the list open
  if (renaming !== null && !changed && state.phase === 'lobby' && state.teams.some((x) => x.id === renaming)) return; // the same while typing a name
  renaming = null;
  picker = null;
  if (state.phase !== 'lobby') closeFace(); // the game has moved on
  if (podium && state.phase === 'final' && podium.gameNo === state.gameNo) return; // someone came or left: keep the show going
  podium = null;
  if (state.phase === 'play' && !me.waiting) {
    const key = `${state.gameNo}:${state.round.index}`;
    if (round?.key !== key) beginRound(key, me);
    drawProgress();
    return;
  }
  round = null;
  if (me.waiting) {
    return show('', elfCanvas(150, looks(me), 'hero'), h('h2', {}, 'A game is running'),
      h('p', { class: 'lead' }, `You're in for the next one. They're on round ${state.round.index + 1} of ${state.round.total}.`), leaveButton());
  }
  if (state.phase === 'lobby') { setTempo(1); lobby(); }
  else if (state.phase === 'scores') scores();
  else {
    setTempo(1);
    // Reloading the page or joining later goes straight to the scores.
    if (before && changed && contenders().length > 1) return startPodium();
    finalScreen();
    if (changed) sfx('finale');
  }
}

// ---------- the minigame runner ----------
let round = null;

function beginRound(key, me) {
  const r = state.round;
  const canvas = h('canvas', { 'aria-label': `${INFO[r.game].title}. ${cardText(r.game, r.twist).verb} ${cardText(r.game, r.twist).line}` });
  const bar = h('i');
  bar.style.background = COLORS[me.color];
  const stage = h('div', { id: 'stage' }, canvas);
  show(`Round ${r.index + 1} of ${r.total}`, h('div', { class: 'track' }, bar), stage);
  main.className = 'playing';
  guardBack();
  setTempo(r.speed);

  const self = { key, r, canvas, bar, stage, color: COLORS[me.color], finished: me.done ? { quality: me.progress, at: -9999 } : null, count: null, sentAt: 0, sent: -1, oops: 0 };
  const env = {
    seed: r.seed, speed: r.speed, duration: r.duration, twist: r.twist, color: self.color, sfx,
    time: () => serverNow() - r.startAt,
    good: () => sfx('good'),
    oops: () => { self.oops++; sfx('oops'); },
    progress(q, thrown) {
      const now = Date.now();
      if (q === self.sent || self.sending || now - self.sentAt < 300 || self.finished) return;
      self.sent = q;
      self.sentAt = now;
      self.sending = true; // one at a time, so on a slow connection they can't pile up or arrive in the wrong order
      send('progress', { round: r.index, game: state.gameNo, progress: q, thrown }, AbortSignal.timeout(2000)).catch(() => {}).finally(() => { self.sending = false; });
    },
    finish: () => { self.pending ??= self.time(); }, // the exact moment: waiting for the next frame would cost slow phones points
    // Everyone's live progress, for the challenges where teams play against each other.
    teams: () => (state?.teams ?? []).map((team) => ({
      id: team.id, name: team.name, color: COLORS[team.id], mine: team.id === me.team,
      members: membersOf(team).filter((p) => p.connected || p.done || p.id === me.id)
        .map((p) => ({ me: p.id === me.id, name: p.name, color: COLORS[p.color], character: p.character, face: faceOf(p.id), pull: p.progress, thrown: p.thrown })),
    })).filter((team) => team.members.length),
  };
  self.game = makeGame(r.game, env);
  self.time = env.time;
  round = self;

  const at = (e) => {
    const b = canvas.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H];
  };
  const live = () => round === self && !self.finished && self.pending === undefined && self.time() >= 0 && self.time() < r.duration;
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    if (live()) self.game.down?.(...at(e), e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => { if (live()) self.game.move?.(...at(e), e.pointerId); });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => self.game.up?.(e.pointerId));
  self.onKey = (e) => {
    const dir = KEYS[e.key];
    if (!dir || !live() || document.activeElement?.tagName === 'BUTTON') return;
    e.preventDefault();
    self.game.key?.(dir);
  };
}
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'space' };
addEventListener('keydown', (e) => { if (round && !e.repeat) round.onKey(e); });
addEventListener('keyup', (e) => { if (KEYS[e.key]) round?.game.keyUp?.(KEYS[e.key]); });
// Leaving the page while holding a key never sends its keyup.
addEventListener('blur', () => { for (const dir of Object.values(KEYS)) round?.game.keyUp?.(dir); });

// ---------- keeping the browser's own gestures out of the game ----------
// iPhones ignore some of the zoom rules in the CSS, and swipe back from the screen edge unless the touch is claimed here.
addEventListener('touchstart', (e) => { if (round && e.cancelable && !e.target.closest?.('button')) e.preventDefault(); }, { passive: false });
addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false }); // pinch zoom on iPhones
// Android's back swipe cannot be blocked. An extra history step takes the hit instead, so the player stays in the game.
const gameOn = () => Boolean(seat) && (state?.phase === 'play' || state?.phase === 'scores');
function guardBack() {
  if (!history.state?.guard) history.pushState({ guard: true }, '');
}
addEventListener('popstate', () => { if (gameOn()) guardBack(); });

function finishRound(self, t) {
  const quality = self.game.quality();
  self.finished = { quality, at: t };
  if (!self.game.won) sfx(quality >= 0.5 ? 'win' : 'fail');
  sendResult(self, { round: self.r.index, game: state.gameNo, quality, timeMs: Math.max(0, Math.min(t, self.r.duration)), oops: self.oops, thrown: self.game.thrown?.() });
}
/** Tries again if the message gets lost: until it arrives, everyone waits for this player and the points are missing. */
async function sendResult(self, body) {
  while (round === self && seat && state.phase === 'play') {
    try {
      return await send('result', body, AbortSignal.timeout(1500));
    } catch (e) {
      if ([401, 404, 409].includes(e.status)) return; // already arrived, or the round or room is over
      await new Promise((r) => setTimeout(r, 400));
    }
  }
}

/** Only your own progress: the others' points come on the score screen. */
function drawProgress() {
  const me = state.players.find((p) => p.id === state.you);
  if (round && me) round.bar.style.transform = `scaleX(${me.progress})`;
}

/** The surprise BONUS splash: turning rays, falling stars and a bouncing word. */
function drawBonus(g, now, left) {
  g.fillStyle = '#d8433d';
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 + now / 1400;
    poly(g, [[W / 2, H / 2], [W / 2 + Math.cos(a) * 480, H / 2 + Math.sin(a) * 480], [W / 2 + Math.cos(a + 0.26) * 480, H / 2 + Math.sin(a + 0.26) * 480]], '#e98a2e');
  }
  for (let i = 0; i < 16; i++) star(g, (i * 67 + 20) % W, (i * 113 + now * (0.12 + (i % 3) * 0.05)) % (H + 40) - 20, 9 + (i % 3) * 5, '#ffe27a');
  const pop = Math.min(1, (left + 1800) / 220) * (1 + Math.sin(now / 90) * 0.04);
  fitText(g, 'BONUS!', W / 2, H / 2 - 24, 88 * pop, W - 24, '#fff', { outline: INK });
  text(g, 'Double points', W / 2, H / 2 + 52, 34, '#ffe27a', { outline: INK });
}

/** Fills the stage with the canvas and returns its pen, set to W x H units. */
function fitCanvas(stage, canvas) {
  const room = stage.getBoundingClientRect();
  const scale = Math.min(room.width / W, room.height / H);
  const dpr = Math.min(2, devicePixelRatio || 1);
  const pw = Math.round(W * scale * dpr);
  const ph = Math.round(H * scale * dpr);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
    canvas.style.width = `${W * scale}px`;
    canvas.style.height = `${H * scale}px`;
  }
  const g = canvas.getContext('2d');
  g.setTransform(pw / W, 0, 0, ph / H, 0, 0);
  return g;
}

function drawRound(self, now) {
  const { r, game } = self;
  const g = fitCanvas(self.stage, self.canvas);
  const t = self.time();
  const info = INFO[r.game];

  if (t < -3000 && r.bonus) {
    if (self.count !== 'bonus') { self.count = 'bonus'; sfx('bonus'); }
    return drawBonus(g, now, t + 3000);
  }
  if (t < 0) {
    const n = Math.ceil(-t / 1000);
    if (n !== self.count) { self.count = n; sfx('tick'); }
    g.fillStyle = r.times === 3 ? '#8f2f37' : r.bonus ? '#8a5a12' : ['#2b3a80', '#2a6a55', '#7a3158', '#355c7d'][r.index % 4];
    g.fillRect(0, 0, W, H);
    const card = cardText(r.game, r.twist, r.seenOther);
    if (r.times > 1 || info.teams) fitText(g, [r.times > 1 ? `${r.times}× points` : null, info.teams ? 'TEAM AGAINST TEAM' : null].filter(Boolean).join(' · '), W / 2, 40, 24, W - 30, '#ffd84f');
    if (r.rule) fitText(g, `TEAM: ${RULES[r.rule]}`, W / 2, 40, 24, W - 30, '#ffd84f');
    const pop = 1 + Math.max(0, (-t % 1000) / 1000 - 0.75) * 0.4; // a little beat on every second
    const picture = drawGuide(g, r.game, r.twist, 326, now);
    const top = picture ? 112 : 142;
    fitText(g, card.verb, W / 2, top, 76 * pop, W - 36, CREAM);
    if (card.line) fitText(g, card.line, W / 2, top + 64, 32, W - 40, CREAM);
    if (card.note) {
      g.save();
      g.translate(W / 2, top + (card.line ? 112 : 72));
      g.rotate(-0.04);
      box(g, -92, -20, 184, 40, 20, '#ffd84f');
      fitText(g, card.note, 0, 1, 24, 164, INK);
      g.restore();
    }
    if (picture) elf(g, 60, 464, 0.62, { color: self.color, t: now });
    else elf(g, W / 2, 414, 1.15, { color: self.color, t: now });
    text(g, String(Math.min(3, n)), W - 48, 470, 60, '#ffd84f');
    return;
  }
  if (self.count) { self.count = 0; sfx('go'); }

  const live = !self.finished;
  if (live) {
    game.update?.(Math.min(t, r.duration));
    if (self.pending !== undefined || t >= r.duration) finishRound(self, Math.min(t, self.pending ?? t));
  }
  const shown = self.finished ? Math.min(t, Math.max(0, self.finished.at)) : t;
  game.draw(g, shown, Boolean(self.finished));

  if (!self.finished) {
    const left = 1 - t / r.duration;
    box(g, 0, H - 10, W, 10, 0, 'rgba(0,0,0,.35)');
    box(g, 0, H - 10, W * left, 10, 0, left < 0.3 ? '#ff6a5e' : '#ffd84f');
    if (r.times > 1) {
      box(g, W - 50, 6, 44, 28, 9, '#ffd84f');
      text(g, `${r.times}×`, W - 28, 21, 19, INK);
    }
    return;
  }
  const age = t - self.finished.at - (game.hold || 0);
  if (age < 250) return;
  const { quality } = self.finished;
  // Teams playing live win or lose together, and the last taps may still be on their way when the time is up.
  // So wait a moment for them before saying who won.
  const missing = state.players.some((p) => p.connected && !p.done && !p.waiting && p.id !== state.you);
  if (game.won && self.won === undefined && missing && age < 1500) return;
  const good = game.won ? (self.won ??= game.won()) : quality >= 0.5;
  if (game.won && !self.cheered) { self.cheered = true; sfx(good ? 'win' : 'fail'); }
  g.fillStyle = good ? 'rgba(23,60,58,.86)' : 'rgba(58,26,48,.86)';
  g.fillRect(0, 0, W, H);
  const s = 1.7 * Math.min(1, (age - 250) / 160);
  elf(g, W / 2, 320, s, { color: self.color, mood: good ? 'happy' : 'sad', prop: good ? (quality === 1 || game.won ? 'stars' : null) : info.fail, t: now });
  fitText(g, good ? info.win : info.lose, W / 2, 92, 50, W - 30, good ? '#ffd84f' : '#ffb3ab', { outline: INK });
  if (age > 1200 && missing) text(g, 'Waiting for the others', W / 2, 470, 20, CREAM);
}

function frame(now) {
  requestAnimationFrame(frame);
  if (round) drawRound(round, now);
  if (podium) runPodium(podium, now);
  animateElves(now);
}
requestAnimationFrame(frame);

if (seat) { show('', h('p', { class: 'lead' }, 'Connecting…')); connect(); } else startScreen();
