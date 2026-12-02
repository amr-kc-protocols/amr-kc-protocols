/*
 * LIFEPAK 15 — Rhythm & Electrical Therapy station — page test
 * ------------------------------------------------------------
 * Drives the real page in headless Chromium. The page is one thing: a rhythm
 * on the monitor, name it, then deliver the right electrical therapy on the
 * unit's own keys.
 *
 * Four things are defended harder than the rest, because each of them would be
 * silently wrong rather than visibly broken:
 *
 *   - THE BOUNDARY. The crew own the device; somebody else owns the patient.
 *     Charging, arming SYNC, shocking and pacing are driven through the unit
 *     with the station's own writer stubbed out, and not one field of S may
 *     move. That check is what fails the day somebody makes the shock button
 *     convert the rhythm to make a demo look right.
 *
 *   - EVERY ITEM IS ANSWERABLE. The whole bank is played correctly, item by
 *     item, and every answer must be accepted. A rhythm whose therapy cannot
 *     be delivered on the keys that are on the page is a question with no way
 *     to answer it, and nothing about the page would say so.
 *
 *   - NOTHING SCROLLS, ANYWHERE. This is worked on a phone held sideways and
 *     the answer must never be below the fold. Asserted at five phone sizes,
 *     in both the naming step and the therapy step, because the two steps put
 *     different things in the bar.
 *
 *   - THE HIT AREA, NOT THE BOX. The rocker arrows are 39px boxes whose real
 *     target is a pseudo-element five pixels larger on each side. A test that
 *     read getBoundingClientRect would fail them and one that read the
 *     stylesheet would pass them for the wrong reason; only hit-testing the
 *     page answers.
 *
 * Run:  cd test && npm install && npm test
 * Every patient here is a synthetic teaching case — nothing is a record.
 */
import http from 'http';
import fs from 'fs';
import { readFile } from 'fs/promises';
import { extname, join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.ico':'image/x-icon' };

const srv = http.createServer(async (q, r) => {
  try { const u = decodeURIComponent(q.url.split('?')[0]); const d = await readFile(join(ROOT, u === '/' ? 'index.html' : u));
    r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end('not found'); }
});
await new Promise(r => srv.listen(0, r));
const ORIGIN = `http://localhost:${srv.address().port}`;
const PAGE = ORIGIN + '/lifepak-15.html';

async function launch() {
  const envExe = process.env.CHROMIUM_PATH;
  const known = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
  const exe = envExe || (fs.existsSync(known) ? known : null);
  try { return await chromium.launch(exe ? { executablePath: exe } : {}); }
  catch { return await chromium.launch(); }
}
const browser = await launch();


let pass = 0, fail = 0; const fails = [];
function ok(name, cond, extra) { if (cond) pass++; else { fail++; fails.push(name + (extra ? ('  [' + extra + ']') : '')); }
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (!cond && extra ? ('  [' + extra + ']') : '')); }

/* Landscape by default. The station is a landscape drill and says so in
   portrait rather than stacking into something that needs scrolling. */
async function fresh(url = PAGE, w = 844, h = 390) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 1000, hasTouch: w < 1000 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERR:' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/net::ERR/.test(m.text())) errs.push('CONSOLE:' + m.text()); });
  page.on('requestfailed', r => { if (r.url().startsWith(ORIGIN)) errs.push('REQFAIL:' + r.url()); });
  page._errs = errs;
  await page.goto(url);
  await page.waitForTimeout(600);
  return page;
}
const tap = async (p, id, ms = 200) => { await p.click('#' + id); await p.waitForTimeout(ms); };
/* Switching the unit on is the one thing asked before any rhythm appears. */
const powerUp = async p => { await tap(p, 'kON', 2300); };
/* Answer the naming step correctly, by the name the item carries. */
const nameIt = async p => {
  const n = await p.evaluate(() => RUN.items[RUN.ix].name);
  const found = await p.evaluate(nm => {
    const b = [...document.querySelectorAll('#stnOpts .stnb')].find(x => x.textContent.trim() === nm);
    if (!b) return false; b.click(); return true;
  }, n);
  await p.waitForTimeout(950);
  return found;
};
/* Deliver a therapy the way a learner does: on the keys. */
const deliver = async (p, therapy) => {
  if (therapy === 'defib') { await tap(p, 'kCHARGE', 6200); await tap(p, 'kSHOCK', 500); }
  else if (therapy === 'sync') { await tap(p, 'kSYNC', 250); await tap(p, 'kCHARGE', 6200); await tap(p, 'kSHOCK', 100);
    /* A synchronized shock lands on the next sensed QRS, not on the press, so
       it is waited for rather than assumed. A rhythm with no QRS never gets
       one, which is the point; the wait is bounded so that case still ends. */
    await p.waitForFunction(() => !D.charged, null, { timeout: 4000 }).catch(() => {});
    await p.waitForTimeout(300); }
  else if (therapy === 'pace') { await tap(p, 'kPACER', 250);
    for (let i = 0; i < 8; i++) await tap(p, 'kCurUp', 70); await p.waitForTimeout(400); }
  else { await p.click('#stnOpts .stnb'); await p.waitForTimeout(400); }
};
const verdict = p => p.evaluate(() => {
  const e = document.getElementById('stnFb');
  return { good: e.classList.contains('good'), bad: e.classList.contains('bad'), txt: e.textContent };
});

/* S1 — the page opens as one thing, asking one question */
{ const p = await fresh();
  const r = await p.evaluate(() => ({
    step: RUN && RUN.step, on: D.on, ask: document.getElementById('stnQ').textContent,
    items: RUN && RUN.items.length, connected: S.patientConnected,
  }));
  ok('S1 it opens in the station, with a run already going', r.step === 'boot' && r.items > 0, JSON.stringify(r));
  ok('S1 the unit is off, the way a crew finds it', r.on === false);
  ok('S1 and the first thing asked is to switch it on', /switch the unit on/i.test(r.ask), r.ask);
  ok('S1 no patient until there is a rhythm to show', r.connected === false);
  ok('S1 no errors on load', p._errs.length === 0, p._errs.join('|'));

  /* One mode means no picker, no brief, no free play and no level select. */
  const gone = await p.evaluate(() => ['ovrLevels', 'ovrBrief', 'ovrFree'].filter(id => document.getElementById(id)));
  ok('S1 nothing is left of the case engine\'s overlays', gone.length === 0, gone.join(','));
  await p.context().close(); }

/* S2 — THE BOUNDARY. The keys do not touch the patient; the station does.
   Pinned to sinus rhythm: SYNC is armed below, and a synchronized shock waits
   for a QRS, so a random first item that came up asystole would never shock. */
{ const nsr = await (async () => { const q = await fresh();
    const i = await q.evaluate(() => ITEMS.findIndex(x => x.v.rhythm === 'nsr') + 1);
    await q.context().close(); return i; })();
  const p = await fresh(PAGE + '?item=' + nsr);
  await powerUp(p);
  await p.evaluate(() => { window.__before = JSON.stringify(S); window.setPatient = () => { window.__wrote = true; }; });
  await tap(p, 'kSYNC', 250);
  await tap(p, 'kEnergyUp', 200); await tap(p, 'kEnergyDn', 200);
  await tap(p, 'kCHARGE', 6300);
  await tap(p, 'kSHOCK', 100);
  await p.waitForFunction(() => D.shocks === 1, null, { timeout: 2500 }).catch(() => {});
  await tap(p, 'kPACER', 250);
  for (let i = 0; i < 10; i++) await tap(p, 'kCurUp', 60);
  await tap(p, 'kRateUp', 200);
  const same = await p.evaluate(() => JSON.stringify(S) === window.__before);
  ok('S2 not one field of the patient moved under the whole therapy set', same,
     await p.evaluate(() => { const b = JSON.parse(window.__before);
       return Object.keys(S).filter(k => JSON.stringify(S[k]) !== JSON.stringify(b[k])).join(','); }));
  ok('S2 the device recorded all of it anyway', await p.evaluate(() => D.log.length > 6));
  ok('S2 the shock was delivered and counted', await p.evaluate(() => D.shocks === 1));
  await p.context().close(); }

