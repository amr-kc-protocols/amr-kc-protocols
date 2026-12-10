/*
 * Independence 911 Quiz — bank and page test
 * ------------------------------------------
 * The quiz follows up the Independence mutual-aid class, and its certificate
 * goes to the Clinical Educator, so:
 *   I1. every question is well formed: four distinct options, one answer, an
 *       explanation that doesn't point at an option letter (they're shuffled),
 *       a source, and a real PDF page wherever a page is given;
 *   I2. nothing Independence hasn't confirmed yet is asked as if settled;
 *   I3. 25 questions with an 80% pass mark, every topic from the class;
 *   I4. the right answer isn't given away by being the longest option;
 *   I5. every KC protocol answer is backed by a sentence on the page the
 *       question links to, read from protocols-2026.pdf itself;
 *   I6. the page loads clean and never scrolls sideways, down to 320px;
 *   I7. a quiz runs start to finish: feedback after each answer, results by
 *       topic, a certificate PDF, and a verification code the educator's
 *       check screen agrees with;
 *   I8. a run survives a reload, and a failing run gets no certificate;
 *   I9. it is linked from More, cached offline, and behind the crew login.
 *
 * Run:  cd test && npm install && node independencequiz.test.mjs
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
const src = await readFile(join(ROOT, 'independence-quiz-bank.js'), 'utf8');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(src + ';this.BANK = INDEP_BANK; this.PASS = INDEP_PASS; this.VERSION = INDEP_VERSION;', ctx);
const { BANK, PASS, VERSION } = ctx;
const N = BANK.length;

/* I1 — well formed */
{
  const bad = [], ids = new Set();
  for (const q of BANK) {
    const tag = 'q' + q.id;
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
    if ('page' in q && (!Number.isInteger(q.page) || q.page < 1 || q.page > 178)) bad.push(tag + ' page must be a PDF page (1–178)');
    if ('page' in q && !/\bKC (VIII|TP|[IVX]+-)/.test(q.ref)) bad.push(tag + ' a page link needs a KC protocol in the ref');
  }
  ok('I1 every question is well formed', bad.length === 0, bad.join('; '));
  ok('I1 topics are short enough for the results bars', BANK.every(q => q.cat.length <= 30), BANK.filter(q => q.cat.length > 30).map(q => q.cat).join());
  ok('I1 the version is a date', /^\d{4}-\d{2}-\d{2}$/.test(VERSION), VERSION);
}

/* I2 — the open items stay open. Independence hasn't answered these yet
   (December 10, 2026); a question about them needs their answer first. */
{
  const text = BANK.map(q => [q.q, ...q.opts].join(' ')).join('\n');
  const open = [
    [/code 1|code 2|code 3|hot response|cold response|response mode/i, 'response modes'],
    [/cancel (a |the )?(responding )?ALS|release (a |the )?(responding )?ALS/i, 'who may cancel ALS'],
    [/release (a |the )?(responding )?(Police|IPD)/i, 'who may release Police'],
    [/(child|pediatric|infant|under 18).{0,40}(heart rate|breathing rate|systolic|vital)/i, 'pediatric vital ranges'],
    [/ePCR|chart.{0,20}Fire treated/i, 'ePCR when Fire treated first'],
    [/KCFD|Johnson County|MED-ACT|Med-Act/i, 'another agency\'s rules']
  ];
  const hits = open.filter(([re]) => re.test(text)).map(([, n]) => n);
  ok('I2 no question asks about an item Independence hasn\'t answered', hits.length === 0, hits.join());
  ok('I2 the quiz says what isn\'t covered yet', /Response modes and who may cancel a responding ALS unit are still being confirmed/
    .test(fs.readFileSync(join(ROOT, 'independence-quiz.html'), 'utf8')));
}

/* I3 — size and coverage */
{
  ok('I3 25 questions', N === 25, N);
  ok('I3 pass mark is 80%', PASS === 0.8);
  const cats = [...new Set(BANK.map(q => q.cat))];
  const want = ['Dispatch and radio', 'Scene safety', 'Fire, Police and crashes', 'ALS criteria', 'Wait or go',
    'Authority and handoff', 'Stroke and TCD', 'Refusals'];
  ok('I3 every class topic is asked, in class order', cats.join('|') === want.join('|'), cats.join('|'));
  ok('I3 at least two questions a topic', want.every(c => BANK.filter(q => q.cat === c).length >= 2));
}

