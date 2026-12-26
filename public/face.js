// Taking a face photo and framing it: only the face goes to the other players. See docs/decisions/0002-face-photos.md.
// No camera permission is needed: a file input opens the phone's own camera, and a file picker on a computer.
import { elf } from './art.js';

const MAX_BYTES = 16384; // the server's limit for one photo
const SIZES = [128, 96]; // the photo is square; the smaller size only if the bigger one can't be made small enough
const QUALITIES = [0.85, 0.7, 0.55, 0.4];
const LONGEST = 1024; // camera photos are shrunk to this first, so moving them stays smooth
const VIEW = 300; // the framing canvas, in units
const R = 118; // the round guide, in the middle of it
const MAX_ZOOM = 5;
const PREVIEW = 124; // the elf that wears the photo while you frame it, in CSS pixels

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

/** How many bytes the picture in a base64 data URL takes. */
export function dataBytes(url) {
  const b64 = url.slice(url.indexOf(',') + 1);
  return Math.floor((b64.length * 3) / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0);
}

/** Keeps the photo covering the whole circle. `s` is VIEW units per photo pixel, `x` and `y` the photo's middle. */
export function clampView(view, w, h) {
  const fit = (2 * R) / Math.min(w, h);
  const s = Math.max(fit, Math.min(fit * MAX_ZOOM, view.s));
  const room = (size) => Math.max(0, (size * s) / 2 - R);
  const keep = (c, size) => Math.max(VIEW / 2 - room(size), Math.min(VIEW / 2 + room(size), c));
  return { s, x: keep(view.x, w), y: keep(view.y, h) };
}

let input = null; // the hidden file input, while the camera is open
let framing = null; // the framing screen's Cancel, while it is open

/** Closes the camera's file input and the framing screen, as if the player had pressed Cancel. */
export function closeFace() {
  input?.remove();
  input = null;
  framing?.();
}

/**
 * Opens the camera, then the framing screen. Call it straight from a tap, or the browser won't open the camera.
 * Resolves with a small square JPEG data URL, or null if the player gave up or `stillWanted()` says it's too late.
 */
export function chooseFace(stillWanted = () => true, looks = {}) {
  closeFace();
  return new Promise((resolve, reject) => {
    const mine = h('input', { type: 'file', accept: 'image/*', capture: 'user', class: 'offscreen', tabindex: '-1', 'aria-hidden': 'true' });
    input = mine;
    const done = () => {
      mine.remove();
      if (input === mine) input = null;
    };
    mine.addEventListener('cancel', () => { done(); resolve(null); });
    mine.addEventListener('change', async () => {
      const file = mine.files?.[0];
      done();
      if (!file) return resolve(null);
      try {
        const picture = await readPicture(file);
        resolve(stillWanted() ? await frame(picture, looks) : null);
      } catch (e) {
        reject(e);
      }
    });
    document.body.append(mine);
    mine.click();
  });
}

/** The chosen file as a canvas, the right way up and at most LONGEST pixels across. */
async function readPicture(file) {
  const fail = () => new Error('That photo could not be opened. Try another one.');
  let source;
  try {
    try {
      source = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Older browsers: read the file as a data URL (the page may not show blob: URLs).
      const url = await new Promise((ok, no) => {
        const reader = new FileReader();
        reader.onload = () => ok(reader.result);
        reader.onerror = () => no(reader.error);
        reader.readAsDataURL(file);
      });
      source = new Image();
      source.src = url;
      await source.decode();
    }
  } catch {
    throw fail();
  }
  const w = source.naturalWidth || source.width;
  const hgt = source.naturalHeight || source.height;
  if (!w || !hgt) throw fail();
  const k = Math.min(1, LONGEST / Math.max(w, hgt));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(hgt * k));
  c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
  source.close?.();
  return c;
}

/** Draws the photo where the view puts it, in VIEW units. */
function paint(g, pic, view) {
  const w = pic.width * view.s;
  const hgt = pic.height * view.s;
  g.drawImage(pic, view.x - w / 2, view.y - hgt / 2, w, hgt);
}

/** What is inside the circle, on a small canvas, for the elf that shows how it will look. */
function crop(pic, view, into) {
  const g = into.getContext('2d');
  const k = into.width / (2 * R);
  g.setTransform(k, 0, 0, k, -(VIEW / 2 - R) * k, -(VIEW / 2 - R) * k);
  paint(g, pic, view);
}

