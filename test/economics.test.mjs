/*
 * The Economics of EMS — calculations, content and page test
 * -----------------------------------------------------------
 * A learning module for crews, FTOs, educators and leaders, so every number
 * has to be right and nothing may read as a reason to trade care for money.
 *   EC1. Every known value in the course specification: the revenue
 *        waterfall ($410), payer mix (NRT $520, shifted $450, −$70,000),
 *        readiness (urban and rural gaps), workload (TUHU 0.333, WUHU
 *        0.416667 / 0.75), shift labor (PUHU 2.125 / 2.208333, $138.13 per
 *        UH, +$36.43 per transport), break-even (0.290520, 15% target
 *        0.341788, whole trips 4 and 5, $195.37 short at capacity) and the
 *        wage proposal (−$20,000 / −$140,000 / +$60,000). Ratios to ±0.001,
 *        dollars to ±$0.01.
 *   EC2. The calculators' rules: blank, negative and fractional-count entries
 *        are refused with a message; a zero denominator is N/A, never
 *        Infinity or 0; margin is at least 0 and below 100%; workload can't
 *        pass 100%; payer shares must total 100 within 0.01 point and are
 *        normalized only when asked; half-up rounding (1.005 → 1.01).
 *   EC3. The content: nine lessons with the specified times, each with a
 *        worked example or an interaction and a knowledge check whose every
 *        option is explained; the 15 assessment questions eco-q01..eco-q15
 *        with the specified answer key (B C C A C B C D A B B C A D B), four
 *        options each, a formula for every calculation; the glossary terms;
 *        sources [1]-[10] with every citation pointing at one.
 *   EC4. Nothing the course presents as true says TUHU is a percent busy,
 *        rural service always costs more per trip, 60-70% workload is a hard
 *        threshold, lifestyle is moral hazard, EBITDA is cash or profit, or a
 *        PCS guarantees payment (wrong options, shown as wrong, are exempt).
 *   EC5. The landing page: title, time, audience, Start, objectives, the
 *        nine lessons and progress. Previous / Contents / Next on every
 *        lesson; Glossary and Sources from any lesson and back again; a
 *        citation opens its source.
 *   EC6. Knowledge checks explain a wrong answer and record a right one.
 *   EC7. The Lab in the browser: starting values, inline errors that keep
 *        the entry and hide the results, N/A, Normalize, presets, the slider
 *        and the number box kept in step (by keyboard too).
 *   EC8. The assessment: 11 of 15 fails and 12 passes, concepts and
 *        calculations are scored apart, options are reshuffled with stable
 *        ids, review and retake work, a run survives a reload, and the course
 *        completes only with every lesson opened and a pass.
 *   EC9. Progress survives a reload under one key, amrkc_economics_v1, with
 *        no Lab numbers in it; Reset (after a confirm) clears that key only;
 *        a browser that refuses storage still runs the course.
 *   EC10. 375 px phone and 1280 px desktop: nothing scrolls sideways on any
 *        screen, the Lab is one column on a phone and inputs beside results
 *        on a desktop.
 *   EC11. axe-core finds no accessibility violation on the main screens.
 *   EC12. Wired in: listed in More → Training, cached for offline, the crew
 *        login loads first, the way back goes to index.html#back.
 *
 * Run:  cd test && npm install && node economics.test.mjs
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
const near = (a, b, tol) => typeof a === 'number' && Math.abs(a - b) <= tol;
const R = (a, b) => near(a, b, 0.001);          // ratios
const $$ = (a, b) => near(a, b, 0.01);          // dollars

// The two scripts, loaded the way a module system would
function load(file) { const m = { exports: {} }; vm.runInNewContext(fs.readFileSync(join(ROOT, file), 'utf8'), { module: m }); return m.exports; }
const C = load('economics-of-ems-calc.js');
const E = load('economics-of-ems-content.js');

/* ── EC1 known values ─────────────────────────────────────────────── */
console.log('\nEC1 known values');
{
  const w = C.waterfall(C.defaults.waterfall).values;
  ok('EC1 waterfall: allowance $1,100, remaining $100, noncollection $90, net $410',
    $$(w.allowance, 1100) && $$(w.remaining, 100) && $$(w.noncollection, 90) && $$(w.net, 410), JSON.stringify(w));
  const wc = C.waterfall(Object.assign({}, C.defaults.waterfall, { cash: 395 })).values;
  ok('EC1 waterfall: cash entered gives actual minus expected (−$15)', $$(wc.variance, -15));
  ok('EC1 waterfall: no cash, no variance', w.cash === null && w.variance === null);

  const pm = C.payerMix({ rows: C.defaults.payers, transports: 1000 });
  ok('EC1 payer mix: NRT $520 and NTR $520,000', pm.ok && $$(pm.values.nrt, 520) && $$(pm.values.ntr, 520000));
  ok('EC1 payer mix: each contribution is share × rate', pm.ok && pm.values.rows.map(r => r.contribution).join() === '200,62.5,190,65,2.5');
  const shifted = C.defaults.payers.map(p => Object.assign({}, p, { share: p.id === 'commercial' ? 10 : p.id === 'medicaid' ? 35 : p.share }));
  const ps = C.payerMix({ rows: shifted, transports: 1000 });
  ok('EC1 payer mix: 10 points from commercial to Medicaid gives NRT $450, −$70,000',
    ps.ok && $$(ps.values.nrt, 450) && $$(ps.values.ntr - pm.values.ntr, -70000));

  const u = C.readiness(C.defaults.readiness.urban).values, r = C.readiness(C.defaults.readiness.rural).values;
  ok('EC1 readiness urban: 8,760 h, 2,715.6 trips, $1,524,240 cost, ~$1.470M revenue, $54,177 gap, $561.29 per trip',
    u.hours === 8760 && R(u.transports, 2715.6) && $$(u.annualCost, 1524240) && C.money(u.transportRevenue, 0) === '$1,470,063' &&
    C.money(u.fundingGap, 0) === '$54,177' && C.money(u.costPerTrip) === '$561.29', JSON.stringify(u));
  ok('EC1 readiness rural: 998.64 trips, $461,372 revenue, $1,314,000 cost, $852,628 gap, $1,315.79 per trip',
    R(r.transports, 998.64) && C.money(r.transportRevenue, 0) === '$461,372' && $$(r.annualCost, 1314000) &&
    C.money(r.fundingGap, 0) === '$852,628' && C.money(r.costPerTrip) === '$1,315.79', JSON.stringify(r));

  const wl = C.workload(C.defaults.workload).values, wa = C.workload(C.defaults.workloadA).values;
  ok('EC1 workload: TUHU 0.333333 for both shifts, WUHU 0.416667 and 0.75',
    near(wl.tuhu, 0.333333, 1e-6) && near(wa.tuhu, 0.333333, 1e-6) && near(wa.wuhu, 0.416667, 1e-6) && wl.wuhu === 0.75);
  ok('EC1 workload: shown as 0.333 and 75.0% / 41.7%', C.ratio(wl.tuhu) === '0.333' && C.pct(wl.wuhu) === '75.0%' && C.pct(wa.wuhu) === '41.7%');

  const s0 = C.shiftLabor(C.defaults.shift).values;
  ok('EC1 shift: 25.5 payroll hours, PUHU 2.125, $1,657.50, $138.13 per UH, $236.79 per transport',
    s0.payroll === 25.5 && s0.puhu === 2.125 && $$(s0.wages, 1657.5) && C.money(s0.wagesPerUH) === '$138.13' && C.money(s0.wagesPerTransport) === '$236.79');
  const s1 = C.shiftLabor(Object.assign({}, C.defaults.shift, { postMin: 60 })).values;
  ok('EC1 shift, 60 min after: 26.5 hours, PUHU 2.208333, $1,722.50, $143.54 per UH',
    s1.payroll === 26.5 && near(s1.puhu, 2.208333, 1e-6) && $$(s1.wages, 1722.5) && C.money(s1.wagesPerUH) === '$143.54');
  const s2 = C.shiftLabor(Object.assign({}, C.defaults.shift, { wage: 75 })).values;
  ok('EC1 shift, $75 an hour: PUHU unchanged, $1,912.50, $159.38 per UH, $273.21 per transport (+$36.43)',
    s2.puhu === 2.125 && $$(s2.wages, 1912.5) && C.money(s2.wagesPerUH) === '$159.38' && C.money(s2.wagesPerTransport) === '$273.21' &&
    C.money(s2.wagesPerTransport - s0.wagesPerTransport) === '$36.43');

  const be = C.breakEven(C.defaults.breakEven).values;
  ok('EC1 break-even TUHU 0.290520, 3.49 trips, 4 whole', near(be.breakEvenTUHU, 0.290520, 1e-6) && C.count(be.breakEvenTrips, 2) === '3.49' && be.breakEvenWhole === 4);
  ok('EC1 15% target TUHU 0.341788, 4.10 trips, 5 whole', near(be.targetTUHU, 0.341788, 1e-6) && C.count(be.targetTrips, 2) === '4.10' && be.targetWhole === 5);
  ok('EC1 at capacity 0.292: break-even reachable, the target is not, $195.37 short, margin 0.5%',
    be.breakEvenReachable === true && be.targetReachable === false && C.money(be.gapToTargetAtCapacity) === '$195.37' && C.pct(be.capacityMargin) === '0.5%');
  ok('EC1 a 15% margin divides cost by 0.85 (not × 1.15)', R(be.simpleTargetTUHU, 95 / (327 * 0.85)) && !R(be.simpleTargetTUHU, 95 * 1.15 / 327));
  const beS = C.breakEven(Object.assign({}, C.defaults.breakEven, { other: 300 })).values;
  ok('EC1 with other revenue: required TUHU = max(0, [C·H/(1−m) − S] / [R·H])',
    R(beS.targetTUHU, Math.max(0, (95 * 12 / 0.85 - 300) / (327 * 12))) && R(beS.breakEvenTUHU, (95 * 12 - 300) / (327 * 12)));
  const beBig = C.breakEven(Object.assign({}, C.defaults.breakEven, { other: 5000 })).values;
  ok('EC1 other revenue above cost floors break-even at zero', beBig.breakEvenTUHU === 0 && beBig.breakEvenWhole === 0);

  const cases = ['base', 'adverse', 'optimistic'].map(k => C.sensitivity(C.defaults.sensitivity[k]).values);
  ok('EC1 wage proposal: $230,000 added wage cost', $$(cases[0].addedWage, 230000));
  ok('EC1 wage proposal: −$20,000 base, −$140,000 adverse, +$60,000 optimistic',
    $$(cases[0].net, -20000) && $$(cases[1].net, -140000) && $$(cases[2].net, 60000), cases.map(c => c.net).join());
  ok('EC1 wage proposal shown signed: −$20,000 / +$60,000', C.signedMoney(cases[0].net, 0) === '\u2212$20,000' && C.signedMoney(cases[2].net, 0) === '+$60,000');
  const sOne = C.sensitivity(Object.assign({}, C.defaults.sensitivity.base, { oneTimeCosts: 10000, otherCosts: 5000 })).values;
  ok('EC1 one-time and other costs come off the net', $$(sOne.net, -35000));

  const p0 = C.pnl(0), p1 = C.pnl(20);
  ok('EC1 P&L: NTR 800, total 900, EBITDA 100, margin 11.11%, net income 35, NRT $400',
    p0.ntr === 800 && p0.total === 900 && p0.ebitda === 100 && C.pct(p0.margin, 2) === '11.11%' && p0.netIncome === 35 && p0.nrt === 400);
  ok('EC1 P&L with $20k more expense: EBITDA 80, margin 8.89%, revenue unchanged', p1.ebitda === 80 && C.pct(p1.margin, 2) === '8.89%' && p1.total === 900);
}

