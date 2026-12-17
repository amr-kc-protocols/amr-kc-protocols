/*
 * Megacode Timer: rules and page test
 * -----------------------------------
 * A training timer for an ACLS megacode, one screen for the team leader and
 * the recorder. The rules have to match the algorithm a crew is tested on, so
 * each one is checked against a made-up clock, and the page is driven with
 * Playwright's fake clock (no test waits two real minutes).
 *   MC1. The rules, by KC VIII-B1 and the AHA 2025 adult algorithm: 2-minute
 *        CPR cycles, a "next compressor ready" warning 15 s before each check,
 *        a check when the cycle runs out; shockable: shock, epinephrine after
 *        shock 2, then every 3-5 min, amiodarone 300 after shock 3 and 150
 *        once after another shock; non-shockable: epinephrine as soon as
 *        possible and the H's and T's; ROSC pauses everything and a re-arrest
 *        starts over; the Paramedic's ETCO2 and 20-minute DMO notes.
 *   MC2. Scope by level: the EMT gets the AED and no drugs, the AEMT no
 *        lidocaine, airway or ETCO2. Each spoken cue is said once. No step
 *        text holds a countdown, so a screen reader hears it once.
 *   MC3. The debrief: on-time runs earn no "work on" finding, and each slip
 *        is caught: a long or short cycle, a slow shock, an epinephrine gap
 *        outside 3-5 min, epinephrine after shock 1 or before any rhythm
 *        call, a missing or early antiarrhythmic, both antiarrhythmics, a
 *        third amiodarone, no epinephrine on the non-shockable path. A ROSC
 *        that came first excuses a missing dose, and a gap across ROSC is
 *        not counted.
 *   MC4. The set-up screen: the level (by tap or arrow keys) and the prompts
 *        are remembered.
 *   MC5. A whole code on the page: the Next line, the clocks, the due marks,
 *        the voice cues (once each), the log, Undo, ETCO2 entry checks, the
 *        H's and T's, ROSC and re-arrest, a reload mid-code, End (with a
 *        confirm), the debrief, Copy, and Run it again.
 *   MC6. Each level shows only its own buttons and words.
 *   MC7. Storage: one key, amrkc_megacode_v1, with times and taps only; a
 *        code abandoned for hours becomes the last debrief; a browser that
 *        refuses storage still runs a code.
 *   MC8. Layout: on a 390 x 844 phone the clocks and the main buttons fit on
 *        one screen; on a desktop the leader and the recorder sit side by
 *        side; nothing scrolls sideways at 320, 390 or 1280; every control is
 *        at least 44 x 44.
 *   MC9. axe-core finds no accessibility violation on the three screens.
 *   MC10. Wired in: More → Training, search, the offline cache, the crew
 *        login first, the way back to index.html#back.
 *
 * Run:  cd test && npm install && node megacode.test.mjs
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

function load(file) { const m = { exports: {} }; vm.runInNewContext(fs.readFileSync(join(ROOT, file), 'utf8'), { module: m }); return m.exports; }
const M = load('megacode-timer.js');
const S = 1000, MIN = 60 * S;
// A run from [seconds, type, value] steps
function sim(level, steps, endSec) {
  const r = M.newRun(level, 0);
  for (const [sec, type, val] of steps) M.log(r, type, val == null ? null : val, sec * S);
  if (endSec != null) M.end(r, endSec * S);
  return r;
}
const at = (r, sec) => M.state(r, sec * S);
// The screen's loop: the steps are logged as their time comes, and fn sees the state every dt seconds
function replay(level, steps, untilSec, dt, fn) {
  const r = M.newRun(level, 0); let i = 0;
  for (let t = 0; t <= untilSec + 1e-9; t += dt) {
    while (i < steps.length && steps[i][0] <= t) { const [sec, type, val] = steps[i++]; M.log(r, type, val == null ? null : val, sec * S); }
    fn(M.state(r, t * S), r, t);
  }
  return r;
}
const ids = st => st.next.map(n => n.id);
const keys = st => st.cues.map(c => c.key);

/* ── MC1 the rules ─────────────────────────────────────────────────── */
console.log('\nMC1 the rules');
{
  ok('MC1 fmt: m:ss, h:mm:ss past an hour, never negative',
    M.fmt(0) === '0:00' && M.fmt(61 * S) === '1:01' && M.fmt(599 * S) === '9:59' && M.fmt(3600 * S) === '1:00:00' && M.fmt(3725 * S) === '1:02:05' && M.fmt(-5 * S) === '0:00');
  ok('MC1 the timings: 2-min cycle, 15 s warning, epinephrine 3-5 min',
    M.T.cycle === 2 * MIN && M.T.soon === 15 * S && M.T.epiMin === 3 * MIN && M.T.epiMax === 5 * MIN);

  const r = sim('pm', []);
  let st = at(r, 5);
  ok('MC1 a new code starts at the first check: compressions, pads on, check the rhythm',
    st.phase === 'first-check' && st.next[0].id === 'first' && /Compressions now\. Pads on, then check the rhythm/.test(st.next[0].text) && st.cprElapsed === 5 * S);
  ok('MC1 and says so once, at the start', keys(st).join() === 'first@0');

  M.log(r, 'rhythm', 'shockable', 10 * S); st = at(r, 11);
  ok('MC1 a shockable call: shock now at 200 J, then straight back to compressions',
    st.phase === 'shock-now' && st.next[0].id === 'shock' && /Shock now \(200 J biphasic\), then straight back to compressions/.test(st.next[0].text));
  ok('MC1 no epinephrine before the shocks on the shockable path', st.epi.status === 'after-shock-2' && st.epi.shocksToGo === 2);

  M.log(r, 'shock', null, 13 * S); st = at(r, 13);
  ok('MC1 the shock starts a 2-minute cycle', st.phase === 'cpr' && st.cycleLeft === 2 * MIN && st.shocks === 1);
  ok('MC1 after shock 1, epinephrine waits for shock 2', st.epi.status === 'after-shock-2' && st.epi.shocksToGo === 1);
  st = at(r, 13 + 104);
  ok('MC1 no warning 16 s before the check', !ids(st).includes('soon') && !ids(st).includes('check'));
  st = at(r, 13 + 105);
  ok('MC1 15 s before the check: next compressor ready', st.next[0].id === 'soon' && /Rhythm check coming up: next compressor ready/.test(st.next[0].text) && keys(st).includes('soon@13000'));
  r.said.push('soon@13000');
  ok('MC1 a cue once said is not said again', !keys(at(r, 13 + 110)).includes('soon@13000'));
  st = at(r, 13 + 120);
  ok('MC1 at 2:00: rhythm check, hands off 10 seconds or less, switch compressors',
    st.next[0].id === 'check' && /Rhythm check: hands off 10 seconds or less\. Switch compressors\./.test(st.next[0].text) && keys(st).includes('check@13000'));
  ok('MC1 the check stays due past 2:00', at(r, 13 + 150).next[0].id === 'check' && at(r, 13 + 150).cycleLeft === -30 * S);

  M.log(r, 'rhythm', 'shockable', 133 * S); M.log(r, 'shock', null, 136 * S); st = at(r, 140);
  ok('MC1 after shock 2: epinephrine 1 mg as soon as possible', st.epi.status === 'first' && ids(st).includes('epi-first') && st.epi.dueFor === 4 * S);
  ok('MC1 with no IV/IO yet, the step says to get access without stopping compressions',
    /Epinephrine 1 mg IV\/IO as soon as possible \(IV or IO access first, compressions keep going\)/.test(st.next.find(n => n.id === 'epi-first').text));
  M.log(r, 'access', null, 145 * S); M.log(r, 'epi', null, 150 * S); st = at(r, 150);
  ok('MC1 with access, the step no longer asks for it', !st.next.some(n => /IV or IO access first/.test(n.text)));
  ok('MC1 after a dose: wait 3:00', st.epi.status === 'wait' && st.epi.dueIn === 3 * MIN && !ids(st).some(i => /^epi/.test(i)));
  st = at(r, 150 + 180);
  ok('MC1 at 3:00 the next dose is due', st.epi.status === 'due' && ids(st).includes('epi-due') && st.epi.overdueIn === 2 * MIN && keys(st).includes('epi-due@150000'));
  st = at(r, 150 + 300);
  ok('MC1 at 5:00 it is overdue', st.epi.status === 'overdue' && st.next.find(n => n.id === 'epi-over') && st.epi.overBy === 0);

  ok('MC1 no amiodarone after 2 shocks', !at(r, 200).amio.due);
  M.log(r, 'rhythm', 'shockable', 256 * S); M.log(r, 'shock', null, 259 * S); st = at(r, 260);
  ok('MC1 after shock 3: amiodarone 300 mg (or lidocaine for a Paramedic)',
    st.amio.due && /Amiodarone 300 mg IV\/IO \(or lidocaine 1–1\.5 mg\/kg\)\./.test(st.next.find(n => n.id === 'amio').text) && keys(st).includes('amio300'));
  M.log(r, 'amio', null, 270 * S); st = at(r, 280);
  ok('MC1 after 300 mg: nothing due, the next dose is 150', !st.amio.due && !st.amio.secondOK && st.amio.next === 150);
  M.log(r, 'rhythm', 'shockable', 379 * S); M.log(r, 'shock', null, 382 * S); st = at(r, 383);
  ok('MC1 still shockable after another shock: 150 mg may be given once more', st.amio.secondOK && ids(st).includes('amio150'));
  M.log(r, 'amio', null, 390 * S); st = at(r, 391);
  ok('MC1 after 300 + 150 the antiarrhythmic is done', !st.amio.secondOK && !st.amio.due && st.amio.next === null);

  M.log(r, 'rhythm', 'rosc', 502 * S); st = at(r, 510);
  ok('MC1 ROSC: post-cardiac arrest care, and every clock pauses',
    st.phase === 'rosc' && ids(st).join() === 'rosc' && /post-cardiac arrest care \(VIII-B5\)/.test(st.next[0].text) && st.epi.status === 'paused' && !st.amio.due && keys(st).includes('rosc@502000'));
  M.log(r, 'rearrest', null, 900 * S); st = at(r, 905);
  ok('MC1 a re-arrest starts over at the first check', st.phase === 'first-check' && st.next[0].id === 'first' && st.arrests === 2 && st.cprElapsed === 5 * S);
  ok('MC1 and the epinephrine clock starts over with it (not overdue from before ROSC)', st.epi.status === 'wait-rhythm' && st.epi.count === 1 && st.epi.n === 0);
  M.log(r, 'rhythm', 'nonshockable', 915 * S); st = at(r, 916);
  ok('MC1 non-shockable after a re-arrest: epinephrine as soon as possible', st.epi.status === 'first');

  const p = sim('pm', [[8, 'rhythm', 'nonshockable']]); st = at(p, 9);
  ok('MC1 non-shockable: the cycle starts at the call and epinephrine is due at once',
    st.phase === 'cpr' && st.cycleLeft === 2 * MIN - S && st.epi.status === 'first' && ids(st).includes('epi-first'));
  ok('MC1 non-shockable: find and treat the H\'s and T\'s', st.next.some(n => n.id === 'hts' && /Find and treat the cause: the H’s and T’s/.test(n.text)));
  ok('MC1 the H\'s and T\'s are the ten in VIII-B1', M.HTS.length === 10 &&
    ['Hypovolemia', 'Hypoxia', 'Hydrogen ion (acidosis)', 'Hypo/hyperkalemia', 'Hypothermia', 'Tension pneumothorax', 'Tamponade (cardiac)', 'Toxins', 'Thrombosis (pulmonary)', 'Thrombosis (coronary)']
      .every(n => M.HTS.some(h => h.name === n)));
  ok('MC1 an epinephrine overdue outranks the rest; a check due outranks it',
    ids(at(sim('pm', [[8, 'rhythm', 'nonshockable'], [9, 'epi']]), 9 + 301)).indexOf('epi-over') >= 0 &&
    ids(at(sim('pm', [[8, 'rhythm', 'nonshockable'], [9, 'epi']]), 9 + 301))[0] === 'check');

  const e = sim('pm', [[8, 'rhythm', 'nonshockable'], [9, 'epi'], [30, 'airway']]);
  ok('MC1 an advanced airway: confirm with waveform capnography, 1 breath every 6 s, compressions don\'t stop',
    at(e, 40).next.some(n => n.id === 'airway' && /waveform capnography\. 1 breath every 6 seconds; compressions don’t stop/.test(n.text)) &&
    !ids(at(e, 30 + 125)).includes('airway'));
  M.log(e, 'etco2', 8, 50 * S);
  ok('MC1 ETCO2 under 10: look at the compressions', at(e, 51).next.some(n => n.id === 'etco2-low' && /under the target of 10/.test(n.text)));
  M.log(e, 'etco2', 12, 60 * S); M.log(e, 'etco2', 24, 70 * S);
  ok('MC1 ETCO2 jumping 10 or more: a sustained rise suggests ROSC, check at the next rhythm check',
    at(e, 71).next.some(n => n.id === 'etco2-rise' && /sustained rise suggests ROSC/.test(n.text)) && !ids(at(e, 71)).includes('etco2-low'));
  ok('MC1 no DMO note before 20:00', !ids(at(e, 20 * 60 - 1)).includes('dmo'));
  const d20 = at(e, 20 * 60);
  ok('MC1 at 20:00 (Paramedic): ETCO2 10 or less is one factor in stopping, never the only one; DMO for a prolonged code',
    d20.next.some(n => n.id === 'dmo' && /ETCO2 of 10 or less may be one factor in a decision to stop, never the only one\. Contact DMO for a prolonged resuscitation\./.test(n.text)) && keys(d20).includes('dmo20'));
  ok('MC1 good CPR is always on the list in a cycle: 100–120, 2–2.4 inches, full recoil',
    at(e, 40).next.some(n => n.id === 'cpr' && /100–120 a minute, 2–2\.4 inches deep, full recoil/.test(n.text)));

  const x = sim('pm', [[8, 'rhythm', 'nonshockable']]); M.end(x, 60 * S);
  ok('MC1 an ended code has no steps and no cues', at(x, 70).next.length === 0 && at(x, 70).cues.length === 0 && at(x, 70).elapsed === 60 * S);
  ok('MC1 end keeps the first end time', M.end(x, 99 * S).endedAt === 60 * S);
  const u = sim('pm', [[8, 'rhythm', 'shockable'], [10, 'shock']]);
  ok('MC1 undo takes back the last tap only', M.undo(u).type === 'shock' && u.events.length === 1 && at(u, 11).phase === 'shock-now' && M.undo(u) && M.undo(u) === null);
}

