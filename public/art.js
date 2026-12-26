// Everything is drawn in code on a canvas of 360 x 520 units. No image files.
export const W = 360;
export const H = 520;
// One per player. The minigames decorate with the first six only.
export const COLORS = ['#e4504a', '#37a878', '#4a93e0', '#f0b434', '#a478dc', '#ee86b0', '#4fd0d6', '#b4dc4e', '#a86f48', '#98a2b8'];
export const INK = '#1b2145';
export const CREAM = '#fff4dd';

export function circle(g, x, y, r, fill) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
}
export function box(g, x, y, w, h, r, fill) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
}
export function poly(g, points, fill) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
}
export function line(g, points, color, width) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = g.lineJoin = 'round';
  g.stroke();
}
export function text(g, str, x, y, size, color = CREAM, { align = 'center', outline = null } = {}) {
  g.font = `800 ${size}px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  if (outline) {
    g.lineJoin = 'round';
    g.lineWidth = size / 5;
    g.strokeStyle = outline;
    g.strokeText(str, x, y);
  }
  g.fillStyle = color;
  g.fillText(str, x, y);
}
/** Biggest size up to `size` at which the text fits the width. */
export function fitText(g, str, x, y, size, width, color, opts) {
  g.font = `800 ${size}px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
  const w = g.measureText(str).width;
  text(g, str, x, y, w > width ? (size * width) / w : size, color, opts);
}

export function night(g, t, ground = 440) {
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#171d47');
  sky.addColorStop(1, '#3d4f93');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 34; i++) {
    const x = (i * 83 + Math.sin(t / 900 + i) * 12) % W;
    const y = (i * 137 + t * (0.02 + (i % 4) * 0.008)) % H;
    circle(g, x, y, 1 + (i % 3), 'rgba(255,255,255,.55)');
  }
  if (ground < H) {
    g.beginPath();
    g.moveTo(0, ground + 14);
    g.quadraticCurveTo(W * 0.3, ground - 18, W * 0.6, ground + 6);
    g.quadraticCurveTo(W * 0.85, ground + 24, W, ground);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.fillStyle = '#e8effc';
    g.fill();
  }
}
export function room(g, wall = '#8d3b4a', floor = '#5e2a3a') {
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.05)';
  for (let x = 0; x < W; x += 48) g.fillRect(x, 0, 24, 440);
  g.fillStyle = floor;
  g.fillRect(0, 440, W, H - 440);
}

/** Everyone gets one of these at random. The server picks the number, so keep CHARACTER_COUNT in src/rooms.js the same. */
export const CHARACTERS = [
  'Captain Moustache', 'Porridge Head', 'Budget Reindeer', 'Sock Wizard', 'Turbo Granny',
  'Secret Spruce', 'Beardzilla', 'Almost Snowman', 'Sauna Boss', 'Night Shift',
];
let myCharacter = null;
/** Elves drawn without a character (all of them in the minigames) look like this player's. */
export function setMyCharacter(c) { myCharacter = c; }
let myFace = null;
/** The same for this player's photo: an Image, or null for the drawn face. */
export function setMyFace(img) { myFace = img; }
/** A photo is drawn only once it has loaded. Until then the elf keeps its drawn face. */
const ready = (img) => Boolean(img && (img.getContext ? img.width : img.complete && img.naturalWidth)); // a canvas is ready at once

