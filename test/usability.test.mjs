/*
 * Tap targets, On shift pages, back links and PCS badges — page test
 * --------------------------------------------------------------------
 *   T1. Tap targets. The guide is used with gloves on, in a moving rig. The
 *       dose calculator's age buttons were 29 px tall, the vent's Male/Female
 *       32, More's section chips 32, the signature Clear button 24, and the
 *       header's DMO shortcut 39 px wide. Every control in the app shell is
 *       now at least 44 x 44 px (Apple's minimum, and WCAG 2.5.5), on a
 *       390 px phone and on a 320 px one, and no screen scrolls sideways.
 *       Links inside a sentence are exempt, as WCAG 2.5.8 allows.
 *   T2. The ventilator's sub-tabs were <div>s: too small, and out of reach of
 *       a keyboard or a screen reader. They are buttons that say which is on.
 *   T3. The Protocols tab, every section open, and the ventilator under it
 *       pass axe-core.
 *   S1. On shift pages. The IFT Call Guide, ImageTrend Job Aid and Narcotics
 *       Logging are opened on a call. Their search boxes were 42 px, the
 *       clear-search X 21 x 28, the tab pills 31 px tall and the ImageTrend
 *       questions 41 px. Every control on them, in every state, is now at
 *       least 44 x 44, at 390 px and 320 px.
 *   S2. Their call, topic and question headers were <div>s a keyboard could
 *       not reach and a screen reader did not announce as controls. They are
 *       buttons that say whether they are open, and ImageTrend's quick answers
 *       and "see also" links are a button and links.
 *   S3. The three pages pass axe-core (landmarks, a heading, and the red on
 *       pink URGENT badge, which was 4.2:1, now 5.7:1).
 *   B1. The "← Field Guide" link back into the guide was as small as 83 x 16
 *       px on some pages. On every standalone page it is at least 44 x 44,
 *       with its label on one line (the Ventilator Simulator's broke in two),
 *       and so is the protocol PDF viewer's Back button.
 *   P1. PCS badges. 74 of 86 door-code rows carried the same red PCS badge, so
 *       the 12 rows that are different (three No PCS, nine that depend on
 *       where the patient is going) looked like all the rest, and the red
 *       badge failed contrast. Now the rule is quiet and the exceptions are
 *       loud. The badge on the rule still says PCS NEEDED, because search
 *       results show these rows without the banner that states the rule.
 *
 * Run:  cd test && npm install && node usability.test.mjs
 */
import http from 'http';
import fs from 'fs';
import { readFile } from 'fs/promises';
import { extname, join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.json':'application/json',
  '.png':'image/png', '.jpg':'image/jpeg', '.ico':'image/x-icon', '.pdf':'application/pdf', '.css':'text/css',
  '.svg':'image/svg+xml', '.ttf':'font/ttf' };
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

async function newPage(w = 390, h = 844) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page._errs = [];
  page.on('pageerror', e => page._errs.push(e.message));
  return page;
}
// A fresh load per screen: the hash is only read when the page loads
let loads = 0;
async function app(page, hash = '') {
  await page.goto(ORIGIN + '/index.html?n=' + (++loads) + hash);
  const gate = page.locator('#disc-btn');
  if (await gate.isVisible().catch(() => false)) await gate.click();
  await page.waitForSelector('#lv > *');
  await page.waitForTimeout(150);
}

