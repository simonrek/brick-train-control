/* A tiny 3D brick world, drawn as SVG. One unit is one stud. x right, y back, z up. */
const V = { sub: (a, b) => a.map((v, i) => v - b[i]), dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
V.norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const LIGHT = V.norm([-.55, -.5, 1]);
const f1 = n => Math.round(n * 10) / 10;
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const shade = (h, k) => "#" + rgb(h).map(v => Math.max(0, Math.min(255, Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1)))).toString(16).padStart(2, "0")).join("");

export function camera(pos, at, fov, box = [0, 0, 1920, 1080], up = [0, 0, 1]) {
  const f = V.norm(V.sub(at, pos)), r = V.norm(V.cross(f, up)), u = V.cross(r, f), k = box[2] / 2 / Math.tan(fov * Math.PI / 360);
  const to = p => { const d = V.sub(p, pos); return [V.dot(d, r), V.dot(d, u), V.dot(d, f)]; };
  const flat = c => [box[0] + box[2] / 2 + k * c[0] / c[2], box[1] + box[3] / 2 - k * c[1] / c[2]];
  return { pos, k, box, to, flat, xy: p => flat(to(p)), size: p => k / Math.max(1, to(p)[2]) };
}
const NEAR = 2;
function seen(cam, pts) {
  const c = pts.map(cam.to), out = [];
  c.forEach((a, i) => { const b = c[(i + 1) % c.length]; if (a[2] >= NEAR) out.push(a); if ((a[2] >= NEAR) !== (b[2] >= NEAR)) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push(a.map((v, j) => v + (b[j] - v) * t)); } });
  return out.map(cam.flat);
}
const d = pts => pts.length < 3 ? "" : "M" + pts.map(p => f1(p[0]) + " " + f1(p[1])).join("L") + "Z";
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = p => { const h = []; for (const q of p) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (q[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (q[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}

/* The track: two straights and two half circles. */
export const LONG = 44, R = 20, LAP = 2 * LONG + 2 * Math.PI * R;
export function track(s) {
  s = ((s % LAP) + LAP) % LAP;
  const bend = Math.PI * R;
  if (s < LONG) return { x: s - LONG / 2, y: -R, a: 0 };
  if (s < LONG + bend) { const a = (s - LONG) / R; return { x: LONG / 2 + R * Math.sin(a), y: -R * Math.cos(a), a }; }
  if (s < 2 * LONG + bend) return { x: LONG / 2 - (s - LONG - bend), y: R, a: Math.PI };
  const a = (s - 2 * LONG - bend) / R; return { x: -LONG / 2 - R * Math.sin(a), y: R * Math.cos(a), a: Math.PI + a };
}
const frame = (x, y, a = 0, z = 0) => { const c = Math.cos(a), s = Math.sin(a); return p => [x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c, z + p[2]]; };

/* Collects the parts of one thing, then paints them bottom to top and far to near. */
function thing(cam, shadows, F) {
  const parts = [];
  const face = (pts, col, o = {}) => {  // counterclockwise from outside
    const w = pts.map(F), n = V.norm(V.cross(V.sub(w[1], w[0]), V.sub(w[2], w[1])));
    if (V.dot(n, V.sub(cam.pos, w[0])) <= 0) return "";
    const l = o.flat ? 1 : .66 + .42 * Math.max(0, V.dot(n, LIGHT)) + (n[2] > .9 ? .06 : 0), c = shade(col, l);
    return `<path d="${d(seen(cam, w))}" fill="${c}"${o.edge === false ? "" : ` stroke="${shade(c, .82)}" stroke-width="${f1(Math.max(.4, .07 * cam.size(w[0])))}"`}/>`;
  };
  const add = (layer, mid, draw) => parts.push({ layer, far: Math.hypot(...V.sub(F(mid), cam.pos)), draw });
  const shadow = pts => { const h = hull(pts.map(F).map(p => { const t = p[2] / LIGHT[2]; return [p[0] - LIGHT[0] * t, p[1] - LIGHT[1] * t]; })); shadows.push(d(seen(cam, h.map(p => [p[0], p[1], .02])))); };
  const ring = (x, y, z, r, n) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 2 * Math.PI), y + r * Math.sin(i / n * 2 * Math.PI), z]);
  const tube = (x, y, z0, z1, r, col, n = 16, gloss = true) => {
    const a = seen(cam, ring(x, y, z0, r, n).map(F)), b = seen(cam, ring(x, y, z1, r, n).map(F)), side = d(hull([...a, ...b])), above = cam.pos[2] > F([0, 0, z1])[2];
    return `<path d="${side}" fill="${shade(col, .8)}"/>${gloss ? `<path d="${side}" fill="url(#round)"/>` : ""}${above ? `<path d="${d(b)}" fill="${shade(col, 1.1)}"${gloss ? "" : ` stroke="${shade(col, .84)}" stroke-width="${f1(.05 * cam.size(F([x, y, z1])))}"`}/>` : ""}`;
  };
  const studs = (x0, y0, x1, y1, z, col, step = 1) => {
    const all = [];
    for (let x = x0 + .5; x < x1; x += step) for (let y = y0 + .5; y < y1; y += step) all.push([x, y]);
    const near = cam.size(F([(x0 + x1) / 2, (y0 + y1) / 2, z]));
    if (near < 3) return "";
    return all.map(p => [p, V.dot(V.sub(F([...p, z]), cam.pos), V.sub(F([...p, z]), cam.pos))]).sort((a, b) => b[1] - a[1]).map(([[x, y]]) => tube(x, y, z, z + .22, .31, col, near > 16 ? 14 : 8, false)).join("");
  };
  return {
    face, add, tube, studs, shadow, ring,
    box(layer, x0, y0, z0, x1, y1, z1, col, on, cast = true) {
      const P = (x, y, z) => [x, y, z];
      if (cast) shadow([P(x0, y0, z0), P(x1, y0, z0), P(x0, y1, z0), P(x1, y1, z0), P(x0, y0, z1), P(x1, y0, z1), P(x0, y1, z1), P(x1, y1, z1)]);
      add(layer, [(x0 + x1) / 2, (y0 + y1) / 2, z0], () => face([P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], col) + face([P(x1, y1, z0), P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1)], col)
        + face([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], col) + face([P(x0, y1, z0), P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1)], col) + face([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], col) + (on?.() ?? ""));
    },
    round(layer, x, y, z0, z1, r, col) { shadow([...ring(x, y, z0, r, 10), ...ring(x, y, z1, r, 10)]); add(layer, [x, y, z0], () => tube(x, y, z0, z1, r, col)); },
    ball(layer, x, y, z, r, col) { add(layer, [x, y, z], () => { const [px, py] = cam.xy(F([x, y, z])), k = r * cam.size(F([x, y, z])); return `<circle cx="${f1(px)}" cy="${f1(py)}" r="${f1(k)}" fill="${col}"/><circle cx="${f1(px)}" cy="${f1(py)}" r="${f1(k)}" fill="url(#ball)"/>`; }); },
    // both long sides at once: a picture given as [x0, z0, x1, z1]
    sides: (y, x0, z0, x1, z1, col, o = { flat: true, edge: false }) => face([[x0, -y, z0], [x1, -y, z0], [x1, -y, z1], [x0, -y, z1]], col, o) + face([[x1, y, z0], [x0, y, z0], [x0, y, z1], [x1, y, z1]], col, o),
    disc: (x, y, z, r, col) => [-1, 1].map(s => face(Array.from({ length: 16 }, (_, i) => [x + r * Math.cos(i / 8 * Math.PI) * (s < 0 ? 1 : -1), s * y, z + r * Math.sin(i / 8 * Math.PI)]), col, { flat: true, edge: false })).join(""),
    paint: () => parts.sort((a, b) => a.layer - b.layer || b.far - a.far).map(p => p.draw()).join(""),
  };
}

