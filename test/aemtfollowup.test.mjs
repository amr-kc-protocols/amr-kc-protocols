/*
 * AEMT Midterm Follow-Up — bank, privacy and page test
 * ----------------------------------------------------
 *   F1. every question is well formed, and the answer isn't given away by
 *       being the longest option;
 *   F2. no question repeats one in the public practice bank;
 *   F3. answers that depend on a guideline or AMR KC protocol are pinned;
 *   F4. the plans file is ciphertext, all one size, and no key, link list or
 *       blueprint is in the repository;
 *   F5. without a good link the page asks for one and shows no exam;
 *   F6. a run follows the plan, survives a reload and explains every answer;
 *       a retake reaches missed concepts the first run had no room for;
 *   F7. finishing gives a one-page certificate and email with no score;
 *   F8. nothing scrolls sideways at 320px, and the page works offline.
 *
 * The browser part uses a made-up plan, never a student's.
 * Run:  cd test && npm install && node aemtfollowup.test.mjs
 */
import http from 'http';
import fs from 'fs';
import vm from 'vm';
import { randomBytes, createHash, createCipheriv } from 'crypto';
import { execFileSync } from 'child_process';
import { readFile } from 'fs/promises';
import { extname, join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0; const fails = [];
function ok(name, cond, extra) { if (cond) pass++; else { fail++; fails.push(name + (extra ? '  [' + extra + ']' : '')); }
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (!cond && extra ? '  [' + extra + ']' : '')); }

const read = f => fs.readFileSync(join(ROOT, f), 'utf8');
const ctx = {};
vm.runInNewContext(['aemt-followup-bank.js', 'aemt-followup-plans.js', 'aemt-practice-bank.js'].map(read).join('\n'), ctx);
const { AFU_BANK: BANK, AFU_TOPICS: TOPICS, AFU_PLANS: PLANS, AXP_BANK: PRACTICE } = ctx;
const byId = Object.fromEntries(BANK.map(q => [q.id, q]));

/* F1 */
{
  const bad = [], next = {};
  for (const q of BANK) {
    next[q.sec] = (next[q.sec] || 0) + 1;
    if (q.id !== q.sec + '-' + next[q.sec]) bad.push(q.id + ' out of order (links refer to ids)');
    if (!TOPICS.some(t => t.id === q.sec)) bad.push(q.id + ' unknown topic');
    if (q.opts.length !== 4 || new Set(q.opts.map(o => o.trim().toLowerCase())).size !== 4) bad.push(q.id + ' needs four different options');
    if (q.opts.some(o => /\b(all|none) of the above\b/i.test(o))) bad.push(q.id + ' all/none of the above');
    if (!(Number.isInteger(q.ans) && q.ans >= 0 && q.ans < 4)) bad.push(q.id + ' answer out of range');
    if (q.exp.length < 120) bad.push(q.id + ' explanation too short');
    if (/\b(option|choice|answer)\s+[A-D]\b|\([A-D]\)/.test(q.exp)) bad.push(q.id + ' names an option letter');
    if (!q.ref.trim()) bad.push(q.id + ' no source');
  }
  ok('F1 every question is well formed', !bad.length, bad.join('; '));
  ok('F1 126 questions in 19 topics', BANK.length === 126 && TOPICS.length === 19, BANK.length + '/' + TOPICS.length);
  const only = (q, f) => { const L = q.opts.map(o => o.length), m = f(...L); return L[q.ans] === m && L.filter(x => x === m).length === 1; };
  const long = BANK.filter(q => only(q, Math.max)).length, short = BANK.filter(q => only(q, Math.min)).length;
  ok('F1 the answer is the longest option in no more than a third', long <= BANK.length / 3, long);
  ok('F1 the answer is the shortest option in no more than a third', short <= BANK.length / 3, short);
}

/* F2 */
{
  const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '');
  const old = new Set(PRACTICE.map(q => norm(q.q)));
  ok('F2 no question is copied from the practice bank', BANK.every(q => !old.has(norm(q.q))));
}

