# Hosting

The game runs next to your other apps, behind the shared Caddy in `/opt/caddy`. All commands are run on the server, one step at a time. Your domain is read from `/opt/caddy/.env`.

1. **Download the game:**

   ```bash
   git clone https://github.com/iinurmi/christmas-game.git /opt/christmas-game
   ```

2. **Configure it:**

   ```bash
   cd /opt/christmas-game && DOMAIN=$(grep '^DOMAIN=' /opt/caddy/.env | cut -d= -f2) && printf 'BASE_URL=https://%s/christmas-game\nAPP_SLUG=christmas-game\n' "$DOMAIN" > .env && cat .env
   ```

3. **Start it:**

   ```bash
   cd /opt/christmas-game && docker compose up -d --build && sleep 35 && docker compose ps
   ```

4. **Add the Caddy route:**

   ```bash
   cp /opt/christmas-game/deploy/caddy-snippet.caddy /opt/caddy-apps/christmas-game.caddy && cd /opt/caddy && docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
   ```

Open `https://YOUR-DOMAIN/christmas-game`. There is no database, so no backups are needed.

## Updating

This ends any games being played.

```bash
cd /opt/christmas-game && git pull && docker compose up -d --build
```

## Troubleshooting

- **Something is wrong with the game:** `cd /opt/christmas-game && docker compose logs server --tail 50`
- **Take the game offline again:** `rm /opt/caddy-apps/christmas-game.caddy`, then reload Caddy as in step 4.
