# 0002: Face photos, small and in memory only

**Decision:** A player can choose to take a photo of their face, which becomes the face of their elf. The phone frames just the face and shrinks it to a 128 px JPEG of at most 16 KB before sending it. The server keeps it in memory only, with the player: it is gone when the player leaves, is removed or the room ends, and nothing is written to disk or logged. Only players in the same room receive it. The player can remove their own photo at any time, and the host can remove anyone's (but never set one). The page itself never gets camera access: the phone's own camera opens through a file picker.

**Why:** Friends recognise each other faster by face than by elf colour. Keeping it opt-in, tiny and short-lived keeps the promise of 0001: there is no stored personal data to protect. The file picker works on every phone, also over plain http on a home network, where live camera access is blocked.

**Consequences:** The server only accepts a real JPEG data URL up to 16 KB, so the body limit is 32 KB for this one action (4 KB for the rest), and each player can change their photo at most 8 times a minute. A room with ten photos holds about 200 KB, sent again to a player each time they connect. A player could still upload a silly or rude picture; the host can remove it, which suits a party among friends.
