/*
 * Getting around — page test
 * --------------------------
 * Four things a crew does without thinking, and each one used to go wrong:
 *
 *   N1. Back. Every page's "← Field Guide" link opened index.html, which is
 *       Home, so a quiz from More → Quizzes came back to the top of Home. In
 *       the installed iPhone app there is no browser Back button to fix it.
 *       Now the link opens index.html#back and the guide returns to the tab
 *       and the spot it was left at. Sub-pages inside the guide (Caregiver
 *       form, AEMT Check, Ask, Skills Videos) go back to the tab they were
 *       opened from, not a fixed one.
 *   N2. Medical control. The DMO screen opened on eight bullets of when to
 *       call; the steps started 600 px down and the backup line 1,550 px down.
 *       Whoever opens it has already decided to call, so the steps come first.
 *   N3. Search. "st lukes", "afib", "peds" and "ekg" found nothing, nor did
 *       the guide's own tools ("alaris", "signature"), while "rsi" listed nine
 *       nursing homes and hospitals because it sits inside "Nursing".
 *   N4. Offline. Three of Home's four On shift pages weren't saved for
 *       offline use, and with no signal a tap on one silently reloaded Home.
 *       The fourth, the Caregiver Signature Form, opened but could not make
 *       its PDF: jsPDF came from cdnjs, and sw.js never saves another site's
 *       script. It is kept in the repository now and saved up front.
 *   N5. Protocols. The guide's first job had no tab, and the header called it
 *       "PDF", while a whole tab went to one Paramedic-only protocol (V-6, the
 *       LTV 1200). Protocols now has that tab: the PDF, the six most used, and
 *       every protocol by section. The ventilator tool is a sub-page under
 *       V-6 (and in More, and found by search), and the header's Quiz button
 *       is a card in More → Quizzes, where the Protocol Quiz was missing.
 *   N6. Pages nothing linked to. The two-part EVOC Knowledge Quiz was on no
 *       menu, Part 1 did not lead to Part 2, and both pages' styles had been
 *       pasted through a word processor (var(–navy), ‘Barlow Condensed’), so
 *       the chosen module tab was invisible. It is in More → Quizzes, the parts
 *       link both ways, and no page's CSS carries typographic punctuation.
 *       The Impella & ECMO quiz, dropped from More in July, is gone.
 *
 * Run:  cd test && npm install && node navigation.test.mjs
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

async function newPage(sw = 'block') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: sw });
  const page = await ctx.newPage();
  page._errs = [];
  page.on('pageerror', e => page._errs.push(e.message));
  return page;
}
async function app(page, hash = '') {
  await page.goto(ORIGIN + '/index.html' + hash);
  const gate = page.locator('#disc-btn');
  if (await gate.isVisible().catch(() => false)) await gate.click();
  await page.waitForSelector('#lv > *');
  await page.waitForTimeout(150);
}
const tabLit = p => p.evaluate(() => [...document.querySelectorAll('#nav .nb.on')].map(b => b.dataset.tab).join());
const subBackText = p => p.locator('#lv .sub-back').first().textContent();

/* N1 — Back returns to where you were */
console.log('\nN1 back');
{ // Every page's link back into the guide goes to #back. protocols.html keeps
  // history.back(), which is already right; imagetrend's #ask / #forms links
  // lead forward to a screen, not back.
  const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).map(f => f)
    .concat(fs.readdirSync(join(ROOT, 'vta')).filter(f => f.endsWith('.html')).map(f => 'vta/' + f))
    .filter(f => !['index.html', 'protocols.html', 'offline.html'].includes(f));
  const plain = /(href=["']|location\.href\s*=\s*['"]|homeHref:\s*['"])(\.\.\/)?index\.html(#more)?["']/;
  const offenders = pages.filter(f => plain.test(fs.readFileSync(join(ROOT, f), 'utf8')));
  ok('N1 no page links back to plain index.html', offenders.length === 0, offenders.join());
  const linked = pages.filter(f => /index\.html#back/.test(fs.readFileSync(join(ROOT, f), 'utf8')));
  ok('N1 the pages link back to index.html#back', linked.length >= 30, linked.length + ' pages'); }

{ // More → Quizzes → PALS → "← Field Guide": back in More, at Quizzes
  const p = await newPage(); await app(p);
  await p.click('#nav .nb[data-tab="more"]'); await p.waitForSelector('.more-hub');
  await p.click('.more-jump [data-jump="quiz"]'); await p.waitForTimeout(150);
  const y = await p.evaluate(() => window.pageYOffset);
  await p.click('a.more-card[href="quiz-pals.html"]'); await p.waitForLoadState('domcontentloaded');
  ok('N1 the quiz opened', /quiz-pals\.html$/.test(p.url()), p.url());
  await p.click('a.back-link[href="index.html#back"]'); await p.waitForSelector('.more-hub');
  await p.waitForTimeout(150);
  const back = await p.evaluate(() => ({ hash: location.hash, y: window.pageYOffset }));
  ok('N1 back lands on More, not Home', back.hash === '#more', back.hash);
  ok('N1 at the same spot in More', y > 300 && Math.abs(back.y - y) <= 4, `left at ${y}, back at ${back.y}`);
  ok('N1 More is lit', await tabLit(p) === 'more');
  ok('N1 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

{ // Home → the featured EKG training → back: Home, not More
  const p = await newPage(); await app(p);
  await p.click('a.feat-card[href="ekg-reading.html"]'); await p.waitForLoadState('domcontentloaded');
  await p.click('a.hdr-back'); await p.waitForSelector('.mast');
  ok('N1 EKG training returns to Home', (await p.evaluate(() => location.hash)) === '#home');
  await p.context().close(); }

{ // A page opened straight from a link, with no visit to the guide: Home
  const p = await newPage();
  await p.goto(ORIGIN + '/med-math.html'); await p.click('a.hdr-back');
  await p.waitForSelector('#lv > *'); await p.waitForTimeout(150);
  ok('N1 with nowhere saved, back opens Home', (await p.evaluate(() => location.hash)) === '#home');
  ok('N1 and the address no longer says #back', !/#back/.test(p.url()));
  await p.context().close(); }

{ // Sub-pages go back to the tab they were opened from
  const p = await newPage(); await app(p);
  await p.evaluate(() => window.scrollTo(0, 600)); await p.waitForTimeout(100);
  const y = await p.evaluate(() => window.pageYOffset);
  await p.click('.stat-tile[data-goto="forms"]'); await p.waitForSelector('#cgf-form');
  ok('N1 Caregiver form from Home says "← Home"', /Home/.test(await subBackText(p)), await subBackText(p));
  ok('N1 and keeps Home lit', await tabLit(p) === 'home');
  ok('N1 its Back is a real button', await p.locator('#lv .sub-back').evaluate(b => b.tagName) === 'BUTTON');
  await p.click('#lv .sub-back'); await p.waitForSelector('.mast'); await p.waitForTimeout(100);
  const back = await p.evaluate(() => window.pageYOffset);
  ok('N1 Back returns to Home at the same spot', Math.abs(back - y) <= 4, `left at ${y}, back at ${back}`);

  await p.click('#nav .nb[data-tab="more"]'); await p.waitForSelector('.more-hub');
  await p.click('.more-jump [data-jump="forms"]'); await p.waitForTimeout(150);
  await p.click('.more-card[data-goto="ask"]'); await p.waitForSelector('.ask-wrap');
  ok('N1 Ask from More says "← More"', /More/.test(await subBackText(p)));
  ok('N1 and keeps More lit', await tabLit(p) === 'more');

  await p.click('#nav .nb[data-tab="home"]'); await p.waitForSelector('.mast');
  await p.click('.stat-tile.tile-loc'); await p.waitForSelector('#lc-q');
  ok('N1 AEMT Check from Home says "← Home"', /Home/.test(await subBackText(p)));
  await p.click('#lv .sub-back'); await p.waitForSelector('.mast');
  ok('N1 and returns Home', (await p.evaluate(() => location.hash)) === '#home');
  ok('N1 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

{ // Opened by address, a sub-page goes back to where it lives
  const p = await newPage(); await app(p, '#forms');
  ok('N1 #forms by address says "← More"', /More/.test(await subBackText(p)));
  await p.context().close(); }

/* N2 — Medical control: the steps first */
console.log('\nN2 medical control');
{ const p = await newPage(); await app(p);
  await p.click('#dmo-card'); await p.waitForSelector('#dv-body .fc-step');
  const m = await p.evaluate(() => {
    const body = document.getElementById('dv-body');
    const labels = [...body.querySelectorAll('.cl')].map(e => e.textContent.trim());
    const tel = body.querySelector('a[href^="tel:"]').getBoundingClientRect();
    const details = body.querySelector('details.fc-list');
    return { labels, telBottom: tel.bottom, vh: innerHeight,
      steps: [...body.querySelectorAll('.fc-n')].map(e => e.textContent.trim()).join(''),
      when: [...body.querySelectorAll('.cs')].find(s => /When to Contact/i.test(s.textContent)).querySelectorAll('li').length,
      baseOpen: details.open, baseCount: details.querySelectorAll('li').length };
  });
  ok('N2 the algorithm is the first section', m.labels[0] === 'Algorithm', m.labels.join(' / '));
  ok('N2 "when to contact" comes after it', m.labels.indexOf('When to Contact Medical Control') > 0, m.labels.join(' / '));
  ok('N2 all four steps, in order', m.steps === '1234', m.steps);
  ok('N2 the backup line is on the first screen of a 390×844 phone', m.telBottom <= m.vh, `bottom ${Math.round(m.telBottom)} of ${m.vh}`);
  ok('N2 every "when to contact" item is still there', m.when === 8, m.when + ' items');
  ok('N2 the base hospital list starts closed', m.baseOpen === false);
  ok('N2 and holds all 12', m.baseCount === 12, m.baseCount);
  await p.click('#dv-body details.fc-list summary');
  ok('N2 one tap opens it', await p.locator('#dv-body details.fc-list').evaluate(d => d.open));
  await p.context().close(); }

/* N3 — Search finds what crews type */
console.log('\nN3 search');
{ const p = await newPage(); await app(p);
  async function search(q) {
    await p.fill('#srch', q); await p.waitForTimeout(120);
    return p.evaluate(() => {
      const lv = document.getElementById('lv'), out = {}; let cur = null;
      for (const el of lv.querySelectorAll('.sec, .pr-row, .more-card, .pcs-row, .hm-card, .drug-card, .sv-srow, .lc-srow')) {
        if (el.classList.contains('sec')) { cur = el.textContent.trim(); out[cur] = []; continue; }
        if (cur) out[cur].push(el.textContent.replace(/\s+/g, ' ').trim());
      }
      out._count = lv.querySelector('.sec-sub') ? lv.querySelector('.sec-sub').textContent : lv.textContent.trim();
      return out;
    });
  }
  const has = (r, sec, re) => (r[sec] || []).some(t => re.test(t));
  const PCS = 'PCS / DOOR CODES', PR = 'PROTOCOLS', TOOLS = 'TOOLS, TRAINING & FORMS';

  for (const q of ['st lukes', 'st luke', 'st. luke\'s', 'saint lukes', 'lukes'])
    ok(`N3 "${q}" finds St. Luke's door codes`, has(await search(q), PCS, /St\. Luke/));
  ok('N3 "childrens" finds Children\'s Mercy', has(await search('childrens'), PCS, /Children.s Mercy/));
  ok('N3 "tmc" finds Truman', has(await search('tmc'), PCS, /Truman/));
  ok('N3 "afib" finds the A-fib protocol', has(await search('afib'), PR, /II-1.4/));
  ok('N3 "vtach" finds wide complex tachycardia', has(await search('vtach'), PR, /Wide Complex/));
  ok('N3 "peds" finds the pediatric protocols', has(await search('peds'), PR, /Pediatric/));
  let r = await search('ekg');
  ok('N3 "ekg" finds the 12-lead protocol', has(r, PR, /12-Lead ECG/));
  ok('N3 "ekg" finds EKG Rhythm Reading', has(r, TOOLS, /EKG Rhythm Reading/));
  ok('N3 "restraints" finds restraint application', has(await search('restraints'), PR, /Restraint/));
  ok('N3 "V-25" still finds V-25 by code', has(await search('V-25'), PR, /^V-25/));
  r = await search('ii-9');
  ok('N3 "ii-9" finds II-9, and only II-9', has(r, PR, /^II-9(?!\d)/) && r[PR].length === 1, JSON.stringify(r[PR]));
  r = await search('rsi');
  ok('N3 "rsi" no longer lists nursing homes', !r[PCS], JSON.stringify(r[PCS] || []));
  ok('N3 "rsi" finds intubation', has(r, PR, /Intubation/));
  ok('N3 "phed" still finds Levophed, inside the word', /Levophed/.test(JSON.stringify(await search('phed'))));
  ok('N3 "alaris" finds the Alaris training', has(await search('alaris'), TOOLS, /Alaris IV Pump/));
  ok('N3 "door" finds the door codes tab', has(await search('door'), TOOLS, /Door Codes/));
  ok('N3 "ibw" finds the ventilator calculator', has(await search('ibw'), TOOLS, /Ventilator Management/));

  // Every card in More can be found by its own name
  const titles = await p.evaluate(() => searchPlaces().map(o => searchText(o.title)));
  const missed = [];
  for (const t of titles) { const res = await search(t); if (!has(res, TOOLS, new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'))) missed.push(t); }
  ok('N3 every tool, training and form is found by name', missed.length === 0, missed.join(' | '));

  // Each abbreviation points at words the data still has
  const dead = await p.evaluate(() => {
    const texts = [].concat(PROTOCOLS.map(e => (e.c || '') + ' ' + e.t), D.hosp_meds.map(drugText),
      D.formulary.map(drugText), PCS_DATA.map(pcsText), searchPlaces().map(placeText));
    const hays = texts.map(searchHay), out = [];
    const live = t => { const n = searchNorm(t); return hays.some(h => h.indexOf(' ' + n) !== -1); };
    Object.keys(SEARCH_SYN).forEach(k => SEARCH_SYN[k].forEach(t => { if (!live(t)) out.push(k + '→' + t); }));
    Object.keys(SEARCH_WORD).forEach(k => { if (!live(SEARCH_WORD[k])) out.push(k + '→' + SEARCH_WORD[k]); });
    return out;
  });
  ok('N3 every abbreviation still finds something', dead.length === 0, dead.join(', '));

  // A result leads somewhere, and that place shows, not the search
  await search('signature');
  await p.click('#lv .more-card[data-goto="forms"]'); await p.waitForSelector('#cgf-form');
  ok('N3 a tool result opens the tool', await p.locator('#cgf-form').count() === 1);
  ok('N3 and clears the search', (await p.inputValue('#srch')) === '');
  await search('dmo');
  await p.click('#lv .more-card[data-opendmo]'); await p.waitForSelector('#dv-body .fc-step');
  ok('N3 "dmo" opens medical control', await p.locator('#dv-title').textContent() === 'Medical Control');
  await p.click('#bk'); await p.waitForTimeout(150);

  // What's typed is shown as text, never run
  await p.evaluate(() => { window.__ran = 0; });
  await search('<img src=x onerror="window.__ran=1">');
  await p.waitForTimeout(150);
  ok('N3 a typed tag is not run', await p.evaluate(() => window.__ran) === 0);
  ok('N3 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

/* N4 — Offline */
console.log('\nN4 offline');
const SW = fs.readFileSync(join(ROOT, 'sw.js'), 'utf8');
const ASSETS = (SW.match(/const ASSETS = \[([\s\S]*?)\];/) || [, ''])[1];
const cached = f => ASSETS.includes(`'./${f}'`);
{ const p = await newPage(); await app(p);
  // The first strip on Home is On shift
  const shift = await p.evaluate(() =>
    [...document.querySelector('.stat-strip').querySelectorAll('a[href]')].map(a => a.getAttribute('href')));
  ok('N4 Home has On shift pages to check', shift.length >= 3, shift.join());
  const missing = shift.filter(h => !cached(h));
  ok('N4 every On shift page on Home is saved for offline', missing.length === 0, missing.join());
  ok('N4 the offline notice is saved', cached('offline.html'));
  // The Caregiver form makes its PDF on the phone, on scene
  ok('N4 the Caregiver form\'s PDF library, letterhead and font are saved',
     ['jspdf.umd.min.js', 'amr-logo.png', 'fonts/KCFormSans-Bold.ttf'].every(cached));
  // Every page, not just the guide: Immunization Forms loaded jsPDF from cdnjs
  // after the Caregiver form stopped, so it could not make a PDF with no signal
  const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'))
    .concat(fs.readdirSync(join(ROOT, 'vta')).filter(f => f.endsWith('.html')).map(f => 'vta/' + f));
  const offsite = pages.flatMap(f => [...fs.readFileSync(join(ROOT, f), 'utf8').matchAll(/<script[^>]*\ssrc="((?:https?:)?\/\/[^"]+)"/g)]
    .map(m => f + ': ' + m[1]));
  ok(`N4 no page loads a script from another site (sw.js never saves one; ${pages.length} pages)`, pages.length >= 35 && offsite.length === 0, offsite.join(' | '));
  await p.context().close(); }

{ const p = await newPage('allow'); await app(p);
  await p.evaluate(() => navigator.serviceWorker.ready);
  let ready = false;
  for (let i = 0; i < 120 && !ready; i++) {
    ready = await p.evaluate(async () => {
      const ks = await caches.keys(); if (!ks.length) return false;
      const c = await caches.open(ks.find(k => /^amrkc-/.test(k)) || ks[0]);
      return !!(await c.match('./offline.html')) && !!(await c.match('./narcotics-logging.html'));
    });
    if (!ready) await p.waitForTimeout(250);
  }
  ok('N4 the service worker saved the pages', ready);
  await p.reload(); await p.waitForSelector('#lv > *');
  ok('N4 the page is under the service worker', await p.evaluate(() => !!navigator.serviceWorker.controller));
  await p.context().setOffline(true);

  for (const [href, name] of [['ift-call-guide.html', 'IFT Call Guide'], ['imagetrend-job-aid.html', 'ImageTrend'],
                              ['narcotics-logging.html', 'Narcotics Logging']]) {
    await app(p, '#home');
    await p.click(`.stat-strip a[href="${href}"]`); await p.waitForLoadState('domcontentloaded');
    const r = await p.evaluate(() => ({ home: !!document.querySelector('.mast'), title: document.title }));
    ok(`N4 offline, ${name} opens`, !r.home && !/^AMR KC Field Guide 2026$/.test(r.title) && !/Not saved/.test(r.title), r.title);
  }

  // The Caregiver Signature Form: fill it, sign it and save the PDF, offline
  await app(p, '#forms'); await p.waitForSelector('#cgf-date');
  ok('N4 offline, the Caregiver form has its PDF library', await p.evaluate(() => !!(window.jspdf && window.jspdf.jsPDF)));
  await p.evaluate(() => {
    document.getElementById('cgf-date').value = '2026-08-03';
    document.getElementById('cgf-case').value = 'KC-99812';
    document.getElementById('cgf-name-1').value = 'Jane Medic';
    const sel = document.getElementById('cgf-cert-1'); sel.value = sel.options[1].value;
    // A real PNG, as the signing pad makes one
    const c = document.createElement('canvas'); c.width = 600; c.height = 200;
    const g = c.getContext('2d'); g.lineWidth = 4; g.beginPath(); g.moveTo(40, 150); g.bezierCurveTo(150, 20, 300, 190, 560, 60); g.stroke();
    CGF_SIGS[0] = c.toDataURL('image/png');
  });
  await p.click('#cgf-submit');
  const made = await p.waitForSelector('#cgf-confirm', { state: 'visible', timeout: 20000 }).then(() => true, () => false);
  ok('N4 offline, the Caregiver form saves its PDF', made, await p.locator('#cgf-status').textContent().catch(() => ''));
  const pdf = await p.evaluate(async () => {
    const b = window.CGF_PDF && CGF_PDF.blob; if (!b) return null;
    const t = await b.text();
    return { head: t.slice(0, 5), size: b.size, images: (t.match(/\/Subtype \/Image/g) || []).length, font: /KCFormSans/.test(t) };
  });
  ok('N4 and it is a real PDF, not an empty one', pdf && pdf.head === '%PDF-' && pdf.size > 20000, JSON.stringify(pdf));
  ok('N4 with the letterhead and the signature in it', pdf && pdf.images >= 2, JSON.stringify(pdf));
  ok('N4 in the form\'s own font', pdf && pdf.font, JSON.stringify(pdf));

  await p.goto(ORIGIN + '/quiz-pals.html').catch(() => {});
  ok('N4 offline, a page not saved says so', /isn.t saved for offline/i.test(await p.locator('h1').textContent()));
  ok('N4 rather than reloading Home', await p.locator('.mast').count() === 0);
  ok('N4 its way back leads into the guide', (await p.locator('a.btn-main').evaluate(a => a.href)) === ORIGIN + '/index.html#back');
  await p.click('a.btn-main'); await p.waitForSelector('#lv > *');
  ok('N4 and the guide opens', await p.evaluate(() => !!document.getElementById('nav')));

  await p.goto(ORIGIN + '/vta/academy.html').catch(() => {});
  ok('N4 a page in a folder gets the notice too', /isn.t saved/i.test(await p.locator('h1').textContent().catch(() => '')));
  ok('N4 and its links still reach the guide', (await p.locator('a.btn-main').evaluate(a => a.href)) === ORIGIN + '/index.html#back');

  await p.goto(ORIGIN + '/protocols.html?p=12&y=500').catch(() => {});
  ok('N4 the protocol viewer still opens with its page number', await p.locator('h1:has-text("isn")').count() === 0
     && /protocols\.html/.test(p.url()));
  await p.context().close(); }

/* N5 — the Protocols tab */
console.log('\nN5 protocols tab');
// A fresh load each time: the guide reads its address only when it loads
let n5 = 0; const fresh = (p, hash) => app(p, '?n5=' + (++n5) + hash);
{ const p = await newPage(); await fresh(p, '#home');
  const bar = await p.$$eval('#nav .nb', bs => bs.map(b => b.dataset.tab).join());
  ok('N5 Protocols takes the Ventilator\'s place, and no other tab moves', bar === 'calc,hosp,formulary,home,protocols,pcs,more', bar);
  const hdr = await p.$$eval('#hdr .hlink', ls => ls.map(l => l.textContent.trim()).join());
  ok('N5 the header keeps DMO only', hdr === 'DMO', hdr);
  ok('N5 and has room for the medical director\'s whole name', await p.$eval('#hdr .hname .l2', e => e.scrollWidth <= e.clientWidth));

  // Home: the six most used, and a way to the rest
  ok('N5 Home keeps the six most-used protocols', await p.locator('#lv .proto-tile').count() === 6);
  ok('N5 Home no longer carries the section buttons', await p.locator('#lv [data-psec], #lv .proto-sec').count() === 0);
  await p.click('#lv .home-sec [data-goto="protocols"]'); await p.waitForTimeout(200);
  ok('N5 Home\'s "All protocols" opens the tab', (await tabLit(p)) === 'protocols' && /#protocols$/.test(p.url()), p.url());

  const t = await p.evaluate(() => ({
    pdf: document.querySelector('#lv .pt-pdf') && document.querySelector('#lv .pt-pdf').getAttribute('href'),
    fav: document.querySelectorAll('#lv .proto-tile').length,
    secs: [...document.querySelectorAll('#lv .pt-sec')].map(d => d.dataset.ptsec).join(),
    want: PROTOCOL_SECTIONS.filter(x => PROTOCOLS.some(e => e.s === x.id)).map(x => x.id).join(),
    closed: [...document.querySelectorAll('#lv .pt-sec')].every(d => !d.open),
    rows: [...document.querySelectorAll('#lv .pt-sec .pr-row')].map(a => a.getAttribute('href')),
    hrefs: PROTOCOLS.map(protoHref) }));
  ok('N5 the tab opens the signed PDF', t.pdf === 'protocols.html', t.pdf);
  ok('N5 with the six most used', t.fav === 6, t.fav);
  ok('N5 and a section for each of the PDF\'s', t.secs === t.want, t.secs);
  ok('N5 closed until tapped', t.closed);
  ok('N5 holding every protocol in the index, each at its own page', t.rows.length === t.hrefs.length && t.rows.every((h, i) => h === t.hrefs[i]),
     t.rows.length + ' of ' + t.hrefs.length);

  // The ventilator, under V-6
  await p.click('.pt-sec[data-ptsec="v"] summary');
  const next = await p.evaluate(() => { const r = [...document.querySelectorAll('.pr-row')].find(a => a.querySelector('.pr-code').textContent === 'V-6');
    return r && r.nextElementSibling && r.nextElementSibling.dataset.goto; });
  ok('N5 V-6 leads to the ventilator tool', next === 'vent', next);
  await p.evaluate(() => window.scrollTo(0, document.querySelector('.pt-tool').getBoundingClientRect().top + scrollY - 300));
  const y = await p.evaluate(() => scrollY);
  await p.click('.pt-tool'); await p.waitForTimeout(250);
  ok('N5 which opens', /#vent$/.test(p.url()) && await p.locator('#v6-ibw').count() === 1, p.url());
  ok('N5 with Protocols lit', (await tabLit(p)) === 'protocols', await tabLit(p));
  ok('N5 and a way back to it', (await subBackText(p)).trim() === '← Protocols', await subBackText(p));
  await p.click('#lv .sub-back'); await p.waitForTimeout(250);
  const back = await p.evaluate(() => ({ y: scrollY, open: document.querySelector('.pt-sec[data-ptsec="v"]').open }));
  ok('N5 Back returns to the same spot', Math.abs(back.y - y) <= 2, back.y + ' vs ' + y);
  ok('N5 with Procedures still open', back.open);
  await p.reload(); await p.waitForSelector('#lv > *');
  ok('N5 open sections stay open for the session', await p.evaluate(() => document.querySelector('.pt-sec[data-ptsec="v"]').open));

  await fresh(p, '#vent');
  ok('N5 #vent still opens the ventilator', await p.locator('#v6-ibw').count() === 1);
  ok('N5 and belongs under Protocols', (await tabLit(p)) === 'protocols' && (await subBackText(p)).trim() === '← Protocols');

  await fresh(p, '#more');
  ok('N5 More → On shift has the ventilator', await p.locator('#lv [data-goto="vent"]').count() === 1);
  await p.click('#lv [data-goto="vent"]'); await p.waitForTimeout(250);
  ok('N5 opened from More, it goes back to More', (await subBackText(p)).trim() === '← More' && (await tabLit(p)) === 'more');

  await fresh(p, '#more');
  const quiz = await p.evaluate(() => { const a = document.querySelector('#lv a[href="quiz.html"]');
    let sec = a; while (sec && !(sec.classList && sec.classList.contains('sec'))) sec = sec.previousElementSibling || sec.parentElement;
    return a ? (sec ? sec.id : 'no section') : null; });
  ok('N5 the Protocol Quiz is in More → Quizzes', quiz === 'more-quiz', quiz);

  // Search finds each place once
  for (const [q, sel, name] of [['ibw', '[data-goto="vent"]', 'the ventilator'], ['vent', '[data-goto="vent"]', 'the ventilator'],
                                ['protocol quiz', 'a[href="quiz.html"]', 'the Protocol Quiz'], ['protocols', '[data-goto="protocols"]', 'the Protocols tab'],
                                ['pdf', 'a[href="protocols.html"]', 'the PDF']]) {
    await fresh(p, '#home'); await p.fill('#srch', q); await p.waitForTimeout(200);
    const n = await p.locator('#lv ' + sel).count();
    ok(`N5 search "${q}" finds ${name}, once`, n === 1, n);
  }
  ok('N5 no script errors', p._errs.length === 0, p._errs.join(' | '));
  await p.context().close(); }

/* N6 — pages nothing linked to */
console.log('\nN6 unlinked pages');
{ const p = await newPage(); await app(p, '?n6=1#more');
  const evoc = await p.$$eval('#lv a.more-card[href="EVOC_Quiz.html"]', els => els.map(a =>
    [a.closest('.more-list') ? a.closest('.more-list').previousElementSibling.id : '', a.querySelector('.more-card-title').textContent]));
  ok('N6 More → Quizzes has the EVOC Knowledge Quiz, once', evoc.length === 1 && evoc[0][0] === 'more-quiz' && evoc[0][1] === 'EVOC Knowledge Quiz', JSON.stringify(evoc));
  await p.fill('#srch', 'evoc'); await p.waitForTimeout(250);
  ok('N6 search "evoc" finds it', await p.locator('#lv a[href="EVOC_Quiz.html"]').count() === 1);
  await p.goto(ORIGIN + '/EVOC_Quiz.html'); await p.waitForTimeout(300);
  ok('N6 Part 1 says it is part 1 of 2', /part 1 of 2/i.test(await p.locator('header').innerText()));
  ok('N6 Part 1 leads on to Part 2', await p.locator('a[href="EVOC_Quiz2.html"]').count() === 1);
  await p.goto(ORIGIN + '/EVOC_Quiz2.html'); await p.waitForTimeout(300);
  ok('N6 Part 2 leads back to Part 1', await p.locator('a[href="EVOC_Quiz.html"]').count() === 1);
  const tab = await p.$eval('.tab.active', t => { const s = getComputedStyle(t); return [s.backgroundColor, s.color]; });
  ok('N6 the chosen module tab can be seen (filled, not black on nothing)', tab[0] !== 'rgba(0, 0, 0, 0)', tab.join(' / '));
  ok('N6 the Impella & ECMO quiz is gone', !fs.existsSync(join(ROOT, 'quiz-impella-ecmo.html')));
  const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'))
    .concat(fs.readdirSync(join(ROOT, 'vta')).filter(f => f.endsWith('.html')).map(f => 'vta/' + f));
  const bad = pages.flatMap(f => [...fs.readFileSync(join(ROOT, f), 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
    .flatMap(m => (m[1].match(/var\(\s*[\u2013\u2014]|[\u2018\u2019\u201C\u201D]/g) || []).map(x => f + ' ' + x)));
  ok(`N6 no page's CSS has typographic dashes or curly quotes (${pages.length} pages)`, bad.length === 0, [...new Set(bad)].slice(0, 6).join(' | '));
  ok('N6 no script errors', p._errs.length === 0, p._errs.join(' | '));
  await p.context().close(); }

await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log('\nFailures:\n  ' + fails.join('\n  ')); process.exit(1); }
