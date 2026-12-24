# Hosting

The game runs next to your other apps, behind the shared Caddy in `/opt/caddy`. All commands are run on the server, one step at a time. Your domain is read from `/opt/caddy/.env`.

1. **Give the server read-only access to the private repo.** Create a key used only for this game:

   ```bash
   ssh-keygen -t ed25519 -N "" -C "christmas-game server" -f ~/.ssh/christmas_game && cat ~/.ssh/christmas_game.pub
   ```

   Copy the printed line (it starts with `ssh-ed25519`). On GitHub open the repo, then **Settings → Deploy keys → Add deploy key**. Paste it, and leave **Allow write access** unticked. Never share the other file, `christmas_game` without `.pub`.

2. **Download the game:**

   ```bash
   git clone -c core.sshCommand="ssh -i ~/.ssh/christmas_game -o IdentitiesOnly=yes" git@github.com:iinurmi/christmas-game.git /opt/christmas-game
   ```

3. **Configure it:**

   ```bash
   cd /opt/christmas-game && DOMAIN=$(grep '^DOMAIN=' /opt/caddy/.env | cut -d= -f2) && printf 'BASE_URL=https://%s/christmas-game\nAPP_SLUG=christmas-game\n' "$DOMAIN" > .env && cat .env
   ```

4. **Start it:**

   ```bash
   cd /opt/christmas-game && docker compose up -d --build && sleep 35 && docker compose ps
   ```

5. **Add the Caddy route:**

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
- **Take the game offline again:** `rm /opt/caddy-apps/christmas-game.caddy`, then reload Caddy as in step 5.
