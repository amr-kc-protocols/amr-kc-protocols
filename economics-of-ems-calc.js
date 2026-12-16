/*
  The Economics of EMS: calculations
  ----------------------------------
  Every calculator in the Economics Lab, as plain functions with no page code,
  so test/economics.test.mjs can check each number in the course.

  Each calculator takes numbers and returns
    { ok, errors: { field: message }, values: { ... } }
  When ok is false the page shows the messages beside the fields and hides
  the results, so a half-typed entry never shows a misleading answer.

  Rules (from the course specification):
  - Inputs must be finite and not negative. A blank field is "missing".
  - A ratio whose denominator is zero is null, shown as N/A (never Infinity or 0).
  - Full precision is kept; rounding happens only when a value is shown:
    half-up (away from zero), never on an input or an intermediate.
  - Target margin is a percent at least 0 and below 100.
  - Workload (task hours / deployed hours) can't pass 100%. It is flagged for
    review only against a local level the learner enters: no universal cutoff.
  - Payer shares must total 100% within 0.01 percentage point. They are
    never normalized without the learner asking (normalizeShares).
  - Counts of trips that happened are whole numbers; projected trips may be
    fractional.

  All defaults are synthetic teaching values, not AMR or GMR figures.
*/
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EcoCalc = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ── Numbers ─────────────────────────────────────────────────────────── */

  // A field's value as a number: '' and anything unreadable are NaN
  function parse(v) {
    if (typeof v === 'number') return v;
    if (v == null) return NaN;
    var s = String(v).trim().replace(/[$,\s%]/g, '');
    return s === '' ? NaN : Number(s);
  }

  // Half-up (away from zero) at d decimals, by moving the decimal point in the
  // number's text, so 1.005 rounds to 1.01 and 138.125 to 138.13
  function roundHalfUp(x, d) {
    if (x == null || !isFinite(x)) return x;
    d = d || 0;
    var sign = x < 0 ? -1 : 1, a = Math.abs(x);
    var r = Number(Math.round(Number(a + 'e' + d)) + 'e-' + d);
    return sign * r || 0;
  }

  function group(n, d) {
    var s = roundHalfUp(Math.abs(n), d).toFixed(d), p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return p.join('.');
  }
  var NA = 'N/A', MINUS = '\u2212';

  // $1,657.50   −$20,000   N/A
  function money(x, d) {
    if (x == null || !isFinite(x)) return NA;
    d = d == null ? 2 : d;
    var neg = roundHalfUp(x, d) < 0;
    return (neg ? MINUS : '') + '$' + group(x, d);
  }
  // +$60,000 / −$20,000 (a signed change)
  function signedMoney(x, d) {
    if (x == null || !isFinite(x)) return NA;
    var r = roundHalfUp(x, d == null ? 2 : d);
    return (r > 0 ? '+' : '') + money(x, d);
  }
  // 0.333
  function ratio(x, d) {
    if (x == null || !isFinite(x)) return NA;
    d = d == null ? 3 : d;
    var neg = roundHalfUp(x, d) < 0;
    return (neg ? MINUS : '') + group(x, d);
  }
  // 0.75 → 75.0%
  function pct(x, d) {
    if (x == null || !isFinite(x)) return NA;
    d = d == null ? 1 : d;
    return ratio(x * 100, d) + '%';
  }
  function count(x, d) { return ratio(x, d == null ? 0 : d); }

  // a / b, or null when b is zero (shown as N/A)
  function div(a, b) { return b === 0 || !isFinite(a) || !isFinite(b) ? null : a / b; }
  // The whole trips needed for a fractional requirement (3.49 → 4; 4 stays 4)
  function wholeUp(x) { return x == null ? null : Math.max(0, Math.ceil(x - 1e-9)); }

  /* ── Validation ──────────────────────────────────────────────────────── */

  // Check one field: rules { label, integer, max, maxLabel, optional }
  function need(errors, out, input, key, rules) {
    rules = rules || {};
    var v = parse(input[key]), label = rules.label || key;
    if (rules.optional && (input[key] === '' || input[key] == null)) { out[key] = null; return; }
    if (!isFinite(v)) { errors[key] = 'Enter a number for ' + label + '.'; return; }
    if (v < 0) { errors[key] = label.charAt(0).toUpperCase() + label.slice(1) + " can't be negative."; return; }
    if (rules.integer && Math.floor(v) !== v) { errors[key] = label.charAt(0).toUpperCase() + label.slice(1) + ' must be a whole number.'; return; }
    if (rules.max != null && v > rules.max) { errors[key] = rules.maxLabel || (label.charAt(0).toUpperCase() + label.slice(1) + " can't be more than " + rules.max + '.'); return; }
    out[key] = v;
  }
  function result(errors, values) {
    var ok = Object.keys(errors).length === 0;
    return { ok: ok, errors: errors, values: ok ? values : null };
  }

  /* ── 1. Revenue waterfall (Lesson 3) ─────────────────────────────────── */

  var WATERFALL = { charge: 1600, allowed: 500, primary: 400, patient: 10, cash: '' };

  function waterfall(input) {
    var e = {}, x = {};
    need(e, x, input, 'charge', { label: 'the billed charge' });
    need(e, x, input, 'allowed', { label: 'the allowed amount' });
    need(e, x, input, 'primary', { label: 'the primary payer payment' });
    need(e, x, input, 'patient', { label: 'the expected patient or secondary payment' });
    need(e, x, input, 'cash', { label: 'the cash received', optional: true });
    if (!e.allowed && !e.charge && x.allowed > x.charge)
      e.allowed = "The allowed amount can't be more than the billed charge.";
    if (!e.primary && !e.allowed && x.primary > x.allowed)
      e.primary = "The primary payment can't be more than the allowed amount.";
    if (!e.patient && !e.primary && !e.allowed && x.patient > x.allowed - x.primary + 1e-9)
      e.patient = "The expected patient or secondary payment can't be more than what is left after the primary payer (" + money(x.allowed - x.primary) + ').';
    if (Object.keys(e).length) return result(e);
    var net = x.primary + x.patient;
    return result(e, {
      charge: x.charge,
      allowance: x.charge - x.allowed,           // contractual reduction
      allowed: x.allowed,
      primary: x.primary,
      remaining: x.allowed - x.primary,          // patient / secondary liability
      patient: x.patient,
      noncollection: x.allowed - x.primary - x.patient,
      net: net,                                  // expected net transport revenue
      cash: x.cash,
      variance: x.cash == null ? null : x.cash - net
    });
  }

  /* ── 2. Payer mix (Lesson 3) ─────────────────────────────────────────── */

  // share = percent of transports; rate = expected collected revenue per trip
  var PAYERS = [
    { id: 'medicare', label: 'Medicare', share: 40, rate: 500 },
    { id: 'medicaid', label: 'Medicaid', share: 25, rate: 250 },
    { id: 'commercial', label: 'Commercial', share: 20, rate: 950 },
    { id: 'facility', label: 'Facility / other contract', share: 10, rate: 650 },
    { id: 'selfpay', label: 'Self-pay', share: 5, rate: 50 }
  ];
  var SHARE_TOLERANCE = 0.01;   // percentage points

  function payerMix(input) {
    var e = {}, rows = [], t = {};
    (input.rows || []).forEach(function (r, i) {
      var o = {};
      need(e, o, { s: r.share }, 's', { label: r.label + ' share', max: 100, maxLabel: r.label + " share can't be more than 100%." });
      if (e.s) { e['share' + i] = e.s; delete e.s; }
      need(e, o, { r: r.rate }, 'r', { label: r.label + ' revenue per trip' });
      if (e.r) { e['rate' + i] = e.r; delete e.r; }
      rows.push({ id: r.id, label: r.label, share: o.s, rate: o.r });
    });
    need(e, t, input, 'transports', { label: 'transports' });
    if (!rows.length) e.rows = 'Add at least one payer.';
    if (Object.keys(e).length) return result(e);
    var sum = rows.reduce(function (a, r) { return a + r.share; }, 0);
    if (Math.abs(sum - 100) > SHARE_TOLERANCE + 1e-9)
      e.sum = 'The shares add up to ' + ratio(sum, 2) + '%. They must total 100% (within 0.01 point): change them, or use Normalize.';
    if (e.sum) { var bad = result(e); bad.sum = sum; return bad; }
    var nrt = 0;
    rows.forEach(function (r) { r.contribution = r.share / 100 * r.rate; nrt += r.contribution; });
    rows.forEach(function (r) { r.revenueShare = div(r.contribution, nrt); });
    return result(e, { rows: rows, sum: sum, nrt: nrt, transports: t.transports, ntr: nrt * t.transports });
  }

  // Scale the shares to total exactly 100, only when the learner asks
  function normalizeShares(rows) {
    var sum = rows.reduce(function (a, r) { var s = parse(r.share); return a + (isFinite(s) && s > 0 ? s : 0); }, 0);
    if (!(sum > 0)) return null;
    return rows.map(function (r) {
      var s = parse(r.share);
      return Object.assign({}, r, { share: isFinite(s) && s > 0 ? s / sum * 100 : 0 });
    });
  }

  /* ── 3. Readiness funding (Lesson 2) ─────────────────────────────────── */

  var READINESS_PRESETS = {
    urban: { units: 1, hoursPerDay: 24, days: 365, costPerUH: 174, tuhu: 0.31, nrt: 541.34, other: 0 },
    rural: { units: 1, hoursPerDay: 24, days: 365, costPerUH: 150, tuhu: 0.114, nrt: 462, other: 0 }
  };

  function readiness(input) {
    var e = {}, x = {};
    need(e, x, input, 'units', { label: 'units', integer: true });
    need(e, x, input, 'hoursPerDay', { label: 'hours per day', max: 24, maxLabel: "A day has 24 hours: hours per day can't be more than 24." });
    need(e, x, input, 'days', { label: 'days', max: 366, maxLabel: "Days can't be more than 366 in a year." });
    need(e, x, input, 'costPerUH', { label: 'cost per unit hour' });
    need(e, x, input, 'tuhu', { label: 'TUHU' });
    need(e, x, input, 'nrt', { label: 'NRT' });
    need(e, x, input, 'other', { label: 'other revenue' });
    if (Object.keys(e).length) return result(e);
    var H = x.units * x.hoursPerDay * x.days;
    var T = x.tuhu * H;                                  // expected, may be fractional
    var cost = x.costPerUH * H, transportRevenue = T * x.nrt, total = transportRevenue + x.other;
    return result(e, {
      hours: H, transports: T, annualCost: cost, transportRevenue: transportRevenue,
      otherRevenue: x.other, totalRevenue: total, earnings: total - cost,
      fundingGap: Math.max(0, cost - total), costPerTrip: div(cost, T),
      revenuePerUH: div(total, H)
    });
  }

  /* ── 4. Workload (Lesson 5) ──────────────────────────────────────────── */

  var WORKLOAD = { hours: 12, transports: 4, taskHours: 9 };
  var WORKLOAD_A = { hours: 12, transports: 4, taskHours: 5 };

  function workload(input) {
    var e = {}, x = {};
    need(e, x, input, 'hours', { label: 'deployed unit hours' });
    need(e, x, input, 'transports', { label: 'completed transports', integer: true });
    need(e, x, input, 'taskHours', { label: 'task hours' });
    need(e, x, input, 'reviewLevel', { label: 'the local review level', optional: true, max: 100, maxLabel: "The local review level is a percent: it can't be more than 100." });
    if (!e.hours && !e.taskHours && x.taskHours > x.hours + 1e-9)
      e.taskHours = "Task hours can't be more than deployed hours: workload can't pass 100%. Count overlapping calls on one unit once.";
    if (Object.keys(e).length) return result(e);
    return result(e, {
      hours: x.hours, transports: x.transports, taskHours: x.taskHours,
      tuhu: div(x.transports, x.hours),                // a rate, transports per unit hour
      wuhu: div(x.taskHours, x.hours),                 // a fraction of deployed time
      available: x.hours - x.taskHours,
      // only against a level the learner enters: there is no universal threshold
      reviewLevel: x.reviewLevel,
      review: x.reviewLevel == null || !x.hours ? null : x.taskHours / x.hours * 100 >= x.reviewLevel - 1e-9
    });
  }

  /* ── 5. Shift labor (Lesson 6) ───────────────────────────────────────── */

  var SHIFT = { crew: 2, hours: 12, preMin: 15, postMin: 30, otherHours: 0, wage: 65, transports: 7 };

  function shiftLabor(input) {
    var e = {}, x = {};
    need(e, x, input, 'crew', { label: 'crew members', integer: true });
    need(e, x, input, 'hours', { label: 'deployed unit hours' });
    need(e, x, input, 'preMin', { label: 'paid minutes before the shift' });
    need(e, x, input, 'postMin', { label: 'paid minutes after the shift' });
    need(e, x, input, 'otherHours', { label: 'other paid person-hours' });
    need(e, x, input, 'wage', { label: 'the blended wage' });
    need(e, x, input, 'transports', { label: 'transports', integer: true });
    if (Object.keys(e).length) return result(e);
    var payroll = x.crew * (x.hours + (x.preMin + x.postMin) / 60) + x.otherHours;
    var wages = payroll * x.wage;
    return result(e, {
      payroll: payroll, puhu: div(payroll, x.hours), wages: wages,
      wagesPerUH: div(wages, x.hours), wagesPerTransport: div(wages, x.transports)
    });
  }

  /* ── 6. Break-even and margin (Lesson 7) ─────────────────────────────── */

  // hours H, cost per unit hour C, NRT R, other net revenue S (for the same
  // hours), target margin m in percent, capacity = the highest TUHU the local
  // coverage model allows (blank: none)
  var BREAKEVEN = { hours: 12, cost: 95, nrt: 327, other: 0, margin: 15, capacity: 0.292 };

  function breakEven(input) {
    var e = {}, x = {};
    need(e, x, input, 'hours', { label: 'deployed unit hours' });
    need(e, x, input, 'cost', { label: 'cost per unit hour' });
    need(e, x, input, 'nrt', { label: 'NRT' });
    need(e, x, input, 'other', { label: 'other net revenue' });
    need(e, x, input, 'margin', { label: 'target margin' });
    need(e, x, input, 'capacity', { label: 'capacity TUHU', optional: true });
    if (!e.margin && x.margin >= 100) e.margin = 'Target margin must be at least 0% and less than 100%.';
    if (Object.keys(e).length) return result(e);
    var H = x.hours, C = x.cost, R = x.nrt, S = x.other, m = x.margin / 100;
    var cost = C * H;
    var beTrips = R > 0 ? Math.max(0, (cost - S) / R) : null;
    var tgtTrips = R > 0 ? Math.max(0, (cost / (1 - m) - S) / R) : null;
    var v = {
      hours: H, cost: C, nrt: R, other: S, margin: m, capacity: x.capacity,
      totalCost: cost,
      breakEvenTUHU: beTrips == null ? null : div(beTrips, H),
      breakEvenTrips: beTrips, breakEvenWhole: wholeUp(beTrips),
      targetTUHU: tgtTrips == null ? null : div(tgtTrips, H),
      targetTrips: tgtTrips, targetWhole: wholeUp(tgtTrips),
      // the simple form, with no other revenue: C / R and C / [R × (1 − m)]
      simpleBreakEvenTUHU: div(C, R), simpleTargetTUHU: div(C, R * (1 - m))
    };
    if (x.capacity != null) {
      var capTrips = x.capacity * H, capRevenue = capTrips * R + S;
      v.capacityTrips = capTrips;
      v.capacityRevenue = capRevenue;
      v.capacityEarnings = capRevenue - cost;
      v.capacityMargin = div(capRevenue - cost, capRevenue);
      v.subsidyAtCapacity = Math.max(0, cost - capRevenue);              // to break even
      v.gapToTargetAtCapacity = Math.max(0, cost / (1 - m) - capRevenue); // to reach the target
      v.breakEvenReachable = v.breakEvenTUHU != null && v.breakEvenTUHU <= x.capacity + 1e-12;
      v.targetReachable = v.targetTUHU != null && v.targetTUHU <= x.capacity + 1e-12;
    }
    return result(e, v);
  }

  // Points for the break-even chart: dollars per unit hour against TUHU
  function breakEvenSeries(v, steps) {
    steps = steps || 6;
    var marks = [v.breakEvenTUHU, v.targetTUHU, v.capacity].filter(function (n) { return n != null && isFinite(n); });
    var top = Math.max.apply(null, [0.1].concat(marks)) * 1.25;
    top = Math.ceil(top * 20) / 20;                    // to the next 0.05
    var pts = [], otherPerUH = v.hours > 0 ? v.other / v.hours : 0;
    for (var i = 0; i <= steps; i++) {
      var t = top * i / steps, rev = t * v.nrt + otherPerUH;
      pts.push({ tuhu: t, revenue: rev, cost: v.cost, difference: rev - v.cost });
    }
    return { max: top, points: pts };
  }

  /* ── Sensitivity: the wage proposal (Lesson 9) ───────────────────────── */

  var SENSITIVITY_PRESETS = {
    base:       { wageIncrease: 2, paidHours: 100000, burdenPct: 15, addedTrips: 400, contribution: 250, otSavings: 80000,  penaltiesSaved: 30000, oneTimeCosts: 0, otherCosts: 0 },
    adverse:    { wageIncrease: 2, paidHours: 100000, burdenPct: 15, addedTrips: 200, contribution: 250, otSavings: 40000,  penaltiesSaved: 0,     oneTimeCosts: 0, otherCosts: 0 },
    optimistic: { wageIncrease: 2, paidHours: 100000, burdenPct: 15, addedTrips: 600, contribution: 250, otSavings: 100000, penaltiesSaved: 40000, oneTimeCosts: 0, otherCosts: 0 }
  };

  function sensitivity(input) {
    var e = {}, x = {};
    need(e, x, input, 'wageIncrease', { label: 'the wage increase per hour' });
    need(e, x, input, 'paidHours', { label: 'paid hours per year' });
    need(e, x, input, 'burdenPct', { label: 'the benefit burden' });
    need(e, x, input, 'addedTrips', { label: 'added trips' });
    need(e, x, input, 'contribution', { label: 'incremental contribution per trip' });
    need(e, x, input, 'otSavings', { label: 'avoidable overtime savings' });
    need(e, x, input, 'penaltiesSaved', { label: 'penalties saved' });
    need(e, x, input, 'oneTimeCosts', { label: 'one-time costs' });
    need(e, x, input, 'otherCosts', { label: 'other incremental costs' });
    if (Object.keys(e).length) return result(e);
    // the increase, plus the employer burden on the increase (kept as two terms so $230,000 stays exact)
    var base = x.wageIncrease * x.paidHours, addedWage = base + base * x.burdenPct / 100;
    var trips = x.addedTrips * x.contribution;
    var lines = [
      { label: 'Contribution from added trips', amount: trips },
      { label: 'Avoidable overtime premium', amount: x.otSavings },
      { label: 'Contract penalties avoided', amount: x.penaltiesSaved },
      { label: 'Added wage expense, with burden', amount: -addedWage },
      { label: 'One-time costs', amount: -x.oneTimeCosts },
      { label: 'Other incremental costs', amount: -x.otherCosts }
    ];
    var net = lines.reduce(function (a, l) { return a + l.amount; }, 0);
    return result(e, { addedWage: addedWage, tripContribution: trips, lines: lines, net: net });
  }

  /* ── Lesson examples (fixed numbers the lessons quote) ───────────────── */

  // The simplified P&L in Lesson 4, in thousands of dollars
  function pnl(extraExpense) {
    var gross = 2500, contractual = 1200, uncollectible = 500, other = 100;
    var crew = 520, opex = 280 + (extraExpense || 0), da = 40, interest = 15, taxes = 10;
    var ntr = gross - contractual - uncollectible, total = ntr + other;
    var ebitda = total - crew - opex;
    return {
      gross: gross, contractual: -contractual, uncollectible: -uncollectible, ntr: ntr,
      other: other, total: total, crew: -crew, opex: -opex, ebitda: ebitda,
      margin: div(ebitda, total), da: -da, interest: -interest, taxes: -taxes,
      netIncome: ebitda - da - interest - taxes,
      nrt: div(ntr * 1000, 2000)
    };
  }

  return {
    parse: parse, roundHalfUp: roundHalfUp, money: money, signedMoney: signedMoney,
    ratio: ratio, pct: pct, count: count, div: div, wholeUp: wholeUp, NA: NA,
    waterfall: waterfall, payerMix: payerMix, normalizeShares: normalizeShares,
    readiness: readiness, workload: workload, shiftLabor: shiftLabor,
    breakEven: breakEven, breakEvenSeries: breakEvenSeries,
    sensitivity: sensitivity, pnl: pnl,
    defaults: {
      waterfall: WATERFALL, payers: PAYERS, readiness: READINESS_PRESETS,
      workload: WORKLOAD, workloadA: WORKLOAD_A, shift: SHIFT,
      breakEven: BREAKEVEN, sensitivity: SENSITIVITY_PRESETS
    },
    SHARE_TOLERANCE: SHARE_TOLERANCE
  };
});
