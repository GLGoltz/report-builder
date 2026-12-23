// The diagram's traffic keeps moving with nothing selected, after selecting and deselecting, and across a redraw.
// Pause stops it. Diagrams saved before December 22, 2026 used "internal" and "Provider"; they open as lan and ISP.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), errs = [], t = (s) => console.log('✓ ' + s);
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('cyberhub-reports-welcome', '3'); } catch {} });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(400);
  await p.evaluate(() => { doc.diagram = { v: 2, meta: { company: 'A' }, devices: [
    { id: 'isp', kind: 'isp', name: 'Provider (instructor rack)', address: '10.4.200.1', mask: '24' },
    { id: 'fw', kind: 'firewall', name: 'Firewall', interfaces: [{ name: 'internal', address: '10.4.100.1', mask: '24' }], routes: [{ dest: '10.4.20.0/24', gateway: '10.4.100.254', interface: 'internal' }], vips: [], policies: [{ name: 'x', from: 'internal', to: 'wan1' }] },
    { id: 'sw', kind: 'switch', name: 'Core switch', ports: [{ name: 'XG1', mode: 'access', pvid: '100' }, { name: 'XG3', mode: 'trunk', pvid: '10', tagged: ['20', '40'] }, { name: 'XG6', shutdown: true }] }],
    links: [{ id: 'l1', a: { device: 'fw', port: 'internal' }, b: { device: 'sw', port: 'XG1' } }, { id: 'l2', a: { device: 'sw', port: 'XG3' }, b: { device: 'hv', port: '' } }, { id: 'l3', a: { device: 'sw', port: 'XG6' }, b: { device: 'nas', port: '' } }] }; commit(); });
  await p.click('[data-tab=diagram]'); await p.waitForTimeout(700);
  const f = p.frames().find((x) => x.url().includes('diagram.html'));
  const moving = async () => { const g = () => f.evaluate(() => [...document.querySelectorAll('.d-arr')].map((e) => getComputedStyle(e).offsetDistance)); const a = await g(); await p.waitForTimeout(150); const c = await g(); return [a.length, a.filter((v, i) => v !== c[i]).length]; };
  const check = async (name, want) => { const [n, m] = await moving(); if (want ? !n || m !== n : m) errs.push(`${name}: ${m} of ${n} moving`); else t(`${name} (${m} of ${n})`); };
  await check('moving with nothing selected', true);
  await f.click('[data-dev=nas] .d-name'); await check('moving with a device selected', true);
  await f.click('#svg', { position: { x: 8, y: 8 } }); await check('moving after deselecting', true);
  const packets = await f.evaluate(() => ({ trunk: new Set([...document.querySelectorAll('[data-link=l2] .d-link.stripe')].map((e) => e.style.stroke)).size, down: document.querySelectorAll('[data-link=l3] .d-arr').length }));
  if (packets.trunk !== 3 || packets.down) errs.push('packets ' + JSON.stringify(packets)); else t('one color band per VLAN on the trunk, no arrows on a shut-down port');
  await f.click('#b-motion'); await p.waitForTimeout(150); await check('paused', false); await f.click('#b-motion'); await check('playing again', true);
  // The Wi-Fi wave moves, holds still while paused, and turns grey when no policy lets guests start a connection.
  await p.evaluate(() => { doc.diagram.links.push({ id: 'w1', a: { device: 'fw', port: 'guest Wi-Fi' }, b: { device: 'guest', port: '' } }, { id: 'w2', a: { device: 'isp', port: 'Internet Wi-Fi' }, b: { device: 'isplap', port: '' } }); commit(); }); await f.evaluate(() => window.rbReload());
  const wv = async (id) => { const g = () => f.evaluate((x) => document.querySelector(`[data-link=${x}] .wifi`).getAttribute('d'), id); const a = await g(); await p.waitForTimeout(120); return a !== await g(); };
  const w = [await wv('w2'), await wv('w1')]; await f.click('#b-motion'); w.push(await wv('w2')); await f.click('#b-motion');
  if (w.join() !== 'true,false,false') errs.push('Wi-Fi wave ' + w); else t('the Wi-Fi wave moves, stops on pause, and stands still when blocked');
  // One port, then up to the whole switch, then closed. Zoom keeps the point under the pointer.
  const open = () => f.evaluate(() => [document.querySelector('.main').classList.contains('open'), document.querySelector('#panel h2 span').textContent, document.querySelectorAll('#panel select, #panel input').length]);
  await f.click('[data-port=XG3] .d-pname'); const one = await open(); await f.click('.up'); const all = await open(); await f.focus('#svg').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(300); const none0 = (await open())[0];
  if (one.join() !== 'true,XG3,4' || all[1] !== 'Core switch' || none0) errs.push('panel ' + JSON.stringify({ one, all, none0 })); else t('a port opens alone, leads up to the switch, and Esc closes the panel');
  const nb = await f.locator('[data-dev=nas] .d-name').boundingBox(); await p.mouse.move(nb.x + 4, nb.y + 4); await p.mouse.wheel(0, -200); const na = await f.locator('[data-dev=nas] .d-name').boundingBox(); const pct = await f.textContent('#b-fit'); await f.click('#b-fit'); const fitted = await f.textContent('#b-fit');
  if (!(na.width > nb.width * 1.05) || Math.abs(na.x - nb.x) > 12 || pct === '100%' || fitted !== '100%') errs.push('zoom ' + JSON.stringify({ nb, na, pct, fitted })); else t('scrolling zooms at the pointer, and the percentage fits the diagram again');
  await f.locator('#zoom').fill('50'); const half = await f.textContent('#b-fit'); await f.click('#b-in'); const step = await f.textContent('#b-fit'); await f.click('#b-fit');
  if (half !== '224%' || step !== '246%') errs.push('slider ' + half + ' ' + step); else t('the slider zooms, and one step is 10 percent');
  // A cable attaches to an interface only: a drop on the device itself records nothing.
  const count = () => f.evaluate(() => window.rbDoc().links.length), mid = async (s) => { const q = await f.locator(s).first().boundingBox(); return [q.x + q.width / 2, q.y + q.height / 2]; };
  const n0 = await count(), wire = async (to) => { await p.mouse.move(...await mid('[data-port=XG12] .d-pname')); await p.mouse.down(); await p.mouse.move(...await mid(to), { steps: 6 }); await p.mouse.up(); return await count(); };
  const onBox = await wire('[data-dev=pi] .d-name'), onPort = await wire('[data-dev=pi] .d-tabname'); await p.keyboard.press('Control+z'); await f.click('#svg', { position: { x: 8, y: 8 } });
  // Two clicks connect two free interfaces. An interface in use only opens, and an edit in between cancels.
  const tap = async (s) => { await p.mouse.click(...await mid(s)); await p.waitForTimeout(350); };
  await tap('[data-port=XG12] .d-pname'); await tap('[data-dev=pi] .d-tabname'); const two = await count(); await p.keyboard.press('Control+z'); await tap('[data-dev=nas] .d-name');
  await tap('[data-port=XG12] .d-pname'); await tap('[data-dev=hv] .d-tabname'); const used = await count(); await tap('[data-dev=nas] .d-name');
  await tap('[data-port=XG12] .d-pname'); await f.locator('#panel select').first().selectOption('access'); await tap('[data-dev=pi] .d-tabname'); const edited = await count(); await tap('[data-dev=nas] .d-name');
  await f.focus('[data-port=XG11]'); await p.keyboard.press('Enter'); await f.focus('[data-dev=pi] [data-port]'); await p.keyboard.press('Enter'); const keys = await count(); await p.keyboard.press('Control+z'); await tap('#svg .d-sub');
  if (two !== n0 + 1 || used !== n0 || edited !== n0 || keys !== n0 + 1) errs.push('two clicks ' + [n0, two, used, edited, keys]); else t('two selections connect a cable, by mouse or keyboard, and only between free interfaces');
  if (onBox !== n0 || onPort !== n0 + 1) errs.push('cable drop ' + [n0, onBox, onPort]); else t('a cable attaches to an interface, and not to the device itself');
  await p.evaluate(() => { const V = doc.diagram.devices.find((d) => d.kind === 'switch'); V.ports[0].pvid = '100'; commit(); }); await f.evaluate(() => window.rbReload()); await f.hover('[data-leg="100"]');
  const lit = await f.evaluate(() => [...document.querySelectorAll('[data-dev].hl')].map((n) => n.dataset.dev).join()); if (lit !== 'fw') errs.push('VLAN 100 lights ' + lit); else t('pointing to a VLAN lights the device at the end of its cable'); await p.mouse.move(5, 5);
  const s = await f.evaluate(() => document.querySelector('#svg').textContent);
  if (/internal|Provider/.test(s) || !/lan 10\.4\.100\.1/.test(s) || !/ISP \(instructor rack\)/.test(s)) errs.push('old names: ' + s.slice(0, 200)); else t('older diagram opens with lan and ISP');
  await f.click('[data-dev=fw] .d-name'); const sel = await f.evaluate(() => [...document.querySelectorAll('#panel select')].map((x) => x.value));
  if (sel.filter((v) => v === 'lan').length !== 2) errs.push('route and policy interface: ' + sel); else t('its route and policy use lan');
  // Direction: the number of lanes, and the side the first lane starts from.
  const at = async (policies) => {
    await p.evaluate((q) => { doc.diagram.devices.find((d) => d.kind === 'firewall').policies = q; }, policies);
    await f.evaluate(() => window.rbReload());
    return f.evaluate(() => { const s = (...a) => { const x = window.rbFlow(...a); return (x.ab ? '>' : '') + (x.ba ? '<' : ''); };
      return { wan: s('isp', 'Uplink', 'fw', 'wan1'), lan: s('fw', 'lan', 'sw', 'XG1'), dmz: s('fw', 'dmz', 'sw', 'XG2'), guest: s('fw', 'guest Wi-Fi', 'guest', ''), nas: s('sw', 'XG4', 'nas', ''), laptop: s('sw', 'XG10', 'lap', ''), hv: s('sw', 'XG3', 'hv', '') }; });
  };
  const full = await at([{ from: 'lan', to: 'wan1' }, { from: 'dmz', to: 'wan1' }, { from: 'wan1', to: 'dmz' }, { from: 'lan', to: 'dmz' }, { from: 'guest Wi-Fi', to: 'dmz' }]);
  const some = await at([{ from: 'lan', to: 'wan1' }]), none = await at([]);
  const flow = { none: none.dmz, wan: full.wan, lan: full.lan, dmz: full.dmz, guest: full.guest, dmzBlocked: some.dmz, wanOut: some.wan, nas: full.nas, laptop: full.laptop, hv: full.hv };
  const want = { none: '><', wan: '><', lan: '<', dmz: '><', guest: '<', dmzBlocked: '', wanOut: '<', nas: '>', laptop: '<', hv: '><' };
  if (Object.keys(want).some((k) => flow[k] !== want[k])) errs.push('direction ' + JSON.stringify(flow)); else t('arrows follow the firewall policies and the device roles');
  if (!(await f.evaluate(() => document.querySelector('[data-link=l1]')))) errs.push('cable lost'); else t('its cable is still connected');
  await p.waitForTimeout(600);   // the side panel finishes sliding, so the cable stays where it is measured
  const pt = await f.evaluate(() => { const h = document.querySelector('[data-link=l2] .hit'), q = h.getPointAtLength(h.getTotalLength() / 2), m = h.getScreenCTM(); return { x: q.x * m.a + m.e, y: q.y * m.d + m.f }; });
  const box = await p.locator('iframe').first().boundingBox();
  await p.mouse.click(box.x + pt.x, box.y + pt.y); await p.keyboard.press('Delete'); await p.waitForTimeout(150);
  const gone = await f.evaluate(() => !document.querySelector('[data-link=l2]')); await p.keyboard.press('Control+z'); await p.waitForTimeout(150);
  const back = await f.evaluate(() => !!document.querySelector('[data-link=l2]'));
  if (!gone || !back) errs.push('Delete key: ' + JSON.stringify({ gone, back })); else t('Delete removes the selected cable, and Ctrl+Z restores it');
  await p.click('[data-tab=log]'); await p.evaluate(() => showWelcome(true)); await p.setViewportSize({ width: 1366, height: 650 });
  const fit = await p.evaluate(() => { const c = document.querySelector('#modal .card'); return [c.scrollHeight, c.clientHeight]; });
  await p.mouse.click(20, 400); const shut = await p.evaluate(() => document.querySelector('#modal').hidden);
  if (fit[0] > fit[1] || !shut) errs.push('introduction: ' + JSON.stringify({ fit, shut })); else t('the introduction fits a small laptop screen, and a click outside closes it');
  // Resets: one Cyber Hub, one tab, then the project, which needs the typed phrase. History keeps a copy each time.
  const D = () => p.evaluate(() => ({ h4: !!doc.log.hubs['04']?.commands, h5: !!doc.log.hubs['05']?.commands, co: doc.meta.company, hosts: doc.var.hosts.length, links: (doc.diagram?.links || []).length, tab: state.tab }));
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.evaluate(() => { hubData('04').commands = 'a'; hubData('05').commands = 'b'; doc.meta.company = 'Keep'; doc.var.hosts.push({ id: 'h1', ip: '10.0.0.1' }); state.tab = 'log'; state.log = '04'; commit(); renderAll(); });
  await p.click('.railreset'); await p.click('#m-acts >> text=Reset Cyber Hub 04'); await p.waitForTimeout(300); const r1 = await D();
  await p.click('.railreset'); await p.click('#m-acts >> text=Reset the whole Team Log'); await p.waitForTimeout(300); const r2 = await D();
  await p.click('#b-file'); await p.click('#b-resetall'); const locked = await p.isDisabled('#m-acts button:last-child'); await p.fill('#resetphrase', 'yes reset project'); const wrong = await p.isDisabled('#m-acts button:last-child');
  await p.fill('#resetphrase', 'yes reset my project'); const loose = !(await p.isDisabled('#m-acts button:last-child')); await p.fill('#resetphrase', 'Yes, reset my project.'); await p.click('#m-acts button:last-child'); await p.waitForTimeout(500); const r3 = await D();
  const kept = await p.evaluate(async () => (await historyList()).filter((x) => /resetting/.test(x.label)).length), dg = await f.evaluate(() => window.rbHasContent());
  await p.reload(); await p.waitForTimeout(500); const r4 = await D();
  if (r1.h4 || !r1.h5 || r2.h5 || r2.co !== 'Keep' || r2.hosts !== 1 || !r2.links || !locked || !wrong || !loose || r3.co || r3.hosts || r3.links || dg || kept !== 3 || r4.co || r4.links) errs.push('reset ' + JSON.stringify({ r1, r2, locked, wrong, loose, r3, dg, kept, r4 })); else t('resets clear one Cyber Hub, one tab or the project, and History keeps each copy');
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors'); await b.close();
})();
