/*
  Megacode Timer: the timing rules
  --------------------------------
  Pure functions, no page: megacode-timer.html draws what these return, and
  test/megacode.test.mjs checks them against a made-up clock. Times are in
  milliseconds, and `now` is always passed in.

  For training (megacode practice) only. Not a clinical device.

  The rules follow AMR Kansas City Medical Protocols 2026, VIII-B1 Cardiac
  Arrest and Resuscitation, which match the AHA 2025 adult cardiac arrest
  algorithm:
  - CPR runs in 2-minute cycles. Check the rhythm at the end of each one,
    hands off for 10 seconds or less, and switch compressors every 2 minutes.
  - Shockable (VF/pVT): shock (200 J biphasic; an EMT uses the AED), then CPR
    straight away. Epinephrine 1 mg IV/IO once the initial shocks fail (in the
    algorithm, after shock 2), then every 3-5 min. Amiodarone 300 mg after
    the third shock, and 150 mg may be repeated once. A Paramedic may give
    lidocaine 1-1.5 mg/kg instead of amiodarone.
  - Non-shockable (PEA/asystole): epinephrine 1 mg as soon as possible, then
    every 3-5 min. Identify and treat the 5 H's and 5 T's.
  - Paramedic: place an advanced airway and confirm it with waveform
    capnography, then 10 breaths/min. Keep ETCO2 at 10 or more during CPR; a
    sustained rise suggests ROSC. Contact DMO for prolonged resuscitation.
  - Scope by level: an EMT does CPR and the AED. An AEMT adds IV/IO, manual
    defibrillation, epinephrine and amiodarone. A Paramedic adds the advanced
    airway, ETCO2 and lidocaine.

  A run: { v, level, startedAt, events: [{ t, type, value }], endedAt, said, hts }
    type   rhythm (value shockable | nonshockable | rosc), shock, epi, amio,
           lido, access, airway, etco2 (value mmHg), rearrest
    said   the keys of the spoken cues already given, so none repeats
    hts    the ids of the H's and T's the team ticked off
  The recorder logs what the team did, right or wrong: nothing is refused
  here, and the debrief says what was off.
*/
(function (root, factory) {
  var M = factory();
  if (typeof module === 'object' && module.exports) module.exports = M;
  else root.MegaCode = M;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SEC = 1000, MIN = 60 * SEC;
  var T = {
    cycle: 2 * MIN,        // a CPR cycle
    soon: 15 * SEC,        // "rhythm check in 15 seconds: next compressor ready"
    epiMin: 3 * MIN,       // epinephrine every 3 ...
    epiMax: 5 * MIN,       // ... to 5 minutes
    grace: 10 * SEC,       // debrief: a tap is a person, not a stopwatch
    cycleGrace: 20 * SEC,  // debrief: a check 1:40 to 2:20 into a cycle is on time
    shockWait: 10 * SEC,   // debrief: a shockable call to its shock
    amioLate: 4 * MIN,     // debrief: amiodarone 4 min after shock 3 with the arrest going on
    epiLate: 2 * MIN,      // debrief: no epinephrine 2 min after it fell due
    ems20: 20 * MIN        // Paramedic: VIII-B1's ETCO2 note "after 20 minutes of ACLS", and DMO
  };

  var LEVELS = {
    emt: { id: 'emt', name: 'EMT', aed: true, drugs: false, access: false, airway: false, etco2: false, lido: false, hts: false },
    aemt: { id: 'aemt', name: 'AEMT', aed: false, drugs: true, access: true, airway: false, etco2: false, lido: false, hts: true },
    pm: { id: 'pm', name: 'Paramedic', aed: false, drugs: true, access: true, airway: true, etco2: true, lido: true, hts: true }
  };
  function level(id) { return LEVELS[id] || LEVELS.pm; }

  // The 5 H's and 5 T's, as VIII-B1 lists them
  var HTS = [
    { id: 'hypovolemia', name: 'Hypovolemia' }, { id: 'hypoxia', name: 'Hypoxia' },
    { id: 'hydrogen', name: 'Hydrogen ion (acidosis)' }, { id: 'potassium', name: 'Hypo/hyperkalemia' },
    { id: 'hypothermia', name: 'Hypothermia' }, { id: 'tension', name: 'Tension pneumothorax' },
    { id: 'tamponade', name: 'Tamponade (cardiac)' }, { id: 'toxins', name: 'Toxins' },
    { id: 'pulmonary', name: 'Thrombosis (pulmonary)' }, { id: 'coronary', name: 'Thrombosis (coronary)' }
  ];

  // m:ss, or h:mm:ss past an hour, never negative
  function fmt(ms) {
    var s = Math.max(0, Math.floor((ms || 0) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function newRun(lv, now) { return { v: 1, level: level(lv).id, startedAt: now, events: [], endedAt: null, said: [], hts: [] }; }
  function log(run, type, value, now) {
    var e = { t: now, type: type };
    if (value != null) e.value = value;
    run.events.push(e);
    return e;
  }
  function undo(run) { return run.events.pop() || null; }
  function end(run, now) { if (!run.endedAt) run.endedAt = now; return run; }

  // Everything the screen needs, worked out from the events
  function state(run, now) {
    var L = level(run.level);
    var s = {
      level: L, now: now, elapsed: (run.endedAt || now) - run.startedAt, ended: !!run.endedAt,
      phase: 'first-check',        // first-check | shock-now | cpr | rosc
      path: null,                  // shockable | nonshockable: the last rhythm called in this arrest
      cprFrom: run.startedAt,      // when compressions started (or restarted after a re-arrest)
      cycleStart: null, shockCalledAt: null, rosc: null, arrests: 1,
      shocks: 0, shocksThis: 0, lastShock: null,
      epi: { count: 0, n: 0, last: null, firstDueAt: null },
      amio: { count: 0, d300: null, d150: null, shocksAt300: null }, lido: null,
      access: null, airway: null, etco2: [], rhythmChecks: 0
    };
    var E = s.epi, A = s.amio;
    run.events.forEach(function (e) {
      switch (e.type) {
        case 'rhythm':
          s.rhythmChecks++;
          if (e.value === 'rosc') { s.phase = 'rosc'; s.rosc = e.t; s.cycleStart = null; s.shockCalledAt = null; }
          else if (e.value === 'shockable') { s.path = 'shockable'; s.phase = 'shock-now'; s.shockCalledAt = e.t; s.cycleStart = null; }
          else {
            s.path = 'nonshockable'; s.phase = 'cpr'; s.cycleStart = e.t; s.shockCalledAt = null;
            if (E.n === 0 && E.firstDueAt == null) E.firstDueAt = e.t;
          }
          break;
        case 'shock':
          s.shocks++; s.shocksThis++; s.lastShock = e.t;
          s.path = 'shockable'; s.phase = 'cpr'; s.cycleStart = e.t; s.shockCalledAt = null; s.rosc = null;
          if (s.shocksThis >= 2 && E.n === 0 && E.firstDueAt == null) E.firstDueAt = e.t;
          break;
        case 'epi': E.count++; E.n++; E.last = e.t; break;
        case 'amio':
          A.count++;
          if (A.d300 == null) { A.d300 = e.t; A.shocksAt300 = s.shocks; }
          else if (A.d150 == null) A.d150 = e.t;
          break;
        case 'lido': if (s.lido == null) s.lido = e.t; break;
        case 'access': if (s.access == null) s.access = e.t; break;
        case 'airway': if (s.airway == null) s.airway = e.t; break;
        case 'etco2': s.etco2.push({ t: e.t, v: +e.value }); break;
        case 'rearrest':
          s.arrests++; s.phase = 'first-check'; s.cprFrom = e.t; s.cycleStart = null; s.rosc = null; s.path = null;
          s.shocksThis = 0; E.n = 0; E.last = null; E.firstDueAt = null;
          break;
      }
    });
    var arrest = !s.ended && s.phase !== 'rosc';
    s.arrest = arrest;

    // the CPR cycle
    s.cycleElapsed = s.phase === 'cpr' ? now - s.cycleStart : null;
    s.cycleLeft = s.phase === 'cpr' ? T.cycle - s.cycleElapsed : null;
    s.cprElapsed = s.phase === 'first-check' ? now - s.cprFrom : null;

    // epinephrine
    E.since = E.last != null ? now - E.last : null;
    if (!L.drugs) E.status = 'na';
    else if (!arrest) E.status = s.ended ? 'na' : 'paused';
    else if (E.n === 0) {
      if (E.firstDueAt != null) { E.status = 'first'; E.dueFor = now - E.firstDueAt; }
      else if (s.path === 'shockable') { E.status = 'after-shock-2'; E.shocksToGo = Math.max(0, 2 - s.shocksThis); }
      else E.status = 'wait-rhythm';
    } else if (E.since < T.epiMin) { E.status = 'wait'; E.dueIn = T.epiMin - E.since; }
    else if (E.since < T.epiMax) { E.status = 'due'; E.overdueIn = T.epiMax - E.since; }
    else { E.status = 'overdue'; E.overBy = E.since - T.epiMax; }

    // the antiarrhythmic: amiodarone 300, then 150 once; lidocaine is the Paramedic's alternative
    var anti = A.count > 0 || s.lido != null;
    A.due = L.drugs && arrest && s.path === 'shockable' && s.shocks >= 3 && !anti;
    A.secondOK = L.drugs && arrest && s.path === 'shockable' && A.count === 1 && s.lido == null && s.shocks > A.shocksAt300;
    A.next = A.count === 0 ? 300 : A.count === 1 ? 150 : null;

    s.lastEtco2 = s.etco2.length ? s.etco2[s.etco2.length - 1] : null;
    s.next = nextSteps(s, L);
    s.cues = cues(s, L, run);
    return s;
  }

  // The steps, most urgent first: [{ id, text, tone }], and the first one is
  // the Next line. tone: now (do it now) | soon | info. No text holds a
  // countdown, so a screen reader hears a step once, when it changes.
  function nextSteps(s, L) {
    var out = [], E = s.epi, A = s.amio, arrest = s.arrest;
    var iv = L.access && s.access == null ? ' (IV or IO access first, compressions keep going)' : '';
    function add(id, rank, tone, text) { out.push({ id: id, rank: rank, tone: tone, text: text }); }
    if (s.ended) return out;
    if (s.phase === 'rosc') {
      add('rosc', 1, 'info', 'ROSC: post-cardiac arrest care (VIII-B5). Recheck the pulse often and be ready for a re-arrest.');
      return out;
    }
    if (s.phase === 'first-check') add('first', 3, 'now', L.aed
      ? 'Compressions now. Pads on, then let the AED analyze.'
      : 'Compressions now. Pads on, then check the rhythm.');
    if (s.phase === 'shock-now') add('shock', 4, 'now', L.aed
      ? 'Shock advised: everyone clear, shock, then straight back to compressions.'
      : 'Shock now (200 J biphasic), then straight back to compressions.');
    if (s.phase === 'cpr' && s.cycleLeft <= 0) add('check', 5, 'now',
      (L.aed ? 'Let the AED analyze' : 'Rhythm check') + ': hands off 10 seconds or less. Switch compressors.');
    if (s.phase === 'cpr' && s.cycleLeft > 0 && s.cycleLeft <= T.soon) add('soon', 6, 'soon',
      (L.aed ? 'AED analysis' : 'Rhythm check') + ' coming up: next compressor ready.');
    if (arrest && E.status === 'overdue') add('epi-over', 7, 'now', 'Epinephrine overdue: 1 mg IV/IO now' + iv + '.');
    if (arrest && E.status === 'first') add('epi-first', 8, 'now', 'Epinephrine 1 mg IV/IO as soon as possible' + iv + '.');
    if (A.due) add('amio', 9, 'now', 'Amiodarone 300 mg IV/IO' + (L.lido ? ' (or lidocaine 1\u20131.5 mg/kg)' : '') + iv + '.');
    if (arrest && E.status === 'due') add('epi-due', 10, 'now', 'Epinephrine due: 1 mg IV/IO' + iv + '.');
    if (A.secondOK) add('amio150', 11, 'info', 'Still shockable: amiodarone 150 mg may be given once more.');
    if (arrest && L.hts && s.path === 'nonshockable') add('hts', 12, 'info', L.id === 'pm'
      ? 'Find and treat the cause: the H\u2019s and T\u2019s.'
      : 'Think about the cause: the H\u2019s and T\u2019s.');
    if (arrest && L.etco2 && s.lastEtco2) {
      var prev = s.etco2.length > 1 ? s.etco2[s.etco2.length - 2].v : null;
      if (s.lastEtco2.v < 10) add('etco2-low', 13, 'soon', 'ETCO2 under the target of 10: look at compressions (rate, depth, recoil, pauses).');
      else if (prev != null && s.lastEtco2.v - prev >= 10) add('etco2-rise', 13, 'info', 'ETCO2 jumped: a sustained rise suggests ROSC. Check for a pulse at the next rhythm check.');
    }
    if (arrest && L.id === 'pm' && s.elapsed >= T.ems20) add('dmo', 14, 'info',
      '20 minutes in: ETCO2 of 10 or less may be one factor in a decision to stop, never the only one. Contact DMO for a prolonged resuscitation.');
    if (arrest && L.airway && s.airway != null && s.now - s.airway < 2 * MIN) add('airway', 15, 'info',
      'Advanced airway: confirm with waveform capnography. 1 breath every 6 seconds; compressions don\u2019t stop.');
    if (arrest && s.phase === 'cpr') add('cpr', 20, 'info', 'Good CPR: 100\u2013120 a minute, 2\u20132.4 inches deep, full recoil, as few pauses as possible.');
    out.sort(function (a, b) { return a.rank - b.rank; });
    return out;
  }

  // What to say aloud, once each: [{ key, say }]. The key names the moment (the
  // cycle, the dose), so a cue is never repeated for the same one.
  function cues(s, L, run) {
    var out = [], E = s.epi, said = run.said || [];
    if (s.ended) return out;
    if (s.phase === 'rosc') out.push({ key: 'rosc@' + s.rosc, say: 'Pulse back. Post-arrest care.' });
    if (s.phase === 'first-check') out.push({ key: 'first@' + s.cprFrom, say: L.aed ? 'Start compressions. Pads on, then analyze.' : 'Start compressions. Pads on, then check the rhythm.' });
    if (s.phase === 'shock-now') out.push({ key: 'shock@' + s.shockCalledAt, say: 'Shock, then straight back on the chest.' });
    if (s.phase === 'cpr' && s.cycleLeft > 0 && s.cycleLeft <= T.soon) out.push({ key: 'soon@' + s.cycleStart, say: (L.aed ? 'Analysis' : 'Rhythm check') + ' in 15 seconds. Next compressor, get ready.' });
    if (s.phase === 'cpr' && s.cycleLeft <= 0) out.push({ key: 'check@' + s.cycleStart, say: (L.aed ? 'Analyze now.' : 'Rhythm check.') + ' Hands off. Switch compressors.' });
    if (s.arrest && E.status === 'first') out.push({ key: 'epi-first@' + E.firstDueAt, say: 'Epinephrine, as soon as possible.' });
    if (s.arrest && E.status === 'due') out.push({ key: 'epi-due@' + E.last, say: 'Epinephrine is due.' });
    if (s.arrest && E.status === 'overdue') out.push({ key: 'epi-over@' + E.last, say: 'Epinephrine is overdue.' });
    if (s.amio.due) out.push({ key: 'amio300', say: 'Amiodarone 300 is due.' });
    if (s.arrest && L.id === 'pm' && s.elapsed >= T.ems20) out.push({ key: 'dmo20', say: 'Twenty minutes. Consider medical control.' });
    return out.filter(function (c) { return said.indexOf(c.key) < 0; });
  }

  // How an event reads in the log; n is its number among events of its type
  function label(e, lv, n) {
    var L = level(lv && lv.id ? lv.id : lv);
    switch (e.type) {
      case 'rhythm':
        if (e.value === 'rosc') return 'ROSC: pulse back';
        if (L.aed) return e.value === 'shockable' ? 'AED: shock advised' : 'AED: no shock advised';
        return e.value === 'shockable' ? 'Rhythm: shockable (VF/pVT)' : 'Rhythm: non-shockable (PEA/asystole)';
      case 'shock': return 'Shock ' + n + (L.aed ? ' (AED)' : ' (200 J biphasic)');
      case 'epi': return 'Epinephrine 1 mg IV/IO (dose ' + n + ')';
      case 'amio': return n === 1 ? 'Amiodarone 300 mg IV/IO' : n === 2 ? 'Amiodarone 150 mg IV/IO' : 'Amiodarone (dose ' + n + ')';
      case 'lido': return n === 1 ? 'Lidocaine 1\u20131.5 mg/kg IV/IO' : 'Lidocaine (dose ' + n + ')';
      case 'access': return 'IV/IO access';
      case 'airway': return 'Advanced airway placed';
      case 'etco2': return 'ETCO2 ' + e.value + ' mmHg';
      case 'rearrest': return 'Re-arrest: compressions restarted';
      default: return String(e.type);
    }
  }
  // The timeline: [{ t (from the start), text, type, value }]
  function timeline(run) {
    var L = level(run.level), n = {}, out = [{ t: 0, text: 'Code started: compressions', type: 'start' }];
    run.events.forEach(function (e) {
      n[e.type] = (n[e.type] || 0) + 1;
      out.push({ t: e.t - run.startedAt, text: label(e, L, n[e.type]), type: e.type, value: e.value });
    });
    if (run.endedAt) out.push({ t: run.endedAt - run.startedAt, text: 'Code ended', type: 'end' });
    return out;
  }

  // The debrief: the key times, the CPR cycles, the epinephrine gaps and the
  // findings [{ ok, text }] (ok true: done well; false: work on it; null: a
  // note, not a grade)
  function debrief(run) {
    var L = level(run.level), t0 = run.startedAt, stop = run.endedAt || t0, ev = run.events;
    var s = state(run, stop), F = [];
    function is(e, type, value) { return e.type === type && (value == null || e.value === value); }
    function first(type, value) { for (var i = 0; i < ev.length; i++) if (is(ev[i], type, value)) return ev[i]; return null; }
    function countBefore(type, t) { return ev.filter(function (e) { return e.type === type && e.t <= t; }).length; }
    // when the arrest that was going on at t stopped: the next ROSC, or the end
    function arrestEnd(t) { for (var i = 0; i < ev.length; i++) if (ev[i].t > t && is(ev[i], 'rhythm', 'rosc')) return ev[i].t; return stop; }
    var shocks = ev.filter(function (e) { return e.type === 'shock'; });
    var epis = ev.filter(function (e) { return e.type === 'epi'; });
    var checks = ev.filter(function (e) { return e.type === 'rhythm' || e.type === 'shock'; });
    var d = {
      level: L, duration: stop - t0, outcome: s.phase === 'rosc' ? 'rosc' : 'ended', roscAt: s.phase === 'rosc' ? s.rosc - t0 : null,
      firstCheckAt: checks.length ? checks[0].t - t0 : null, firstShockAt: shocks.length ? shocks[0].t - t0 : null,
      firstEpiAt: epis.length ? epis[0].t - t0 : null, shocks: shocks.length, epiDoses: epis.length, rhythmChecks: s.rhythmChecks,
      cycles: [], epiGaps: [], findings: F, timeline: timeline(run)
    };

    // CPR cycles: compressions restart at a shock or a non-shockable call, and the
    // cycle runs to the next rhythm call or shock. A pulse found early (ROSC)
    // doesn't make a cycle short.
    var from = null;
    ev.forEach(function (e) {
      if (e.type !== 'rhythm' && e.type !== 'shock' && e.type !== 'rearrest') return;
      if (from != null && e.type !== 'rearrest') {
        var len = e.t - from, rosc = is(e, 'rhythm', 'rosc');
        d.cycles.push({ from: from - t0, len: len, flag: len > T.cycle + T.cycleGrace ? 'long' : len < T.cycle - T.cycleGrace && !rosc ? 'short' : 'ok' });
      }
      from = e.type === 'shock' || is(e, 'rhythm', 'nonshockable') ? e.t : null;
    });
    var off = d.cycles.filter(function (c) { return c.flag !== 'ok'; });
    if (d.cycles.length) F.push(off.length
      ? { ok: false, text: off.length + ' of ' + d.cycles.length + ' CPR cycles were off 2 minutes: ' +
          off.map(function (c) { return fmt(c.len) + ' (from ' + fmt(c.from) + ')'; }).join(', ') + '. Aim for a rhythm check every 2 minutes.' }
      : { ok: true, text: 'Every CPR cycle was about 2 minutes (' + d.cycles.length + ' cycle' + (d.cycles.length === 1 ? '' : 's') + ').' });

    // a shockable call to its shock
    var waits = [];
    ev.forEach(function (e, i) {
      if (!is(e, 'rhythm', 'shockable')) return;
      for (var j = i + 1; j < ev.length; j++) {
        if (ev[j].type === 'shock') { waits.push(ev[j].t - e.t); return; }
        if (ev[j].type === 'rhythm' || ev[j].type === 'rearrest') return;
      }
    });
    if (waits.length) {
      var slow = waits.filter(function (w) { return w > T.shockWait; });
      F.push(slow.length
        ? { ok: false, text: 'Shockable call to shock took ' + waits.map(fmt).join(', ') + '. Charge and clear fast: every second off the chest counts.' }
        : { ok: true, text: 'Every shock came within 10 seconds of the shockable call.' });
    }

    if (L.drugs) {
      // epinephrine gaps, within one arrest (a gap across ROSC doesn't count)
      for (var i = 1; i < epis.length; i++) {
        var a = epis[i - 1], b = epis[i];
        if (ev.some(function (e) { return e.t > a.t && e.t <= b.t && (is(e, 'rhythm', 'rosc') || e.type === 'rearrest'); })) continue;
        var g = b.t - a.t;
        d.epiGaps.push({ at: b.t - t0, gap: g, flag: g < T.epiMin - T.grace ? 'early' : g > T.epiMax + T.grace ? 'late' : 'ok' });
      }
      var bad = d.epiGaps.filter(function (x) { return x.flag !== 'ok'; });
      if (d.epiGaps.length) F.push(bad.length
        ? { ok: false, text: 'Epinephrine gaps outside 3\u20135 minutes: ' + bad.map(function (x) { return fmt(x.gap) + ' (' + (x.flag === 'early' ? 'too soon' : 'too long') + ', the dose at ' + fmt(x.at) + ')'; }).join(', ') + '.' }
        : { ok: true, text: 'Every epinephrine gap was 3\u20135 minutes (' + d.epiGaps.map(function (x) { return fmt(x.gap); }).join(', ') + ').' });

      // the first dose, by the path it was given on
      var firstNS = first('rhythm', 'nonshockable');
      if (epis.length) {
        var e1 = epis[0], shocksBefore = countBefore('shock', e1.t);
        if (firstNS && firstNS.t <= e1.t) F.push({ ok: null, text: 'First epinephrine ' + fmt(e1.t - firstNS.t) + ' after the first non-shockable rhythm. The goal is as soon as possible.' });
        else if (shocksBefore === 0) F.push({ ok: false, text: 'First epinephrine went in before any shock or non-shockable call. Check the rhythm first: a shockable rhythm gets two shocks before epinephrine.' });
        else if (shocksBefore === 1) F.push({ ok: false, text: 'First epinephrine came after shock 1. On the shockable path it goes in after shock 2.' });
        else if (shocksBefore === 2) F.push({ ok: true, text: 'First epinephrine after shock 2, as the algorithm has it.' });
        else if (shocksBefore === 3) F.push({ ok: true, text: 'First epinephrine after shock 3: within the protocol (after 2\u20133 shocks), though the algorithm gives it after shock 2.' });
        else F.push({ ok: false, text: 'First epinephrine came after shock ' + shocksBefore + '. It goes in once the first shocks fail: after shock 2 in the algorithm, 2\u20133 in the protocol.' });
      } else {
        var dueAt = firstNS ? firstNS.t : shocks.length >= 2 ? shocks[1].t : null;
        if (dueAt != null && arrestEnd(dueAt) - dueAt >= T.epiLate) F.push({ ok: false, text: 'No epinephrine was logged, and it was due from ' + fmt(dueAt - t0) + '.' });
      }

      // the antiarrhythmic
      var amio1 = first('amio'), lido1 = first('lido'), anti = [amio1, lido1].filter(Boolean).sort(function (x, y) { return x.t - y.t; })[0];
      if (anti) {
        var nShocks = countBefore('shock', anti.t), name = anti.type === 'amio' ? 'Amiodarone 300 mg' : 'Lidocaine';
        F.push(nShocks >= 3
          ? { ok: true, text: name + ' after shock ' + nShocks + '.' }
          : { ok: false, text: name + ' came after shock ' + nShocks + '. It goes in after the third shock.' });
      } else if (shocks.length >= 3 && arrestEnd(shocks[2].t) - shocks[2].t >= T.amioLate)
        F.push({ ok: false, text: 'Three shocks and no amiodarone' + (L.lido ? ' or lidocaine' : '') + ' was logged.' });
      if (amio1 && lido1) F.push({ ok: false, text: 'Both amiodarone and lidocaine were logged. Lidocaine is the alternative to amiodarone, not an add-on.' });
      if (s.amio.count > 2) F.push({ ok: false, text: s.amio.count + ' amiodarone doses were logged. The protocol gives 300 mg, then 150 mg once.' });
    }
    if (L.hts && first('rhythm', 'nonshockable')) {
      var ticked = HTS.filter(function (h) { return (run.hts || []).indexOf(h.id) >= 0; });
      F.push({ ok: null, text: ticked.length
        ? 'H\u2019s and T\u2019s ticked off: ' + ticked.length + ' of 10 (' + ticked.map(function (h) { return h.name; }).join(', ') + ').'
        : 'No H\u2019s and T\u2019s were ticked off. On the non-shockable path, say the likely cause out loud.' });
    }
    if (d.outcome === 'rosc') F.push({ ok: null, text: 'ROSC at ' + fmt(d.roscAt) + '.' });
    return d;
  }

  return { T: T, LEVELS: LEVELS, HTS: HTS, level: level, fmt: fmt, newRun: newRun, log: log, undo: undo, end: end,
    state: state, label: label, timeline: timeline, debrief: debrief };
});
