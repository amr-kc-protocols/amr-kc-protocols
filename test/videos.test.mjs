/*
 * Skills Videos — page test
 * -------------------------
 * The Skills Videos tab (index.html#videos, list in skills-videos.js) posts the
 * Section V procedure demonstrations from the quarterly skills plan. Only
 * videos that passed review are posted. This suite defends that rule and the
 * tab itself:
 *
 *   V1  the list is well formed: valid YouTube ids, no repeats, quarters 1-4,
 *       a known scope, and every procedure is a real Section V protocol
 *   V2  no held video has crept in (the spreadsheet's App status column)
 *   V3  it is precached, so the list opens with no signal
 *   V4  every posted video renders, and opens YouTube in its own tab
 *   V5  nothing is fetched from YouTube until a video is tapped
 *   V6  the level and quarter filters show the right procedures, and remember
 *   V7  Home and More both lead here; the tab bar keeps More lit
 *   V8  it lays out on every screen it is opened on, with no errors
 *   V9  the header search finds a procedure's videos
 *   V10 each card opens its own protocol in the viewer
 *   V11 axe-core finds no accessibility violation
 *
 * Run:  cd test && npm install && npm test
 */
import http from 'http';
import fs from 'fs';
import vm from 'vm';
import { readFile } from 'fs/promises';
import { extname, join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.pdf':'application/pdf' };

let pass = 0, fail = 0; const fails = [];
function ok(name, cond, extra) { if (cond) pass++; else { fail++; fails.push(name + (extra ? ('  [' + extra + ']') : '')); }
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (!cond && extra ? ('  [' + extra + ']') : '')); }

// Load the data files the way the page does. skills-videos.js assigns to
// window; protocols-index.js declares top-level vars, which in a browser are
// the same thing — here they land on the context, so merge the two.
function load(file) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(join(ROOT, file), 'utf8'), ctx);
  return { ...ctx, ...ctx.window };
}
const W = load('skills-videos.js');
const LIST = W.SKILL_VIDEOS || [], QUARTERS = W.SKILL_VIDEO_QUARTERS || [];
const PROTOCOLS = load('protocols-index.js').PROTOCOLS || [];
const VIDEOS = LIST.flatMap(p => p.videos.map(v => ({ ...v, c: p.c, q: p.q, scope: p.scope })));
const SRC = fs.readFileSync(join(ROOT, 'skills-videos.js'), 'utf8');
const INDEX = fs.readFileSync(join(ROOT, 'index.html'), 'utf8');

/* Held in Quarterly_Procedure_Videos.xlsx, Dec 3, 2026 — each has an open
   check (App status column). Clear the check in the spreadsheet first, then
   move the video into skills-videos.js and off this list. */
const HELD = [
  ['AAxcVqSizqw', 'V-3B',  'individual upload; compare technique with V-3B'],
  ['wamB7jpWCiQ', 'V-3B',  'link failed the check (YouTube 401)'],
  ['K8JTN2r2oYY', 'V-4',   'individual upload; verify DL and waveform confirmation'],
  ['dCKsQVuRy2Y', 'V-5',   'confirm the stocked Flow-Safe model'],
  ['xjBqu9KLVIo', 'V-5',   'confirm the stocked Flow-Safe model'],
  ['jrwg9JyAdBo', 'V-6',   'individual upload'],
  ['0yG2u-nvZto', 'V-30',  'individual re-upload of a manufacturer in-service'],
  ['YzVXGvcL8PQ', 'V-10',  'verify the insertion site against V-10'],
  ['gHMxo7Qp55g', 'V-23',  'retailer demo with plain gauze'],
  ['jr66Uvipg4g', 'V-24',  'confirm placement at the greater trochanters'],
  ['fQUTAZWxGH0', 'V-9',   'patient-education video; check technique against V-9'],
  ['QgqJkesVBCw', 'V-11',  'confirm stocked hardware and anchor points'],
  ['cUDvuSKYO_M', 'V-28',  'test playback on a crew device'],
  ['0clo9Lvpv7Y', 'V-29',  'test playback on a crew device'],
  ['vHSBDgtFp5c', 'V-29',  'test playback on a crew device'],
];

