// Checks the sums and the rules of the page without a browser: node tests/page.js
const fs = require("fs"), vm = require("vm"), assert = require("assert"), path = require("path");
const read = name => fs.readFileSync(path.join(__dirname, "..", "page", name), "utf8");

/* Elements that keep what is written to them and find nothing else. */
class Stub {
  constructor() {
    const names = new Set();
    Object.assign(this, { style: { setProperty() {} }, dataset: {}, children: [], options: [], textContent: "", innerHTML: "", value: "", clientWidth: 1200, clientHeight: 700, offsetWidth: 10, offsetHeight: 10, videoWidth: 0, videoHeight: 0, disabled: false, hidden: false, listeners: {} });
    this.classList = { add: n => names.add(n), remove: n => names.delete(n), contains: n => names.has(n), toggle: (n, on = !names.has(n)) => { on ? names.add(n) : names.delete(n); return on; } };
  }
  get child() { return this.only ??= new Stub(); }
  get firstChild() { return this.child; }
  get lastChild() { return this.child; }
  get lastElementChild() { return this.child; }
  get firstElementChild() { return this.child; }
  querySelector() { return this.child; }
  querySelectorAll() { return []; }
  closest() { return this; }
  matches() { return false; }
  contains() { return false; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 1200, bottom: 700, width: 1200, height: 700 }; }
  getContext() { return { canvas: new Stub(), drawImage() {}, fillRect() {}, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }; }
  addEventListener(name, work) { (this.listeners[name] ??= []).push(work); }
  getAttribute() { return null; }
  play() { return Promise.resolve(); }
}
for (const name of ["setAttribute", "removeAttribute", "append", "replaceChildren", "remove", "focus", "blur", "select", "click", "setPointerCapture", "showPopover", "hidePopover", "togglePopover", "showModal", "close", "scrollIntoView", "pause"]) Stub.prototype[name] = () => {};

/* Sound: everything can be called, connected and set, and nothing is heard. */
const silent = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : k === "then" ? undefined : silent(), set: () => true, apply: silent, construct: silent });
const find = q => /dialog|name=title/.test(q) ? null : new Stub();
function open(stored = {}) {
  const byId = {}, sent = [], document = new Stub();
  Object.assign(document, { body: new Stub(), documentElement: new Stub(), activeElement: new Stub(), title: "x", hidden: false, adoptedStyleSheets: [], getElementById: id => byId[id] ??= new Stub(), createElement: () => new Stub(), createTreeWalker: () => ({ nextNode: () => null }), querySelector: find });
  const world = { document, console, URL, Blob, Intl, AbortSignal, performance, setTimeout: (work, ms) => ms > 100 ? 0 : setTimeout(work, ms), clearTimeout, setInterval: () => 0, clearInterval, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    localStorage: { getItem: n => stored[n] ?? null, setItem: (n, v) => { stored[n] = v; }, ...stored }, sessionStorage: {}, navigator: { language: "en" }, location: { reload() {} }, innerWidth: 1200, innerHeight: 700, devicePixelRatio: 1, confirm: () => true,
    matchMedia: () => ({ matches: false, addEventListener() {} }), ResizeObserver: class { observe() {} }, Option: Stub, Worker: class { terminate() {} }, CSS: { escape: x => x }, NodeFilter: { SHOW_TEXT: 4 }, Audio: Stub, AudioContext: silent(), CSSStyleSheet: class { insertRule() {} replaceSync() {} }, addEventListener() {},
    fetch: async (url, options) => { if (options?.method === "POST") { sent.push(`${url} ${options.body}`); return { ok: !world.down }; } return { ok: true, json: async () => ({ running: !!world.trains, trains: world.trains ?? [null, null] }), text: async () => "" }; } };
  for (const [, name] of read("app.js").matchAll(/new (\w+(?:Node|Buffer|Wave))\b/g)) world[name] = silent();
  world.window = world;
  vm.createContext(world);
  for (const file of ["words.js", "icons.js", "app.js"]) vm.runInContext(read(file), world, { filename: file });
  return { run: code => vm.runInContext(code, world), sent, byId, world };
}
const wait = ms => new Promise(done => setTimeout(done, ms));

