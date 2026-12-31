import { writeFileSync, mkdirSync } from "node:fs";
import { world, camera, DEFS, LAP, SIGNAL } from "./world.mjs";
import { ui, picture, text, wide, rect, cursor, spots } from "./ui.mjs";
export const FPS = 60, CUTS = { open: 0, setup: 4, station: 12, signal: 18, brick: 23, end: 29, over: 34 };
const INK = "#14303d", clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => clamp((t - a) / (b - a)), ease = x => x * x * (3 - 2 * x), io = (t, a, b) => { const x = seg(t, a, b); return x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2; }, mix = (a, b, k) => a + (b - a) * k, pop = (t, a) => { const x = clamp((t - a) / .35); return x <= 0 ? 0 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };
const SPEED = 21, BELL = spots;
export const CLICKS = [5, 6.15, 7.35, 7.65, 8.3, 8.85, 9.7, 10.35, 11.15, 19.15, 20.75];
export const STOP = { arrive: 1.4, leave: 4.4 }, BRICK = { down: .8, held: 2.1, up: 4, go: 4.3 };
/* Distance along the track: full speed, brake until "still", wait, speed up again from "go". */
const run = (t, still, go, v = SPEED, brake = 1.3, up = 1.2) => t < still - brake ? v * (t - still + brake / 2) : t < still ? -v * (still - t) ** 2 / 2 / brake : t < go ? 0 : t < go + up ? v * (t - go) ** 2 / 2 / up : v * (t - go - up / 2);
const pace = (f, t) => (f(t + .02) - f(t - .02)) / .04 / SPEED * 40;
const AT = { slow: 36, stop: 141, fast: 196 };
const points = (o = {}) => [{ at: AT.slow, kind: "slow", does: "Slow down to 30" }, { at: AT.stop, kind: "stop", name: "Station", does: "Stop 3 s", extra: "Stop 3 s, bell" }, { at: AT.fast, kind: "fast", does: "Speed up to 60" }];
const caption = (words, t, a, b, y = 985) => {
  const k = ease(seg(t, a, a + .3)) * (1 - ease(seg(t, b - .25, b))); if (!k) return "";
  const w = wide(words, 46, "round") + 84; return `<g opacity="${k.toFixed(3)}" transform="translate(0 ${((1 - k) * 16).toFixed(1)})">${rect(960 - w / 2, y - 58, w, 92, 20, INK, 'fill-opacity=".94"')}${text(words, 960, y + 4.500, 46, { font: "round", fill: "#fff", anchor: "middle" })}</g>`;
};
/* What the app shows, small in the corner. */
const corner = (st, status) => { const w = 640, x = 1920 - w - 48, y = 44, h = w * .5625;
  return rect(x - 8, y - 2, w + 16, h + 84, 20, "#000", 'fill-opacity=".22"') + rect(x - 12, y - 12, w + 24, h + 84, 20, "#fff") + picture(st, x, y, w) + text(status, x + 8, y + h + 44, 27); };

