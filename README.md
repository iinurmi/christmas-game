# Tonttu Rush

A fast, original Christmas party game for 1 to 10 players. Everyone gets the same tiny minigame at the same moment, on their own phone. Ten rounds, about two to three minutes, one best elf.

## Play on this computer

```bash
npm run dev
```

Open http://localhost:3200. It also prints an address for phones in the same Wi-Fi (the first time, allow Node through the Mac firewall if it asks). Anyone in that network can open it, so for this computer only, use `HOST=127.0.0.1 npm run dev`. To try multiplayer alone, create a room and tap **Add bot** in the lobby.

To test the live connections too, add pretend players that join over the network like real phones (use your room code):

```bash
npm run bots -- ABCD 3
```

The number is how many to add, up to 9.

## Play on phones in the same Wi-Fi

`npm run dev` prints the address to open on the phones, such as http://192.168.1.20:3200. Without restarting on changes:

```bash
HOST=0.0.0.0 BASE_URL=http://192.168.1.20:3200 npm start
```

## Good to know
- With 4 or more players, bots included, the host can turn on teams of 2 or 3 in the lobby.
- Rooms live in memory only. Nothing about players is stored, and restarting the server ends running games.
- Players can add a photo of their face to their elf on the start screen or in the lobby. Only players in the same room see it, it is never saved, on the server or on the phone, and it is gone when they leave or the room closes. See [docs/decisions/0002-face-photos.md](docs/decisions/0002-face-photos.md).
- The host's phone plays the music. Others can turn it on at the top of the screen.
- To put it on the server, see [docs/HOSTING.md](docs/HOSTING.md).
