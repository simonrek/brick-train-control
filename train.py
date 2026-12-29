# /// script
# requires-python = ">=3.11"
# dependencies = ["bleak>=3,<4"]
# ///
"""Drive two toy brick trains (stock hub firmware) from this computer over Bluetooth.

"Start train.command" (Mac) or controller.py (Windows) runs this and sends it commands, one per line:
  play                    run program.txt on train 1 and program2.txt on train 2, together,
                          with the STOP houses and crossings in track.txt
  s                       slow both trains down to a stop; a second s, while they slow down, brakes at once
  swap                    train 1 becomes train 2 and the other way round
  1 40 / 1 s              train 1: go to speed 40 and hold it (no collision prevention) / brake
  1 light on|dim|blink|off
  sound horn              play sounds/horn.wav on this computer
  watch stop 0 3 go 5     in Automatic: the camera watches the points, and signals stop trains at point 3 and everywhere (0) and let
                          them pass point 5 without a stop. The full state each time, at least every 3 seconds
  1 here                  train 1 is passing the mark right now: correct its estimated place
  auto 1@0 2@3            run the points in auto.txt; each train with the number of the point behind it, 0 when that is not known
  points                  auto.txt has changed: take that over while driving
  at 3 / at 3 2           the camera saw a train arrive at point 3 / and by its colour it is train 2
  q                       brake and quit
uv run train.py --check   self-check, no train needed
"""
import asyncio
import json
import math
import os
import re
import select
import signal
import sys
import threading
from contextlib import suppress
from pathlib import Path
from typing import NamedTuple

from bleak import BleakClient, BleakScanner
from bleak.exc import BleakError

SERVICE = "00001623-1212-efde-1623-785feabcd123"
CHARACTERISTIC = "00001624-1212-efde-1623-785feabcd123"
TRAIN_MOTOR, LIGHT = 0x0002, 0x0008
BRAKE = 127
LIGHTS = {"on": 100, "dim": 25, "off": 0, "blink": 100}
HERE = Path(__file__).resolve().parent
PROGRAMS = [HERE / "program.txt", HERE / "program2.txt"]
AUTO = HERE / "auto.txt"  # the points of Automatic, which a camera watches
TRACK = HERE / "track.txt"  # one loop or two, with their STOP houses and crossings
KNOWN = HERE / "trains.txt"  # one Bluetooth address per line: line 1 is train 1
SOUNDS = HERE / "sounds"  # any audio file put here can be used by its name
WINDOWS = sys.platform == "win32"
# One program per sound, so that sounds can overlap and stop halfway. Windows has no such program, so there a second Python plays it.
PLAYER = ["afplay"] if not WINDOWS else [sys.executable, "-c", """
import sys, ctypes, winsound
path = sys.argv[1]
if path.lower().endswith(".wav"):
    winsound.PlaySound(path, winsound.SND_FILENAME | winsound.SND_NODEFAULT)
else:
    for order in (f'open "{path}" alias it', "play it wait"):
        ctypes.windll.winmm.mciSendStringW(order, None, 0, None)
"""]
AUDIO = {".wav", ".mp3", ".m4a", ".aac", ".aif", ".aiff", ".flac"}
TICK = 0.1
PACE = 20  # speed lost or gained per second when a change has no time of its own
HALT = 40  # the same for the Stop button
GENTLE = 12  # the same for speeding up in Automatic
CREEP = 15  # power below which a train hardly moves
APPROACH = 30  # how fast a train comes to a stop point, once the way there is known
SLOWEST = 25  # below this a train may stall, so nothing here slows it further unless it stops
ZONE = 0.05  # laps before and after a crossing that are driven slowly


def message(*body):
    return bytes([len(body) + 2, 0x00, *body])


def power_message(port, power):
    if not -100 <= power <= 100 and power != BRAKE:
        raise ValueError("speed must be between -100 and 100")
    return message(0x81, port, 0x11, 0x51, 0x00, power & 0xFF)


def parse_program(text):
    """Return (steps, repeats); each step is (action, power, seconds, light, sound)."""
    steps, repeats, light, sound = [], None, "on", None
    for number, line in enumerate(text.splitlines(), 1):
        words = line.split("#")[0].lower().split()
        if not words:
            continue
        try:
            if repeats is not None:
                raise ValueError("repeat must be the last line")
            match words:
                case ["light", mode] if mode in LIGHTS:
                    light = mode
                    continue
                case ["sound", *name] if name:
                    sound = " ".join(name)
                    continue
                case ["run", speed, "for", seconds] | ["accelerate" | "decelerate", "to", speed, "over", seconds]:
                    power = int(speed)
                    if not -100 <= power <= 100:
                        raise ValueError("speed must be between -100 and 100")
                case ["stop", "for", seconds]:
                    power = 0
                case ["repeat", "forever"]:
                    repeats = math.inf
                    continue
                case ["repeat", times]:
                    repeats = int(times)
                    if repeats < 1:
                        raise ValueError("repeat must be 1 or more")
                    continue
                case _:
                    raise ValueError(
                        "use 'run 40 for 10', 'accelerate to 60 over 5', 'decelerate to 0 over 5', "
                        "'stop for 5', 'light on', 'repeat 2' or 'repeat forever'"
                    )
            seconds = float(seconds)
            if not 0.01 <= seconds < math.inf:  # shorter ones, repeated for ever, would take all the time of the computer
                raise ValueError("time must be more than 0 seconds")
            steps.append((words[0], power, seconds, light, sound))
            sound = None
        except ValueError as error:
            raise ValueError(f"line {number} ({line.strip()}): {error}") from None
    return steps, repeats or 1


def parse_settings(text):
    """Timed laps and places, kept by the page as comments. Same sums as calibration() in page/app.js."""
    laps, found = {}, {}
    for line in text.lower().splitlines():
        match line.split():
            case ["#", "lap", "at", speed, "took", seconds]:
                laps[int(speed)] = float(seconds)
            case ["#", "lap", "length", length]:
                found["length"] = float(length)
            case ["#", "starts", place]:
                found["start"] = float(place)
            case ["#", "gap", gap]:
                found["gap"] = float(gap)
            case ["#", "starting", "loses", loss]:
                found["loss"] = float(loss)
            case ["#", "steps", "by", "time"]:
                found["by_time"] = True  # otherwise steps start at the same places, also when the train is faster or slower than planned
    if any(power <= 0 or not 0 < seconds < math.inf for power, seconds in laps.items()) or not 0 < found.get("length", 1) < math.inf or not all(map(math.isfinite, found.values())):
        raise ValueError("The measured laps in this program are not right. Measure them again.")
    if not laps:
        found.pop("length", None)
        return found
    curve = []  # (power, laps per second), rising; a lap that says a higher power is slower is left out
    for power in sorted(laps):
        if not curve or 1 / laps[power] > curve[-1][1]:
            curve.append((power, 1 / laps[power]))
    drag = 0.0  # the power at which the train only just stands still
    if len(curve) > 1:
        (p, a), (q, b) = curve[:2]
        drag = max(0.0, min(p - a * (q - p) / (b - a), p - 5))
    fitted = sum((p - drag) / rate for p, rate in curve) / len(curve)
    found["drag"] = drag
    found.setdefault("length", fitted)
    found["curve"] = [(drag, 0.0)] + [(p, rate * fitted / found["length"]) for p, rate in curve]
    return found


class Track(NamedTuple):
    shared: bool = True  # both trains on one loop
    spots: tuple = ((), ())  # what each train meets: (kind, place, value, sound)
    blocks: tuple = ()  # where the loops cross: lists of (place on loop 1, place on loop 2), used by one train at a time
    clear: float = 0.12  # laps before and after a crossing of the loops that belong to it


def parse_track(text):
    """'station at 0.25 stop 5 sound whistle', 'crossing at 0.6 speed 20 sound off' or 'signal at 0.8 sound horn', which only makes a sound; places are laps from the mark.
    'station on 2 at ...' is on the second loop. The words after 'say' are from an older version and do nothing.
    'tracks 1', 'tracks 2' or 'tracks crossed'; 'cross at 0.6 and 0.4' is where the loops cross; 'clear 0.15' is how much track that takes."""
    tracks, clear, crosses, spots = "1", 0.12, [], ([], [])
    for number, line in enumerate(text.splitlines(), 1):
        words = line.split("#")[0].partition(" say ")[0].lower().split()
        if not words:
            continue
        loop = 0
        if words[1:3] in (["on", "1"], ["on", "2"]):
            loop = int(words[2]) - 1
            del words[1:3]
        good = True
        match words:
            case ["tracks", ("1" | "2" | "crossed") as tracks]:
                continue
            case ["clear", laps]:
                clear = float(laps)
                good = 0 < clear < 0.5
            case ["cross", "at", one, "and", two]:
                crosses.append((float(one), float(two)))
                good = all(0 <= at < 1 for at in crosses[-1])
            case [("station" | "crossing") as kind, "at", at, ("stop" | "speed") as unit, value, "sound", *sound] if (
                sound and (kind == "station") == (unit == "stop")
            ):
                at, value = float(at), float(value)
                good = 0 <= at < 1 and 0 < value < math.inf and (unit == "stop" or value <= 100)
                spots[loop].append((kind, at, value, "" if sound == ["off"] else " ".join(sound)))
            case ["signal", "at", at, "sound", *sound] if sound:
                good = 0 <= float(at) < 1
                spots[loop].append(("signal", float(at), 0.0, "" if sound == ["off"] else " ".join(sound)))
            case _:
                raise ValueError(f"track line {number} ({line.strip()}) is not understood")
        if not good:
            raise ValueError(f"track line {number} ({line.strip()}) has a number that is out of range")
    if tracks == "1":
        return Track(True, (spots[0], spots[0]))
    blocks = []
    for cross in crosses if tracks == "crossed" else ():
        # Crossings whose clear parts touch are one block: with one each, two trains could wait for each other for ever.
        touching = [b for b in blocks if any(near(p[k], cross[k]) < 2 * clear for p in b for k in (0, 1))]
        blocks = [b for b in blocks if b not in touching] + [sum(touching, [cross])]
    return Track(False, spots, tuple(blocks), clear)


def near(a, b):
    """Laps between two places, the short way round."""
    return abs((a - b + 0.5) % 1 - 0.5)


def distance(place, at, way):
    """Laps still to go to a place on the loop. A train standing on it has a whole lap to go."""
    ahead = (at - place) * way % 1
    return ahead if ahead > 1e-5 else 1


class Point(NamedTuple):
    at: float  # share of the drawn track
    loop: int = 0
    speed: int | None = None  # from here on; None keeps the speed
    stop: float = 0.0
    wait: int | None = None  # the point that the other train must have passed since this one left here
    light: str | None = None
    only: int | None = None  # the train it is for
    sound: str = ""
    number: int = 1  # how the page and the commands call it; the place in the list is the driving order
    leaving: str = ""  # sound when it drives on after a stop
    after: str | None = None  # light from then on
    turn: int = 1  # it does something on pass 1, 3, 5... with 1 of 2, on pass 2, 4, 6... with 2 of 2
    every: int = 1
    name: str = ""

    def acts(self, train, lap):
        return self.only in (None, train) and (lap - self.turn) % self.every == 0


