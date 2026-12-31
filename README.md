# Brick train control

[![Version](https://img.shields.io/github/v/release/simonrek/brick-train-control?label=version&color=d6221c)](https://github.com/simonrek/brick-train-control/releases/latest)
[![Runs on macOS, Windows as a test version](https://img.shields.io/badge/runs%20on-macOS%20%7C%20Windows%20%28test%29-0a5cb0)](#what-you-need)
[![Free, MIT license](https://img.shields.io/badge/free-MIT%20license-1e8a3c)](LICENSE)
[![100% local](https://img.shields.io/badge/private-100%25%20local-6f3fa0)](#what-it-can-do)
[![Languages: English and Slovenian](https://img.shields.io/badge/languages-EN%20%7C%20SL-e0a800)](README.sl.md)

Set your brick trains going, forget about them and watch, or step in by hand when the story needs you. This drives one or two of them from a page on your computer. An ordinary webcam can watch the track, so the trains stop at the station by themselves, wait for each other and blow the whistle where you want it.

**[Set it up](#set-it-up-in-5-steps)** | **[Windows](#on-windows-test-version)** | **[Let an AI help you](#let-an-ai-help-you)** | **[It does not work](#if-something-does-not-work)** | **[What it can do](#what-it-can-do)** | **[Slovensko](README.sl.md)**

![The train stops at the station, then waits for a brick on the stop signal](docs/demo/preview.gif)

*A drawn demo. [Download the whole video](https://github.com/simonrek/brick-train-control/raw/main/docs/demo/brick-train-control.mp4): 34 seconds, with sound, 9 MB.*

![Automatic: the track with its points, seen by the camera](docs/automatic.png)

*Made with pretend trains and a drawn camera picture.*

## What you need

- A Mac with Bluetooth. Or a PC with Windows 10 or 11 and Bluetooth: that is a [test version](#on-windows-test-version). Linux does not work yet.
- A train with the Bluetooth hub with two ports (set number 88009) and its train motor (88011). The lights (88005) are optional.
- Any webcam, if you want the train to stop at the right places by itself. Without one you can still drive by a timeline.

You do not need to know anything about programming.

## Set it up in 5 steps

These steps are for a Mac. On a PC, follow [On Windows](#on-windows-test-version).

1. **[Download the app](https://github.com/simonrek/brick-train-control/archive/refs/heads/main.zip)**. Open the ZIP file in your Downloads folder and move the new folder where you want to keep it, for example to Documents.
2. **Double-click `Start train.command`** in that folder. The first time, macOS says that it cannot check the file. Click **Done**, open **System Settings**, choose **Privacy & Security**, scroll down and click **Open Anyway**. You do this only once.
3. **Answer two questions.** A window with text opens, called Terminal. If it offers to install the helper program *uv*, press **y**. If your Mac asks whether Terminal may use Bluetooth, click **Allow**. The first start needs the internet and can take a few minutes.
4. **Wait for the page** to open in your browser. If it does not, go to http://localhost:8017.
5. **Press the green button** on your train. When the page shows **Connected**, you can drive.

Next time, only double-click `Start train.command` and press the green button on the train. This works without the internet too.

Keep the Terminal window open while you play. To finish, click it and press **Control-C**: the trains brake and the app closes.

## On Windows (test version)

The page and everything it can do are the same as on a Mac. It passes its tests on Windows with a pretend train, but nobody has told me yet how it goes with a real one. **You can be the first:** stay near the train and [tell me how it went](https://github.com/simonrek/brick-train-control/issues/new), also when everything worked.

1. **[Download the app](https://github.com/simonrek/brick-train-control/archive/refs/heads/main.zip)**. Right-click the ZIP file in your Downloads folder and choose **Extract All**. Keep the new folder outside OneDrive, for example in Downloads.
2. **Switch Bluetooth on** in the settings of Windows. Do not add the train there; the app finds it by itself.
3. **Double-click `Start train.bat`** in the new folder. Windows may hide the ending *.bat*: it is the file of the type *Windows Batch File*. If a blue window says that Windows protected your PC, click **More info**, then **Run anyway**.
4. **Press y** if it offers to install the helper program *uv*. The first start needs the internet and can take a few minutes. Then the page opens in your browser. If it does not, go to http://127.0.0.1:8017.
5. **Press the green button** on your train. When the page shows **Connected**, you can drive.

Keep the window with text open while you play. To finish, close it: the trains brake and the app closes.

When you tell me how it went, please write which Windows and which computer you have, whether the train connected, drove, braked and played sounds, and copy the last lines of the window with text.

## Let an AI help you

Would you like someone to guide you? Copy this text into an AI assistant such as Claude, and it takes you through the steps one by one:

```text
Help me set up "Brick train control", a free app that drives toy brick trains from a Mac or a Windows PC:
https://github.com/simonrek/brick-train-control

I am not a technical person, so please:
- Read the README on that page first. If you cannot open it, ask me to paste it here.
- Ask me which computer and which train I have, and whether I have a webcam.
- Give me one small step at a time, in plain words, and wait until I tell you it worked.
- If you can do things on my computer yourself, say what you want to do and wait for my yes.
- Let me double-click the start file myself: "Start train.command" on a Mac,
  "Start train.bat" on Windows. Bluetooth may be blocked when you start it.
- Do not change the software inside the train. Do not turn off any protection of my computer,
  except for allowing this one start file.
- If something goes wrong, ask me what the window with text and the page say.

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
| Windows does not open the file, or it closes at once | Right-click the ZIP file, choose **Properties**, tick **Unblock**, click **OK** and extract it again. |
| The page does not open | Look whether the window with text is still open. If not, double-click the start file again. Then go to http://localhost:8017. |
| The train does not connect | Press its green button again and stay close. Close the train's app on your phone or tablet, because the train talks to only one at a time. Check its batteries. |
| Still no train | Mac: System Settings, Privacy & Security, Bluetooth: switch **Terminal** on, then start the app again. Windows: check that Bluetooth is on. If the train is in the list of Bluetooth devices there, remove it. |
| No camera picture | Allow the camera when the browser asks. Mac: also look in System Settings, Privacy & Security, Camera: your browser must be on. Windows: Settings, Privacy & security, Camera. |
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
| `Start train.command`, `Start train.bat` | The start files for the Mac and for Windows |
| `page/` | The page: plain HTML, CSS and JavaScript, no build step |
| `page/words.js` | The translations |
| `page/icons.js` | The brick icons |
| `sounds/` | The recordings |
| `CREDITS.md` | Where every recording comes from, and the tools used |

It was built and used on macOS with Chrome. The Mac and Windows share all the code except for the start file, the sound player and the way the two programs talk to each other. The start file offers to install [uv](https://docs.astral.sh/uv/), which gets Python and one library, [bleak](https://github.com/hbldh/bleak) for Bluetooth, in the exact versions listed in `train.py.lock`.

Your drives, settings (`settings.json`) and setups (`setups/`) are kept as plain text files next to these, and git ignores them.

Check the code without a train:

```bash
uv run train.py --check
uv run controller.py --check
node tests/page.js
uv run tests/start.py
```

The last one starts the whole app with a pretend train. The page check needs [Node.js](https://nodejs.org/). GitHub runs all four on a Mac and on Windows after every change.

**A new language:** copy the `sl` block in `page/words.js`, give it the code of your language and translate the right-hand side. A missing text stays English, and the browser console names it.

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the commit rules. Good next steps: Linux, other hubs, more than two trains, and your own recorded announcements.

## Similar projects

- [Brickrail](https://github.com/Novakasa/brickrail): automates whole layouts with motorised switches, using colour sensors and Pybricks firmware. The better choice for a big layout.
- [BrickNil](https://github.com/virantha/bricknil): a Python library for programming the same kind of Bluetooth hubs.
- [Track38](https://github.com/fidoriel/track38): controls a train layout from a computer or Raspberry Pi.

## License

Free and open source, for everyone: use it, change it and share it. The terms are the [MIT License](LICENSE). The recordings in `sounds/` keep their own licenses (public domain, CC0, CC BY 3.0 and CC BY 4.0); see [credits](CREDITS.md).

This is made by a fan, for playing. No toy maker made, sponsors or endorses it.
