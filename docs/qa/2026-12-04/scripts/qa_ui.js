// QA phase 13: UI sweep. Every page × 4 screen sizes: load, JS errors, failed requests, broken images, horizontal
// overflow, axe (WCAG 2 A/AA). Plus offline, back button, keyboard focus, sign-in validation. Chromium only.
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const AXE = fs.readFileSync(__dirname + '/axe/node_modules/axe-core/axe.min.js', 'utf8');
const B = 'http://localhost:3200', KEY = 'sb-hzlwwryahcwkvwvbqbba-auth-token';
const OUT = __dirname + '/qa/ui'; fs.mkdirSync(OUT, { recursive: true });
const results = []; const ok = (c, id, label, ev) => { results.push({ id, label, result: c ? 'pass' : 'fail', evidence: ev ?? null }); console.log((c ? 'ok   ' : 'FAIL ') + id + ' ' + label + (!c && ev ? '  ⟶ ' + JSON.stringify(ev).slice(0, 260) : '')); };
const note = (id, label, ev) => { results.push({ id, label, result: 'info', evidence: ev }); console.log('info ' + id + ' ' + label + ' ' + JSON.stringify(ev).slice(0, 260)); };
const PUBLIC = ['/', '/pricing', '/sign-in', '/privacy', '/terms', '/crs-calculator', '/ai-disclosure', '/status'];
const APP = ['/app', '/app/train', '/app/plan', '/app/squad', '/app/basics', '/app/vocab', '/app/vocab/food', '/app/speak', '/app/write', '/app/listen', '/app/read', '/app/mock', '/app/pdfs',
  '/app/diagnostic', '/app/ghost', '/app/shadow', '/app/genome', '/app/armour', '/app/story', '/app/duels', '/app/streak', '/app/results', '/app/notifications', '/app/plans', '/app/billing', '/app/me', '/app/tools'];
const SIZES = { desktop: { viewport: { width: 1440, height: 900 } }, tablet: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }, phone: { ...devices['iPhone 13'] }, small: { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true } };
const tok = execSync('node sb_login.mjs e2e.learner@niveau7.test').toString();

