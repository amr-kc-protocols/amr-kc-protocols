/*
 * EKG Rhythm Reading — page test
 * ------------------------------
 * Drives the real page (ekg-reading.html) in headless Chromium.
 *
 * The checks that matter most keep the page from teaching something wrong:
 *
 *   E2  Every strip is read again here by an independent classifier, written
 *       from the textbook criteria and working only from what was drawn
 *       (QRS onsets and widths, P-wave times and shapes, pacer spikes, the
 *       background). It must name the strip the rhythm the page says it is,
 *       for hundreds of strips of every rhythm. So no strip can have two
 *       right answers, and none can be mislabeled.
 *   E3  The page's answer key (rate, regularity, PR, QRS) agrees with the
 *       same measurements made here, and sits inside the textbook ranges.
 *   E4  The trace really shows those events: a QRS where a QRS is, a flat
 *       line for asystole.
 *   E5  Every question has exactly one right answer, and the rate answer is
 *       the nearest choice whichever counting method the learner uses.
 *
 * The rest drives the page: lessons, library, practice modes, progress,
 * storage, layout at 320 / 390 / 1366 px, accessibility, and the link in.
 *
 * Run:  cd test && npm install && node ekg.test.mjs
 */
import http from 'http';
import fs from 'fs';
import { readFile } from 'fs/promises';
import { extname, join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import vm from 'vm';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.css':'text/css' };
const srv = http.createServer(async (q, r) => {
  try { const u = decodeURIComponent(q.url.split('?')[0]); const d = await readFile(join(ROOT, u === '/' ? 'index.html' : u));
    r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end('not found'); }
});
await new Promise(r => srv.listen(0, r));
const ORIGIN = `http://localhost:${srv.address().port}`;
const PAGE = ORIGIN + '/ekg-reading.html';

async function launch() {
  const known = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
  const exe = process.env.CHROMIUM_PATH || (fs.existsSync(known) ? known : null);
  try { return await chromium.launch(exe ? { executablePath: exe } : {}); }
  catch { return await chromium.launch(); }
}
const browser = await launch();

let pass = 0, fail = 0; const fails = [];
function ok(name, cond, extra) { if (cond) pass++; else { fail++; fails.push(name + (extra ? ('  [' + extra + ']') : '')); }
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (!cond && extra ? ('  [' + extra + ']') : '')); }

async function fresh(w = 390, h = 844, hash = '') {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERR:' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/net::ERR|fonts\.googleapis|Failed to load resource/.test(m.text())) errs.push('CONSOLE:' + m.text()); });
  page._errs = errs;
  await page.goto(PAGE);
  await page.evaluate(() => localStorage.clear());
  await page.goto(PAGE + hash);
  await page.reload();
  await page.waitForTimeout(60);
  return page;
}
const go = async (p, h) => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(80); };

/* ═══ An independent reading of a strip ═══════════════════════════════════
   Works on the events the page drew, in seconds. Thresholds are the
   textbook ones: wide is 0.12 s or more; normal PR 0.12–0.20 s. */
const DUR = 6;
const inW = t => t >= 0 && t < DUR;
const diffs = a => a.slice(1).map((x, i) => x - a[i]);
const same = a => a.length > 0 && Math.max(...a) - Math.min(...a) < 0.002;
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };

function read(S) {
  const Q = S.q.slice().sort((a, b) => a.t - b.t), qs = Q.filter(q => inW(q.t));
  const P = S.p.slice().sort((a, b) => a.t - b.t), ps = P.filter(p => inW(p.t + p.d / 2));
  const rr = diffs(qs.map(q => q.t));
  // The P wave that could have conducted this QRS: it starts 0.03–0.45 s
  // before the QRS and after the previous QRS began.
  const pBefore = q => { const prev = Q.filter(x => x.t < q.t - 1e-9).pop();
    return P.filter(p => p.t < q.t - 0.03 && p.t > q.t - 0.45 && (!prev || p.t > prev.t)).pop() || null; };
  // A P wave with no QRS in the 0.45 s after it starts did not conduct.
  const blocked = p => !Q.some(q => q.t > p.t + 0.03 && q.t < p.t + 0.45);
  const regular = rr.length >= 1 && same(rr);
  const rate = !qs.length ? null : regular ? Math.round(60 / rr[0]) : qs.length * 10;
  return { Q, qs, P, ps, rr, pBefore, blocked, regular, rate };
}

