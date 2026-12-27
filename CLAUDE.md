# Project guide for Claude

Tonttu Rush: a mobile-first Christmas party game of tiny minigames for 1-10 players. The maintainer is not a full-time developer: explain in plain language and keep steps click-by-click. Spun off from the small-app-template, without its login and database.

It is an original game. Keep names, characters, art, minigames and music our own; never copy them from other games.

## Where things are
- `src/logic.js`: rules (minigame list, round order, scoring, awards, teams, limits on impossible results). `src/rooms.js`: rooms and round timing, in memory. `src/app.js`: HTTP, security headers, rate limits, live event stream.
- `public/scoring.js`: every scoring number (speed points, penalties, how exact you must be), read by both phones and server. `npm run scoring` shows them as a list.
- `public/games.js`: the minigames. `public/podium.js`: the winners at the end. `public/art.js`: drawing. `public/audio.js`: music and sounds. `public/app.js`: screens, connection, minigame runner.
- Node.js 24, **zero npm dependencies**, no build step.

## Adding or changing a minigame
1. Add it to `GAMES` in `src/logic.js` and to `INFO` and `MAKERS` in `public/games.js`. Add it to `SCORING` in `public/scoring.js`: `race` or `skill` if a player can finish early (up to 10-20 of the 100 points then depend on how far behind the fastest player you finish), and give it a `pace` for bots in `GAMES`, `fixed` if it always takes the same time. Write scoring numbers there, never in the code, and read them as `SCORING.id.name`: a test checks that every one is used. `buildRounds` picks 10 at random from the ones the host has chosen (all by default, new ones included), uses the `twist` version in the second half, and adds the bonus (2x) and last-round (3x) multipliers. Add a picture in `GUIDES` only if there is something to avoid or a rule to get; obvious challenges have none. Keep `line` to 3 words, and never compare with the other version there (use `change`).
2. Use only the seeded random `r()` for layout, so every phone gets the same one.
   A challenge only for teams has `teams: true` in both `GAMES` and `INFO`. It reads everyone's live progress from `env.teams()`, says who is winning with `won()`, and `livePoints` scores it. See `tug`, and `contest` for a shared helper. Never use `env.teams()` in `quality()`: rivals' progress arrives late and unevenly, and nobody may win by having a faster phone or network. Don't call `env.finish()` early.
3. `quality()` must stay between 0 and 1, and be 0 if the player does nothing.

## Rules
- Players must never receive each other's tokens. Never log tokens.
- User text goes into the page only via `h()` or canvas text, never `innerHTML`. The CSP forbids inline scripts and styles.
- The app runs under a sub-path: use relative links only.
- New files in `public/` must be added to `STATIC` in `src/app.js`.
- Run `npm test` before every commit, check UI at 375px width, and add a line to `CHANGELOG.md`.
- Commit only when the user asks. After a push, remind the user that the live server still needs updating (docs/HOSTING.md).
