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
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors'); await b.close();
})();
