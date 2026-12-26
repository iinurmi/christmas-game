// The end of the game: 3rd, 2nd and 1st place step onto the podium, each with a trophy.
import { COLORS, CREAM, H, INK, W, box, elf, fitText, night, star, text, trophy } from './art.js';

const GROUND = 468;
// By place: where the step stands, how tall it is, when its trophy appears and when its elf does (ms).
const PLACES = {
  1: { x: 180, tall: 150, color: '#d8433d', trophyAt: 5200, elfAt: 7000, size: 0.9, word: '1st place' },
  2: { x: 65, tall: 108, color: '#37a878', trophyAt: 2800, elfAt: 3700, size: 0.8, word: '2nd place' },
  3: { x: 295, tall: 80, color: '#4a93e0', trophyAt: 500, elfAt: 1400, size: 0.8, word: '3rd place' },
};
const END = 10500;
/** With only two players there is no 3rd place to wait for. */
const skipped = (count) => (count < 3 ? PLACES[2].trophyAt - PLACES[3].trophyAt : 0);
const order = (count) => [3, 2, 1].filter((place) => place <= count);

export const podiumLength = (count) => END - skipped(count);

/** Which sound belongs to each moment, in order. */
export function podiumCues(count) {
  return order(count).flatMap((place) => [
    { at: PLACES[place].trophyAt - skipped(count), sound: place === 1 ? 'drumroll' : 'swish' },
    { at: PLACES[place].elfAt - skipped(count), sound: place === 1 ? 'finale' : 'win' },
  ]);
}

const clamp = (v) => Math.max(0, Math.min(1, v));
/** 0 to 1, going a little too far before it settles. */
const spring = (v) => { const k = clamp(v) - 1; return 1 + 2.7 * k ** 3 + 1.7 * k ** 2; };
const smooth = (v) => { const k = clamp(v); return k * k * (3 - 2 * k); };

/**
 * `players` is best first, and only the first three are used. A team is one entry with its `members`. `t` is ms since the start.
 * `faceOf(id)` gives a player's photo, or null for the drawn face.
 */
export function drawPodium(g, players, t, now, faceOf = () => null) {
  const count = Math.min(3, players.length);
  const time = t + skipped(count);
  night(g, now, GROUND);

  for (const place of order(count)) {
    const { x, tall, color, elfAt } = PLACES[place];
    const { members } = players[place - 1];
    // A team's step gets the team colour only when the team appears, so it gives nothing away.
    const fill = !members ? color : time >= elfAt && members.length ? COLORS[members[0].color] : '#6470ad';
    box(g, x - 54, GROUND - tall, 108, tall + 8, [12, 12, 4, 4], fill);
    box(g, x - 58, GROUND - tall - 4, 116, 14, 7, CREAM);
  }

  let heading = null;
  for (const place of order(count)) {
    const { x, tall, trophyAt, elfAt, size, word } = PLACES[place];
    if (time < trophyAt) continue;
    const p = players[place - 1];
    const here = time >= elfAt;
    heading = { word, name: here ? p.name : null, age: time - elfAt };
    if (here) {
      const up = spring((time - elfAt) / 450);
      const group = p.members ?? [p];
      const s = size * Math.max(0.01, up) * [1, 1, 0.72, 0.6][Math.min(3, group.length)];
      const gap = group.length > 1 ? 72 / (group.length - 1) : 0;
      group.forEach((m, i) => elf(g, x + (i - (group.length - 1) / 2) * gap, GROUND - tall - 4 - 51 * s, s, {
        color: COLORS[m.color], character: m.character, face: faceOf(m.id), t: now + place * 90 + i * 130, prop: place === 1 ? 'stars' : null,
      }));
      fitText(g, p.name, x, GROUND + 28, 20, 106, INK);
    }
    // Big in the middle first, then down onto the front of the step.
    const down = smooth((time - elfAt + 350) / 350);
    const pop = spring((time - trophyAt) / 400);
    const wait = 1 - down;
    const shake = place === 1 ? Math.sin(now / 28) * 3 * wait * clamp((time - trophyAt) / 1200) : 0;
    trophy(g, place, W / 2 + (x - W / 2) * down + shake, 190 + (GROUND - tall / 2 + 5 - 190) * down, Math.max(0.01, pop) * (1.5 * wait + 0.58 * down));
  }

  if (!heading) text(g, 'The winners are…', W / 2, 60, 34, CREAM, { outline: INK });
  else {
    text(g, heading.word, W / 2, 38, heading.name ? 24 : 42, '#ffd84f', { outline: INK });
    if (heading.name) fitText(g, heading.name, W / 2, 80, 46 * Math.max(0.01, spring(heading.age / 300)), W - 30, CREAM, { outline: INK });
  }

  const party = time - PLACES[1].elfAt;
  if (party > 0) {
    for (let i = 0; i < 36; i++) {
      const y = -20 - (i * 61) % 420 + party * (0.2 + (i % 4) * 0.04);
      if (y > H + 20) continue;
      const cx = (i * 97 + 13) % W + Math.sin(now / 300 + i) * 10;
      if (i % 3) box(g, cx, y, 7, 5 + Math.abs(Math.sin(now / 120 + i)) * 7, 2, COLORS[i % 6]);
      else star(g, cx, y, 8, '#ffd84f');
    }
  }
}