function classify(S) {
  const A = read(S), { qs, ps, rr, regular, rate } = A;
  if (!qs.length) return S.bg ? ({ vf: 'vf', tdp: 'tdp', asys: 'asys' })[S.bg.type] || '?no-qrs' : '?empty';
  const spk = S.spk.filter(s => inW(s.t));
  if (spk.length) {
    const lost = spk.filter(s => s.ch === 'V' && !S.q.some(q => q.t >= s.t && q.t - s.t < 0.05));
    if (lost.length) return 'failcap';
    return spk.some(s => s.ch === 'A') ? 'avpace' : 'vpace';
  }
  if (S.bg && S.bg.type === 'af') return ps.length ? '?af-with-p' : 'afib';
  if (S.bg && S.bg.type === 'flutter') return ps.length ? '?flutter-with-p' : 'aflut';
  const wide = qs.map(q => q.w >= 0.12), nWide = wide.filter(Boolean).length;
  // Ventricular ectopy: wide beats, without a P wave of their own, among narrow beats.
  if (nWide && nWide < qs.length) {
    const ect = qs.filter((q, i) => wide[i]);
    if (ect.some(q => { const p = A.pBefore(q); return p && q.t - p.t >= 0.12; })) return '?wide-beat-has-a-p';
    if (qs.length >= 4 && wide.every((w, i) => i === 0 || w !== wide[i - 1])) return 'bigem';
    return new Set(ect.map(q => q.k)).size >= 2 ? 'mfpvc' : 'pvc';
  }
  // No sinus P waves: a junctional or ventricular focus, or SVT.
  if (!ps.length || ps.some(p => p.sh === 'inv')) {
    if (!regular) return '?irregular-without-p';
    if (nWide === qs.length) return ps.length ? '?wide-with-retro-p' : rate <= 40 ? 'idio' : rate <= 100 ? 'aivr' : 'vt';
    if (!ps.length && rate > 100) return 'svt';
    const prs = qs.map(q => { const p = A.pBefore(q); return p ? q.t - p.t : null; }).filter(x => x != null);
    if (prs.some(x => x >= 0.12)) return '?junctional-p-with-normal-pr';
    return rate < 40 ? '?slow' : rate <= 60 ? 'junc' : rate <= 100 ? 'ajr' : '?junctional-tachycardia';
  }
  // Sinus P waves. Are any not conducted?
  const blocked = ps.filter(A.blocked);
  const ms = x => Math.round(x * 1000) / 1000;
  const prs = qs.map(q => { const p = A.pBefore(q); return p ? ms(q.t - p.t) : null; });
  if (blocked.length) {
    const pp = diffs(ps.map(p => p.t));
    if (!same(pp)) return '?pp-irregular-with-block';
    const cond = prs.filter(x => x != null), prConst = cond.length >= 2 && same(cond);
    if (regular) {
      const f = rr[0] / pp[0];
      if (Math.abs(f - 2) < 0.01 && prConst) return 'avb21';
      if (Math.abs(f - Math.round(f)) >= 0.1) return 'avb3';
      return '?regular-block-unclear';
    }
    if (prConst) return 'avb2ii';
    // Wenckebach: within each run of conducted P waves the PR lengthens; the
    // first one after a dropped P is the shortest.
    const runs = []; let cur = [];
    ps.forEach(p => {
      if (A.blocked(p)) { if (cur.length) runs.push(cur); cur = []; return; }
      const q = A.Q.find(q => q.t > p.t + 0.03); cur.push(q.t - p.t);
    });
    if (cur.length) runs.push(cur);
    const grows = runs.every(r => r.every((x, i) => i === 0 || x > r[i - 1] + 0.01));
    return grows && runs.some(r => r.length >= 2) ? 'avb2i' : '?block-unclear';
  }
  // Every P conducts.
  if (prs.some(x => x == null)) return '?qrs-without-p';
  const shapes = new Set(qs.map(q => A.pBefore(q).sh));
  if (shapes.size >= 3) return rate > 100 && !regular ? 'mat' : '?three-p-shapes';
  const med = median(rr);
  if (rr.some(x => x > 1.7 * med)) return 'spause';
  if (qs.some((q, i) => i > 0 && rr[i - 1] < 0.85 * med && A.pBefore(q).sh !== 'up')) return 'pac';
  if (!regular) return Math.max(...rr) / Math.min(...rr) > 1.1 && shapes.size === 1 ? 'sarr' : '?irregular-sinus';
  if (!same(prs)) return '?pr-varies';
  if (prs[0] > 0.2) return 'avb1';
  if (prs[0] < 0.12) return '?short-pr';
  return rate < 50 ? 'sbrad' : rate < 60 ? '?sinus-50s' : rate <= 100 ? 'nsr' : 'stach';
}

/* Pull strips out of the page as plain data. */
const strips = (p, ids, n, from = 1) => p.evaluate(({ ids, n, from }) => {
  const out = [];
  ids.forEach(id => { for (let s = from; s < from + n; s++) {
    const S = window.EKG.make(id, s);
    out.push({ id, seed: s, p: S.p, q: S.q, spk: S.spk, bg: S.bg, key: S.key, meta: S.meta });
  } });
  return out;
}, { ids, n, from });

/* ═══ E1 — the page and its catalog ═══════════════════════════════════════ */
console.log('\nE1 page and catalog');
const P0 = await fresh(390);
const cat = await P0.evaluate(() => ({
  ids: window.EKG.IDS, sets: window.EKG.SETS.map(s => ({ id: s.id, ids: s.ids })),
  rh: window.EKG.RH.map(x => ({ id: x.id, name: x.name, conf: x.conf, crit: Object.keys(x.crit), clue: x.clue, pit: x.pit, rate: x.rate })),
  lessons: window.EKG.lessons.length, title: document.title, h1: document.querySelector('h1') && document.querySelector('h1').textContent,
  gate: !!document.querySelector('script[src="auth-gate.js"]'), firstScript: document.querySelector('head script') && document.querySelector('head script').getAttribute('src')
}));
const IDS = cat.ids;
ok('E1 the page loads with no errors', P0._errs.length === 0, P0._errs.join('|'));
ok('E1 the crew login screen loads first', cat.firstScript === 'auth-gate.js');
ok('E1 29 rhythms', IDS.length === 29, IDS.length);
ok('E1 ids are unique', new Set(IDS).size === IDS.length);
ok('E1 names are unique', new Set(cat.rh.map(x => x.name)).size === cat.rh.length);
ok('E1 every rhythm lists rate, rhythm, P, PR and QRS criteria', cat.rh.every(x => ['Rate', 'Rhythm', 'P waves', 'PR', 'QRS'].every(k => x.crit.includes(k))),
   cat.rh.filter(x => x.crit.length !== 5).map(x => x.id).join());
ok('E1 every rhythm has a clue and a pitfall', cat.rh.every(x => x.clue && x.pit));
ok('E1 look-alikes are real rhythms, not the rhythm itself, four of them', cat.rh.every(x => x.conf.length === 4 && x.conf.every(c => IDS.includes(c) && c !== x.id)),
   cat.rh.filter(x => !(x.conf.length === 4 && x.conf.every(c => IDS.includes(c) && c !== x.id))).map(x => x.id).join());
ok('E1 every rhythm is in some set besides Everything', IDS.every(id => cat.sets.some(s => s.id !== 'all' && s.ids.includes(id))),
   IDS.filter(id => !cat.sets.some(s => s.id !== 'all' && s.ids.includes(id))).join());
ok('E1 Everything is everything', (cat.sets.find(s => s.id === 'all') || { ids: [] }).ids.length === IDS.length);
ok('E1 every set has at least four rhythms, so four-choice questions work', cat.sets.every(s => s.ids.length >= 4 && s.ids.every(id => IDS.includes(id))));
ok('E1 eight lessons', cat.lessons === 8);
ok('E1 title', /EKG Rhythm Reading/.test(cat.title) && /EKG Rhythm Reading/.test(cat.h1));