const RED = "#d4261c", YELLOW = "#ffc629", BLUE = "#0b5cad", DARK = "#2b3338", GLASS = "#bfe3f2", GREEN = "#2e8b4a";
function wheels(t, xs) { t.add(1, [0, 0, 1], () => xs.map(x => t.disc(x, 2.75, 1.45, 1.25, "#1d2327") + t.disc(x, 2.8, 1.45, .72, "#8b979d") + t.disc(x, 2.82, 1.45, .25, "#333c41")).join("")); }
function loco(t, lit) {
  t.box(0, -6.5, -2.6, 1.3, 6.8, 2.6, 2.3, DARK); wheels(t, [-4.6, -1.6, 1.6, 4.6]);
  t.box(2, -6.5, -3, 2.3, 6.5, 3, 5.6, RED, () => t.sides(3.01, -6.5, 3.4, 6.5, 4, YELLOW) + t.face([[6.51, -3, 3.4], [6.51, 3, 3.4], [6.51, 3, 4], [6.51, -3, 4]], YELLOW, { flat: true, edge: false })
    + [-2, 2].map(y => t.face(Array.from({ length: 14 }, (_, i) => [6.55, y + .62 * Math.cos(i / 7 * Math.PI), 4.85 + .62 * Math.sin(i / 7 * Math.PI)]), lit ? "#fff3b0" : "#ece5c8", { flat: true })).join("") + t.studs(0, -3, 6, 3, 5.6, RED));
  t.box(2.5, 6.5, -2.2, 1.4, 7, 2.2, 2.4, "#4a555b");
  t.box(3, .2, -2, 5.6, 5.6, 2, 6.7, RED, () => t.studs(.6, -2, 5.6, 2, 6.7, RED));
  t.round(4, 4.2, 0, 6.7, 8.8, .85, DARK); t.round(5, 4.2, 0, 8.8, 9.3, 1.1, "#3d484e");
  t.box(3, -6.5, -3, 5.6, -.4, 3, 9.2, RED, () => t.sides(3.02, -5.6, 6.3, -3.8, 8.5, GLASS, { flat: true }) + t.sides(3.02, -3.1, 6.3, -1.3, 8.5, GLASS, { flat: true }) + [[-2.4, -.3], [.3, 2.4]].map(([a, b]) => t.face([[-.39, a, 6.9], [-.39, b, 6.9], [-.39, b, 8.6], [-.39, a, 8.6]], GLASS, { flat: true })).join(""));
  t.box(4, -7, -3.4, 9.2, .1, 3.4, 9.9, "#4a555b", () => t.studs(-7, -3, 0, 3, 9.9, "#4a555b"));
}
function coach(t) {
  t.box(0, -6, -2.6, 1.3, 6, 2.6, 2.3, DARK); t.box(0, 6, -.5, 1.5, 7.2, .5, 2, DARK); wheels(t, [-4.2, -1.9, 1.9, 4.2]);
  t.box(2, -6, -3, 2.3, 6, 3, 8.2, RED, () => t.sides(3.01, -6, 3.2, 6, 3.8, YELLOW) + [-5, -2.4, .2, 2.8].map(x => t.sides(3.02, x, 4.8, x + 2.1, 7.2, GLASS, { flat: true })).join("") + t.face([[6.01, -2, 4.8], [6.01, 2, 4.8], [6.01, 2, 7.2], [6.01, -2, 7.2]], GLASS, { flat: true }) + t.face([[-6.01, 2, 4.8], [-6.01, -2, 4.8], [-6.01, -2, 7.2], [-6.01, 2, 7.2]], GLASS, { flat: true }));
  t.box(3, -6.2, -3.3, 8.2, 6.2, 3.3, 8.9, "#e9eef0", () => t.studs(-6, -3, 6, 3, 8.9, "#e9eef0"));
}
function tree(t, tall = 1) {
  t.round(0, 0, 0, 0, 3, .8, "#7a5230");
  [[3.6, 2.6], [2.8, 2.4], [1.9, 2.2], [1, 1.6]].reduce((z, [w, h], i) => { t.box(i + 1, -w, -w, z, w, w, z + h * tall, i % 2 ? "#3a9a56" : GREEN, () => t.studs(-Math.floor(w), -Math.floor(w), Math.floor(w), Math.floor(w), z + h * tall, i % 2 ? "#3a9a56" : GREEN)); return z + h * tall; }, 3);
}
function house(t, wall, roof, w = 5, h = 6) {
  t.box(0, -w, -4, 0, w, 4, h, wall, () => t.face([[-w + 1, -4.01, 0], [-w + 3.4, -4.01, 0], [-w + 3.4, -4.01, 4.4], [-w + 1, -4.01, 4.4]], "#7a5230", { flat: true }) + t.face([[0, -4.01, 2], [w - 1.4, -4.01, 2], [w - 1.4, -4.01, 4.6], [0, -4.01, 4.6]], GLASS, { flat: true }) + t.face([[w + .01, -1.6, 2], [w + .01, 1.6, 2], [w + .01, 1.6, 4.6], [w + .01, -1.6, 4.6]], GLASS, { flat: true }) + t.face([[-w - .01, 1.6, 2], [-w - .01, -1.6, 2], [-w - .01, -1.6, 4.6], [-w - .01, 1.6, 4.6]], GLASS, { flat: true }));
  gable(t, w + .8, 5, h, h + 4.4, roof, wall);
}
function gable(t, w, y, z0, z1, roof, wall) {
  t.shadow([[-w, -y, z0], [w, -y, z0], [-w, y, z0], [w, y, z0], [-w, 0, z1], [w, 0, z1]]);
  t.add(2, [0, 0, z0], () => t.face([[w, -y, z0], [w, y, z0], [w, 0, z1]], wall) + t.face([[-w, y, z0], [-w, -y, z0], [-w, 0, z1]], wall) + t.face([[-w, -y, z0], [w, -y, z0], [w, 0, z1], [-w, 0, z1]], roof) + t.face([[w, y, z0], [-w, y, z0], [-w, 0, z1], [w, 0, z1]], roof)
    + [.25, .5, .75].map(k => t.face([[-w, -y * (1 - k), z0 + (z1 - z0) * k], [w, -y * (1 - k), z0 + (z1 - z0) * k], [w, -y * (.96 - k), z0 + (z1 - z0) * (k + .04)], [-w, -y * (.96 - k), z0 + (z1 - z0) * (k + .04)]], shade(roof, .8), { edge: false })).join("") );
  t.box(3, -w, -.5, z1 - .3, w, .5, z1 + .4, shade(roof, .9), () => t.studs(-Math.floor(w), -.5, Math.floor(w), .5, z1 + .4, roof));
}
function person(t, coat, skin = "#ffd23e", hat) { t.round(0, 0, 0, 0, 2.6, .8, coat); t.ball(1, 0, 0, 3.35, .85, skin); if (hat) { t.round(2, 0, 0, 3.8, 4.5, .75, hat); } }