function zigzagCap(g, color) {
  poly(g, [[-31, -22], [-24, -52], [-6, -46], [-12, -76], [8, -66], [22, -92], [24, -52], [31, -22]], color);
  line(g, [[-30, -24], [-15, -28], [0, -24], [15, -28], [30, -24]], CREAM, 8);
  circle(g, 22, -94, 8, '#f5c84c');
}
/** What each character wears on the head. Stay below y = -102, or it gets cut off on the score list. */
const HATS = {
  1(g, color) { // a porridge pot, upside down and not empty
    line(g, [[-34, -52], [-46, -46], [-34, -40]], '#4c5570', 6);
    line(g, [[34, -52], [46, -46], [34, -40]], '#4c5570', 6);
    box(g, -34, -76, 68, 48, 9, '#7d89a8');
    box(g, -27, -70, 9, 32, 4, '#a9b4cd');
    box(g, -14, -84, 28, 9, 4, '#4c5570');
    box(g, -34, -48, 68, 7, 0, color);
    box(g, -36, -34, 72, 12, 6, CREAM);
    for (const [x, len] of [[-29, 22], [-17, 7], [18, 9], [30, 28]]) line(g, [[x, -28], [x, -28 + len]], CREAM, 10);
  },
  2(g, color) { // twigs held on with string
    for (const d of [-1, 1]) {
      line(g, [[d * 13, -36], [d * 24, -66], [d * 19, -92]], '#8a5a34', 7);
      line(g, [[d * 22, -62], [d * 44, -80]], '#8a5a34', 6);
      line(g, [[d * 35, -73], [d * 35, -88]], '#8a5a34', 5);
    }
    box(g, -31, -46, 62, 26, 13, color);
    line(g, [[-29, -28], [29, -28]], '#ffe08a', 4);
    line(g, [[17, -28], [10, -40], [24, -40], [17, -28], [12, -17]], '#ffe08a', 3);
  },
  3(g, color) { // a well-used wool sock
    line(g, [[0, -34], [0, -72], [28, -82]], CREAM, 36);
    line(g, [[-15, -62], [15, -62]], color, 9);
    line(g, [[-15, -44], [15, -44]], color, 9);
    circle(g, 38, -84, 10, color);
    circle(g, 15, -77, 7, INK); // the hole
    circle(g, 15, -77, 4, '#f7cda8');
    box(g, -33, -36, 66, 15, 7, color);
  },
  4(g, color) { // a grey bun with knitting needles
    line(g, [[-30, -96], [22, -52]], '#ffd84f', 4);
    line(g, [[30, -96], [-22, -52]], '#ffd84f', 4);
    circle(g, -30, -96, 5, color);
    circle(g, 30, -96, 5, color);
    circle(g, 0, -70, 19, '#d9dbe8');
    line(g, [[-9, -72], [0, -79], [9, -71], [1, -64]], '#a9adc4', 3);
    for (const [x, y] of [[-26, -26], [-19, -40], [0, -45], [19, -40], [26, -26]]) circle(g, x, y, 13, '#d9dbe8');
  },
  5(g, color) { // nobody will notice the tree
    poly(g, [[-46, -22], [46, -22], [0, -62]], '#1f7a4d');
    poly(g, [[-36, -44], [36, -44], [0, -78]], '#279460');
    poly(g, [[-25, -64], [25, -64], [0, -93]], '#33ad73');
    for (const [x, y, c] of [[-28, -29, '#ffd84f'], [4, -31, color], [28, -28, '#ee86b0'], [-12, -51, color], [15, -52, '#ffd84f'], [2, -71, '#ee86b0']]) circle(g, x, y, 5, c);
    star(g, 0, -92, 10, '#ffd84f');
  },
  7(g, color) { // a bucket and a snowy head
    circle(g, 0, -28, 29, '#fff');
    poly(g, [[-20, -92], [20, -92], [29, -44], [-29, -44]], '#6f7c9c');
    poly(g, [[-22, -78], [22, -78], [24, -66], [-24, -66]], color);
    line(g, [[-31, -43], [31, -43]], '#4c5570', 7);
  },
  8(g, color, t) { // a towel turban and steam
    for (let i = 0; i < 3; i++) {
      const y = -72 - ((t / 40 + i * 10) % 26);
      circle(g, -24 + i * 24 + Math.sin(t / 300 + i) * 4, y, 6, 'rgba(255,255,255,.45)');
    }
    circle(g, 0, -48, 30, CREAM);
    circle(g, 8, -68, 15, CREAM);
    line(g, [[-26, -44], [-6, -58], [18, -66]], color, 6);
    line(g, [[-22, -32], [6, -44], [27, -52]], color, 6);
    box(g, -34, -36, 68, 14, 7, CREAM);
  },
  9(g, color) { // bed hair and a sleep mask
    poly(g, [[-31, -18], [-42, -48], [-26, -46], [-28, -74], [-10, -56], [-2, -84], [8, -56], [26, -78], [24, -48], [42, -54], [31, -18]], '#7a4a2e');
    box(g, -32, -44, 64, 20, 9, color);
    line(g, [[-20, -36], [-14, -31], [-8, -36]], INK, 3); // the mask is asleep, at least
    line(g, [[8, -36], [14, -31], [20, -36]], INK, 3);
  },
};
/** Drawn on top of the face, so they are left out when a photo is the face. */
const FACE_PARTS = {
  0(g) {
    const wax = '#5a3320';
    for (const d of [-1, 1]) {
      line(g, [[0, 1], [d * 14, 5], [d * 28, 2]], wax, 9);
      line(g, [[d * 28, 2], [d * 37, -5], [d * 35, -14], [d * 28, -12]], wax, 5);
    }
  },
  1(g) { circle(g, 15, 5, 3.5, CREAM); },
  2(g) { circle(g, 0, -2, 8, '#f0413b'); circle(g, -3, -5, 2.4, '#ffc9c2'); },
  3(g) { // a wizard's eyebrows
    line(g, [[-20, -21], [-5, -15]], '#fff', 6);
    line(g, [[20, -21], [5, -15]], '#fff', 6);
  },
  4(g) { // racing glasses
    for (const x of [-12, 12]) {
      circle(g, x, -8, 11, 'rgba(160,220,255,.4)');
      g.strokeStyle = '#a02f6c';
      g.lineWidth = 4;
      g.stroke();
    }
    line(g, [[-2, -9], [2, -9]], '#a02f6c', 4);
  },
  5(g) { // dark glasses: very secret
    line(g, [[-22, -12], [22, -12]], INK, 4);
    box(g, -20, -13, 17, 11, 4, INK);
    box(g, 3, -13, 17, 11, 4, INK);
    line(g, [[-16, -10], [-12, -10]], '#8fa0d8', 2);
    line(g, [[7, -10], [11, -10]], '#8fa0d8', 2);
  },
  6(g, hand, t) { // the beard has a life (and an ornament) of its own
    const sway = Math.sin(t / 300) * 3;
    poly(g, [[-25, -6], [-13, 2], [0, -1], [13, 2], [25, -6], [31, 18], [21, 30], [16 + sway, 46], [5, 39], [sway, 54], [-8, 40], [-18 + sway, 46], [-22, 30], [-31, 18]], '#d9793a');
    line(g, [[-14, 16], [-11 + sway / 2, 33]], '#b45c26', 3);
    line(g, [[3, 18], [2 + sway / 2, 40]], '#b45c26', 3);
    box(g, -8, 5, 16, 5, 2.5, INK);
    circle(g, 16, 22, 6, '#ffd84f');
    circle(g, 14, 20, 2, '#fff');
  },
  7(g) { // the carrot
    poly(g, [[-3, -7], [-3, 3], [38, 3]], '#f08a2e');
    line(g, [[8, -3], [8, 1]], '#c2641a', 2);
  },
  8(g) { // red cheeks
    circle(g, -15, 2, 5, 'rgba(232,72,60,.6)');
    circle(g, 15, 2, 5, 'rgba(232,72,60,.6)');
  },
  9(g) { // eye bags
    line(g, [[-14, 0], [-7, 0]], '#b07a8c', 3);
    line(g, [[7, 0], [14, 0]], '#b07a8c', 3);
  },
};
/** The rest of the outfit, drawn after FACE_PARTS. `hand` is the height of the mittens. */
const OUTFIT = {
  7(g, hand, t, photo) { for (const y of photo ? [37] : [20, 32]) circle(g, 0, y, 3.5, INK); }, // coal buttons, below a photo
  8(g, hand) { // a birch whisk
    line(g, [[48, hand + 4], [54, hand - 16]], '#8a5a34', 5);
    for (const [x, y] of [[46, -20], [62, -18], [50, -30], [64, -30], [56, -38]]) circle(g, x, hand + y, 8, y % 4 ? '#3f9a4c' : '#57b463');
  },
  9(g, hand) { // coffee
    line(g, [[60, hand - 12], [68, hand - 9], [60, hand - 2]], '#fff', 4);
    box(g, 38, hand - 20, 23, 25, 4, '#fff');
    box(g, 40, hand - 19, 19, 6, 3, '#5a3320');
  },
};