/* ═══ E2 — every strip names itself ═══════════════════════════════════════ */
console.log('\nE2 independent classifier');
const N = +process.env.EKG_STRIPS || 160;     // EKG_STRIPS=2000 for a deeper run
const all = [];
for (const id of IDS) for (let from = 1; from <= N; from += 400) all.push(...await strips(P0, [id], Math.min(400, N - from + 1), from));
const wrong = {};
all.forEach(S => { const c = classify(S); if (c !== S.id) (wrong[S.id] = wrong[S.id] || []).push(S.seed + '→' + c); });
IDS.forEach(id => ok(`E2 ${id}: ${N} strips read as ${id}`, !wrong[id], (wrong[id] || []).slice(0, 5).join(' ')));
// The same seed draws the same strip, so a learner's "new example" is reproducible in a bug report.
const twice = await P0.evaluate(() => JSON.stringify(window.EKG.make('avb2i', 77).q) === JSON.stringify(window.EKG.make('avb2i', 77).q));
ok('E2 a seed always draws the same strip', twice);

/* ═══ E3 — the answer key ═════════════════════════════════════════════════ */
console.log('\nE3 answer key');
const keyBad = { n: [], rate: [], reg: [], qrs: [], pr: [], prk: [] };
all.forEach(S => {
  const A = read(S), k = S.key, tag = S.id + '#' + S.seed;
  if (k.n !== A.qs.length) keyBad.n.push(tag);
  if (k.reg == null) { if (k.rate != null) keyBad.rate.push(tag + ' rate without rhythm'); }
  else if (k.reg === 'regular') {
    if (!A.regular) keyBad.reg.push(tag + ' says regular');
    else if (k.rate !== Math.round(60 / A.rr[0])) keyBad.rate.push(tag + ' ' + k.rate + '≠' + Math.round(60 / A.rr[0]));
  } else {
    if (A.regular) keyBad.reg.push(tag + ' says ' + k.reg + ' but R-R is constant');
    if (k.rate !== A.qs.length * 10) keyBad.rate.push(tag + ' ' + k.rate + '≠' + A.qs.length * 10);
    // Interrupted: take out the intervals into and out of early beats, and the
    // pauses, and what is left is perfectly regular.
    if (k.reg === 'interrupted') { const m = median(A.rr);
      const base = A.rr.filter((x, i) => !A.qs[i].ect && !A.qs[i + 1].ect && x < 1.5 * m);
      if (!same(base) || base.length === A.rr.length) keyBad.reg.push(tag + ' interrupted, but the underlying rhythm is not regular'); }
  }
  const widths = A.qs.map(q => q.w >= 0.12);
  const want = !A.qs.length ? null : widths.every(w => !w) ? 'narrow' : widths.every(w => w) ? 'wide' : 'mixed';
  if (k.qrs !== want) keyBad.qrs.push(tag + ' ' + k.qrs + '≠' + want);
  if (k.qrsW != null && A.qs.length && !A.qs.some(q => Math.abs(q.w - k.qrsW) < 1e-9)) keyBad.qrs.push(tag + ' width ' + k.qrsW + ' not on the strip');
  if (k.pr != null) {
    const prs = A.qs.filter(q => !q.ect && A.pBefore(q)).map(q => q.t - A.pBefore(q).t);
    if (!prs.length || prs.some(x => Math.abs(x - k.pr) > 0.0015)) keyBad.pr.push(tag + ' ' + k.pr + ' vs ' + prs.map(x => x.toFixed(3)).join(','));
    const c = k.prk[0];
    if ((c === 'normal' && !(k.pr >= 0.12 && k.pr <= 0.20)) || (c === 'long' && !(k.pr > 0.20)) || (c === 'short' && !(k.pr < 0.12))) keyBad.prk.push(tag + ' ' + c + ' ' + k.pr);
  }
});
Object.keys(keyBad).forEach(f => ok(`E3 key ${f} agrees with the strip`, keyBad[f].length === 0, keyBad[f].slice(0, 4).join(' | ')));

/* Rates stay inside the textbook ranges, away from the edges where sources
   disagree (sinus bradycardia is under 60 in most courses and under 50 in
   the 2018 ACC/AHA/HRS guideline). */
const BANDS = { nsr: [60, 100], sbrad: [30, 49], stach: [101, 150], svt: [151, 250], junc: [40, 60], ajr: [61, 100],
  idio: [20, 40], aivr: [41, 100], vt: [101, 250], avb1: [60, 100], avb21: [30, 59], vpace: [50, 90], avpace: [50, 90], mat: [101, 160] };