/* ── MC2 scope by level ─────────────────────────────────────────────── */
console.log('\nMC2 scope by level, cues, steps');
{
  const steps = [[10, 'rhythm', 'shockable'], [13, 'shock'], [133, 'rhythm', 'shockable'], [136, 'shock'], [256, 'rhythm', 'shockable'], [259, 'shock'], [379, 'rhythm', 'nonshockable']];
  const texts = lv => { const out = []; replay(lv, steps, 1300, 1, st => st.next.forEach(n => out.push(n.text))); return out.join(' | '); };
  const emt = texts('emt'), aemt = texts('aemt'), pm = texts('pm');
  ok('MC2 EMT: the AED, no drugs, no access, no H\'s and T\'s',
    /let the AED analyze/.test(emt) && /Shock advised: everyone clear, shock/.test(emt) && !/pinephrine|miodarone|idocaine|IV|H’s/.test(emt));
  ok('MC2 EMT: epinephrine is not on the clock', at(sim('emt', steps), 300).epi.status === 'na' && !at(sim('emt', steps), 300).amio.due);
  ok('MC2 AEMT: epinephrine and amiodarone, never lidocaine, an airway or ETCO2',
    /Epinephrine/.test(aemt) && /Amiodarone 300 mg IV\/IO/.test(aemt) && !/idocaine|ETCO2|capnography|DMO/.test(aemt) && /Think about the cause/.test(aemt));
  ok('MC2 Paramedic: lidocaine as the alternative and the 20-minute DMO note', /or lidocaine 1–1\.5 mg\/kg/.test(pm) && /Contact DMO/.test(pm));
  ok('MC2 no step text holds a countdown (a screen reader hears each step once)', !/\d:\d\d/.test(emt + aemt + pm));
  ok('MC2 an unknown level falls back to Paramedic', M.level('xyz').id === 'pm' && M.newRun('xyz', 0).level === 'pm');

  // Every cue in a long run is said once: replay the screen's loop
  const said = [];
  replay('pm', steps.concat([[150, 'epi']]), 1300, 0.25, (st, r) => st.cues.forEach(k => { r.said.push(k.key); said.push(k.key); }));
  ok('MC2 every cue is said once', said.length === new Set(said).size && said.length >= 10, said.join(' '));
  // (a check made right at 2:00 needs no "check now" cue: the first one is due in the last, non-shockable cycle)
  ok('MC2 the cues of a run: start, shock, the warnings and checks, epinephrine, amiodarone, DMO',
    ['first@0', 'shock@10000', 'soon@13000', 'check@379000', 'epi-first@136000', 'epi-due@150000', 'amio300', 'dmo20'].every(k => said.includes(k)), said.join(' '));

  const L = M.LEVELS;
  ok('MC2 the log wording: AED calls, shocks numbered, doses named',
    M.label({ type: 'rhythm', value: 'shockable' }, L.emt, 1) === 'AED: shock advised' &&
    M.label({ type: 'rhythm', value: 'nonshockable' }, L.emt, 1) === 'AED: no shock advised' &&
    M.label({ type: 'rhythm', value: 'nonshockable' }, 'pm', 1) === 'Rhythm: non-shockable (PEA/asystole)' &&
    M.label({ type: 'shock' }, L.emt, 2) === 'Shock 2 (AED)' && M.label({ type: 'shock' }, 'aemt', 3) === 'Shock 3 (200 J biphasic)' &&
    M.label({ type: 'epi' }, 'pm', 2) === 'Epinephrine 1 mg IV/IO (dose 2)' &&
    M.label({ type: 'amio' }, 'pm', 1) === 'Amiodarone 300 mg IV/IO' && M.label({ type: 'amio' }, 'pm', 2) === 'Amiodarone 150 mg IV/IO' &&
    M.label({ type: 'lido' }, 'pm', 1) === 'Lidocaine 1–1.5 mg/kg IV/IO' && M.label({ type: 'etco2', value: 14 }, 'pm', 1) === 'ETCO2 14 mmHg');
  const tl = M.timeline(sim('pm', [[10, 'rhythm', 'shockable'], [13, 'shock'], [133, 'rhythm', 'shockable'], [136, 'shock']], 200));
  ok('MC2 the timeline runs from the start to the end, shocks numbered',
    tl[0].text === 'Code started: compressions' && tl[0].t === 0 && tl[2].text === 'Shock 1 (200 J biphasic)' && tl[4].text === 'Shock 2 (200 J biphasic)' && tl[5].text === 'Code ended' && tl[5].t === 200 * S);
}