(async () => {
  let { run, sent, byId, world } = open();
  // one STOP house stops the train in every lap
  run(`parseTrack("station at 0.5 stop 5 sound off"); parse("run 40 for 60\\n# lap at 40 took 12"); use(0); globalThis.r = simulate(36000, 1)`);
  assert.equal(run("r.stops.length"), 5);
  // lines written by hand: remarks and double spaces do not matter
  run(`parse("run  50   for 5 # fast\\nsound  air  horn # loud\\nstop for 3\\nrepeat  forever # x\\n# lap at 50 took 0\\n# lap at 40 took 12\\n# lap length 0")`);
  assert.equal(run("stepsText({ steps, repeat })"), "run 50 for 5\nsound air horn\nstop for 3\nrepeat forever\n");
  assert.equal(run("JSON.stringify([laps, lapLength])"), '[[{"speed":40,"seconds":12}],null]');
  run(`parseTrack("station  at 0.2   stop 4 sound  long whistle # here\\n# running steam")`);
  assert.equal(run("trackText()"), "station at 0.2 stop 4 sound long whistle\n# running steam\n");
  // Undo without anything to undo keeps what is there
  run(`trackHistory = []; history = []; document.body.classList.add("looping"); $("undo").onclick()`);
  assert.equal(run("track.length"), 1);
  run(`document.body.classList.remove("looping"); $("undo").onclick()`);
  assert.equal(run("steps.length"), 2);
  // two quick taps are no lap of 0 seconds
  run("shiftLaps(40, 0.01)");
  assert(run("laps.every(l => l.seconds >= 1)"));
  // a sound name is text, not part of the page
  assert(!run(`all.sounds = ['<img src=x>"']; chips("Sound", "")`).includes("<img"));
  // Backspace in an open dialog, or held down, removes nothing
  const key = (more = {}) => { world.pressing = { key: "Backspace", target: { matches: () => false, closest: () => null }, preventDefault() {}, ...more }; run("for (const work of document.listeners.keydown) work(pressing)"); };
  run("open = 0");
  key({ repeat: true });
  world.document.querySelector = q => q === "dialog[open]" ? {} : find(q);
  key();
  assert.equal(run("steps.length"), 2);
  world.document.querySelector = find;
  key();
  assert.equal(run("steps.length"), 1);
  // a change that was not saved does not block Play for good
  world.down = true;
  world.setTimeout = (work, ms) => setTimeout(work, Math.min(ms ?? 0, 20));
  run(`steps[0].seconds = 9; save()`);
  await wait(10);
  assert(run("sendError").includes("not saved"));
  world.down = false;
  await wait(60);
  sent.length = 0;
  await run(`$("play").onclick()`);
  assert.deepEqual(sent, ["/command play"]);
  // typing and then pressing a button: the lists are drawn only after the click
  world.typing = { target: { closest: () => ({}) } };
  run(`for (const work of document.listeners.pointerdown) work({ pointerType: "mouse", target: { closest: q => q === "button" ? {} : null } }); for (const work of document.listeners.change) work({}); $("steps").innerHTML = "old"; draw()`);
  assert.equal(run(`$("steps").innerHTML`), "old");
  run("for (const work of document.listeners.pointerup) work({})");
  await wait(60);
  assert.notEqual(run(`$("steps").innerHTML`), "old");

  // Automatic
  ({ run, sent, byId, world } = open({ mode: "auto" }));
  const train = (more = {}) => ({ speed: 0, auto: null, step: null, light: null, ...more });
  world.trains = [train(), train()];
  run("all = { running: true, trains, sounds: [] }; show()");
  // whatever ends the camera, the mode or the search for the track, also stops the train that drives for it
  for (const [what, does] of [["camera off", "closeCamera()"], ["Manual", "setMode(false)"], ["Stop", "stop()"], ["Cancel", `$("trace").onclick()`], ["no result", "traceEnd()"], ["other tab, then no result", "$('tab1').onclick(); traceEnd()"]]) {
    run(`setMode(true); use(0); stoppedAt = -1e9; cam = { stream: { getTracks: () => [] } }; tracing = { k: 0, drives: true, frames: [], was: [], text: "x" }`);
    sent.length = 0;
    run(does);
    await wait(5);
    assert.deepEqual(sent.filter(t => t.startsWith("/command")), ["/command s"], what);
    assert.equal(run("tracing"), null, what);
    if (what.endsWith("result")) assert(run("sendError").includes("could not follow"), what);
  }
  // a lap test does not go on in Automatic
  run("setMode(false); stoppedAt = -1e9; lapPlan = [50]; lapStage = 1");
  sent.length = 0;
  run("setMode(true)");
  await wait(5);
  assert(sent.includes("/command s") && run("lapStage") === 0);
  // a stop signal with a brick in it: Undo of something else changes nothing, a new size stops the drive, as the empty place is not known any more
  world.trains[0].auto = { last: null, times: {} };
  run(`cam = { first: 0, stream: { getTracks: () => [] } }; stoppedAt = -1e9; light = 100;
    globalThis.s = { id: 1, x: .370836, y: .5, size: .07, need: .25, see: "any", does: "stop", where: 0, name: "", color: null };
    globalThis.empty = new Uint8ClampedArray(576).fill(100); globalThis.brick = Uint8ClampedArray.from(empty, (v, i) => i % 4 ? v : 250);
    yard.signs = [s]; watchSign(s, empty, 2000); watchSign(s, brick, 3000); watchSign(s, brick, 3500)`);
  assert(run("spotted[1].on"));
  sent.length = 0;
  run("s = { ...s, x: .3708 }; watchSign(s, brick, 3600)");
  assert(run("spotted[1].on") && !sent.length);
  run("s.size = .09; watchSign(s, brick, 3700)");
  await wait(5);
  assert.deepEqual(sent, ["/command s"]);
  // with one colour the empty place does not matter: it stays on
  run(`Object.assign(s, { see: "color", color: [250, 100, 100, 100] }); spotted = {}; stoppedAt = -1e9; watchSign(s, brick, 4000); watchSign(s, brick, 4500); s.x = .4; watchSign(s, brick, 4600); watchSign(s, brick, 9000)`);
  assert(run("spotted[1].on"));
  assert.equal(sent.length, 1);
  assert(/^watch \d{1,9} stop 0$/.test(run("yard.signs = [s]; watchText()")));
  // two colours that look the same are told; points that are gone are not kept as the place of a train
  world.trains[0].auto = null;
  run("yard.colors = [[[200, 10, 10, 100]], [[205, 12, 10, 100]]]; drawTrains()");
  assert(run(`$("trainnote").textContent`).includes("almost the same"));
  run(`behind = [1, 7]; parseYard("start 40\\npoint 7 at 0.2")`);
  assert.equal(run("JSON.stringify(behind)"), "[null,7]");
  // every text of the page is there in Slovenian too
  const words = vm.runInNewContext(`${read("words.js")}; WORDS.sl`), source = read("app.js");
  const missing = [...source.matchAll(/\bT\("([^"]+)"\)/g)].map(m => m[1]).filter(t => !(t in words));
  assert.deepEqual(missing, []);
  console.log("Self-check passed");
  process.exit(0);
})().catch(error => { console.error(error); process.exit(1); });