Object.keys(BANDS).forEach(id => {
  const out = all.filter(S => S.id === id && !(S.key.rate >= BANDS[id][0] && S.key.rate <= BANDS[id][1])).map(S => S.seed + ':' + S.key.rate);
  ok(`E3 ${id} rate stays within ${BANDS[id].join('–')}`, out.length === 0, out.slice(0, 5).join(' '));
});
const flut = all.filter(S => S.id === 'aflut'), flutBad = flut.filter(S => !(S.meta.atrial >= 250 && S.meta.atrial <= 350));
ok('E3 flutter waves at 250–350 /min', flutBad.length === 0, flutBad.map(S => S.meta.atrial).slice(0, 5).join());
const chb = all.filter(S => S.id === 'avb3'), chbBad = chb.filter(S => !(S.meta.atrial > S.key.rate));
ok('E3 complete block: atria faster than ventricles', chbBad.length === 0);
const chbEsc = chb.filter(S => (S.key.qrs === 'narrow' && !(S.key.rate >= 40 && S.key.rate <= 60)) || (S.key.qrs === 'wide' && !(S.key.rate >= 20 && S.key.rate <= 40)));
ok('E3 complete block: junctional escape 40–60, ventricular escape 20–40', chbEsc.length === 0, chbEsc.map(S => S.key.qrs + S.key.rate).slice(0, 5).join());
const pvcW = all.filter(S => ['pvc', 'bigem', 'mfpvc'].includes(S.id)).filter(S => S.q.some(q => q.ect && q.w < 0.12));
ok('E3 every PVC is wide', pvcW.length === 0);
const mat = all.filter(S => S.id === 'mat');
ok('E3 MAT: at least three P-wave shapes on every strip', mat.every(S => new Set(read(S).qs.map(q => read(S).pBefore(q).sh)).size >= 3));
const af = all.filter(S => S.id === 'afib');
const afFlat = af.filter(S => { const rr = read(S).rr; return Math.max(...rr) - Math.min(...rr) < 0.1; });
ok('E3 AF: R-R intervals spread at least 0.10 s (irregularly irregular)', afFlat.length === 0, afFlat.map(S => S.seed).slice(0, 5).join());
const afVar = af.filter(S => !(S.key.rate > 100 ? /rapid/ : S.key.rate < 60 ? /slow/ : /controlled/).test(S.key.variant));
ok('E3 AF: the RVR label follows the counted rate', afVar.length === 0, afVar.map(S => S.key.rate + ' ' + S.key.variant).slice(0, 3).join(' | '));
const regOk = all.filter(S => S.key.reg != null && !(S.key.regOk && S.key.regOk.includes(S.key.reg) && (S.key.regOk.length === 1 || (S.id === 'aflut' && S.key.reg === 'irregular'))));
ok('E3 only flutter with variable conduction accepts two regularity readings', regOk.length === 0, regOk.map(S => S.id + '#' + S.seed).slice(0, 4).join());
const wenk = all.filter(S => S.id === 'avb2i');
ok('E3 Wenckebach: the longest PR comes right before the dropped P', wenk.every(S => {
  const A = read(S); return A.ps.every((p, i) => { if (!A.blocked(p) || i === 0) return true;
    const prev = A.ps[i - 1]; if (A.blocked(prev)) return false; const q = A.Q.find(q => q.t > prev.t + 0.03); return q.t - prev.t >= 0.259; }); }));
const pause = all.filter(S => S.id === 'spause');
ok('E3 sinus pause: no P wave inside the pause, and it is not a whole multiple of the P-P', pause.every(S => {
  const A = read(S), m = median(A.rr), i = A.rr.findIndex(x => x > 1.7 * m); if (i < 0) return false;
  const a = A.qs[i].t, b = A.qs[i + 1].t, f = (b - a) / m;
  return !A.P.some(p => p.t > a + 0.05 && p.t < b - 0.3) && Math.abs(f - Math.round(f)) >= 0.2; }));

/* ═══ E4 — the trace shows the events ═════════════════════════════════════ */
console.log('\nE4 trace');
const trace = await P0.evaluate(() => {
  const E = window.EKG, res = {};
  E.IDS.forEach(id => {
    const r = { qrsLow: 0, qrsN: 0, maxAbs: 0, paceLow: 0, pLow: 0, pN: 0 };
    for (let s = 1; s <= 20; s++) {
      const S = E.make(id, s), y = E.sample(S), at = t => y[Math.round(t * E.FS)];
      let mx = 0; for (let i = 0; i < y.length; i++) mx = Math.max(mx, Math.abs(y[i])); r.maxAbs = Math.max(r.maxAbs, mx);
      S.q.filter(q => q.t >= 0 && q.t + q.w < E.DUR).forEach(q => {
        let peak = 0; for (let t = q.t; t <= q.t + q.w; t += 0.001) peak = Math.max(peak, Math.abs(at(t)));
        r.qrsN++; if (peak < 0.45) r.qrsLow++;
      });
      S.spk.filter(x => x.t >= 0 && x.t < E.DUR).forEach(x => { if (at(x.t + 0.001) < 0.6) r.paceLow++; });
      // a P wave standing clear of every QRS and T is visible above the baseline
      S.p.filter(p => p.t >= 0.05 && p.t + p.d < E.DUR - 0.05 && !S.q.some(q => { const T = E.tWave(q); return p.t < T.t + T.d && p.t + p.d > q.t - 0.03; })).forEach(p => {
        const base = (at(p.t - 0.02) + at(p.t + p.d + 0.02)) / 2;
        let ext = 0; for (let t = p.t; t <= p.t + p.d; t += 0.001) ext = Math.max(ext, Math.abs(at(t) - base));
        r.pN++; if (ext < 0.06) r.pLow++;
      });
    }
    res[id] = r;
  });
  return res;
});
IDS.filter(id => trace[id].qrsN).forEach(id => ok(`E4 ${id}: every QRS stands out (≥0.45 mV)`, trace[id].qrsLow === 0, trace[id].qrsLow + ' of ' + trace[id].qrsN));
ok('E4 P waves that stand clear are visible (≥0.06 mV)', IDS.every(id => trace[id].pLow === 0), IDS.filter(id => trace[id].pLow).map(id => id + ':' + trace[id].pLow + '/' + trace[id].pN).join());
ok('E4 pacer spikes are drawn', IDS.every(id => trace[id].paceLow === 0));
ok('E4 asystole stays under 0.2 mV', trace.asys.maxAbs < 0.2, trace.asys.maxAbs.toFixed(3));
ok('E4 every trace fits the paper (+2.0 to −1.8 mV)', IDS.every(id => trace[id].maxAbs < 1.8), IDS.map(id => id + ':' + trace[id].maxAbs.toFixed(2)).filter((x, i) => trace[IDS[i]].maxAbs >= 1.8).join());

