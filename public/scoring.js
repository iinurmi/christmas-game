// All scoring numbers in one place. Change a number, save, run `npm test`, and look at the result with `npm run scoring`.
// The phones and the server both read this file, so they always agree.
//
// How a round is scored:
//   1. The challenge gives a result from 0 to 100 % (how well you did).
//   2. Finishing early gives up to `speedPoints` of the 100 points. The rest come from the result alone.
//      With 20 speed points, a perfect result gives 100 when quick and 80 when slow. Quick but bad still gives little.
//   3. The bonus round counts 2x and the last round 3x.

/** What kind of challenge it is, and how many of the 100 points speed is worth. A challenge can have its own `speedPoints` instead. */
export const TYPES = {
  race: { speedPoints: 20 }, // finish the task as fast as you can
  skill: { speedPoints: 10 }, // being exact matters most, but you can still finish early
  fixed: { speedPoints: 0 }, // always takes the same time, so speed can't count
  team: { speedPoints: 0 }, // teams play against each other live, see TEAM_GAMES
};

/** Team challenges: what the best team gets, and the most that the others can get. */
export const TEAM_GAMES = { winner: 100, others: 70 };

/** Everyone who tries gets about this many % at least (not in team challenges). It hardly changes good results. Keep it at 30 or less. */
export const TRYING = 20;

