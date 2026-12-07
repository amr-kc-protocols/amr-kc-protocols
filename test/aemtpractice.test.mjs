/*
 * AEMT Midterm Practice — bank and page test
 * ------------------------------------------
 * Students use this to study for the course midterm, so:
 *   A1. every question is well formed: four distinct options, one answer, an
 *       explanation that doesn't point at an option letter (they're
 *       shuffled), and a source;
 *   A2. all 20 midterm chapters are covered, with enough questions in each;
 *   A3. the right answer isn't given away by being the longest option;
 *   A4. answers that depend on a guideline teach the current one (pinned
 *       below, so an edit can't quietly bring back older guidance);
 *   A5. the page loads clean and never scrolls sideways, down to 320px;
 *   A6. a mixed set of 50 draws from every chapter by the midterm's weights, explains
 *       every answer, scores by chapter, and reruns just the misses;
 *   A7. one chapter at a time works, and a run survives a reload;
 *   A8. it is linked from More, cached offline, and behind the crew login.
 *
 * Run:  cd test && npm install && node aemtpractice.test.mjs
 */
import http from 'http';
import fs from 'fs';
import vm from 'vm';
import { readFile } from 'fs/promises';
import { extname, join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0; const fails = [];
function ok(name, cond, extra) { if (cond) pass++; else { fail++; fails.push(name + (extra ? '  [' + extra + ']' : '')); }
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (!cond && extra ? '  [' + extra + ']' : '')); }

/* ── The bank, read the way the page reads it ─────────────────────── */
const src = await readFile(join(ROOT, 'aemt-practice-bank.js'), 'utf8');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(src + ';this.BANK = AXP_BANK; this.SECTIONS = AXP_SECTIONS;', ctx);
const { BANK, SECTIONS } = ctx;
const SEC = new Map(SECTIONS.map(s => [s.id, s.label]));
const byId = Object.fromEntries(BANK.map(q => [q.id, q]));

/* A1 — well formed */
{
  const bad = [], ids = new Set();
  for (const q of BANK) {
    const tag = q.id || '(no id)';
    if (typeof q.id !== 'string' || !q.id || ids.has(q.id)) bad.push(tag + ' id missing or repeated');
    ids.add(q.id);
    if (!SEC.has(q.sec)) bad.push(tag + ' unknown chapter ' + q.sec);
    else if (!q.id.startsWith(q.sec + '-')) bad.push(tag + ' id should start with its chapter');
    for (const f of ['q', 'exp', 'ref']) if (typeof q[f] !== 'string' || !q[f].trim()) bad.push(tag + ' no ' + f);
    if (!Array.isArray(q.opts) || q.opts.length !== 4) bad.push(tag + ' needs four options');
    else {
      if (q.opts.some(o => typeof o !== 'string' || !o.trim())) bad.push(tag + ' empty option');
      if (new Set(q.opts.map(o => o.trim().toLowerCase())).size !== 4) bad.push(tag + ' repeated option');
      if (q.opts.some(o => /^[A-D][.)]\s/.test(o))) bad.push(tag + ' option carries a letter');
      if (q.opts.some(o => /\b(all|none) of the above\b/i.test(o))) bad.push(tag + ' “all/none of the above”');
    }
    if (!Number.isInteger(q.ans) || q.ans < 0 || q.ans > 3) bad.push(tag + ' answer out of range');
    if (/\b(option|choice|answer)\s+[A-D]\b|\([A-D]\)/.test(q.exp)) bad.push(tag + ' explanation names an option letter');
    if (q.exp.length < 120) bad.push(tag + ' explanation too short to teach');
  }
  ok('A1 every question is well formed', bad.length === 0, bad.join('; '));
  const stems = BANK.map(q => q.q.trim().toLowerCase());
  ok('A1 no question is in the bank twice', new Set(stems).size === stems.length);
}

