// All sound is made in code. The tune is original: sleigh bells, a bouncy bass and a bell melody.
let ac = null;
let master;
let musicBus;
let noise;
let timer = null;
let step = 0;
let nextAt = 0;
let bpm = 126;
let musicOn = false;
let soundOn = localStorage.getItem('tr-sound') !== 'off';

/** Phones only allow sound after a tap, so call this from a tap handler. */
export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = soundOn ? 0.8 : 0;
    master.connect(ac.destination);
    musicBus = ac.createGain();
    musicBus.gain.value = 0.42;
    musicBus.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (musicOn) play();
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}

function tone(freq, at, len, { type = 'triangle', vol = 0.2, to = null, bus = master } = {}) {
  const o = ac.createOscillator();
  const v = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + len);
  v.gain.setValueAtTime(0.0001, at);
  v.gain.exponentialRampToValueAtTime(vol, at + 0.008);
  v.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(v).connect(bus);
  o.start(at);
  o.stop(at + len + 0.02);
}
function hiss(at, len, vol, freq, bus = master) {
  const s = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  const v = ac.createGain();
  s.buffer = noise;
  f.type = 'highpass';
  f.frequency.value = freq;
  v.gain.setValueAtTime(vol, at);
  v.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f).connect(v).connect(bus);
  s.start(at);
  s.stop(at + len);
}
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Eighth notes, 8 to a bar. 0 is a rest.
const MELODY = [
  67, 0, 72, 74, 76, 0, 72, 0, 81, 0, 79, 76, 72, 0, 76, 0, 77, 0, 81, 0, 79, 77, 74, 0, 76, 74, 71, 0, 67, 0, 0, 0,
  67, 0, 72, 74, 76, 0, 79, 0, 81, 0, 84, 0, 83, 81, 76, 0, 77, 76, 74, 0, 81, 0, 77, 0, 74, 0, 71, 0, 72, 0, 0, 0,
];
const BASS = [48, 45, 41, 43, 48, 45, 50, 43];
const CHORD = [[60, 64, 67], [57, 60, 64], [57, 60, 65], [59, 62, 67], [60, 64, 67], [57, 60, 64], [57, 62, 65], [59, 62, 65]];

function schedule() {
  while (nextAt < ac.currentTime + 0.2) {
    const s = step % 64;
    const bar = s >> 3;
    const beat = s % 8;
    const len = 60 / bpm / 2;
    if (MELODY[s]) {
      tone(hz(MELODY[s]), nextAt, len * 1.9, { type: 'triangle', vol: 0.3, bus: musicBus });
      tone(hz(MELODY[s] + 12), nextAt, len * 1.1, { type: 'sine', vol: 0.09, bus: musicBus });
    }
    if (beat % 4 === 0) tone(hz(BASS[bar] + (beat ? 7 : 0)), nextAt, len * 1.6, { type: 'triangle', vol: 0.42, bus: musicBus });
    if (beat % 4 === 2) for (const n of CHORD[bar]) tone(hz(n), nextAt, len * 0.8, { type: 'square', vol: 0.035, bus: musicBus });
    hiss(nextAt, 0.07, beat % 2 ? 0.05 : 0.12, 7500, musicBus); // sleigh bells
    nextAt += len * (beat % 2 ? 0.88 : 1.12); // a little swing
    step++;
  }
}
function play() {
  if (!ac || timer) return;
  nextAt = ac.currentTime + 0.1;
  step = 0;
  timer = setInterval(() => {
    // After the phone was locked, skip ahead instead of playing everything at once.
    if (nextAt < ac.currentTime - 0.3) nextAt = ac.currentTime + 0.05;
    schedule();
  }, 60);
}
function stop() {
  clearInterval(timer);
  timer = null;
}

export const setTempo = (speed) => { bpm = 126 * speed; };
export function setMusic(on) {
  musicOn = on;
  if (on) play();
  else stop();
}
export const isSoundOn = () => soundOn;
export function setSound(on) {
  soundOn = on;
  localStorage.setItem('tr-sound', on ? 'on' : 'off');
  if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.02);
}

const run = (notes, gap, opts) => notes.forEach((n, i) => tone(hz(n), ac.currentTime + i * gap, opts.len || 0.18, opts));
const SFX = {
  tick: () => tone(660, ac.currentTime, 0.09, { type: 'square', vol: 0.08 }),
  go: () => tone(1320, ac.currentTime, 0.25, { type: 'square', vol: 0.1 }),
  good: () => tone(880, ac.currentTime, 0.12, { vol: 0.25, to: 1480 }),
  oops: () => tone(210, ac.currentTime, 0.22, { type: 'sawtooth', vol: 0.12, to: 90 }),
  swish: () => hiss(ac.currentTime, 0.12, 0.12, 2500),
  toot: () => { for (const f of [523, 659]) for (const d of [0, 0.22]) tone(f, ac.currentTime + d, d ? 0.4 : 0.15, { type: 'square', vol: 0.06 }); },
  win: () => run([72, 76, 79, 84], 0.08, { vol: 0.25 }),
  fail: () => run([64, 61, 58, 52], 0.13, { type: 'sawtooth', vol: 0.09, len: 0.2 }),
  bonus: () => run([79, 84, 88, 91, 88, 91, 96], 0.09, { type: 'square', vol: 0.09, len: 0.22 }),
  drumroll: () => {
    for (let i = 0; i < 36; i++) {
      const at = ac.currentTime + i * 0.05;
      hiss(at, 0.06, 0.05 + i * 0.004, 1400);
      tone(150, at, 0.05, { vol: 0.05 + i * 0.003, to: 90 });
    }
  },
  finale: () => run([67, 72, 76, 79, 76, 79, 84, 88], 0.11, { vol: 0.28, len: 0.35 }),
};
export function sfx(name) {
  if (ac && soundOn && ac.state === 'running') SFX[name]();
}
