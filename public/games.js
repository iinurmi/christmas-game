// The minigames. Each one gets the same `seed` on every phone, so everybody plays the same layout.
// A game object has: draw(g, t), quality() 0..1, and optionally update(t), down(x, y), move(x, y), up(x, y), key(dir).
// It calls env.finish() when the player is done, env.oops() on a mistake and env.good() on a hit.
import { W, H, COLORS, CREAM, INK, box, circle, coal, elf, fitText, gift, line, mark, night, ornament, poly, room, santa, star, text } from './art.js';

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
function shuffle(list, r) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pictures for the "get ready" card: what to do (tick) and what to avoid (cross).
const pair = (g, y, yes, no) => {
  yes(g, 100, y);
  mark(g, true, 146, y + 36, 20);
  no(g, 244, y);
  mark(g, false, 290, y + 36, 20);
};
function face(g, x, y, nice, s = 1) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  if (nice) {
    g.beginPath();
    g.ellipse(0, -28, 16, 5, 0, 0, Math.PI * 2);
    g.strokeStyle = '#e7a917';
    g.lineWidth = 4;
    g.stroke();
  } else {
    poly(g, [[-20, -10], [-19, -32], [-7, -18]], '#c03a35');
    poly(g, [[20, -10], [19, -32], [7, -18]], '#c03a35');
  }
  circle(g, 0, 0, 21, '#f7cda8');
  circle(g, -7, -2, 2.6, INK);
  circle(g, 7, -2, 2.6, INK);
  if (!nice) { line(g, [[-13, -11], [-4, -7]], INK, 3); line(g, [[13, -11], [4, -7]], INK, 3); }
  g.beginPath();
  g.arc(0, 4, 8, 0.15, Math.PI - 0.15);
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.stroke();
  g.restore();
}
function bulb(g, x, y, dark, color) {
  box(g, x - 8, y - 28, 16, 13, 3, '#24603f');
  g.beginPath();
  g.ellipse(x, y, 15, 21, 0, 0, Math.PI * 2);
  g.fillStyle = dark ? '#2a2c42' : color;
  g.fill();
  if (dark) line(g, [[x - 6, y - 6], [x + 1, y + 1], [x - 3, y + 9]], '#767a9c', 2.5);
  else circle(g, x - 5, y - 8, 4, 'rgba(255,255,255,.75)');
}
function arrow(g, x, y, turns, color, s = 0.6) {
  g.save();
  g.translate(x, y);
  g.rotate((turns * Math.PI) / 2);
  g.scale(s, s);
  poly(g, [[0, -56], [46, 0], [18, 0], [18, 50], [-18, 50], [-18, 0], [-46, 0]], color);
  g.restore();
}
/** Pictures for the "get ready" card, only where there is something to avoid or a rule to get.
 * Obvious challenges have none: the big word is enough. Centred on (180, y), about 130 high. */
const GUIDES = {
  drop: (g, y) => pair(g, y, (c, x, v) => gift(c, x, v, 58, COLORS[0]), (c, x, v) => coal(c, x, v, 58)),
  list: (g, y, twist) => pair(g, y, (c, x, v) => face(c, x, v, !twist, 1.6), (c, x, v) => face(c, x, v, twist, 1.6)),
  lights: (g, y) => pair(g, y, (c, x, v) => big(c, x, v, 1.7, () => bulb(c, 0, 0, true)), (c, x, v) => big(c, x, v, 1.7, () => bulb(c, 0, 0, false, COLORS[3]))),
  shop: (g, y) => pair(g, y, (c, x, v) => { toy(c, 'ball', x, v - 14, 32); text(c, '2 €', x, v + 34, 25); }, (c, x, v) => { toy(c, 'ball', x, v - 14, 32); text(c, '9 €', x, v + 34, 25); }),
  candles(g, y, twist, t) {
    const step = Math.floor((t % 2400) / 600); // they light up in the right order
    (twist ? [104, 72, 40] : [40, 72, 104]).forEach((h, i) => {
      const x = W / 2 - 84 + i * 84;
      const top = y + 56 - h;
      box(g, x - 17, top, 34, h, 6, CREAM);
      if (i < step) poly(g, [[x, top - 30], [x + 9, top - 10], [x, top - 2], [x - 9, top - 10]], '#ffae2e');
      text(g, String(i + 1), x, y + 34, 26, INK);
    });
  },
  globe(g, y, twist, t) { // without this, people shake their phone
    const s = Math.sin(t / 150);
    g.save();
    g.translate(W / 2 + s * 8, y);
    g.rotate(s * 0.12);
    circle(g, 0, -12, 54, '#bfe2f5');
    circle(g, 0, -12, 49, '#2b4175');
    for (let i = 0; i < 16; i++) circle(g, Math.cos(i * 2.4 + t / 260) * (10 + i * 2), -12 + Math.sin(i * 1.9 + t / 210) * (10 + i * 2), 3, '#fff');
    poly(g, [[-36, 35], [36, 35], [46, 60], [-46, 60]], '#e4504a');
    g.restore();
    swipeHint(g, y - 8, 78, t);
  },
  wrap(g, y, twist, t) {
    const one = (x, color, opposite) => {
      const p = (t % 1200) / 1200;
      const dir = opposite ? -1 : 1;
      arrow(g, x, y, 1, color, 0.85);
      finger(g, x + dir * (-34 + 68 * Math.min(1, p * 1.4)), y + 30, true);
    };
    if (!twist) return false; // following the arrow is obvious
    one(W / 2 - 80, '#ffe08a', false);
    one(W / 2 + 80, '#ff6a5e', true);
  },
};
function big(g, x, y, s, fn) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  fn();
  g.restore();
}
/** A finger rubbing left and right along a double arrow. */
function swipeHint(g, y, reach, t) {
  const x0 = W / 2 - reach - 26;
  const x1 = W / 2 + reach + 26;
  line(g, [[x0, y], [x1, y]], '#ffd84f', 6);
  line(g, [[x0 + 13, y - 12], [x0, y], [x0 + 13, y + 12]], '#ffd84f', 6);
  line(g, [[x1 - 13, y - 12], [x1, y], [x1 - 13, y + 12]], '#ffd84f', 6);
  finger(g, W / 2 + Math.sin(t / 150) * reach, y, true);
}
/** A mitten pointing at (x, y), with a ring around the tip while it presses. */
function finger(g, x, y, press) {
  if (press) {
    g.beginPath();
    g.arc(x, y, 17, 0, Math.PI * 2);
    g.strokeStyle = '#ffd84f';
    g.lineWidth = 4;
    g.stroke();
  }
  const d = press ? 0 : 9;
  g.save();
  g.translate(x + d, y + d);
  g.rotate(-0.5);
  box(g, -8, -3, 16, 34, 8, INK);
  box(g, -15, 16, 33, 28, 11, INK);
  box(g, -5, 0, 10, 30, 5, '#fff');
  box(g, -12, 19, 27, 22, 8, '#fff');
  g.restore();
}
/** Returns false if this challenge has no picture. */
export const drawGuide = (g, id, twist, y, t = 0) => (GUIDES[id] ? GUIDES[id](g, y, twist, t) !== false : false);