/* A2 — the midterm's 20 chapters */
{
  ok('A2 20 chapters', SECTIONS.length === 20, SECTIONS.length);
  ok('A2 chapter ids are unique', new Set(SECTIONS.map(s => s.id)).size === SECTIONS.length);
  const n = id => BANK.filter(q => q.sec === id).length;
  const thin = SECTIONS.filter(s => n(s.id) < 4).map(s => s.id + ':' + n(s.id));
  ok('A2 every chapter has at least 4 questions', thin.length === 0, thin.join());
  ok('A2 at least 250 questions in all', BANK.length >= 250, BANK.length);
  // Each chapter's weight on the midterm (195 questions), which the mixed set follows.
  const badMid = SECTIONS.filter(s => !Number.isInteger(s.mid) || s.mid < 1).map(s => s.id);
  ok('A2 every chapter carries its midterm weight', badMid.length === 0, badMid.join());
  ok('A2 the weights add up to the midterm\'s 195 questions', SECTIONS.reduce((t, s) => t + s.mid, 0) === 195);
  const short = SECTIONS.filter(s => Math.ceil(s.mid * 50 / 195) > n(s.id)).map(s => s.id);
  ok('A2 every chapter has enough questions for its share of a mixed 50', short.length === 0, short.join());
  // The bank should follow the midterm's blueprint: no chapter more than
  // 2 questions off its share of the bank's size.
  const skew = SECTIONS.filter(s => Math.abs(n(s.id) - s.mid * BANK.length / 195) > 2).map(s => `${s.id} ${n(s.id)} vs ${(s.mid * BANK.length / 195).toFixed(1)}`);
  ok('A2 each chapter is within 2 questions of its midterm share', skew.length === 0, skew.join('; '));
}

/* A3 — the longest option isn't a tell */
{
  const strictly = (q, pick) => { const L = q.opts.map(o => o.length), m = pick(...L); return L[q.ans] === m && L.filter(x => x === m).length === 1; };
  const longest = BANK.filter(q => strictly(q, Math.max)).length;
  ok('A3 the answer is the longest option in no more than a third of questions', longest / BANK.length <= 1 / 3, `${longest} of ${BANK.length}`);
  ok('A3 …and isn\'t never the longest either', longest >= BANK.length / 10, `${longest} of ${BANK.length}`);
  const pos = [0, 0, 0, 0]; BANK.forEach(q => pos[q.ans]++);
  ok('A3 answers are spread across positions in the bank', pos.every(n => n >= BANK.length / 8), pos.join());
}

/* A4 — current guidance, pinned */
{
  // [question id, text the right option must contain, text the explanation must contain]
  const PINS = [
    ['bls-1', '100 to 120', '2.4 inches'],                      // AHA 2025 compression rate and depth
    ['bls-2', '15:2', 'no longer recommend the two-finger'],    // AHA 2025 infant compressions
    ['airway-1', 'every 6 seconds', 'AHA'],                     // adult rescue breathing with a pulse
    ['neuro-1', 'clot', '4.5 hours'],                           // AHA/ASA 2019 thrombolysis window
    ['neuro-1', 'clot', '24 hours'],                            // DAWN / DEFUSE 3 thrombectomy
    ['neuro-3', '5 minutes', '2015'],                           // ILAE status epilepticus
    ['pharm-4', '48 hours', '24 hours of sildenafil'],          // ACC/AHA nitrates and PDE-5 inhibitors
    ['cardio-2', 'short of breath', 'below 90%'],               // oxygen in ACS
    ['resp-1', '88 to 92%', 'Never withhold oxygen'],           // titrated oxygen in COPD
    ['shock-3', 'tourniquet', 'aren’t recommended'],            // no pressure points or elevation
    ['wellness-1', 'peer support', 'debriefing isn’t recommended'],
    ['resp-6', 'slower breathing', 'Paper-bag rebreathing isn’t recommended'],
    ['bls-8', '1 breath every 6 s', 'continue without pauses'],          // advanced airway during CPR
    ['bls-12', 'Under 10 seconds', 'under 10 seconds'],                   // compression pauses
    ['bls-15', 'rescue breaths', '2024 AHA and AAP'],                     // drowning: CPR with breaths
    ['life-8', '74', '70 + (2 × age in years)'],                          // PALS hypotension
    ['meds-12', '0.3 mg', 'maximum single dose'],                         // pediatric IM epinephrine
    ['cardio-11', 'Recheck the blood pressure', 'SBP is 100 or higher'],  // AMR KC nitroglycerin
    ['medical-11', 'RR 24', '22 or more'],                                // qSOFA
    ['gi-15', 'less accurate', 'Cochrane'],                               // analgesia in abdominal pain
    ['wellness-7', 'placenta', '27 through 36'],                          // CDC Tdap in pregnancy
    ['wellness-9', 'nap', 'shorter than 24 hours'],                       // EMS fatigue guidelines
  ];
  for (const [id, opt, exp] of PINS) {
    const q = byId[id];
    ok(`A4 ${id}: answer has “${opt}”, explanation has “${exp}”`, !!q && q.opts[q.ans].includes(opt) && q.exp.includes(exp),
      q ? q.opts[q.ans] : 'missing');
  }
  const all = BANK.map(q => q.opts[q.ans]).join('\n');
  ok('A4 no answer recommends a paper bag, pressure points or a 30-minute seizure', !/paper bag|pressure point|30 minutes/i.test(all));
}