/* I4 — the longest option isn't a tell */
{
  const strictly = q => { const L = q.opts.map(o => o.length), m = Math.max(...L); return L[q.ans] === m && L.filter(x => x === m).length === 1; };
  const longest = BANK.filter(strictly).length;
  ok('I4 the answer is the longest option in no more than a third of questions', longest / N <= 1 / 3, `${longest} of ${N}`);
  ok('I4 …and isn\'t never the longest either', longest >= N / 10, `${longest} of ${N}`);
  const pos = [0, 0, 0, 0]; BANK.forEach(q => pos[q.ans]++);
  ok('I4 answers are spread across positions in the bank', pos.every(n => n >= N / 8), pos.join());
}

/* I5 — every KC protocol answer is on the page it links to */
{
  // The sentence in protocols-2026.pdf that makes each linked answer right.
  const EVIDENCE = {
    13: [144, 'Assist ventilation with BVM if respiratory effort is inadequate.'],
    20: [137, 'Last known well (LKW) time is the most critical piece of information to obtain.'],
    22: [165, 'reason about the options, and communicate a consistent choice.']
  };
  const linked = BANK.filter(q => 'page' in q);
  ok('I5 every linked question has source evidence', linked.every(q => EVIDENCE[q.id]), linked.filter(q => !EVIDENCE[q.id]).map(q => q.id).join());
  ok('I5 no evidence left over', Object.keys(EVIDENCE).every(k => linked.some(q => String(q.id) === k)));
  const drift = linked.filter(q => EVIDENCE[q.id] && EVIDENCE[q.id][0] !== q.page);
  ok('I5 each question links to the page its answer is on', drift.length === 0, drift.map(q => `q${q.id} links p${q.page}`).join());
  const log = console.log;
  console.log = (...a) => { if (!/^Warning:/.test(String(a[0]))) log(...a); };
  try {
    const pdfjs = await import(pathToFileURL(join(ROOT, 'pdfjs/pdf.min.mjs')).href);
    pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(join(ROOT, 'pdfjs/pdf.worker.min.mjs')).href;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await readFile(join(ROOT, 'protocols-2026.pdf'))), isEvalSupported: false, verbosity: 0 }).promise;
    const norm = t => t.replace(/\s+/g, ' ').replace(/\s*-\s*/g, '-');
    const notFound = [];
    for (const [id, [p, t]] of Object.entries(EVIDENCE)) {
      const text = norm((await (await doc.getPage(p)).getTextContent()).items.map(i => i.str).join(' '));
      if (!text.includes(norm(t))) notFound.push(`q${id} p${p}: "${t}"`);
    }
    console.log = log;
    ok('I5 every answer\'s source sentence is on its page in protocols-2026.pdf', notFound.length === 0, notFound.join(' | '));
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

const PAGE = ORIGIN + '/independence-quiz.html';
const correctK = p => p.evaluate(() => {
  const t = document.getElementById('qk-q').textContent;
  for (const q of INDEP_BANK) if (q.q === t) return q.ans;
  return -1;
});
async function answerAll(p, n, wrongAt = new Set()) {
  const cats = [];
  for (let i = 0; i < n; i++) {
    const k = await correctK(p);
    cats.push(await p.textContent('.qk-cat'));
    await p.click(`.qk-opt[data-k="${wrongAt.has(i) ? (k + 1) % 4 : k}"]`);
    await p.waitForSelector('.qk-fb');
    await p.click('[data-act="next"]');
  }
  return cats;
}
function ymd(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const code = (id, date, s, t) => crypto.createHash('sha256').update(`${id}|${date}|${s}/${t}|indep|amrkc-indep-2026`).digest('hex').slice(0, 8);

/* I6 — loads clean, fits a phone, on every screen */
for (const w of [320, 390, 1024]) {
  const c = await browser.newContext({ viewport: { width: w, height: 800 }, serviceWorkers: 'block' });
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('.qk-hero');
  const sx = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`I6 start screen fits at ${w}`, (await sx()) <= 0);
  await p.click('[data-act="start"]');
  await p.waitForSelector('.qk-opt');
  ok(`I6 question fits at ${w}`, (await sx()) <= 0);
  await p.click('.qk-opt >> nth=0');
  ok(`I6 feedback fits at ${w}`, (await sx()) <= 0);
  await p.goto(PAGE + '#verify');
  await p.waitForSelector('#vf');
  ok(`I6 educator check fits at ${w}`, (await sx()) <= 0);
  ok(`I6 no page errors at ${w}`, errs.length === 0, errs.join(' | '));
  await c.close();
}

