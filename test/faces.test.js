import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FACE_BYTES, cleanFace } from '../src/logic.js';
import { FAST, sleep, startApp } from './helpers.js';

const START = 'data:image/jpeg;base64,';
/** A tiny made-up JPEG: the right first bytes, then `size` bytes in all. */
const jpeg = (size = 40, fill = 7) => START + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size - 4, fill)]).toString('base64');
const facesOf = (p) => p.states.filter((m) => m.type === 'faces');
const me = (s) => s.players.find((x) => x.id === s.you);

test('cleanFace accepts only a small JPEG data URL', () => {
  assert.equal(cleanFace(null), null);
  for (const size of [4, 40, MAX_FACE_BYTES - 1, MAX_FACE_BYTES]) assert.equal(cleanFace(jpeg(size)), jpeg(size), String(size));
  const body = jpeg(40).slice(START.length);
  const bad = [
    undefined, 0, 1, true, {}, [], [jpeg()], { face: jpeg() }, '',
    START, // no picture at all
    jpeg(MAX_FACE_BYTES + 1), // too big
    jpeg(MAX_FACE_BYTES * 100), // far too big
    'data:image/png;base64,' + body,
    'data:image/JPEG;base64,' + body,
    'data:image/jpeg,' + body,
    ' ' + jpeg(),
    jpeg() + ' ',
    jpeg() + '\n',
    START + body.replace('/', '_'), // base64url letters
    START + body.replace(/=+$/, ''), // padding left out
    START + body + '=', // too much padding
    START + body.slice(0, -4) + '=' + body.slice(-3), // padding in the middle
    START + 'not base64 at all!',
    START + Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]).toString('base64'), // a PNG's first bytes
    START + Buffer.from([0xff, 0xd8, 0xfe, 1, 2, 3]).toString('base64'), // almost a JPEG
    START + Buffer.from([0xff, 0xd8]).toString('base64'), // cut short
  ];
  for (const input of bad) {
    assert.throws(() => cleanFace(input), (e) => e.status === 400 && e.message === 'That photo did not work', String(input).slice(0, 60));
  }
  // Leftover bits after the last byte would decode to the same picture, so they are refused too.
  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString('base64'); // '/9j/4A=='
  assert.equal(cleanFace(START + bytes), START + bytes);
  assert.throws(() => cleanFace(START + bytes.replace('4A==', '4B==')));
});

test('a new photo reaches everyone in the room, and the face number changes', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  const first = await b.until((x) => x.players.length === 2);
  assert.ok(first.players.every((p) => p.face === 0));
  const aId = me(await a.until((x) => x.players.length === 2)).id;

  const before = b.states.length;
  assert.deepEqual((await a.post('face', { face: jpeg(50) })).body, { ok: true });
  const st = await b.until((x) => x.players.find((p) => p.id === aId).face > 0);
  const news = b.states.slice(before);
  const at = news.findIndex((m) => m.type === 'faces');
  assert.deepEqual(news[at].faces, { [aId]: jpeg(50) });
  assert.ok(news.slice(at).some((m) => m.type === 'state'), 'the state comes after the photo');
  await a.until((x) => x.players.find((p) => p.id === aId).face > 0);
  assert.ok(facesOf(a).some((m) => m.faces[aId] === jpeg(50)), 'the sender gets it too');
  const n1 = st.players.find((p) => p.id === aId).face;

  await a.post('face', { face: jpeg(60) });
  const n2 = (await b.until((x) => x.players.find((p) => p.id === aId).face !== n1)).players.find((p) => p.id === aId).face;
  assert.ok(n2 > 0 && n2 !== n1);
  assert.equal(facesOf(b).at(-1).faces[aId], jpeg(60));
  await s.stop();
});

test('a player who connects later gets every photo before the first state', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  await a.post('face', { face: jpeg(30, 1) });
  await b.post('face', { face: jpeg(30, 2) });
  await a.until((x) => x.players.every((p) => p.face > 0));
  const ids = Object.fromEntries((await a.until(() => true)).players.map((p) => [p.name, p.id]));

  const c = await s.player('C', a.code);
  assert.equal(c.states[0].type, 'faces');
  assert.deepEqual(c.states[0].faces, { [ids.A]: jpeg(30, 1), [ids.B]: jpeg(30, 2) });
  assert.equal(c.states[1].type, 'state');

  // Without photos the first message is still there, and empty.
  const d = await s.player('D');
  assert.deepEqual(d.states[0], { type: 'faces', faces: {} });

  // A reconnect sends them again.
  b.disconnect();
  const seen = b.states.length;
  await b.connect();
  await b.until(() => b.states.length > seen + 1);
  assert.equal(b.states[seen].type, 'faces');
  assert.equal(Object.keys(b.states[seen].faces).length, 2);
  await s.stop();
});

