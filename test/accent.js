// The accent colors taken from a logo keep every text and rule readable, whatever the logo. Runs in Node, without a browser.
const fs = require('fs'), path = require('path');
const { accentFrom, colorMath } = new Function(fs.readFileSync(path.join(__dirname, '../src/shared.js'), 'utf8') + '; return { accentFrom, colorMath };')();
let bad = 0, n = 0;
const check = (cs) => { const a = accentFrom(cs), k = colorMath.contrast, r = [k(a['--acc'], a['--band']), k(a['--acc-t'], a['--acc-soft']), k(a['--acc-t'], '#ffffff'), k(a['--acc-on'], a['--acc-fill']), k(a['--acc-on'], a['--acc-fill-h'])], w = [3, 4.5, 4.5, 4.5, 4.5]; n++;
  if (r.some((x, i) => x < w[i])) { bad++; if (bad < 6) console.log('ERR', JSON.stringify(cs), r.map((x) => x.toFixed(2)).join(' ')); } };
check([]);
for (let h = 0; h < 360; h += 8) for (const L of [0.25, 0.45, 0.65, 0.85]) for (const C of [0.07, 0.15, 0.28]) { check([[L, C, h]]); check([[L, C, h], [0.7, 0.18, (h + 150) % 360]]); }
console.log(bad ? bad + ' of ' + n + ' FAIL' : 'ALL PASS (' + n + ' palettes)');
