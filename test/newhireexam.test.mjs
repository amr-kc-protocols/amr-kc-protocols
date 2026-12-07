/*
 * New Hire Exit Exam — bank and page test
 * ---------------------------------------
 * The exam is the last thing a new hire does in orientation, and its
 * certificate goes to the Clinical Educator, so:
 *   N1. every question is well formed: four distinct options, one answer, an
 *       explanation that doesn't point at an option letter (they're shuffled),
 *       a source, and a protocol page for every protocol question;
 *   N2. nothing comes from the Linn County or Topeka/Wabaunsee SOGs;
 *   N3. the levels are the right size, with an 80% pass mark;
 *   N4. the right answer isn't given away by being the longest option;
 *   N5. the page loads clean and never scrolls sideways, down to 320px;
 *   N6. an exam runs start to finish: SOG questions first, feedback and a
 *       protocol link after each answer, results, a certificate PDF, and a
 *       verification code the educator's check screen agrees with;
 *   N7. a run survives a reload, and a failing run gets no certificate;
 *   N8. it is linked from More, cached offline, and behind the crew login;
 *   N9. every protocol answer is backed by a sentence on the page the
 *       question links to, read from protocols-2026.pdf itself
 *       (newhireexam.evidence.mjs holds the sentences).
 *
 * Run:  cd test && npm install && node newhireexam.test.mjs
 */
import http from 'http';
import fs from 'fs';
import vm from 'vm';
import crypto from 'crypto';
import { readFile } from 'fs/promises';
import { extname, join, dirname, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0; const fails = [];
function ok(name, cond, extra) { if (cond) pass++; else { fail++; fails.push(name + (extra ? '  [' + extra + ']' : '')); }
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (!cond && extra ? '  [' + extra + ']' : '')); }

/* ── The bank, read the way the page reads it ─────────────────────── */
const src = await readFile(join(ROOT, 'new-hire-exam-bank.js'), 'utf8');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(src + ';this.BANK = NHX_BANK; this.LEVELS = NHX_LEVELS; this.PASS = NHX_PASS;', ctx);
const { BANK, LEVELS, PASS } = ctx;
const SOG = new Set(['ops', 'pmops']);
const all = Object.entries(BANK).flatMap(([b, qs]) => qs.map(q => ({ ...q, bank: b })));

/* N1 — well formed */
{
  const bad = [];
  for (const [b, qs] of Object.entries(BANK)) {
    const ids = new Set();
    for (const q of qs) {
      const tag = `${b}:${q.id}`;
      if (!Number.isInteger(q.id) || ids.has(q.id)) bad.push(tag + ' id missing or repeated');
      ids.add(q.id);
      for (const f of ['cat', 'q', 'exp', 'ref']) if (typeof q[f] !== 'string' || !q[f].trim()) bad.push(tag + ' no ' + f);
      if (!Array.isArray(q.opts) || q.opts.length !== 4) bad.push(tag + ' needs four options');
      else {
        if (q.opts.some(o => typeof o !== 'string' || !o.trim())) bad.push(tag + ' empty option');
        if (new Set(q.opts.map(o => o.trim().toLowerCase())).size !== 4) bad.push(tag + ' repeated option');
        if (q.opts.some(o => /^[A-D][.)]\s/.test(o))) bad.push(tag + ' option carries a letter');
      }
      if (!Number.isInteger(q.ans) || q.ans < 0 || q.ans > 3) bad.push(tag + ' answer out of range');
      if (/\b(option|choice|answer)\s+[A-D]\b|\([A-D]\)/.test(q.exp)) bad.push(tag + ' explanation names an option letter');
      if (SOG.has(b)) { if (!/^SOG \d{3}/.test(q.ref)) bad.push(tag + ' SOG question should cite an SOG'); }
      else if (!Number.isInteger(q.page) || q.page < 1 || q.page > 178) bad.push(tag + ' protocol question needs a PDF page (1–178)');
    }
  }
  ok('N1 every question is well formed', bad.length === 0, bad.join('; '));
  ok('N1 every bank has a topic on each question', all.every(q => q.cat.length <= 30), all.filter(q => q.cat.length > 30).map(q => q.cat).join());
}

