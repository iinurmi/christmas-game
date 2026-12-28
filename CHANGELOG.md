# Changelog

## Unreleased
- **Santa's Runny Nose:** there is now an almond in the porridge. Sniff when the drip touches it, and Santa gets the almond too. Santa is higher or lower from game to game, so the drip has a different way to go.
- **Family Photo:** the sooner you snap after everybody smiles, the more points: up to 10% more than at the last moment.
- **Tug of War, harder version:** it now stops only once or twice, and nobody can miss it: everything turns red, with a big STOP sign and a sound.
- **Snowball Fight:** every hit gives more points the faster it is, down to hundredths of a second, and shows how long you took. Rivals are now always red and your own team green, with FRIEND in big letters and a heart.
- **Not My Snow:** every yard starts with a much bigger pile, which never runs out. Throw faster than the others throw at you and it shrinks. The less snow is left, the more points, so every team gets points for its own yard.
- **All scoring in one file:** the points of every challenge are now in `public/scoring.js`, with a plain explanation next to each number. `npm run scoring` shows them as a list, and `npm test` catches typos and impossible numbers.
- **Every tenth of a second counts:** wherever you can finish early, the fastest player of the round gets full speed points, and the others fewer the further behind they are. Even 0.05 seconds can cost a point, but the first tenths cost the most, so a slow player never loses more than 20 of the 100 points, or 10 where being exact matters most (was 40). Doodle Decoration and Steady Pour now give speed points too. Challenges that always take the same time still have none.
- **Your face on your elf:** on the start screen under your nickname (or later in the lobby), tap "Add your face" to take a photo with the phone's camera and fit your face in the circle, while a small elf shows how it will look. Your elf then wears your face, its edges softly fading into the elf, big enough to spot on the smallest elves, in the lobby, scores, podium and minigames, and as the big face in Candy Cruncher, so friends spot each other at once. Only players in the same room see it. It is never saved, on the server or on the phone, and it is gone when you leave or the room closes. The host can remove anyone's photo.
- **Easier testing on phones:** `npm run dev` now also opens the game to phones in the same Wi-Fi and prints the address to use. Opening it on the computer at localhost still works.
- **Fewer players left behind on a bad connection:** a phone whose live connection quietly dies (Wi-Fi hiccup, switching network, coming back from the lock screen) now reconnects within a few seconds instead of up to 35. Each update says by when the next is due, so a phone that hears nothing by then reconnects at once. The server says hello every 5 s instead of 15, and a phone that comes back into view or back online reconnects straight away. The same player open in two tabs no longer takes the seat back and forth: the old tab says "Playing in another tab" with a Play here button. Elf pictures replaced before they were ever shown no longer pile up in the phone's memory.
- **Not My Snow: you choose who gets your snow.** Swipe towards a team's yard and the snow lands there. The cleanest yard wins: your own snow that is left, plus a part of what the others threw at you. A star shows whose yard is the cleanest. In the harder version umbrellas open over the yards and snow bounces off, instead of the arrows.
- **4 new challenges** (35 in total):
  - **Family Photo**: tap once, when everybody looks good. Then you see the photo you took. In the harder version a cat walks past.
  - **Santa's Runny Nose**: sniff the drip up at the last moment. The later, the more points, but too late lands in the porridge. In the harder version there are two Santas.
  - **Glögi Slide**: swipe four mugs along the bar to the thirsty elf, not too softly and not too hard. In the harder version the elf moves.
  - **Christmas Curling**, only with teams: every team rubs the ice to slide its own ham onto the target. The closest team wins, and too far is as bad as too short. The ham glides on after every rub, and further in the harder version. A team game now has three of the four live team challenges, picked at random.
