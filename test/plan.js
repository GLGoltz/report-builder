// The diagram fills in the planned address of each interface from the rack number, never a gateway.
// A cleared address stays cleared, a changed rack number updates only untouched addresses, and the logo can be uploaded on the switch.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), errs = [], ok = (n, c, x) => { if (c) console.log('✓ ' + n); else errs.push(n + ' ' + JSON.stringify(x ?? '')); };
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }); p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('cyberhub-reports-welcome', '3'));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(400);
  const rack = (n) => p.evaluate((n) => { doc.log.cover.rack = n; commit(); state.tab = 'log'; renderAll(); }, n), open = async () => { await p.click('[data-tab=diagram]'); await p.waitForTimeout(900); };
  const f = () => p.frames().find((x) => x.url().includes('diagram.html')), d = () => p.evaluate(() => JSON.parse(JSON.stringify(doc.diagram || null)));
  const A = (x, id) => x.devices.find((y) => y.id === id);
  await open(); let x = await d(); ok('no rack number, nothing filled in', !x || !A(x, 'nas')?.address, x);
  await rack('4'); await open(); x = await d();
  ok('rack 4 addresses filled in', A(x, 'nas').address.startsWith('10.4.30.') && A(x, 'isp').address === '10.4.200.1' && A(x, 'fw').interfaces.every((i) => i.address.startsWith('10.4.')), x);
  ok('no gateways', x.devices.every((y) => !y.gateway) && !A(x, 'fw').routes.length);
  ok('no VLAN interfaces', !A(x, 'sw').svis.length);
  ok('not counted as content', await f().evaluate(() => !rbHasContent()));
  ok('shown as planned', await f().evaluate(() => document.querySelectorAll('.d-val.plan').length) >= 8);
  ok('the SSP skips planned addresses', await p.evaluate(() => diagramAddressing(readDiagram()).length === 0 && diagramAddressing(doc.diagram).length === 0));
  await f().click('#t-table'); await p.waitForTimeout(200); const tbl = await f().evaluate(() => document.body.innerText);
  ok('gateways are not listed in the table', !/gateway 10\./i.test(tbl)); await p.screenshot({ path: '/tmp/rb/pl-table.png' });
  await f().click('#t-canvas'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/rb/pl-dg.png' });
  await p.evaluate(() => { const n = doc.diagram.devices.find((y) => y.id === 'nas'); n.address = ''; n.mask = ''; doc.diagram.devices.find((y) => y.id === 'pi').address = '10.4.20.99'; doc.diagram.links.push({ id: 'l1', a: { device: 'sw', port: 'XG5' }, b: { device: 'admin', port: '' } }); commit(); state.tab = 'log'; renderAll(); });
  await open(); ok('a cleared address stays cleared', !A(await d(), 'nas').address);
  await rack('5'); await open(); x = await d();
  ok('a corrected rack number updates untouched addresses only', A(x, 'hv').address.startsWith('10.5.') && !A(x, 'nas').address && A(x, 'pi').address === '10.4.20.99', x);
  const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 3000 }), f().click('.logo-slot')]);
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 120; const g = c.getContext('2d'); g.fillStyle = '#0b4f9e'; g.fillRect(20, 20, 260, 80); return c.toDataURL().split(',')[1]; });
  await fc.setFiles({ name: 'l.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await p.waitForTimeout(700);
  ok('logo uploaded on the switch', await p.evaluate(() => state.tab === 'diagram' && !!doc.meta.logo && !!document.querySelector('#brand img')) && await f().evaluate(() => !!document.querySelector('.d-logo')));
  await p.screenshot({ path: '/tmp/rb/pl-logo.png' });
  await f().click('.logo-slot'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/rb/pl-logo2.png' });
  console.log(errs.length ? 'FAIL\n' + errs.map((e) => e.slice(0, 500)).join('\n') : 'ALL PASS'); await b.close();
})();
