// Shared by the Report Builder and the Diagram tab: the icons, and the accent colors taken from the company logo.

// ------------------------------------------------------------------ icons
// 24-unit stroke icons with square joins. One icon means one action everywhere: the trash can always removes something.
const UI_ICONS = {
  undo: '<path d="M8 4 3 9l5 5"/><path d="M3 9h11a6 6 0 0 1 0 12h-4"/>',
  redo: '<path d="m16 4 5 5-5 5"/><path d="M21 9H10a6 6 0 0 0 0 12h4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.2 9.3a2.9 2.9 0 1 1 4.2 2.6c-.9.5-1.4 1-1.4 2.1M12 17v.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  play: '<path d="M7 4v16l13-8z" fill="currentColor"/>',
  save: '<path d="M4 4h13l3 3v13H4zM8 4v5h7V4M7 20v-7h10v7"/>',
  sync: '<path d="M20 5v5h-5M4 19v-5h5"/><path d="M19.4 10A8 8 0 0 0 5.6 7M4.6 14a8 8 0 0 0 13.8 3"/>',
  open: '<path d="M3 19V5h6l2 3h9v3M3 19l3-8h16l-3 8z"/>',
  add: '<path d="M13 3H5v18h7M13 3l5 5v3M13 3v5h5M18 14v7M14.5 17.5h7"/>',
  history: '<path d="M4 4v5h5"/><path d="M4.6 9A8.5 8.5 0 1 1 3.5 13M12 8v5l3.5 2"/>',
  pdf: '<path d="M14 3H5v18h14V8zM14 3v5h5M9 13h6M9 17h6"/>',
  image: '<path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6"/><path d="M16 9h.01" stroke-width="3"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.5"/>',
  back: '<path d="M11 5l-7 7 7 7M4 12h16"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
};
const uiIcon = (name) => `<svg class="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${UI_ICONS[name]}</svg>`;