- **Lobby buttons stay put:** Add bot, Remove bot and Start are always at the bottom of the screen, and the other settings are above the players. The page no longer jumps to the top when someone joins, leaves or changes team.
- **Christmas Traffic is harder:** the traffic comes about 20% faster, and in the harder version about twice as fast as before, so you have to react to one row at a time.
- **Tug of War**, the first challenge where teams play against each other live: every team pulls its own rope, tied to one present, and tapping moves it on everyone's phone. The strongest team gets 100 points and the others up to 70. A team's strength is its average, so a team of 3 has no advantage. In the harder version you may only pull on green. It never comes up without teams.
- **Snowball Fight** and **Not My Snow**, two more challenges where teams play against each other live (30 in total). In the fight, hit the other teams when they peek out, and spare your friends in the harder version. In Not My Snow, swipe to shovel your snow into the neighbours' yards.
- **Fairer on slow phones and connections:** when teams play live, only what each player did counts, never whose message arrived first. The game waits up to 3.5 seconds for a late result, and if it never comes, the last progress counts. The winner shows once everyone's result is in.
- **Lost results are sent again sooner** (after 1.5 seconds instead of 2.5).
- **Hardly anyone gets 0 points any more:** everyone who tries gets at least about 12 points in every challenge, except when teams play against each other live, which has its own team points. Doing nothing still gives 0.
- **Ham Guard:** the sooner you bonk a mouse, the more points. Hitting a kitten costs less.
- **Steady Pour:** going a bit over the line gives more points than before, and no cup you pour gives 0.
- **Kuura's Night Flight**, a new challenge (31 in total): Santa flies his sleigh, pulled by our own reindeer Kuura. Drag anywhere to steer away from the missiles: each is aimed at where you are when it fires, and the ones you dodge burst as fireworks. In the harder version they follow you for part of the way. Every hit knocks parts off the sleigh, so after a few hits Santa flies a smoking wreck.
- **Team mode:** the host picks "Teams of 2" or "Teams of 3" in the lobby (at least 4 players, bots count). Everyone gets a team automatically and can tap "Join" to change, and the host can shuffle. A team dresses in its own colour and gets the average of its players' points, so a team of 3 has no advantage over a team of 2. In two rounds only the team's best score counts, and in two others only the lowest. The podium shows the teams, and the personal awards stay.
- **Team names:** tap "Rename" in the lobby to name your team, up to 14 letters. The host can rename any team. An empty name brings back the original, and names stay while the room is open.
- **Shuffle teams** mixes the players so that as few as possible get the same teammates again.
- **Change teams or bots:** after a game, the host can go back to the lobby with everyone still in the room.
- **End a running game:** the host can hold the three dots next to the round number for a second and confirm. Everyone goes back to the lobby, and that game's points are lost. A quick tap only shows a hint, and the game never pauses.
- **Steady Pour scores by the line:** the closer you stop to the line, the more points, and going over it gives the fewest. The easier version now keeps the line visible while you pour.
- **Steady Pour shows the target first:** each cup starts as see-through glass with the right amount of wine marked in it. It turns solid when you start pouring, and the line in the harder version hides too, so you pour blind.
- **Timber!**, a new challenge: rub to saw down Christmas trees and lift your finger in time. If a tree falls on you, you still get some points, and the next tree gives a new chance.
- **Special Delivery**, a new challenge: Santa flies over the children. Drop presents to the nice ones and twigs to the naughty ones, and aim a little ahead. In the harder version he gets faster and faster.
- **3 more new challenges** (27 in total): **Present Shuffle** (follow the star present through three quick shuffles), **Catch Pekoni** (three taps catch the runaway Christmas ham, and swedes in disguise join the harder version) and **Steady Pour** (hold to pour wine into a solid cup, and let go before it spills).
- **Choose the challenges:** the host can tap "Challenges" in the lobby or after a game to pick which ones can come up. A game is still 10 rounds, so with fewer than 10 picked, some repeat (never twice in a row, unless only one is picked).
- **Podium at the end:** 3rd, 2nd and 1st place are revealed one by one, each with their own trophy: a bronze gingerbread elf, a silver bell and a golden star cup. Then everyone's scores show. Tap to skip on your own phone. The totals stay hidden after the last round, so nobody knows the winner before.
- **No accidental zoom or page change on phones:** double taps, pinches and pull-to-refresh do nothing, and swiping back during a game keeps you in the game.
- **Front page:** creating a room and joining one are now clearly separate. The room code sits in its own box with Join.
- **Elina-muori's Porridge**, a new challenge: drag milk cartons over the pot and shake them to pour faster. Milk poured beside the pot is wasted.
- **Tuomo Tonttu's Railway**, a new challenge: tap the loose rails and the points until the track is a full circle, and the train does a lap.
- **6 other new challenges** (22 in total): Goat Dentist, Ham Guard, Sprout Tennis, Gingerbread Hockey, Candy Cruncher and Christmas Traffic.
- **Random characters:** everyone in a room gets a different one of 10, such as Porridge Head, Turbo Granny or Sauna Boss. You play as it in the minigames that show your elf, also as the big face in Candy Cruncher.
- **Up to 10 players in a room** (was 6), with 4 new elf colours and 4 new awards.
- **Bots:** the host can tap "Add bot" in the lobby to play alone against others or fill empty places. Bots have mixed skill levels, and nobody has to wait for them.
- With more than 6 players, the lobby and scoreboard get more compact, so everyone fits on a phone.
- **More room for the minigame:** only your own progress bar shows while playing. The others' points come on the score screen.
- **Candy Cruncher** is now about emptying a box of chocolates instead of eating one long candy cane.
- **Reindeer Rodeo** is now played by holding the left or right side (or arrow key) instead of tapping. It is also easier, and the card says so: "HOLD! left or right".
- **Reindeer Rodeo rewards balance:** staying on gives half the points, and sitting upright gives the other half. A small gauge shows how centred you are.
- **Sprout Tennis rewards timing:** a perfect hit gives full points and bonks Santa. The earlier or later you hit, the fewer points you get, and the sprout flies past.
- **Fewer long waits:** if your result gets lost on a bad connection, the phone now sends it again. Before, the round waited for the clock and you got no points.
- **Nice List** has 6 more names: Viola, Rolf, Rune, Leena, Ilmari and Veera. Each round picks 10 of 20 at random.
- **⚠️ Deploy:** the normal update command. Players with the page open should reload it.

