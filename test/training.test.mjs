/*
 * Training pages: tap targets — page test
 * ----------------------------------------
 *   TR1. Every training page is tapped through on a 390 px touch phone, and
 *        every control seen on the way is at least 44 x 44 px (Apple's minimum,
 *        WCAG 2.5.5). That is every standalone page: quizzes, flashcards,
 *        academies, practice tools, simulators, forms and reading pages. Not
 *        the On shift pages (usability.test.mjs S1 covers them) and not the two
 *        educator desk tools, the Kansas Class Builder and the Educator
 *        Dashboard, which are used at a computer. A control counts by its box,
 *        or by where a tap lands when a pseudo-element or its label makes the
 *        target bigger than the box. Links inside a sentence are exempt, as
 *        WCAG 2.5.8 allows. Before: quiz Quit buttons were 26 px tall, quiz
 *        chips 30, the ACLS deck buttons 32 and its Got it / Review counters
 *        were <div>s, the Alaris keys 30, the academies' "Reset my progress"
 *        16, the VTA nav pills 31, the exit survey's radios 16 x 16 on 40 px
 *        rows, and the Ventilator Simulator's LEVELS 22 and its in-card
 *        "‹ Level Select" 16.
 *   TR2. Nothing on those pages scrolls sideways at 390 px, at any step.
 *   TR3. At 320 px each page loads with every control at least 44 x 44 and
 *        nothing scrolling sideways (the Facilitator Guide ran 67 px off the
 *        side: long tags would not wrap).
 *   TR4. The AEMT series split game puts a gap between every two letters, so a
 *        gap cannot be 44 px wide without spreading the word apart: it is the
 *        one exception. Each gap is 44 px tall and its tap zone reaches over
 *        half of each neighbouring letter (it was the 9–14 px gap alone), so a
 *        tap anywhere on the word lands on the nearest gap.
 *   TR5. The Ventilator Simulator's header keeps Back, LEVELS, sound and the
 *        EDU ONLY badge on a 320 px screen at 44 px, and a level's card has no
 *        second "‹ Level Select" (the header's LEVELS does that) so its first
 *        button stays on the first screen; an academy mission keeps its
 *        "‹ Back to Academy" at 44 px.
 *
 * The tap-through is the same every run: Math.random is seeded, and each step
 * taps the control tapped least so far, never a link away or a reset, delete,
 * print or send.
 *
 * Run:  cd test && npm install && node training.test.mjs
 */
import http from 'http';
import fs from 'fs';
import { readFile } from 'fs/promises';
import { extname, join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.json':'application/json',
  '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.ico':'image/x-icon', '.pdf':'application/pdf',
  '.css':'text/css', '.svg':'image/svg+xml', '.ttf':'font/ttf', '.woff2':'font/woff2', '.mp3':'audio/mpeg' };
const srv = http.createServer(async (q, r) => {
  try { const u = decodeURIComponent(q.url.split('?')[0]); const d = await readFile(join(ROOT, u === '/' ? 'index.html' : u));
    r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end('not found'); }
});
await new Promise(r => srv.listen(0, r));
const ORIGIN = `http://localhost:${srv.address().port}`;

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

// The pages
const ON_SHIFT = ['ift-call-guide.html', 'imagetrend-job-aid.html', 'narcotics-logging.html', 'protocols.html'];  // usability S1
const EDUCATOR = ['kansas-class-builder.html', 'educator-dashboard.html'];   // desk tools, used at a computer
const NOT_PAGES = ['index.html', 'offline.html'];                            // the app shell, the offline fallback
const PAGES = fs.readdirSync(ROOT).filter(f => f.endsWith('.html') && ![...ON_SHIFT, ...EDUCATOR, ...NOT_PAGES].includes(f))
  .concat(fs.readdirSync(join(ROOT, 'vta')).filter(f => f.endsWith('.html')).map(f => 'vta/' + f))
  .concat(['vent-ltv1200.html?scenario=agitation'])     // an academy mission, which the level chooser never opens
  .sort();