class Auto(NamedTuple):
    points: tuple = ()
    start: int = 40  # speed until the first point that changes it
    shared: bool = True  # both trains on one track

    def index(self, number):
        return next((i for i, p in enumerate(self.points) if p.number == number), None)

    def ring(self, train):
        return [i for i, p in enumerate(self.points) if self.shared or p.loop == train]


POINT = re.compile(
    r'point(?: (\d{1,2}))?( on 2)? at ([\d.]+)(?: speed (\d+))?(?: stop ([\d.]+))?(?: wait (\d+))?(?: light (on|dim|blink|off))?(?: only ([12]))?(?: pass ([1-9]) of ([1-9]))?(?: after (on|dim|blink|off))?(?: leaving (.+?))?(?: name "([^"]+)")?(?: sound (.+?))?(?: say .+)?'
)


def parse_auto(text):
    """'point 3 at 0.42 speed 40 stop 5 sound bell' for each point, in driving order; all but the place may be left out.
    'after dim leaving horn': light and sound when it drives on after a stop. 'only 1' is for one train, 'wait 3' waits there until the other train has passed point 3. 'start 40' is the first speed.
    'pass 2 of 2': only on every second pass, the second one after Play first. 'name "STATION"' is for people.
    'tracks 2': each train has its own track; 'point on 2 at ...' is on that of train 2. The page keeps its drawing in the comments."""
    start, shared, points = 40, True, []
    for number, line in enumerate(text.splitlines(), 1):
        line = line.split("#")[0].strip()
        if not line:
            continue
        try:
            if line in ("tracks 1", "tracks 2"):
                shared = line == "tracks 1"
            elif line.startswith("start "):
                start = int(line[6:])
                if not SLOWEST <= start <= 100:
                    raise ValueError(f"speed must be between {SLOWEST} and 100")
            elif found := POINT.fullmatch(line):
                name, two, at, speed, stop, wait, light, only, turn, every, after, leaving, title, sound = found.groups()
                point = Point(float(at), 1 if two else 0, speed and int(speed), float(stop or 0), wait and int(wait), light, only and int(only) - 1, sound or "", int(name or len(points) + 1), leaving or "", after, int(turn or 1), int(every or 1), title or "")
                if not 0 <= point.at < 1 or point.speed and not SLOWEST <= point.speed <= 100 or point.speed == 0 or point.stop > 3600 or point.turn > point.every:
                    raise ValueError("a number is out of range")
                points.append(point)
            else:
                raise ValueError("not understood")
        except ValueError as error:
            raise ValueError(f"Automatic, line {number} ({line}): {error}") from None
    places = {p.number: i for i, p in enumerate(points)}
    if len(places) < len(points):
        raise ValueError("Two points have the same number.")
    if any(p.wait is not None and p.wait not in places for p in points):
        raise ValueError("A point waits for a point that does not exist.")
    points = [p._replace(wait=places.get(p.wait)) for p in points]
    if [(p.loop, p.at) for p in points] != sorted((p.loop, p.at) for p in points):
        raise ValueError("The points must be in driving order.")
    return Auto(tuple(points), start, shared)


class Trip:
    """A train in Automatic. It is only known between which two points it is: the last one it passed and the next.
    "gone" adds up speed times seconds, so that waiting does not count and a change of speed matters little."""

    def __init__(self, ring, speed, last=None):
        self.ring, self.target, self.last = ring, speed, last
        self.level = self.dwell = self.gone = self.seconds = 0.0
        self.gate = last  # the point it wants to leave, None once it has
        self.passes, self.arrived = 0, 0
        self.took, self.times = {}, {}  # for the way from each point to the next: "gone", and seconds
        self.passed, self.left = {}, {}  # point: which event that was
        self.blocked, self.missed = False, None
        self.way, self.lap, self.seen = 0.0, None, {}  # all "gone" together, that of a whole lap, and point: "way" when it was there
        self.turned = 0  # how often in a row it came to the point behind the last one: then it drives against the arrow
        self.round, self.origin = 0, None  # which lap since Play this is, and where on the drawing laps begin: at the first point it came to
        self.sense = 0  # below zero when it drives against the arrow
        self.leaving = False  # it stopped at the point that it leaves next
        self.held = False  # a signal stops it, for as long as the hand or the brick is there
        self.brake, self.early = HALT, None  # how fast it slows down to a stand; the point it rolled over by then, with "gone" and seconds

    def roll(self, passed):
        self.gone += self.level * passed
        self.way += self.level * passed
        self.seconds += passed

    def believes(self, point):
        """Whether this can be the train: a hand or the last wagons at a point it has just passed do nothing. Any other point counts, also when
        the ones before it were missed or are out of sight. The next one is believed sooner."""
        if point not in self.seen:
            return True
        size, since = len(self.ring), self.way - self.seen[point]
        steps = (self.ring.index(point) - self.ring.index(self.last)) % size or size
        ways = [self.took.get(self.after(self.last, n)) for n in range(steps)]  # from the last point to this one
        if None not in ways and self.gone < (0.5 if steps == 1 else 0.8) * sum(ways):
            return False
        return since > (200 if not self.lap else (0.45 if steps == 1 else 0.8) * self.lap)

    def after(self, point, steps=1):
        return self.ring[(self.ring.index(point) + steps) % len(self.ring)]

    def round_at(self, points, point, laps=0):
        """Which lap it is on arrival at a point. This follows from the places, so a point that was missed has still been passed.
        "laps" is how far it went since the last point, when that is known."""
        if not self.round:
            return 1
        way, last = -1 if self.sense < 0 else 1, points[self.last].at
        far, to_start = (points[point].at - last) * way % 1 or 1, (self.origin - last) * way % 1 or 1
        return self.round + (to_start <= far) + max(0, int(laps - far + 0.3))

    def due(self, points, point):
        """How far the next point is. Before it was driven once, the drawing tells, compared with the ways that were driven."""
        share = lambda i: (points[self.after(i)].at - points[i].at) % 1 or 1
        known = sum(map(share, self.took))
        return self.took.get(point) or (sum(self.took.values()) / known * share(point) if known > 0.05 else None)


class Run:
    """Where a train is in its program. The clock only moves when advance() is called, so a waiting train loses no steps."""

    def __init__(self, steps, repeats, speed=0):
        self.steps, self.repeats, self.origin = steps, repeats, speed
        self.round, self.index, self.elapsed = 1, 0, 0.0

    def advance(self, seconds):
        self.elapsed += seconds
        while self.elapsed >= self.steps[self.index][2]:
            _, self.origin, length, *_ = self.steps[self.index]
            self.elapsed -= length
            self.index += 1
            if self.index == len(self.steps):
                self.index = 0
                self.round += 1
                if self.round > self.repeats:
                    return False
        return True

    def power(self):
        action, power, seconds, *_ = self.steps[self.index]
        # "run" and "stop" change speed by themselves at the start of the step. Same sums as speedIn() in page/app.js.
        change = power - self.origin
        ease = seconds if action in ("accelerate", "decelerate") else min(seconds, abs(change) / PACE)
        return round(self.origin + change * min(1, self.elapsed / ease)) if ease else power