test('you can remove your own photo, and only the host can remove someone else\'s', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('A'); // the host
  const b = await s.player('B', a.code);
  const c = await s.player('C', a.code);
  const st = await a.until((x) => x.players.length === 3);
  const id = Object.fromEntries(st.players.map((p) => [p.name, p.id]));
  for (const p of [a, b, c]) assert.equal((await p.post('face', { face: jpeg() })).status, 200);
  await a.until((x) => x.players.every((p) => p.face > 0));

  // Your own photo, with or without your own id.
  assert.equal((await b.post('face', { face: null })).status, 200);
  await c.until((x) => x.players.find((p) => p.id === id.B).face === 0);
  assert.deepEqual(facesOf(c).at(-1).faces, { [id.B]: null });
  assert.equal((await b.post('face', { face: jpeg(41), id: id.B })).status, 200, 'your own id is like no id');
  await a.until((x) => x.players.find((p) => p.id === id.B).face > 0);

  // Not someone else's.
  assert.equal((await b.post('face', { face: null, id: id.C })).status, 403);
  assert.equal((await b.post('face', { face: jpeg(), id: id.C })).status, 403);
  assert.equal((await a.post('face', { face: jpeg(), id: id.C })).status, 403, 'not even the host sets a photo for someone');
  assert.equal((await a.post('face', { face: 'junk', id: id.C })).status, 403);
  assert.ok((await a.until(() => true)).players.find((p) => p.id === id.C).face > 0);

  // The host removes it.
  assert.equal((await a.post('face', { face: null, id: id.C })).status, 200);
  await b.until((x) => x.players.find((p) => p.id === id.C).face === 0);
  assert.deepEqual(facesOf(b).at(-1).faces, { [id.C]: null });
  assert.equal((await a.post('face', { face: null, id: 'nobody' })).status, 200, 'someone who left has no photo');

  // Also during a game.
  await a.post('start');
  await a.until((x) => x.phase === 'play');
  assert.equal((await a.post('face', { face: null, id: id.B })).status, 200);
  assert.equal((await c.post('face', { face: jpeg(42) })).status, 200);
  await b.until((x) => x.players.find((p) => p.id === id.B).face === 0 && x.players.find((p) => p.id === id.C).face > 0);
  await s.stop();
});

test('broken photos are refused, and big bodies only for photos', async () => {
  const s = await startApp({ rooms: FAST, faceMax: 100 });
  const a = await s.player('A');
  const body = jpeg(40).slice(START.length);
  const bad = [
    'data:image/png;base64,' + body, START + 'not base64!', START + body.replace(/=+$/, ''), START + body + '=',
    jpeg(MAX_FACE_BYTES + 1), START + Buffer.from('GIF89a').toString('base64'), 12, { a: 1 }, [jpeg()], true, '',
  ];
  for (const face of bad) {
    const res = await a.post('face', { face });
    assert.equal(res.status, 400, String(face).slice(0, 40));
    assert.equal(res.body.error, 'That photo did not work');
  }
  assert.equal((await a.post('face', {})).status, 400, 'no face at all');
  assert.equal((await a.post('face', { face: jpeg(MAX_FACE_BYTES) })).status, 200, 'the biggest allowed photo fits');
  assert.equal((await a.post('face', { face: 'x'.repeat(33 * 1024) })).status, 413);
  assert.equal((await a.post('games', { games: ['drop'], extra: 'x'.repeat(5 * 1024) })).status, 413, 'other actions keep the small limit');
  assert.equal((await s.post(`/${a.code}/face`, { face: jpeg() })).status, 401, 'needs a token');
  assert.equal((await a.post('face', { face: jpeg() }, { Origin: 'https://evil.example' })).status, 403);
  await s.stop();
});

test('photo changes are rate limited per player', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  for (let i = 0; i < 8; i++) assert.equal((await a.post('face', { face: i % 2 ? null : jpeg(40 + i) })).status, 200, String(i));
  assert.equal((await a.post('face', { face: jpeg() })).status, 429);
  assert.equal((await b.post('face', { face: jpeg() })).status, 200, 'others are not affected');
  await s.stop();
});

test('photos stay in their room, leave with their player, never carry tokens, and bots have none', async () => {
  const s = await startApp({ rooms: FAST });
  const a = await s.player('A');
  const b = await s.player('B', a.code);
  const other = await s.player('Other');
  assert.equal((await a.post('addbot')).status, 200);
  const photo = jpeg(80, 9);
  await a.post('face', { face: photo });
  await other.post('face', { face: jpeg(80, 3) });
  const st = await b.until((x) => x.players.length === 3 && x.players.some((p) => p.face > 0));
  assert.ok(st.players.filter((p) => p.bot).every((p) => p.face === 0));
  await other.until((x) => x.players[0].face > 0);
  await sleep(50);
  assert.ok(!other.raw.includes(photo.slice(START.length)), 'never sent to another room');
  assert.ok(!a.raw.includes(jpeg(80, 3).slice(START.length)) && !b.raw.includes(jpeg(80, 3).slice(START.length)));
  for (const p of [a, b, other]) for (const q of [a, b, other]) assert.ok(!p.raw.includes(q.token), 'no tokens');

  // Leaving takes the photo along: a newcomer does not get it.
  const aId = me(await a.until(() => true)).id;
  assert.equal((await a.post('leave')).status, 200);
  await b.until((x) => !x.players.some((p) => p.id === aId));
  const c = await s.player('C', b.code);
  assert.deepEqual(c.states[0].faces, {});
  await s.stop();
});