/* ═══ E5 — every question has one right answer ════════════════════════════ */
console.log('\nE5 questions');
const qres = await P0.evaluate(() => {
  const E = window.EKG, R = E.Rng(12345), bad = { name4: [], nameAll: [], measure: [], guide: [], rateNear: [] }, counts = { measure: {} };
  E.SETS.forEach(set => set.ids.forEach(id => { for (let s = 1; s <= 12; s++) {
    const S = E.make(id, 900 + s);
    const o4 = E.nameOpts(S, set.ids, '4', R), okN = o4.filter(o => o.ok);
    if (o4.length !== 4 || okN.length !== 1 || okN[0].v !== id || new Set(o4.map(o => o.v)).size !== 4 || o4.some(o => !set.ids.includes(o.v)))
      bad.name4.push(set.id + ':' + id);
    const oa = E.nameOpts(S, set.ids, 'all', R);
    if (oa.length !== set.ids.length || oa.filter(o => o.ok).length !== 1) bad.nameAll.push(set.id + ':' + id);
  } }));
  E.IDS.forEach(id => { for (let s = 1; s <= 30; s++) {
    const S = E.make(id, 3000 + s);
    Object.keys(E.MEASURE).forEach(sk => {
      if (!E.MEASURE[sk].ok(S)) return;
      counts.measure[sk] = (counts.measure[sk] || 0) + 1;
      const Q = E.measureQ(sk, S, R), right = Q.opts.filter(o => o.ok);
      if (right.length !== 1 || new Set(Q.opts.map(o => o.t)).size !== Q.opts.length || Q.opts.some(o => typeof o.v === 'number' && o.v <= 0)) bad.measure.push(sk + ':' + id + '#' + s);
      if (sk === 'rate') {
        if (right[0].v !== S.key.rate) bad.measure.push('rate value ' + id);
        // whichever way the learner counts, the right choice is the nearest one
        [S.key.rate, S.key.n * 10].forEach(est => {
          const near = Q.opts.slice().sort((a, b) => Math.abs(a.v - est) - Math.abs(b.v - est))[0];
          if (!near.ok) bad.rateNear.push(id + '#' + s + ' est ' + est + ' → ' + near.v + ' (key ' + S.key.rate + ')');
        });
      }
      if (sk === 'pr' && Math.abs(right[0].v - S.key.pr) > 1e-9) bad.measure.push('pr value ' + id);
      if (sk === 'qrs' && Math.abs(right[0].v - S.key.qrsW) > 1e-9) bad.measure.push('qrs value ' + id);
    });
    if (!E.NO_GUIDE[id]) {
      const g = E.guideSteps(S, R);
      if (g.length !== 5 || g.some(st => st.opts.filter(o => o.ok).length < 1)) bad.guide.push(id + '#' + s + ' ' + g.map(st => st.id + st.opts.filter(o => o.ok).length).join());
    }
  } });
  return { bad, counts };
});
ok('E5 four-choice naming: four different rhythms from the set, one right', qres.bad.name4.length === 0, qres.bad.name4.slice(0, 5).join());
ok('E5 whole-set naming lists the whole set, one right', qres.bad.nameAll.length === 0, qres.bad.nameAll.slice(0, 5).join());
ok('E5 measure questions: one right answer, no duplicates, right value', qres.bad.measure.length === 0, qres.bad.measure.slice(0, 5).join());
ok('E5 rate: the right choice is nearest by the 1500 method and by the six-second count', qres.bad.rateNear.length === 0, qres.bad.rateNear.slice(0, 4).join(' | '));
ok('E5 every guided step has a right answer', qres.bad.guide.length === 0, qres.bad.guide.slice(0, 4).join(' | '));
ok('E5 there are strips for every measuring skill', ['rate', 'reg', 'pr', 'qrs'].every(k => qres.counts.measure[k] > 100), JSON.stringify(qres.counts.measure));
await P0.context().close();

