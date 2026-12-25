# Brick train control

Set your brick trains going, forget about them and watch, or step in by hand when the story needs you. This drives one or two of them from a page on your Mac. An ordinary webcam can watch the track, so the trains stop at the station by themselves, wait for each other and blow the whistle where you want it.

[Slovensko](README.sl.md)

![Automatic: the track with its points, seen by the camera](docs/automatic.png)

*Made with pretend trains and a drawn camera picture.*

- **No changes to the train.** It works with the firmware that the hub came with, and needs no sensors on the track.
- **Automatic.** Lay a yellow line over your track in the camera picture and put points on it: stop, slow down, speed up, play a sound, switch the light. The train acts when the camera sees it at a point, so load, batteries and track length do not matter. A point can work on every pass or only on every second or third.
- **Hands and bricks as signals.** Click any place in the picture, on the track or beside it. While your hand or a red brick is there, the trains stop; while a green one is there, they drive on without stops. Take it away and the drive goes on. A signal can count everywhere or for one point, such as the station.
- **Your own mix.** Every point and signal has its own size, sensitivity and what it looks for: movement, one colour or both.
- **Two trains.** The camera tells them apart by colour. On one track, a train waits until the way ahead is free.
- **Manual.** No camera? Build a drive on a timeline, with STOP houses and road crossings on a loop, timed by lap times that you measure.
- **Real train sounds**, played by the computer: whistles, horns and bells, and a steam engine, heavy diesel, small diesel, electric train or tram that follows the speed.
- **Snow** in winter, and a Christmas mode with lights and music.
- **Your setups.** Save everything that decides how the trains drive under a name, and open it again another day. They are in the menu at the top right.
- **My track.** Count your track pieces and get the length, the speed in km/h and how fast a real train would be at that scale (1:38).
- **For every child.** Larger text, and a set of colours that colour-blind eyes can tell apart.
- **English and Slovenian.** Choose the language in the menu.
- **Private.** Everything runs on your computer. Camera pictures are never saved or sent.

![Manual: a drive on a timeline](docs/manual.png)

## What you need

- A Mac with Bluetooth.
- A train with the Bluetooth hub with two ports (set number 88009) and its train motor (88011). The lights (88005) are optional.
- [uv](https://docs.astral.sh/uv/getting-started/installation/), which gets the one Python library that is needed ([bleak](https://github.com/hbldh/bleak), for Bluetooth).
- For Automatic: any webcam that sees at least part of the track.

It was built and used on macOS with Chrome. Windows and Linux do not work yet, because it uses the Mac's own programs to play sounds and stay awake.

## Start

1. Get the files:

   ```bash
   git clone https://github.com/simonrek/brick-train-control.git
   ```

2. Double-click **Start train.command** in that folder. The page opens at http://localhost:8017. The first time, macOS asks whether Terminal may use Bluetooth: allow it.
3. Press the green button on each train. The first one that ever connects becomes train 1, and it stays that way.
4. Press Ctrl-C in the Terminal window to brake and quit.

If you downloaded a ZIP instead, macOS may refuse to open the file. Allow it under System Settings, Privacy & Security.

## Your first automatic drive

1. Choose **Automatic** and turn the camera on.
2. Drag the yellow track over yours, or press **Find it by driving** and let the train show it.
3. Click the track where something should happen, and choose what. Add a signal anywhere in the picture if you want to play along.
4. With two trains, pick a colour for each.
5. Press **Play**.

**How to use this app** in the menu at the top right is a short guide to everything, and it stays open while you try things out. Hover over a button or a **?** to read what it does.

Stay near the trains: this is a hobby project, and a lost connection or a covered camera can still surprise it. **Stop** slows the trains down, a second press brakes at once, and the green button on the train always works.

## How it is built

| File | What it does |
| --- | --- |
| `train.py` | Talks to the trains over Bluetooth, runs the drives and keeps two trains apart |
| `controller.py` | Serves the page, on this computer only, and passes its commands on |
| `page/` | The page: plain HTML, CSS and JavaScript, no build step |
| `page/words.js` | The translations |
| `page/icons.js` | The brick icons |
| `sounds/` | The recordings |
| `CREDITS.md` | Where every recording comes from, and the tools used |

Your drives, settings (`settings.json`) and setups (`setups/`) are kept as plain text files next to these, and git ignores them.

Check the code without a train:

```bash
uv run train.py --check
python3 controller.py --check
```

**A new language:** copy the `sl` block in `page/words.js`, give it the code of your language and translate the right-hand side. A missing text stays English, and the browser console names it.

Issues and pull requests are welcome. Good next steps: Windows and Linux, other hubs, more than two trains, and your own recorded announcements.

## Similar projects

- [Brickrail](https://github.com/Novakasa/brickrail): automates whole layouts with motorised switches, using colour sensors and Pybricks firmware. The better choice for a big layout.
- [BrickNil](https://github.com/virantha/bricknil): a Python library for programming the same kind of Bluetooth hubs.
- [Track38](https://github.com/fidoriel/track38): controls a train layout from a computer or Raspberry Pi.

## License

Free and open source, for everyone: use it, change it and share it. The terms are the [MIT License](LICENSE). The recordings in `sounds/` keep their own licenses (CC0, CC BY 3.0 and CC BY 4.0); see [credits](CREDITS.md).

This is made by a fan, for playing. No toy maker made, sponsors or endorses it.