/* ── Browser ──────────────────────────────────────────────────────── */
const MIME = { '.html':'text/html', '.js':'text/javascript', '.json':'application/json', '.png':'image/png', '.css':'text/css' };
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

// The bank entry for the question on screen.
const current = p => p.evaluate(() => {
  const t = document.getElementById('qk-q').textContent;
  const q = AXP_BANK.find(x => x.q === t);
  return q ? { id: q.id, sec: q.sec, ans: q.ans } : null;
});
async function answerAll(p, n, wrong = () => false) {
  const seen = [];
  for (let i = 0; i < n; i++) {
    const q = await current(p);
    seen.push(q);
    await p.click(`.qk-opt[data-k="${wrong(i) ? (q.ans + 1) % 4 : q.ans}"]`);
    await p.waitForSelector('.qk-fb');
    await p.click('[data-act="next"]');
  }
  return seen;
}

/* A5 — loads clean, fits a phone */
for (const w of [320, 390, 1024]) {
  const c = await browser.newContext({ viewport: { width: w, height: 800 }, serviceWorkers: 'block' });
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(ORIGIN + '/aemt-practice.html');
  await p.waitForSelector('.qk-hero');
  const sx = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(`A5 start screen fits at ${w}`, (await sx()) <= 0);
  const clipped = await p.$$eval('.qk-level', els => els.filter(e => { const n = e.querySelector('.qk-level-name'), cs = getComputedStyle(e);
    return n.scrollWidth > e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); }).map(e => e.textContent));
  ok(`A5 mode names fit their buttons at ${w}`, clipped.length === 0, clipped.join());
  await p.click('[data-mode="section"]');
  ok(`A5 chapter picker fits at ${w}`, (await sx()) <= 0 && (await p.$$('#sec-pick option')).length === 20);
  await p.click('[data-act="start"]');
  await p.waitForSelector('.qk-opt');
  ok(`A5 question fits at ${w}`, (await sx()) <= 0);
  await p.click('.qk-opt >> nth=0');
  ok(`A5 feedback fits at ${w}`, (await sx()) <= 0);
  ok(`A5 no page errors at ${w}`, errs.length === 0, errs.join(' | '));
  await c.close();
}

/* A6 — a mixed set of 50, start to finish */
{
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(ORIGIN + '/aemt-practice.html');
  ok('A6 start screen counts the bank and chapters',
    new RegExp(BANK.length + '\\s*Questions').test(await p.textContent('.qk-stats')) && /20\s*Chapters/.test(await p.textContent('.qk-stats')));
  await p.click('[data-mode="mixed"]');
  await p.click('[data-act="start"]');
  await p.waitForSelector('.qk-opt');
  ok('A6 a mixed set is 50 questions', /Question 1 of 50/.test(await p.textContent('.qk-qmeta')));
  ok('A6 four options, lettered A–D', (await p.$$eval('.qk-key', k => k.map(e => e.textContent).join(''))) === 'ABCD');

  // First question: answer it wrong and look at the feedback.
  const q0 = await current(p);
  ok('A6 the chapter is shown on the question', (await p.textContent('.axp-sec')) === SEC.get(q0.sec));
  await p.click(`.qk-opt[data-k="${(q0.ans + 1) % 4}"]`);
  ok('A6 a wrong answer says so and shows the right one', /Not quite/.test(await p.textContent('.qk-fb')) && /Answer:/.test(await p.textContent('.qk-fb')));
  ok('A6 feedback explains and cites the source', (await p.textContent('.qk-fb p')) === byId[q0.id].exp && (await p.textContent('.qk-ref')) === byId[q0.id].ref);
  ok('A6 options lock after answering', (await p.$$eval('.qk-opt', b => b.every(x => x.disabled))));
  ok('A6 right option marked, wrong one marked', (await p.$$('.qk-opt.correct')).length === 1 && (await p.$$('.qk-opt.wrong')).length === 1);
  await p.click('[data-act="next"]');

  // Keyboard: a letter key answers.
  await p.waitForSelector('.qk-opt:not([disabled])');
  const q1 = await current(p);
  await p.keyboard.press('b');
  ok('A6 the B key answers', (await p.$$('.qk-opt[disabled]')).length === 4);
  const q1right = (await p.$$('.qk-opt.wrong')).length === 0;
  await p.click('[data-act="next"]');

  // The rest: miss every fifth one.
  const rest = await answerAll(p, 48, i => i % 5 === 0);
  const seen = [q0, q1, ...rest];
  ok('A6 50 different questions', new Set(seen.map(q => q.id)).size === 50);
  const per = {}; seen.forEach(q => per[q.sec] = (per[q.sec] || 0) + 1);
  const off = SECTIONS.filter(s => {
    const share = s.mid * 50 / 195, got = per[s.id] || 0;
    return got < Math.floor(share) || got > Math.ceil(share);
  }).map(s => `${s.id} ${per[s.id] || 0}`);
  ok('A6 every chapter gets its midterm share of the 50', off.length === 0, off.join());

  await p.waitForSelector('.qk-result');
  const misses = 1 + (q1right ? 0 : 1) + 10;
  ok('A6 the score is right', (await p.textContent('.qk-pct span')) === `${50 - misses} of 50`, await p.textContent('.qk-pct span'));
  ok('A6 a score by chapter, one row per chapter in the set', (await p.$$('.qk-cat-row')).length === Object.keys(per).length);
  ok('A6 every miss is listed with its explanation', (await p.$$('.qk-miss')).length === misses);
  const retry = await p.textContent('[data-act="missed"]');
  ok('A6 offers to practice just the misses', retry.includes(`Practice the ${misses} I missed`), retry);
  await p.click('[data-act="missed"]');
  await p.waitForSelector('.qk-opt');
  ok('A6 the retry is only the misses', new RegExp(`Question 1 of ${misses}`).test(await p.textContent('.qk-qmeta')));
  await answerAll(p, misses);
  await p.waitForSelector('.qk-result');
  ok('A6 a perfect retry has nothing left to miss', (await p.$$('.qk-miss')).length === 0 && (await p.$$('[data-act="missed"]')).length === 0);
  await p.click('[data-act="home"]');
  await p.click('[data-mode="mixed"]');
  const best = Math.round((50 - misses) / 50 * 100);
  ok('A6 the best score is kept for the mode, and the retry doesn\'t replace it',
    (await p.textContent('.qk-stats')).includes(best + '%'), await p.textContent('.qk-stats'));
  ok('A6 no page errors', errs.length === 0, errs.join(' | '));
  await c.close();
}