/* ── MC3 the debrief ────────────────────────────────────────────────── */
console.log('\nMC3 the debrief');
{
  const bad = d => d.findings.filter(f => f.ok === false).map(f => f.text);
  const has = (d, re, okv = false) => d.findings.some(f => f.ok === okv && re.test(f.text));
  const good = sim('pm', [[10, 'rhythm', 'shockable'], [13, 'shock'], [40, 'access'], [133, 'rhythm', 'shockable'], [136, 'shock'], [150, 'epi'],
    [256, 'rhythm', 'shockable'], [259, 'shock'], [270, 'amio'], [379, 'rhythm', 'shockable'], [382, 'shock'], [390, 'epi'], [395, 'amio'], [502, 'rhythm', 'rosc']], 560);
  const d = M.debrief(good);
  ok('MC3 an on-time code earns no "work on" finding', bad(d).length === 0, bad(d).join(' | '));
  ok('MC3 and says what went well: the cycles, the shocks, the gaps, epinephrine after shock 2, amiodarone after shock 3',
    has(d, /Every CPR cycle was about 2 minutes \(4 cycles\)/, true) && has(d, /within 10 seconds/, true) && has(d, /Every epinephrine gap was 3–5 minutes \(4:00\)/, true) &&
    has(d, /First epinephrine after shock 2/, true) && has(d, /Amiodarone 300 mg after shock 3/, true));
  ok('MC3 the key times and counts', d.outcome === 'rosc' && d.roscAt === 502 * S && d.duration === 560 * S && d.firstCheckAt === 10 * S && d.firstShockAt === 13 * S &&
    d.firstEpiAt === 150 * S && d.shocks === 4 && d.epiDoses === 2 && d.rhythmChecks === 5 && d.cycles.length === 4 && d.epiGaps.length === 1);
  ok('MC3 ROSC is noted, not graded', d.findings.some(f => f.ok === null && /ROSC at 8:22/.test(f.text)));

  const dl = M.debrief(sim('pm', [[10, 'rhythm', 'shockable'], [13, 'shock'], [173, 'rhythm', 'shockable'], [176, 'shock'], [256, 'rhythm', 'shockable']], 300));
  ok('MC3 a cycle of 2:40 and one of 1:20 are caught', has(dl, /2 of 2 CPR cycles were off 2 minutes: 2:40 \(from 0:13\), 1:20 \(from 2:56\)/) && dl.cycles.map(c => c.flag).join() === 'long,short');
  ok('MC3 a check 20 s either side of 2:00 is on time',
    M.debrief(sim('emt', [[10, 'rhythm', 'shockable'], [13, 'shock'], [153, 'rhythm', 'shockable'], [156, 'shock'], [256, 'rhythm', 'nonshockable']], 300)).cycles.every(c => c.flag === 'ok'));
  ok('MC3 a shock 15 s after the shockable call is caught', has(M.debrief(sim('emt', [[10, 'rhythm', 'shockable'], [25, 'shock']], 60)), /Shockable call to shock took 0:15/));
  const gaps = M.debrief(sim('pm', [[5, 'rhythm', 'nonshockable'], [20, 'epi'], [170, 'epi'], [540, 'epi']], 600));
  ok('MC3 epinephrine 2:30 apart is too soon, 6:10 apart too long',
    has(gaps, /Epinephrine gaps outside 3–5 minutes: 2:30 \(too soon, the dose at 2:50\), 6:10 \(too long, the dose at 9:00\)/));
  ok('MC3 a gap of 2:52 or 5:08 is within a tap of 3-5 min',
    bad(M.debrief(sim('pm', [[5, 'rhythm', 'nonshockable'], [20, 'epi'], [192, 'epi'], [500, 'epi']], 560))).length === 0);
  ok('MC3 epinephrine after shock 1 is caught', has(M.debrief(sim('pm', [[10, 'rhythm', 'shockable'], [13, 'shock'], [30, 'epi']], 60)), /after shock 1\. On the shockable path it goes in after shock 2/));
  const ep = [[10, 'rhythm', 'shockable'], [13, 'shock'], [133, 'rhythm', 'shockable'], [136, 'shock'], [256, 'rhythm', 'shockable'], [259, 'shock'], [379, 'rhythm', 'shockable'], [382, 'shock']];
  ok('MC3 first epinephrine after shock 3 is within the protocol (2–3 shocks), and says the algorithm\'s is shock 2',
    has(M.debrief(sim('pm', ep.slice(0, 6).concat([[265, 'epi'], [270, 'amio']]), 300)), /after shock 3: within the protocol \(after 2–3 shocks\), though the algorithm gives it after shock 2/, true));
  ok('MC3 first epinephrine after shock 4 is caught', has(M.debrief(sim('pm', ep.concat([[390, 'epi']]), 400)), /First epinephrine came after shock 4/));
  ok('MC3 epinephrine before any rhythm call is caught', has(M.debrief(sim('pm', [[5, 'epi'], [10, 'rhythm', 'shockable']], 60)), /before any shock or non-shockable call/));
  ok('MC3 on the non-shockable path the time to the first dose is noted',
    M.debrief(sim('pm', [[5, 'rhythm', 'nonshockable'], [50, 'epi']], 60)).findings.some(f => f.ok === null && /First epinephrine 0:45 after the first non-shockable rhythm/.test(f.text)));
  ok('MC3 no epinephrine 2 minutes into a non-shockable arrest is caught',
    has(M.debrief(sim('aemt', [[5, 'rhythm', 'nonshockable']], 200)), /No epinephrine was logged, and it was due from 0:05/));
  ok('MC3 a cycle cut short by ROSC is not short', M.debrief(sim('pm', [[5, 'rhythm', 'nonshockable'], [20, 'epi'], [60, 'rhythm', 'rosc']], 200)).cycles[0].flag === 'ok');
  ok('MC3 but not when ROSC came within 2 minutes', bad(M.debrief(sim('aemt', [[5, 'rhythm', 'nonshockable'], [60, 'rhythm', 'rosc']], 200))).length === 0);
  ok('MC3 amiodarone after shock 2 is caught',
    has(M.debrief(sim('pm', [[10, 'rhythm', 'shockable'], [13, 'shock'], [133, 'rhythm', 'shockable'], [136, 'shock'], [150, 'epi'], [160, 'amio']], 200)), /Amiodarone 300 mg came after shock 2\. It goes in after the third shock/));
  const three = [[10, 'rhythm', 'shockable'], [13, 'shock'], [133, 'rhythm', 'shockable'], [136, 'shock'], [150, 'epi'], [256, 'rhythm', 'shockable'], [259, 'shock']];
  ok('MC3 three shocks and 4 minutes on with no antiarrhythmic is caught', has(M.debrief(sim('pm', three, 259 + 250)), /Three shocks and no amiodarone or lidocaine was logged/));
  ok('MC3 but not when ROSC came a minute after shock 3', bad(M.debrief(sim('pm', three.concat([[320, 'rhythm', 'rosc']]), 400))).length === 0);
  ok('MC3 lidocaine after shock 3 counts as the antiarrhythmic', has(M.debrief(sim('pm', three.concat([[270, 'lido']]), 300)), /Lidocaine after shock 3/, true));
  ok('MC3 amiodarone and lidocaine both is caught', has(M.debrief(sim('pm', three.concat([[270, 'amio'], [300, 'lido']]), 320)), /Both amiodarone and lidocaine/));
  ok('MC3 a third amiodarone is caught', has(M.debrief(sim('pm', three.concat([[270, 'amio'], [300, 'amio'], [310, 'amio']]), 320)), /3 amiodarone doses were logged\. The protocol gives 300 mg, then 150 mg once/));
  const across = M.debrief(sim('pm', [[5, 'rhythm', 'nonshockable'], [20, 'epi'], [120, 'rhythm', 'rosc'], [400, 'rearrest'], [410, 'rhythm', 'nonshockable'], [420, 'epi']], 500));
  ok('MC3 a gap across ROSC is not counted', across.epiGaps.length === 0 && bad(across).length === 0, bad(across).join(' | '));
  const emtD = M.debrief(sim('emt', three, 600));
  ok('MC3 an EMT debrief has no drug findings', !emtD.findings.some(f => /pinephrine|miodarone|idocaine/.test(f.text)));
  const h = sim('pm', [[5, 'rhythm', 'nonshockable'], [20, 'epi']], 100); h.hts = ['hypoxia', 'toxins'];
  ok('MC3 the H\'s and T\'s ticked off are noted', M.debrief(h).findings.some(f => f.ok === null && /ticked off: 2 of 10 \(Hypoxia, Toxins\)/.test(f.text)));
  ok('MC3 an empty run debriefs without an error', M.debrief(M.end(M.newRun('pm', 0), 30 * S)).findings.length === 0);
}

