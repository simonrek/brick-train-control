# /// script
# requires-python = ">=3.11"
# ///
"""Page server for the trains. Started by "Start train.command" or "Start train.bat"; edits the program files and passes commands to train.py."""
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import time
import webbrowser
from contextlib import suppress
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
WINDOWS = sys.platform == "win32"
train = None  # train.py, when this program runs it: only on Windows
PORT = int(sys.argv[1]) if sys.argv[1:2] and sys.argv[1].isdigit() else 8017
PROGRAMS = {"/program/1": HERE / "program.txt", "/program/2": HERE / "program2.txt"}
FILES = PROGRAMS | {"/track": HERE / "track.txt", "/auto": HERE / "auto.txt"}
SETTINGS = HERE / "settings.json"
SETUPS = HERE / "setups"
NAME = re.compile(r"(?!(con|prn|aux|nul|(com|lpt)\d) *$)\w[\w -]{0,39}", re.I)  # Windows keeps those few names for itself
BEFORE = "-before"  # what you had before you opened a setup; no name of your own can start with "-"
LOCK = threading.Lock()
COMMAND = re.compile(r"play|s|swap|[12] (s|here|\d{1,3}( watched)?|light (on|dim|blink|off))|auto( [12]@\d{1,2}){1,2}|points|at \d{1,2}( [12])?|watch( \d{1,9})?( stop( \d{1,2})+)?( go( \d{1,2})+)?|sound [^\x00-\x1f\x7f-\x9f\u2028\u2029]{1,60}")
AUDIO = {".wav", ".mp3", ".m4a", ".aac", ".aif", ".aiff", ".flac"}
# The browser itself then refuses to send anything from the page to another address, or to show it inside another website.
POLICY = ("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; worker-src blob:; connect-src 'self'; img-src data:; "
          "base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
PAGE = {"/": ("index.html", "text/html"), "/style.css": ("style.css", "text/css"), "/app.js": ("app.js", "text/javascript"), "/words.js": ("words.js", "text/javascript"), "/icons.js": ("icons.js", "text/javascript"), "/credits": ("../CREDITS.md", "text/plain")}
RUNNING = {f"/sounds/running/{p.stem.replace(' ', '%20')}": p for p in (HERE / "sounds" / "running").glob("*.wav")}


def send(data):
    """Raises OSError when train.py is not listening."""
    if WINDOWS:
        if not train or train.poll() is not None:
            raise OSError("train.py is not running")
        if data:
            train.stdin.write(data)
        return
    pipe = os.open(HERE / "commands", os.O_WRONLY | os.O_NONBLOCK)
    try:
        os.write(pipe, data)
    finally:
        os.close(pipe)


def read(path, missing=""):
    """A file from an editor with another encoding must not stop the page."""
    return path.read_text(errors="replace") if path.exists() else missing


def settings():
    try:
        found = json.loads(SETTINGS.read_text())
    except (OSError, ValueError):
        return {}
    return {k: v for k, v in found.items() if isinstance(v, str)} if isinstance(found, dict) else {}


def keep(change):
    if not isinstance(change, dict) or not all(isinstance(v, str) and len(k) < 20 and len(v) < 80 for k, v in change.items()):
        raise ValueError("settings are short texts")
    SETTINGS.write_bytes(json.dumps(settings() | change, ensure_ascii=False, indent=1).encode())


def setup(does, name):
    """A setup is one file with everything that decides how the trains drive."""
    def store(name):
        now = settings()
        SETUPS.mkdir(exist_ok=True)
        (SETUPS / f"{name}.json").write_bytes(json.dumps({"files": {p.name: read(p, None) for p in FILES.values()},
                                                          "settings": {k: now[k] for k in ("mode", "view", "setup") if k in now}}, ensure_ascii=False, indent=1).encode())
    if does == "delete":
        (SETUPS / f"{name}.json").unlink()
    elif does == "save":
        keep({"setup": name})
        store(name)
    else:
        wanted = json.loads((SETUPS / f"{name}.json").read_text())
        files = {p: wanted["files"][p.name] for p in FILES.values()}
        if not all(text is None or isinstance(text, str) for text in files.values()):
            raise ValueError("not a setup")
        store(BEFORE)
        keep({"setup": ""} | wanted["settings"])
        for path, text in files.items():
            path.unlink(missing_ok=True) if text is None else path.write_text(text)


def latest():
    for _ in range(50):
        try:
            return json.loads((HERE / "status.json").read_text())
        except PermissionError:  # Windows, in the moment that train.py replaces the file
            time.sleep(0.01)
    raise OSError("status.json stays locked")


def status():
    try:
        send(b"")
        now = latest() | {"running": True}
    except (OSError, ValueError):
        now = {"running": False, "problem": "", "trains": [None, None]}
    with LOCK:  # not while a file is half written
        return now | {"programs": [read(FILES[path]) for path in PROGRAMS],
                      **{name: read(FILES[f"/{name}"]) for name in ("track", "auto")},
                      "settings": settings(), "setups": sorted((p.stem for p in SETUPS.glob("*.json") if NAME.fullmatch(p.stem)), key=str.casefold), "before": (SETUPS / f"{BEFORE}.json").exists(),
                      "sounds": sorted(p.stem for p in (HERE / "sounds").glob("*") if p.suffix.lower() in AUDIO)}


class Handler(BaseHTTPRequestHandler):
    def reply(self, code, body=b"", kind="application/json"):
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", POLICY)
        self.send_header("X-Content-Type-Options", "nosniff")
        with suppress(ConnectionError):  # the page was closed or loaded again meanwhile
            self.end_headers()
            self.wfile.write(body)

    def local(self):
        """Other websites must not be able to drive the trains through this browser."""
        return self.headers.get("Host") in (f"localhost:{PORT}", f"127.0.0.1:{PORT}")

    def do_GET(self):
        if not self.local():
            self.reply(403)
        elif self.path in PAGE:
            name, kind = PAGE[self.path]
            self.reply(200, (HERE / "page" / name).read_bytes(), f"{kind}; charset=utf-8")
        elif self.path in RUNNING:
            self.reply(200, RUNNING[self.path].read_bytes(), "audio/wav")
        elif self.path == "/status":
            self.reply(200, json.dumps(status()).encode())
        else:
            self.reply(404)

    def do_POST(self):
        length = self.headers.get("Content-Length") or "0"
        length = int(length) if length.isdecimal() else -1
        if not self.local() or self.headers.get("X-Train") != "1" or not 0 <= length <= 20000:
            return self.reply(403)
        body = self.rfile.read(length)
        part, _, does = self.path[1:].partition("/")
        try:
            if self.path in FILES:
                with LOCK:
                    FILES[self.path].write_bytes(body)
            elif self.path == "/settings":
                with LOCK:
                    keep(json.loads(body))
            elif part == "setup" and does in ("save", "open", "delete") and (NAME.fullmatch(body.decode(errors="replace")) or does == "open" and body.decode(errors="replace") == BEFORE):
                with LOCK:
                    setup(does, body.decode())
            elif self.path == "/command" and COMMAND.fullmatch(body.decode(errors="replace")):
                send(body + b"\n")
            else:
                return self.reply(404)
        except FileNotFoundError:
            return self.reply(404)
        except (OSError, ValueError, KeyError, TypeError, RecursionError):
            return self.reply(503)
        self.reply(204)

    def log_message(self, *_):
        pass


def check():
    global SETTINGS, SETUPS, FILES
    with tempfile.TemporaryDirectory() as folder:
        folder = Path(folder)
        SETTINGS, SETUPS = folder / "settings.json", folder / "setups"
        FILES = {name: folder / path.name for name, path in FILES.items()}
        first, second = FILES["/program/1"], FILES["/program/2"]
        first.write_text("run 40 for 3")
        keep({"mode": "auto"})
        setup("save", "Postaja č")
        first.write_text("run 90 for 1")
        second.write_text("run 50 for 1")
        keep({"mode": "manual", "lang": "sl"})
        setup("open", "Postaja č")
        assert first.read_text() == "run 40 for 3" and not second.exists()
        assert settings() == {"mode": "auto", "lang": "sl", "setup": "Postaja č"}
        setup("open", BEFORE)  # and back again
        assert first.read_text() == "run 90 for 1" and second.read_text() == "run 50 for 1" and settings()["mode"] == "manual"
        (SETUPS / "broken.json").write_text('{"files": {"program.txt": 5}, "settings": {}}')
        try:
            setup("open", "broken")
            assert False
        except KeyError:
            assert first.read_text() == "run 90 for 1"
        try:
            keep({"lang": "\ud800"})
            assert False
        except ValueError:
            assert settings()["lang"] == "sl"  # what was there stays
        first.write_bytes("run 40 for 3 # Železnica".encode("cp1250"))
        assert status()["programs"][0].startswith("run 40 for 3 # ")
        for name in ("Nathan's horn (1)", "v1.2 žaba", "z\u030caba"):
            assert COMMAND.fullmatch(f"sound {name}"), name
        assert not COMMAND.fullmatch("sound bell\nq") and not NAME.fullmatch("con") and NAME.fullmatch("Contra")
        assert not NAME.fullmatch("../x") and not NAME.fullmatch(BEFORE) and not NAME.fullmatch("a.b")
    print("Self-check passed")


def windows():
    """What "Start train.command" does on a Mac. train.py gets a hidden window of its own: closing the visible one ends this
    program at once, and train.py notices that and still has the time to brake."""
    global train
    import ctypes
    address = f"http://127.0.0.1:{PORT}"
    ThreadingHTTPServer.allow_reuse_address = False  # on Windows this would let two servers share the port
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        webbrowser.open(address)
        return print(f"The app is already running, in another window. If it is not, another program uses port {PORT}.")
    threading.Thread(target=server.serve_forever, daemon=True).start()
    ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)  # stay awake: a sleeping computer would leave the train running on its own
    print(f"The page is {address}\nKeep this window open while you play. To finish, close it: the trains brake.\n")
    webbrowser.open(address)
    with open(HERE / "status.txt", "wb") as log, open(HERE / "status.txt", errors="replace") as shown:
        try:
            while True:  # train.py ends with an error when Bluetooth fails: start it again
                with suppress(PermissionError):  # the page may be reading it
                    (HERE / "status.json").unlink(missing_ok=True)  # the trains of the last run are not connected any more
                train = subprocess.Popen(["uv", "run", "train.py"], cwd=HERE, stdin=subprocess.PIPE, stdout=log, stderr=log, bufsize=0, creationflags=subprocess.CREATE_NO_WINDOW)
                while train.poll() is None:
                    time.sleep(0.2)
                    print(shown.read(), end="", flush=True)
                time.sleep(1)
        except KeyboardInterrupt:
            train.stdin.close()
            train.wait(15)


if __name__ == "__main__":
    if "--check" in sys.argv:
        sys.exit(check())
    if WINDOWS:
        sys.exit(windows())
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