/* V1 — the list is well formed */
console.log('V1 data');
{ ok('V1 the list loads', LIST.length > 0 && VIDEOS.length >= LIST.length, LIST.length + ' procedures');
  ok('V1 every id is an 11-character YouTube id',
     VIDEOS.every(v => /^[A-Za-z0-9_-]{11}$/.test(v.id)), VIDEOS.filter(v => !/^[A-Za-z0-9_-]{11}$/.test(v.id)).map(v => v.id).join(','));
  const ids = VIDEOS.map(v => v.id);
  ok('V1 no video is posted twice', new Set(ids).size === ids.length);
  const codes = LIST.map(p => p.c);
  ok('V1 no procedure is listed twice', new Set(codes).size === codes.length);
  ok('V1 four quarters, named', QUARTERS.length === 4 && QUARTERS.every((q, i) => q.q === i + 1 && q.name));
  ok('V1 every procedure sits in a quarter', LIST.every(p => [1, 2, 3, 4].includes(p.q)));
  ok('V1 every scope is all, aemt or pm', LIST.every(p => ['all', 'aemt', 'pm'].includes(p.scope)));
  ok('V1 every procedure has a video, a skill and a note',
     LIST.every(p => p.videos.length && p.skill && p.note && p.videos.every(v => v.title && v.channel)));
  const unknown = LIST.filter(p => !/^V-\d+[A-C]?$/.test(p.c) ||
    !PROTOCOLS.some(e => e.c === p.c || e.c === p.c.replace(/[A-Z]$/, '')));
  ok('V1 every procedure is a Section V protocol in the index', unknown.length === 0, unknown.map(p => p.c).join(','));
  // The guide's own scope for the procedure (V-6 is "AEMT & PM", i.e. AEMT+)
  const SCOPE = { 'V-1':'all','V-2':'all','V-3A':'all','V-3B':'aemt','V-4':'pm','V-5':'all','V-6':'aemt','V-7':'aemt',
    'V-8':'aemt','V-9':'pm','V-10':'pm','V-11':'all','V-12':'pm','V-13':'aemt','V-14':'all','V-15':'pm','V-16':'pm',
    'V-17A':'all','V-17B':'aemt','V-17C':'pm','V-18':'all','V-19':'all','V-20':'all','V-21':'all','V-22':'all',
    'V-23':'all','V-24':'all','V-25':'all','V-26':'all','V-27':'all','V-28':'all','V-29':'all','V-30':'all' };
  const wrong = LIST.filter(p => SCOPE[p.c] !== p.scope);
  ok('V1 each scope matches the protocol card', wrong.length === 0, wrong.map(p => p.c + '=' + p.scope).join(',')); }

/* V2 — only reviewed videos are posted */
{ const leaked = HELD.filter(([id]) => SRC.includes(id) || INDEX.includes(id));
  ok('V2 no held video is in the list or the page', leaked.length === 0,
     leaked.map(([id, c, why]) => `${c} ${id} (${why})`).join('; '));
  ok('V2 index.html carries no video ids of its own',
     !/youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}/.test(INDEX)); }

/* V3 — the list is there with no signal */
{ const sw = fs.readFileSync(join(ROOT, 'sw.js'), 'utf8');
  ok('V3 skills-videos.js is precached', /'\.\/skills-videos\.js'/.test(sw));
  ok('V3 index.html loads it', /<script src="skills-videos\.js"><\/script>/.test(INDEX)); }

// ── The page ────────────────────────────────────────────────────────────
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

async function open(w, h, hash, ctxIn) {
  const ctx = ctxIn || await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errs = [], yt = [];
  page.on('pageerror', e => errs.push('PAGEERR:' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/net::ERR|Failed to load resource/.test(m.text())) errs.push('CONSOLE:' + m.text()); });
  page.on('request', q => { if (/youtube|ytimg|googlevideo/.test(q.url())) yt.push(q.url()); });
  await page.goto(ORIGIN + '/index.html' + (hash || ''));
  await page.waitForTimeout(300);
  const gate = page.locator('text=I Understand');
  if (await gate.count()) { await gate.first().click(); await page.waitForTimeout(400); }
  page._errs = errs; page._yt = yt;
  return page;
}
const shownCodes = (p) => p.locator('.sv-card .sv-code').allTextContents();