// The card reads as "CATCH! the presents". `twistLine` replaces `line` only when the rule itself is different.
// `change` (or `back`, for returning to the first version) shows only to players who have seen the other version.
export const INFO = {
  drop: { title: 'Present Drop', verb: 'CATCH!', line: 'the presents', change: 'More coal!', fail: 'soot', win: 'Sack full!', lose: 'Sooty!' },
  roof: { title: 'Rooftop Stop', verb: 'STOP!', line: 'on the chimney', change: 'It moves!', fail: 'stars', win: 'Smooth landing!', lose: 'Bonk!' },
  list: { title: 'Nice List', verb: 'TAP!', line: 'the nice ones', twistLine: 'the naughty ones', change: 'Switched!', back: 'Switched!', fail: 'soot', win: 'Checked twice!', lose: 'Paperwork!' },
  lights: { title: 'Light Fixer', verb: 'FIX!', line: 'the dark bulbs', change: 'More to fix!', fail: 'lights', win: 'All aglow!', lose: 'Tangled!' },
  candles: { title: 'Candle Order', verb: 'LIGHT!', line: 'shortest first', twistLine: 'tallest first', change: 'Switched!', back: 'Switched!', fail: 'soot', win: 'So cosy!', lose: 'Pffft!' },
  tree: { title: 'Tree Memory', verb: 'REMEMBER!', line: 'the ornaments', change: 'One more!', fail: 'lights', win: 'Beautiful!', lose: 'Modern art!' },
  globe: { title: 'Snow Globe', verb: 'SWIPE!', line: 'with your finger', change: 'Heavier!', fail: 'snow', win: 'Blizzard!', lose: 'Snowed in!' },
  wrap: { title: 'Gift Wrap', verb: 'SWIPE!', line: '', twistLine: 'red is opposite', change: 'Red arrows!', fail: 'ribbon', win: 'Wrapped!', lose: 'Self-wrapped!' },
  board: { title: 'Cliff Hopper', verb: 'JUMP!', line: '', change: 'Wider!', fail: 'snow', win: 'Big air!', lose: 'Face-plant!' },
  chute: { title: 'Chimney Drop', verb: 'STEER!', line: 'to the chimney', change: 'Windier!', fail: 'stars', win: 'Down he goes!', lose: 'Wrong house!' },
  shop: { title: 'Gift Budget', verb: 'BUY!', line: 'the cheapest', change: 'Longer list!', fail: 'ribbon', win: 'What a bargain!', lose: 'Wallet empty!' },
  deer: { title: 'Reindeer Rodeo', verb: 'HOLD ON!', line: '', change: 'Grumpier!', fail: 'stars', win: 'Yee-ho-ho!', lose: 'Bucked off!' },
  snowball: { title: 'Snowball Shot', verb: 'THROW!', line: 'aim ahead', change: 'Smaller!', fail: 'snow', win: 'Bullseye!', lose: 'Snow way!' },
  draw: { title: 'Doodle Decoration', verb: 'LOOK!', line: 'then draw it', change: 'Quicker!', fail: 'lights', win: 'A real artist!', lose: 'Very abstract!' },
};
/** What the card says. `seenOther`: this player has already played the other version in this room. */
export function cardText(id, twist, seenOther) {
  const i = INFO[id];
  return { verb: i.verb, line: (twist && i.twistLine) || i.line, note: seenOther ? (twist ? i.change : i.back) || '' : '' };
}

function drop(env, r) {
  const n = 15;
  const last = env.duration - 700;
  const fall = 1500 / env.speed;
  let x = W / 2;
  const items = Array.from({ length: n }, (_, i) => {
    x = clamp(x + (r() - 0.5) * 330, 36, W - 36);
    return { x, land: fall + 200 + ((last - fall - 200) * i) / (n - 1), coal: r() < (env.twist ? 0.42 : 0.27), color: COLORS[Math.floor(r() * 6)], hit: null };
  });
  if (items.every((i) => i.coal)) items[0].coal = false;
  const total = items.filter((i) => !i.coal).length;
  let sack = W / 2;
  let got = 0;
  let lumps = 0;
  const FLOOR = 430;
  const quality = () => clamp((got - lumps) / total);
  return {
    quality,
    move: (px) => { sack = clamp(px, 30, W - 30); },
    down: (px) => { sack = clamp(px, 30, W - 30); },
    key: (d) => { sack = clamp(sack + (d === 'left' ? -48 : d === 'right' ? 48 : 0), 30, W - 30); },
    update(t) {
      for (const i of items) {
        if (i.hit !== null || t < i.land) continue;
        i.hit = Math.abs(i.x - sack) < 42;
        if (i.hit && i.coal) { lumps++; env.oops(); }
        else if (i.hit) { got++; env.good(); }
      }
      env.progress(quality());
      if (items.every((i) => i.hit !== null)) env.finish();
    },
    draw(g, t) {
      night(g, t);
      for (const i of items) {
        const p = 1 - (i.land - t) / fall;
        if (p < 0 || i.hit || p > 1.15) continue;
        const y = -20 + (FLOOR + 5) * p;
        if (i.coal) coal(g, i.x, y, 38);
        else gift(g, i.x, y, 34, i.color);
      }
      poly(g, [[sack - 32, FLOOR - 12], [sack + 32, FLOOR - 12], [sack + 44, FLOOR + 50], [sack - 44, FLOOR + 50]], '#a8683a');
      box(g, sack - 38, FLOOR - 20, 76, 15, 7, '#c98a52');
      text(g, String(got - lumps), sack, FLOOR + 22, 26);
    },
  };
}