/* ── The page ───────────────────────────────────────────────────────── */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.css': 'text/css', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.jpg': 'image/jpeg' };
const srv = http.createServer(async (q, r) => {
  try { const u = decodeURIComponent(q.url.split('?')[0]); const d = await readFile(join(ROOT, u === '/' ? 'index.html' : u));
    r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end('not found'); }
});
await new Promise(r => srv.listen(0, r));
const ORIGIN = `http://localhost:${srv.address().port}`, PAGE = ORIGIN + '/megacode-timer.html';
async function launch() {
  const exe = process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium-1194/chrome-linux/chrome') ? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' : null);
  try { return await chromium.launch(exe ? { executablePath: exe } : {}); } catch { return await chromium.launch(); }
}
const browser = await launch();
const errors = [];
const T0 = new Date('2026-12-17T14:00:00').getTime();
// Speech, vibration and the clipboard, recorded instead of used
const STUBS = `(() => {
  window.__said = []; window.__buzz = 0; window.__clip = null;
  try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { window.__said.push(u.text); }, cancel() {} } }); } catch (e) {}
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: () => { window.__buzz++; return true; } }); } catch (e) {}
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { window.__clip = t; return Promise.resolve(); } } }); } catch (e) {}
})();`;
async function open({ w = 390, h = 844, init, dialog = 'accept', clock = true } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, serviceWorkers: 'block' });
  await c.addInitScript(STUBS);
  if (init) await c.addInitScript(init);
  const p = await c.newPage();
  p.on('pageerror', e => errors.push(e.message));
  p.on('dialog', d => (p._dialog || dialog) === 'accept' ? d.accept() : d.dismiss());
  // Paused: time moves only when the test moves it, however busy the machine
  if (clock) { await p.clock.install({ time: T0 - 1000 }); await p.clock.pauseAt(T0); }
  await p.goto(PAGE); await p.waitForSelector('#vSetup');
  return p;
}
const run = (p, sec) => p.clock.runFor(Math.round(sec * 1000));
// textContent, not innerText: the tile labels are uppercase on screen only
const t = async (p, sel) => ((await p.locator(sel).first().textContent()) || '').replace(/\s+/g, ' ').trim();
const secs = s => s.split(':').reduce((a, x) => a * 60 + Number(x), 0);
// A tap is a click on the element itself: Playwright's own click waits for an
// animation frame, and the paused clock holds those
const tap = async (p, sel) => { await p.locator(sel).first().evaluate(el => el.click()); await run(p, 0.3); };
const store = p => p.evaluate(() => JSON.parse(localStorage.getItem('amrkc_megacode_v1') || 'null'));
const due = (p, sel) => p.locator(sel).first().evaluate(el => el.classList.contains('due'));
const spoken = p => p.evaluate(() => window.__said.slice());