class Train:
    def __init__(self, client):
        self.client = client
        self.port = self.light_port = self.battery = self.run = self.hold = self.goal = self.trip = None
        self.level = self.pace = 0.0  # on the way to self.goal
        self.speed, self.light, self.blink = 0, "on", None
        self.waiting = self.on_track = self.lost = self.held = False
        self.tended = False  # drives only for as long as a camera watches
        self.dwell = self.limit = self.seen = 0.0
        self.share = 1.0  # how fast the program's clock runs
        self.place, self.moved_at, self.settings = 0.0, 0.0, {}
        self.sights, self.teacher = {0.0: (0.0, 0.0, 0)}, 0.0  # spot: (place, place without corrections, starts) when it was there for certain
        self.fixed, self.tuned, self.taps = 0.0, 1.0, 0  # all corrections together, and what the last one taught
        self.fix = None  # the last correction for the page: [how many since Play, spot, laps it was further than thought]
        self.starts, self.owed = 0, 0.0  # starts from standstill; laps that the last start still loses
        self.plan, self.planned, self.planned_owed, self.round_from = {}, 0.0, 0.0, 0.0  # the settings at Play, and where the train would be now if they were exact
        self.halted = set()  # STOP houses it has not left yet
        self.claims = set()  # crossings of the two loops that this train has for itself
        self.writing, self.motor_found = asyncio.Lock(), asyncio.Event()

    def on_message(self, _, data):
        if data[2] == 0x04 and data[4] == 0x01:
            kind = int.from_bytes(data[5:7], "little")
            if kind == TRAIN_MOTOR:
                self.port = data[3]
                self.motor_found.set()
            elif kind == LIGHT:
                self.light_port = data[3]
                self.set_light(self.light)
        elif data[2] == 0x04 and data[4] == 0x00 and data[3] == self.light_port:
            self.light_port = None
        elif data[2:5] == b"\x01\x06\x06":
            self.battery = data[5]

    async def send(self, data):
        # one write at a time: when two overlap, bleak never finishes the first and every later command, brake included, waits
        async with self.writing:
            await asyncio.wait_for(self.client.write_gatt_char(CHARACTERISTIC, data), 3)

    def rate(self, power, settings=None):
        """Laps per second at this power: along straight lines between the timed laps, and on past the fastest one."""
        curve = (self.settings if settings is None else settings).get("curve")
        if not curve or abs(power) <= curve[0][0]:
            return 0
        (p, a), (q, b) = next((pair for pair in zip(curve, curve[1:]) if abs(power) <= pair[1][0]), curve[-2:])
        return math.copysign(a + (b - a) * (abs(power) - p) / (q - p), power)

    def track(self):
        now = asyncio.get_running_loop().time()
        self.move(now - self.moved_at)
        self.moved_at = now

    def move(self, seconds):
        """A real train gets going later than its motor is told to, so the first bit after a standstill does not count."""
        def roll(place, owed, settings):
            gone = abs(self.rate(self.speed, settings)) * seconds
            lost = min(owed, gone)  # below zero for a train that gets going sooner
            return place + (math.copysign(gone - lost, self.speed) if gone > lost else 0), owed - lost
        self.place, self.owed = roll(self.place, self.owed, self.settings)
        self.planned, self.planned_owed = roll(self.planned, self.planned_owed, self.plan)

    def advance(self, run, passed):
        """Move the program on. Its clock hurries or waits a little until its steps are where the train really is. False at the end."""
        clock, by_place = passed * self.share, not self.plan.get("by_time")
        speed = self.rate(run.power(), self.plan)
        if by_place and clock and speed:
            extra = max(-clock / 2, min(clock / 2, (self.place - self.planned) / speed))
            self.planned += extra * speed
            clock += extra
        number = run.round
        going = run.advance(clock)
        if going and run.round != number:
            driven = self.planned - self.round_from
            if by_place and abs(driven) > 0.5 and near(driven, 0) < 0.03:  # made to be whole laps, so keep it from creeping round the loop
                self.planned = self.round_from + round(driven)
            self.round_from = self.planned
        return going

    def follow(self, want, passed, spots, free=math.inf):
        """Slow down, stop and speed up again around places. Returns (power, sound to play).
        The program's clock slows by the same share, so every step still starts at the same place on the loop. Same sums as simulate() in page/app.js.
        "free" is how many laps are free before a crossing that the other train is using."""
        was_held, self.held, self.share = self.held, False, 1
        came_from, self.seen = self.seen, self.place
        if not want or "length" not in self.settings:
            return want, None
        way = 1 if want > 0 else -1
        moved, drag, length = (self.place - came_from) * way, self.settings["drag"], self.settings["length"]
        crawl, cap, ring = max(SLOWEST, drag + 5), abs(want), None
        self.halted = {at for at in self.halted if near(self.place, at) <= 2 * ZONE}
        if self.dwell > 0:
            self.dwell -= passed
            self.held, self.limit, self.share = True, 0, 0
            return 0, None
        for kind, at, value, sound in spots:
            if kind == "signal":
                if distance(came_from, at, way) <= moved:
                    ring = sound
                continue
            if kind != "crossing" and at in self.halted:
                continue
            if kind != "crossing" and distance(came_from, at, way) <= moved:
                self.place = self.seen = came_from + way * distance(came_from, at, way)
                self.dwell, self.held, self.limit, self.share = value, True, 0, 0
                self.halted.add(at)
                return 0, sound
            if kind == "station":
                allowed = max(crawl, drag + math.sqrt(2 * PACE * length * distance(self.place, at, way)))
            else:
                if distance(came_from, at - 2 * ZONE * way, way) <= moved:
                    ring = sound
                slow = max(crawl, value)
                inside = distance(self.place, at + ZONE * way, way) <= 2 * ZONE
                to_go = 0 if inside else distance(self.place, at - ZONE * way, way) * length
                allowed = drag + math.sqrt((slow - drag) ** 2 + 2 * PACE * to_go)
            cap = min(cap, allowed)
        if free < math.inf:
            cap = min(cap, max(crawl, drag + math.sqrt(2 * PACE * length * free)) if free * length > (crawl - drag) * 2 * TICK else 0)
        self.limit = min(self.limit + PACE * passed, cap) if was_held else cap
        self.held = self.limit < abs(want)
        if self.held and self.rate(want):
            self.share = self.rate(way * self.limit) / self.rate(want)
        return way * round(self.limit), ring

    async def drive(self, power):
        self.track()
        self.set_speed(0 if power == BRAKE else power)
        await self.send(power_message(self.port, power))

    def set_speed(self, power):
        if power and not self.speed:
            self.starts += 1
            self.owed, self.planned_owed = self.settings.get("loss", 0.0), self.plan.get("loss", 0.0)
        self.speed = power

    def here(self, spot=0.0):
        """The train is at this spot now, the mark if not told otherwise. Correct its place, and learn from how far off it was."""
        self.track()
        place, plain = round(self.place - spot) + spot, self.place - self.fixed
        last = self.sights.get(spot)
        if self.teacher != spot and (self.teacher not in self.sights or abs(plain - self.sights[self.teacher][1]) > 1.5):
            self.teacher = spot
        elif last and self.teacher == spot:  # one spot teaches: two would both correct the same error
            guessed, really, starts = abs(plain - last[1]), abs(place - last[0]), self.starts - last[2]
            if really > 0.5 and "curve" in self.settings and 0.6 < really / guessed < 1.6:
                self.taps += 1
                self.tuned = 1.0
                if starts and len(self.settings["curve"]) > 3:  # its speeds are measured, so the starts are to blame
                    self.settings["loss"] = max(-0.1, min(0.3, self.settings.get("loss", 0.0) + (guessed - really) / starts))
                else:
                    self.tuned = really / guessed
                    self.settings["length"] /= self.tuned
                    self.settings["curve"] = [(p, rate * self.tuned) for p, rate in self.settings["curve"]]
        self.fix = [self.fix[0] + 1 if self.fix else 1, spot, round(place - self.place, 4)]
        self.fixed += place - self.place
        if abs(place - self.place) > 2 * ZONE:  # after a small jump, follow() still stops at a house that was jumped over
            self.seen = place
        self.place = place
        self.sights[spot] = place, plain, self.starts

    def glide(self, goal, pace=PACE):
        """Leave the program and change gradually to this speed; drive_loop does it."""
        self.run, self.trip, self.hold, self.waiting = None, None, True, False
        self.goal, self.level, self.pace = goal, float(self.speed), pace

    async def glide_on(self, passed):
        left = self.goal - self.level
        self.level = self.goal if abs(left) <= self.pace * passed else self.level + math.copysign(self.pace * passed, left)
        done = self.level == self.goal
        if done:
            self.goal, self.hold = None, self.level != 0 or None
        if round(self.level) != self.speed or done:
            await self.drive(round(self.level) or BRAKE)

    async def stop(self):
        self.run = self.hold = self.goal = self.trip = None
        self.waiting = False
        await self.drive(BRAKE)

    def set_light(self, mode):
        self.light = mode
        if self.blink:
            self.blink.cancel()
        self.blink = asyncio.create_task(self.shine(mode)) if self.light_port is not None else None

    async def shine(self, mode):
        port = self.light_port
        try:
            await self.send(power_message(port, LIGHTS[mode]))
            while mode == "blink":
                for power in (0, 100):
                    await asyncio.sleep(0.5)
                    await self.send(power_message(port, power))
        except (BleakError, OSError):
            pass  # the drive loop notices a lost train; a light must not stop it


def keep_apart(train, other, want, gap):
    """The power this train may use, given where both trains should be on the shared loop."""
    train.waiting, was_waiting = False, train.waiting
    if not want or not other or not other.on_track or "length" not in train.settings or "length" not in other.settings:
        return want
    way = 1 if want > 0 else -1
    ahead = (other.place - train.place) * way % 1
    if ahead < gap + (0.1 if was_waiting else 0):
        train.waiting = True
        return 0
    if ahead < gap + 0.1 and other.rate(other.speed) * way > 0:  # close behind a moving train: no faster than it
        same = other.rate(other.speed) * way * train.settings["length"] + train.settings["drag"]
        return way * min(abs(want), max(SLOWEST, round(same)))
    return want