const scenes = {
  open(t) {
    const k = ease(t / 4), c = camera([mix(-54, -48, k), mix(-65, -67, k), 30], [mix(4, 7, k), -20, 9], 60);
    return world(c, { s: 6 + SPEED * t, webcam: [20, -48, .9] }) + caption("A webcam watches your track", t, .5, 4.2);
  },
  setup(t) {
    const pts = [], c = { track: 1, name: 2.15, less1: 3.35, less2: 3.65, bell: 4.3, done: 4.85, slow: 5.7, fast: 6.35, play: 7.15 }, down = a => t >= a && t < a + .13;
    const typed = "Station".slice(0, Math.floor(clamp((t - 2.3) / .1, 0, 7))), stop = 5 - (t > c.less1) - (t > c.less2), sound = t > c.bell ? "bell" : "whistle", open = t < c.done + .08;
    if (t > c.track) pts.push({ at: AT.stop, kind: "stop", name: typed, does: `Stop ${stop} s`, extra: (typed ? `Stop ${stop} s, ` : "") + sound, chosen: open, pop: pop(t, c.track) });
    if (t > c.slow) pts.push({ ...points()[0], pop: pop(t, c.slow) }); if (t > c.fast) pts.push({ ...points()[2], pop: pop(t, c.fast) });
    const driving = t > c.play + .1, press = down(c.less1) || down(c.less2) ? "less" : down(c.bell) ? "Bell" : down(c.done) ? "done" : down(c.slow) ? "slow" : down(c.fast) ? "fast" : down(c.play) ? "play" : "";
    const go = Math.max(0, t - c.play - .1), s = 33.9 + SPEED * go * Math.min(1, go / 2);
    const { svg, at } = ui({ points: pts, s, driving, press, speed: 40 * Math.min(1, go), status: driving ? "Train 1 drives to “Slow down to 30”." : pts.length ? "Press Play and Train 1 drives off." : "Now click the track where something should happen.", editor: pts[0] && open ? { typed, stop, sound, focus: t > c.name && t < c.less1, caret: t % .8 < .5 } : null });
    Object.assign(KEEP, at);
    const open1 = OPEN, path = [[0, [760, 560]], [c.track, spots.onTrack(AT.stop)], [c.name, open1.name], [c.less1, open1.less], [c.bell, open1.bell], [c.done, open1.done], [c.slow, OPEN.slow], [c.fast, OPEN.fast], [c.play, spots.play]];
    return shown(svg, t, path, Object.values(c), [[0, [720, 400], 1], [1.35, [720, 400], 1], [2, [1180, 300], 2.05], [4.95, [1180, 300], 2.05], [5.5, [720, 400], 1]]) + caption("Click the track to add a stop", t, .15, 1.75) + caption("Name it and choose what happens", t, 1.95, 4.85) + caption("Add more points, then press Play", t, 5.1, 8.2);
  },
  station(t) {
    const f = t => run(t, STOP.arrive, STOP.leave), s = AT.stop + f(t), left = Math.ceil(clamp(STOP.leave - t, 0, 3)), still = t >= STOP.arrive && t < STOP.leave, k = ease(t / 6);
    const c = camera([mix(-19, -22, k), -13, 20], [mix(-1, -2, k), 26, 2.500], 60);
    const st = { points: points(), s, driving: true, only: "Station" };
    return world(c, { s }) + corner(st, still ? `Train 1 stands at Station for ${left} s more.` : t < STOP.arrive ? "Train 1 drives to Station." : "Train 1 drives to “Speed up to 60”.") + caption("It stops there and rings the bell", t, .3, 3.6) + caption("Then it drives on by itself", t, 3.8, 6.2);
  },
  signal(t) {
    const c = { sign: 1.15, place: 2.75 }, down = a => t >= a && t < a + .13, s = AT.fast + 12 + SPEED * t * .62, sign = t > c.place ? { pop: pop(t, c.place), chosen: true } : null;
    const { svg, at } = ui({ points: points(), s, driving: true, speed: 60, press: down(c.sign) ? "sign" : "", placing: t > c.sign && !sign, sign, status: s % LAP > AT.slow && s < LAP + 90 ? "Train 1 drives to Station." : "Train 1 drives to “Slow down to 30”." });
    return shown(svg, t, [[0, [880, 470]], [c.sign, SIGN ?? at.sign], [c.place, spots.sign]], Object.values(c), [[0, [720, 400], 1], [3.1, [720, 400], 1], [3.9, [560, 480], 1.75]]) + caption("Want to step in? Add a stop signal", t, .2, 5.2);
  },
  brick(t) {
    const f = t => run(t, BRICK.held, BRICK.go, 14, 1.1, 1), s = 28 + f(t), drop = seg(t, BRICK.down - .45, BRICK.down), b = t < BRICK.down ? 34 * (1 - drop ** 2) : t < BRICK.up ? .9 * Math.abs(Math.sin(seg(t, BRICK.down, BRICK.down + .22) * Math.PI)) : 38 * ease(seg(t, BRICK.up, BRICK.up + .4)), here = t > BRICK.down - .45 && t < BRICK.up + .4, seen = t > BRICK.down + .1 && t < BRICK.up + .12, k = ease(t / 6);
    const c = camera([mix(-14, -11, k), -61, 25], [mix(6, 7, k), -21, 3], 52), st = { points: points(), s, driving: true, brick: here ? b : null, sign: { seen }, only: "Stop signal" };
    return world(c, { s, brick: here ? b : null }) + corner(st, seen ? "Train 1 waits until nothing is at “Stop signal”." : "Train 1 drives to “Slow down to 30”.") + caption("Put a brick or your hand there: trains wait", t, .3, 3.7) + caption("Take it away and they drive on", t, 3.9, 6.2);
  },
  end(t) {
    const c = camera([0, -.02, 96], [0, 0, 0], 60), a = (d, l = .4) => ease(seg(t, d, d + l));
    return world(c, { s: 20 + SPEED * t, bare: true }) + `<g opacity="${a(.15)}">${text("Brick train control", 960, 500, 112, { font: "round", anchor: "middle" })}</g><g opacity="${a(.7)}">${text("Free and open source, for Mac and Windows", 960, 578, 44, { anchor: "middle" })}</g><g opacity="${a(1.2)}">${text("github.com/simonrek/brick-train-control", 960, 648, 38, { font: "med", anchor: "middle" })}</g>` + `<rect width="1920" height="1080" opacity="${ease(seg(t, 4.5, 5))}"/>`;
  },
};
const KEEP = {};
/* Where the buttons are while the editor is open, and after: measured once. */
const base = { s: 34, status: "", points: [{ at: AT.stop, kind: "stop", name: "", does: "Stop 5 s", chosen: true }] };
const OPEN = { ...ui({ ...base, editor: { typed: "", stop: 5, sound: "whistle" } }).at }; { const one = ui({ ...base }).at, two = ui({ ...base, points: points().slice(0, 2) }).at; OPEN.slow = one.slow; OPEN.fast = two.fast; }
const SIGN = ui({ ...base, points: points() }).at.sign;
/* The app window with its mouse, and a view that moves closer. */
function shown(svg, t, path, clicks, views) {
  const pick = (list, a) => { const i = Math.max(0, list.findLastIndex(p => p[0] <= t)), p = list[i], n = list[i + 1]; return [p, n]; };
  let [p, n] = pick(path), x = p[1][0], y = p[1][1]; if (n) { const k = io(t, Math.max(p[0] + .16, n[0] - .75), n[0] - .04); x = mix(x, n[1][0], k); y = mix(y, n[1][1], k); }
  let [v, w] = pick(views), cx = v[1][0], cy = v[1][1], z = v[2]; if (w) { const k = io(t, v[0], w[0]); cx = mix(cx, w[1][0], k); cy = mix(cy, w[1][1], k); z = mix(z, w[2], k); }
  const W = 1530, H = 850, X = 195, Y = 32, s = W / 1440 * z, half = [W / 2 / s, H / 2 / s]; cx = clamp(cx, half[0], 1440 - half[0]); cy = clamp(cy, half[1], 800 - half[1]);
  const click = clicks.findLast(c => t >= c && t < c + .4), q = click == null ? 0 : (t - click) / .4;
  return `<rect width="1920" height="1080" fill="#ffc629"/>${studs}<g>${rect(X + 4, Y + 12, W, H, 22, "#7a5200", 'fill-opacity=".35"')}<clipPath id="win"><rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="22"/></clipPath><g clip-path="url(#win)"><g transform="translate(${X + W / 2} ${Y + H / 2}) scale(${s}) translate(${-cx} ${-cy})">${svg}${click == null ? "" : `<circle cx="${x}" cy="${y}" r="${8 + 22 * q}" fill="none" stroke="#14303d" stroke-width="${4 * (1 - q)}" opacity="${1 - q}"/>`}${cursor(x, y, 1.35 / Math.sqrt(z), clicks.some(c => t >= c && t < c + .13))}</g></g></g>`;
}
let studs = ""; for (let x = 48; x < 1920; x += 96) for (let y = 60; y < 1100; y += 96) studs += `<circle cx="${x + 3}" cy="${y + 5}" r="29" fill="#d99f0c"/><circle cx="${x}" cy="${y}" r="29" fill="#ffcf4a"/>`;

export function frame(t) {
  const names = Object.keys(scenes), i = names.findLastIndex(n => CUTS[n] <= t);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">${DEFS}${scenes[names[i]](t - CUTS[names[i]])}</svg>`;
}
if (process.argv[1].endsWith("film.mjs") && process.argv[2]) {
  const [, , dir, ...times] = process.argv; mkdirSync(dir, { recursive: true });
  if (times[0] === "range") for (let n = +times[1]; n < +times[2]; n++) writeFileSync(`${dir}/${String(n).padStart(5, "0")}.svg`, frame(n / FPS));
  else for (const t of times) writeFileSync(`${dir}/t${String((+t).toFixed(2)).padStart(5, "0")}.svg`, frame(+t));
}