function roof(env, r) {
  const target = 80 + r() * (W - 160);
  const phase = r() * Math.PI * 2;
  const period = 2300 / env.speed;
  const chimney = (t) => (env.twist ? clamp(target + Math.sin(t / 700) * 50, 76, W - 76) : target);
  const sleigh = (t) => W / 2 + Math.sin(phase + (t / period) * Math.PI * 2) * (W / 2 - 45);
  let stopped = null;
  let q = 0;
  const tap = () => {
    if (stopped !== null) return;
    stopped = env.time();
    const off = Math.abs(sleigh(stopped) - chimney(stopped));
    q = off < 7 ? 1 : clamp(1 - off / 130);
    if (q < 0.5) env.oops();
    env.progress(q);
    env.finish();
  };
  return {
    quality: () => q,
    down: tap,
    key: tap,
    draw(g, t) {
      const at = stopped ?? t;
      night(g, t, H);
      const c = chimney(at);
      poly(g, [[-20, H], [40, 350], [W - 40, 350], [W + 20, H]], '#7c3540');
      for (let y = 375; y < H; y += 26) line(g, [[-10, y], [W + 10, y]], 'rgba(255,255,255,.1)', 2);
      box(g, 34, 340, W - 68, 16, 8, '#fff');
      box(g, c - 27, 268, 54, 80, 4, '#b4574b');
      box(g, c - 33, 258, 66, 16, 8, '#fff');
      line(g, [[c, 225], [c, 245]], '#ffd84f', 5);
      line(g, [[c - 8, 238], [c, 247], [c + 8, 238]], '#ffd84f', 5);
      const x = sleigh(at);
      const y = stopped !== null ? 196 : 188 + Math.sin(t / 150) * 5;
      elf(g, x, y - 32, 0.55, { color: env.color, mood: stopped !== null && q < 0.5 ? 'sad' : 'happy', t: 0 });
      poly(g, [[x - 44, y - 22], [x + 34, y - 10], [x + 42, y + 12], [x - 36, y + 12]], '#e4504a');
      line(g, [[x - 50, y + 24], [x + 44, y + 24], [x + 56, y + 10]], '#f0b434', 5);
      line(g, [[x, y - 40 + 72], [x, 252]], 'rgba(255,216,79,.35)', 2);
    },
  };
}

// Each round picks 10 of these at random, and who is nice or naughty is random too.
export const NAMES = ['Iiro', 'Aura', 'Pessi', 'Tove', 'Eino', 'Atte', 'Alma', 'Iisa', 'Tuomo', 'Janika', 'Markus', 'Elina', 'Hakki', 'Jari'];
function list(env, r) {
  const names = shuffle(NAMES, r).slice(0, 10);
  const nice = shuffle([1, 1, 1, 1, 1, 0, 0, 0, 0, 0], r);
  const cards = names.map((name, i) => ({ name, nice: Boolean(nice[i]), x: 18 + (i % 2) * 166, y: 62 + Math.floor(i / 2) * 86, state: null }));
  const want = (c) => c.nice !== env.twist;
  let hits = 0;
  let misses = 0;
  const quality = () => clamp((hits - misses) / 5);
  return {
    quality,
    down(x, y) {
      const c = cards.find((k) => !k.state && x > k.x && x < k.x + 158 && y > k.y && y < k.y + 76);
      if (!c) return;
      if (want(c)) { c.state = 'ok'; hits++; env.good(); } else { c.state = 'no'; misses++; env.oops(); }
      env.progress(quality());
      if (hits === 5) env.finish();
    },
    draw(g) {
      g.fillStyle = '#8a5a3c';
      g.fillRect(0, 0, W, H);
      box(g, 8, 14, W - 16, H - 28, 14, '#fbeccb');
      face(g, 108, 42, !env.twist, 0.72);
      mark(g, true, 138, 42, 13);
      face(g, 218, 42, env.twist, 0.72);
      mark(g, false, 248, 42, 13);
      for (const c of cards) {
        box(g, c.x, c.y, 158, 76, 14, c.state === 'ok' ? '#9bd8b2' : c.state === 'no' ? '#eba59d' : '#fff');
        face(g, c.x + 36, c.y + 42, c.nice);
        fitText(g, c.name, c.x + 108, c.y + 40, 24, 84, INK);
        if (c.state) mark(g, c.state === 'ok', c.x + 142, c.y + 16, 12);
      }
    },
  };
}

function lights(env, r) {
  const broken = env.twist ? 7 : 5;
  const flags = shuffle(Array.from({ length: 16 }, (_, i) => i < broken), r);
  const bulbs = flags.map((dark, i) => {
    const row = Math.floor(i / 4);
    const col = row % 2 ? 3 - (i % 4) : i % 4;
    return { x: 50 + col * 87 + (r() - 0.5) * 18, y: 96 + row * 104 + Math.sin((col / 3) * Math.PI) * 24, color: COLORS[i % 6], dark, fixed: false };
  });
  let fixed = 0;
  let wrong = 0;
  const quality = () => clamp((fixed - wrong * 0.5) / broken);
  return {
    quality,
    down(x, y) {
      const b = bulbs.map((k) => [dist(x, y, k.x, k.y + 14), k]).sort((a, c) => a[0] - c[0])[0];
      if (b[0] > 40 || b[1].fixed) return;
      if (b[1].dark) { b[1].dark = false; b[1].fixed = true; fixed++; env.good(); } else { wrong++; env.oops(); }
      env.progress(quality());
      if (fixed === broken) env.finish();
    },
    draw(g, t) {
      night(g, t, H);
      line(g, [[-10, 70], ...bulbs.map((b) => [b.x, b.y - 8]), [-10, 430]], '#2b7a52', 5);
      bulbs.forEach((b, i) => {
        if (!b.dark) circle(g, b.x, b.y + 14, 31 + Math.sin(t / 200 + i) * 3, 'rgba(255,240,180,.2)');
        box(g, b.x - 8, b.y - 10, 16, 13, 3, '#24603f');
        g.beginPath();
        g.ellipse(b.x, b.y + 18, 15, 21, 0, 0, Math.PI * 2);
        g.fillStyle = b.dark ? '#2a2c42' : b.color;
        g.fill();
        if (b.dark) {
          line(g, [[b.x - 6, b.y + 12], [b.x + 1, b.y + 19], [b.x - 3, b.y + 27]], '#767a9c', 2.5);
        } else circle(g, b.x - 5, b.y + 10, 4, 'rgba(255,255,255,.75)');
      });
    },
  };
}

