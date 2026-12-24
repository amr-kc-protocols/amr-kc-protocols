/*
 * Protocol Quiz and Daily 5: question bank and page test
 * ------------------------------------------------------
 * quiz-bank.js feeds both quizzes. Crews learn care from it, so:
 *   Q1. every question is well formed, and none is asked twice;
 *   Q2. every question's source quote is still on its page in
 *       protocols-2026.pdf. When this fails after a protocol update, the
 *       questions it lists are the ones to recheck and rewrite;
 *   Q3. the right answer isn't given away by its length or its place;
 *   Q4. corrections from past reviews don't come back;
 *   Q5. the Daily 5 is the same for everyone at a level, changes daily and
 *       doesn't repeat until the list runs out; the mix favors misses;
 *   Q6. the Protocol Quiz runs, explains, saves, resumes and brings back misses;
 *   Q7. the Daily 5 keeps the streak people already had;
 *   Q8. both pages are clean for a screen reader and fit a small phone;
 *   Q9. both are wired into the app and saved offline.
 *
 * Run:  cd test && npm install && node quizbank.test.mjs
 */
import http from 'http';
import vm from 'vm';
import { readFile } from 'fs/promises';
import { extname, join, dirname, resolve } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0; const fails = [];
function ok(name, cond, extra) { if (cond) pass++; else { fail++; fails.push(name + (extra ? '  [' + extra + ']' : '')); }
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (!cond && extra ? '  [' + extra + ']' : '')); }

const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(await readFile(join(ROOT, 'quiz-bank.js'), 'utf8') + ';this.BANK = QUIZ_BANK; this.TOPICS = QUIZ_TOPICS;', ctx);
vm.runInContext(await readFile(join(ROOT, 'quiz-kit.js'), 'utf8'), ctx);
const { BANK, TOPICS } = ctx, KIT = ctx.window.QuizKit;
const ALL = Object.values(BANK).flat();
const byId = Object.fromEntries(ALL.map(q => [q.id, q]));
const LEVELS = { emt: ['emt'], aemt: ['emt', 'aemt'], pm: ['emt', 'aemt', 'pm', 'vent'] };
const pool = l => LEVELS[l].flatMap(b => BANK[b]);
const words = q => [q.q, q.a, ...q.x, q.exp].join(' ');

/* ── Q1: well formed ──────────────────────────────────────────────── */
{
  const bad = [], ids = new Set(), stems = new Set();
  ok('Q1 the four lists are there', Object.keys(BANK).join() === 'emt,aemt,pm,vent');
  for (const q of ALL) {
    if (!/^[a-z]+\d+$/.test(q.id || '') || ids.has(q.id)) bad.push(q.id + ' id missing or repeated');
    ids.add(q.id);
    const stem = q.q.toLowerCase().replace(/\W+/g, ' ').trim();
    if (stems.has(stem)) bad.push(q.id + ' asked twice'); stems.add(stem);
    for (const f of ['cat', 'q', 'a', 'exp', 'ref', 'src']) if (typeof q[f] !== 'string' || !q[f].trim()) bad.push(q.id + ' no ' + f);
    if (!TOPICS.includes(q.cat)) bad.push(q.id + ' unknown topic ' + q.cat);
    if (!Number.isInteger(q.page)) bad.push(q.id + ' no page');
    if (!Array.isArray(q.x) || q.x.length < 2 || q.x.length > 3) bad.push(q.id + ' needs two or three wrong answers');
    const opts = [q.a, ...q.x];
    if (new Set(opts.map(o => o.trim().toLowerCase())).size !== opts.length) bad.push(q.id + ' repeated choice');
    if (opts.some(o => /^[A-F][.)]\s|(all|none|both) of (the above|these)/i.test(o))) bad.push(q.id + ' lettered or "all of the above" choice');
    // The choices are shuffled, so nothing may point at a letter
    if (/\b(option|choice|answer)s? [A-F]\b|\([A-F]\)/.test(q.exp)) bad.push(q.id + ' explanation names a letter');
    if (q.exp.length < 30) bad.push(q.id + ' explanation too short to teach');
    if (/&\w+;|<\w/.test(words(q))) bad.push(q.id + ' has HTML in it');
  }
  ok(`Q1 all ${ALL.length} questions are well formed`, bad.length === 0, bad.join('; '));
  for (const [l, min] of [['emt', 100], ['aemt', 150], ['pm', 240]]) ok(`Q1 ${l} has at least ${min} questions`, pool(l).length >= min, String(pool(l).length));
}