/* S3 — EVERY ITEM IS ANSWERABLE. The whole bank, played right, item by item. */
{ const p = await fresh();
  const n = await p.evaluate(() => ITEMS.length);
  ok('S3 the bank covers the ACLS rhythms', n >= 14, String(n));
  await powerUp(p);
  const seen = { defib: 0, sync: 0, pace: 0, none: 0 };
  let done = 0, trouble = [];
  for (let i = 0; i < n; i++) {
    const it = await p.evaluate(() => RUN ? { name: RUN.items[RUN.ix].name, t: RUN.items[RUN.ix].therapy } : null);
    if (!it) break;
    if (!await nameIt(p)) { trouble.push(it.name + ': no answer button'); break; }
    const step = await p.evaluate(() => RUN && RUN.step);
    if (step !== 'treat') { trouble.push(it.name + ': stuck at ' + step); break; }
    await deliver(p, it.t);
    const v = await verdict(p);
    if (!v.good) trouble.push(it.name + ' (' + it.t + '): ' + v.txt.slice(0, 60));
    else { seen[it.t]++; done++; }
    if (!(await p.locator('#stnNext').count())) { trouble.push(it.name + ': no way onward'); break; }
    await p.click('#stnNext'); await p.waitForTimeout(500);
  }
  ok('S3 every rhythm in the bank can be named and treated', trouble.length === 0, trouble.join(' | '));
  ok('S3 all of them were reached', done === n, done + ' of ' + n);
  ok('S3 and all four therapies are exercised',
     seen.defib > 0 && seen.sync > 0 && seen.pace > 0 && seen.none > 0, JSON.stringify(seen));
  ok('S3 the run ends in a summary', await p.locator('#ovrDebrief').isVisible());
  const sum = await p.locator('#ovrDebrief .ovrh').textContent();
  ok('S3 which scores both questions per rhythm', sum.trim() === (n * 2) + ' of ' + (n * 2) + ' correct', sum);
  ok('S3 with nothing to go back over', (await p.locator('#ovrDebrief .dbrow.miss').count()) === 0);
  ok('S3 no errors through the whole bank', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

/* S4 — the wrong answers, which are the whole point of a drill. The two shock
   answers are told apart by whether SYNC was armed, because that is the thing
   crews get wrong and the thing the unit can be asked. */
{ const at = async (find, act, what) => {
    const bank = await (async () => { const q = await fresh();
      const r = await q.evaluate(() => ITEMS.map((x, i) => ({ i: i + 1, name: x.name, t: x.therapy })));
      await q.context().close(); return r; })();
    const item = bank.find(find);
    const p = await fresh(PAGE + '?item=' + item.i);
    await powerUp(p);
    await nameIt(p);
    await act(p);
    await p.waitForTimeout(500);
    const v = await verdict(p);
    ok('S4 ' + what, v.bad, v.good ? 'accepted as correct' : 'no verdict');
    ok('S4 ' + what + ' — and says what it should have been',
       v.bad && /Defibrillation|Synchronized cardioversion|Transcutaneous pacing|No electrical therapy/.test(v.txt),
       v.txt.slice(0, 80));
    await p.context().close();
  };
  await at(x => /Asystole/.test(x.name), p => deliver(p, 'defib'), 'defibrillating asystole is caught');
  await at(x => /Asystole/.test(x.name), p => deliver(p, 'pace'), 'pacing asystole is caught');
  await at(x => x.t === 'sync' && /SVT/.test(x.name), p => deliver(p, 'defib'),
           'an unsynchronized shock on an unstable tachycardia is caught');
  await at(x => x.t === 'defib' && /fibrillation/.test(x.name), p => deliver(p, 'sync'),
           'SYNC armed on VF is caught');
  await at(x => x.t === 'defib' && /fibrillation/.test(x.name), p => deliver(p, 'none'),
           'declining to shock VF is caught');
  await at(x => /Normal sinus/.test(x.name), p => deliver(p, 'defib'),
           'shocking a normal sinus rhythm is caught'); }

/* S5 — naming it wrong is scored too, and the right name is shown */
{ const p = await fresh();
  await powerUp(p);
  const right = await p.evaluate(() => RUN.items[RUN.ix].name);
  await p.evaluate(nm => { const b = [...document.querySelectorAll('#stnOpts .stnb')]
    .find(x => x.textContent.trim() !== nm); b.click(); }, right);
  await p.waitForTimeout(400);
  const marks = await p.evaluate(() => [...document.querySelectorAll('#stnOpts .stnb')]
    .map(b => ({ t: b.textContent.trim(), c: b.className })));
  ok('S5 a wrong name is marked wrong', marks.some(m => /wrong/.test(m.c)));
  ok('S5 and the right one is shown', marks.some(m => /reveal/.test(m.c) && m.t === right), right);
  ok('S5 the miss is recorded', await p.evaluate(() => RUN.misses.length === 1));
  await p.waitForTimeout(1300);
  ok('S5 and it moves on to the therapy anyway', await p.evaluate(() => RUN.step === 'treat'));
  await p.context().close(); }

/* S6 — pacing answers the current, and only where pacing can do anything */
{ const bank = await (async () => { const q = await fresh();
    const r = await q.evaluate(() => ITEMS.map((x, i) => ({ i: i + 1, name: x.name, t: x.therapy })));
    await q.context().close(); return r; })();
  const brady = bank.find(x => x.t === 'pace');
  const p = await fresh(PAGE + '?item=' + brady.i);
  await powerUp(p); await nameIt(p);
  await tap(p, 'kPACER', 250);
  ok('S6 spikes without capture are not an answer',
     await p.evaluate(() => D.pacer && !captured && RUN.step === 'treat'));
  for (let i = 0; i < 6; i++) await tap(p, 'kCurUp', 70);
  ok('S6 60 mA is below this patient\'s threshold',
     await p.evaluate(() => D.pacerMa === 60 && !captured), await p.evaluate(() => String(D.pacerMa)));
  await tap(p, 'kCurUp', 400);
  ok('S6 70 mA captures, at the rate that was dialled in',
     await p.evaluate(() => captured && S.rhythm === 'paced' && S.hr === D.pacerRate));
  ok('S6 and capture is the answer', (await verdict(p)).good);
  await p.context().close(); }

/* S7 — NOTHING SCROLLS. Five phones, both steps, plus the summary. */
const PHONES = [['iPhone SE', 667, 375], ['iPhone 12/13/14', 844, 390],
                ['iPhone 14 Pro Max', 932, 430], ['Pixel 7', 915, 412], ['small Android', 800, 360]];
for (const [name, w, h] of PHONES) {
  const p = await fresh(PAGE, w, h);
  const noScroll = async where => {
    const r = await p.evaluate(() => ({
      y: document.documentElement.scrollHeight - window.innerHeight,
      x: document.documentElement.scrollWidth - window.innerWidth,
      bottom: Math.round(document.getElementById('device').getBoundingClientRect().bottom),
      vh: window.innerHeight,
    }));
    ok(`S7 ${name} — nothing scrolls ${where}`, r.y <= 1 && r.x <= 1, JSON.stringify(r));
    ok(`S7 ${name} — the unit ends at the bottom of the screen ${where}`,
       r.bottom <= r.vh + 1, JSON.stringify(r));
  };
  await noScroll('before it starts');
  await powerUp(p);
  await noScroll('with four names to choose from');
  await nameIt(p);
  await noScroll('on the therapy step');
  await deliver(p, await p.evaluate(() => RUN.items[RUN.ix].therapy));
  await noScroll('with the verdict up');

  /* Everything a thumb lands on, measured by hit-testing rather than by
     reading the box: the rocker arrows are 39px boxes with a larger target. */
  const small = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('#device button,#stnOpts .stnb,#stnFb button,#fgHdr button,#fgHdr a').forEach(el => {
      if (!el.checkVisibility || !el.checkVisibility()) return;
      const b = el.getBoundingClientRect();
      const owns = (x, y) => { const n = document.elementFromPoint(x, y); return !!(n && (n === el || el.contains(n))); };
      const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      if (!owns(cx, cy)) { out.push((el.id || el.textContent.trim().slice(0, 10)) + ' covered'); return; }
      let u = 0; while (u < 12 && owns(cx, cy - b.height / 2 - u - 1)) u++;
      let d = 0; while (d < 12 && owns(cx, cy + b.height / 2 + d + 1)) d++;
      let l = 0; while (l < 12 && owns(cx - b.width / 2 - l - 1, cy)) l++;
      let r2 = 0; while (r2 < 12 && owns(cx + b.width / 2 + r2 + 1, cy)) r2++;
      const t = Math.min(b.width + l + r2, b.height + u + d);
      if (t < 44) out.push((el.id || el.textContent.trim().slice(0, 10)) + ' ' + t.toFixed(0));
    });
    return out;
  });
  ok(`S7 ${name} — every control clears 44pt by real hit area`, small.length === 0, small.join(', '));
  ok(`S7 ${name} — no errors`, p._errs.length === 0, p._errs.join('|'));
  await p.context().close();
}