/* ── MC4 set up ─────────────────────────────────────────────────────── */
console.log('\nMC4 set up');
{
  const p = await open();
  ok('MC4 Paramedic is the default level', await p.getAttribute('[data-lv="pm"]', 'aria-checked') === 'true' && await p.getAttribute('[data-lv="emt"]', 'aria-checked') === 'false');
  ok('MC4 voice and chime start on, the beat off', await p.isChecked('#optVoice') && await p.isChecked('#optChime') && !(await p.isChecked('#optBeat')));
  ok('MC4 it says it is for practice, not a clinical device', /For megacode practice only\.\s*This is not a clinical device/.test(await t(p, '.mc-warn')));
  await tap(p, '[data-lv="aemt"]'); await tap(p, '#optVoice'); await tap(p, '#optBeat');
  await p.reload(); await p.waitForSelector('#vSetup');
  ok('MC4 the level and the prompts are remembered', await p.getAttribute('[data-lv="aemt"]', 'aria-checked') === 'true' && !(await p.isChecked('#optVoice')) && await p.isChecked('#optBeat'));
  await p.focus('[data-lv="aemt"]'); await p.keyboard.press('ArrowRight');
  ok('MC4 arrow keys move the level, and focus with it', await p.getAttribute('[data-lv="pm"]', 'aria-checked') === 'true' && await p.evaluate(() => document.activeElement.dataset.lv) === 'pm');
  await p.keyboard.press('ArrowRight');
  ok('MC4 and wrap around', await p.getAttribute('[data-lv="emt"]', 'aria-checked') === 'true');
  ok('MC4 one radio in the tab order', await p.$$eval('#levels [role=radio]', b => b.filter(x => x.tabIndex === 0).length) === 1);
  ok('MC4 no last debrief yet', await p.locator('#seeLast').isHidden());
  await p.context().close();
}