/* I7 — start to certificate */
{
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true });
  const p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  ok('I7 start screen shows 25 questions and 20 to pass', /25\s*Questions/.test(await p.textContent('.qk-stats')) && /20\s*Correct to pass/.test(await p.textContent('.qk-stats')));
  await p.click('[data-act="start"]');
  await p.waitForSelector('.qk-opt');
  ok('I7 four options, lettered A–D', (await p.$$eval('.qk-key', k => k.map(e => e.textContent).join(''))) === 'ABCD');

  const k0 = await correctK(p);
  await p.click(`.qk-opt[data-k="${(k0 + 1) % 4}"]`);
  ok('I7 a wrong answer says so and shows the right one', /Not quite/.test(await p.textContent('.qk-fb')) && /Answer:/.test(await p.textContent('.qk-fb')));
  ok('I7 feedback explains and cites the source', (await p.textContent('.qk-fb p')).length > 40 && (await p.textContent('.qk-ref')).length > 4);
  ok('I7 options lock after answering', await p.$$eval('.qk-opt', b => b.every(x => x.disabled)));
  ok('I7 right option marked, wrong one marked', (await p.$$('.qk-opt.correct')).length === 1 && (await p.$$('.qk-opt.wrong')).length === 1);
  await p.click('[data-act="next"]');

  await p.waitForSelector('.qk-opt:not([disabled])');
  await p.keyboard.press('b');
  ok('I7 the B key answers', (await p.$$('.qk-opt[disabled]')).length === 4);
  await p.click('[data-act="next"]');

  const cats = await answerAll(p, 23);
  ok('I7 the questions come in a mixed order', new Set(cats.slice(0, 8)).size >= 3, cats.slice(0, 8).join());

  await p.waitForSelector('.qk-result');
  const res = await p.textContent('.qk-result');
  const score = Number((res.match(/(\d+) of 25/) || [])[1]);
  ok('I7 results show the score', score === 23 || score === 24, res);
  ok('I7 passed at 23 or 24 of 25', /Passed/.test(await p.textContent('#verdict')));
  ok('I7 results break the score down by topic', /By topic/.test(await p.textContent('main')) && (await p.$$('.qk-cat-row')).length === 8);
  ok('I7 the misses are listed for review', (await p.$$('.qk-miss')).length === 25 - score);

  await p.click('#cf button[type="submit"]');
  ok('I7 the certificate asks for a name first', /name/i.test(await p.textContent('#cf-msg')));
  await p.fill('#cf-name', 'Test Medic');
  await p.fill('#cf-id', 'E54321');
  await p.click('#cf button[type="submit"]');
  await p.waitForSelector('#cert-code');
  const date = ymd();
  const shown = (await p.textContent('#cert-code')).trim();
  ok('I7 the verification code matches SHA-256 of id|date|score/total|indep|salt', shown === code('E54321', date, score, 25), shown);
  const mail = await p.getAttribute('#cert-mail', 'href');
  ok('I7 "Email the details" goes to the Clinical Educator with the code', mail.startsWith('mailto:jordan.jones@gmr.net?') && decodeURIComponent(mail).includes(shown) && decodeURIComponent(mail).includes('#verify'));

  const dl = p.waitForEvent('download');
  await p.click('[data-act="pdf"]');
  const file = await dl;
  ok('I7 the PDF is named for the quiz and the person', file.suggestedFilename() === 'Independence-911-Quiz-Test-Medic.pdf', file.suggestedFilename());
  const pdf = await p.evaluate(async () => {
    const b = window.__lastCert, d = await PDFLib.PDFDocument.load(b);
    const pg = d.getPage(0).getSize();
    return { head: String.fromCharCode(...b.slice(0, 5)), pages: d.getPageCount(), title: d.getTitle(), w: pg.width, h: pg.height };
  });
  ok('I7 the certificate is a one-page landscape PDF', pdf.head === '%PDF-' && pdf.pages === 1 && pdf.w === 792 && pdf.h === 612, JSON.stringify(pdf));
  ok('I7 the PDF is titled for the quiz', pdf.title === 'Independence 911 Quiz certificate', pdf.title);
  const stored = await p.evaluate(() => localStorage.getItem('amrkc_indep_v1'));
  ok('I7 the name and ID are not stored', !stored.includes('Medic') && !stored.includes('E54321'));

  await p.goto(PAGE + '#verify');
  await p.fill('#vf-id', 'E54321');
  await p.fill('#vf-date', date);
  await p.fill('#vf-score', String(score));
  ok('I7 the check screen fills in the total', (await p.inputValue('#vf-total')) === '25');
  await p.click('#vf button[type="submit"]');
  await p.waitForSelector('#vf-result');
  ok('I7 the educator check gives the same code', (await p.textContent('#vf-result')).trim() === shown);

  await p.click('[data-act="home"]');
  ok('I7 the start screen remembers the pass', /Passed/.test(await p.textContent('.qk-stats')) && (await p.$$('[data-act="cert"]')).length === 1);
  await p.click('[data-act="cert"]');
  await p.fill('#cf-name', 'Test Medic');
  await p.fill('#cf-id', 'E54321');
  await p.click('#cf button[type="submit"]');
  await p.waitForSelector('#cert-code');
  ok('I7 the saved pass makes the same certificate', (await p.textContent('#cert-code')).trim() === shown);
  ok('I7 no page errors', errs.length === 0, errs.join(' | '));
  await c.close();
}

