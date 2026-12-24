import http from 'node:http';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = createApp({ config });
const server = http.createServer(app.handler);
server.headersTimeout = 15000;
server.requestTimeout = 30000;
server.listen(config.port, config.host, () => {
  console.log(`Tonttu Rush running at ${config.baseUrl} (listening on ${config.host}:${config.port})`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    app.close();
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
}