const cached = new Map();
function ground(cam) {
  const key = [...cam.pos, cam.k, ...cam.box, ...cam.xy([0, 0, 0])].map(v => v.toFixed(3)).join();
  if (cached.has(key)) return cached.get(key);
  const q = (x0, y0, x1, y1, z = 0) => d(seen(cam, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]));
  let out = `<rect x="${cam.box[0]}" y="${cam.box[1]}" width="${cam.box[2]}" height="${cam.box[3]}" fill="#d9c7a6"/><path d="${q(-400, -400, 400, 400)}" fill="#b98a55"/>`;
  const tones = ["#d9ab70", "#d2a267", "#dfb47b", "#cf9d61", "#d6a76c"];
  for (let i = -26; i < 34; i++) for (let j = -5; j < 6; j++) { const x = j * 44 + (i * 17.3 % 44), n = Math.abs(Math.sin(i * 12.9 + j * 78.2) * 4375) % 5 | 0; out += `<path d="${q(x + .12, i * 7 + .1, x + 43.88, i * 7 + 6.9)}" fill="${tones[n]}"/>`; }
  const strip = (a, b, z, col, step = 2.2) => { for (let s = 0; s < LAP; s += step) { const e = [track(s), track(s + step + .06)].map(p => o => [p.x + Math.sin(p.a) * o, p.y - Math.cos(p.a) * o, z]); out += `<path d="${d(seen(cam, [e[0](a), e[1](a), e[1](b), e[0](b)]))}" fill="${col}"/>`; } };
  strip(-4.6, 4.6, .02, "#a57a49");
  const n = Math.round(LAP / 3);
  for (let i = 0; i < n; i++) { const p = track(i / n * LAP), F = frame(p.x, p.y, p.a), t = thing(cam, [], F); t.box(0, -.75, -4, 0, .75, 4, .45, "#5d686e", null, false); out += t.paint(); }
  for (const o of [-2.5, 2.5]) { strip(o - .42, o + .42, .5, "#4c565b"); strip(o - .34, o + .34, .95, "#7d898f"); strip(o - .1, o + .16, .97, "#c3cdd2"); }
  if (cached.size > 3) cached.clear();
  cached.set(key, out);
  return out;
}
const plate = (t, w, col, studs = true) => t.box(-1, -w, -w, 0, w, w, .35, col, () => studs ? t.studs(-w, -w, w, w, .35, col) : "", false);