/** The hat on the close-up face in Candy Cruncher: wider than on the elf, so it fits the head and the screen. */
export function bigHat(g, color, t, character = myCharacter) {
  if (!HATS[character]) {
    poly(g, [[78, 148], [96, 62], [142, 88], [168, 22], [214, 62], [262, 34], [282, 148]], color);
    circle(g, 264, 30, 17, '#f5c84c');
    line(g, [[84, 146], [116, 134], [148, 144], [180, 132], [212, 144], [244, 134], [276, 146]], CREAM, 25);
    return;
  }
  g.save();
  g.translate(W / 2, 142);
  g.scale(3.1, 1.7);
  g.translate(0, 24);
  HATS[character](g, color, t);
  g.restore();
}
/** Where FACE_PARTS (F) and OUTFIT (O) go on that face: [which, x, y, scale, mitten height]. Parts that don't fit are left out. */
const F = FACE_PARTS;
const O = OUTFIT;
const BIG = {
  0: [[F, 180, 237, 2.8]],
  1: [[F, 180, 275, 3]],
  2: [[F, 180, 231, 2.4]],
  3: [[F, 180, 220, 3]],
  4: [[F, 180, 219, 3.17]],
  5: [[F, 180, 219, 3.17]],
  6: [[F, 180, 253, 3.3]],
  7: [[F, 180, 231, 2.6]], // the carrot, not the buttons
  8: [[O, -62, 152, 2, 0]], // just the whisk
  9: [[F, 180, 230, 3.6], [O, -44, 158, 1.5, 0]], // eye bags, then the coffee
};
/** `sugar` goes from 0 to 1. Draw this before the mouth. With a photo as the face, only the OUTFIT parts are drawn. */
export function bigExtras(g, t, sugar, character = myCharacter, face = myFace) {
  for (const [parts, x, y, s, hand = 0] of BIG[character] || []) {
    if (parts === F && ready(face)) continue;
    g.save();
    g.translate(x, y + (character === 5 ? sugar * 34 : 0)); // so much sugar that the dark glasses slip
    g.scale(s, s);
    parts[character](g, hand, t);
    g.restore();
  }
}
/** Candy Cruncher's close-up with this player's photo as the face, under the hat. Draws nothing and returns false without one. */
export function bigFace(g, x, y, r, t, sugar, chew, face = myFace) {
  if (!ready(face)) return false;
  const shake = sugar > 0.5 ? Math.sin(t / 22) * 4 * sugar : 0; // a sugar rush
  g.save();
  g.translate(x + shake, y);
  g.scale(1 + chew * 0.03, 1 - chew * 0.05); // every bite squashes the face a little
  g.save();
  circle(g, 0, 0, r);
  g.clip();
  g.drawImage(face, -r, -r, r * 2, r * 2);
  for (const d of [-1, 1]) circle(g, d * r * 0.55, r * 0.3, r * 0.26, `rgba(238,120,110,${(sugar * 0.45).toFixed(2)})`); // sugar goes to the cheeks
  g.restore();
  circle(g, 0, 0, r);
  g.strokeStyle = INK;
  g.lineWidth = 5;
  g.stroke();
  g.restore();
  return true;
}