(async () => {
  const b = await chromium.launch();
  const t0 = Date.now();
  for (const [size, opts] of Object.entries(SIZES)) {
    const c = await b.newContext({ ...opts, deviceScaleFactor: 1 }); const p = await c.newPage(); p.setDefaultTimeout(45000);
    const errs = [], fails = [], cons = [];
    p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
    p.on('console', (m) => m.type() === 'error' && !/Download the React DevTools|favicon|Fast Refresh|HMR/.test(m.text()) && cons.push(m.text().slice(0, 160)));
    p.on('response', (r) => r.status() >= 400 && !/_next\/webpack-hmr|__nextjs|favicon/.test(r.url()) && fails.push(`${r.status()} ${r.url().replace(/https?:\/\/[^/]+/, '').slice(0, 90)}`));
    await p.goto(B + '/sign-in');
    await p.evaluate(([k, v]) => { localStorage.setItem(k, v); sessionStorage.setItem('n7.reviewChecked', '1'); localStorage.setItem('n7.intro.seen', JSON.stringify(['x'])); }, [KEY, tok]);
    for (const path of (size === 'desktop' || size === 'phone' ? [...PUBLIC.filter((x) => x !== '/' && x !== '/sign-in'), ...APP] : APP)) {
      errs.length = 0; fails.length = 0; cons.length = 0;
      const t = Date.now();
      const r = await p.goto(B + path, { waitUntil: 'domcontentloaded' }).catch((e) => ({ status: () => 0, e }));
      await p.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(600);
      const ms = Date.now() - t;
      const info = await p.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src).map((i) => i.src.slice(-60)),
        h1: document.querySelectorAll('h1').length,
        stuck: !!document.querySelector('[class*=animate-pulse]') && document.body.innerText.trim().length < 80,
        text: document.body.innerText.trim().length,
      }));
      await p.addScriptTag({ content: AXE });
      const ax = await p.evaluate(async () => (await axe.run({ exclude: [['nextjs-portal']] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] }, resultTypes: ['violations'] })).violations.map((v) => `${v.id}(${v.nodes.length})`));
      const issues = [];
      if (r.status() !== 200) issues.push('status ' + r.status());
      if (errs.length) issues.push('js: ' + errs.join(' | '));
      if (fails.length) issues.push('requests: ' + [...new Set(fails)].join(', '));
      if (info.overflow > 1) issues.push('horizontal overflow ' + info.overflow + 'px');
      if (info.broken.length) issues.push('broken images ' + info.broken.join(','));
      if (info.stuck) issues.push('stuck on a loading skeleton');
      if (ax.length) issues.push('axe ' + ax.join(','));
      ok(issues.length === 0, 'UI', `${size} ${path} (${ms} ms)`, { issues, console: cons.slice(0, 3) });
      if (issues.length) await p.screenshot({ path: `${OUT}/${size}${path.replace(/\//g, '_') || '_home'}.png`, fullPage: false });
    }
    await c.close();
  }
  // ── behaviours (phone) ──
  const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage(); p.setDefaultTimeout(30000);
  await p.goto(B + '/sign-in'); await p.evaluate(([k, v]) => { localStorage.setItem(k, v); sessionStorage.setItem('n7.reviewChecked', '1'); }, [KEY, tok]);
  await p.goto(B + '/app'); await p.waitForLoadState('networkidle').catch(() => {});
  await p.goto(B + '/app/vocab'); await p.waitForLoadState('networkidle').catch(() => {});
  await p.goBack(); await p.waitForTimeout(800);
  ok(new URL(p.url()).pathname === '/app', 'UX-01', 'browser Back from Vocabulary returns to Home', p.url());
  await c.setOffline(true);
  await p.reload().catch(() => {});
  await p.waitForTimeout(3000);
  const offTxt = await p.evaluate(() => document.body ? document.body.innerText.slice(0, 200) : '').catch(() => '');
  note('UX-02', 'reload while offline (browser shows its own offline page; no app service-worker cache for /app)', offTxt.slice(0, 120));
  await c.setOffline(false);
  await p.goto(B + '/app/vocab'); await p.waitForLoadState('networkidle').catch(() => {});
  await c.setOffline(true);
  await p.getByRole('link').first().click().catch(() => {});
  await p.waitForTimeout(1500);
  await c.setOffline(false);
  await p.goto(B + '/app'); await p.waitForTimeout(3000);
  ok((await p.evaluate(() => document.body.innerText.length)) > 200, 'UX-03', 'after the connection comes back the app loads normally (session kept)');
  await c.close();
  // keyboard
  const d = await b.newContext({ viewport: { width: 1280, height: 800 } }); const k = await d.newPage();
  await k.goto(B + '/pricing'); await k.waitForLoadState('networkidle').catch(() => {});
  const seen = [];
  for (let i = 0; i < 12; i++) { await k.keyboard.press('Tab'); seen.push(await k.evaluate(() => { const a = document.activeElement; const s = getComputedStyle(a); return { tag: a.tagName, ring: s.outlineStyle !== 'none' || s.boxShadow !== 'none', label: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 30) }; })); }
  ok(seen.filter((x) => x.tag !== 'BODY').length >= 8 && seen.filter((x) => x.tag !== 'BODY').every((x) => x.ring), 'UX-04', 'pricing page: Tab moves through controls with a visible focus ring', seen);
  // sign-in validation (no e-mail is sent: invalid address only)
  await k.goto(B + '/sign-in'); await k.waitForLoadState('networkidle').catch(() => {});
  const email = k.locator('input[type=email]').first();
  if (await email.count()) {
    await email.fill('not-an-email');
    await k.keyboard.press('Enter'); await k.waitForTimeout(800);
    const valid = await email.evaluate((e) => e.validity.valid);
    ok(!valid, 'AUTH-10', 'sign-in refuses an invalid e-mail before sending anything', { valid });
  } else note('AUTH-10', 'sign-in e-mail field not found', null);
  await d.close();
  await b.close();
  const sum = results.reduce((a, r) => ((a[r.result] = (a[r.result] || 0) + 1), a), {});
  fs.writeFileSync(__dirname + '/qa/results/ui.json', JSON.stringify({ suite: 'ui', ran_at: new Date().toISOString(), seconds: (Date.now() - t0) / 1000, summary: sum, results }, null, 2));
  console.log('\n── ui:', JSON.stringify(sum));
})();