class Yard:
    def __init__(self):
        self.trains, self.problem, self.gap, self.track = [None, None], "", 0.3, Track()
        self.sounds = set()
        self.auto, self.watched, self.events = Auto(), 0.0, 0  # the points, until when the page watches them, and how many things happened
        self.eyes = {}  # what each open page with a camera sees: until when that counts, and its halts and greens
        self.finished = 0  # programs that reached their end
        self.halts, self.greens = set(), set()  # numbers of the points where a signal stops trains, or lets them through without a stop; 0 is everywhere

    def other(self, train):
        return self.trains[1 - self.trains.index(train)]

    def room(self, train, want):
        """Laps free ahead of this train before a crossing that the other train is using, and takes or gives back the crossings it comes to or leaves."""
        other, number = self.other(train), self.trains.index(train)
        if not (train.on_track and other and other.on_track and "length" in train.settings and "length" in other.settings):
            train.claims.clear()
            return math.inf
        way, free, clear = 1 if want > 0 else -1, math.inf, self.track.clear
        speed = abs(train.rate(want))
        braking = speed * (abs(want) / (2 * PACE) + 3 * TICK)
        for i, block in enumerate(self.track.blocks):
            places = [cross[number] for cross in block]
            inside = any(near(train.place, at) < clear + 1e-4 for at in places)
            to_go = 0 if inside else min(distance(train.place, at - clear * way, way) for at in places)
            if not inside and (not speed or train.dwell > 0 or to_go > braking):
                train.claims.discard(i)
            elif i in other.claims:
                free = min(free, to_go)
            else:
                train.claims.add(i)
        return free

    def sound(self, name):
        path = next((p for p in SOUNDS.glob("*") if p.stem.lower() == name.lower() and p.suffix.lower() in AUDIO), None)
        if not path:
            self.problem = f"There is no sound called {name} in the sounds folder."
            return
        job = asyncio.create_task(self.perform(path))
        self.sounds.add(job)
        job.add_done_callback(self.sounds.discard)

    async def perform(self, path):
        player = await asyncio.create_subprocess_exec(*PLAYER, str(path), stdin=asyncio.subprocess.DEVNULL)  # sharing the commands would block it on Windows
        try:
            await player.wait()
        finally:
            if player.returncode is None:  # stopped halfway
                player.terminate()

    async def stop_all(self):
        for job in self.sounds:
            job.cancel()
        left = [t for t in self.trains if t]
        for _ in range(2):  # a brake that did not arrive is sent once more
            results = await asyncio.gather(*(t.stop() for t in left), return_exceptions=True)
            left = [t for t, error in zip(left, results) if error]
        if left:
            self.problem = "A train did not answer the brake. Use its green button."

    async def halt(self):
        moving = [t for t in self.trains if t and t.speed]
        if all(t.goal == 0 for t in moving):  # a second Stop, or nothing drives
            return await self.stop_all()
        for job in self.sounds:
            job.cancel()
        for train in self.trains:
            if train:
                train.glide(0, HALT)

    async def look(self):
        """Connect trains as they are switched on. Not while driving: searching competes with the brake for radio time."""
        while True:
            if None in self.trains and not any(t and (t.run or t.hold or t.trip) for t in self.trains):
                try:
                    hub = await find_hub([t.client.address for t in self.trains if t])
                    if hub:
                        await self.connect(hub)
                except (BleakError, TimeoutError, OSError) as error:
                    print(f"Could not connect: {error!r}")
            await asyncio.sleep(1)

    async def connect(self, hub):
        train = None

        def gone(_):
            if train:
                train.lost = True

        client = BleakClient(hub, disconnected_callback=gone)
        train = Train(client)
        await client.connect()
        try:
            await client.start_notify(CHARACTERISTIC, train.on_message)
            await asyncio.wait_for(train.motor_found.wait(), 5)
            await train.drive(BRAKE)  # it may still be rolling after a lost connection
        except TimeoutError:
            if not train.lost:
                self.problem = "A hub connected, but it has no train motor plugged in."
            await client.disconnect()
            return
        except BaseException:
            await client.disconnect()
            raise
        slot = self.slot(client.address)
        self.trains[slot] = train
        self.problem = ""
        print(f"Train {slot + 1} connected")
        asyncio.create_task(self.drive_loop(train))

    def slot(self, address):
        known = (KNOWN.read_text(errors="replace").split() if KNOWN.exists() else [])[:2]
        if address in known and self.trains[known.index(address)] is None:
            return known.index(address)
        slot = len(known) if len(known) < 2 and self.trains[len(known)] is None else self.trains.index(None)
        known[slot:slot + 1] = [address]
        KNOWN.write_text("\n".join(known) + "\n")
        return slot

    async def drive_loop(self, train):
        clock = asyncio.get_running_loop().time
        last, battery_at = clock(), 0
        try:
            while not train.lost:
                now, passed = clock(), clock() - last
                last = now
                if now >= battery_at:
                    battery_at = now + 60
                    await train.send(message(0x01, 0x06, 0x05))
                train.track()
                run = train.run
                if train.trip:
                    want = await self.steer(train, passed)
                    if train.trip and want != train.speed:
                        await train.drive(want or BRAKE)
                elif run:
                    index, round_number = run.index, run.round
                    if not train.advance(run, passed):
                        self.finished += 1
                        train.glide(0)
                    else:
                        if (index, round_number) != (run.index, run.round):
                            await self.enter(train, run)
                        free = self.room(train, run.power())
                        want, sound = train.follow(run.power(), passed, self.track.spots[self.trains.index(train)], free)
                        if sound:
                            self.sound(sound)
                        if self.track.shared:
                            want = keep_apart(train, self.other(train), want, self.gap)
                            if train.waiting:
                                train.held, train.limit, train.share = True, 0, 0
                        else:
                            train.waiting = free < math.inf and train.held and not train.limit and train.dwell <= 0
                        if want != train.speed:
                            await train.drive(want or BRAKE)
                elif (self.room(train, train.speed) < math.inf
                      or self.track.shared and train.on_track and not keep_apart(train, self.other(train), train.speed, self.gap)) and train.speed:
                    await train.stop()  # rolling out towards the other train, or a crossing that it is using
                elif train.tended and train.goal != 0 and train.speed and now > self.watched:
                    await self.give_up("The camera stopped watching, so the trains were stopped. Keep this page in view.")
                elif train.goal is not None:
                    await train.glide_on(passed)
                await asyncio.sleep(TICK)
        except Exception as error:  # whatever it is, a train without this loop must not keep driving
            print(f"Train stopped answering: {error!r}")
        number = self.trains.index(train)
        self.trains[number] = None
        if train.blink:
            train.blink.cancel()
        print(f"Train {number + 1} disconnected")
        await self.give_up(f"Train {number + 1} lost its connection, so the other train was stopped.")  # its place is unknown now
        for last_try in (train.stop, train.client.disconnect):  # perhaps it still listens
            with suppress(Exception):
                await asyncio.wait_for(last_try(), 5)

    async def enter(self, train, run):
        """The light and sound of the step that starts now."""
        *_, light, sound = run.steps[run.index]
        if light != train.light:
            train.set_light(light)
        if sound:
            self.sound(sound)

    async def play(self):
        texts = [path.read_text() if path.exists() else "" for path in PROGRAMS]
        plans = []
        for number, text in enumerate(texts):
            try:
                plans.append(parse_program(text))
            except ValueError as error:
                raise ValueError(f"Train {number + 1}, {error}") from None
        track = parse_track(TRACK.read_text() if TRACK.exists() else "")
        await self.stop_all()
        self.track = track
        settings = [parse_settings(text) for text in texts]
        self.gap = settings[1].get("gap", 0.3)
        for number, train in enumerate(self.trains):
            if not train:
                continue
            steps, repeats = plans[number]
            train.settings = settings[number]
            train.on_track = bool(steps)
            train.place = settings[number].get("start", 0.5 * number) if track.shared else 0.0  # on two loops each train starts at its own mark
            train.claims.clear()
            train.seen = train.planned = train.round_from = train.place
            train.plan = dict(train.settings)
            train.sights, train.teacher, train.fixed = {train.place % 1: (train.place, train.place, 0)}, train.place % 1, 0.0
            train.halted = {at for kind, at, *_ in track.spots[number] if kind == "station" and near(at, train.place) < 0.001}
            train.dwell, train.held, train.share, train.starts, train.owed = 0, False, 1, 0, 0
            train.fix = None
            train.moved_at = asyncio.get_running_loop().time()
        for train in self.trains:
            if train:
                self.room(train, 0)  # a train that stands on a crossing has it, whichever moves first
        for number, train in enumerate(self.trains):
            if train and plans[number][0]:
                train.run = Run(*plans[number])
                await self.enter(train, train.run)

    async def play_auto(self, starts):
        """"starts" is for each train that drives the number of the point behind it, 0 when that is not known: then the first point it passes tells."""
        auto = parse_auto(AUTO.read_text() if AUTO.exists() else "")
        trips = {}
        for number, last in starts.items():
            ring, behind = auto.ring(number), auto.index(last) if last else None
            if not self.trains[number]:
                raise ValueError(f"Train {number + 1} is not connected.")
            if not ring:
                raise ValueError("There is no point on the track yet.")
            if last and behind not in ring:
                raise ValueError(f"The point behind train {number + 1} is not on its track.")
            trips[number] = Trip(ring, auto.start, behind)
        if len(trips) == 2 and auto.shared:
            if len(auto.points) < 3:
                raise ValueError("Two trains on one track need at least 3 points.")
            if None in (trips[0].last, trips[1].last) or trips[0].last == trips[1].last:
                raise ValueError("Two trains on one track must start between different points.")
        await self.stop_all()
        for number in trips:
            if not self.trains[number]:  # lost while they braked
                raise ValueError(f"Train {number + 1} is not connected.")
        self.auto, self.events = auto, 0
        self.watched = asyncio.get_running_loop().time() + 3
        for number, trip in trips.items():
            self.trains[number].on_track = False
            self.trains[number].trip = trip

    def change(self, auto):
        """Take over new settings while driving, also moved, new and removed points."""
        old, trips = self.auto, {k: t.trip for k, t in enumerate(self.trains) if t and t.trip}
        if not trips:
            return
        stale = "Press Restart to use the moved points."
        rings, numbers = {k: auto.ring(k) for k in trips}, [p.number for p in auto.points]
        pair = len(trips) == 2 and auto.shared
        if auto.shared != old.shared or not all(rings.values()) or pair and len(auto.points) < 3:
            self.problem = stale
            return
        last, gone = {}, {}
        for k, trip in trips.items():
            last[k], gone[k] = None, trip.gone
            if trip.last is None:
                continue
            was, due = old.points[trip.last], trip.due(old.points, trip.last)
            kept = auto.index(was.number)
            last[k] = kept if kept in rings[k] else None
            span = (old.points[trip.after(trip.last)].at - was.at) % 1 or 1
            moving = trip.gate is None
            if moving and not due and last[k] is not None:
                continue
            place = was.at + (min(0.99, trip.gone / due) * span if moving and due else 0)
            # the point behind it is the last one before the place where it should be, unless that is too close to tell
            found = min(rings[k], key=lambda i: (place - auto.points[i].at) % 1)
            if last[k] is None or near(auto.points[found if moving else last[k]].at, place) > 0.02:
                last[k] = found
            gone[k] = (place - auto.points[last[k]].at) % 1 * due / span if due and (moving or last[k] != kept) else 0.0
            if pair and auto.points[last[k]].number != was.number:
                self.problem = stale  # the rule that keeps two trains apart counts on the points behind them
                return
        if pair and last[0] is not None and last[0] == last[1]:
            self.problem = stale
            return
        for k, trip in trips.items():
            new = {i: auto.index(p.number) for i, p in enumerate(old.points)}
            same = lambda i: (new[i] in rings[k] and near(old.points[i].at, auto.points[new[i]].at) < 0.01)
            whole = {i for i in trip.ring if same(i) and same(trip.after(i))
                     and rings[k][(rings[k].index(new[i]) + 1) % len(rings[k])] == new[trip.after(i)]}
            trip.took, trip.times = ({new[i]: v for i, v in kept.items() if i in whole} for kept in (trip.took, trip.times))
            trip.seen = {new[i]: v for i, v in trip.seen.items() if new[i] in rings[k] and near(old.points[i].at, auto.points[new[i]].at) < 0.01}
            trip.passed, trip.left = ({new[i]: v for i, v in kept.items() if new[i] is not None} for kept in (trip.passed, trip.left))
            trip.missed = None
            if trip.origin is not None and (first := next((new[i] for i, p in enumerate(old.points) if p.at == trip.origin and i in trip.ring and new[i] in rings[k]), None)) is not None:
                trip.origin = auto.points[first].at  # laps begin at the same point as before
            trip.ring, trip.last, trip.gone, trip.early, trip.turned = rings[k], last[k], gone[k], None, 0
            if trip.gate is not None:  # it stands: where the point was, unless that is still there
                trip.gate = last[k] if auto.points[last[k]].number == old.points[trip.gate].number else None
        self.auto = auto
        if self.problem == stale:
            self.problem = ""

    def rival(self, train):
        other = self.other(train)
        return other if other and other.trip else None

    def may_leave(self, train):
        """On a shared track the way to the next point must be free, and the one behind that too, because the end of a train stands behind its point."""
        trip, other = train.trip, self.rival(train)
        trip.blocked = False
        if not other:
            return True
        if self.auto.shared:
            trip.blocked = other.trip.last in (trip.gate, trip.after(trip.gate))
            if trip.blocked:
                return False
        point = self.auto.points[trip.gate]
        if point.wait is None or not trip.passes or not point.acts(self.trains.index(train), trip.round):
            return True
        if other.trip.passed.get(point.wait, 0) > trip.left.get(trip.gate, 0):
            return True
        return other.waiting and (other.trip.blocked or other.trip.arrived > trip.arrived)  # both wait for each other: the first one goes

    async def steer(self, train, passed):
        """The power for a train in Automatic."""
        trip, number = train.trip, self.trains.index(train) + 1
        self.together()
        if asyncio.get_running_loop().time() > self.watched:
            return await self.give_up("The camera stopped watching, so the trains were stopped. Keep this page in view.")
        here = {0} if trip.gate is None else {0, self.auto.points[trip.gate].number}
        if here & self.greens:
            trip.dwell = 0
        trip.held = bool(here & self.halts)
        if trip.held and trip.gate is None:
            trip.brake = PACE
        stay = trip.dwell > 0 or trip.held
        if stay:
            train.waiting = False
        elif trip.gate is not None:
            train.waiting = stay = not self.may_leave(train)
            if not stay:
                point = self.auto.points[trip.gate]
                trip.left[trip.gate], trip.gate = self.events, None
                if trip.leaving:
                    trip.leaving = False
                    if point.after:
                        train.set_light(point.after)
                    if point.leaving:
                        self.sound(point.leaving)
                if trip.early:
                    (number, gone, seconds), now = trip.early, trip.gone
                    trip.gone, trip.seconds = gone, seconds
                    await self.arrive(train, number)
                    trip.gone = now - gone
                    return round(trip.level)
        if stay:
            trip.level = max(0, trip.level - trip.brake * passed)
            if trip.level > CREEP:
                trip.roll(passed)
                return round(trip.level)
            trip.level = 0
            trip.dwell -= passed
            return 0
        goal, coming = trip.target, None if trip.last is None else trip.after(trip.last)
        if coming is not None and trip.last in trip.took and self.stops(coming, number - 1, trip.round_at(self.auto.points, coming)):
            goal = min(goal, math.sqrt(APPROACH**2 + 2 * PACE * max(0, 0.9 * trip.took[trip.last] - 10 - trip.gone)))
        trip.level = max(CREEP, trip.level)
        trip.level += max(-PACE * passed, min(GENTLE * passed, goal - trip.level))
        trip.roll(passed)
        if trip.gone > self.limit(train):
            return await self.give_up(
                f"Train {number} passed no point for {trip.seconds:.0f} s, so it was stopped." if trip.last is None or not (self.auto.shared and self.rival(train))
                else f"Train {number} did not reach {self.auto.points[trip.after(trip.last)].name or 'the next point'} in time, so it was stopped.")
        return round(trip.level)

    def stops(self, point, me, lap):
        point = self.auto.points[point]
        return point.number in self.halts or bool(point.stop) and point.acts(me, lap) and not self.greens & {0, point.number}

    def limit(self, train):
        """How far a train may go without passing the next point."""
        trip, points = train.trip, self.auto.points
        due = trip.last is not None and trip.due(points, trip.last)
        if not (self.auto.shared and self.rival(train)):
            return 2.5 * trip.lap + 160 if trip.lap else 1800
        if not due:
            return 1800
        near = trip.last in trip.took and trip.gate is None and self.rival(train).trip.last == trip.after(trip.after(trip.last))
        if near:  # the other one stands right behind the next point
            return min(1.7 * due + 100, 1.3 * trip.took[trip.last] + 30)
        return (1.7 if trip.last in trip.took else 3) * due + 100  # it may be on its way into the other one

    def together(self):
        """The signals that any open page sees."""
        self.eyes = {page: eye for page, eye in self.eyes.items() if eye[0] >= asyncio.get_running_loop().time()}
        if self.eyes:
            self.halts, self.greens = (set().union(*sets) for sets in list(zip(*self.eyes.values()))[1:])

    async def give_up(self, why):
        self.problem = ""
        await self.stop_all()
        self.problem = self.problem or why  # a train that did not brake matters more
        return 0

    async def at(self, number, who):
        """The camera saw a train arrive at this point. "who" is the train, when its colour told.
        A train that has the track for itself takes any point it can have reached; of two on one track, only its next one, or they could meet."""
        for train in [t for k, t in enumerate(self.trains) if t and t.trip and who in (None, k)]:
            trip = train.trip
            if number not in trip.ring or 0 in self.halts and not trip.level:  # while everything stands, it is a hand that moves there
                continue
            if not trip.passes:  # wherever it was put down
                if who is None and self.auto.shared and self.rival(train) and number != trip.after(trip.last):
                    continue
                return await self.arrive(train, number)
            alone = not (self.auto.shared and self.rival(train))
            if trip.gate is not None or trip.dwell > 0:
                due = trip.due(self.auto.points, trip.last)
                if trip.level > CREEP and number == trip.after(trip.last) != trip.last and (trip.believes(number) if alone else trip.gone >= (0.3 * due if due else 0)):
                    trip.early = trip.early or (number, trip.gone, trip.seconds)
                continue
            if alone:
                if trip.believes(number):
                    return await self.arrive(train, number)
                continue
            size, due = len(trip.ring), trip.due(self.auto.points, trip.last)
            steps = (trip.ring.index(number) - trip.ring.index(trip.last)) % size or size
            if steps == 1 and trip.gone > (0.3 * due if due else 0 if size > 1 else 120):
                return await self.arrive(train, number)
            if size > 2 and steps == size - 1 and trip.passes == 1 and trip.gone > 60:
                return await self.give_up("The train drives against the arrow, so it was stopped.")
            if who is not None and steps > 1 and trip.gone > (0.8 * due if due else 60):  # its colour is past a point that the camera missed, so the way ahead may not be free
                return await self.give_up(f"Train {who + 1} did not reach {self.auto.points[trip.after(trip.last)].name or 'the next point'} in time, so it was stopped.")

    async def arrive(self, train, number):
        trip, point, me = train.trip, self.auto.points[number], self.trains.index(train)
        missed, size = None, len(trip.ring)
        starting = not trip.passes and trip.gone < 30  # it stood at this point already, so nothing happens here
        if trip.passes:
            steps = (trip.ring.index(number) - trip.ring.index(trip.last)) % size or size
            if steps == 1:
                trip.took[trip.last], trip.times[trip.last] = trip.gone, trip.seconds
            share, laps = (point.at - self.auto.points[trip.last].at) % 1, trip.gone / trip.lap if trip.lap else 0
            if size > 2:  # every way it drives tells a little more about whether it goes with the arrow
                hint = abs(laps % 1 - (1 - share)) - abs(laps % 1 - share) if laps else (steps == 1) - (steps == size - 1)
                trip.sense = max(-2, min(2, trip.sense + hint))
            lap = trip.round_at(self.auto.points, number, laps)
            trip.turned = trip.turned + 1 if steps == size - 1 > 1 else 0
            missed = trip.after(trip.last) if steps > 1 and not trip.turned else None
        if not starting:
            if not trip.round:
                trip.origin, lap = point.at, 1
            trip.round = lap
        if number in trip.seen:
            since = trip.way - trip.seen[number]
            if not trip.lap or since < 1.7 * trip.lap:  # longer: it was missed the last time
                trip.lap = since
        trip.seen[number] = trip.way
        self.events += 1
        trip.passed[number] = trip.arrived = self.events
        trip.passes += 1
        trip.last = trip.gate = number
        trip.missed, trip.gone, trip.seconds, train.waiting, trip.early = missed, 0.0, 0.0, False, None
        # a gentle stop, but never far past the point; shorter still when it only waits for the other train
        trip.brake = max(PACE, (trip.level**2 - CREEP**2) / (2 * (20 if self.stops(number, me, trip.round) and not self.rival(train) else 10)))
        if starting or not point.acts(me, trip.round):
            return
        trip.target = point.speed or trip.target
        if point.light:
            train.set_light(point.light)
        if point.sound:
            self.sound(point.sound)
        trip.dwell, trip.leaving = point.stop, point.stop > 0

    def tell(self, trip):
        due = trip.last is not None and trip.due(self.auto.points, trip.last)
        name = lambda i: None if i is None else self.auto.points[i].number
        coming = None if trip.last is None else trip.after(trip.last)
        skips = coming is not None and not self.auto.points[coming].acts(next(k for k, t in enumerate(self.trains) if t and t.trip is trip), trip.round_at(self.auto.points, coming))
        return {"last": name(trip.last), "next": name(coming), "skips": skips, "passes": trip.passes, "dwell": max(0, trip.dwell),
                "blocked": trip.blocked, "held": trip.held, "turned": trip.turned > 1, "missed": name(trip.missed), "along": min(1, trip.gone / due) if due else None, "times": {name(i): s for i, s in trip.times.items()}}

    async def command(self, text):
        match text.lower().split():
            case ["play"]:
                await self.play()
            case ["s"]:
                await self.halt()
            case ["sound", *name] if name:
                self.sound(" ".join(name))
            case ["auto", *starts] if starts:
                await self.play_auto({int(k) - 1: int(last) for k, last in (one.split("@") for one in starts)})
            case ["points"]:
                self.change(parse_auto(AUTO.read_text()))
            case ["at", number, *who] if who in ([], ["1"], ["2"]):
                if (point := self.auto.index(int(number))) is not None:
                    await self.at(point, int(who[0]) - 1 if who else None)
            case ["watch", *signals]:
                self.watched = asyncio.get_running_loop().time() + 3
                page = signals.pop(0) if signals and signals[0].isdecimal() else ""
                split = signals.index("go") if "go" in signals else len(signals)
                self.eyes[page] = self.watched, *({int(n) for n in part[1:]} for part in (signals[:split], signals[split:]))
                self.together()
            case ["swap"]:
                await self.stop_all()
                self.trains.reverse()
                if KNOWN.exists():
                    known = KNOWN.read_text(errors="replace").split()
                    if len(known) == 1:
                        known.append("none")
                    KNOWN.write_text("\n".join(reversed(known)) + "\n")
            case [("1" | "2") as number, *rest]:
                train = self.trains[int(number) - 1]
                if not train:
                    raise ValueError(f"Train {number} is not connected.")
                if train.trip and self.auto.shared and self.rival(train) and rest[:1] not in (["light"], ["here"]):
                    await self.stop_all()  # Automatic keeps two trains on one track apart only while it drives both
                match rest:
                    case ["s"]:
                        await train.stop()
                    case ["here"]:
                        train.here()
                    case ["light", mode] if mode in LIGHTS:
                        train.set_light(mode)
                    case [speed, *only] if speed.lstrip("-").isdecimal() and abs(int(speed)) <= 100 and only in ([], ["watched"]):
                        train.on_track, train.tended = False, bool(only)
                        self.watched = max(self.watched, asyncio.get_running_loop().time() + 3)
                        train.glide(int(speed))
                    case _:
                        raise ValueError(f"Not understood: {text}")
            case []:
                pass
            case _:
                raise ValueError(f"Not understood: {text}")

    def status(self):
        return {
            "problem": self.problem, "finished": self.finished,
            "trains": [t and {
                "speed": t.speed, "battery": t.battery, "light": t.light if t.light_port is not None else None,
                "waiting": t.waiting, "share": t.share, "dwell": t.dwell if t.run and t.dwell > 0 else None, "place": t.place if (t.run or t.goal == 0 and t.on_track) and "length" in t.settings else None,
                "stopping": t.goal == 0, "taps": t.taps, "tuned": t.tuned, "loss": t.settings.get("loss", 0), "fix": t.fix, "auto": t.trip and self.tell(t.trip),
                "round": t.run and t.run.round, "step": t.run and t.run.index, "elapsed": t.run and t.run.elapsed,
            } for t in self.trains],
        }

    async def report(self):
        fresh = HERE / "status.json.new"
        while True:
            try:
                fresh.write_text(json.dumps(self.status()))
                fresh.replace(HERE / "status.json")
            except PermissionError:
                if not WINDOWS:  # it refuses while another program reads the file; the next try is only 0.2 seconds away
                    raise
            await asyncio.sleep(0.2)