/* ═══ E6 — lessons ════════════════════════════════════════════════════════ */
console.log('\nE6 lessons');
{ const p = await fresh(390);
  ok('E6 home shows six ways in', (await p.locator('a.topic').count()) === 6);
  let drawn = 0, checks = 0, right = 0, wrongShown = 0;
  for (let i = 0; i < 8; i++) {
    await go(p, 'learn/' + i);
    const cvs = await p.locator('canvas').evaluateAll(cs => cs.map(c => c.width > 100 && c.height > 50));
    drawn += cvs.filter(Boolean).length;
    if (!cvs.every(Boolean)) ok(`E6 lesson ${i + 1} strips drawn`, false);
    const blocks = await p.locator('[data-check]').count();
    const lesson = await p.evaluate(i => window.EKG.lessons[i].b.filter(b => b[0] === 'check').map(b => b[3]), i);
    for (let b = 0; b < blocks; b++) {
      checks++;
      const blk = p.locator('[data-check]').nth(b);
      const pick = b % 2 ? lesson[b] : (lesson[b] + 1) % 4;      // answer some right, some wrong
      await blk.locator('.opt').nth(pick).click();
      const cls = await blk.locator('.fb').getAttribute('class');
      if (pick === lesson[b] && /\bok\b/.test(cls)) right++;
      if (pick !== lesson[b] && /\bno\b/.test(cls) && (await blk.locator('.opt.ok').count()) === 1) wrongShown++;
    }
    const next = p.locator('[data-done]');
    if (await next.count()) await next.click();
  }
  ok('E6 every lesson strip is drawn', drawn >= 13, drawn);
  ok('E6 at least ten check questions', checks >= 10, checks);
  ok('E6 a right answer says so; a wrong one shows the right one', right + wrongShown === checks, `${right}+${wrongShown} of ${checks}`);
  await go(p, 'home');
  ok('E6 finished lessons are counted on Home', /8 of 8 lessons done/.test(await p.locator('#app').textContent()));
  await go(p, 'learn/6');
  for (let i = 0; i < 6; i++) { const b = p.locator('[data-walk-next]'); if (await b.count()) await b.click(); }
  const walk = await p.locator('#walk').textContent();
  ok('E6 the worked example walks all five steps and names the rhythm', ['Rate', 'Regularity', 'P waves', 'PR interval', 'QRS width', 'Name it'].every(s => walk.includes(s)), walk.slice(0, 200));
  const links = await p.evaluate(() => { location.hash = 'learn/7'; return new Promise(r => setTimeout(() => r([...document.querySelectorAll('#app a[href^="protocols.html"]')].map(a => a.getAttribute('href'))), 80)); });
  ok('E6 the arrest lesson links Protocols II-1–4, V-14, V-15 and V-16', links.length === 4, links.join());
  ok('E6 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

/* ═══ E7 — protocol links land on the right page ══════════════════════════ */
console.log('\nE7 protocol links');
{ const src = await readFile(join(ROOT, 'protocols-index.js'), 'utf8'), ctx = {};
  vm.createContext(ctx); vm.runInContext(src, ctx);
  const html = await readFile(join(ROOT, 'ekg-reading.html'), 'utf8');
  const want = { 'II-1': null, 'III-14': null, 'V-14': null, 'V-15': null, 'V-16': null };
  Object.keys(want).forEach(c => { const e = ctx.PROTOCOLS.find(x => x.c === c || x.c === c + '–4' || (c === 'II-1' && /^II-1/.test(x.c))); want[c] = e ? `protocols.html?p=${e.p}&amp;y=${e.y}` : null; });
  Object.keys(want).forEach(c => ok(`E7 ${c} link matches the protocol index`, want[c] && html.includes(want[c]), want[c]));
  const hrefs = [...html.matchAll(/protocols\.html\?p=(\d+)&amp;y=(\d+)/g)].map(m => m[1] + '/' + m[2]);
  const known = new Set(ctx.PROTOCOLS.map(e => e.p + '/' + e.y));
  ok('E7 every protocol link on the page is a real index entry', hrefs.every(h => known.has(h)), hrefs.filter(h => !known.has(h)).join()); }

/* ═══ E8 — library ════════════════════════════════════════════════════════ */
console.log('\nE8 library');
{ const p = await fresh(390, 844, '#library');
  ok('E8 the library lists all 29', (await p.locator('a.lib-row').count()) === 29);
  let good = 0;
  for (const id of IDS) {
    await go(p, 'rhythm/' + id);
    const r = await p.evaluate(() => ({ rows: document.querySelectorAll('.crit dt').length, cv: (c => c && c.width > 100)(document.getElementById('rs')),
      conf: document.querySelectorAll('a[href^="#rhythm/"]').length }));
    if (r.rows === 5 && r.cv && r.conf === 4) good++;
  }
  ok('E8 every rhythm page: criteria, a strip and four look-alikes', good === IDS.length, good);
  await go(p, 'rhythm/avb2i');
  await p.click('[data-mk]');
  ok('E8 markers switch on, with a legend', (await p.getAttribute('[data-mk]', 'aria-pressed')) === 'true' && await p.locator('#lg').isVisible());
  await p.click('[data-new]');
  await p.click('[data-drill]');
  await p.waitForTimeout(100);
  const pool = await p.evaluate(() => window.EKG.current().nameQ.opts.map(o => o.v));
  ok('E8 drilling a rhythm asks it against its look-alikes', /#name\/play$/.test(p.url()) && pool.every(v => ['avb2i', 'avb2ii', 'avb1', 'avb21', 'bigem'].includes(v)), pool.join());
  ok('E8 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

/* ═══ E9 — name the rhythm ════════════════════════════════════════════════ */
console.log('\nE9 name the rhythm');
{ const p = await fresh(390, 844, '#name');
  await p.click('[data-start]');
  await p.waitForTimeout(80);
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    const c = await p.evaluate(() => { const c = window.EKG.current(); return { id: c.S.id, k: c.nameQ.opts.findIndex(o => o.ok) }; });
    seen.add(c.id);
    await p.locator('#app .opt').nth(c.k).click();
    if (i === 0) {
      const fb = await p.locator('.fb').textContent();
      ok('E9 a right answer shows the reading: rate, rhythm, P, PR, QRS and the clue', /Correct/.test(fb) && ['Rate', 'Rhythm', 'P waves', 'QRS', 'The clue'].every(s => fb.includes(s)), fb.slice(0, 160));
      ok('E9 the strip is marked up after the answer', (await p.locator('#ps').getAttribute('aria-label')).includes(':'));
    }
    await p.click('[data-next]');
  }
  const pills = await p.locator('.pill').allTextContents();
  ok('E9 score and streak count up', pills.includes('12 / 12') && pills.includes('streak 12'), pills.join());
  ok('E9 strips come from the Essentials set', [...seen].every(id => ['nsr', 'sbrad', 'stach', 'afib', 'aflut', 'svt', 'pvc', 'vt', 'vf', 'asys'].includes(id)), [...seen].join());
  const c = await p.evaluate(() => { const c = window.EKG.current(); return { k: c.nameQ.opts.findIndex(o => !o.ok), right: c.S.id }; });
  await p.locator('#app .opt').nth(c.k).click();
  const fb = await p.locator('.fb').textContent();
  ok('E9 a wrong answer names the right rhythm and what the pick would need', /It is/.test(fb) && /would need/.test(fb), fb.slice(0, 120));
  ok('E9 the streak resets', (await p.locator('.pill').allTextContents()).includes('streak 0'));
  const st = await p.evaluate(() => window.EKG.state());
  const n = Object.values(st.name).reduce((a, b) => a + b.n, 0), k = Object.values(st.name).reduce((a, b) => a + b.ok, 0);
  ok('E9 every answer is recorded per rhythm', n === 13 && k === 12, n + '/' + k);
  ok('E9 best streak kept', st.streakBest === 12);
  // Consecutive repeats: walk 40 strips and look.
  let last = null, repeats = 0;
  for (let i = 0; i < 40; i++) {
    await p.click('[data-next]');
    const id = await p.evaluate(() => window.EKG.current().S.id); if (id === last) repeats++; last = id;
    await p.locator('#app .opt').first().click();
  }
  ok('E9 no rhythm twice in a row over 40 strips', repeats === 0, repeats);
  ok('E9 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

{ const p = await fresh(390, 844, '#name');
  await p.click('[data-set="blocks"]');
  await p.click('[data-ch="all"]');
  await p.click('[data-tg="guided"]');
  ok('E9 settings are remembered', await p.evaluate(() => { const o = window.EKG.state().opt; return o.set === 'blocks' && o.choices === 'all' && o.guided === true; }));
  await p.click('[data-start]');
  await p.waitForTimeout(80);
  let stepsOk = 0;
  for (let s = 0; s < 5; s++) {
    const k = await p.evaluate(s => window.EKG.current().steps[s].opts.findIndex(o => o.ok), s);
    await p.locator('#app .opt').nth(k).click();
    if (/Right/.test(await p.locator('.fb').textContent())) stepsOk++;
    await p.click('[data-step]');
  }
  ok('E9 guided mode walks five steps, each marked', stepsOk === 5, stepsOk);
  ok('E9 then asks for the name from the whole set (6 heart-block choices)', (await p.locator('#app .opt').count()) === 6);
  ok('E9 the finished steps stay on screen', (await p.locator('.done-steps div').count()) === 5);
  const meas = await p.evaluate(() => window.EKG.state().meas);
  ok('E9 guided steps count toward the skills', ['g_rate', 'g_reg', 'g_p', 'g_pr', 'g_qrs'].every(k => meas[k] && meas[k].ok === 1), JSON.stringify(meas));
  ok('E9 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

/* ═══ E10 — measure ═══════════════════════════════════════════════════════ */
console.log('\nE10 measure');
{ const p = await fresh(390, 844, '#measure');
  ok('E10 five drills offered', (await p.locator('a.topic').count()) === 5);
  for (const sk of ['rate', 'reg', 'pr', 'qrs']) {
    await go(p, 'measure/play/' + sk);
    let good = 0;
    for (let i = 0; i < 6; i++) {
      const c = await p.evaluate(() => { const c = window.EKG.current(); return { k: c.Q.opts.findIndex(o => o.ok), sk: c.skill }; });
      await p.locator('#app .opt').nth(c.k).click();
      const fb = await p.locator('.fb').textContent();
      if (c.sk === sk && /Correct/.test(fb) && /This strip/.test(fb)) good++;
      await p.click('[data-next]');
    }
    ok(`E10 ${sk}: six strips, marked right, with the working shown`, good === 6, good);
  }
  await go(p, 'measure/play/rate');
  const c = await p.evaluate(() => { const c = window.EKG.current(); return { how: c.S.key.how, rate: c.S.key.rate, n: c.S.key.n, k: c.Q.opts.findIndex(o => o.ok) }; });
  await p.locator('#app .opt').nth(c.k).click();
  const fb = await p.locator('.fb').textContent();
  ok('E10 the rate explanation shows the arithmetic', c.how === '1500' ? /1500 ÷/.test(fb) : fb.includes(c.n + ' × 10 = ' + c.rate), fb.slice(0, 140));
  const meas = await p.evaluate(() => window.EKG.state().meas);
  ok('E10 each skill is recorded', ['rate', 'reg', 'pr', 'qrs'].every(k => meas[k] && meas[k].n >= 6));
  ok('E10 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

/* ═══ E11 — speed round ═══════════════════════════════════════════════════ */
console.log('\nE11 speed round');
{ const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install();
  await p.goto(PAGE + '#speed');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.click('[data-sp="ess"]');
  await p.clock.runFor(300);
  ok('E11 the clock starts at 90', (await p.locator('#tm').textContent()).trim() === '90');
  for (let i = 0; i < 5; i++) {
    const k = await p.evaluate(() => window.EKG.current().opts.findIndex(o => o.ok));
    await p.locator('#app .opt').nth(k).click();
    await p.clock.runFor(400);
  }
  const k = await p.evaluate(() => window.EKG.current().opts.findIndex(o => !o.ok));
  await p.locator('#app .opt').nth(k).click();
  await p.clock.runFor(1200);
  ok('E11 five right counted', /5 right/.test(await p.locator('.bar').textContent()));
  await p.clock.runFor(92000);
  const t = await p.locator('#app').textContent();
  ok('E11 time up: the score, a new best', /5 right, a new best/.test(t), t.slice(0, 120));
  ok('E11 the miss is shown for review', (await p.locator('canvas[id^="mv"]').count()) === 1 && /You said/.test(t));
  ok('E11 best score saved', await p.evaluate(() => window.EKG.state().best.ess === 5));
  ok('E11 no errors', errs.length === 0, errs.join('|'));
  await ctx.close(); }

/* ═══ E12 — progress and storage ══════════════════════════════════════════ */
console.log('\nE12 progress and storage');
{ const p = await fresh(390, 844, '#name');
  await p.click('[data-start]');
  await p.waitForTimeout(80);
  for (let i = 0; i < 4; i++) {
    const k = await p.evaluate(() => window.EKG.current().nameQ.opts.findIndex(o => o.ok));
    await p.locator('#app .opt').nth(k).click(); await p.click('[data-next]');
  }
  await p.reload(); await go(p, 'progress');
  ok('E12 progress survives a reload', (await p.locator('.prow a').count()) >= 1);
  await go(p, 'home');
  ok('E12 Home counts the answers', /4\s*questions answered/.test(await p.locator('.stats').textContent()));
  await go(p, 'progress');
  p.once('dialog', d => d.accept());
  await p.click('[data-reset]');
  ok('E12 reset clears it', (await p.locator('.prow a').count()) === 0 && await p.evaluate(() => Object.keys(window.EKG.state().name).length === 0));
  await p.evaluate(() => localStorage.setItem('ekg_reading_v1', '{not json'));
  await p.reload(); await go(p, 'home');
  ok('E12 a corrupt save does not break the page', p._errs.length === 0 && (await p.locator('a.topic').count()) >= 1, p._errs.join('|'));
  await p.context().close(); }
{ const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); }, configurable: true }); });
  await p.goto(PAGE + '#name');
  await p.click('[data-start]');
  await p.waitForTimeout(80);
  const k = await p.evaluate(() => window.EKG.current().nameQ.opts.findIndex(o => o.ok));
  await p.locator('#app .opt').nth(k).click();
  ok('E12 practice works with storage blocked', /Correct/.test(await p.locator('.fb').textContent()) && errs.length === 0, errs.join('|'));
  await ctx.close(); }

/* ═══ E13 — layout and the paper ══════════════════════════════════════════ */
console.log('\nE13 layout');
for (const [w, h, rows] of [[320, 640, 2], [390, 844, 2], [1366, 768, 1]]) {
  const p = await fresh(w, h);
  const over = [];
  for (const hash of ['home', 'learn/1', 'learn/6', 'library', 'rhythm/avb3', 'name/play', 'measure/play/pr', 'speed', 'progress']) {
    await go(p, hash);
    if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) over.push(hash);
  }
  ok(`E13 ${w}px: nothing scrolls sideways`, over.length === 0, over.join());
  await go(p, 'name/play');
  const g = await p.evaluate(() => { const c = document.getElementById('ps'); return { rows: +c.dataset.rows, w: parseFloat(c.style.width), h: parseFloat(c.style.height), box: c.parentNode.clientWidth }; });
  ok(`E13 ${w}px: the strip prints in ${rows} row${rows > 1 ? 's' : ''}`, g.rows === rows, g.rows);
  // 25 mm/s and 10 mm/mV: the six seconds hold 150 small boxes, 38 tall, and they are square.
  const mm = g.w / (150 / rows), want = rows * Math.round(38 * mm) + (rows - 1) * 10;
  ok(`E13 ${w}px: small boxes are square (${mm.toFixed(2)} px)`, Math.abs(g.h - want) <= 1, g.h + ' vs ' + want);
  ok(`E13 ${w}px: the strip fits its card`, g.w <= g.box + 0.5, g.w + ' in ' + g.box);
  await p.click('[data-zoom="ps"]');
  const z = await p.evaluate(() => ({ w: parseFloat(document.getElementById('ps').style.width), page: document.documentElement.scrollWidth > window.innerWidth + 1,
    inner: (s => s.scrollWidth > s.clientWidth)(document.querySelector('.strip-scroll')) }));
  ok(`E13 ${w}px: zoom doubles the strip inside its own scroller`, Math.abs(z.w - 2 * g.w) <= 1 && !z.page && z.inner, JSON.stringify(z));
  const small = await p.evaluate(() => [...document.querySelectorAll('#app .opt')].filter(b => b.offsetHeight < 40).length);
  ok(`E13 ${w}px: answer buttons are thumb-sized`, small === 0, small);
  ok(`E13 ${w}px: no errors`, p._errs.length === 0, p._errs.join('|'));
  await p.context().close();
}

/* ═══ E14 — accessibility ═════════════════════════════════════════════════ */
console.log('\nE14 accessibility (axe-core)');
{ const axePath = join(ROOT, 'test/node_modules/axe-core/axe.min.js');
  if (!fs.existsSync(axePath)) ok('E14 axe-core is installed (cd test && npm install)', false);
  else {
    const AXE = await readFile(axePath, 'utf8'), found = [];
    for (const [w, h] of [[390, 844], [1366, 768]]) {
      const p = await fresh(w, h);
      for (const hash of ['home', 'learn/2', 'library', 'rhythm/avb2i', 'name', 'name/play', 'measure/play/qrs', 'progress']) {
        await go(p, hash);
        if (hash === 'name/play' || hash === 'measure/play/qrs') await p.locator('#app .opt').first().click();
        if (hash === 'rhythm/avb2i') await p.click('[data-mk]');
        await p.addScriptTag({ content: AXE });
        // Fonts are blocked in the sandbox, so contrast is measured on the fallback face; the colors are the same.
        const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
        r.violations.forEach(v => v.nodes.forEach(n => found.push(`${w} ${hash}: ${v.id} ${n.target.join(' ')}`)));
      }
      await p.context().close();
    }
    ok('E14 no accessibility violations', found.length === 0, found.slice(0, 6).join(' | '));
  } }
{ const p = await fresh(390, 844, '#name');
  await p.click('[data-start]');
  await p.waitForTimeout(80);
  await p.keyboard.press('Tab');
  const k = await p.evaluate(() => window.EKG.current().nameQ.opts.findIndex(o => o.ok));
  await p.locator('#app .opt').nth(k).focus();
  await p.keyboard.press('Enter');
  ok('E14 answers work from the keyboard', /Correct/.test(await p.locator('.fb').textContent()));
  ok('E14 focus moves to Next strip', await p.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-next')));
  ok('E14 the result is announced', /Correct/.test(await p.evaluate(() => new Promise(r => setTimeout(() => r(document.getElementById('live').textContent), 80)))));
  await p.context().close(); }

/* ═══ E15 — reachable from the Field Guide, and precached ═════════════════ */
console.log('\nE15 Field Guide');
{ const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto(ORIGIN + '/index.html');
  await p.waitForTimeout(400);
  const gate = p.locator('text=I Understand');
  if (await gate.count()) { await gate.first().click(); await p.waitForTimeout(400); }
  ok('E15 Home features it as the newest training', (await p.locator('.feat-card[href="ekg-reading.html"]').count()) === 1);
  await p.locator('#lv [data-goto="more"][data-sec="training"]').click();
  await p.waitForTimeout(400);
  ok('E15 More lists it exactly once', (await p.locator('.more-card[href="ekg-reading.html"]').count()) === 1);
  ok('E15 under Training', await p.evaluate(() => { const c = document.querySelector('.more-card[href="ekg-reading.html"]');
    const list = c && c.closest('.more-list'); const sec = list && list.previousElementSibling; return !!sec && sec.id === 'more-training'; }));
  ok('E15 Chart Rx is still in More', (await p.locator('.more-card[href="chart-rx.html#charting"]').count()) === 1);
  await ctx.close();
  const sw = await readFile(join(ROOT, 'sw.js'), 'utf8');
  ok('E15 service worker precaches the page', /'\.\/ekg-reading\.html'/.test(sw));
  ok('E15 cache version bumped past v104', Number((sw.match(/amrkc-2026-v(\d+)/) || [])[1]) > 104, (sw.match(/amrkc-2026-v\d+/) || [])[0]);
  const html = await readFile(join(ROOT, 'ekg-reading.html'), 'utf8');
  ok('E15 the page loads nothing from other sites but its font', [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/g)].length === 0);
  // #back: to wherever it was opened from, Home's featured card or More
  ok('E15 the header leads back to the Field Guide', /href="index\.html#back"/.test(html)); }

console.log(`\n==== ${pass} passed, ${fail} failed ====`);
if (fails.length) console.log('FAILURES:\n - ' + fails.join('\n - '));
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
