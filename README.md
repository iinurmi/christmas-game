# Tonttu Rush

A fast, original Christmas party game for 1 to 10 players. Everyone gets the same tiny minigame at the same moment, on their own phone. Ten rounds, about two to three minutes, one best elf.

## Play on this computer

```bash
npm run dev
```

Open http://localhost:3200. To try multiplayer alone, create a room and tap **Add bot** in the lobby.

To test the live connections too, add pretend players that join over the network like real phones (use your room code):

```bash
npm run bots -- ABCD 3
```

The number is how many to add, up to 9.

## Play on phones in the same Wi-Fi

Find your computer's address (Mac: `ipconfig getifaddr en0`), put it in place of `192.168.1.20`, and open the same address on the phones:

```bash
HOST=0.0.0.0 BASE_URL=http://192.168.1.20:3200 npm start
```

## Good to know
- With 4 or more players, bots included, the host can turn on teams of 2 or 3 in the lobby.
- Rooms live in memory only. Nothing about players is stored, and restarting the server ends running games.
- The host's phone plays the music. Others can turn it on at the top of the screen.
- To put it on the server, see [docs/HOSTING.md](docs/HOSTING.md).