/* A7 — one chapter; resume after a reload */
{
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage();
  await p.goto(ORIGIN + '/aemt-practice.html');
  await p.click('[data-mode="section"]');
  await p.selectOption('#sec-pick', 'bls');
  const nBls = BANK.filter(q => q.sec === 'bls').length;
  ok('A7 the start button names the chapter', /BLS resuscitation/.test(await p.textContent('[data-act="start"]')));
  await p.click('[data-act="start"]');
  await p.waitForSelector('.qk-opt');
  ok('A7 a chapter run is that chapter\'s questions', new RegExp(`Question 1 of ${nBls}`).test(await p.textContent('.qk-qmeta')));
  const seen = await answerAll(p, 2);
  const q3 = await p.textContent('#qk-q');
  await p.click('.qk-opt >> nth=0');
  await p.reload();
  await p.waitForSelector('.qk-hero');
  const resume = await p.textContent('[data-act="resume"]');
  ok('A7 resume offers the chapter and the question you were on', /BLS resuscitation: question 3 of/.test(resume), resume);
  await p.click('[data-act="resume"]');
  ok('A7 the same question comes back, already answered', (await p.textContent('#qk-q')) === q3 && (await p.$$('.qk-fb')).length === 1);
  await p.click('[data-act="next"]');
  const more = await answerAll(p, nBls - 3);
  ok('A7 every question in the run is from the chapter', [...seen, ...more].every(q => q.sec === 'bls'));
  await p.waitForSelector('.qk-result');
  ok('A7 a one-chapter result has no by-chapter breakdown', (await p.$$('.qk-cat-row')).length === 0);
  await c.close();
}

/* A8 — wired in */
{
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  const sw = await readFile(join(ROOT, 'sw.js'), 'utf8');
  const page = await readFile(join(ROOT, 'aemt-practice.html'), 'utf8');
  ok('A8 linked from More', idx.includes("href:'aemt-practice.html'"));
  ok('A8 the More card gives the right question count', idx.includes(`sub:'${BANK.length} questions across 20 chapters`));
  ok('A8 the page and its bank are precached', sw.includes("'./aemt-practice.html'") && sw.includes("'./aemt-practice-bank.js'"));
  ok('A8 cache version bumped past v110', Number((sw.match(/amrkc-2026-v(\d+)/) || [])[1]) > 110);
  ok('A8 the crew login loads first', /<head>\s*<script src="auth-gate\.js"><\/script>/.test(page));
}

await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log(fails.map(f => '  - ' + f).join('\n')); process.exit(1); }