/* S8 — a whole item played by tapping, on the phone this is for */
for (const [name, w, h] of [['iPhone 14 landscape', 844, 390], ['iPhone SE landscape', 667, 375]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForTimeout(700);
  const touch = async sel => {
    const b = await p.locator(sel).boundingBox();
    if (!b) return false;
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    const hit = await p.evaluate(([x, y, s]) => {
      const n = document.elementFromPoint(x, y), el = document.querySelector(s);
      return !!(n && el && (n === el || el.contains(n)));
    }, [x, y, sel]);
    if (!hit) return false;
    await p.touchscreen.tap(x, y);
    return true;
  };
  const trouble = [];
  if (!await touch('#kON')) trouble.push('kON'); await p.waitForTimeout(2300);
  const nm = await p.evaluate(() => RUN.items[RUN.ix].name);
  const optSel = await p.evaluate(n2 => { const bs = [...document.querySelectorAll('#stnOpts .stnb')];
    const i = bs.findIndex(x => x.textContent.trim() === n2); return i < 0 ? null : '#stnOpts .stnb:nth-child(' + (i + 1) + ')'; }, nm);
  if (!optSel || !await touch(optSel)) trouble.push('name'); await p.waitForTimeout(950);
  const t = await p.evaluate(() => RUN.items[RUN.ix].therapy);
  if (t === 'none') { if (!await touch('#stnOpts .stnb')) trouble.push('none'); }
  else if (t === 'pace') { if (!await touch('#kPACER')) trouble.push('kPACER'); await p.waitForTimeout(250);
    for (let i = 0; i < 8; i++) { if (!await touch('#kCurUp')) { trouble.push('kCurUp'); break; } await p.waitForTimeout(80); } }
  else { if (t === 'sync') { if (!await touch('#kSYNC')) trouble.push('kSYNC'); await p.waitForTimeout(250); }
    if (!await touch('#kCHARGE')) trouble.push('kCHARGE'); await p.waitForTimeout(6300);
    if (!await touch('#kSHOCK')) trouble.push('kSHOCK');
    /* A synchronized shock waits for the next sensed QRS. */
    await p.waitForFunction(() => !D.charged, null, { timeout: 4000 }).catch(() => {}); }
  await p.waitForTimeout(700);
  ok(`S8 ${name} — every tap landed on the key it aimed at`, trouble.length === 0, trouble.join(', '));
  ok(`S8 ${name} — and the item was answered`, (await verdict(p)).good);
  ok(`S8 ${name} — no errors`, errs.length === 0, errs.join('|'));
  await ctx.close();
}

/* S9 — portrait. Held upright the three things that must be in view together
   cannot be, so it says to turn the phone rather than stacking into a scroll. */
for (const [w, h] of [[390, 844], [375, 667], [820, 1180]]) {
  const p = await fresh(PAGE, w, h);
  const r = await p.evaluate(() => ({
    portrait: document.body.classList.contains('portrait'),
    notice: getComputedStyle(document.getElementById('rotate')).display !== 'none',
    inert: document.getElementById('device').hasAttribute('inert'),
    reachable: (() => { const b = document.getElementById('kSHOCK'); b.focus(); return document.activeElement === b; })(),
    scrolls: document.documentElement.scrollHeight > window.innerHeight + 1,
  }));
  ok(`S9 ${w}x${h} portrait says to turn it`, r.portrait && r.notice, JSON.stringify(r));
  ok(`S9 ${w}x${h} the unit is inert behind the notice`, r.inert && !r.reachable, JSON.stringify(r));
  ok(`S9 ${w}x${h} and nothing scrolls there either`, !r.scrolls);
  await p.context().close();
}

/* S10 — teaching cards, for the keys that are left and no others */
{ const p = await fresh();
  const visible = await p.evaluate(() => [...document.querySelectorAll('#device .k,#device .shock')]
    .filter(e => e.checkVisibility && e.checkVisibility()).map(e => e.id).filter(Boolean));
  const cards = await p.evaluate(() => Object.keys(CARDS));
  ok('S10 the station is down to the therapy keys', visible.length === 9, visible.join(','));
  const orphanKeys = visible.filter(id => !cards.includes(id));
  ok('S10 every key on the page has a card', orphanKeys.length === 0, orphanKeys.join(','));
  const orphanCards = await p.evaluate(() => Object.keys(CARDS).filter(id => {
    const e = document.getElementById(id); return !e || !e.checkVisibility();
  }));
  /* The two rocker halves share their parent's card, so a card per rocker is
     expected; a card for a key that is gone is not. */
  ok('S10 and no card describes a key that was dropped', orphanCards.length === 0, orphanCards.join(','));
  const thin = await p.evaluate(() => Object.entries(CARDS)
    .filter(([, c]) => !c.what || !c.how || !c.watch || c.watch.length < 60).map(([k]) => k));
  ok('S10 every card says what it does, how it is worked and what to watch for', thin.length === 0, thin.join(','));

  await p.click('#btnLearn'); await p.waitForTimeout(200);
  await p.click('#kSHOCK'); await p.waitForTimeout(250);
  ok('S10 learn mode opens the card', await p.locator('#ovrCard').isVisible());
  ok('S10 and does not fire the key', await p.evaluate(() => D.shocks === 0));
  ok('S10 the card is the one that was tapped', (await p.locator('#ovrCard .tckey').textContent()) === 'SHOCK');
  await p.context().close(); }

/* S11 — ANALYZE is gone, and for a reason worth keeping written down: it is a
   working control that answers the question the station is asking. */
{ const p = await fresh();
  const reachable = await p.evaluate(() => ['kANALYZE', 'kCPR', 'kLEAD', 'kSIZE', 'kNIBP', 'kALARMS',
    'k12LEAD', 'kCODESUM', 'kDIAL', 'kHOME']
    .filter(id => { const e = document.getElementById(id); return e && e.checkVisibility && e.checkVisibility(); }));
  ok('S11 nothing that answers or distracts from the question is on the page', reachable.length === 0, reachable.join(','));
  const src = await readFile(join(ROOT, 'lifepak-15.html'), 'utf8');
  ok('S11 the 12-lead renderer went with them', !/function open12Lead/.test(src));
  ok('S11 so did the code summary', !/function buildCodeSummary/.test(src));
  ok('S11 and the page is the smaller for it', src.length < 245000, String(src.length)); }

/* S12 — the numbers, against the manufacturer and the guidelines */
{ const p = await fresh();
  const d = await p.evaluate(() => ({ energies: ENERGIES, pacerRate: D.pacerRate,
    disarm: DISARM_MS, silence: SILENCE_MS }));
  ok('S12 the energy ladder is the unit\'s own',
     JSON.stringify(d.energies) === JSON.stringify(
       [2,3,4,5,6,7,8,9,10,15,20,30,50,70,100,125,150,175,200,225,250,275,300,325,360]));
  ok('S12 it reaches this unit\'s 200-300-360 adult sequence', [200,300,360].every(j => d.energies.includes(j)));
  ok('S12 the pacer starts at the unit\'s 60 PPM default', d.pacerRate === 60, String(d.pacerRate));
  const pace = await p.evaluate(() => { D.on = true; D.pacer = true;
    for (let i = 0; i < 40; i++) nudgeMa(1); const hi = D.pacerMa;
    for (let i = 0; i < 60; i++) nudgeMa(-1); const lo = D.pacerMa;
    for (let i = 0; i < 40; i++) nudgeRate(1); const rHi = D.pacerRate;
    for (let i = 0; i < 60; i++) nudgeRate(-1); return { hi, lo, rHi, rLo: D.pacerRate }; });
  ok('S12 pacing current stops at the unit\'s 0-200 mA', pace.hi === 200 && pace.lo === 0, JSON.stringify(pace));
  ok('S12 pacing rate stays inside the unit\'s 40-170 PPM', pace.rHi <= 170 && pace.rLo >= 40, JSON.stringify(pace));
  ok('S12 the unit disarms after 60 seconds, as the manual says', d.disarm === 60000);

  /* The 2025 guidelines stopped naming doses and defer to the device, so no
     card may quote a fixed joule figure as though the AHA still set one. */
  const src = await readFile(join(ROOT, 'lifepak-15.html'), 'utf8');
  const cards = src.slice(src.indexOf('const CARDS={'), src.indexOf('\nfunction openCard('));
  /* Doses come from the standing orders these learners are actually held to,
     not from a reading of the guidelines. AMR Kansas City 2026 names them in
     four places (V-15, the LIFEPAK 15 device page, II-2/II-3/II-4, and the
     tachycardia reference): defibrillation 200 J biphasic; cardioversion SVT
     50-100 J, A-fib 200 J biphasic, VT with a pulse 100 J. Stripping the
     figures out on the grounds that the AHA no longer sets them was wrong
     twice over — the AHA does set the A-fib one, and the service sets all of
     them. */
  ok('S12 the energy card carries the protocol defibrillation dose',
     /200 J biphasic/.test(cards) && /defer to the manufacturer/.test(cards));
  ok('S12 the sync card carries all three cardioversion doses, which are not one number',
     /SVT 50-100 J/.test(cards) && /atrial fibrillation 200 J biphasic/.test(cards)
       && /VT with a pulse 100 J/.test(cards));
  ok('S12 the sync card says to come out of SYNC if it degenerates to VF',
     /deteriorates to VF, come out of SYNC and defibrillate/.test(cards));
  ok('S12 and does not still say the AHA stopped naming cardioversion energies',
     !/stopped naming cardioversion energies/.test(cards));
  ok('S12 pacing carries the protocol technique: anterior-posterior pads, 5 mA steps, sedation',
     /anterior-posterior/.test(cards) && /5 mA steps/.test(cards) && /midazolam/.test(cards));
  ok('S12 the cards cite the protocol they come from',
     (cards.match(/AMR Kansas City 2026/g) || []).length >= 3);
  /* Every item whose answer is a shock names the dose for that rhythm. */
  { const doses = { 0: /200 J biphasic/, 1: /200 J biphasic/, 2: /100 J/, 9: /50-100 J/, 11: /200 J biphasic/ };
    const bankWhy = await p.evaluate(() => ITEMS.map(x => x.why));
    const missing = Object.entries(doses).filter(([i, re_]) => !re_.test(bankWhy[i])).map(([i]) => i);
    ok('S12 every item answered with a shock names the joules for that rhythm',
       missing.length === 0, 'items missing a dose: ' + missing.join(',')); }
  ok('S12 pacing is still placed after atropine', /has not answered atropine/.test(cards));
  ok('S12 pacing asystole is still taught as wrong', /not for asystole/.test(cards));
  ok('S12 SYNC is still ruled out for VF and pulseless VT', /never for VF or pulseless VT/.test(cards));
  await p.context().close(); }

/* S13 — the bank's clinical shape. The same rhythm at different pulses has to
   take different answers, or the station is teaching rhythm-to-therapy lookup
   rather than the decision an ACLS provider actually makes. */
{ const p = await fresh();
  const bank = await p.evaluate(() => ITEMS.map(x => ({ name: x.name, t: x.therapy, why: x.why, ctx: x.context })));
  const byName = {};
  bank.forEach(x => { (byName[x.name] = byName[x.name] || new Set()).add(x.t); });
  const split = Object.entries(byName).filter(([, s]) => s.size > 1);
  ok('S13 at least one rhythm appears with more than one right answer', split.length >= 1,
     JSON.stringify(Object.fromEntries(Object.entries(byName).map(([k, v]) => [k, [...v]]))));
  ok('S13 VT is one of them — pulseless, unstable and stable are three answers',
     (byName['Ventricular tachycardia'] || new Set()).size === 3,
     JSON.stringify([...(byName['Ventricular tachycardia'] || [])]));
  ok('S13 every item explains itself', bank.every(x => x.why && x.why.length > 60));
  ok('S13 and every item gives the context the answer turns on',
     bank.every(x => x.ctx && x.ctx.length > 20));
  const nones = bank.filter(x => x.t === 'none');
  ok('S13 "no electrical therapy" says what the patient does need instead',
     nones.every(x => x.why.length > 80), nones.filter(x => x.why.length <= 80).map(x => x.name).join(','));
  await p.context().close(); }

/* S14 — a run is remembered, and the page survives a device that stores none */
{ const p = await fresh();
  await p.evaluate(() => { best = 88; saveProgress(); });
  await p.reload(); await p.waitForTimeout(600);
  ok('S14 a best score survives a reload', await p.evaluate(() => best === 88));
  await p.context().close(); }

{ const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
  await p.goto(PAGE); await p.waitForTimeout(800);
  ok('S14 the station runs with storage blocked', await p.evaluate(() => !!RUN));
  await p.click('#kON'); await p.waitForTimeout(2300);
  ok('S14 and reaches a rhythm', await p.evaluate(() => RUN.step === 'name'));
  ok('S14 with no errors', errs.length === 0, errs.join('|'));
  await ctx.close(); }

/* S15 — ?item= pins the bank to one rhythm, which is how an instructor puts a
   particular one on the screen without working through to it */
{ const p = await fresh(PAGE + '?item=3');
  ok('S15 a deep link opens one rhythm', await p.evaluate(() => RUN.items.length === 1));
  ok('S15 and it is the one asked for', await p.evaluate(() => RUN.items[0] === ITEMS[2]));
  await p.context().close(); }

/* S16 — reachable from the field guide, and installed devices get it. It held
   the homepage's featured slot while it was the newest training; when Chart Rx
   took that slot it moved to More → Training, so it is checked there. */
{ const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  ok('S16 the field guide links it', (idx.match(/lifepak-15\.html/g) || []).length >= 1);
  ok('S16 the copy describes the station rather than the old case engine',
     /rhythm recognition and electrical therapy/i.test(idx) && !/11 CASES|3 LEVELS/.test(idx));
  const sw = await readFile(join(ROOT, 'sw.js'), 'utf8');
  ok('S16 the cache version was bumped so installed devices see it',
     Number((sw.match(/amrkc-2026-v(\d+)/) || [])[1]) > 12, (sw.match(/amrkc-2026-v\d+/) || [])[0]);
  const p = await fresh(ORIGIN + '/index.html', 1366, 768);
  const gate = p.getByRole('button', { name: /I Understand/i });
  if (await gate.count()) { await gate.first().click(); await p.waitForTimeout(250); }
  await p.locator('#nav .nb[data-tab="more"]').click();
  await p.waitForTimeout(300);
  ok('S16 the link is really in the rendered More → Training list',
     (await p.locator('#more-training + .more-list a[href="lifepak-15.html"]').count()) === 1);
  await p.context().close(); }

/* S17 — the tracings carry the findings the items ask about. The rhythm on the
   screen is the question, so each one is sampled the way the sweep samples it
   and measured, rather than eyeballed. */
{ const p = await fresh(PAGE);
  const m = await p.evaluate(() => {
    /* Sample a rhythm at 1 kHz, as deviation from baseline. */
    const trace = (rhythm, hr, secs = 6) => {
      S.patientConnected = true; S.rhythm = rhythm; S.hr = hr;
      D.leadFromPanel = null; S.lead = 'II';
      const out = [];
      for (let i = 0; i < secs * 1000; i++) out.push(sEcg(i / 1000) - 0.5);
      return out;
    };
    /* A pacing spike is not a complex: a deflection that comes and goes inside
       25 ms is the pacemaker firing, and left in it swamps every measurement
       below — it is the tallest thing on a paced strip. */
    const deSpike = v => { const o = v.slice(), th = Math.max(...v.map(Math.abs)) * 0.35;
      let i = 0;
      while (i < o.length) {
        if (Math.abs(o[i]) > th) { let j = i; while (j < o.length && Math.abs(o[j]) > th) j++;
          if (j - i < 25) for (let k = i; k < j; k++) o[k] = 0;
          i = j; } else i++;
      }
      return o; };
    /* QRS duration, in ms: the longest run of fast deflection. Measured on the
       slope rather than the amplitude because a QRS crosses the baseline on its
       way from R to S — an amplitude threshold stops at that crossing and
       reports the R wave alone, which came out the same width for a narrow SVT
       and a wide VT. Gaps up to 25 ms are bridged so the crossing does not end
       the run; the slow ST-T falls below the threshold and is left out. */
    const qrsWidth = (rhythm, hr) => {
      const v = deSpike(trace(rhythm, hr));
      const d = v.map((_, i) => i ? Math.abs(v[i] - v[i - 1]) : 0);
      const th = Math.max(...d) * 0.2;
      let best = 0, i = 0;
      while (i < d.length) {
        if (d[i] > th) { let j = i, gap = 0;
          while (j < d.length && gap < 25) { if (d[j] > th) gap = 0; else gap++; j++; }
          best = Math.max(best, j - i - gap); i = j; } else i++;
      }
      return best;
    };
    /* The longest isoelectric stretch, in ms. "No baseline between complexes"
       is about a segment you could rest a caliper on, not about the instants a
       chaotic trace happens to cross zero. */
    const flat = (rhythm, hr) => { const v = trace(rhythm, hr);
      let best = 0, n = 0;
      for (const x of v) { if (Math.abs(x) < 0.012) { n++; if (n > best) best = n; } else n = 0; }
      return best; };
    const peaks = v => { const hi = Math.max(...v.map(Math.abs)) * 0.6, r = [];
      for (let i = 1; i < v.length - 1; i++)
        if (v[i] > hi && v[i] >= v[i - 1] && v[i] > v[i + 1] && (!r.length || i - r[r.length - 1] > 200)) r.push(i);
      return r; };
    const rr = (rhythm, hr) => { const r = peaks(trace(rhythm, hr, 10)), d = [];
      for (let i = 1; i < r.length; i++) d.push(r[i] - r[i - 1]); return d; };
    return {
      qrsSlow: qrsWidth('nsr', 45), qrsFast: qrsWidth('nsr', 150),
      vt: qrsWidth('vtach', 180), svt: qrsWidth('svt', 200),
      paced: qrsWidth('paced', 72), junctional: qrsWidth('junctional', 44),
      escape: qrsWidth('hb3', 32),
      afRR: rr('afib', 88), nsrRR: rr('nsr', 75),
      flatNsr: flat('nsr', 75), flatFlutter: flat('aflutter', 100), flatVfib: flat('vfib', 0),
      // Complete heart block: the atria are on their own clock, so over 20 s the
      // P count must exceed the QRS count and not be a whole multiple of it.
      hb3P: (() => { const v = trace('hb3', 32, 20);
        let n = 0; for (let i = 1; i < v.length - 1; i++)
          if (v[i] > 0.02 && v[i] < 0.12 && v[i] >= v[i - 1] && v[i] > v[i + 1]) n++;
        return n; })(),
      hb3R: peaks(trace('hb3', 32, 20)).length,
    };
  });
  const spread = d => (Math.max(...d) - Math.min(...d)) / (d.reduce((a, b) => a + b, 0) / d.length);

  ok('S17 the QRS is the same width at 45/min as at 150 — it is not stretched to fill the R-R',
     Math.abs(m.qrsSlow - m.qrsFast) < 20, `${m.qrsSlow} vs ${m.qrsFast} ms`);
  ok('S17 a normal QRS is inside the 120 ms a learner is taught to measure against',
     m.qrsSlow < 120, `${m.qrsSlow} ms`);
  ok('S17 ventricular tachycardia is wide where SVT is narrow, at nearly the same rate',
     m.vt > m.svt * 1.4, `VT ${m.vt} vs SVT ${m.svt} ms`);
  ok('S17 a paced beat is wide too — it is a distractor on the wide-complex items',
     m.paced > m.svt * 1.4, `paced ${m.paced} vs SVT ${m.svt} ms`);
  ok('S17 so is the escape in complete heart block', m.escape > m.svt * 1.4, `${m.escape} ms`);
  ok('S17 junctional escape is narrow, which is what tells it from that block',
     m.junctional < m.escape * 0.7, `junctional ${m.junctional} vs escape ${m.escape} ms`);
  ok('S17 atrial fibrillation is irregularly irregular where sinus rhythm is regular',
     spread(m.afRR) > 0.25 && spread(m.nsrRR) < 0.05,
     `AF ${spread(m.afRR).toFixed(2)}, NSR ${spread(m.nsrRR).toFixed(2)}`);
  ok('S17 flutter leaves no isoelectric segment, where sinus rhythm has a long one',
     m.flatFlutter < 100 && m.flatNsr > 200, `flutter ${m.flatFlutter} ms, NSR ${m.flatNsr} ms`);
  ok('S17 nor does ventricular fibrillation', m.flatVfib < 100, `${m.flatVfib} ms`);
  ok('S17 in complete heart block the P waves outnumber the QRS and are not a multiple of them',
     m.hb3P > m.hb3R && m.hb3P % m.hb3R !== 0, `${m.hb3P} P to ${m.hb3R} QRS`);
  await p.context().close(); }

/* S18 — a laptop. Students open this on a Toughbook as well as a phone, and
   every other scenario here runs at 844x390 with touch emulation on, so a
   mouse and a desktop-sized viewport were being assumed rather than tested. */
{ const SIZES = [[1024, 624, 'CF-31 4:3'], [1366, 640, 'laptop'], [1920, 950, 'FZ-55'], [800, 600, 'half window']];
  for (const [w, h, label] of SIZES) {
    // No isMobile, no hasTouch: a real pointer.
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE); await p.waitForTimeout(700);
    const r = await p.evaluate(() => {
      const vw = innerWidth, vh = innerHeight;
      const ids = ['kON','kSYNC','kEnergyUp','kEnergyDn','kCHARGE','kSHOCK','kPACER','kRateUp','kRateDn','kCurUp','kCurDn','kPAUSE'];
      const bad = [];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) { bad.push(id + ':missing'); continue; }
        const b = el.getBoundingClientRect();
        if (b.bottom > vh + 0.5 || b.right > vw + 0.5 || b.top < -0.5 || b.left < -0.5) bad.push(id + ':offscreen');
        const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        if (!hit || (hit !== el && !el.contains(hit))) bad.push(id + ':covered');
      }
      return { portrait: document.body.classList.contains('portrait'), bad,
        oy: document.documentElement.scrollHeight - vh, ox: document.documentElement.scrollWidth - vw };
    });
    ok(`S18 ${label} shows the unit rather than the turn-your-phone notice`, !r.portrait);
    ok(`S18 ${label} nothing scrolls`, r.oy <= 0 && r.ox <= 0, `y=${r.oy} x=${r.ox}`);
    ok(`S18 ${label} every therapy key is on screen and clickable`, r.bad.length === 0, r.bad.join(','));
    ok(`S18 ${label} no errors`, errs.length === 0, errs.join('|'));
    await ctx.close();
  }
  /* The chassis stops at the size of the unit it is a picture of: 15.8 x 12.5
     inches, which is 1517 x 1200 CSS px at 96/in. Left uncapped it rendered at
     roughly twice that on a 2160-wide Toughbook. */
  for (const [w, h, capped] of [[844, 390, false], [1366, 640, false], [2160, 1290, true], [2560, 1400, true]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 1000, hasTouch: w < 1000 });
    const p = await ctx.newPage(); await p.goto(PAGE); await p.waitForTimeout(700);
    const d = await p.evaluate(() => { const r = document.getElementById('device').getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(innerWidth - r.right) }; });
    ok(`S18 ${w}x${h} the unit is never larger than the real one`,
       d.w <= 1518 && d.h <= 1201, `${d.w}x${d.h}`);
    if (capped) ok(`S18 ${w}x${h} and is centred once the cap bites`, Math.abs(d.l - d.r) <= 2, `left ${d.l}, right ${d.r}`);
    else ok(`S18 ${w}x${h} still fills the screen, which is what a phone needs`, d.w === w, `${d.w} of ${w}`);
    await ctx.close();
  }

  /* And a whole item played with the mouse, end to end. */
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 640 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE + '?item=1'); await p.waitForTimeout(800);
  await p.click('#kON'); await p.waitForTimeout(2300);
  const named = await p.evaluate(() => {
    const nm = RUN.items[RUN.ix].name;
    const b = [...document.querySelectorAll('#stnOpts .stnb')].find(x => x.textContent.trim() === nm);
    if (!b) return false; b.click(); return true;
  });
  await p.waitForTimeout(950);
  await p.click('#kCHARGE'); await p.waitForTimeout(6200);
  await p.click('#kSHOCK'); await p.waitForTimeout(900);
  const end = await p.evaluate(() => ({ step: RUN.step, shocks: D.shocks,
    good: document.getElementById('stnFb').classList.contains('good') }));
  ok('S18 the naming options are clickable with a mouse', named);
  ok('S18 an item plays through to a verdict on a laptop', end.step === 'done', JSON.stringify(end));
  ok('S18 the shock was delivered by mouse and graded right', end.shocks === 1 && end.good, JSON.stringify(end));
  ok('S18 no errors through the mouse playthrough', errs.length === 0, errs.join('|'));
  await ctx.close(); }