/* ── MC5 a whole code ───────────────────────────────────────────────── */
console.log('\nMC5 a whole code on the page');
{
  const p = await open();
  await tap(p, '#start');
  ok('MC5 Start opens the running screen at 0:00', await p.locator('#vRun').isVisible() && await p.locator('#vSetup').isHidden() && await t(p, '#clock') === '0:00');
  ok('MC5 Next: compressions now, pads on, check the rhythm', /Compressions now\. Pads on, then check the rhythm\./.test(await t(p, '#nextT')) &&
    await p.locator('#next').evaluate(el => el.classList.contains('tone-now')));
  ok('MC5 the rhythm buttons are marked as due', await due(p, '[data-val="shockable"]') && await due(p, '[data-val="nonshockable"]') && await p.locator('[data-val="shockable"] .mc-due').isVisible());
  await run(p, 1);
  ok('MC5 the first cue is spoken (after the chime)', (await spoken(p)).some(s => /Start compressions\. Pads on, then check the rhythm\./.test(s)));
  await run(p, 11);
  ok('MC5 the clock runs and the cycle tile says pads on', await t(p, '#clock') === '0:12' && await t(p, '#tCycleB') === 'Pads on' && /CPR 0:12/.test(await t(p, '#tCycleS')));
  await tap(p, '[data-val="shockable"]');
  ok('MC5 a shockable call: shock now, and the Shock button is due', /Shock now \(200 J biphasic\)/.test(await t(p, '#nextT')) && await due(p, '[data-ev="shock"]') && await t(p, '#tCycleB') === 'Shock now');
  await tap(p, '[data-ev="shock"]');
  ok('MC5 the shock starts the 2:00 cycle', await t(p, '#tCycleK') === 'Check in' && await t(p, '#tCycleB') === '2:00' && await t(p, '#tShockB') === '1');
  ok('MC5 the log has the call and the shock, newest first', (await p.locator('#log li').allInnerTexts()).map(s => s.replace(/\s+/g, ' ')).join('|') === '0:12 Shock 1 (200 J biphasic)|0:12 Rhythm: shockable (VF/pVT)');
  await run(p, 105);
  ok('MC5 15 s before the check: amber, next compressor ready', await p.locator('#tCycle').evaluate(el => el.classList.contains('tone-soon')) &&
    /Rhythm check coming up: next compressor ready\./.test(await t(p, '#nextT')) && /Next compressor ready/.test(await t(p, '#tCycleS')));
  await run(p, 1);
  ok('MC5 and it is spoken', (await spoken(p)).some(s => /Rhythm check in 15 seconds\. Next compressor, get ready\./.test(s)));
  await run(p, 15);
  ok('MC5 at 2:00: check now, hands off 10 s or less, switch compressors', await t(p, '#tCycleB') === 'Check now' &&
    /Rhythm check: hands off 10 seconds or less\. Switch compressors\./.test(await t(p, '#nextT')) && await due(p, '[data-val="shockable"]'));
  await run(p, 20);
  const said = await spoken(p);
  ok('MC5 each cue is spoken once, not every tick', said.filter(s => /in 15 seconds/.test(s)).length === 1 && said.filter(s => /Hands off\. Switch compressors/.test(s)).length === 1, said.join(' / '));
  ok('MC5 the chime vibrates the phone too', await p.evaluate(() => window.__buzz) > 0);

  await tap(p, '[data-val="shockable"]'); await tap(p, '[data-ev="shock"]');
  ok('MC5 after shock 2: epinephrine now, IV/IO first', await t(p, '#tEpiB') === 'Give now' && await due(p, '[data-ev="epi"]') &&
    /Epinephrine 1 mg IV\/IO as soon as possible \(IV or IO access first, compressions keep going\)\./.test(await t(p, '#nextT')));
  await tap(p, '[data-ev="access"]'); await tap(p, '[data-ev="epi"]');
  ok('MC5 a dose starts the 3:00 count', await t(p, '#tEpiB') === '3:00' && /Until dose 2 is due/.test(await t(p, '#tEpiS')) && !(await due(p, '[data-ev="epi"]')));
  await run(p, 180);
  ok('MC5 at 3:00 the next dose is due', await t(p, '#tEpiB') === 'Due now' && await due(p, '[data-ev="epi"]'));
  // the third shock, at a check, with the dose still due
  await tap(p, '[data-val="shockable"]'); await tap(p, '[data-ev="shock"]');
  ok('MC5 after shock 3: amiodarone 300 is due', await t(p, '#tShockS') === 'Amiodarone 300 due' && await due(p, '[data-ev="amio"]') && await t(p, '[data-ev="amio"] small') === '300 mg');
  await run(p, 121);
  ok('MC5 at 5:00 the dose is overdue', await t(p, '#tEpiB') === 'Overdue' && await p.locator('#tEpi').evaluate(el => el.classList.contains('tone-now')));
  await run(p, 15);
  await tap(p, '[data-ev="amio"]');
  ok('MC5 after amiodarone 300 the button offers 150', await t(p, '[data-ev="amio"] small') === '150 mg' && /Amiodarone 300 at/.test(await t(p, '#tShockS')));
  ok('MC5 Undo names the last tap', await t(p, '#undo') === 'Undo: Amiodarone 300 mg IV/IO');
  await tap(p, '#undo');
  ok('MC5 Undo takes it back', await t(p, '[data-ev="amio"] small') === '300 mg' && !(await p.locator('#log').innerText()).includes('Amiodarone') && await t(p, '#tShockS') === 'Amiodarone 300 due');
  await run(p, 0.1);
  ok('MC5 and a screen reader hears what was undone', /Undone: Amiodarone 300 mg IV\/IO/.test(await p.locator('#live').textContent()));
  await tap(p, '[data-ev="amio"]'); await tap(p, '[data-ev="epi"]');
  await run(p, 0.1);
  ok('MC5 a tap is read out with its time', /Logged at \d+:\d\d: Epinephrine 1 mg IV\/IO \(dose 2\)/.test(await p.locator('#live').textContent()));

  // ETCO2: a whole number 0-150, or nothing is logged
  const n0 = (await store(p)).run.events.length;
  for (const v of ['', '200', '12.5', '-3', '1e3']) { await p.fill('#etco2', v); await tap(p, '#etco2Form button'); }
  ok('MC5 a bad ETCO2 is refused with a message and nothing logged', (await store(p)).run.events.length === n0 && await p.locator('#etco2Err').isVisible() &&
    /whole number of mmHg, 0 to 150/.test(await t(p, '#etco2Err')) && await p.getAttribute('#etco2', 'aria-invalid') === 'true');
  await p.fill('#etco2', '8'); await p.press('#etco2', 'Enter'); await run(p, 0.3);
  ok('MC5 ETCO2 8 is logged and flagged: look at compressions', (await store(p)).run.events.length === n0 + 1 && await p.locator('#etco2Err').isHidden() &&
    /ETCO2 under the target of 10/.test(await t(p, '#also')) && await p.inputValue('#etco2') === '');

  await run(p, 60); await tap(p, '[data-val="nonshockable"]');
  ok('MC5 non-shockable opens the H\'s and T\'s', await p.locator('#hts').evaluate(d => d.open) && await p.locator('#htsGrid input').count() === 10);
  await tap(p, '#htsGrid [data-h="hypoxia"]'); await tap(p, '#htsGrid [data-h="toxins"]'); await tap(p, '#htsGrid [data-h="toxins"]');
  ok('MC5 the ticks are kept with the run', JSON.stringify((await store(p)).run.hts) === '["hypoxia"]' && /1 of 10 ticked/.test(await t(p, '#htsCount')));

  // A reload in the middle of the code
  const before = secs(await t(p, '#clock'));
  await p.reload(); await p.waitForSelector('#vRun:not([hidden])'); await run(p, 0.3);
  ok('MC5 a reload picks the code up where it was', await p.locator('#resumed').isVisible() && secs(await t(p, '#clock')) - before <= 1 &&
    await p.locator('#log li').count() === (await store(p)).run.events.length && await p.locator('#htsGrid [data-h="hypoxia"]').isChecked());
  await run(p, 1);
  ok('MC5 and does not repeat a cue already said', (await spoken(p)).length === 0, (await spoken(p)).join(' / '));

  await tap(p, '[data-val="rosc"]');
  ok('MC5 ROSC: post-arrest care, the rhythm buttons give way to re-arrest', /ROSC: post-cardiac arrest care \(VIII-B5\)/.test(await t(p, '#nextT')) &&
    await t(p, '#tCycleK') === 'ROSC' && await p.locator('[data-val="shockable"]').isHidden() && await p.locator('[data-ev="rearrest"]').isVisible() && await t(p, '#tEpiB') === 'Paused');
  await run(p, 30); await tap(p, '[data-ev="rearrest"]');
  ok('MC5 a re-arrest starts over at the first check', await t(p, '#tCycleB') === 'Pads on' && await p.locator('[data-val="shockable"]').isVisible() && await t(p, '#tEpiB') === 'Rhythm first');
  await tap(p, '[data-val="nonshockable"]'); await tap(p, '[data-ev="epi"]'); await run(p, 100); await tap(p, '[data-val="rosc"]'); await run(p, 20);

  // End, after a confirm
  p._dialog = 'dismiss'; await tap(p, '#end');
  ok('MC5 End asks first; cancel keeps the code running', await p.locator('#vRun').isVisible() && (await store(p)).run !== null);
  p._dialog = 'accept'; await tap(p, '#end');
  const st = await store(p);
  ok('MC5 End stops the clock and opens the debrief', await p.locator('#vDebrief').isVisible() && st.run === null && st.last && st.last.endedAt > st.last.startedAt);
  ok('MC5 the debrief: the outcome, the level, the key times', /^ROSC at \d+:\d\d$/.test(await t(p, '#hDeb')) && /Paramedic megacode/i.test(await t(p, '#debWhen')) &&
    /First shock/.test(await t(p, '#debStats')) && /First epinephrine/.test(await t(p, '#debStats')));
  const tags = await p.locator('#debFind .mc-tag').allInnerTexts();
  ok('MC5 the findings carry a word, not just a color', tags.length >= 4 && tags.every(x => /^(done well|work on|note)$/i.test(x)) && tags.some(x => /work on/i.test(x)), tags.join());
  ok('MC5 the slips of this run are there: the late check and the overdue dose', /CPR cycles were off 2 minutes/.test(await t(p, '#debFind')) && /too long/.test(await t(p, '#debFind')));
  ok('MC5 the timeline lists every tap, from the start to the end', await p.locator('#debTl tr').count() === st.last.events.length + 2 &&
    /Code started: compressions/.test(await t(p, '#debTl tr:first-child')) && /Code ended/.test(await t(p, '#debTl tr:last-child')));
  await tap(p, '#copy'); await run(p, 0.1);
  const clip = await p.evaluate(() => window.__clip);
  ok('MC5 Copy the record: the findings and the timeline as text', /^Megacode debrief \(training\), Paramedic,/.test(clip || '') && /How it went:\n- /.test(clip) && /Timeline:\n0:00  Code started: compressions/.test(clip) &&
    /Copied/.test(await t(p, '#copied')));
  await tap(p, '#toSetup');
  ok('MC5 the set-up screen offers the last debrief', await p.locator('#seeLast').isVisible() && /^Last debrief: Paramedic, \d+:\d\d$/.test(await t(p, '#seeLast')));
  await tap(p, '#seeLast'); await tap(p, '#again');
  ok('MC5 Run it again starts a fresh code at the same level', await p.locator('#vRun').isVisible() && await t(p, '#clock') === '0:00' &&
    await p.locator('#log li').count() === 0 && await t(p, '#lvChip') === 'Paramedic' && await p.locator('#logEmpty').isVisible());
  await p.context().close();

  // Voice off: nothing is spoken; the chips on the running screen change it
  const q = await open({ init: `localStorage.setItem('amrkc_megacode_v1', JSON.stringify({ v: 1, settings: { level: 'pm', voice: false, chime: false, beat: false }, run: null, last: null }))` });
  await tap(q, '#start'); await run(q, 5); await tap(q, '[data-val="nonshockable"]'); await run(q, 110);
  ok('MC5 with voice off nothing is spoken', (await spoken(q)).length === 0 && await q.getAttribute('[data-opt="voice"]', 'aria-pressed') === 'false');
  await tap(q, '[data-opt="voice"]'); await run(q, 10);
  ok('MC5 the Voice chip turns it on mid-code (and is remembered)', await q.getAttribute('[data-opt="voice"]', 'aria-pressed') === 'true' && (await store(q)).settings.voice === true &&
    (await spoken(q)).some(s => /Rhythm check\. Hands off\./.test(s)));
  await tap(q, '[data-opt="beat"]');
  ok('MC5 the Beat chip turns the 110 a minute beat on', (await store(q)).settings.beat === true && await q.getAttribute('[data-opt="beat"]', 'aria-pressed') === 'true');
  await q.context().close();
}