/** The framing screen: drag to move, pinch or slide to zoom, while an elf in your `looks` wears the photo. Resolves with the data URL, or null on Cancel. */
function frame(pic, looks) {
  closeFace();
  return new Promise((resolve, reject) => {
    const pw = pic.width;
    const ph = pic.height;
    const fit = (2 * R) / Math.min(pw, ph);
    let view = clampView({ s: fit, x: VIEW / 2, y: VIEW / 2 }, pw, ph);

    const canvas = h('canvas', { class: 'framing', role: 'img', 'aria-label': 'Your photo behind a round guide' });
    const zoom = h('input', { type: 'range', min: '0', max: '100', step: '1', value: '0', 'aria-label': 'Zoom' });
    const preview = h('canvas', { class: 'elf', role: 'img', 'aria-label': 'Your elf wearing the photo' });
    const dpr = Math.min(3, devicePixelRatio || 1);
    preview.width = preview.height = Math.round(PREVIEW * dpr);
    preview.style.width = preview.style.height = `${PREVIEW}px`;
    const face = document.createElement('canvas');
    face.width = face.height = 128;
    const use = h('button', { type: 'button', class: 'main' }, 'Use photo');
    const cancel = h('button', { type: 'button' }, 'Cancel');
    const screen = h('div', { class: 'framer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'framer-title' },
      h('h2', { id: 'framer-title' }, 'Fit your face in the circle'),
      canvas,
      h('div', { class: 'tryon' }, preview, zoom),
      h('div', { class: 'row even' }, cancel, use));

    let queued = false;
    const draw = () => {
      queued = false;
      const b = canvas.getBoundingClientRect();
      const px = Math.round(b.width * Math.min(3, devicePixelRatio || 1)) || VIEW;
      if (canvas.width !== px) canvas.width = canvas.height = px;
      const g = canvas.getContext('2d');
      g.setTransform(px / VIEW, 0, 0, px / VIEW, 0, 0);
      g.fillStyle = '#0d1130';
      g.fillRect(0, 0, VIEW, VIEW);
      paint(g, pic, view);
      // Darken everything outside the circle, then draw the guide.
      g.beginPath();
      g.rect(0, 0, VIEW, VIEW);
      g.arc(VIEW / 2, VIEW / 2, R, 0, Math.PI * 2);
      g.fillStyle = 'rgba(13,17,48,.65)';
      g.fill('evenodd');
      g.beginPath();
      g.arc(VIEW / 2, VIEW / 2, R, 0, Math.PI * 2);
      g.setLineDash([10, 8]);
      g.strokeStyle = '#fff4dd';
      g.lineWidth = 3;
      g.stroke();
      g.setLineDash([]);
      // The elf wears what is in the circle right now.
      crop(pic, view, face);
      const p = preview.getContext('2d');
      const k = preview.width / 170;
      p.setTransform(1, 0, 0, 1, 0, 0);
      p.clearRect(0, 0, preview.width, preview.height);
      elf(p, preview.width / 2, 112 * k, k, { ...looks, face, t: 0 });
    };
    const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    const showZoom = () => { zoom.value = String(Math.round((Math.log(view.s / fit) / Math.log(MAX_ZOOM)) * 100)); };
    /** Zooms to scale `s`, keeping the spot under (fx, fy) where it is. */
    const zoomTo = (s, fx = VIEW / 2, fy = VIEW / 2) => {
      const k = clampView({ ...view, s }, pw, ph).s / view.s;
      view = clampView({ s: view.s * k, x: fx - (fx - view.x) * k, y: fy - (fy - view.y) * k }, pw, ph);
      redraw();
    };

    // One finger moves the photo. Two fingers move it and pinch to zoom.
    const pointers = new Map();
    const at = (e) => {
      const b = canvas.getBoundingClientRect();
      return [((e.clientX - b.left) / b.width) * VIEW, ((e.clientY - b.top) / b.height) * VIEW];
    };
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      pointers.set(e.pointerId, at(e));
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      const before = [...pointers.values()];
      pointers.set(e.pointerId, at(e));
      const after = [...pointers.values()];
      if (after.length === 1) {
        view = clampView({ ...view, x: view.x + after[0][0] - before[0][0], y: view.y + after[0][1] - before[0][1] }, pw, ph);
        return redraw();
      }
      const mid = (p) => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2];
      const gap = (p) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1;
      const [ax, ay] = mid(before);
      const [bx, by] = mid(after);
      view = clampView({ ...view, x: view.x + bx - ax, y: view.y + by - ay }, pw, ph);
      zoomTo(view.s * (gap(after) / gap(before)), bx, by);
      showZoom();
    });
    for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => pointers.delete(e.pointerId));
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoomTo(view.s * Math.exp(-e.deltaY / 400), ...at(e));
      showZoom();
    }, { passive: false });
    zoom.addEventListener('input', () => zoomTo(fit * MAX_ZOOM ** (Number(zoom.value) / 100)));
    addEventListener('resize', redraw);

    const finish = (result, error) => {
      if (framing !== cancelIt) return;
      framing = null;
      removeEventListener('resize', redraw);
      screen.remove();
      if (error) reject(error);
      else resolve(result);
    };
    const cancelIt = () => finish(null);
    framing = cancelIt;
    cancel.addEventListener('click', cancelIt);
    screen.addEventListener('keydown', (e) => { if (e.key === 'Escape') cancelIt(); });
    use.addEventListener('click', () => {
      try {
        finish(exportFace(pic, view));
      } catch (e) {
        finish(null, e);
      }
    });

    document.body.append(screen);
    use.focus({ preventScroll: true });
    redraw();
  });
}

/** What is inside the circle, as a square JPEG data URL of at most MAX_BYTES. */
function exportFace(pic, view) {
  for (const size of SIZES) {
    // Shrinking in two steps keeps the photo smooth.
    const big = document.createElement('canvas');
    big.width = big.height = size * 2;
    const out = document.createElement('canvas');
    out.width = out.height = size;
    for (const c of [big, out]) {
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.fillStyle = '#8d96b8'; // only the circle is ever shown, so the corners are left plain
      g.fillRect(0, 0, c.width, c.width);
      const k = c.width / (2 * R);
      g.setTransform(k, 0, 0, k, -(VIEW / 2 - R) * k, -(VIEW / 2 - R) * k);
      g.beginPath();
      g.arc(VIEW / 2, VIEW / 2, R, 0, Math.PI * 2);
      g.clip();
      if (c === big) paint(g, pic, view);
      else g.drawImage(big, VIEW / 2 - R, VIEW / 2 - R, 2 * R, 2 * R);
    }
    for (const quality of QUALITIES) {
      const url = out.toDataURL('image/jpeg', quality);
      if (!url.startsWith('data:image/jpeg;base64,')) throw new Error('This browser cannot save the photo.');
      if (dataBytes(url) <= MAX_BYTES) return url;
    }
  }
  throw new Error('That photo is too big. Try another one.');
}