/* N2 — KC Metro and Cass County only */
{
  const text = all.map(q => [q.q, ...q.opts, q.exp, q.ref].join(' ')).join('\n');
  const hits = text.match(/\b(Linn|Topeka|Wabaunsee|Mound City|Pleasanton|La Cygne|Shawnee County)\b/gi) || [];
  ok('N2 no Linn County or Topeka/Wabaunsee content', hits.length === 0, [...new Set(hits)].join());
  const refs = all.map(q => q.ref).join(' ');
  ok('N2 no Linn-only SOG (404, 416, 432) cited', !/SOG (404|416|432)\b/.test(refs));
  // Every SOG cited was checked by hand against the 4/1/2026 SOGs; these all
  // apply to KC Metro, Cass County or all of Kansas.
  const allowed = new Set(['108', '112', '116', '122', '402', '405', '406', '412', '415', '417', '425', '426', '431', '601']);
  const cited = [...new Set(all.filter(q => SOG.has(q.bank)).flatMap(q => q.ref.match(/\b\d{3}\b/g) || []))];
  ok('N2 SOG questions cite only the SOGs that were checked', cited.every(n => allowed.has(n)), cited.filter(n => !allowed.has(n)).join());
}

/* N3 — levels */
{
  const size = id => LEVELS.find(l => l.id === id).banks.reduce((n, b) => n + BANK[b].length, 0);
  ok('N3 three levels: EMT, AEMT, Paramedic', LEVELS.map(l => l.label).join() === 'EMT,AEMT,Paramedic');
  ok('N3 pass mark is 80%', PASS === 0.8);
  ok('N3 EMT exam is 35 questions', size('emt') === 35, size('emt'));
  ok('N3 AEMT exam is 36 questions', size('aemt') === 36, size('aemt'));
  ok('N3 Paramedic exam is 40 questions', size('pm') === 40, size('pm'));
  ok('N3 every level gets the operations SOGs and patient care policy', LEVELS.every(l => l.banks.includes('ops') && l.banks.includes('care')));
  ok('N3 only the Paramedic exam has the Paramedic banks', LEVELS.filter(l => l.banks.includes('pm') || l.banks.includes('pmops')).map(l => l.id).join() === 'pm');
  ok('N3 every bank is used by a level', Object.keys(BANK).every(b => LEVELS.some(l => l.banks.includes(b))));
}

/* N4 — the longest option isn't a tell */
{
  const strictly = (q, pick) => { const L = q.opts.map(o => o.length), m = pick(...L); return L[q.ans] === m && L.filter(x => x === m).length === 1; };
  const longest = all.filter(q => strictly(q, Math.max)).length;
  ok('N4 the answer is the longest option in no more than a third of questions', longest / all.length <= 1 / 3, `${longest} of ${all.length}`);
  ok('N4 …and isn\'t never the longest either', longest >= all.length / 10, `${longest} of ${all.length}`);
  const pos = [0, 0, 0, 0]; all.forEach(q => pos[q.ans]++);
  ok('N4 answers are spread across positions in the bank', pos.every(n => n >= all.length / 8), pos.join());
}

/* N9 — every protocol answer is on the page it links to */
{
  const { EVIDENCE } = await import('./newhireexam.evidence.mjs');
  const uid = q => q.bank + ':' + q.id;
  const proto = all.filter(q => !SOG.has(q.bank));
  const missing = proto.filter(q => !EVIDENCE[uid(q)]);
  ok('N9 every protocol question has source evidence', missing.length === 0, missing.map(uid).join());
  ok('N9 no evidence left over for a question that is gone', Object.keys(EVIDENCE).every(k => proto.some(q => uid(q) === k)));
  const drift = proto.filter(q => EVIDENCE[uid(q)] && EVIDENCE[uid(q)][0][0] !== q.page);
  ok('N9 each question links to the page its answer is on', drift.length === 0,
    drift.map(q => `${uid(q)} links p${q.page}, answer on p${EVIDENCE[uid(q)][0][0]}`).join('; '));

  // Read the signed PDF with the app's own pdf.js. In Node it warns that it
  // can't draw (no canvas); text extraction doesn't need to.
  const log = console.log;
  console.log = (...a) => { if (!/^Warning:/.test(String(a[0]))) log(...a); };
  try {
    const pdfjs = await import(pathToFileURL(join(ROOT, 'pdfjs/pdf.min.mjs')).href);
    pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(join(ROOT, 'pdfjs/pdf.worker.min.mjs')).href;
    const data = new Uint8Array(await readFile(join(ROOT, 'protocols-2026.pdf')));
    const doc = await pdfjs.getDocument({ data, isEvalSupported: false, verbosity: 0 }).promise;
    // pdf.js splits some hyphens with spaces ("III - 8"), so compare without them.
    const norm = t => t.replace(/\s+/g, ' ').replace(/\s*-\s*/g, '-');
    const pages = {};
    const text = async n => (pages[n] ??= norm((await (await doc.getPage(n)).getTextContent()).items.map(i => i.str).join(' ')));
    const notFound = [];
    for (const [k, ev] of Object.entries(EVIDENCE))
      for (const [p, t] of ev) if (p < 1 || p > doc.numPages || !(await text(p)).includes(norm(t))) notFound.push(`${k} p${p}: "${t}"`);
    console.log = log;
    ok('N9 every answer\'s source sentence is on its page in protocols-2026.pdf', notFound.length === 0, notFound.join(' | '));
    ok(`N9 checked ${Object.values(EVIDENCE).flat().length} sentences across ${Object.keys(pages).length} pages`, Object.keys(pages).length > 30);
    await doc.destroy();
  } finally { console.log = log; }
}

