/* The app's Automatic page, rebuilt from its own styles, icons and words, at 1440 x 800. */
import { readFileSync } from "node:fs";
import { world, webcam, track, SIGNAL, LAP, setLetters } from "./world.mjs";
const fonts = JSON.parse(readFileSync(new URL("fonts.json", import.meta.url)));
const app = process.env.APP;
export const ICONS = new Function("distinct", readFileSync(`${app}/page/icons.js`, "utf8").match(/const ICONS = \(\(\) => \{[\s\S]*?\n\}\)\(\);/)[0] + "return ICONS")(false);
const INK = "#14303d", QUIET = "#4a6472", MIST = "#e8f4f9", RED = "#d4261c", YEL = "#ffc629";
export const wide = (s, size, font = "demi") => [...s].reduce((w, c) => w + (fonts[font][c]?.w ?? 60), 0) * size / 100;
export function text(s, x, y, size, { font = "demi", fill = INK, anchor = "start", line = 0, lineColor = INK, opacity = 1 } = {}) {
  let at = 0; const k = size / 100, w = wide(s, size, font), left = x - (anchor === "middle" ? w / 2 : anchor === "end" ? w : 0);
  const g = [...s].map(c => { const f = fonts[font][c]; if (!f) throw Error(`no letter ${c}`); const out = f.d ? `<path transform="translate(${at.toFixed(1)} 0)" d="${f.d}"/>` : ""; at += f.w; return out; }).join("");
  const T = `translate(${left.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(4)})`;
  return `<g opacity="${opacity}">${line ? `<g transform="${T}" fill="${lineColor}" stroke="${lineColor}" stroke-width="${line / k}" stroke-linejoin="round">${g}</g>` : ""}<g transform="${T}" fill="${fill}">${g}</g></g>`;
}
setLetters(w => text(w, 65, 17, 17.5, { font: "round", fill: "#fff", anchor: "middle" }));
export const rect = (x, y, w, h, r, fill, more = "") => `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="${r}" fill="${fill}" ${more}/>`;
export const icon = (name, x, y, size) => `<g transform="translate(${x} ${y}) scale(${size / 24})">${ICONS[name]}</g>`;
const symbols = { stop: `<rect x="-6.500" y="-6.500" width="13" height="13" rx="2.500" fill="${RED}"/>`, slow: `<path d="M-6-6 0-1 6-6M-6 2 0 7 6 2" fill="none" stroke="${INK}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>`, fast: `<path d="M-6-2 0-7 6-2M-6 6 0 1 6 6" fill="none" stroke="${INK}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>`,
  sign: `<path d="M-4-9h8l5 5v8l-5 5h-8l-5-5v-8z" fill="${RED}"/><path d="M-4.500 0h9" stroke="#fff" stroke-width="3" stroke-linecap="round"/>` };
const pill = (x, y, w, h, words, { fill = MIST, color = INK, ic, size = 14, r = 9, press = 0 } = {}) => {
  const tw = wide(words, size), all = tw + (ic ? 24 : 0), left = x + (w - all) / 2;
  return rect(x, y, w, h, r, press ? "#bfe3f2" : fill) + (ic ? icon(ic, left, y + h / 2 - 9, 18) : "") + text(words, left + (ic ? 24 : 0), y + h / 2 + size * .36, size, { fill: color });
};
const brick = (x, y, w, h, color, dark, stud, words, ic, size, ink = "#fff", press = 0) => {
  let s = ""; if (press) y += 3; for (let i = x + 14; i + stud < x + w - 8; i += stud * 1.9) s += `<rect x="${i}" y="${y - stud / 2.6}" width="${stud}" height="${stud / 2 + 2}" fill="${color}"/>`;
  const tw = wide(words, size, "round");
  return s + rect(x, y, w, h, 9, dark) + rect(x, y, w, h - (press ? 3 : 6), 9, color) + icon(ic, x + (w - tw - 26) / 2, y + h / 2 - 13, 20) + text(words, x + (w - tw - 26) / 2 + 26, y + h / 2 + size * .3 - 2, size, { font: "round", fill: ink });
};