// Every visible control on screen that is under 44 x 44. With a detail view
// open, only that view counts: it covers the rest.
const SMALL = () => {
  const sel = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [tabindex="0"]';
  const dv = document.getElementById('dv');
  const dvOpen = dv && getComputedStyle(dv).display !== 'none';
  const out = [];
  document.querySelectorAll(sel).forEach(el => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (!r.width || !r.height || s.visibility === 'hidden') return;
    if (el.closest('#loading, #disc, .disc-footer')) return;
    if (dvOpen !== !!el.closest('#dv')) return;
    // A link inside a sentence (WCAG 2.5.8's inline exception)
    if (el.tagName === 'A' && s.display === 'inline' && el.parentElement &&
        /[a-z]{3}/i.test((el.parentElement.textContent || '').replace(el.textContent, ''))) return;
    if (r.width >= 44 && r.height >= 44) return;
    const name = (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || el.id || el.tagName)
      .trim().replace(/\s+/g, ' ').slice(0, 28);
    out.push(`${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
  });
  return out;
};
const sideways = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/* T1 — tap targets */
for (const [w, h] of [[390, 844], [320, 568]]) {
  console.log(`\nT1 tap targets, ${w} px`);
  const p = await newPage(w, h);
  const check = async (label) => {
    const small = await p.evaluate(SMALL);
    ok(`T1 ${w}px ${label}: every control is at least 44 x 44`, small.length === 0, small.slice(0, 6).join(' | '));
    const over = await sideways(p);
    ok(`T1 ${w}px ${label}: nothing scrolls sideways`, over <= 0, over + ' px');
  };
  for (const t of ['home', 'calc', 'hosp', 'formulary', 'protocols', 'pcs', 'more', 'vent', 'aemt', 'videos', 'forms', 'ask']) {
    await app(p, '#' + t); await check(t);
  }
  await app(p, '#calc'); await p.fill('#wt', '20'); await p.waitForTimeout(150); await check('dose calculator with a weight');
  await app(p, '#vent');
  for (const pane of ['trouble', 'setup', 'alarms', 'settings']) {
    await p.click(`.v6-tab[data-pane="${pane}"]`); await p.waitForTimeout(100); await check('ventilator, ' + pane);
  }
  await app(p, '#protocols');
  for (const sum of await p.locator('.pt-sec summary').all()) await sum.click();
  await p.waitForTimeout(150); await check('Protocols, every section open');
  await app(p, '#hosp'); await p.locator('.hm-card').first().click(); await p.waitForTimeout(250); await check('a hospital med');
  await app(p, '#formulary'); await p.locator('.drug-card').first().click(); await p.waitForTimeout(250); await check('a formulary drug');
  await app(p, '#home'); await p.click('#dmo-card'); await p.waitForTimeout(250); await check('medical control');
  for (const q of ['epi', 'st lukes', 'kumc']) {
    await app(p, '#home'); await p.fill('#srch', q); await p.waitForTimeout(250); await check(`search "${q}"`);
  }
  await app(p, '#aemt'); await p.fill('#lc-q', 'levophed'); await p.waitForTimeout(250);
  await p.locator('.lc-add').first().click(); await p.waitForTimeout(150); await check('AEMT Check with a drip added');
  ok(`T1 ${w}px no script errors`, p._errs.length === 0, p._errs.join(' | '));
  await p.context().close();
}

/* T2 — the ventilator's sub-tabs */
console.log('\nT2 ventilator sub-tabs');
{ const p = await newPage();
  await app(p, '#vent');
  const tabs = await p.$$eval('.v6-tab', els => els.map(e => ({ tag: e.tagName, type: e.getAttribute('type'), pressed: e.getAttribute('aria-pressed') })));
  ok('T2 there are five sub-tabs', tabs.length === 5, tabs.length);
  ok('T2 each one is a button', tabs.every(t => t.tag === 'BUTTON' && t.type === 'button'), JSON.stringify(tabs));
  ok('T2 the first is pressed, the rest are not', tabs.map(t => t.pressed).join() === 'true,false,false,false,false', tabs.map(t => t.pressed).join());
  await p.focus('.v6-tab[data-pane="alarms"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
  const st = await p.evaluate(() => ({
    pressed: [...document.querySelectorAll('.v6-tab')].filter(t => t.getAttribute('aria-pressed') === 'true').map(t => t.dataset.pane).join(),
    shown: [...document.querySelectorAll('.v6-pane')].filter(x => getComputedStyle(x).display !== 'none').map(x => x.id).join() }));
  ok('T2 Enter on a sub-tab opens it', st.shown === 'v6-alarms', st.shown);
  ok('T2 and it is the one marked pressed', st.pressed === 'alarms', st.pressed);
  await p.context().close(); }

/* T3 — the Protocols tab and the ventilator under it, to axe-core */
console.log('\nT3 Protocols tab and ventilator (axe-core)');
{ const axePath = join(ROOT, 'test/node_modules/axe-core/axe.min.js');
  if (!fs.existsSync(axePath)) ok('T3 axe-core is installed (cd test && npm install)', false);
  else {
    const AXE = await readFile(axePath, 'utf8');
    const p = await newPage();
    for (const [label, hash] of [['the Protocols tab, every section open', '#protocols'], ['the ventilator', '#vent']]) {
      await app(p, hash);
      if (hash === '#protocols') for (const sum of await p.locator('.pt-sec summary').all()) await sum.click();
      await p.addScriptTag({ content: AXE });
      // Fonts are blocked in the sandbox, so contrast is measured on the fallback face; the colors are the same.
      const r = await p.evaluate(() => window.axe.run(document.getElementById('lv'), { resultTypes: ['violations'] }));
      const found = []; r.violations.forEach(v => v.nodes.forEach(n => found.push(`${v.id} ${n.target.join(' ')}`)));
      ok(`T3 axe-core finds no violation on ${label}`, found.length === 0, `${found.length}: ` + found.slice(0, 5).join(' | '));
    }
    await p.context().close();
  } }

/* Standalone pages: a fresh load, no service worker */
async function page(p, file) {
  await p.goto(ORIGIN + '/' + file + '?n=' + (++loads));
  await p.waitForTimeout(400);
}
// Every visible control under 44 x 44 on a standalone page. A link that sits in
// a run of text (its parent has words of its own) is WCAG 2.5.8's inline exception.
const SMALL_PAGE = () => {
  const sel = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [tabindex="0"]';
  const out = [];
  document.querySelectorAll(sel).forEach(el => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (!r.width || !r.height || s.visibility === 'hidden') return;
    if (el.tagName === 'A' && s.display.startsWith('inline') && el.parentElement &&
        [...el.parentElement.childNodes].some(n => n.nodeType === 3 && /[a-z]{3}/i.test(n.textContent))) return;
    if (r.width >= 44 && r.height >= 44) return;
    const name = (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || el.id || el.tagName)
      .trim().replace(/\s+/g, ' ').slice(0, 28);
    out.push(`${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
  });
  return out;
};

/* S1 — On shift pages, tap targets */
for (const [w, h] of [[390, 844], [320, 568]]) {
  console.log(`\nS1 On shift pages, tap targets, ${w} px`);
  const p = await newPage(w, h);
  const check = async (label) => {
    const small = await p.evaluate(SMALL_PAGE);
    ok(`S1 ${w}px ${label}: every control is at least 44 x 44`, small.length === 0, small.slice(0, 6).join(' | '));
    const over = await sideways(p);
    ok(`S1 ${w}px ${label}: nothing scrolls sideways`, over <= 0, over + ' px');
  };
  await page(p, 'ift-call-guide.html'); await check('IFT Call Guide, How-To');
  for (const t of ['calls', 'scope']) { await p.click(`.tab-btn[data-tab="${t}"]`); await p.waitForTimeout(100); await check('IFT Call Guide, ' + t); }
  await p.click('.tab-btn[data-tab="calls"]');
  for (const b of await p.locator('[data-toggle-call]').all()) await b.click();
  await p.waitForTimeout(100); await check('IFT Call Guide, every call open');
  await p.fill('#srch', 'ecmo'); await p.waitForTimeout(150); await check('IFT Call Guide, a search');
  await page(p, 'imagetrend-job-aid.html'); await check('ImageTrend, Q&A');
  for (const b of await p.locator('[data-toggle-topic]').all()) await b.click();
  for (const b of await p.locator('[data-toggle-entry]').all()) await b.click();
  await p.waitForTimeout(100); await check('ImageTrend, every topic and question open');
  await p.click('.tab-btn[data-tab="ref"]'); await p.waitForTimeout(100); await check('ImageTrend, reference tables');
  await p.fill('#srch', 'narcotic'); await p.waitForTimeout(150); await check('ImageTrend, a search');
  await page(p, 'narcotics-logging.html'); await check('Narcotics Logging');
  ok(`S1 ${w}px no script errors`, p._errs.length === 0, p._errs.join(' | '));
  await p.context().close();
}

/* S2 — headers a keyboard and a screen reader can use */
console.log('\nS2 On shift pages, headers');
{ const p = await newPage();
  const state = (sel, box) => p.$eval(sel, (b, box) => ({ tag: b.tagName, type: b.getAttribute('type'),
    exp: b.getAttribute('aria-expanded'), open: b.closest(box).classList.contains('open') }), box);
  await page(p, 'ift-call-guide.html');
  await p.click('.tab-btn[data-tab="calls"]');
  await p.$eval('[data-toggle-call]', b => b.setAttribute('data-t', 'call'));
  const call = '[data-t="call"]';
  const all = await p.$$eval('[data-toggle-call]', els => els.map(e => e.tagName + ':' + e.getAttribute('type') + ':' + e.getAttribute('aria-expanded')));
  ok('S2 IFT: every call header is a button, marked closed', all.length > 20 && all.every(x => x === 'BUTTON:button:false'), all.find(x => x !== 'BUTTON:button:false'));
  await p.focus(call); await p.keyboard.press('Enter'); await p.waitForTimeout(50);
  let st = await state(call, '.call');
  ok('S2 IFT: Enter opens a call and says so', st.open && st.exp === 'true', JSON.stringify(st));
  await p.keyboard.press('Space'); await p.waitForTimeout(50);
  st = await state(call, '.call');
  ok('S2 IFT: Space closes it and says so', !st.open && st.exp === 'false', JSON.stringify(st));
  await p.fill('#srch', 'ecmo'); await p.waitForTimeout(150);
  const found = await p.$$eval('#pane-calls .call', els => els.map(c => c.classList.contains('open') + ':' + c.querySelector('[data-toggle-call]').getAttribute('aria-expanded')));
  ok('S2 IFT: search results open, and say so', found.length > 0 && found.every(x => x === 'true:true'), found.join());

  await page(p, 'imagetrend-job-aid.html');
  const topics = await p.$$eval('[data-toggle-topic]', els => els.map(e => e.tagName + ':' + e.getAttribute('type') + ':' + e.getAttribute('aria-expanded')));
  ok('S2 ImageTrend: every topic header is a button, marked closed', topics.length > 3 && topics.every(x => x === 'BUTTON:button:false'), topics.find(x => x !== 'BUTTON:button:false'));
  await p.$eval('[data-toggle-topic]', b => { b.setAttribute('data-t', 'topic');
    b.closest('.topic').querySelector('[data-toggle-entry]').setAttribute('data-t', 'entry'); });
  const topic = '[data-t="topic"]', entry = '[data-t="entry"]';
  await p.focus(topic); await p.keyboard.press('Enter'); await p.waitForTimeout(50);
  st = await state(topic, '.topic');
  ok('S2 ImageTrend: Enter opens a topic and says so', st.open && st.exp === 'true', JSON.stringify(st));
  st = await state(entry, '.entry');
  ok('S2 ImageTrend: its questions are buttons, marked closed', st.tag === 'BUTTON' && st.type === 'button' && st.exp === 'false' && !st.open, JSON.stringify(st));
  await p.focus(entry); await p.keyboard.press('Enter'); await p.waitForTimeout(50);
  st = await state(entry, '.entry');
  ok('S2 ImageTrend: Enter opens a question and says so', st.open && st.exp === 'true', JSON.stringify(st));
  await p.keyboard.press('Space'); await p.waitForTimeout(50);
  st = await state(entry, '.entry');
  ok('S2 ImageTrend: Space closes it and says so', !st.open && st.exp === 'false', JSON.stringify(st));
  await page(p, 'imagetrend-job-aid.html');
  const chips = await p.$$eval('.qa-chip', els => els.map(e => e.tagName + ':' + e.getAttribute('type')));
  ok('S2 ImageTrend: quick answers are buttons', chips.length > 3 && chips.every(x => x === 'BUTTON:button'), chips.join());
  const target = await p.getAttribute('.qa-chip', 'data-jump');
  await p.focus('.qa-chip'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  const jumped = await p.evaluate(id => { const e = document.querySelector(`.entry[data-entry="${id}"]`), t = e.closest('.topic');
    return [t.classList.contains('open'), t.querySelector('.topic-hdr').getAttribute('aria-expanded'),
            e.classList.contains('open'), e.querySelector('.entry-hdr').getAttribute('aria-expanded')].join(); }, target);
  ok('S2 ImageTrend: a quick answer opens its topic and question, and both say so', jumped === 'true,true,true,true', jumped);
  const links = await p.$$eval('[data-jump]:not(.qa-chip)', els => els.map(e => e.tagName + ':' + (e.getAttribute('href') || '')));
  ok('S2 ImageTrend: "see also" links are links a keyboard reaches', links.length > 0 && links.every(x => /^A:#./.test(x)), links.slice(0, 3).join());
  const before = p.url();
  const to = await p.$eval('a.e-link[data-jump]', a => { a.setAttribute('data-t', 'link');
    a.closest('.topic').querySelector('.topic-hdr').setAttribute('data-t', 'link-topic');
    a.closest('.entry').querySelector('.entry-hdr').setAttribute('data-t', 'link-entry');
    return a.getAttribute('data-jump'); });
  await p.click('[data-t="link-topic"]'); await p.click('[data-t="link-entry"]');
  await p.focus('[data-t="link"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  const opened = await p.evaluate(id => document.querySelector(`.entry[data-entry="${id}"]`).classList.contains('open'), to);
  ok('S2 ImageTrend: Enter on one opens the question it names', opened, to);
  ok('S2 ImageTrend: and stays on the page', p.url() === before, p.url());
  ok('S2 no script errors', p._errs.length === 0, p._errs.join(' | '));
  await p.context().close(); }

/* S3 — On shift pages, axe-core */
console.log('\nS3 On shift pages (axe-core)');
{ const axePath = join(ROOT, 'test/node_modules/axe-core/axe.min.js');
  if (!fs.existsSync(axePath)) ok('S3 axe-core is installed (cd test && npm install)', false);
  else {
    const AXE = await readFile(axePath, 'utf8');
    const p = await newPage();
    const axe = async (label) => {
      await p.addScriptTag({ content: AXE });
      const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
      const found = []; r.violations.forEach(v => v.nodes.forEach(n => found.push(`${v.id} ${n.target.join(' ')}`)));
      ok(`S3 axe-core finds no violation on ${label}`, found.length === 0, `${found.length}: ` + found.slice(0, 5).join(' | '));
    };
    await page(p, 'ift-call-guide.html'); await axe('the IFT Call Guide, How-To');
    await p.click('.tab-btn[data-tab="calls"]');
    for (const b of await p.locator('[data-toggle-call]').all()) await b.click();
    await axe('the IFT Call Guide, every call open');
    await p.click('.tab-btn[data-tab="scope"]'); await axe('the IFT Call Guide, ALS vs BLS');
    await page(p, 'imagetrend-job-aid.html');
    await p.locator('[data-toggle-topic]').first().click(); await p.locator('[data-toggle-entry]').first().click();
    await axe('ImageTrend, a topic and a question open');
    await p.click('.tab-btn[data-tab="ref"]'); await axe('ImageTrend, reference tables');
    await page(p, 'narcotics-logging.html'); await axe('Narcotics Logging');
    await p.context().close();
  } }

/* B1 — the way back into the guide, on every standalone page */
console.log('\nB1 back links');
{ const p = await newPage();
  const files = fs.readdirSync(ROOT).filter(f => f.endsWith('.html') && f !== 'index.html')
    .concat(fs.readdirSync(join(ROOT, 'vta')).filter(f => f.endsWith('.html')).map(f => 'vta/' + f))
    .filter(f => fs.readFileSync(join(ROOT, f), 'utf8').includes('index.html#back'));
  ok('B1 there are pages to check', files.length >= 35, files.length);
  for (const f of files) {
    await page(p, f);
    const links = await p.$$eval('a[href$="index.html#back"]', els => els.map(a => {
      const r = a.getBoundingClientRect(), s = getComputedStyle(a);
      // Its words on one line: the simulator's "← Back" used to break in two
      const range = document.createRange(); range.selectNodeContents(a);
      const lines = new Set([...range.getClientRects()].filter(q => q.width > 1).map(q => Math.round(q.top))).size;
      return r.width && r.height ? { shown: true, w: Math.round(r.width), h: Math.round(r.height), lines }
        // One not on screen yet (a results screen) carries the same rule
        : { shown: false, w: parseFloat(s.minWidth) || 0, h: parseFloat(s.minHeight) || 0 };
    }));
    ok(`B1 ${f}: back link is at least 44 x 44`, links.length > 0 && links.every(l => l.w >= 44 && l.h >= 44), JSON.stringify(links));
    ok(`B1 ${f}: and its label is on one line`, links.every(l => !l.shown || l.lines === 1), JSON.stringify(links));
  }
  // The simulator's header is the most crowded: on a 320 px phone too
  { const q = await newPage(320, 640); await page(q, 'vent-ltv1200.html');
    const v = await q.evaluate(() => { const a = document.querySelector('.back-btn'), b = document.querySelector('.sim-badge');
      const range = document.createRange(); range.selectNodeContents(a);
      return { lines: new Set([...range.getClientRects()].filter(r => r.width > 1).map(r => Math.round(r.top))).size,
               h: Math.round(a.getBoundingClientRect().height), badge: Math.round(b.getBoundingClientRect().right),
               side: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
    ok('B1 vent-ltv1200.html at 320 px: "← Back" on one line, 44 px tall', v.lines === 1 && v.h >= 44, JSON.stringify(v));
    ok('B1 vent-ltv1200.html at 320 px: EDU ONLY still on screen, nothing scrolls sideways', v.badge <= 320 && v.side <= 0, JSON.stringify(v));
    await q.context().close(); }
  await page(p, 'protocols.html');
  const bk = await p.$eval('#back', b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  ok('B1 protocols.html: Back is at least 44 x 44', bk[0] >= 44 && bk[1] >= 44, bk.join('x'));
  await p.context().close(); }

/* P1 — PCS badges */
console.log('\nP1 PCS badges');
{ const p = await newPage();
  await app(p, '#pcs');
  const want = await p.evaluate(() => {
    const n = { yes: 0, no: 0, cond: 0, '': 0 }; PCS_DATA.forEach(f => n[f.pcs]++); return n; });
  ok('P1 the list has the 12 exceptions this test is about', want.no === 3 && want.cond === 9, JSON.stringify(want));
  const rows = await p.$$eval('#lv .pcs-row', els => els.map(r => {
    const b = r.querySelector('.pcs-badge'), bs = b && getComputedStyle(b);
    return { name: r.querySelector('.pcs-name').textContent, badge: b ? b.textContent : '', cls: b ? b.className : '',
      bg: getComputedStyle(r).backgroundColor, edge: getComputedStyle(r).boxShadow,
      badgeBg: bs ? bs.backgroundColor : '', note: (r.querySelector('.pcs-note') || {}).textContent || '' };
  }));
  const by = c => rows.filter(r => r.cls.includes(c));
  ok('P1 every row is listed', rows.length === want.yes + want.no + want.cond + want[''], rows.length);
  ok('P1 each facility that needs a PCS says PCS NEEDED', by('pcs-yes').length === want.yes && by('pcs-yes').every(r => r.badge === 'PCS NEEDED'));
  ok('P1 each No PCS facility says NO PCS', by('pcs-no').length === want.no && by('pcs-no').every(r => r.badge === 'NO PCS'));
  ok('P1 each conditional one says SEE NOTE and has its note', by('pcs-cond').length === want.cond
     && by('pcs-cond').every(r => r.badge === 'SEE NOTE' && /PCS needed if going anywhere else/.test(r.note)));
  ok('P1 AMR stations carry no badge', rows.filter(r => !r.badge).length === want['']);
  const white = 'rgb(255, 255, 255)';
  ok('P1 the rule is quiet: a plain badge on a plain row', by('pcs-yes').every(r => r.badgeBg === white && (r.bg === white || r.bg === 'rgba(0, 0, 0, 0)') && r.edge === 'none'));
  ok('P1 the exceptions are loud: a filled badge', [...by('pcs-no'), ...by('pcs-cond')].every(r => r.badgeBg !== white));
  ok('P1 on a tinted row with a coloured edge', [...by('pcs-no'), ...by('pcs-cond')].every(r => r.bg !== white && r.bg !== 'rgba(0, 0, 0, 0)' && r.edge !== 'none'));
  ok('P1 No PCS and SEE NOTE look different from each other', by('pcs-no')[0].badgeBg !== by('pcs-cond')[0].badgeBg && by('pcs-no')[0].bg !== by('pcs-cond')[0].bg);
  const banner = await p.locator('.pcs-banner').innerText();
  ok('P1 the banner still states the rule', /If facility NOT listed\s*→\s*PCS required/.test(banner), banner);
  ok('P1 and the signature check', /Always check for a signature on the PCS/.test(banner));
  ok('P1 and counts the exceptions from the list', new RegExp(`NO PCS\\s+${want.no} facilities`).test(banner)
     && new RegExp(`SEE NOTE\\s+${want.cond} depend on where`).test(banner), banner.replace(/\s+/g, ' '));

  // Search shows the rows without the banner, so the badge has to carry it
  await p.fill('#srch', 'kumc'); await p.waitForTimeout(250);
  const inTab = await p.$$eval('#lv .pcs-badge', els => els.map(e => e.textContent));
  ok('P1 searching the tab keeps every badge', inTab.length >= 4 && inTab.includes('SEE NOTE') && inTab.includes('PCS NEEDED'), inTab.join());
  ok('P1 and has no banner to lean on', await p.locator('#lv .pcs-banner').count() === 0);
  await app(p, '#home'); await p.fill('#srch', 'va topeka'); await p.waitForTimeout(250);
  const va = await p.$$eval('#lv .pcs-row', els => els.map(r => r.querySelector('.pcs-name').textContent + ':' + r.querySelector('.pcs-badge').textContent));
  ok('P1 search from Home shows NO PCS on the VA', va.includes('VA, Topeka:NO PCS'), va.join());

  // Contrast and the rest, on the whole tab
  const axePath = join(ROOT, 'test/node_modules/axe-core/axe.min.js');
  if (!fs.existsSync(axePath)) ok('P1 axe-core is installed (cd test && npm install)', false);
  else {
    await app(p, '#pcs');
    await p.addScriptTag({ content: await readFile(axePath, 'utf8') });
    // Fonts are blocked in the sandbox, so contrast is measured on the fallback face; the colors are the same.
    const r = await p.evaluate(() => window.axe.run(document.getElementById('lv'), { resultTypes: ['violations'] }));
    const found = []; r.violations.forEach(v => v.nodes.forEach(n => found.push(`${v.id} ${n.target.join(' ')}`)));
    ok('P1 axe-core finds no violation on the PCS tab, contrast included', found.length === 0, `${found.length}: ` + found.slice(0, 5).join(' | '));
  }
  ok('P1 no script errors', p._errs.length === 0, p._errs.join(' | '));
  await p.context().close(); }

await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log('\nFailures:\n  ' + fails.join('\n  ')); process.exit(1); }
