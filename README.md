# Rug Rally

Take the wheel of a toy car and race through a giant bedroom. Drift through the bends, fly off the ramps, and leave jam on the road. Three laps, three tracks, for 1 to 8 players, in any browser with WebGL 2. Bots fill the grid up to six cars.

![Rug Rally](assets/cover.jpg)

This is a demo for [Agent Game Server](https://agentgameserver.com), which runs the rooms, connections and saves. It shows how to make a fast 3D game feel instant on a slow connection, with `tickRate: 20`, and without any libraries.

## How to play

| | Keys | On a phone |
| --- | --- | --- |
| Go, brake, steer | Arrow keys or WASD | The car goes by itself |
| Drift | Space or Shift | Drift |
| Use an item | E or Enter | Tap the item |
| See your car from outside | C | Change view |

Hold drift through a bend until it sparks, then let go for a boost. Presents hold a battery (fast), a marble (rolls ahead and spins the next car), jam (for whoever is behind you) or a bubble (stops one hit).

## How it stays quick

- **The server decides.** Players send only what they do with the controls, so nobody can cheat by saying where their car is.
- **The screen drives ahead.** It runs the same driving code as the server, so your car turns at once. When news arrives, it starts from that and drives the last moments again. Small differences are blended away.
- **Few messages.** The screen sends the controls when they change, with the number of the tick they changed in. The server uses them in the same tick, so both sides get the same answer.

## Make it your own

Tell your coding agent:

> Clone https://github.com/AgentGameServer/rug-rally into a new folder and ask me what I want to change. Then read https://agentgameserver.com/publish.md and publish it as a new project of mine.

## What is here

| File | Job |
| --- | --- |
| `server.js` | The rules, items and bots, which run on the server |
| `assets/drive.js` | How cars drive, and the tracks. The same lines are in `server.js`, so change both |
| `index.html`, `assets/game.js`, `assets/style.css` | The screen: camera, controls and words |
| `assets/world.js` | Builds the bedroom, the roads and the cars from simple shapes |
| `assets/gl.js` | A small 3D engine on WebGL 2 |
| `assets/sound.js` | Makes the sounds |
| `assets/room.js`, `assets/room.css` | Inviting people, the player list and messages, the same in all our demos |
| `assets/cover.jpg` | The picture on the page people see before they play |
| `moves.json` | Sample moves for the check before publishing |
| `test.js` | Races on every track without a server. Run it with `node test.js` after changing the driving, an item or a track |

There is nothing to install or build. The [guide](https://agentgameserver.com/guide.md) explains how the files work together.

## License

[MIT](LICENSE)