function candles(env, r) {
  const n = env.twist ? 6 : 5;
  const step = 230 / n;
  const heights = shuffle(Array.from({ length: n }, (_, i) => 70 + i * step + r() * step * 0.3), r);
  const gap = W / n;
  const list = heights.map((h, i) => ({ h, x: gap * (i + 0.5), lit: false, puff: -9999 }));
  const order = [...list].sort((a, b) => (env.twist ? b.h - a.h : a.h - b.h));
  let lit = 0;
  let wrong = 0;
  const quality = () => clamp(lit / n - wrong * 0.12);
  return {
    quality,
    down(x) {
      const c = list[clamp(Math.floor(x / gap), 0, n - 1)];
      if (c.lit) return;
      if (c === order[lit]) { c.lit = true; lit++; env.good(); } else { c.puff = env.time(); wrong++; env.oops(); }
      env.progress(quality());
      if (lit === n) env.finish();
    },
    draw(g, t) {
      room(g, '#40507f', '#6b4630');
      box(g, -10, 432, W + 20, 26, 8, '#9a6a45');
      for (const c of list) {
        const top = 432 - c.h;
        const w = Math.min(44, gap - 14);
        if (c.lit) circle(g, c.x, top - 24, 46 + Math.sin(t / 90 + c.x) * 4, 'rgba(255,214,110,.25)');
        box(g, c.x - w / 2, top, w, c.h, 7, CREAM);
        for (let y = top + 26; y < 420; y += 40) line(g, [[c.x - w / 2 + 3, y + 10], [c.x + w / 2 - 3, y]], '#e4504a', 7);
        line(g, [[c.x, top], [c.x, top - 11]], INK, 3);
        if (c.lit) {
          const s = Math.sin(t / 80 + c.x) * 3;
          poly(g, [[c.x + s, top - 42], [c.x + 10, top - 18], [c.x, top - 7], [c.x - 10, top - 18]], '#ffae2e');
          poly(g, [[c.x + s / 2, top - 30], [c.x + 5, top - 16], [c.x, top - 10], [c.x - 5, top - 16]], '#fff2b0');
        }
        const age = t - c.puff;
        if (age < 500) circle(g, c.x, top - 20 - age / 18, 8 + age / 40, 'rgba(220,220,235,.6)');
      }
    },
  };
}

const KINDS = ['star', 'ball', 'bell', 'heart', 'snow'];
function tree(env, r) {
  const n = env.twist ? 4 : 3;
  const answer = Array.from({ length: n }, () => KINDS[Math.floor(r() * 5)]);
  if (answer.every((k) => k === answer[0])) answer[1] = KINDS[(KINDS.indexOf(answer[0]) + 1) % 5];
  const look = (env.twist ? 2400 : 2100) / env.speed;
  const spots = [[180, 118], [142, 202], [220, 262], [140, 322]];
  const picked = [];
  const right = () => picked.filter((k, i) => k === answer[i]).length;
  return {
    quality: () => right() / n,
    down(x, y) {
      if (env.time() < look || picked.length === n || y < 395) return;
      const k = KINDS[clamp(Math.floor(x / (W / 5)), 0, 4)];
      if (k === answer[picked.length]) env.good();
      else env.oops();
      picked.push(k);
      env.progress(right() / n);
      if (picked.length === n) env.finish();
    },
    draw(g, t) {
      room(g);
      box(g, 164, 350, 32, 44, 4, '#6b4630');
      poly(g, [[180, 40], [252, 165], [108, 165]], '#2c8a5e');
      poly(g, [[180, 105], [278, 260], [82, 260]], '#26794f');
      poly(g, [[180, 180], [304, 362], [56, 362]], '#206a45');
      const looking = t < look;
      for (let i = 0; i < n; i++) {
        const [x, y] = spots[i];
        circle(g, x, y, 25, 'rgba(255,255,255,.16)');
        if (looking) ornament(g, answer[i], x, y, 18);
        else if (picked[i]) {
          ornament(g, picked[i], x, y, 18);
          if (picked[i] !== answer[i]) line(g, [[x - 18, y - 18], [x + 18, y + 18]], '#ff8d80', 4);
        } else {
          g.beginPath();
          g.arc(x, y, 25 + (i === picked.length ? Math.sin(t / 110) * 4 : 0), 0, Math.PI * 2);
          g.strokeStyle = i === picked.length ? '#ffd84f' : 'rgba(255,255,255,.4)';
          g.lineWidth = i === picked.length ? 5 : 2;
          g.stroke();
          text(g, String(i + 1), x, y, 22, i === picked.length ? '#ffd84f' : 'rgba(255,255,255,.6)');
        }
      }
      if (looking) {
        text(g, 'Look carefully…', W / 2, 448, 27);
        box(g, 80, 476, 200 * (1 - t / look), 8, 4, '#ffd84f');
      } else {
        KINDS.forEach((k, i) => {
          box(g, 6 + i * 70.5, 404, 65, 92, 13, CREAM);
          ornament(g, k, 38.5 + i * 70.5, 450, 22);
        });
      }
    },
  };
}

function globe(env, r) {
  const target = env.twist ? 6200 : 4800;
  const flakes = Array.from({ length: 90 }, () => [r() * Math.PI * 2, Math.sqrt(r()) * 122, r() * 6]);
  let moved = 0;
  let from = null;
  let tilt = 0;
  const quality = () => clamp(moved / target);
  const push = (d, dx) => {
    moved += d;
    tilt = clamp(tilt + dx / 500, -0.35, 0.35);
    env.progress(quality());
    if (moved >= target) env.finish();
  };
  let side = null;
  return {
    quality,
    down: (x, y) => { from = [x, y]; },
    move(x, y) {
      if (!from) return;
      push(Math.min(120, dist(x, y, ...from)), x - from[0]);
      from = [x, y];
    },
    up: () => { from = null; },
    key(d) { if (d !== side) { side = d; push(130, d === 'left' ? -60 : 60); env.sfx('swish'); } },
    update() { tilt *= 0.88; },
    draw(g, t) {
      room(g, '#355c7d', '#6b4630');
      const q = quality();
      g.save();
      g.translate(W / 2, 400);
      g.rotate(tilt);
      g.translate(0, -160);
      circle(g, 0, 0, 142, '#bfe2f5');
      g.save();
      circle(g, 0, 0, 134);
      g.clip();
      g.fillStyle = '#2b4175';
      g.fillRect(-140, -140, 280, 280);
      g.fillStyle = '#eef4ff';
      g.fillRect(-140, 78, 280, 70);
      box(g, -92, 22, 58, 60, 3, '#b4574b');
      poly(g, [[-102, 26], [-63, -14], [-24, 26]], '#fff');
      box(g, -74, 44, 20, 38, 3, '#ffd84f');
      elf(g, 44, 42, 0.8, { color: env.color, mood: q > 0.75 ? 'happy' : 'sad', t });
      flakes.forEach(([a, d, s], i) => {
        if (i > 8 + q * 82) return;
        const w = a + (t / 1000) * (0.3 + q * 3) * (i % 2 ? 1 : -1);
        circle(g, Math.cos(w) * d, Math.sin(w * 1.3 + s) * d, 3 + (i % 3) * 1.4, '#fff');
      });
      g.restore();
      circle(g, -62, -72, 17, 'rgba(255,255,255,.35)');
      poly(g, [[-96, 118], [96, 118], [118, 168], [-118, 168]], '#e4504a');
      g.restore();
      box(g, 40, 34, W - 80, 24, 12, 'rgba(0,0,0,.3)');
      if (q > 0.03) box(g, 44, 38, (W - 88) * q, 16, 8, '#fff');
      if (!moved) swipeHint(g, 240, 105, t); // until the first swipe
    },
  };
}