/* ── Browser ──────────────────────────────────────────────────────── */
const MIME = { '.html':'text/html', '.js':'text/javascript', '.json':'application/json', '.png':'image/png', '.css':'text/css', '.pdf':'application/pdf' };
const srv = http.createServer(async (q, r) => {
  try { const u = decodeURIComponent(q.url.split('?')[0]); const d = await readFile(join(ROOT, u === '/' ? 'index.html' : u));
    r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end('not found'); }
});
await new Promise(r => srv.listen(0, r));
const ORIGIN = `http://localhost:${srv.address().port}`;
const known = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const exe = process.env.CHROMIUM_PATH || (fs.existsSync(known) ? known : null);
let browser;
try { browser = await chromium.launch(exe ? { executablePath: exe } : {}); }
catch { browser = await chromium.launch(); }

// Picks the option with this original index on the current question.
const correctK = p => p.evaluate(() => {
  const t = document.getElementById('qk-q').textContent;
  for (const b of Object.keys(NHX_BANK)) for (const q of NHX_BANK[b]) if (q.q === t) return q.ans;
  return -1;
});
async function answerAll(p, n, wrongAt = new Set()) {
  const tags = [];
  for (let i = 0; i < n; i++) {
    const k = await correctK(p);
    tags.push(await p.textContent('.nhx-src'));
    const pick = wrongAt.has(i) ? (k + 1) % 4 : k;
    await p.click(`.qk-opt[data-k="${pick}"]`);
    await p.waitForSelector('.qk-fb');
    await p.click('[data-act="next"]');
  }
  return tags;
}
function ymd(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const code = (id, date, s, t, lv) => crypto.createHash('sha256').update(`${id}|${date}|${s}/${t}|${lv}|amrkc-nhx-2026`).digest('hex').slice(0, 8);

/* N5 — loads clean, fits a phone, on every screen */
for (const w of [320, 390, 1024]) {
  const c = await browser.newContext({ viewport: { width: w, height: 800 }, serviceWorkers: 'block' });
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(ORIGIN + '/new-hire-exam.html');
  await p.waitForSelector('.qk-hero');
  const sx = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`N5 start screen fits at ${w}`, (await sx()) <= 0);
  const clipped = await p.$$eval('.qk-level', els => els.filter(e => { const n = e.querySelector('.qk-level-name'), cs = getComputedStyle(e);
    return n.scrollWidth > e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); }).map(e => e.textContent));
  ok(`N5 level names fit their buttons at ${w}`, clipped.length === 0, clipped.join());
  await p.click('[data-level="pm"]');
  await p.click('[data-act="start"]');
  await p.waitForSelector('.qk-opt');
  ok(`N5 question fits at ${w}`, (await sx()) <= 0);
  await p.click('.qk-opt >> nth=0');
  ok(`N5 feedback fits at ${w}`, (await sx()) <= 0);
  await p.goto(ORIGIN + '/new-hire-exam.html#verify');
  await p.waitForSelector('#vf');
  ok(`N5 educator check fits at ${w}`, (await sx()) <= 0);
  ok(`N5 no page errors at ${w}`, errs.length === 0, errs.join(' | '));
  await c.close();
}