/* ── Q2: the source is still in the protocols ─────────────────────── */
{
  const log = console.log;
  console.log = (...a) => { if (!/^Warning:/.test(String(a[0]))) log(...a); };
  try {
    const pdfjs = await import(pathToFileURL(join(ROOT, 'pdfjs/pdf.min.mjs')).href);
    pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(join(ROOT, 'pdfjs/pdf.worker.min.mjs')).href;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await readFile(join(ROOT, 'protocols-2026.pdf'))), isEvalSupported: false, verbosity: 0 }).promise;
    // Line breaks fall inside words and hyphens, so compare without either
    const norm = t => t.replace(/[\s\u00ad\-\u2010\u2011]+/g, '').toLowerCase(), pages = {}, gone = [];
    const text = async n => (pages[n] ??= norm((await (await doc.getPage(n)).getTextContent()).items.map(i => i.str).join(' ')));
    for (const q of ALL) if (q.page < 1 || q.page > doc.numPages || !(await text(q.page)).includes(norm(q.src))) gone.push(`${q.id} p${q.page}: "${q.src}"`);
    console.log = log;
    ok(`Q2 every quote is on its page in protocols-2026.pdf (${Object.keys(pages).length} pages read)`, gone.length === 0, gone.join(' | '));
    await doc.destroy();
  } finally { console.log = log; }
}

/* ── Q3: the answer isn't given away ──────────────────────────────── */
for (const [name, list] of [['EMT', BANK.emt], ['AEMT', BANK.aemt], ['Paramedic', [...BANK.pm, ...BANK.vent]]]) {
  const longest = list.filter(q => q.a.length > Math.max(...q.x.map(o => o.length))).length / list.length;
  ok(`Q3 ${name}: the longest choice is right about as often as chance`, longest < 0.34, Math.round(longest * 100) + '%');
}
{
  const over = ALL.filter(q => q.a.length > 20 && q.a.length > 1.5 * Math.max(...q.x.map(o => o.length)));
  ok('Q3 no right answer is far longer than the rest', over.length === 0, over.map(q => q.id).join());
  const at = [0, 0, 0, 0]; let n = 0;
  for (const q of ALL) if (q.x.length === 3 && KIT.optionOrder(q, () => 0).join() === KIT.optionOrder(q, () => 0.99).join()) { at[KIT.optionOrder(q).indexOf(0)]++; n++; }
  ok('Q3 number-only choices: the right one is in every position', n > 10 && at.every(c => c >= n * 0.12), at.join('/'));
  const up = KIT.optionOrder({ a: '1,800 liters', x: ['900 liters', '1,000 liters', '1,350 liters'] });
  ok('Q3 number-only choices go lowest to highest', up.join() === '1,2,3,0', up.join());
  const seen = new Set(); for (let i = 0; i < 80; i++) seen.add(KIT.optionOrder(byId.e1).indexOf(0));
  ok('Q3 other choices are shuffled', seen.size === 4);
}