async def find_hub(connected):
    return await BleakScanner.find_device_by_filter(
        lambda device, adv: SERVICE in adv.service_uuids and device.address not in connected,
        timeout=10, service_uuids=[SERVICE],
    )


async def main():
    yard, inputs, loop = Yard(), asyncio.Queue(), asyncio.get_running_loop()
    while not WINDOWS and select.select([sys.stdin], [], [], 0)[0] and os.read(sys.stdin.fileno(), 4096):
        pass  # drop commands sent before this was ready, so no train starts by surprise

    def read_input():
        # os.read, not readline: readline can hide a second line in its buffer
        for line in os.read(sys.stdin.fileno(), 4096).decode(errors="replace").splitlines() or ["q"]:
            inputs.put_nowait(line)

    def listen():
        """Windows can only wait for commands in a thread. They end when controller.py is gone, and then the trains must brake."""
        while data := os.read(sys.stdin.fileno(), 4096):
            for line in data.decode(errors="replace").splitlines():
                loop.call_soon_threadsafe(inputs.put_nowait, line)
        loop.call_soon_threadsafe(inputs.put_nowait, "q")

    if WINDOWS:
        threading.Thread(target=listen, daemon=True).start()
    else:
        loop.add_reader(sys.stdin, read_input)
        # Control-C arrives twice, from Terminal and from uv, and the second one used to end this before the trains had braked.
        # Closing the Terminal window brakes them too.
        for ending in (signal.SIGINT, signal.SIGHUP):
            loop.add_signal_handler(ending, inputs.put_nowait, "q")
    print("Looking for trains. Press the green button on each one.")
    jobs = [asyncio.create_task(yard.look()), asyncio.create_task(yard.report())]
    waiting = None
    try:
        while True:
            waiting = asyncio.create_task(inputs.get())
            await asyncio.wait({waiting, *jobs}, return_when=asyncio.FIRST_COMPLETED)
            for job in jobs:
                if job.done():
                    job.result()  # a crashed job must end the program, which brakes the trains
            text = waiting.result()
            if text.strip() == "q":
                return
            try:
                if not text.startswith(("watch", "at ")):  # the cameras send these all the time, so a problem must outlive them
                    yard.problem = ""
                await yard.command(text)
            except (ValueError, OSError) as error:
                yard.problem = str(error)
            except (BleakError, TimeoutError):
                yard.problem = "The train did not answer. Use its green button if it is still moving."
    finally:
        if not WINDOWS:
            loop.remove_reader(sys.stdin)
        for job in [*jobs, waiting]:
            if job:
                job.cancel()
        await yard.stop_all()
        await asyncio.sleep(0.2)  # let the brake commands leave before disconnecting
        await asyncio.gather(*(t.client.disconnect() for t in yard.trains if t), return_exceptions=True)


