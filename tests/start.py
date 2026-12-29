# /// script
# requires-python = ">=3.11"
# ///
"""Starts the app the way a person does, on a Mac or on Windows, with a pretend train: uv run tests/start.py

It checks that the page answers, commands reach the train, names with č work, a sound stops halfway, a second start does no
harm, the app comes back after a crash, and closing the window brakes the train. On a Mac, Control-C must do that too."""
import ctypes
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

PRETEND = '''# /// script
# requires-python = ">=3.11"
# dependencies = ["bleak>=3,<4"]
# ///
import asyncio, os, sys
import real

class Hub:
    address = "AA:BB"
    def __init__(self, *_, **__): pass
    async def connect(self): pass
    async def disconnect(self): note("gone")
    async def start_notify(self, _, tell):
        self.tell = tell
        tell(None, bytearray.fromhex("0f0004000102000000001000000010"))
    async def write_gatt_char(self, _, data):
        await asyncio.sleep(0.01)
        if data[2] == 0x81 and data[3] == 0:
            note(int.from_bytes(data[7:8], "little", signed=True))

def note(what):
    with open("log.txt", "a") as log:
        print(what, file=log)

async def find_hub(connected):
    await asyncio.sleep(0.3)
    return None if connected else "AA:BB"

real.BleakClient, real.find_hub = Hub, find_hub
real.PLAYER = [sys.executable, "-c", "import os, time; open('playing.txt', 'w').write(str(os.getpid())); time.sleep(60)"]
command = real.Yard.command
async def crash(self, text):
    if text == "sound crash":
        os._exit(3)
    await command(self, text)
real.Yard.command = crash
asyncio.run(real.main())
'''
WINDOWS = sys.platform == "win32"
PORT = "8021"  # not 8017, so that it does not disturb an app that is running
ADDRESS = f"http://127.0.0.1:{PORT}"


def ask(path, body=None):
    request = urllib.request.Request(ADDRESS + path, None if body is None else body.encode(), {"X-Train": "1"})
    with urllib.request.urlopen(request, timeout=5) as answer:
        return answer.read()


def until(what, true, seconds=30):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        try:
            if true():
                return print("ok:", what, flush=True)
        except (OSError, urllib.error.URLError):
            pass
        time.sleep(0.1)
    raise AssertionError(what)


def alive(process):
    if WINDOWS:
        return str(process) in subprocess.run(["tasklist", "/fi", f"PID eq {process}", "/nh"], capture_output=True, text=True).stdout
    return subprocess.run(["ps", "-p", str(process)], capture_output=True).returncode == 0


def open_window(folder):
    if WINDOWS:  # the same line that Windows runs after a double-click
        return subprocess.Popen(f'cmd /c ""{folder / "Start train.bat"}" "', creationflags=subprocess.CREATE_NEW_CONSOLE)
    import pty
    process, window = pty.fork()
    if not process:
        os.execv(folder / "Start train.command", ["Start train.command"])

    def read():
        try:
            while os.read(window, 4096):
                pass
        except OSError:
            pass
    threading.Thread(target=read, daemon=True).start()
    return process, window


def close_window(opened, how):
    if not WINDOWS:
        import signal
        return os.write(opened[1], b"\x03") if how == "control-c" else os.killpg(opened[0], signal.SIGHUP)  # what Terminal sends when its window closes
    user, clicked = ctypes.windll.user32, []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
    def click(window, _):
        title = ctypes.create_unicode_buffer(200)
        user.GetWindowTextW(ctypes.c_void_p(window), title, 200)
        if "Brick train control" in title.value:
            clicked.append(user.PostMessageW(ctypes.c_void_p(window), 0x0010, 0, 0))  # the X
        return True
    user.EnumWindows(click, None)
    assert clicked, "its window is not there"


def main(how):
    here = Path(__file__).resolve().parent.parent
    folder = Path(tempfile.mkdtemp()) / "Vlaki č & co (1)"  # a name that a person could give it
    shutil.copytree(here, folder, ignore=shutil.ignore_patterns(".git", "__pycache__"))
    for name in ("controller.py", "Start train.command", "Start train.bat"):
        text = (folder / name).read_bytes().replace(b"&& open http://localhost:8017 ", b"").replace(b"8017", PORT.encode())
        (folder / name).write_bytes(text)
    (folder / "train.py").rename(folder / "real.py")
    (folder / "train.py").write_text(PRETEND, encoding="utf-8")
    status = lambda: json.loads(ask("/status"))
    log = lambda: (folder / "log.txt").read_text().split()
    window = open_window(folder)
    until("the page opens", lambda: b"<html" in ask("/").lower(), 150)
    until("the train connects", lambda: status()["trains"][0], 60)
    ask("/command", "1 40")
    until("the train drives", lambda: log()[-1] == "40")
    ask("/program/1", "run 40 for 3 # č")
    ask("/setup/save", "Postaja č")
    assert "Postaja č" in status()["setups"] and "č" in status()["programs"][0], status()
    seen = [status()["running"] for _ in range(1500)]
    assert all(seen), f"the page lost the train {seen.count(False)} times"
    print("ok: 1500 looks at the status")

    ask("/command", "sound bell")
    until("a sound plays", lambda: (folder / "playing.txt").exists() and (folder / "playing.txt").read_text())
    player = int((folder / "playing.txt").read_text())
    assert alive(player)
    ask("/command", "s")
    ask("/command", "s")
    until("the sound stops halfway", lambda: not alive(player), 10)
    until("the train brakes", lambda: log()[-1] == "127", 10)

    second = subprocess.run(["uv", "run", "controller.py"] if WINDOWS else [folder / "Start train.command"], cwd=folder, capture_output=True, text=True, timeout=60)
    assert "already running" in second.stdout, second
    ask("/command", "1 30")
    until("a second start leaves the train to the first", lambda: log()[-1] == "30")

    before = len(log())
    ask("/command", "sound crash")
    until("it comes back after a crash", lambda: len(log()) > before)  # it brakes when it connects
    time.sleep(0.5)
    ask("/command", "1 50")
    until("the train drives again", lambda: log()[-1] == "50")
    close_window(window, how)
    until(f"{how} brakes the train", lambda: log()[-2:] == ["127", "gone"], 15)
    time.sleep(1)
    try:
        ask("/status")
    except OSError:
        return print("ok: everything is closed")
    raise AssertionError("the page is still there")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main(" ".join(sys.argv[1:]) or "closing the window")