/* I8 — resume after a reload; a failing run gets no certificate */
{
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage();
  await p.goto(PAGE);
  await p.click('[data-act="start"]');
  await p.waitForSelector('.qk-opt');
  await answerAll(p, 2);
  const q3 = await p.textContent('#qk-q');
  await p.click('.qk-opt >> nth=0');
  await p.reload();
  await p.waitForSelector('.qk-hero');
  const resume = await p.textContent('[data-act="resume"]');
  ok('I8 resume offers the question you were on', /question 3 of 25/.test(resume), resume);
  await p.click('[data-act="resume"]');
  ok('I8 the same question comes back, already answered', (await p.textContent('#qk-q')) === q3 && (await p.$$('.qk-fb')).length === 1);
  await p.click('[data-act="next"]');
  ok('I8 and the quiz carries on', /Question 4 of 25/.test(await p.textContent('.qk-qmeta')));

  // A run saved under an older bank version starts over instead of breaking.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('amrkc_indep_v1')); s.run.v = '2000-01-01'; localStorage.setItem('amrkc_indep_v1', JSON.stringify(s)); });
  await p.goto(PAGE);
  ok('I8 a run from an older bank is dropped', (await p.$$('[data-act="resume"]')).length === 0);

  await p.click('[data-act="start"]');
  await p.waitForSelector('.qk-opt');
  await answerAll(p, 25, new Set(Array.from({ length: 25 }, (_, i) => i)));
  await p.waitForSelector('.qk-result');
  ok('I8 a failing run says how many it needed', /Not passed yet\. You need 20 of 25/.test(await p.textContent('#verdict')));
  ok('I8 a failing run gets no certificate form', (await p.$$('#cf')).length === 0);
  ok('I8 every miss is listed', (await p.$$('.qk-miss')).length === 25);
  const links = await p.$$eval('.qk-miss .iq-open', a => a.map(x => x.getAttribute('href')));
  ok('I8 the KC protocol misses open the viewer at their page', links.length === 3 && links.every(h => /^protocols\.html\?p=\d+$/.test(h)), links.join());
  await p.click('[data-act="home"]');
  ok('I8 no certificate before a pass', (await p.$$('[data-act="cert"]')).length === 0);
  await c.close();
}

/* I9 — wired in */
{
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  const sw = await readFile(join(ROOT, 'sw.js'), 'utf8');
  const page = await readFile(join(ROOT, 'independence-quiz.html'), 'utf8');
  const quizList = (idx.match(/quiz:\s*\[([\s\S]*?)\n\s*\]/) || [])[1] || '';
  ok('I9 listed under More → Quizzes', quizList.includes("href:'independence-quiz.html'"));
  ok('I9 the page and its bank are precached', sw.includes("'./independence-quiz.html'") && sw.includes("'./independence-quiz-bank.js'"));
  ok('I9 the PDF library is precached', sw.includes("'./pdf-lib.min.js'"));
  ok('I9 cache version bumped past v119', Number((sw.match(/amrkc-2026-v(\d+)/) || [])[1]) > 119);
  ok('I9 the crew login loads first', /<head>\s*<script src="auth-gate\.js"><\/script>/.test(page));
  ok('I9 the way back goes to index.html#back', page.includes('href="index.html#back"'));
}

await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log(fails.map(f => '  - ' + f).join('\n')); process.exit(1); }