/* N6 — an EMT exam, start to certificate */
{
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  const p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(ORIGIN + '/new-hire-exam.html');
  await p.click('[data-level="emt"]');
  ok('N6 start screen shows 35 questions and 28 to pass', /35\s*Questions/.test(await p.textContent('.qk-stats')) && /28\s*Correct to pass/.test(await p.textContent('.qk-stats')));
  await p.click('[data-act="start"]');
  await p.waitForSelector('.qk-opt');
  ok('N6 four options, lettered A–D', (await p.$$eval('.qk-key', k => k.map(e => e.textContent).join(''))) === 'ABCD');

  // First question: answer it wrong and look at the feedback.
  const k0 = await correctK(p);
  await p.click(`.qk-opt[data-k="${(k0 + 1) % 4}"]`);
  ok('N6 a wrong answer says so and shows the right one', /Not quite/.test(await p.textContent('.qk-fb')) && /Answer:/.test(await p.textContent('.qk-fb')));
  ok('N6 feedback explains and cites the source', (await p.textContent('.qk-fb p')).length > 40 && (await p.textContent('.qk-ref')).length > 4);
  ok('N6 options lock after answering', (await p.$$eval('.qk-opt', b => b.every(x => x.disabled))));
  ok('N6 right option marked, wrong one marked', (await p.$$('.qk-opt.correct')).length === 1 && (await p.$$('.qk-opt.wrong')).length === 1);
  const first = await p.textContent('.nhx-src');
  await p.click('[data-act="next"]');

  // Keyboard: a letter key answers.
  await p.waitForSelector('.qk-opt:not([disabled])');
  await p.keyboard.press('b');
  ok('N6 the B key answers', (await p.$$('.qk-opt[disabled]')).length === 4);
  const second = await p.textContent('.nhx-src');
  await p.click('[data-act="next"]');

  const rest = await answerAll(p, 33);
  const tags = [first, second, ...rest];
  const firstProtocol = tags.indexOf('Protocol');
  ok('N6 the 18 SOG questions come first, then the 17 protocol questions',
    firstProtocol === 18 && tags.slice(18).every(t => t === 'Protocol'), tags.join(','));

  await p.waitForSelector('.qk-result');
  const res = await p.textContent('.qk-result');
  // Q1 was wrong; Q2 (key B) was right or wrong by chance.
  const score = Number((res.match(/(\d+) of 35/) || [])[1]);
  ok('N6 results show the score', score === 33 || score === 34, res);
  ok('N6 passed at 33 or 34 of 35', /Passed/.test(await p.textContent('#verdict')));
  ok('N6 results split SOG and protocol', /SOGs: operations and policy/.test(await p.textContent('main')) && /Medical protocols/.test(await p.textContent('main')));
  const missed = await p.$$('.qk-miss');
  ok('N6 the misses are listed for review', missed.length === 35 - score);
  const protoLinks = await p.$$eval('.qk-miss .nhx-open', a => a.map(x => x.getAttribute('href')));
  ok('N6 protocol links open the viewer at a page', protoLinks.every(h => /^protocols\.html\?p=\d+$/.test(h)), protoLinks.join());

  // Certificate: needs a name and ID.
  await p.click('#cf button[type="submit"]');
  ok('N6 the certificate asks for a name first', /name/i.test(await p.textContent('#cf-msg')));
  await p.fill('#cf-name', 'Test Newhire');
  await p.fill('#cf-id', 'E12345');
  await p.click('#cf button[type="submit"]');
  await p.waitForSelector('#cert-code');
  const date = ymd();
  const shown = (await p.textContent('#cert-code')).trim();
  ok('N6 the verification code matches SHA-256 of id|date|score/total|level|salt', shown === code('E12345', date, score, 35, 'emt'), shown);
  const mail = await p.getAttribute('#cert-mail', 'href');
  ok('N6 "Email the details" goes to the Clinical Educator with the code', mail.startsWith('mailto:jordan.jones@gmr.net?') && decodeURIComponent(mail).includes(shown) && decodeURIComponent(mail).includes('#verify'));

  const dl = p.waitForEvent('download');
  await p.click('[data-act="pdf"]');
  const file = await dl;
  ok('N6 the PDF is named for the exam and the person', /^New-Hire-Exit-Exam-EMT-Test-Newhire\.pdf$/.test(file.suggestedFilename()), file.suggestedFilename());
  const pdf = await p.evaluate(async () => {
    const b = window.__lastCert, d = await PDFLib.PDFDocument.load(b);
    const pg = d.getPage(0).getSize();
    return { head: String.fromCharCode(...b.slice(0, 5)), pages: d.getPageCount(), title: d.getTitle(), w: pg.width, h: pg.height };
  });
  ok('N6 the certificate is a one-page landscape PDF', pdf.head === '%PDF-' && pdf.pages === 1 && pdf.w === 792 && pdf.h === 612, JSON.stringify(pdf));
  ok('N6 the PDF is titled for the exam', pdf.title === 'New Hire Exit Exam: EMT certificate', pdf.title);
  const stored = await p.evaluate(() => localStorage.getItem('amrkc_nhx_v1'));
  ok('N6 the name and ID are not stored', !stored.includes('Newhire') && !stored.includes('E12345'));

  // Educator check agrees.
  await p.goto(ORIGIN + '/new-hire-exam.html#verify');
  await p.selectOption('#vf-level', 'emt');
  await p.fill('#vf-id', 'E12345');
  await p.fill('#vf-date', date);
  await p.fill('#vf-score', String(score));
  ok('N6 the check screen fills in the EMT total', (await p.inputValue('#vf-total')) === '35');
  await p.click('#vf button[type="submit"]');
  await p.waitForSelector('#vf-result');
  ok('N6 the educator check gives the same code', (await p.textContent('#vf-result')).trim() === shown);
  await p.selectOption('#vf-level', 'pm');
  await p.fill('#vf-total', '35');
  await p.click('#vf button[type="submit"]');
  await p.waitForFunction(s => document.getElementById('vf-result') && document.getElementById('vf-result').textContent !== s, shown);
  ok('N6 the same numbers at another level give another code', (await p.textContent('#vf-result')).trim() !== shown);

  // Back home, the pass is remembered and the certificate can be made again.
  await p.click('[data-act="home"]');
  await p.click('[data-level="emt"]');
  ok('N6 the start screen remembers the pass', /passed/i.test(await p.textContent('[data-level="emt"]')) && (await p.$$('[data-act="cert"]')).length === 1);
  await p.click('[data-act="cert"]');
  await p.fill('#cf-name', 'Test Newhire');
  await p.fill('#cf-id', 'E12345');
  await p.click('#cf button[type="submit"]');
  await p.waitForSelector('#cert-code');
  ok('N6 the saved pass makes the same certificate', (await p.textContent('#cert-code')).trim() === shown);
  ok('N6 no page errors', errs.length === 0, errs.join(' | '));
  await c.close();
}