/* ── MC6 by level ───────────────────────────────────────────────────── */
console.log('\nMC6 each level sees its own');
{
  const shown = p => p.$$eval('#vRun [data-ev]', b => b.filter(x => !x.closest('[hidden]') && !x.hidden).map(x => x.dataset.val || x.dataset.ev).join());
  const p = await open(); await tap(p, '[data-lv="emt"]'); await tap(p, '#start');
  ok('MC6 EMT: AED calls and a shock, no drugs, no access, no airway, no ETCO2', await shown(p) === 'shockable,nonshockable,rosc,shock' &&
    await p.locator('#etco2Form').isHidden() && await p.locator('#tEpi').isHidden() && await p.locator('#hts').isHidden());
  ok('MC6 EMT words: shock advised, no shock advised, AED', await t(p, '[data-val="shockable"] .t') === 'Shock advised' && await t(p, '[data-val="nonshockable"] .t') === 'No shock advised' &&
    await t(p, '[data-ev="shock"] small') === 'AED' && /^AED analysis$/.test(await t(p, '#rhLab')));
  ok('MC6 EMT Next: let the AED analyze', /let the AED analyze/.test(await t(p, '#nextT')) && await t(p, '#tCycleK') === 'First analysis');
  await tap(p, '[data-val="shockable"]'); await tap(p, '[data-ev="shock"]');
  ok('MC6 EMT: the cycle counts to the next analysis', await t(p, '#tCycleK') === 'Analyze in' && await t(p, '#tShockK') === 'AED shocks');
  p._dialog = 'accept'; await tap(p, '#end');
  ok('MC6 EMT debrief: AED words, no epinephrine stats', /First AED analysis/.test(await t(p, '#debStats')) && !/pinephrine/.test(await t(p, '#debStats')));
  await tap(p, '#toSetup'); await tap(p, '[data-lv="aemt"]'); await tap(p, '#start');
  ok('MC6 AEMT: epinephrine, amiodarone and IV/IO; no lidocaine, airway or ETCO2', await shown(p) === 'shockable,nonshockable,rosc,shock,epi,amio,access' &&
    await p.locator('#etco2Form').isHidden() && await p.locator('#tEpi').isVisible() && await p.locator('#hts').isVisible());
  await p.context().close();
  const q = await open(); await tap(q, '#start');
  ok('MC6 Paramedic: everything, ETCO2 included', await shown(q) === 'shockable,nonshockable,rosc,shock,epi,amio,lido,access,airway' && await q.locator('#etco2Form').isVisible());
  await q.context().close();
}

/* ── MC7 storage ────────────────────────────────────────────────────── */
console.log('\nMC7 storage');
{
  const p = await open(); await tap(p, '#start'); await tap(p, '[data-val="nonshockable"]'); await tap(p, '[data-ev="epi"]');
  const keysUsed = await p.evaluate(() => Object.keys(localStorage));
  const st = await store(p);
  ok('MC7 one key, amrkc_megacode_v1', keysUsed.join() === 'amrkc_megacode_v1', keysUsed.join());
  ok('MC7 a run holds times and taps only', Object.keys(st.run).sort().join() === 'endedAt,events,hts,level,said,startedAt,v' &&
    st.run.events.every(e => Object.keys(e).every(k => ['t', 'type', 'value'].includes(k))));
  await p.context().close();

  const old = { v: 1, settings: { level: 'aemt', voice: true, chime: true, beat: false },
    run: { v: 1, level: 'aemt', startedAt: T0 - 5 * 3600 * S, endedAt: null, said: [], hts: [],
      events: [{ t: T0 - 5 * 3600 * S + 10 * S, type: 'rhythm', value: 'nonshockable' }, { t: T0 - 5 * 3600 * S + 30 * S, type: 'epi' }] }, last: null };
  const q = await open({ init: `if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('amrkc_megacode_v1', ${JSON.stringify(JSON.stringify(old))}); }` });
  const sq = await store(q);
  ok('MC7 a code left for hours ends at its last tap and becomes the last debrief', await q.locator('#vSetup').isVisible() && sq.run === null &&
    sq.last.endedAt === old.run.events[1].t && /^Last debrief: AEMT, 0:30$/.test(await t(q, '#seeLast')));
  await q.context().close();

  const junk = await open({ init: `if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('amrkc_megacode_v1', '{"v":1,"settings":{"level":"zzz"},"run":{"events":"x"},"last":7}'); }` });
  ok('MC7 damaged storage falls back to the defaults', await junk.locator('#vSetup').isVisible() && await junk.getAttribute('[data-lv="pm"]', 'aria-checked') === 'true' && await junk.locator('#seeLast').isHidden());
  await junk.context().close();

  const n0 = errors.length;
  const r = await open({ init: `Storage.prototype.setItem = function () { throw new Error('QuotaExceededError'); }; Storage.prototype.getItem = function () { throw new Error('SecurityError'); };` });
  await tap(r, '#start'); await run(r, 5); await tap(r, '[data-val="shockable"]'); await tap(r, '[data-ev="shock"]'); await run(r, 30);
  ok('MC7 a browser that refuses storage still runs a code', await t(r, '#tShockB') === '1' && await t(r, '#clock') === '0:35' && errors.length === n0, errors.slice(n0).join(' | '));
  await r.context().close();
}

