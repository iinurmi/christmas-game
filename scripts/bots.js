// Adds pretend players to a room, so one person can try the multiplayer game.
// Usage: npm run bots -- ABCD 3          (the local dev server must be running)
const [code, count = '3'] = process.argv.slice(2);
const base = process.env.GAME_URL || 'http://localhost:3200';
if (!/^[A-Za-z]{4}$/.test(code || '')) {
  console.error('Usage: npm run bots -- ROOMCODE 3');
  process.exit(1);
}
const url = `${base}/api/rooms/${code.toUpperCase()}`;
const NAMES = ['Nutmeg', 'Tinsel', 'Pickle', 'Mitten', 'Fudge', 'Sprout', 'Clove', 'Marzipan', 'Icicle'];
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

async function bot(name) {
  const post = (action, body, token) => fetch(`${url}/${action}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { 'X-Player-Token': token }) }, body: JSON.stringify(body),
  });
  const joined = await post('join', { name });
  const seat = await joined.json();
  if (!joined.ok) return console.error(`${name}: ${seat.error}`);
  console.log(`${name} joined`);
  const res = await fetch(`${url}/events`, { headers: { 'X-Player-Token': seat.token } });
  let seen = '';
  let buffer = '';
  const play = async (s) => {
    const { round: r } = s;
    const quality = Math.min(1, 0.35 + Math.random() * 0.8) * ({ tug: 0.6, curling: 0.9, shovel: 0.7, fight: 0.6 }[r.game] ?? 1);
    const time = r.duration * (0.55 + Math.random() * 0.4);
    // In Not My Snow all the snow goes to one other team.
    const rivals = s.teams.filter((x) => x.id !== s.players.find((p) => p.id === s.you).team);
    const target = rivals[Math.floor(Math.random() * rivals.length)];
    const thrown = (share) => (r.game === 'shovel' && target ? { [target.id]: share } : undefined);
    const where = { round: r.index, game: s.gameNo };
    await sleep(r.startAt - Date.now());
    for (let i = 1; i <= 4; i++) {
      await sleep(time / 5);
      await post('progress', { ...where, progress: (quality * i) / 5, thrown: thrown((quality * i) / 5) }, seat.token);
    }
    await sleep(r.startAt + time - Date.now());
    await post('result', { ...where, quality, thrown: thrown(quality), timeMs: time, oops: Math.floor(Math.random() * 3) }, seat.token);
  };
  for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
    buffer += chunk;
    const parts = buffer.split('\n\n');
    buffer = parts.pop();
    for (const part of parts) {
      if (!part.startsWith('data: ')) continue;
      const s = JSON.parse(part.slice(6));
      const key = `${s.gameNo}:${s.round?.index}`;
      if (s.phase !== 'play' || key === seen || s.players.find((p) => p.id === s.you).waiting) continue;
      seen = key;
      play(s).catch((e) => console.error(name, e.message));
    }
  }
  console.log(`${name}: room closed`);
}
await Promise.all(NAMES.slice(0, Number(count)).map(bot));