/* ── EC2 rules ────────────────────────────────────────────────────── */
console.log('\nEC2 calculator rules');
{
  ok('EC2 half-up rounding: 1.005 → 1.01, 138.125 → 138.13, −2.5 → −3',
    C.roundHalfUp(1.005, 2) === 1.01 && C.roundHalfUp(138.125, 2) === 138.13 && C.roundHalfUp(-2.5, 0) === -3);
  ok('EC2 N/A for null, Infinity and NaN', [null, Infinity, NaN].every(x => C.money(x) === 'N/A' && C.ratio(x) === 'N/A' && C.pct(x) === 'N/A'));
  ok('EC2 division by zero is null', C.div(5, 0) === null && C.div(0, 4) === 0);

  const blank = C.waterfall(Object.assign({}, C.defaults.waterfall, { charge: '' }));
  ok('EC2 a blank entry is refused with a message and no results', !blank.ok && /Enter a number/.test(blank.errors.charge) && blank.values === null);
  const neg = C.waterfall(Object.assign({}, C.defaults.waterfall, { patient: -1 }));
  ok('EC2 a negative entry is refused', !neg.ok && /negative/.test(neg.errors.patient));
  ok('EC2 waterfall: allowed above charge refused', !C.waterfall(Object.assign({}, C.defaults.waterfall, { allowed: 2000 })).ok);
  ok('EC2 waterfall: primary above allowed refused', !C.waterfall(Object.assign({}, C.defaults.waterfall, { primary: 600 })).ok);
  const pat = C.waterfall(Object.assign({}, C.defaults.waterfall, { patient: 101 }));
  ok('EC2 waterfall: patient above allowed − primary refused, naming $100.00', !pat.ok && /\$100\.00/.test(pat.errors.patient));
  ok('EC2 waterfall: patient exactly allowed − primary allowed', C.waterfall(Object.assign({}, C.defaults.waterfall, { patient: 100 })).ok);

  const rows = (s) => C.defaults.payers.map((p, i) => Object.assign({}, p, { share: s[i] }));
  const over = C.payerMix({ rows: rows([41, 25, 20, 10, 5]), transports: 1000 });
  ok('EC2 payer shares totaling 101% are refused, not normalized', !over.ok && /101\.00%/.test(over.errors.sum) && over.values === null && over.sum === 101);
  ok('EC2 payer shares within 0.01 point pass', C.payerMix({ rows: rows([40.005, 25, 20, 10, 5]), transports: 1000 }).ok);
  ok('EC2 payer shares 0.02 point off fail', !C.payerMix({ rows: rows([40.02, 25, 20, 10, 5]), transports: 1000 }).ok);
  const norm = C.normalizeShares(rows([50, 50, 50, 25, 25]));
  ok('EC2 Normalize scales shares to 100 only when asked', Math.abs(norm.reduce((a, r) => a + r.share, 0) - 100) < 1e-9 && R(norm[0].share, 25));
  ok('EC2 Normalize with nothing to scale returns null', C.normalizeShares(rows([0, 0, 0, 0, 0])) === null);
  ok('EC2 a payer share over 100 is refused', !C.payerMix({ rows: rows([140, 25, 20, 10, 5]), transports: 1000 }).ok);
  ok('EC2 projected transports may be fractional', C.payerMix({ rows: C.defaults.payers, transports: 1000.5 }).ok);

  ok('EC2 readiness: hours per day above 24 refused', !C.readiness(Object.assign({}, C.defaults.readiness.urban, { hoursPerDay: 25 })).ok);
  ok('EC2 readiness: a fractional unit count refused', !C.readiness(Object.assign({}, C.defaults.readiness.urban, { units: 1.5 })).ok);
  const r0 = C.readiness(Object.assign({}, C.defaults.readiness.urban, { tuhu: 0 })).values;
  ok('EC2 readiness: no transports makes cost per trip N/A', r0.costPerTrip === null && C.money(r0.costPerTrip) === 'N/A');

  const over100 = C.workload({ hours: 12, transports: 4, taskHours: 13 });
  ok('EC2 workload over 100% refused', !over100.ok && /100%/.test(over100.errors.taskHours));
  ok('EC2 workload: completed transports must be whole', !C.workload({ hours: 12, transports: 4.5, taskHours: 9 }).ok);
  const z = C.workload({ hours: 0, transports: 0, taskHours: 0 }).values;
  ok('EC2 workload: zero hours gives N/A, not Infinity or 0', z.tuhu === null && z.wuhu === null);
  ok('EC2 workload: flagged only against a local level entered',
    C.workload({ hours: 12, transports: 4, taskHours: 9, reviewLevel: 70 }).values.review === true &&
    C.workload({ hours: 12, transports: 4, taskHours: 5, reviewLevel: 70 }).values.review === false &&
    C.workload({ hours: 12, transports: 4, taskHours: 9, reviewLevel: '' }).values.review === null);
  ok('EC2 workload: a local level above 100% refused', !C.workload({ hours: 12, transports: 4, taskHours: 9, reviewLevel: 120 }).ok);

  const s0 = C.shiftLabor(Object.assign({}, C.defaults.shift, { transports: 0 })).values;
  ok('EC2 shift: no transports makes wages per transport N/A', s0.wagesPerTransport === null);
  ok('EC2 shift: zero deployed hours makes PUHU N/A', C.shiftLabor(Object.assign({}, C.defaults.shift, { hours: 0 })).values.puhu === null);

  const m100 = C.breakEven(Object.assign({}, C.defaults.breakEven, { margin: 100 }));
  ok('EC2 break-even: a 100% margin is refused', !m100.ok && /less than 100%/.test(m100.errors.margin));
  ok('EC2 break-even: a negative margin is refused', !C.breakEven(Object.assign({}, C.defaults.breakEven, { margin: -5 })).ok);
  ok('EC2 break-even: a 0% margin is allowed and equals break-even', (v => v.targetTUHU === v.breakEvenTUHU)(C.breakEven(Object.assign({}, C.defaults.breakEven, { margin: 0 })).values));
  const nrt0 = C.breakEven(Object.assign({}, C.defaults.breakEven, { nrt: 0 })).values;
  ok('EC2 break-even: NRT of zero is N/A', nrt0.breakEvenTUHU === null && nrt0.targetTUHU === null && nrt0.simpleBreakEvenTUHU === null);
  ok('EC2 break-even: capacity is optional', (v => v.capacityTrips === undefined)(C.breakEven(Object.assign({}, C.defaults.breakEven, { capacity: '' })).values));
  ok('EC2 every calculator refuses a negative in every field', [
    ['waterfall', C.defaults.waterfall, ['charge', 'allowed', 'primary', 'patient', 'cash']],
    ['readiness', C.defaults.readiness.urban, Object.keys(C.defaults.readiness.urban)],
    ['workload', C.defaults.workload, Object.keys(C.defaults.workload)],
    ['shiftLabor', C.defaults.shift, Object.keys(C.defaults.shift)],
    ['breakEven', C.defaults.breakEven, Object.keys(C.defaults.breakEven)],
    ['sensitivity', C.defaults.sensitivity.base, Object.keys(C.defaults.sensitivity.base)]
  ].every(([fn, d, keys]) => keys.every(k => { const r = C[fn](Object.assign({}, d, { [k]: -1 })); return !r.ok && r.errors[k]; })));
}