/* ── Q4: corrections that must stay ───────────────────────────────── */
{
  const has = re => ALL.filter(q => re.test(words(q))).map(q => q.id).join();
  // III-8: EMTs give epinephrine 1:1,000 by auto-injector only; drawn up IM is AEMT and above
  ok('Q4 EMT epinephrine is the auto-injector only', /auto-injector only/.test(byId.e6.a) && /auto-injector/.test(byId.e42.a));
  ok('Q4 nothing teaches EMTs to draw up epinephrine', !BANK.emt.some(q => /draw|vial|IM inject/i.test(q.a) && /epinephrine/i.test(q.q + q.a)));
  ok('Q4 ARDS tidal volume is 6 mL/kg', /420 mL/.test(byId.v1.a));
  ok('Q4 no hyperventilation below 30', !ALL.some(q => /ETCO2 (20|25)/.test(q.a + q.exp) || /(20|25)[–-](25|30) mmHg/.test(q.a + q.exp)));
  // The signed 2026 protocols set 35–40 (II-10, V-6, VIII-D3), not 35–45
  ok('Q4 the ETCO2 target is 35–40', has(/35[–-]45/) === '', has(/35[–-]45/));
  ok('Q4 DMO isn\'t required for every intubation', !ALL.some(q => /DMO for (all|every) intubation/i.test(q.a + q.exp)));
  // III-23–25: the effect lasts 1–2 hours; VIII-G3: watch for 3–4
  ok('Q4 nebulized epinephrine wears off in 1–2 hours', /3–4 hours/.test(byId.p62.a) && /1–2 hours/.test(byId.p62.exp));
  // An AEMT may start a listed infusion on sending-physician orders (Medication Safety)
  ok('Q4 AEMT infusions: sending-physician orders and the KBEMS list', /sending-physician orders/.test(byId.a1.a) && /KBEMS/.test(byId.a1.a));
  ok('Q4 manual defibrillation isn\'t taught as EMT', !BANK.emt.some(q => /200 J|manual defib/i.test(q.a + q.exp)));
}

/* ── Q5: how questions are picked ─────────────────────────────────── */
{
  for (const l of ['emt', 'aemt', 'pm']) {
    const ids = pool(l).map(q => q.id), days = Math.floor(ids.length / 5), from = days * 400;
    const sets = Array.from({ length: days }, (_, i) => KIT.dailySet(ids, 5, from + i, l));
    ok(`Q5 ${l}: ${days} days without a repeat`, new Set(sets.flat()).size === days * 5 && sets.every(s => s.length === 5));
    ok(`Q5 ${l}: the same five on every phone`, KIT.dailySet([...ids].reverse(), 5, from + 3, l).join() === sets[3].join());
    ok(`Q5 ${l}: the next time round is in a new order`, KIT.dailySet(ids, 5, from + days, l).join() !== sets[0].join());
  }
  const p = pool('pm'), day = 20000, stats = {};
  p.forEach((q, i) => { if (i % 5 === 0) stats[q.id] = [1, 0, 0, day]; else if (i % 5 < 3) stats[q.id] = [1, 1, 1, day]; });
  let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;   // the same draws every run
  let missed = 0, known = 0, most = 0; const own = Object.fromEntries([...BANK.pm, ...BANK.vent].map(q => [q.id, 1])); let mine = 0;
  for (let i = 0; i < 300; i++) {
    const set = KIT.pickMix(p, 10, stats, own, day, rnd);
    if (set.length !== 10 || new Set(set).size !== 10) { missed = -1e9; }
    const by = {}; for (const q of set) { by[q.cat] = (by[q.cat] || 0) + 1; mine += own[q.id] || 0; const s = stats[q.id]; if (s) s[2] ? known++ : missed++; }
    most = Math.max(most, ...Object.values(by));
  }
  ok('Q5 a mixed quiz favors missed questions over known ones', missed > known * 3, `${missed} missed, ${known} known`);
  ok('Q5 no topic takes over a mixed quiz', most <= 2, String(most));
  const share = (BANK.pm.length + BANK.vent.length) / p.length;
  ok('Q5 a Paramedic gets more than an even share of Paramedic questions', mine / 3000 > share * 1.3, `${mine} of 3000, even share ${Math.round(share * 3000)}`);
}