/* What the camera sees, with the points on it. Coordinates as in the app: 1000 wide. */
const eye = webcam([0, 0, 1000, 562.5]);
export const onPicture = s => { const p = track(s); return eye.xy([p.x, p.y, .9]); };
export const signSpot = eye.xy([...SIGNAL, 0]);
const line = (a, b) => { const n = Math.max(2, Math.ceil((b - a) / 1.5)); return Array.from({ length: n + 1 }, (_, i) => onPicture(a + (b - a) * i / n).map(v => v.toFixed(1)).join(" ")).join("L"); };
const label = (words, y, size) => text(words, 0, y, size, { font: "round", fill: "#fff", anchor: "middle", line: 5, lineColor: "#14303d" });
export function picture(st, x, y, w) {
  const k = w / 1000, n = st.points.length, order = [...st.points].sort((a, b) => a.at - b.at);
  let o = `<path d="M${line(0, LAP)}Z" fill="none" stroke="${INK}" stroke-opacity=".45" stroke-width="16" stroke-dasharray="5 9"/><path d="M${line(0, LAP)}Z" fill="none" stroke="${YEL}" stroke-width="6"/>`;
  const mids = n ? order.map((p, i) => p.at + (((order[(i + 1) % n].at - p.at + LAP - .001) % LAP) + .001) / 2) : [.125, .375, .625, .875].map(v => v * LAP);
  o += mids.map(s => { const a = onPicture(s - .4), b = onPicture(s + .4); return `<path d="M-7-9 8 0-7 9" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" transform="translate(${b[0]} ${b[1]}) rotate(${Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI})"/>`; }).join("");
  if (st.driving && n > 1) {
    const s = ((st.s % LAP) + LAP) % LAP, i = order.findLastIndex(p => p.at <= s + .01), from = order.at(i), to = order[(i + 1) % n];
    const a = from.at, b = to.at > a ? to.at : to.at + LAP, c = Math.min(b, Math.max(a, i < 0 ? s + LAP : s)), q = onPicture(c), r = onPicture(c + .5), dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1, bx = q[0] + dy / l * 40, by = q[1] - dx / l * 40;
    o += `<path d="M${line(a, b)}" fill="none" stroke="#fff" stroke-width="16"/><path d="M${line(a, b)}" fill="none" stroke="${RED}" stroke-width="10"/>`;
    o += "@CART@"; st.cart = `<g transform="translate(${bx} ${by})"><path d="M-14-15h8v-5h-8zM6-15h8v-5h-8z" fill="${RED}" stroke="#fff" stroke-width="2"/><rect x="-20" y="-16" width="40" height="30" rx="5" fill="${RED}" stroke="#fff" stroke-width="3"/>${text("1", 0, 7, 21, { font: "round", fill: "#fff", anchor: "middle" })}</g>`;
  } else st.cart = "";
  if (st.sign) {
    const pop = st.sign.pop ?? 1, a = 78, on = st.sign.seen, c = st.sign.chosen ? YEL : "#fff";
    o += `<g transform="translate(${signSpot}) scale(${pop})">${rect(-a / 2, -a / 2, a, a, 10, on ? RED : INK, `fill-opacity="${on ? .5 : .25}" stroke="${c}" stroke-width="${st.sign.chosen ? 5 : 3}" stroke-dasharray="9 6"`)}<circle r="17" cx="${-a / 2}" cy="${-a / 2}" fill="${c}" stroke="${INK}" stroke-width="3"/><g transform="translate(${-a / 2} ${-a / 2}) scale(1.250)">${symbols.sign}</g>${st.only ? text("Stop signal", a / 2 + 16, 12, 34, { font: "round", fill: "#fff", line: 7 }) : text("Stop signal", a / 2 + 14, 2, 21, { font: "round", fill: "#fff", line: 5 })}${st.only ? "" : text(on ? "All trains stop" : "Hand or brick here", a / 2 + 14, 23, 16, { font: "round", fill: "#fff", line: 5 })}</g>`;
  }
  for (const p of order) {
    const quiet = st.only && st.only !== p.name;
    const [px, py] = onPicture(p.at), a = 50, c = p.chosen ? YEL : "#fff", up = p.at > 88 && p.at < 170, y1 = up ? -a / 2 - (p.name && !st.only ? 58 : 42) : a / 2 + 21;
    o += `<g transform="translate(${px} ${py}) scale(${p.pop ?? 1})">${rect(-a / 2, -a / 2, a, a, 6, INK, `fill-opacity=".25" stroke="${c}" stroke-width="${p.chosen ? 5 : 3}"`)}<circle r="17" cx="${-a / 2}" cy="${-a / 2}" fill="${c}" stroke="${INK}" stroke-width="3"/><g transform="translate(${-a / 2} ${-a / 2}) scale(1.150)">${symbols[p.kind]}</g>${quiet ? "" : st.only ? label(p.name, y1 + 14, 34) : p.name ? `<g transform="translate(6 0)">${label(p.name, y1, 21)}${label(p.does, y1 + 20, 16)}</g>` : label(p.does, y1, 18)}</g>`;
  }
  const id = `v${Math.round(x)}`;
  return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${w * .5625}"/></clipPath><g clip-path="url(#${id})">${world(webcam([x, y, w, w * .5625]), { s: st.s, brick: st.brick })}<g transform="translate(${x} ${y}) scale(${k})">${o.replace("@CART@", "")}${st.cart}</g></g>`;
}

export const PIC = { x: 8, y: 116, w: 984 };
export const spots = {
  onTrack: s => { const p = onPicture(s); return [PIC.x + p[0] * .984, PIC.y + p[1] * .984]; }, sign: [PIC.x + signSpot[0] * .984, PIC.y + signSpot[1] * .984], play: [118, 776],
};
/* st: points, sign, status, press (name of the button held down), editor {typed, stop, sound}, speed */
export function ui(st) {
  const hit = n => st.press === n ? 1 : 0; let o = rect(0, 0, 1440, 800, 0, "#d3e7f0");
  const panel = (x, y, w, h, r = 12) => rect(x, y, w, h, r, "#fff");
  // bar
  o += panel(8, -12, 1424, 66) + rect(20, 8, 158, 38, 12, "#fff", `stroke="${INK}" stroke-width="3"`) + icon("train", 28, 14, 26) + text("Train 1", 60, 26, 15, { font: "round" }) + text("Connected", 60, 41, 12, { font: "med" });
  o += rect(115, 12, 40, 15, 4, "#a5dbb0", `stroke="${INK}" stroke-width="1.500"`) + text("85%", 135, 23.500, 11, { anchor: "middle" });
  o += rect(188, 7, 160, 41, 12, MIST) + `<g opacity=".55">${icon("train", 196, 14, 26)}</g>` + text("Train 2", 228, 26, 15, { font: "round" }) + text("Not connected", 228, 41, 12, { font: "med" });
  o += rect(360, 9, 201, 36, 9, MIST) + `<path d="M451 9h101a9 9 0 0 1 9 9v18a9 9 0 0 1-9 9h-101z" fill="${INK}"/>` + icon("steps", 369, 18, 18) + text("Manual", 393, 32, 14) + icon("camera", 461, 18, 18) + text("Automatic", 485, 32, 14, { fill: "#fff" });
  o += text("First speed", 575, 32, 14, { font: "med" }) + rect(654, 9, 112, 36, 9, MIST) + text("−", 670, 32, 15, { anchor: "middle" }) + text("40", 710, 33, 17, { font: "round", anchor: "middle" }) + text("+", 750, 32, 15, { anchor: "middle" });
  o += rect(778, 9, 132, 36, 9, MIST) + `<circle cx="797" cy="27" r="8" fill="#2ea84f" stroke="${INK}" stroke-width="2"/>` + text("Camera is on", 813, 32, 14);
  o += icon("light", 922, 18, 18) + text("Light now", 944, 32, 13, { font: "med" }) + rect(1009, 9, 180, 36, 9, MIST) + `<path d="M1018 9h31v36h-31a9 9 0 0 1-9-9v-18a9 9 0 0 1 9-9z" fill="${INK}"/>` + text("On", 1029, 32, 14, { fill: "#fff", anchor: "middle" }) + text("Dim", 1072, 32, 14, { anchor: "middle" }) + text("Blink", 1122, 32, 14, { anchor: "middle" }) + text("Off", 1169, 32, 14, { anchor: "middle" });
  o += rect(1338, 8, 38, 37, 9, MIST) + icon("gear", 1346, 15, 22) + text(String(Math.round(st.speed ?? 0)), 1421, 31, 26, { font: "round", anchor: "end" }) + text("speed", 1421, 45, 12, { font: "med", anchor: "end" });
  // what it does now
  o += panel(8, 62, 1424, 46) + text(st.status, 20, 90.500, 15);
  // picture
  o += panel(8, 116, 984, 616) + picture(st, PIC.x, PIC.y, PIC.w) + `<path d="M8 669.500h984v50.500a12 12 0 0 1-12 12H20a12 12 0 0 1-12-12z" fill="#fff"/>`;
  o += pill(16, 684, 142, 36, "Move the track", { ic: "move" }) + pill(164, 684, 154, 36, "Find it by driving", { ic: "drive" }) + pill(324, 684, 181, 36, "Turn the arrow round", { ic: "turn" });
  // side
  o += panel(1000, 116, 432, 616);
  const n = st.points.length, stops = st.points.filter(p => p.kind === "stop").length, at = {};
  o += text((n > 1 ? `${n} points` : n ? "1 point" : "No points yet") + (stops ? ", 1 stop" : ""), 1012, 145, 15) + pill(1342, 126, 78, 32, "Undo", { ic: "undo" });
  let y = 168;
  for (const p of [...st.points].sort((a, b) => a.at - b.at)) {
    const open = p.chosen && st.editor;
    if (open) o += rect(1012, y - 2, 408, 38 + 246, 9, MIST);
    o += `<circle cx="1034" cy="${y + 17}" r="13" fill="#fff" stroke="${INK}" stroke-width="3"/><g transform="translate(1034 ${y + 17}) scale(.92)">${symbols[p.kind]}</g>` + text(p.name || p.does, 1058, y + 22, 14) + text(p.extra ?? "", 1410, y + 22, 13, { font: "med", fill: QUIET, anchor: "end" });
    y += 36;
    if (open) {
      const e = st.editor, field = (s, x, yy) => text(s, x, yy, 12, { font: "med" });
      o += field("Name", 1022, y + 12) + rect(1022, y + 18, 176, 34, 9, "#fff", e.focus ? `stroke="${INK}" stroke-width="2.500"` : "") + (e.typed ? text(e.typed, 1034, y + 40, 15) : text("None", 1034, y + 40, 15, { font: "med", fill: "#8b9ca5" })) + (e.focus && e.caret ? rect(1036 + wide(e.typed, 15), y + 26, 1.800, 18, 0, INK) : "");
      at.name = [1110, y + 35];
      o += field("Stop for, seconds", 1216, y + 12) + rect(1216, y + 18, 112, 34, 9, "#fff") + (hit("less") ? `<path d="M1225 ${y + 18}h27v34h-27a9 9 0 0 1-9-9v-16a9 9 0 0 1 9-9z" fill="#bfe3f2"/>` : "") + text("−", 1233, y + 41, 16, { anchor: "middle" }) + text(String(e.stop), 1272, y + 41, 17, { font: "round", anchor: "middle" }) + text("+", 1311, y + 41, 16, { anchor: "middle" });
      at.less = [1233, y + 36];
      o += field("What happens here", 1022, y + 72) + rect(1022, y + 78, 388, 34, 9, "#fff") + `<path d="M1031 ${y + 78}h67v34h-67a9 9 0 0 1-9-9v-16a9 9 0 0 1 9-9z" fill="${INK}"/>`;
      [["stop", "Stop", 1031, "#fff"], ["slow", "Slow down", 1106, INK], ["fast", "Speed up", 1211, INK], ["drive", "Keep speed", 1307, INK]].forEach(([ic, w, x, c]) => o += icon(ic, x, y + 86, 17) + text(w, x + 22, y + 100, 13, { fill: c }));
      o += field("Sound", 1022, y + 132); let x = 1022, yy = y + 138;
      for (const c of ["No sound", "Whistle", "Long whistle", "Horn", "Bell", "Chime", "Air horn"]) { const w = wide(c, 13) + 20; if (x + w > 1412) { x = 1022; yy += 37; } const on = c.toLowerCase() === e.sound; o += rect(x, yy, w, 32, 16, on ? INK : hit(c) ? "#bfe3f2" : "#fff") + text(c, x + 10, yy + 20.500, 13, { fill: on ? "#fff" : INK }); if (c === "Bell") at.bell = [x + w / 2, yy + 17]; x += w + 5; }
      o += pill(1022, y + 211, 92, 32, "Remove", { ic: "bin", fill: "#fff" }) + pill(1120, y + 211, 62, 32, "Done", { fill: "#fff", press: hit("done") }); at.done = [1151, y + 228];
      y += 254;
    }
  }
  y += 8;
  [["+ Stop", "stop", 88], ["+ Slow down", "slow", 118], ["+ Speed up", "fast", 110], ["+ Sound", "sound", 80]].reduce((x, [w, ic, l]) => { o += pill(x, y, l, 36, w, { ic, size: 13, press: hit(ic) }); at[ic] = [x + l / 2, y + 19]; return x + l + 4; }, 1012);
  y += 48;
  const boxed = st.sign ? 124 : 84; if (y + boxed < 728) {
    o += rect(1012, y, 408, boxed, 10, MIST) + icon("hand", 1020, y + 11, 18) + text("Signals", 1044, y + 25, 14); let z = y + 40;
    if (st.sign) { o += rect(1016, z - 2, 400, 36, 9, st.sign.seen ? YEL : MIST) + `<circle cx="1034" cy="${z + 16}" r="13" fill="#fff" stroke="${INK}" stroke-width="3"/><g transform="translate(1034 ${z + 16}) scale(.92)">${symbols.sign}</g>` + text("Stop signal", 1058, z + 21, 14) + text("all trains stop", 1408, z + 21, 13, { font: "med", fill: st.sign.seen ? INK : QUIET, anchor: "end" }); z += 40; }
    o += pill(1016, z, 200, 36, "+ Stop signal", { ic: "hand", press: hit("sign"), fill: st.placing ? INK : MIST, color: st.placing ? "#fff" : INK }) + pill(1216, z, 200, 36, "+ Green signal", { ic: "go" }); at.sign = [1116, z + 19];
    y += boxed + 8;
  }
  if (y + 100 < 728) o += rect(1012, y, 408, 98, 10, MIST) + icon("train", 1020, y + 11, 18) + text("Trains", 1044, y + 25, 14) + text("Train 1", 1022, y + 67, 14, { font: "med" }) + rect(1078, y + 46, 34, 34, 9, RED) + text("×", 1095, y + 68, 14, { fill: "#fff", anchor: "middle" }) + pill(1120, y + 47, 82, 32, "+ Colour", { fill: "#fff" });
  // foot
  o += panel(8, 740, 1424, 80) + brick(18, 752, 200, 42, YEL, "#cc9e21", 18, st.driving ? "Restart" : "Play", "play", 19, INK, hit("play")) + brick(230, 752, 200, 42, RED, "#a81a12", 18, "Stop", "halt", 19);
  return { svg: o, at };
}
export const cursor = (x, y, k, down) => `<g transform="translate(${x} ${y}) scale(${k * (down ? .88 : 1)})"><path d="M2 3v22l5.500-5 3.700 8.300 4.300-1.900-3.700-8.100 7.700-.6z" fill="#000" fill-opacity=".25" transform="translate(1.500 2)"/><path d="M0 0v22l5.500-5 3.700 8.300 4.300-1.900-3.700-8.100 7.700-.6z" fill="#111" stroke="#fff" stroke-width="1.800" stroke-linejoin="round"/></g>`;
