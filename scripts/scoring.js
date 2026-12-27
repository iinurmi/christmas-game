// `npm run scoring`: shows how each challenge gives points, with the numbers now in public/scoring.js.
import { SCORING, TEAM_GAMES, TYPES } from '../public/scoring.js';
import { GAMES, scoreResult, speedOf } from '../src/logic.js';
import { INFO } from '../public/games.js';

const TITLES = { race: 'RACE: finish as fast as you can', skill: 'SKILL: being exact matters most', fixed: "FIXED TIME: speed can't count", team: `TEAMS: the best team gets ${TEAM_GAMES.winner}, the others up to ${TEAM_GAMES.others}` };
const GENERAL = ['type', 'how', 'speedPoints', 'fullSpeedAt', 'noSpeedAt'];

for (const type of Object.keys(TYPES)) {
  console.log(`\n${TITLES[type] ?? type}`);
  const timed = Object.keys(SCORING).some((id) => SCORING[id].type === type && speedOf(id).points);
  if (timed) console.log(`${''.padEnd(26)}Points for a perfect result when: quick / halfway / slow`);
  for (const [id, x] of Object.entries(SCORING)) {
    if (x.type !== type) continue;
    const { points, quick, slow } = speedOf(id);
    const at = (share) => String(scoreResult({ game: id, duration: GAMES[id].ms, times: 1 }, { quality: 1, timeMs: share * GAMES[id].ms })).padStart(3);
    const speed = points ? `${at(quick)} / ${at((quick + slow) / 2)} / ${at(slow)}   ` : '';
    const own = Object.entries(x).filter(([key]) => !GENERAL.includes(key)).map(([key, v]) => `${key} ${v}`).join(', ');
    console.log(`  ${INFO[id].title.padEnd(24)}${speed}${x.how}${own ? `  [${own}]` : ''}`);
  }
}
console.log('\nChange the numbers in public/scoring.js, then run npm test.');
