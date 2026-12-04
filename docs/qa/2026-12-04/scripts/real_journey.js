// Browser journeys for the 12 production test accounts (real Supabase sessions), on the production build of the app pointing at
// the production backend. Each account: sign-in page → onboarding (real wizard) → dashboard → one lesson → refresh → sign out.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const B = 'http://localhost:3300', KEY = 'sb-hzlwwryahcwkvwvbqbba-auth-token';
const OUT = __dirname + '/qa2'; fs.mkdirSync(OUT + '/shots', { recursive: true });
const SESS = JSON.parse(fs.readFileSync(OUT + '/.sessions.json', 'utf8'));
const results = []; const ok = (c, id, label, ev) => { results.push({ id, label, result: c ? 'pass' : 'fail', evidence: ev ?? null }); console.log((c ? 'ok   ' : 'FAIL ') + id + ' ' + label + (!c && ev ? '  ⟶ ' + JSON.stringify(ev).slice(0, 300) : '')); return c; };
const note = (id, label, ev) => { results.push({ id, label, result: 'info', evidence: ev }); console.log('info ' + id + ' ' + label + ' ' + JSON.stringify(ev).slice(0, 300)); };
const friction = [];

async function onboarding(p, s, zero) {
  // Deterministic walk of the 9-step wizard (same path a real learner clicks).
  const t0 = Date.now(); const seen = [];
  const step = () => p.evaluate(() => document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow'));
  const cont = async () => { seen.push(await step()); await p.getByRole('button', { name: /^(Continue|Let’s go|Build my path|Save changes)/ }).last().click({ timeout: 8000 }); await p.waitForTimeout(700); };
  const pick = async (re) => p.getByRole('button', { name: re }).first().click({ timeout: 8000 });
  try {
    await cont();                                  // 1 welcome
    await pick(/Express Entry/); await cont();     // 2 goal
    await pick(/TEF Canada/); await cont();        // 3 exam
    await cont();                                  // 4 target levels
    await pick(/^6h/); await cont();               // 5 hours
    await pick(/Before work|On my commute/); await cont(); // 6 anchor
    await pick(/^English$/); await cont();         // 7 language
    await cont();                                  // 8 consents (defaults)
    seen.push(await step());
    if (zero) await p.getByTestId('start-from-zero').first().click({ timeout: 8000 });
    else if (Number(s.n) % 3 === 0) {            // every third account takes the real level check
      await pick(/Start the check/);
      for (let i = 0; i < 8 && !(await p.getByRole('button', { name: /^(Build my path|Save changes)/ }).isEnabled().catch(() => false)); i++) {
        const o = p.locator('[data-testid=level-quiz] button:not([disabled])');
        if (!(await o.count())) break;
        await o.nth(i % 2).click({ timeout: 5000 }); await p.waitForTimeout(500);
        const nx = p.getByRole('button', { name: /^(Next|Check|See my level|Continue)/ }); if (await nx.count()) await nx.last().click({ timeout: 3000 }).catch(() => {});
        await p.waitForTimeout(500);
      }
      const bp = p.getByRole('button', { name: /^(Build my path|Save changes)/ }); if (await bp.isEnabled().catch(() => false)) await bp.click();
    } else await pick(/^Later/);
  } catch (e) { seen.push('stuck: ' + e.message.split('\n')[0].slice(0, 120)); }
  await p.waitForURL(/\/app/, { timeout: 30000 }).catch(() => {});
  return { ms: Date.now() - t0, steps: seen.filter((x) => /^\d/.test(String(x))).length, seen };
}

async function journey(b, s, idx) {
  const phone = idx % 2 === 1;
  const c = await b.newContext(phone ? { ...devices['iPhone 13'] } : { viewport: { width: 1440, height: 900 } });
  const p = await c.newPage(); p.setDefaultTimeout(30000);
  const errs = []; const bad = [];
  p.on('pageerror', (e) => errs.push(e.message.slice(0, 140)));
  p.on('response', (r) => r.status() >= 500 && bad.push(`${r.status()} ${r.url().slice(0, 90)}`));
  const tag = `QA${s.n}${phone ? ' (phone)' : ''}`;
  await p.goto(B + '/sign-in');
  await p.evaluate(([k, v]) => { localStorage.setItem(k, v); sessionStorage.setItem('n7.reviewChecked', '1'); }, [KEY, JSON.stringify(s.session)]);
  await p.goto(B + '/sign-in');
  await p.waitForURL(/\/(onboarding|app)/, { timeout: 30000 }).catch(() => {});
  const first = new URL(p.url()).pathname;
  ok(first === '/onboarding' || first.startsWith('/app'), 'RJ-01', `${tag}: signed-in visitor leaves the sign-in page → ${first}`, first);
  if (first !== '/onboarding') await p.goto(B + '/onboarding');
  await p.waitForTimeout(800);
  if (idx === 0) await p.screenshot({ path: `${OUT}/shots/onboarding-start.png` });
  const ob = await onboarding(p, s, idx === 2);
  ok(new URL(p.url()).pathname.startsWith('/app'), 'RJ-02', `${tag}: completes onboarding (${ob.steps} steps, ${Math.round(ob.ms / 1000)} s)`, { url: p.url(), seen: ob.seen });
  if (ob.ms > 60000) friction.push(`${tag}: onboarding took ${Math.round(ob.ms / 1000)} s of automated clicking`);
  await p.waitForLoadState('networkidle').catch(() => {});
  await p.waitForTimeout(1500);
  if (idx < 2) await p.screenshot({ path: `${OUT}/shots/dashboard-${phone ? 'phone' : 'desk'}-qa${s.n}.png`, fullPage: false });
  const dash = await p.evaluate(() => document.body.innerText);
  ok(dash.length > 300, 'RJ-03', `${tag}: dashboard loads with content`, dash.slice(0, 120));
  // one lesson: vocabulary learn session (works for every level)
  await p.goto(B + '/app/vocab/session?deck=home&mode=learn');
  await p.waitForSelector('[data-testid=lesson-player], [data-testid=vocab-empty]', { timeout: 40000 }).catch(() => {});
  if (await p.getByTestId('vocab-empty').count()) { ok(await p.getByTestId('vocab-empty-next').count() === 1, 'RJ-04a', `${tag}: finished theme offers the next theme`); await p.getByTestId('vocab-empty-next').click().catch(() => {}); await p.waitForSelector('[data-testid=lesson-player]', { timeout: 40000 }).catch(() => {}); }
  for (let i = 0; i < 90; i++) {
    if (await p.getByTestId('lesson-done').count()) break;
    if (await p.getByTestId('picture-option').count()) { await p.getByTestId('picture-option').first().click(); await p.getByTestId('lesson-action').click(); await p.waitForTimeout(200); if (await p.getByTestId('lesson-action').count()) await p.getByTestId('lesson-action').click(); }
    else if (await p.getByTestId('lesson-skip').count()) { await p.getByTestId('lesson-skip').click(); await p.waitForTimeout(200); if (await p.getByTestId('lesson-action').count()) await p.getByTestId('lesson-action').click(); }
    else if (await p.getByTestId('lesson-action').count()) await p.getByTestId('lesson-action').click();
    await p.waitForTimeout(250);
  }
  ok(await p.getByTestId('lesson-done').count() === 1, 'RJ-04', `${tag}: finishes a vocabulary lesson`);
  await p.getByTestId('lesson-done-continue').click().catch(() => {});
  await p.waitForTimeout(2500);
  // persistence: reload the deck in a fresh page
  const deckId = new URL(p.url()).searchParams.get('deck') || 'home'; await p.goto(B + '/app/vocab/' + deckId); await p.waitForFunction(() => /\d+ of \d+ learned/.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {});
  const learned = await p.evaluate(() => (document.body.innerText.match(/A\d · \d+ of \d+ learned|\d+ of \d+ learned/) || [''])[0]);
  ok(/^A\d · [1-9]\d* of/.test(learned) || /[1-9]\d* of \d+ learned/.test(learned), 'RJ-05', `${tag}: progress kept after reload (${learned})`, learned);
  // sign out through the UI, then a protected page sends you to sign-in
  await p.goto(B + (phone ? '/app/me' : '/app'));
  if (!phone) { await p.getByTestId('account-menu-button').waitFor({ timeout: 30000 }).catch(() => {}); await p.getByTestId('account-menu-button').click().catch(() => {}); }
  const so = p.getByRole('button', { name: /Sign out/ }); await so.last().waitFor({ state: 'visible', timeout: 30000 }).catch(() => {});
  const soOk = await so.last().click({ timeout: 10000 }).then(() => true).catch((e) => e.message.split('\n')[0]);
  await p.waitForURL(/sign-in|\/$/, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(2500);
  await p.goto(B + '/app/plan'); await p.waitForURL(/sign-in/, { timeout: 20000 }).catch(() => {});
  ok(/\/sign-in/.test(p.url()), 'RJ-06', `${tag}: after signing out, /app/plan sends to sign-in`, { url: p.url(), click: soOk });
  ok(errs.length === 0 && bad.length === 0, 'RJ-07', `${tag}: no JS errors or 5xx during the journey`, { errs, bad });
  await c.close();
}

(async () => {
  const b = await chromium.launch();
  const t0 = Date.now();
  for (let i = 0; i < SESS.length; i += 4) await Promise.all(SESS.slice(i, i + 4).map((s, k) => journey(b, s, i + k).catch((e) => ok(false, 'RJ-X', `QA${s.n} journey crashed`, e.message.slice(0, 200)))));
  note('RJ-T', 'total time for 12 journeys (4 at a time)', { seconds: Math.round((Date.now() - t0) / 1000) });
  if (friction.length) note('RJ-F', 'friction observed', friction);
  await b.close();
  const sum = results.reduce((a, r) => ((a[r.result] = (a[r.result] || 0) + 1), a), {});
  fs.writeFileSync(OUT + '/real_journey.json', JSON.stringify({ suite: 'real_journey', ran_at: new Date().toISOString(), summary: sum, results }, null, 2));
  console.log('\n── real_journey:', JSON.stringify(sum));
})();