const DIRS = ['up', 'right', 'down', 'left'];
function wrap(env, r) {
  const n = 8;
  const steps = Array.from({ length: n }, () => ({ dir: Math.floor(r() * 4), red: env.twist && r() < 0.45 }));
  if (env.twist && !steps.some((s) => s.red)) steps[2].red = true;
  let done = 0;
  let wrong = 0;
  let from = null;
  let shake = -9999;
  const quality = () => clamp(done / n - wrong * 0.06);
  const swipe = (dir) => {
    if (done === n) return;
    const s = steps[done];
    if (DIRS[(s.dir + (s.red ? 2 : 0)) % 4] === dir) { done++; env.good(); env.sfx('swish'); } else { wrong++; shake = env.time(); env.oops(); }
    env.progress(quality());
    if (done === n) env.finish();
  };
  return {
    quality,
    down: (x, y) => { from = [x, y]; },
    move(x, y) {
      // Counts as soon as the finger has moved far enough. Lift it before the next swipe.
      if (!from || dist(x, y, ...from) < 34) return;
      const dx = x - from[0];
      const dy = y - from[1];
      from = null;
      swipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    },
    up: () => { from = null; },
    key: swipe,
    draw(g, t) {
      room(g, '#2f6b57', '#6b4630');
      const age = t - shake;
      const x = W / 2 + (age < 300 ? Math.sin(age / 18) * 9 : 0);
      box(g, x - 110, 140, 220, 220, 16, '#c79a6b');
      g.save();
      g.beginPath();
      g.roundRect(x - 110, 140, 220, 220, 16);
      g.clip();
      g.fillStyle = COLORS[2];
      g.fillRect(x - 110, 360 - (220 * done) / n, 220, (220 * done) / n);
      for (let i = 0; i < 20; i++) {
        const y = 155 + Math.floor(i / 4) * 48;
        if (y > 360 - (220 * done) / n) star(g, x - 82 + (i % 4) * 55, y, 8, 'rgba(255,255,255,.5)');
      }
      g.restore();
      if (done === n) return gift(g, x, 250, 220, COLORS[2]);
      const s = steps[done];
      g.save();
      g.translate(x, 250);
      g.rotate((s.dir * Math.PI) / 2);
      circle(g, 0, 0, 74, 'rgba(20,24,56,.55)');
      poly(g, [[0, -56], [46, 0], [18, 0], [18, 50], [-18, 50], [-18, 0], [-46, 0]], s.red ? '#ff6a5e' : '#ffe08a');
      g.restore();
      if (env.twist) text(g, s.red ? 'opposite!' : '', x, 392, 26, '#ffb3ab');
      for (let i = 0; i < n; i++) circle(g, W / 2 - 105 + i * 30, 90, 9, i < done ? '#ffd84f' : 'rgba(255,255,255,.25)');
    },
  };
}

// ---------- challenges added in 0.2.0 ----------
function board(env, r) {
  const AIR = 560;
  const width = env.twist ? 320 : 240; // how long the gap lasts, in ms
  const n = 6;
  const first = 1200;
  const gapEvery = (env.duration - 1000 - first) / (n - 1);
  const gaps = Array.from({ length: n }, (_, i) => ({ at: first + i * gapEvery + (i ? (r() - 0.5) * 150 : 0), state: null, fellAt: 0 }));
  const jumps = [];
  const px = 0.33 * env.speed; // units per ms
  const X = 80;
  let cleared = 0;
  const airborne = (t) => jumps.findLast((j) => j <= t && t < j + AIR);
  const jump = () => {
    const t = env.time();
    if (airborne(t) !== undefined || gaps.some((k) => k.state === 'fell' && t - k.fellAt < 450)) return;
    jumps.push(t);
    env.sfx('swish');
  };
  return {
    quality: () => cleared / n,
    down: jump,
    key: jump,
    update(t) {
      for (const k of gaps) {
        if (k.state || t < k.at) continue;
        const j = jumps.findLast((q) => q <= k.at && q + AIR > k.at);
        const lands = j === undefined ? k.at : j + AIR;
        if (lands < k.at + width) {
          if (t >= lands) { k.state = 'fell'; k.fellAt = lands; env.oops(); }
        } else if (t >= k.at + width) { k.state = 'ok'; cleared++; env.good(); }
      }
      env.progress(cleared / n);
      if (gaps.every((k) => k.state) && t > gaps[n - 1].at + width + 250) env.finish();
    },
    draw(g, t) {
      night(g, t, H);
      const slope = (x) => 330 + (x - X) * 0.16;
      for (let i = 0; i < 6; i++) {
        const x = ((((i * 90 - t * px * 0.4) % 540) + 540) % 540) - 60;
        poly(g, [[x, 250], [x + 26, 330 + x * 0.1], [x - 26, 330 + x * 0.1]], '#2c5a6e');
      }
      // Snow between the gaps
      let from = -20;
      const edges = gaps.map((k) => [X + (k.at - t) * px, X + (k.at + width - t) * px]).filter(([a, b]) => b > -20 && a < W + 20);
      for (const [a, b] of [...edges, [W + 20, W + 20]]) {
        if (a > from) {
          poly(g, [[from, slope(from)], [a, slope(a)], [a - 12, H], [from + 12, H]], '#dfe9fb');
          line(g, [[from, slope(from)], [a, slope(a)]], '#fff', 9);
        }
        from = Math.max(from, b);
      }
      const j = airborne(t);
      const fell = gaps.find((k) => k.state === 'fell' && t - k.fellAt < 450);
      const p = j === undefined ? 0 : (t - j) / AIR;
      const y = slope(X) - Math.sin(p * Math.PI) * 105 + (fell ? (t - fell.fellAt) * 0.45 : 0);
      g.save();
      g.translate(X, y - 38);
      g.rotate(fell ? (t - fell.fellAt) / 130 : 0.16 - Math.sin(p * Math.PI) * 0.35);
      elf(g, 0, 0, 0.72, { color: env.color, mood: fell ? 'sad' : 'happy', t: 0 });
      box(g, -44, 34, 88, 9, 5, '#ffd84f');
      g.restore();
      gaps.forEach((k, i) => { circle(g, W / 2 - 75 + i * 30, 44, 11, 'rgba(255,255,255,.2)'); if (k.state) mark(g, k.state === 'ok', W / 2 - 75 + i * 30, 44, 11); });
    },
  };
}

