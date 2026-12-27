// The minigames. Each one gets the same `seed` on every phone, so everybody plays the same layout.
// A game object has: draw(g, t), quality() 0..1, and optionally update(t), down(x, y), move(x, y), up(x, y), key(dir).
// It calls env.finish() when the player is done, env.oops() on a mistake and env.good() on a hit.
import { W, H, COLORS, CREAM, INK, bigExtras, bigFace, bigHat, box, circle, coal, elf, fitText, gift, line, mark, night, ornament, poly, room, santa, santaHat, star, text } from './art.js';
import { SCORING, TRYING } from './scoring.js';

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
  ham(g, y, twist, t) {
    if (!twist) return false;
    pair(g, y, (c, x, v) => big(c, x, v, 1.7, () => mouse(c, 0, 0, 1, t)), (c, x, v) => big(c, x, v + 8, 1.6, () => kitten(c, 0, 0, 1, t)));
  },
  tug(g, y, twist) {
    if (!twist) return false;
    pair(g, y, (c, x, v) => pullSign(c, x, v, true, 1.4), (c, x, v) => pullSign(c, x, v, false, 1.4));
  },
  fight(g, y, twist) {
    if (!twist) return false;
    pair(g, y, (c, x, v) => elf(c, x, v, 1, { color: FOE, character: 2, face: null }), (c, x, v) => { elf(c, x, v, 1, { color: FRIEND, character: 4, face: null }); ornament(c, 'heart', x + 44, v - 48, 15); });
  },
  shovel(g, y, twist) {
    if (!twist) return false;
    const yard = (c, x, v) => { box(c, x - 46, v + 14, 92, 40, 14, '#fff'); box(c, x - 50, v + 38, 100, 22, 4, '#a8683a'); };
    pair(g, y, yard, (c, x, v) => { yard(c, x, v); umbrella(c, x, v, 46, 1); });
  },
  curling(g, y, twist, t) { // without this, people rub all the way into the water
    [[100, 0, true], [260, -44, false]].forEach(([x, up, ok]) => {
      [[50, '#e4504a'], [36, '#fff'], [21, '#e4504a']].forEach(([size, color]) => circle(g, x, y + 8, size, color));
      big(g, x, y + 8 + up, 0.5, () => roast(g));
      mark(g, ok, x + 46, y + 44, 20);
    });
  },
  delivery(g, y) {
    [[100, true], [260, false]].forEach(([x, nice]) => {
      face(g, x, y - 34, nice, 1.5);
      line(g, [[x, y + 6], [x, y + 22]], '#ffd84f', 5);
      line(g, [[x - 8, y + 15], [x, y + 24], [x + 8, y + 15]], '#ffd84f', 5);
      if (nice) gift(g, x, y + 58, 42, COLORS[0]);
      else twigs(g, x, y + 56, 54);
    });
  },
  pekoni(g, y, twist, t) {
    if (!twist) return false;
    pair(g, y, (c, x, v) => big(c, x, v, 1.25, () => pekoniPic(c, 0, 0, 1, t, true)), (c, x, v) => big(c, x, v, 1.25, () => swedePic(c, 0, 0, 1, t, true)));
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
/** `teams`: only comes up in team games. */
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
  deer: { title: 'Reindeer Rodeo', verb: 'HOLD!', line: 'left or right', change: 'Grumpier!', fail: 'stars', win: 'Yee-ho-ho!', lose: 'Bucked off!' },
  snowball: { title: 'Snowball Shot', verb: 'THROW!', line: 'aim ahead', change: 'Smaller!', fail: 'snow', win: 'Bullseye!', lose: 'Snow way!' },
  draw: { title: 'Doodle Decoration', verb: 'LOOK!', line: 'then draw it', change: 'Quicker!', fail: 'lights', win: 'A real artist!', lose: 'Very abstract!' },
  brush: { title: 'Goat Dentist', verb: 'BRUSH!', line: "the goat's teeth", change: 'Wriggly goat!', fail: 'stars', win: 'Minty fresh!', lose: 'Goat breath!' },
  ham: { title: 'Ham Guard', verb: 'BONK!', line: 'the mice', twistLine: 'only the mice', change: 'Spare the kitten!', fail: 'stars', win: 'Ham saved!', lose: 'Just the bone!' },
  sprout: { title: 'Sprout Tennis', verb: 'WHACK!', line: 'the sprouts back', change: 'High throws!', fail: 'stars', win: 'Game, set, sprout!', lose: 'Eat your greens!' },
  hockey: { title: 'Gingerbread Hockey', verb: 'SHOOT!', line: 'swipe to score', change: 'Bigger goalie!', fail: 'snow', win: 'What a shot!', lose: 'Iced out!' },
  candy: { title: 'Candy Cruncher', verb: 'EAT!', line: 'tap tap tap', change: 'Bigger box!', fail: 'ribbon', win: 'Sugar rush!', lose: 'Tummy ache!' },
  traffic: { title: 'Christmas Traffic', verb: 'DODGE!', line: 'the traffic', change: 'Fast and icy!', fail: 'snow', win: 'Home for Christmas!', lose: 'Honk honk!' },
  railway: { title: "Tuomo Tonttu's Railway", verb: 'REPAIR!', line: "Tuomo Tonttu's railway", change: 'More switches!', fail: 'snow', win: 'All aboard!', lose: 'Off the rails!' },
  porridge: { title: "Elina-muori's Porridge", verb: 'ADD MILK!', line: 'for Elina-muori', change: 'The pot moves!', fail: 'snow', win: 'Creamy!', lose: 'Spilled milk!' },
  swap: { title: 'Present Shuffle', verb: 'FOLLOW!', line: 'the star', change: 'One more present!', fail: 'soot', win: 'Eagle eyes!', lose: 'Just coal!' },
  pekoni: { title: 'Catch Pekoni', verb: 'CHASE!', line: 'Pekoni the ham', twistLine: 'only the ham', change: 'Sneaky swedes!', fail: 'stars', win: 'Dinner is saved!', lose: 'Ham on the run!' },
  wine: { title: 'Steady Pour', verb: 'POUR!', line: 'a full cup', twistLine: 'to the line', change: 'Mind the line!', back: 'Fill it up!', fail: 'stars', win: 'Cheers!', lose: 'Party foul!' },
  saw: { title: 'Timber!', verb: 'SAW!', line: 'stop in time', change: 'More trees!', fail: 'stars', win: 'Clean cut!', lose: 'Flattened!' },
  delivery: { title: 'Special Delivery', verb: 'DROP!', line: 'presents or twigs', change: 'Faster and faster!', fail: 'snow', win: 'Special delivery!', lose: 'Return to sender!' },
  photo: { title: 'Family Photo', verb: 'SNAP!', line: 'when everyone smiles', change: 'Mind the cat!', fail: 'stars', win: 'Say cheese!', lose: 'Who blinked?' },
  nose: { title: "Santa's Runny Nose", verb: 'SNIFF!', line: 'catch the almond', change: 'Two Santas!', fail: 'snow', win: 'Lucky almond!', lose: 'Extra topping!' },
  mug: { title: 'Glögi Slide', verb: 'SLIDE!', line: 'to the elf', change: 'Moving elf!', fail: 'stars', win: 'Kippis!', lose: 'Still thirsty!' },
  tug: { title: 'Tug of War', verb: 'PULL!', line: 'tap tap tap', twistLine: 'stop on red', change: 'Stop on red!', back: 'No stops!', fail: 'snow', win: 'Heave-ho!', lose: 'Face first!', teams: true },
  curling: { title: 'Christmas Curling', verb: 'RUB!', line: 'stop on target', change: 'Slippery ice!', fail: 'snow', win: 'Bullseye ham!', lose: 'Off target!', teams: true },
  fight: { title: 'Snowball Fight', verb: 'THROW!', line: 'at other teams', twistLine: 'not at friends', change: 'Spare your friends!', fail: 'snow', win: 'Snow champions!', lose: 'Snowed under!', teams: true },
  shovel: { title: 'Not My Snow', verb: 'SWIPE!', line: 'at a team', change: 'Mind the umbrellas!', back: 'No umbrellas!', fail: 'snow', win: 'Cleanest yard!', lose: 'Snowed in!', teams: true },
  flight: { title: "Kuura's Night Flight", verb: 'DODGE!', line: 'the missiles', change: 'They follow you!', fail: 'soot', win: 'Clear skies!', lose: 'Singed beard!' },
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
  const quality = () => clamp((got - (lumps * SCORING.drop.coal) / 100) / total);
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
    q = off < SCORING.roof.perfectWithin ? 1 : clamp(1 - off / SCORING.roof.zeroAt, SCORING.roof.atLeast / 100);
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
export const NAMES = ['Iiro', 'Aura', 'Pessi', 'Tove', 'Eino', 'Atte', 'Alma', 'Iisa', 'Tuomo', 'Janika', 'Markus', 'Elina', 'Hakki', 'Jari', 'Viola', 'Rolf', 'Rune', 'Leena', 'Ilmari', 'Veera'];
function list(env, r) {
  const names = shuffle(NAMES, r).slice(0, 10);
  const nice = shuffle([1, 1, 1, 1, 1, 0, 0, 0, 0, 0], r);
  const cards = names.map((name, i) => ({ name, nice: Boolean(nice[i]), x: 18 + (i % 2) * 166, y: 62 + Math.floor(i / 2) * 86, state: null }));
  const want = (c) => c.nice !== env.twist;
  let hits = 0;
  let misses = 0;
  const quality = () => clamp(hits / 5 - (misses * SCORING.list.wrongTap) / 100);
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
  const quality = () => clamp((fixed - (wrong * SCORING.lights.wrongTap) / 100) / broken);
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
  const quality = () => clamp(lit / n - (wrong * SCORING.candles.wrongTap) / 100);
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
  const quality = () => clamp(done / n - (wrong * SCORING.wrap.wrongSwipe) / 100);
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
        q = !touched ? 0 : off < SCORING.chute.perfectWithin ? 1 : clamp(1 - off / SCORING.chute.zeroAt, SCORING.chute.atLeast / 100);
        if (q < 0.5) env.oops();
        env.finish();
      }
      if (landed === null && touched) env.progress(clamp(1 - Math.abs(x - target) / SCORING.chute.zeroAt) * clamp(t / land) * 0.9);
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
  const quality = () => clamp(Object.keys(basket).length / n - (wrong * SCORING.shop.overBudget) / 100);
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
  const PULL = 8; // holding a side must beat gravity (3.4 x lean), or a leaning rider can't be saved
  const DRAG = 0.985; // calms the swing, so slow reactions can keep up
  const bucks = [];
  for (let t = 900; t < env.duration; t += 600 + r() * 500) bucks.push([t, (r() < 0.5 ? -1 : 1) * (env.twist ? 1.3 : 0.8)]);
  let lean = (r() < 0.5 ? -1 : 1) * (0.22 + r() * 0.06);
  let spin = lean;
  let at = 0;
  let next = 0;
  let fell = null;
  let touched = false;
  // Everything held down now, as [finger or key, side]. The newest one steers, so two thumbs can take turns.
  let holds = [];
  const release = (id) => { holds = holds.filter(([k]) => k !== id); };
  const hold = (id, d) => { release(id); holds.push([id, d]); touched = true; env.sfx('swish'); };
  const side = (x) => (x < W / 2 ? -1 : 1);
  const steer = () => holds.at(-1)?.[1] ?? 0;
  // Every moment in the saddle gives a part of its points for staying on and the rest for sitting upright.
  const STAY = SCORING.deer.stayingOn / 100;
  const upright = () => clamp(1 - (Math.abs(lean) - 0.08) / 0.6);
  const steps = Math.floor((env.duration - 10 - FREE) / 5);
  let earned = 0;
  const quality = () => (touched ? clamp(earned / steps) : 0);
  return {
    quality,
    down: (x, y, id) => hold(id, side(x)),
    move: (x, y, id) => { const h = holds.find(([k]) => k === id); if (h) h[1] = side(x); },
    up: release,
    key: (d) => { if (d === 'left' || d === 'right') hold(d, d === 'left' ? -1 : 1); },
    keyUp: release,
    update(t) {
      for (; at + 5 <= t && fell === null; at += 5) {
        if (next < bucks.length && at >= bucks[next][0]) {
          // Never help an untouched rider back up.
          spin += touched ? bucks[next][1] : Math.sign(lean) * Math.abs(bucks[next][1]);
          next++;
        }
        spin = (spin + (lean * 3.4 + steer() * PULL) * 0.005) * DRAG;
        lean += spin * 0.005;
        if (Math.abs(lean) > 1.05) { fell = at; env.oops(); env.finish(); } else if (at >= FREE) earned += STAY + (1 - STAY) * upright();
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
      // Balance gauge: the closer the dot is to the gold middle, the more points.
      const dial = (a) => [W / 2 + Math.sin(a * 1.15) * 165, 350 - Math.cos(a * 1.15) * 165];
      const arc = (to) => Array.from({ length: 21 }, (_, i) => dial(-to + (i * to) / 10));
      line(g, arc(0.7), 'rgba(255,255,255,.28)', 10);
      line(g, arc(0.18), '#ffd84f', 10);
      circle(g, ...dial(clamp(lean, -0.7, 0.7)), 11, '#fff');
      const hot = Math.abs(lean) > 0.25;
      for (const d of [-1, 1]) {
        const on = hot && Math.sign(lean) === -d; // light up the side to hold
        if (steer() === d) circle(g, W / 2 + d * 130, 478, 33, '#fff');
        circle(g, W / 2 + d * 130, 478, 27, on ? '#ffd84f' : steer() === d ? '#5d6aa8' : 'rgba(27,33,69,.28)');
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
  const quality = () => clamp(hits / need - (misses * SCORING.snowball.miss) / 100);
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
  return clamp(1 - (Math.max(away(a, b), away(b, a)) - SCORING.draw.perfectWithin) / (SCORING.draw.zeroAt - SCORING.draw.perfectWithin));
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

// ---------- challenges added in 0.3.0 ----------
/** How far the point (x, y) is from the line between a and b. */
function away(x, y, [ax, ay], [bx, by]) {
  const len = (bx - ax) ** 2 + (by - ay) ** 2;
  const p = len ? clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len) : 0;
  return dist(x, y, ax + (bx - ax) * p, ay + (by - ay) * p);
}

function brush(env, r) {
  const HARD = 110; // how much rubbing one stain needs
  const teeth = Array.from({ length: 8 }, (_, i) => ({ x: 62 + (i % 4) * 60, y: i < 4 ? 262 : 336 }));
  const stains = teeth.flatMap((k, tooth) => [-15, 15].map((dx) => ({
    tooth, x: k.x + 28 + dx + (r() - 0.5) * 8, y: k.y + 34 + (r() - 0.5) * 34, size: 11 + r() * 5, left: HARD,
  })));
  const sway = (t) => (env.twist ? Math.sin((t / 520) * env.speed) * 34 : 0);
  const shiny = {};
  let from = null;
  let tip = [262, 440];
  let foam = [];
  const quality = () => clamp(1 - stains.reduce((s, k) => s + k.left, 0) / (stains.length * HARD));
  return {
    quality,
    down: (x, y) => { from = tip = [x, y]; },
    move(x, y) {
      if (!from) return;
      const t = env.time();
      const dx = sway(t);
      const rub = Math.min(70, dist(x, y, ...from));
      let hit = false;
      for (const k of stains) {
        if (!k.left || away(k.x + dx, k.y, from, [x, y]) > 30) continue;
        k.left = Math.max(0, k.left - rub);
        hit = true;
        if (stains.every((q) => q.tooth !== k.tooth || !q.left) && shiny[k.tooth] === undefined) { shiny[k.tooth] = t; env.good(); }
      }
      if (hit) foam = [...foam.slice(-26), { x: x - dx, y, at: t }];
      from = tip = [x, y];
      env.progress(quality());
      if (stains.every((k) => !k.left)) env.finish();
    },
    up: () => { from = null; },
    draw(g, t) {
      room(g, '#35627d', '#6b4630');
      const wild = env.twist ? 1 : 0.35;
      g.save();
      g.translate(sway(t), 0);
      // The Yule goat: straw coloured, curly horns, very surprised.
      for (const d of [-1, 1]) {
        line(g, [[W / 2 + d * 62, 96], [W / 2 + d * 104, 48], [W / 2 + d * 150, 62], [W / 2 + d * 154, 104], [W / 2 + d * 128, 112]], '#8a5a3c', 22);
        line(g, [[W / 2 + d * 66, 90], [W / 2 + d * 106, 46]], '#a8754f', 9);
        poly(g, [[W / 2 + d * 108, 140], [W / 2 + d * 176, 132 + Math.sin(t / 110) * 14 * wild], [W / 2 + d * 114, 184]], '#d9a94e');
      }
      box(g, 46, 76, W - 92, 374, 116, '#efc468');
      for (let i = 0; i < 7; i++) line(g, [[W / 2 - 45 + i * 15, 84], [W / 2 - 54 + i * 18, 116 + (i % 2) * 10]], '#d9a94e', 7);
      for (const d of [-1, 1]) {
        const x = W / 2 + d * 50;
        circle(g, x, 160, 27, '#fff');
        const look = [clamp((tip[0] - x) / 14, -11, 11), clamp((tip[1] - 160) / 22, -9, 11)];
        box(g, x + look[0] - 11, 160 + look[1] - 5, 22, 10, 4, INK); // goats have flat pupils
        line(g, [[x - 24, 124 - d * 4], [x + 24, 124 + d * 4]], '#a8754f', 8);
      }
      circle(g, W / 2 - 13, 216, 5, '#a8754f');
      circle(g, W / 2 + 13, 216, 5, '#a8754f');
      box(g, 46, 240, W - 92, 186, 52, '#d8606e');
      box(g, 54, 250, W - 108, 166, 44, '#5c1f35');
      teeth.forEach((k, i) => {
        box(g, k.x, k.y, 56, 70, 13, shiny[i] === undefined ? '#f3e6b8' : '#fff');
        const age = t - shiny[i];
        if (age < 900) star(g, k.x + 42, k.y + 16, 15 * Math.sin((age / 900) * Math.PI), '#8fd6ff');
      });
      for (const k of stains) {
        if (!k.left) continue;
        g.globalAlpha = 0.35 + 0.65 * (k.left / HARD);
        circle(g, k.x, k.y, k.size, '#8a5228');
        circle(g, k.x + 5, k.y + 6, k.size * 0.6, '#8a5228');
        circle(g, k.x - 3, k.y - 3, 3, '#e4504a');
        g.globalAlpha = 1;
      }
      for (const f of foam) {
        const age = t - f.at;
        if (age < 700) circle(g, f.x + Math.sin(f.at) * 16, f.y + Math.cos(f.at * 2) * 12, 9 * (1 - age / 700), 'rgba(255,255,255,.85)');
      }
      line(g, [[W / 2 - 20, 446], [W / 2, 482], [W / 2 + 20, 446]], '#d9a94e', 20);
      g.restore();
      const [x, y] = tip;
      line(g, [[x + 26, y + 22], [x + 130, y + 118]], env.color, 17);
      g.save();
      g.translate(x, y);
      g.rotate(0.75);
      for (let i = 0; i < 6; i++) box(g, -32 + i * 11, -17, 8, 20, 3, i % 2 ? '#8fd6ff' : '#fff');
      box(g, -36, 0, 74, 15, 7, env.color);
      g.restore();
    },
  };
}

function mouse(g, x, y, d, t, dizzy = false) {
  g.save();
  g.translate(x, y);
  g.scale(d, 1);
  line(g, [[-20, 8], [-34, 4 + Math.sin(t / 60) * 6], [-46, 10]], '#e9a0ab', 4);
  g.beginPath();
  g.ellipse(0, 4, 25, 16, 0, 0, Math.PI * 2);
  g.fillStyle = '#9aa0b8';
  g.fill();
  circle(g, 10, -11, 10, '#9aa0b8');
  circle(g, 10, -11, 6, '#e9a0ab');
  circle(g, 27, 5, 4, '#e9a0ab');
  // a tiny robber mask
  box(g, 9, -5, 15, 8, 4, INK);
  if (dizzy) { line(g, [[13, -4], [19, 2]], '#fff', 2); line(g, [[19, -4], [13, 2]], '#fff', 2); } else circle(g, 18, -1, 2.4, '#fff');
  if (!dizzy) for (const k of [-10, 6]) circle(g, k + Math.sin(t / 45 + k) * 5, 19, 5, '#e9a0ab');
  g.restore();
}
function kitten(g, x, y, d, t) {
  g.save();
  g.translate(x, y);
  g.scale(d, 1);
  line(g, [[-20, 6], [-36, -6], [-32, -22 + Math.sin(t / 110) * 5]], '#f0953c', 8);
  g.beginPath();
  g.ellipse(-3, 6, 25, 15, 0, 0, Math.PI * 2);
  g.fillStyle = '#f0953c';
  g.fill();
  for (const k of [-14, 6]) line(g, [[k, 16], [k + Math.sin(t / 60 + k) * 5, 24]], '#f0953c', 8);
  poly(g, [[4, -8], [5, -28], [17, -17]], '#f0953c');
  poly(g, [[32, -8], [32, -28], [20, -17]], '#f0953c');
  circle(g, 18, -6, 17, '#f0953c');
  circle(g, 12, -8, 4, INK);
  circle(g, 25, -8, 4, INK);
  circle(g, 13, -9, 1.5, '#fff');
  circle(g, 26, -9, 1.5, '#fff');
  poly(g, [[15, -1], [22, -1], [18.5, 3]], '#e4504a');
  poly(g, [[7, -21], [30, -21], [13, -42]], '#37a878');
  line(g, [[8, -21], [29, -21]], '#fff', 6);
  circle(g, 13, -42, 5, '#fff');
  g.restore();
}
/** The Christmas ham, about 150 wide. */
function roast(g) {
  line(g, [[52, -4], [76, -14]], CREAM, 13);
  circle(g, 80, -22, 8, CREAM);
  circle(g, 84, -10, 8, CREAM);
  g.beginPath();
  g.ellipse(0, 0, 62, 43, 0, 0, Math.PI * 2);
  g.fillStyle = '#c76a3f';
  g.fill();
  for (let i = -2; i <= 2; i++) { line(g, [[i * 20 - 12, -24], [i * 20 + 12, 24]], '#a24f2c', 3); circle(g, i * 20, i % 2 ? 12 : -10, 3.5, INK); }
  g.beginPath();
  g.ellipse(-45, 4, 19, 29, 0, 0, Math.PI * 2);
  g.fillStyle = '#f2a3a0';
  g.fill();
  circle(g, -46, 4, 7, CREAM);
}
function ham(env, r) {
  const n = 11;
  const run = 2300 / env.speed;
  const HAM = [W / 2, 268];
  const last = env.duration - run - 250;
  const QUICK = SCORING.ham.quickBefore / 100; // bonked before this much of the way to the ham: full points
  const cats = env.twist ? shuffle([1, 1, 1, 0, 0, 0, 0, 0, 0, 0], r) : [];
  const guests = Array.from({ length: n }, (_, i) => {
    const a = r() * Math.PI * 2;
    return { cat: Boolean(cats[i - 1]), at: 250 + ((last - 250) * i) / (n - 1), a, wob: r() * 6, state: null, end: 0 };
  });
  const total = guests.filter((k) => !k.cat).length;
  const place = (k, t) => {
    const p = clamp((t - k.at) / run);
    const far = 1 - p * 0.78;
    const side = Math.sin(p * 9 + k.wob) * 16;
    return [HAM[0] + Math.cos(k.a) * 215 * far - Math.sin(k.a) * side, HAM[1] + Math.sin(k.a) * 245 * far + Math.cos(k.a) * side];
  };
  let points = 0;
  let wrong = 0;
  let bites = 0;
  let spoon = { at: -9999, x: 0, y: 0 };
  const quality = () => clamp((points - (wrong * SCORING.ham.kitten) / 100) / total);
  return {
    quality,
    down(x, y) {
      const t = env.time();
      spoon = { at: t, x, y };
      const k = guests.filter((q) => !q.state && t >= q.at).map((q) => [dist(x, y, ...place(q, t)), q]).sort((a, b) => a[0] - b[0])[0];
      if (!k || k[0] > 42) return env.sfx('swish');
      k[1].state = 'bonk';
      k[1].end = t;
      if (k[1].cat) { wrong++; env.oops(); } else {
        // The closer the mouse got, the fewer points: down to `lateMouse` right next to the ham.
        const p = (t - k[1].at) / run;
        k[1].quick = p <= QUICK;
        points += 1 - (1 - SCORING.ham.lateMouse / 100) * clamp((p - QUICK) / (1 - QUICK));
        env.good();
      }
      env.progress(quality());
    },
    update(t) {
      for (const k of guests) {
        if (k.state || t < k.at + run) continue;
        k.state = 'ate';
        k.end = k.at + run;
        if (!k.cat) { bites++; env.oops(); }
      }
      if (guests.every((k) => k.state)) env.finish();
    },
    draw(g, t) {
      g.fillStyle = '#a03c46';
      g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.09)';
      for (let i = 0; i < 6; i++) { g.fillRect(i * 64, 0, 32, H); g.fillRect(0, i * 96, W, 48); }
      // the ham, which gets smaller with every theft
      const [hx, hy] = HAM;
      const s = 1 - bites * 0.06;
      g.beginPath();
      g.ellipse(hx, hy + 12, 88, 56, 0, 0, Math.PI * 2);
      g.fillStyle = '#e9edf7';
      g.fill();
      big(g, hx, hy, s, () => roast(g));
      for (const k of guests) {
        if (t < k.at) continue;
        const age = t - k.end;
        const d = Math.cos(k.a) > 0 ? -1 : 1;
        if (!k.state) {
          const [x, y] = place(k, t);
          if (k.cat) kitten(g, x, y, d, t);
          else mouse(g, x, y, d, t);
        } else if (k.state === 'bonk' && age < 520) {
          const [x, y] = place(k, k.end);
          if (k.cat) { kitten(g, x, y, d, t); text(g, 'MEOW!', x, y - 58, 26, '#ffd84f', { outline: INK }); continue; }
          g.save();
          g.translate(x, y - age * 0.12);
          g.scale(1 + 0.3 * Math.sin(age / 50), 0.6);
          mouse(g, 0, 0, d, t, true);
          g.restore();
          if (k.quick) text(g, 'QUICK!', clamp(x, 50, W - 50), Math.max(24, y - 62), 24, '#ffd84f', { outline: INK });
          for (let i = 0; i < 3; i++) star(g, x + Math.cos(age / 90 + i * 2.1) * 30, y - 32 + Math.sin(age / 90 + i * 2.1) * 9, 8, '#ffd84f');
        } else if (k.state === 'ate') {
          if (k.cat) { if (age < 700) kitten(g, ...place(k, k.end), d, t); continue; }
          if (age > 900) continue;
          const [x, y] = place(k, k.end - age * 2.6); // runs off with a slice
          mouse(g, x, y, -d, t);
          circle(g, x - d * 24, y - 6, 12, '#f2a3a0');
          circle(g, x - d * 24, y - 6, 4, CREAM);
        }
      }
      const age = t - spoon.at;
      if (age < 220) {
        g.save();
        g.translate(spoon.x + 62, spoon.y + 62);
        g.rotate(-Math.PI / 4 + 0.7 * clamp((age - 90) / 130));
        line(g, [[0, 0], [0, -66]], '#d9a566', 11);
        g.beginPath();
        g.ellipse(0, -87, 20, 27, 0, 0, Math.PI * 2);
        g.fillStyle = '#d9a566';
        g.fill();
        g.restore();
      }
    },
  };
}

function sproutPic(g, x, y, s, turn = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  circle(g, 0, 0, s, '#5fae4e');
  g.beginPath();
  g.arc(-s * 0.5, 0, s * 0.8, -1, 1);
  g.moveTo(s * 0.9, -s * 0.2);
  g.arc(s * 0.6, 0, s * 0.8, 2.1, 4.1);
  g.strokeStyle = '#3c7f36';
  g.lineWidth = s * 0.16;
  g.stroke();
  box(g, -s * 0.25, s * 0.75, s * 0.5, s * 0.4, 2, '#dfe8b5');
  g.restore();
}
function sprout(env, r) {
  const n = 6;
  const PAN = [W / 2 + 62, 372];
  const PERFECT = SCORING.sprout.perfectWithin; // this many ms early or late still counts as perfect
  const gap = (env.duration - 500 - 1500) / (n - 1);
  // In the trickier version some sprouts are thrown in a slow, high arc.
  const lobs = env.twist ? shuffle([1, 1, 1, 0, 0, 0], r) : [];
  const balls = Array.from({ length: n }, (_, i) => ({
    at: 1500 + i * gap + (i ? (r() - 0.5) * 160 : 0), fly: (lobs[i] ? 1250 : 760) / (0.75 + env.speed * 0.25), high: lobs[i] ? 210 : 40, state: null, end: 0, q: 0,
  }));
  let swing = -9999;
  let miss = { at: -9999, label: '' };
  const quality = () => clamp(balls.reduce((s, b) => s + b.q, 0) / n);
  const hit = () => {
    const t = env.time();
    if (t - swing < 240) return;
    swing = t;
    const b = balls.find((k) => !k.state && Math.abs(k.at - t) < 330);
    if (!b) {
      if (balls.some((k) => k.state === 'splat' && t - k.end < 330)) miss = { at: t, label: 'too late!' };
      return env.sfx('swish');
    }
    const off = Math.abs(b.at - t);
    if (off > 170) { b.state = 'whiff'; miss = { at: t, label: 'too soon!' }; env.sfx('swish'); return; }
    b.state = 'hit';
    b.end = t;
    // Full points on time, then fewer the further off: down to `atLeast` for a sprout that is only just hit.
    b.q = off <= PERFECT ? 1 : 1 - ((1 - SCORING.sprout.atLeast / 100) * (off - PERFECT)) / (170 - PERFECT);
    b.side = b.q === 1 ? 0 : Math.sign(t - b.at); // early hits fly off to the left, late ones to the right
    env.good();
    env.progress(quality());
  };
  return {
    quality,
    down: hit,
    key: hit,
    update(t) {
      for (const b of balls) if ((!b.state || b.state === 'whiff') && t > b.at + 175) { b.state = 'splat'; b.end = t; env.oops(); }
      const end = balls[n - 1];
      if (end.state && end.state !== 'whiff' && t > end.end + 280) env.finish();
    },
    draw(g, t) {
      room(g, '#3c6b52', '#6b4630');
      const next = balls.find((b) => !b.state && t > b.at - b.fly - 200);
      const bonked = balls.findLast((b) => b.q === 1 && t - b.end > 330 && t - b.end < 900);
      const throwing = next && t < next.at - next.fly + 150;
      santa(g, W / 2 - 40, 128 + (throwing ? -12 : 0) + (bonked ? Math.sin(t / 25) * 3 : 0), 1.15);
      if (bonked) for (let i = 0; i < 3; i++) star(g, W / 2 - 40 + Math.cos(t / 130 + i * 2.1) * 42, 56 + Math.sin(t / 130 + i * 2.1) * 10, 9, '#ffd84f');
      // the dinner table between the two
      poly(g, [[56, 200], [W - 56, 200], [W + 10, 296], [-10, 296]], '#e9edf7');
      poly(g, [[-10, 296], [W + 10, 296], [W + 10, 322], [-10, 322]], '#c3cbe0');
      circle(g, 250, 226, 22, '#fff');
      for (const [x, y] of [[240, 220], [257, 218], [249, 209]]) sproutPic(g, x, y, 10);
      box(g, 92, 214, 13, 30, 4, '#e4504a');
      poly(g, [[98, 190], [105, 206], [98, 212], [92, 206]], '#ffae2e');
      const hurt = balls.findLast((b) => b.state === 'splat' && t - b.end < 420);
      const ex = 118;
      elf(g, ex, 418, 1.05, { color: env.color, mood: hurt ? 'sad' : 'happy', t: 0 });
      if (hurt) {
        sproutPic(g, ex, 408, 25);
        for (let i = 0; i < 7; i++) circle(g, ex + Math.cos(i * 0.9) * (24 + (t - hurt.end) / 9), 408 + Math.sin(i * 0.9) * (24 + (t - hurt.end) / 9), 5, '#8fce74');
      }
      // the frying pan
      const s = clamp((t - swing) / 190);
      g.save();
      g.translate(ex + 50, 402);
      g.rotate(s < 1 ? -Math.sin(s * Math.PI) * 0.75 : 0);
      g.translate(-ex - 50, -402);
      line(g, [[ex + 46, 404], [PAN[0] - 6, PAN[1] + 14]], '#8a5a3c', 13);
      circle(g, PAN[0] + 14, PAN[1], 39, '#23252f');
      circle(g, PAN[0] + 14, PAN[1], 31, '#434857');
      g.restore();
      const tx = PAN[0] + 14;
      for (const b of balls) {
        if (b.state === 'hit') {
          const p = (t - b.end) / 330;
          const goal = W / 2 - 40 + (b.side ? b.side * (70 + (1 - b.q) * 80) : 0); // only a perfect hit bonks Santa
          if (p < 1) sproutPic(g, tx + (goal - tx) * p, PAN[1] + (105 - PAN[1]) * p, 22 - 9 * p, p * 9);
          if (p < 1.6) text(g, b.q === 1 ? 'PERFECT!' : b.side < 0 ? 'early' : 'late', b.q === 1 ? tx - 14 : tx + 6, PAN[1] - 66 - p * 16, b.q === 1 ? 32 : 24, b.q === 1 ? '#ffd84f' : CREAM, { outline: INK });
          continue;
        }
        const p = (t - b.at + b.fly) / b.fly;
        if (p < 0 || b.state === 'splat') continue;
        const q = Math.min(p, 1.12);
        // a ring closes in on the pan: swing when it gets there
        if (!b.state) { g.beginPath(); g.arc(tx, PAN[1], 40 + Math.max(0, 1 - p) * 75, 0, Math.PI * 2); g.strokeStyle = Math.abs(b.at - t) <= PERFECT ? '#fff' : '#ffd84f'; g.lineWidth = 6; g.stroke(); }
        sproutPic(g, W / 2 + 14 + (tx - W / 2 - 14) * q, 105 + (PAN[1] - 105) * q - Math.sin(Math.min(1, q) * Math.PI) * b.high, 12 + 11 * q, p * 7);
      }
      if (t - miss.at < 420) text(g, miss.label, tx, PAN[1] - 78, 24, '#ffb3ab', { outline: INK });
      balls.forEach((b, i) => { circle(g, W / 2 - 75 + i * 30, 26, 11, 'rgba(255,255,255,.2)'); if (b.q === 1) star(g, W / 2 - 75 + i * 30, 26, 12, '#ffd84f'); else if (b.state === 'hit' || b.state === 'splat') mark(g, b.state === 'hit', W / 2 - 75 + i * 30, 26, 11); });
    },
  };
}

function hockey(env, r) {
  const need = 4;
  const START = [W / 2, 424];
  const GOAL = 128; // the goal line
  const POST = 100; // half of the goal
  const HALF = env.twist ? 44 : 38; // half of the goalie
  const FLIGHT = 400;
  const a = r() * 6;
  const goalie = (t) => W / 2 + Math.sin(a + (t / (env.twist ? 360 : 560)) * env.speed) * 52;
  const shots = [];
  let puck = null;
  let from = null;
  let tip = null;
  let goals = 0;
  let misses = 0;
  const quality = () => clamp(goals / need - (misses * SCORING.hockey.miss) / 100);
  const shoot = (x) => {
    if (puck || goals === need) return;
    puck = { x: clamp(x, -40, W + 40), at: env.time() };
    env.sfx('swish');
  };
  const swipe = (min) => {
    if (!from || !tip) return;
    const dx = tip[0] - from[0];
    const dy = from[1] - tip[1];
    if (dy < 20 || Math.hypot(dx, dy) < min) return;
    from = null;
    shoot(START[0] + (dx / dy) * (START[1] - GOAL));
  };
  const settle = (t) => {
    if (!puck || t < puck.at + FLIGHT) return;
    const at = puck.at + FLIGHT;
    const gx = goalie(at);
    const result = Math.abs(puck.x - W / 2) > POST - 8 ? 'wide' : Math.abs(puck.x - gx) < HALF ? 'saved' : 'goal';
    shots.push({ x: puck.x, at, result });
    puck = null;
    if (result === 'goal') { goals++; env.good(); } else { misses++; env.oops(); }
    env.progress(quality());
    if (goals === need) env.finish();
  };
  const biscuit = (g, x, y, s, turn) => {
    g.save();
    g.translate(x, y);
    g.scale(1, 0.72);
    circle(g, 0, 5, s, '#7a4a26');
    circle(g, 0, 0, s, '#c4803f');
    g.rotate(turn);
    ornament(g, 'snow', 0, 0, s * 0.62);
    g.restore();
  };
  return {
    quality,
    down: (x, y) => { from = tip = [x, y]; },
    move(x, y) { if (from) { tip = [x, y]; swipe(95); } }, // a long swipe shoots at once, a short one when the finger lifts
    up() { swipe(28); from = null; },
    key: (d) => { if (d === 'left' || d === 'right') shoot(W / 2 + (d === 'left' ? -78 : 78)); else if (d !== 'down') shoot(W / 2); },
    update: settle,
    draw(g, t) {
      g.fillStyle = '#d6ebf9';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#2b3a72';
      g.fillRect(0, 0, W, 78);
      for (let i = 0; i < 11; i++) { // a cheering crowd in pointy hats
        const y = 56 - Math.abs(Math.sin(t / 170 + i)) * 10;
        circle(g, 12 + i * 34, y, 13, '#f7cda8');
        poly(g, [[-2 + i * 34, y - 5], [26 + i * 34, y - 5], [16 + i * 34, y - 30]], COLORS[i % 6]);
      }
      box(g, -10, 68, W + 20, 20, 0, '#fff');
      box(g, -10, 84, W + 20, 6, 0, '#e4504a');
      for (let i = 0; i < 6; i++) line(g, [[20 + i * 60, 210 + (i * 71) % 240], [62 + i * 56, 196 + (i * 71) % 240]], 'rgba(255,255,255,.75)', 3);
      line(g, [[0, 300], [W, 300]], '#e4504a', 6);
      g.beginPath();
      g.ellipse(W / 2, GOAL + 14, 118, 42, 0, 0, Math.PI);
      g.fillStyle = 'rgba(74,147,224,.35)';
      g.fill();
      // the goal
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.fillRect(W / 2 - POST, 58, POST * 2, GOAL - 44);
      for (let i = 1; i < 12; i++) line(g, [[W / 2 - POST + i * 16.7, 60], [W / 2 - POST + i * 16.7, GOAL + 12]], 'rgba(90,110,150,.35)', 1.5);
      for (let i = 1; i < 5; i++) line(g, [[W / 2 - POST, 58 + i * 17], [W / 2 + POST, 58 + i * 17]], 'rgba(90,110,150,.35)', 1.5);
      line(g, [[W / 2 - POST, GOAL + 14], [W / 2 - POST, 56], [W / 2 + POST, 56], [W / 2 + POST, GOAL + 14]], '#d8433d', 9);
      const last = shots[shots.length - 1];
      const age = last ? t - last.at : 9999;
      if (last?.result === 'goal' && age < 500) biscuit(g, last.x, GOAL - 26, 14, 0);
      // the snowman goalie
      const x = goalie(t);
      const w = HALF / 38;
      const cross = last && last.result === 'goal' && age < 500;
      line(g, [[x - 22, GOAL - 18], [x - HALF, GOAL - 26]], '#8a5a3c', 6);
      line(g, [[x + 22, GOAL - 18], [x + HALF, GOAL - 26]], '#8a5a3c', 6);
      circle(g, x, GOAL - 6, 30 * w, '#aebfdc');
      circle(g, x, GOAL - 8, 28 * w, '#fff');
      circle(g, x, GOAL - 46 * w, 20, '#aebfdc');
      circle(g, x, GOAL - 47 * w, 18.5, '#fff');
      box(g, x - 17, GOAL - 66 * w - 6, 34, 13, 6, '#4a93e0');
      circle(g, x - 7, GOAL - 50 * w, 3, INK);
      circle(g, x + 7, GOAL - 50 * w, 3, INK);
      if (cross) { line(g, [[x - 12, GOAL - 58 * w], [x - 3, GOAL - 54 * w]], INK, 3); line(g, [[x + 12, GOAL - 58 * w], [x + 3, GOAL - 54 * w]], INK, 3); }
      poly(g, [[x - 3, GOAL - 47 * w], [x + 4, GOAL - 41 * w], [x + 17, GOAL - 38 * w]], '#f0953c');
      box(g, x - HALF, GOAL - 4, HALF - 5, 24, 6, '#a8683a');
      box(g, x + 5, GOAL - 4, HALF - 5, 24, 6, '#a8683a');
      if (last?.result !== 'goal' && age < 420) biscuit(g, last.x + (last.x - W / 2) * age * 0.004, GOAL + (last.result === 'saved' ? age * 0.35 : -age * 0.12), 18, age / 60);
      if (last && age < 650) text(g, last.result === 'goal' ? 'GOAL!' : last.result === 'saved' ? 'Saved!' : 'Wide!', W / 2, 228, last.result === 'goal' ? 58 : 38, last.result === 'goal' ? '#ffd84f' : '#fff', { outline: INK });
      elf(g, 92, 436, 0.85, { color: env.color, mood: 'happy', t: 0 });
      const p = puck ? clamp((t - puck.at) / FLIGHT) : 0;
      line(g, [[134, 418], [150 + (puck && p < 0.35 ? 24 : 0), 462], [176 + (puck && p < 0.35 ? 26 : 0), 462]], '#8a5a3c', 9);
      if (puck) biscuit(g, START[0] + (puck.x - START[0]) * p, START[1] + (GOAL - START[1]) * p, 28 - 11 * p, t / 60);
      else if (goals < need) {
        biscuit(g, ...START, 28, 0);
        if (!shots.length && !from) { // until the first shot
          const s = (t % 900) / 900;
          line(g, [[START[0], 380], [START[0], 330]], '#f0953c', 6);
          line(g, [[START[0] - 12, 344], [START[0], 330], [START[0] + 12, 344]], '#f0953c', 6);
          finger(g, START[0] + 4, START[1] - s * 90, true);
        }
      }
      for (let i = 0; i < need; i++) { circle(g, W / 2 - 45 + i * 30, 494, 11, 'rgba(27,33,69,.18)'); if (i < goals) mark(g, true, W / 2 - 45 + i * 30, 494, 11); }
    },
  };
}

/** One piece from the box of chocolates. */
function chocolate(g, kind, x, y, s) {
  if (kind === 0) {
    circle(g, x, y, s, '#5a2f1c');
    line(g, [[x - s * 0.5, y + s * 0.1], [x - s * 0.1, y - s * 0.4], [x + s * 0.5, y - s * 0.1]], '#fff4dd', s * 0.2);
  } else if (kind === 1) {
    box(g, x - s * 0.9, y - s * 0.9, s * 1.8, s * 1.8, s * 0.4, '#9a5a33');
    line(g, [[x - s * 0.5, y + s * 0.4], [x - s * 0.2, y - s * 0.4], [x + s * 0.1, y + s * 0.4], [x + s * 0.5, y - s * 0.4]], '#5a2f1c', s * 0.2);
  } else if (kind === 2) {
    circle(g, x, y, s, '#f6e3bd');
    star(g, x, y, s * 0.6, '#e4504a');
  } else {
    box(g, x - s * 0.9, y - s * 0.9, s * 1.8, s * 1.8, s * 0.7, '#ee86b0');
    circle(g, x, y, s * 0.4, '#5a2f1c');
  }
}

function candy(env) {
  const n = env.twist ? 34 : 26;
  const cols = 9;
  const top = 508 - Math.ceil(n / cols) * 32;
  const well = (i) => [W / 2 + ((i % cols) - (cols - 1) / 2) * 34, top + 9 + Math.floor(i / cols) * 32];
  let eaten = 0;
  let last = -9999;
  let crumbs = [];
  const bite = () => {
    const t = env.time();
    if (t - last < 60 || eaten === n) return; // nobody chews faster than this
    last = t;
    eaten++;
    crumbs = [...crumbs.slice(-20), ...[-1, 0, 1].map((k) => ({ at: t, vx: k * 0.11 + Math.sin(eaten * 5) * 0.06, dark: (eaten + k) % 2 }))];
    if (eaten % 4 === 0) env.good(); else env.sfx('swish');
    env.progress(eaten / n);
    if (eaten === n) env.finish();
  };
  return {
    quality: () => eaten / n,
    down: bite,
    key: bite,
    draw(g, t) {
      room(g, '#7a3158', '#5a2542');
      const q = eaten / n;
      const chew = clamp(1 - (t - last) / 130);
      const y = 208;
      const fat = 1 + q * 0.62; // the cheeks fill up
      circle(g, W / 2 - 104 - q * 20, y - 8, 21, '#eeb98f');
      circle(g, W / 2 + 104 + q * 20, y - 8, 21, '#eeb98f');
      circle(g, W / 2, y, 106, '#f7cda8');
      for (const d of [-1, 1]) {
        circle(g, W / 2 + d * (58 + q * 22), y + 42 + chew * 4, 50 * fat, '#f7cda8');
        circle(g, W / 2 + d * (76 + q * 34), y + 44 + chew * 4, 19 * fat, `rgba(238,120,110,${0.35 + q * 0.4})`);
      }
      const photo = bigFace(g, W / 2, y + 8, 100, t, q, chew); // the player's own face, if they added a photo
      bigHat(g, env.color, t);
      const wide = 21 + q * 8; // the eyes grow with the sugar
      if (!photo) for (const d of [-1, 1]) {
        circle(g, W / 2 + d * 38, y - 14, wide, '#fff');
        const shake = q > 0.5 ? Math.sin(t / 22 + d) * 4 * q : 0;
        circle(g, W / 2 + d * 38 + shake, y - 10, q > 0.7 ? 6 : 10, INK);
        circle(g, W / 2 + d * 38 + shake + 3, y - 13, 3, '#fff');
      }
      if (!photo) circle(g, W / 2, y + 18, 11, '#ee9d80');
      bigExtras(g, t, q);
      const my = y + 66;
      if (!photo) {
        box(g, W / 2 - 34, my - 11 - chew * 9, 68, 26 + chew * 20, 14, '#5c1f35');
        box(g, W / 2 - 13, my - 13 - chew * 9, 26, 17, 4, '#fff'); // one proud tooth
      }
      for (const c of crumbs) {
        const age = t - c.at;
        if (age < 600) circle(g, W / 2 + c.vx * age, my + 6 - age * 0.12 + age * age * 0.0006, 5, c.dark ? '#5a2f1c' : '#f6e3bd');
      }
      box(g, 14, top - 14, W - 28, 508 - top + 10, 12, '#b3303c');
      box(g, 20, top - 8, W - 40, 508 - top, 8, '#f3d9a4');
      for (let i = 0; i < n; i++) {
        const [x, wy] = well(i);
        circle(g, x, wy, 14, '#d8b274');
        if (i >= eaten) chocolate(g, i % 4, x, wy, 11);
      }
      const fly = (t - last) / 110; // the piece on its way from the box to the mouth
      if (eaten && fly < 1) {
        const [x, wy] = well(eaten - 1);
        chocolate(g, (eaten - 1) % 4, x + (W / 2 - x) * fly, wy + (my + 4 - wy) * fly, 11 + fly * 6);
      }
      if (!eaten) finger(g, 292, 420 + Math.abs(Math.sin(t / 110)) * 18, Math.sin(t / 55) > 0);
      else if (t - last < 110) text(g, ['CRUNCH', 'NOM', 'CHOMP'][eaten % 3], eaten % 2 ? 76 : 284, 338, 30, '#ffd84f', { outline: INK });
    },
  };
}

const LANES = [78, W / 2, W - 78];
function vehicle(g, kind, x, y, t) {
  if (kind === 'moose') {
    g.beginPath();
    g.ellipse(x, y, 24, 38, 0, 0, Math.PI * 2);
    g.fillStyle = '#7d4e2f';
    g.fill();
    for (const d of [-1, 1]) {
      line(g, [[x + d * 10, y + 26], [x + d * 28, y + 24], [x + d * 40, y + 10]], '#e8cfa4', 10);
      line(g, [[x + d * 28, y + 24], [x + d * 38, y + 36]], '#e8cfa4', 7);
    }
    g.beginPath();
    g.ellipse(x, y + 38, 15, 21, 0, 0, Math.PI * 2);
    g.fillStyle = '#936240';
    g.fill();
    for (const d of [-1, 1]) { circle(g, x + d * 8, y + 32, 5, '#fff'); circle(g, x + d * 8, y + 33, 2.5, INK); circle(g, x + d * 5, y + 51, 2.5, INK); }
    line(g, [[x - 14, y - 10], [x + 14, y - 10]], '#e4504a', 9);
    return;
  }
  const tractor = kind === 'tractor';
  for (const d of [-1, 1]) for (const k of [-26, 26]) box(g, x + d * 29 - 7, y + k - (tractor && k < 0 ? 18 : 12), 14, tractor && k < 0 ? 36 : 24, 5, '#15131c');
  if (tractor) {
    box(g, x - 16, y - 2, 32, 48, 7, '#f0953c');
    box(g, x - 26, y - 42, 52, 46, 9, '#e07b22');
    box(g, x - 19, y - 34, 38, 28, 6, '#bfe2f5');
    circle(g, x, y - 20, 9 + Math.sin(t / 60) * 3, '#ffd84f'); // warning light
    box(g, x - 36, y + 44, 72, 13, 4, '#8f98ad');
    return;
  }
  box(g, x - 27, y - 45, 54, 92, 15, '#4a93e0');
  box(g, x - 21, y + 12, 42, 18, 6, '#bfe2f5');
  circle(g, x - 17, y + 42, 6, '#fff2b0');
  circle(g, x + 17, y + 42, 6, '#fff2b0');
  // the tree on the roof, much too big for the car
  for (let i = 0; i < 3; i++) poly(g, [[x, y + 36 - i * 28], [x + 24 + i * 5, y - 4 - i * 26], [x - 24 - i * 5, y - 4 - i * 26]], ['#37a878', '#2c8a5e', '#26794f'][i]);
  line(g, [[x - 27, y - 14], [x + 27, y - 14]], '#ffd84f', 4);
}
function traffic(env, r) {
  const n = 7;
  const Y = 404;
  const view = (env.twist ? 900 : 1450) / env.speed; // how long before a crash the traffic can be seen: on ice only one wave at a time
  const first = 1500;
  const gap = (env.duration - 450 - first) / (n - 1);
  let free = 1; // the sleigh starts in the middle, so the first gap is somewhere else
  const waves = Array.from({ length: n }, (_, i) => {
    free = [0, 1, 2].filter((k) => k !== free)[Math.floor(r() * 2)];
    return { at: first + i * gap, free, kinds: [0, 1, 2].map(() => ['car', 'tractor', 'moose'][Math.floor(r() * 3)]), state: null, x: 0 };
  });
  let lane = 1;
  let x = LANES[1];
  let v = 0;
  let at = 0;
  let touched = false;
  let held = false;
  let cleared = 0;
  // On ice the sleigh reacts slower and slides past the lane before it settles.
  const [pull, grip] = env.twist ? [0.00026, 0.011] : [0.0009, 0.05];
  const steer = (px) => {
    touched = true;
    const to = clamp(Math.floor(px / (W / 3)), 0, 2);
    if (to !== lane) { lane = to; env.sfx('swish'); }
  };
  const quality = () => (touched ? cleared / n : 0);
  return {
    quality,
    down: (px) => { held = true; steer(px); },
    move: (px) => { if (held) steer(px); },
    up: () => { held = false; },
    key: (d) => { if (d === 'left' || d === 'right') steer(LANES[clamp(lane + (d === 'left' ? -1 : 1), 0, 2)]); },
    update(t) {
      for (; at + 5 <= t; at += 5) {
        v += ((LANES[lane] - x) * pull - v * grip) * 5;
        x = clamp(x + v * 5, 34, W - 34);
        for (const k of waves) {
          if (k.state || at < k.at) continue;
          const hit = [0, 1, 2].find((l) => l !== k.free && Math.abs(LANES[l] - x) < 50);
          k.state = hit === undefined ? 'ok' : 'crash';
          k.x = x;
          if (hit === undefined) { cleared++; if (touched) env.good(); } else env.oops();
        }
      }
      env.progress(quality());
      if (waves.every((k) => k.state) && t > waves[n - 1].at + 220) env.finish();
    },
    draw(g, t) {
      const speed = (Y + 70) / view;
      g.fillStyle = '#e8effc';
      g.fillRect(0, 0, W, H);
      g.fillStyle = env.twist ? '#9fc3dd' : '#5a6078';
      g.fillRect(24, 0, W - 48, H);
      if (env.twist) for (let i = 0; i < 9; i++) { const y = ((i * 97 + t * speed) % (H + 60)) - 30; line(g, [[50 + (i * 83) % 250, y], [82 + (i * 83) % 250, y - 26]], 'rgba(255,255,255,.7)', 4); }
      for (let i = 0; i < 7; i++) {
        const y = ((i * 90 + t * speed) % 630) - 60;
        for (const k of [1, 2]) box(g, 24 + ((W - 48) / 3) * k - 3, y, 6, 42, 3, 'rgba(255,255,255,.6)');
        poly(g, [[i % 2 ? 6 : W - 6, y - 4], [i % 2 ? 24 : W + 12, y + 36], [i % 2 ? -12 : W - 24, y + 36]], '#2c8a5e');
      }
      for (const k of waves) {
        const y = Y - (k.at - t) * speed;
        if (y < -80 || y > H + 80) continue;
        k.kinds.forEach((kind, l) => { if (l !== k.free) vehicle(g, kind, LANES[l], y, t); });
      }
      const crash = waves.findLast((k) => k.state === 'crash' && t - k.at < 420);
      const age = crash ? t - crash.at : 0;
      g.save();
      g.translate(x, Y);
      g.rotate(crash ? (age / 420) * Math.PI * 2 : clamp(v * 0.7, -0.6, 0.6));
      box(g, -27, -48, 7, 100, 4, '#f0b434');
      box(g, 20, -48, 7, 100, 4, '#f0b434');
      box(g, -21, -34, 42, 82, 13, '#e4504a');
      gift(g, -8, 32, 22, COLORS[2]);
      gift(g, 11, 28, 18, COLORS[1]);
      elf(g, 0, 2, 0.52, { color: env.color, mood: crash ? 'sad' : 'happy', t: 0 });
      g.restore();
      if (crash) text(g, 'HONK!', x, Y - 86 - age / 14, 38, '#ffd84f', { outline: INK });
      waves.forEach((k, i) => { circle(g, W / 2 - 90 + i * 30, 26, 11, 'rgba(27,33,69,.4)'); if (k.state) mark(g, k.state === 'ok', W / 2 - 90 + i * 30, 26, 11); });
    },
  };
}

// ---------- Tuomo Tonttu's Railway ----------
const CELL = 84;
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left
const cellAt = ([cx, cy]) => [12 + (cx + 0.5) * CELL, 76 + (cy + 0.5) * CELL];

/** A random closed loop of 12-14 cells on a 4 x 5 board: the outline of a blob grown one square at a time. */
function railLoop(r) {
  const outline = (blob) => {
    const next = new Map();
    for (const f of blob) {
      const x = f % 3;
      const y = Math.floor(f / 3);
      const sides = [[x, y - 1, x, y, x + 1, y], [x + 1, y, x + 1, y, x + 1, y + 1], [x, y + 1, x + 1, y + 1, x, y + 1], [x - 1, y, x, y + 1, x, y]];
      for (const [nx, ny, ax, ay, bx, by] of sides) {
        if (nx >= 0 && nx < 3 && blob.has(ny * 3 + nx)) continue;
        if (next.has(ay * 4 + ax)) return null; // the track would touch itself
        next.set(ay * 4 + ax, by * 4 + bx);
      }
    }
    const start = next.keys().next().value;
    const loop = [start];
    while (next.get(loop.at(-1)) !== start) loop.push(next.get(loop.at(-1)));
    return loop.length === next.size ? loop : null;
  };
  for (;;) {
    let blob = new Set([Math.floor(r() * 12)]);
    let loop = outline(blob);
    const goal = r() < 0.5 ? 12 : 14;
    for (let i = 0; i < 60 && loop.length < goal; i++) {
      const f = Math.floor(r() * 12);
      const beside = [f - 3, f + 3, f % 3 ? f - 1 : -1, f % 3 < 2 ? f + 1 : -1].some((k) => blob.has(k));
      if (blob.has(f) || !beside) continue;
      const bigger = new Set([...blob, f]);
      const longer = outline(bigger);
      if (longer) { blob = bigger; loop = longer; }
    }
    if (loop.length === goal) return (r() < 0.5 ? loop : loop.reverse()).map((v) => [v % 4, Math.floor(v / 4)]);
  }
}
/** Where a train is, p = 0..1 of the way from side a to side b of a cell. Measured from the middle of the cell. */
function railPoint(a, b, p) {
  const h = CELL / 2;
  const [ax, ay] = STEPS[a];
  const [bx, by] = STEPS[b];
  if ((a + 2) % 4 === b) return [ax * h * (1 - 2 * p), ay * h * (1 - 2 * p), Math.atan2(by, bx)];
  const c = Math.cos((p * Math.PI) / 2);
  const s = Math.sin((p * Math.PI) / 2);
  return [(ax + bx - bx * c - ax * s) * h, (ay + by - by * c - ay * s) * h, Math.atan2(by * s - ay * c, bx * s - ax * c)];
}
/** Sleepers and two rails from side a to side b. `upTo` below 1 leaves the end out. */
function rails(g, a, b, { upTo = 1, steel = '#4b5575', wood = '#9a6238' } = {}) {
  const pts = Array.from({ length: 11 }, (_, i) => railPoint(a, b, (i / 10) * upTo));
  const side = (q, d) => [q[0] - Math.sin(q[2]) * d, q[1] + Math.cos(q[2]) * d];
  for (let i = 1; i < 11; i += 2) line(g, [side(pts[i], -15), side(pts[i], 15)], wood, 6);
  for (const d of [-9, 9]) line(g, pts.map((q) => side(q, d)), steel, 4);
}
function scenery(g, kind, x, y, t) {
  if (kind === 'tree') {
    box(g, x - 5, y + 20, 10, 14, 2, '#6b4630');
    for (let i = 0; i < 3; i++) poly(g, [[x, y - 36 + i * 15], [x + 15 + i * 6, y - 6 + i * 15], [x - 15 - i * 6, y - 6 + i * 15]], ['#37a878', '#2c8a5e', '#26794f'][i]);
    [[-6, -10], [8, 3], [-13, 15], [14, 19]].forEach(([a, b], i) => circle(g, x + a, y + b, 3.5, Math.sin(t / 220 + i * 2) > 0 ? '#ffe27a' : COLORS[(i * 2) % 6]));
    star(g, x, y - 36, 8, '#ffd84f');
  } else if (kind === 'house') {
    box(g, x - 25, y - 8, 50, 40, 4, '#a8683a');
    poly(g, [[x, y - 38], [x + 34, y - 4], [x - 34, y - 4]], '#c98a52');
    line(g, [[x - 32, y - 4], [x, y - 36], [x + 32, y - 4]], '#fff', 6);
    box(g, x - 7, y + 10, 14, 22, 6, '#5c3320');
    for (const d of [-16, 16]) box(g, x + d - 5, y + 4, 10, 10, 2, '#ffe27a');
    circle(g, x, y - 13, 4, '#e4504a');
  } else if (kind === 'station') {
    box(g, x - 34, y + 26, 68, 8, 3, '#8f98ad');
    box(g, x - 27, y - 8, 54, 35, 3, '#e4504a');
    poly(g, [[x - 36, y - 6], [x - 22, y - 28], [x + 22, y - 28], [x + 36, y - 6]], '#7c3540');
    line(g, [[x - 22, y - 28], [x + 22, y - 28]], '#fff', 6);
    box(g, x - 37, y - 9, 74, 17, 4, CREAM);
    fitText(g, 'TUOMO', x, y, 15, 66, INK);
    box(g, x - 6, y + 11, 12, 16, 3, INK);
    for (const d of [-18, 18]) box(g, x + d - 5, y + 12, 10, 9, 2, '#ffe27a');
  } else if (kind === 'gifts') {
    gift(g, x - 14, y + 14, 30, COLORS[0]);
    gift(g, x + 17, y + 17, 24, COLORS[2]);
    gift(g, x + 2, y - 12, 22, COLORS[4]);
  } else if (kind === 'santa') santa(g, x, y - 2, 0.55);
  else {
    circle(g, x, y + 16, 19, '#fff');
    circle(g, x, y - 9, 13, '#fff');
    circle(g, x - 5, y - 12, 2, INK);
    circle(g, x + 5, y - 12, 2, INK);
    poly(g, [[x, y - 9], [x + 13, y - 6], [x, y - 5]], '#f0953c');
    line(g, [[x - 11, y + 2], [x + 11, y + 2]], '#e4504a', 6);
    box(g, x - 9, y - 33, 18, 14, 2, INK);
    line(g, [[x - 14, y - 20], [x + 14, y - 20]], INK, 4);
  }
}
/** Some rails have come loose and some points lead to a snowdrift. Tapping turns them; when all is right, the train does a lap. */
function railway(env, r) {
  const [turned, points] = env.twist ? [3, 3] : [3, 2];
  const LAP = 1300;
  const id = ([x, y]) => `${x},${y}`;
  let track;
  let sidings;
  do {
    const loop = railLoop(r);
    const from = Math.floor(r() * loop.length);
    const cells = [...loop.slice(from), ...loop.slice(0, from)];
    const dir = (a, b) => STEPS.findIndex(([x, y]) => a[0] + x === b[0] && a[1] + y === b[1]);
    const n = cells.length;
    track = cells.map((c, i) => ({ c, a: dir(c, cells[(i + n - 1) % n]), b: dir(c, cells[(i + 1) % n]), period: 1, need: 0, at: -999 }));
    // The train stands on the first cell and the two behind it, so those are never broken.
    const free = shuffle(track.slice(1, -2), r);
    const used = new Set(cells.map(id));
    sidings = [];
    for (const k of free) {
      if (sidings.length === points) break;
      const out = shuffle([0, 1, 2, 3], r).find((d) => {
        const [x, y] = [k.c[0] + STEPS[d][0], k.c[1] + STEPS[d][1]];
        return x >= 0 && x < 4 && y >= 0 && y < 5 && !used.has(id([x, y]));
      });
      if (out === undefined) continue;
      const end = [k.c[0] + STEPS[out][0], k.c[1] + STEPS[out][1]];
      used.add(id(end));
      sidings.push({ c: end, side: (out + 2) % 4 });
      Object.assign(k, { out, period: 2, need: 1 });
    }
    for (const k of free.filter((f) => f.out === undefined).slice(0, turned)) {
      k.period = (k.a + 2) % 4 === k.b ? 2 : 4;
      k.need = k.period === 2 ? 1 : 1 + Math.floor(r() * 2);
    }
  } while (sidings.length < points);
  const loose = track.filter((k) => k.period > 1);
  const taken = new Set([...track, ...sidings].map((k) => id(k.c)));
  const kinds = shuffle(['tree', 'house', 'gifts', 'santa', 'tree', 'snowman', 'house', 'tree'], r);
  const decor = [];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) if (!taken.has(id([x, y]))) decor.push({ c: [x, y], kind: kinds[decor.length % kinds.length] });
  decor[Math.floor(r() * decor.length)].kind = 'station';

  let solved = null;
  let touched = false;
  const right = () => loose.filter((k) => !k.need).length;
  const where = (s) => {
    const n = track.length;
    const i = ((Math.floor(s) % n) + n) % n;
    const k = track[i];
    const [x, y] = cellAt(k.c);
    const [px, py, turn] = railPoint(k.a, k.b, s - Math.floor(s));
    return [x + px, y + py, turn];
  };
  return {
    quality: () => right() / loose.length,
    down(x, y) {
      if (solved !== null) return;
      const k = loose.find((l) => { const [cx, cy] = cellAt(l.c); return Math.abs(x - cx) <= CELL / 2 && Math.abs(y - cy) <= CELL / 2; });
      if (!k) return;
      touched = true;
      const was = k.need;
      k.need = (k.need + k.period - 1) % k.period;
      k.at = env.time();
      if (!k.need) env.good();
      else if (!was) env.oops();
      else env.sfx('swish');
      env.progress(right() / loose.length);
      if (right() === loose.length) { solved = env.time(); env.sfx('toot'); }
    },
    update(t) { if (solved !== null && t >= solved + LAP) env.finish(); },
    draw(g, t) {
      g.fillStyle = '#6b3f2a'; // the table
      g.fillRect(0, 0, W, H);
      box(g, 5, 68, W - 10, 436, 16, '#e8effc');
      for (let i = 0; i < 26; i++) circle(g, 18 + ((i * 97) % 326), 82 + ((i * 151) % 410), 2 + (i % 3), '#fff');
      // one light on the string for every piece to fix
      line(g, Array.from({ length: 13 }, (_, i) => [i * 30, 14 + Math.sin((i / 12) * Math.PI) * 14]), '#24603f', 4);
      loose.forEach((k, i) => {
        const p = (i + 1) / (loose.length + 1);
        bulb(g, p * W, 40 + Math.sin(p * Math.PI) * 14, i >= right(), COLORS[i % 6]);
      });
      for (const d of decor) scenery(g, d.kind, ...cellAt(d.c), t);
      for (const s of sidings) {
        const [x, y] = cellAt(s.c);
        g.save();
        g.translate(x, y);
        rails(g, s.side, (s.side + 2) % 4, { upTo: 0.42 });
        g.restore();
        const [dx, dy] = STEPS[s.side];
        for (const [a, b, q] of [[-15, 9, 17], [15, 9, 17], [0, -2, 22], [0, 14, 18]]) circle(g, x - dx * 10 + a, y - dy * 10 + b + 2, q, '#b9c9e6');
        for (const [a, b, q] of [[-15, 9, 16], [15, 9, 16], [0, -2, 21], [0, 14, 17]]) circle(g, x - dx * 10 + a, y - dy * 10 + b, q, '#fff');
        mark(g, false, x - dx * 10, y - dy * 10 + 3, 11);
      }
      for (const k of track) {
        const [x, y] = cellAt(k.c);
        g.save();
        g.translate(x, y);
        if (k.period > 1) { circle(g, 0, 0, 41, '#c9a24a'); circle(g, 0, 0, 37, '#f6dc9a'); }
        if (k.out !== undefined) {
          rails(g, k.a, k.need ? k.b : k.out, { steel: '#cdb98a', wood: '#e6cc90' });
          rails(g, k.a, k.need ? k.out : k.b);
          const [px, py, turn] = railPoint(k.a, k.need ? k.out : k.b, 0.6);
          g.translate(px, py);
          g.rotate(turn);
          const pop = 1 + Math.max(0, 1 - (t - k.at) / 150) * 0.5;
          poly(g, [[15 * pop, 0], [-9 * pop, -12 * pop], [-9 * pop, 12 * pop]], '#e4504a');
        } else {
          g.rotate(-(k.need + clamp(1 - (t - k.at) / 120)) * (Math.PI / 2));
          rails(g, k.a, k.b);
        }
        g.restore();
      }
      const p = solved === null ? 0 : clamp((t - solved) / LAP);
      const s = 0.62 + track.length * (p * p * (3 - 2 * p));
      for (const i of [2, 1, 0]) {
        const [x, y, turn] = where(s - i * 0.6);
        g.save();
        g.translate(x, y);
        g.rotate(turn);
        box(g, -21, -15, 42, 30, 7, ['#e4504a', '#37a878', '#4a93e0'][i]);
        if (!i) { box(g, 14, -10, 13, 20, 5, '#f0b434'); circle(g, 11, 0, 6, INK); } // the engine
        g.restore();
        if (i) gift(g, x, y - 3, 19, COLORS[i + 2]);
        else {
          const [fx, fy] = [x + Math.cos(turn) * 11, y + Math.sin(turn) * 11];
          for (let j = 0; j < 3; j++) { const a = (t / 700 + j / 3) % 1; circle(g, fx + a * 8, fy - 6 - a * 30, 4 + a * 6, `rgba(150,165,200,${0.7 * (1 - a)})`); }
          elf(g, x - Math.cos(turn) * 8, y - Math.sin(turn) * 8 - 8, 0.33, { color: env.color, t: solved === null ? 0 : t });
        }
      }
      if (!touched) {
        const k = loose.find((l) => l.out === undefined);
        const [x, y] = cellAt(k.c);
        finger(g, x + 4, y + 4 + Math.abs(Math.sin(t / 160)) * 10, Math.sin(t / 80) > 0);
      }
      if (solved !== null) text(g, 'TOOT TOOT!', W / 2, 40, 42, '#ffd84f', { outline: INK });
    },
  };
}

// ---------- Elina-muori's Porridge ----------
/** A milk carton standing on (x, y), or tipped over so that it pours from exactly (x, y). */
function milkCarton(g, x, y, left, tipped, wobble = 0) {
  g.save();
  if (tipped) { g.translate(x + 38, y - 24); g.rotate(-2.1 + wobble); } else g.translate(x, y - 30);
  box(g, -19, -22, 38, 52, 4, '#fff');
  box(g, -19, 4, 38, 26, 4, '#4a93e0');
  poly(g, [[-19, -20], [19, -20], [11, -38], [-11, -38]], '#dbe6f7');
  box(g, -12, -46, 24, 10, 2, '#4a93e0');
  text(g, 'MILK', 0, -7, 13, '#2b5fa8');
  circle(g, -7, 17, 6, '#fff');
  circle(g, 8, 20, 5, '#fff');
  if (left < 0.99) box(g, 13, 26 - 44 * left, 4, 44 * left, 2, '#8fd6ff'); // how much is left
  g.restore();
}
function muori(g, x, y, t, happy) {
  const stir = Math.sin(t / 170);
  line(g, [[x - 26, y + 18], [x - 58, y - 2 + stir * 4]], '#a478dc', 13);
  line(g, [[x - 100 + stir * 12, y + 62], [x - 58, y - 8 + stir * 4]], '#a8683a', 7); // the ladle
  circle(g, x - 58, y - 2 + stir * 4, 9, '#f7cda8');
  box(g, x - 34, y - 2, 68, 132, 28, '#a478dc');
  box(g, x - 25, y + 34, 50, 90, 10, CREAM);
  fitText(g, 'ELINA', x, y + 56, 17, 44, '#b3303c');
  ornament(g, 'heart', x, y + 82, 9);
  circle(g, x, y - 26, 33, '#e4504a'); // headscarf
  for (const [a, b] of [[-23, -40], [-9, -53], [9, -53], [23, -40]]) circle(g, x + a, y + b, 3, '#fff');
  poly(g, [[x, y + 4], [x - 15, y + 17], [x - 4, y + 19]], '#c03a35');
  poly(g, [[x, y + 4], [x + 15, y + 17], [x + 4, y + 19]], '#c03a35');
  circle(g, x, y - 22, 24, '#f7cda8');
  for (const d of [-1, 1]) {
    circle(g, x + d * 11, y - 38, 8, '#e3e6ee');
    circle(g, x + d * 10, y - 23, 9, '#7d89a8');
    circle(g, x + d * 10, y - 23, 7, '#fff');
    circle(g, x + d * 10 - 2, y - 22, 3, INK);
    circle(g, x + d * 16, y - 11, 4, '#ee9d80');
  }
  g.beginPath();
  g.arc(x, y - 12, happy ? 8 : 5, 0.1, Math.PI - 0.1);
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.stroke();
}
/** Drag cartons over the pot. An open carton pours until it is let go, also beside the pot. Shaking pours faster. */
function porridge(env, r) {
  const NEED = 4; // cartons of milk; the shelf has 6, so a little may be spilled
  const SHELF = 128;
  const RIM = 372;
  const cartons = Array.from({ length: 6 }, (_, i) => ({ home: 35 + i * 58, left: 1, open: false, spilled: false, gone: null }));
  const phase = r() * 6;
  const side = r() < 0.5 ? -1 : 1;
  const pot = (t) => 132 + (env.twist ? Math.sin(phase + side * (t / 620) * env.speed) * 34 : 0);
  let held = null;
  let hx = 0;
  let hy = 0;
  let shake = 0;
  let last = 0;
  let poured = 0;
  let flow = null; // where the milk goes right now: 'pot' or 'floor'
  const puddles = [];
  const quality = () => clamp(poured / NEED);
  const place = (x, y) => { hx = clamp(x, 10, W - 10); hy = clamp(y, 60, 300); }; // stays above the pot, also when the finger goes lower
  const letGo = () => { if (held) held.open = false; held = null; flow = null; };
  return {
    quality,
    down(x, y) {
      if (held || y > SHELF + 40) return;
      const c = cartons.filter((k) => k.left > 0).sort((a, b) => Math.abs(a.home - x) - Math.abs(b.home - x))[0];
      if (!c || Math.abs(c.home - x) > 44) return;
      held = c;
      shake = 0;
      place(x, y);
      env.sfx('swish');
    },
    move(x, y) {
      if (!held) return;
      const [ox, oy] = [hx, hy];
      place(x, y);
      if (held.open) shake += dist(ox, oy, hx, hy);
    },
    up: letGo,
    update(t) {
      const dt = clamp(t - last, 0, 100);
      last = t;
      flow = null;
      if (held) {
        const over = Math.abs(hx - pot(t)) < 84;
        if (!held.open && over && hy > 190) held.open = true;
        if (held.open) {
          const amount = Math.min(held.left, dt / 330, dt / 950 + shake / 1300);
          held.left -= amount;
          if (over) { poured += amount; flow = 'pot'; } else {
            flow = 'floor';
            if (!held.spilled) { held.spilled = true; env.oops(); }
            if (!puddles.length || Math.abs(puddles.at(-1) - hx) > 14) puddles.push(hx);
          }
          if (held.left < 0.001) {
            held.left = 0;
            held.gone = { x: hx, y: hy, at: t };
            if (over) env.good();
            letGo();
          }
        }
        shake = 0;
      }
      if (poured > NEED - 0.001) poured = NEED;
      env.progress(quality());
      if (poured === NEED || cartons.every((c) => !c.left)) env.finish();
    },
    draw(g, t) {
      const full = quality();
      const px = pot(t);
      room(g, '#3f6f73', '#6b4630');
      box(g, 0, SHELF, W, 13, 4, '#a8683a');
      for (const x of [30, W - 42]) box(g, x, SHELF + 13, 12, 18, 3, '#8a5a3c');
      cartons.forEach((c) => { if (c.left && c !== held) milkCarton(g, c.home, SHELF, c.left, false); });
      muori(g, 292, 312, t, full > 0.4);
      box(g, 18, 462, 238, 60, 8, '#23252f'); // the stove
      for (let i = 0; i < 9; i++) poly(g, [[px - 72 + i * 18 - 8, 466], [px - 72 + i * 18, 448 - Math.abs(Math.sin(t / 90 + i * 2)) * 10], [px - 72 + i * 18 + 8, 466]], i % 2 ? '#ffd84f' : '#f0953c');
      for (const x of puddles) { g.beginPath(); g.ellipse(x, 492, 26, 8, 0, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); }
      // the pot, with a window that shows the porridge rising
      line(g, [[px - 100, 396], [px + 100, 396]], '#4c5570', 14);
      box(g, px - 90, RIM, 180, 82, 22, '#7d89a8');
      box(g, px - 64, RIM + 16, 128, 54, 12, '#3a4263');
      const rise = 8 + 46 * full;
      box(g, px - 64, RIM + 70 - rise, 128, rise, 10, '#fff6e0');
      for (let i = 0; i < 6; i++) circle(g, px - 50 + i * 20, RIM + 66 - ((t / 26 + i * 37) % rise), 3, '#e6d3a5');
      g.beginPath();
      g.ellipse(px, RIM + 2, 90, 15, 0, 0, Math.PI * 2);
      g.fillStyle = '#a9b4cd';
      g.fill();
      g.beginPath();
      g.ellipse(px, RIM + 3, 80, 11, 0, 0, Math.PI * 2);
      g.fillStyle = '#fff6e0';
      g.fill();
      for (let i = 0; i < 5; i++) { const a = (t / 500 + i * 0.37) % 1; circle(g, px - 56 + i * 28, RIM + 3 - a * 5, 2 + a * 6, `rgba(255,255,255,${1 - a})`); }
      if (full === 1) { circle(g, px, RIM + 1, 8, '#ffd84f'); for (let i = 0; i < 10; i++) circle(g, px - 45 + i * 10, RIM + 3 + (i % 3) * 3 - 3, 2, '#9a5a2a'); } // butter and cinnamon
      if (flow) {
        const to = flow === 'pot' ? RIM + 2 : 490;
        line(g, [[hx, hy], [hx + Math.sin(t / 40) * 2, to]], '#fff', 12);
        for (let i = 0; i < 4; i++) circle(g, hx - 18 + i * 12, to - Math.abs(Math.sin(t / 60 + i)) * 14, 4, '#fff');
      }
      for (const { gone } of cartons) { // empty ones fly over the shoulder
        const a = gone ? (t - gone.at) / 500 : 1;
        if (a >= 1) continue;
        g.save();
        g.translate(gone.x + 38 + a * 240, gone.y - 24 - Math.sin(a * 2.4) * 110 + a * 60);
        g.rotate(-2.1 + a * 9);
        milkCarton(g, 0, 30, 0, false);
        g.restore();
      }
      if (held) milkCarton(g, hx, held.open ? hy : hy + 30, held.left, held.open, held.open ? Math.sin(t / 45) * 0.07 : 0);
      else if (!poured) {
        const p = Math.min(1, ((t % 1300) / 1300) * 1.3);
        finger(g, 93 + (px - 93) * p, 100 + 170 * p, true);
      }
      if (held?.open && poured < 1.2) text(g, 'SHAKE IT!', W / 2, 180, 32, '#ffd84f', { outline: INK });
      if (full === 1) text(g, 'YUM!', px, 300, 54, '#ffd84f', { outline: INK });
    },
  };
}

/** A present whose lid opens: `lift` goes from 0 (closed) to 1 (open). */
function openGift(g, x, y, s, color, lift, starInside) {
  const h = s * 0.74;
  g.beginPath();
  g.ellipse(x, y + h / 2 + 3, s * 0.6, s * 0.13, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fill();
  if (lift > 0) {
    box(g, x - s / 2, y - h / 2 - 4, s, 14, 3, INK);
    const top = y - h / 2 + s * 0.3 - lift * s * 0.6;
    if (starInside) star(g, x, top, s * 0.4, '#ffd84f');
    else coal(g, x, top, s * 0.6);
  }
  box(g, x - s / 2, y - h / 2, s, h, 5, color);
  g.fillStyle = CREAM;
  g.fillRect(x - s * 0.08, y - h / 2, s * 0.16, h);
  g.save();
  g.translate(x, y - h / 2 - lift * s * 0.95);
  g.rotate(lift * 0.16);
  box(g, -s * 0.56, -s * 0.12, s * 1.12, s * 0.24, 5, color);
  box(g, -s * 0.56, s * 0.06, s * 1.12, s * 0.06, 2, 'rgba(0,0,0,.16)');
  g.fillStyle = CREAM;
  g.fillRect(-s * 0.08, -s * 0.12, s * 0.16, s * 0.24);
  poly(g, [[0, -s * 0.12], [-s * 0.27, -s * 0.36], [-s * 0.29, -s * 0.1]], CREAM);
  poly(g, [[0, -s * 0.12], [s * 0.27, -s * 0.36], [s * 0.29, -s * 0.1]], CREAM);
  g.restore();
}
/** Three times: see which present has the star, follow it through the swaps, and tap it. */
function swap(env, r) {
  const n = env.twist ? 4 : 3;
  const gap = W / n;
  const size = env.twist ? 62 : 74;
  const Y = 280;
  const CLOSE = 200 / env.speed;
  const REVEAL = 500 / env.speed;
  const slotX = (i) => gap * (i + 0.5);
  const colors = shuffle(COLORS.slice(0, 6), r);
  const stages = [380, 340, 300].map((each, k) => {
    const first = Math.floor(r() * n);
    const swaps = [];
    let at = first;
    for (let i = 0; i < (env.twist ? [4, 4, 5] : [3, 4, 4])[k]; i++) {
      let a;
      let b;
      do { // the star moves in the first swap, and no swap undoes the one before
        a = i ? Math.floor(r() * n) : first;
        b = Math.floor(r() * n);
      } while (a === b || (i && swaps[i - 1].includes(a) && swaps[i - 1].includes(b)));
      swaps.push([a, b]);
      if (at === a) at = b;
      else if (at === b) at = a;
    }
    return { first, last: at, swaps, each: each / env.speed, show: (k ? 550 : 1000) / env.speed, color: colors[k] };
  });
  let k = 0;
  let began = 0;
  let pick = null;
  const results = [];
  const quality = () => results.filter(Boolean).length / 3;
  const guessFrom = () => began + stages[k].show + CLOSE + stages[k].swaps.length * stages[k].each;
  return {
    quality,
    down(x, y) {
      const t = env.time();
      if (pick || t < guessFrom() || y < Y - 110 || y > Y + 110) return;
      pick = { slot: clamp(Math.floor(x / gap), 0, n - 1), at: t };
      const right = pick.slot === stages[k].last;
      results.push(right);
      if (right) env.good();
      else env.oops();
      env.progress(quality());
    },
    update() {
      if (!pick || env.time() < pick.at + REVEAL) return;
      if (k === 2) return env.finish();
      began = pick.at + REVEAL;
      pick = null;
      k++;
    },
    draw(g, t) {
      const s = stages[k];
      const a = t - began;
      room(g, '#2f5d62', '#6b4630');
      box(g, -10, Y + 36, W + 20, 26, 6, '#a8683a');
      box(g, -10, Y + 60, W + 20, 10, 0, '#8a5530');
      for (const x of [34, W - 56]) box(g, x, Y + 68, 22, 134, 4, '#8a5530');
      const ids = Array.from({ length: n }, (_, i) => i); // which present is in each slot
      const spots = [];
      const steps = (a - s.show - CLOSE) / s.each;
      s.swaps.forEach(([p, q], i) => {
        const f = clamp(steps - i);
        if (f > 0 && f < 1) {
          const e = f * f * (3 - 2 * f);
          const dy = Math.sin(Math.PI * f) * 58;
          spots[p] = [slotX(p) + (slotX(q) - slotX(p)) * e, Y - dy];
          spots[q] = [slotX(q) + (slotX(p) - slotX(q)) * e, Y + dy * 0.7];
        } else if (f === 1) [ids[p], ids[q]] = [ids[q], ids[p]];
      });
      const lift = clamp(1 - (a - s.show) / CLOSE);
      ids.map((id, slot) => ({ id, slot, at: spots[slot] || [slotX(slot), Y] })).sort((p, q) => p.at[1] - q.at[1]).forEach(({ id, slot, at }) => {
        const open = pick && (slot === pick.slot || slot === s.last) ? clamp((t - pick.at) / 130) : lift;
        openGift(g, ...at, size, s.color, open, id === s.first);
      });
      const asking = !pick && t >= guessFrom();
      const word = pick ? (results.at(-1) ? 'Yes!' : 'Coal!') : lift > 0 ? 'Remember the star' : asking ? 'Where is it?' : '';
      if (word) fitText(g, word, W / 2, 112, pick ? 54 : 34, W - 40, pick && !results.at(-1) ? '#ffb3ab' : '#ffd84f', { outline: INK });
      if (asking) for (let i = 0; i < n; i++) text(g, '?', slotX(i), Y - size * 0.95 + Math.sin(t / 130 + i) * 4, 30, '#ffd84f', { outline: INK });
      for (let i = 0; i < 3; i++) {
        circle(g, W / 2 - 34 + i * 34, 484, 12, 'rgba(0,0,0,.3)');
        if (i < results.length) mark(g, results[i], W / 2 - 34 + i * 34, 484, 12);
      }
    },
  };
}

/** Legs, arms and a hat, for food that runs away. The body goes on top of the legs. */
function runaway(g, x, y, d, t, moving, body) {
  const run = moving ? Math.sin(t / 38) * 13 : 0;
  g.beginPath();
  g.ellipse(x, y + 45, 34, 7, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(0,0,0,.22)';
  g.fill();
  big(g, x, y - Math.abs(run) * 0.4, 1, () => {
    g.scale(d, 1);
    line(g, [[-12, 20], [-12 + run, 40], [-4 + run, 41]], INK, 6);
    line(g, [[12, 20], [12 - run, 40], [20 - run, 41]], INK, 6);
    line(g, [[-26, 2], [-43, moving ? -14 : 10]], INK, 5);
    body();
    line(g, [[28, 4], [44, moving ? -14 : -4]], INK, 5);
    for (const e of [3, 20]) { circle(g, e, -7, 7, '#fff'); circle(g, e + 2, -7, 3.2, INK); }
    if (moving) circle(g, 13, 9, 5, INK);
    else { box(g, 6, 5, 15, 5, 2.5, INK); box(g, 11, 7, 8, 10, 4, '#ff8d9a'); } // sticks its tongue out
    poly(g, [[-13, -23], [18, -25], [-10, -53]], '#d8433d');
    line(g, [[-13, -24], [18, -26]], '#fff', 8);
    circle(g, -11, -53, 6, '#fff');
  });
}
const pekoniPic = (g, x, y, d, t, moving) => runaway(g, x, y, d, t, moving, () => big(g, 0, 0, 0.62, () => roast(g)));
const swedePic = (g, x, y, d, t, moving) => runaway(g, x, y, d, t, moving, () => {
  circle(g, 0, 0, 31, '#e6c15c');
  g.beginPath();
  g.arc(0, 0, 31, Math.PI * 1.08, Math.PI * 1.92);
  g.fillStyle = '#8b4a8f';
  g.fill();
  line(g, [[-20, 18], [-8, 21]], '#b9923a', 3);
});
/** Pekoni the ham runs around the kitchen. Three taps catch it, and each one makes it faster. A near miss scares it off. */
function pekoni(env, r) {
  const NEED = 3;
  const SAFE = 420; // after a tap it cannot be hit again for this long
  const DISH = 650;
  const REACH = 46;
  const runner = (swede) => {
    const stops = [];
    while (stops.length < 60) {
      const p = [48 + r() * (W - 96), 150 + r() * 285];
      if (!stops.length || dist(...p, ...stops.at(-1)) > 120) stops.push(p);
    }
    return { swede, stops, i: 0, from: stops[0], to: stops[0], at: 0, dash: 1, d: 1, hit: -9999 };
  };
  const all = [runner(false), ...(env.twist ? [runner(true), runner(true)] : [])];
  const ham = all[0];
  let hits = 0;
  let wrong = 0;
  let caught = null;
  let tap = { at: -9999, x: 0, y: 0 };
  const pace = () => env.speed * (env.twist ? 1.1 : 1) * (1 + hits * 0.14);
  const place = (k, t) => {
    const p = clamp((t - k.at) / k.dash);
    const e = p * (2 - p);
    return [k.from[0] + (k.to[0] - k.from[0]) * e, k.from[1] + (k.to[1] - k.from[1]) * e];
  };
  const go = (k, t) => {
    k.from = place(k, t);
    k.i = (k.i + 1) % k.stops.length;
    k.to = k.stops[k.i];
    k.at = t;
    k.dash = Math.max(150, dist(...k.from, ...k.to) / (0.36 * pace()));
    k.d = k.to[0] < k.from[0] ? -1 : 1;
  };
  const quality = () => clamp(hits / NEED - (wrong * SCORING.pekoni.miss) / 100);
  return {
    quality,
    down(x, y) {
      if (caught) return;
      const t = env.time();
      tap = { at: t, x, y };
      const near = (k) => dist(x, y, ...place(k, t));
      if (near(ham) < REACH) { // also when a swede is in front of it
        if (t < ham.hit + SAFE) return;
        hits++;
        ham.hit = t;
        env.good();
        env.progress(quality());
        if (hits === NEED) caught = { at: t, spot: place(ham, t) };
        else go(ham, t);
        return;
      }
      wrong++;
      env.oops();
      env.progress(quality());
      for (const k of all) if (near(k) < 115) { if (k.swede && near(k) < REACH) k.hit = t; go(k, t); }
    },
    update(t) {
      if (caught) { if (t >= caught.at + DISH) env.finish(); return; }
      for (const k of all) if (t >= k.at + k.dash + 430 / pace()) go(k, k.at + k.dash + 430 / pace());
    },
    draw(g, t) {
      g.fillStyle = '#cfe3d4';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#b5d1bf';
      for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) if ((x + y) % 2) g.fillRect(x * 60, 90 + y * 60, 60, 60);
      g.fillStyle = '#d98f5c';
      g.fillRect(0, 0, W, 62);
      box(g, -10, 56, W + 20, 14, 0, '#fff4dd');
      box(g, -10, 68, W + 20, 28, 0, '#a8683a');
      for (let i = 0; i < 4; i++) circle(g, 45 + i * 90, 82, 4, '#ffd84f');
      box(g, 130, 22, 100, 74, 8, '#4c5570'); // the empty oven
      box(g, 142, 44, 76, 40, 6, '#ffae2e');
      box(g, 142, 32, 76, 5, 2, '#a9b4cd');
      if (caught) {
        const a = clamp((t - caught.at) / 260);
        const [x, y] = [caught.spot[0] + (W / 2 - caught.spot[0]) * a, caught.spot[1] + (270 - caught.spot[1]) * a - Math.sin(a * Math.PI) * 70];
        g.beginPath();
        g.ellipse(W / 2, 310, 112, 40, 0, 0, Math.PI * 2);
        g.fillStyle = '#fff';
        g.fill();
        big(g, x, y, 1 + a * 0.6, () => pekoniPic(g, 0, 0, 1, t, a < 1));
        text(g, 'GOT IT!', W / 2, 420, 50, '#ffd84f', { outline: INK });
      } else {
        for (const k of [...all].sort((p, q) => place(p, t)[1] - place(q, t)[1])) {
          const [x, y] = place(k, t);
          const moving = t < k.at + k.dash;
          (k.swede ? swedePic : pekoniPic)(g, x, y, k.d, t, moving);
          if (moving) for (let i = 1; i < 4; i++) circle(g, x - k.d * (30 + i * 13), y + 40 - ((t / 18 + i * 7) % 12), 7 - i, 'rgba(255,255,255,.7)');
          if (t < k.hit + SAFE) text(g, k.swede ? 'Swede!' : 'OINK!', x, y - 72, 28, k.swede ? '#ffb3ab' : '#ffd84f', { outline: INK });
        }
      }
      const age = t - tap.at;
      if (age < 200) {
        g.beginPath();
        g.arc(tap.x, tap.y, 14 + age * 0.13, 0, Math.PI * 2);
        g.strokeStyle = `rgba(27,33,69,${0.7 * (1 - age / 200)})`;
        g.lineWidth = 5;
        g.stroke();
      }
      for (let i = 0; i < NEED; i++) {
        circle(g, W / 2 - 34 + i * 34, 488, 12, 'rgba(27,33,69,.25)');
        if (i < hits) mark(g, true, W / 2 - 34 + i * 34, 488, 12);
      }
    },
  };
}

/** Hold to pour, let go to stop. Each cup first shows how much to pour, and turns solid when the pouring starts. */
function wine(env, r) {
  const REVEAL = 850 / env.speed;
  const FLOOR = 452;
  const EDGE = SCORING.wine.perfectTo / 100; // a hair over the line still counts as perfect
  const lines = shuffle([0.4, 0.55, 0.7, 0.8], r);
  const cups = shuffle([850, 1350, 2000], r).map((base, i) => {
    const full = base * (0.88 + r() * 0.24); // ms of pouring at normal speed
    const k = Math.sqrt(full / 2000); // the area drawn matches what fits in
    return { full: full / env.speed, w: 132 * k, h: 176 * k, aim: env.twist ? lines[i] : 1, wine: 0, done: null };
  });
  let i = 0;
  let since = null; // when the pouring started
  const level = (c, t) => c.wine + (c === cups[i] && since !== null ? Math.max(0, t - since) / c.full : 0);
  const [full, zero, least, over] = [SCORING.wine.perfectFrom / 100, SCORING.wine.zeroAt / 100, SCORING.wine.atLeast / 100, SCORING.wine.overAtMost / 100];
  const score = (c, t) => {
    const p = level(c, t) / c.aim; // 1 is right on the line
    if (!p) return 0;
    if (p > EDGE) return clamp(over - (p - EDGE), least); // a bit over is worth much less than a bit under, but never nothing
    return clamp((p - zero) / (full - zero), least); // the closer to the line, the more points
  };
  const total = (t) => clamp(cups.reduce((sum, c) => sum + score(c, t), 0) / 3);
  const start = () => { if (since === null && !cups[i].done) { since = env.time(); env.sfx('swish'); } };
  const stop = (t) => {
    if (since === null) return;
    const c = cups[i];
    c.wine = level(c, t);
    since = null;
    if (c.wine * c.full < 90) return; // just a drip from a quick tap: go on
    c.done = { at: t, score: score(c, t) };
    if (c.done.score >= 0.5) env.good();
    else env.oops();
    env.progress(total(t));
  };
  const letGo = () => { const t = env.time(); if (t < env.duration) stop(t); };
  return {
    quality: () => total(Math.min(env.time(), env.duration)),
    down: start,
    up: letGo,
    key: start,
    keyUp: letGo,
    update(t) {
      const c = cups[i];
      if (since !== null && level(c, t) > 1.35) stop(t);
      if (!c.done || t < c.done.at + REVEAL) return;
      if (i === 2) env.finish();
      else i++;
    },
    draw(g, t) {
      const c = cups[i];
      const f = level(c, t);
      const pouring = since !== null;
      const top = FLOOR - 40 - c.h;
      const x = W / 2;
      room(g, '#4a3563', '#3a2438');
      box(g, -10, FLOOR, W + 20, 80, 0, '#f4ead6'); // the tablecloth
      for (let k = 0; k < 13; k++) circle(g, k * 30, FLOOR + 3, 9, k % 2 ? '#d8433d' : '#37a878');
      if (f > EDGE) {
        g.beginPath();
        g.ellipse(x, FLOOR + 12, 50 + Math.min(0.4, f - 1) * 260, 13, 0, 0, Math.PI * 2);
        g.fillStyle = '#8f1f3d';
        g.fill();
      }
      // the cup: glass that shows the target, a solid goblet while pouring, and glass again for the result
      const preview = !c.done && !pouring;
      const clear = !pouring;
      const metal = clear ? 'rgba(255,255,255,.35)' : '#d9a83a';
      box(g, x - 7, FLOOR - 42, 14, 38, 3, metal);
      box(g, x - c.w * 0.36, FLOOR - 8, c.w * 0.72, 12, 6, metal);
      if (pouring) line(g, [[x, 116], [x + Math.sin(t / 40) * 1.5, top + 4]], '#8f1f3d', 10);
      const round = c.w * 0.2;
      if (clear) {
        g.save();
        g.beginPath();
        g.roundRect(x - c.w / 2, top, c.w, c.h, [4, 4, round, round]);
        g.fillStyle = 'rgba(255,255,255,.2)';
        g.fill();
        g.clip();
        const up = preview ? c.h * c.aim : c.h * Math.min(1, f) * clamp((t - c.done.at) / 160);
        g.fillStyle = preview ? `rgba(238,110,150,${0.5 + Math.sin(t / 160) * 0.12})` : '#a3264a';
        g.fillRect(x - c.w / 2, top + c.h - up, c.w, up);
        g.fillStyle = 'rgba(255,255,255,.25)';
        g.fillRect(x - c.w * 0.38, top, c.w * 0.1, c.h);
        g.restore();
        g.beginPath();
        g.roundRect(x - c.w / 2, top, c.w, c.h, [4, 4, round, round]);
        g.strokeStyle = '#fff';
        g.lineWidth = 4;
        g.stroke();
      } else {
        box(g, x - c.w / 2, top, c.w, c.h, [4, 4, round, round], '#d9a83a');
        box(g, x - c.w * 0.38, top + 12, c.w * 0.1, c.h - 30, 4, 'rgba(255,255,255,.4)');
        box(g, x - c.w / 2 - 4, top - 5, c.w + 8, 12, 6, '#f2cc66');
        ornament(g, 'star', x, top + c.h * 0.52, c.w * 0.2);
      }
      if (f > EDGE) for (const d of [-1, 1]) line(g, [[x + d * (c.w / 2 - 6), top], [x + d * (c.w / 2 + 4), top + 6], [x + d * (c.w / 2 + 4), FLOOR + 6]], '#a3264a', 8);
      if (!pouring || !env.twist) { // stop here; the harder version hides it while pouring
        const y = top + c.h * (1 - c.aim);
        line(g, [[x - c.w / 2 - 8, y], [x + c.w / 2 + 8, y]], INK, 8);
        line(g, [[x - c.w / 2 - 8, y], [x + c.w / 2 + 8, y]], '#fff', 4);
        for (const d of [-1, 1]) poly(g, [[x + d * (c.w / 2 + 12), y], [x + d * (c.w / 2 + 30), y - 11], [x + d * (c.w / 2 + 30), y + 11]], '#ffd84f');
      }
      if (preview) fitText(g, 'This much', x, top + c.h * (1 - c.aim / 2), 26, c.w - 16, '#fff', { outline: INK });
      // the bottle, with its mouth right above the cup
      g.save();
      g.translate(x, 112);
      g.rotate(pouring ? -2.1 : -1.25);
      if (!pouring) g.translate(0, 12);
      box(g, -9, 0, 18, 50, 4, '#1f5a3d');
      box(g, -11, 0, 22, 12, 4, '#d8433d');
      box(g, -26, 42, 52, 112, 14, '#1f5a3d');
      box(g, -26, 74, 52, 50, 3, CREAM);
      ornament(g, 'heart', 0, 99, 13);
      g.restore();
      if (c.done) {
        const s = c.done.score;
        const word = f > EDGE ? 'Spilled!' : s > 0.95 ? 'Perfect!' : f < c.aim ? (s >= 0.5 ? 'Almost!' : 'Too little!') : 'Too much!';
        fitText(g, word, x, 40, 46, W - 90, s >= 0.5 ? '#ffd84f' : '#ffb3ab', { outline: INK });
      } else if (!i && !pouring) {
        text(g, 'Hold to pour', x, 40, 32, '#ffd84f', { outline: INK });
        finger(g, x + 70, FLOOR - 90, t % 1200 > 300);
      }
      cups.forEach((k, n) => {
        circle(g, x - 34 + n * 34, 490, 12, 'rgba(27,33,69,.22)');
        if (k.done) mark(g, k.done.score >= 0.5, x - 34 + n * 34, 490, 12);
      });
    },
  };
}

/** Rub to saw and lift the finger to stop. After the first creak the trunk goes on cracking by itself, so waiting is no way out. */
function saw(env, r) {
  const n = env.twist ? 3 : 2;
  const X = 212; // the trunk
  const CUT = 412;
  const RUB = 2500; // how far the finger moves to saw through a whole trunk
  const FALL = 800 / env.speed;
  const TOP = 1500 / env.speed; // nobody saws through a whole trunk faster than this
  const trees = Array.from({ length: n }, () => {
    const aim = 0.62 + r() * 0.22;
    return {
      aim, creak: aim - 0.17, snap: aim + (env.twist ? 0.06 : 0.09), w: env.twist ? 104 + r() * 44 : 136,
      hard: env.twist ? 0.8 + r() * 0.6 : 1, // some wood is softer
      cut: 0, broke: null, done: null,
    };
  });
  let i = 0;
  let last = 0;
  let from = null;
  let rubbed = 0;
  let blade = 0;
  let stroke = -9999;
  const [exact, zero, least] = [SCORING.saw.perfectWithin / 100, SCORING.saw.zeroAt / 100, SCORING.saw.atLeast / 100];
  const quality = () => clamp(trees.reduce((sum, k) => sum + (k.done ? k.done.score : least * clamp(k.cut / k.creak)), 0) / n);
  /** Stopping right on the mark is worth 1. Getting crushed still gives points: more if the saw stopped soon after the snap. */
  const judge = (k) => (k.broke === null ? clamp(1 - (Math.abs(k.cut - k.aim) - exact) / (zero - exact), least) : clamp(SCORING.saw.crushedAtMost / 100 - (k.cut - k.snap) * 2.5, SCORING.saw.crushedAtLeast / 100));
  const stop = (t) => {
    const k = trees[i];
    from = null;
    rubbed = 0;
    if (k.done || (k.broke === null && k.cut < k.creak)) return; // still solid: take a new grip and go on
    k.done = { at: t, score: judge(k), crushed: k.broke !== null };
    if (k.done.crushed || k.done.score < 0.5) env.oops();
    else env.good();
    env.progress(quality());
  };
  return {
    quality,
    down(x, y) { from = [x, y]; },
    move(x, y) {
      if (!from) return;
      rubbed += Math.abs(x - from[0]);
      blade = clamp(blade + x - from[0], -34, 34);
      from = [x, y];
    },
    up() { if (env.time() < env.duration) stop(env.time()); },
    key(d) { // on a computer: left and right in turn, and a short pause stops
      if (d !== 'left' && d !== 'right') return;
      const to = d === 'left' ? -34 : 34;
      if (blade !== to) rubbed += 110;
      blade = to;
      stroke = env.time();
    },
    update(t) {
      const dt = clamp(t - last, 0, 100);
      last = t;
      const k = trees[i];
      if (k.done) {
        rubbed = 0;
        if (t < k.done.at + FALL) return;
        if (i === n - 1) env.finish();
        else i++;
        return;
      }
      const before = k.cut;
      const bite = Math.min(rubbed, (dt / TOP) * RUB);
      rubbed = Math.min(rubbed - bite, 130);
      k.cut += (bite / RUB) * k.hard;
      if (k.cut >= k.creak) k.cut += (dt / 1000) * 0.13 * env.speed;
      if (before < k.creak && k.cut >= k.creak) env.sfx('swish');
      if (k.broke === null && k.cut >= k.snap) k.broke = t;
      env.progress(quality());
      if (k.broke !== null && t >= k.broke + 200) stop(t);
      else if (stroke > -9999 && t > stroke + 260) { stroke = -9999; stop(t); }
    },
    draw(g, t) {
      const k = trees[i];
      const age = k.done ? clamp((t - k.done.at) / FALL) : 0;
      const creaking = !k.done && k.cut >= k.creak;
      night(g, t, 420);
      for (const [x, s] of [[30, 0.5], [92, 0.35], [318, 0.55]]) for (const h of [0, 40, 80]) poly(g, [[x, 420 - (190 - h) * s], [x + (70 - h * 0.4) * s, 420 - (70 - h) * s], [x - (70 - h * 0.4) * s, 420 - (70 - h) * s]], '#22406a');
      const left = X - k.w / 2;
      const good = k.done && !k.done.crushed;
      // stump
      box(g, left, CUT, k.w, 46, 4, '#8a5a34');
      for (const d of [0.25, 0.6]) line(g, [[left + k.w * d, CUT + 14], [left + k.w * d, CUT + 38]], '#6f4526', 3);
      if (k.done && k.done.score > 0) box(g, left, CUT - 3, k.w, 7, 3, '#e8c48d');
      const lean = k.cut > k.creak ? (k.cut - k.creak) * 0.35 : 0;
      const fall = age ? Math.min(1, age * 1.7) ** 2 * 1.5 : 0;
      const turn = k.done ? (good ? lean + fall : -lean - fall) : k.broke === null ? lean + (creaking ? Math.sin(t / 28) * 0.012 : 0) : -0.05;
      const flat = k.done?.crushed && age > 0.45;
      elf(g, 58, flat ? 420 : 380, 0.72, { color: env.color, mood: creaking || k.broke !== null ? 'sad' : 'happy', prop: flat ? 'stars' : null, t: good ? t : 0 });
      // the tree turns around the uncut side
      g.save();
      g.translate(good || !k.done ? left + k.w : left, CUT);
      g.rotate(turn);
      g.translate(-(good || !k.done ? left + k.w : left), -CUT);
      box(g, left, 270, k.w, CUT - 270, 4, '#9a6238');
      for (const d of [0.2, 0.5, 0.78]) line(g, [[left + k.w * d, 312], [left + k.w * d, CUT - 14]], '#7a4a2a', 3);
      for (const [y, w, c] of [[300, 122, '#1f7a4d'], [226, 100, '#279460'], [158, 76, '#33ad73']]) poly(g, [[X, y - 120], [X + w, y], [X - w, y]], c);
      for (const [x, y, c] of [[-60, 276, 0], [10, 268, 3], [66, 282, 2], [-32, 204, 5], [38, 208, 0], [0, 140, 3]]) circle(g, X + x, y, 8, COLORS[c]);
      star(g, X, 40, 17, '#ffd84f');
      if (creaking) for (let j = 0; j < 4; j++) circle(g, X - 90 + j * 60, 310 + ((t / 4 + j * 33) % 80), 3.5, '#fff');
      g.restore();
      if (!k.done) {
        // where to stop: gold is good, red is too far
        const at = (c) => left + k.w * Math.min(1, c);
        box(g, left, CUT - 5, k.w * Math.min(1, k.cut), 9, 3, INK);
        box(g, at(k.aim - 0.06), CUT + 9, k.w * (k.snap - k.aim + 0.06), 13, 3, '#ffd84f');
        box(g, at(k.snap), CUT + 9, left + k.w - at(k.snap), 13, 3, '#ff5a4e');
        const tip = left + k.w * Math.min(1, k.cut);
        poly(g, [[tip, CUT - 5], [tip, CUT + 5], [tip - 142 + blade, CUT + 14], [tip - 142 + blade, CUT - 12]], '#d5dcea');
        for (let j = 0; j < 9; j++) { const x = tip - 10 - j * 14; poly(g, [[x, CUT + 5 + j], [x - 10, CUT + 5 + j], [x - 5, CUT + 13 + j]], '#a9b4cd'); }
        box(g, tip - 172 + blade, CUT - 20, 36, 42, 10, '#d8433d');
        if (Math.abs(rubbed) > 5) for (let j = 0; j < 6; j++) circle(g, left - 4 - ((t / 5 + j * 11) % 40), CUT + 8 + ((t / 3 + j * 17) % 44), 3, '#e8c48d');
      }
      if (k.done) fitText(g, good ? (k.done.score > 0.95 ? 'Perfect!' : k.done.score >= 0.5 ? 'TIMBER!' : 'Too early!') : 'SPLAT!', W / 2, 72, 58, W - 40, good && k.done.score >= 0.5 ? '#ffd84f' : '#ffb3ab', { outline: INK });
      else if (creaking) text(g, 'CREAK!', W / 2, 72, 52 + Math.sin(t / 40) * 4, '#ffd84f', { outline: INK });
      else if (!i && k.cut < 0.25) { text(g, 'Rub to saw', W / 2, 72, 34, '#ffd84f', { outline: INK }); if (!from) swipeHint(g, 474, 60, t); }
      if (creaking && !i) text(g, 'Lift on gold', W / 2, 122, 26, CREAM, { outline: INK });
      trees.forEach((q, j) => {
        circle(g, W - 28 - (n - 1 - j) * 32, 498, 11, 'rgba(27,33,69,.22)');
        if (q.done) mark(g, q.done.score >= 0.5, W - 28 - (n - 1 - j) * 32, 498, 11);
      });
    },
  };
}

function twigs(g, x, y, s) {
  for (const [a, b] of [[-0.3, -0.5], [0.05, -0.62], [0.36, -0.46]]) {
    line(g, [[x - a * s * 0.4, y + s * 0.5], [x + a * s, y + b * s]], '#a8683a', s * 0.12);
    line(g, [[x + a * s * 0.45, y + b * s * 0.3], [x + a * s * 0.45 + s * 0.2, y + b * s * 0.75]], '#c98a52', s * 0.08);
  }
  line(g, [[x - s * 0.17, y + s * 0.18], [x + s * 0.17, y + s * 0.18]], '#e4504a', s * 0.14);
}
/** Santa flies over the children. Things fall straight down while the ground rolls by, so let go a little early. */
function delivery(env, r) {
  const n = env.twist ? 9 : 8;
  const SX = 96; // the sleigh stays here and the world moves
  const GROUND = 384;
  const FALL = 330;
  const COOL = 260;
  const NEAR = 58; // further away than this is a miss
  const first = 1700 / env.speed + 300;
  const last = env.duration - 700;
  const boost = env.twist ? 1.9 : 0; // the harder one is almost three times as fast at the end
  const raw = (t) => t + (boost * t * t) / (2 * env.duration);
  const v = ((n - 1) * 152) / (raw(last) - raw(first));
  const travel = (t) => raw(t) * v;
  const naughty = shuffle(Array.from({ length: n }, (_, i) => i % 2 === 1), r);
  const kids = naughty.map((bad, i) => ({ bad, x: travel(first) + i * 152 + (i && i < n - 1 ? (r() - 0.5) * 44 : 0), got: null }));
  const drops = [];
  let strays = 0;
  let pressed = [-9999, -9999];
  const quality = () => clamp(kids.reduce((sum, k) => sum + (k.got?.score || 0), 0) / n - (strays * SCORING.delivery.stray) / 100);
  const drop = (twig) => {
    const t = env.time();
    if (drops.length && t < drops.at(-1).at + COOL) return;
    drops.push({ twig, at: t, landed: false });
    pressed[twig ? 1 : 0] = t;
    env.sfx('swish');
  };
  return {
    quality,
    down: (x) => drop(x > W / 2),
    key: (d) => { if (d === 'left' || d === 'right') drop(d === 'right'); },
    update(t) {
      for (const d of drops) {
        const at = d.at + FALL;
        if (d.landed || t < at) continue;
        d.landed = true;
        d.x = travel(at);
        const kid = kids.filter((k) => !k.got).sort((a, b) => Math.abs(a.x - d.x) - Math.abs(b.x - d.x))[0];
        const off = kid ? Math.abs(kid.x - d.x) : 999;
        if (off > NEAR) { strays++; d.stray = true; env.oops(); } else {
          const right = kid.bad === d.twig;
          kid.got = { at, right, twig: d.twig, score: right ? clamp(1 - (off - SCORING.delivery.perfectWithin) / (SCORING.delivery.zeroAt - SCORING.delivery.perfectWithin)) : -SCORING.delivery.wrongItem / 100 };
          if (right) env.good();
          else env.oops();
        }
        env.progress(quality());
      }
      if (kids.every((k) => k.got || travel(t) > k.x + NEAR) && drops.every((d) => d.landed)) env.finish();
    },
    draw(g, t) {
      const dist0 = travel(t);
      const roll = (gap, count, speed, i) => ((((i * gap - dist0 * speed) % (gap * count)) + gap * count) % (gap * count)) - gap;
      night(g, t, 380);
      for (let i = 0; i < 6; i++) { // hills, then houses
        const x = roll(110, 6, 0.25, i);
        poly(g, [[x - 90, 392], [x, 262 + (i % 3) * 22], [x + 90, 392]], '#2c3c78');
      }
      for (let i = 0; i < 5; i++) {
        const x = roll(150, 5, 0.6, i);
        box(g, x - 38, 312, 76, 74, 3, ['#8d3b4a', '#3f6f73', '#7a5a2e'][i % 3]);
        poly(g, [[x - 48, 316], [x, 276], [x + 48, 316]], '#e8effc');
        for (const d of [-18, 18]) box(g, x + d - 9, 332, 18, 20, 3, '#ffd84f');
      }
      g.fillStyle = '#e8effc';
      g.fillRect(0, GROUND + 4, W, H);
      for (const k of kids) {
        const x = SX + k.x - dist0;
        if (x < -50 || x > W + 50) continue;
        const age = k.got ? t - k.got.at : 0;
        const joy = k.got?.right && !k.bad ? Math.abs(Math.sin(age / 80)) * 14 : 0;
        poly(g, [[x - 14, GROUND - 30 - joy], [x + 14, GROUND - 30 - joy], [x + 22, GROUND + 6 - joy], [x - 22, GROUND + 6 - joy]], k.bad ? '#6b4a8f' : '#37a878');
        face(g, x, GROUND - 44 - joy, !k.bad, 1.15);
        if (!k.got) continue;
        if (k.got.twig) twigs(g, x + 24, GROUND - 8, 34);
        else gift(g, x + 24, GROUND - 8, 26, '#e4504a');
        if (age < 700) text(g, !k.got.right ? 'Wrong!' : k.got.score > 0.95 ? 'Perfect!' : k.got.score >= 0.5 ? 'Good!' : 'Close!', clamp(x, 56, W - 56), GROUND - 106 - age * 0.03, 26, k.got.right ? '#ffd84f' : '#ffb3ab', { outline: INK });
      }
      line(g, [[SX, 158], [SX, GROUND]], 'rgba(255,216,79,.35)', 2);
      for (const d of drops) {
        if (d.landed) {
          if (d.stray && t < d.at + FALL + 900) { const x = SX + d.x - dist0; if (d.twig) twigs(g, x, GROUND - 4, 30); else gift(g, x, GROUND - 4, 24, '#e4504a'); }
          continue;
        }
        const p = (t - d.at) / FALL;
        const y = 150 + (GROUND - 40 - 150) * p * p;
        if (d.twig) twigs(g, SX, y, 40);
        else gift(g, SX, y, 30, '#e4504a');
      }
      // Santa, his sleigh and two reindeer
      const y = 112 + Math.sin(t / 190) * 6;
      line(g, [[SX + 40, y + 8], [SX + 205, y - 4]], '#ffd84f', 3);
      for (const [x, k] of [[SX + 104, 0], [SX + 178, 2]]) {
        const dy = y + 2 + Math.sin(t / 130 + k) * 4;
        for (const [a, b] of [[-18, 0], [-10, 2], [14, 1], [21, 3]]) line(g, [[x + a, dy + 8], [x + a + Math.sin(t / 70 + b * 1.6) * 11, dy + 31]], '#7d4e2f', 5);
        g.beginPath();
        g.ellipse(x, dy, 29, 14, 0, 0, Math.PI * 2);
        g.fillStyle = '#a86f45';
        g.fill();
        line(g, [[x + 22, dy - 4], [x + 33, dy - 24]], '#a86f45', 11);
        circle(g, x + 38, dy - 27, 9, '#a86f45');
        circle(g, x + 48, dy - 24, 4, k ? '#ff5a4e' : INK);
        circle(g, x + 39, dy - 30, 2, INK);
        line(g, [[x + 32, dy - 34], [x + 27, dy - 50], [x + 19, dy - 54]], '#e8cfa4', 3);
        line(g, [[x + 28, dy - 45], [x + 37, dy - 53]], '#e8cfa4', 3);
      }
      santa(g, SX - 4, y - 18, 0.72);
      poly(g, [[SX - 50, y - 6], [SX + 34, y + 2], [SX + 44, y + 28], [SX - 38, y + 28]], '#e4504a');
      line(g, [[SX - 48, y + 38], [SX + 44, y + 38], [SX + 56, y + 24]], '#f0b434', 5);
      // the two buttons
      [[8, '#37a878'], [184, '#6b4a8f']].forEach(([x, color], i) => {
        const down = t < pressed[i] + 130 ? 3 : 0;
        box(g, x, 428, 168, 76, 14, INK);
        box(g, x, 422 + down, 168, 76, 14, color);
        face(g, x + 46, 464 + down, !i, 1);
        if (i) twigs(g, x + 118, 460 + down, 50);
        else gift(g, x + 118, 464 + down, 38, '#e4504a');
      });
    },
  };
}

// ---------- Tug of War: every team pulls its own rope, tied to one present ----------
function pullSign(g, x, y, go, s = 1) {
  big(g, x, y, s, () => {
    box(g, -34, -19, 68, 38, 12, INK);
    box(g, -31, -16, 62, 32, 10, go ? '#2f9c62' : '#c93b36');
    text(g, go ? 'PULL' : 'STOP', 0, 1, 20, '#fff');
  });
}
/** env.teams() gives every team as { name, color, mine, members: [{ me, name, color, character, face, pull }] }, updated live.
 * The team's strength is its average, so a bigger team has no advantage. */
function tug(env, r) {
  const FULL = (env.duration / 1000) * 14; // taps nobody reaches: full strength
  const MID = [W / 2, 262];
  let pulls = 0;
  let last = -9999;
  let slip = -9999;
  let at = [0, 0]; // where the present is, from the middle (-1 to 1)
  let drawn = 0;
  // Harder version: one or two stops, at the same moment for everyone.
  const reds = [];
  if (env.twist) {
    const count = r() < 0.5 ? 1 : 2;
    const part = (env.duration - 2200) / count; // each stop has its own part of the round, never right at the start or the end
    for (let i = 0; i < count; i++) {
      const long = 1000 + r() * 400;
      const from = 1300 + i * part + r() * (part - long - 500);
      reds.push([from, from + long]);
    }
  }
  let stopped = false; // for the sound
  const snow = Array.from({ length: 24 }, () => [r() * W, r() * H, 5 + r() * 16]);
  const isRed = (t, slack = 0) => reds.some(([a, b]) => t >= a + slack && t < b);
  const quality = () => clamp(pulls / FULL);
  const pull = () => {
    const t = env.time();
    if (t - last < 45) return;
    last = t;
    if (isRed(t, 350)) { // a moment to react
      slip = t;
      pulls = Math.max(0, pulls - SCORING.tug.redTap);
      env.oops();
    } else if (!isRed(t)) {
      pulls++;
      if (pulls % 5 === 0) env.good(); else env.sfx('swish');
    }
    env.progress(quality());
  };
  /** Teams with their strength, own team first. Your own taps count at once, without waiting for the server. */
  const teams = () => (env.teams?.() ?? [{ name: 'You', color: env.color, mine: true, members: [{ me: true, color: env.color, pull: 0 }] }])
    .map((x) => ({ ...x, power: x.members.reduce((sum, m) => sum + (m.me ? quality() : m.pull), 0) / Math.max(1, x.members.length) }))
    .sort((a, b) => b.mine - a.mine);
  const angle = (i, n) => Math.PI / 2 + (i * Math.PI * 2) / n; // own team at the bottom
  return {
    quality,
    hold: 400, // time to see who won
    won() {
      const all = teams();
      return all[0].power > 0 && all.every((x) => x.power <= all[0].power);
    },
    down: pull,
    key: pull,
    draw(g, t) {
      const now = env.time();
      const all = teams();
      const top = Math.max(...all.map((x) => x.power));
      const goal = [0, 0];
      all.forEach((x, i) => {
        const share = (x.power / Math.max(top, 0.08)) * 1.5;
        goal[0] += Math.cos(angle(i, all.length)) * share;
        goal[1] += Math.sin(angle(i, all.length)) * share;
      });
      const far = Math.max(1, Math.hypot(...goal));
      const step = clamp((now - drawn) / 260);
      drawn = now;
      at = at.map((v, k) => v + (goal[k] / far - v) * step);
      const px = MID[0] + at[0] * 62;
      const py = MID[1] + at[1] * 78;

      const red = isRed(now);
      if (red !== stopped) { stopped = red; env.sfx(red ? 'oops' : 'good'); }
      const ground = red ? '#c9302c' : '#d5e3f3'; // everything turns red: nobody can miss it
      g.fillStyle = ground;
      g.fillRect(0, 0, W, H);
      for (const [x, y, size] of snow) circle(g, x, y, size, red ? '#d64541' : '#e6eff9');
      circle(g, ...MID, 48, red ? '#a82622' : '#b3c9e2');
      circle(g, ...MID, 42, ground);
      const places = all.map((_, i) => [MID[0] + Math.cos(angle(i, all.length)) * 122, MID[1] + Math.sin(angle(i, all.length)) * 158]);
      places.forEach(([x, y], i) => {
        g.beginPath();
        g.ellipse(x, y + 20, 56, 24, 0, 0, Math.PI * 2);
        g.fillStyle = all[i].color;
        g.fill();
      });
      places.forEach(([x, y]) => {
        line(g, [[px, py], [x, y + 8]], '#7a4b26', 9);
        line(g, [[px, py], [x, y + 8]], '#c98f55', 5);
      });
      gift(g, px, py, 44, '#d8433d');
      all.forEach((team, i) => {
        const [x, y] = places[i];
        const n = team.members.length;
        const mine = team.mine ? clamp(1 - (now - last) / 120) * 5 : 0;
        team.members.forEach((m, k) => elf(g, x + (k - (n - 1) / 2) * 34, y + (team.mine && m.me ? mine : 0), 0.5, {
          color: m.color, character: m.character, face: m.face ?? null, mood: team.power > 0 && team.power === top ? 'happy' : 'sad', t: t + k * 130,
        }));
        fitText(g, team.mine ? 'Your team' : team.name, x, y + 38, 18, 100, '#fff', { outline: INK });
      });
      if (red) {
        const since = now - reds.find(([a, b]) => now >= a && now < b)[0];
        big(g, W / 2, 200, 1 + 0.5 * clamp(1 - since / 160), () => { // lands on the rope with a thump
          const corners = (size) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + (i * Math.PI) / 4; return [Math.cos(a) * size, Math.sin(a) * size]; });
          poly(g, corners(118), INK);
          poly(g, corners(111), '#fff');
          poly(g, corners(101), '#e4281f');
          text(g, 'STOP', 0, 2, 64, '#fff');
        });
        text(g, 'Hands off!', W / 2, 40, 38, '#fff', { outline: INK });
      } else if (env.twist) {
        const back = reds.find(([, b]) => now >= b && now < b + 600);
        if (back) text(g, 'PULL!', W / 2, 44, 58, '#24945f', { outline: '#fff' });
        else pullSign(g, W / 2, 28, true, 1.15);
      }
      if (now - slip < 450) text(g, 'SLIP!', W / 2, 350, 38, '#c93b36', { outline: '#fff' });
      else if (!red && now - last < 110) text(g, ['HEAVE', 'HO!'][Math.floor(pulls / 4) % 2], pulls % 2 ? 62 : 298, 350, 28, '#d8433d', { outline: '#fff' });
      if (!pulls && !red) finger(g, 292, 420 + Math.abs(Math.sin(t / 110)) * 18, Math.sin(t / 55) > 0);
    },
  };
}
// ---------- team against team ----------
// What rivals do arrives late and unevenly over the network, so it is only ever shown, never used in the rules:
// quality() depends on nothing but this player's own touches and own clock. The server compares the teams at the end.

/** Follows the teams, own team first. `value` glides to the latest strength, and `lead` compares it with the others' average.
 * `incoming` has the times when a rival did something, for showing it. */
function contest(env, quality) {
  const shown = new Map();
  const incoming = [];
  let last = 0;
  let heard = 0;
  const now = () => (env.teams?.() ?? [])
    .map((x) => ({ ...x, strength: x.members.reduce((sum, m) => sum + (m.me ? quality() : m.pull), 0) / Math.max(1, x.members.length) }))
    .sort((a, b) => b.mine - a.mine);
  const follow = () => {
    const t = env.time(); // goes on after the time is up, while the last results arrive
    const k = 1 - Math.exp(-Math.max(0, t - last) / 220);
    last = t;
    const teams = now().map((team) => {
      const old = shown.get(team.color) ?? 0;
      const value = old + (team.strength - old) * k;
      shown.set(team.color, value);
      return { ...team, value };
    });
    const rivals = teams.filter((x) => !x.mine);
    const sum = rivals.reduce((a, x) => a + x.strength, 0);
    if (sum > heard + 0.03) { heard = sum; incoming.push(t); }
    const all = teams.reduce((a, x) => a + x.value, 0);
    for (const x of teams) x.lead = teams.length > 1 ? x.value - (all - x.value) / (teams.length - 1) : 0;
    return { teams, rivals, incoming };
  };
  const won = () => {
    const all = now();
    return all.length > 0 && all[0].strength > 0 && all.every((x) => x.strength <= all[0].strength);
  };
  return { follow, won };
}
/** One bar shared by the teams: the stronger a team, the bigger its part. */
function powerBar(g, teams) {
  const width = W - 74; // leaves room for the 2x and 3x badge
  const all = teams.reduce((a, x) => a + 0.5 + x.value, 0);
  let x = 12;
  box(g, x - 4, 10, width + 8, 30, 10, INK);
  for (const team of teams) {
    const w = (width * (0.5 + team.value)) / all;
    box(g, x + 1, 14, w - 2, 22, 6, team.color);
    if (team.mine) fitText(g, 'YOU', x + w / 2, 26, 16, w - 10, '#fff', { outline: INK });
    x += w;
  }
}
const crew = (g, team, x, y, s, t) => team.members.forEach((m, i) => {
  elf(g, x + (i - (team.members.length - 1) / 2) * 78 * s, y, s, { color: team.color, character: m.character, face: m.face ?? null, mood: 'happy', t: t + i * 60 });
});

/** In Snowball Fight every rival is red and every friend green, whatever their team's own colour is. */
const FOE = '#e4504a';
const FRIEND = '#2fa866';
function fight(env, r) {
  const HOLES = [0, 1, 2, 3, 4, 5].map((i) => [64 + (i % 3) * 116, i < 3 ? 172 : 344]);
  const step = 620 / env.speed;
  const up = 1250 / env.speed;
  const pops = [];
  for (let at = 300; at + up < env.duration - 100; at += step) {
    const free = [0, 1, 2, 3, 4, 5].filter((h) => !pops.slice(-3).some((p) => p.hole === h));
    pops.push({ at, hole: free[Math.floor(r() * free.length)], who: r(), mate: r() < 0.35 && env.twist, hit: null });
  }
  pops[0].mate = false;
  const total = pops.filter((p) => !p.mate).length;
  let points = 0; // from the hits: the faster each one, the more, without any limit where it stops mattering
  let wrong = 0;
  let missed = 0;
  let ball = null;
  const quality = () => clamp((points - (wrong * SCORING.fight.friend + missed * SCORING.fight.miss) / 100) / total);
  const { follow, won } = contest(env, quality);
  const showing = (p, t) => t >= p.at && t < p.at + up && p.hit === null;
  return {
    quality,
    won,
    down(x, y) {
      const t = env.time();
      const p = pops.find((q) => showing(q, t) && Math.abs(x - HOLES[q.hole][0]) < 54 && y > HOLES[q.hole][1] - 84 && y < HOLES[q.hole][1] + 62);
      ball = { x, y, at: t };
      if (!p) { missed++; env.oops(); return; }
      p.hit = t;
      if (p.mate) { wrong++; env.oops(); return; }
      p.took = (t - p.at) / 1000;
      points += 1 / (1 + p.took / SCORING.fight.halfAt);
      env.good();
    },
    update() { env.progress(quality()); },
    draw(g, t) {
      const { teams, rivals, incoming } = follow();
      const foes = rivals.flatMap((team) => team.members.map((m) => ({ ...m, color: FOE })));
      const mates = (teams[0]?.members || []).filter((m) => !m.me).map((m) => ({ ...m, color: FRIEND }));
      night(g, t, 80);
      HOLES.forEach(([x, y], hole) => {
        const p = pops.find((q) => q.hole === hole && t >= q.at && t < (q.hit === null ? q.at + up : q.hit + 380));
        const list = p?.mate ? mates : foes;
        const who = p && list[Math.floor(p.who * list.length)];
        if (who) {
          const rise = p.hit === null ? Math.min(1, (t - p.at) / 130, (p.at + up - t) / 130) : 1 - clamp((t - p.hit - 180) / 200);
          g.save();
          g.beginPath();
          g.rect(x - 62, y - 100, 124, 122);
          g.clip();
          if (p.mate) circle(g, x, y - 30 + (1 - rise) * 105, 60, 'rgba(120,235,165,.35)');
          if (p.mate) ornament(g, 'heart', x + 44, y - 66 + (1 - rise) * 105, 15); // also for those who can't tell red from green
          elf(g, x, y + (1 - rise) * 105, 0.72, { color: who.color, character: who.character, face: who.face ?? null, mood: p.hit === null ? 'happy' : 'sad', t: 0 });
          if (p.hit !== null) for (let i = 0; i < 7; i++) circle(g, x + Math.cos(i * 0.9) * (6 + (t - p.hit) / 12), y - 12 + Math.sin(i * 0.9) * (6 + (t - p.hit) / 12), 8, '#fff');
          g.restore();
        }
        box(g, x - 54, y + 18, 108, 46, 16, '#aebfdc');
        box(g, x - 54, y + 14, 108, 44, 16, who ? who.color : '#fff');
        if (who) fitText(g, p.mate ? 'FRIEND' : who.name, x, y + 37, p.mate ? 25 : 20, 96, '#fff', { outline: INK });
        if (who && p.took !== undefined) text(g, `${p.took.toFixed(2)} s`, x, y - 78, 26, '#ffd84f', { outline: INK });
        if (who && p.mate && p.hit !== null) mark(g, false, x, y - 40, 20);
      });
      elf(g, W / 2, 478, 0.6, { color: FRIEND, mood: 'happy', t: 0 });
      if (ball && t - ball.at < 170) {
        const p = (t - ball.at) / 170;
        circle(g, W / 2 + 28 + (ball.x - W / 2 - 28) * p, 455 + (ball.y - 455) * p, 15 - p * 5, '#fff');
      }
      // what the rivals throw lands on the edges, so it never covers a target
      incoming.forEach((at, i) => { if (t - at < 900) for (let j = 0; j < 4; j++) circle(g, (i % 2 ? W : 0) + (j - 1.5) * 9, 90 + ((i * 137) % 330) + (j % 2) * 14 + (t - at) / 30, 12 * (1 - (t - at) / 900), '#fff'); });
      powerBar(g, teams.map((team) => ({ ...team, color: team.mine ? FRIEND : FOE })));
    },
  };
}

/** How far each yard is from clean (0-1), from teams as { id, work, thrown }. Keep the same as `yardStrengths` in src/logic.js. */
export const yardSnow = (teams) => teams.map((team) => {
  const landed = teams.reduce((sum, x) => sum + (x === team ? 0 : x.thrown[team.id] ?? 0), 0) / Math.max(1, teams.length - 1);
  const start = SCORING.shovel.startPoints / 100;
  return Math.min(1, Math.round(100 * (1 - start - (1 - start) * (team.work - (landed * SCORING.shovel.rivalSnow) / 100))) / 100);
});
/** Opens over a yard in the harder version, and snow bounces off. `open` is 0-1. */
function umbrella(g, x, y, size, open) {
  const w = size * (0.15 + 0.85 * open);
  line(g, [[x, y - size * 0.5], [x, y + size * 0.5]], '#8a5a34', 5);
  [[1, '#e4504a'], [0.62, '#fff'], [0.24, '#e4504a']].forEach(([part, color]) => {
    g.beginPath();
    g.ellipse(x, y - size * 0.1, w * part, size * 0.75, 0, Math.PI, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  });
  circle(g, x, y - size * 0.85, 4, '#ffd84f');
}
/** The cleanest yard wins. A swipe throws a shovelful over the fence, into the yard it points at. */
function shovel(env, r) {
  const REST = 200; // nobody shovels faster than this, so a quicker screen is no help
  const n = Math.ceil(env.duration / (env.twist ? 250 : 210)); // more than people manage
  const FENCE = 190;
  const OPENING = 250; // an umbrella stops nothing before it is open
  const throws = [];
  const sent = {}; // shovelfuls into each team's yard
  const startSnow = SCORING.shovel.startSnow;
  const mostOut = SCORING.shovel.mostOut;
  const FEWEST = startSnow - mostOut; // a yard never has less snow than this
  /** The snow to draw in a yard that is this far from clean. */
  const pile = (snow) => startSnow + mostOut * (snow / (1 - SCORING.shovel.startPoints / 100) - 1);
  const landing = []; // the rivals' snow that is on its way here, for showing it
  const heard = new Map();
  const shown = new Map();
  let done = 0;
  let from = null;
  let last = -9999;
  let pick = null; // with the arrow keys
  let drawn = 0;
  // Harder version: umbrellas open over the yards, by place and not by team, so that everyone has as many chances.
  const covers = [];
  if (env.twist) {
    for (let at = 900 + r() * 500; at < env.duration - 600;) {
      const until = at + 750 + r() * 250;
      covers.push({ at, until, spot: r() });
      at = until + 1000 + r() * 400;
    }
  }
  const quality = () => clamp(done / n);
  const thrown = () => Object.fromEntries(Object.entries(sent).map(([id, x]) => [id, x / n]));
  /** Everyone's yard, own team first. The rules above never use this: news about rivals can be late. */
  const yards = () => {
    const own = thrown();
    const teams = (env.teams?.() ?? []).sort((a, b) => b.mine - a.mine);
    const average = (team, key) => team.members.reduce((sum, m) => sum + (key(m) || 0), 0) / Math.max(1, team.members.length);
    const all = teams.map((team) => ({
      ...team,
      work: average(team, (m) => (m.me ? quality() : m.pull)),
      thrown: Object.fromEntries(teams.map((x) => [x.id, average(team, (m) => (m.me ? own : m.thrown)?.[x.id])])),
    }));
    const snow = yardSnow(all);
    return all.map((x, i) => ({ ...x, snow: snow[i] }));
  };
  const rivalTeams = () => (env.teams?.() ?? []).filter((x) => !x.mine);
  const coverOf = (i, count, t) => covers.find((c) => t >= c.at && t < c.until && Math.floor(c.spot * count) === i);
  const dig = (aim) => { // aim: 0 is the left end of the fence, 1 the right end
    const t = env.time();
    if (t - last < REST || done === n) return;
    last = t;
    const rivals = rivalTeams();
    const i = Math.min(rivals.length - 1, Math.floor(clamp(aim) * rivals.length));
    const cover = coverOf(i, rivals.length, t);
    const ok = !cover || t < cover.at + OPENING;
    throws.push({ at: t, i, ok });
    if (!ok) return env.oops();
    done++;
    if (rivals[i]) sent[rivals[i].id] = (sent[rivals[i].id] ?? 0) + 1;
    if (done % 4 === 0) env.good(); else env.sfx('swish');
  };
  return {
    quality,
    thrown,
    hold: 400, // time to see whose yard is the cleanest
    won() {
      const all = yards();
      return all.length > 0 && all[0].work > 0 && all.every((x) => !x.work || x.snow >= all[0].snow);
    },
    down: (x, y) => { from = [x, y]; },
    move(x, y) { // one swipe, one shovelful
      if (!from) return;
      const dx = x - from[0];
      const dy = y - from[1];
      if (dy > -20 || Math.hypot(dx, dy) < 56) return; // long enough to see where it points
      const reach = Math.max(1, (from[1] - FENCE) / -dy);
      const aim = (from[0] + dx * reach) / W;
      from = null;
      pick = null;
      dig(aim);
    },
    up: () => { from = null; },
    key(d) {
      const count = Math.max(1, rivalTeams().length);
      pick = Math.min(pick ?? Math.floor(count / 2), count - 1);
      if (d === 'left') pick = Math.max(0, pick - 1);
      else if (d === 'right') pick = Math.min(count - 1, pick + 1);
      else if (d === 'up' || d === 'space') dig((pick + 0.5) / count);
    },
    update() { env.progress(quality(), thrown()); },
    draw(g, t) {
      const now = env.time(); // goes on after the time is up, while the last results arrive
      const ease = 1 - Math.exp(-Math.max(0, now - drawn) / 220);
      drawn = now;
      const teams = yards().map((team) => {
        const old = shown.get(team.id) ?? startSnow;
        const depth = old + (pile(team.snow) - old) * ease;
        shown.set(team.id, depth);
        return { ...team, depth, value: clamp(1 - (depth - FEWEST) / (mostOut * 1.5)) };
      });
      const rivals = teams.filter((x) => !x.mine);
      const mine = teams[0];
      const cleanest = Math.min(...teams.map((x) => x.snow));
      const wide = W / Math.max(1, rivals.length);
      const middle = (i) => wide * (i + 0.5);
      rivals.forEach((team, i) => { // a new shovelful is on its way here
        const share = team.thrown[mine?.id] ?? 0;
        if (share > (heard.get(team.id) ?? 0) + 0.02) { heard.set(team.id, share); landing.push({ at: now, i }); }
      });

      night(g, t, 190);
      const size = Math.min(56, wide * 0.42);
      rivals.forEach((team, i) => {
        const top = 150 + (startSnow - team.depth) * 0.4;
        const hit = throws.findLast((x) => x.i === i && x.ok);
        const bump = hit && now - hit.at > 380 ? Math.max(0, 1 - (now - hit.at - 380) / 160) * 7 : 0;
        crew(g, team, middle(i), top - 14, rivals.length > 2 ? 0.26 : 0.4, t);
        box(g, wide * i + 5, top - bump, wide - 10, 232 - top + bump, 16, '#fff');
        const cover = coverOf(i, rivals.length, now);
        if (cover) umbrella(g, middle(i), top - 24, size, Math.min(1, (now - cover.at) / OPENING, (cover.until - now) / 120));
      });
      for (let i = 0; i < 13; i++) { // the fence
        box(g, i * 29 + 1, 196, 21, 54, 4, '#a8683a');
        poly(g, [[i * 29 + 1, 199], [i * 29 + 11.5, 186], [i * 29 + 22, 199]], '#a8683a');
      }
      box(g, -5, 210, W + 10, 30, 0, '#8a5230');
      rivals.forEach((team, i) => {
        box(g, wide * i + 5, 212, wide - 10, 26, 8, team.color);
        if (pick === i) { g.strokeStyle = '#ffd84f'; g.lineWidth = 4; g.strokeRect(wide * i + 4, 211, wide - 8, 28); }
        fitText(g, `${done && team.snow === cleanest ? '★ ' : ''}${team.name}`, middle(i), 226, 17, wide - 18, '#fff', { outline: INK });
      });
      g.fillStyle = '#6f93b8';
      g.fillRect(0, 248, W, H - 248);
      const top = 345 + (startSnow - (mine?.depth ?? startSnow)) * 1.05;
      const lift = Math.max(0, 1 - (now - last) / 180);
      elf(g, 84, top - 26, 0.9, { color: env.color, mood: 'happy', t: 0 });
      line(g, [[122, top - 34], [178, top + 8 - lift * 74]], '#8a5a3c', 8);
      box(g, 166, top - 4 - lift * 74, 46, 26, 7, '#e4504a');
      g.beginPath();
      g.ellipse(W / 2, top + 210, 250, 212, 0, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
      const clump = (x, y, r0, color) => { for (let j = 0; j < 4; j++) circle(g, x + (j - 1.5) * 9, y + (j % 2) * 9, r0, color); };
      for (const { at, i, ok } of throws) {
        const p = (now - at) / 480;
        const x = middle(Math.max(0, i));
        if (p < 1) clump(190 + (x - 190) * p, top - 40 + (150 - top + 40) * p - Math.sin(p * Math.PI) * 50, 12 - p * 5, '#fff');
        else if (!ok && p < 2) clump(x + (p - 1) * 30, 130 + (p - 1) ** 2 * 260, 7, '#fff'); // bounced off
      }
      for (const { at, i } of landing) {
        const p = (now - at) / 520;
        if (p < 1) clump(middle(i) + (250 + ((i * 53) % 80) - middle(i)) * p, 150 + (top + 20 - 150) * p - Math.sin(p * Math.PI) * 60, 12, '#dbe8f6');
      }
      if (done && mine?.snow === cleanest) text(g, '★ Cleanest!', 262, 266, 20, '#ffd84f', { outline: INK });
      if (throws.length && !throws.at(-1).ok && now - last < 500) text(g, 'Blocked!', W / 2, 300, 30, '#ffd84f', { outline: INK });
      if (!throws.length) { // swipes at one yard after another
        const p = (t % 900) / 900;
        const x = middle(Math.floor(t / 900) % Math.max(1, rivals.length));
        finger(g, W / 2 + (x - W / 2) * p * 0.6, 450 - p * 150, true);
      }
      powerBar(g, teams);
    },
  };
}

// ---------- Kuura's Night Flight ----------
/** Our own reindeer: Kuura has frosty pale fur, a blue scarf and a little bell. Faces right. */
function kuura(g, x, y, t, scarf = true, bell = true) {
  const fur = '#dccfbd';
  for (const [a, k] of [[-15, 0], [-8, 2], [11, 1], [17, 3]]) line(g, [[x + a, y + 5], [x + a + Math.sin(t / 70 + k * 1.6) * 9, y + 22]], '#a08d76', 4);
  circle(g, x - 22, y - 4, 5, '#fff'); // tail
  g.beginPath();
  g.ellipse(x, y, 23, 11, 0, 0, Math.PI * 2);
  g.fillStyle = fur;
  g.fill();
  line(g, [[x + 16, y - 4], [x + 25, y - 19]], fur, 9);
  g.beginPath();
  g.ellipse(x + 31, y - 23, 10, 7, 0.25, 0, Math.PI * 2);
  g.fill();
  circle(g, x + 40, y - 20, 3.2, INK);
  circle(g, x + 31, y - 26, 1.8, INK);
  for (const k of [0, 6]) line(g, [[x + 26 + k, y - 29], [x + 22 + k, y - 42], [x + 15 + k, y - 46]], '#8a6a48', 2.5);
  line(g, [[x + 23, y - 37], [x + 30, y - 44]], '#8a6a48', 2.5);
  if (scarf) kuuraScarf(g, x, y, t);
  if (bell) circle(g, x + 21, y - 5, 3, '#f0b434');
}
function kuuraScarf(g, x, y, t) {
  line(g, [[x + 17, y - 10], [x + 7 - Math.sin(t / 90) * 3, y - 17 + Math.sin(t / 60) * 2]], '#4a93e0', 4); // in the wind
  line(g, [[x + 16, y - 9], [x + 26, y - 13]], '#4a93e0', 6);
}
/** The parts that a hit knocks off, in order: `hit` is the hit that takes it, `at` its middle (for spinning away). */
const SLEIGH_PARTS = [
  { hit: 1, at: [-52, 3], draw: (g, color) => poly(g, [[-62, -10], [-44, -8], [-40, 16], [-54, 16]], color) },
  { hit: 1, at: [-33, -7], draw: (g) => line(g, [[-62, -10], [-4, -4]], '#ffd84f', 3) },
  { hit: 2, at: [-46, 21], draw: (g) => { line(g, [[-44, 16], [-44, 24]], '#f0b434', 3); line(g, [[-60, 24], [-29, 24]], '#f0b434', 4); } },
  { hit: 3, at: [-32, -41], draw: (g) => big(g, -30, -20, 0.5, () => santaHat(g)) },
  { hit: 4, at: [-8, 20], draw: (g) => { line(g, [[-14, 16], [-14, 24]], '#f0b434', 3); line(g, [[-29, 24], [2, 24], [12, 14]], '#f0b434', 4); } },
  { hit: 5, at: [54, -12], draw: (g, color, t) => kuuraScarf(g, 34, 0, t) },
  { hit: 6, at: [-10, 5], draw: (g, color) => poly(g, [[-22, -6], [-4, -4], [4, 16], [-19, 16]], color) },
  { hit: 7, at: [15, -4], draw: (g) => { line(g, [[-2, -2], [32, -6]], '#ffd84f', 2.5); circle(g, 55, -5, 3, '#f0b434'); } },
];
/** Santa in his sleigh, pulled by Kuura, missing whatever `hits` hits have knocked off.
 * (0, 0) is the middle of the part a missile can hit. */
function nightSleigh(g, t, color, hits) {
  const kept = (part) => part.hit > hits;
  const reins = kept(SLEIGH_PARTS[7]);
  if (reins) line(g, [[-2, -2], [32, -6]], '#ffd84f', 2.5);
  else line(g, [[-2, -2], [8, 6 + Math.sin(t / 120) * 3]], '#ffd84f', 2.5); // snapped
  kuura(g, 34, 0, t, kept(SLEIGH_PARTS[5]), reins);
  santa(g, -30, -20, 0.5, kept(SLEIGH_PARTS[3]));
  poly(g, [[-44, -8], [-22, -6], [-19, 16], [-40, 16]], color);
  for (const part of SLEIGH_PARTS) if (part !== SLEIGH_PARTS[5] && part !== SLEIGH_PARTS[3] && part !== SLEIGH_PARTS[7] && kept(part)) part.draw(g, color, t);
  for (let k = 0; k < hits; k++) circle(g, -40 + ((k * 23) % 34), -1 + ((k * 7) % 12), 4 + (k % 3), 'rgba(27,33,69,.45)'); // soot
}
/** A missile with its tip at (x, y), pointing along `angle`. The yellow eye blinks while it follows the sleigh. */
function missile(g, x, y, angle, t, eye) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  poly(g, [[-30, -4], [-42 - Math.sin(t / 25) * 6, 0], [-30, 4]], '#ffae2e');
  poly(g, [[-24, -5], [-34, -12], [-34, -4]], '#4b5575');
  poly(g, [[-24, 5], [-34, 12], [-34, 4]], '#4b5575');
  box(g, -32, -5, 24, 10, 4, '#f4f1ea');
  for (const k of [-24, -16]) box(g, k, -5, 4, 10, 0, '#d8433d');
  poly(g, [[-9, -5], [0, 0], [-9, 5]], '#d8433d');
  if (eye) circle(g, -12, 0, 2.6, '#ffd84f');
  g.restore();
}
function launcher(g, x, aim, light) {
  g.save();
  g.translate(x, 456);
  g.rotate(aim);
  box(g, -4, -6, 30, 12, 5, '#4b5575');
  g.restore();
  box(g, x - 20, 452, 40, 16, 7, '#3a4466');
  box(g, x - 22, 449, 44, 7, 4, '#fff');
  circle(g, x, 461, 3.5, light ? '#ff5a4e' : '#5a2430');
}
/** Missiles rise from the ground, aimed at where the sleigh is when they fire, and burst as harmless fireworks
 * just after they fly past. So a sleigh that stays still is hit by every one, and moving after a launch dodges it.
 * In the harder version they follow the sleigh for part of the way, so it is best to keep moving. */
function flight(env, r) {
  const n = 7;
  const BASE = 452; // where the missiles start
  const v = 0.3 * env.speed; // units per ms
  const turn = 0.0035 * env.speed; // radians per ms, while following the sleigh
  const follow = env.twist ? 0.4 : 0; // the part of its way a missile follows the sleigh
  const warn = 700 / env.speed; // the launcher blinks this long before it fires
  const first = 1100;
  // The longest flight (corner to corner, 500 units) is over in 1670 ms at normal speed, so this leaves time to finish.
  const last = env.duration - 2400 / env.speed;
  const [RX, RY] = [57, 28]; // the part of the sleigh a missile tip can hit
  const [X0, X1, Y0, Y1] = [70, W - 80, 96, 280]; // where the sleigh can fly
  let prev = W / 2;
  const missiles = Array.from({ length: n }, (_, i) => {
    let x;
    do x = 30 + r() * (W - 60); while (Math.abs(x - prev) < 70); // never twice from the same place
    prev = x;
    return { at: first + ((last - first) * i) / (n - 1), x0: x, state: 'wait', trail: [] };
  });
  let sx = W / 2 - 10;
  let sy = 190;
  let tx = sx; // where the finger wants the sleigh
  let ty = sy;
  let grab = null; // the steering finger, and where it and the sleigh were when it touched
  const keys = new Set();
  let touched = false;
  let dodged = 0;
  let hitAt = -9999;
  let hits = 0;
  const debris = []; // parts and splinters flying off the sleigh
  let at = 0;
  const quality = () => (touched ? dodged / n : 0);
  function launch(m) {
    const d = Math.hypot(sx - m.x0, sy - BASE);
    Object.assign(m, { state: 'fly', x: m.x0, y: BASE, dir: Math.atan2(sy - BASE, sx - m.x0), flown: 0, fuse: d + 25, follow: d * follow });
    m.aim = m.dir;
    env.sfx('swish');
  }
  /** The parts this hit knocks off fly away from the missile, with a few splinters. */
  function breakOff(m, now) {
    const away = (x, y, push) => {
      const d = Math.hypot(x - m.x, y - m.y) || 1;
      return { vx: ((x - m.x) / d) * push + (r() - 0.5) * 0.08, vy: ((y - m.y) / d) * push - 0.12 - r() * 0.08 };
    };
    for (const part of SLEIGH_PARTS.filter((p) => p.hit === hits)) {
      debris.push({ part, x: sx + part.at[0], y: sy + part.at[1], ...away(sx + part.at[0], sy + part.at[1], 0.2), spin: (r() - 0.5) * 0.024, born: now });
    }
    for (let k = 0; k < 3 + hits; k++) {
      const a = r() * Math.PI * 2;
      debris.push({ x: m.x, y: m.y, vx: Math.cos(a) * 0.18, vy: Math.sin(a) * 0.18 - 0.1, spin: (r() - 0.5) * 0.04, born: now, size: 6 + r() * 8 });
    }
  }
  function fly(m, now) {
    if (m.flown < m.follow) {
      const want = Math.atan2(sy - m.y, sx - m.x) - m.dir;
      m.dir += clamp(Math.atan2(Math.sin(want), Math.cos(want)), -turn * 5, turn * 5);
    }
    m.x += Math.cos(m.dir) * v * 5;
    m.y += Math.sin(m.dir) * v * 5;
    m.flown += v * 5;
    if (now - (m.trail.at(-1)?.at ?? -99) >= 30) {
      m.trail.push({ x: m.x, y: m.y, at: now });
      if (m.trail.length > 16) m.trail.shift();
    }
    if (((m.x - sx) / RX) ** 2 + ((m.y - sy) / RY) ** 2 <= 1) {
      Object.assign(m, { state: 'hit', end: now });
      hitAt = now;
      hits++;
      breakOff(m, now);
      env.oops();
    } else if (m.flown >= m.fuse) {
      Object.assign(m, { state: 'pop', end: now });
      dodged++;
      env.good();
    }
  }
  const KEYS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  return {
    quality,
    // The finger can be anywhere: the sleigh moves as much as the finger does, so it is never hidden under it.
    down: (px, py, id) => { touched = true; grab = { id, px, py, tx, ty }; },
    move(px, py, id) {
      if (grab?.id !== id) return;
      tx = clamp(grab.tx + (px - grab.px) * 1.2, X0, X1);
      ty = clamp(grab.ty + (py - grab.py) * 1.2, Y0, Y1);
    },
    up: (id) => { if (grab?.id === id) grab = null; },
    key: (d) => { if (KEYS[d]) { touched = true; keys.add(d); } },
    keyUp: (d) => { keys.delete(d); },
    update(t) {
      for (; at + 5 <= t; at += 5) {
        for (const d of keys) {
          tx = clamp(tx + KEYS[d][0] * 2.4, X0, X1);
          ty = clamp(ty + KEYS[d][1] * 2.4, Y0, Y1);
        }
        // The sleigh glides after the finger, up to its top speed.
        const d = Math.hypot(tx - sx, ty - sy);
        if (d > 0.01) {
          const step = Math.min(4, d * 0.07);
          sx += ((tx - sx) / d) * step;
          sy += ((ty - sy) / d) * step;
        }
        for (const m of missiles) {
          if (m.state === 'wait' && at >= m.at) launch(m);
          if (m.state === 'fly') fly(m, at);
        }
      }
      env.progress(quality());
      if (t > Math.max(...missiles.map((m) => m.end ?? Infinity)) + 350) env.finish(); // after the last burst
    },
    draw(g, t) {
      const roll = (gap, count, speed, i) => ((((i * gap - t * speed) % (gap * count)) + gap * count) % (gap * count)) - gap;
      night(g, t, H);
      circle(g, 296, 66, 28, CREAM);
      circle(g, 286, 58, 6, 'rgba(27,33,69,.12)');
      circle(g, 304, 76, 4, 'rgba(27,33,69,.12)');
      for (let i = 0; i < 6; i++) { // the land rolls by: the sleigh flies to the right
        const x = roll(110, 6, 0.03, i);
        poly(g, [[x - 95, 470], [x, 372 + (i % 3) * 22], [x + 95, 470]], '#2c3c78');
      }
      for (let i = 0; i < 8; i++) {
        const x = roll(60, 8, 0.09, i);
        poly(g, [[x, 428 - (i % 3) * 10], [x + 17, 464], [x - 17, 464]], '#1f5a3d');
      }
      g.fillStyle = '#e8effc';
      g.fillRect(0, 462, W, H - 462);
      for (const m of missiles) {
        if (t < m.at - warn || t > m.at + 600) continue;
        const waiting = m.state === 'wait';
        const light = waiting && Math.floor(t / 110) % 2 === 0;
        launcher(g, m.x0, waiting ? Math.atan2(sy - BASE, sx - m.x0) : m.aim, light);
        if (light) {
          poly(g, [[m.x0, 400], [m.x0 + 18, 431], [m.x0 - 18, 431]], '#ffd84f');
          text(g, '!', m.x0, 420, 22, INK);
        }
      }
      for (const m of missiles) {
        if (m.state === 'wait') continue;
        for (const p of m.trail) {
          const age = t - p.at;
          if (age >= 0 && age < 500) circle(g, p.x, p.y, 3 + age / 70, `rgba(225,230,245,${(0.55 * (1 - age / 500)).toFixed(2)})`);
        }
        if (m.state === 'fly') missile(g, m.x, m.y, m.dir, t, m.flown < m.follow && Math.floor(t / 90) % 2 === 0);
        const age = t - m.end;
        if (m.state === 'pop' && age < 700) { // a harmless firework
          for (let k = 0; k < 12; k++) {
            const a = (k * Math.PI) / 6;
            circle(g, m.x + Math.cos(a) * age * 0.09, m.y + Math.sin(a) * age * 0.09 + age * age * 0.00004, 4 * (1 - age / 700), COLORS[k % 6]);
          }
        }
        if (m.state === 'hit' && age < 450) {
          star(g, m.x, m.y, 18 + age * 0.06, '#ff8a3d');
          star(g, m.x, m.y, 10 + age * 0.03, '#ffe27a');
        }
      }
      for (let k = 0; k < Math.min(hits, 5); k++) { // a battered sleigh trails smoke
        const p = ((t / 900 + k / 5) % 1);
        circle(g, sx - 50 - p * 90, sy - 4 - p * 26 + Math.sin(t / 200 + k) * 4, 5 + p * 12, `rgba(90,96,120,${(0.5 * (1 - p)).toFixed(2)})`);
      }
      const age = t - hitAt;
      const shake = age < 500 ? Math.sin(t / 22) * 6 * (1 - age / 500) : 0;
      g.save();
      g.translate(sx + shake, sy + Math.sin(t / 190) * 3);
      g.rotate(clamp((ty - sy) * 0.004, -0.2, 0.2) + shake * 0.02);
      nightSleigh(g, t, env.color, hits);
      g.restore();
      for (const d of debris) { // flies off, spinning, and falls
        const a = t - d.born;
        if (a < 0 || a > 1800) continue;
        g.save();
        g.translate(d.x + d.vx * a, d.y + d.vy * a + 0.0005 * a * a);
        g.rotate(d.spin * a);
        if (d.part) {
          g.translate(-d.part.at[0], -d.part.at[1]);
          d.part.draw(g, env.color, t);
        } else box(g, -d.size / 2, -2, d.size, 4, 1, d.size > 10 ? env.color : '#a86f45');
        g.restore();
      }
      const word = ['KABOOM!', 'CRASH!', 'BOOM!', 'CRUNCH!', 'BANG!', 'YIKES!', 'KAPUT!'][hits - 1];
      if (age < 650) fitText(g, word, clamp(sx, 90, W - 90), Math.max(66, sy - 70) - age * 0.03, 36, '#ffd84f', { outline: INK });
      if (!touched && t < first + 1500) {
        text(g, 'Drag to fly', W / 2, 310, 30, '#ffd84f', { outline: INK });
        finger(g, W / 2 + Math.sin(t / 260) * 50, 368 + Math.cos(t / 260) * 18, true);
      }
      missiles.forEach((m, i) => {
        const x = W / 2 - 90 + i * 30;
        circle(g, x, 26, 11, 'rgba(27,33,69,.4)');
        if (m.end !== undefined) mark(g, m.state === 'pop', x, 26, 11);
      });
    },
  };
}

// ---------- Family Photo: one tap, one picture. The relatives cannot all look good for long ----------
/** Faces that ruin a photo, drawn in the face window of the elf (about 44 x 36 around 0, -6). */
const FACES = {
  blink(g) {
    for (const d of [-10, 10]) line(g, [[d - 6, -9], [d, -6], [d + 6, -9]], INK, 3.5);
    line(g, [[-5, 4], [5, 4]], INK, 3);
  },
  tongue(g) {
    for (const d of [-1, 1]) { circle(g, d * 10, -10, 7, '#fff'); circle(g, d * 6, -8, 3, INK); } // cross-eyed
    box(g, -10, -1, 20, 7, 3, INK);
    box(g, -6, 1, 12, 20, 6, '#ee5f7f');
    line(g, [[0, 4], [0, 14]], '#b93a5b', 2);
  },
  yawn(g) {
    for (const d of [-1, 1]) line(g, [[d * 15, -16], [d * 6, -12]], INK, 3.5);
    g.beginPath();
    g.ellipse(0, 2, 11, 13, 0, 0, Math.PI * 2);
    g.fillStyle = INK;
    g.fill();
    circle(g, 0, 9, 6, '#ee5f7f');
  },
  sneeze(g, t) {
    for (const d of [-1, 1]) line(g, [[d * 15, -15], [d * 6, -10], [d * 15, -5]], INK, 3.5);
    circle(g, 0, 4, 6, INK);
    for (let i = 0; i < 9; i++) {
      const p = (t / 380 + i / 9) % 1;
      circle(g, (i - 4) * 9 * p * 1.6, 6 + p * 34, 3 + (i % 3), '#a9dcf5');
    }
  },
  phone(g) {
    for (const d of [-10, 10]) { circle(g, d, -8, 6, '#fff'); circle(g, d, -4, 3, INK); line(g, [[d - 7, -12], [d + 7, -12]], INK, 3); }
    box(g, -13, 3, 26, 34, 5, INK);
    box(g, -10, 7, 20, 25, 2, '#8fd6ff');
  },
};
function bigCat(g, x, y, t) {
  const c = '#6b5a72';
  line(g, [[x - 66, y + 4], [x - 96, y - 30], [x - 88, y - 82 + Math.sin(t / 130) * 8]], c, 17);
  for (const k of [-46, -22, 24, 48]) line(g, [[x + k, y + 20], [x + k + Math.sin(t / 80 + k) * 12, y + 72]], c, 17);
  g.beginPath();
  g.ellipse(x, y, 78, 44, 0, 0, Math.PI * 2);
  g.fillStyle = c;
  g.fill();
  for (const k of [-30, -6, 18]) line(g, [[x + k, y - 36], [x + k + 4, y - 8]], '#4f4257', 7);
  poly(g, [[x + 50, y - 50], [x + 52, y - 92], [x + 78, y - 68]], c);
  poly(g, [[x + 112, y - 50], [x + 112, y - 92], [x + 84, y - 68]], c);
  circle(g, x + 81, y - 40, 36, c);
  for (const d of [-14, 14]) { circle(g, x + 81 + d, y - 46, 8, '#ffe27a'); box(g, x + 79 + d, y - 53, 4, 14, 2, INK); }
  poly(g, [[x + 75, y - 32], [x + 87, y - 32], [x + 81, y - 25]], '#ee86b0');
  line(g, [[x + 71, y - 18], [x + 81, y - 23], [x + 91, y - 18]], INK, 3);
  box(g, x + 46, y - 12, 62, 11, 5, '#e4504a');
}
function photo(env, r) {
  const REVEAL = 1000; // time to laugh at the photo
  const spots = env.twist ? [[118, 408, 1], [66, 222, 0.86], [180, 206, 0.86], [294, 222, 0.86], [250, 408, 1]] : [[102, 398, 1.08], [98, 214, 1], [262, 214, 1], [258, 398, 1.08]];
  const looks = shuffle([1, 3, 4, 7, 8, 9], r); // not the ones whose face hides behind glasses or a beard
  const colors = shuffle(COLORS.filter((c) => c !== env.color).slice(0, 5), r);
  const people = spots.map(([x, y, s], i) => ({ x, y, s, color: i ? colors[i - 1] : env.color, character: i ? looks[i - 1] : undefined, bad: [] }));
  // Between the good moments somebody always looks silly. One of them is the last to pull it together.
  const windows = [];
  for (let from = 0, first = true; from < env.duration; first = false) {
    const len = (first ? 1500 + r() * 500 : 1300 + r() * 500) / env.speed;
    const [a, b, ...rest] = shuffle(people, r);
    const spoil = (p, x, y) => p.bad.push({ from: from + len * x, to: from + len * y, face: Object.keys(FACES)[Math.floor(r() * 5)] });
    spoil(a, 0, 0.55 + r() * 0.25);
    spoil(b, first ? 0 : 0.3 + r() * 0.2, 1);
    for (const p of rest) { const x = first ? 0 : r() * 0.3; const y = 0.5 + r() * 0.35; if (r() < 0.75 || first) spoil(p, x, y); }
    const good = (env.twist ? 680 : 820) / env.speed;
    windows.push([from + len, from + len + good]);
    from += len + good;
  }
  // In the harder version a cat strolls through one of the good moments.
  const catAt = (windows[1][0] + windows[1][1]) / 2;
  const catX = (t) => W / 2 + ((t - catAt) / 1500) * 620;
  const hidden = (p, t) => env.twist && p.y > 300 && Math.abs(catX(t) - p.x) < 78;
  const faceOf = (p, t) => p.bad.find((b) => t >= b.from && t < b.to)?.face;
  let snap = null;
  let spoilt = 0;
  let q = 0;
  const tap = () => {
    const t = env.time();
    if (snap !== null || t < 600) return; // the camera wakes up
    snap = t;
    spoilt = people.filter((p) => faceOf(p, t) || hidden(p, t)).length;
    q = (SCORING.photo.spoilt[spoilt] ?? SCORING.photo.spoilt.at(-1)) / 100;
    const smile = windows.find(([from, to]) => t >= from && t < to);
    if (!spoilt && smile) {
      const took = t - smile[0]; // how long everybody had been smiling
      q *= 1 - (SCORING.photo.slow / 100) * (took / (smile[1] - smile[0]));
    }
    env.sfx('swish');
    if (spoilt) env.oops(); else env.good();
    env.progress(q);
  };
  const scene = (g, t) => {
    room(g, '#7a3a56', '#4c2740');
    box(g, 20, 40, 66, 80, 4, '#24315f'); // a window with snow
    for (let i = 0; i < 8; i++) circle(g, 28 + (i * 23) % 52, 46 + (i * 31 + t / 40) % 68, 2.5, '#fff');
    line(g, [[53, 40], [53, 120]], CREAM, 4);
    box(g, 17, 37, 72, 86, 4);
    g.strokeStyle = CREAM;
    g.lineWidth = 5;
    g.stroke();
    for (const [y, w] of [[150, 74], [112, 58], [78, 42]]) poly(g, [[180 - w, y], [180 + w, y], [180, y - 62]], '#2b8a5b');
    star(g, 180, 18, 14, '#ffd84f');
    g.beginPath();
    g.ellipse(W / 2, 470, 170, 28, 0, 0, Math.PI * 2);
    g.fillStyle = '#a8434f';
    g.fill();
    for (const p of [...people].sort((a, b) => a.y - b.y)) {
      const f = faceOf(p, t);
      elf(g, p.x, p.y, p.s, { color: p.color, mood: f ? 'sad' : 'happy', t: 0, look: f ? (c) => FACES[f](c, t) : null, ...(p.character !== undefined && { character: p.character }) });
    }
    if (env.twist && Math.abs(t - catAt) < 850) bigCat(g, catX(t), 394, t);
  };
  return {
    quality: () => q,
    down: tap,
    key: tap,
    update(t) { if (snap !== null && t >= snap + REVEAL) env.finish(); },
    draw(g, t) {
      if (snap === null) {
        scene(g, t);
        for (const [x, y, a, b] of [[14, 14, 1, 1], [W - 14, 14, -1, 1], [14, H - 26, 1, -1], [W - 14, H - 26, -1, -1]]) line(g, [[x + a * 34, y], [x, y], [x, y + b * 34]], '#fff', 5);
        return;
      }
      const age = t - snap;
      g.fillStyle = '#3a2438';
      g.fillRect(0, 0, W, H);
      const pop = 1 + 0.25 * (1 - clamp(age / 180));
      big(g, W / 2, 252, pop, () => {
        g.rotate(-0.045);
        box(g, -150, -212, 300, 424, 6, '#fffdf5');
        g.save();
        g.beginPath();
        g.rect(-136, -198, 272, 340);
        g.clip();
        g.scale(272 / W, 272 / W);
        g.translate(-W / 2, -262);
        scene(g, snap);
        g.restore();
        fitText(g, spoilt === 0 ? 'Perfect!' : spoilt === 1 ? 'So close!' : spoilt === 2 ? 'Every year…' : 'Burn it!', 0, 177, 40, 260, spoilt ? '#c93b36' : '#24945f');
      });
      if (age < 160) { g.fillStyle = `rgba(255,255,255,${1 - age / 160})`; g.fillRect(0, 0, W, H); }
    },
  };
}

// ---------- Santa's Runny Nose: sniff when the drip touches the almond in the porridge ----------
function almond(g, x, y, s, turn = 0) {
  big(g, x, y, s, () => {
    g.rotate(turn);
    for (const [grow, color] of [[3, INK], [0, '#b8723a']]) {
      g.beginPath();
      g.moveTo(-17 - grow * 1.4, 0);
      g.quadraticCurveTo(-2, -15 - grow * 1.6, 13 + grow, -5 - grow * 0.6);
      g.quadraticCurveTo(19 + grow, 0, 13 + grow, 5 + grow * 0.6);
      g.quadraticCurveTo(-2, 15 + grow * 1.6, -17 - grow * 1.4, 0);
      g.fillStyle = color;
      g.fill();
    }
    for (const d of [-3, 2]) line(g, [[-9, d * 0.5], [9, d]], '#e0a566', 2);
  });
}
/** Santa's head from close by, centred on the nose. `p` is how far the drip has come (0-1), `sniff` 1 to 0 right after a sniff. */
function noseSanta(g, p, sniff, t) {
  circle(g, 0, -28, 74, '#f7cda8');
  for (const [x, y, q] of [[-62, 4, 26], [62, 4, 26], [-54, 42, 32], [54, 42, 32], [-28, 74, 36], [28, 74, 36], [0, 88, 36]]) circle(g, x, y, q, '#fff');
  for (const d of [-1, 1]) {
    circle(g, d * 40, -8, 13, 'rgba(232,90,80,.45)');
    circle(g, d * 25, -42, 14 + p * 3, '#fff');
    if (sniff > 0) { circle(g, d * 25, -42, 17, '#f7cda8'); line(g, [[d * 36, -50], [d * 17, -42], [d * 36, -34]], INK, 4); } else circle(g, d * (25 - p * 9), -42 + p * 8, 6, INK);
    line(g, [[d * 38, -68 + p * 2], [d * 16, -64 - p * 8]], '#fff', 9);
  }
  poly(g, [[-78, -70], [78, -70], [52, -128], [-20, -164], [-88, -132]], '#c9403b');
  line(g, [[-74, -74], [74, -74]], '#fff', 24);
  circle(g, -90, -128, 18, '#fff');
  // a worried mouth and a moustache with a gap for the drip
  g.beginPath();
  g.ellipse(0, 50, 13, 4 + p * 9, 0, 0, Math.PI * 2);
  g.fillStyle = '#7c3540';
  g.fill();
  for (const d of [-1, 1]) line(g, [[d * 18, 26], [d * 40, 34], [d * 58, 24 + Math.sin(t / 200) * 2]], '#e6ecf7', 19);
}
function nose(env, r) {
  const GAP = 650 / env.speed;
  const BOWL = 432;
  const ALMOND = 424;
  const CATCH = SCORING.nose.perfectFrom / 100; // from here on the drip touches the almond
  const santas = (env.twist ? [92, 268] : [W / 2]).map((x, i) => ({
    x, y: env.twist ? 165 + r() * 105 : 162 + r() * 96, s: env.twist ? 0.72 : 1, // the higher Santa stands, the longer the drip
    drips: shuffle(env.twist ? [1500, 1900, 2300] : [1100, 1400, 1700, 2000], r)
      .map((ms) => ({ ms: ms / env.speed, a: (0.35 + r() * 0.5) * (r() < 0.5 ? -1 : 1), turns: 1 + Math.floor(r() * 2), done: null })),
    n: 0, start: (300 + i * 900) / env.speed,
  }));
  for (const k of santas) k.long = ((ALMOND - k.y) / k.s - 14) / ((CATCH + 1) / 2); // the drip is right on the almond in the middle of the perfect time
  const all = santas.flatMap((k) => k.drips);
  const drip = (k) => k.drips[k.n];
  /** It grows in fits and starts, so counting does not help. */
  const grown = (k, t) => {
    const d = drip(k);
    const u = d && !d.done ? clamp((t - k.start) / d.ms) : 0;
    return d ? clamp(u + (d.a * Math.sin(2 * Math.PI * d.turns * u)) / (2 * Math.PI * d.turns)) : 0;
  };
  const quality = () => clamp(all.reduce((sum, d) => sum + (d.done?.score ?? 0), 0) / all.length);
  const end = (k, at, p, score) => {
    drip(k).done = { at, p, score };
    if (score >= 0.5) env.good(); else env.oops();
    env.progress(quality());
  };
  const sniff = (k) => {
    const t = env.time();
    const p = grown(k, t);
    if (!drip(k) || drip(k).done || p < 0.08 || p >= 1) return;
    env.sfx('swish');
    end(k, t, p, clamp((p - SCORING.nose.zeroAt / 100) / ((SCORING.nose.perfectFrom - SCORING.nose.zeroAt) / 100), SCORING.nose.atLeast / 100));
  };
  return {
    quality,
    down: (x) => sniff(santas.length > 1 && x > W / 2 ? santas[1] : santas[0]),
    key: (d) => sniff(santas.length > 1 && d === 'right' ? santas[1] : santas[0]),
    update(t) {
      for (const k of santas) {
        const d = drip(k);
        if (d && !d.done && t >= k.start + d.ms) end(k, k.start + d.ms, 1, 0);
        if (d?.done && t >= d.done.at + GAP && k.n < k.drips.length) { k.n++; k.start = d.done.at + GAP; }
      }
      if (santas.every((k) => !drip(k))) env.finish();
    },
    draw(g, t) {
      room(g, '#3f6f73', '#7a5a2e');
      box(g, -10, 452, W + 20, 90, 0, '#a8703f');
      line(g, [[0, 456], [W, 456]], '#c98f55', 6);
      for (const k of santas) {
        const d = drip(k) ?? k.drips.at(-1);
        const p = grown(k, t);
        const age = d.done ? t - d.done.at : 9999;
        const fell = Boolean(d.done) && d.done.p >= 1;
        const caught = Boolean(d.done) && !fell && d.done.p >= CATCH;
        const spoilt = k.drips.filter((x) => x.done?.p >= 1).length;
        big(g, k.x, 0, 1, () => { // the porridge, greener with every drop
          const s = env.twist ? 0.78 : 1;
          g.beginPath();
          g.ellipse(0, BOWL, 88 * s, 60, 0, 0, Math.PI);
          g.fillStyle = '#e4504a';
          g.fill();
          g.beginPath();
          g.ellipse(0, BOWL, 88 * s, 17, 0, 0, Math.PI * 2);
          g.fillStyle = ['#fff4dd', '#e9efb4', '#d3e68c', '#bcdc66', '#a4d044'][spoilt];
          g.fill();
          g.strokeStyle = '#b8393a';
          g.lineWidth = 5;
          g.stroke();
          if (!caught && p < CATCH) almond(g, 0, ALMOND + 3 + Math.sin(t / 300) * 1.5, (env.twist ? 0.85 : 1.1) * clamp((t - k.start) / 180), -0.15); // a new one bobs up for every drip
          if (fell && age < 400) for (let i = 0; i < 7; i++) {
            const q = age / 400;
            circle(g, (i - 3) * 22 * q, BOWL - Math.sin(q * Math.PI) * (34 + (i % 3) * 16), 6, '#9ccc3c');
          }
        });
        const sniffing = d.done && !fell && age < 380 ? 1 - age / 380 : 0;
        const shiver = p > 0.8 ? Math.sin(t / 22) * (p - 0.8) * 14 : 0;
        big(g, k.x, k.y, k.s, () => {
          noseSanta(g, fell ? 0.9 * clamp(1 - age / 600) : p, sniffing, t);
          const len = sniffing ? d.done.p * clamp(1 - age / (caught ? 280 : 150)) : p;
          if (len > 0.02) {
            const y = 14 + len * k.long;
            const fat = 7 + len * 7;
            for (const [grow, color] of [[3.5, '#4d7a1e'], [0, '#a9dc48']]) {
              line(g, [[-5, 12], [shiver / 2, y * 0.55], [shiver, y]], color, 8 - len * 3 + grow * 2);
              circle(g, shiver, y, fat + grow, color);
            }
            circle(g, shiver - 3, y - 3, 3, '#e9ffb8');
            if (caught || p >= CATCH) almond(g, shiver, y + 3, 1.1, -0.15 + (caught ? age / 90 : 0)); // stuck to the drip
          }
          circle(g, 0, 0, 25 - sniffing * 4, '#e8604f');
          circle(g, -8, -9, 6, '#ffb5a6');
          if (sniffing) for (const e of [-1, 1]) line(g, [[e * 30, 18], [e * 44, 24]], INK, 3);
        });
        if (d.done && age < 620) {
          const s = d.done.score;
          fitText(g, fell ? 'PLOP!' : caught ? 'Perfect!' : s >= 0.5 ? 'So close!' : 'Too early!', k.x, 460 - age * 0.02, env.twist ? 32 : 44, env.twist ? 168 : 320, s >= 0.5 ? '#ffd84f' : '#ffb3ab', { outline: INK });
        }
        k.drips.forEach((x, i) => {
          const cx = k.x + (i - (k.drips.length - 1) / 2) * 30;
          circle(g, cx, 494, 10, 'rgba(27,33,69,.25)');
          if (x.done?.p >= CATCH && x.done.p < 1) {
            circle(g, cx, 494, 12, '#fff4dd');
            almond(g, cx, 494, 0.55, -0.6);
          } else if (x.done) mark(g, x.done.score >= 0.5, cx, 494, 10);
        });
      }
    },
  };
}

// ---------- Glögi Slide: swipe a mug along the bar, not too softly and not too hard ----------
function mugPic(g, x, y, s, t, steam = true) {
  big(g, x, y, s, () => {
    line(g, [[19, -8], [32, -6], [30, 10], [18, 12]], INK, 12);
    line(g, [[19, -8], [32, -6], [30, 10], [18, 12]], '#e4504a', 6);
    box(g, -23, -23, 46, 46, 9, INK);
    box(g, -20, -20, 40, 40, 7, '#e4504a');
    g.beginPath();
    g.ellipse(0, -19, 20, 7, 0, 0, Math.PI * 2);
    g.fillStyle = '#6e1730';
    g.fill();
    ornament(g, 'heart', 0, 3, 8);
    if (steam) for (const d of [-8, 7]) line(g, [0, 1, 2, 3].map((i) => [d + Math.sin(t / 170 + i * 1.4 + d) * 4, -30 - i * 8]), 'rgba(255,255,255,.55)', 4);
  });
}
function mug(env, r) {
  const START = 432;
  const EDGE = 360; // slide further than this and it falls off the bar
  const SLIDE = 700 / env.speed;
  const REVEAL = 600 / env.speed;
  const X = 142;
  const phase = r() * 6;
  const spots = shuffle([145, 195, 245, 290], r).map((d) => d + (r() - 0.5) * 30);
  const mugs = [];
  let ready = 0; // when the next mug is on the bar
  let path = null;
  let held = null; // for the keyboard: hold to charge
  /** How far the thirsty elf is from the start. */
  const elfAt = (n, t) => spots[n] + (env.twist ? Math.sin(phase + (t / 900) * env.speed) * 36 : 0);
  const quality = () => clamp(mugs.reduce((sum, k) => sum + (k.score ?? 0), 0) / 4);
  const busy = (t) => mugs.length === 4 || t < ready;
  const send = (d) => {
    const t = env.time();
    if (busy(t)) return;
    mugs.push({ at: t, d: clamp(d, 30, EDGE + 40), score: null, off: 0 });
    ready = t + SLIDE + REVEAL;
    env.sfx('swish');
  };
  /** The speed of the finger at the end of the swipe, softened: a flick is hard to repeat exactly. */
  const release = () => {
    const now = env.time();
    const recent = path?.filter(([t]) => now - t <= 130) ?? [];
    path = null;
    if (recent.length < 2) return;
    const up = recent[0][1] - recent.at(-1)[1];
    if (up < 14) return;
    send(150 * (up / Math.max(16, recent.at(-1)[0] - recent[0][0])) ** 0.7);
  };
  const charge = (t) => 60 + ((t - held) / 1100) * 340;
  return {
    quality,
    down(x, y) { path = busy(env.time()) ? null : [[env.time(), y]]; if (path) path.start = y; },
    move(x, y) {
      if (!path) return;
      path.push([env.time(), y]);
      if (path.start - y > 210) release(); // a long swipe goes at once
    },
    up: release,
    key() { if (held === null && !busy(env.time())) held = env.time(); },
    keyUp() { if (held === null) return; const d = charge(env.time()); held = null; send(d); },
    update(t) {
      const k = mugs.at(-1);
      if (k && k.score === null && t >= k.at + SLIDE) {
        const at = k.at + SLIDE;
        k.off = k.d - elfAt(mugs.length - 1, at);
        k.spot = elfAt(mugs.length - 1, at);
        k.score = k.d > EDGE ? 0 : clamp(1 - (Math.abs(k.off) - SCORING.mug.perfectWithin) / (SCORING.mug.zeroAt - SCORING.mug.perfectWithin));
        if (k.score >= 0.5) env.good(); else env.oops();
        env.progress(quality());
      }
      if (mugs.length === 4 && t >= ready) env.finish();
    },
    draw(g, t) {
      room(g, '#5a2f3f', '#3a2030');
      for (let i = 0; i < 9; i++) circle(g, 14 + i * 42, 22 + Math.sin(i * 1.1) * 6, 7, Math.sin(t / 160 + i * 2) > 0 ? COLORS[i % 6] : '#6b4a58');
      // the bar, seen from above, ending in thin air
      const top = START - EDGE;
      box(g, X - 66, top - 6, 132, H, 10, '#5c3519');
      box(g, X - 60, top, 120, H, 8, '#b9783f');
      for (const d of [-34, -4, 28]) line(g, [[X + d, top + 10], [X + d, H]], 'rgba(92,53,25,.35)', 3);
      box(g, X - 62, top - 4, 124, 9, 4, '#e8b777');
      const k = mugs.at(-1);
      const showing = k && t < ready;
      const n = Math.min(3, showing ? mugs.length - 1 : mugs.length);
      const landed = showing && k.score !== null;
      const ey = START - (landed ? k.spot : elfAt(n, t));
      circle(g, X, ey, 37, '#fff4dd');
      circle(g, X, ey, 31, '#37a878');
      circle(g, X, ey, 18, '#fff4dd');
      line(g, [[X + 44, ey], [X + 84, ey]], '#ffd84f', 5);
      line(g, [[X + 56, ey - 10], [X + 44, ey], [X + 56, ey + 10]], '#ffd84f', 5);
      elf(g, 294, ey + 4, 0.86, { color: env.color, mood: landed && k.score < 0.5 ? 'sad' : 'happy', t: landed ? t : 0 });
      if (showing) {
        const p = clamp((t - k.at) / SLIDE);
        const d = k.d * (1 - (1 - p) ** 2.4);
        if (k.d > EDGE && landed) { // smash
          const q = clamp((t - k.at - SLIDE) / 260);
          for (let i = 0; i < 9; i++) circle(g, X + Math.cos(i * 0.7) * 58 * q, top - 22 + Math.sin(i * 0.7) * 22 * q, 7, i % 2 ? '#e4504a' : '#6e1730');
        } else mugPic(g, X, START - d, 1, t);
        if (landed) fitText(g, k.d > EDGE ? 'SMASH!' : k.score > 0.95 ? 'Perfect!' : k.score >= 0.5 ? 'Kippis!' : k.off > 0 ? 'Too hard!' : 'Too soft!', W / 2, clamp(ey - 96, 60, 400), 46, W - 40, k.score >= 0.5 ? '#ffd84f' : '#ffb3ab', { outline: INK });
      } else if (mugs.length < 4) {
        mugPic(g, X, START, 1, t);
        if (held !== null) {
          box(g, 20, 250, 22, 200, 8, INK);
          const h = 192 * clamp((charge(t) - 60) / 340);
          box(g, 24, 446 - h, 14, h, 5, '#ffd84f');
        } else if (!mugs.length && !path) {
          const p = (t % 1100) / 1100;
          finger(g, X + 6, START - 10 - Math.min(1, p * 1.7) * 110, p < 0.6);
        }
      }
      for (let i = 0; i < 4; i++) {
        circle(g, 262 + i * 26, 488, 10, 'rgba(255,255,255,.16)');
        if (mugs[i] && mugs[i].score !== null) mark(g, mugs[i].score >= 0.5, 262 + i * 26, 488, 10);
      }
    },
  };
}

// ---------- Christmas Curling: every team rubs the ice in front of its own ham ----------
/** Where the target is (0-1). */
export const CURLING_AIM = SCORING.curling.target / 100;
/** 1 is right on the target. Too far is as bad as too short. Keep the same as in src/logic.js. */
export const closeness = (x) => Math.round(100 * clamp(1 - Math.abs(x - CURLING_AIM) / CURLING_AIM)) / 100;
/** The ham is where the average of the team has rubbed it. It glides on after every rub, and nobody may touch the ice at the end. */
function curling(env, r) {
  const FULL = (env.duration / 9000) * 8600; // how far a finger rubs to send the ham all the way
  const STOP = env.duration - 1400;
  const GLIDE = env.twist ? 1500 : 850;
  const FROM = 408;
  const LENGTH = 340;
  let pos = 0;
  let glide = 0; // what is still to come from the rubs so far
  let at = 0;
  let from = null;
  let side = '';
  let rubbed = -9999;
  let drawn = 0;
  let shown = [];
  const flakes = Array.from({ length: 22 }, () => [r() * W, 70 + r() * 370, 8 + r() * 20]);
  const quality = () => clamp(pos);
  /** Moves the ham on until time `t`. The sum does not depend on how often it runs, so a slow phone gets the same result. */
  const slide = (t) => {
    for (const [end, pace] of [[Math.min(t, STOP), GLIDE], [t, 420]]) { // it settles before the time is up
      const step = glide * (1 - Math.exp(-Math.max(0, end - at) / pace));
      at = Math.max(at, end);
      glide -= step;
      pos += step;
    }
  };
  const rub = (d) => {
    const t = env.time();
    if (t >= STOP) return;
    slide(t);
    glide = Math.min(1 - pos, glide + Math.min(90, d) / FULL);
    if (t - rubbed > 220) env.sfx('swish');
    rubbed = t;
  };
  const teams = () => (env.teams?.() ?? [{ name: 'You', color: env.color, mine: true, members: [{ me: true, color: env.color, pull: 0 }] }])
    .map((x) => ({ ...x, power: x.members.reduce((sum, m) => sum + (m.me ? quality() : m.pull), 0) / Math.max(1, x.members.length) }));
  return {
    quality,
    hold: 900, // time to see where the hams stop
    won() {
      const all = teams();
      const mine = closeness(all.find((x) => x.mine).power);
      return mine > 0 && all.every((x) => closeness(x.power) <= mine);
    },
    down: (x, y) => { from = [x, y]; },
    move(x, y) { if (from) { rub(dist(x, y, ...from)); from = [x, y]; } },
    up: () => { from = null; },
    key(d) { if (d !== side) { side = d; rub(90); } },
    update(t) {
      slide(t);
      env.progress(quality());
    },
    draw(g, t) {
      const now = env.time();
      const all = teams();
      const ease = clamp((now - drawn) / 240);
      drawn = now;
      shown = all.map((x, i) => (shown[i] ?? 0) + (x.power - (shown[i] ?? 0)) * (x.mine && x.members.length === 1 ? 1 : ease));
      g.fillStyle = '#cfe6f6';
      g.fillRect(0, 0, W, H);
      for (const [x, y, len] of flakes) line(g, [[x, y], [x + len, y - 5]], 'rgba(255,255,255,.8)', 3);
      box(g, -10, -10, W + 20, 82, 0, '#2c6c9c'); // open water behind the rink
      for (let i = 0; i < 9; i++) line(g, [[i * 44 + Math.sin(t / 400 + i) * 8, 20 + (i % 3) * 16], [i * 44 + 20 + Math.sin(t / 400 + i) * 8, 20 + (i % 3) * 16]], '#5fa0cc', 3);
      poly(g, [[0, 78], ...Array.from({ length: 13 }, (_, i) => [i * 30, i % 2 ? 66 : 74]), [W, 78]], '#fff');
      const lane = W / all.length;
      const s = Math.min(1, lane / 120);
      const goal = FROM - CURLING_AIM * LENGTH;
      const best = Math.max(...all.map((x) => closeness(x.power)));
      all.forEach((team, i) => {
        const x = lane * (i + 0.5);
        if (i) line(g, [[lane * i, 84], [lane * i, H]], '#9fc3dd', 3);
        if (team.mine) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(lane * i, 78, lane, H); }
        [[54, team.color], [40, '#fff'], [26, team.color], [11, '#fff']].forEach(([size, color]) => circle(g, x, goal, size * s, color));
      });
      all.forEach((team, i) => {
        const x = lane * (i + 0.5);
        const y = FROM - shown[i] * LENGTH;
        const wet = y < 76;
        const wiggle = now < STOP && (team.mine ? now - rubbed < 160 : team.power > shown[i] + 0.004) ? Math.sin(now / 35) * 9 : 0;
        if (wet) for (const q of [44, 60]) { g.beginPath(); g.ellipse(x, y + 12, q * s, 13 * s, 0, 0, Math.PI * 2); g.strokeStyle = '#bfe0f5'; g.lineWidth = 3; g.stroke(); }
        else line(g, [[x + wiggle * s - 18 * s, y - 42 * s], [x + wiggle * s + 18 * s, y - 42 * s]], '#8a5a34', 9 * s); // the brush
        if (!wet) box(g, x - 40 * s, y + 8 * s, 80 * s, 15 * s, 7 * s, '#8d9ab5');
        big(g, x, y, 0.5 * s, () => roast(g));
        const n = team.members.length;
        const step = Math.min(34, (lane - 26) / n);
        team.members.forEach((m, j) => elf(g, x + (j - (n - 1) / 2) * step, 462, Math.min(0.42, step / 72), {
          color: m.color, character: m.character, face: m.face ?? null, mood: closeness(team.power) === best && best > 0 ? 'happy' : 'sad', t: t + j * 130,
        }));
        fitText(g, team.mine ? 'Your team' : team.name, x, 497, 17, lane - 8, '#fff', { outline: INK });
      });
      if (now >= STOP && now < env.duration + 1500) fitText(g, 'Hands off!', W / 2, 40, 40, W - 90, '#ffd84f', { outline: INK });
      else if (rubbed < 0) swipeHint(g, 330, 70, t);
    },
  };
}

const MAKERS = { drop, roof, list, lights, candles, tree, globe, wrap, board, chute, shop, deer, snowball, draw, brush, ham, sprout, hockey, candy, traffic, railway, porridge, swap, pekoni, wine, saw, delivery, photo, nose, mug, tug, curling, fight, shovel, flight };
/** The minigame's own scoring, without the points for trying. */
export const rawGame = (id, env) => MAKERS[id](env, seeded(env.seed));
/** Lifts only the lowest results: 0 becomes TRYING, a half stays about the same and 1 stays 1. */
export const lift = (q) => q + (TRYING / 100) * (1 - q) ** 3;
/** One bad round must not cost the whole game, so everyone who tries gets some points. Doing nothing still gives none. */
export function makeGame(id, env) {
  if (INFO[id].teams) return rawGame(id, env); // teams are compared with each other, see livePoints in src/logic.js
  let tried = false;
  const score = (q) => (tried ? lift(q) : q);
  const game = rawGame(id, { ...env, progress: (q) => env.progress(score(q)) });
  const wrapped = { ...game, quality: () => score(game.quality()) };
  for (const input of ['down', 'key']) if (game[input]) wrapped[input] = (...args) => { tried = true; return game[input](...args); };
  return wrapped;
}
