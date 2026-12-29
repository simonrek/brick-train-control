const $ = id => document.getElementById(id);
// Safari drops a click when the text of the button is replaced between press and release, even by the same text.
const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
/* English is the text in the code. words.js holds the other languages: T finds the translation, and {} in it stands for a value. */
const LANGUAGES = ["en", ...Object.keys(WORDS)];
/* Your choices are kept in this browser, which has them at once, and in settings.json, so another browser gets the same. */
const CHOICES = ["lang", "mode", "view", "xmas", "snow", "song", "volume", "cheer", "hints", "text", "colors"];
let synced = false;
async function keep(name, value) {
  try { if (localStorage.getItem(name) === value) return; localStorage.setItem(name, value); } catch {}
  if (synced) await post("/settings", JSON.stringify({ [name]: value })).catch(() => {});
}
/* settings.json counts. When it says something else than this browser, the page loads again with it. */
function takeChoices(stored) {
  const mine = {};
  let other = false;
  synced = true;
  try {
    for (const name of CHOICES) {
      const had = localStorage.getItem(name);
      if (!(name in stored)) { if (had != null) mine[name] = had; }
      else if (had !== stored[name]) { localStorage.setItem(name, stored[name]); other ||= localStorage.getItem(name) === stored[name]; }  // only when it was really kept, or the page would load for ever
    }
  } catch {}
  if (other) location.reload();
  else if (Object.keys(mine).length) post("/settings", JSON.stringify(mine)).catch(() => {});
}
/* These choices need the page drawn anew. The menu they are in opens again. */
async function chooseAnew(name, value) {
  await keep(name, value);
  try { sessionStorage.menu = "open"; } catch {}
  location.reload();
}
let lang;
try { lang = localStorage.lang; } catch {}
if (!LANGUAGES.includes(lang)) lang = LANGUAGES.find(l => navigator.language.startsWith(l)) ?? "en";
const words = WORDS[lang] ?? {}, comma = (1.1).toLocaleString(lang)[1], plural = new Intl.PluralRules(lang);
const T = (key, ...values) => {
  const text = typeof key === "string" ? key : key.join("{}"), known = words[text] ?? text;  // T("Stop") or T`Train ${1}`
  if (known === text && lang !== "en" && !(text in words)) console.warn("Not translated:", text);
  let n = 0;
  return (known.other ? known[plural.select(+values[0])] ?? known.other : known).replace(/\{(\d?)\}/g, (_, k) => {
    const value = String(values[k ? k - 1 : n++]);
    return /^\d+\.\d+$/.test(value) ? value.replace(".", comma) : value;
  });
};
const proper = name => name[0].toUpperCase() + name.slice(1);
const soundName = name => words[proper(name)] ?? proper(name), lampName = light => ({ on: T("On"), dim: T("Dim"), blink: T("Blink"), off: T("Off") })[light];
/* What train.py says comes as a whole sentence, so the values in it have to be found first. */
const heardFrom = text => {
  if (!text || lang === "en" || text in words) return words[text] ?? text;
  for (const key of Object.keys(words).filter(k => k.length > 20 && k.includes("{}"))) {
    const found = text.match(new RegExp(`^${key.split("{}").map(part => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)")}$`));
    if (found) return T(key, ...found.slice(1).map(part => words[part] ?? part));
  }
  return text;
};
const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
if (lang !== "en") {
  document.documentElement.lang = lang;
  document.title = T(document.title);
  while (texts.nextNode()) { const node = texts.currentNode, text = node.data.trim(); if (/[a-z]{2}/i.test(text) && node.parentNode.tagName !== "SCRIPT") node.data = node.data.replace(text, () => T(text)); }
  for (const name of ["aria-label", "data-tip"]) for (const el of document.querySelectorAll(`[${name}]`)) if (el.getAttribute(name)) el.setAttribute(name, T(el.getAttribute(name)));
}
{
  const next = LANGUAGES[(LANGUAGES.indexOf(lang) + 1) % LANGUAGES.length], name = new Intl.DisplayNames([next], { type: "language" }).of(next);
  $("lang").textContent = proper(name);
  $("lang").lang = next;
  $("lang").onclick = () => chooseAnew("lang", next);
}

/* Explanations: anything with data-tip shows it under the mouse, on keyboard focus, and a "?" also on a click. */
const tip = $("tip");
let tipped = null, tipTimer;
try { $("hints").checked = localStorage.hints !== "no"; } catch { $("hints").checked = true; }
$("colors").checked = distinct;
$("colors").onchange = () => chooseAnew("colors", $("colors").checked ? "clear" : "usual");
$("text").querySelectorAll("button").forEach(b => { b.setAttribute("aria-pressed", +b.dataset.big === big); b.onclick = () => chooseAnew("text", b.dataset.text); });
$("hints").onchange = () => keep("hints", $("hints").checked ? "yes" : "no");
function hideTip() { clearTimeout(tipTimer); tipped?.removeAttribute("aria-describedby"); tipped = null; tip.hidden = true; }
function showTip(el, wait = 0) {
  if (el === tipped) return;
  hideTip();
  if (!el?.dataset.tip || !$("hints").checked && !el.matches(".q")) return;
  tipped = el;
  tipTimer = setTimeout(() => {
    (el.closest("[popover], dialog") ?? document.body).append(tip);  // an open menu lies above everything else
    tip.textContent = el.dataset.tip; tip.hidden = false;
    el.setAttribute("aria-describedby", "tip");
    const box = el.getBoundingClientRect(), below = box.bottom / big + 8;
    tip.style.left = `${Math.max(8, Math.min(innerWidth / big - tip.offsetWidth - 8, (box.left + box.width / 2) / big - tip.offsetWidth / 2))}px`;
    tip.style.top = `${below + tip.offsetHeight > innerHeight / big - 8 ? Math.max(8, box.top / big - tip.offsetHeight - 8) : below}px`;
  }, wait);
}
const tipOf = event => event.target.closest?.("[data-tip]");
document.addEventListener("pointerover", event => { if (event.pointerType !== "touch") showTip(tipOf(event), 350); });
document.addEventListener("focusin", event => { if (event.target.matches(":focus-visible")) showTip(tipOf(event)); });
document.addEventListener("focusout", hideTip);
document.addEventListener("click", event => { const el = tipOf(event); hideTip(); if (el?.matches(".q")) showTip(el); });
document.addEventListener("keydown", event => { if (event.key === "Escape") hideTip(); });
document.addEventListener("scroll", hideTip, true);

const hills = $("hills");
let GROUND = 242, UP = 1.98, DOWN = 1.1, HEIGHT = 370;
const STRIP = 66, PAD = 56, LIMIT = 80;
const LIGHTS = ["on", "dim", "blink", "off"], COLORS = ["var(--red)", "var(--blue)"];
// A step is {kind: "ramp" | "run" | "stop", speed: -100..100, seconds, light}. A run or stop first changes to its speed by itself, at PACE a second.
// A ramp takes its whole time for the change: a speed up or a slow down, whichever it turns out to be.
// These belong to the train being edited; use() swaps in the other train's.
let cur = 0, steps, repeat, open, laps, lapLength, history, saved, lastEdit, start, gap, loss, load, kept, byTime;
const P = [0, 1].map(k => ({ steps: [], repeat: 1, open: 0, laps: [], lapLength: null, history: [], saved: null, lastEdit: 0, start: k / 2, gap: .3, loss: 0, load: "empty", kept: {}, byTime: false }));
({ steps, repeat, open, laps, lapLength, history, saved, lastEdit, start, gap, loss, load, kept, byTime } = P[0]);
function use(k) {
  P[cur] = { steps, repeat, open, laps, lapLength, history, saved, lastEdit, start, gap, loss, load, kept, byTime };
  cur = k;
  ({ steps, repeat, open, laps, lapLength, history, saved, lastEdit, start, gap, loss, load, kept, byTime } = P[k]);
}
function on(k, work) { const was = cur; use(k); try { return work(); } finally { use(was); } }
let saving = Promise.resolve(), stops = 0, stoppedAt = -1e9, sendError = "", changedWhilePlaying = false;
/* One change after the other. When one fails, the page soon shows what is stored again, and Play works with that. */
function store(work) {
  const mine = saving = saving.catch(() => {}).then(work);
  mine.then(() => { sendError = ""; }, () => {
    sendError = T("Your last change was not saved.");
    setTimeout(() => { if (saving === mine) saving = Promise.resolve(); }, 1500);
  });
}
let all = { running: false, trains: [null, null] }, now = {}, seenAt = 0, drag = null;
const playing = () => all.trains.some(t => t?.step != null || t?.auto);
const automatic = () => document.body.classList.contains("auto");

