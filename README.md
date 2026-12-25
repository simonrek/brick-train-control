# Brick train control

[![Version](https://img.shields.io/github/v/release/simonrek/brick-train-control?label=version&color=d6221c)](https://github.com/simonrek/brick-train-control/releases/latest)
[![Runs on macOS](https://img.shields.io/badge/runs%20on-macOS-0a5cb0)](#what-you-need)
[![Free, MIT license](https://img.shields.io/badge/free-MIT%20license-1e8a3c)](LICENSE)
[![100% local](https://img.shields.io/badge/private-100%25%20local-6f3fa0)](#what-it-can-do)
[![Languages: English and Slovenian](https://img.shields.io/badge/languages-EN%20%7C%20SL-e0a800)](README.sl.md)

Set your brick trains going, forget about them and watch, or step in by hand when the story needs you. This drives one or two of them from a page on your Mac. An ordinary webcam can watch the track, so the trains stop at the station by themselves, wait for each other and blow the whistle where you want it.

**[Set it up](#set-it-up-in-5-steps)** | **[Let an AI help you](#let-an-ai-help-you)** | **[It does not work](#if-something-does-not-work)** | **[What it can do](#what-it-can-do)** | **[Slovensko](README.sl.md)**

![Automatic: the track with its points, seen by the camera](docs/automatic.png)

*Made with pretend trains and a drawn camera picture.*

## What you need

- A Mac with Bluetooth. Windows and Linux do not work yet.
- A train with the Bluetooth hub with two ports (set number 88009) and its train motor (88011). The lights (88005) are optional.
- Any webcam, if you want the train to stop at the right places by itself. Without one you can still drive by a timeline.

You do not need to know anything about programming.

## Set it up in 5 steps

1. **[Download the app](https://github.com/simonrek/brick-train-control/archive/refs/heads/main.zip)**. Open the ZIP file in your Downloads folder and move the new folder where you want to keep it, for example to Documents.
2. **Double-click `Start train.command`** in that folder. The first time, macOS says that it cannot check the file. Click **Done**, open **System Settings**, choose **Privacy & Security**, scroll down and click **Open Anyway**. You do this only once.
3. **Answer two questions.** A window with text opens, called Terminal. If it offers to install the helper program *uv*, press **y**. If your Mac asks whether Terminal may use Bluetooth, click **Allow**. The first start needs the internet and can take a few minutes.
4. **Wait for the page** to open in your browser. If it does not, go to http://localhost:8017.
5. **Press the green button** on your train. When the page shows **Connected**, you can drive.

Next time, only double-click `Start train.command` and press the green button on the train. This works without the internet too.

Keep the Terminal window open while you play. To finish, click it and press **Control-C**: the trains brake and the app closes.

## Let an AI help you

Would you like someone to guide you? Copy this text into an AI assistant such as Claude, and it takes you through the steps one by one:

```text
Help me set up "Brick train control", a free app that drives toy brick trains from a Mac:
https://github.com/simonrek/brick-train-control

I am not a technical person, so please:
- Read the README on that page first. If you cannot open it, ask me to paste it here.
- Ask me which Mac and which train I have, and whether I have a webcam.
- Give me one small step at a time, in plain words, and wait until I tell you it worked.
- If you can do things on my Mac yourself, say what you want to do and wait for my yes.
- Let me double-click "Start train.command" myself. Bluetooth may be blocked when you start it.
- Do not change the software inside the train. Do not turn off any protection of my Mac,
  except for allowing this one file under Privacy & Security.
- If something goes wrong, ask me what the Terminal window and the page say.

We are done when the page shows "Connected" and my train has made its first drive.
```

## Your first automatic drive

1. Choose **Automatic** and turn the camera on.
2. Drag the yellow track over yours, or press **Find it by driving** and let the train show it.
3. Click the track where something should happen, and choose what. Add a signal anywhere in the picture if you want to play along.
4. With two trains, pick a colour for each.
5. Press **Play**.

**How to use this app** in the menu at the top right is a short guide to everything, and it stays open while you try things out. Hover over a button or a **?** to read what it does.

Stay near the trains: this is a hobby project, and a lost connection or a covered camera can still surprise it. **Stop** slows the trains down, a second press brakes at once, and the green button on the train always works.

## If something does not work

| What you see | What to do |
| --- | --- |
| macOS will not open the file | System Settings, Privacy & Security, scroll down, **Open Anyway**. The button is there for about an hour after you tried to open the file. |
| The page does not open | Look whether the Terminal window is still open. If not, double-click `Start train.command` again. Then go to http://localhost:8017. |
| The train does not connect | Press its green button again and stay close. Close the train's app on your phone or tablet, because the train talks to only one at a time. Check its batteries. |
| Still no train | System Settings, Privacy & Security, Bluetooth: switch **Terminal** on, then start the app again. |
| No camera picture | Allow the camera when the browser asks. Also look in System Settings, Privacy & Security, Camera: your browser must be on. |
| The camera misses the train | Move **Sensitivity** of that point to the right, or make the point bigger. |

Still stuck? [Tell me about it](https://github.com/simonrek/brick-train-control/issues/new) and write what you see, or use the text for an AI above.

## What it can do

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

It was built and used on macOS with Chrome. The start file offers to install [uv](https://docs.astral.sh/uv/), which gets Python and one library, [bleak](https://github.com/hbldh/bleak) for Bluetooth, in the exact versions listed in `train.py.lock`.

Your drives, settings (`settings.json`) and setups (`setups/`) are kept as plain text files next to these, and git ignores them.

Check the code without a train:

```bash
uv run train.py --check
uv run controller.py --check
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