/* ── MC8 layout ─────────────────────────────────────────────────────── */
console.log('\nMC8 layout');
{
  const sideways = p => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const small = p => p.evaluate(() => [...document.querySelectorAll('button, a[href], input, summary, label')].filter(el => {
    const tgt = (el.type === 'checkbox' && el.closest('label')) ? el.closest('label') : el;
    const r = tgt.getBoundingClientRect(); if (!r.width || !r.height || el.closest('[hidden]')) return false;
    return r.width < 43.5 || r.height < 43.5;
  }).map(el => (el.innerText || el.id || el.tagName).trim().slice(0, 20)));
  const p = await open({ w: 390, h: 844 }); await tap(p, '#start'); await p.evaluate(() => scrollTo(0, 0));
  const bottoms = await p.$$eval('[data-val="shockable"], [data-val="nonshockable"], [data-val="rosc"], [data-ev="shock"], [data-ev="epi"], [data-ev="amio"]', b => b.map(x => Math.round(x.getBoundingClientRect().bottom)));
  ok('MC8 390 x 844: the clocks, the rhythm buttons, Shock, Epinephrine and Amiodarone fit on the first screen', bottoms.every(b => b <= 844) &&
    await p.locator('#nextT').evaluate(el => el.getBoundingClientRect().top >= 0), bottoms.join());
  ok('MC8 390: the recorder comes before the log and the extras', await p.evaluate(() => {
    const y = id => document.querySelector(id).getBoundingClientRect().top;
    return y('.mc-lead') < y('.mc-rec') && y('.mc-rec') < y('.mc-more') && y('.mc-more') < y('.mc-logbox');
  }));
  await p.context().close();
  const d = await open({ w: 1280, h: 900 }); await tap(d, '#start');
  ok('MC8 desktop: the leader on the left, the recorder on the right, side by side', await d.evaluate(() => {
    const L = document.querySelector('.mc-lead').getBoundingClientRect(), R = document.querySelector('.mc-rec').getBoundingClientRect();
    return R.left >= L.right && Math.abs(R.top - L.top) < 30;
  }));
  await d.context().close();
  let side = [], tiny = [];
  for (const [w, h] of [[320, 568], [390, 844], [1280, 900]]) {
    const q = await open({ w, h });
    side.push(await sideways(q)); tiny.push(...(await small(q)).map(s => w + ' setup ' + s));
    await tap(q, '#start'); await tap(q, '[data-val="shockable"]'); await tap(q, '[data-ev="shock"]'); await run(q, 130);
    await tap(q, '[data-val="nonshockable"]'); await tap(q, '[data-ev="epi"]'); await q.fill('#etco2', '999'); await tap(q, '#etco2Form button');
    side.push(await sideways(q)); tiny.push(...(await small(q)).map(s => w + ' running ' + s));
    await tap(q, '[data-val="rosc"]');
    side.push(await sideways(q)); tiny.push(...(await small(q)).map(s => w + ' rosc ' + s));
    await tap(q, '#end');
    side.push(await sideways(q)); tiny.push(...(await small(q)).map(s => w + ' debrief ' + s));
    await q.context().close();
  }
  ok('MC8 nothing scrolls sideways at 320, 390 or 1280 (set up, running, ROSC, debrief)', side.every(s => s <= 0), side.join());
  ok('MC8 every control is at least 44 x 44', tiny.length === 0, tiny.slice(0, 6).join(' | '));
}

/* ── MC9 accessibility ──────────────────────────────────────────────── */
console.log('\nMC9 accessibility (axe-core)');
{
  const axePath = join(ROOT, 'test/node_modules/axe-core/axe.min.js');
  if (!fs.existsSync(axePath)) ok('MC9 axe-core is installed (cd test && npm install)', false);
  else {
    const AXE = await readFile(axePath, 'utf8');
    const p = await open({ w: 390, h: 844 });
    const check = async name => {
      await p.clock.resume();   // axe-core runs on timers, which the paused clock would hold
      await p.addScriptTag({ content: AXE }).catch(() => {});
      const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
      ok(`MC9 ${name}: no axe violations`, r.violations.length === 0, r.violations.map(v => v.id + ' (' + v.nodes.length + ')').join(', '));
    };
    await check('set up');
    await tap(p, '#start'); await tap(p, '[data-val="nonshockable"]'); await tap(p, '[data-ev="epi"]'); await run(p, 200);
    await check('running');
    await tap(p, '#end');
    await check('debrief');
    await p.context().close();
  }
}

/* ── MC10 wired in ──────────────────────────────────────────────────── */
console.log('\nMC10 wired into the app');
{
  const idx = await readFile(join(ROOT, 'index.html'), 'utf8');
  const sw = await readFile(join(ROOT, 'sw.js'), 'utf8');
  const page = await readFile(join(ROOT, 'megacode-timer.html'), 'utf8');
  const training = (idx.match(/training:\s*\[([\s\S]*?)\n\s*\]/) || [])[1] || '';
  ok('MC10 listed under More → Training, after the LIFEPAK 15 Station', /href:'lifepak-15\.html'[^}]*\},\s*\{href:'megacode-timer\.html', ac:'ac-red', ico:'i-timer', title:'Megacode Timer'/.test(training));
  ok('MC10 listed once', (idx.match(/href:'megacode-timer\.html'/g) || []).length === 1);
  ok('MC10 its icon is in the sprite', /<symbol id="i-timer"/.test(idx));
  ok('MC10 the page and its rules are precached, and the cache version moved', ["'./megacode-timer.html'", "'./megacode-timer.js'"].every(f => sw.includes(f)) &&
    Number((sw.match(/amrkc-2026-v(\d+)/) || [])[1]) > 124);
  ok('MC10 the crew login loads first', /<head>\s*<script src="auth-gate\.js"><\/script>/.test(page));
  ok('MC10 the way back goes to index.html#back', page.includes('href="index.html#back"'));
  ok('MC10 no script from another site', !/<script[^>]+src="https?:/.test(page));
  const p = await open({ clock: false });
  await p.goto(ORIGIN + '/index.html');
  const gate = p.locator('#disc-btn'); if (await gate.isVisible().catch(() => false)) await gate.click();
  await p.waitForSelector('#lv > *');
  ok('MC10 the app shell knows the card', await p.evaluate(() => typeof MORE_ITEMS !== 'undefined' && MORE_ITEMS.training.some(i => i.href === 'megacode-timer.html')));
  for (const q of ['megacode', 'mock code']) {
    await p.fill('#srch', q); await p.waitForTimeout(250);
    ok(`MC10 search "${q}" finds it`, await p.locator('#lv a[href="megacode-timer.html"]').count() >= 1);
  }
  await p.context().close();
}

ok('MC no script errors on the page', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) { console.log('\nFailures:\n  ' + fails.join('\n  ')); process.exit(1); }