/* S19 — defects an audit of the station found with every check above still
   green. Each is asserted the way a learner would meet it. */
{ const bank = await (async () => { const q = await fresh();
    const r = await q.evaluate(() => ITEMS.map((x, i) => ({ i: i + 1, r: x.v.rhythm, hr: x.v.hr, sbp: x.v.sbp, t: x.therapy })));
    await q.context().close(); return r; })();
  const ix = f => bank.find(f).i;

  /* The summary, and getting past it. Run it again used to leave it up over
     the unit, so the second run started and could not be reached. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'nsr'));
    await powerUp(p); await nameIt(p); await deliver(p, 'none');
    await p.click('#stnNext'); await p.waitForTimeout(400);
    const sum = (await p.locator('#ovrDebrief .ovrp').textContent()).trim();
    ok('S19 a one-rhythm run says "1 rhythm"', /^1 rhythm,/.test(sum), sum);
    ok('S19 and times itself in seconds rather than "0 min"', /in \d+ s\./.test(sum), sum);
    ok('S19 and does not stand as the best run over the whole bank',
       (await p.evaluate(() => best === null)) && !/Best so far/.test(sum), sum);
    await p.click('#ovrDebrief .ovrbtn.go'); await p.waitForTimeout(400);
    const r = await p.evaluate(() => { const k = document.getElementById('kON').getBoundingClientRect();
      const n = document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2);
      return { up: !document.getElementById('ovrDebrief').hidden, on: !!(n && n.closest('#kON')),
        step: RUN && RUN.step, n: RUN && RUN.items.length }; });
    ok('S19 Run it again takes the summary down', !r.up, JSON.stringify(r));
    ok('S19 so the unit can be reached to start the new run', r.on && r.step === 'boot', JSON.stringify(r));
    ok('S19 and it runs the same set again', r.n === 1, JSON.stringify(r));
    ok('S19 no errors through a replay', p._errs.length === 0, p._errs.join('|'));
    await p.context().close(); }

  /* RESTART inside the pause after naming. The old timer landed on the new
     run, threw, and left ON unable to start it. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'svt'));
    await powerUp(p);
    await p.evaluate(() => { const nm = RUN.items[RUN.ix].name;
      [...document.querySelectorAll('#stnOpts .stnb')].find(x => x.textContent.trim() !== nm).click(); });
    await p.waitForTimeout(150);
    await p.click('#fgHdr button:has-text("RESTART")'); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => ({ step: RUN.step, ix: RUN.ix }));
    ok('S19 RESTART straight after naming leaves the new run at its start', r.step === 'boot' && r.ix === -1, JSON.stringify(r));
    await powerUp(p);
    ok('S19 and ON still starts it', await p.evaluate(() => RUN.step === 'name' && RUN.ix === 0));
    ok('S19 with no errors', p._errs.length === 0, p._errs.join('|'));
    await p.context().close(); }

  /* Learn mode. ON, SHOCK and PAUSE work on pointer events, which the click
     guard never saw, so they fired behind the card explaining them. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'vfib'));
    await p.click('#btnLearn'); await p.waitForTimeout(150);
    await tap(p, 'kON', 300);
    ok('S19 in learn mode ON reads its card instead of switching the unit on',
       (await p.evaluate(() => !D.on && RUN.step === 'boot')) && (await p.locator('#ovrCard .tckey').textContent()) === 'ON');
    await p.evaluate(() => closeCard()); await p.click('#btnLearn'); await p.waitForTimeout(150);
    await powerUp(p); await nameIt(p);
    await tap(p, 'kCHARGE', 6200);
    await p.click('#btnLearn'); await p.waitForTimeout(150);
    await tap(p, 'kSHOCK', 400);
    const r = await p.evaluate(() => ({ shocks: D.shocks, charged: D.charged, step: RUN.step }));
    ok('S19 and SHOCK on a charged unit reads its card without delivering, or being graded',
       r.shocks === 0 && r.charged && r.step === 'treat', JSON.stringify(r));
    await p.context().close(); }

  /* The keyboard. Every other key was a button that answered Enter; these
     three answered nothing. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'vfib'), 1366, 640);
    await p.focus('#kON'); await p.keyboard.press('Enter'); await p.waitForTimeout(2300);
    ok('S19 ON works from the keyboard', await p.evaluate(() => D.on && RUN.step === 'name'));
    await nameIt(p);
    await p.focus('#kCHARGE'); await p.keyboard.press('Enter'); await p.waitForTimeout(6200);
    await p.focus('#kSHOCK'); await p.keyboard.press('Space'); await p.waitForTimeout(400);
    ok('S19 so does SHOCK', await p.evaluate(() => D.shocks === 1), await p.evaluate(() => String(D.shocks)));
    ok('S19 and a keyboard shock is graded like any other', (await verdict(p)).good);
    await p.context().close(); }

  /* SYNC lands on a QRS. It used to fire on the press, so a "synchronized"
     shock went into asystole. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'asystole'));
    await powerUp(p); await nameIt(p);
    await tap(p, 'kSYNC', 200); await tap(p, 'kCHARGE', 6200); await tap(p, 'kSHOCK', 2500);
    const r = await p.evaluate(() => ({ shocks: D.shocks, charged: D.charged, step: RUN.step }));
    ok('S19 a synchronized shock is not delivered into asystole — there is no QRS to land on',
       r.shocks === 0 && r.charged && r.step === 'treat', JSON.stringify(r));
    await tap(p, 'kSYNC', 600);
    ok('S19 and coming out of SYNC does not turn the waiting press into an unsynchronized shock',
       await p.evaluate(() => D.shocks === 0 && !D.syncPending));
    await p.context().close(); }
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'svt' && x.t === 'sync'));
    await powerUp(p); await nameIt(p);
    await p.evaluate(() => { window.__qrs = []; const f = window.scanQrs;
      window.scanQrs = function (...a) { const n = f.apply(this, a); if (n && D.sync) window.__qrs.push(Date.now()); return n; }; });
    await tap(p, 'kSYNC', 200); await tap(p, 'kCHARGE', 6200); await tap(p, 'kSHOCK', 100);
    await p.waitForFunction(() => D.shocks === 1, null, { timeout: 3000 }).catch(() => {});
    const r = await p.evaluate(() => { const s = D.log.find(e => e.type === 'shock');
      const q = s ? window.__qrs.filter(t => t <= s.ms).pop() : undefined;
      return { shot: !!s, sync: !!s && /synchronized/.test(s.detail), lag: s && q !== undefined ? s.ms - q : null }; });
    ok('S19 on an unstable SVT the synchronized shock lands', r.shot && r.sync, JSON.stringify(r));
    ok('S19 on a QRS the unit sensed, within a frame or two of it', r.lag !== null && r.lag < 100, JSON.stringify(r));
    ok('S19 and is graded as cardioversion', (await verdict(p)).good);
    await p.context().close(); }

  /* Pacing PEA. It showed CAPTURE and a blood pressure on a pulseless patient,
     over a verdict saying pacing would not help. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'junctional' && !x.sbp));
    await powerUp(p); await nameIt(p); await deliver(p, 'pace');
    const r = await p.evaluate(() => ({ r: S.rhythm, sbp: S.sbp, cap: captured }));
    ok('S19 pacing PEA gives the patient no pulse and no pressure', r.r === 'junctional' && r.sbp === 0 && !r.cap, JSON.stringify(r));
    ok('S19 and is still graded, as the wrong answer', (await verdict(p)).bad);
    await p.context().close(); }

  /* After capture the patient still answers the pacer. It used to freeze at
     the verdict: paced at the old rate under spikes at the new one, paced
     through PAUSE, and paced with the pacer off. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'brady'), 1366, 640);
    const own = bank.find(x => x.r === 'brady');
    await powerUp(p); await nameIt(p); await deliver(p, 'pace');
    ok('S19 the bradycardia captures', await p.evaluate(() => captured && S.rhythm === 'paced'));
    await tap(p, 'kRateUp', 150); await tap(p, 'kRateUp', 250);
    ok('S19 after capture the paced rate follows RATE',
       await p.evaluate(() => S.hr === D.pacerRate && D.pacerRate === 80), await p.evaluate(() => S.hr + ' vs ' + D.pacerRate));
    const k = await p.locator('#kPAUSE').boundingBox();
    await p.mouse.move(k.x + k.width / 2, k.y + k.height / 2); await p.mouse.down(); await p.waitForTimeout(500);
    ok('S19 holding PAUSE shows the rhythm underneath', await p.evaluate(() => S.rhythm === 'brady' && D.pacePaused));
    await p.mouse.up(); await p.waitForTimeout(250);
    ok('S19 letting go brings the capture back', await p.evaluate(() => S.rhythm === 'paced' && S.hr === 80));
    await tap(p, 'kPACER', 250);
    ok('S19 and switching the pacer off loses it', await p.evaluate(s => S.rhythm === 'brady' && S.sbp === s, own.sbp));
    ok('S19 no errors through the pacing checks', p._errs.length === 0, p._errs.join('|'));
    await p.context().close(); }

  /* A pacer set up while the rhythm was still being named. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'hb3'));
    await powerUp(p);
    await tap(p, 'kPACER', 200); for (let i = 0; i < 7; i++) await tap(p, 'kCurUp', 60);
    await nameIt(p); await p.waitForTimeout(300);
    ok('S19 pacing set up while naming is answered on reaching the therapy step',
       (await p.evaluate(() => captured && RUN.step === 'done')) && (await verdict(p)).good);
    await p.context().close(); }

  /* Sound off is the whole page. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'vfib'));
    await p.evaluate(() => { window.__osc = 0; const o = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () { window.__osc++; return o.call(this); }; });
    await tap(p, 'btnSound', 200);
    await powerUp(p); await nameIt(p);
    const before = await p.evaluate(() => window.__osc);
    await tap(p, 'kCHARGE', 6200); await tap(p, 'kSHOCK', 400);
    const after = await p.evaluate(() => window.__osc);
    ok('S19 Sound off silences the unit too — no charge, ready or shock tone', after === before, `${after - before} tones`);
    await p.context().close(); }

  /* F is fullscreen; Ctrl+F and Cmd+F are the browser's find. */
  { const p = await fresh();
    await p.evaluate(() => { window.__fs = 0; window.toggleFullscreen = () => window.__fs++; });
    await p.keyboard.press('Control+f'); await p.keyboard.press('Meta+f');
    const a = await p.evaluate(() => window.__fs);
    await p.keyboard.press('f');
    const b = await p.evaluate(() => window.__fs);
    ok('S19 Ctrl+F is the browser\'s find, not fullscreen', a === 0 && b === 1, `${a}, ${b}`);
    await p.context().close(); }

  /* The rate on the screen is the rate on the trace: flutter at 300/min with
     2:1 conduction is 150, which is what the trace draws. */
  ok('S19 the flutter item reads the rate its 2:1 trace draws', bank.find(x => x.r === 'aflutter').hr === 150);
}

