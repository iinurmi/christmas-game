// `npm run scoring`: shows how each challenge gives points, with the numbers now in public/scoring.js.
import { SCORING, TEAM_GAMES, TYPES } from '../public/scoring.js';
import { scoreResult, speedPointsOf } from '../src/logic.js';
import { INFO } from '../public/games.js';

const TITLES = { race: 'RACE: finish as fast as you can', skill: 'SKILL: being exact matters most', fixed: "FIXED TIME: speed can't count", team: `TEAMS: the best team gets ${TEAM_GAMES.winner}, the others up to ${TEAM_GAMES.others}` };
const GENERAL = ['type', 'how', 'speedPoints'];

for (const type of Object.keys(TYPES)) {
  console.log(`\n${TITLES[type] ?? type}`);
  const timed = Object.keys(SCORING).some((id) => SCORING[id].type === type && speedPointsOf(id));
  if (timed) console.log(`${''.padEnd(26)}Points for a perfect result: fastest / 0.05 / 0.1 / 0.5 / 1 / 4 seconds behind`);
  for (const [id, x] of Object.entries(SCORING)) {
    if (x.type !== type) continue;
    const at = (behind) => String(scoreResult({ game: id, duration: 10000, times: 1 }, { quality: 1, timeMs: 3000 + behind }, 3000)).padStart(3);
    const speed = speedPointsOf(id) ? `${[0, 50, 100, 500, 1000, 4000].map(at).join(' / ')}   ` : '';
    const own = Object.entries(x).filter(([key]) => !GENERAL.includes(key)).map(([key, v]) => `${key} ${v}`).join(', ');
    console.log(`  ${INFO[id].title.padEnd(24)}${speed}${x.how}${own ? `  [${own}]` : ''}`);
  }
}
console.log('\nChange the numbers in public/scoring.js, then run npm test.');