/* F3: [id, the right option contains, the explanation contains] */
for (const [id, opt, exp] of [
  ['wellness-3', 'every pregnancy', '27 through 36'],
  ['bls-1', '2 to 3 seconds', '20 to 30'],
  ['bls-2', 'every 6 seconds', 'no pause in compressions'],
  ['bls-7', '100 a minute', '100 to 120'],
  ['bls-8', 'at least 2 inches', '2.4'],
  ['medadmin-2', '3 mL', '0.1 mg/mL'],
  ['airway-6', 'bag-mask', 'contraindication'],
  ['shock-4', 'Hold off', 'without direction from a Paramedic or the DMO'],
  ['shock-10', 'breathing', 'SBP of 100'],
  ['cardio-9', '250 mL', 'without direction from a Paramedic or the DMO'],
  ['respiratory-8', 'Decompressing', 'needle decompression is a Paramedic skill'],
  ['endo-2', 'no stored glucose', 'glucagon is a Paramedic drug'],
]) {
  const q = byId[id];
  ok(`F3 ${id}: answer has “${opt}”, explanation has “${exp}”`, !!q && q.opts[q.ans].includes(opt) && q.exp.includes(exp), q && q.opts[q.ans]);
}

/* F4 */
{
  const ids = Object.keys(PLANS), sizes = new Set(ids.map(k => PLANS[k].length));
  ok('F4 plans are keyed by hash and all one size', ids.length > 0 && ids.every(k => /^[0-9a-f]{16}$/.test(k)) && sizes.size === 1);
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
  const leak = files.filter(f => /\.(html|js|mjs|json|md|csv|txt)$/.test(f) && fs.existsSync(join(ROOT, f)) &&
    (/#k=[A-Za-z0-9_-]{40,}/.test(read(f)) || /"retestConcepts"\s*:/.test(read(f))));
  ok('F4 no personal link or blueprint is in the repository', leak.length === 0, leak.join());
}

/* ── Browser ──────────────────────────────────────────────────────── */
const makePlan = plan => {
  const key = randomBytes(32), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv);
  const box = Buffer.concat([iv, c.update(JSON.stringify(plan).padEnd(4096)), c.final(), c.getAuthTag()]).toString('base64url');
  return { key: key.toString('base64url'), id: createHash('sha256').update(key).digest('hex').slice(0, 16), box };
};
// Three shock questions with five concepts missed; two legal with one missed.
const demo = makePlan({ n: { shock: 3, legal: 2 }, c: ['shock-1', 'shock-3', 'shock-5', 'shock-7', 'shock-9', 'legal-2'] });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer(async (q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  try {
    const d = u === '/aemt-followup-plans.js' ? `var AFU_PLANS = { '${demo.id}': '${demo.box}' };` : await readFile(join(ROOT, u === '/' ? 'index.html' : u));
    r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end('not found'); }
});
await new Promise(r => srv.listen(0, r));
const PAGE = `http://localhost:${srv.address().port}/aemt-followup.html`;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const errors = [];
const open = async (url, opts = {}) => {
  const c = await browser.newContext({ viewport: { width: 320, height: 640 }, serviceWorkers: 'block', acceptDownloads: true, ...opts });
  const p = await c.newPage(); p.on('pageerror', e => errors.push(String(e)));
  await p.goto(url); await p.waitForSelector('#main > *'); return p;
};
const wide = p => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const cur = p => p.evaluate(() => { const t = document.getElementById('qk-q').textContent, q = AFU_BANK.find(x => x.q === t); return { id: q.id, ans: q.ans, exp: q.exp }; });
async function run(p, wrong = () => false, stopAt = Infinity) {
  const ids = []; let explained = true, sideways = false;
  while (await p.$('#qk-q')) {
    if (ids.length >= stopAt) break;
    const q = await cur(p); ids.push(q.id);
    await p.click(`.qk-opt[data-k="${wrong(q.id) ? (q.ans + 1) % 4 : q.ans}"]`);
    if (!(await p.textContent('.qk-fb')).includes(q.exp)) explained = false;
    if (await wide(p)) sideways = true;
    await p.click('[data-act="next"]');
  }
  return { ids, explained, sideways };
}

/* F5 */
{
  let p = await open(PAGE);
  ok('F5 with no link, it asks for the personal link', /personal link/i.test(await p.textContent('#main')) && !(await p.$('[data-act="start"]')));
  await p.context().close();
  p = await open(PAGE + '#k=' + randomBytes(32).toString('base64url'));
  await p.waitForFunction(() => /didn’t work/.test(document.getElementById('main').textContent));
  ok('F5 a wrong link says so and shows no exam', !(await p.$('[data-act="start"]')));
  await p.context().close();
}

/* F6, F7 */
{
  const p = await open(PAGE + '#k=' + demo.key);
  await p.waitForSelector('[data-act="start"]');
  ok('F8 start screen fits 320px', !(await wide(p)));
  await p.click('[data-act="start"]');
  const a = await run(p, id => id.startsWith('legal'), 2);
  await p.goto(PAGE); await p.waitForSelector('[data-act="resume"]');
  ok('F6 the place is kept after a reload, even without the link', /question 3 of 5/.test(await p.textContent('[data-act="resume"]')));
  await p.click('[data-act="resume"]');
  const b = await run(p, id => id.startsWith('legal'));
  const first = a.ids.concat(b.ids), n = s => first.filter(i => i.startsWith(s)).length;
  ok('F6 the run has the plan\'s number from each topic', first.length === 5 && new Set(first).size === 5 && n('shock') === 3 && n('legal') === 2, first.join());
  const missed = ['shock-1', 'shock-3', 'shock-5', 'shock-7', 'shock-9'];
  ok('F6 missed concepts come first', first.filter(i => missed.includes(i)).length === 3 && first.includes('legal-2'), first.join());
  ok('F6 every answer is explained', a.explained && b.explained);
  ok('F8 questions fit 320px', !a.sideways && !b.sideways);
  ok('F8 results fit 320px', !(await wide(p)));

  await p.click('#cf button'); ok('F7 it asks for a name', /name/.test(await p.textContent('#cf-msg')));
  await p.fill('#cf-name', 'Test Student'); await p.click('#cf button'); await p.waitForSelector('.afu-cert');
  const shown = await p.textContent('#cert');
  ok('F7 the certificate on screen has no score', /Test Student/.test(shown) && !/%|score| of /i.test(shown), shown);
  await p.evaluate(() => { window.__mail = ''; HTMLAnchorElement.prototype.click = function () { if (this.href.startsWith('mailto:')) window.__mail = this.href; };
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); });
  await p.click('[data-act="send"]'); await p.waitForFunction(() => window.__mail);
  const mail = decodeURIComponent(await p.evaluate(() => window.__mail));
  ok('F7 the email names the student and has no score', /Test Student completed/.test(mail) && !/%|score/i.test(mail), mail);
  const pdf = await p.evaluate(async () => { const d = await PDFLib.PDFDocument.load(window.__lastCert); return { n: d.getPageCount(), t: d.getTitle(), len: window.__lastCert.length, b: Array.from(window.__lastCert) }; });
  if (process.env.CERT_OUT) fs.writeFileSync(process.env.CERT_OUT, Buffer.from(pdf.b));
  ok('F7 the PDF is one page', pdf.n === 1 && /certificate/.test(pdf.t));

  await p.click('[data-act="start"]');
  const c = await run(p);
  const left = missed.filter(i => !first.includes(i));
  ok('F6 a retake reaches the missed concepts not asked yet', left.length === 2 && left.every(i => c.ids.includes(i)), c.ids.join());
  ok('F6 a retake brings back what was wrong last time', c.ids.includes('legal-2'), c.ids.join());
  await p.click('[data-act="home"]');
  ok('F7 the certificate stays available from the start screen', !!(await p.$('[data-act="cert"]')));
  await p.context().close();
}

/* F8 */
{
  const sw = read('sw.js');
  ok('F8 the page and its files are saved for offline use', ['aemt-followup.html', 'aemt-followup-bank.js', 'aemt-followup-plans.js'].every(f => sw.includes(`'./${f}'`)));
  ok('F8 the page is behind the crew question', read('aemt-followup.html').includes('<script src="auth-gate.js"></script>'));
  ok('no page errors', errors.length === 0, errors.join('; '));
}

await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log(fails.join('\n')); process.exit(1); }