/* S20 — THE TRACINGS AGAINST THE REFERENCES. S17 checks that each rhythm
   carries its finding; this checks the numbers a clinician would measure off
   it — onset to J point and onset to T end, by caliper threshold rather than
   by slope — against the published figures, and that the screen shows enough
   of it. References: 2009 AHA/ACCF/HRS ECG standardisation (QRS abnormal over
   110 ms in adults; reference mean 95); Fridericia QT = QTc x RR^(1/3); the
   LIFEPAK 15 data sheet (5 s of ECG at 25 mm/s, 0.5-40 Hz monitor band); AF
   f-waves 350-600/min; a shortest R-R of 250 ms or less in AF being the
   marker of an accessory pathway. */
{ const p = await fresh(PAGE, 1366, 640);
  const m = await p.evaluate(() => {
    const R = sL(L.qrst, 0.16) - 0.5;
    const series = (f, len) => { const a = []; for (let ms = 0; ms <= len; ms++) a.push(f(ms / 1000)); return a; };
    /* Onset: first deflection past the threshold. J: after the S nadir, back
       within it. T end: last sample past it. Both thresholds are reported,
       2% and 5% of the R, because that is the spread between two careful
       readers; the mean is what is held to the reference. */
    const narrow = (rr, thr) => { const a = series(u => qrsTDev(u, rr), 900), th = thr * R;
      const on = a.findIndex(x => Math.abs(x) > th); let rp = 0; a.forEach((x, i) => { if (x > a[rp]) rp = i; });
      let sn = rp; for (let i = rp; i < rp + 80; i++) if (a[i] < a[sn]) sn = i; let j = sn; while (a[j] < -th) j++;
      let te = a.length - 1; while (te > 0 && Math.abs(a[te]) <= th) te--;
      let tp = j; for (let i = j; i < a.length; i++) if (a[i] > a[tp]) tp = i;
      return { qrs: j - on, qt: te - on, t: a[tp] / R }; };
    const wide = (rr, q, thr) => { const a = series(u => vDev(u, rr, q), 900), th = thr * R;
      const on = a.findIndex(x => Math.abs(x) > th); let rp = 0; a.forEach((x, i) => { if (x > a[rp]) rp = i; });
      let st = rp, md = 0; for (let i = rp; i < a.length - 1; i++) { const d = a[i] - a[i + 1]; if (d > md) { md = d; st = i; } }
      let e = st; while (e < a.length - 1 && (a[e] - a[e + 1]) > 0.25 * md) e++;
      return e - on; };
    const both = (f, ...a) => (f(...a, 0.02) + f(...a, 0.05)) / 2;
    const narrowAt = [36, 44, 78, 124, 150, 164, 186, 212].map(hr => { const rr = 60 / hr;
      return { hr, qrs: both((r, t) => narrow(r, t).qrs, rr), qt: both((r, t) => narrow(r, t).qt, rr),
               fri: 400 * Math.cbrt(rr), t: narrow(rr, 0.02).t }; });
    const wideAt = [188, 168, 146, 72, 32].map(hr => ({ hr, qrs: both((r, q, t) => wide(r, q, t), 60 / hr, undefined) }));
    const bbb = both((r, q, t) => wide(r, q, t), 60 / 42, BBB_QRS_SEC);
    const trace = (rh, hr, secs) => { Object.assign(S, { rhythm: rh, hr, patientConnected: true, lead: 'II', pvcOn: false, pacOn: false });
      D.leadFromPanel = null; const a = []; for (let i = 0; i < secs * 1000; i++) a.push(sEcg(i / 1000) - 0.5); return a; };
    const rrOf = a => { const pk = []; for (let i = 1; i < a.length - 1; i++)
      if (a[i] > 0.5 * R && a[i] >= a[i - 1] && a[i] > a[i + 1] && (!pk.length || i - pk[pk.length - 1] > 200)) pk.push(i);
      return pk.slice(1).map((x, i) => x - pk[i]); };
    const af = rrOf(trace('afib_rvr', 164, 600)), afMean = af.reduce((s, x) => s + x, 0) / af.length;
    const afCv = Math.sqrt(af.reduce((s, x) => s + (x - afMean) ** 2, 0) / af.length) / afMean;
    /* A step: a jump between two flat neighbourhoods, which no QRS slope is. */
    const afT = trace('afib_rvr', 164, 60); let step = 0;
    for (let i = 3; i < afT.length - 3; i++) { const d = Math.abs(afT[i] - afT[i - 1]);
      if (Math.abs(afT[i - 1] - afT[i - 3]) < 0.004 && Math.abs(afT[i + 3] - afT[i]) < 0.004 && d > step) step = d; }
    /* f-wave frequency: count the baseline's zero crossings where no complex is running. */
    let fx = 0, span = 0; { const a = trace('afib', 60, 30), d = rrOf(a); void d;
      for (let i = 1; i < a.length; i++) { const tt = i / 1000; const T0 = afTable(1, 0.24), C = T0.cum;
        let lo = 0, hi = AF_N; while (hi - lo > 1) { const mm = (lo + hi) >> 1; if (C[mm] <= tt) lo = mm; else hi = mm; }
        const u = tt - C[lo]; if (u > 0.6 && C[lo + 1] - tt > 0.02) { span++; if ((a[i] > 0) !== (a[i - 1] > 0)) fx++; } } }
    let afFlat = 0, n = 0; for (const x of trace('afib', 88, 20)) { if (Math.abs(x) < 0.012) { n++; afFlat = Math.max(afFlat, n); } else n = 0; }
    const rates = ITEMS.filter(it => !['vfib', 'asystole'].includes(it.v.rhythm)).map(it => {
      const d = rrOf(trace(it.v.rhythm, it.v.hr, 40)); return { r: it.v.rhythm, hr: it.v.hr, drawn: 60000 / (d.reduce((s, x) => s + x, 0) / d.length) }; });
    let nz = 0; for (let i = 0; i < 20000; i++) nz = Math.max(nz, Math.abs(monitorNoise(i / 1000)));
    return { narrowAt, wideAt, bbb, afMin: Math.min(...af), afCv, step: step / R, fHz: fx / 2 / (span / 1000), afFlat, rates,
             noiseMv: nz * 2, asysExact: trace('asystole', 0, 2).every(x => x === 0) };
  });
  const bad = (rows, f) => rows.filter(r => !f(r)).map(r => JSON.stringify(r)).join(' ');
  ok('S20 a narrow QRS measures 80-110 ms onset to J, at every rate in the bank',
     m.narrowAt.every(r => r.qrs >= 80 && r.qrs <= 110), bad(m.narrowAt, r => r.qrs >= 80 && r.qrs <= 110));
  ok('S20 the QT follows the rate: within 25 ms of Fridericia at a QTc of 400, from 36/min to 212/min',
     m.narrowAt.every(r => Math.abs(r.qt - r.fri) <= 25), bad(m.narrowAt, r => Math.abs(r.qt - r.fri) <= 25));
  ok('S20 the T wave is a fifth of the R or so, not flat', m.narrowAt.every(r => r.t >= 0.15 && r.t <= 0.35),
     m.narrowAt[0].t.toFixed(2));
  ok('S20 every ventricular complex — VT, paced, escape — is 150 ms or wider at every rate',
     m.wideAt.every(r => r.qrs >= 150), bad(m.wideAt, r => r.qrs >= 150));
  { const w = Object.fromEntries(m.wideAt.map(r => [r.hr, r.qrs]));
    ok('S20 and VT does not narrow as it speeds up — 188/min within 15 ms of 146/min', Math.abs(w[188] - w[146]) <= 15, `${w[188]} vs ${w[146]}`); }
  ok('S20 Mobitz II is conducted with a bundle branch block, 120 ms or more', m.bbb >= 120, String(m.bbb));
  ok('S20 the AF response never conducts faster than an AV node can — shortest R-R over 270 ms in ten minutes',
     m.afMin > 270, `${m.afMin} ms`);
  ok('S20 and is still irregularly irregular (R-R CV 0.15-0.30)', m.afCv >= 0.15 && m.afCv <= 0.30, m.afCv.toFixed(3));
  ok('S20 an early AF beat does not cut the last T wave off — no step in the line', m.step < 0.02, m.step.toFixed(3));
  ok('S20 the AF f-waves run at 350-600/min', m.fHz * 60 >= 350 && m.fHz * 60 <= 600, Math.round(m.fHz * 60) + '/min');
  ok('S20 and leave no isoelectric stretch', m.afFlat < 100, `${m.afFlat} ms`);
  ok('S20 every rhythm is drawn at the rate the screen shows',
     m.rates.every(r => Math.abs(r.drawn - r.hr) <= 1), bad(m.rates, r => Math.abs(r.drawn - r.hr) <= 1));
  ok('S20 the monitor\'s noise floor stays under 0.05 mV', m.noiseMv < 0.05, m.noiseMv.toFixed(3));
  ok('S20 and is the unit\'s, not the patient\'s — asystole is still exactly zero in sEcg', m.asysExact);
  await p.context().close(); }