// In every challenge:
//   type          one of the TYPES above
//   how           what gives points, in plain words. Only for people, the game does not show it.
//   fullSpeedAt   all speed points if you finish before this % of the time has gone. About where a quick player is done.
//   noSpeedAt     no speed points from this % of the time on
// The other numbers belong to that challenge. Costs are positive numbers: 5 means 5 % is taken away.
export const SCORING = {
  // ---------- race: finish as fast as you can ----------
  list: {
    type: 'race', how: 'Tap the 5 right names', fullSpeedAt: 25, noSpeedAt: 80,
    wrongTap: 20, // % off the result for each wrong name
  },
  lights: {
    type: 'race', how: 'Fix every dark bulb', fullSpeedAt: 20, noSpeedAt: 70,
    wrongTap: 50, // % of one bulb's worth: 50 means two wrong taps cost as much as one bulb gives
  },
  candles: {
    type: 'race', how: 'Light the candles in the right order', fullSpeedAt: 25, noSpeedAt: 75,
    wrongTap: 12, // % off the result for each wrong candle
  },
  tree: { type: 'race', how: 'Remember the ornaments. A wrong one is lost', fullSpeedAt: 30, noSpeedAt: 65 },
  globe: { type: 'race', how: 'Swipe until the globe is full of snow', fullSpeedAt: 30, noSpeedAt: 100 },
  wrap: {
    type: 'race', how: 'Swipe 8 times in the right direction', fullSpeedAt: 30, noSpeedAt: 90,
    wrongSwipe: 6, // % off the result for each wrong swipe
  },
  shop: {
    type: 'race', how: 'Buy one of each gift within the budget', fullSpeedAt: 25, noSpeedAt: 100,
    overBudget: 8, // % off the result for each try that costs too much
  },
  snowball: {
    type: 'race', how: 'Hit the target 4 times', fullSpeedAt: 25, noSpeedAt: 100,
    miss: 5, // % off the result for each miss
  },
  brush: { type: 'race', how: 'Rub every tooth clean', fullSpeedAt: 35, noSpeedAt: 100 },
  hockey: {
    type: 'race', how: 'Score 4 goals', fullSpeedAt: 25, noSpeedAt: 100,
    miss: 5, // % off the result for each shot that is saved or goes wide
  },
  candy: { type: 'race', how: 'Tap until the box is empty', fullSpeedAt: 40, noSpeedAt: 100 },
  railway: { type: 'race', how: 'Repair the whole track', fullSpeedAt: 35, noSpeedAt: 100 },
  porridge: { type: 'race', how: 'Pour 4 cartons of milk into the pot. Spilled milk is lost', fullSpeedAt: 40, noSpeedAt: 100 },
  swap: { type: 'race', how: 'Follow the star 3 times. A wrong guess is lost', fullSpeedAt: 78, noSpeedAt: 100 }, // most of the time goes to watching
  pekoni: {
    type: 'race', how: 'Tap the ham 3 times', fullSpeedAt: 30, noSpeedAt: 100,
    miss: 5, // % off the result for each tap that misses the ham
  },

  // ---------- skill: being exact matters most, being quick helps a little ----------
  roof: {
    type: 'skill', how: 'Stop close to the chimney', fullSpeedAt: 10, noSpeedAt: 100,
    perfectWithin: 7, // this close is 100 %. The screen is 360 wide
    zeroAt: 130, // the result falls towards 0 at this distance
    atLeast: 10, // % for any stop
  },
  draw: {
    type: 'skill', how: 'Draw the same shape, then tap Done', fullSpeedAt: 40, noSpeedAt: 100,
    perfectWithin: 5, // average distance from the right line that is still 100 %. The shape is 200 wide
    zeroAt: 26, // and the distance that gives 0
  },
  wine: {
    type: 'skill', how: 'Stop pouring close to the line, 3 cups', fullSpeedAt: 72, noSpeedAt: 100, // the pouring itself takes most of the time
    perfectFrom: 95, // % of the line that already counts as perfect
    perfectTo: 105, // and how far over the line still does
    zeroAt: 25, // the result falls towards 0 at this % of the line
    atLeast: 10, // % for any cup that was poured
    overAtMost: 35, // % for a cup that went over the line, and less the further over
  },
  saw: {
    type: 'skill', how: 'Stop sawing close to the mark', fullSpeedAt: 30, noSpeedAt: 100,
    perfectWithin: 2.5, // % of the trunk from the mark that is still perfect
    zeroAt: 26.5, // % of the trunk from the mark where the result has fallen towards 0
    atLeast: 20, // % for a tree that was sawn too little
    crushedAtMost: 50, // % when the tree falls on you, and less the longer you went on
    crushedAtLeast: 15,
  },
  photo: {
    type: 'skill', how: 'Take the photo when everybody looks good', fullSpeedAt: 35, noSpeedAt: 100,
    spoilt: [100, 60, 35, 15, 5], // % when 0, 1, 2, 3, or more people look silly
  },
  mug: {
    type: 'skill', how: 'Slide 4 mugs close to the elf. Off the bar gives 0', fullSpeedAt: 60, noSpeedAt: 100,
    perfectWithin: 14, // this close to the elf is 100 %. The bar is 360 long
    zeroAt: 109, // this far gives 0
  },

  // ---------- fixed: always takes the same time ----------
  drop: {
    type: 'fixed', how: 'Catch the presents, not the coal',
    coal: 100, // % of one present's worth that a piece of coal costs
  },
  board: { type: 'fixed', how: 'Jump over 6 cliffs' },
  chute: {
    type: 'fixed', how: 'Land close to the chimney',
    perfectWithin: 13, // this close is 100 %. The screen is 360 wide
    zeroAt: 130, // the result falls towards 0 at this distance
    atLeast: 10, // % for any landing you steered
  },
  deer: {
    type: 'fixed', how: 'Stay on, and sit upright',
    stayingOn: 50, // % for just staying on. The rest comes from sitting upright
  },
  ham: {
    type: 'fixed', how: 'Bonk the mice early, spare the kittens',
    quickBefore: 40, // full points if the mouse has come less than this % of its way
    lateMouse: 50, // % of a mouse's worth right next to the ham
    kitten: 50, // % of one mouse's worth that a bonked kitten costs
  },
  sprout: {
    type: 'fixed', how: 'Hit 6 sprouts at the right moment',
    perfectWithin: 60, // milliseconds early or late that still count as perfect. 170 is a miss
    atLeast: 25, // % for a sprout that was only just hit
  },
  traffic: { type: 'fixed', how: 'Dodge 7 rows of traffic' },
  delivery: {
    type: 'fixed', how: 'Drop the right thing close to each child',
    perfectWithin: 18, // this close to the child is 100 %
    zeroAt: 74, // the result falls towards 0 at this distance. Further than 58 is a miss
    wrongItem: 0, // % of one child's worth that the wrong thing costs. 0: the same as giving nothing
    stray: 3, // % off the result for each drop that reaches nobody
  },
  nose: {
    type: 'fixed', how: 'Sniff at the last moment. Too late gives 0',
    perfectFrom: 88, // % of the drip's way from where a sniff is perfect
    zeroAt: 20, // the result falls towards 0 at this % of the way
    atLeast: 10, // % for any sniff that was not too late
  },
  flight: { type: 'fixed', how: 'Dodge 7 missiles' },

  // ---------- team: teams play against each other live ----------
  tug: {
    type: 'team', how: 'Tap as fast as you can, only on green in the harder version',
    redTap: 1, // how many taps a tap on red costs
  },
  curling: {
    type: 'team', how: "Rub the team's ham close to the target",
    target: 65, // where the target is, in % of the ice. Too far is as bad as too short
  },
  fight: {
    type: 'team', how: 'Hit the other teams when they peek out',
    friend: 100, // % of one hit's worth that hitting a friend costs
    miss: 30, // % of one hit's worth that a miss costs
  },
  shovel: {
    type: 'team', how: 'Have the cleanest yard',
    rivalSnow: 50, // how much the snow others throw at you counts, in % of your own snow
  },
};
