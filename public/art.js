// Everything is drawn in code on a canvas of 360 x 520 units. No image files.
export const W = 360;
export const H = 520;
export const COLORS = ['#e4504a', '#37a878', '#4a93e0', '#f0b434', '#a478dc', '#ee86b0'];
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

/** Text on one or two lines, split at the most even space. */
export function twoLines(g, str, x, y, size, width, color) {
  g.font = `800 ${size}px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
  if (g.measureText(str).width <= width) return text(g, str, x, y, size, color);
  const words = str.split(' ');
  let cut = 1;
  const uneven = (i) => Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
  for (let i = 2; i < words.length; i++) if (uneven(i) < uneven(cut)) cut = i;
  fitText(g, words.slice(0, cut).join(' '), x, y - size * 0.6, size, width, color);
  fitText(g, words.slice(cut).join(' '), x, y + size * 0.6, size, width, color);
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

/** The tonttu: a bean-shaped elf with a crooked zigzag cap, one tooth and enormous mittens. */
export function elf(g, x, y, s, { color = COLORS[0], mood = 'happy', prop = null, t = 0 } = {}) {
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
  box(g, -22, -24, 44, 36, 18, prop === 'soot' ? '#6d6670' : '#f7cda8');
  // zigzag cap
  poly(g, [[-31, -22], [-24, -52], [-6, -46], [-12, -76], [8, -66], [22, -92], [24, -52], [31, -22]], color);
  line(g, [[-30, -24], [-15, -28], [0, -24], [15, -28], [30, -24]], CREAM, 8);
  circle(g, 22, -94, 8, '#f5c84c');
  // face
  if (mood === 'happy') {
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
export function santa(g, x, y, s) {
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
  poly(g, [[-22, -30], [22, -30], [10, -56], [-30, -50]], '#c9403b');
  line(g, [[-21, -31], [21, -31]], '#fff', 9);
  circle(g, -31, -49, 7, '#fff');
  g.restore();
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
