# Hosting

The game runs next to your other apps, behind the shared Caddy in `/opt/caddy`. Replace `example.fi` with your domain. All commands are run on the server.

1. Put the code on GitHub first, then download and configure it:

   ```bash
   git clone https://github.com/YOUR-NAME/christmas-game.git /opt/christmas-game && cd /opt/christmas-game && printf 'BASE_URL=https://example.fi/christmas-game\nAPP_SLUG=christmas-game\n' > .env
   ```

2. Start it:

   ```bash
   cd /opt/christmas-game && docker compose up -d --build && sleep 20 && docker compose ps
   ```

3. Tell Caddy about it:

   ```bash
   cp /opt/christmas-game/deploy/caddy-snippet.caddy /opt/caddy-apps/christmas-game.caddy && cd /opt/caddy && docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
   ```

Open `https://example.fi/christmas-game`. There is no database, so no backups are needed.

## Updating

This ends any games being played.

```bash
cd /opt/christmas-game && git pull && docker compose up -d --build
```

If something is wrong, `docker compose logs server --tail 50` shows what the game is doing.