/* ── Browser ──────────────────────────────────────────────────────── */
const MIME = { '.html':'text/html', '.js':'text/javascript', '.json':'application/json', '.png':'image/png', '.css':'text/css', '.pdf':'application/pdf' };
const srv = http.createServer(async (q, r) => {
  try { const u = decodeURIComponent(q.url.split('?')[0]); const d = await readFile(join(ROOT, u === '/' ? 'index.html' : u));
    r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end('not found'); }
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const ORIGIN = 'http://127.0.0.1:' + srv.address().port;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const axe = await readFile(join(ROOT, 'test/node_modules/axe-core/axe.min.js'), 'utf8');

const errs = [];
async function open(url, { seed, width = 390, now } = {}) {
  const c = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', timezoneId: 'America/Chicago' });
  if (seed) await c.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const k in s) localStorage.setItem(k, s[k]); } }, seed);
  const p = await c.newPage();
  if (now) await p.clock.setFixedTime(new Date(now));
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(ORIGIN + url); await p.waitForSelector('.qk-hero');
  return p;
}
const get = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k);
const current = async p => { const t = await p.textContent('#qk-q'); return ALL.find(q => q.q === t); };
async function answer(p, right) {
  await p.waitForSelector('.qk-opt:not([disabled])');
  const q = await current(p);
  await p.tap(`.qk-opt[data-k="${right ? 0 : 1}"]`); await p.waitForSelector('.qk-fb');
  return q;
}
async function run(p, plan) { const qs = []; for (const r of plan) { qs.push(await answer(p, r)); await p.tap('[data-act="next"]'); } return qs; }
async function clean(p, name) {
  await p.evaluate(axe);
  const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'], rules: { region: { enabled: false } } }))
    .violations.map(v => v.id + ': ' + v.nodes.map(n => n.target).slice(0, 3).join(' ')));
  ok(`Q8 axe is clean: ${name}`, v.length === 0, v.join(' | '));
}
async function fits(p, name) {
  const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll('button,a')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.height < 43.5 || b.width < 43.5); }).map(e => e.textContent.trim().slice(0, 30)),
    cut: [...document.querySelectorAll('button b,button span,.qk-q')].filter(e => { const b = e.getBoundingClientRect(), o = (e.closest('button') || document.body).getBoundingClientRect(); return b.width && !e.matches('.qk-meter') && (b.right > o.right + .5 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'); }).map(e => e.textContent.trim().slice(0, 30)) }));
  ok(`Q8 fits: ${name}`, r.over <= 0 && !r.small.length && !r.cut.length, JSON.stringify(r));
}

/* ── Q6: the Protocol Quiz ────────────────────────────────────────── */
{
  const p = await open('/quiz.html', { seed: { amrkc_quiz_v2: JSON.stringify({ lastLevel: 'aemt', missed: { aemt: ['emt:3'] }, best: {} }) } });
  ok('Q6 opens at the level last used, even from the old quiz', await p.getAttribute('[data-level="aemt"]', 'aria-pressed') === 'true');
  ok('Q6 nothing from the old questions is carried over as missed', !(await p.$('[data-focus="missed"]')) && !(await get(p, 'amrkc_quiz_v2')));
  for (const l of ['emt', 'aemt', 'pm']) ok(`Q6 the ${l} button shows its question count`, (await p.textContent(`[data-level="${l}"] .qk-level-sub`)) === pool(l).length + ' questions');
  await p.tap('[data-level="pm"]');
  ok('Q6 every topic is offered with its count', (await p.$$eval('.qk-topic:not(.wide)', t => t.map(e => e.getAttribute('data-focus') + ':' + e.querySelector('span').textContent))).join() ===
    TOPICS.map(t => `${t}:0 of ${pool('pm').filter(q => q.cat === t).length} right`).join());

  await p.tap('[data-act="start"]');
  ok('Q6 ten questions unless you ask for more', /Question 1 of 10/.test(await p.textContent('.qk-qmeta')));
  const q1 = await answer(p, false);
  const fb = await p.textContent('.qk-fb');
  ok('Q6 a wrong answer shows the right one and why', /Not quite/.test(fb) && fb.includes('Answer: ' + q1.a) && fb.includes(q1.exp));
  ok('Q6 with the protocol\'s own words and its section', fb.includes('“' + q1.src + '”') && fb.includes(q1.ref));
  ok('Q6 and a link to that page', await p.getAttribute('.qk-open', 'href') === 'protocols.html?p=' + q1.page);
  ok('Q6 the choices lock, right one green, yours red', (await p.$$('.qk-opt[disabled]')).length === q1.x.length + 1
    && await p.$eval('.qk-opt.correct', e => e.dataset.k) === '0' && await p.$eval('.qk-opt.wrong', e => e.dataset.k) === '1');
  ok('Q6 the result is announced', await p.waitForFunction(() => /^Incorrect\. The answer is/.test(document.getElementById('qk-live').textContent)).then(() => true, () => false));
  const seen = await p.evaluate(() => { const f = document.querySelector('.qk-fb').getBoundingClientRect(), n = document.querySelector('[data-act="next"]').getBoundingClientRect(); return { top: f.top, next: n.bottom, h: innerHeight }; });
  ok('Q6 the explanation and Next are on screen after answering', seen.top > 60 && seen.top < seen.h - 120 && seen.next <= seen.h, JSON.stringify(seen));
  await p.tap('[data-act="next"]');
  await run(p, [true, true]);
  const q4 = await p.textContent('#qk-q');

  await p.reload(); await p.waitForSelector('.qk-hero');
  ok('Q6 a quiz in progress is offered again', /Paramedic · 3 of 10 answered/.test(await p.textContent('.qk-resume')));
  await p.tap('[data-act="resume"]');
  ok('Q6 and picks up at the same question', await p.textContent('#qk-q') === q4 && /Question 4 of 10/.test(await p.textContent('.qk-qmeta')));
  await answer(p, true);
  await p.tap('.qk-stop'); await p.waitForSelector('.qk-hero');
  ok('Q6 Stop and save keeps the answers so far', /4 of 10 answered/.test(await p.textContent('.qk-resume')));
  await p.tap('[data-act="resume"]');
  const rest = await run(p, [true, true, false, true, true, true]);
  await p.waitForSelector('.qk-result');
  ok('Q6 the score is right', /80%/.test(await p.textContent('.qk-pct')) && /8 of 10 right/.test(await p.textContent('.qk-pct')));
  ok('Q6 the results list just the misses, with the reasons', (await p.$$eval('.qk-miss-q', m => m.map(e => e.textContent))).join('|') === [q1.q, rest[2].q].join('|')
    && (await p.$$('.qk-miss .qk-src')).length === 2);
  ok('Q6 the finished quiz is no longer offered', !(await get(p, 'amrkc_quiz_v3')).run);

  await p.tap('[data-act="retry"]');
  const again = await run(p, [true, false]);
  ok('Q6 the misses can be tried again right away', again.map(q => q.id).sort().join() === [q1.id, rest[2].id].sort().join());
  await p.tap('[data-act="setup"]'); await p.waitForSelector('.qk-hero');
  ok('Q6 a right answer clears a miss; a wrong one keeps it', /1 question to try again/.test(await p.textContent('[data-focus="missed"]')));
  await p.tap('[data-focus="missed"]'); await p.tap('[data-act="start"]');
  ok('Q6 the missed pile can be practiced', (await run(p, [true]))[0].id === again[1].id);
  await p.tap('[data-act="setup"]'); await p.waitForSelector('.qk-hero');
  ok('Q6 the pile disappears when it is empty', !(await p.$('[data-focus="missed"]')) && await p.getAttribute('[data-focus="mix"]', 'aria-pressed') === 'true');
  ok('Q6 progress counts every question right last time', /10 of \d+ right so far/.test(await p.textContent('[data-focus="mix"]')), await p.textContent('[data-focus="mix"]'));

  await p.evaluate(() => window.scrollTo(0, 400)); const y = await p.evaluate(() => scrollY);
  await p.tap('[data-focus="Ventilator"]');
  ok('Q6 choosing a topic doesn\'t jump the page', Math.abs(await p.evaluate(() => scrollY) - y) < 60 && await p.evaluate(() => document.activeElement.getAttribute('data-focus')) === 'Ventilator');
  await p.tap('[data-length="0"]'); await p.tap('[data-act="start"]');
  const nVent = pool('pm').filter(q => q.cat === 'Ventilator').length;
  ok('Q6 a whole topic can be asked', new RegExp('Question 1 of ' + nVent + '$').test((await p.textContent('.qk-qmeta span')).trim()) && (await current(p)).cat === 'Ventilator');
  await p.tap('[data-act="setup"]'); await p.tap('[data-focus="mix"]');
  ok('Q6 "All" doesn\'t carry over from one topic to all of them', await p.getAttribute('[data-length="10"]', 'aria-pressed') === 'true');
  await p.tap('[data-level="emt"]'); await p.tap('[data-focus="Scope"]');
  ok('Q6 a short topic is asked whole', /Start 6 questions/.test(await p.textContent('[data-act="start"]')));

  await p.tap('[data-act="start"]'); await p.waitForSelector('.qk-opt');
  await p.keyboard.press('b');
  ok('Q6 letters and Enter work on a keyboard', (await p.$$('.qk-opt[disabled]')).length > 0 && await p.evaluate(() => document.activeElement.dataset.act) === 'next');
  await p.keyboard.press('Enter');
  ok('Q6 Enter goes on one question, not two', /Question 2 of 6/.test(await p.textContent('.qk-qmeta')));
  await p.context().close();
}
{ // A saved quiz that no longer fits the question bank is dropped
  const p = await open('/quiz.html', { seed: { amrkc_quiz_v3: JSON.stringify({ level: 'emt', q: { gone1: [1, 0, 0, 1] }, run: { kind: 'mix', level: 'emt', ids: ['gone1'], order: [[0, 1, 2, 3]], picks: [] } }) } });
  ok('Q6 a question that was removed is forgotten', !(await p.$('.qk-resume')) && !(await p.$('[data-focus="missed"]')));
  await p.context().close();
  const p2 = await open('/quiz.html', { seed: { amrkc_quiz_v3: '"junk"' } });
  ok('Q6 opens with damaged saved data', !!(await p2.$('[data-act="start"]')));
  await p2.context().close();
}

/* ── Q7: the Daily 5 ──────────────────────────────────────────────── */
{
  const seed = { d5stats: JSON.stringify({ streak: 6, bestStreak: 9, totalDone: 20, lastDone: '2027-1-5', lastScope: 'emt' }) };
  const p = await open('/quiz-daily5.html', { seed, now: '2027-01-06T15:00:00-06:00' });
  ok('Q7 an existing streak carries over', /6/.test(await p.textContent('#qk-streak')) && /6 Day streak9 Best streak20 Days done/.test((await p.textContent('.qk-stats')).replace(/\s+/g, ' ')), await p.textContent('.qk-stats'));
  await p.tap('[data-act="start"]');
  const two = await run(p, [true, false]);
  await p.reload(); await p.waitForSelector('.qk-hero');
  ok('Q7 half a set can be finished later', /Continue: 2 of 5 done/.test(await p.textContent('[data-act="resume"]')));
  await p.tap('[data-act="resume"]');
  const three = await run(p, [true, true, true]);
  await p.waitForSelector('.qk-result');
  const day = Math.floor(Date.UTC(2027, 0, 6) / 864e5);
  ok('Q7 everyone at the level gets this set', [...two, ...three].map(q => q.id).join() === KIT.dailySet(pool('emt').map(q => q.id), 5, day, 'emt').join());
  let st = await get(p, 'd5stats');
  ok('Q7 the streak grows by one', st.streak === 7 && st.bestStreak === 9 && st.totalDone === 21 && st.lastDone === '2027-1-6' && st.lastScope === 'emt', JSON.stringify(st));
  await p.tap('[data-act="setup"]');
  ok('Q7 the score stays up for the day', /Done for today: 4 of 5 right/.test(await p.textContent('.qk-hero')));
  await p.tap('[data-act="practice"]');
  const extra = await run(p, [true, true, true, true, true]);
  ok('Q7 practice is five different questions', !extra.some(q => [...two, ...three].includes(q)));
  st = await get(p, 'd5stats');
  ok('Q7 and leaves the streak alone', st.streak === 7 && st.totalDone === 21);
  await p.goto(ORIGIN + '/quiz.html'); await p.waitForSelector('.qk-hero');
  ok('Q7 a Daily 5 miss waits in the Protocol Quiz', /1 question to try again/.test(await p.textContent('[data-focus="missed"]')));
  await p.context().close();

  const late = await open('/quiz-daily5.html', { seed, now: '2027-01-06T23:55:00-06:00' });
  await late.tap('[data-act="start"]'); await run(late, [true, true]);
  await late.clock.setFixedTime(new Date('2027-01-07T00:05:00-06:00'));
  await run(late, [true, true, true]); await late.waitForSelector('.qk-result');
  st = await get(late, 'd5stats');
  ok('Q7 a set finished past midnight counts for the day it was started', st.streak === 7 && st.lastDone === '2027-1-6', JSON.stringify(st));
  await late.tap('[data-act="setup"]');
  ok('Q7 so the new day still has its own five', /Start today/.test(await late.textContent('[data-act="start"]')));
  await late.context().close();

  const gap = await open('/quiz-daily5.html', { seed, now: '2027-01-09T09:00:00-06:00' });
  ok('Q7 a missed day shows 0', /^0/.test(await gap.textContent('#qk-streak')));
  await gap.tap('[data-act="start"]'); await run(gap, [true, true, true, true, true]);
  st = await get(gap, 'd5stats');
  ok('Q7 and starts again at 1, keeping the best', st.streak === 1 && st.bestStreak === 9);
  await gap.context().close();
}

/* ── Q8: every screen, two phone sizes ────────────────────────────── */
for (const width of [390, 320]) for (const url of ['/quiz.html', '/quiz-daily5.html']) {
  const p = await open(url, { width, seed: { amrkc_quiz_v3: JSON.stringify({ level: 'pm', q: { e1: [1, 0, 0, 20000] } }) } });
  const at = `${url} at ${width}`;
  if (width === 390) await clean(p, at + ', start'); await fits(p, at + ', start');
  await p.tap('[data-act="start"]'); await fits(p, at + ', question');
  if (width === 390) await clean(p, at + ', question');
  await answer(p, false); await fits(p, at + ', answered'); if (width === 390) await clean(p, at + ', answered');
  await p.tap('[data-act="next"]');
  while (!(await p.$('.qk-result'))) { await answer(p, true); await p.tap('[data-act="next"]'); }
  await fits(p, at + ', results'); if (width === 390) await clean(p, at + ', results');
  await p.context().close();
}
ok('Q8 no script errors on any screen', errs.length === 0, errs.join(' | '));

/* ── Q9: wired in ─────────────────────────────────────────────────── */
{
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8'), sw = await readFile(join(ROOT, 'sw.js'), 'utf8');
  for (const f of ['quiz.html', 'quiz-daily5.html']) {
    const page = await readFile(join(ROOT, f), 'utf8');
    ok(`Q9 ${f}: crew login first, back to where you were`, /<head>\s*<script src="auth-gate\.js"><\/script>/.test(page) && page.includes("homeHref: 'index.html#back'"));
    ok(`Q9 ${f}: in More and saved offline`, idx.includes(`href:'${f}'`) && sw.includes(`'./${f}'`));
  }
  ok('Q9 the bank, engine and styles are saved offline', ['quiz-bank.js', 'quiz-kit.js', 'quiz-kit.css'].every(f => sw.includes(`'./${f}'`)));
  ok('Q9 the More card gives the right question count', idx.includes(`${ALL.length} EMT, AEMT &amp; Paramedic questions`));
  ok('Q9 cache version bumped past v125', Number((sw.match(/amrkc-2026-v(\d+)/) || [])[1]) > 125);
}

await browser.close(); srv.close();
console.log(`\n==== ${pass} passed, ${fail} failed ====`);
if (fail) { console.log('FAILURES:\n - ' + fails.join('\n - ')); process.exit(1); }