/* The screen: five seconds, as the unit shows, and what is drawn survives the
   slower sweep. Sweep and grid are read off the page; the heights are read off
   the canvas itself. */
for (const [w, h, label, want] of [[667, 375, 'iPhone SE', 'floor'], [844, 390, 'iPhone 14', 5], [800, 360, 'small Android', 5],
                                   [915, 412, 'Pixel 7', 5], [1366, 640, 'laptop', 5], [1920, 950, 'FZ-55', 5]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 1000, hasTouch: w < 1000 });
  const p = await ctx.newPage(); await p.goto(PAGE + '?item=15'); await p.waitForTimeout(500);
  await p.click('#kON'); await p.waitForTimeout(2300);
  const g = await p.evaluate(() => ({ W: cSizes.cEcg.W, spx: ecgSpx() }));
  const secs = g.W / g.spx;
  if (want === 5) ok(`S20 ${label} shows five seconds of ECG, as the unit does`, Math.abs(secs - 5) < 0.05, secs.toFixed(2) + ' s');
  else ok(`S20 ${label} keeps complexes readable (60 px/s or more) and still shows over three seconds`,
          g.spx >= 60 && secs > 3, `${g.spx.toFixed(0)} px/s, ${secs.toFixed(2)} s`);
  await ctx.close();
}
/* Peak-preserving: at a phone's sweep one sample per column put the R wave a
   different height every beat and could drop a 12 ms pacing spike entirely. */
{ const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); await p.goto(PAGE + '?item=15'); await p.waitForTimeout(500);
  await p.click('#kON'); await p.waitForTimeout(2300);
  await p.evaluate(() => { const nm = RUN.items[RUN.ix].name;
    [...document.querySelectorAll('#stnOpts .stnb')].find(x => x.textContent.trim() === nm).click(); });
  await p.waitForTimeout(6500);
  const tops = await p.evaluate(() => {
    const c = document.getElementById('cEcg'), k = cSizes.cEcg.k, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const top = []; for (let x = 0; x < c.width; x++) { let y = 0;
      for (; y < c.height; y++) { const i = (y * c.width + x) * 4; if (d[i + 1] > 200 && d[i] < 120) break; } top.push(y / k); }
    const pk = []; for (let x = 3; x < top.length - 3; x++)
      if (Math.abs(x - pxPos.cEcg * k) > 30 && top[x] < c.height / k * 0.4 && top[x] <= Math.min(...top.slice(x - 3, x + 4)) && (!pk.length || x - pk[pk.length - 1] > 20)) pk.push(x);
    return pk.map(x => top[x]); });
  const spread = tops.length ? Math.max(...tops) - Math.min(...tops) : 99;
  ok('S20 every R wave on a phone is drawn to the same height', tops.length >= 5 && spread <= 2, `${tops.length} peaks, spread ${spread.toFixed(1)} px`);
  await ctx.close(); }

