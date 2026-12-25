/* Larger text and colours that colour-blind eyes tell apart, both chosen in the menu. This runs first, so the page is drawn once and right.
   "big" enlarges everything, like the zoom of the browser, and the page then lays itself out as in a window that much smaller. */
let big = 1, distinct = false;
try { big = { large: 1.15, huge: 1.3 }[localStorage.text] ?? 1; distinct = localStorage.colors === "clear"; } catch {}
const wide = query => query.replace(/([\d.]+)px/g, (_, px) => `${px * big}px`);
document.documentElement.classList.toggle("clear", distinct);
if (big > 1) {
  document.documentElement.style.zoom = big;
  document.documentElement.style.setProperty("--big", big);
  for (const rule of document.querySelector("link[rel=stylesheet]").sheet.cssRules) if (rule instanceof CSSMediaRule) rule.media.mediaText = wide(rule.media.mediaText);
}

/* Small bricks as icons, drawn for this project. Put data-ic="name" on an element and the brick stands in front of its text.
   They are backgrounds, so replacing or translating a text never removes them, and screen readers skip them. */
const ICONS = (() => {
  const [red, orange, green, blue, purple] = distinct ? ["#c94f00", "#5a4300", "#2a8fc4", "#083f85", "#8a5fb0"] : ["#d4261c", "#c2570c", "#23783d", "#0b5cad", "#7a3fa0"],  // the same as in the styles
    yellow = "#ffc629", dark = "#56707f", ink = "#14303d";
  const brick = (color, glyph) => `<g fill="${color}"><rect x="4.5" y="1.500" width="5.500" height="5" rx="1"/><rect x="14" y="1.500" width="5.500" height="5" rx="1"/><rect x="1.500" y="4.500" width="21" height="18" rx="2.500"/></g><path d="M1.500 19.500h21v.5a2.500 2.500 0 0 1-2.500 2.500H4a2.500 2.500 0 0 1-2.500-2.500z" fill="#000" fill-opacity=".18"/>${glyph}`;
  const line = (d, color = "#fff") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>`, solid = (d, color = "#fff") => `<path d="${d}" fill="${color}"/>`;
  return {
    stop: brick(red, '<rect x="8" y="8.500" width="8" height="8" rx="1.500" fill="#fff"/>'),
    slow: brick(orange, line("M7.500 8l4.500 4 4.500-4M7.500 13l4.500 4 4.500-4")),
    fast: brick(green, line("M7.500 12 12 8l4.500 4M7.500 17l4.500-4 4.500 4")),
    sound: brick(purple, `${line("M10 16V8.500l6-1.200v7")}<circle cx="8.300" cy="16" r="2" fill="#fff"/><circle cx="14.300" cy="14.500" r="2" fill="#fff"/>`),
    light: brick(yellow, `<circle cx="12" cy="12.500" r="2.800" fill="${ink}"/>${line("M12 7.200v0M12 17.800v0M6.700 12.500v0M17.300 12.500v0M8.300 8.800v0M15.700 8.800v0M8.300 16.200v0M15.700 16.200v0", ink)}`),
    hand: brick(red, line("M9 14.500V10M12 13.500V8M15 14.500V10M7 13.500q1 5 5 5t5-4.500V12")),
    go: brick(green, solid("M9 7.500l7.500 5-7.500 5z")),
    drive: brick(blue, line("M6.500 12.500h10M13 8.500l4 4-4 4")),
    back: brick(blue, line("M17.500 12.500h-10M11 8.500l-4 4 4 4")),
    house: brick(red, solid("M12 7l6 5h-1.500v5h-9v-5H6z")),
    crossing: brick(orange, line("M7.500 8l9 9M16.500 8l-9 9")),
    camera: brick(dark, `<rect x="5.500" y="8.500" width="13" height="8.500" rx="1.800" fill="#fff"/><circle cx="12" cy="12.700" r="2.500" fill="${dark}"/>`),
    clock: brick(dark, line("M12 7.500a5 5 0 1 0 .01 0M12 10v2.700l2 1.200")),
    steps: brick(blue, line("M6 16.500h4v-4h4v-4h4")),
    loop: brick(green, line("M8.500 8.500h7a4 4 0 0 1 0 8h-7a4 4 0 0 1 0-8z")),
    undo: brick(dark, line("M9.500 7.500l-3 3 3 3M7 10.500h6.500a3 3 0 0 1 0 6H10")),
    turn: brick(dark, line("M16.500 9.500A5 5 0 1 0 17 14M17 7.500v3h-3")),
    move: brick(dark, line("M12 7v11M6.500 12.500h11M10.500 8.500 12 7l1.500 1.500M10.500 16.500 12 18l1.500-1.500M8 11l-1.500 1.500L8 14M16 11l1.500 1.500L16 14")),
    gear: brick(dark, `<circle cx="12" cy="12.500" r="3.300" fill="none" stroke="#fff" stroke-width="2.200"/>${line("M12 7.500v0M12 17.500v0M7 12.500v0M17 12.500v0M8.500 9v0M15.500 9v0M8.500 16v0M15.500 16v0")}`),
    bin: brick(dark, line("M7 9h10M10.500 9V7.500h3V9M8.500 9l.7 8.500h5.600L15.500 9")),
    train: brick(red, `<rect x="7" y="7.500" width="10" height="8" rx="2" fill="#fff"/><rect x="9" y="9" width="6" height="2.800" rx=".6" fill="${red}"/>${line("M8.500 18.200v0M15.500 18.200v0")}`),
    color: brick(yellow, `<circle cx="8" cy="10" r="2" fill="${red}"/><circle cx="16" cy="10" r="2" fill="${blue}"/><circle cx="12" cy="15.500" r="2" fill="${green}"/>`),
    moving: brick(blue, line("M6 9.500h5M6 13h7M6 16.500h4M15 8l3.500 4.500L15 17")),
    smile: brick(yellow, `<circle cx="8.800" cy="11" r="1.300" fill="${ink}"/><circle cx="15.200" cy="11" r="1.300" fill="${ink}"/>${line("M8 14.500q4 3.800 8 0", ink)}`),
    play: solid("M7 4.500l12.500 7.500L7 19.500z", ink), halt: '<rect x="5.500" y="5.500" width="13" height="13" rx="2" fill="#fff"/>',
  };
})();
{
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(Object.entries(ICONS).map(([name, body]) => `[data-ic="${name}"]:not(.brick)::before, .brick[data-ic="${name}"]::after { background-image: url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`)}"); }`).join("\n"));
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