// ------------------------------------------------------------------ accent colors from the logo
// The amber of the course pages is the default. A logo replaces it with the logo's main color for rules, labels and tints,
// and with its second color, when it has one, for the main button. A black, grey or white logo gets a dark slate blue.
// Status colors never change: red is danger, green is finished, purple is evidence.
const ACC_DEFAULT = { "--acc": "#b67800", "--acc-t": "#815b04", "--acc-fill": "#ffbe3d", "--acc-fill-h": "#ffcd66", "--acc-on": "#1c1c1c", "--acc-soft": "#fff3d9", "--band": "#fff6e0", "--bandline": "#ecd9ae" };
let ACC = ACC_DEFAULT;
const colorMath = (() => {
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  const toLch = (r, g, b) => {
    r = lin(r / 255); g = lin(g / 255); b = lin(b / 255);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return [L, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
  };
  const raw = (L, C, H) => {
    const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  };
  // The nearest color a screen can show: same lightness and hue, less chroma if needed.
  const hex = (L, C, H) => {
    let c = C, v = raw(L, c, H);
    while (c > 0 && v.some((x) => x < -0.0005 || x > 1.0005)) { c -= 0.004; v = raw(L, Math.max(0, c), H); }
    return "#" + v.map((x) => Math.round(255 * gam(Math.min(1, Math.max(0, x)))).toString(16).padStart(2, "0")).join("");
  };
  const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  return { toLch, hex, contrast };
})();
const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
// The logo's main colors as [L, C, H], strongest first: none for a black, grey or white logo, two at most.
function logoColors(px) {
  const bins = Array.from({ length: 36 }, () => 0), list = []; let seen = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    const [L, C, H] = colorMath.toLch(px[i], px[i + 1], px[i + 2]);
    if (L > 0.95 && C < 0.03) continue;             // white is background, not a brand color
    seen++;
    if (C < 0.055 || L < 0.18) continue;
    list.push([L, C, H]); bins[Math.floor(H / 10) % 36] += C;
  }
  if (!seen || list.length / seen < 0.04) return [];
  const smooth = bins.map((_, i) => bins[(i + 35) % 36] + bins[i] * 2 + bins[(i + 1) % 36]);
  const pick = (skip) => {
    let best = -1; smooth.forEach((v, i) => { if (skip !== null && hueGap(i * 10 + 5, skip) < 45) return; if (best < 0 || v > smooth[best]) best = i; });
    if (best < 0 || !smooth[best]) return null;
    let w = 0, L = 0, C = 0, x = 0, y = 0;
    for (const [l, c, hh] of list) if (hueGap(hh, best * 10 + 5) <= 20) { w += c; L += l * c; C += c * c; x += c * Math.cos(hh * Math.PI / 180); y += c * Math.sin(hh * Math.PI / 180); }
    return { v: smooth[best], c: [L / w, C / w, (Math.atan2(y, x) * 180 / Math.PI + 360) % 360] };
  };
  const one = pick(null); if (!one) return [];
  const two = pick(one.c[2]);
  return two && two.v > one.v * 0.12 ? [one.c, two.c] : [one.c];
}
function accentFrom(colors) {
  const { hex, contrast } = colorMath, mono = !colors.length;
  let [a, b] = mono ? [[0.5, 0.085, 255], null] : colors;
  // Red means danger here, so a red logo with a second color leads with that color.
  if (b && hueGap(a[2], 27) < 16) [a, b] = [b, a];
  const f = mono ? [0.34, 0.06, 255] : b || a, C = mono ? 0.085 : Math.max(0.09, Math.min(0.17, a[1])), H = a[2];
  const band = hex(0.972, mono ? 0.012 : 0.026, H), soft = hex(0.95, mono ? 0.02 : 0.045, H);
  const until = (L, c, h2, bg, want) => { let x = hex(L, c, h2); while (contrast(x, bg) < want && L > 0.2) { L -= 0.01; x = hex(L, c, h2); } return x; };
  let L = Math.min(0.88, Math.max(0.36, f[0])); const fc = mono ? f[1] : Math.max(0.1, f[1]);
  const red = hueGap(f[2], 27) < 16; if (red) L = Math.min(L, 0.4);   // a deep red, so it is not mistaken for the backup warning
  let fill = hex(L, fc, f[2]), on = contrast(fill, "#1c1c1c") >= contrast(fill, "#ffffff") ? "#1c1c1c" : "#ffffff";
  while (contrast(fill, on) < 4.6) { L += on === "#ffffff" ? -0.01 : 0.01; fill = hex(L, fc, f[2]); }
  return { "--acc": until(Math.min(0.62, Math.max(0.4, a[0])), C, H, band, 3.1), "--acc-t": until(Math.min(0.5, Math.max(0.36, a[0])), C, H, soft, 4.9), "--acc-fill": fill, "--acc-fill-h": hex(on === "#ffffff" ? L - 0.05 : Math.min(0.93, L + 0.04), fc, f[2]), "--acc-on": on, "--acc-soft": soft, "--band": band, "--bandline": hex(0.88, mono ? 0.03 : 0.06, H) };
}
const accCache = new Map();
let accKey = "";
// Sets the page's accent colors for this logo. Calls done() only when the colors changed.
async function applyAccent(logo, standard, done) {
  const key = !logo || standard ? "" : logo;
  if (key === accKey) return; accKey = key;
  let v = ACC_DEFAULT;
  if (key) {
    if (!accCache.has(key)) {
      try {
        const img = new Image(); img.src = key; await img.decode();
        const k = Math.min(1, 96 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
        accCache.set(key, accentFrom(logoColors(x.getImageData(0, 0, c.width, c.height).data)));
      } catch { accCache.set(key, ACC_DEFAULT); }
    }
    v = accCache.get(key);
  }
  if (accKey !== key) return;                       // a newer logo arrived while this one was loading
  ACC = v;
  for (const n in v) document.documentElement.style.setProperty(n, v[n]);
  document.documentElement.classList.toggle("logo-colors", v !== ACC_DEFAULT);
  done?.();
}
