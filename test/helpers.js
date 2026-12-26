import http from 'node:http';
import { createApp } from '../src/app.js';

export const FAST = { countdownMs: 20, bonusMs: 5, graceMs: 60, teamGraceMs: 60, reactionMs: 10, scoresMs: 20, durationScale: 0.02, hostGraceMs: 40, lobbyGraceMs: 120 };

export async function startApp({ basePath = '', ...config } = {}) {
  const server = http.createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const base = origin + basePath;
  const app = createApp({ config: { baseUrl: base, playerMax: 1000, ...config } });
  server.on('request', app.handler);
  const post = async (path, body = {}, token, headers = {}) => {
    const res = await fetch(`${base}/api/rooms${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { 'X-Player-Token': token }), ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  /** Join (or create) and listen, like a phone does. */
  async function player(name, code) {
    const seat = (await post(code ? `/${code}/join` : '', { name })).body;
    const p = { ...seat, states: [], raw: '', post: (action, body, h) => post(`/${seat.code}/${action}`, body, seat.token, h) };
    const waiters = new Set();
    p.connect = async () => {
      const abort = new AbortController();
      const res = await fetch(`${base}/api/rooms/${seat.code}/events`, { headers: { 'X-Player-Token': seat.token }, signal: abort.signal });
      p.disconnect = () => abort.abort();
      (async () => {
        let buf = '';
        try {
          for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
            p.raw += chunk;
            buf += chunk;
            const parts = buf.split('\n\n');
            buf = parts.pop();
            for (const x of parts) if (x.startsWith('data: ')) p.states.push(JSON.parse(x.slice(6)));
            for (const w of waiters) w();
          }
        } catch { /* disconnected */ }
      })();
    };
    p.until = (fn, ms = 5000) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => { waiters.delete(check); reject(new Error(`timed out waiting for ${fn}`)); }, ms);
      const check = () => {
        const s = p.states.findLast((m) => m.type === 'state');
        if (s && fn(s)) { clearTimeout(timer); waiters.delete(check); resolve(s); }
      };
      waiters.add(check);
      check();
    });
    await p.connect();
    await p.until(() => true);
    return p;
  }
  return { app, base, origin, post, player, stop: () => { app.close(); server.closeAllConnections(); return new Promise((r) => server.close(r)); } };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
