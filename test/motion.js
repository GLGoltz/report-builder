// The diagram's traffic keeps moving with nothing selected, after selecting and deselecting, and across a redraw.
// Pause stops it. Diagrams saved before December 22, 2026 used "internal" and "Provider"; they open as lan and ISP.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), errs = [], t = (s) => console.log('✓ ' + s);
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('cyberhub-reports-welcome', '2'); } catch {} });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(400);
  await p.evaluate(() => { doc.diagram = { v: 2, meta: { company: 'A' }, devices: [
    { id: 'isp', kind: 'isp', name: 'Provider (instructor rack)', address: '10.4.200.1', mask: '24' },
    { id: 'fw', kind: 'firewall', name: 'Firewall', interfaces: [{ name: 'internal', address: '10.4.100.1', mask: '24' }], routes: [{ dest: '10.4.20.0/24', gateway: '10.4.100.254', interface: 'internal' }], vips: [], policies: [{ name: 'x', from: 'internal', to: 'wan1' }] },
    { id: 'sw', kind: 'switch', name: 'Core switch', ports: [{ name: 'XG1', mode: 'access', pvid: '100' }, { name: 'XG3', mode: 'trunk', pvid: '10', tagged: ['20', '40'] }, { name: 'XG6', shutdown: true }] }],
    links: [{ id: 'l1', a: { device: 'fw', port: 'internal' }, b: { device: 'sw', port: 'XG1' } }, { id: 'l2', a: { device: 'sw', port: 'XG3' }, b: { device: 'hv', port: '' } }, { id: 'l3', a: { device: 'sw', port: 'XG6' }, b: { device: 'nas', port: '' } }] }; commit(); });
  await p.click('[data-tab=diagram]'); await p.waitForTimeout(700);
  const f = p.frames().find((x) => x.url().includes('diagram.html'));
  const moving = async () => { const g = () => f.evaluate(() => [...document.querySelectorAll('.flow, .d-link.stripe, .d-link.wifi')].map((e) => getComputedStyle(e).strokeDashoffset)); const a = await g(); await p.waitForTimeout(150); const c = await g(); return [a.length, a.filter((v, i) => v !== c[i]).length]; };
  const check = async (name, want) => { const [n, m] = await moving(); if (want ? !n || m !== n : m) errs.push(`${name}: ${m} of ${n} moving`); else t(`${name} (${m} of ${n})`); };
  await check('moving with nothing selected', true);
  await f.click('[data-dev=nas] .d-name'); await check('moving with a device selected', true);
  await f.click('#svg', { position: { x: 8, y: 8 } }); await check('moving after deselecting', true);
  const packets = await f.evaluate(() => ({ trunk: document.querySelectorAll('[data-link=l2] .d-link.stripe').length, down: document.querySelectorAll('[data-link=l3] .flow').length }));
  if (packets.trunk !== 3 || packets.down) errs.push('packets ' + JSON.stringify(packets)); else t('one stripe per VLAN on the trunk, none on a shut-down port');
  await f.hover('[data-leg="20"]'); await p.waitForTimeout(300);
  const hov = await f.evaluate(() => ({ faded: [...document.querySelectorAll('#svg .dev, #svg .lk, #svg .port, #svg .vm, #svg .leg')].filter((e) => getComputedStyle(e).opacity !== '1').length, on: [...document.querySelectorAll('.lk.hl')].map((e) => e.dataset.link).join() }));
  await f.hover('[data-dev=nas] .d-name'); const left = await f.evaluate(() => document.querySelectorAll('.hl').length);
  if (hov.faded || hov.on !== 'l2' || left) errs.push('VLAN highlight ' + JSON.stringify({ ...hov, left })); else t('pointing to a VLAN highlights only its cables, and nothing fades');
  await f.click('#b-motion'); await p.waitForTimeout(150); await check('paused', false); await f.click('#b-motion'); await check('playing again', true);
  const s = await f.evaluate(() => document.querySelector('#svg').textContent);
  if (/internal|Provider/.test(s) || !/lan 10\.4\.100\.1/.test(s) || !/ISP \(instructor rack\)/.test(s)) errs.push('old names: ' + s.slice(0, 200)); else t('older diagram opens with lan and ISP');
  await f.click('[data-dev=fw] .d-name'); const sel = await f.evaluate(() => [...document.querySelectorAll('#panel select')].map((x) => x.value));
  if (sel.filter((v) => v === 'lan').length !== 2) errs.push('route and policy interface: ' + sel); else t('its route and policy use lan');
  if (!(await f.evaluate(() => document.querySelector('[data-link=l1]')))) errs.push('cable lost'); else t('its cable is still connected');
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors'); await b.close();
})();
