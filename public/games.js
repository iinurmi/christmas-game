// The 8 minigames. Each one gets the same `seed` on every phone, so everybody plays the same layout.
// A game object has: draw(g, t), quality() 0..1, and optionally update(t), down(x, y), move(x, y), up(x, y), key(dir).
// It calls env.finish() when the player is done, env.oops() on a mistake and env.good() on a hit.
import { W, H, COLORS, CREAM, INK, box, circle, coal, elf, fitText, gift, line, night, ornament, poly, room, star, text } from './art.js';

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

export const INFO = {
  drop: { title: 'Present Drop', verb: 'CATCH!', hint: 'Slide the sack. Avoid the coal.', twist: 'Extra coal today!', fail: 'soot', win: 'Sack full!', lose: 'Sooty!' },
  roof: { title: 'Rooftop Stop', verb: 'STOP!', hint: 'Tap when the sleigh is over the chimney.', twist: 'The chimney moves!', fail: 'stars', win: 'Smooth landing!', lose: 'Bonk!' },
  list: { title: 'Nice List', verb: 'TAP THE NICE!', hint: 'Halos are nice. Horns are naughty.', twist: 'This time, tap the NAUGHTY!', twistVerb: 'TAP THE NAUGHTY!', fail: 'soot', win: 'Checked twice!', lose: 'Paperwork!' },
  lights: { title: 'Light Fixer', verb: 'FIX!', hint: 'Tap the dark bulbs.', twist: 'More broken bulbs!', fail: 'lights', win: 'All aglow!', lose: 'Tangled!' },
  candles: { title: 'Candle Order', verb: 'LIGHT!', hint: 'Tap from shortest to tallest.', twist: 'Now from TALLEST to shortest!', fail: 'soot', win: 'So cosy!', lose: 'Pffft!' },
  tree: { title: 'Tree Memory', verb: 'REMEMBER!', hint: 'Look, then decorate it the same way.', twist: 'One more ornament!', fail: 'lights', win: 'Beautiful!', lose: 'Modern art!' },
  globe: { title: 'Snow Globe', verb: 'SHAKE!', hint: 'Swipe back and forth, fast.', twist: 'A heavier globe!', fail: 'snow', win: 'Blizzard!', lose: 'Snowed in!' },
  wrap: { title: 'Gift Wrap', verb: 'WRAP!', hint: 'Swipe the way the arrow points.', twist: 'RED arrows mean the opposite!', fail: 'ribbon', win: 'Wrapped!', lose: 'Self-wrapped!' },
};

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

const NAMES = ['Aino', 'Eetu', 'Lumi', 'Otso', 'Pihla', 'Veikko', 'Saga', 'Milo', 'Lotte', 'Daan', 'Fien', 'Jules', 'Onni', 'Noor', 'Sanna', 'Bram'];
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
      text(g, env.twist ? 'Tap the naughty ones' : 'Tap the nice ones', W / 2, 40, 21, '#7a3b2a');
      for (const c of cards) {
        box(g, c.x, c.y, 158, 76, 14, c.state === 'ok' ? '#9bd8b2' : c.state === 'no' ? '#eba59d' : '#fff');
        const x = c.x + 36;
        const y = c.y + 42;
        if (c.nice) {
          g.beginPath();
          g.ellipse(x, y - 28, 16, 5, 0, 0, Math.PI * 2);
          g.strokeStyle = '#e7a917';
          g.lineWidth = 4;
          g.stroke();
        } else {
          poly(g, [[x - 20, y - 10], [x - 19, y - 32], [x - 7, y - 18]], '#c03a35');
          poly(g, [[x + 20, y - 10], [x + 19, y - 32], [x + 7, y - 18]], '#c03a35');
        }
        circle(g, x, y, 21, '#f7cda8');
        circle(g, x - 7, y - 2, 2.6, INK);
        circle(g, x + 7, y - 2, 2.6, INK);
        if (!c.nice) { line(g, [[x - 13, y - 11], [x - 4, y - 7]], INK, 3); line(g, [[x + 13, y - 11], [x + 4, y - 7]], INK, 3); }
        g.beginPath();
        g.arc(x, y + (c.nice ? 4 : 4), 8, 0.15, Math.PI - 0.15);
        g.strokeStyle = INK;
        g.lineWidth = 3;
        g.stroke();
        fitText(g, c.name, c.x + 108, c.y + 40, 24, 84, INK);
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

const MAKERS = { drop, roof, list, lights, candles, tree, globe, wrap };
export const makeGame = (id, env) => MAKERS[id](env, seeded(env.seed));