function chute(env, r) {
  const target = 80 + r() * (W - 160);
  const land = env.duration - 500;
  const ROOF = 400;
  const force = env.twist ? 0.00034 : 0.0002;
  const a = r() * 6;
  const wind = (t) => force * Math.sin(a + t / (env.twist ? 520 : 1100));
  let x = target < W / 2 ? W - 70 : 70;
  let v = 0;
  let aim = null;
  let touched = false;
  let at = 0;
  let q = 0;
  let landed = null;
  const steer = (px) => { aim = clamp(px, 20, W - 20); touched = true; };
  return {
    quality: () => q,
    down: steer,
    move: (px) => { if (aim !== null) steer(px); },
    up: () => { aim = null; },
    key: (d) => { if (d === 'left' || d === 'right') steer(x + (d === 'left' ? -110 : 110)); },
    update(t) {
      for (; at + 5 <= Math.min(t, land); at += 5) {
        const pull = aim === null ? 0 : clamp((aim - x) * 0.000009, -0.0005, 0.0005);
        v = (v + (pull + wind(at)) * 5) * 0.991;
        x = clamp(x + v * 5, 24, W - 24);
      }
      if (landed === null && t >= land) {
        landed = t;
        const off = Math.abs(x - target);
        q = !touched ? 0 : off < 13 ? 1 : clamp(1 - off / 130);
        if (q < 0.5) env.oops();
        env.finish();
      }
      if (landed === null && touched) env.progress(clamp(1 - Math.abs(x - target) / 130) * clamp(t / land) * 0.9);
    },
    draw(g, t) {
      night(g, t, H);
      poly(g, [[-20, H], [36, ROOF + 62], [W - 36, ROOF + 62], [W + 20, H]], '#7c3540');
      box(g, 30, ROOF + 54, W - 60, 15, 8, '#fff');
      box(g, target - 28, ROOF, 56, 58, 4, '#b4574b');
      box(g, target - 35, ROOF - 10, 70, 16, 8, '#fff');
      line(g, [[target, ROOF - 48], [target, ROOF - 24]], '#ffd84f', 5);
      line(g, [[target - 9, ROOF - 33], [target, ROOF - 22], [target + 9, ROOF - 33]], '#ffd84f', 5);
      const w = wind(t) / force;
      const sx = w > 0 ? 24 : W - 24;
      for (let i = 0; i < 3; i++) line(g, [[sx, 90 + i * 60], [sx + w * 60, 90 + i * 60 + Math.sin(t / 200 + i) * 4]], 'rgba(200,225,255,.55)', 4);
      const y = 95 + (ROOF - 125) * clamp(t / land);
      g.save();
      g.translate(x, y);
      g.rotate(clamp(v * 1.6, -0.4, 0.4));
      g.beginPath();
      g.arc(0, -30, 52, Math.PI, 0);
      g.quadraticCurveTo(26, -42, 0, -30);
      g.quadraticCurveTo(-26, -42, -52, -30);
      g.fillStyle = env.color;
      g.fill();
      for (const k of [-50, 0, 50]) line(g, [[k, -31], [0, 12]], CREAM, 2);
      santa(g, 0, 22, 0.62);
      g.restore();
    },
  };
}

const TOYS = ['sock', 'ball', 'book', 'drum'];
function toy(g, kind, x, y, s) {
  if (kind === 'ball') { circle(g, x, y, s * 0.8, '#4a93e0'); line(g, [[x - s * 0.7, y], [x, y + s * 0.18], [x + s * 0.7, y]], '#fff', s * 0.22); }
  else if (kind === 'book') { box(g, x - s * 0.65, y - s * 0.8, s * 1.3, s * 1.6, 4, '#a478dc'); g.fillStyle = '#fff'; g.fillRect(x - s * 0.5, y - s * 0.8, s * 0.13, s * 1.6); star(g, x + s * 0.18, y, s * 0.34, '#ffd84f'); }
  else if (kind === 'drum') {
    box(g, x - s * 0.8, y - s * 0.5, s * 1.6, s * 1.15, 6, '#e4504a');
    line(g, [[x - s * 0.7, y + s * 0.5], [x - s * 0.35, y - s * 0.3], [x, y + s * 0.5], [x + s * 0.35, y - s * 0.3], [x + s * 0.7, y + s * 0.5]], '#ffd84f', 3);
    g.beginPath(); g.ellipse(x, y - s * 0.5, s * 0.8, s * 0.27, 0, 0, Math.PI * 2); g.fillStyle = '#d9cdb4'; g.fill();
  } else { line(g, [[x - s * 0.25, y - s * 0.6], [x - s * 0.25, y + s * 0.42], [x + s * 0.45, y + s * 0.5]], '#37a878', s * 0.62); line(g, [[x - s * 0.5, y - s * 0.72], [x, y - s * 0.72]], '#e9dfc8', s * 0.36); }
}
function shop(env, r) {
  const n = env.twist ? 4 : 3;
  const kinds = shuffle(TOYS, r).slice(0, n);
  let budget = 1; // one coin to spare: only the cheapest of each kind fits
  const goods = shuffle(kinds.flatMap((kind) => {
    const low = 2 + Math.floor(r() * 5);
    const mid = low + 2 + Math.floor(r() * 3);
    budget += low;
    return [low, mid, mid + 1 + Math.floor(r() * 4)].map((price) => ({ kind, price }));
  }), r);
  const rowH = env.twist ? 88 : 112;
  goods.forEach((k, i) => { k.x = 12 + (i % 3) * 114; k.y = 142 + Math.floor(i / 3) * rowH; });
  const basket = {};
  const spent = () => Object.values(basket).reduce((s, k) => s + k.price, 0);
  let wrong = 0;
  let broke = { at: -9999 };
  const quality = () => clamp(Object.keys(basket).length / n - wrong * 0.08);
  return {
    quality,
    down(x, y) {
      const k = goods.find((q) => x > q.x && x < q.x + 108 && y > q.y && y < q.y + rowH - 6);
      if (!k || Object.keys(basket).length === n) return;
      if (basket[k.kind] === k) { delete basket[k.kind]; env.sfx('swish'); return env.progress(quality()); }
      if (spent() - (basket[k.kind]?.price || 0) + k.price > budget) { wrong++; broke = { at: env.time(), k }; env.oops(); } else { basket[k.kind] = k; env.good(); }
      env.progress(quality());
      if (Object.keys(basket).length === n) env.finish();
    },
    draw(g, t) {
      g.fillStyle = '#6b4630';
      g.fillRect(0, 0, W, H);
      box(g, 10, 12, 220, 74, 12, '#fbeccb');
      kinds.forEach((kind, i) => {
        const x = 40 + i * (n === 4 ? 53 : 66);
        toy(g, kind, x, 48, 20);
        if (basket[kind]) mark(g, true, x + 15, 68, 10);
      });
      const tight = t - broke.at < 500;
      box(g, 238, 12, 112, 74, 12, tight ? '#e4504a' : '#2c8a5e');
      text(g, `${budget - spent()} €`, 294, 40, 30);
      text(g, tight ? 'too little!' : 'left', 294, 68, 15);
      if (wrong) text(g, 'Tap a gift to put it back', W / 2, 114, 17, '#f0d9b8'); // help only when stuck
      for (const k of goods) {
        const mine = basket[k.kind] === k;
        const dx = tight && broke.k === k ? Math.sin(t / 18) * 5 : 0;
        box(g, k.x + dx, k.y, 108, rowH - 8, 12, mine ? '#9bd8b2' : CREAM);
        toy(g, k.kind, k.x + 30 + dx, k.y + rowH / 2 - 4, 22);
        text(g, `${k.price} €`, k.x + 78 + dx, k.y + rowH / 2 - 4, 21, INK);
        if (mine) mark(g, true, k.x + 95, k.y + 14, 10);
      }
    },
  };
}