## 0.2.2 (2026-12-24)
- Nice List uses new names: each round picks 10 of 14 at random.

## 0.2.1 (2026-12-24)
- **Simpler info screens:** one big word and a few small words at most. A picture appears only where there is something to avoid or a rule to get.
- **Snow Globe says "SWIPE! with your finger"** and shows a moving finger, so nobody shakes their phone.
- **Cliff Hopper is faster:** quicker riding, shorter jumps and 6 cliffs instead of 4.
- What changed in a harder version ("Wider!") is only mentioned to players who have already played the other version in the same room.
- **⚠️ Deploy:** the normal update command. Players with the page open should reload it.

## 0.2.0 (2026-12-24)
- **6 new challenges** (14 in total): Cliff Hopper, Chimney Drop, Gift Budget, Reindeer Rodeo, Snowball Shot and Doodle Decoration.
- Each game now picks 10 different challenges at random. Trickier versions come in the second half.
- **Bonus round:** one surprise round in the middle (4 to 7) gives double points, with its own animation. The last round now gives triple points.
- **Clearer instructions:** pictures with a green tick or a red cross show what to tap and what to avoid, also on each card in Nice List.
- The scoreboard shows for 2.5 seconds instead of 4.2.
- **⚠️ Deploy:** the normal update command. Players with the page open should reload it.

## 0.1.0 (2026-12-24)
- First version: rooms with 4-letter codes, 1 to 6 players, 8 minigames, 10 rounds, scoring, awards, original music and sound effects.
- Live updates are never compressed by Caddy, so they arrive at once.
- **⚠️ Deploy:** new app, follow docs/HOSTING.md from the start.