/* ── EC3 content ──────────────────────────────────────────────────── */
console.log('\nEC3 content');
const strip = h => String(h).replace(/<[^>]+>/g, ' ').replace(/&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&ndash;/g, '\u2013').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ');
{
  ok('EC3 nine lessons with the specified minutes', E.lessons.map(l => l.minutes).join() === '5,7,8,6,8,6,7,6,6');
  ok('EC3 total time inside 50–65 minutes', (t => t >= 50 && t <= 65)(E.lessons.reduce((a, l) => a + l.minutes, 0)));
  ok('EC3 eight learning objectives', E.objectives.length === 8);
  ok('EC3 every lesson has a worked example or an interaction',
    E.lessons.every(l => l.cards.some(c => c.kind === 'example' || c.kind === 'try' || c.widget)), E.lessons.filter(l => !l.cards.some(c => c.widget || c.kind === 'example')).map(l => l.n).join());
  ok('EC3 every lesson has a knowledge check with one right answer and every option explained',
    E.lessons.every(l => l.checks.length && l.checks.every(c => c.opts.length === 4 && c.opts.filter(o => o.ok).length === 1 && c.opts.every(o => o.why && o.why.length > 20))));
  ok('EC3 the IFT exercise and capstone have one right answer each, all explained',
    [E.ift, E.capstone].every(x => x.opts.filter(o => o.ok).length === 1 && x.opts.every(o => o.why)));
  ok('EC3 every lesson points to the Lab', E.lessons.every(l => l.labNote && (l.lab === null || ['waterfall', 'payer', 'readiness', 'workload', 'shift', 'breakeven', 'sensitivity'].includes(l.lab))));

  const A = E.assessment;
  ok('EC3 15 questions, ids eco-q01 to eco-q15', A.length === 15 && A.every((q, i) => q.id === 'eco-q' + String(i + 1).padStart(2, '0')));
  ok('EC3 the answer key is B C C A C B C D A B B C A D B', A.map(q => q.answer.toUpperCase()).join('') === 'BCCACBCDABBCADB', A.map(q => q.answer).join(''));
  ok('EC3 four distinct options each, the answer among them', A.every(q => Object.keys(q.opts).join('') === 'abcd' && new Set(Object.values(q.opts)).size === 4 && q.opts[q.answer]));
  ok('EC3 every question explains itself and every calculation shows its formula',
    A.every(q => q.why && (q.kind === 'concept' || (q.kind === 'calc' && q.formula && /=/.test(q.formula)))));
  ok('EC3 calculations and concepts are both scored (7 and 8)', A.filter(q => q.kind === 'calc').length === 7 && A.filter(q => q.kind === 'concept').length === 8);
  ok('EC3 a rationale never names an option letter (they are shuffled)', A.every(q => !/\b(option|answer) [A-D]\b/.test(q.why)));
  ok('EC3 pass mark 12 of 15', E.passCount === 12);

  const terms = E.glossary.map(g => g[0]).join(' | ');
  ok('EC3 the glossary has the specified terms', ['ALS', 'CAD', 'PCR', 'PCS', 'Payer mix', 'NTR / NRT', 'EBITDA', 'TUHU / WUHU / PUHU', 'Readiness', 'Subsidy', 'Incremental contribution', 'PDSA', 'CQMP', 'Sensitivity analysis', 'Case mix'].every(t => terms.includes(t)), terms);
  ok('EC3 sources [1]–[10] with their links, plus the Census context card', E.sources.length === 11 && E.sources.every((s, i) => s.n === i + 1 && s.cite && s.short && s.links.every(u => /^https:\/\//.test(u))) &&
    E.sources[2].links[0].includes('medpac.gov') && E.sources[6].links[0].includes('29324069') && E.sources[10].links[0].includes('census.gov'));
  const all = JSON.stringify(E), cites = [...all.matchAll(/\[\[([\d,\s]+)\]\]/g)].flatMap(m => m[1].split(',').map(n => +n.trim()));
  ok('EC3 every citation points at a source, and every source is cited', cites.length > 15 && cites.every(n => n >= 1 && n <= 11) && E.sources.every(s => cites.includes(s.n) || E.lessons.some(l => l.cards.some(c => (c.src || []).includes(s.n)))));
  ok('EC3 every evidence card cites its source', E.lessons.every(l => l.cards.filter(c => c.kind === 'evidence').every(c => /\[\[\d/.test(c.html) && c.src)));
  ok('EC3 American spelling', !/\b(colour|behaviour|organisation|centre|analyse|neighbour|programme|labour|favour|licence)\w*/i.test(all));
  ok('EC3 not a CE course, and says so', /isn&rsquo;t a CE course|not a CE course/i.test(fs.readFileSync(join(ROOT, 'economics-of-ems.html'), 'utf8') + all));
  ok('EC3 no internal financials: AMR and GMR appear only as "not AMR or GMR"', (all.match(/\b(AMR|GMR)\b/g) || []).length === (all.match(/not (an )?AMR or GMR/g) || []).length * 2);
}

/* ── EC4 nothing unsafe presented as true ─────────────────────────── */
console.log('\nEC4 statements the course must not make');
{
  // Everything the learner is told is true: lesson text, right answers, every explanation, glossary, the assessment
  const told = [];
  E.lessons.forEach(l => { l.cards.forEach(c => told.push(c.h, c.html)); l.checks.forEach(c => { told.push(c.q); c.opts.forEach(o => { told.push(o.why); if (o.ok) told.push(o.t); }); }); told.push(l.labNote); });
  [E.ift, E.capstone].forEach(x => x.opts.forEach(o => { told.push(o.why); if (o.ok) told.push(o.t); }));
  E.assessment.forEach(q => told.push(q.q, q.why, q.formula || '', q.opts[q.answer]));
  E.glossary.forEach(g => told.push(g[0], g[1]));
  told.push(E.purpose, E.guardrail, ...E.objectives, E.sourceNote);
  const page = fs.readFileSync(join(ROOT, 'economics-of-ems.html'), 'utf8').replace(/<style>[\s\S]*?<\/style>/g, '');
  const text = strip(told.join(' \n ')) + ' ' + strip(page);
  const sentences = text.split(/(?<=[.!?])\s+/);
  const bad = (re) => sentences.filter(s => re.test(s));
  ok('EC4 TUHU is never called a percent busy', bad(/TUHU (is|measures|shows|equals) (the |a )?(percent|percentage|share of time|fraction of time)/i).length === 0 &&
    sentences.filter(s => /TUHU/.test(s) && /percent/i.test(s)).every(s => /\bnot\b|never/i.test(s)), bad(/TUHU (is|measures) (the |a )?percent/i).join(' / '));
  ok('EC4 rural service is never said to always cost more per trip', bad(/rural[^.]*\balways\b[^.]*(cost|costs) more/i).length === 0 &&
    sentences.filter(s => /rural/i.test(s) && /always/i.test(s)).every(s => /n[’']t always|not always/i.test(s)));
  ok('EC4 60–70% workload is never a hard threshold', sentences.filter(s => /60\s*[\u2013-]\s*70%/.test(s)).every(s => /\bnot\b/i.test(s)) && bad(/hard (safety )?threshold/i).length === 0);
  ok('EC4 lifestyle is never called moral hazard, and case mix is explained', bad(/lifestyle[^.]*moral hazard|moral hazard[^.]*lifestyle/i).length === 0 && /case mix/i.test(text) && /not, by themselves, moral hazard/.test(text));
  ok('EC4 EBITDA is never called cash or profit', bad(/EBITDA (is|equals|means|=) (the same as )?(cash|net profit|profit|net income)/i).length === 0 && /not cash flow|isn[’']t cash|Not cash/i.test(text));
  ok('EC4 a PCS never guarantees payment or proves necessity', bad(/PCS[^.]*\b(guarantees|ensures|proves|automatically proves)\b/i).length === 0 && /PCS alone doesn[’']t prove medical necessity/.test(text));
  ok('EC4 the guardrail is on the landing page', /Never run an unnecessary trip/.test(E.guardrail));
  ok('EC4 calculator outputs are never dispatch or clinical targets, and say so', /never clinical or dispatch targets/.test(text));
}

/* ── The page ─────────────────────────────────────────────────────── */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const srv = http.createServer(async (q, r) => {
  try { const u = decodeURIComponent(q.url.split('?')[0]); const d = await readFile(join(ROOT, u === '/' ? 'index.html' : u));
    r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end('not found'); }
});
await new Promise(r => srv.listen(0, r));
const ORIGIN = `http://localhost:${srv.address().port}`, URL0 = ORIGIN + '/economics-of-ems.html';
async function launch() {
  const exe = process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium-1194/chrome-linux/chrome') ? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' : null);
  try { return await chromium.launch(exe ? { executablePath: exe } : {}); } catch { return await chromium.launch(); }
}
const browser = await launch();
const errors = [];
async function open(hash = '', { w = 390, h = 844, init, ctx } = {}) {
  const c = ctx || await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, serviceWorkers: 'block' });
  if (init) await c.addInitScript(init);
  const p = await c.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(URL0 + (hash ? '#' + hash : '')); await p.waitForSelector('#main > *');
  return p;
}
const go = async (p, hash) => { await p.evaluate(x => { location.hash = x; }, hash); await p.waitForTimeout(120); };
const txt = (p, sel = '#main') => p.locator(sel).first().innerText();
const store = p => p.evaluate(() => JSON.parse(localStorage.getItem('amrkc_economics_v1') || 'null'));

console.log('\nEC5 landing and navigation');
{
  const p = await open();
  const t = await txt(p);
  ok('EC5 landing: title, minutes, audience, Start', /The Economics of EMS/.test(t) && /50.65/.test(t) && /EMTs, AEMTs, paramedics, FTOs/.test(t) && await p.locator('a.qk-btn.primary', { hasText: 'Start Lesson 1' }).count() === 1);
  ok('EC5 landing: eight objectives and nine lessons', await p.locator('.eco-objectives li').count() === 8 && await p.locator('.eco-lessons a.eco-lrow').count() === 9);
  ok('EC5 landing: progress and the safety guardrail', /0 of 9 opened/.test(t) && /Pass the final assessment: 12 of 15 correct/.test(t) && /Never run an unnecessary trip/.test(t));
  ok('EC5 landing: not CE credit', /doesn.t award CE credit/.test(t));
  await p.click('text=Start Lesson 1'); await p.waitForTimeout(150);
  ok('EC5 Start opens Lesson 1', /Lesson 1 of 9/i.test(await txt(p)) && (await p.evaluate(() => location.hash)) === '#lesson/1');
  let footOK = true;
  for (let n = 1; n <= 9; n++) {
    await go(p, 'lesson/' + n);
    const f = p.locator('nav.eco-foot a');
    const labels = await f.allInnerTexts();
    footOK = footOK && labels.length === 3 && /Previous/.test(labels[0]) && /Contents/.test(labels[1]) && (n < 9 ? /Next/.test(labels[2]) : /Assessment/.test(labels[2]));
    footOK = footOK && await p.locator('nav.eco-sub a[href="#glossary"]').count() === 1 && await p.locator('nav.eco-sub a[href="#sources"]').count() === 1;
  }
  ok('EC5 every lesson has Previous / Contents / Next and links to Glossary and Sources', footOK);
  await go(p, 'lesson/4'); await p.click('nav.eco-foot >> text=Next'); await p.waitForTimeout(120);
  ok('EC5 Next goes to the next lesson', /Lesson 5 of 9/i.test(await txt(p)));
  await p.click('nav.eco-foot >> text=Previous'); await p.waitForTimeout(120);
  ok('EC5 Previous goes back', /Lesson 4 of 9/i.test(await txt(p)));
  await go(p, 'lesson/9'); await p.click('nav.eco-foot >> text=Assessment'); await p.waitForTimeout(120);
  ok('EC5 after Lesson 9 comes the assessment', /Check what you learned/.test(await txt(p)));
  await go(p, 'lesson/2'); await p.click('nav.eco-sub >> text=Glossary'); await p.waitForTimeout(120);
  ok('EC5 Glossary from a lesson, with a way back', /Glossary/.test(await txt(p)) && await p.locator('a.eco-backto[href="#lesson/2"]').count() === 1);
  await p.click('a.eco-backto'); await p.waitForTimeout(120);
  ok('EC5 back to the lesson', /Lesson 2 of 9/i.test(await txt(p)));
  const cite3 = p.locator('.eco-cite[href="#sources/3"]').first();
  await cite3.scrollIntoViewIfNeeded(); const y0 = await p.evaluate(() => window.scrollY);
  await cite3.click(); await p.waitForTimeout(200);
  ok('EC5 a citation opens its source, highlighted', (await p.evaluate(() => location.hash)) === '#sources/3' && await p.locator('#src-3.hl').count() === 1 &&
    /MedPAC/.test(await p.locator('#src-3').innerText()) && await p.locator('#src-3 a.eco-ext[target="_blank"]').count() === 1);
  ok('EC5 and back to the lesson from the source', await p.locator('a.eco-backto[href="#lesson/2"]').count() === 1);
  await p.click('a.eco-backto'); await p.waitForTimeout(200);
  const back = await p.evaluate(() => ({ y: window.scrollY, f: document.activeElement && document.activeElement.getAttribute('href') }));
  ok('EC5 coming back to the lesson keeps your place and your focus', y0 > 300 && Math.abs(back.y - y0) <= 2 && back.f === '#sources/3', JSON.stringify({ y0, back }));
  await go(p, 'lesson/3'); await p.waitForTimeout(60);
  ok('EC5 moving on to another lesson still starts at the top', await p.evaluate(() => window.scrollY) === 0);
  let labOK = true;
  for (const L of E.lessons) {
    await go(p, 'lesson/' + L.n);
    const hrefs = await p.locator('.eco-card-lab a.eco-lablink').evaluateAll(a => a.map(x => x.getAttribute('href')));
    labOK = labOK && hrefs.length === 1 && hrefs[0] === (L.lab ? '#lab/' + L.lab : '#lab');
  }
  ok('EC5 every lesson links to its calculator in the Lab', labOK);
  await go(p, 'lesson/2'); await p.click('text=Open the Readiness funding calculator'); await p.waitForTimeout(150);
  ok('EC5 the lesson link opens the calculator, with a way back to the lesson', /Readiness funding/.test(await txt(p, 'h1')) && await p.locator('a.eco-backto[href="#lesson/2"]').count() === 1);
  await go(p, 'lesson/12'); await p.waitForTimeout(150);
  ok('EC5 a lesson that does not exist goes to the contents', (await p.evaluate(() => location.hash)) === '#home');
  await p.context().close();
}

console.log('\nEC6 knowledge checks');
{
  const p = await open('lesson/5');
  const c = E.lessons[4].checks[0], wrong = c.opts.findIndex(o => !o.ok), right = c.opts.findIndex(o => o.ok);
  await p.click(`[data-c="${c.id}"][data-k="${wrong}"]`);
  const fb1 = await txt(p, '#fb-' + c.id);
  ok('EC6 a wrong answer says so and explains why, and lets you try again',
    /Not quite/.test(fb1) && fb1.includes(strip(c.opts[wrong].why).trim().slice(0, 30)) && /Try another answer/.test(fb1) && await p.locator(`[data-c="${c.id}"].wrong`).count() === 1);
  ok('EC6 status is shown with a symbol, not color alone', (await p.locator(`[data-c="${c.id}"][data-k="${wrong}"] .qk-key`).innerText()).trim() === '\u2717');
  ok('EC6 nothing is recorded for a wrong answer', !((await store(p)) || {}).checks?.[c.id]);
  await p.click(`[data-c="${c.id}"][data-k="${right}"]`);
  ok('EC6 the right answer is confirmed and explained', /Correct/.test(await txt(p, '#fb-' + c.id)));
  ok('EC6 and recorded', ((await store(p)) || {}).checks?.[c.id]?.done === true);
  await go(p, 'home');
  ok('EC6 the contents shows the lesson checked', /Check answered/.test(await p.locator('.eco-lrow[href="#lesson/5"]').innerText()));
  await go(p, 'lesson/8');
  await p.click(`[data-c="l8ift"][data-k="2"]`);
  ok('EC6 the IFT exercise refuses invented findings', /false documentation/.test(await txt(p, '#fb-l8ift')));
  await p.context().close();
}

console.log('\nEC7 the Lab in the browser');
{
  const p = await open('lab');
  ok('EC7 the Lab lists six calculators and the sensitivity panel', await p.locator('a.eco-labcard').count() === 7);
  ok('EC7 the Lab says nothing typed is saved and none of it is a clinical recommendation', /Nothing you type here is saved/.test(await txt(p)) && /clinical or dispatch recommendation/.test(await txt(p)));
  const key = async () => (await p.locator('.eco-key').innerText()).replace(/\s+/g, ' ');
  await go(p, 'lab/waterfall');
  ok('EC7 waterfall starts at $410.00', /\$410\.00 Expected net transport revenue/.test(await key()));
  await p.fill('#f-waterfall-allowed', '2000');
  ok('EC7 an impossible entry shows an inline error', /can.t be more than the billed charge/.test(await p.locator('[data-field="allowed"] .eco-err').innerText()) &&
    (await p.locator('#f-waterfall-allowed').getAttribute('aria-invalid')) === 'true');
  ok('EC7 the entry is kept and the results are hidden', (await p.inputValue('#f-waterfall-allowed')) === '2000' && await p.locator('#res-body-waterfall .eco-key').count() === 0 &&
    /Fix the highlighted entry/.test(await txt(p, '#res-body-waterfall')));
  await p.fill('#f-waterfall-allowed', '500');
  await p.fill('#f-waterfall-cash', '380');
  ok('EC7 cash received shows its variance with a sign and words', /\u2212\$30\.00/.test(await txt(p, '#res-body-waterfall')) && /less than expected/.test(await txt(p, '#res-body-waterfall')));
  await p.fill('#f-waterfall-charge', '');
  ok('EC7 a blank entry asks for a number', /Enter a number/.test(await p.locator('[data-field="charge"] .eco-err').innerText()));
  await p.fill('#f-waterfall-charge', '-5');
  ok('EC7 a negative entry is refused', /negative/.test(await p.locator('[data-field="charge"] .eco-err').innerText()));

  await go(p, 'lab/payer');
  ok('EC7 payer mix starts at $520.00 and $520,000', /\$520\.00/.test(await key()) && /\$520,000/.test(await key()));
  await p.click('[data-act="preset"][data-v="shift"]');
  ok('EC7 the shift preset gives $450.00 and −$70,000', /\$450\.00/.test(await key()) && /\u2212\$70,000/.test(await txt(p, '#res-body-payer')));
  await p.fill('#f-payer-share0', '50');
  ok('EC7 shares off 100% are refused with the total, not normalized', /110\.00%/.test(await txt(p, '#sum-payer')) && await p.locator('#res-body-payer .eco-key').count() === 0 && (await p.inputValue('#f-payer-share0')) === '50');
  await p.click('[data-act="normalize"]');
  ok('EC7 Normalize scales the shares to 100% when asked', /Shares total 100\.00%/.test(await txt(p, '#sum-payer')) && await p.locator('#res-body-payer .eco-key').count() === 1);

  await go(p, 'lab/readiness');
  ok('EC7 readiness: urban gap $54,177', /\$54,177/.test(await key()));
  await p.click('[data-act="preset"][data-v="rural"]');
  ok('EC7 readiness: rural gap $852,628 and $1,315.79 per trip', /\$852,628/.test(await key()) && /\$1,315\.79/.test(await key()) &&
    (await p.getAttribute('[data-act="preset"][data-v="rural"]', 'aria-pressed')) === 'true');
  await p.fill('#f-readiness-tuhu', '0');
  ok('EC7 readiness: no transports shows N/A per trip', /N\/A Cost per expected transport/.test(await key()));
  await go(p, 'lesson/2'); await p.click('text=Open the rural model in the Lab'); await p.waitForTimeout(150);
  ok('EC7 the lesson opens the Lab on the rural model', /\$852,628/.test(await key()));

  await go(p, 'lab/workload');
  ok('EC7 workload: TUHU 0.333 and WUHU 75.0%', /0\.333 TUHU/.test(await key()) && /75\.0% WUHU/.test(await key()));
  ok('EC7 workload: no universal threshold until a local level is entered', /No universal workload threshold/.test(await txt(p, '#res-body-workload')));
  await p.fill('#f-workload-reviewLevel', '70');
  ok('EC7 workload: at or above the local level is flagged for review, not revenue', /local review level you entered \(70%\)/.test(await txt(p, '#res-body-workload')) && /Never a revenue target/.test(await txt(p, '#res-body-workload')));
  await p.fill('#f-workload-taskHours', '13');
  ok('EC7 workload over 100% refused', /can.t pass 100%/.test(await p.locator('[data-field="taskHours"] .eco-err').innerText()));
  await p.fill('#f-workload-taskHours', '9'); await p.click('[data-act="preset"][data-v="compare"]');
  ok('EC7 workload: same TUHU compared with shift A', /Shift A/.test(await txt(p, '#res-body-workload')) && /41\.7%/.test(await txt(p, '#res-body-workload')));
  await p.fill('#f-workload-taskHours', '0'); await p.fill('#f-workload-hours', '0');
  ok('EC7 workload: zero hours shows N/A', /N\/A TUHU/.test(await key()));

  await go(p, 'lab/shift');
  ok('EC7 shift: PUHU 2.1250 and $138.13 per UH', /2\.1250/.test(await key()) && /\$138\.13/.test(await key()));
  const slider = p.locator('input[type=range][data-k="postMin"]');
  await slider.focus();
  for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowRight');
  ok('EC7 the slider works by keyboard and the number box follows', (await p.inputValue('#f-shift-postMin')) === '60' && /2\.2083/.test(await key()) && /\$143\.54/.test(await key()));
  await p.fill('#f-shift-wage', '75');
  ok('EC7 the number box moves the slider', (await p.locator('input[type=range][data-k="wage"]').inputValue()) === '75');
  await p.click('[data-act="preset"][data-v="wage75"]');
  ok('EC7 shift: $75 an hour leaves PUHU and moves wages per UH, and says where to look', /\$159\.38/.test(await key()) && /wage rates, staffing mix, premiums/.test(await txt(p, '#res-body-shift')));

  await go(p, 'lab/breakeven');
  ok('EC7 break-even: 0.291 and 0.342', /0\.291 Break-even TUHU/.test(await key()) && /0\.342 TUHU for a 15% margin/.test(await key()));
  ok('EC7 break-even: the target above capacity is said in words, with $195.37 and no "more transports"',
    /above modeled capacity/.test(await txt(p, '#res-body-breakeven')) && /\$195\.37/.test(await txt(p, '#res-body-breakeven')) && /Not more transports/.test(await txt(p, '#res-body-breakeven')));
  ok('EC7 break-even: the chart is drawn with a data table', await p.locator('[data-bechart="lab"] svg').count() === 1 && await p.locator('#res-body-breakeven details.eco-data table').count() === 1);
  await p.fill('#f-breakeven-margin', '100');
  ok('EC7 break-even: a 100% margin is refused', /less than 100%/.test(await p.locator('[data-field="margin"] .eco-err').innerText()) && await p.locator('[data-bechart="lab"]').count() === 0);
  await p.fill('#f-breakeven-margin', '15'); await p.fill('#f-breakeven-nrt', '0');
  ok('EC7 break-even: NRT of zero shows N/A', /N\/A Break-even TUHU/.test(await key()));

  await go(p, 'lab/sensitivity');
  ok('EC7 sensitivity: base −$20,000 a year', /\u2212\$20,000 Net change a year/.test(await key()));
  await p.click('[data-act="preset"][data-v="adverse"]');
  ok('EC7 sensitivity: adverse −$140,000', /\u2212\$140,000/.test(await key()));
  await p.click('[data-act="preset"][data-v="optimistic"]');
  ok('EC7 sensitivity: optimistic +$60,000, labeled a gain in words', /\+\$60,000/.test(await key()) && /net gain under these assumptions/.test(await txt(p, '#res-body-sensitivity')));
  ok('EC7 sensitivity: every line signed and named (adds / costs)', /\(adds\)/.test(await txt(p, '#res-body-sensitivity')) && /\(costs\)/.test(await txt(p, '#res-body-sensitivity')));
  await p.click('[data-act="calcreset"]');
  ok('EC7 Reset restores the base case', /\u2212\$20,000/.test(await key()));
  ok('EC7 no Lab number was saved', !JSON.stringify(await store(p) || {}).match(/138|1600|0\.31|100000/));
  await p.context().close();
}

console.log('\nEC8 the assessment');
async function takeQuiz(p, right) {
  // answer the first `right` questions correctly and the rest wrong
  await go(p, 'assessment');
  const yes = d => d.accept(); p.on('dialog', yes);
  await p.click('[data-act="startquiz"]'); await p.waitForTimeout(100);
  p.off('dialog', yes);
  for (let i = 0; i < 15; i++) {
    const id = await p.locator('[data-act="answer"]').first().getAttribute('data-id');
    const q = E.assessment.find(x => x.id === id);
    const k = i < right ? q.answer : Object.keys(q.opts).find(x => x !== q.answer);
    await p.click(`[data-act="answer"][data-k="${k}"]`);
    await p.click('[data-act="nextq"]'); await p.waitForTimeout(60);
  }
}
{
  const p = await open();
  await go(p, 'assessment');
  ok('EC8 the start screen: 15 questions, 12 to pass, untimed, retakes', /15 questions/.test(await txt(p)) && /12 correct \(80%\) passes/.test(await txt(p)) && /isn.t timed/.test(await txt(p)));
  await p.click('[data-act="startquiz"]'); await p.waitForTimeout(100);
  const orders = [];
  orders.push(await p.locator('[data-act="answer"]').evaluateAll(b => b.map(x => x.dataset.k).join('')));
  const q1 = E.assessment[0];
  const texts = await p.locator('[data-act="answer"] .qk-opt-t').allInnerTexts();
  const ks = await p.locator('[data-act="answer"]').evaluateAll(b => b.map(x => x.dataset.k));
  ok('EC8 every option keeps its id: the text under each id is the bank&rsquo;s', ks.every((k, i) => strip(q1.opts[k]).trim() === texts[i].trim()));
  for (let r = 0; r < 6; r++) { await go(p, 'home'); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('amrkc_economics_v1')); s.run = null; localStorage.setItem('amrkc_economics_v1', JSON.stringify(s)); }); await p.reload(); await go(p, 'assessment'); await p.click('[data-act="startquiz"]'); await p.waitForTimeout(60); orders.push(await p.locator('[data-act="answer"]').evaluateAll(b => b.map(x => x.dataset.k).join(''))); }
  ok('EC8 option order is shuffled from run to run', new Set(orders).size > 1, orders.join(' '));
  // answer one wrong: feedback, the answer and the formula
  const calcQ = E.assessment[2];
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('amrkc_economics_v1')); s.run.i = 2; localStorage.setItem('amrkc_economics_v1', JSON.stringify(s)); }); await p.reload(); await p.waitForSelector('[data-act="answer"]');
  await p.click(`[data-act="answer"][data-k="a"]`);
  const fb = await txt(p, '#qfb');
  ok('EC8 a wrong answer shows the right one, why, and the formula', /Not correct/.test(fb) && /Answer: \$410/.test(fb) && /\$400 \+ \$10 = \$410/.test(fb), fb);
  ok('EC8 the question type is shown', /Calculation/i.test(await txt(p, '.qk-qmeta')) && calcQ.kind === 'calc');
  await p.click('[data-act="nextq"]'); await p.waitForTimeout(60);
  await p.reload(); await p.waitForSelector('[data-act="answer"]');
  ok('EC8 a run survives a reload at the same question', /Question 4 of 15/.test(await txt(p, '.qk-qmeta')));
  await go(p, 'home');
  ok('EC8 the contents offers to resume the assessment', /Resume the assessment: question 4 of 15/.test(await txt(p)));
  await go(p, 'assessment');
  let asked = '';
  p.once('dialog', d => { asked = d.message(); d.dismiss(); });
  await p.click('[data-act="startquiz"]'); await p.waitForTimeout(100);
  ok('EC8 Start over asks first, and Cancel keeps the attempt', /1 answer in this attempt will be cleared/.test(asked) && /Question 4 of 15/.test(await txt(p, '.qk-qmeta')), asked);

  await takeQuiz(p, 11);
  let t = await txt(p);
  ok('EC8 11 of 15 does not pass', /11 \/ 15/.test(t) && /Not passed yet: 1 more correct needed/.test(t) && !(await store(p)).passedAt);
  ok('EC8 concepts and calculations are scored apart', /Concepts/.test(t) && /Calculations/.test(t) && (s => s.result.concept[1] === 8 && s.result.calc[1] === 7 && s.result.concept[0] + s.result.calc[0] === 11)(await store(p)));
  await p.click('text=Review your answers'); await p.waitForTimeout(100);
  ok('EC8 review shows all 15 with the right answers', await p.locator('.eco-rev-item').count() === 15 && await p.locator('.eco-rev-ans').count() === 4);
  await takeQuiz(p, 12);
  t = await txt(p);
  ok('EC8 12 of 15 passes', /12 \/ 15/.test(t) && /Passed/.test(t) && !!(await store(p)).passedAt);
  ok('EC8 passing without every lesson opened is not completion', /Open the 9 lessons you haven.t opened yet/.test(t) && !(await store(p)).completedAt);
  const s = await store(p);
  ok('EC8 attempts and the best score are kept', s.attempts === 2 && s.best === 12);
  for (let n = 1; n <= 9; n++) await go(p, 'lesson/' + n);
  await go(p, 'home');
  ok('EC8 every lesson opened and a pass completes the course, on this device only', /Course complete on this device/.test(await txt(p)) && /isn.t CE credit/.test(await txt(p)) && !!(await store(p)).completedAt);
  await go(p, 'results');
  ok('EC8 the retake button is there after passing', await p.locator('[data-act="startquiz"]').count() === 1);
  await p.context().close();
}

console.log('\nEC9 progress and storage');
{
  const p = await open();
  await p.evaluate(() => { localStorage.setItem('amrkc_indep_v1', '{"best":90}'); localStorage.setItem('someone_else', 'keep'); });
  for (const n of [1, 2, 3]) await go(p, 'lesson/' + n);
  await go(p, 'lab/shift'); await p.fill('#f-shift-wage', '91.37');
  await go(p, 'lesson/3');
  await p.reload(); await p.waitForTimeout(150); await go(p, 'home');
  const t = await txt(p);
  ok('EC9 progress survives a reload', /3 of 9 opened/.test(t) && /Resume: Lesson 3/.test(t) && /Opened/.test(await p.locator('.eco-lrow[href="#lesson/2"]').innerText()));
  const keys = await p.evaluate(() => Object.keys(localStorage).filter(k => /econ/i.test(k)));
  ok('EC9 one key, amrkc_economics_v1', keys.length === 1 && keys[0] === 'amrkc_economics_v1', keys.join());
  ok('EC9 no Lab entry is stored', !(await p.evaluate(() => localStorage.getItem('amrkc_economics_v1'))).includes('91.37'));
  await go(p, 'lesson/3'); const c3 = E.lessons[2].checks[0];
  await p.click(`[data-c="${c3.id}"][data-k="${c3.opts.findIndex(o => o.ok)}"]`); await go(p, 'home');
  ok('EC9 once a lesson\'s check is answered, Resume moves on to the next lesson', /Continue: Lesson 4, Reading an EMS profit and loss statement/.test(await txt(p)) && await p.locator('a.qk-btn.primary[href="#lesson/4"]').count() === 1);
  p.once('dialog', d => d.dismiss());
  await p.click('[data-act="reset"]'); await p.waitForTimeout(100);
  ok('EC9 Reset asks first, and Cancel keeps everything', /3 of 9 opened/.test(await txt(p)) && !!(await store(p)));
  p.once('dialog', d => d.accept());
  await p.click('[data-act="reset"]'); await p.waitForTimeout(150);
  const after = await p.evaluate(() => ({ eco: localStorage.getItem('amrkc_economics_v1'), indep: localStorage.getItem('amrkc_indep_v1'), other: localStorage.getItem('someone_else') }));
  ok('EC9 Reset clears this course only', /0 of 9 opened/.test(await txt(p)) && (after.eco === null || !/"1"/.test(after.eco)) && after.indep === '{"best":90}' && after.other === 'keep', JSON.stringify(after));
  await go(p, 'lesson/9'); const c9 = E.lessons[8].checks[0];
  await p.click(`[data-c="${c9.id}"][data-k="${c9.opts.findIndex(o => o.ok)}"]`); await go(p, 'home');
  ok('EC9 after Lesson 9, Resume goes on to the assessment', /Continue: the final assessment/.test(await txt(p)) && await p.locator('a.qk-btn.primary[href="#assessment"]').count() === 1);
  await p.context().close();

  const q = await open('', { init: () => { const no = () => { throw new DOMException('blocked', 'SecurityError'); }; Storage.prototype.setItem = no; Storage.prototype.getItem = no; Storage.prototype.removeItem = no; } });
  ok('EC9 storage refused: the course says so and still opens', /isn.t saving progress/.test(await txt(q)));
  await go(q, 'lesson/1');
  const c = E.lessons[0].checks[0];
  await q.click(`[data-c="${c.id}"][data-k="${c.opts.findIndex(o => o.ok)}"]`);
  ok('EC9 storage refused: lessons and checks still work', /Correct/.test(await txt(q, '#fb-' + c.id)));
  await go(q, 'lab/payer');
  ok('EC9 storage refused: the Lab still works', /\$520\.00/.test(await txt(q, '.eco-key')));
  await go(q, 'assessment'); await q.click('[data-act="startquiz"]'); await q.waitForTimeout(80);
  ok('EC9 storage refused: the assessment still runs', /Question 1 of 15/.test(await txt(q, '.qk-qmeta')));
  await q.context().close();
}

console.log('\nEC10 phone and desktop');
{
  const routes = ['home', ...E.lessons.map(l => 'lesson/' + l.n), 'lab', 'lab/waterfall', 'lab/payer', 'lab/readiness', 'lab/workload', 'lab/shift', 'lab/breakeven', 'lab/sensitivity', 'assessment', 'glossary', 'sources'];
  for (const w of [375, 1280]) {
    const p = await open('', { w, h: w < 600 ? 812 : 900 });
    const side = [];
    for (const r of routes) {
      await go(p, r); await p.waitForTimeout(60);
      await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
      const s = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (s > 0) side.push(r + ' ' + s);
      const clipped = await p.evaluate(() => [...document.querySelectorAll('.eco-in input')].filter(i => i.getBoundingClientRect().width < 40).map(i => i.id));
      if (clipped.length) side.push(r + ' narrow input ' + clipped.join(','));
    }
    ok(`EC10 at ${w} px nothing scrolls sideways and no number box is squeezed`, side.length === 0, side.join(' | '));
    await go(p, 'lab/breakeven');
    const f = await p.locator('form.eco-form').boundingBox(), res = await p.locator('.eco-results').boundingBox();
    ok(`EC10 at ${w} px the Lab is ${w < 600 ? 'one column' : 'inputs beside results'}`,
      w < 600 ? res.y >= f.y + f.height - 1 : res.x > f.x + f.width - 1 && Math.abs(res.y - f.y) < 4, JSON.stringify({ f, res }));
    await go(p, 'lab/payer');
    const peek = p.locator('#peek-payer');
    if (w < 600) {
      const pb = await peek.boundingBox(), vh = await p.evaluate(() => window.innerHeight);
      ok('EC10 on a phone the headline result stays in view at the foot of the form', !!pb && pb.y + pb.height <= vh + 1 && pb.y > vh - 120 && pb.height >= 44 && /\$520\.00/.test(await peek.innerText()), JSON.stringify({ pb, vh }));
      await p.fill('#f-payer-share2', '10'); await p.fill('#f-payer-share1', '35');
      ok('EC10 the result bar follows the entries', /\$450\.00/.test(await peek.innerText()));
      await p.fill('#f-payer-share0', '50');
      ok('EC10 the result bar says when there is no result, and why', /No results yet\. Make the shares total 100%/.test(await peek.innerText()));
      await p.fill('#f-payer-share0', '40');
      await peek.click(); await p.waitForTimeout(300);
      const rt = await p.locator('#res-payer').boundingBox();
      ok('EC10 tapping it shows the results', rt.y >= 0 && rt.y < 140 && await p.evaluate(() => document.activeElement && document.activeElement.id) === 'res-h-payer', JSON.stringify(rt));
    } else ok('EC10 on a wide screen the results sit beside the form, so no result bar', !(await peek.isVisible()));
    await p.context().close();
  }
}

console.log('\nEC11 accessibility (axe-core)');
{
  const axePath = join(ROOT, 'test/node_modules/axe-core/axe.min.js');
  if (!fs.existsSync(axePath)) ok('EC11 axe-core is installed (cd test && npm install)', false);
  else {
    const AXE = await readFile(axePath, 'utf8');
    const found = [];
    const states = [
      ['contents', 'home', null], ['lesson 1', 'lesson/1', null], ['lesson 2', 'lesson/2', null],
      ['lesson 4, P&L open', 'lesson/4', async p => { await p.click('[data-act="pnlextra"]'); await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); }],
      ['lesson 5', 'lesson/5', null], ['lesson 7', 'lesson/7', null], ['lesson 8, exercise answered', 'lesson/8', async p => p.click('[data-c="l8ift"][data-k="1"]')],
      ['lesson 9', 'lesson/9', null], ['lab', 'lab', null],
      ['payer, shares off', 'lab/payer', async p => p.fill('#f-payer-share0', '45')], ['readiness', 'lab/readiness', null], ['workload', 'lab/workload', null],
      ['shift', 'lab/shift', null], ['break-even, table open', 'lab/breakeven', async p => p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }))],
      ['sensitivity', 'lab/sensitivity', null],
      ['a question answered', 'assessment', async p => { await p.click('[data-act="startquiz"]'); await p.locator('[data-act="answer"]').first().click(); }],
      ['glossary', 'glossary', null], ['sources', 'sources/7', null]
    ];
    for (const [label, hash, setup] of states) {
      const p = await open(hash);
      if (setup) await setup(p);
      await p.waitForTimeout(100);
      await p.addScriptTag({ content: AXE });
      const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
      r.violations.forEach(v => v.nodes.forEach(n => found.push(`${label}: ${v.id} ${n.target.join(' ')}`)));
      await p.context().close();
    }
    ok('EC11 no violations on the contents, the lessons, the Lab, the assessment, the glossary or the sources', found.length === 0, found.slice(0, 8).join(' | '));
  }
}