function deer(env, r) {
  const FREE = 1600; // an untouched rider falls before this, so doing nothing gives no points
  const bucks = [];
  for (let t = 900; t < env.duration; t += 600 + r() * 500) bucks.push([t, (r() < 0.5 ? -1 : 1) * (env.twist ? 0.95 : 0.55)]);
  let lean = (r() < 0.5 ? -1 : 1) * (0.22 + r() * 0.06);
  let spin = lean;
  let at = 0;
  let next = 0;
  let fell = null;
  let touched = false;
  const push = (d) => { if (fell === null) { spin += d * 1.15; touched = true; env.sfx('swish'); } };
  const quality = () => clamp(((fell ?? at) - FREE) / (env.duration - 10 - FREE));
  return {
    quality,
    down: (x) => push(x < W / 2 ? -1 : 1),
    key: (d) => { if (d === 'left') push(-1); if (d === 'right') push(1); },
    update(t) {
      for (; at + 5 <= t && fell === null; at += 5) {
        if (next < bucks.length && at >= bucks[next][0]) {
          // Never help an untouched rider back up.
          spin += touched ? bucks[next][1] : Math.sign(lean) * Math.abs(bucks[next][1]);
          next++;
        }
        spin = (spin + lean * 3.4 * 0.005) * 0.9975;
        lean += spin * 0.005;
        if (Math.abs(lean) > 1.05) { fell = at; env.oops(); env.finish(); }
      }
      env.progress(quality());
    },
    draw(g, t) {
      night(g, t, 400);
      for (let i = 0; i < 5; i++) {
        const x = ((((i * 110 - t * 0.17) % 550) + 550) % 550) - 80;
        poly(g, [[x, 300], [x + 34, 405], [x - 34, 405]], '#2c6e5a');
      }
      const last = bucks.findLast(([b]) => b <= t)?.[0] ?? -9999;
      const hop = Math.abs(Math.sin(t / 130)) * 7 + Math.max(0, 1 - (t - last) / 260) * 20;
      const y = 380 - hop;
      const c = '#a86f45';
      for (const [x, k] of [[-46, 0], [-32, 2], [36, 1], [50, 3]]) line(g, [[W / 2 + x, y + 20], [W / 2 + x + Math.sin(t / 80 + k * 1.6) * 15, 432]], '#7d4e2f', 10);
      g.beginPath();
      g.ellipse(W / 2, y, 74, 34, 0, 0, Math.PI * 2);
      g.fillStyle = c;
      g.fill();
      line(g, [[W / 2 + 58, y - 8], [W / 2 + 86, y - 58]], c, 25);
      g.beginPath();
      g.ellipse(W / 2 + 102, y - 66, 29, 17, 0.25, 0, Math.PI * 2);
      g.fillStyle = c;
      g.fill();
      circle(g, W / 2 + 128, y - 60, 7, INK);
      circle(g, W / 2 + 101, y - 72, 3.5, INK);
      for (const k of [0, 14]) line(g, [[W / 2 + 84 + k, y - 80], [W / 2 + 76 + k, y - 112], [W / 2 + 62 + k, y - 122]], '#e8cfa4', 5);
      line(g, [[W / 2 + 77, y - 103], [W / 2 + 90, y - 120]], '#e8cfa4', 5);
      circle(g, W / 2 - 76, y - 10, 10, CREAM);
      box(g, W / 2 - 32, y - 40, 64, 18, 8, '#e4504a');
      g.save();
      g.translate(W / 2, y - 30);
      g.rotate(lean * 1.15);
      elf(g, 0, -34, 0.8, { color: env.color, mood: Math.abs(lean) < 0.45 ? 'happy' : 'sad', t: 0 });
      g.restore();
      const hot = Math.abs(lean) > 0.25;
      for (const d of [-1, 1]) {
        const on = hot && Math.sign(lean) === -d; // light up the side to tap
        circle(g, W / 2 + d * 130, 478, 27, on ? '#ffd84f' : 'rgba(27,33,69,.28)');
        poly(g, [[W / 2 + d * 143, 478], [W / 2 + d * 122, 465], [W / 2 + d * 122, 491]], on ? INK : '#fff');
      }
    },
  };
}

