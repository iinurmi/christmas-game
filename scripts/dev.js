// `npm run dev`: runs the game for this computer and for phones in the same Wi-Fi, and restarts it when the code changes.
// Only for trying things out: anyone in the same network can open it. For this computer only: HOST=127.0.0.1 npm run dev
import { spawn } from 'node:child_process';
import os from 'node:os';

const port = Number(process.env.PORT || 3200);
const host = process.env.HOST || '0.0.0.0';

/** This computer's address in the local network, or null when there is none. Wi-Fi (en0 on a Mac) first. */
function networkAddress() {
  const all = Object.entries(os.networkInterfaces())
    .flatMap(([name, list]) => (list || []).map((a) => ({ name, ...a })))
    .filter((a) => a.family === 'IPv4' && !a.internal);
  return (all.find((a) => a.name === 'en0') || all.find((a) => /^(en|eth|wl)/.test(a.name)) || all[0])?.address ?? null;
}

const ip = host === '127.0.0.1' || host === 'localhost' ? null : networkAddress();
const local = `http://localhost:${port}`;
const shared = ip ? `http://${ip}:${port}` : local;
const env = {
  ...process.env,
  PORT: String(port),
  HOST: ip ? host : '127.0.0.1',
  BASE_URL: process.env.BASE_URL || shared,
  // The game only accepts actions from its own address, so also allow this computer's own names for it.
  EXTRA_ORIGINS: [local, `http://127.0.0.1:${port}`].join(','),
};

console.log(`\n  On this computer:        ${local}`);
console.log(ip ? `  On phones in this Wi-Fi: ${shared}\n` : '  No network found, so phones cannot join.\n');
const child = spawn(process.execPath, ['--watch', 'src/server.js'], { env, stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code) => process.exit(code ?? 0));