/* st: s = where the nose of the train is, brick = how high the red brick floats (null: none), bare = only the track and the train, webcam = show it */
export const SIGNAL = [12, -30.5];
export function world(cam, st) {
  const shadows = [], things = [], put = (x, y, a, make, near = 0) => { const t = thing(cam, shadows, frame(x, y, a)); make(t); things.push({ far: Math.hypot(...V.sub([x, y, 0], cam.pos)) - near, draw: t.paint }); };
  if (st.s != null) [0, 13.6, 27.2].forEach((back, i) => {
    const mid = st.s - 7 - back, a = track(mid - 4), b = track(mid + 4);
    put((a.x + b.x) / 2, (a.y + b.y) / 2, Math.atan2(b.y - a.y, b.x - a.x), i ? coach : t => loco(t, true));
  });
  if (!st.bare) {
    put(3, 34, 0, t => {
      t.box(0, -24, -9, 0, 24, 9, 1.5, "#c9d3d7", () => t.face([[-24, -8.6, 1.51], [24, -8.6, 1.51], [24, -7.8, 1.51], [-24, -7.8, 1.51]], YELLOW, { flat: true, edge: false }));
      t.box(1, -9, 0, 1.5, 9, 8, 10.5, "#f3e4bf", () => t.face([[-1.7, -.01, 1.5], [1.7, -.01, 1.5], [1.7, -.01, 6.6], [-1.7, -.01, 6.6]], BLUE, { flat: true }) + [-7.6, 3.2].map(x => t.face([[x, -.01, 3.6], [x + 4.4, -.01, 3.6], [x + 4.4, -.01, 7], [x, -.01, 7]], GLASS, { flat: true })).join("") + sign(cam, frame(3, 34), -6.5, 7.7, 6.5, 9.9, "Station"));
      const g = { ...t, add: (l, m, dr) => t.add(l + 1, [m[0], 4, m[2]], dr) };
      const lift = (x, y, z) => [x, y + 4, z];
      const G = thing(cam, shadows, p => frame(3, 34)(lift(...p))); gable(G, 10.2, 5.2, 10.5, 15.8, RED, "#f3e4bf"); t.add(4, [0, 4, 11], G.paint);
      for (const x of [-16, 17]) { t.round(1, x, -3, 1.5, 9, .3, DARK); t.ball(2, x, -3, 9.6, .9, "#fff3b0"); }
    }, -6);
    for (const [x, y, coat, hat] of [[-12, 28, BLUE, RED], [-8.5, 29.5, "#23783d"], [15, 28.5, "#7a3fa0", YELLOW], [19, 30, "#c2570c"]]) put(x, y, 0, t => { const u = thing(cam, shadows, frame(x, y, 0, 1.5)); person(u, coat, "#ffd23e", hat); t.add(0, [0, 0, 0], u.paint); }, 3);
    put(-27, -1, 0, t => plate(t, 7, "#3a9a56"), -9); put(-29, 2, 0, t => tree(t, 1.1)); put(-23.5, -3.500, 0, t => tree(t, .8));
    put(25, 0, 0, t => plate(t, 8, "#3a9a56"), -9); put(25, 1.5, 0, t => house(t, "#7fc4e6", BLUE));
    for (const [x, y, k] of [[-46, 34, 1.2], [-38, 44, .9], [44, 36, 1.1], [54, 28, .85], [-56, 4, 1], [64, 16, 1.1]]) put(x, y, 0, t => tree(t, k));
    put(-46, 20, .2, t => house(t, "#ffe08a", GREEN, 4.5, 5.500));
  }
  if (st.brick != null) put(...SIGNAL, 0, t => { const u = thing(cam, shadows, frame(...SIGNAL, .12, st.brick)); u.box(0, -4, -2, 0, 4, 2, 3.2, RED, () => u.studs(-4, -2, 4, 2, 3.2, RED)); t.add(0, [0, 0, 0], u.paint); });
  if (st.webcam) put(...st.webcam, t => { const G = frame(...st.webcam), H = 20;  // drawn larger than life, so that it reads as a webcam
    for (const [x, y] of [[-6, -5], [6, -5], [0, 7]]) t.add(0, [x, y, 0], () => { const a = cam.xy(G([0, 0, H])), b = cam.xy(G([x, y, 0])), w = .55 * cam.size(G([x, y, 10])); return `<path d="M${a.map(f1)}L${b.map(f1)}" stroke="#39444a" stroke-width="${f1(w)}" stroke-linecap="round"/><path d="M${a.map(f1)}L${b.map(f1)}" stroke="#66747b" stroke-width="${f1(w * .3)}" stroke-linecap="round"/>`; });
    for (const [x, y] of [[-6, -5], [6, -5], [0, 7]]) t.shadow([[x, y, 0], [x + .5, y, 0], [0, 0, H], [.6, 0, H]]);
    t.box(1, -.8, -.8, H - .5, .8, .8, H + 1, "#39444a");
    t.box(2, -4.4, -1.5, H + 1, 4.4, 1.5, H + 5.4, "#e9eef0", () => t.face([[4, 1.52, H + 1.4], [-4, 1.52, H + 1.4], [-4, 1.52, H + 5], [4, 1.52, H + 5]], "#1b2226", { flat: true }) + disc(-3.1, 1.54, H + 4.2, .32, "#2ea84f"));
    const disc = (x, y, z, r, col) => t.face(Array.from({ length: 24 }, (_, i) => [x - r * Math.cos(i / 12 * Math.PI), y, z + r * Math.sin(i / 12 * Math.PI)]), col, { flat: true, edge: false });
    const front = V.dot(V.sub(cam.pos, G([0, 1.5, 0])), V.sub(G([0, 1, 0]), G([0, 0, 0]))) > 0;
    t.add(front ? 3 : 1.5, [0, 3, H + 3], () => { const at = y => Array.from({ length: 24 }, (_, i) => cam.xy(G([1.5 * Math.cos(i / 12 * Math.PI), y, H + 3.2 + 1.5 * Math.sin(i / 12 * Math.PI)]))); return `<path d="${d(hull([...at(1.5), ...at(3.4)]))}" fill="#39444a"/><path d="${d(hull([...at(1.5), ...at(3.4)]))}" fill="url(#round)"/>` + disc(0, 3.42, H + 3.2, 1.5, "#55636a") + disc(0, 3.44, H + 3.2, 1.2, "#0d1215") + disc(0, 3.46, H + 3.2, .75, "#2f6fa8") + disc(.3, 3.48, H + 3.6, .25, "#e8f4f9"); });
  });
  things.sort((a, b) => b.far - a.far);
  const [x, y, w, h] = cam.box;
  return ground(cam) + `<g opacity=".26"><path d="${shadows.join("")}" fill="#2a1a08" fill-rule="nonzero"/></g>` + things.map(t => t.draw()).join("") + `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#lamp)"/>`;
}
let letters = () => ""; export const setLetters = f => { letters = f; };
/* A name board: the text lies in the wall. */
function sign(cam, F, x0, z0, x1, z1, words) {
  const [a, b, c] = [[x0, -.05, z1], [x1, -.05, z1], [x0, -.05, z0]].map(p => cam.xy(F(p))), m = [(b[0] - a[0]) / 130, (b[1] - a[1]) / 130, (c[0] - a[0]) / 22, (c[1] - a[1]) / 22, a[0], a[1]].map(v => v.toFixed(4)).join(" ");
  return `<g transform="matrix(${m})"><rect width="130" height="22" rx="3" fill="#14303d"/>${letters(words)}</g>`;
}
export const DEFS = `<defs><linearGradient id="round"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient><radialGradient id="ball" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient><radialGradient id="lamp" cx=".42" cy=".38" r=".8"><stop offset="0" stop-color="#fff6dc" stop-opacity=".2"/><stop offset=".55" stop-color="#fff6dc" stop-opacity="0"/><stop offset="1" stop-color="#2a1a08" stop-opacity=".34"/></radialGradient></defs>`;
/* The webcam on its stand, as the app sees through it. */
export const webcam = box => camera([0, -66, 46], [0, 0, 0], 67, box);