/** A falling tear, so a sad photo face still reads as sad. */
function tear(g, x, y, r) {
  for (const [q, fill] of [[r + 1.6, INK], [r, '#8fd6ff']]) {
    poly(g, [[x, y - q * 2.1], [x - q * 0.92, y - q * 0.4], [x + q * 0.92, y - q * 0.4]], fill);
    circle(g, x, y, q, fill);
  }
  circle(g, x - r * 0.35, y - r * 0.3, r * 0.3, '#fff');
}
/** Where the photo sits on the elf: on most of the body, so faces are easy to tell apart even on small elves. The hat covers its top edge. */
const FACE_Y = -5;
const FACE_R = 29;
/** '#e4504a' with alpha 0.3 is 'rgba(228,80,74,0.3)'. */
const fade = (hex, alpha) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${alpha})`;
/** The photo melts into the body at its edge, with no hard circle or outline around it. */
function photoFace(g, img, color, mood, prop, t) {
  g.save();
  circle(g, 0, FACE_Y, FACE_R);
  g.clip();
  g.drawImage(img, -FACE_R, FACE_Y - FACE_R, FACE_R * 2, FACE_R * 2);
  const tint = prop === 'soot' ? 'rgba(40,36,48,.55)' : mood === 'sad' ? 'rgba(70,110,220,.3)' : null;
  if (tint) { g.fillStyle = tint; g.fillRect(-FACE_R, FACE_Y - FACE_R, FACE_R * 2, FACE_R * 2); }
  g.restore();
  const edge = g.createRadialGradient(0, FACE_Y, FACE_R * 0.6, 0, FACE_Y, FACE_R + 0.5);
  edge.addColorStop(0, fade(color, 0));
  edge.addColorStop(0.55, fade(color, 0.35));
  edge.addColorStop(1, fade(color, 1));
  circle(g, 0, FACE_Y, FACE_R + 0.5, edge);
  if (mood === 'sad') for (const d of [-1, 1]) tear(g, d * FACE_R * 0.55, FACE_Y + FACE_R * (0.23 + ((t / 900 + (d + 1) / 4) % 1) * 0.55), FACE_R * 0.23);
}

/** The tonttu: a bean-shaped elf with one tooth and enormous mittens, dressed as one of the CHARACTERS. */
export function elf(g, x, y, s, opts = {}) {
  const { color = COLORS[0], mood = 'happy', prop = null, t = 0, character = myCharacter, look = null } = opts;
  // An elf drawn without a character is this player's, and wears this player's photo. One with its own character wears only the photo it is given.
  const face = 'face' in opts ? opts.face : opts.character === undefined ? myFace : null;
  const photo = !look && ready(face) ? face : null; // a funny face (`look`) shows on the drawn face, never hidden by a photo
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const hop = mood === 'happy' ? Math.abs(Math.sin(t / 140)) * 10 : 0;
  g.translate(0, -hop);
  if (mood === 'sad') g.rotate(Math.sin(t / 260) * 0.06);
  // boots
  box(g, -26, 38, 22, 13, 6, INK);
  box(g, 4, 38, 22, 13, 6, INK);
  // arms and mittens
  const up = mood === 'happy' ? -34 : 22;
  line(g, [[-26, 8], [-46, up]], color, 9);
  line(g, [[26, 8], [46, up]], color, 9);
  circle(g, -48, up, 13, CREAM);
  circle(g, 48, up, 13, CREAM);
  circle(g, -38, up + 3, 6, CREAM);
  circle(g, 38, up + 3, 6, CREAM);
  // bean body with a face window
  box(g, -31, -34, 62, 78, 30, color);
  const hat = HATS[character] || zigzagCap;
  if (photo) {
    if (character === 6) FACE_PARTS[6](g, up, t); // the beard hangs out below the photo
    if (character === 7) hat(g, color, t); // the snowy head goes behind the photo, with the bucket above it
    photoFace(g, photo, color, mood, prop, t);
    if (character !== 7) hat(g, color, t); // worn over the top of the photo, like a real hat
  } else {
    box(g, -22, -24, 44, 36, 18, prop === 'soot' ? '#6d6670' : '#f7cda8');
    hat(g, color, t);
    // face (`look` draws another one)
    if (look) look(g);
    else if (mood === 'happy') {
      line(g, [[-14, -6], [-10, -11], [-6, -6]], INK, 3);
      line(g, [[6, -6], [10, -11], [14, -6]], INK, 3);
      g.beginPath();
      g.arc(0, -1, 9, 0, Math.PI);
      g.fillStyle = INK;
      g.fill();
      g.fillStyle = '#fff';
      g.fillRect(-1, -1, 5, 5);
    } else {
      circle(g, -10, -8, 5, '#fff');
      circle(g, 10, -8, 5, '#fff');
      circle(g, -10 + Math.sin(t / 90) * 2, -8, 2.3, INK);
      circle(g, 10 - Math.sin(t / 90) * 2, -8, 2.3, INK);
      line(g, [[-8, 5], [-3, 2], [3, 6], [8, 3]], INK, 3);
    }
    FACE_PARTS[character]?.(g, up, t);
  }
  OUTFIT[character]?.(g, up, t, photo);
  // what went wrong
  if (prop === 'snow') {
    g.beginPath();
    g.ellipse(0, 40, 64, 34, 0, Math.PI, 0);
    g.fillStyle = '#fff';
    g.fill();
    circle(g, 4, -92, 13, '#fff');
  } else if (prop === 'lights') {
    line(g, [[-38, -20], [34, -4], [-36, 12], [36, 28]], '#24603f', 3);
    [[-22, -16], [6, -10], [20, 2], [-18, 9], [4, 18], [26, 26]].forEach(([a, b], i) => {
      circle(g, a, b, 5, Math.sin(t / 80 + i * 2) > 0 ? '#ffe27a' : COLORS[i]);
    });
  } else if (prop === 'ribbon') {
    line(g, [[-34, -14], [34, 6]], '#ffd84f', 9);
    line(g, [[-34, 24], [34, 2]], '#ffd84f', 9);
    poly(g, [[0, 6], [-22, -8], [-22, 20]], '#ffb92e');
    poly(g, [[0, 6], [22, -8], [22, 20]], '#ffb92e');
  } else if (prop === 'stars') {
    for (let i = 0; i < 4; i++) star(g, Math.cos(t / 260 + i * 1.57) * 44, -62 + Math.sin(t / 260 + i * 1.57) * 11, 8, '#ffd84f');
  } else if (prop === 'soot') {
    for (let i = 0; i < 4; i++) circle(g, -24 + i * 16, -100 - ((t / 22 + i * 13) % 30), 6 + (i % 2) * 3, 'rgba(40,36,48,.5)');
  }
  g.restore();
}

/** A green tick or a red cross in a circle. */
export function mark(g, ok, x, y, s) {
  circle(g, x, y, s * 1.18, '#fff');
  circle(g, x, y, s, ok ? '#24945f' : '#d8433d');
  if (ok) line(g, [[x - s * 0.45, y + s * 0.02], [x - s * 0.12, y + s * 0.38], [x + s * 0.48, y - s * 0.36]], '#fff', s * 0.26);
  else {
    line(g, [[x - s * 0.36, y - s * 0.36], [x + s * 0.36, y + s * 0.36]], '#fff', s * 0.26);
    line(g, [[x + s * 0.36, y - s * 0.36], [x - s * 0.36, y + s * 0.36]], '#fff', s * 0.26);
  }
}

/** Our own Santa: a round fellow who is mostly beard, with a patched coat. */
export function santa(g, x, y, s, hat = true) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  box(g, -24, 40, 20, 18, 6, INK);
  box(g, 4, 40, 20, 18, 6, INK);
  line(g, [[-30, 12], [-46, -16]], '#c9403b', 13);
  line(g, [[30, 12], [46, -16]], '#c9403b', 13);
  circle(g, -47, -20, 9, '#37a878');
  circle(g, 47, -20, 9, '#37a878');
  circle(g, 0, 16, 36, '#c9403b');
  box(g, 12, 26, 15, 15, 3, '#f0b434');
  circle(g, 0, -20, 21, '#f7cda8');
  for (const [a, b, q] of [[-15, -8, 11], [15, -8, 11], [-9, 4, 13], [9, 4, 13], [0, 14, 12]]) circle(g, a, b, q, '#fff');
  circle(g, 0, -15, 5.5, '#ee8f7a');
  circle(g, -8, -24, 2.6, INK);
  circle(g, 8, -24, 2.6, INK);
  if (hat) santaHat(g);
  g.restore();
}
export function santaHat(g) {
  poly(g, [[-22, -30], [22, -30], [10, -56], [-30, -50]], '#c9403b');
  line(g, [[-21, -31], [21, -31]], '#fff', 9);
  circle(g, -31, -49, 7, '#fff');
}

export function star(g, x, y, r, fill) {
  poly(g, Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.45 : r;
    return [x + Math.cos(a) * q, y + Math.sin(a) * q];
  }), fill);
}
export function gift(g, x, y, s, color, ribbon = '#ffe08a') {
  box(g, x - s / 2, y - s / 2, s, s, s / 8, color);
  g.fillStyle = ribbon;
  g.fillRect(x - s / 10, y - s / 2, s / 5, s);
  g.fillRect(x - s / 2, y - s / 10, s, s / 5);
  poly(g, [[x, y - s / 2], [x - s / 3, y - s * 0.78], [x - s / 3, y - s / 2]], ribbon);
  poly(g, [[x, y - s / 2], [x + s / 3, y - s * 0.78], [x + s / 3, y - s / 2]], ribbon);
}
export function coal(g, x, y, s) {
  circle(g, x, y, s * 0.72, '#ff8d5c'); // glowing rim, so it stands out against the night
  poly(g, [[x - s * 0.5, y + s * 0.2], [x - s * 0.35, y - s * 0.35], [x + s * 0.1, y - s * 0.5], [x + s * 0.5, y - s * 0.1], [x + s * 0.35, y + s * 0.4], [x - s * 0.2, y + s * 0.45]], '#15131c');
  poly(g, [[x - s * 0.2, y - s * 0.2], [x + s * 0.1, y - s * 0.32], [x + s * 0.12, y - s * 0.05]], '#4b4658');
}
export function ornament(g, kind, x, y, s) {
  if (kind === 'star') star(g, x, y, s, '#ffd84f');
  else if (kind === 'ball') { circle(g, x, y, s * 0.85, '#e4504a'); circle(g, x - s * 0.3, y - s * 0.3, s * 0.2, '#ffd0c8'); }
  else if (kind === 'bell') {
    circle(g, x, y + s * 0.65, s * 0.25, '#9a6a14');
    g.beginPath();
    g.arc(x, y, s * 0.65, Math.PI, 0);
    g.lineTo(x + s * 0.9, y + s * 0.6);
    g.lineTo(x - s * 0.9, y + s * 0.6);
    g.fillStyle = '#f0b434';
    g.fill();
  } else if (kind === 'heart') {
    g.beginPath();
    g.moveTo(x, y + s * 0.8);
    g.bezierCurveTo(x - s * 1.7, y - s * 0.3, x - s * 0.6, y - s * 1.2, x, y - s * 0.35);
    g.bezierCurveTo(x + s * 0.6, y - s * 1.2, x + s * 1.7, y - s * 0.3, x, y + s * 0.8);
    g.fillStyle = '#ee86b0';
    g.fill();
  } else {
    // snow crystal
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      line(g, [[x - Math.cos(a) * s, y - Math.sin(a) * s], [x + Math.cos(a) * s, y + Math.sin(a) * s]], '#8fd6ff', s * 0.28);
    }
  }
}

const METAL = {
  1: { main: '#f5c84c', dark: '#c78d1c', light: '#fff0ad' },
  2: { main: '#cfd8e8', dark: '#8d9ab5', light: '#ffffff' },
  3: { main: '#cf8449', dark: '#8f5228', light: '#f3bd8b' },
};
/** The prizes, about 100 units tall around x, y: 1 is a golden star cup, 2 a silver bell and 3 a bronze gingerbread elf. */
export function trophy(g, place, x, y, s) {
  const { main, dark, light } = METAL[place];
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  // stand
  box(g, -27, 34, 54, 17, 4, INK);
  box(g, -15, 38, 30, 8, 2, main);
  box(g, -19, 27, 38, 9, 4, dark);
  if (place === 1) {
    for (const side of [-1, 1]) {
      g.beginPath();
      g.arc(side * 30, -22, 13, 0, Math.PI * 2);
      g.strokeStyle = dark;
      g.lineWidth = 7;
      g.stroke();
    }
    box(g, -5, 8, 10, 22, 3, dark);
    g.beginPath();
    g.moveTo(-33, -44);
    g.lineTo(33, -44);
    g.quadraticCurveTo(33, 14, 0, 16);
    g.quadraticCurveTo(-33, 14, -33, -44);
    g.fillStyle = main;
    g.fill();
    box(g, -37, -51, 74, 11, 5, light);
    star(g, 0, -17, 18, '#d8433d');
  } else if (place === 2) {
    circle(g, 0, 21, 8, dark);
    g.beginPath();
    g.moveTo(-34, 14);
    g.quadraticCurveTo(-24, 4, -24, -14);
    g.arc(0, -14, 24, Math.PI, 0);
    g.quadraticCurveTo(24, 4, 34, 14);
    g.closePath();
    g.fillStyle = main;
    g.fill();
    box(g, -37, 9, 74, 9, 4, dark);
    line(g, [[-14, -14], [-13, -4]], light, 6);
    // bow
    poly(g, [[0, -39], [-25, -52], [-25, -27]], '#d8433d');
    poly(g, [[0, -39], [25, -52], [25, -27]], '#d8433d');
    circle(g, 0, -39, 7, '#a92f2b');
  } else {
    line(g, [[-7, 8], [-13, 23]], main, 15);
    line(g, [[7, 8], [13, 23]], main, 15);
    line(g, [[-26, -14], [26, -14]], main, 14);
    box(g, -14, -20, 28, 34, 11, main);
    circle(g, 0, -29, 15, main);
    poly(g, [[-14, -37], [14, -37], [5, -57]], dark);
    circle(g, 5, -56, 4, light);
    // icing
    line(g, [[-14, -37], [14, -37]], light, 5);
    circle(g, -5, -29, 2, INK);
    circle(g, 5, -29, 2, INK);
    line(g, [[-5, -23], [0, -20], [5, -23]], light, 2.5);
    circle(g, 0, -8, 2.8, light);
    circle(g, 0, 2, 2.8, light);
    line(g, [[-27, -19], [-27, -9]], light, 3);
    line(g, [[27, -19], [27, -9]], light, 3);
  }
  g.restore();
}