// program.txt and program2.txt are the shared format: Claude can write them, this page shows and edits them.
const plain = line => line.replace(/(?<=\S.*)#.*/, "").replace(/\s+/g, " ").trim();  // without a remark behind it, as train.py reads it
function parse(text) {
  steps = []; repeat = 1; laps = []; lapLength = null;
  start = cur / 2; gap = .3; loss = 0; load = "empty"; kept = {}; byTime = false;
  let light = "on", sound = "";
  for (const line of text.toLowerCase().split("\n").map(plain)) {
    let m;
    const known = steps.length;
    if (m = line.match(/^\s*(?:ac|de)celerate to (-?\d+) over ([\d.]+)/)) steps.push({ kind: "ramp", speed: +m[1], seconds: +m[2] });
    else if (m = line.match(/^\s*run (-?\d+) for ([\d.]+)/)) steps.push({ kind: "run", speed: +m[1], seconds: +m[2] });
    else if (m = line.match(/^\s*stop for ([\d.]+)/)) steps.push({ kind: "stop", speed: 0, seconds: +m[1] });
    else if (m = line.match(/^\s*light (on|dim|blink|off)/)) light = m[1];
    else if (m = line.match(/^\s*sound (.+?)\s*$/)) sound = m[1];
    else if (m = line.match(/^# starts ([\d.]+)/)) start = +m[1];
    else if (/^# steps by time/.test(line)) byTime = true;
    else if (m = line.match(/^# gap ([\d.]+)/)) gap = +m[1];
    else if (m = line.match(/^# load (\w+)/)) load = m[1];
    else if (m = line.match(/^# kept (\w+) (?:lap at (\d+) took|(lap length)|starting loses) (-?[\d.]+)/)) {
      const one = kept[m[1]] ??= { laps: [], lapLength: null, loss: 0 };
      if (m[2]) { if (+m[4] > 0) one.laps.push({ speed: +m[2], seconds: +m[4] }); } else if (m[3]) one.lapLength = +m[4] || null; else one.loss = +m[4] || 0;
    }
    else if (m = line.match(/^# starting loses (-?[\d.]+)/)) loss = +m[1];
    else if (m = line.match(/^# lap at (\d+) took ([\d.]+)/)) { if (+m[2] > 0) laps.push({ speed: +m[1], seconds: +m[2] }); }
    else if (m = line.match(/^# lap length ([\d.]+)/)) lapLength = +m[1] || null;
    else if (m = line.match(/^\s*repeat (\d+|forever)/)) repeat = m[1] === "forever" ? Infinity : +m[1];
    for (const step of steps.slice(known)) { step.light = light; step.sound = sound; sound = ""; }
  }
  open = Math.min(open, steps.length - 1);
}
const before = i => steps[i - 1]?.speed ?? 0;
const easing = (i, from = before(i)) => steps[i].kind === "ramp" ? steps[i].seconds : Math.min(steps[i].seconds, Math.abs(steps[i].speed - from) / PACE);
const speedIn = (i, t, from = before(i)) => { const ease = easing(i, from); return ease ? from + (steps[i].speed - from) * Math.max(0, Math.min(1, t / ease)) : steps[i].speed; };
const slows = i => Math.abs(steps[i].speed) < Math.abs(before(i));
const lapText = (mark, { laps, lapLength, loss }) => laps.map(l => `${mark} lap at ${l.speed} took ${l.seconds}\n`).join("") + (lapLength ? `${mark} lap length ${lapLength}\n` : "") + (loss ? `${mark} starting loses ${loss}\n` : "");
const stepsText = ({ steps, repeat }) => steps.map((s, i) => (s.light !== (steps[i - 1]?.light ?? "on") ? `light ${s.light}\n` : "") + (s.sound ? `sound ${s.sound}\n` : "") + (s.kind === "stop" ? `stop for ${s.seconds}` : s.kind === "run" ? `run ${s.speed} for ${s.seconds}`
  : `${Math.abs(s.speed) < Math.abs(steps[i - 1]?.speed ?? 0) ? "decelerate" : "accelerate"} to ${s.speed} over ${s.seconds}`)).join("\n") + `\nrepeat ${repeat === Infinity ? "forever" : repeat}\n`;
const toText = () => stepsText({ steps, repeat })
  + lapText("#", { laps, lapLength, loss }) + (byTime ? "# steps by time\n" : "") + (load !== "empty" ? `# load ${load}\n` : "") + Object.entries(kept).map(([name, one]) => lapText(`# kept ${name}`, one)).join("") + (cur ? `# starts ${start}\n# gap ${gap}\n` : "");

function title(i) {
  const s = steps[i], way = s.speed < 0 ? ` ${T("backward")}` : "";
  if (s.kind === "stop") return T("Stop");
  if (s.kind === "run" && s.speed !== before(i)) return T`Go at ${Math.abs(s.speed)}${way}`;
  if (s.speed === before(i)) return s.speed ? T`Keep going at ${Math.abs(s.speed)}${way}` : T("Stand still");
  if (s.speed * before(i) < 0) return T`Reverse from ${Math.abs(before(i))} to ${Math.abs(s.speed)}${way}`;
  return slows(i) ? T`Slow down from ${Math.abs(before(i))} to ${Math.abs(s.speed)}${way}` : T`Speed up from ${Math.abs(before(i))} to ${Math.abs(s.speed)}${way}`;
}

async function post(path, body) {
  const r = await fetch(path, { method: "POST", headers: { "X-Train": "1" }, body, signal: AbortSignal.timeout(3000) });
  if (!r.ok) throw new Error(r.status);
}
function save(undoing) {
  if (toText() === saved) return;
  if (!undoing && saved !== null) history.push(saved);
  canUndo();
  lastEdit = Date.now();
  changedWhilePlaying = playing();
  const text = saved = toText(), path = `/program/${cur + 1}`;
  store(() => post(path, text));
}

const link = () => steps.forEach((s, i) => { s.light ??= steps[i - 1]?.light ?? "on"; });
const snap = value => Math.abs(value) < 10 ? 0 : Math.round(value / 5) * 5;  // the train does not move below about 10
function setSpeed(i, value) {
  if (steps[i].kind === "stop") return;
  // a drive right after a speed up or slow down to the same speed belongs to it: they change together
  const pair = k => steps[k]?.kind === "ramp" && steps[k + 1]?.kind === "run" && steps[k].speed === steps[k + 1].speed;
  const both = pair(i - 1) ? [i - 1, i] : pair(i) ? [i, i + 1] : [i];
  for (const k of both) steps[k].speed = Math.max(-100, Math.min(100, Math.round(value)));
}
const setSeconds = (i, value) => { steps[i].seconds = Math.max(.5, Math.min(3600, Math.round(value * 2) / 2)); };

/* Where the train is on the circle. The train cannot tell, so this adds up speed over time from the timed laps: laps per second at a power
   lies on straight lines between the laps, and on past the fastest one. "drag" is the power at which the train only just stands still.
   Same sums as parse_settings() and rate() in train.py. */
function calibration() {
  const curve = [];
  for (const l of newestLaps().sort((a, b) => a.speed - b.speed)) if (!curve.length || 1 / l.seconds > curve.at(-1)[1]) curve.push([l.speed, 1 / l.seconds]);
  if (!curve.length) return null;
  let drag = 0;
  if (curve.length > 1) { const [[p, a], [q, b]] = curve; drag = Math.max(0, Math.min(p - a * (q - p) / (b - a), p - 5)); }
  const fitted = curve.reduce((sum, [p, rate]) => sum + (p - drag) / rate, 0) / curve.length, length = lapLength ?? fitted;
  const points = [[drag, 0], ...curve.map(([p, rate]) => [p, rate * fitted / length])];
  const rate = power => {
    const v = Math.abs(power);
    if (v <= drag) return 0;
    const found = points.findIndex(([p]) => v <= p), i = found < 0 ? points.length - 1 : found, [p, a] = points[i - 1], [q, b] = points[i];
    return a + (b - a) * (v - p) / (q - p);
  };
  return { drag, length, rate };
}
/* The first round as it will really go, with its stops. The program's own clock stands still at a house, so times in the program and times after Play differ. */
const courses = [];
const plan = () => {
  courses[cur] = simulate(36000, 1);
  return courses[cur];
};
function realTime(t) {
  const c = courses[cur]?.clock;
  if (!c) return t;
  if (t >= c.at(-1)) return (c.length - 1) / 10 + t - c.at(-1);
  let low = 0, high = c.length - 1;
  while (low < high) { const mid = (low + high) >> 1; if (c[mid] < t - 1e-6) low = mid + 1; else high = mid; }
  return low ? (low - (c[low] - t) / (c[low] - c[low - 1] || 1)) / 10 : 0;
}
function programTime(t) {
  const c = courses[cur]?.clock, i = Math.floor(t * 10);
  return !c ? t : i >= c.length - 1 ? c.at(-1) + t - (c.length - 1) / 10 : i < 0 ? t : c[i] + (c[i + 1] - c[i]) * (t * 10 - i);
}
const across = t => left() + realTime(t) * scale;
const speedAfter = t => { const p = courses[cur]?.powers, i = Math.floor(t * 10); return !p ? null : p[Math.min(p.length - 1, i)] + ((p[i + 1] ?? 0) - (p[i] ?? 0)) * (t * 10 - i); };
const lapsDriven = c => c.place.map((at, j) => ({ t: j / 10, at: at - home() }));
function flags(path) {
  const found = [];
  for (let k = 1; k < path.length; k++) {
    const a = path[k - 1].at, b = path[k].at;
    const n = b > a ? Math.floor(b + 1e-9) : Math.ceil(b - 1e-9);
    if (n !== 0 && (b > a ? a < n - 1e-9 : b < a && a > n + 1e-9)) found.push({ n, t: path[k].t });
  }
  return found;
}

/* The drive of the train being edited, ten times a second, with its stops and crossings. While a place slows or stops the train,
   "clock" (time in the program) slows by the same share, so every step still starts at the same place on the loop. Same sums as follow() in train.py. */
const PACE = 20, ZONE = .05, SLOWEST = 25;  // below that a train may stall
const ahead = (place, at, way) => { const d = (((at - place) * way) % 1 + 1) % 1; return d > 1e-5 ? d : 1; };
function simulate(most, rounds = repeat, c = calibration()) {
  const total = startOf(steps.length);
  if (!c || !total) return null;
  const clock = [], place = [], powers = [], stops = [], crawl = Math.max(SLOWEST, c.drag + 5), begins = steps.map((_, i) => startOf(i));
  let t = 0, i = 0, round = 0, at = home(), from = at, dwell = 0, limit = 0, held = false, share = 1, owed = 0, moving = false;
  const mine = track.filter(p => meets(p, cur)).map(p => ({ ...p, at: atOf(p, cur) }));
  let left = null;  // the house it stopped at last
  for (let j = 0; j <= most; j++) {
    clock.push(round * total + t); place.push(at);
    if (share) {
      t += .1 * share;
      if (t >= total - 1e-6) { t -= total; i = 0; if (++round >= rounds) { clock.push(round * total); place.push(at); powers.push(0, 0); break; } }
      while (i < steps.length - 1 && t >= begins[i] + steps[i].seconds - 1e-9) i++;
    }
    const want = speedIn(i, t - begins[i], i ? before(i) : round ? steps.at(-1).speed : 0);
    const way = Math.sign(want), was = held, moved = (at - from) * way, old = from;
    let power = want;
    from = at; held = false; share = 1;
    if (left && nearby(at, left.at) > 2 * ZONE) left = null;  // the only house stops it in the next lap too
    if (Math.abs(want) >= .5) {
      if (dwell > 0) { dwell -= .1; held = true; share = limit = power = 0; }
      else {
        let cap = Math.abs(want);
        for (const p of mine) {
          if (p.kind === "cross" || p.kind === "signal") {
            if (ahead(old, p.at, way) <= moved) stops.push({ p, time: j / 10 });
            continue;
          }
          if (p.kind === "station" && !(left === p && nearby(at, p.at) <= 2 * ZONE)) {
            const d = ahead(old, p.at, way);
            if (d <= moved) { at = from = old + way * d; dwell = p.value; held = true; cap = 0; left = p; stops.push({ p, time: j / 10 }); break; }
          }
          if (p.kind === "station" && left === p && nearby(at, p.at) <= 2 * ZONE) continue;  // just leaving it
          else if (p.kind === "station") cap = Math.min(cap, Math.max(crawl, c.drag + Math.sqrt(2 * PACE * c.length * ahead(at, p.at, way))));
          else {
            if (ahead(old, p.at, way) <= moved) stops.push({ p, time: j / 10 });
            const go = ahead(at, p.at + ZONE * way, way) <= 2 * ZONE ? 0 : ahead(at, p.at - ZONE * way, way) * c.length;
            cap = Math.min(cap, c.drag + Math.sqrt((Math.max(crawl, p.value) - c.drag) ** 2 + 2 * PACE * go));
          }
        }
        limit = was && cap ? Math.min(limit + PACE * .1, cap) : cap;
        held = held || limit < Math.abs(want);
        power = way * limit;
        if (held) share = !cap ? 0 : c.rate(want) ? c.rate(limit) / c.rate(want) : 1;
      }
    }
    powers.push(power);
    // a real train gets going later than its motor is told to
    if (Math.round(power) && !moving) owed = loss;
    moving = !!Math.round(power);
    const gone = c.rate(power) * .1, lost = Math.min(owed, gone);
    owed -= lost;
    at += Math.sign(power) * (gone - lost);
  }
  return { clock, place, powers, stops };
}
/* How many laps a round is, once it is going: the second one, because the first starts from standstill. */
function roundLaps() {
  const total = startOf(steps.length), run = simulate(36000, 2);
  if (!run || run.clock.at(-1) < 2 * total - 1e-6) return 0;  // no lap time, or longer than an hour
  const j = run.clock.findIndex(t => t >= total - 1e-6), was = run.clock[j - 1], part = (total - was) / (run.clock[j] - was || 1);
  return Math.abs(run.place.at(-1) - run.place[j - 1] - (run.place[j] - run.place[j - 1]) * part);
}
const isWhole = d => d > .5 && nearby(d, 0) < .01;
/* Stretches the driving steps, so that a round is whole laps and every step comes at the same place each time. */
function fitRound() {
  const goal = Math.max(1, Math.round(roundLaps()));
  for (let n = 0; n < 8; n++) {
    const by = goal / roundLaps();
    if (by === Infinity) break;
    for (const s of steps) if (s.kind !== "stop") s.seconds = +Math.max(.5, Math.min(3600, s.seconds * by)).toFixed(3);
  }
}
/* When the trains come too close, in seconds after Play. */
const nearby = (a, b) => Math.abs(wrap(a - b + .5) - .5);
// Crossings whose clear parts touch are used by one train at a time as a whole, like the blocks in train.py.
function blocks() {
  let found = [];
  if (layout === "crossed") for (const p of track.filter(p => p.kind === "cross")) {
    const touching = found.filter(b => b.some(q => [0, 1].some(k => nearby(atOf(p, k), atOf(q, k)) < 2 * clear)));
    found = [...found.filter(b => !touching.includes(b)), [p, ...touching.flat()]];
  }
  return found;
}
function tooClose() {
  const course = [0, 1].map(k => on(k, () => simulate(6000)));
  if (!course[0] || !course[1]) return null;
  const place = (c, j) => c.place[Math.min(j, c.place.length - 1)], groups = blocks();
  const smallest = P[1].gap, end = Math.max(...course.map(c => c.place.length)) - 1, spans = [];
  let inside = false;
  for (let j = 0; j <= end; j++) {
    const at = course.map(c => place(c, j)), when = j / 10;
    const close = layout === "1" ? nearby(at[1], at[0]) < smallest - 1e-6 : groups.some(b => [0, 1].every(k => b.some(p => nearby(at[k], atOf(p, k)) < clear)));
    if (close && !inside) spans.push([when, when, j]);
    if (close) spans.at(-1)[1] = when;
    inside = close;
  }
  return spans;
}
const clockText = s => s < 60 ? T`${s.toFixed(0)} s` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function crossedText(spans) {
  const full = [0, 1].find(k => blocks().some(b => Array.from({ length: 100 }, (_, i) => i / 100).every(at => b.some(p => nearby(at, atOf(p, k)) < clear))));
  if (full != null) return T`The clear parts fill the whole loop of train ${full + 1}, so it never lets the other one pass. Make them shorter.`;
  return !spans.length ? T("The trains never meet at a crossing. Before Play, put each train at its own mark.")
    : spans[0][2] === 0 ? T("Both trains start on a crossing. Make its clear part shorter, or move the marks.")
    : T`Both trains come to a crossing at ${clockText(spans[0][2] / 10)}. The second one will wait before it until the track is clear.`;
}
function drawApart() {
  const spans = tooClose(), both = P.every((p, k) => (k === cur ? steps : p.steps).length);
  $("apart").textContent = !both ? T("Give both trains a program to run them together.") : !spans ? T("Collision prevention is off. Give each train a lap time to turn it on.")
    : layout === "2" ? T("Each train has its own loop. Before Play, put each train at its own mark.")
    : layout === "crossed" ? crossedText(spans)
    : !spans.length ? T("The trains stay apart. Before Play, put train 1 at the mark and train 2 ahead of it.")
    : spans[0][2] === 0 ? T("The trains start too close together. Change where train 2 starts.") : T`Too close at ${clockText(spans[0][2] / 10)}. The train behind will wait there until the track is clear.`;
  $("start").closest("fieldset").hidden = $("gap").closest("fieldset").hidden = layout !== "1";
  $("apart").className = both && (!spans || spans.length) ? "warn" : "";
  if (document.activeElement !== $("start")) $("start").value = cur ? start : P[1].start;
  if (document.activeElement !== $("gap")) $("gap").value = cur ? gap : P[1].gap;
  return spans ?? [];
}

/* The program as a landscape: height is speed, left to right is time, and the train rides it. */
let scale = 1;
const left = () => hills.clientWidth < 600 ? PAD : 110;  // room for the waiting train
const y = v => GROUND - v * (v > 0 ? UP : DOWN);  // backward is a tunnel below the ground
// The line over a step: up or down to its speed, then level.
const trail = (i, x) => `L${x + easing(i) * scale} ${y(steps[i].speed)}L${x + steps[i].seconds * scale} ${y(steps[i].speed)}`;
// The whole line: as it will really go when the lap time is known, with a dip at every house and crossing.
function ride(x0) {
  const powers = courses[cur]?.powers;
  if (!powers) return steps.map((_, i) => trail(i, x0 + startOf(i) * scale)).join("");
  const every = Math.max(1, Math.floor(powers.length / 1500));
  return powers.slice(0, -2).map((p, j) => j % every && j < powers.length - 3 ? "" : `L${(x0 + j / 10 * scale).toFixed(1)} ${y(p).toFixed(1)}`).join("") + `L${across(startOf(steps.length))} ${y(steps.at(-1).speed)}`;
}
const speedAt = py => (GROUND - py) / (py < GROUND ? UP : DOWN);
const startOf = i => steps.slice(0, i).reduce((t, s) => t + s.seconds, 0);

function drawHills() {
  const width = hills.clientWidth || 1000, x0 = left();
  HEIGHT = Math.max(180, (hills.clientHeight || 436) - STRIP); GROUND = HEIGHT * .654; UP = (GROUND - 44) / 100; DOWN = (HEIGHT - GROUND - 18) / 100;
  for (const k of [0, 1]) on(k, plan);
  if (!drag) {
    scale = (width - 2 * x0) / Math.max(20, Math.max(...[0, 1].map(k => on(k, () => realTime(startOf(steps.length))))) * 1.12);  // spare room to click after the last step, and never less than 20 seconds
  }
  let line = `M0 ${y(0)}H${x0}`, zones = "", notes = "", handles = !steps.length ? "" : `<g data-first style="cursor:pointer"><circle cx="${x0}" cy="${y(0)}" r="${open === 0 ? 13 : 11}" fill="${open === 0 ? "#ffc629" : "#fff"}" stroke="#14303d" stroke-width="2.5"/><text x="${x0}" y="${y(0) + 4.5}" pointer-events="none" style="font-size:13px;font-weight:700">1</text></g>`;
  steps.forEach((s, i) => {
    const x = across(startOf(i)), end = across(startOf(i + 1));
    zones += `<rect data-zone="${i}" x="${x}" y="0" width="${end - x}" height="${HEIGHT}" fill="#fff" fill-opacity="${i === open ? .38 : 0}"/>`;
    handles += `<g class="handle" data-handle="${i}"><circle cx="${end}" cy="${y(s.speed)}" r="22" fill="transparent"/>
      <circle cx="${end}" cy="${y(s.speed)}" r="${i + 1 === open ? 13 : i + 1 < steps.length ? 11 : 8}" fill="${i + 1 === open ? "#ffc629" : i + 1 < steps.length ? "#fff" : "#14303d"}" stroke="${i + 1 < steps.length ? "#14303d" : "#fff"}" stroke-width="2.5"/>${i + 1 < steps.length ? `<text x="${end}" y="${y(s.speed) + 4.5}" pointer-events="none" style="font-size:13px;font-weight:700">${i + 2}</text>` : ""}</g>`;
    if (s.sound) notes += `<text x="${x}" y="${y(before(i)) + (before(i) < 0 ? 32 : -22)}" class="tag">♪ ${safe(soundName(s.sound))}</text>`;
  });
  line += ride(x0);
  if (steps.length && repeat !== Infinity) line += `L${across(startOf(steps.length)) + Math.abs(steps.at(-1).speed) / PACE * scale} ${y(0)}`;  // after the last step it stops by itself
  line += `V${y(0)}H${width}`;
  const shadow = `M${x0} ${y(0)}` + on(1 - cur, () => ride(x0));
  const danger = drawApart().map(([a, b]) => `<rect x="${x0 + a * scale}" y="34" width="${Math.max(3, (b - a) * scale)}" height="${HEIGHT - 34}" fill="var(--red)" fill-opacity=".28"/>`).join("");
  const every = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800].find(g => g * scale >= 46) ?? 3600;
  const known = steps.length ? calibration() : null, axis = HEIGHT + (known ? 34 : 4);
  let ticks = known ? `<text x="${x0}" y="${HEIGHT + 22}">${T`Laps`}</text>` : "";
  for (let s = 0; x0 + s * scale < width - 12; s += every)
    ticks += `<path d="M${x0 + s * scale} ${axis}v6" stroke="#14303d" stroke-width="2"/><text x="${x0 + s * scale}" y="${axis + 21}">${s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : T`${s} s`}</text>`;
  const limits = [LIMIT, -LIMIT].map(v => `<path d="M0 ${y(v)}H${width}" stroke="var(--red)" stroke-width="2"/>`).join("")
    + `<text x="16" y="${y(LIMIT) - 5}" style="fill:var(--limit);font-weight:700">${LIMIT}</text><text x="${width - 44}" y="${HEIGHT - 10}" style="fill:var(--on-ground)">${T`Backward`}</text>`;
  let marks = "", lastX = x0 + 6, about = "";
  if (known) {
    const run = courses[cur], halts = run.stops.filter(h => h.p.kind === "station").length;
    about = `, ${T`about ${Math.abs(run.place.at(-1) - home()).toFixed(1)} laps`}` + (halts ? `, ${halts > 1 ? T`${halts} house stops` : T("1 house stop")}` : "");
    for (const h of run.stops) marks += `<g pointer-events="none" transform="translate(${x0 + h.time * scale} ${h.p.kind === "station" ? 62 : 60}) scale(.62)">${sign(h.p)}</g>`;
    const seenLaps = realByFlag();
    for (const { n, t } of flags(lapsDriven(run))) {
      // every lap gets a mark; where laps are too close for a number the mark shrinks instead of disappearing
      const x = x0 + t * scale, held = drag?.flag === n, roomy = held || x - lastX >= 27, half = roomy ? 13 : 3, real = seenLaps[n];
      if (real && x - lastX >= 60) marks += `<text x="${x}" y="${HEIGHT - 32}" class="tag" pointer-events="none">${T`${real.toFixed(1)} s`}</text>`;
      if (roomy) lastX = x;
      marks += `<g class="flag" data-flag="${n}" data-t="${t}"><path d="M${x} 34V${HEIGHT}" style="stroke:var(--flag)" stroke-opacity="${held ? 1 : .7}" stroke-width="2" stroke-dasharray="5 5"/>
        <rect x="${x - half - 3}" y="${HEIGHT}" width="${half * 2 + 6}" height="34" fill="transparent"/>
        <rect x="${x - half}" y="${HEIGHT + 4}" width="${half * 2}" height="26" rx="${roomy ? 7 : 3}" fill="${real ? "#7fdc97" : "#ffc629"}" ${held ? 'stroke="#14303d" stroke-width="2"' : ""}/>
        ${roomy ? `<text x="${x}" y="${HEIGHT + 22}" style="font-weight:700">${n}</text>` : ""}
        ${held ? `<text x="${x}" y="26" class="tag">${T`Lap ${n} at ${t.toFixed(1)} s`}</text>` : ""}</g>`;
    }
  }
  $("sum").textContent = steps.length ? T`${+realTime(startOf(steps.length)).toFixed(1)} seconds${about}` : T("No steps yet");
  $("lapinfo").textContent = "";
  hills.setAttribute("viewBox", `0 0 ${width} ${HEIGHT + STRIP}`);
  hills.innerHTML = `${zones}
    <clipPath id="above"><rect width="${width}" height="${GROUND}"/></clipPath><clipPath id="below"><rect y="${GROUND}" width="${width}" height="${HEIGHT - GROUND}"/></clipPath>
    <g pointer-events="none"><path d="M0 ${GROUND}H${width}V${HEIGHT}H0Z" style="fill:var(--grass)"/><path d="${line}Z" style="fill:var(--grass)" clip-path="url(#above)"/>
      <path d="${line}Z" style="fill:var(--tunnel)" clip-path="url(#below)"/></g>
    <path d="M0 ${y(0)}H${width}" stroke="#14303d" stroke-opacity=".35" stroke-width="2" stroke-dasharray="2 7" pointer-events="none"/>
    <g pointer-events="none">${danger}${limits}${ticks}<path d="${shadow}" fill="none" stroke="#fff" stroke-width="5"/><path d="${shadow}" fill="none" stroke="${COLORS[1 - cur]}" stroke-width="3"/></g>
    <g fill="none" stroke-linejoin="round" pointer-events="none"><path d="${line}" stroke="#7a5230" stroke-width="12" stroke-dasharray="4 7"/>
      <path d="${line}" stroke="#14303d" stroke-width="4"/></g>
    ${train(1 - cur, "loco")}${train(cur, "loco")}
    ${marks}<g pointer-events="none">${notes}</g>${handles}<g id="ghost" pointer-events="none"></g>`;
  placeTrain();
}



const sign = p => p.kind === "cross"
  ? '<rect x="-21" y="-21" width="42" height="42" rx="5" fill="#8b979c" stroke="#14303d" stroke-width="2"/><path d="M-21-5.500h42M-21 5.500h42M-5.500-21v42M5.500-21v42" stroke="#14303d" stroke-width="3.500"/>'
  : p.kind === "station"
  ? `<path d="M-19 20V-4h38v24z" fill="#ffc629" stroke="#14303d" stroke-width="2"/><path d="M-25-3 0-23 25-3z" fill="var(--blue)" stroke="#14303d" stroke-width="2" stroke-linejoin="round"/>${xmas() ? '<path d="M-25-3 0-23 25-3q-5 5-9 0-5 6-9 0-7 7-13 0-6 6-10 0-4 4-9 0z" fill="#fff" stroke="#14303d" stroke-width="1.500"/>' : ""}
    <rect x="-17" y="1" width="34" height="13" rx="3" fill="var(--red)"/><text y="11.5" style="font-size:11px;font-weight:800;text-anchor:middle;fill:#fff">STOP</text>`
  : p.kind === "signal"
  ? '<path d="M0 6V22" stroke="#14303d" stroke-width="4"/><circle cy="-6" r="16" fill="#ffc629" stroke="#14303d" stroke-width="2.500"/><path d="M-4 1V-13l10-2.500V-2" fill="none" stroke="#14303d" stroke-width="2.500"/><ellipse cx="-6.500" cy="1" rx="4" ry="3" fill="#14303d"/><ellipse cx="3.500" cy="-2" rx="4" ry="3" fill="#14303d"/>'
  : `<path d="M0-4V22" stroke="#14303d" stroke-width="4"/><g stroke-linecap="round"><path d="M-15-19 15 7M15-19-15 7" stroke="#14303d" stroke-width="11"/><path d="M-15-19 15 7M15-19-15 7" stroke="#fff" stroke-width="7"/>
    <path d="M-15-19-10-15M15-19 10-15M-15 7-10 3M15 7 10 3" stroke="var(--red)" stroke-width="7"/></g><circle class="lamp" cx="-8" cy="13" r="4.500" fill="#ff2a1a" stroke="#14303d"/><circle class="lamp" cx="8" cy="13" r="4.500" fill="#ff2a1a" stroke="#14303d"/>`;
const person = (x, y, size, shirt, legs, extra = "") => `<g transform="translate(${x} ${y}) scale(${size})"><g class="hopper"><path d="M-5-9h4.500V0H-5zM.5-9H5V0H.5z" fill="${legs}"/><path d="M-5-20H5l1.500 11h-13z" fill="${shirt}"/><path d="M-5-19l-4 8" stroke="${shirt}" stroke-width="3.500" stroke-linecap="round"/><path class="arm" d="M5-19l6-9" stroke="#ffc629" stroke-width="3.500" stroke-linecap="round"/>${face(-1, -25, 5)}${xmas() ? santaHat(0, -28) : ""}${extra}</g></g>`;
/* The station on the loop, 112 wide and 88 high around its middle: platform, ticket hall with sliding doors, clock with the real time, lamp and travellers. */
function station() {
  const merry = xmas(), now = new Date(), hand = (turn, long) => `<path d="M0 0V-${long}" transform="translate(0 -27) rotate(${turn * 360})" stroke="#14303d" stroke-width="1.600" stroke-linecap="round"/>`;
  const line = 'stroke="#14303d" stroke-width="1.500" stroke-linejoin="round"', glass = merry ? "#ffe58a" : "#cfeaf7";
  const pane = x => `<rect x="${x}" y="8" width="13" height="13" fill="${glass}" ${line}/><path d="M${x + 6.5} 8v13M${x} 14.500h13" stroke="#14303d"/><path d="M${x - 1.5} 22h16v3h-16z" fill="var(--red)"/>`;
  return `<ellipse cy="43" rx="56" ry="4" fill="#14303d" fill-opacity=".14"/>
    <path d="M-56 32H56V43H-56z" fill="#b9c3c8" ${line}/><path d="M-37 36v7M-19 36v7M0 36v7M19 36v7M37 36v7" stroke="#8b979c"/><path d="M-56 32H56v4H-56z" fill="#ffc629" ${line}/>
    <rect x="-33" y="-4" width="66" height="36" fill="#fff1c9" ${line}/><path d="M-33 3h66M-33 11h66M-33 19h66M-24-4v7M-6-4v7M12-4v7M-30 3v8M30 3v8M-24 11v8M24 11v8" stroke="#e6cf90"/><path d="M-33 27h66v5h-66z" fill="var(--red)"/>
    ${pane(-28)}${pane(15)}
    <rect x="-10" y="6" width="20" height="26" fill="#14303d" ${line}/><circle cx="0" cy="16" r="3.500" fill="#ffc629"/><path d="M-5 32V22H5v10z" fill="var(--green)"/>
    <g fill="var(--blue)" ${line}><path class="door left" d="M-10 6H0v26h-10z"/><path class="door right" d="M0 6h10v26H0z"/></g>
    ${[0, 1, 2, 3].map(i => `<path d="M${-14 + i * 7} 1h7v5q-3.500 3-7 0z" fill="${i % 2 ? "#fff" : "var(--red)"}" stroke="#14303d" stroke-width=".8"/>`).join("")}
    ${studs(-36, -19, 3, "var(--blue)", 7.5)}${studs(17, -19, 3, "var(--blue)", 7.5)}<path d="M-43-3-36-19h72l7 16z" fill="var(--blue)" ${line}/><path d="M-39.500-11h79" stroke="var(--deep-blue)"/>
    <path d="M-13-3v-30h26v30z" fill="#fff1c9" ${line}/><path d="M-17-32 0-44l17 12z" fill="var(--blue)" ${line}/>
    <circle cy="-27" r="7" fill="#fff" ${line}/>${hand(now.getHours() / 12 + now.getMinutes() / 720, 3.5)}${hand(now.getMinutes() / 60, 5.2)}
    <rect x="-19" y="-17" width="38" height="13" rx="2.500" fill="var(--red)" stroke="#fff" stroke-width="1.500"/><text y="-6.800" style="font-size:10.500px;font-weight:800;fill:#fff;text-anchor:middle">STOP</text>
    ${merry ? `<path d="M-43-3-36-19h19v5q-3 4-6 0-3 5-7 1-3 5-6 1-3 6-7 3zM43-3 36-19H17v5q3 4 6 0 3 5 7 1 3 5 6 1 3 6 7 3zM-17-32 0-44l17 12q-4 4-7 0-4 4-8 0-3 4-7 0-5 5-12 0z" fill="#fff" stroke="#9fb6c7"/>${[-40, -31, -22, 22, 31, 40].map((x, i) => `<circle class="bulb" cx="${x}" cy="1" r="2.200" fill="${["#ff5a4e", "#ffc629", "#5fd17f"][i % 3]}" style="animation-delay:-${i * .5}s"/>`).join("")}` : ""}
    <path d="M50 32V0" stroke="#14303d" stroke-width="2.500"/><circle class="glow" cx="50" cy="-4" r="10" fill="#ffe58a"/><rect x="46" y="-9" width="8" height="10" rx="2" fill="#ffe58a" ${line}/><path d="M44-9h12l-6-5z" fill="#14303d"/>
    ${person(-45, 32, .92, "var(--green)", "var(--blue)")}${person(40, 32, .7, "var(--red)", "#14303d", merry ? "" : '<path d="M11-28V-42" stroke="#14303d" stroke-width=".8"/><ellipse cx="11" cy="-49" rx="6" ry="7.500" fill="#ffc629"/>')}`;
}
/* A train built of bricks: engine, a wagon of bricks and a wagon with a passenger. It faces right and stands on y = 6. */
const xmas = () => document.body.classList.contains("xmas");
const studs = (x, y, n, fill, gap = 7) => Array.from({ length: n }, (_, i) => `<rect x="${x + i * gap}" y="${y - 2.5}" width="4.5" height="3" fill="${fill}"/>`).join("");
const wheel = (x, size = 6) => `<g class="wheel" data-x="${x}" transform="translate(${x} 0)"><circle r="${size}" fill="#14303d"/><circle r="${size - 2}" fill="var(--red)"/><path d="M${2 - size} 0h${2 * size - 4}M0 ${2 - size}v${2 * size - 4}" stroke="#14303d" stroke-width="1.4"/></g>`;
const face = (x, y, r = 4.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffc629"/><circle cx="${x - .3}" cy="${y - 1}" r=".8" fill="#14303d"/><circle cx="${x + 2.6}" cy="${y - 1}" r=".8" fill="#14303d"/><path d="M${x - .8} ${y + 1.6}q2 1.8 3.6 0" stroke="#14303d" stroke-width=".9" fill="none"/>`;
const santaHat = (x, y) => `<path d="M${x - 5} ${y}q1-9 9-7-3 2-1 7z" fill="var(--red)"/><rect x="${x - 6}" y="${y - 1}" width="11" height="3" rx="1.5" fill="#fff"/><circle cx="${x + 4.5}" cy="${y - 7}" r="2" fill="#fff"/>`;
const PAINT = [["var(--red)", "var(--deep-red)"], ["var(--blue)", "var(--deep-blue)"]];
function train(k, id) {
  const [paint, dark] = PAINT[k], merry = xmas();
  const line = 'stroke="#14303d" stroke-width="1.200" stroke-linejoin="round"';
  const wagon = (n, load) => `<g id="${id}${k}w${n}" class="car">${load}<path d="M20-6h9" stroke="#14303d" stroke-width="3" stroke-linecap="round"/><rect x="-21" y="-14" width="42" height="10" rx="1.500" fill="${n === 1 ? "#ffc629" : dark}" ${line}/><path d="M-20-12.500h40" stroke="#fff" stroke-opacity=".4" stroke-width="1.500"/><path d="M-10.500-13v8M0-13v8M10.500-13v8" stroke="#14303d" stroke-opacity=".25"/><path d="M-22-3h44" stroke="#14303d" stroke-width="3"/>${wheel(-11, 5)}${wheel(11, 5)}</g>`;
  const bricks = merry ? `<rect x="-17" y="-25" width="13" height="12" fill="var(--green)"/><path d="M-10.500-25v12M-17-19h13" stroke="#ffc629" stroke-width="2"/><rect x="-1" y="-22" width="9" height="9" fill="var(--red)"/><path d="M3.500-22v9" stroke="#fff" stroke-width="2"/><rect x="10" y="-28" width="8" height="15" fill="var(--blue)"/><path d="M10-21h8" stroke="#fff" stroke-width="2"/>`
    : `${studs(-15, -21, 2, "var(--green)")}<rect x="-17" y="-21" width="15" height="8" fill="var(--green)"/>${studs(2, -21, 2, "var(--red)")}<rect x="0" y="-21" width="15" height="8" fill="var(--red)"/>${studs(-8, -29, 2, "var(--blue)")}<rect x="-10" y="-29" width="15" height="8" fill="var(--blue)"/>`;
  const rider = merry ? `<path d="M0-44-9-31h4l-7 9h5l-6 9h26l-6-9h5l-7-9h4z" fill="var(--green)"/><circle class="bulb" cx="-3" cy="-29" r="1.700" fill="#ffc629"/><circle class="bulb" cx="4" cy="-22" r="1.700" fill="var(--red)" style="animation-delay:-.8s"/><circle class="bulb" cx="-6" cy="-18" r="1.700" fill="#7fd0ff" style="animation-delay:-1.500s"/><circle cy="-45" r="2.600" fill="#ffc629"/>`
    : k ? `<path d="M-14-13v-9h22v9z" fill="#f7a823"/>${studs(-11, -22, 2, "#f7a823")}<rect x="4" y="-34" width="12" height="13" rx="2" fill="#f7a823"/><path d="M16-29h6v4h-6z" fill="var(--red)"/><circle cx="11.500" cy="-29" r="1.400" fill="#14303d"/>`
    : `<path d="M-15-13v-11h22v11z" fill="#fff"/><path d="M-12-24h7v6h-7zM-1-19h6v6h-6z" fill="#14303d"/><rect x="5" y="-34" width="13" height="13" rx="1" fill="#fff"/><rect x="12" y="-28" width="8" height="7" rx="1" fill="#f4a9b4"/><path d="M4-34h4v-4h-4zM14-34h4v-4h-4z" fill="#14303d"/><circle cx="12" cy="-30.500" r="1.300" fill="#14303d"/>`;
  return `<g id="${id}T${k}" data-toot="${k}"><g class="pose">${wagon(2, rider)}${wagon(1, bricks)}<g id="${id}${k}" class="car">
    <path class="beam" d="M27-19 74-34V2z" fill="#ffe58a" fill-opacity=".55" style="display:none"/>
    <g class="body">${studs(-3, -26, 2, paint)}<rect x="-7" y="-26" width="31" height="19" rx="4" fill="${paint}" ${line}/><path d="M-4-22.500h25" stroke="#fff" stroke-opacity=".5" stroke-width="2.400" stroke-linecap="round"/><path d="M-6-11h30v3.500h-30z" fill="${dark}"/><path d="M3-26v19M13-26v19" stroke="#ffc629" stroke-width="2"/>
      <path d="M4-26q0-6 4.500-6t4.500 6z" fill="#ffc629" ${line}/>
      <path d="M15-26l-1-10h8l-1 10z" fill="#2b4a59" ${line}/><path d="M11-43h14l-3 7h-8z" fill="#2b4a59" ${line}/><path d="M11-43h14v2.500H12z" fill="${merry ? "#fff" : "#ffc629"}"/>
      <rect x="-27" y="-39" width="21" height="32" rx="1.500" fill="${paint}" ${line}/><path d="M-26-12.500h19v5h-19z" fill="${dark}"/><rect x="-23" y="-35" width="14" height="15" rx="1.500" fill="#dff1fb" ${line}/>
      <g class="awake">${face(-16, -26)}</g><g class="nap"><circle cx="-16" cy="-25" r="4.600" fill="#ffc629"/><path d="M-18-26q1 1.200 2 0M-14.500-26q1 1.200 2 0" stroke="#14303d" stroke-width=".9" fill="none"/></g>${merry ? santaHat(-15, -30) : `<path d="M-21-29q5-6 10 0h2.500v1.500h-12.500z" fill="${k ? "var(--red)" : "var(--blue)"}"/>`}
      <circle cx="-16.500" cy="-15" r="4.300" fill="#fff" ${line}/><text class="unflip" data-x="-16.500" data-y="-12.200" transform="translate(-16.500 -12.200)" style="font-size:8px;font-weight:800;fill:#14303d;text-anchor:middle">${k + 1}</text>
      ${studs(-27, -43, 4, "#ffc629", 6.5)}<path d="M-30-43h28v4h-28z" fill="#ffc629" ${line}/>
      <circle cx="25" cy="-19" r="4.200" fill="#fff" class="eye" stroke="#14303d" stroke-width="1.800"/>${merry ? '<circle cx="18" cy="-13" r="4.800" fill="none" stroke="var(--green)" stroke-width="3"/><path d="M15-9l3 1 3-1v4l-3-2-3 2z" fill="#ffc629"/>' : ""}
      <g class="nap" style="font-size:11px;font-weight:800">${[0, 1, 2].map(i => `<g class="unflip" data-x="${-35 - i * 9}" data-y="${-35 - i * 4}"><text class="zed" style="font-size:${10 + i * 3}px;font-weight:800;fill:#fff;stroke:#14303d;stroke-width:3px;paint-order:stroke;animation-delay:${i * .5}s">z</text></g>`).join("")}</g></g>
    <path d="M23-7h6l6 11h-12z" fill="#ffc629" ${line}/><path d="M26-6v9M30-4v7" stroke="#14303d"/><path d="M-29-6h54" stroke="#14303d" stroke-width="4"/>${wheel(-17)}${wheel(-1)}${wheel(15)}<g class="rod"><path d="M-17 0h32" stroke="#dfe7ea" stroke-width="2.800" stroke-linecap="round"/></g></g></g></g>`;
}
// Every wheel turns by the distance it rolled, so the train never skates.
function pose(car, { x, y, tilt, way = 1, size = 1 }, rolled) {
  car.setAttribute("transform", `translate(${x} ${y}) rotate(${tilt}) translate(0 ${-7 * size}) scale(${way * size} ${size})`);
  const turn = rolled / 6 / size;
  for (const w of car.querySelectorAll(".wheel")) w.setAttribute("transform", `translate(${w.dataset.x} 0) rotate(${turn * 180 / Math.PI})`);
  car.querySelector(".rod")?.setAttribute("transform", `translate(${3 * Math.cos(turn)} ${3 * Math.sin(turn)})`);
  for (const t of car.querySelectorAll(".unflip")) t.setAttribute("transform", `translate(${t.dataset.x} ${t.dataset.y}) scale(${way} 1)`);
  car.querySelector(".body")?.setAttribute("transform", `translate(0 ${Math.sin(turn / 2) * .7})`);
}
function shine(engine, t) {
  const light = t?.light ?? "off", lit = light === "blink" ? performance.now() % 1000 < 500 : light !== "off";
  engine.querySelector(".beam").style.display = lit ? "" : "none";
  engine.querySelector(".beam").style.opacity = light === "dim" ? .4 : 1;
  engine.querySelector(".eye").setAttribute("fill", lit ? "#ffe58a" : "#fff");
}
const calm = matchMedia("(prefers-reduced-motion: reduce)"), puffed = {};
// Steam from the chimney, or notes while the music box plays.
function smoke(svg, key, at, speed) {
  if (calm.matches || !speed || performance.now() - (puffed[key] ?? 0) < 22000 / (Math.abs(speed) + 15)) return;
  puffed[key] = performance.now();
  const p = document.createElementNS("http://www.w3.org/2000/svg", "g"), note = xmas() && song && Math.random() < .5;
  p.setAttribute("transform", `translate(${at.x} ${at.y})`);
  p.setAttribute("pointer-events", "none");
  p.innerHTML = note ? `<text class="puff" style="font-size:20px;font-weight:700;fill:var(--red)">${Math.random() < .5 ? "♪" : "♫"}</text>` : '<g class="puff"><circle r="8" fill="#fff" stroke="#b9c6cd"/><circle r="4" fill="none" stroke="#b9c6cd"/></g>';
  p.firstChild.addEventListener("animationend", () => p.remove());
  svg.append(p);
}

function onHill(x) {
  let t = (x - left()) / scale, i = 0;
  if (t < 0 || !steps.length) return { x, y: y(0), tilt: 0 };
  const now = speedAfter(t);
  if (now != null) return { x, y: y(now), tilt: Math.atan2(y(speedAfter(t + .1)) - y(now), .1 * scale) * 180 / Math.PI, back: now < 0 };
  while (i < steps.length - 1 && t > steps[i].seconds) t -= steps[i++].seconds;
  const speed = speedIn(i, t), ease = easing(i);
  return { x, y: y(speed), tilt: t < ease ? Math.atan2(y(steps[i].speed) - y(before(i)), ease * scale) * 180 / Math.PI : 0, back: speed < 0 };
}
const lastX = [];  // where each train was in its program, while it slows down to a stop
function placeTrain() {
  if (view() === "loop") return;
  for (const k of [0, 1]) on(k, () => {
    const t = all.trains[k], s = steps[t?.step], engine = $(`loco${k}`);
    if (!engine) return;
    $(`locoT${k}`).style.display = t && steps.length ? "" : "none";
    let x = t?.stopping && lastX[k] || left() - 38;
    if (s) {
      const clock = startOf(t.step) + Math.min(s.seconds, t.elapsed + (performance.now() - seenAt) / 1000 * t.share);
      // at a house the program stands still, but the time goes on
      const stay = t.dwell && courses[k]?.stops.find(h => h.p.kind === "station" && Math.abs(programTime(h.time) - clock) < .3)?.p.value - t.dwell;
      x = lastX[k] = across(clock) + (stay > 0 ? stay * scale : 0);
    }
    const at = onHill(x), rolled = x;
    pose(engine, { ...at, way: at.back ? -1 : 1 }, rolled);
    shine(engine, t);
    if (s && t.speed) smoke(hills, `h${k}`, { x: at.x + 14, y: at.y - 50 }, t.speed);
    let spot = at;
    for (const n of [1, 2]) {
      const from = spot;
      while (Math.hypot(spot.x - from.x, spot.y - from.y) < (n === 1 ? 55 : 48)) spot = onHill(spot.x - 1.5);
      pose($(`loco${k}w${n}`), spot, spot.x);
    }
  });
}
/* The loop, seen from above. Places are laps from the mark, which is at the bottom; forward is clockwise. */
const roomy = matchMedia(wide("(min-width: 1000px)")), dash = matchMedia(wide("(min-width: 1000px) and (min-height: 600px)"));  // the same as in the styles
let running = "", track = [], picked = -1, trackSaved = null, trackHistory = [], trackEdit = 0, spotDrag = null;
const view = () => document.body.classList.contains("looping") ? "loop" : "program";
/* "layout": 1 is one loop for both trains, 2 is a loop for each, "crossed" is a loop for each and those cross. A cross is {kind: "cross", at: place on loop 1, other: place on loop 2};
   "clear" is how many laps before and after it belong to it. What a layout does not use is kept for later. */
let layout = "1", clear = .12;
const atOf = (p, k) => p.kind === "cross" && k ? p.other : p.at;
const loopOf = k => layout === "1" ? 0 : k;
const meets = (p, k) => p.kind === "cross" ? layout === "crossed" : (p.on ?? 0) === loopOf(k);
const shown = p => meets(p, 0) || meets(p, 1);
const home = () => layout === "1" ? start : 0;  // on two loops each train starts at its own mark
const trackText = () => (layout !== "1" ? `tracks ${layout}\n` : "") + (track.some(p => p.kind === "cross") ? `clear ${clear}\n` : "")
  + track.map(p => p.kind === "cross" ? `cross at ${p.at} and ${p.other}\n` : `${p.kind}${p.on ? " on 2" : ""} at ${p.at} ${p.kind === "station" ? `stop ${p.value} ` : p.kind === "crossing" ? `speed ${p.value} ` : ""}sound ${p.sound || "off"}\n`).join("") + (running ? `# running ${running}\n` : "");
function parseTrack(text) {
  track = [];
  for (const line of text.split("\n").map(plain)) {
    let m;
    if (m = line.match(/^\s*(station|crossing|signal)(?: on ([12]))? at ([\d.]+)(?: (?:stop|speed) ([\d.]+))? sound (.+?)(?: say .+)?\s*$/i))
      track.push({ kind: m[1].toLowerCase(), on: m[2] === "2" ? 1 : 0, at: +m[3], value: +(m[4] ?? 0), sound: m[5].toLowerCase() === "off" ? "" : m[5].toLowerCase() });
    else if (m = line.match(/^\s*cross at ([\d.]+) and ([\d.]+)/i)) track.push({ kind: "cross", at: +m[1], other: +m[2] });
  }
  layout = text.match(/^\s*tracks (1|2|crossed)/m)?.[1] ?? "1";
  clear = +(text.match(/^\s*clear ([\d.]+)/m)?.[1] ?? .12);
  running = text.match(/^# running (\w+)/m)?.[1] ?? "";
  picked = Math.min(picked, track.length - 1);
}
function saveTrack(undoing, driving = true) {
  const text = trackText();
  if (text === trackSaved) return;
  if (!undoing && trackSaved !== null) trackHistory.push(trackSaved);
  trackSaved = text;
  trackEdit = Date.now();
  if (driving) changedWhilePlaying = playing();
  store(() => post("/track", text));
  draw();
}
const NEW = { station: { value: 5, get sound() { return xmas() ? "santa" : "whistle"; } }, crossing: { value: 30, sound: "bell" }, signal: { value: 0, sound: "horn" } };
function addPlace(kind, at, k = cur) {
  track.push({ kind, at, on: loopOf(k), ...NEW[kind] });
  picked = track.length - 1;
  saveTrack();
}
/* Things to look at, and to tap: they hop. */
const thing = (x, y, size, art) => `<g data-fun transform="translate(${x} ${y}) scale(${size})"><g class="pose">${art}</g></g>`;
const tree = () => `<rect x="-5" y="-10" width="10" height="10" fill="#7a5230"/>${[[-26, 52, -28], [-20, 40, -46], [-13, 26, -64]].map(([x, w, y]) => `<path d="M${x} ${y + 18}l6-18h${w - 12}l6 18z" fill="#1f6d38" stroke="#17522a" stroke-width="1.500"/>${xmas() ? `<path d="M${x + 6} ${y}h${w - 12}l2 6q-5 4-9 0-6 5-10 0-4 4 ${28 - w} 0z" fill="#fff"/>` : studs(x + 9, y, Math.floor((w - 14) / 7), "#1f6d38")}`).join("")}
  ${xmas() ? [["-15", -14, "#ffc629"], ["0", -18, "var(--red)"], ["14", -13, "#7fd0ff"], ["-9", -33, "var(--red)"], ["9", -34, "#ffc629"], ["0", -51, "#7fd0ff"]].map(([x, y, c], i) => `<circle class="bulb" cx="${x}" cy="${y}" r="3" fill="${c}" style="animation-delay:-${i * .4}s"/>`).join("") + '<path d="m0-78 3 7 7 .8-5.200 4.600 1.500 7L0-62l-6.300 3.400 1.500-7L-10-70.200l7-.8z" fill="#ffc629" stroke="#14303d"/>' : ""}`;
const snowman = `<g stroke="#9fb6c7" stroke-width="1.500" fill="#fff"><circle cy="-15" r="16"/><circle cy="-38" r="11"/></g><path d="M-10-30h20v5h-20z" fill="var(--red)"/><path d="M5-29l5 13h-7z" fill="var(--red)"/><circle cx="-4" cy="-41" r="1.700" fill="#14303d"/><circle cx="4" cy="-41" r="1.700" fill="#14303d"/><path d="M0-38l11 2.500L0-34.500z" fill="#f28a1c"/><path d="M-11-48h22v3h-22zM-7-60H7v13H-7z" fill="#14303d"/><path d="M-7-51H7v3H-7z" fill="var(--red)"/><path d="M-15-20l-11-9M15-20l11-9" stroke="#7a5230" stroke-width="2.500"/><circle cy="-19" r="1.700" fill="#14303d"/><circle cy="-12" r="1.700" fill="#14303d"/>`;
const duck = `<path d="M-18-18h28v14q0 4-4 4h-20q-4 0-4-4z" fill="#ffc629"/>${studs(-14, -18, 2, "#ffc629")}<rect x="2" y="-38" width="20" height="21" rx="3" fill="#ffc629"/>${studs(5, -38, 2, "#ffc629", 8)}<path d="M22-30h9v6h-9z" fill="#f28a1c"/><circle cx="15" cy="-30" r="2.200" fill="#14303d"/><path d="M-13-13h13v6h-13z" fill="#e5a800"/>`;
const flower = c => `<path d="M0 0v-14" stroke="#17522a" stroke-width="3"/><g fill="${c}"><circle cx="-5" cy="-17" r="4.500"/><circle cx="5" cy="-17" r="4.500"/><circle cy="-22" r="4.500"/><circle cy="-12" r="4.500"/></g><circle cy="-17" r="3.500" fill="#ffc629"/>`;
const gift = (a, b) => `<path d="M-12-20h24V0h-24z" fill="${a}"/><path d="M-2.500-20h5V0h-5zM-12-12h24v4h-24z" fill="${b}"/><path d="M0-20q-10-10-9-2zM0-20q10-10 9-2z" fill="${b}"/>`;
function scenery(width, height, cx, half) {
  const merry = xmas(), small = width < 600 ? .62 : 1, l = cx - half, e = cx + half, low = height - 70, big = width >= 1000;
  return (small < 1 ? [.2, .8] : [.09, .13, .3, .36, .64, .7, .88, .92]).map((x, i) => thing(width * x, 66 - i % 2 * 5, .5 + i % 3 * .08, tree())).join("")
    + (big ? thing(l + 96, height - 172, 1, tree()) + thing(l + 150, height - 160, .7, tree()) + thing(e - 100, height - 168, 1, tree()) + thing(l + 118, 200, .8, tree()) + thing(e - 122, 196, .8, tree()) : "")
    + thing(l + 6 * small, low, small, merry ? snowman : duck)
    + (merry ? thing(e - 10, low, small, gift("var(--red)", "#ffc629")) + thing(e + 20 * small, low + 6, small * .8, gift("var(--blue)", "#fff")) : thing(e - 12, low + 2, small, flower("var(--red)")) + thing(e + 10, low + 8, small, flower("#fff")) + thing(e - 34, low + 10, small, flower("#7fd0ff")));
}
/* The sky behind both views. */
function drawHeaven() {
  const width = $("heaven").clientWidth || 1000, wide = width > 980;
  const cloud = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><g class="cloud" fill="#fff" fill-opacity=".9"><rect x="-34" y="-10" width="68" height="18" rx="3"/><rect x="-20" y="-24" width="38" height="16" rx="3"/><rect x="-14" y="-28" width="7" height="5"/><rect x="4" y="-28" width="7" height="5"/></g></g>`;
  const smile = (x, y, fill, shut) => `<g transform="translate(${x} ${y})">${shut ? "" : Array.from({ length: 10 }, (_, i) => `<path d="M-4-42h8v-11h-8z" fill="#ffc629" transform="rotate(${i * 36})"/>`).join("")}<circle r="34" fill="${fill}"/>${shut ? '<path d="M-16-4q5 5 10 0M6-4q5 5 10 0" stroke="#14303d" stroke-width="3" fill="none" stroke-linecap="round"/>' : '<circle cx="-11" cy="-5" r="3.500" fill="#14303d"/><circle cx="11" cy="-5" r="3.500" fill="#14303d"/>'}<path d="M-13 9q13 13 26 0" stroke="#14303d" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
  if (!xmas()) {
    $("heaven").innerHTML = (wide ? smile(66, 76, "#ffd75a") : "") + cloud(width * .93, 60, 1) + cloud(width * .44, 186, .7) + (wide ? cloud(60, 176, .7) : "");
    return;
  }
  let sky = wide ? smile(66, 86, "#fff3c4", true) : "";
  for (let i = 0; i < 34; i++) sky += `<circle class="star" cx="${(i * 97.3) % width}" cy="${8 + (i * 53) % 190}" r="${1 + i % 3 * .6}" fill="#fff" style="animation-delay:-${i % 7 * .5}s"/>`;
  const colors = ["#ff5a4e", "#ffc629", "#5fd17f", "#7fd0ff"];
  for (let a = 0, n = 0; a < width; a += 170) {
    sky += `<path d="M${a} 0q85 24 170 0" stroke="#0d1d36" stroke-width="2.500" fill="none"/>`;
    for (const f of [.12, .37, .63, .88]) sky += `<rect class="bulb" x="${a + 170 * f - 4}" y="${4 * 12 * f * (1 - f) + 1}" width="8" height="11" rx="4" fill="${colors[n % 4]}" style="animation-delay:-${n++ % 5 * .5}s"/>`;
  }
  $("heaven").innerHTML = sky;
}
new ResizeObserver(drawHeaven).observe($("heaven"));
/* Snow over the whole page in winter and with Christmas on, unless it is switched off in the menu. */
$("snow").innerHTML = Array.from({ length: 36 }, (_, i) => `<span class="flake${i % 3 ? "" : " star6"}" style="left:${(i * 61.8) % 100}%;scale:${.6 + i % 4 * .25};animation-duration:${11 + i % 7 * 1.8}s;animation-delay:-${(i * 3.7) % 21}s"></span>`).join("");
try { $("snowing").checked = localStorage.snow !== "no"; } catch { $("snowing").checked = true; }
const drawSnow = () => { $("snow").hidden = !$("snowing").checked || calm.matches || !(xmas() || [11, 0, 1].includes(new Date().getMonth())); };
$("snowing").onchange = () => { keep("snow", $("snowing").checked ? "yes" : "no"); drawSnow(); };
$("mytrack").onclick = $("pace").onclick = () => { $("menu").hidePopover(); laying = trackOf(cur); drawPieces(); $("pieces").showModal(); };
/* The guide stays open while the page is used, so it is not a dialog, and Esc still stops the trains. Its bar drags it out of the way. */
const guide = $("guide");
function drawGuide() {
  const way = "M96 20H264a44 44 0 0 1 0 88H96a44 44 0 0 1 0-88z", put = (name, x, y) => `<svg x="${x - 13}" y="${y - 13}" width="26" height="26" viewBox="0 0 24 24">${ICONS[name]}</svg>`;
  $("guidepic").innerHTML = `<path d="${way}" class="bed"/><path d="${way}" class="rail"/>${put("fast", 110, 20)}${put("sound", 250, 20)}${put("house", 180, 81)}${put("hand", 92, 64)}
    <g><rect x="-17" y="-8" width="34" height="16" rx="4" class="toy"/><circle cx="-7" r="3.500"/><circle cx="7" r="3.500"/>${calm.matches ? "" : `<animateMotion dur="12s" repeatCount="indefinite" rotate="auto" path="${way}" calcMode="linear" keyPoints="0;.637;.637;1" keyTimes="0;.52;.74;1"/>`}</g>`;
  if (calm.matches) $("guidepic").lastElementChild.setAttribute("transform", "translate(140 108)");
}
guide.querySelectorAll("details").forEach(d => { d.ontoggle = () => { if (d.open) d.scrollIntoView({ block: d.offsetHeight > $("guidepages").clientHeight ? "start" : "nearest" }); }; });
$("howto").onclick = () => { $("menu").hidePopover(); drawGuide(); guide.showPopover(); $("guideshut").focus({ focusVisible: false }); };
$("guideshut").onclick = () => { guide.hidePopover(); $("cog").focus({ focusVisible: false }); };
$("guidebar").onpointerdown = event => {
  if (event.button || event.target.closest("button")) return;
  const box = guide.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
  $("guidebar").setPointerCapture(event.pointerId);
  $("guidebar").onpointermove = ({ clientX, clientY }) => {
    guide.style.left = `${Math.max(0, Math.min(innerWidth - box.width, clientX - x)) / big}px`;
    guide.style.top = `${Math.max(0, Math.min(document.querySelector("footer").getBoundingClientRect().top - box.height, clientY - y)) / big}px`;
    guide.style.right = "auto";
  };
  $("guidebar").onlostpointercapture = () => { $("guidebar").onpointermove = null; };
};
$("who").onclick = () => { $("menu").hidePopover(); $("about").showModal(); };
$("about").onclick = event => { if (event.target === $("about")) $("about").close(); };  // a click beside it
/* CREDITS.md is the one list of what is used here. */
$("credits").ontoggle = async () => {
  const box = $("credits").lastElementChild;
  if (box.children.length) return;
  try {
    const text = await (await fetch("/credits")).text(), linked = line => safe(line).replace(/\[([^\]]+)\]\((https:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
    box.innerHTML = text.split("\n").map(line => line.startsWith("## ") ? `<h3>${safe(line.slice(3))}</h3>` : line.startsWith("- ") ? `<p>${linked(line.slice(2))}</p>` : "").join("");
  } catch { box.textContent = T("Double-click “Start train” to connect."); }
};

const rail = (k = 0) => $(`rail${k}`), wrap = v => ((v % 1) + 1) % 1;
/* One rounded loop, drawn clockwise from the middle of its bottom, and how far along it a point on a side is. */
function ring(l, r, t, b, most) {
  const bow = Math.min((r - l) / 2, (b - t) / 2, most), cx = (l + r) / 2, w = r - l - 2 * bow, h = b - t - 2 * bow, q = Math.PI / 2 * bow, total = 2 * w + 2 * h + 4 * q;
  const bend = (x, y) => `A${bow} ${bow} 0 0 1 ${x} ${y}`;
  return { path: `M${cx} ${b}H${l + bow}${bend(l, b - bow)}V${t + bow}${bend(l + bow, t)}H${r - bow}${bend(r, t + bow)}V${b - bow}${bend(r - bow, b)}Z`, turn: 1, pins: [[0, 0], [1, 1]],
    onLeft: y => (w / 2 + q + b - bow - y) / total, onTop: x => (w / 2 + 2 * q + h + x - l - bow) / total, onRight: y => (1.5 * w + 3 * q + h + y - t - bow) / total, onBottom: x => 1 - (x - cx) / total };
}
/* Two loops that cross twice, each time at a right angle: the right side of loop 1 with the top of loop 2, and the left side of loop 2 with the bottom of loop 1.
   Places between the mark and the crossings are spread evenly, so the drawing fits any pair of times. */
let loops = [];
const crosses = () => track.filter(p => p.kind === "cross" && shown(p)).sort((a, b) => a.at - b.at);
function layOut(width, height) {
  const edge = width < 600 ? 40 : 66, top = width < 600 ? 88 : Math.min(122, Math.max(92, height * .24)), bottom = height - (dash.matches ? layout === "1" ? 82 : 40 : 116), tall = bottom - top;
  if (layout === "1") loops = [ring(edge, width - edge, top, bottom, 140)];
  else if (crosses().length !== 2) loops = [ring(edge, width * .5 - edge * .6, top, bottom, 140), ring(width * .5 + edge * .6, width - edge, top, bottom, 140)];
  else {
    const drop = tall * .3, right = width * .6, left = width * .4, most = Math.min(140, tall * .28, width * .18), [first, second] = crosses();
    const one = ring(edge, right, top, bottom - drop, most), two = ring(left, width - edge, top + drop, bottom, most);
    one.pins = [[0, 0], [first.at, one.onRight(top + drop)], [second.at, one.onBottom(left)], [1, 1]];
    // loop 2 is drawn the other way round when its train comes to the crossings in the same order
    two.turn = first.other < second.other ? -1 : 1;
    const pins = [[first.other, two.onTop(right)], [second.other, two.onLeft(bottom - drop)]].map(([at, f]) => [at, two.turn < 0 ? 1 - f : f]);
    two.pins = [[0, 0], ...pins.sort((a, b) => a[0] - b[0]), [1, 1]];
    loops = [one, two];
  }
}
// From laps to the share of the drawn loop, in the direction of driving.
function drawn(at, k) {
  const lap = wrap(at), i = Math.max(1, loops[k].pins.findIndex(p => p[0] > lap)), [a, f] = loops[k].pins[i - 1], [b, g] = loops[k].pins[i];
  return f + (g - f) * (lap - a) / (b - a || 1);
}
function onRail(share, out, k) {
  const total = rail(k).getTotalLength(), turn = loops[k].turn, spot = f => rail(k).getPointAtLength(wrap(turn * f) * total), a = spot(share), b = spot(share + .002);
  const dx = b.x - a.x, dy = b.y - a.y, size = (Math.hypot(dx, dy) || 1) * turn;
  return { x: a.x + dy / size * out, y: a.y - dx / size * out, dx, dy, angle: Math.atan2(dy, dx) * 180 / Math.PI };
}
const onLoop = (at, out = 0, k = 0) => onRail(drawn(at, k), out, k);
/* Where a sign stands beside the track, how large it can be, and where its text starts. At the sides signs stand inside the loop:
   there the track runs along the edge of the screen, and the engine leans outward. */
function aside(at, kind, k = 0) {
  const p = onLoop(at, 0, k), width = $("loop").clientWidth, across = Math.abs(p.dy) / Math.hypot(p.dx, p.dy), inside = across > .75;
  const size = kind !== "station" ? 1 : width < 600 ? .52 : width < 1000 || $("loop").clientHeight < 500 ? .8 : 1;
  const out = kind !== "station" ? 42 : 19 + (across * 56 + (1 - across) * 44) * size;
  return { ...onLoop(at, inside ? -out : out, k), size, text: inside ? -(kind === "station" ? 27 + 112 * size : 72) : -30 };
}
function nearest(event, only) {
  const box = $("loop").getBoundingClientRect(), x = (event.clientX - box.left) / big, y = (event.clientY - box.top) / big;
  const best = (places, k) => places.map(at => { const p = onLoop(at, 0, k); return { at, k, far: Math.hypot(p.x - x, p.y - y) }; }).reduce((a, b) => b.far < a.far ? b : a);
  return loops.map((_, k) => k).filter(k => only == null || k === only).map(k => {
    const near = best(Array.from({ length: 50 }, (_, i) => i / 50), k).at;
    return best([-4, -3, -2, -1, 0, 1, 2, 3, 4].map(n => +(wrap(near + n / 200)).toFixed(3) % 1), k);  // half a percent of the loop is close enough
  }).reduce((a, b) => b.far < a.far ? b : a);
}
function drawLoop() {
  if (view() !== "loop") return;
  $("loop").parentElement.classList.toggle("two", layout !== "1");
  const width = $("loop").clientWidth, height = $("loop").clientHeight, quiet = roomy.matches && picked >= 0;
  layOut(width, height);
  $("loop").setAttribute("viewBox", `0 0 ${width} ${height}`);
  $("loop").innerHTML = `<path d="M0 44Q${width * .3} 8 ${width * .6} 30T${width} 22V${height}H0Z" style="fill:var(--grass)"/>
    ${loops.map(({ path }) => `<path d="${path}" style="fill:var(--meadow)"/>`).join("")}
    ${loops.map(({ path }, k) => `<g fill="none"><path d="${path}" stroke="#d9cba6" stroke-width="30"/><path id="rail${k}" d="${path}" stroke="#7a5230" stroke-width="22" stroke-dasharray="5 9"/>
      <path d="${path}" stroke="#14303d" stroke-width="14"/><path d="${path}" stroke="#d9cba6" stroke-width="8"/><path d="${path}" stroke="#7a5230" stroke-width="8" stroke-dasharray="5 9"/></g>`).join("")}
    ${scenery(width, height, width / 2, width / 2 - (width < 600 ? 40 : 66))}<g id="spots"></g><g id="loopghost" pointer-events="none"></g>
    ${train(1 - cur, "ride")}${train(cur, "ride")}`;
  $("spots").innerHTML = loops.map((_, k) => { const mark = onLoop(0, 0, k); return `<g pointer-events="none"><path d="M${mark.x} ${mark.y - 17}v34" stroke="#ffc629" stroke-width="5"/><text x="${mark.x}" y="${mark.y + (dash.matches ? -26 : 34)}" style="font-weight:700">${T`Mark${loops.length > 1 ? ` ${k + 1}` : ""}`}</text></g>`; }).join("")
    + track.map((p, i) => {
      if (!shown(p)) return "";
      if (p.kind === "cross") {
        const spots = crosses().length === 2 ? [onLoop(p.at)] : [onLoop(p.at), onLoop(p.other, 0, 1)], { x, y } = spots[0], up = x > width / 2;
        return `<g data-spot="${i}">${spots.map(s => `<circle cx="${s.x}" cy="${s.y}" r="38" style="fill:var(--halo)" fill-opacity="${i === picked ? .6 : 0}"/><g transform="translate(${s.x} ${s.y}) rotate(${s.angle})">${sign(p)}</g>`).join("")}
          <text style="font-size:14px;font-weight:600;text-anchor:${up ? "start" : "end"}">${quiet ? "" : [0, 1].map(k => `<tspan x="${x + (up ? 28 : -28)}" y="${y + (up ? -46 : 62) + k * 18}">${T`Train ${k + 1} ${timeText(p, k ? "other" : "at").toLowerCase()}`}</tspan>`).join("")}</text></g>`;
      }
      const k = loopOf(p.on ?? 0), at = onLoop(p.at, 0, k), side = aside(p.at, p.kind, k), inner = onLoop(p.at, side.text, k), upright = Math.abs(at.dy) > Math.abs(at.dx), toRight = inner.x > at.x, above = inner.y < at.y;
      const lines = [timeText(p, "at"), ...(p.kind === "signal" ? [] : [p.kind === "station" ? T`Stop ${p.value} s` : T`Slow to ${p.value}`]), p.sound ? `♪ ${safe(soundName(p.sound))}` : T("No sound")];
      if (height < 500 && lines.length > 2) lines.splice(0, lines.length, `${lines[0]}, ${lines[1].toLowerCase()}`, lines.slice(2).map((l, n) => n ? l.toLowerCase() : l).join(", "));
      const from = inner.y + 5 - (upright ? (lines.length - 1) * 9 : above ? (lines.length - 1) * 18 + 4 : -14);
      const label = lines.map((l, n) => `<tspan x="${inner.x}" dy="${n ? 18 : 0}">${l}</tspan>`).join("");
      return `<g data-spot="${i}">${p.kind === "crossing" ? `<path transform="translate(${at.x} ${at.y}) rotate(${at.angle})" d="M-9-30h18v60h-18z" fill="#8b979c"/><g transform="translate(${at.x} ${at.y}) rotate(${at.angle})">${[-23, 23].map(y => `<g transform="translate(-13 ${y})"><g class="gate"><path d="M0 0h26" stroke="#fff" stroke-width="4.500" stroke-linecap="round"/><path d="M4 0h5M14 0h5" stroke="var(--red)" stroke-width="4.500"/></g><circle r="3.500" fill="#14303d"/></g>`).join("")}</g>` : `<circle cx="${at.x}" cy="${at.y}" r="7" fill="var(--red)" stroke="#fff" stroke-width="2.5"/>`}
        <circle cx="${side.x}" cy="${side.y}" r="${p.kind === "station" ? 62 * side.size : 30}" style="fill:var(--halo)" fill-opacity="${i === picked ? .5 : 0}"/><g transform="translate(${side.x} ${side.y}) scale(${side.size})">${p.kind === "station" ? station() : sign(p)}</g>
        <text y="${from}" style="font-size:14px;font-weight:600;text-anchor:${upright ? toRight ? "start" : "end" : "middle"}">${quiet ? "" : label}</text></g>`;
    }).join("");
  // the settings stand on the side away from what they change
  const chosen = track[picked] && shown(track[picked]) ? onLoop(track[picked].at, 0, loopOf(track[picked].on ?? 0)) : null;
  $("card").classList.toggle("west", !!chosen && chosen.x > width / 2);
  rideLoop();
}
function rideLoop() {
  if (view() !== "loop" || !rail()) return;
  for (const k of [0, 1]) on(k, () => {
    const t = all.trains[k], c = calibration(), runs = t?.place != null, loop = loopOf(k);
    const since = Math.min(.6, (performance.now() - seenAt) / 1000);
    const at = runs ? t.place + (c ? Math.sign(t.speed) * c.rate(t.speed) * since : 0) : home();
    const group = $(`rideT${k}`), length = rail(loop).getTotalLength(), size = length < 1200 ? .75 : layout === "1" ? 1.25 : 1, share = drawn(at, loop);
    group.style.display = t || steps.length ? "" : "none";
    group.classList.toggle("asleep", !t);
    // the engine and its wagons follow the bends, leaning no more than a toy could
    [$(`ride${k}`), $(`ride${k}w1`), $(`ride${k}w2`)].forEach((car, n) => {
      const p = onRail(share - [0, 55, 103][n] * size / length, 0, loop), way = p.dx < 0 ? -1 : 1;
      pose(car, { x: p.x, y: p.y + 7, tilt: way * Math.max(-48, Math.min(48, Math.atan2(p.dy, Math.abs(p.dx)) * 180 / Math.PI)), way, size }, at * length);
      if (!n) { shine(car, t); if (t?.speed) smoke($("loop"), `l${k}`, { x: p.x + 17 * way * size, y: p.y - 44 * size }, t.speed); }
    });
    $(`tell${k}`).textContent = !t && steps.length && all.running ? T`Train ${k + 1} is asleep. Press its green button.` : t?.stopping && t.speed ? T`Train ${k + 1}: slowing down to a stop` : !t || t.step == null ? "" : T`Train ${k + 1}: ${!c ? T("running, place not known") : t.dwell ? T`at the house, ${Math.ceil(t.dwell)} s left` : t.waiting ? T("waiting for the other train") : T`lap ${Math.floor(Math.abs(t.place - home())) + 1}, speed ${Math.abs(t.speed)}`}`;
  });
  // people wave and crossing lamps flash as a train comes close
  for (const spot of $("spots").querySelectorAll("[data-spot]")) {
    const p = track[spot.dataset.spot], within = far => (t, k) => t?.place != null && p && meets(p, k) && nearby(t.place, atOf(p, k)) < far;
    spot.classList.toggle("here", all.trains.some((t, k) => t?.dwell && within(.04)(t, k)));
    spot.classList.toggle("near", all.trains.some(within(.12)));
  }
}
function hop(thing) {
  thing.classList.remove("boing");
  thing.getBoundingClientRect();  // lets the same hop start again
  thing.classList.add("boing");
}
$("loop").onpointerdown = event => {
  const toy = event.target.closest("[data-toot], [data-fun]");
  if (toy) {
    hop(toy);
    if (toy.dataset.toot) say(`sound ${toy.dataset.toot === "0" ? "whistle" : "horn"}`);
    return;
  }
  if (event.button) return;
  const hit = event.target.closest("[data-spot]");
  $("loopghost").innerHTML = "";
  spotDrag = hit ? { i: +hit.dataset.spot } : { x: event.clientX, y: event.clientY };
  if (hit) { picked = spotDrag.i; draw(); }
  $("loop").setPointerCapture(event.pointerId);
};
$("loop").onpointermove = event => {
  const held = track[spotDrag?.i], near = nearest(event, held && loopOf(held.on ?? 0));
  if (held) {
    if (held.kind !== "cross" && track[spotDrag.i].at !== near.at) { track[spotDrag.i].at = near.at; draw(); }
  } else if (event.pointerType === "mouse") {
    const p = aside(near.at, "station", near.k);
    $("loopghost").innerHTML = near.far > 30 || event.target.closest("[data-spot], [data-toot], [data-fun]") ? "" : `<g opacity=".65" transform="translate(${p.x} ${p.y}) scale(${p.size})">${station()}</g>`;
  }
};
$("loop").onpointerleave = () => { if ($("loopghost")) $("loopghost").innerHTML = ""; };
$("loop").onpointerup = event => {
  const was = spotDrag, near = nearest(event);
  spotDrag = null;
  if (was?.i != null) saveTrack();
  else if (!was) return;
  else if (Math.hypot(event.clientX - was.x, event.clientY - was.y) >= 8) return;
  else if (near.far <= 30) addPlace("station", near.at, near.k);
  else if (picked >= 0) { picked = -1; draw(); }
};
$("loop").onpointercancel = () => { if (spotDrag?.i != null) saveTrack(); spotDrag = null; };
new ResizeObserver(drawLoop).observe($("loop"));

roomy.onchange = dash.onchange = () => draw();
/* A place is shown as the seconds a train needs to get there from the mark, at the speed of a timed lap. Without a timed lap it is a percentage. */
const lapOf = k => on(k, () => { const c = calibration(), timed = newestLaps().sort((a, b) => a.speed - b.speed), l = timed[timed.length >> 1]; return c?.rate(l.speed) ? { speed: l.speed, seconds: 1 / c.rate(l.speed) } : null; });
const lapFor = (p, name) => p.kind === "cross" ? lapOf(name === "other" ? 1 : 0) : layout === "1" ? lapOf(cur) ?? lapOf(1 - cur) : lapOf(p.on ?? 0);
const inTime = (p, name) => +((name === "clear" ? clear : p[name]) * (lapFor(p, name)?.seconds ?? 100)).toFixed(1);
const timeOf = (p, name) => lapFor(p, name) ? T`${inTime(p, name)} s` : T`${inTime(p, name)}%`, timeText = (p, name) => T`At ${timeOf(p, name)}`;
function timeField(p, name, label) {
  const lap = lapFor(p, name);
  return stepper(name, `${label}, ${lap ? T`seconds at speed ${lap.speed}` : T("% of the loop")}`, inTime(p, name), lap ? .1 : 1);
}
function placeEditor(p) {
  const house = p.kind === "station", done = `<div class="pick order"><button data-act="remove" data-ic="bin">${T`Remove`}</button><button data-act="open">${T`Done`}</button></div>`;
  if (p.kind === "cross") return `<div class="edit">${timeField(p, "at", T("Train 1 gets here"))}${timeField(p, "other", T("Train 2 gets here"))}${timeField(p, "clear", T("Keep clear before and after"))}${done}</div>`;
  return `<div class="edit">${house ? stepper("value", T("Stop for, seconds"), p.value, 1) : p.kind === "crossing" ? stepper("value", T("Slow down to"), p.value, 5) : ""}${timeField(p, "at", T("From the mark"))}
    ${done}
    ${chips(house ? T("Sound when it stops") : p.kind === "crossing" ? T("Sound before the crossing") : T("Sound here"), p.sound)}</div>`;
}
const placeName = p => (p.kind === "cross" ? T("Tracks cross") : p.kind === "station" ? T("STOP house") : p.kind === "signal" ? T("Sound sign") : T("Road crossing")) + (p.kind !== "cross" && layout !== "1" ? `, ${T`track ${(p.on ?? 0) + 1}`}` : "");
function drawPlaces() {
  // on a wide screen the settings sit in the middle of the loop, next to what they change
  $("layout").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.layout === layout));
  $("places").innerHTML = track.map((p, i) => !shown(p) ? "" : `<li class="${i === picked ? "open" : ""}" data-i="${i}">
      <button class="step" data-act="open" aria-expanded="${i === picked}"><svg viewBox="-28 -27 56 54">${sign(p)}</svg><span class="name">${placeName(p)}</span><span class="extra">${p.kind === "cross" ? "" : [p.kind === "station" ? T`stop ${p.value} s` : p.kind === "crossing" ? T`slow to ${p.value}` : "", p.sound ? `♪ ${safe(soundName(p.sound))}` : T("no sound")].filter(Boolean).join(", ")}</span><span>${p.kind === "cross" ? T`${timeText(p, "at")} and ${timeOf(p, "other")}` : timeText(p, "at")}</span></button>
      ${i === picked && !roomy.matches ? placeEditor(p) : ""}</li>`).join("");
  $("card").innerHTML = roomy.matches && track[picked] && shown(track[picked]) ? `<div data-i="${picked}">${placeEditor(track[picked])}</div>` : "";
  $("cheering").innerHTML = [["no", T("No sound"), "🔇"], ["yes", T("Cheer"), "🎉"]].map(([id, name, emo]) => `<button data-cheer="${id}" data-emo="${emo}" aria-pressed="${cheering === (id === "yes")}">${name}</button>`).join("");
  $("running").innerHTML = [["", T("No sound"), "🔇"], ["steam", T("Steam engine"), "🚂"], ["heavy", T("Heavy diesel"), "🚛"], ["diesel", T("Small diesel"), "🚜"], ["electric", T("Electric train"), "🚄"], ["tram", T("Tram"), "🚋"], ["wagons", T("Wheels on rails"), "🛤️"], ["sleigh", T("Sleigh bells"), "🛷"]].map(([id, name, emo]) => `<button data-run="${id}" data-emo="${emo}" aria-pressed="${running === id}">${name}</button>`).join("");
}
function setPlace(p, name, value) {
  const share = Math.round(value / (lapFor(p, name)?.seconds ?? 100) * 10000) / 10000;
  if (name === "clear") clear = Math.max(.02, Math.min(.4, share));
  else if (name !== "value") p[name] = p.kind === "cross" ? Math.max(.01, Math.min(.99, share)) : +wrap(share).toFixed(4) % 1;
  else p.value = p.kind === "station" ? Math.max(1, Math.min(3600, Math.round(value))) : Math.max(SLOWEST, Math.min(100, Math.round(value)));
}
function removePlace(i) { track.splice(i, 1); picked = -1; saveTrack(); }
$("places").onclick = $("card").onclick = event => {
  const button = event.target.closest("button");
  if (!button) return;
  const i = +button.closest("[data-i]").dataset.i, p = track[i], act = button.dataset.act;
  if (button.dataset.sound != null) { hear(p.sound = button.dataset.sound); return saveTrack(); }
  if (act === "open") { picked = picked === i ? -1 : i; return draw(); }
  if (act === "remove") return removePlace(i);
  const name = act.slice(0, -1);
  setPlace(p, name, (name === "value" ? p.value : inTime(p, name)) + +button.dataset.by);
  saveTrack();
};
$("places").onchange = $("card").onchange = event => {
  const p = track[+event.target.closest("[data-i]").dataset.i], { name, value } = event.target;
  if (value !== "") setPlace(p, name, +value);
  saveTrack();
  draw();
};

/* The driving sound is made here, not in train.py: only the page can change its pace smoothly with the speed. */
let ctx, beats = [], sleigh = [], rails = [], nextBeat = 0, beat = 0, tryUntil = 0;
/* Engines are one loop each: it turns faster and louder with the speed, and idles while a drive waits. [idling loudness, slowest pitch, fastest pitch] */
const ENGINES = { heavy: [.35, .72, 1.15], diesel: [.4, .85, 1.5], electric: [.12, .6, 1.25], tram: [.12, .7, 1.25] }, engines = {};
let loading;
function speaker() { ctx ??= new AudioContext(); ctx.resume(); return ctx; }
const wake = () => { speaker(); return loading ??= loadDriving(); };
async function loadDriving() {
  const load = async name => ctx.decodeAudioData(await (await fetch(`/sounds/running/${encodeURIComponent(name)}`)).arrayBuffer());
  try {
    beats = await Promise.all([1, 2, 3, 4].map(n => load(`steam ${n}`)));
    sleigh = await Promise.all([1, 2, 3, 4].map(n => load(`sleigh ${n}`)));
    await Promise.all(Object.keys(ENGINES).map(async name => {
      const source = new AudioBufferSourceNode(ctx, { buffer: await load(name), loop: true }), gain = new GainNode(ctx, { gain: 0 });
      source.connect(gain).connect(ctx.destination);
      source.start();
      engines[name] = { gain: gain.gain, pitch: source.playbackRate };
    }));
    // the same carriage at four paces, blended by speed: bending one recording would change its tone
    rails = (await Promise.all([1, 2, 3, 4].map(n => load(`rails ${n}`)))).map((buffer, i) => {
      const source = new AudioBufferSourceNode(ctx, { buffer, loop: true }), gain = new GainNode(ctx, { gain: 0 });
      source.connect(gain).connect(ctx.destination);
      source.start();
      return { gain: gain.gain, pace: [20, 32, 45, 62][i] };
    });
  } catch { loading = null; }
}
document.addEventListener("pointerdown", () => { if (running) wake(); if (xmas() && song && !music) startMusic(); });
setInterval(() => {
  if (!rails.length) return;
  const t = ctx.currentTime, moving = Math.max(0, ...all.trains.map(k => Math.abs(k?.speed ?? 0))), speed = moving || (t < tryUntil ? 40 : 0);
  const near = rails.reduce((a, b) => Math.abs(b.pace - speed) < Math.abs(a.pace - speed) ? b : a);
  for (const one of rails) one.gain.setTargetAtTime(running === "wagons" && speed && one === near ? Math.min(1, .4 + speed / 100) : 0, t, .35);
  for (const [name, [still, low, high]] of Object.entries(ENGINES)) {
    const push = Math.min(1, speed / 80);
    engines[name].gain.setTargetAtTime(running !== name ? 0 : speed ? .5 + push * .5 : playing() ? still : 0, t, .4);
    engines[name].pitch.setTargetAtTime(low + (high - low) * push, t, .5);
  }
  const hits = { steam: beats, sleigh }[running];
  if (!hits || !speed) return;
  if (nextBeat < t) nextBeat = t + .05;
  const gap = Math.max(.24, Math.min(1.8, 26 / speed));
  for (; nextBeat < t + .3; nextBeat += gap) {
    const one = new AudioBufferSourceNode(ctx, { buffer: hits[beat++ % 4] }), level = new GainNode(ctx, { gain: running === "steam" ? .7 : .45 });
    level.gain.setTargetAtTime(0, nextBeat + gap, .04);  // each puff ends as the next one begins
    one.connect(level).connect(ctx.destination);
    one.start(nextBeat);
  }
}, 100);
$("cheering").onclick = event => {
  if (!event.target.dataset.cheer) return;
  cheering = event.target.dataset.cheer === "yes";
  keep("cheer", cheering ? "yes" : "no");
  drawPlaces();
  if (cheering) say("sound cheer");
};
$("running").onclick = async event => {
  const id = event.target.dataset.run;
  if (id == null) return;
  running = id;
  saveTrack(false, false);
  if (id) { await wake(); if (ctx) tryUntil = ctx.currentTime + 4; }
};
document.querySelectorAll("[data-place]").forEach(b => b.onclick = () => {
  // the emptiest spot, so a new sign never lands on another one
  const free = at => Math.min(1, ...track.filter(p => meets(p, cur)).map(p => nearby(atOf(p, cur), at)), Math.min(at, 1 - at) + .1);
  addPlace(b.dataset.place, [.25, .5, .75, .12, .37, .62, .87].reduce((a, c) => free(c) > free(a) + 1e-9 ? c : a));
});
$("layout").onclick = event => {
  if (!event.target.dataset.layout) return;
  layout = event.target.dataset.layout;
  picked = -1;
  // where the drawing has them, until the real times are typed in
  if (layout === "crossed" && track.filter(p => p.kind === "cross").length < 2) track = [...track.filter(p => p.kind !== "cross"), { kind: "cross", at: .55, other: .45 }, { kind: "cross", at: .8, other: .2 }];
  saveTrack();
};
/* The music box. Songs are all in the public domain. A tune is "note+octave:beats", chords go one per bar, "/" splits a bar. */
const SONGS = {
  "Jingle Bells": { pace: 176, bar: 4, bells: true, chords: "C C C F F G G C C C C F F G G C C C C C F C D G C C C C F C G C",
    tune: "G4:1 E5:1 D5:1 C5:1 G4:3 G4:.5 G4:.5 G4:1 E5:1 D5:1 C5:1 A4:4 A4:1 F5:1 E5:1 D5:1 B4:4 G5:1 G5:1 F5:1 D5:1 E5:4 G4:1 E5:1 D5:1 C5:1 G4:4 G4:1 E5:1 D5:1 C5:1 A4:3 A4:1 A4:1 F5:1 E5:1 D5:1 G5:1 G5:1 G5:1 G5:1 A5:1 G5:1 F5:1 D5:1 C5:2 G5:2 E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4" },
  "Silent Night": { pace: 92, bar: 3, chords: "C C C C G G C C F F C C F F C C G G C C C G C C",
    tune: "G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1.5 G4:.5 E4:1 G4:1.5 F4:.5 D4:1 C4:6" },
  "We Wish You a Merry Christmas": { pace: 156, bar: 3, pickup: 1, chords: "C F D G E Am G C C G D G C G G C",
    tune: "G4:1 C5:1 C5:.5 D5:.5 C5:.5 B4:.5 A4:1 A4:1 A4:1 D5:1 D5:.5 E5:.5 D5:.5 C5:.5 B4:1 G4:1 G4:1 E5:1 E5:.5 F5:.5 E5:.5 D5:.5 C5:1 A4:1 G4:.5 G4:.5 A4:1 D5:1 B4:1 C5:2 G4:1 C5:1 C5:1 C5:1 B4:2 B4:1 C5:1 B4:1 A4:1 G4:2 D5:1 E5:1 D5:1 C5:1 G5:1 G4:1 G4:.5 G4:.5 A4:1 D5:1 B4:1 C5:3" },
  "Deck the Halls": { pace: 168, bar: 4, chords: "C C G/C G/C C C G/C G/C G C G D/G C C F G/C",
    tune: "G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 D5:1.5 E5:.5 F5:1 D5:1 E5:1.5 F5:.5 G5:1 D5:1 E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1 B5:1 A5:1 G5:2 G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5:1 D5:1 C5:2" },
  "Joy to the World": { pace: 84, bar: 2, chords: "C C C/G C F G C C C C C C C G G C/F C C/G C",
    tune: "C5:1 B4:.75 A4:.25 G4:1.5 F4:.5 E4:1 D4:1 C4:1.5 G4:.5 A4:1.5 A4:.5 B4:1.5 B4:.5 C5:1.5 C5:.5 C5:.5 B4:.5 A4:.5 G4:.5 G4:.75 F4:.25 E4:.5 C5:.5 C5:.5 B4:.5 A4:.5 G4:.5 G4:.75 F4:.25 E4:.5 E4:.5 E4:.5 E4:.5 E4:.5 E4:.25 F4:.25 G4:1.5 F4:.25 E4:.25 D4:.5 D4:.5 D4:.5 D4:.25 E4:.25 F4:1.5 E4:.25 D4:.25 C4:.5 C5:1 A4:.5 G4:.75 F4:.25 E4:.5 F4:.5 E4:1 D4:1 C4:2" },
};
const STEP = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
const pitch = (name, octave) => 440 * 2 ** ((STEP[name] - 9) / 12 + octave - 4);
function score({ tune, chords, bar, pickup = 0, bells }) {
  const notes = [];
  let beat = 0;
  for (const word of tune.split(/\s+/)) {
    const [, name, octave, length] = word.match(/^([A-G]#?)(\d):([\d.]+)$/);
    notes.push({ beat, hz: pitch(name, +octave + 1), level: .5 });
    beat += +length;
  }
  chords.split(" ").forEach((cell, b) => cell.split("/").forEach((chord, h, halves) => {
    const at = pickup + b * bar + h * bar / halves.length, long = bar / halves.length, root = chord.replace("m", ""), third = chord.endsWith("m") ? 3 : 4;
    const up = n => pitch(root, 4) * 2 ** (n / 12);
    notes.push({ beat: at, hz: pitch(root, 3), level: .3 });
    for (let k = 1; k < long; k++) notes.push({ beat: at + k, hz: up([third, 7, third][(k - 1) % 3]), level: .13 });
    if (bells) for (let k = 0; k < long; k++) notes.push({ beat: at + k, bell: true, level: k % 2 ? .035 : .02 });
  }));
  return { notes: notes.sort((a, b) => a.beat - b.beat), beats: beat };
}
let song = "all", music = null;
try { song = localStorage.song ?? "all"; if (localStorage.volume) $("volume").value = localStorage.volume; } catch {}
function stopMusic() {
  if (!music) return;
  clearInterval(music.timer);
  music.out.gain.setTargetAtTime(0, ctx.currentTime, .12);
  music = null;
}
function startMusic() {
  stopMusic();
  if (!song) return;
  const c = speaker(), out = new GainNode(c, { gain: 0 }), room = new ConvolverNode(c), wet = new GainNode(c, { gain: .3 });
  const echo = new AudioBuffer({ length: c.sampleRate * 1.6, sampleRate: c.sampleRate, numberOfChannels: 2 });
  for (const ch of [0, 1]) echo.getChannelData(ch).forEach((_, i, d) => { d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; });
  room.buffer = echo;
  out.connect(c.destination); out.connect(wet).connect(room).connect(c.destination);
  wake();  // the sleigh bells are recordings
  const names = Object.keys(SONGS), me = music = { out };
  let shake = 0, n = song === "all" ? 0 : names.indexOf(song), from = c.currentTime + .15, list, at = 0;
  if (n < 0) n = 0;
  const turnTo = () => { list = score(SONGS[names[n]]); at = 0; me.now = names[n]; };
  turnTo();
  function ring(t, { hz, level, bell }) {
    if (bell) {
      if (!sleigh.length) return;
      const s = new AudioBufferSourceNode(c, { buffer: sleigh[shake++ % 4] });
      s.connect(new GainNode(c, { gain: level * 5 })).connect(out);
      return s.start(t);
    }
    // a plucked steel tooth: a long pure tone, and overtones that die sooner
    for (const [times, share, fade] of [[1, 1, 1.5], [2, .28, .7], [4.02, .1, .25]]) {
      const o = new OscillatorNode(c, { frequency: hz * times }), g = new GainNode(c, { gain: 0 });
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * share * .8, t + .004);
      g.gain.exponentialRampToValueAtTime(.0001, t + fade);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + fade);
    }
  }
  const feed = () => {
    const beat = 60 / SONGS[names[n]].pace, quiet = all.trains.some(t => t?.dwell) ? .3 : 1;
    out.gain.setTargetAtTime(($("volume").value / 100) ** 1.5 * quiet, c.currentTime, .25);
    while (at < list.notes.length && from + list.notes[at].beat * beat < c.currentTime + 1.6) ring(Math.max(c.currentTime, from + list.notes[at].beat * beat), list.notes[at++]);
    if (at === list.notes.length) {
      from += (list.beats + 3) * beat;
      if (song === "all") n = (n + 1) % names.length;
      turnTo();
    }
  };
  feed();
  me.timer = setInterval(feed, 250);
}
function pickSong(name) {
  song = name;
  keep("song", song);
  startMusic();
  drawSongs();
}
function drawSongs() {
  $("songs").innerHTML = [["", T("No music")], ["all", T("All songs")], ...Object.keys(SONGS).map(n => [n, soundName(n)])].map(([id, name]) => `<button data-song="${id}" aria-pressed="${song === id}">${name}</button>`).join("");
  $("tune").textContent = song ? T("Music off") : T("Music");
}
$("songs").onclick = event => { const id = event.target.dataset.song; if (id != null) pickSong(id); };
$("tune").onclick = () => pickSong(song ? "" : "all");
$("volume").onchange = () => keep("volume", $("volume").value);
function setXmas(merry) {
  document.body.classList.toggle("xmas", merry);
  $("xmas").setAttribute("aria-pressed", merry);
  drawSnow();
  if (!merry) stopMusic();
  drawHeaven(); drawSongs(); draw();
}
$("xmas").onclick = () => { setXmas(!xmas()); keep("xmas", xmas() ? "yes" : "no"); if (xmas() && song) startMusic(); };
$("toys").onclick = event => { const toy = event.target.closest("[data-toy]"); if (toy) say(toy.dataset.toy === "santa" ? `sound ${SANTAS[santa++ % SANTAS.length]}` : toy.dataset.toy); };
const SANTAS = ["santa", "santa two"];  // a different laugh each time
let santa = 0;

let cheering = true;
try { cheering = localStorage.cheer !== "no"; } catch {}
// Bricks rain down when a drive reaches its end on its own.
function party() {
  if (cheering) say("sound cheer");
  if (calm.matches) return;
  for (let i = 0; i < 36; i++) {
    const b = document.createElement("span");
    b.className = "party brick";
    b.style.cssText = `left:${Math.random() * 100}vw;--brick:${["var(--red)", "var(--blue)", "#ffc629", "var(--green)"][i % 4]};--stud:3px;--wide:4px;--space:4px;--in:3px;--spin:${Math.random() * 900 - 450}deg;animation-delay:${Math.random() * .8}s`;
    b.addEventListener("animationend", () => b.remove());
    document.body.append(b);
  }
}
function setView(name) {
  document.body.classList.toggle("looping", name === "loop");
  keep("view", name);
  document.querySelectorAll("[data-view]").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === name));
  draw();
}
document.querySelectorAll("[data-view]").forEach(b => b.onclick = () => setView(b.dataset.view));

(function ride() { if (playing() || all.trains.some(t => t?.light === "blink")) { if (automatic()) drawPicture(); else { placeTrain(); rideLoop(); } } requestAnimationFrame(ride); })();

// A click on open landscape puts a new dot there: the step under it is split, and later steps keep their shape.
function spot(event) {
  const box = hills.getBoundingClientRect(), py = (event.clientY - box.top) / big, total = startOf(steps.length);
  const t = Math.round(programTime(((event.clientX - box.left) / big - left()) / scale) * 2) / 2;
  const speed = Math.max(-100, Math.min(100, snap(speedAt(py))));
  if (t < .5 || py > HEIGHT) return null;
  if (t >= total + .5) return { i: steps.length, part: t - total, t, speed };
  const i = steps.findIndex((s, k) => t < startOf(k) + s.seconds), part = t - startOf(i);
  return i < 0 || part < .5 || steps[i].seconds - part < .5 ? null : { i, part, rest: steps[i].seconds - part, t, speed };
}
function addAt({ i, part, rest, speed }) {
  const light = steps[i]?.light;
  const dot = { light, sound: steps[i]?.sound, kind: rest && steps[i].kind === "ramp" ? "ramp" : speed ? "run" : "stop", speed, seconds: part };
  if (rest) {
    steps.splice(i, 1, dot, { light, kind: steps[i].kind, speed: steps[i].speed, seconds: rest });
  } else steps.push(dot);
  open = rest ? i + 1 : i;
  draw(); save();
}
let press = null;
hills.onpointerdown = event => {
  if (event.button) return;
  const handle = event.target.closest("[data-handle]"), flag = event.target.closest("[data-flag]");
  $("ghost").innerHTML = "";
  if (handle) {
    const i = +handle.dataset.handle;
    drag = { i, x: event.clientX, y: event.clientY, seconds: steps[i].seconds, speed: steps[i].speed };
    open = Math.min(i + 1, steps.length - 1);  // a dot carries the number of the step that starts there
    draw();
  } else if (event.target.closest("[data-first]")) { open = 0; draw(); return; }
  else if (flag) drag = { flag: +flag.dataset.flag, t: +flag.dataset.t, x: event.clientX };
  else press = { x: event.clientX, y: event.clientY };
  hills.setPointerCapture(event.pointerId);
};
hills.onpointermove = event => {
  if (drag?.flag) {
    const c = calibration(), path = lapsDriven(courses[cur]), t = drag.t + (event.clientX - drag.x) / big / scale;
    const length = c.length * (path.find(p => p.t >= t) ?? path.at(-1)).at / drag.flag;
    if (t > .5 && length > 0) { lapLength = +Math.max(SLOWEST, length).toFixed(1); draw(); }
  } else if (drag) {
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return;
    drag.moved = true;
    setSeconds(drag.i, drag.seconds + (event.clientX - drag.x) / big / scale);
    if (steps[drag.i].kind !== "stop") setSpeed(drag.i, snap(speedAt(y(drag.speed) + (event.clientY - drag.y) / big)));
    draw();
  } else if (event.pointerType === "mouse") {
    const s = event.target.closest("[data-handle], [data-flag], [data-first]") ? null : spot(event);
    if (!s) return void ($("ghost").innerHTML = "");
    const x = across(s.t), a = across(startOf(s.i));
    const ease = s.rest && steps[s.i].kind === "ramp" ? s.part : Math.min(s.part, Math.abs(s.speed - before(s.i)) / PACE);
    $("ghost").innerHTML = `<path d="M${a} ${y(before(s.i))}L${a + ease * scale} ${y(s.speed)}L${x} ${y(s.speed)}${s.rest ? `L${across(s.t + s.rest)} ${y(steps[s.i].speed)}` : ""}" fill="none" style="stroke:var(--halo)" stroke-width="3" stroke-dasharray="6 6"/>
      <circle cx="${x}" cy="${y(s.speed)}" r="9" fill="#fff" stroke="#14303d" stroke-width="3"/><text x="${x}" y="${y(s.speed) - 16}" class="tag">${s.speed ? `${Math.abs(s.speed)}${s.speed < 0 ? ` ${T("backward")}` : ""}` : T("Standstill")}</text>`;
  }
};
hills.onpointerleave = () => { $("ghost").innerHTML = ""; };
hills.onpointerup = event => {
  const s = press && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 8 ? spot(event) : null;
  press = null;
  if (s) return addAt(s);
  if (drag) { drag = null; draw(); save(); }
};
hills.onpointercancel = () => { press = null; if (drag) { drag = null; draw(); save(); } };
$("start").onchange = $("gap").onchange = event => {
  const { id, value, min, max } = event.target;
  if (value !== "" && +value >= +min && +value <= +max) on(1, () => { if (id === "start") start = +value; else gap = +value; save(); });
  draw();
};
const say = text => post("/command", text).then(() => { sendError = ""; }, () => { sendError = T("That did not reach the trains. Try again."); });
$("swap").onclick = () => { yard.colors.reverse(); saveYard(); say("swap"); };  // the trains keep their colours
const learning = [];
/* What your taps changed since Play: for each train its last correction, the laps as they really went, and the lap time it counted on at first. */
const fixes = [null, null], realLaps = [[], []], firstLap = [null, null], heardAt = [0, 0], shownFix = [0, 0];
let visits = [{}, {}];
function lateText({ late, found }, short) {
  if (found) return short ? T("Found!") : T("place found");
  if (Math.abs(late) < .15) return short ? T("On time") : T("right on time");
  const by = late > 0 ? T`${Math.abs(late).toFixed(1)} s late` : T`${Math.abs(late).toFixed(1)} s early`;
  return short ? by : T`${by}, corrected`;
}
const countedLap = k => on(k, () => { const c = calibration(), speed = lapOf(k)?.speed; return c?.rate(speed) ? { speed, seconds: 1 / c.rate(speed) } : null; });
function corrected() {
  for (const k of [0, 1]) {
    const t = all.trains[k], fix = t?.fix;
    if (!fix) { if (!t || t.step != null) { fixes[k] = null; visits[k] = {}; realLaps[k] = []; shownFix[k] = 0; } if (t?.step != null) firstLap[k] ??= countedLap(k); continue; }
    if (fix[0] === shownFix[k]) continue;
    if (fix[0] < shownFix[k]) { visits[k] = {}; realLaps[k] = []; fixes[k] = null; }
    firstLap[k] ??= countedLap(k);
    const at = performance.now() - heardAt[k] < 1500 ? heardAt[k] : performance.now(), [n, spot, off] = fix, rate = on(k, () => calibration()?.rate(Math.max(30, Math.abs(t.speed))));
    const lap = Math.round(t.place - spot), last = visits[k][spot], late = rate ? -off / rate : 0;
    shownFix[k] = n;
    fixes[k] = { k, spot, late, at, found: Math.abs(off) >= .1 && !Object.keys(visits[k]).length };
    visits[k].late = (visits[k].late ?? 0) + (fixes[k].found ? 0 : late);
    visits[k].main ??= spot;
    if (spot === visits[k].main) {
      if (last && Math.abs(lap - last.lap) === 1) realLaps[k].push({ lap: Math.abs(lap), seconds: (at - last.at) / 1000, late: visits[k].late });
      visits[k].late = 0;
    }
    visits[k][spot] = { lap, at };
    if (!drag && !spotDrag && !document.activeElement?.matches("input")) drawHills();
  }
}
/* Which flag of the landscape each real lap belongs to: always the same one when a round is a whole number of laps. */
function realByFlag() {
  const found = {}, round = Math.round(roundLaps());
  if (visits[cur].main === 0 && isWhole(roundLaps())) for (const l of realLaps[cur]) found[(l.lap - 1) % round + 1] = l.seconds;
  return found;
}
/* One line that says what happens now, and one button for what is still missing. */
let nextStep = null;
const waitText = (k, a) => a.blocked || !named(a.last)?.wait ? T("until the way is free") : T`until train ${2 - k} has passed ${called(named(a.last).wait)}`;
function tellTrain(k) {
  const t = all.trains[k], a = t.auto, who = T`Train ${k + 1}`;
  if (a.held) { const s = yard.signs.find(s => s.does === "stop" && spotted[s.id]?.on && [0, a.last].includes(s.where)); return s ? T`${who} waits until nothing is at “${signName(s)}”.` : T`${who} waits for a signal.`; }
  if (a.last == null) return T`${who} drives to its first point.`;
  if (a.dwell) return T`${who} stands at ${called(named(a.last))} for ${Math.ceil(a.dwell)} s more.`;
  if (t.waiting) return T`${who} waits at ${called(named(a.last))} ${waitText(k, a)}.`;
  const next = called(named(a.next)), drives = a.skips ? T`${who} passes ${next} without doing anything this time.` : T`${who} drives to ${next}.`;
  return a.missed == null ? drives : `${T`The camera did not see it at ${called(named(a.missed))}.`} ${drives}`;
}
function tellPilot() {
  let text = "", go = null, count = "";
  const fix = fixes[cur], lap = countedLap(cur), first = firstLap[cur];
  if (automatic()) {
    const lacks = missing(), riding = all.trains.map((t, k) => t?.auto && k + 1).filter(Boolean);
    if (tracing) text = tracing.text;
    else if (painting != null) { text = painting.of ? T("Click the colour in the picture that it should look for.") : T`Click train ${painting + 1} in the picture, on a colour that only this train has.`; go = [T("Cancel"), () => { painting = null; drawYard(); }]; }
    else if (placed()) { text = T("Click anywhere in the picture where your hand or brick will be, on the track or beside it."); go = [T("Leave it here"), () => { placing = null; drawYard(); }]; }
    else if (riding.length) text = cam?.frozen ? T("The camera picture stands still. Keep this page in view.") : riding.map(k => tellTrain(k - 1)).join(" ") + yard.signs.filter(s => s.does === "go" && spotted[s.id]?.on).map(s => ` ${signName(s)}: ${signDoes(s)}.`).join("");
    else if (bending) { text = T("Drag the yellow track over yours."); go = [T("It fits"), () => { yard.placed = true; bend(false); saveYard(); }]; }
    else if (lacks) [text, ...go] = lacks;
    else text = heardFrom(all.problem) || (drivers().length > 1 ? T("Ready. Press Play.") : T("Ready. The train may stand anywhere on the track. Press Play."));
    if (!tracing && painting == null && !placed() && all.trains.some(t => t?.auto?.turned)) { text = T("The train drives the other way round than the arrows. Its points work all the same."); go = [T("Turn the arrows"), () => turnTrack(trackOf(all.trains.findIndex(t => t?.auto?.turned)))]; }
    if (go && !go[0]) go = null;
    const a = all.trains[cur]?.auto, took = yard.points.filter(p => !yard.own || p.loop === cur).map(p => a?.times[p.n] ?? lapTimes[cur][p.n]);
    if (took.length && took.every(Boolean)) { const s = took.reduce((x, y) => x + y); count = longOf(cur) ? T`Last lap ${s.toFixed(1)} s without stops, ${kmh(longOf(cur) / s).toFixed(1)} km/h.` : T`Last lap ${s.toFixed(1)} s without stops.`; }
  } else {
    if (lapStage) text = lapStage === 1 ? T`Lap test at speed ${lapPlan[0]}: tap when the train passes the mark.` : T`Lap test at speed ${lapPlan[0]}: ${Math.round((performance.now() - lapFrom) / 1000)} s so far. Tap when it passes again.`;
    else if (now.step != null) text = fix ? T`Train ${cur + 1} passed the mark ${Math.round((performance.now() - fix.at) / 1000)} s ago: ${lateText(fix)}.` : T`Train ${cur + 1} drives its program.`;
    if (lap && first && first.speed === lap.speed && fix) count = Math.abs(first.seconds - lap.seconds) < .05 ? T`It counts on ${lap.seconds.toFixed(1)} s a lap at speed ${lap.speed}, and that is right.` : T`It counted on ${first.seconds.toFixed(1)} s a lap at speed ${lap.speed}. Your taps changed that to ${lap.seconds.toFixed(1)} s.`;
  }
  write($("told"), text);
  nextStep = go?.[1];
  $("next").hidden = !go;
  if (go) write($("next"), go[0]);
  write($("counted"), count);
  tellPace();
  $("camswitch").setAttribute("aria-pressed", !!cam);
  write($("camswitch").lastChild, cam ? T("Camera is on") : T("Turn camera on"));
  const laps = automatic() ? [] : realLaps[cur], key = JSON.stringify(laps);
  if ($("reallaps").dataset.key !== key) {
    $("reallaps").dataset.key = key;
    $("reallaps").innerHTML = laps.slice(-8).reverse().map(l => `<li><b>${T`${l.seconds.toFixed(1)} s`}</b>${T`Lap ${l.lap}, ${lateText(l, true).toLowerCase()}`}</li>`).join("");
  }
}
$("next").onclick = () => nextStep?.();
let learned = "";
[...$("marks").children].forEach((button, k) => { button.onclick = () => { heardAt[k] = performance.now(); learning[k] = { taps: all.trains[k]?.taps, until: performance.now() + 1500 }; say(`${k + 1} here`); }; });
// train.py found out how much faster or slower a train really is: keep that with its laps.
function learn() {
  for (const k of [0, 1]) {
    const t = all.trains[k], was = learning[k];
    if (!was || performance.now() > was.until || !t) { learning[k] = null; continue; }
    if (t.taps === was.taps) continue;
    learning[k] = null;
    on(k, () => {
      const c = calibration(), changed = changedWhilePlaying, by = Math.round((t.tuned - 1) * 100);
      if (!c) return;
      const late = loss, whole = !byTime && steps.length > 1 && repeat > 1 && isWhole(roundLaps());
      if (t.tuned !== 1) lapLength = +(c.length / t.tuned).toFixed(1);
      loss = +t.loss.toFixed(4);
      if (whole) fitRound();
      save(was.auto);
      changedWhilePlaying = changed;  // the train already uses it
      learned = loss !== late ? T`Learned: train ${k + 1} is ${Math.abs(loss / c.rate(40)).toFixed(1)} s ${loss > 0 ? T("late") : T("early")} after each start.` : by ? T`Learned: train ${k + 1} is ${Math.abs(by)}% ${by > 0 ? T("faster") : T("slower")} than expected.` : T`Train ${k + 1} is right on time.`;
    });
    if (!drag && !spotDrag && !document.activeElement?.matches("input")) draw();
  }
}
$("lamp").lastChild.innerHTML = LIGHTS.map(l => `<button data-light="${l}">${lampName(l)}</button>`).join("");
$("lamp").onclick = event => { const l = event.target.dataset.light; if (l) say(`${cur + 1} light ${l}`); };
[0, 1].forEach(k => { $(`tab${k}`).onclick = () => {
  if (lapStage) stop();
  use(k);
  $("lapnote").textContent = "";
  canUndo();
  show(); draw(); drawYard();
}; });
function canUndo() { $("undo").disabled = !(automatic() ? yardHistory : view() === "loop" ? trackHistory : history).length; }
$("undo").onclick = () => {
  if (automatic()) undoYard();
  else if (view() === "loop") { if (trackHistory.length) { parseTrack(trackHistory.pop()); saveTrack(true); } }
  else if (history.length) { parse(history.pop()); draw(); save(true); }
};
new ResizeObserver(() => { if (hills.clientWidth) drawHills(); }).observe(hills);

function icon(i) {
  const s = steps[i], h = v => 13 - v / 100 * 10;
  return s.kind === "stop" ? '<svg viewBox="0 0 36 26"><rect x="9" y="4" width="18" height="18" rx="3" fill="var(--red)"/></svg>'
    : `<svg viewBox="0 0 36 26"><path d="M3 ${h(before(i)) + 5}${s.kind === "ramp" ? "" : `L13 ${h(s.speed) + 5}`}L33 ${h(s.speed) + 5}" fill="none" stroke="#2e8b4a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function stepper(name, label, value, by) {
  return `<fieldset class="field"><span>${label}</span><div class="pick"><button data-act="${name}-" data-by="-${by}" aria-label="${T`${label}: less`}">−</button>
    <input type="number" name="${name}" value="${value}" aria-label="${label}" inputmode="decimal"><button data-act="${name}+" data-by="${by}" aria-label="${T`${label}: more`}">+</button></div></fieldset>`;
}
/* An emoji for each sound. A sound of your own gets a note. */
const EMOJI = { whistle: "🚂", "long whistle": "🚂", "steam start": "💨", horn: "📯", "air horn": "📯", bell: "🔔", chime: "🛎️", cheer: "🎉", santa: "🎅", "santa two": "🎅", "sleigh bells": "🛷" };
const emoji = name => ` data-emo="${EMOJI[name] ?? "🎵"}"`;
const chips = (label, chosen) => `<fieldset class="field full"><span>${label}</span><div class="chips"><button data-sound="" aria-pressed="${!chosen}">${T`No sound`}</button>${[...new Set([...(all.sounds ?? []).map(n => n.toLowerCase()), chosen].filter(Boolean))]
  .map(n => `<button data-sound="${safe(n)}"${emoji(n)} aria-pressed="${n === chosen}">${safe(soundName(n))}</button>`).join("")}</div></fieldset>`;
const hear = name => { if (name && !playing()) say(`sound ${name}`); };
/* Typing ends with the press on the next button. Drawing the lists again right then would take that button away before it is released, so that waits. */
let pressed = false, typed = false;
const waiting = new Set();
document.addEventListener("pointerdown", event => { pressed = !!event.target.closest?.("button"); typed = false; }, true);
document.addEventListener("change", () => { typed = pressed; }, true);
document.addEventListener("click", () => { typed = false; }, true);
for (const name of ["pointerup", "pointercancel"]) document.addEventListener(name, () => {
  pressed = false;
  setTimeout(() => { typed = false; const now = [...waiting]; waiting.clear(); for (const work of now) work(); });
}, true);
/* A list that is drawn again takes the keyboard focus away: this gives it back to the same button. */
function refocus(boxes, work) {
  const el = document.activeElement, box = boxes.find(b => b.contains(el)), row = el?.closest?.("[data-i]")?.dataset.i, { act, sound } = el?.dataset ?? {};
  work();
  if (!box || (act ?? sound) == null) return;
  const same = act != null ? `[data-act="${act}"]` : `[data-sound="${CSS.escape(sound)}"]`;
  (box.querySelector(`[data-i="${row}"] ${same}`) ?? box.querySelector(same))?.focus({ preventScroll: true });
}
function draw() {
  if (typed) return void waiting.add(draw);
  link();
  const standing = !before(open >= 0 ? open + 1 : steps.length);
  document.querySelector("[data-add=down]").disabled = standing;
  refocus([$("steps")], () => { $("steps").innerHTML = steps.map((s, i) => `<li class="${i === open ? "open" : ""}" data-i="${i}">
    <button class="step" data-act="open${i}" aria-expanded="${i === open}"><span class="number">${i + 1}</span>${icon(i)}<span class="name">${title(i)}</span><span class="extra">${[s.sound && safe(soundName(s.sound).toLowerCase()), s.light !== (steps[i - 1]?.light ?? "on") ? T`light ${lampName(s.light).toLowerCase()}` : ""].filter(Boolean).join(", ")}</span><span>${T`${+s.seconds.toFixed(1)} s`}</span></button>
    ${i !== open ? "" : `<div class="edit">${s.kind === "stop" ? "" : stepper("speed", s.kind === "ramp" ? T("End speed") : T("Speed"), Math.abs(s.speed), 5)}${stepper("time", T("Seconds"), +s.seconds.toFixed(1), 1)}
      ${s.kind === "stop" ? "" : `<fieldset class="field"><span>${T`Direction`}</span><div class="pick"><button data-act="forward" aria-pressed="${s.speed >= 0}">${T`Forward`}</button><button data-act="backward" aria-pressed="${s.speed < 0}">${T`Backward`}</button></div></fieldset>`}
      <fieldset class="field"><span>${T`Light`}</span><div class="pick">${LIGHTS.map(l => `<button data-act="light ${l}" aria-pressed="${s.light === l}">${lampName(l)}</button>`).join("")}</div></fieldset>
      ${chips(T("Sound when this step starts"), s.sound)}
      <div class="pick order"><button data-act="earlier" ${i ? "" : "disabled"}>${T`Earlier`}</button><button data-act="later" ${i < steps.length - 1 ? "" : "disabled"}>${T`Later`}</button><button data-act="remove" data-ic="bin">${T`Remove`}</button></div></div>`}</li>`).join(""); });
  $("times").textContent = repeat === Infinity || repeat === 1 ? T("1 time") : T`${repeat} times`;
  $("times").setAttribute("aria-pressed", repeat !== Infinity);
  $("forever").setAttribute("aria-pressed", repeat === Infinity);
  const round = steps.length > 1 && repeat > 1 && calibration() ? roundLaps() : 0, near1 = Math.max(1, Math.round(round));
  $("pacing").hidden = steps.length < 2 || !calibration();
  $("byplace").setAttribute("aria-pressed", !byTime);
  $("bytime").setAttribute("aria-pressed", byTime);
  $("fit").hidden = byTime || round <= .5 || isWhole(round);
  write($("fit"), T`Make a round exactly ${near1 > 1 ? T`${near1} laps` : T("1 lap")}`);
  $("fit").dataset.tip = T`A round is ${round.toFixed(2)} laps now, so its steps come a little further along the loop each time.`;
  $("less").disabled = repeat === Infinity || repeat === 1;
  $("more").disabled = repeat === Infinity;
  const onLoopView = view() === "loop";
  $("hint").textContent = steps.length ? "" : onLoopView ? T`Train ${cur + 1} has no program yet. Build one under Program.` : T("Click the landscape to add your first step.");
  $("how").dataset.tip = onLoopView ? T("Click the track to add a STOP house. Click a sign to change it, drag it to move it, or press Backspace to delete it.")
    : `${T("Click the landscape to add a step; the train changes speed gently by itself. Drag a dot: up is faster, right is longer. Click a number and press Backspace to delete that step.")} ${calibration() ? T("If the train finishes a lap earlier or later than its yellow flag, drag the flag.") : T("Set the lap time to see where each lap ends.")}`;
  canUndo();
  drawHills();
  const weak = steps.findIndex(s => s.speed && Math.abs(s.speed) < SLOWEST);
  if (weak >= 0) $("lapinfo").textContent = T`Step ${weak + 1} is slower than ${SLOWEST}. The train may stall there, and then its place is lost.`;
  else if (track.some(p => meets(p, cur)) && !calibration()) $("lapinfo").textContent = T`Train ${cur + 1} will pass every sign until it has a lap time.`;
  else if (view() === "loop") $("lapinfo").textContent = layout === "1" && track.length && P[1 - cur].steps.length ? T("Both trains use these.") : "";
  drawLoop();
  refocus([$("places"), $("card")], drawPlaces);
  drawLaps();
}
function removeStep(i) {
  steps.splice(i, 1);
  open = Math.min(i, steps.length - 1);
  draw(); save();
}
$("steps").onclick = event => {
  const button = event.target.closest("button");
  if (!button) return;
  const i = +button.closest("li").dataset.i, s = steps[i], act = button.dataset.act;
  if (button.dataset.sound != null) { hear(s.sound = button.dataset.sound); draw(); return save(); }
  if (act.startsWith("open")) { open = open === i ? -1 : i; return draw(); }
  if (act.startsWith("speed")) setSpeed(i, Math.sign(s.speed || 1) * Math.max(0, Math.abs(s.speed) + +button.dataset.by));
  if (act.startsWith("time")) setSeconds(i, s.seconds + +button.dataset.by);
  if (act.startsWith("light")) {
    // later steps that shared this light follow it, up to the next change
    const old = s.light;
    for (let j = i; j < steps.length && steps[j].light === old; j++) steps[j].light = act.slice(6);
  }
  if (act === "forward") setSpeed(i, Math.abs(s.speed));
  if (act === "backward") setSpeed(i, -(Math.abs(s.speed) || 30));
  if (act === "remove") return removeStep(i);
  if (act === "earlier" || act === "later") { open = i + (act === "later" ? 1 : -1); steps.splice(open, 0, ...steps.splice(i, 1)); }
  draw(); save();
};
$("steps").onchange = event => {
  const i = +event.target.closest("li").dataset.i, value = +event.target.value;
  if (event.target.value !== "" && value >= 0) {
    if (event.target.name === "speed") setSpeed(i, steps[i].speed < 0 ? -value : value);
    else setSeconds(i, value);
    save();
  }
  draw();
};
document.querySelectorAll("[data-add]").forEach(button => button.onclick = () => {
  const at = open >= 0 ? open + 1 : steps.length, speed = before(at), way = speed < 0 ? -1 : 1;
  const ramp = (to, seconds) => ({ kind: "ramp", speed: to, seconds });
  const halt = still => ({ kind: "stop", speed: 0, seconds: Math.ceil(Math.abs(speed) / PACE) + still });
  const last = steps.slice(0, at).findLast(s => s.speed)?.speed ?? -40;
  const added = {
    up: () => [ramp(way * Math.min(100, Math.abs(speed) + 40), 5)],
    run: () => [{ kind: "run", speed: speed || Math.abs(last), seconds: 10 }],
    down: () => [ramp(0, 4)],
    stop: () => [halt(3)],
    back: () => [...(speed ? [halt(1)] : []), { kind: "run", speed: -last, seconds: 10 }],
  }[button.dataset.add]();
  steps.splice(at, 0, ...added);
  open = at + added.length - 1;
  draw(); save();
});
$("times").onclick = () => { if (repeat === Infinity) repeat = 1; draw(); save(); };
$("less").onclick = () => { repeat--; draw(); save(); };
$("more").onclick = () => { repeat++; draw(); save(); };
$("byplace").onclick = $("bytime").onclick = event => { byTime = event.target.id === "bytime"; draw(); save(); };
$("fit").onclick = () => { fitRound(); draw(); save(); };
$("forever").onclick = () => { repeat = Infinity; draw(); save(); };

let playedAt = 0;
$("play").onclick = async () => {
  if (automatic()) return playAuto();
  if (lapStage) lapTo(0, T("Lap timing cancelled."));
  const count = stops;
  try {
    await saving;
    if (count === stops) await post("/command", "play");
    sendError = learned = ""; changedWhilePlaying = false;
    playedAt = performance.now(); firstLap.fill(null);
  } catch { sendError = T("Play did not reach the trains. Try again."); }
};
async function stop() {
  stops++;
  stoppedAt = performance.now();
  changedWhilePlaying = false;
  if (lapStage) lapTo(0, T("Lap timing cancelled."));
  if (tracing) { tracing = null; drawYard(); }
  try { await post("/command", "s"); sendError = ""; }
  catch { sendError = T("Stop did not reach the trains. Use their green buttons."); }
}
$("stop").onclick = stop;
document.addEventListener("keydown", event => {
  if (event.key === "Escape") return stop();
  if (event.target.matches("input, select") || event.target.closest("[popover]") || document.querySelector("dialog[open]")) return;
  if (event.key === " " && lapStage && event.target !== $("tap")) { event.preventDefault(); document.activeElement?.blur(); if (!event.repeat) $("tap").click(); return; }
  if (event.key === " " && watchFrom != null) { event.preventDefault(); document.activeElement?.blur(); if (!event.repeat) watchPress("watchnote", event.timeStamp); return; }
  if (event.key.toLowerCase() === "z" && (event.metaKey || event.ctrlKey) && !event.shiftKey) { event.preventDefault(); return $("undo").click(); }
  if (event.key !== "Backspace" && event.key !== "Delete" || event.repeat || drag || spotDrag) return;
  if (automatic()) removeBent() || removePoint();
  else if (view() === "loop") { if (track[picked] && shown(track[picked])) removePlace(picked); }
  else if (steps[open]) removeStep(open);
});

const newestLaps = () => [...new Map(laps.map(l => [l.speed, l])).values()];
function drawLaps() {
  const timed = newestLaps();
  showTimes();
  const act = $("timed").contains(document.activeElement) && document.activeElement.dataset.act;
  $("load").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.load === load));
  $("lapwho").textContent = T`Lap time of train ${cur + 1}`;
  $("timed").innerHTML = timed.map(l => `<div class="edit" data-speed="${l.speed}">${stepper(`lap ${l.speed} `, T`Lap at ${l.speed}, seconds`, lapSeconds(l), .1)}<button data-act="remove" aria-label="${T`Remove the lap at ${l.speed}`}" data-tip="${T`Remove`}">×</button></div>`).join("");
  if (act) document.querySelector(`#timed [data-act="${act}"]`)?.focus({ preventScroll: true });
  if (lapStage) return;
  const odd = [...timed].sort((a, b) => a.speed - b.speed).find((l, i, list) => list.slice(0, i).some(slower => slower.seconds <= l.seconds));
  if (timed.length === 1) $("lapspeed").value = timed[0].speed < 60 ? timed[0].speed + 20 : timed[0].speed - 20;
  $("lapnote").textContent = odd ? T`The lap at speed ${odd.speed} takes as long as a slower one, so it is not used. Time it again.` : "";
}
// A dragged flag corrects the length of the loop, and with it these times.
const lapSeconds = l => lapLength ? +(1 / calibration().rate(l.speed)).toFixed(1) : l.seconds;
// null removes the lap. The newest measurement or typed time replaces an older correction.
function setLap(speed, seconds) {
  const others = newestLaps().filter(l => l.speed !== speed).map(l => ({ speed: l.speed, seconds: lapSeconds(l) }));
  laps = seconds ? [...others, { speed, seconds: +Math.max(1, Math.min(600, seconds)).toFixed(1) }].sort((a, b) => a.speed - b.speed) : others;
  lapLength = null; loss = 0;
  $("lapnote").textContent = "";
  draw(); save();
}
$("timed").onclick = event => {
  const button = event.target.closest("button"), speed = +button?.closest("[data-speed]").dataset.speed;
  if (!button) return;
  setLap(speed, button.dataset.by ? lapSeconds(newestLaps().find(l => l.speed === speed)) + +button.dataset.by : null);
};
$("timed").onchange = event => {
  if (+event.target.value > 0) setLap(+event.target.closest("[data-speed]").dataset.speed, +event.target.value);
  else draw();
};
const newSpeed = () => $("lapspeed").value = Math.max(SLOWEST, Math.min(100, Math.round(+$("lapspeed").value) || 50));
$("typelap").onclick = () => {
  const speed = +newSpeed(), c = calibration();
  // start from the best guess, ready to be typed over
  if (!newestLaps().some(l => l.speed === speed)) setLap(speed, c?.rate(speed) ? 1 / c.rate(speed) : 10);
  document.querySelector(`#timed [data-speed="${speed}"] input`).select();
};

// Lap timing: two taps as the train passes the same mark, so the slow start is not counted.
let lapStage = 0, lapFrom = 0, lapPlan = [], lapKind = "";
function lapTo(stage, text) {
  lapStage = stage;
  $("tap").hidden = !stage;
  $("tap").textContent = ["", T("Tap when it passes the mark"), T("Tap when it passes the mark again")][stage];
  $("lap").hidden = $("lap1").hidden = $("lap3").hidden = stage > 0;
  $("load").querySelectorAll("button").forEach(b => { b.disabled = stage > 0; });
  $("lapspeed").disabled = $("typelap").disabled = stage > 0;
  $("lapnote").textContent = text;
}
async function nextLap(first) {
  const left = lapPlan.length > 1 ? `${T`${lapPlan.length} laps to measure.`} ` : "";
  lapTo(1, left + (first ? T("Take the other train off the loop, and pick a mark beside the track. Let the train get up to speed first. The space bar also taps.") : T`Now at speed ${lapPlan[0]}. Wait until it passes the mark.`));
  try { await post("/command", `${cur + 1} ${lapPlan[0]}`); sendError = ""; }
  catch { sendError = T("Start did not reach the train. Try again."); lapTo(0, ""); }
}
$("lap").onclick = () => { lapKind = ""; lapPlan = [+newSpeed()]; nextLap(true); };
$("lap3").onclick = () => { lapKind = "all"; lapPlan = [30, 50, 60]; nextLap(true); };
$("lap1").onclick = () => { lapKind = "check"; lapPlan = [50]; nextLap(true); };
/* More load makes a train slower by about the same amount at every speed, so one lap is enough to move all its times. */
function shiftLaps(speed, seconds) {
  seconds = Math.max(1, Math.min(600, seconds));
  const c = calibration(), more = 1 / seconds - c.rate(speed), by = Math.round(more / c.rate(speed) * 100);
  const timed = newestLaps().filter(l => l.speed !== speed).map(l => ({ speed: l.speed, seconds: +(1 / Math.max(c.rate(l.speed) * .3, c.rate(l.speed) + more)).toFixed(1) }));
  laps = [...timed, { speed, seconds: +seconds.toFixed(1) }].sort((a, b) => a.speed - b.speed);
  lapLength = null;
  draw(); save();
  $("lapnote").textContent = by ? T`${Math.abs(by)}% ${by > 0 ? T("faster") : T("slower")} than before at speed ${speed}. All times for this load are adjusted.` : T("The times for this load are still right.");
}
$("load").onclick = event => {
  const next = event.target.dataset.load;
  if (!next || next === load) return;
  kept[load] = { laps, lapLength, loss };
  const known = kept[next]?.laps.length;
  if (known) ({ laps, lapLength, loss } = kept[next]); else laps = [...laps];
  delete kept[next];
  load = next;
  draw(); save();
  if (!known && laps.length) $("lapnote").textContent = T("No times for this load yet, so it starts with the ones you had. Do the quick check now.");
};
$("tap").onclick = event => tapLap(event.timeStamp);
function tapLap(at) {
  if (!lapStage) return;
  if (lapStage === 1) {
    lapFrom = at;
    return lapTo(2, T`Timing the lap at speed ${lapPlan[0]}.`);
  }
  const seconds = (at - lapFrom) / 1000, speed = lapPlan.shift();
  if (!lapPlan.length) { lapTo(0, ""); stop(); }
  if (lapKind === "check" && calibration()) return shiftLaps(speed, seconds);
  if (lapKind === "all" && !lapPlan.length) laps = laps.filter(l => [30, 50, 60].includes(l.speed));  // older laps at other speeds would only blur it
  setLap(speed, seconds);
  if (lapPlan.length) nextLap();
}

/* Automatic: a track drawn over the camera picture, and points on it where things happen. train.py drives from point to point; this page only tells it which point a train reaches.
   yard: {shapes: for each track its bends [x, y] as shares of the picture, own: each train has its own track, points: in driving order {n: its number, which it keeps, at: share of the drawn track, loop, speed or null, stop, wait: the point the other train must have passed, or null,
   light, only: train or null, sound, after and leaving: light and sound when it drives on after a stop}, start: first speed, colors: for each train up to 3 of [r, g, b, how light the picture was], cam: name, long and long2: the lengths of the tracks in cm or null, pieces: for each track how many of each of PIECES, size and need: of a point, who: "1", "2" or "both", placed,
   looks: {n: what this one point has different: size, need, see: "move", "color" or "both", color},
   signs: signals beside the track [{id, x, y, size, need, see: "any" or "color", color, name, does: "stop" or "go", where: the number of a point, or 0 for everywhere}]}. */
const PICTURE = 1000, BITS = 24, eye = $("eye"), field = $("yard");
const circle = (x, y, rx, ry) => Array.from({ length: 8 }, (_, i) => [x - rx * Math.sin(i * Math.PI / 4), y + ry * Math.cos(i * Math.PI / 4)]);
const SHAPES = { oval: () => circle(.5, .5, .33, .33), corner: () => [[.5, .85], [.2, .82], [.15, .5], [.2, .18], [.4, .16], [.5, .42], [.8, .5], [.83, .8]], eight: () => [[.5, .5], [.3, .22], [.13, .5], [.3, .78], [.5, .5], [.7, .22], [.87, .5], [.7, .78]] };
const FRESH = () => ({ shapes: [SHAPES.oval(), circle(.5, .5, .2, .2)], own: false, points: [], start: 40, colors: [[], []], cam: "", long: null, long2: null, pieces: [[], []], size: .05, need: .15, who: "both", placed: false, looks: {}, signs: [] });
let yard = FRESH(), yardSaved = null, yardEdit = 0, yardHistory = [], chosen = null, bending = false, bent = -1, painting = null, placing = null, held = null, tracing = null, cam = null, camTrouble = "", behind = [null, null], toldBehind = [false, false];  // told: chosen by hand, so the camera does not change it until the next drive
const lapTimes = [{}, {}];  // seconds from each point to the next, kept after a stop
const inside = (v, edge = .02) => Math.max(edge, Math.min(1 - edge, v)), ratio = () => eye.videoWidth / eye.videoHeight || 16 / 9;
const placed = () => yard.signs.find(s => s.id === placing);  // the new signal that still needs its place in the picture
/* How the camera looks at a point or a signal. */
const lookOf = o => o.does ? o : { size: yard.size, need: yard.need, see: "move", ...yard.looks[o.n] };
const setLook = (o, change) => Object.assign(o.does ? o : yard.looks[o.n] ??= {}, change);
const byOrder = () => yard.points.sort((a, b) => a.loop - b.loop || a.at - b.at);
const drivers = () => [0, 1].filter(k => all.trains[k] && (yard.who === "both" || !all.trains[1 - k] || yard.who === String(k + 1)));
const PASSES = [["1 1", T("Every pass"), ""], ["1 2", T("1st of 2"), T("1st of 2 passes")], ["2 2", T("2nd of 2"), T("2nd of 2 passes")], ["3 3", T("Every 3rd"), T("every 3rd pass")]];
const passes = p => PASSES.find(([v]) => v === `${p.turn} ${p.every}`)?.[2] ?? T`pass ${p.turn} of ${p.every}`;
const called = p => p?.name || (p ? T`“${pointName(p)}”` : T("the next point"));  // "n" only links a point to the train program, people never see it
const safe = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);
/* A small picture of what a point does, around 0,0 and 16 wide. */
function symbol(p) {
  const kind = kindOf(p), line = d => `<path d="${d}" fill="none" stroke="#14303d" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>`;
  return kind === "stop" ? `<rect x="-6.500" y="-6.500" width="13" height="13" rx="2.500" fill="var(--red)"/>`
    : kind === "slow" ? line("M-6-6 0-1 6-6M-6 2 0 7 6 2") : kind === "fast" ? line("M-6-2 0-7 6-2M-6 6 0 1 6 6")
    : p.sound ? `<path d="M-2 5V-7L6-8.500V3" fill="none" stroke="#14303d" stroke-width="2.500" stroke-linejoin="round"/><circle cx="-4.500" cy="5.500" r="3.200" fill="#14303d"/><circle cx="3.500" cy="3.500" r="3.200" fill="#14303d"/>`
    : p.light ? `<circle r="3.500" fill="#14303d"/>${line("M0-8V-7.500M0 8V7.500M-8 0H-7.500M8 0H7.500M-5.700-5.700-5.400-5.400M5.700 5.700 5.400 5.400M-5.700 5.700-5.400 5.400M5.700-5.700 5.400-5.400")}` : `<circle r="3.500" fill="#14303d"/>`;
}
const named = n => yard.points.find(p => p.n === n);
const signName = s => s.name || (s.does === "stop" ? T("Stop signal") : T("Green signal"));
const signDoes = s => { const at = named(s.where); return s.does === "stop" ? at ? T`trains stop at ${called(at)}` : T("all trains stop") : at ? T`no stop at ${called(at)}` : T("no stops at all"); };
const signPicture = s => s.does === "stop" ? `<path d="M-4-9h8l5 5v8l-5 5h-8l-5-5v-8z" fill="var(--red)"/><path d="M-4.500 0h9" stroke="#fff" stroke-width="3" stroke-linecap="round"/>` : `<circle r="9" fill="var(--green)"/><path d="M-2.500-4.500 4.500 0l-7 4.500z" fill="#fff"/>`;
const pointText = p => `point ${p.n}${p.loop ? " on 2" : ""} at ${p.at.toFixed(5)}${p.speed ? ` speed ${p.speed}` : ""}${p.stop ? ` stop ${p.stop}` : ""}${p.wait ? ` wait ${p.wait.n}` : ""}${p.light ? ` light ${p.light}` : ""}${p.only != null ? ` only ${p.only + 1}` : ""}${p.every > 1 ? ` pass ${p.turn} of ${p.every}` : ""}${p.stop && p.after ? ` after ${p.after}` : ""}${p.stop && p.leaving ? ` leaving ${p.leaving}` : ""}${p.name ? ` name "${p.name}"` : ""}${p.sound ? ` sound ${p.sound}` : ""}\n`;
function yardText() {
  byOrder();
  for (const n in yard.looks) if (!named(+n)) delete yard.looks[n];
  for (const s of yard.signs) if (!named(s.where)) s.where = 0;
  const { points, start, own, ...rest } = yard;
  return `start ${start}\n${own ? "tracks 2\n" : ""}${points.map(pointText).join("")}# page ${JSON.stringify(rest, (key, v) => typeof v === "number" ? +v.toFixed(4) : v)}\n`;
}
function parseYard(text) {
  const fresh = FRESH(), was = chosen?.n, sign = chosen?.id;
  try { Object.assign(fresh, JSON.parse(text.match(/^# page (.+)$/m)[1])); } catch {}
  yard = fresh;
  yard.own = /^tracks 2/m.test(text);
  yard.start = +(text.match(/^start (\d+)/m)?.[1] ?? 40);
  for (const [, n, two, at, speed, stop, wait, light, only, turn, every, after, leaving, name, sound] of text.matchAll(/^point(?: (\d+))?( on 2)? at ([\d.]+)(?: speed (\d+))?(?: stop ([\d.]+))?(?: wait (\d+))?(?: light (on|dim|blink|off))?(?: only ([12]))?(?: pass ([1-9]) of ([1-9]))?(?: after (on|dim|blink|off))?(?: leaving (.+?))?(?: name "([^"]+)")?(?: sound (.+?))?(?: say .+)?$/gm))
    yard.points.push({ n: +(n ?? yard.points.length + 1), at: +at, loop: two ? 1 : 0, speed: speed ? +speed : null, stop: +(stop ?? 0), wait: wait ? +wait : null, light: light ?? "", only: only ? only - 1 : null, after: after ?? "", leaving: leaving ?? "", turn: +(turn ?? 1), every: +(every ?? 1), name: name ?? "", sound: sound ?? "" });
  for (const p of yard.points) p.wait = named(p.wait) ?? null;
  behind = behind.map(n => named(n) ? n : null);
  yard.signs = yard.signs.slice(0, 8).map((s, i) => ({ id: i + 1, x: +s.x, y: +s.y, size: +s.size, need: +s.need, see: s.see === "color" && s.color ? "color" : "any", color: s.color ?? null, name: String(s.name ?? ""), does: s.does === "go" ? "go" : "stop", where: +s.where || 0 }));
  chosen = named(was) ?? yard.signs.find(s => s.id === sign) ?? null;
}
const ringsOf = text => (text ?? "").split("\n").filter(l => /^(point|tracks)/.test(l)).map(l => /^(tracks|point( \d+)?( on 2)?)/.exec(l)[0]).join();
function saveYard(undoing) {
  const text = yardText();
  if (text !== yardSaved) {
    if (!undoing && yardSaved !== null) yardHistory.push(yardSaved);
    if (ringsOf(text) !== ringsOf(yardSaved)) { lapTimes[0] = {}; lapTimes[1] = {}; behind = [null, null]; toldBehind = [false, false]; }
    yardSaved = text;
    yardEdit = Date.now();
    store(() => post("/auto", text).then(() => playing() ? post("/command", "points") : null));
  }
  drawYard(); show();
}
function undoYard() { if (yardHistory.length) { parseYard(yardHistory.pop()); saveYard(true); } }

/* The length of the track, from its pieces or measured, and speeds from it. Lengths in cm along the middle of the track: 0.8 cm a stud, curves with a radius of 40 studs, 22.5 degrees each. */
const PIECES = [[T("Straight"), 12.8, "M8 20H44"], [T("Curve"), 40 * .8 * Math.PI / 8, "M8 28Q30 28 44 12"], [T("Switch"), 25.6, "M4 26H48M4 26Q30 26 46 10"], [T("Crossing"), 12.8, "M8 20H44M26 4V36"], [T("Small bendable piece"), 3.2, "M20 21Q26 17 32 19"]];
const FULL = 38;  // the rails are 3.75 cm apart, real ones 143.5 cm
const trackOf = k => automatic() ? (yard.own ? k : 0) : loopOf(k);
const lengthOf = loop => loop ? yard.long2 : yard.long, longOf = k => lengthOf(trackOf(k)), kmh = cms => cms * .036;
const counts = loop => PIECES.map((_, i) => Math.max(0, Math.min(999, Math.round(+yard.pieces?.[loop]?.[i] || 0))));
const laid = loop => counts(loop).reduce((sum, n, i) => sum + n * PIECES[i][1], 0);
let laying = 0;
/* cm a second of a train now: from the last time over this part of the track, else from the timed laps. */
function paceOf(k) {
  const t = all.trains[k], long = longOf(k), a = t?.auto;
  if (!long || !t?.speed) return null;
  const from = a && !a.dwell && !a.held && named(a.last), took = from && lapTimes[k][from.n];
  if (took) { const n = yard.points.filter(p => p.loop === from.loop); return long * (wrap(n[(n.indexOf(from) + 1) % n.length].at - from.at) || 1) / took; }
  return k === cur ? long * (calibration()?.rate(t.speed) ?? 0) || null : null;
}
function tellPace() {
  const v = paceOf(cur);
  $("pace").hidden = !v;
  if (v) write($("pace"), T`${kmh(v).toFixed(1)} km/h, a real train ${Math.round(kmh(v) * FULL)} km/h`);
}
function drawPieces() {
  const two = yard.own || layout !== "1", long = lengthOf(laying), sum = laid(laying), c = calibration();
  if (!two) laying = 0;
  $("whichtrack").hidden = !two;
  $("whichtrack").querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", k === laying));
  if (!$("piecelist").children.length) $("piecelist").innerHTML = PIECES.map(([name, cm, d], i) => `<li><svg viewBox="0 0 52 40" aria-hidden="true"><path d="${d}" stroke="#6b4a2f" stroke-width="15" stroke-dasharray="3 4"/><path d="${d}" stroke="#4d5b61" stroke-width="10"/><path d="${d}" stroke="#fff" stroke-width="6"/></svg><span>${name}<small>${T`${cm.toFixed(1)} cm`}</small></span><div class="pick"><button data-piece="${i}" data-by="-1" aria-label="${T`One less: ${name}`}">−</button><input type="number" min="0" max="999" data-piece="${i}" aria-label="${name}"><button data-piece="${i}" data-by="1" aria-label="${T`One more: ${name}`}">+</button></div></li>`).join("");
  counts(laying).forEach((n, i) => { const box = $("piecelist").querySelector(`input[data-piece="${i}"]`); if (document.activeElement !== box) box.value = n; });
  if (document.activeElement !== $("long")) $("long").value = long ? Math.round(long) : "";
  write($("tracklong"), long ? T`${(long / 100).toFixed(1)} m long, ${Math.round(long / 100 * FULL)} m for a real train` : T("Count the pieces, or type the length."));
  $("bypieces").hidden = !sum || Math.abs(sum - (long ?? 0)) < 1;
  write($("bypieces"), T`Use the pieces: ${Math.round(sum)} cm`);
  // timed laps belong to the shown train and the loop it drives on in Manual
  const known = long && c && (layout === "1" || loopOf(cur) === laying);
  $("paces").innerHTML = known ? `<tr><th>${T("Speed")}</th><th>${T("On your track")}</th><th>${T("Real train")}</th></tr>` + [30, 50, 65, 80, 100].map(p => [p, kmh(long * c.rate(p))]).map(([p, v]) => `<tr><td>${p}</td><td>${T`${v.toFixed(1)} km/h`}</td><td>${T`${Math.round(v * FULL)} km/h`}</td></tr>`).join("") : "";
  write($("pacenote"), known ? "" : long ? T("Time a lap in Manual and the speeds show here. In Automatic they show while the train drives.") : "");
}
function countPiece(i, n) {
  const now = counts(laying);
  now[i] = Math.max(0, Math.min(999, Math.round(n) || 0));
  yard.pieces = [0, 1].map(k => k === laying ? now : counts(k));
  setLong(laid(laying));
}
const setLong = cm => { yard[laying ? "long2" : "long"] = cm > 0 ? Math.min(99999, +cm.toFixed(1)) : null; saveYard(); drawPieces(); };
$("piecelist").onclick = ({ target }) => { const { piece, by } = target.dataset; if (by) countPiece(+piece, counts(laying)[piece] + +by); };
$("piecelist").onchange = ({ target }) => countPiece(+target.dataset.piece, +target.value);
$("long").onchange = ({ target }) => setLong(+target.value);
$("bypieces").onclick = () => setLong(laid(laying));
$("whichtrack").onclick = ({ target }) => { if (target.dataset.k) { laying = +target.dataset.k; drawPieces(); } };

/* The drawn track: a smooth closed line through its bends. Lengths are in thousandths of the width of the picture. */
const curves = [];
function curve(k) {
  const bends = yard.shapes[k], key = JSON.stringify(bends) + ratio(), n = bends.length;
  if (curves[k]?.key === key) return curves[k];
  const spots = [], far = [0];
  for (let i = 0; i < n * BITS; i++) {
    const j = Math.floor(i / BITS), t = i % BITS / BITS, [a, b, c, d] = [j + n - 1, j, j + 1, j + 2].map(m => bends[m % n]);
    spots.push([0, 1].map(v => (b[v] + t * (c[v] - a[v]) / 2 + t * t * (a[v] - 2.5 * b[v] + 2 * c[v] - d[v] / 2) + t ** 3 * (1.5 * (b[v] - c[v]) + (d[v] - a[v]) / 2)) * (v ? PICTURE / ratio() : PICTURE)));
  }
  spots.push(spots[0]);
  for (let i = 1; i < spots.length; i++) far.push(far[i - 1] + Math.hypot(spots[i][0] - spots[i - 1][0], spots[i][1] - spots[i - 1][1]));
  return curves[k] = { key, spots, far, total: far.at(-1) || 1 };
}
const bitOf = (c, at) => { const s = wrap(at) * c.total; let i = 1; while (i < c.far.length - 1 && c.far[i] < s) i++; return i - 1 + (s - c.far[i - 1]) / (c.far[i] - c.far[i - 1] || 1); };
const shareAt = (c, bit) => { const i = Math.min(c.far.length - 2, Math.floor(bit)); return Math.min(.99999, (c.far[i] + (bit - i) * (c.far[i + 1] - c.far[i])) / c.total); };
function onTrack(k, at) {
  const c = curve(k), bit = bitOf(c, at), i = Math.floor(bit), [a, b] = [c.spots[i], c.spots[i + 1] ?? c.spots[1]], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x: a[0] + (b[0] - a[0]) * (bit - i), y: a[1] + (b[1] - a[1]) * (bit - i), dx: (b[0] - a[0]) / long, dy: (b[1] - a[1]) / long };
}
/* The nearest place on a track. "near" keeps it on the same arm where the track crosses itself. */
function onLine(k, x, y, near = null) {
  const c = curve(k);
  let best = { off: Infinity };
  c.spots.slice(0, -1).forEach(([a, b], i) => { const at = c.far[i] / c.total, off = Math.hypot(a - x, b - y), cost = off + (near == null ? 0 : nearby(at, near) * 600); if (!(cost >= best.cost)) best = { at, off, cost }; });
  return { k, ...best };
}
const between = (k, from, to) => { const c = curve(k), long = wrap(to - from) || 1, n = Math.max(2, Math.ceil(long * 160)); return Array.from({ length: n + 1 }, (_, i) => { const p = onTrack(k, from + long * i / n); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join("L"); };
/* Changes the bends while the points stay between the same bends, so they follow when the camera has moved. */
function reshape(k, change) {
  const old = curve(k), bits = yard.points.filter(p => p.loop === k).map(p => [p, bitOf(old, p.at)]);
  change();
  const c = curve(k);
  for (const [p, bit] of bits) p.at = shareAt(c, bit);
}
/* The same when the number of bends changes: each point goes to the nearest place on the new line. */
function redraw(k, bends) {
  const there = yard.points.filter(p => p.loop === k).map(p => [p, onTrack(k, p.at), p.at]);
  yard.shapes[k] = bends;
  for (const [p, { x, y }, at] of there) p.at = onLine(k, x, y, at).at;
}
const loopNow = () => yard.own ? cur : 0;
const loopsNow = () => yard.own ? [0, 1] : [0];

const arriving = i => {  // the speed with which a train arrives at a point
  const p = yard.points[i], ring = yard.points.filter(o => o.loop === p.loop), at = ring.indexOf(p);
  for (let n = 1; n <= ring.length; n++) { const o = ring[(at - n + ring.length) % ring.length]; if (o.speed && o.only == null && (o.every === 1 || o.every === p.every && o.turn === p.turn)) return o.speed; }
  return yard.start;
};
const kindOf = p => { const was = arriving(yard.points.indexOf(p)); return p.stop ? "stop" : !p.speed || p.speed === was ? "" : p.speed < was ? "slow" : "fast"; };
function setKind(p, kind) {
  if (kind === kindOf(p)) return;
  const was = arriving(yard.points.indexOf(p));
  p.stop = kind === "stop" ? 5 : 0;
  if (kind === "slow") p.speed = Math.max(SLOWEST, was - 20);
  if (kind === "fast") p.speed = Math.min(100, was + 20);
  if (!kind) p.speed = null;
  saveYard();
}
function pointName(p) {
  const i = yard.points.indexOf(p), was = arriving(i), speed = p.speed && p.speed !== was;
  const does = [p.stop ? T`stop ${p.stop} s` : "", speed ? p.stop ? T`then ${p.speed}` : p.speed > was ? T`speed up to ${p.speed}` : T`slow down to ${p.speed}` : "", p.wait ? T("wait for the other train") : ""].filter(Boolean);
  return proper(does.join(", ") || (p.sound ? `♪ ${soundName(p.sound).toLowerCase()}` : p.light ? T`light ${lampName(p.light).toLowerCase()}` : p.speed ? T`speed ${p.speed}` : T("nothing yet")));
}
const extras = p => [p.sound && !pointName(p).startsWith("♪") ? `♪ ${soundName(p.sound).toLowerCase()}` : "", p.light ? T`light ${lampName(p.light).toLowerCase()}` : "", p.stop && (p.leaving || p.after) ? T`then ${[p.leaving && `♪ ${soundName(p.leaving).toLowerCase()}`, p.after && T`light ${lampName(p.after).toLowerCase()}`].filter(Boolean).join(", ")}` : "", p.only != null ? T`only train ${p.only + 1}` : "", passes(p), yard.own ? T`track ${p.loop + 1}` : ""].filter(Boolean).join(", ");
const list = (label, name, options, value) => `<fieldset class="field"><span>${label}</span><div class="pick">${options.map(([v, text, ic]) => `<button data-set="${name}" data-to="${v}"${ic ? ` data-ic="${ic}"` : ""} aria-pressed="${String(value ?? "") === v}">${text}</button>`).join("")}</div></fieldset>`;
/* What the camera looks for, how big the place is and how easily it reacts: the same for a point and a signal. */
const LEAST = .65;  // the slider shows how sensitive it is, "need" is how much must change
function eyeEditor(o) {
  const l = lookOf(o), range = (name, label, about, value, min, max, step) => `<label class="range" data-tip="${about}"><span>${label}</span><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
  return `<div class="full eyes">${list(T("The camera looks for"), "see", o.does ? [["any", T("Anything there"), "hand"], ["color", T("One colour"), "color"]] : [["move", T("Movement"), "moving"], ["color", T("One colour"), "color"], ["both", T("Both")]], l.see)}
    ${l.color ? `<button class="color" data-set="again" style="background:rgb(${l.color.slice(0, 3).map(Number)})" data-tip="${T`The colour it looks for. Click to pick another one.`}" aria-label="${T`Pick another colour`}"></button>` : ""}
    ${o.does && l.see === "any" ? `<button data-set="empty" data-tip="${T`It learns the empty place when the camera turns on. Press this when nothing lies there but the signal still sees something.`}">${T`It is empty now`}</button>` : ""}
    ${range("size", T("Size"), T("How big the area is that the camera watches here."), l.size, .02, .3, .005)}
    ${range("sense", T("Sensitivity"), T("Further right: a small change is enough. Further left: more of the area must change."), LEAST - l.need, .05, .6, .01)}
    ${!o.does && yard.looks[o.n] ? `<button data-set="same" data-tip="${T`Back to the camera settings that all points share.`}">${T`Same as all points`}</button>` : ""}</div>`;
}
function setEye(o, set, to) {
  if (set === "same") delete yard.looks[o.n];
  else if (set === "empty") { delete spotted[o.id]; return; }
  else if (set === "again" || set === "see" && (to === "color" || to === "both") && !lookOf(o).color) {
    if (!cam) return openCamera();
    painting = { of: o, see: set === "again" ? lookOf(o).see : to };
    return drawYard(), show();
  } else setLook(o, { see: to });
  painting = null;
  saveYard();
}
function signEditor(s) {
  const { x, y } = spotOf(s), covers = s.does === "stop" && s.see === "any" && loopsNow().some(k => onLine(k, x, y).off < s.size * PICTURE / 2 + 12);
  return `<div class="edit"><canvas width="96" height="96" role="img" aria-label="${T`What the camera sees at this signal`}"></canvas>
    <fieldset class="field"><span>${T`Name`}</span><div class="speech"><input type="text" name="title" maxlength="20" size="14" placeholder="${T`None`}" aria-label="${T`Name of this signal`}"></div></fieldset>
    ${list(T("While something is there"), "does", [["stop", T("Trains stop"), "stop"], ["go", T("No stops"), "go"]], s.does)}
    <div class="full">${list(T("Where it counts"), "where", [["0", T("Everywhere")], ...yard.points.map(p => [String(p.n), safe(called(p))])], s.where)}</div>
    ${eyeEditor(s)}
    ${covers ? `<p class="warn full">${T`The track runs through this place, so a train would set it off. Drag it beside the track, or let it look for one colour that your trains do not have.`}</p>` : ""}
    <div class="pick order"><button data-act="remove" data-ic="bin">${T`Remove`}</button><button data-act="open">${T`Done`}</button></div></div>`;
}
function pointEditor(p) {
  const two = all.trains.every(Boolean) || yard.own || p.wait || p.only != null;
  const speed = stepper("speed", p.stop ? T("Go on at speed") : T("Speed from here"), p.speed ?? arriving(yard.points.indexOf(p)), 5), lamps = [["", T("Keep")], ...LIGHTS.map(l => [l, lampName(l)])];
  const others = yard.points.filter(o => o !== p && !(yard.own && o.loop === p.loop));
  return `<div class="edit"><canvas width="96" height="96" role="img" aria-label="${T`What the camera sees at this point`}"></canvas>
    <fieldset class="field"><span>${T`Name`}</span><div class="speech"><input type="text" name="title" maxlength="20" size="14" placeholder="${T`None`}" aria-label="${T`Name of this point`}"></div></fieldset>
    ${list(T("What happens here"), "kind", [["stop", T("Stop"), "stop"], ["slow", T("Slow down"), "slow"], ["fast", T("Speed up"), "fast"], ["", T("Keep speed"), "drive"]], kindOf(p))}
    ${list(T("When"), "when", PASSES, `${p.turn} ${p.every}`)}
    ${p.stop ? `<h3>${T`When it arrives`}</h3>${stepper("stop", T("Stop for, seconds"), p.stop, 1)}` : speed}
    ${!two ? "" : `<div class="full">${list(T("Wait here until the other train has passed"), "wait", [["", T("No waiting")], ...others.map(o => [String(o.n), safe(called(o))])], p.wait?.n)}</div>
      ${yard.own ? "" : list(T("For"), "only", [["", T("Both")], ["0", T("Train 1")], ["1", T("Train 2")]], p.only)}`}
    ${list(T("Light"), "light", lamps, p.light)}
    ${chips(T("Sound"), p.sound)}
    ${p.stop ? `<h3>${T`When it leaves`}</h3>${speed}${list(T("Light"), "after", lamps, p.after)}<div class="full" data-when="leaving">${chips(T("Sound"), p.leaving)}</div>` : ""}
    <h3>${T`Camera at this point`}</h3>${eyeEditor(p)}
    <div class="pick order"><button data-act="remove" data-ic="bin">${T`Remove`}</button><button data-act="open">${T`Done`}</button></div></div>`;
}
const redrawYard = () => drawYard();
/* Everything that changes only when you change something. */
function drawYard(pictureOnly = false) {
  if (!automatic()) return;
  if (typed) return void waiting.add(redrawYard);
  byOrder();
  const range = document.activeElement?.type === "range" && document.activeElement.closest("li") && document.activeElement.name, typing = document.activeElement?.name === "title" && document.activeElement.value, act = document.activeElement?.dataset?.act, tall = PICTURE / ratio();
  $("frame").style.setProperty("--ratio", ratio());
  $("look").classList.toggle("dark", !cam);
  field.setAttribute("viewBox", `0 0 ${PICTURE} ${tall}`);
  field.setAttribute("class", bending ? "bending" : painting != null || placed() ? "painting" : "");
  const track = k => {
    const line = `M${between(k, 0, 1)}Z`, mine = yard.points.filter(p => p.loop === k), faint = bending && k !== loopNow() ? .4 : 1;
    const arrows = (mine.length ? mine.map((p, i) => p.at + wrap((mine[i + 1] ?? mine[0]).at - p.at || 1) / 2) : [.125, .375, .625, .875]).map(at => { const p = onTrack(k, at); return `<path d="M-7-9 8 0-7 9" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" transform="translate(${p.x} ${p.y}) rotate(${Math.atan2(p.dy, p.dx) * 180 / Math.PI})"/>`; }).join("");
    return `<g opacity="${faint}"><path d="${line}" fill="none" stroke="#14303d" stroke-opacity=".55" stroke-width="20" stroke-dasharray="5 9"/><path d="${line}" fill="none" stroke="${k ? "#7fd0ff" : "#ffc629"}" stroke-width="6"/><path data-track="${k}" d="${line}" fill="none" stroke="transparent" stroke-width="54"/><g pointer-events="none">${arrows}</g></g>`;
  };
  const sign = (s, i) => {
    const { x, y } = spotOf(s), side = s.size * PICTURE, on = s === chosen, up = y - side / 2 > 54, edge = x < 170 ? "start" : x > PICTURE - 170 ? "end" : "middle", color = s.does === "stop" ? "var(--red)" : "var(--green)";
    return `<g data-sign="${i}" class="${spotted[s.id]?.on ? "seen" : ""}" style="--sign:${color}" transform="translate(${x} ${y})"><circle r="${Math.max(30, side * .75)}" fill="transparent"/><rect class="area" x="${-side / 2}" y="${-side / 2}" width="${side}" height="${side}" rx="10" stroke="${on ? "#ffc629" : "#fff"}" stroke-width="${on ? 5 : 3}" stroke-dasharray="9 6"/>
      <circle r="17" cx="${-side / 2}" cy="${-side / 2}" fill="${on ? "#ffc629" : "#fff"}" stroke="#14303d" stroke-width="3"/><g transform="translate(${-side / 2} ${-side / 2}) scale(1.250)">${signPicture(s)}</g>
      ${s.see === "color" && s.color ? `<circle r="9" cx="${side / 2}" cy="${-side / 2}" fill="rgb(${s.color.slice(0, 3).map(Number)})" stroke="#fff" stroke-width="3"/>` : ""}
      <g style="--anchor:${edge}" transform="translate(${edge === "start" ? -side / 2 : edge === "end" ? side / 2 : 0})"><text class="label" y="${up ? -side / 2 - 40 : side / 2 + 22}" font-size="18" stroke-width="5">${safe(signName(s))}</text><text class="label" y="${up ? -side / 2 - 21 : side / 2 + 41}" font-size="15" stroke-width="5">${T`Hand or brick here: ${safe(signDoes(s))}`}</text></g></g>`;
  };
  const point = (p, i) => {
    if (p.loop && !yard.own) return "";
    const side = lookOf(p).size * PICTURE;
    const { x, y } = spotOf(p), rows = p.name ? 2 : 1, low = y + side / 2 + 6 + 20 * rows < tall, on = p === chosen, top = low ? side / 2 + 21 : -side / 2 - 2 - 20 * rows, does = safe(pointName(p)) + (p.every > 1 ? `, ${passes(p)}` : "");
    return `<g data-point="${i}" class="${chosen?.wait === p ? "lit" : ""}" transform="translate(${x} ${y})"><circle r="${Math.max(30, side * .75)}" fill="transparent"/><rect class="area" x="${-side / 2}" y="${-side / 2}" width="${side}" height="${side}" rx="6" fill="#14303d" fill-opacity=".25" stroke="${on ? "#ffc629" : "#fff"}" stroke-width="${on ? 5 : 3}"/>
      <circle r="17" cx="${-side / 2}" cy="${-side / 2}" fill="${on ? "#ffc629" : "#fff"}" stroke="#14303d" stroke-width="3"/><g transform="translate(${-side / 2} ${-side / 2}) scale(1.150)">${symbol(p)}</g>
      ${p.name ? `<text class="label" y="${top}" font-size="21" stroke-width="5">${safe(p.name)}</text>` : ""}<text class="label" y="${top + (p.name ? 20 : 0)}" font-size="${p.name ? 16 : 18}" stroke-width="5">${does}</text></g>`;
  };
  const bends = yard.shapes[loopNow()], grip = corner();
  field.innerHTML = `${loopsNow().map(track).join("")}<g id="ways" pointer-events="none"></g>${bending ? "" : yard.signs.map(sign).join("") + yard.points.map(point).join("")}<g id="carts" pointer-events="none"></g>
    ${!bending ? "" : bends.map((_, i) => { const p = onTrack(loopNow(), shareAt(curve(loopNow()), (i + .5) * BITS)); return `<g data-between="${i}" transform="translate(${p.x} ${p.y})"><circle r="20" fill="transparent"/><circle r="8" fill="#fff" stroke="#14303d" stroke-width="2.500"/></g>`; }).join("")
      + bends.map(([x, y], i) => `<g data-bend="${i}" transform="translate(${x * PICTURE} ${y * tall})"><circle r="26" fill="transparent"/><circle r="15" fill="${i === bent ? "#ffc629" : "#fff"}" stroke="#14303d" stroke-width="4"/></g>`).join("")
      + `<g data-corner transform="translate(${grip.x} ${grip.y})"><circle r="30" fill="transparent"/><rect x="-18" y="-18" width="36" height="36" rx="9" fill="#14303d" stroke="#fff" stroke-width="3"/><path d="M-8-8 8 8M-8-1v-7h7M8 1v7h-7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`}`;
  if (pictureOnly) return;
  $("whichcam").hidden = !cam;
  $("bend").setAttribute("aria-pressed", bending); $("kinds").hidden = !bending;
  write($("trace"), all.trains[cur] ? T("Find it by driving") : T("Find it by watching"));
  const stops = yard.points.filter(p => p.stop).length, many = yard.points.length;
  write($("autosum"), [many > 1 ? T`${many} points` : many ? T("1 point") : T("No points yet"), stops > 1 ? T`${stops} stops` : stops && T("1 stop")].filter(Boolean).join(", "));
  $("points").innerHTML = yard.points.map((p, i) => `<li class="${p === chosen ? "open" : ""}" data-i="${i}"><button class="step" data-act="open" aria-expanded="${p === chosen}"><svg class="number" viewBox="-14 -14 28 28" aria-hidden="true">${symbol(p)}</svg><span class="name">${safe(p.name || pointName(p))}</span><span class="extra">${[p.name && safe(pointName(p)), safe(extras(p))].filter(Boolean).join(", ")}</span></button>${p === chosen ? pointEditor(p) : ""}<div class="way"></div></li>`).join("");
  $("signs").innerHTML = yard.signs.map((s, i) => `<li class="${s === chosen ? "open" : ""} ${spotted[s.id]?.on ? "seen" : ""}" data-i="${i}"><button class="step" data-act="open" aria-expanded="${s === chosen}"><svg class="number" viewBox="-14 -14 28 28" aria-hidden="true">${signPicture(s)}</svg><span class="name">${safe(signName(s))}</span><span class="extra">${safe(signDoes(s))}</span></button>${s === chosen ? signEditor(s) : ""}</li>`).join("");
  const title = document.querySelector("[name=title]");
  if (title) {
    title.value = typing === false ? chosen.name : typing;
    if (typing !== false) title.focus();
    else if (act || range) document.querySelector(`.side .open [${act ? `data-act="${act}"` : `name="${range}"`}]`)?.focus({ preventScroll: true });
  }
  $("undo").disabled = $("autoundo").disabled = !yardHistory.length;
  if (document.activeElement !== $("cruise")) $("cruise").value = yard.start;
  drawPieces();
  $("size").value = yard.size; $("need").value = LEAST - yard.need;
  $("own").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", !!b.dataset.own === yard.own));
  drawTrains();
}
const together = () => !yard.own && drivers().length > 1;  // two trains on one track
function drawTrains() {
  const pair = all.trains.every(Boolean) || yard.own, ks = pair ? [0, 1] : [all.trains[1] ? 1 : 0], n = yard.points.length;
  $("drives").hidden = !all.trains.every(Boolean);
  $("drives").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.drives === yard.who));
  const near = yard.colors[0].some(a => yard.colors[1].some(b => unlike(...a.slice(0, 3), b) < 60));
  write($("trainnote"), near ? T("Two of these colours look almost the same. Pick colours that only one of the trains has.") : "");
  const html = ks.map(k => `<div data-k="${k}"><span>${T`Train ${k + 1}`}</span>${yard.colors[k].map((c, i) => `<button class="color" data-color="${i}" style="background:rgb(${c.slice(0, 3).map(Number)})" data-tip="${T`Remove this colour`}" aria-label="${T`Remove colour ${i + 1} of train ${k + 1}`}">×</button>`).join("")}${yard.colors[k].length < 3 ? `<button data-paint aria-pressed="${painting === k}">${T`+ Colour`}</button>` : ""}
    ${together() && n > 1 ? `<select name="behind" aria-label="${T`Where train ${k + 1} stands now`}"><option value="">${T`Stands where?`}</option>${yard.points.map((p, i) => `<option value="${p.n}" ${behind[k] === p.n ? "selected" : ""}>${T`Between ${safe(called(p))} and ${safe(called(yard.points[(i + 1) % n]))}`}</option>`).join("")}</select>` : ""}</div>`).join("");
  if ($("paints").dataset.html !== html) { $("paints").dataset.html = html; $("paints").innerHTML = html; }
}
/* Where the camera looks for a point or a signal: at its place, but wholly inside the picture. */
function spotOf(p) {
  const tall = PICTURE / ratio(), { x, y } = p.does ? { x: p.x * PICTURE, y: p.y * tall } : onTrack(p.loop, p.at), half = lookOf(p).size * PICTURE / 2;
  return { x: Math.max(half, Math.min(PICTURE - half, x)), y: Math.max(half, Math.min(tall - half, y)) };
}
function corner() {
  const all = curve(loopNow()).spots, tall = PICTURE / ratio();
  return { x: Math.min(PICTURE - 30, Math.max(...all.map(p => p[0])) + 24), y: Math.min(tall - 30, Math.max(...all.map(p => p[1])) + 24) };
}
/* Where the trains are: only between which points is certain, so the badge glides along by the time it took before. */
function drawPicture() {
  if (!automatic() || !$("ways")) return;
  let ways = "", carts = "";
  const on = {};
  all.trains.forEach((t, k) => {
    const a = t?.auto;
    if (a) Object.assign(lapTimes[k], a.times);
    if (a?.last != null) { behind[k] = a.last; toldBehind[k] = false; }
    const rest = !a && t && together() && behind[k] != null ? yard.points.indexOf(named(behind[k])) : -1;  // before Play: where you told that it stands
    const from = named(a?.last) ?? yard.points[rest], to = named(a?.next) ?? yard.points[(rest + 1) % yard.points.length];
    if (!from || !to || !a && rest < 0) return;
    if (a) on[a.last] = k;
    const still = !a || a.dwell || a.held || t.waiting || !t.speed, took = lapTimes[k][from.n], along = !a ? .5 : still ? a.along ?? 0 : Math.min(.95, (a.along ?? .5) + (took ? (performance.now() - seenAt) / 1000 / took : 0));
    ways += `<path d="M${between(from.loop, from.at, to.at)}" fill="none" stroke="#fff" stroke-width="16"/><path d="M${between(from.loop, from.at, to.at)}" fill="none" stroke="${COLORS[k]}" stroke-width="10"/>`;
    const p = onTrack(from.loop, from.at + (wrap(to.at - from.at) || 1) * along), x = p.x + p.dy * 34, y = p.y - p.dx * 34;
    carts += `<g transform="translate(${x} ${y})"><path d="M-14-15h8v-5h-8zM6-15h8v-5h-8z" fill="${COLORS[k]}" stroke="#fff" stroke-width="2"/><rect x="-20" y="-16" width="40" height="30" rx="5" fill="${COLORS[k]}" stroke="#fff" stroke-width="3"/><text y="7" font-size="21" style="fill:#fff">${k + 1}</text></g>`;
  });
  if (field.dataset.ways !== ways) { field.dataset.ways = ways; $("ways").innerHTML = ways; }
  $("carts").innerHTML = carts;
  [...$("points").children].forEach((li, i) => {
    const way = li.lastElementChild, p = yard.points[i], n = yard.points.filter(o => o.loop === p?.loop), next = n[(n.indexOf(p) + 1) % n.length], s = lapTimes[cur][p?.n] ?? lapTimes[1 - cur][p?.n];
    write(way, s ? lengthOf(p.loop) ? T`${s.toFixed(1)} s, about ${kmh(lengthOf(p.loop) * (wrap(next.at - p.at) || 1) / s).toFixed(1)} km/h` : T`${s.toFixed(1)} s` : "");
    way.className = `way${on[p?.n] == null ? "" : ` now${on[p.n]}`}`;
  });
}

/* What is still needed before Play: [what, button, what the button does]. */
function missing() {
  if (!all.running || !all.trains.some(Boolean)) return [all.running ? T("No train is connected yet. Press its green button. You can already set up the track.") : T("Not connected yet. You can already set up the track."), ...(cam ? [] : [T("Turn camera on"), openCamera])];
  if (camTrouble && !cam) return [camTrouble, T("Try again"), openCamera];
  if (!cam) return [T("Point a camera at the track, then turn it on."), T("Turn camera on"), openCamera];
  if (cam.frozen) return [T("The camera picture stands still. Keep this page in view.")];
  if (!yard.placed) return [T("First lay the yellow track over yours: drag it, or let the train show it."), T("Move the track"), () => bend(true)];
  const mine = drivers();
  for (const k of yard.own ? mine : [0]) if (!yard.points.some(p => p.loop === k)) return [yard.own ? T`Now click the track of train ${k + 1} where something should happen.` : T("Now click the track where something should happen.")];
  if (mine.length < 2) return null;
  const bare = mine.find(k => !yard.colors[k].length);
  if (bare != null) return [T`Two trains need colours. Train ${bare + 1} has none yet.`, T("Pick its colour"), () => { painting = bare; drawYard(); }];
  if (yard.own) return null;
  if (yard.points.length < 3) return [T("Two trains on one track need at least 3 points, so there is always a free part between them.")];
  if (behind.some(b => b == null)) return [T("Tell under “Trains” between which points each train stands.")];
  return behind[0] === behind[1] ? [T("Both trains stand between the same points. Move one, and tell where it is under “Trains”.")] : null;
}
async function playAuto() {
  const count = stops;
  tracing = null;
  bend(false);
  try {
    await saving;
    if (count === stops) await post("/command", `auto ${drivers().map(k => `${k + 1}@${together() ? behind[k] : 0}`).join(" ")}`);
    sendError = learned = ""; changedWhilePlaying = false;
  } catch { sendError = T("Play did not reach the trains. Try again."); }
}

/* Clicks and drags in the picture. */
const spotUnder = event => { const box = field.getBoundingClientRect(); return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height }; };
function bend(on) { bending = on; bent = -1; painting = placing = null; if (on) chosen = null; drawYard(); }
field.onpointerdown = event => {
  if (event.button && !event.ctrlKey || tracing) return;  // Ctrl and click is a right click on a Mac
  event.preventDefault();
  document.activeElement?.blur();
  const at = spotUnder(event), px = at.x * PICTURE, py = at.y * PICTURE / ratio(), k = loopNow();
  if (painting != null) return pickColor(at);
  if (placed()) { chosen = placed(); placing = null; chosen.x = inside(at.x); chosen.y = inside(at.y); held = { sign: chosen, from: at }; field.setPointerCapture(event.pointerId); drawYard(); return show(); }
  const el = event.target.closest("[data-point], [data-sign], [data-bend], [data-between], [data-corner]"), bends = yard.shapes[k];
  if (bending) {
    if (el?.dataset.between) { bent = +el.dataset.between + 1; const p = onTrack(k, shareAt(curve(k), (bent - .5) * BITS)); redraw(k, bends.toSpliced(bent, 0, [p.x / PICTURE, p.y / PICTURE * ratio()])); held = { bend: bent }; }
    else if (el?.dataset.bend) held = { bend: bent = +el.dataset.bend };
    else { const xs = bends.map(b => b[0]), ys = bends.map(b => b[1]); held = { all: bends.map(b => [...b]), turn: !!el, from: at, x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }; }
  } else if (el?.dataset.sign) { chosen = yard.signs[el.dataset.sign]; held = { sign: chosen, from: at }; }
  else if (el) { chosen = yard.points[el.dataset.point]; held = { point: chosen, from: at }; }
  else {
    const spot = loopsNow().map(l => onLine(l, px, py)).sort((a, b) => a.off - b.off)[0];
    if (spot.off > 45) { chosen = null; return drawYard(); }
    if (!pulls(event)) return addPoint("stop", spot.k, spot.at);
    held = { from: at, pull: pullFrom(spot.k, spot.at) };
  }
  field.setPointerCapture(event.pointerId);
  drawYard();
};
field.onpointermove = event => {
  if (!held) return;
  const at = spotUnder(event), k = loopNow(), r = ratio();
  if (held.sign) {
    if (!held.moved && Math.hypot(at.x - held.from.x, at.y - held.from.y) < .008) return;
    held.sign.x = inside(at.x); held.sign.y = inside(at.y);
  } else if (held.point || held.pull) {
    if (!held.moved && Math.hypot(at.x - held.from.x, at.y - held.from.y) < .008) return;
    if (!held.pull && pulls(event)) held.pull = pullFrom(held.point.loop, held.point.at, held.point);
    if (held.pull) pullTo(held.pull, at);
    else held.point.at = onLine(held.point.loop, at.x * PICTURE, at.y * PICTURE / r).at;
  } else if (held.bend != null) reshape(k, () => { yard.shapes[k][held.bend] = [inside(at.x), inside(at.y)]; });
  else if (held.turn) {
    // turns and sizes it around its middle
    const to = [at.x - held.x, (at.y - held.y) / r], from = [held.from.x - held.x, (held.from.y - held.y) / r], size = from[0] ** 2 + from[1] ** 2, a = (to[0] * from[0] + to[1] * from[1]) / size, b = (to[1] * from[0] - to[0] * from[1]) / size;
    if (Math.hypot(a, b) > .15) reshape(k, () => { yard.shapes[k] = held.all.map(([x, y]) => { const dx = x - held.x, dy = (y - held.y) / r; return [inside(held.x + a * dx - b * dy), inside(held.y + (b * dx + a * dy) * r)]; }); });
  } else {
    const xs = held.all.map(b => b[0]), ys = held.all.map(b => b[1]), limit = (d, v) => Math.max(.02 - Math.min(...v), Math.min(.98 - Math.max(...v), d)), dx = limit(at.x - held.from.x, xs), dy = limit(at.y - held.from.y, ys);
    reshape(k, () => { yard.shapes[k] = held.all.map(([x, y]) => [x + dx, y + dy]); });
  }
  held.moved = true;
  drawYard();
};
field.onpointerup = field.onpointercancel = () => {
  if (!held) return;
  if (held.moved && !held.sign && (!held.point || held.pull)) yard.placed = true;
  held = null;
  saveYard();
};
field.oncontextmenu = event => { if (event.ctrlKey) event.preventDefault(); };
/* With a key held down, the track itself comes along: it bends smoothly, up to the points on both sides, which stay where they are. */
const pulls = event => event.shiftKey || event.ctrlKey || event.metaKey || event.altKey;
function bendAt(k, at) {
  const bit = bitOf(curve(k), at), near = Math.round(bit / BITS);
  if (Math.abs(bit - near * BITS) < .15 * BITS) return near % yard.shapes[k].length;
  const p = onTrack(k, at), bend = Math.floor(bit / BITS) + 1;
  redraw(k, yard.shapes[k].toSpliced(bend, 0, [p.x / PICTURE, p.y / PICTURE * ratio()]));
  return bend;
}
function pullFrom(k, at, point) {
  const others = yard.points.filter(p => p.loop === k && p !== point), middle = onTrack(k, at);
  for (const p of others) if (nearby(p.at, at) < .15) bendAt(k, p.at);
  const bend = bendAt(k, onLine(k, middle.x, middle.y).at), c = curve(k), where = i => c.far[i * BITS] / c.total, here = where(bend);
  if (point) point.at = Math.min(.99999, here);
  const reach = way => Math.min(.15, ...others.map(p => wrap((p.at - here) * way)).filter(d => d > .005)), [ahead, back] = [reach(1), reach(-1)];
  const share = i => { const d = wrap(where(i) - here), off = d < .5 ? d / ahead : (1 - d) / back; return i === bend ? 1 : off < 1 ? Math.cos(off * Math.PI / 2) ** 2 : 0; };
  return { k, from: yard.shapes[k][bend], bends: yard.shapes[k].map((b, i) => [...b, share(i)]) };
}
function pullTo({ k, from, bends }, to) {
  reshape(k, () => { yard.shapes[k] = bends.map(([x, y, share]) => [inside(x + (to.x - from[0]) * share), inside(y + (to.y - from[1]) * share)]); });
}
function removeBent() {
  if (!bending) return false;
  const k = loopNow();
  if (bent >= 0 && yard.shapes[k].length > 4) { redraw(k, yard.shapes[k].toSpliced(bent, 1)); bent = -1; saveYard(); }
  return true;
}
function addPoint(kind, loop = loopNow(), at) {
  if (yard.points.length >= 20) { sendError = T("20 points is the most."); return show(); }
  if (at == null) {  // in the middle of the longest part without a point
    const mine = yard.points.filter(p => p.loop === loop), gap = mine.map((p, i) => ({ p, long: wrap(mine[(i + 1) % mine.length].at - p.at) || 1 })).sort((a, b) => b.long - a.long)[0];
    at = gap ? wrap(gap.p.at + gap.long / 2) : 0;
  }
  let n = 1;
  while (named(n)) n++;
  chosen = { n, at: Math.min(.99999, at), loop, speed: null, stop: 0, wait: null, light: "", only: null, after: "", leaving: "", turn: 1, every: 1, name: "", sound: "", ...{ stop: { stop: 5, sound: xmas() ? "santa" : "whistle" }, slow: { speed: 30 }, fast: { speed: 60 }, sound: { sound: "bell" } }[kind] };
  yard.points.push(chosen);
  bending = false; yard.placed = true;
  saveYard();
  document.querySelector("#points .open")?.scrollIntoView({ block: "nearest" });
}
function addSign(does) {
  if (yard.signs.length >= 8) { sendError = T("There can be at most 8 signals."); return show(); }
  let id = 1;
  while (yard.signs.some(s => s.id === id)) id++;
  chosen = { id, x: .42 + .16 * (yard.signs.length % 2), y: .38 + .12 * (yard.signs.length >> 1), size: .07, need: .25, see: "any", color: null, name: "", does, where: 0 };
  yard.signs.push(chosen);
  placing = id; painting = null; bending = false;
  saveYard();
  document.querySelector("#signs .open")?.scrollIntoView({ block: "nearest" });
}
function removePoint(p = chosen) {
  if (!p) return;
  yard.points = yard.points.filter(o => o !== p);
  yard.signs = yard.signs.filter(o => o !== p);
  for (const o of yard.points) if (o.wait === p) o.wait = null;
  chosen = null;
  saveYard();
}
function setPoint(p, name, value) {
  if (name === "stop") p.stop = Math.max(0, Math.min(3600, Math.round(value)));
  if (name === "speed") p.speed = Math.max(SLOWEST, Math.min(100, Math.round(value)));
  saveYard();
}
$("points").onclick = event => {
  const button = event.target.closest("button"), p = yard.points[button?.closest("[data-i]")?.dataset.i], { act, by, set, to, sound } = button?.dataset ?? {};
  if (!p) return;
  if (sound != null) { hear(p[button.closest("[data-when]")?.dataset.when ?? "sound"] = sound); return saveYard(); }
  if (["see", "again", "same"].includes(set)) return setEye(p, set, to);
  if (set === "kind") return setKind(p, to);
  if (set === "when") { [p.turn, p.every] = to.split(" ").map(Number); return saveYard(); }
  if (set === "wait") { p.wait = named(+to) ?? null; return saveYard(); }
  if (set) { p[set] = set === "only" ? to === "" ? null : +to : to; return saveYard(); }
  if (act === "open") { chosen = chosen === p ? null : p; return drawYard(); }
  if (act === "remove") return removePoint(p);
  const name = act.slice(0, -1);
  setPoint(p, name, (name === "stop" ? p.stop : p.speed ?? arriving(yard.points.indexOf(p))) + +by);
};
$("signs").onclick = event => {
  const button = event.target.closest("button"), s = yard.signs[button?.closest("[data-i]")?.dataset.i], { act, set, to } = button?.dataset ?? {};
  if (!s) return;
  if (act === "remove") return removePoint(s);
  if (act) { chosen = chosen === s ? null : s; return drawYard(); }
  if (set === "does" || set === "where") { s[set] = set === "where" ? +to : to; return saveYard(); }
  setEye(s, set, to);
};
/* The camera sliders of one point or signal: the picture follows at once, the rest when you let go. */
$("points").oninput = $("signs").oninput = ({ target }) => {
  if (target.type !== "range" || !chosen) return;
  setLook(chosen, target.name === "size" ? { size: +target.value } : { need: LEAST - target.value });
  drawYard(true);
};
/* A point in the list of what to wait for lights up in the picture. */
$("points").onpointerover = $("points").onfocusin = ({ target }) => {
  const other = target.dataset?.set === "wait" ? named(+target.dataset.to) : null;
  field.querySelectorAll("[data-point]").forEach(g => g.classList.toggle("lit", yard.points[g.dataset.point] === (other ?? chosen?.wait)));
};
$("points").onpointerleave = () => field.querySelectorAll("[data-point]").forEach(g => g.classList.toggle("lit", !!chosen?.wait && yard.points[g.dataset.point] === chosen.wait));
$("points").onchange = $("signs").onchange = ({ target }) => {
  if (!chosen) return;
  else if (target.type === "range") saveYard();
  else if (target.name === "title") { chosen.name = target.value.replace(/["#\x00-\x1f\x7f-\x9f\u2028\u2029]/g, " ").trim(); saveYard(); }
  else if (target.value !== "" && +target.value >= 0) setPoint(chosen, target.name, +target.value);
  else drawYard();
};
$("auto").addEventListener("click", ({ target }) => {
  const { new: kind, kind: shape, own, drives, sign } = target.dataset;
  if (kind) addPoint(kind);
  if (sign) addSign(sign);
  if (shape) { yard.shapes[loopNow()] = SHAPES[shape](); bent = -1; saveYard(); }
  if (drives) { yard.who = drives; saveYard(); }
  if (own != null && !!own !== yard.own) {
    yard.own = !!own; bending = false; chosen = null;
    if (!own) yard.points = yard.points.filter(p => !p.loop);
    for (const p of yard.points) { if (!yard.points.includes(p.wait)) p.wait = null; if (own) p.only = null; }
    if (own) yard.points.forEach(p => { p.wait = null; });
    saveYard();
  }
});
$("bend").onclick = () => bend(!bending);
$("turn").onclick = () => turnTrack(loopNow());
function turnTrack(k) {
  const [first, ...rest] = yard.shapes[k];
  yard.shapes[k] = [first, ...rest.reverse()];
  for (const p of yard.points) if (p.loop === k) p.at = Math.min(.99999, wrap(1 - p.at));
  saveYard();
}
$("autoundo").onclick = undoYard;
$("paints").onclick = ({ target }) => {
  const k = +target.closest("[data-k]")?.dataset.k;
  if (target.dataset.color) { yard.colors[k].splice(target.dataset.color, 1); saveYard(); }
  else if (target.dataset.paint != null) { if (cam) { painting = painting === k ? null : k; bending = false; drawYard(); } else openCamera(); }
};
$("paints").onchange = ({ target }) => { const { k } = target.closest("[data-k]").dataset; toldBehind[k] = target.value !== ""; behind[k] = toldBehind[k] ? +target.value : null; target.blur(); drawYard(); show(); };
$("size").oninput = ({ target }) => { yard.size = +target.value; drawYard(true); };
$("need").oninput = ({ target }) => { yard.need = LEAST - target.value; };
$("size").onchange = $("need").onchange = () => saveYard();
const setStart = v => { yard.start = Math.max(SLOWEST, Math.min(100, Math.round(v) || 40)); saveYard(); };
$("slower").onclick = () => setStart(yard.start - 5);
$("faster").onclick = () => setStart(yard.start + 5);
$("cruise").onchange = ({ target }) => { target.blur(); setStart(+target.value); };
$("autotoys").append(...[...$("toys").querySelectorAll("[data-toy]")].slice(0, 4).map(b => b.cloneNode(true)));
$("autotoys").onclick = $("toys").onclick;
function setMode(auto) {
  if (auto !== automatic() && (playing() || lapStage || tracing)) stop();
  document.body.classList.toggle("auto", auto);
  $("ownway").setAttribute("aria-pressed", !auto); $("autoway").setAttribute("aria-pressed", auto);
  keep("mode", auto ? "auto" : "manual");
  for (const id of ["running", "songs"]) { const box = $(id).closest("details"); (auto ? $("autosounds") : document.querySelector(".build > div:last-child")).append(box); }
  if (!auto) { closeCamera(); bending = false; painting = placing = null; }
  draw(); drawYard(); show();
}
$("ownway").onclick = () => setMode(false);
$("autoway").onclick = () => setMode(true);

/* The camera. Each point is looked at as 12 by 12 small areas; the pictures go nowhere. */
let ticker = null, toldAt = 0, looks = 0, light = 1, seeing = [];
const canvas = (w, h) => { const c = document.createElement("canvas").getContext("2d", { willReadFrequently: false }); c.canvas.width = w; c.canvas.height = h; return c; };
const small = canvas(12, 12), rough = canvas(128, 72);  // on the graphics chip: much lighter with Full HD pictures
/* How different a colour is; shade matters less than colour. "scale": the light has changed since it was picked. */
function unlike(r, g, b, color, scale = 1) {
  r -= color[0] * scale; g -= color[1] * scale; b -= color[2] * scale;
  const grey = (r + 2 * g + b) / 4;
  return Math.hypot(grey / 2, r - grey, g - grey, b - grey);
}
/* Which train a colour belongs to, or null. */
function trainOf(r, g, b) {
  let who = null, least = 50;
  yard.colors.forEach((list, k) => { for (const c of list) { const off = unlike(r, g, b, c, light / (c[3] || light)); if (off < least) { least = off; who = k; } } });
  return who;
}
const askCamera = id => navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 }, ...(id && { deviceId: { exact: id } }) } });
/* The cameras of this computer. Two of the same kind get a number. Names, not ids: Safari gives new ids each time. */
async function cameraList() {
  const all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput");
  return all.map((d, k) => {
    const twin = all.slice(0, k).filter(o => o.label === d.label).length;
    return { id: d.deviceId, name: `${d.label || T("Camera")}${twin ? ` ${twin + 1}` : ""}` };
  });
}
function closeCamera(why = "") {
  if (cam && (tracing || all.trains.some(t => t?.auto)) && performance.now() - stoppedAt > 500) stop();  // a second Stop brakes hard
  cam?.stream.getTracks().forEach(t => t.stop());
  cam = null; eye.srcObject = null; camTrouble = why; painting = null; tracing = null; spotted = {};
  ticker?.terminate(); ticker = null;
  drawYard(); show();
}
async function openCamera() {
  if (cam || $("camswitch").disabled) return;  // disabled: it is just opening
  $("camswitch").disabled = true;
  try {
    let list = await cameraList();
    if (!list.some(d => d.id)) { const first = await askCamera(); list = await cameraList(); first.getTracks().forEach(t => t.stop()); }  // names come only after you allowed it
    const d = list.find(d => d.name === yard.cam) ?? list[0], stream = await askCamera(d.id);
    if (!automatic()) { stream.getTracks().forEach(t => t.stop()); return; }
    cam = { name: d.name, stream, was: "", moved: performance.now(), frozen: false }; camTrouble = "";
    stream.getVideoTracks()[0].onended = () => closeCamera(T`${d.name} was disconnected.`);
    eye.srcObject = stream;
    eye.play().catch(() => {});
    $("whichcam").replaceChildren(...list.map(o => new Option(o.name, o.name, false, o.name === d.name)));
    // A hidden page gets no pictures and slow clocks, but a worker keeps its pace.
    ticker = new Worker(URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 33)"], { type: "text/javascript" })));
    ticker.onmessage = () => look(performance.now());
  } catch (error) { camTrouble = error.name === "NotAllowedError" ? T("The browser may not use the camera. Allow it at the left of the address bar.") : T("No camera answered. Close other apps that use it."); }
  finally { $("camswitch").disabled = false; }
  drawYard(); show();
}
eye.onresize = () => drawYard();
$("camswitch").onclick = () => cam ? closeCamera() : openCamera();
$("whichcam").onchange = async ({ target }) => { yard.cam = target.value; closeCamera(); saveYard(); await openCamera(); };
/* The parts [x, y, w, h] of the picture, each made 12 by 12. Read back in one go, because that is the slow bit. */
function pixels(parts) {
  if (small.canvas.height !== parts.length * 12) small.canvas.height = parts.length * 12;
  parts.forEach((part, n) => small.drawImage(eye, ...part, 0, n * 12, 12, 12));
  const all = small.getImageData(0, 0, 12, parts.length * 12).data;
  return parts.map((_, n) => all.subarray(n * 576, n * 576 + 576));
}
/* Which of the 144 small areas changed since a moment ago. The camera itself gets brighter or darker as a whole: that does not count. */
function changes(px, old) {
  const found = [], shift = [0, 0, 0];
  for (let i = 0; i < 576; i++) if (i % 4 < 3) shift[i % 4] += (px[i] - old[i]) / 144;
  for (let i = 0; i < 576; i += 4) {
    let off = 0;
    for (let k = 0; k < 3; k++) off += Math.abs(px[i + k] - old[i + k] - shift[k]) / 3;
    if (off > 12) found.push(i / 4);
  }
  return found;
}
/* A signal: a hand or a brick is there for as long as the place looks different from when it was empty, or has the colour.
   Only averages of 144 small areas are kept, in memory, and they go when the camera is turned off. */
let spotted = {};
function watchSign(s, px, at) {
  const key = [...[s.x, s.y, s.size].map(v => v.toFixed(4)), s.see, s.color, ratio()].join(), was = spotted[s.id], again = was && was.key !== key;
  // It learns a changed place as empty, with the hand or brick in it. So a train that it holds does not drive on by itself.
  if (again && was.on && s.see === "any" && s.does === "stop" && all.trains.some(t => t?.auto) && performance.now() - stoppedAt > 500) stop();
  if (!was || again) spotted[s.id] = { key, on: !!was?.on && s.see === "color", sees: false, since: at, found: [] };
  const f = spotted[s.id];
  if (held?.sign === s || at - cam.first < 1200) { f.since = at; return; }  // a new camera first finds its brightness
  if (s.see === "any" && !f.empty) { f.empty = Float32Array.from(px); f.light = light; }
  const cell = i => f.empty.subarray(i, i + 3), scale = s.see === "any" ? light / f.light : light / (s.color[3] || light);
  f.found = [];
  for (let i = 0; i < 576; i += 4) if (s.see === "any" ? unlike(px[i], px[i + 1], px[i + 2], cell(i), scale) > 26 : unlike(px[i], px[i + 1], px[i + 2], s.color, scale) < 50) f.found.push(i / 4);
  const sees = f.found.length / 144 > s.need;
  if (sees !== f.sees) { f.sees = sees; f.since = at; }
  if (sees !== f.on && at - f.since > (sees ? 400 : 1500)) f.on = sees;  // not for a shadow that flits by; and hands that play there come and go
  if (s.see === "any" && !sees && !f.on) for (let i = 0; i < 576; i++) f.empty[i] += (px[i] / scale - f.empty[i]) * .001;  // daylight changes slowly
}
/* The signals that see something now, for train.py: the numbers of their points, 0 is everywhere. */
const page = Math.floor(Math.random() * 1e9);  // each open page tells what its own camera sees
const watchText = () => ["watch", page, ...["stop", "go"].flatMap(does => { const at = [...new Set(yard.signs.filter(s => s.does === does && spotted[s.id]?.on).map(s => s.where))]; return at.length ? [does, ...at] : []; })].join(" ");
function zoomOn(box, part, found, strong) {
  const zoom = box.querySelector("canvas")?.getContext("2d");
  if (!zoom) return;
  zoom.drawImage(eye, ...part, 0, 0, 96, 96);
  zoom.fillStyle = strong ? "#ffc629aa" : "#ffc62955";
  for (const f of found) zoom.fillRect(f % 12 * 8, Math.floor(f / 12) * 8, 7, 7);
}
function look(at) {
  const w = eye.videoWidth, h = eye.videoHeight;
  if (!w || !cam) return;
  const { points, signs } = yard, parts = [...points, ...signs].map(p => { const { x, y } = spotOf(p), side = lookOf(p).size * w; return [x / PICTURE * w - side / 2, y / PICTURE * w - side / 2, side, side]; });
  const [whole, ...spots] = pixels([[0, 0, w, h], ...parts]), same = String(whole), both = yard.colors.every(c => c.length) && all.trains.every(Boolean);
  looks++;
  cam.first ??= at;
  light = whole.reduce((sum, v, i) => i % 4 < 3 ? sum + v : sum, 0) / 432 || 1;
  // A real camera always has a little noise. Exactly the same picture for 2 seconds means the browser stopped it, so do not rely on it.
  if (same !== cam.was) { cam.was = same; cam.moved = at; }
  if (cam.frozen !== at - cam.moved > 2000) { cam.frozen = !cam.frozen; seeing = []; show(); }
  if (cam.frozen) { if (tracing) traceEnd(); return; }
  signs.forEach((s, n) => {
    const i = points.length + n;
    watchSign(s, spots[i], at);
    if (s === chosen && looks % 2 && !document.hidden) zoomOn($("signs"), parts[i], spotted[s.id].found, spotted[s.id].on);
  });
  const signals = watchText();
  if (signals !== cam.signals) {
    cam.signals = signals; toldAt = 0;
    for (const [box, items] of [[field, "[data-sign]"], [$("signs"), "li"]]) box.querySelectorAll(items).forEach((el, i) => el.classList.toggle("seen", !!spotted[signs[i]?.id]?.on));
    show();
  }
  if (at - toldAt > 800) { toldAt = at; post("/command", signals).catch(() => {}); if (!playing()) { findTrains(); drawTrains(); } }
  if (tracing) traceOn(at);
  (cam.before ??= []).push({ at, px: whole });
  while (cam.before.length > 2 && at - cam.before[1].at > 100) cam.before.shift();
  if (changes(whole, cam.before[0].px).length > 80) cam.shaken = at;  // the camera was pushed, or the light went on
  points.forEach((p, i) => {
    let s = seeing[i];
    const { size, need, see, color } = lookOf(p);
    if (s?.p !== p || s.at !== p.at || s.size !== size || s.shape !== curve(p.loop)) s = seeing[i] = { p, at: p.at, size, shape: curve(p.loop), was: [], last: at, told: true };
    s.was.push({ at, px: spots[i] });
    while (s.was.length > 2 && at - s.was[1].at > 100) s.was.shift();
    const matches = f => unlike(...spots[i].subarray(f * 4, f * 4 + 3), color, light / (color[3] || light)) < 50, moved = see === "color" ? [...Array(144).keys()] : changes(spots[i], s.was[0].px);
    const found = see === "move" ? moved : moved.filter(matches), sees = found.length / 144 > need && at - (cam.shaken ?? -1e4) > 300 && held?.point !== p;  // a point in your hand does nothing
    if (sees && at - s.last > 700) Object.assign(s, { from: at, told: false, count: [0, 0] });  // the front of a train: nothing moved here for a while
    if (sees || held?.point === p) s.last = at;
    if (!s.told) {
      for (const f of found) { const who = trainOf(...spots[i].subarray(f * 4, f * 4 + 3)); if (who != null) s.count[who]++; }
      const [a, b] = s.count, who = a > 9 && a > 2 * b ? 0 : b > 9 && b > 2 * a ? 1 : null;
      if (!both || who != null || at - s.from > 250) { s.told = true; reached(i, both ? who : null); }
    }
    const el = field.querySelector(`[data-point="${i}"] .area`);
    if (el) { el.setAttribute("fill", at - s.last < 250 && s.told && s.from ? "#ffc629" : "#14303d"); el.setAttribute("fill-opacity", at - s.last < 250 && s.from ? ".6" : ".25"); }
    if (p === chosen && looks % 2 && !document.hidden) zoomOn($("points"), parts[i], found, sees);
  });
}
function reached(i, who) {
  if (!all.trains.some(t => t?.auto)) return;
  post("/command", `at ${yard.points[i].n}${who == null ? "" : ` ${who + 1}`}`).catch(() => {});
}
/* The colour under a click, as one more colour of that train, or for the point or signal that asked. */
function pickColor({ x, y }) {
  const w = eye.videoWidth, side = w * .008, [px] = pixels([[x * w - side / 2, y * eye.videoHeight - side / 2, side, side]]), sum = [0, 0, 0];
  for (let i = 0; i < 576; i++) if (i % 4 < 3) sum[i % 4] += px[i] / 144;
  const color = [...sum.map(Math.round), Math.round(light)];
  if (painting.of) setLook(painting.of, { see: painting.see, color }); else yard.colors[painting].push(color);
  painting = null;
  saveYard();
}
/* While two trains stand on one track, their colours tell between which points each of them is. */
function findTrains() {
  if (!together() || !yard.points.length || !yard.colors.every(c => c.length)) return;
  rough.drawImage(eye, 0, 0, 128, 72);
  const px = rough.getImageData(0, 0, 128, 72).data, seen = Array.from({ length: 120 }, (_, i) => { const p = onTrack(0, i / 120), k = (Math.min(71, Math.floor(p.y / PICTURE * ratio() * 72)) * 128 + Math.min(127, Math.floor(p.x / PICTURE * 128))) * 4; return trainOf(px[k], px[k + 1], px[k + 2]); });
  for (const k of [0, 1]) {
    const sums = seen.map((_, i) => [-2, -1, 0, 1, 2].filter(d => seen[(i + d + 120) % 120] === k).length), most = Math.max(...sums);
    if (most < 3 || toldBehind[k]) continue;
    const at = sums.indexOf(most) / 120, last = yard.points.findLastIndex(p => p.at <= at);
    behind[k] = yard.points.at(last).n;
  }
}
/* Finds the track: one train drives two or three laps. Only what changes at the same moment of each lap is the train, so people, light and noise do not count.
   For each small area it is known when the front of the train came, so a long train does not matter. */
const WIDE = 128, HIGH = 72;
$("trace").onclick = async () => {
  if (tracing) return stop();
  if (!cam) await openCamera();
  if (!cam) return;
  if (playing()) await stop();
  bend(false); chosen = null;
  tracing = { k: cur, drives: !!all.trains[cur], since: performance.now(), frames: [], was: [], text: all.trains[cur] ? T`Train ${cur + 1} drives two or three laps to show the track. Yellow is what moves now.` : T("Let one train drive two or three laps to show the track. Yellow is what moves now.") };
  if (tracing.drives) say(`${cur + 1} 40 watched`);
  show();
};
async function traceEnd(bends) {
  const { k, drives } = tracing;
  tracing = null;
  if (drives) await stop();
  if (!bends) { sendError = T("The camera could not follow the train, so your track stays as it was. Check that the whole track is in the picture, or drag the track by hand."); drawYard(); return show(); }
  redraw(yard.own ? k : 0, bends);
  yard.placed = true;
  saveYard();
}
function traceOn(at) {
  const t = tracing;
  if (at - t.since > 150000) return traceEnd();
  if (at - (t.last ?? 0) < 90) return;
  t.last = at;
  rough.drawImage(eye, 0, 0, WIDE, HIGH);
  const px = rough.getImageData(0, 0, WIDE, HIGH).data, old = t.was.length > 1 ? t.was.shift() : null;
  t.was.push(px);
  if (!old || at - t.since < 2500) return;  // it first has to get up to speed
  t.frames.push({ at, on: movedCells(px, old) });
  field.querySelector("#carts").innerHTML = `<path d="${t.frames.at(-1).on.map(i => `M${i % WIDE * PICTURE / WIDE} ${Math.floor(i / WIDE) * PICTURE / ratio() / HIGH}h8v8h-8z`).join("")}" fill="#ffc629"/>`;
  if (t.frames.length < 50 || t.frames.length % 15) return;
  const bends = findTrack(t.frames);
  if (bends) traceEnd(bends);
}
/* The small areas that changed. The camera getting brighter or darker as a whole does not count, nor does a single area without neighbours. */
function movedCells(px, old) {
  const cells = WIDE * HIGH, shift = [0, 0, 0], hot = new Uint8Array(cells), on = [], offs = new Float32Array(cells);
  for (let i = 0; i < cells * 4; i++) if (i % 4 < 3) shift[i % 4] += (px[i] - old[i]) / cells;
  for (let i = 0; i < cells; i++) { let off = 0; for (let k = 0; k < 3; k++) off += Math.abs(px[i * 4 + k] - old[i * 4 + k] - shift[k]); offs[i] = off; }
  const enough = Math.max(20, 6 * [...offs].filter((_, i) => i % 8 === 0).sort((a, b) => a - b)[cells >> 4]);  // well above the noise of this camera
  for (let i = 0; i < cells; i++) hot[i] = offs[i] > enough ? 1 : 0;
  for (let y = 1; y < HIGH - 1; y++) for (let x = 1; x < WIDE - 1; x++) {
    const i = y * WIDE + x;
    if (hot[i] && hot[i - 1] + hot[i + 1] + hot[i - WIDE] + hot[i + WIDE] + hot[i - WIDE - 1] + hot[i - WIDE + 1] + hot[i + WIDE - 1] + hot[i + WIDE + 1] > 2) on.push(i);
  }
  return on.length < cells * .4 ? on : [];  // the camera was pushed, or the light went on
}
/* frames: [{at: ms, on: small areas that changed}]. Returns the bends of the track, or null when two laps are not clear yet. */
function findTrack(frames) {
  const n = frames.length, step = (frames[n - 1].at - frames[0].at) / (n - 1), often = new Uint16Array(WIDE * HIGH);
  for (const f of frames) for (const i of f.on) often[i]++;
  // how alike the picture of what moves is, one lap later
  const coarse = frames.map(f => { const c = new Float32Array(144); for (const i of f.on) if (often[i] < n * .6) c[Math.floor(i / WIDE / 8) * 16 + Math.floor(i % WIDE / 8)]++; return c; });
  const alike = [];
  for (let lag = Math.ceil(2500 / step); lag <= n / 2.05; lag++) {
    let both = 0, a = 0, b = 0;
    for (let j = 0; j + lag < n; j += 2) for (let c = 0; c < 144; c++) { const p = coarse[j][c], q = coarse[j + lag][c]; both += p * q; a += p * p; b += q * q; }
    alike[lag] = both / (Math.sqrt(a * b) || 1);
  }
  const most = alike.reduce((x, y) => Math.max(x, y), 0);
  if (most < .3) return null;
  const peaks = Object.keys(alike).map(Number).filter(l => alike[l] > most * .8 && alike[l] >= (alike[l - 1] ?? 0) && alike[l] >= (alike[l + 1] ?? 0));
  for (const lag of peaks.slice(0, 4)) { const found = trackOfLap(frames, lag * step, often); if (found) return found; }
  return null;
}
function trackOfLap(frames, lap, often) {
  const last = new Float64Array(WIDE * HIGH).fill(-Infinity), came = new Map();
  for (const f of frames) for (const i of f.on) {
    if (often[i] < frames.length * .6 && f.at - last[i] > lap * .3 && f.at - frames[0].at > lap * .3) came.set(i, [...(came.get(i) ?? []), f.at]);
    last[i] = f.at;
  }
  // it came to the same area one lap later too
  const pairs = [], middle = list => [...list].sort((a, b) => a - b)[list.length >> 1];
  for (const [i, times] of came) for (const a of times) { const b = times.find(b => Math.abs(b - a - lap) < lap * .06); if (b) pairs.push({ i, at: a, took: b - a }); }
  if (pairs.length < 60) return null;
  lap = middle(pairs.map(p => p.took));
  // for each moment of the lap: where most areas changed together
  const parts = 60, apart = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) / ratio());
  const line = Array.from({ length: parts }, (_, part) => {
    const near = pairs.filter(p => { const off = wrap(p.at / lap - part / parts); return Math.min(off, 1 - off) < .7 / parts; }).map(p => ({ x: (p.i % WIDE + .5) / WIDE, y: (Math.floor(p.i / WIDE) + .5) / HIGH }));
    const best = near.map(p => near.filter(q => apart(p, q) < .035)).sort((a, b) => b.length - a.length)[0] ?? [];
    return best.length < 4 ? null : { part, many: best.length, x: middle(best.map(p => p.x)), y: middle(best.map(p => p.y)) };
  });
  // a train does not jump: keep the longest row of places that it can have driven along
  const some = line.filter(Boolean);
  if (some.length < parts * .4) return null;
  const first = some.reduce((a, b) => b.many > a.many ? b : a), pace = middle(some.map((p, j) => { const q = some[(j + 1) % some.length]; return apart(p, q) / ((q.part - p.part + parts) % parts || 1); }));
  const row = [...some.slice(some.indexOf(first)), ...some.slice(0, some.indexOf(first)), { ...first, last: true }].map((p, j) => ({ ...p, turn: p.last ? parts : (p.part - first.part + parts) % parts, score: j ? -Infinity : 0, from: null }));
  row.forEach((p, j) => { for (const q of row.slice(0, j)) if (q.score + Math.min(p.many, 12) > p.score && apart(p, q) < 2.2 * pace * (p.turn - q.turn) + .015) { p.score = q.score + Math.min(p.many, 12); p.from = q; } });
  const seen = [];
  for (let p = row.at(-1).from; p; p = p.from) seen.unshift(p);
  if (seen.length < parts * (frames.at(-1).at - frames[0].at > 3.2 * lap ? .4 : .85)) return null;
  // it drives at one speed, while anything else that happens to repeat jumps about
  const steps = seen.map((p, j) => { const q = seen[(j + 1) % seen.length]; return apart(p, q) / ((q.part - p.part + parts) % parts || 1); }).sort((a, b) => a - b);
  if (steps[Math.floor(steps.length * .85)] > 6 * steps[Math.floor(steps.length * .15)]) return null;
  // where it was out of sight it went on as it came: a smooth bend between the places before and after
  const whole = seen.flatMap((p, j) => {
    const n = seen.length, at = d => seen[(j + d + n) % n], q = at(1), gap = (q.turn - p.turn + parts) % parts || parts, pull = (a, b, v) => (b[v] - a[v]) / ((b.turn - a.turn + parts) % parts || 1) * gap, a = at(-3), b = at(4);
    return Array.from({ length: gap }, (_, k) => { const t = k / gap; return Object.fromEntries(["x", "y"].map(v => [v, gap < 3 ? p[v] + (q[v] - p[v]) * t : (2 * t ** 3 - 3 * t * t + 1) * p[v] + (t ** 3 - 2 * t * t + t) * pull(a, p, v) + (3 * t * t - 2 * t ** 3) * q[v] + (t ** 3 - t * t) * pull(q, b, v)])); });
  });
  // the corners of the small areas smoothed away, then bends at even distances
  const smooth = whole.map((_, j) => { const near = [-2, -1, 0, 1, 2].map(d => whole[(j + d + whole.length) % whole.length]); return Object.fromEntries(["x", "y"].map(v => [v, (near[0][v] + 2 * near[1][v] + 3 * near[2][v] + 2 * near[3][v] + near[4][v]) / 9])); });
  const far = [0];
  smooth.forEach((p, j) => far.push(far[j] + apart(p, smooth[(j + 1) % smooth.length])));
  if (far.at(-1) < .3) return null;
  return Array.from({ length: 14 }, (_, b) => {
    const goal = far.at(-1) * b / 14, j = Math.max(1, far.findIndex(f => f > goal)) - 1, p = smooth[j], q = smooth[(j + 1) % smooth.length], part = (goal - far[j]) / (far[j + 1] - far[j] || 1);
    return [inside(p.x + (q.x - p.x) * part), inside(p.y + (q.y - p.y) * part)];
  });
}
function show() {
  now = all.trains[cur] ?? {};
  const connected = !!all.trains[cur], going = playing(), driving = all.trains.filter((t, k) => t && P[k].steps.length || t && k === cur && steps.length).length;
  [0, 1].forEach(k => {
    const t = all.trains[k];
    $(`tab${k}`).setAttribute("aria-selected", k === cur);
    write($(`tab${k}`).lastChild.lastChild, !all.running ? T("Not started") : !t ? T("Press its green button") : t.auto?.held ? T("Held by a signal") : t.auto?.dwell ? `${named(t.auto.last)?.name || T("Stands")}, ${Math.ceil(t.auto.dwell)} s` : t.waiting ? T("Waiting for the other") : t.dwell ? T("At the STOP house") : T("Connected"));
    const cell = $(`tab${k}`).querySelector(".battery"), charge = t?.battery;
    cell.hidden = charge == null;
    write(cell, T`${charge}%`); cell.dataset.tip = T`Battery ${charge}%`;
    cell.style.setProperty("--charge", T`${charge}%`); cell.classList.toggle("low", charge < 20);
  });
  $("play").disabled = automatic() ? !!missing() : !driving;
  write($("play"), going ? T("Restart") : (automatic() ? drivers().length : driving) > 1 ? T("Play both") : T("Play"));
  write($("stop"), all.trains.some(t => t?.stopping && t.speed) ? T("Stop now!") : T("Stop"));
  $("lap").disabled = $("lap3").disabled = !connected;
  $("lap1").disabled = !connected || !laps.length;
  if (!connected && lapStage) lapTo(0, T("Lap timing cancelled because the train disconnected."));
  $("lamp").style.visibility = connected ? "" : "hidden";
  $("lamp").firstChild.textContent = now.light == null ? T("No light plugged in") : T("Light now");
  $("lamp").querySelectorAll("button").forEach(b => { b.disabled = now.light == null; b.setAttribute("aria-pressed", b.dataset.light === now.light); });
  $("speed").firstChild.textContent = Math.abs(now.speed ?? 0);
  $("lapnow").hidden = now.place == null;
  if (now.place != null) $("lapnow").firstChild.textContent = Math.floor(Math.abs(now.place - home())) + 1;
  const placed = all.trains.map(t => t?.place != null);
  $("marks").hidden = !(placed[0] && placed[1] || (placed[0] || placed[1]));
  [...$("marks").children].forEach((b, k) => { b.disabled = !placed[k]; });
  $("note").textContent = sendError || heardFrom(all.problem) || (playing() && learned ? learned : changedWhilePlaying ? T("Press Restart to use your changes.")
    : now.step != null ? (repeat === Infinity ? T`Train ${cur + 1}, round ${now.round}` : T`Train ${cur + 1}, round ${now.round} of ${repeat}`) : all.running ? "" : T("Double-click “Start train” to connect."));
  [...$("steps").children].forEach((li, i) => li.classList.toggle("now", i === now.step));
  for (const b of document.querySelectorAll("#lang, #colors, #text button, #before, #setups [data-open]")) b.disabled = playing() || !!tracing || lapStage > 0;  // the page loads again, and that would stop the camera
  if (tipped && !tipped.isConnected) hideTip();
  tellPilot();
}
/* The stopwatch measures your own presses. Lap and Stop each keep a time; the average can become a lap time or the length of a stop. */
let watchFrom = null, watchNext = 0, watchPressed = 0, watchStill = 0, times = [], driven = new Set();  // driven: the speeds of the train since the last press
const mean = () => { const good = times.filter(t => t.good); return good.reduce((sum, t) => sum + t.seconds, 0) / good.length; };
function watchTick() {
  write($("watchtime"), (watchFrom == null ? watchStill : Math.max(0, performance.now() - watchFrom) / 1000).toFixed(1).replace(".", comma));
  cancelAnimationFrame(watchNext);
  if (watchFrom != null) watchNext = requestAnimationFrame(watchTick);
}
function keepTime(at) {
  const seconds = (at - watchFrom) / 1000;
  if (seconds < .5) return;  // pressed twice
  times.push({ seconds, good: true, speeds: [...driven] });
  if (times.at(-1).speeds.length === 1 && times.at(-1).speeds[0]) $("watchspeed").value = times.at(-1).speeds[0];
  watchFrom = at; watchStill = seconds;
  driven = new Set([Math.abs(now.speed ?? 0)]);
}
function watchPress(id, at) {
  if (id === "watchgo") {
    if (watchFrom == null) { watchFrom = at; driven = new Set([Math.abs(now.speed ?? 0)]); }
    else { keepTime(at); watchFrom = null; }
  } else if (id === "watchnote" && watchFrom != null) keepTime(at);
  else if (id === "watchzero") { watchFrom = null; watchStill = 0; times = []; }
  showTimes();
}
function stopToSet() {
  const p = view() === "loop" ? track[picked] : steps[open];
  return !p ? null : view() === "loop" ? p.kind === "station" && shown(p) ? { name: T("Use as stop at this house"), set: v => { p.value = v; saveTrack(); } } : null
    : { name: T`Use for step ${open + 1}`, set: v => { setSeconds(open, v); save(); } };
}
function showTimes() {
  watchTick();
  write($("watchgo"), watchFrom == null ? T("Start") : T("Stop"));
  $("watchnote").disabled = watchFrom == null;
  const good = times.filter(t => t.good), all = good.map(t => t.seconds), to = stopToSet();
  $("watchlist").innerHTML = times.map((t, k) => `<button data-time="${k}" aria-pressed="${t.good}" data-tip="${t.good ? T("Leave this one out") : T("Count this one")}">${T`${t.seconds.toFixed(1)} s`}</button>`).join("");
  $("average").hidden = !good.length;
  write($("watchsum"), good.length ? T`Average ${mean().toFixed(1)} s of ${good.length}` : "");
  if (!good.length) return;
  write($("mean"), T`${mean().toFixed(1)} s`);
  write($("spread"), good.length > 1 ? T`average of ${good.length}, from ${Math.min(...all).toFixed(1)} to ${Math.max(...all).toFixed(1)}` : T("one time. More give a better average."));
  write($("uselap"), T`Use as lap time of train ${cur + 1}`);
  $("usestop").hidden = !to;
  write($("usestop"), to?.name ?? "");
  write($("watchwarn"), good.some(t => t.speeds.length > 1) ? T("The train changed speed during these times. For a lap time, let it drive at one speed.") : "");
}
$("watch").onpointerdown = event => { watchPressed = event.timeStamp; };  // the press counts, not the release
$("watch").onclick = event => { const button = event.target.closest("button"); if (button) watchPress(button.id, event.detail ? watchPressed : event.timeStamp); };
$("watchlist").onclick = event => { const t = times[event.target.dataset.time]; if (t) { t.good = !t.good; showTimes(); } };
$("uselap").onclick = () => {
  const speed = Math.max(SLOWEST, Math.min(100, Math.round(+$("watchspeed").value) || 50));
  $("watchspeed").value = speed;
  setLap(speed, mean());
};
$("usestop").onclick = () => { stopToSet()?.set(+mean().toFixed(1)); draw(); };
/* Setups: everything that decides how the trains drive, under a name. controller.py stores and opens them, and keeps what you had before. */
let setups = [], setupNow = "", setupsShown = "";
function drawSetups({ setups: names, settings, before }) {
  const key = JSON.stringify([names, settings.setup, before]);
  if (key === setupsShown) return;
  if (settings.setup !== setupNow && document.activeElement !== $("setupname")) $("setupname").value = settings.setup ?? "";
  [setups, setupNow, setupsShown] = [names, settings.setup ?? "", key];
  $("setups").innerHTML = names.map(n => `<li><button data-open="${safe(n)}"${n === setupNow ? ' aria-current="true"' : ""} data-tip="${T("Opens this setup in place of what you have now.")}">${safe(n)}</button><button data-drop="${safe(n)}" aria-label="${T`Delete ${safe(n)}`}">×</button></li>`).join("");
  $("before").hidden = !before;
}
async function setup(does, name) {
  try {
    await saving.catch(() => {});
    await post(`/setup/${does}`, name);
    if (does === "open") {
      takeChoices((await (await fetch("/status")).json()).settings);
      return location.reload();
    }
    $("setupnote").textContent = does === "save" ? T`Saved as ${name}.` : T`${name} is deleted.`;
  } catch { $("setupnote").textContent = T("That did not work. Try again."); }
}
$("keepas").onsubmit = event => {
  event.preventDefault();
  const typed = $("setupname").value.normalize().replace(/[^\p{L}\p{N}_ -]/gu, "").replace(/^[ -]+/, "").trim(), name = setups.find(n => n.toLowerCase() === typed.toLowerCase()) ?? typed;
  $("setupname").value = name;
  if (!name) { $("setupnote").textContent = T("Give it a name first."); return $("setupname").focus(); }
  if (name !== setupNow && setups.includes(name) && !confirm(T`Replace the setup ${name} with what you have now?`)) return;
  setup("save", name);
};
$("setups").onclick = ({ target }) => {
  const { open, drop } = target.dataset;
  if (open) setup("open", open);
  else if (drop && confirm(T`Delete the setup ${drop}? This cannot be undone.`)) setup("delete", drop);
};
$("before").onclick = () => setup("open", "-before");
let soundsShown, finished;
async function refresh() {
  const asked = Date.now(), went = playing();
  let next = { running: false, trains: [null, null] };
  try { next = await (await fetch("/status", { signal: AbortSignal.timeout(3000) })).json(); } catch {}
  if (next.settings && !synced) takeChoices(next.settings);
  if (next.setups) drawSetups(next);
  all = next;
  seenAt = performance.now();
  driven.add(Math.abs(all.trains[cur]?.speed ?? 0));
  let fresh = false;
  if (String(next.sounds) !== String(soundsShown)) { soundsShown = next.sounds; fresh = !document.activeElement?.matches("input"); }
  next.programs?.forEach((text, k) => on(k, () => {
    if (text === saved || drag || asked - lastEdit <= 1000) return;
    saved = text;
    parse(text);
    fresh = true;
  }));
  if (next.track != null && next.track !== trackSaved && !spotDrag && asked - trackEdit > 1000) { trackSaved = next.track; parseTrack(next.track); fresh = true; }
  if (next.auto != null && next.auto !== yardSaved && !held && asked - yardEdit > 1000) { yardSaved = next.auto; parseYard(next.auto); fresh = true; }
  if (fresh) { draw(); drawYard(); }
  corrected();
  learn();
  finished ??= next.finished;
  if (went && !playing()) { changedWhilePlaying = false; if (next.finished > finished && performance.now() - stoppedAt > 4000 && !next.problem) party(); }
  if (!playing()) finished = next.finished;
  show();
  if (automatic()) drawPicture(); else { placeTrain(); rideLoop(); }
  setTimeout(refresh, 300);
}
let lastView;
try { lastView = localStorage.view; } catch {}
setView(lastView === "loop" ? "loop" : "program");
let lastMode;
try { lastMode = localStorage.mode; } catch {}
setMode(lastMode === "auto");
let merry;
try { merry = localStorage.xmas; } catch {}
setXmas(merry ? merry === "yes" : new Date().getMonth() === 11);  // Christmas by itself in December, until someone chooses
refresh();
try { if (sessionStorage.menu) { delete sessionStorage.menu; $("menu").showPopover(); } } catch {}