/* N7 — resume after a reload; a failing run gets no certificate */
{
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage();
  await p.goto(ORIGIN + '/new-hire-exam.html');
  await p.click('[data-level="aemt"]');
  await p.click('[data-act="start"]');
  await p.waitForSelector('.qk-opt');
  await answerAll(p, 2);
  const q3 = await p.textContent('#qk-q');
  await p.click('.qk-opt >> nth=0');
  await p.reload();
  await p.waitForSelector('.qk-hero');
  const resume = await p.textContent('[data-act="resume"]');
  ok('N7 resume offers the question you were on', /question 3 of 36/.test(resume), resume);
  await p.click('[data-act="resume"]');
  ok('N7 the same question comes back, already answered', (await p.textContent('#qk-q')) === q3 && (await p.$$('.qk-fb')).length === 1);
  await p.click('[data-act="next"]');
  ok('N7 and the exam carries on', /Question 4 of 36/.test(await p.textContent('.qk-qmeta')));

  // Paramedic, every answer wrong.
  await p.goto(ORIGIN + '/new-hire-exam.html');
  await p.click('[data-level="pm"]');
  await p.click('[data-act="start"]');
  await p.waitForSelector('.qk-opt');
  await answerAll(p, 40, new Set(Array.from({ length: 40 }, (_, i) => i)));
  await p.waitForSelector('.qk-result');
  ok('N7 a failing run says how many it needed', /Not passed yet\. You need 32 of 40/.test(await p.textContent('#verdict')));
  ok('N7 a failing run gets no certificate form', (await p.$$('#cf')).length === 0);
  ok('N7 every miss is listed', (await p.$$('.qk-miss')).length === 40);
  await p.click('[data-act="home"]');
  await p.click('[data-level="pm"]');
  ok('N7 the start screen offers no certificate for a level not passed', (await p.$$('[data-act="cert"]')).length === 0);
  await c.close();
}

/* N8 — wired in */
{
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  const sw = await readFile(join(ROOT, 'sw.js'), 'utf8');
  const page = await readFile(join(ROOT, 'new-hire-exam.html'), 'utf8');
  ok('N8 linked from More', idx.includes("href:'new-hire-exam.html'"));
  ok('N8 the page and its bank are precached', sw.includes("'./new-hire-exam.html'") && sw.includes("'./new-hire-exam-bank.js'"));
  ok('N8 the PDF library is precached', sw.includes("'./pdf-lib.min.js'"));
  ok('N8 cache version bumped past v107', Number((sw.match(/amrkc-2026-v(\d+)/) || [])[1]) > 107);
  ok('N8 the crew login loads first', /<head>\s*<script src="auth-gate\.js"><\/script>/.test(page));
}

await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log(fails.map(f => '  - ' + f).join('\n')); process.exit(1); }
