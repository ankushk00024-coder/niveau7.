const { chromium, devices } = require('playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const out = [];
for (const [name, opts] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['phone-slow4g', { ...devices['Pixel 7'] }]]) {
  for (const path of ['/', '/pricing', '/sign-in', '/app', '/app/vocab', '/app/read']) {
    const c = await b.newContext(opts); const p = await c.newPage();
    if (name === 'phone-slow4g') { const s = await c.newCDPSession(p); await s.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); await s.send('Emulation.setCPUThrottlingRate', { rate: 4 }); }
    let bytes = 0; p.on('response', async (r) => { const l = Number(r.headers()['content-length'] || 0); bytes += l; });
    await p.addInitScript(() => { window.__lcp = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); });
    const t = Date.now(); await p.goto('http://127.0.0.1:3100' + path, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(1500);
    const m = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; const js = performance.getEntriesByType('resource').filter(r => r.initiatorType === 'script').reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0); return { ttfb: Math.round(n.responseStart), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), lcp: Math.round(window.__lcp), js_kb: Math.round(js / 1024) }; });
    out.push({ profile: name, path, ...m }); await c.close(); } }
console.table(out); fs.writeFileSync(__dirname + '/qa/results/frontend_perf.json', JSON.stringify(out, null, 2)); await b.close(); })();
