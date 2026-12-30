# Rug Rally

Race toy cars around the bedroom rug. Three laps, three tracks, and the carpet slows you down. For 1 to 8 players, in any browser. Bots join when there are fewer than four of you.

![Rug Rally](assets/cover.jpg)

This is a demo for [Agent Game Server](https://agentgameserver.com), which runs the rooms, connections and saves. It shows how to make a fast game feel instant on a slow connection, with `tickRate: 20`.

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
| `server.js` | The rules, which run on the server |
| `assets/drive.js` | How cars drive, and the tracks. The same lines are in `server.js`, so change both |
| `index.html`, `assets/game.js`, `assets/style.css` | The screen |
| `assets/rug.js` | Draws the rug, the road and the cars |
| `assets/room.js`, `assets/room.css` | Inviting people, the player list and messages, the same in all our demos |
| `assets/cover.jpg` | The picture on the page people see before they play |
| `moves.json` | Sample moves for the check before publishing |
| `test.js` | Races on every track without a server. Run it with `node test.js` after changing the driving or a track |

There is nothing to install or build. The [guide](https://agentgameserver.com/guide.md) explains how the files work together.

## License

[MIT](LICENSE)