/* V4 — every posted video renders and opens YouTube in its own tab */
console.log('\nV4–V7 the tab');
{ const p = await open(390, 844, '#videos');
  await p.waitForSelector('.sv-card');
  ok('V4 one card per procedure', (await p.locator('.sv-card').count()) === LIST.length,
     (await p.locator('.sv-card').count()) + ' of ' + LIST.length);
  const links = await p.locator('.sv-vid').evaluateAll(as => as.map(a => ({
    href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.getAttribute('rel') || '' })));
  ok('V4 one link per video', links.length === VIDEOS.length, links.length + ' of ' + VIDEOS.length);
  ok('V4 each link is that video on youtube.com',
     links.every((l, i) => l.href === 'https://www.youtube.com/watch?v=' + VIDEOS[i].id));
  ok('V4 each opens in its own tab, without handing over the page',
     links.every(l => l.target === '_blank' && /noopener/.test(l.rel)));
  const titles = await p.locator('.sv-vtitle').allTextContents();
  ok('V4 titles render as text, not markup', titles.every((t, i) => t === VIDEOS[i].title), titles.find((t, i) => t !== VIDEOS[i].title));

  /* V5 — no YouTube traffic until a tap */
  ok('V5 nothing is fetched from YouTube on open', p._yt.length === 0, p._yt.slice(0, 3).join(' '));

  /* V6 — filters */
  const scopeOf = Object.fromEntries(LIST.map(p => [p.c, p.scope]));
  const expect = (lvl, q) => LIST.filter(x => (lvl === 'all' || lvl === 'pm' || x.scope === 'all' || (lvl === 'aemt' && x.scope === 'aemt'))
                                          && (!q || x.q === q)).map(x => x.c);
  for (const lvl of ['emt', 'aemt', 'pm', 'all']) {
    await p.click(`[data-svlvl="${lvl}"]`); await p.waitForTimeout(80);
    const got = await shownCodes(p);
    ok(`V6 level ${lvl}: shows exactly its procedures`, JSON.stringify(got) === JSON.stringify(expect(lvl, 0)),
       got.filter(c => !expect(lvl, 0).includes(c)).map(c => c + ':' + scopeOf[c]).join(','));
    ok(`V6 level ${lvl}: its button is pressed`,
       (await p.getAttribute(`[data-svlvl="${lvl}"]`, 'aria-pressed')) === 'true');
  }
  await p.click('[data-svlvl="emt"]'); await p.click('[data-svq="3"]'); await p.waitForTimeout(80);
  ok('V6 EMT + quarter 3: only quarter 3, all-level procedures',
     JSON.stringify(await shownCodes(p)) === JSON.stringify(expect('emt', 3)));
  const count = await p.locator('.sv-count').textContent();
  const n = LIST.filter(x => expect('emt', 3).includes(x.c)).reduce((s, x) => s + x.videos.length, 0);
  ok('V6 the count line says what is shown', count.startsWith(n + ' video') && /EMT/.test(count) && /Quarter 3/.test(count), count);
  ok('V6 focus stays on the button just pressed',
     await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-svq') === '3'));
  await p.reload(); await p.waitForSelector('.sv-card');
  ok('V6 the choice is remembered on reopen',
     (await p.getAttribute('[data-svlvl="emt"]', 'aria-pressed')) === 'true' &&
     (await p.getAttribute('[data-svq="3"]', 'aria-pressed')) === 'true');
  await p.click('[data-svlvl="all"]'); await p.click('[data-svq="0"]');

  /* V7 — the tab bar keeps More lit, and Back returns to More */
  ok('V7 More is lit on the tab bar', await p.locator('#nav .nb[data-tab="more"]').evaluate(b => b.classList.contains('on')));
  await p.click('.sv-wrap .sub-back'); await p.waitForTimeout(200);
  ok('V7 Back returns to More', await p.locator('.more-hub').count() === 1);
  await p.locator('.sv-promo').click(); await p.waitForTimeout(200);
  ok('V7 More → Training leads here', (await p.locator('.sv-card').count()) === LIST.length);
  await p.locator('#nav .nb[data-tab="home"]').click(); await p.waitForTimeout(300);
  ok('V7 Home has the tile, under Keep learning', await p.locator('.stat-strip .tile-video[data-goto="videos"]').count() === 1);
  await p.locator('.tile-video').click(); await p.waitForTimeout(200);
  ok('V7 the Home tile leads here', (await p.locator('.sv-card').count()) === LIST.length);
  ok('V7 the address keeps the tab, so it can be shared and reopened', /#videos$/.test(p.url()), p.url());
  ok('V7 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

{ const p = await open(390, 844, '#more');
  await p.waitForSelector('.more-hub');
  const first = await p.evaluate(() => { const l = document.getElementById('more-training').nextElementSibling;
    return l && l.firstElementChild && l.firstElementChild.className; });
  ok('V7 the More entry heads the Training list', first === 'sv-promo', first);
  ok('V7 it is a real button', (await p.locator('.sv-promo').evaluate(e => e.tagName)) === 'BUTTON');
  await p.context().close(); }

/* V8 — every screen it is opened on */
console.log('\nV8 layout');
for (const [label, w, h] of [['phone 320', 320, 640], ['phone 390', 390, 844], ['tablet 820', 820, 1180], ['Toughbook 1366', 1366, 768]]) {
  const p = await open(w, h, '#videos');
  await p.waitForSelector('.sv-card');
  const m = await p.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    cols: getComputedStyle(document.querySelector('.sv-grid')).gridTemplateColumns.split(' ').length,
    clipped: [...document.querySelectorAll('.sv-vtitle,.sv-skill,.sv-fbtn')].filter(e => e.scrollWidth > e.clientWidth + 1).length,
  }));
  ok(`V8 ${label}: no sideways scroll`, m.overflow <= 0, 'overflow=' + m.overflow);
  ok(`V8 ${label}: no title or button is cut off`, m.clipped === 0, m.clipped + ' clipped');
  if (w < 700) ok(`V8 ${label}: one column of cards`, m.cols === 1, m.cols + ' columns');
  else ok(`V8 ${label}: cards go multi-column`, m.cols >= 2, m.cols + ' columns');
  ok(`V8 ${label}: no errors`, p._errs.length === 0, p._errs.join('|'));
  await p.context().close();
}

/* V9 — header search */
{ const p = await open(390, 844, '#home');
  await p.waitForSelector('.mast');
  await p.fill('#srch', 'tourniquet'); await p.waitForTimeout(400);
  const rows = await p.locator('.sv-srow').evaluateAll(as => as.map(a => a.getAttribute('href')));
  const want = VIDEOS.filter(v => v.c === 'V-22').map(v => 'https://www.youtube.com/watch?v=' + v.id);
  ok('V9 search lists the procedure\'s videos', JSON.stringify(rows) === JSON.stringify(want), JSON.stringify(rows));
  await p.fill('#srch', 'V-25'); await p.waitForTimeout(400);
  ok('V9 a protocol number finds every video for it',
     (await p.locator('.sv-srow').count()) === VIDEOS.filter(v => v.c === 'V-25').length);
  await p.context().close(); }

/* V10 — each card opens its protocol */
{ const p = await open(390, 844, '#videos');
  await p.waitForSelector('.sv-card');
  const cards = await p.locator('.sv-card').evaluateAll(cs => cs.map(c => {
    const a = c.querySelector('.sv-proto');
    return { code: c.querySelector('.sv-code').textContent, href: a ? a.getAttribute('href') : null };
  }));
  const bad = cards.filter(c => {
    const e = PROTOCOLS.find(x => x.c === c.code) || PROTOCOLS.find(x => x.c === c.code.replace(/[A-Z]$/, ''));
    return !e || c.href !== 'protocols.html?p=' + e.p + (e.y != null ? '&y=' + e.y : '');
  });
  ok('V10 every card opens its own protocol in the viewer', bad.length === 0, JSON.stringify(bad.slice(0, 3)));
  await p.context().close(); }

/* V11 — accessibility */
console.log('\nV11 accessibility (axe-core)');
{ const axePath = join(ROOT, 'test/node_modules/axe-core/axe.min.js');
  if (!fs.existsSync(axePath)) ok('V11 axe-core is installed (cd test && npm install)', false);
  else {
    const AXE = await readFile(axePath, 'utf8');
    const found = [];
    for (const [label, w, h, setup] of [['phone, all', 390, 844, null], ['phone, PM + Q4', 390, 844, ['pm', '4']], ['Toughbook', 1366, 768, null]]) {
      const p = await open(w, h, '#videos');
      await p.waitForSelector('.sv-card');
      if (setup) { await p.click(`[data-svlvl="${setup[0]}"]`); await p.click(`[data-svq="${setup[1]}"]`); }
      await p.addScriptTag({ content: AXE });
      // Fonts are blocked in the sandbox, so contrast is measured on the fallback face; the colors are the same.
      const r = await p.evaluate(() => window.axe.run(document.getElementById('lv'), { resultTypes: ['violations'] }));
      r.violations.forEach(v => v.nodes.forEach(n => found.push(`${label}: ${v.id} ${n.target.join(' ')}`)));
      await p.context().close();
    }
    ok('V11 no violations on the Skills Videos tab', found.length === 0, found.slice(0, 6).join(' | '));
  } }

console.log(`\n==== ${pass} passed, ${fail} failed ====`);
if (fails.length) console.log('FAILURES:\n - ' + fails.join('\n - '));
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