function snowball(env, r) {
  const need = 4;
  const size = env.twist ? 27 : 36;
  const FLIGHT = 420;
  const a = r() * 6;
  const b = r() * 6;
  const sp = env.speed;
  const target = (t) => [
    W / 2 + Math.sin(a + (t / 1500) * sp) * 95 + Math.sin(b + (t / 640) * sp) * (env.twist ? 45 : 22),
    170 + Math.sin(b + (t / 900) * sp) * (env.twist ? 75 : 30),
  ];
  const splats = [];
  let ball = null;
  let hits = 0;
  let misses = 0;
  const quality = () => clamp(hits / need - misses * 0.05);
  const settle = (t) => {
    if (!ball || t < ball.at + FLIGHT) return;
    const [x, y] = target(ball.at + FLIGHT);
    const hit = dist(ball.x, ball.y, x, y) < size + 10;
    splats.push({ x: ball.x, y: ball.y, at: ball.at + FLIGHT, hit });
    ball = null;
    if (hit) { hits++; env.good(); } else { misses++; env.oops(); }
    env.progress(quality());
    if (hits === need) env.finish();
  };
  return {
    quality,
    down(x, y) {
      const t = env.time();
      settle(t);
      if (ball || hits === need) return;
      ball = { x, y: Math.min(y, 400), at: t };
      env.sfx('swish');
    },
    update: settle,
    draw(g, t) {
      night(g, t, 420);
      const [x, y] = target(t);
      line(g, [[x, y + size], [x, 440]], '#7d4e2f', 8);
      const recent = splats.findLast((s) => s.hit && t - s.at < 260);
      circle(g, x, y, size * (recent ? 1.2 : 1), '#fff');
      circle(g, x, y, size * 0.76, '#e4504a');
      circle(g, x, y, size * 0.5, '#fff');
      circle(g, x, y, size * 0.25, '#e4504a');
      for (const s of splats) {
        const age = t - s.at;
        if (age > 700) continue;
        for (let i = 0; i < 7; i++) circle(g, s.x + Math.cos(i * 0.9) * (8 + age / 14), s.y + Math.sin(i * 0.9) * (8 + age / 14) + age / 25, Math.max(1, 8 - age / 100), '#fff');
      }
      elf(g, W / 2, 462, 0.72, { color: env.color, mood: 'happy', t: 0 });
      if (ball) {
        const p = clamp((t - ball.at) / FLIGHT);
        circle(g, W / 2 + 36 + (ball.x - W / 2 - 36) * p, 440 + (ball.y - 440) * p - Math.sin(p * Math.PI) * 60, 15 - p * 6, '#fff');
      }
      for (let i = 0; i < need; i++) { circle(g, W / 2 - 45 + i * 30, 34, 11, 'rgba(255,255,255,.2)'); if (i < hits) mark(g, true, W / 2 - 45 + i * 30, 34, 11); }
    },
  };
}

// The five decorations to draw, as outlines inside a 200 x 200 box.
const arc = (x, y, rx, ry, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
export const SHAPES = {
  star: Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? 44 : 104; return [100 + Math.cos(a) * q, 104 + Math.sin(a) * q]; }),
  tree: [[100, 0], [150, 65], [125, 65], [172, 125], [140, 125], [190, 178], [115, 178], [115, 200], [85, 200], [85, 178], [10, 178], [60, 125], [28, 125], [75, 65], [50, 65], [100, 0]],
  bell: [...arc(100, 70, 58, 66, Math.PI, 2 * Math.PI), [164, 130], [190, 164], [120, 164], ...arc(100, 166, 20, 26, 0, Math.PI, 10), [10, 164], [36, 130], [42, 70]],
  cane: [[150, 200], [150, 60], ...arc(100, 60, 50, 56, 0, -Math.PI), [50, 88]],
  heart: Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 2; return [100 + 6 * 16 * Math.sin(a) ** 3, 88 - 6.3 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; }),
};
function dots(points, gap = 5) {
  const out = points.length ? [points[0]] : [];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const n = Math.max(1, Math.round(dist(x0, y0, x1, y1) / gap));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}
/** Moves and scales a drawing so its box matches 200 units. Size and place on the paper don't matter, the shape does. */
function fit(points) {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = 200 / Math.max(x1 - x0, y1 - y0, 1);
  return points.map(([x, y]) => [(x - (x0 + x1) / 2) * s, (y - (y0 + y1) / 2) * s]);
}
/** 0..1: how well the strokes match the shape. Checks both missing lines and extra lines. */
export function likeness(strokes, shape) {
  const mine = strokes.flatMap((s) => dots(s));
  if (mine.length < 25) return 0;
  const a = fit(mine);
  const b = fit(dots(shape));
  const away = (from, to) => from.reduce((sum, p) => sum + Math.min(...to.map((q) => dist(p[0], p[1], q[0], q[1]))), 0) / from.length;
  return clamp(1 - (Math.max(away(a, b), away(b, a)) - 5) / 21);
}
function draw(env, r) {
  const names = Object.keys(SHAPES);
  const shape = SHAPES[names[Math.floor(r() * names.length)]];
  const look = env.twist ? 1300 : 2200;
  const strokes = [];
  let pen = null;
  let score = 0;
  let dirty = false;
  const quality = () => {
    if (dirty) { score = likeness(strokes, shape); dirty = false; }
    return score;
  };
  const place = ([x, y]) => [x * 1.25 + 55, y * 1.25 + 95];
  return {
    quality,
    hold: 800, // time to compare the drawing with the original
    down(x, y) {
      if (env.time() < look) return;
      if (y > 440) {
        if (x < 130) { strokes.length = 0; score = 0; dirty = false; env.sfx('swish'); env.progress(0); } else if (strokes.length) env.finish();
        return;
      }
      pen = [[x, y]];
      strokes.push(pen);
    },
    move(x, y) {
      if (!pen || strokes.reduce((n, s) => n + s.length, 0) > 500) return;
      const [lx, ly] = pen[pen.length - 1];
      if (dist(x, y, lx, ly) < 4) return;
      pen.push([x, Math.min(y, 436)]);
      dirty = true;
    },
    up() { if (pen) { pen = null; env.progress(quality()); } },
    draw(g, t, over) {
      room(g, '#40507f', '#6b4630');
      box(g, 22, 62, W - 44, 372, 12, '#fffaf0');
      const looking = t < look;
      if (looking || over) line(g, shape.map(place), looking ? '#e4504a' : 'rgba(228,80,74,.45)', looking ? 8 : 13);
      for (const s of strokes) line(g, s.length > 1 ? s : [s[0], s[0]], INK, 7);
      if (over) return text(g, `${Math.round(quality() * 100)} % alike`, W / 2, 36, 27, '#ffd84f');
      text(g, looking ? 'Look carefully…' : 'Now draw it!', W / 2, 36, 27, looking ? CREAM : '#ffd84f');
      if (looking) return box(g, 80, 462, 200 * (1 - t / look), 9, 4, '#ffd84f');
      box(g, 22, 446, 100, 52, 12, 'rgba(255,255,255,.2)');
      text(g, 'Clear', 72, 472, 21);
      box(g, 134, 446, 204, 52, 12, strokes.length ? '#37a878' : 'rgba(255,255,255,.12)');
      text(g, 'Done', 236, 472, 24, strokes.length ? '#fff' : 'rgba(255,255,255,.5)');
    },
  };
}

const MAKERS = { drop, roof, list, lights, candles, tree, globe, wrap, board, chute, shop, deer, snowball, draw };
export const makeGame = (id, env) => MAKERS[id](env, seeded(env.seed));