console.log('\nEC12 wired into the app');
{
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  const sw = await readFile(join(ROOT, 'sw.js'), 'utf8');
  const page = await readFile(join(ROOT, 'economics-of-ems.html'), 'utf8');
  const training = (idx.match(/training:\s*\[([\s\S]*?)\n\s*\]/) || [])[1] || '';
  ok('EC12 listed under More → Training', training.includes("href:'economics-of-ems.html'") && /title:'The Economics of EMS'/.test(training));
  ok('EC12 the page, its content and its calculations are precached',
    ["'./economics-of-ems.html'", "'./economics-of-ems-content.js'", "'./economics-of-ems-calc.js'"].every(f => sw.includes(f)));
  ok('EC12 the crew login loads first', /<head>\s*<script src="auth-gate\.js"><\/script>/.test(page));
  ok('EC12 the way back goes to index.html#back', page.includes('href="index.html#back"'));
  ok('EC12 no script from another site', !/<script[^>]+src="https?:/.test(page));
  const p = await open('', { w: 390 });
  await p.goto(ORIGIN + '/index.html'); await p.waitForTimeout(800);
  const found = await p.evaluate(() => typeof MORE_ITEMS !== 'undefined' && MORE_ITEMS.training.some(i => i.href === 'economics-of-ems.html'));
  ok('EC12 the app shell knows the card', found);
  await p.context().close();
}

ok('EC0 no script errors on any page visited', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n==== ${pass} passed, ${fail} failed ====`);
if (fails.length) console.log('FAILURES:\n - ' + fails.join('\n - '));
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