// The same tap-through every run, and nothing that leaves the page
const INIT = `(() => {
  let a = 0x2F6B1D;
  Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  window.print = () => {}; window.open = () => null;
})();`;

async function newPage(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  page.on('dialog', d => d.dismiss().catch(() => {}));
  return page;
}

// Every visible control under 44 x 44, by its box and then by where a tap lands
const SMALL = () => {
  const sel = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=radio], [role=checkbox], [tabindex="0"], [onclick]';
  const out = [], done = new Set();
  const lands = (t, x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === t || t.contains(h)); };
  document.querySelectorAll(sel).forEach(el => {
    // A radio or checkbox is tapped by its label
    const t = (el.type === 'radio' || el.type === 'checkbox') && el.closest('label') ? el.closest('label') : el;
    if (done.has(t)) return; done.add(t);
    const r = t.getBoundingClientRect(), s = getComputedStyle(t);
    if (!r.width || !r.height || s.visibility === 'hidden' || t.closest('#amr-gate')) return;
    // A link inside a sentence (WCAG 2.5.8's inline exception)
    if (t.tagName === 'A' && s.display.startsWith('inline') && t.parentElement &&
        [...t.parentElement.childNodes].some(n => n.nodeType === 3 && /[a-z]{3}/i.test(n.textContent))) return;
    if (t.classList.contains('tc-gap')) return;       // TR4
    if (r.width >= 43.5 && r.height >= 43.5) return;
    // Where a tap lands: a pseudo-element can reach past the box
    t.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const b = t.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    if (lands(t, cx, cy)) {
      let l = cx, rt = cx, tp = cy, bt = cy;
      while (l > cx - 50 && lands(t, l - 1, cy)) l--;
      while (rt < cx + 50 && lands(t, rt + 1, cy)) rt++;
      while (tp > cy - 50 && lands(t, cx, tp - 1)) tp--;
      while (bt < cy + 50 && lands(t, cx, bt + 1)) bt++;
      if (rt - l + 1 >= 43.5 && bt - tp + 1 >= 43.5) return;
    }
    const cls = typeof t.className === 'string' ? t.className.trim().split(/\s+/)[0] : '';
    const name = (t.getAttribute('aria-label') || t.innerText || t.value || t.placeholder || t.title || '').trim().replace(/\s+/g, ' ').slice(0, 24);
    out.push(`${t.tagName.toLowerCase()}${cls ? '.' + cls : ''} "${name}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  });
  return out;
};
const sideways = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => 0);

// What to tap next: anything that stays on the page (a #link included: EKG Reading moves between screens by hash)
const TAP_SEL = 'button, a[href^="#"], [role=button], [role=tab], [role=radio], [onclick], label, summary, .option, .opt, .choice, [data-answer], [data-opt], [data-idx], [data-i]';
const CANDS = (sel) => {
  const out = [];
  document.querySelectorAll(sel).forEach((el, i) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (!r.width || !r.height || s.visibility === 'hidden' || s.pointerEvents === 'none' || el.disabled || el.closest('#amr-gate, a[href]:not([href^="#"])')) return;
    const txt = (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    if (/reset|delete|clear all|sign out|log out|erase|print|download|share|email|send|submit to|copy|back to academy/i.test(txt)) return;
    out.push({ i, sig: el.tagName + '.' + (typeof el.className === 'string' ? el.className.split(' ')[0] : '') + ':' + txt });
  });
  return out;
};

const STEPS = 40;
async function tapThrough(f) {
  const p = await newPage(390, 844), url = ORIGIN + '/' + f, home = url.split('?')[0];
  const small = new Map(); let side = 0, steps = 0;
  const record = async () => {
    (await p.evaluate(SMALL).catch(() => [])).forEach(s => small.set(s.replace(/ \d+x\d+$/, ''), s));
    side = Math.max(side, await sideways(p));
  };
  await p.goto(url).catch(() => {}); await p.waitForTimeout(1500);
  await record();
  const tapped = new Map(); let stuck = false;
  for (; steps < STEPS; steps++) {
    if (!p.url().startsWith(home)) { await p.goto(url).catch(() => {}); await p.waitForTimeout(800); }
    const c = await p.evaluate(CANDS, TAP_SEL).catch(() => []);
    c.sort((a, z) => (tapped.get(a.sig) || 0) - (tapped.get(z.sig) || 0) || a.i - z.i);
    const pick = c[0];
    // Nothing to tap (a drill waiting for a typed answer): start the page again and tap what is left
    if (!pick) { if (stuck) break; stuck = true; await p.goto(url).catch(() => {}); await p.waitForTimeout(800); continue; }
    stuck = false;
    tapped.set(pick.sig, (tapped.get(pick.sig) || 0) + 1);
    await p.evaluate(([sel, i]) => { const el = document.querySelectorAll(sel)[i];
      if (el) { el.scrollIntoView({ block: 'center', behavior: 'instant' }); el.click(); } }, [TAP_SEL, pick.i]).catch(() => {});
    await p.waitForTimeout(200);
    await record();
  }
  await p.context().close();
  return { f, small: [...small.values()], side, steps };
}

async function atNarrow(f) {
  const p = await newPage(320, 568);
  await p.goto(ORIGIN + '/' + f).catch(() => {}); await p.waitForTimeout(1200);
  const small = await p.evaluate(SMALL).catch(e => ['(scan failed: ' + e.message + ')']);
  await p.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
  const side = await sideways(p);
  await p.context().close();
  return { f, small, side };
}

// A few pages at a time
async function each(list, fn, n = 4) {
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (next < list.length) { const i = next++; out[i] = await fn(list[i]); } }));
  return out;
}

console.log(`\nTR0 the pages (${PAGES.length})`);
ok('TR0 the tap-through covers the training pages', PAGES.length >= 30 &&
  ['quiz.html', 'acls-2025-flashcards.html', 'airway-academy.html', 'vta/academy.html', 'vent-ltv1200.html', 'alaris-pump.html',
   'immunization-forms.html', 'orientation-exit-survey.html', 'aemt-series.html', 'vta/Facilitator_Guide.html'].every(f => PAGES.includes(f)),
  PAGES.join(' '));

console.log('\nTR1–TR2 tapped through at 390 px');
for (const r of await each(PAGES, tapThrough)) {
  ok(`TR1 ${r.f}: every control is at least 44 x 44 (${r.steps} taps)`, r.small.length === 0, r.small.slice(0, 6).join(' | '));
  ok(`TR2 ${r.f}: nothing scrolls sideways at 390 px`, r.side <= 0, r.side + ' px');
}

console.log('\nTR3 at 320 px');
for (const r of await each(PAGES, atNarrow)) {
  ok(`TR3 ${r.f}: every control is at least 44 x 44 at 320 px`, r.small.length === 0, r.small.slice(0, 6).join(' | '));
  ok(`TR3 ${r.f}: nothing scrolls sideways at 320 px`, r.side <= 0, r.side + ' px');
}

console.log('\nTR4 the AEMT series split game');
{ const p = await newPage(390, 844);
  await p.goto(ORIGIN + '/aemt-series.html');
  await p.waitForFunction(() => window.__AEMT_READY || window.__AEMT_ERROR, { timeout: 20000 });
  for (const id of ['trm-bradycardia', 'trm-pneumothorax', 'trm-hypoglycemia']) {
    const r = await p.evaluate((id) => {
      const card = window.AEMT.termById(id); if (!card) return null;
      document.querySelectorAll('.tr4').forEach(x => x.remove());
      const host = document.createElement('div'); host.className = 'tr4';
      host.style.cssText = 'position:fixed;top:100px;left:0;right:0;z-index:9999;background:#fff;padding:0 16px';
      document.body.appendChild(host); host.appendChild(window.AEMT.makeTermRenderer(card, 'decompose').el);
      const word = host.querySelector('.tc-word'), gaps = [...word.querySelectorAll('.tc-gap')], ls = word.querySelectorAll('.tc-l');
      const g0 = gaps[0].getBoundingClientRect(), y = g0.top + g0.height / 2;
      const a = ls[0].getBoundingClientRect(), z = ls[ls.length - 1].getBoundingClientRect();
      const zone = gaps.map(() => 0); let dead = 0;
      // From the middle of the first letter to the middle of the last, every point lands on some gap
      for (let x = Math.ceil(a.left + a.width / 2); x <= z.left + z.width / 2; x++) {
        const h = document.elementFromPoint(x, y), g = h && h.closest('.tc-gap');
        if (g) zone[gaps.indexOf(g)]++; else dead++;
      }
      return { n: gaps.length, minH: Math.min(...gaps.map(g => g.getBoundingClientRect().height)),
               box: Math.round(g0.width), minZone: Math.min(...zone), dead };
    }, id);
    ok(`TR4 ${id}: every gap is at least 44 px tall`, r && r.minH >= 43.5, JSON.stringify(r));
    ok(`TR4 ${id}: every gap's tap zone reaches past its ${r && r.box} px box to at least 16 px`, r && r.minZone >= 16, JSON.stringify(r));
    ok(`TR4 ${id}: a tap anywhere on the word lands on a gap (2 px of slack)`, r && r.dead <= 2, JSON.stringify(r));
  }
  await p.context().close(); }

console.log('\nTR5 the Ventilator Simulator');
{ const p = await newPage(320, 568);
  await p.goto(ORIGIN + '/vent-ltv1200.html'); await p.waitForFunction(() => typeof startLevel === 'function');
  const h = await p.evaluate(() => Object.fromEntries(['.hdr .back-btn', '.hdr-levels', '#mute-btn', '.hdr .sim-badge'].map(s => {
    const e = document.querySelector(s), r = e && e.getBoundingClientRect();
    return [s, r ? [Math.round(r.left), Math.round(r.right), Math.round(r.width), Math.round(r.height)] : null]; })));
  const badge = h['.hdr .sim-badge'];
  ok('TR5 at 320 px the EDU ONLY badge is on screen', !!badge && badge[0] >= 0 && badge[1] <= 320, JSON.stringify(h));
  ok('TR5 …with Back, LEVELS and sound each at least 44 x 44', ['.hdr .back-btn', '.hdr-levels', '#mute-btn'].every(s => h[s] && h[s][2] >= 44 && h[s][3] >= 44), JSON.stringify(h));
  const card = await p.evaluate(() => { deviceState = 'run'; applyStandbyVisual(); startLevel(2); scenarioIdx = 0; loadScenario(SCENARIO_LEVELS[2][0]);
    document.getElementById('intro-overlay').classList.remove('open'); renderMissionCard();
    return { back: !!document.querySelector('#mission-bar .scen-back-btn'), levels: document.querySelector('.hdr-levels')?.getAttribute('onclick') || '' }; });
  ok('TR5 a level\'s card has no second Level Select: the header\'s LEVELS opens the chooser', !card.back && /openLevelSelect/.test(card.levels), JSON.stringify(card));
  await p.goto(ORIGIN + '/vent-ltv1200.html?scenario=agitation'); await p.waitForFunction(() => typeof startLevel === 'function'); await p.waitForTimeout(300);
  const ac = await p.evaluate(() => { document.getElementById('intro-overlay').classList.remove('open'); renderMissionCard();
    const b = document.querySelector('#mission-bar .scen-back-btn'); const r = b && b.getBoundingClientRect();
    return b && { text: b.textContent, w: Math.round(r.width), h: Math.round(r.height), go: b.getAttribute('onclick') }; });
  ok('TR5 an academy mission keeps "‹ Back to Academy", at least 44 px tall, back to the academy',
    ac && /Back to Academy/.test(ac.text) && ac.h >= 44 && ac.w >= 44 && /vta\/academy\.html/.test(ac.go), JSON.stringify(ac));
  await p.context().close(); }

await browser.close(); srv.close();
console.log(`\n==== ${pass} passed, ${fail} failed ====`);
if (fail) { console.log('FAILURES:'); fails.forEach(f => console.log(' - ' + f)); process.exit(1); }