/* S21 — four smaller defects left after the audit. */
{ const bank = await (async () => { const q = await fresh();
    const r = await q.evaluate(() => ITEMS.map((x, i) => ({ i: i + 1, r: x.v.rhythm, hr: x.v.hr, t: x.therapy })));
    await q.context().close(); return r; })();
  const ix = f => bank.find(f).i;
  const toastOf = p => p.evaluate(() => { const t = document.getElementById('fgToast');
    return { on: t.classList.contains('show'), cls: t.className, txt: t.textContent }; });
  const name = async p => { await p.evaluate(() => { const nm = RUN.items[RUN.ix].name;
    [...document.querySelectorAll('#stnOpts .stnb')].find(x => x.textContent.trim() === nm).click(); }); };

  /* SYNC armed mid-charge throws the charge away, as it already did once charged. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'svt' && x.t === 'sync'));
    await powerUp(p); await nameIt(p);
    await tap(p, 'kCHARGE', 2000); await tap(p, 'kSYNC', 4500);
    const r = await p.evaluate(() => ({ charged: D.charged, charging: D.charging, sync: D.sync,
      why: D.log.filter(e => e.type === 'disarm').map(e => e.detail) }));
    ok('S21 arming SYNC halfway through a charge discards it, as it does once charged',
       !r.charged && !r.charging && r.sync && r.why.includes('sync changed'), JSON.stringify(r));
    await p.context().close(); }

  /* A shock before the rhythm is named is not an answer, and is said not to be. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'vfib'));
    await powerUp(p);
    await tap(p, 'kCHARGE', 6200); await tap(p, 'kSHOCK', 300);
    const t = await toastOf(p);
    ok('S21 a shock before naming is not taken as the answer', await p.evaluate(() => RUN.step === 'name' && D.shocks === 1));
    ok('S21 and the station says so rather than saying nothing', t.on && /not counted/.test(t.txt) && /bad/.test(t.cls), t.txt);
    await nameIt(p); await deliver(p, 'defib');
    ok('S21 and the item can still be answered properly after it', (await verdict(p)).good);
    await p.context().close(); }
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'vfib'));
    await powerUp(p); await tap(p, 'kCHARGE', 6200);
    await name(p); await p.waitForTimeout(150); await tap(p, 'kSHOCK', 1500);
    ok('S21 a shock in the pause after naming is this item\'s therapy, and is graded',
       await p.evaluate(() => RUN.step === 'done' && RUN.asked === 2) && (await verdict(p)).good);
    await p.context().close(); }

  /* Pacing below the patient's own rate does not capture. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'nsr'));
    await powerUp(p); await nameIt(p); await deliver(p, 'pace');
    const r = await p.evaluate(() => ({ r: S.rhythm, hr: S.hr, cap: captured, rate: D.pacerRate }));
    ok('S21 pacing a sinus rhythm at 60 does not pull its rate down from 78', r.r === 'nsr' && r.hr === 78 && !r.cap, JSON.stringify(r));
    ok('S21 and is still graded, as the wrong answer', (await verdict(p)).bad);
    await p.context().close(); }
  { const own = bank.find(x => x.r === 'hb2');
    const p = await fresh(PAGE + '?item=' + own.i);
    await powerUp(p); await nameIt(p);
    await tap(p, 'kPACER', 200); await tap(p, 'kRateDn', 150); await tap(p, 'kRateDn', 150);
    for (let i = 0; i < 8; i++) await tap(p, 'kCurUp', 60);
    await p.waitForTimeout(300);
    const below = await p.evaluate(() => ({ rate: D.pacerRate, cap: captured, step: RUN.step }));
    ok(`S21 Mobitz II at ${own.hr}/min paced at ${below.rate} does not capture, and is not yet an answer`,
       below.rate <= own.hr && !below.cap && below.step === 'treat', JSON.stringify(below));
    await tap(p, 'kRateUp', 300);
    ok('S21 set above the patient\'s own rate it captures, and that is the answer',
       (await p.evaluate(() => captured && S.hr === D.pacerRate && RUN.step === 'done')) && (await verdict(p)).good);
    await tap(p, 'kRateDn', 300);
    ok('S21 and turned back down to it, capture is lost', await p.evaluate(h => !captured && S.rhythm === 'hb2' && S.hr === h, own.hr));
    await p.context().close(); }

  /* SYNC with nothing to land on says why it is not firing. */
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'asystole'));
    await powerUp(p); await nameIt(p);
    await tap(p, 'kSYNC', 200); await tap(p, 'kCHARGE', 6200); await tap(p, 'kSHOCK', 800);
    const early = await toastOf(p);
    await p.waitForTimeout(1700);
    const t = await toastOf(p);
    const place = await p.evaluate(() => ({ toast: document.getElementById('fgToast').getBoundingClientRect().bottom,
      screen: document.getElementById('screenWrap').getBoundingClientRect().top }));
    ok('S21 SYNC waiting on asystole is not cued at once — a QRS would have come by now', !early.on, early.txt);
    ok('S21 but after two seconds the station says the unit is waiting for a QRS', t.on && /waiting for a QRS/.test(t.txt), t.txt);
    ok('S21 without naming the rhythm', !/asystole/i.test(t.txt));
    ok('S21 and the cue sits above the screen, not across the rhythm', place.toast <= place.screen, JSON.stringify(place));
    await p.waitForTimeout(4600);
    await tap(p, 'kSHOCK', 300);
    ok('S21 a second press says it again', (await toastOf(p)).on);
    ok('S21 and nothing was delivered', await p.evaluate(() => D.shocks === 0 && D.charged));
    await p.context().close(); }
  { const p = await fresh(PAGE + '?item=' + ix(x => x.r === 'svt' && x.t === 'sync'));
    await powerUp(p); await nameIt(p);
    await tap(p, 'kSYNC', 200); await tap(p, 'kCHARGE', 6200); await tap(p, 'kSHOCK', 2600);
    ok('S21 on a rhythm with a QRS the shock goes and no cue is shown',
       (await p.evaluate(() => D.shocks === 1)) && !/waiting for a QRS/.test((await toastOf(p)).txt));
    await p.context().close(); }
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fails.length) { console.log('\nFailures:'); fails.forEach(f => console.log(' - ' + f)); }
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
