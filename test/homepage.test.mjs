/*
 * Homepage — page test
 * --------------------
 * The Field Guide is installed on crew Toughbooks as well as phones, and it no
 * longer asks anyone to sign in. This suite defends both of those:
 *
 *   1. No sign-in. No name field, no employee number, and — the part that
 *      matters most — no code left in the page that posts either to an
 *      external endpoint. A UI that is merely hidden is not removed.
 *   2. It works on the screen it is actually opened on. At Toughbook widths
 *      the single phone column becomes a real grid instead of stretching into
 *      letterbox-shaped tiles, and nothing scrolls sideways at any width.
 *
 * Run:  cd test && npm install && npm test
 */
import http from 'http';
import fs from 'fs';
import { readFile } from 'fs/promises';
import { extname, join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'); // repo root
const MIME = { '.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.pdf':'application/pdf' };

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

// Screens the app is actually opened on: two Toughbook resolutions, a tablet,
// and a phone.
const SCREENS = [
  ['Toughbook 1366', 1366, 768],
  ['Toughbook 1024', 1024, 768],
  ['tablet 820',      820, 1180],
  ['phone 390',       390,  844],
];

async function home(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERR:' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/net::ERR/.test(m.text())) errs.push('CONSOLE:' + m.text()); });
  page._errs = errs;
  await page.goto(ORIGIN + '/index.html');
  await page.waitForTimeout(300);
  const gate = page.locator('text=I Understand');
  if (await gate.count()) { await gate.first().click(); await page.waitForTimeout(500); }
  await page.waitForSelector('.mast');
  return page;
}

/* H1 — the sign-in is gone from the page, not just hidden */
{ const p = await home(1366, 768);
  for (const sel of ['#home-lastname-input', '#home-empnum-input', '#home-name-save-btn',
                     '#home-name-edit-btn', '.home-name-form']) {
    ok(`H1 no ${sel}`, (await p.locator(sel).count()) === 0);
  }
  const body = (await p.locator('body').textContent()).toLowerCase();
  for (const phrase of ['set up your field guide', 'save profile', 'employee #', 'welcome back']) {
    ok(`H1 no "${phrase}" copy`, !body.includes(phrase));
  }
  ok('H1 nothing asks for a name', (await p.locator('input[type="text"]').count()) === 0);
  ok('H1 no errors rendering', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

/* H2 — and the code behind it is gone too, including the endpoint it posted to */
{ const src = await readFile(join(ROOT, 'index.html'), 'utf8');
  for (const gone of ['PROFILE_ENDPOINT', 'submitProfile', 'lookupProfile', 'saveProfileRemote',
                      'setProfile', 'clearProfile', 'profileConfigured']) {
    ok(`H2 ${gone} removed from source`, !src.includes(gone));
  }
  // The one that actually mattered: names and employee numbers were POSTed to
  // an Apps Script. Nothing on the homepage should reach that host any more.
  ok('H2 no Apps Script endpoint left in index.html',
     !/script\.google\.com/.test(src));
  ok('H2 no profile record written to storage', !/amrkc_profile/.test(src)); }

/* H3 — the masthead says whose guide this is, and nothing else */
{ const p = await home(1366, 768);
  ok('H3 masthead renders', await p.locator('.mast').isVisible());
  ok('H3 it names the guide', /Field Guide/.test(await p.locator('.mast-title').textContent()));
  ok('H3 it names the year', /2026/.test(await p.locator('.mast-title').textContent()));
  ok('H3 it names the medical director',
     /Deshmukh/.test(await p.locator('.mast-sub').textContent()));

  // It deliberately carries no inventory counts. "96 facilities" told a crew
  // nothing they could act on, and read as a statistic they had to decode.
  ok('H3 no count chips', (await p.locator('.mast-fact').count()) === 0);
  const mast = await p.locator('.mast').textContent();
  ok('H3 no inventory numbers in the masthead',
     !/\b\d{2,}\s*(medications|infusions|facilities)\b/i.test(mast), mast.trim().slice(0, 120));

  // Short enough that the trainings below it are on the first screen.
  const box = await p.locator('.mast').boundingBox();
  ok('H3 the masthead stays compact', box.height <= 120, Math.round(box.height) + 'px tall');
  await p.context().close(); }
{ // On a phone it used to take 157 px to repeat the header, which already
  // names AMR Kansas City, the guide and the medical director. Now it is a
  // band, and all six most-used protocols are on the first screen.
  const p = await home(390, 844);
  const box = await p.locator('.mast').boundingBox();
  ok('H3 on a phone the masthead is one band', box.height <= 80, Math.round(box.height) + 'px tall');
  ok('H3 and does not repeat the header\'s AMR Kansas City', !/AMR Kansas City/i.test(await p.locator('.mast').textContent()));
  const last = await p.locator('#lv .proto-tile').last().boundingBox();
  const nav = await p.locator('#nav').boundingBox();
  ok('H3 the six most-used protocols are on the first screen', await p.locator('#lv .proto-tile').count() === 6 && last.y + last.height <= nav.y,
     Math.round(last.y + last.height) + ' vs tab bar at ' + Math.round(nav.y));
  await p.context().close(); }

/* H4 — it lays out for the screen it is opened on */
for (const [label, w, h] of SCREENS) {
  const p = await home(w, h);
  const m = await p.evaluate(() => {
    const cols = (sel) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el).gridTemplateColumns.split(' ').length : 0;
    };
    const lv = document.getElementById('lv').getBoundingClientRect();
    return {
      // First strip is On shift, last is Keep learning.
      shift: cols('.stat-strip'),
      learn: (() => { const all = document.querySelectorAll('.stat-strip');
        return all.length ? getComputedStyle(all[all.length - 1]).gridTemplateColumns.split(' ').length : 0; })(),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      lvWidth: Math.round(lv.width),
      height: document.body.scrollHeight,
    };
  });
  ok(`H4 ${label}: no sideways scroll`, m.overflow <= 0, 'overflow=' + m.overflow);
  if (w >= 760) {
    ok(`H4 ${label}: shift tools go multi-column`, m.shift >= 3, m.shift + ' columns');
    ok(`H4 ${label}: learning tiles go multi-column`, m.learn >= 3, m.learn + ' columns');
    // Below the 1180px cap there is nothing to cap, so only assert the cap
    // itself — and that it actually bites on a screen wider than it.
    ok(`H4 ${label}: content never exceeds the 1180px cap`,
       m.lvWidth <= 1180, m.lvWidth + 'px of ' + w);
    if (w > 1180) {
      ok(`H4 ${label}: wide screen is capped, not stretched edge to edge`,
         m.lvWidth < w, m.lvWidth + 'px of ' + w);
    }
  } else {
    ok(`H4 ${label}: stays two-up on a phone`, m.shift === 2 && m.learn === 2,
       m.shift + ' / ' + m.learn + ' columns');
  }
  ok(`H4 ${label}: no errors`, p._errs.length === 0, p._errs.join('|'));
  await p.context().close();
}

/* H5 — one featured panel, and it is the newest. There used to be three, and
   the two older ones restated items already in More. The slot now belongs to
   whatever shipped last; when something newer arrives it takes the slot and
   the old one stays in More → Training. */
{ const wide = await home(1366, 768);
  const cards = await wide.locator('.feat-card').evaluateAll(els => els.map(e => {
    const b = e.getBoundingClientRect();
    return { href: e.getAttribute('href'), w: Math.round(b.width) };
  }));
  ok('H5 one featured panel on the homepage', cards.length === 1, JSON.stringify(cards));
  ok('H5 it is the newest training', cards[0] && cards[0].href === 'ekg-reading.html', JSON.stringify(cards));
  const lvW = await wide.evaluate(() => document.getElementById('lv').getBoundingClientRect().width);
  ok('H5 it takes the full width on a Toughbook', cards[0] && cards[0].w > lvW * 0.9,
     (cards[0] && cards[0].w) + ' of ' + Math.round(lvW));
  /* One "new" badge. This page already warned against leaving that on
     something a crew has had for a year. */
  const badges = await wide.locator('.feat-badge').allTextContents();
  ok('H5 exactly one panel claims to be new',
     badges.filter(t => /new/i.test(t)).length === 1, JSON.stringify(badges));
  ok('H5 nothing overflows sideways',
     await wide.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await wide.context().close();

  // On a phone the shift tools come first, then the training.
  const narrow = await home(390, 844);
  const order = await narrow.evaluate(() => {
    const shift = document.querySelector('.stat-strip'), feat = document.querySelector('.feat-card');
    return !!(shift && feat && (shift.compareDocumentPosition(feat) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
  ok('H5 on a phone the shift tools come before the training', order);
  await narrow.context().close(); }

/* H6 — nothing the homepage used to offer has been lost. Before the
   reorganization the homepage linked fifteen places. Six of them restated the
   tab bar, which is on screen the whole time; seven were also in More. Every
   one of the fifteen must still be on the homepage, on the tab bar, or listed
   in More — and the homepage must not restate the tab bar again. */
{ const p = await home(1366, 768);
  const TAB_BAR = ['calc', 'hosp', 'formulary', 'protocols', 'pcs', 'more'];
  const PAGES = ['lifepak-15.html', 'alaris-pump.html', 'med-math.html', 'vent-ltv1200.html',
                 'quiz-daily5.html', 'imagetrend-job-aid.html', 'narcotics-logging.html',
                 'https://gmrlearning.com/kansas/'];
  for (const t of TAB_BAR)
    ok(`H6 ${t} is on the tab bar`, (await p.locator(`#nav .nb[data-tab="${t}"]`).count()) === 1);
  const onHome = await p.evaluate(() =>
    [...document.querySelectorAll('#lv a[href]')].map(a => a.getAttribute('href')));
  // Home's Protocols section leads on to the rest of them, on their tab
  const restated = await p.evaluate((tabs) =>
    [...document.querySelectorAll('#lv [data-goto]')].filter(e => !e.closest('.home-sec')).map(e => e.dataset.goto)
      .filter(g => tabs.includes(g) && g !== 'more'), TAB_BAR);
  ok('H6 the homepage does not restate the tab bar', restated.length === 0, JSON.stringify(restated));

  await p.locator('#nav .nb[data-tab="more"]').click();
  await p.waitForTimeout(300);
  const onMore = await p.evaluate(() =>
    [...document.querySelectorAll('#lv a[href]')].map(a => a.getAttribute('href')));
  for (const href of PAGES)
    ok(`H6 ${href} is still reachable`, onHome.includes(href) || onMore.includes(href),
       'not on home or More');
  await p.locator('#nav .nb[data-tab="home"]').click();
  await p.waitForTimeout(300);

  // And the search still works, since it is the fastest route to a dose.
  await p.fill('#srch', 'adenosine');
  await p.waitForTimeout(400);
  ok('H6 search still returns results',
     (await p.locator('#lv').textContent()).toLowerCase().includes('adenosine'));
  await p.context().close(); }

/* H7 — installed devices get the new homepage */
{ const sw = await readFile(join(ROOT, 'sw.js'), 'utf8');
  // Compare the number, not the digits: a pattern for "12 to 99" failed at v100.
  const ver = Number((sw.match(/amrkc-2026-v(\d+)/) || [])[1]);
  ok('H7 cache version bumped past v11', ver > 11,
     (sw.match(/amrkc-2026-v\d+/) || [])[0]);
  ok('H7 the homepage is still precached', /'\.\/index\.html'/.test(sw)); }

/* H8 — the tab bar. Seven labels share the width of one phone, and a label
   that wraps makes its tab taller than the six beside it, which knocks the
   whole row out of line. Nothing may wrap and nothing may be cut off, down to
   the narrowest screen the guide is opened on. */
for (const [label, w] of [['320', 320], ['360', 360], ['390', 390], ['430', 430]]) {
  const p = await home(w, 844);
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#nav .nb')].map(n => {
    // Measure the label itself. On six tabs it is a bare text node beside the
    // icon; on the home key it is a span under the raised circle.
    const t = [...n.childNodes].find(c =>
      (c.nodeType === 3 && c.textContent.trim()) ||
      (c.nodeType === 1 && !c.classList.contains('nb-ic')
                        && !c.classList.contains('nb-home-circle')
                        && c.textContent.trim()));
    const r = document.createRange(); r.selectNodeContents(t);
    const rects = [...r.getClientRects()];
    const cs = getComputedStyle(n);
    const inner = n.getBoundingClientRect().width
                - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    return { label: t.textContent.trim(), lines: rects.length,
             text: rects[0] ? rects[0].width : 0, inner };
  }));
  ok(`H8 phone ${label}: every tab label stays on one line`,
     tabs.every(t => t.lines === 1),
     tabs.filter(t => t.lines !== 1).map(t => t.label).join(','));
  ok(`H8 phone ${label}: no tab label is cut off`,
     tabs.every(t => t.text <= t.inner + 0.5),
     tabs.filter(t => t.text > t.inner + 0.5)
         .map(t => `${t.label} ${t.text.toFixed(1)}>${t.inner.toFixed(1)}`).join(','));

  // The home key is lifted above the bar on a negative margin. Clipping its
  // tab to contain a label would slice the circle in half.
  const circle = await p.evaluate(() => {
    const c = document.querySelector('.nb-home-circle');
    const b = c.getBoundingClientRect();
    const nav = document.getElementById('nav').getBoundingClientRect();
    return { top: b.top, h: b.height, navTop: nav.top,
             clip: getComputedStyle(c.parentElement).overflow };
  });
  ok(`H8 phone ${label}: the home key is not clipped by its tab`,
     circle.clip === 'visible' && circle.top < circle.navTop,
     `overflow=${circle.clip} top=${Math.round(circle.top)} navTop=${Math.round(circle.navTop)}`);
  await p.context().close();
}

/* H9 — insets. An installed copy draws under the status bar and over the home
   indicator, so the fixed chrome has to take both. The detail header already
   did; the main header and the content pad did not. */
{ const src = await readFile(join(ROOT, 'index.html'), 'utf8');
  const rule = (sel) => {
    const m = src.match(new RegExp('\\n' + sel.replace(/[#.]/g, '\\$&') + '\\{[^}]*\\}'));
    return m ? m[0] : '';
  };
  ok('H9 the fixed header takes the top inset',
     /env\(safe-area-inset-top/.test(rule('#hdr')), rule('#hdr').slice(0, 120));
  ok('H9 content clears the home indicator as well as the tab bar',
     /padding-bottom:calc\([^)]*env\(safe-area-inset-bottom/.test(rule('#main')),
     rule('#main').slice(0, 160));
  ok('H9 the tab bar still takes the bottom inset',
     /env\(safe-area-inset-bottom/.test(rule('#nav'))); }

/* H10 — the sideways-scrolling strips say that they scroll. The scrollbar is
   hidden on both, so a card sliced by the viewport edge read as a rendering
   fault rather than as "there is more this way". */
{ const p = await home(390, 844);
  await p.click('.nb[data-tab="calc"]'); await p.waitForTimeout(400);
  const vt = await p.evaluate(() => {
    const g = document.querySelector('.vt-grid'); const cs = getComputedStyle(g);
    return { scrolls: g.scrollWidth > g.clientWidth + 1,
             layers: (cs.backgroundImage.match(/linear-gradient\(/g) || []).length,
             attach: cs.backgroundAttachment,
             padLeft: parseFloat(cs.paddingLeft),
             scrollLeft: g.scrollLeft };
  });
  ok('H10 the vital-target strip does scroll on a phone', vt.scrolls);
  ok('H10 and it is painted with edge fades', vt.layers === 4, vt.layers + ' layers');
  ok('H10 the fades are local/scroll, so each shows only where there is more',
     /local, *local, *scroll, *scroll/.test(vt.attach), vt.attach);
  // Nothing may auto-scroll the strip off its own left padding on load.
  ok('H10 the strip starts at its first card, not past it', vt.scrollLeft === 0, vt.scrollLeft);

  // The ventilator is under V-6 on the Protocols tab now
  await p.click('.nb[data-tab="protocols"]'); await p.waitForTimeout(300);
  await p.click('.pt-sec[data-ptsec="v"] summary'); await p.click('.pt-tool'); await p.waitForTimeout(400);
  const tabsBg = await p.evaluate(() => {
    const t = document.querySelector('.v6-tabs'); const cs = getComputedStyle(t);
    return { scrolls: t.scrollWidth > t.clientWidth + 1,
             layers: (cs.backgroundImage.match(/linear-gradient\(/g) || []).length };
  });
  ok('H10 the ventilator tab strip scrolls too', tabsBg.scrolls);
  ok('H10 and carries the same fades', tabsBg.layers === 4, tabsBg.layers + ' layers');
  await p.context().close(); }

/* H11 — the dose calculator on the screen it is opened on. On a Toughbook it
   was a 1180px band holding one input, four chips and a line of placeholder
   text, with the doses a screen below. The width now carries the doses. */
for (const [label, w, h] of SCREENS) {
  const p = await home(w, h);
  await p.click('.nb[data-tab="calc"]'); await p.waitForTimeout(400);
  await p.fill('#wt', '80'); await p.waitForTimeout(500);
  const m = await p.evaluate(() => {
    const box = (s) => { const e = document.querySelector(s); if (!e) return null;
      const b = e.getBoundingClientRect();
      return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    return { inputs: box('.calc-inputs'), chips: box('.age-row'), out: box('#calc-out'),
             chipCount: document.querySelectorAll('.age-btn').length,
             rows: document.querySelectorAll('.dose-tbl tr').length,
             vtScroll: (() => { const g = document.querySelector('.vt-grid');
               return g ? g.scrollWidth - g.clientWidth : -1; })(),
             overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  ok(`H11 ${label}: doses render for the weight`, m.rows > 5, m.rows + ' rows');
  ok(`H11 ${label}: the age chips survive the layout`, m.chipCount === 4, m.chipCount + ' chips');
  ok(`H11 ${label}: the chips sit under the weight, not on top of it`,
     m.chips.y >= m.inputs.y + m.inputs.h - 1 && m.chips.x === m.inputs.x,
     JSON.stringify({ inputs: m.inputs, chips: m.chips }));
  ok(`H11 ${label}: no sideways scroll`, m.overflow <= 0, 'overflow=' + m.overflow);
  if (w >= 760) {
    ok(`H11 ${label}: the doses come up beside the controls`,
       m.out.x > m.inputs.x + m.inputs.w && m.out.y <= m.inputs.y + 2,
       JSON.stringify({ inputs: m.inputs, out: m.out }));
    ok(`H11 ${label}: the vital targets stop being a scroller`,
       m.vtScroll <= 0, 'overflow=' + m.vtScroll);
  } else {
    ok(`H11 ${label}: the doses stack under the controls`,
       m.out.y > m.chips.y, JSON.stringify({ chips: m.chips, out: m.out }));
  }
  ok(`H11 ${label}: no errors`, p._errs.length === 0, p._errs.join('|'));
  await p.context().close();
}

/* H12 — More is an index, grouped by why a provider opened it, with a jump
   list at the top. Everything in it appears once. Moving within the guide is
   done by real buttons, so it works from a keyboard. */
for (const [label, w, h] of [['phone 390', 390, 844], ['Toughbook 1366', 1366, 768]]) {
  const p = await home(w, h);
  await p.locator('#nav .nb[data-tab="more"]').click();
  await p.waitForTimeout(300);

  const jumps = await p.locator('.more-jump [data-jump]').evaluateAll(els => els.map(e => e.dataset.jump));
  ok(`H12 ${label}: the jump list names six sections`, jumps.length === 6, JSON.stringify(jumps));
  const missing = await p.evaluate((ids) => ids.filter(id => !document.getElementById('more-' + id)), jumps);
  ok(`H12 ${label}: every jump has a section to land on`, missing.length === 0, JSON.stringify(missing));

  // Each jump lands its section just under the fixed header, not behind it.
  const hdrBottom = await p.evaluate(() => document.getElementById('hdr').getBoundingClientRect().bottom);
  const bad = [];
  for (const id of jumps) {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.locator(`.more-jump [data-jump="${id}"]`).click();
    await p.waitForTimeout(120);
    const top = await p.evaluate((i) => document.getElementById('more-' + i).getBoundingClientRect().top, id);
    const max = await p.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    const y = await p.evaluate(() => window.pageYOffset);
    // A section near the end cannot scroll higher than the page allows.
    if (!(top >= hdrBottom - 1 && (top <= hdrBottom + 40 || y >= max - 1))) bad.push(id + '@' + Math.round(top));
  }
  ok(`H12 ${label}: each jump lands its section below the header`, bad.length === 0,
     'header ' + Math.round(hdrBottom) + ': ' + bad.join(', '));

  const hrefs = await p.evaluate(() => [...document.querySelectorAll('#lv a[href]')].map(a => a.getAttribute('href')));
  const dupes = hrefs.filter((x, i) => hrefs.indexOf(x) !== i);
  ok(`H12 ${label}: nothing is listed twice`, dupes.length === 0, JSON.stringify(dupes));

  const empty = await p.evaluate(() => [...document.querySelectorAll('#lv .sec[id^="more-"]')]
    .filter(sec => { const n = sec.nextElementSibling; return !n || !n.querySelector('a,button'); })
    .map(sec => sec.id));
  ok(`H12 ${label}: no section is empty`, empty.length === 0, JSON.stringify(empty));

  const notButtons = await p.evaluate(() => [...document.querySelectorAll('#lv [data-goto]')]
    .filter(e => e.tagName !== 'BUTTON').map(e => e.tagName + ':' + e.dataset.goto));
  ok(`H12 ${label}: in-app entries are buttons`, notButtons.length === 0, JSON.stringify(notButtons));
  ok(`H12 ${label}: no sideways scroll`,
     await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok(`H12 ${label}: no errors`, p._errs.length === 0, p._errs.join('|'));
  await p.context().close();
}

/* H12 — the homepage tiles that point into More land on the right section. */
{ const p = await home(390, 844);
  for (const [sec, label] of [['cc', 'Critical Care Prep'], ['training', 'All training']]) {
    await p.locator('#nav .nb[data-tab="home"]').click();
    await p.waitForTimeout(250);
    await p.locator(`#lv [data-goto="more"][data-sec="${sec}"]`).click();
    await p.waitForTimeout(250);
    const m = await p.evaluate((id) => ({
      tab: location.hash,
      top: document.getElementById('more-' + id).getBoundingClientRect().top,
      hdr: document.getElementById('hdr').getBoundingClientRect().bottom,
    }), sec);
    ok(`H12 "${label}" opens More at that section`,
       m.tab === '#more' && m.top >= m.hdr - 1 && m.top <= m.hdr + 40, JSON.stringify(m));
  }
  // A keyboard user can reach and open an in-app tile.
  await p.locator('#nav .nb[data-tab="home"]').click();
  await p.waitForTimeout(250);
  await p.locator('#lv [data-goto="forms"]').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(250);
  ok('H12 the Caregiver tile opens from the keyboard', /#forms$/.test(await p.evaluate(() => location.hash)));
  await p.context().close(); }

/* H13 — on a phone the first screen holds the protocols: the most-used ones,
   whole, above the tab bar. The field guide is field tools first; the shift
   tools follow, and training sits below both under its own heading. */
{ const p = await home(390, 844);
  const m = await p.evaluate(() => {
    const nav = document.getElementById('nav').getBoundingClientRect().top;
    const fav = [...document.querySelectorAll('.proto-grid .proto-tile')];
    const shift = document.querySelector('.stat-strip');
    const div = document.querySelector('.home-div');
    const feat = document.querySelector('.feat-card');
    const after = (a, b) => !!(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
    return { nav: Math.round(nav), n: fav.length,
             bottoms: fav.map(t => Math.round(t.getBoundingClientRect().bottom)),
             hrefs: fav.map(t => t.getAttribute('href')),
             protoBeforeShift: after(fav[0], shift), shiftBeforeTraining: after(shift, div) && after(div, feat) };
  });
  ok('H13 six most-used protocols', m.n === 6, m.n);
  ok('H13 all of them fully on the first screen', m.bottoms.every(b => b <= m.nav), JSON.stringify(m));
  ok('H13 each opens the viewer at a page', m.hrefs.every(h => /^protocols\.html\?p=\d+/.test(h)), JSON.stringify(m.hrefs));
  ok('H13 protocols come before the shift tools', m.protoBeforeShift);
  ok('H13 training sits below the shift tools under its own heading', m.shiftBeforeTraining);
  await p.context().close(); }

/* H14 — the splash goes as soon as Home is drawn. It stayed a fixed 0.55 s
   more, then faded for 0.3 s: 0.85 s on every launch and every return from
   another page, over a page that was already there. */
for (const reduce of ['no-preference', 'reduce']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: reduce });
  await ctx.addInitScript(() => {
    window.__splash = {};
    document.addEventListener('DOMContentLoaded', () => {
      const l = document.getElementById('loading'); if (!l) return;
      new MutationObserver(() => {
        if (l.style.pointerEvents === 'none' && window.__splash.inert == null) window.__splash.inert = performance.now();
        if (l.style.display === 'none' && window.__splash.gone == null) window.__splash.gone = performance.now();
      }).observe(l, { attributes: true });
    });
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(ORIGIN + '/index.html?h14=' + reduce);
  await p.waitForTimeout(1200);
  const sp = await p.evaluate(() => ({ ...window.__splash,
    shown: getComputedStyle(document.getElementById('loading')).display,
    fade: getComputedStyle(document.getElementById('loading')).transitionDuration }));
  ok(`H14 (${reduce}) the splash stops catching taps once Home is drawn`, sp.inert != null, JSON.stringify(sp));
  ok(`H14 (${reduce}) and is gone within 0.25 s of that`, sp.gone != null && sp.gone - sp.inert <= 250, JSON.stringify(sp));
  ok(`H14 (${reduce}) and stays gone`, sp.shown === 'none', sp.shown);
  ok(`H14 (${reduce}) its fade is ${reduce === 'reduce' ? 'off' : 'short'}`, reduce === 'reduce' ? sp.fade === '0s' : parseFloat(sp.fade) <= 0.2, sp.fade);
  ok(`H14 (${reduce}) no errors`, errs.length === 0, errs.join('|'));
  await ctx.close();
}

console.log(`\n==== ${pass} passed, ${fail} failed ====`);
if (fails.length) console.log('FAILURES:\n - ' + fails.join('\n - '));
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
