// HTTP layer: static files, a small JSON API, and a live event stream per player.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HttpError, bad, cleanCode, rateLimiter } from './logic.js';
import { createRooms } from './rooms.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const JS = 'text/javascript; charset=utf-8';
// Whitelist of static files: no path traversal possible. Add new files in public/ here.
const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', JS],
  '/games.js': ['games.js', JS],
  '/scoring.js': ['scoring.js', JS],
  '/podium.js': ['podium.js', JS],
  '/face.js': ['face.js', JS],
  '/art.js': ['art.js', JS],
  '/audio.js': ['audio.js', JS],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/icon.svg': ['icon.svg', 'image/svg+xml'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
};

const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; " +
    "base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
const MAX_BODY = 4 * 1024;
const MAX_FACE_BODY = 32 * 1024; // a face photo is at most 16 KB, about 22 KB as base64 text
export const HEARTBEAT_MS = 5000; // the phone reconnects after 12 s of silence (public/app.js)

export function createApp({ config }) {
  const baseUrl = config.baseUrl.replace(/\/$/, '');
  const origins = new Set([new URL(baseUrl).origin, ...(config.extraOrigins || [])]);
  const basePath = new URL(baseUrl).pathname.replace(/\/+$/, '');
  const rooms = createRooms(config.rooms);
  const createLimit = rateLimiter({ windowMs: 10 * 60 * 1000, max: config.createMax ?? 30 });
  const joinLimit = rateLimiter({ windowMs: 10 * 60 * 1000, max: config.joinMax ?? 60 });
  const authFailLimit = rateLimiter({ windowMs: 10 * 60 * 1000, max: config.authFailMax ?? 300 });
  const playerLimit = rateLimiter({ windowMs: 10 * 1000, max: config.playerMax ?? 80 });
  const faceLimit = rateLimiter({ windowMs: 60 * 1000, max: config.faceMax ?? 8 });
  const streams = new Map(); // address -> open event streams

  function clientIp(req) {
    const xf = config.trustProxy && req.headers['x-forwarded-for'];
    return xf ? String(xf).split(',')[0].trim() : req.socket.remoteAddress || 'unknown';
  }

  function readBody(req, limit) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (c) => {
        size += c.length;
        if (size <= limit) chunks.push(c);
        else if (size > limit * 64) req.destroy();
      });
      req.on('end', () => (size > limit ? reject(new HttpError(413, 'body too large')) : resolve(Buffer.concat(chunks).toString('utf8'))));
      req.on('error', reject);
    });
  }

  function openStream(req, res, who) {
    const ip = clientIp(req);
    const open = streams.get(ip) || 0;
    if (open >= (config.streamMax ?? 40)) throw new HttpError(429, 'Too many connections');
    streams.set(ip, open + 1);
    // no-transform: Caddy must not compress this stream, or updates could arrive late.
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
    // A quiet line every 5 s lets the phone notice a dead connection within seconds, not half a minute.
    const beat = setInterval(() => res.write(': hello\n\n'), HEARTBEAT_MS);
    const say = (msg) => res.write(`data: ${JSON.stringify(msg)}\n\n`);
    const gone = rooms.connect(who, say, (why) => { if (why) say({ type: why }); res.end(); });
    res.on('close', () => {
      clearInterval(beat);
      const left = streams.get(ip) - 1;
      if (left > 0) streams.set(ip, left);
      else streams.delete(ip);
      gone();
    });
  }

  async function api(req, res, pathname) {
    const ip = clientIp(req);
    const m = pathname.match(/^\/api\/rooms(?:\/([A-Za-z]{4})\/(join|events|start|progress|result|leave|addbot|removebot|games|teams|team|shuffle|rename|lobby|end|face))?$/);
    if (!m) throw new HttpError(404, 'not found');
    const code = cleanCode(m[1]);
    const action = m[2] || 'create';
    if (req.method !== (action === 'events' ? 'GET' : 'POST')) throw new HttpError(405, 'method not allowed');

    let body = {};
    if (req.method === 'POST') {
      // Other websites must not be able to act on a player's behalf.
      if (req.headers.origin && !origins.has(req.headers.origin)) throw new HttpError(403, 'cross-origin request blocked');
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) throw new HttpError(415, 'Content-Type must be application/json');
      // Only a face photo needs more room than a few words.
      const raw = await readBody(req, action === 'face' ? MAX_FACE_BODY : MAX_BODY);
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        throw bad('invalid JSON');
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('body must be a JSON object');
    }

    if (action === 'create') {
      if (!createLimit(ip)) throw new HttpError(429, 'Too many new rooms. Try again in a few minutes.');
      return rooms.create(body.name);
    }
    if (action === 'join') {
      if (!joinLimit(ip)) throw new HttpError(429, 'Too many tries. Try again in a few minutes.');
      return rooms.join(code, body.name);
    }

    let who;
    try {
      who = rooms.auth(code, req.headers['x-player-token']);
    } catch (e) {
      if (!authFailLimit(ip)) throw new HttpError(429, 'Too many tries. Try again in a few minutes.');
      throw e;
    }
    if (!playerLimit(who.player.id)) throw new HttpError(429, 'Slow down');
    // Every try counts, so nobody can keep the server checking and sending photos.
    if (action === 'face' && !faceLimit(who.player.id)) throw new HttpError(429, 'Too many photo changes. Try again in a minute.');
    if (action === 'events') return openStream(req, res, who);
    rooms[action](who, body);
    return { ok: true };
  }

  async function handler(req, res) {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
    if (baseUrl.startsWith('https://')) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    try {
      let url;
      try {
        url = new URL(req.url, 'http://x');
      } catch {
        throw bad('invalid URL');
      }
      const isGet = req.method === 'GET' || req.method === 'HEAD';
      let { pathname } = url;
      if (isGet && pathname === '/healthz') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        return res.end('ok');
      }
      if (basePath) {
        if (pathname === basePath || pathname === '/') {
          res.writeHead(302, { Location: `${basePath}/${url.search}`, 'Cache-Control': 'no-store' });
          return res.end();
        }
        if (!pathname.startsWith(basePath + '/')) throw new HttpError(404, 'not found');
        pathname = pathname.slice(basePath.length);
      }
      if (isGet && Object.hasOwn(STATIC, pathname)) {
        const [file, type] = STATIC[pathname];
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
        return res.end(fs.readFileSync(path.join(PUBLIC_DIR, file)));
      }
      const result = await api(req, res, pathname);
      if (res.headersSent) return;
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(result));
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      if (res.headersSent) return res.end();
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: status === 500 ? 'Something broke in the workshop' : e.message }));
    }
  }

  return { handler, rooms, close: () => rooms.close() };
}