async def check_auto():
    """Pretend trains whose speed, load and track length the program does not know: they must still do everything at the points."""
    for bad in ("point at 1", "point at 0.2 speed 10", "point at 0.2 wait 2", "point at 0.5\npoint at 0.2", "point 0.2", "start 5", "point 2 at 0.1\npoint 2 at 0.2", "point at 0.2 pass 3 of 2"):
        try:
            parse_auto(bad)
        except ValueError:
            continue
        raise AssertionError(f"{bad!r} must be rejected")
    full = 'point on 2 at 0.42 speed 40 stop 5 wait 1 light dim only 1 pass 2 of 3 after off leaving long horn name "Big station" sound big bell say Hello, all'
    assert parse_auto(f"start 50\ntracks 2\n{full} # x") == Auto((Point(0.42, 1, 40, 5, 0, "dim", 0, "big bell", 1, "long horn", "off", 2, 3, "Big station"),), 50, False)

    assert [(p.number, p.wait) for p in parse_auto("point 7 at 0.1\npoint 3 at 0.2 wait 7").points] == [(7, None), (3, 0)]

    async def ride(text, starts, truth, speeds, seconds, length=lambda t: 1.0, blind=lambda t, k, n: False, extra=lambda t: (), crash=0.0, named=True, edits={}, signals=lambda t: ""):
        """truth: where the trains really are, in laps; speeds: laps per second at power 100; edits: {time: new text}. Returns what happened as (time, train, what, where)."""
        global AUTO
        yard, log, real, files = Yard(), [], AUTO, [text]
        AUTO = type("Text", (), {"exists": lambda: True, "read_text": lambda: files[0]})
        try:
            for k in range(len(truth)):
                train = Train(None)

                async def note(data, k=k):
                    pass
                train.send, train.port, yard.trains[k] = note, 0, train
            yard.sound = lambda name: log.append((t, None, name, truth[0]))
            t = 0
            await yard.play_auto(starts)
            for tick in range(round(seconds / TICK)):
                t = tick * TICK
                await yard.command("watch" + signals(t))
                yard.watched = math.inf
                if tick in (now := {round(at / TICK): new for at, new in edits.items()}):
                    files[0] = now[tick]
                    await yard.command("points")
                for k, train in enumerate(yard.trains):
                    if not train:
                        continue
                    before, was = truth[k], train.speed
                    truth[k] += max(0, train.speed - 8) / 100 * speeds[k] / length(t) * TICK
                    for n, p in enumerate(yard.auto.points):
                        if (p.loop == k or yard.auto.shared) and (truth[k] - p.at) // 1 != (before - p.at) // 1:
                            if not blind(t, k, n):
                                await yard.command(f"at {p.number}" + (f" {k + 1}" if named else ""))
                    for n in extra(t):
                        await yard.command(f"at {n}")
                    if train.trip:
                        want = await yard.steer(train, TICK)
                        if train.trip and want != train.speed:
                            await train.drive(want or BRAKE)
                    if not train.speed and train.trip:
                        assert was < 36, (t, was)  # never from speed to nothing at once
                    if was and not train.speed:
                        log.append((round(t, 1), k, "stop", round(truth[k] % 1, 3)))
                    if train.speed and not was:
                        log.append((round(t, 1), k, "go", round(truth[k] % 1, 3)))
                if crash and all(yard.trains):
                    assert (truth[0] - truth[1]) % 1 > crash and (truth[1] - truth[0]) % 1 > crash, (t, truth, log[-6:])
            return yard, log
        finally:
            AUTO = real

    station = "start 50\npoint at 0.1 speed 60\npoint at 0.3 speed 30\npoint at 0.5 stop 5 leaving horn sound santa\npoint at 0.8 speed 45"
    # light or heavy, short or long track, longer by half while it drives, put down anywhere: it stops at the station every lap
    for speed in (0.12, 0.2, 0.33):
        for start in (0.0, 0.29, 0.55):
            for grows in (False, True):
                truth = [start]
                yard, log = await ride(station, {0: 0}, truth, [speed], 300, lambda t: 1.5 if grows and t > 150 else 1)
                stops = [x for x in log if x[2] == "stop"]
                assert not yard.problem and yard.trains[0].trip, (speed, start, grows, yard.problem)
                assert abs(len(stops) - (truth[0] - start)) <= 1 and all(0.5 <= x[3] < 0.56 for x in stops), stops
                assert [x[2] for x in log].count("santa") == len(stops) > 5 and 0 <= len(stops) - [x[2] for x in log].count("horn") <= 1 and all(4.9 < b[0] - a[0] < 5.4 for a, b in zip(log, log[1:]) if a[2] == "stop"), log[:9]
    # one point is enough; and a hand at other points, or too early at the next one, does nothing
    yard, log = await ride("point at 0.5 stop 2", {0: 0}, truth := [0.0], [0.3], 200)
    assert not yard.problem and abs(sum(x[2] == "stop" for x in log) - truth[0]) <= 1.1, log
    for hand in ((1, 2, 4), (3,)):
        yard, log = await ride(station, {0: 0}, truth := [0.0], [0.2], 200, extra=lambda t: hand if t > 60 and (truth[0] % 1) * 100 % 100 // 1 in (32, 33, 57) else ())
        assert not yard.problem and all(0.5 <= x[3] < 0.56 for x in log if x[2] == "stop") and len(log) > 12, log
    # a point that the camera misses once is skipped; when it sees nothing any more, the train stops
    yard, log = await ride(station, {0: 0}, [0.0], [0.2], 200, blind=lambda t, k, n: n == 1 and 60 < t < 85)
    assert not yard.problem and len(log) > 12
    yard, log = await ride(station, {0: 0}, [0.0], [0.2], 200, blind=lambda t, k, n: t > 60)
    assert "passed no point" in yard.problem and not yard.trains[0].speed and log[-1][0] < 160, (yard.problem, log[-1])
    # a hand or a red brick stops the train for as long as it is there, anywhere or at one point, and what moves there meanwhile does nothing
    during = lambda signal, start, end: lambda t: signal if start < t < end else ""
    for start in (58, 63, 66.5, 71):
        yard, log = await ride(station, {0: 0}, truth := [0.0], [0.2], 240, signals=during(" stop 0", start, start + 70), extra=lambda t: (1, 2, 3, 4) if start + 6 < t < start + 69 else ())
        still = [x for x in log if x[0] < start + 69.5 and x[2] in ("go", "stop")]
        assert not yard.problem and still[-1][2] == "stop" and still[-1][0] < start + 4, (start, still)
        assert any(start + 69.5 < x[0] < start + 76 and x[2] == "go" for x in log) and all(0.5 <= x[3] < 0.56 for x in log if x[2] == "stop" and x[0] > start + 80), (start, log)
        assert sum(x[2] == "stop" for x in log if x[0] > start + 80) > 2, (start, log)
    for number, place in ((2, 0.3), (3, 0.5)):
        yard, log = await ride(station, {0: 0}, truth := [0.0], [0.2], 240, signals=during(f" stop {number}", 60, 130))
        held = [(a, b) for a, b in zip([x for x in log if x[2] in ("go", "stop")], [x for x in log if x[2] in ("go", "stop")][1:]) if a[0] < 130 <= b[0]]
        assert not yard.problem and held and held[0][0][2] == "stop" and place <= held[0][0][3] < place + 0.06 and held[0][1][0] < 131 and held[0][1][0] - held[0][0][0] > 30, (number, held, log)
    # a green one lets it through without a stop, everywhere or at one point, also when it stands there already; red is stronger
    for signal in (" go 0", " go 3"):
        yard, log = await ride(station, {0: 0}, truth := [0.0], [0.2], 240, signals=during(signal, 60, 160))
        assert not yard.problem and not [x for x in log if x[2] == "stop" and 60 < x[0] < 160] and len([x for x in log if x[2] == "stop" and x[0] > 160]) > 2, (signal, log)
    first = next(x[0] for x in (await ride(station, {0: 0}, [0.0], [0.2], 60))[1] if x[2] == "stop")
    yard, log = await ride(station, {0: 0}, [0.0], [0.2], first + 3, signals=during(" go 3", first + 1, 99))
    assert log[-1][2] == "go" and log[-1][0] < first + 1.5, log
    yard, log = await ride(station, {0: 0}, [0.0], [0.2], 200, signals=during(" stop 3 go 0", 0, 999))
    assert not yard.problem and [x[2] for x in log if x[2] in ("go", "stop")] == ["go", "stop"], log
    # every second or third pass: also when points are missed, hidden or moved, it never gets out of step, forwards and backwards
    turns = station.replace("stop 5", "stop 5 pass 1 of 2").replace("0.8 speed 45", "0.8 speed 45 stop 5 pass 2 of 2 sound bell") + "\npoint at 0.9 pass 3 of 3 sound cheer"
    hidden = {"none": lambda t, k, n: False, "station once": lambda t, k, n: n == 2 and 60 < t < 85, "first point": lambda t, k, n: n == 0 and t > 40, "two": lambda t, k, n: n in (0, 1), "all for a lap": lambda t, k, n: 100 < t < 118}
    for case, blind in hidden.items():
        for start in (0.0, 0.1, 0.45, 0.52, 0.85):
            for speed in (0.2, 0.33, -0.2):
                truth, rung = [start], {"santa": [], "bell": [], "cheer": []}
                yard, log = await ride(turns, {0: 0}, truth, [speed], 260, blind=blind)
                for x, following in zip(log, log[1:]):
                    if x[2] in ("santa", "bell"):
                        assert following[2] == "stop", (case, start, speed, log)
                for *_, what, laps in log:
                    if what in rung:
                        rung[what].append(laps)
                assert not yard.problem and len(rung["santa"]) > 2 and len(rung["bell"]) > 2 and rung["cheer"], (case, start, speed, yard.problem, rung)
                if case not in ("station once", "all for a lap"):
                    both = [what for *_, what, _ in log if what in ("santa", "bell")]
                    assert all(a != b for a, b in zip(both, both[1:])), (case, start, speed, both)  # they take turns
                for name, laps in rung.items():
                    gaps = [round(abs(b - a), 1) % (3 if name == "cheer" else 2) for a, b in zip(laps, laps[1:])]
                    assert not any(gaps), (case, start, speed, name, laps)
    yard, log = await ride(turns, {0: 0}, truth := [0.0], [0.2], 400, edits={moment: turns.replace("point at 0.1", f"point 1 at 0.{moment % 7 + 5:02}") for moment in range(60, 200, 9)})
    both = [what for *_, what, _ in log if what in ("santa", "bell")]
    assert not yard.problem and len(both) > 8 and all(a != b for a, b in zip(both, both[1:])), (yard.problem, both)
    # against the arrow it does the same, and the page can tell
    yard, log = await ride(station, {0: 0}, truth := [0.0], [-0.2], 200)
    assert not yard.problem and yard.trains[0].trip.turned > 5 and [x[2] for x in log].count("santa") >= -truth[0] - 1.1, (truth, log)
    # two of the points are out of sight: the others work all the same
    yard, log = await ride(station, {0: 0}, truth := [0.0], [0.2], 200, blind=lambda t, k, n: n in (0, 1))
    assert not yard.problem and [x[2] for x in log].count("santa") >= truth[0] - 1.1 > 5, (truth, log)
    # the next point is so close that the train rolls over it while it stops: it still counts
    near_by = "start 60\npoint at 0.3 stop 3\npoint at 0.33 speed 60 sound horn\npoint at 0.8 speed 60"
    yard, log = await ride(near_by, {0: 0}, truth := [0.0], [0.33], 100)
    assert not yard.problem and [x[2] for x in log].count("horn") >= truth[0] - 1.4 > 5, (truth, yard.problem, log)
    # points moved, added, removed and dragged past each other and past the train while it drives, at any moment
    for moment in range(60, 80, 3):
        for text, place in (
            ("start 50\npoint 1 at 0.1 speed 60\npoint 2 at 0.3 speed 30\npoint 4 at 0.6 speed 45\npoint 3 at 0.8 stop 5 sound santa", 0.8),
            ("start 50\npoint 3 at 0.2 stop 5 sound santa\npoint 1 at 0.4 speed 60\npoint 2 at 0.5 speed 30\npoint 4 at 0.8 speed 45", 0.2),
            ("start 50\npoint 1 at 0.1 speed 60\npoint 5 at 0.2\npoint 2 at 0.3 speed 30\npoint 3 at 0.7 stop 5 sound santa", 0.7),
            ("start 50\npoint 3 at 0.9 stop 5 sound santa", 0.9),
        ):
            yard, log = await ride(station, {0: 0}, truth := [0.0], [0.2], 240, edits={moment: text})
            later = [x for x in log if x[2] == "stop" and x[0] > moment + 30]
            assert not yard.problem and len(later) > 4 and all(place <= x[3] < place + 0.06 for x in later), (moment, text, yard.problem, log)
            assert all(b[0] - a[0] < 40 for a, b in zip(later, later[1:])), (moment, text, later)
    # two trains on one track: what changes the points behind them needs a new start
    yard, log = await ride(station, {0: 4, 1: 2}, [0.9, 0.4], [0.2, 0.2], 200, crash=0.1, edits={60: near_by, 100: station.replace("0.3", "0.35")})
    assert not yard.problem and len(yard.auto.points) in (3, 4), yard.problem
    # two trains on one track, one much faster, with and without a rule: never too close, and none stands for ever
    for rule in ("", " wait 4", " wait 2", " wait 4 pass 2 of 2"):
        for speeds in ([0.3, 0.12], [0.12, 0.3], [0.2, 0.2]):
            for starts, truth in (({0: 4, 1: 2}, [0.9, 0.4]), ({0: 1, 1: 4}, [0.2, 0.85])):
                before = list(truth)
                yard, log = await ride(station.replace("stop 5", "stop 5" + rule), starts, truth, speeds, 300, crash=0.1)
                assert not yard.problem and min(a - b for a, b in zip(truth, before)) > 4, (rule, speeds, truth, yard.problem)
    # the camera misses one point, but its colour shows the train at the one after that: both stop before they can meet
    for k in (0, 1):
        for n in range(4):
            for speeds in ([0.3, 0.12], [0.12, 0.3], [0.2, 0.2]):
                yard, log = await ride(station, {0: 4, 1: 2}, [0.9, 0.4], speeds, 300, crash=0.05, blind=lambda t, train, point: t > 60 and (train, point) == (k, n))
                assert "in time" in yard.problem and not any(t.speed for t in yard.trains), (k, n, speeds, yard.problem)
    # signals with two trains on one track: they stay apart, and both drive on afterwards
    for signal in (" stop 0", " stop 3", " stop 2 go 3", " go 0"):
        for speeds in ([0.3, 0.12], [0.12, 0.3]):
            yard, log = await ride(station, {0: 4, 1: 2}, truth := [0.9, 0.4], speeds, 300, crash=0.1, signals=during(signal, 60, 130))
            assert not yard.problem and min(truth) > 4, (signal, speeds, truth, yard.problem)
    # each its own track: train 2 crosses only after train 1 has, one for one
    crossed = "tracks 2\npoint at 0.2\npoint at 0.7\npoint on 2 at 0.5 wait 2"
    yard, log = await ride(crossed, {0: 0, 1: 0}, truth := [0.0, 0.0], [0.1, 0.4], 300, named=False)
    assert not yard.problem and abs(truth[0] - truth[1]) < 1.6 and truth[0] > 5, (truth, yard.problem)
    # a train that a signal holds does not wait for the other one, so the other one does not cross before it
    yard, log = await ride(crossed, {0: 0, 1: 0}, truth := [0.0, 0.0], [0.1, 0.4], 300, named=False, signals=during(" stop 1", 60, 200))
    assert not yard.problem and abs(truth[0] - truth[1]) < 1.6 and truth[0] > 3, (truth, yard.problem)
    yard.watched = 0
    await yard.steer(yard.trains[0], TICK)
    assert "stopped watching" in yard.problem and not yard.trains[0].trip


class Quick(asyncio.SelectorEventLoop):
    """A clock that jumps to the next thing to do, so that minutes of driving take a moment."""
    now = 0.0

    def time(self):
        return self.now

    def _run_once(self):
        if not self._ready and self._scheduled:
            self.now = max(self.now, self._scheduled[0]._when)
        super()._run_once()


async def check_faults():
    """Pretend hubs that fail: whatever happens, nothing keeps driving."""
    class Hub:
        def __init__(self, fails=lambda data: False):
            self.power, self.fails, self.is_there = 0, fails, True

        async def write_gatt_char(self, _, data):
            if self.fails(data):
                raise OSError("Bluetooth")
            if data[2] == 0x81:
                self.power = 0 if data[-1] == BRAKE else data[-1]

        async def disconnect(self):
            self.is_there = False

    def yard_of(*hubs, places=(0.0, 0.5)):
        yard = Yard()
        yard.watched = math.inf
        for k, hub in enumerate(hubs):
            train = yard.trains[k] = Train(hub)
            train.port, train.place, train.moved_at = 0, places[k], asyncio.get_running_loop().time()
            train.settings = parse_settings("# lap at 40 took 12.5")
        return yard, [asyncio.create_task(yard.drive_loop(train)) for train in yard.trains if train]

    # one failed write of any kind: that train brakes and leaves, and the other one stops
    broken = []
    a, b = Hub(lambda data: broken and broken.pop()), Hub()
    yard, _ = yard_of(a, b)
    await yard.command("1 40")
    await yard.command("2 40")
    await asyncio.sleep(5)
    assert a.power == b.power == 40
    broken.append(1)
    await yard.command("1 60")
    await asyncio.sleep(5)
    assert not a.power and not b.power and not a.is_there and yard.trains[0] is None and "lost its connection" in yard.problem, (a.power, b.power, yard.problem)

    # a brake that fails once is sent again; one that keeps failing is told, not hidden behind another reason
    for times, told in ((1, "why"), (99, "did not answer the brake")):
        fails = [1] * times
        a = Hub(lambda data: data[-1] == BRAKE and fails and fails.pop())
        yard, jobs = yard_of(a)
        a.power = yard.trains[0].speed = 50
        await yard.give_up("why")
        assert told in yard.problem and (times > 1 or not a.power), (times, yard.problem, a.power)
        jobs[0].cancel()

    # one loop: a train that rolls out after its program does not run into the one that stands there
    for speed in (60, 80, 100, -80):
        for gap in (0.1, 0.3):
            a, b = Hub(), Hub()
            yard, jobs = yard_of(a, b, places=(0.0, 0.5))
            yard.gap, one = gap, yard.trains[0]
            one.on_track = yard.trains[1].on_track = True
            one.set_speed(speed)
            one.glide(0)
            await asyncio.sleep(20)
            assert not one.speed and abs(one.place) < 0.45, (speed, gap, one.place)
            for job in jobs:
                job.cancel()

    # while the camera looks for the track, the train stops when nobody watches any more; a lap test needs no camera
    for word, drives in ((" watched", False), ("", True)):
        a = Hub()
        yard, jobs = yard_of(a)
        yard.watched = 0
        await yard.command("1 40" + word)
        for _ in range(8):
            await yard.command("watch 7")
            await asyncio.sleep(1)
        assert a.power == 40
        await asyncio.sleep(5)
        assert bool(a.power) == drives == (not yard.problem), (word, a.power, yard.problem)
        jobs[0].cancel()

    # two pages with a camera: a signal that only one of them sees counts, until that page is gone
    yard = Yard()
    await yard.command("watch 1 stop 0 go 2")
    await yard.command("watch 2 stop 3")
    assert (yard.halts, yard.greens) == ({0, 3}, {2})
    await asyncio.sleep(2)
    await yard.command("watch 2")
    assert yard.halts == {0}
    await asyncio.sleep(2)
    await yard.command("watch 2")
    assert not yard.halts and not yard.greens

    # one Stop while the other train is already slowing down: both slow down, the second Stop brakes
    a, b = Hub(), Hub()
    yard, jobs = yard_of(a, b)
    await yard.command("1 80")
    await yard.command("2 80")
    await asyncio.sleep(9)
    yard.trains[0].glide(0)
    await yard.command("s")
    assert yard.trains[1].speed == 80 and yard.trains[1].goal == 0
    await yard.command("s")
    assert not yard.trains[1].speed and not b.power

    # Automatic with two trains on one track: a command for one of them stops both, and one that is lost at the start is told
    global AUTO
    real, AUTO = AUTO, type("Text", (), {"exists": lambda: True, "read_text": lambda: "point at 0.1\npoint at 0.4\npoint at 0.7"})
    try:
        for command in ("1 s", "1 40"):
            await yard.command("auto 1@1 2@2")
            yard.watched = math.inf
            await asyncio.sleep(3)
            await yard.command(command)
            assert not yard.trains[1].trip and not yard.trains[1].speed, command
        stop_all = yard.stop_all

        async def lose():
            await stop_all()
            yard.trains[1] = None
        yard.stop_all = lose
        try:
            await yard.command("auto 1@1 2@2")
            raise AssertionError("a lost train must be told")
        except ValueError as error:
            assert "Train 2 is not connected" in str(error) and not yard.trains[0].trip
    finally:
        AUTO = real


def check():
    assert power_message(0, 50).hex() == "0800810011510032"
    assert power_message(1, -100).hex() == "080081011151009c"
    assert power_message(0, BRAKE).hex() == "080081001151007f"
    assert message(0x01, 0x06, 0x05).hex() == "0500010605"
    assert parse_program("# hi\nrun -40 for 1.5\nlight blink\nsound big bell\nSTOP for 2 # wait\nrepeat 3") == (
        [("run", -40, 1.5, "on", None), ("stop", 0, 2, "blink", "big bell")], 3
    )
    assert parse_program("stop for 1\nrepeat forever")[1] == math.inf
    assert parse_program("") == ([], 1)
    for bad in ("run 127 for 1", "run 40 for 0", "run 40 for nan", "run 40 for 1e-300", "run 40", "light red", "repeat 0", "repeat 2\nstop for 1"):
        try:
            parse_program(bad)
        except ValueError:
            continue
        raise AssertionError(f"{bad!r} must be rejected")

    run = Run(*parse_program("accelerate to 50 over 5\nrun 50 for 2\ndecelerate to 0 over 1\nrepeat 2"))
    assert run.advance(2.5) and run.power() == 25
    assert run.advance(3) and (run.index, run.power()) == (1, 50)
    assert run.advance(2) and (run.index, run.power()) == (2, 25)
    assert run.advance(1) and (run.round, run.index, run.power()) == (2, 0, 5)
    assert not run.advance(8)

    run = Run(*parse_program("run 40 for 5\nrun -20 for 5\nstop for 0.5\nrepeat 2"))  # these change speed by themselves
    assert run.advance(1) and run.power() == 20
    assert run.advance(3) and run.power() == 40
    assert run.advance(2) and run.power() == 20
    assert run.advance(2.5) and run.power() == -20
    assert run.advance(1.75) and run.power() == -10  # no time for the whole change at the usual pace
    assert run.advance(1.25) and (run.round, run.power()) == (2, 20)

    one = parse_settings("# lap at 40 took 12.5")
    assert (one["drag"], one["length"]) == (0, 500)
    two = parse_settings("# lap at 40 took 15\n# lap at 60 took 9")
    assert round(two["drag"], 6) == 10 and round(two["length"], 6) == 450
    for bad in ("lap at 40 took 0", "lap at 0 took 5", "lap at 40 took -3", "lap at 40 took nan", "lap at 40 took 9\n# lap length 0", "starts inf"):
        try:
            parse_settings(f"# {bad}")
        except ValueError:
            continue
        raise AssertionError(f"{bad!r} must be rejected")
    three = Train(None)  # the real train is not a straight line
    three.settings = parse_settings("# lap at 60 took 5\n# lap at 20 took 25\n# lap at 40 took 8")
    assert [round(1 / three.rate(p), 6) for p in (20, 40, 60, -40)] == [25, 8, 5, -8]
    assert 0.04 < three.rate(30) < 0.125 < 0.2 < three.rate(80) and three.rate(0) == 0 < three.rate(20) / 9 < three.rate(16)
    assert len(parse_settings("# lap at 20 took 9\n# lap at 40 took 9\n# lap at 60 took 5")["curve"]) == 3  # the lap at 40 cannot be right
    corrected = parse_settings("# lap at 40 took 10\n# lap length 380\n# starts 0.4\n# gap 0.25")
    assert corrected == {"drag": 0, "length": 380, "start": 0.4, "gap": 0.25, "curve": [(0, 0), (40, 40 / 380)]}

    async def trains():
        a, b = Train(None), Train(None)
        a.on_message(None, bytearray.fromhex("0f0004320117000000001000000010"))  # hub's own LED, not a motor
        assert not a.motor_found.is_set()
        a.on_message(None, bytearray.fromhex("0f0004010102000000001000000010"))
        assert a.motor_found.is_set() and a.port == 1
        a.settings = b.settings = one
        a.on_track = b.on_track = True
        a.place, b.place, b.speed = 0.0, 0.5, 30
        assert keep_apart(a, b, 60, 0.3) == 60  # far enough
        b.place = 5.35
        assert keep_apart(a, b, 60, 0.3) == 30  # close: match the train in front
        b.place = 0.2
        assert keep_apart(a, b, 60, 0.3) == 0 and a.waiting
        b.place = 0.35
        assert keep_apart(a, b, 60, 0.3) == 0 and a.waiting  # does not flutter around the limit
        b.place = 0.45
        assert keep_apart(a, b, 60, 0.3) == 60 and not a.waiting
        b.place = 0.8
        assert keep_apart(a, b, -60, 0.3) == 0  # backing into the train behind
        sent = []
        e = Train(None)
        e.port, e.speed, e.moved_at = 0, 30, 0

        async def note(data):
            sent.append(data[-1])
        e.send = note
        e.glide(0, HALT)
        while e.goal is not None:
            await e.glide_on(0.1)
        assert sent == [26, 22, 18, 14, 10, 6, 2, BRAKE] and not e.hold and not e.speed
        c = Train(None)
        c.settings = one
        spots = parse_track("station at 0.5 stop 3 sound whistle say Mind the gap\ncrossing at 0.2 speed 30 sound bell # road").spots[0]
        log = []
        for _ in range(215):
            power, sound = c.follow(40, 0.1, spots)
            c.place += c.rate(power) * 0.1
            log.append((round(c.place, 3), power, sound))
        assert [x[2] for x in log if x[2]] == ["bell", "whistle", "bell"]
        assert all(x[1] == 30 for x in log if 0.16 < x[0] < 0.24)
        stopped = [x for x in log if x[1] == 0]
        assert 29 <= len(stopped) <= 32 and all(x[0] == 0.5 for x in stopped)
        assert max(abs(p[1] - q[1]) for p, q in zip(log, log[1:]) if q[1]) <= 5 and log[-1][0] > 1
        assert not c.held or c.limit < 40
        d = Train(None)
        d.settings, d.place, d.seen = one, 0.5, 0.5
        assert d.follow(40, 0.1, spots)[0] == 40  # starting at a house does not stop there again
        for bad in ("station at 1 stop 3 sound off", "station at 0.5 speed 3 sound off", "crossing at 0.5 speed 0 sound off", "clear 0.5", "cross at 0.2", "cross at 0.2 and 1", "tracks 3"):
            try:
                parse_track(bad)
            except ValueError:
                continue
            raise AssertionError(f"{bad!r} must be rejected")
        b.on_track = False
        assert keep_apart(a, b, -60, 0.3) == -60

        learner = Train(None)  # thinks a lap takes 12.5 s, but it takes 10
        learner.settings, learner.speed = parse_settings("# lap at 40 took 12.5"), 40
        learner.moved_at = asyncio.get_running_loop().time() - 20
        learner.here()
        assert learner.place == 2 and abs(1 / learner.rate(40) - 10) < 0.1

        await check_auto()
        early = Train(None)
        early.settings = {"curve": [(10.0, 0.0), (50, 0.1)], "loss": -0.02}
        early.set_speed(4)  # too little power to move, so only the head start counts, and forwards
        early.move(0.1)
        assert abs(early.place - 0.02) < 1e-9
        late = Train(None)  # measured speeds, but it loses 0.04 laps at each start
        late.settings = parse_settings("# lap at 20 took 20\n# lap at 40 took 10\n# lap at 60 took 6")
        for lesson in range(2):
            late.set_speed(40)
            late.move(10.4)
            assert abs(late.place - (1.04 if not lesson else 2)) < 1e-6
            late.set_speed(0)
            late.moved_at = asyncio.get_running_loop().time()
            late.here()
            assert abs(late.settings["loss"] - 0.04) < 1e-6 and late.tuned == 1

        two = "tracks crossed\nclear 0.1\ncross at 0.6 and 0.4\ncross at 0.9 and 0.1\nstation on 2 at 0.7 stop 2 sound off"
        assert [len(b) for b in parse_track(two).blocks] == [1, 1] and not parse_track(two.replace("crossed", "2")).blocks
        assert [len(b) for b in parse_track(two.replace("0.1\ncross", "0.16\ncross", 1)).blocks] == [2]
        assert [len(x) for x in parse_track(two).spots] == [0, 1] and parse_track(two.replace("crossed", "1")).shared
        # two trains at many speeds, forward and backward: never both at one crossing, and neither waits for ever
        for clear in ("clear 0.1", "clear 0.16"):
            for speeds in ((40, 40), (40, 55), (60, 25), (-40, 40), (-35, -60), (80, 30)):
                yard = Yard()
                yard.track, yard.trains = parse_track(two.replace("clear 0.1", clear)), [Train(None), Train(None)]
                for t, place in zip(yard.trains, (0.3, 0.7)):
                    t.settings, t.on_track, t.place, t.seen = one, True, place, place
                waited = 0
                for t in yard.trains:
                    yard.room(t, 0)
                for _ in range(3000):
                    for k, t in enumerate(yard.trains):
                        t.place += t.rate(t.speed) * TICK
                        t.speed, _ = t.follow(speeds[k], TICK, yard.track.spots[k], yard.room(t, speeds[k]))
                        waited += t.held and not t.speed and t.dwell <= 0
                    for block in yard.track.blocks:
                        used = [any(near(t.place, c[k]) < yard.track.clear - 1e-3 for c in block) for k, t in enumerate(yard.trains)]
                        assert not all(used), (clear, speeds, [t.place for t in yard.trains])
                assert waited and all(abs(t.place) > 8 for t in yard.trains), (clear, speeds, waited, [t.place for t in yard.trains])

    asyncio.run(trains())
    with asyncio.Runner(loop_factory=Quick) as quick:
        quick.run(check_faults())
    print("Self-check passed")


if __name__ == "__main__":
    try:
        if "--check" in sys.argv:
            check()
        else:
            asyncio.run(main())
    except KeyboardInterrupt:
        pass
