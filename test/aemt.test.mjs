/*
 * AEMT Series — Phase 1 engine (aemt-series.html)
 * ------------------------------------------------
 * Drives the real page in headless Chromium against the real seed content and
 * the real vendored FSRS build. Nothing is stubbed: the point of Phase 1 is
 * that the engine works, so a test that mocks the scheduler tests nothing.
 *
 * What this defends, in the order the spec argues for it:
 *
 *   1. All seven NREMT item types render and score dichotomously (§5.1). If
 *      the PWA only serves four-option multiple choice we are training the
 *      wrong motor pattern, so each renderer is exercised for both a right
 *      and a wrong answer.
 *   2. The block runs its fixed seven-step sequence (§4.2), pretest feedback
 *      is withheld until the callback, and completing a block never marks it
 *      mastered (§9).
 *   3. The three scheduler overrides FSRS does not handle (§8.3) — the
 *      confidently-wrong re-queue, the course-date anchor, and the 45-day
 *      lapse floor on high-stakes items.
 *   4. The mastery model is the deterministic four-part rule in §9, and
 *      completion and mastery are never merged into one number.
 *   5. Due-count outranks new material on the home screen (§4.3), the queue
 *      interleaves only attempted chapters, and state survives a reload.
 *
 * Run:  cd test && npm install && node aemt.test.mjs
 */
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Chapters the manifest says are authored. Series-wide checks follow it, so a
// new chapter is covered the moment it is added to aemt/series.json.
const MANIFEST_CHAPTERS = JSON.parse(fs.readFileSync(path.join(ROOT, "aemt/series.json"), "utf8"))
  .chapters.map((c) => c.n);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json",
  ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };
const site = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split("?")[0]);
  const f = path.join(ROOT, u === "/" ? "index.html" : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404); return res.end("nf");
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" });
  res.end(fs.readFileSync(f));
});
await new Promise((r) => site.listen(8104, "127.0.0.1", r));

let PASS = 0, FAIL = 0; const fails = [];
const check = (n, ok, extra = "") => {
  if (ok) { PASS++; console.log("  PASS  " + n); }
  else { FAIL++; fails.push(n); console.log("  FAIL  " + n + (extra ? "\n        " + extra : "")); }
};

async function launch() {
  const known = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
  const exe = process.env.CHROMIUM_PATH || (fs.existsSync(known) ? known : null);
  try { return await chromium.launch(exe ? { executablePath: exe } : {}); }
  catch { return await chromium.launch(); }
}
const browser = await launch();

async function open(viewport) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 414, height: 900 } });
  const page = await ctx.newPage();
  page._errs = [];
  page.on("pageerror", (e) => page._errs.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error" && !/net::ERR/.test(m.text())) page._errs.push("CONSOLE:" + m.text());
  });
  await page.goto("http://127.0.0.1:8104/aemt-series.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__AEMT_READY || window.__AEMT_ERROR, { timeout: 20000 });
  return page;
}

/* Render one item by id into a scratch host and answer it. `how` is "right"
   or "wrong". Returns what the renderer graded. */
async function answerItem(page, itemId, how) {
  return page.evaluate(([id, how]) => {
    const it = window.AEMT.itemById(id);
    const host = document.createElement("div");
    document.body.appendChild(host);
    const r = window.AEMT.Render[it.type](it);
    host.appendChild(r.el);

    const correctIds = (it.options || []).filter((o) => o.correct).map((o) => o.id);
    const click = (sel) => { const e = host.querySelector(sel); if (e) e.click(); return !!e; };

    if (it.type === "mc" || it.type === "graphical") {
      const want = how === "right" ? correctIds[0]
        : (it.options.find((o) => !o.correct) || {}).id;
      click(`.opt[data-opt="${want}"]`);
    } else if (it.type === "mr") {
      const ids = how === "right" ? correctIds
        : correctIds.slice(0, 1);                      // too few = wrong, dichotomous
      ids.forEach((i) => click(`.opt[data-opt="${i}"]`));
    } else if (it.type === "build_list") {
      // Move rows until the order matches the authored order, then optionally
      // swap the first two to make it wrong.
      const target = it.options.map((o) => o.id);
      for (let pass = 0; pass < 12; pass++) {
        const now = [...host.querySelectorAll(".ord-row")].map((r) => r.getAttribute("data-opt"));
        let done = true;
        for (let i = 0; i < target.length; i++) {
          if (now[i] !== target[i]) {
            const from = now.indexOf(target[i]);
            const rows = host.querySelectorAll(".ord-row");
            for (let k = from; k > i; k--) rows[k] && rows[k].querySelector(".ord-btn").click();
            done = false; break;
          }
        }
        if (done) break;
      }
      if (how === "wrong") {
        const rows = host.querySelectorAll(".ord-row");
        rows[1] && rows[1].querySelector(".ord-btn").click();
      }
    } else if (it.type === "drag_drop") {
      const map = it.answer_map || {};
      const cats = it.categories.map((c) => c.id);
      it.options.forEach((o) => {
        const want = how === "right" ? map[o.id] : cats.find((c) => c !== map[o.id]);
        click(`.dd-pool .dd-chip[data-opt="${o.id}"]`);
        const bin = host.querySelector(`.dd-bin[data-cat="${want}"]`);
        if (bin) bin.click();
      });
    } else if (it.type === "options_box") {
      it.rows.forEach((row, idx) => {
        const want = how === "right" ? row.answer
          : it.columns.map((c) => c.id).find((c) => c !== row.answer);
        click(`.ob-pick[data-row="${row.id}"][data-col="${want}"]`);
      });
    }
    const resp = r.read();
    const graded = r.grade(resp);
    r.showAnswer();
    const painted = host.querySelectorAll(".was-correct,.graded-ok,.graded-no").length;
    host.remove();
    return { graded, painted, type: it.type };
  }, [itemId, how]);
}

/* ── A. Boot, vendored scheduler, seed integrity ───────────────────────── */
{ const p = await open();
  check("A1 the page boots with no error", await p.evaluate(() => !!window.__AEMT_READY),
    await p.evaluate(() => window.__AEMT_ERROR));
  check("A2 the vendored FSRS build loaded", await p.evaluate(() => typeof window.FSRS.fsrs === "function"));
  const s = await p.evaluate(() => ({
    items: window.AEMT.series.items.length,
    v10Items: window.AEMT.series.items.filter((i) => i.chapter <= 4).length,
    blocks: window.AEMT.series.blocks.length,
    types: [...new Set(window.AEMT.series.items.map((i) => i.type))].sort(),
    noRationale: window.AEMT.series.items.filter((i) =>
      (i.options || []).some((o) => !o.rationale)).map((i) => i.id),
    noSource: window.AEMT.series.items.filter((i) => !i.source_ref).map((i) => i.id),
    // Placeholder chapters must still be flagged; authored ones must not be.
    placeholderUnflagged: window.AEMT.series.items
      .filter((i) => (window.AEMT.series.chapter_meta[i.chapter] || {}).seed)
      .filter((i) => i.seed_throwaway !== true).map((i) => i.id),
    authoredFlagged: window.AEMT.series.items
      .filter((i) => !(window.AEMT.series.chapter_meta[i.chapter] || {}).seed)
      .filter((i) => i.seed_throwaway === true).map((i) => i.id),
  }));
  // The Phase 1 seed was explicitly throwaway. All nine chapters are now
  // written, so it has been retired: the file is gone and nothing loads it.
  check("A3 the throwaway seed has been retired",
    !fs.existsSync(path.join(ROOT, "aemt/series-preparatory.json")) &&
    s.placeholderUnflagged.length === 0 && s.authoredFlagged.length === 0,
    String(s.items) + " items loaded"),
  check("A4 every NREMT item type is represented",
    ["build_list", "drag_drop", "graphical", "mc", "mr", "options_box", "scenario"]
      .every((t) => s.types.includes(t)), s.types.join(","));
  // §5.2 rule 4: a distractor you cannot write a rationale for is filler.
  check("A5 every option carries a rationale", s.noRationale.length === 0, s.noRationale.join(","));
  // §5.2 rule 7: cite the source on every item.
  check("A6 every item carries a source_ref", s.noSource.length === 0, s.noSource.join(","));
  check("A7 no chapter is still a placeholder",
    s.placeholderUnflagged.length === 0, s.placeholderUnflagged.join(","));
  check("A8 and no throwaway content survives anywhere",
    s.authoredFlagged.length === 0, s.authoredFlagged.join(","));
  // The claim on the home screen is the honest one for a study supplement.
  const about = await p.textContent(".about");
  check("A9 the page says what it is, and what it is not",
    /study tool, not a course of record/i.test(about) &&
    /does not certify/i.test(about), about.slice(0, 160));
  check("A10 it names the chapters that are written",
    /Written:/.test(about) && /Ch 5/.test(about), about.slice(0, 200));
  // No second reviewer is part of this series, so the page must not imply one
  // is pending — and must not claim a review that never happened either.
  check("A11 and claims no review it has not had",
    !/instructor-reviewed|peer.reviewed|reviewed by/i.test(about), about.slice(0, 200));
  check("A12 and no longer lists any chapter as placeholder",
    !/Placeholder so far/i.test(about), about.slice(0, 200));
  // A chapter that records in its own file what it deliberately left out is
  // only being honest if the learner can read it.
  const notices = await p.locator(".about-n").count();
  check("A13 each authored chapter's notice is shown, not just stored",
    notices >= 3, String(notices));
  check("A9 no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── B. The seven renderers, right and wrong (§5.1) ────────────────────── */
{ const p = await open();
  const cases = [
    ["mc", "itm-1.1.001"], ["mr", "itm-2.1.004"], ["build_list", "itm-3.4.001"],
    ["drag_drop", "itm-3.2.002"], ["options_box", "itm-3.3.004"], ["graphical", "itm-3.6.002"],
  ];
  for (const [type, id] of cases) {
    const right = await answerItem(p, id, "right");
    const wrong = await answerItem(p, id, "wrong");
    check(`B ${type}: a correct answer grades correct`, right.graded === true, JSON.stringify(right));
    check(`B ${type}: a wrong answer grades wrong`, wrong.graded === false, JSON.stringify(wrong));
    check(`B ${type}: showAnswer paints the answer`, right.painted > 0, String(right.painted));
  }
  // mr is dichotomous — a subset of the correct options is still wrong (§5.1).
  const partial = await p.evaluate(() => {
    const it = window.AEMT.itemById("itm-2.1.004");
    const r = window.AEMT.Render.mr(it);
    const correct = it.options.filter((o) => o.correct).map((o) => o.id);
    return r.grade(correct.slice(0, correct.length - 1));
  });
  check("B mr: a partly-right selection earns nothing", partial === false);
  // scenario children are separate items and are not themselves queued
  const sc = await p.evaluate(() => {
    const parent = window.AEMT.itemById("itm-3.INT.000");
    return { kids: parent.children.length,
             kidsExist: parent.children.every((c) => !!window.AEMT.itemById(c)),
             parentInDue: window.AEMT.drillItems(null, 99).some((i) => i.type === "scenario") };
  });
  check("B scenario: its linked items resolve", sc.kids >= 2 && sc.kidsExist, JSON.stringify(sc));
  check("B scenario: the container itself never enters a queue", sc.parentInDue === false);
  check("B no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── C. §8.3 override 1 — confidently wrong ────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const hs = A.itemById("itm-3.5.001");      // high_stakes
    const lo = A.itemById("itm-4.1.001");      // not high_stakes
    // Build a real history forward in time, then branch at one moment so the
    // three outcomes are compared from identical state.
    let prev = null, d = new Date("2026-01-01T12:00:00Z");
    for (let i = 0; i < 5; i++) { prev = A.Sched.review(hs, prev, true, null, d); d = new Date(prev.due); }
    const now = d;
    const stillRight  = A.Sched.review(hs, prev, true,  "sure",   now).due;
    const sureWrong   = A.Sched.review(hs, prev, false, "sure",   now).due;
    const unsureWrong = A.Sched.review(hs, prev, false, "unsure", now).due;
    const lowSureWrong = A.Sched.review(lo, null, false, "sure", now).due;
    return { stillRight, sureWrong, unsureWrong, lowSureWrong,
             tomorrow: A.dayKey(A.addDays(now, 1)), today: A.dayKey(now),
             sureDay: A.dayKey(new Date(sureWrong)),
             unsureDay: A.dayKey(new Date(unsureWrong)),
             lowDay: A.dayKey(new Date(lowSureWrong)) };
  });
  check("C1 a confidently-wrong high-stakes item is forced to tomorrow",
    r.sureDay === r.tomorrow, `${r.sureDay} vs ${r.tomorrow}`);
  check("C2 the same item answered correctly goes much further out",
    new Date(r.stillRight) > new Date(r.sureWrong), `${r.stillRight} vs ${r.sureWrong}`);
  // A hesitant wrong answer is a normal lapse — FSRS relearns it the same day.
  check("C3 a hesitant wrong answer is left to FSRS, not forced to tomorrow",
    r.unsureDay === r.today, `${r.unsureDay} vs today ${r.today}`);
  check("C4 the override does not fire on a low-stakes item",
    r.lowDay === r.today, `${r.lowDay} vs today ${r.today}`);
  check("C5 which is the whole point — the two wrong answers differ only by stakes",
    r.sureDay !== r.lowDay, `${r.sureDay} / ${r.lowDay}`);
  check("C no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── D. §8.3 override 3 — the 45-day lapse floor ───────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    // Identical all-correct histories, differing only in high_stakes.
    function drive(item, n) {
      let prev = null, d = new Date("2026-01-01T12:00:00Z"), gaps = [];
      for (let i = 0; i < n; i++) {
        const rec = A.Sched.review(item, prev, true, null, d);
        gaps.push(Math.round((new Date(rec.due) - d) / 86400000));
        prev = rec; d = new Date(rec.due);
      }
      return { gaps, stability: prev.stability };
    }
    return { high: drive(A.itemById("itm-3.5.001"), 12),
             low:  drive(A.itemById("itm-4.1.001"), 12),
             floor: A.LAPSE_FLOOR_DAYS };
  });
  // If intervals never expand, the scheduler is running but spacing is not —
  // this is the assertion that catches a card being reset to New each review.
  check("D1 intervals actually expand across reviews",
    r.low.gaps[5] > r.low.gaps[3] && r.low.gaps[3] > r.low.gaps[2],
    JSON.stringify(r.low.gaps));
  check("D2 a low-stakes item is allowed well past 45 days",
    Math.max(...r.low.gaps) > r.floor, JSON.stringify(r.low.gaps));
  check("D3 a high-stakes item never is",
    Math.max(...r.high.gaps) <= r.floor, JSON.stringify(r.high.gaps));
  check("D4 and it sits at the floor rather than short of it",
    r.high.gaps.filter((g) => g === r.floor).length >= 3, JSON.stringify(r.high.gaps));
  check("D5 the two only diverge once the floor bites",
    r.high.gaps[2] === r.low.gaps[2], `${r.high.gaps[2]} vs ${r.low.gaps[2]}`);
  check("D no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── E. §8.3 override 2 — the course-date anchor ───────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const item = A.itemById("itm-1.1.001");    // chapter 1, not high stakes
    const now = new Date("2026-09-11T12:00:00Z");
    const noAnchor = A.Sched.review(item, null, true, null, now).due;
    A.state.settings.course_dates = { "1": "2026-09-25" };
    const first = A.Sched.review(item, null, true, null, now);
    // One success recorded; one more is still needed before the course date.
    const second = A.Sched.review(item, first, true, null, new Date(first.due));
    A.state.settings.course_dates = {};
    return { noAnchor, first: first.due, second: second.due,
             course: "2026-09-25",
             firstDay: A.dayKey(new Date(first.due)), secondDay: A.dayKey(new Date(second.due)) };
  });
  check("E1 the first review lands at least a day before the course date",
    new Date(r.first) <= new Date("2026-09-24T23:59:59Z"), r.firstDay);
  check("E2 and the second still lands on or before it",
    new Date(r.second) <= new Date("2026-09-25T23:59:59Z"), r.secondDay);
  check("E3 with no course date set, nothing is compressed",
    new Date(r.noAnchor) >= new Date("2026-09-11T00:00:00Z"), r.noAnchor);
  check("E no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── F. §9 mastery — all four conditions, and completion ≠ mastery ─────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const M = window.AEMT.Mastery;
    const base = { successes: 3, attempts: 3, correct_items: ["a", "b", "c"],
                   correct_intervals: [1, 9, 14], last_attempts: [true, true] };
    const mut = (o) => M.objective(Object.assign({}, base, o));
    return {
      full:            M.objective(base),
      tooFewSuccesses: mut({ successes: 2, correct_intervals: [1, 9] }),
      tooFewItems:     mut({ correct_items: ["a", "b"] }),
      oneInterval:     mut({ correct_intervals: [7, 7, 7] }),
      lastTooSoon:     mut({ correct_intervals: [1, 9, 3] }),
      recentLapse:     mut({ last_attempts: [true, false] }),
      untouched:       M.objective(null),
      startedOnly:     M.objective({ successes: 0, attempts: 1, correct_items: [],
                                     correct_intervals: [], last_attempts: [false] }),
    };
  });
  check("F1 all four conditions met is mastered", r.full === "mastered", r.full);
  check("F2 fewer than 3 successes is not", r.tooFewSuccesses === "practicing", r.tooFewSuccesses);
  check("F3 fewer than 3 distinct items is not", r.tooFewItems === "practicing", r.tooFewItems);
  check("F4 a single spacing interval is not", r.oneInterval === "practicing", r.oneInterval);
  check("F5 a most-recent interval under 7 days is not", r.lastTooSoon === "practicing", r.lastTooSoon);
  check("F6 a lapse in the last two attempts is not", r.recentLapse === "practicing", r.recentLapse);
  check("F7 never attempted reads not_started", r.untouched === "not_started", r.untouched);
  check("F8 attempted but never right reads practicing", r.startedOnly === "practicing", r.startedOnly);

  // Chapter mastery threshold is 90% of its objectives.
  const ch = await p.evaluate(() => {
    const A = window.AEMT;
    const objs = A.series.objectives.filter((o) => o.chapter === 3);
    const win = { successes: 3, attempts: 3, correct_items: ["a", "b", "c"],
                  correct_intervals: [1, 9, 14], last_attempts: [true, true] };
    objs.forEach((o) => { A.state.objectives[o.id] = Object.assign({}, win); });
    const all = A.Mastery.chapter(3);
    A.state.objectives[objs[0].id] = { successes: 0, attempts: 1, correct_items: [],
                                       correct_intervals: [], last_attempts: [false] };
    const partial = A.Mastery.chapter(3);
    objs.forEach((o) => delete A.state.objectives[o.id]);
    return { all, partial, count: objs.length };
  });
  check("F9 a chapter with every objective mastered is mastered", ch.all.mastered === true,
    JSON.stringify(ch.all));
  check("F10 dropping one below 90% un-masters the chapter", ch.partial.mastered === false,
    JSON.stringify(ch.partial));
  await p.context().close(); }

/* ── G. The block sequence (§4.2) and completion ≠ mastery (§9) ────────── */
{ const p = await open();
  check("G1 the home screen offers a block", await p.isVisible("#btn-next-block"));
  // Pin to the block this was written against rather than whichever happens to
  // be first — the running order changes every time a chapter is authored.
  await p.evaluate(() => {
    const A = window.AEMT;
    const i = A.series.blocks.findIndex((b) => b.id === "3.5");
    A.series.blocks.unshift(A.series.blocks.splice(i, 1)[0]);
    A.state.blocks = {};
    A.renderHome();
  });
  await p.click("#btn-next-block");
  await p.waitForSelector("#screen-session .cold");
  check("G2 it opens on the cold open", /blood glucose was 39/i.test(await p.textContent(".cold")));
  check("G3 which ends on a decision point", (await p.locator(".cold-dp").count()) === 1);
  await p.click('#screen-session button.btn:text-is("Start")');
  await p.waitForTimeout(250);

  const pre = await p.textContent("#screen-session");
  check("G4 the pretest tells the learner guessing is fine", /Guessing is fine/i.test(pre));
  check("G5 the pretest item renders before any content",
    (await p.locator("#screen-session .opt").count()) > 0);
  await p.click("#screen-session .opt");
  await p.click('#screen-session button.btn:text-is("Check answer")');
  await p.waitForTimeout(200);
  // The pretest item for block 3.5 is high-stakes, so confidence is asked.
  check("G6 a high-stakes item asks for confidence",
    (await p.locator(".conf").count()) === 1);
  await p.click('.conf button.btn:text-is("Sure")');
  await p.waitForTimeout(200);
  check("G7 pretest feedback is withheld until the callback",
    (await p.locator("#screen-session .fb").count()) === 0);
  check("G8 and it hands off to the content",
    (await p.locator('#screen-session button.btn:text-is("Now the content")').count()) === 1);

  // Walk the rest of the block.
  let guard = 0;
  while (guard++ < 80) {
    if (await p.locator("#screen-home:not(.hidden)").count()) break;
    const check1 = p.locator('#screen-session button.btn:text-is("Check answer")');
    if (await check1.count()) {
      const t = await p.evaluate(() => {
        const h = document.querySelector("#screen-session");
        if (h.querySelector(".ord")) return "ord";
        if (h.querySelector(".dd-bins")) return "dd";
        if (h.querySelector(".ob")) return "ob";
        return "opt";
      });
      // The walker's job is to get through the block; how each renderer takes
      // input is asserted in blocks B and L. Driving the DOM directly keeps it
      // from fighting actionability waits on nodes that re-render mid-answer.
      await p.evaluate((kind) => {
        const h = document.querySelector("#screen-session");
        if (kind === "opt") { const o = h.querySelector(".opt"); if (o) o.click(); }
        else if (kind === "ob") {
          h.querySelectorAll(".ob-row").forEach((row) => {
            const pick = row.querySelector(".ob-pick"); if (pick) pick.click();
          });
        } else if (kind === "dd") {
          for (let i = 0; i < 8; i++) {
            const chip = h.querySelector(".dd-pool .dd-chip"); if (!chip) break;
            chip.click();
            h.querySelector(".dd-bin").click();
          }
        }
      }, t);
      await p.waitForTimeout(80);
      if (await check1.count() && !(await check1.isDisabled())) await check1.click();
      await p.waitForTimeout(150);
      const conf = p.locator('.conf button.btn:text-is("Not sure")');
      if (await conf.count()) { await conf.click(); await p.waitForTimeout(120); }
    }
    let moved = false;
    for (const label of ["Now the content", "Next", "Continue", "Next question", "Finish block", "Back to home"]) {
      const b = p.locator(`#screen-session button.btn:text-is("${label}")`);
      if (await b.count()) { await b.first().click(); moved = true; break; }
    }
    await p.waitForTimeout(180);
    if (!moved && !(await check1.count())) break;
  }

  const after = await p.evaluate(() => {
    const A = window.AEMT;
    return { block: A.state.blocks["3.5"],
             scheduled: Object.keys(A.state.items).length,
             mastered: Object.keys(A.state.objectives)
               .filter((k) => A.Mastery.objective(A.state.objectives[k]) === "mastered").length };
  });
  check("G9 the block is marked completed", !!(after.block && after.block.completed_at),
    JSON.stringify(after.block));
  check("G10 every item answered entered the queue", after.scheduled >= 6, String(after.scheduled));
  // The standard failure mode of every EMS LMS these crews have been through.
  check("G11 completing a block masters nothing", after.mastered === 0, String(after.mastered));
  check("G no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── H. Home ordering, queue scope, persistence (§4.3, §7.3, §10) ──────── */
{ const p = await open();
  // Review outranks new material: the due count is the first thing on screen.
  const order = await p.evaluate(() => {
    const hero = document.querySelector(".due-hero");
    const nb = document.querySelector("#btn-next-block") || document.querySelector(".card");
    return { heroTop: hero.getBoundingClientRect().top, nbTop: nb.getBoundingClientRect().top };
  });
  check("H1 the due count sits above the next block", order.heroTop < order.nbTop,
    JSON.stringify(order));
  check("H2 two progress bars, and they are separate",
    (await p.locator(".bar-fill.completion").count()) === 1 &&
    (await p.locator(".bar-fill.mastery").count()) === 1);

  // The queue only draws from chapters the learner has actually opened.
  const scope = await p.evaluate(() => {
    const A = window.AEMT;
    const before = A.dueItems(new Date()).length;
    const past = new Date(Date.now() - 86400000).toISOString();
    A.series.items.filter((i) => i.type !== "scenario").forEach((i) => {
      A.state.items[i.id] = { due: past, stability: 1, difficulty: 5, reps: 1, lapses: 0,
                              state: "review", last_review: past };
    });
    const noBlocks = A.dueItems(new Date()).length;
    A.state.blocks["3.5"] = { attempted: true, completed_at: null };
    const ch3 = A.dueItems(new Date());
    return { before, noBlocks, ch3Count: ch3.length,
             ch3Only: ch3.every((i) => i.chapter === 3),
             chapters: [...new Set(ch3.map((i) => i.chapter))] };
  });
  check("H3 nothing is due before any block is attempted", scope.noBlocks === 0, String(scope.noBlocks));
  check("H4 attempting a chapter 3 block brings only chapter 3 items due",
    scope.ch3Count > 0 && scope.ch3Only, JSON.stringify(scope.chapters));

  // State survives a reload — local-first is the whole storage story (§7.3).
  await p.evaluate(() => {
    window.AEMT.state.blocks["3.5"] = { attempted: true, completed_at: new Date().toISOString() };
    window.AEMT.state.streak_days = 4;
    return window.AEMT.saveState();
  });
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => window.__AEMT_READY);
  const persisted = await p.evaluate(() => ({
    completed: !!(window.AEMT.state.blocks["3.5"] || {}).completed_at,
    streak: window.AEMT.state.streak_days,
    items: Object.keys(window.AEMT.state.items).length,
  }));
  check("H5 block completion survives a reload", persisted.completed === true);
  check("H6 so does the streak", persisted.streak === 4, String(persisted.streak));
  check("H7 and the scheduled items", persisted.items > 0, String(persisted.items));
  check("H no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── I. Export / import round-trip (§7.3) ──────────────────────────────── */
{ const p = await open();
  const round = await p.evaluate(() => {
    const A = window.AEMT;
    A.state.streak_days = 9;
    A.state.objectives["obj-seed.a"] = { successes: 3, attempts: 3,
      correct_items: ["a", "b", "c"], correct_intervals: [1, 9, 14], last_attempts: [true, true] };
    const payload = { exported_at: new Date().toISOString(), series: A.series.id,
                      series_version: A.series.version, state: A.state };
    const json = JSON.stringify(payload);
    const back = JSON.parse(json).state;
    return { roundTripped: back.streak_days === 9,
             mastery: A.Mastery.objective(back.objectives["obj-seed.a"]),
             hasSchema: back.schema_version === 2, schema: String(back.schema_version),
             hasUser: typeof back.user_id === "string" && back.user_id.length > 0 };
  });
  check("I1 state survives a JSON round trip", round.roundTripped);
  check("I2 the mastery model reads the imported record", round.mastery === "mastered", round.mastery);
  check("I3 the export carries the current schema version", round.hasSchema, round.schema);
  check("I4 and a local user id", round.hasUser);
  check("I5 the export and import controls exist",
    await p.evaluate(() => { document.getElementById("btn-progress").click();
      return !!document.getElementById("btn-export") && !!document.getElementById("btn-import"); }));
  await p.context().close(); }

/* ── J. Accessibility and the offline shell ────────────────────────────── */
{ const p = await open();
  await p.click("#btn-next-block");
  await p.waitForSelector('#screen-session button.btn:text-is("Start")');
  await p.click('#screen-session button.btn:text-is("Start")');
  await p.waitForTimeout(250);
  const a11y = await p.evaluate(() => {
    const small = [...document.querySelectorAll("button")]
      .filter((b) => b.offsetParent !== null)
      .map((b) => ({ t: (b.textContent || "").trim().slice(0, 24), h: Math.round(b.getBoundingClientRect().height) }))
      .filter((b) => b.h < 44);
    return { small, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  check("J1 every visible control clears the 44px target", a11y.small.length === 0,
    JSON.stringify(a11y.small));
  check("J2 nothing scrolls sideways on a phone", a11y.overflow <= 0, String(a11y.overflow));

  // §5.1 build_list and drag_drop must be operable without dragging — WCAG 2.2
  // SC 2.5.7, which the spec's own accessibility constraint pulls in.
  const noDrag = await p.evaluate(() => {
    const A = window.AEMT;
    const bl = A.Render.build_list(A.itemById("itm-3.4.001"));
    const dd = A.Render.drag_drop(A.itemById("itm-3.2.002"));
    document.body.appendChild(bl.el); document.body.appendChild(dd.el);
    const r = { orderButtons: bl.el.querySelectorAll(".ord-btn").length,
                orderLabelled: [...bl.el.querySelectorAll(".ord-btn")].every((b) => b.getAttribute("aria-label")),
                ddTapTargets: dd.el.querySelectorAll(".dd-chip").length,
                usesHtml5Drag: !!(bl.el.querySelector("[draggable]") || dd.el.querySelector("[draggable]")) };
    bl.el.remove(); dd.el.remove();
    return r;
  });
  check("J3 build_list is reorderable by button", noDrag.orderButtons > 0, String(noDrag.orderButtons));
  check("J4 and those buttons are labeled", noDrag.orderLabelled === true);
  check("J5 drag_drop is operable by tapping", noDrag.ddTapTargets > 0, String(noDrag.ddTapTargets));
  check("J6 neither depends on a drag gesture", noDrag.usesHtml5Drag === false);
  await p.context().close(); }

/* ── K. It ships inside the existing PWA, not beside it (§10) ──────────── */
{ const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  // Every source the manifest names has to be precached, or an authored
  // chapter simply does not exist in a bay with no signal.
  for (const asset of ["aemt-series.html", "aemt/series.json", "aemt/ch05-terminology.json",
                       "aemt/fsrs-5.4.2.umd.js", "aemt/fig-abdominal-quadrants.svg",
                       "aemt/fig-portable-medical-order.svg", "aemt/fig-body-cavities.svg",
                       "aemt/fig-upper-airway.svg"]) {
    check(`K precached: ${asset}`, sw.includes(asset), "not in sw.js ASSETS");
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "aemt/series.json"), "utf8"));
  const unprecached = manifest.sources.map((x) => x.file).filter((f) => !sw.includes(f));
  check("K every chapter file in the manifest is precached",
    unprecached.length === 0, unprecached.join(","));
  const missingFile = manifest.sources.map((x) => x.file)
    .filter((f) => !fs.existsSync(path.join(ROOT, f)));
  check("K and every one of them exists", missingFile.length === 0, missingFile.join(","));

  const idx = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  check("K the field guide links to the series", /aemt-series\.html/.test(idx));
  const page = fs.readFileSync(path.join(ROOT, "aemt-series.html"), "utf8");
  check("K no separate manifest — same PWA", !/rel=["']manifest["']/.test(page));
  check("K the scheduler is vendored, not fetched from a CDN",
    /src="aemt\/fsrs-5\.4\.2\.umd\.js"/.test(page) && !/cdn|unpkg|jsdelivr/i.test(page));
  check("K the vendored library keeps its license",
    fs.existsSync(path.join(ROOT, "aemt/fsrs-5.4.2.LICENSE.txt"))); }

/* ── L. A filled bin still accepts the next placement ──────────────────────
   Once a bin holds a chip, that chip covers the bin's center. Before this was
   fixed, a learner aiming at the bin to place their second item hit the chip
   already in it and removed it instead — so the bin could never hold more
   than one, and the item became unanswerable. */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const it = A.itemById("itm-3.2.002");
    const host = document.createElement("div");
    document.body.appendChild(host);
    const rend = A.Render.drag_drop(it);
    host.appendChild(rend.el);
    const steps = [];
    for (let i = 0; i < 4; i++) {
      const chip = host.querySelector(".dd-pool .dd-chip");
      if (!chip) break;
      chip.click();
      // Click the chip already sitting in the bin — the exact miss a thumb
      // makes on a filled bin — then the bin itself.
      const sitting = host.querySelector(".dd-bin .dd-chip");
      if (sitting) sitting.click();
      else host.querySelector(".dd-bin").click();
      steps.push(Object.keys(rend.read()).length);
    }
    const placed = rend.read();
    const dropHints = host.querySelectorAll(".dd-drop").length;
    host.remove();
    return { steps, count: Object.keys(placed).length, dropHints };
  });
  check("L1 each placement sticks, even onto a filled bin",
    JSON.stringify(r.steps) === JSON.stringify([1, 2, 3, 4]), JSON.stringify(r.steps));
  check("L2 all four options end up placed", r.count === 4, String(r.count));

  // And removing still works when nothing is armed.
  const rm = await p.evaluate(() => {
    const A = window.AEMT;
    const it = A.itemById("itm-3.2.002");
    const host = document.createElement("div");
    document.body.appendChild(host);
    const rend = A.Render.drag_drop(it);
    host.appendChild(rend.el);
    host.querySelector(".dd-pool .dd-chip").click();
    host.querySelector(".dd-bin").click();
    const after = Object.keys(rend.read()).length;
    host.querySelector(".dd-bin .dd-chip").click();   // nothing armed now
    const removed = Object.keys(rend.read()).length;
    host.remove();
    return { after, removed };
  });
  check("L3 a placed chip is still removable when nothing is armed",
    rm.after === 1 && rm.removed === 0, JSON.stringify(rm));
  check("L no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ══ v1.1 (Chapters 5–9) ═══════════════════════════════════════════════════
   The three engine additions §2 requires before that batch can ship, plus the
   schema fields in §2.4. Content for Ch 5–9 is blocked on the five decisions
   in §5, so what is tested here is the machinery, seeded. */

/* ── M. §2.4 tier — the volume-control valve ───────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    return { core: A.objectiveTier("obj-7.2.a"),
             context: A.objectiveTier("obj-7.3.a"),
             reference: A.objectiveTier("obj-7.8.a"),
             legacy: (() => { A.series.objectives.push({ id: "obj-test.untiered", chapter: 9 });
               const t = A.objectiveTier("obj-test.untiered"); A.series.objectives.pop(); return t; })(),
             coreQueued: A.isQueued(A.itemById("itm-7.2.001")),
             contextQueued: A.isQueued(A.itemById("itm-7.3.001")),
             refQueued: A.isQueued(A.itemById("itm-7.8.001")) };
  });
  check("M1 tiers read off the objective", r.core === "core" && r.context === "context" &&
    r.reference === "reference", JSON.stringify(r));
  check("M2 an objective authored before v1.1 is treated as core", r.legacy === "core", r.legacy);
  check("M3 a core objective's items are queued", r.coreQueued === true);
  check("M4 a context objective's items are not", r.contextQueued === false);
  check("M5 and neither are a reference objective's", r.refQueued === false);

  // Answering a context item records progress but schedules nothing — that is
  // what stops Ch 7 producing 300 items nobody finishes reviewing.
  const after = await p.evaluate(() => {
    const A = window.AEMT;
    A.state.blocks["7.7"] = { attempted: true, completed_at: null };
    A.recordAnswer(A.itemById("itm-7.3.001"), true, null, new Date());
    A.recordAnswer(A.itemById("itm-7.2.001"), true, null, new Date());
    const ctx = A.state.items["itm-7.3.001"], core = A.state.items["itm-7.2.001"];
    const past = new Date(Date.now() + 40 * 86400000);
    return { ctxQueued: ctx.queued, ctxHasDue: !!ctx.due, coreHasDue: !!core.due,
             ctxRecorded: ctx.last_correct === true,
             dueIds: A.dueItems(past).map((i) => i.id) };
  });
  check("M5 a context item is recorded", after.ctxRecorded === true);
  check("M6 but never given a due date", after.ctxQueued === false && after.ctxHasDue === false,
    JSON.stringify(after));
  check("M7 while a core item is scheduled", after.coreHasDue === true);
  check("M8 and only the core item ever reaches the queue",
    after.dueIds.indexOf("itm-7.2.001") !== -1 && after.dueIds.indexOf("itm-7.3.001") === -1,
    JSON.stringify(after.dueIds));
  check("M no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── N. §2.3 lab gates ─────────────────────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const earned = { successes: 3, attempts: 3, correct_items: ["a", "b", "c"],
                     correct_intervals: [1, 9, 14], last_attempts: [true, true] };
    const gatedBefore = A.Mastery.objective(earned, "obj-6.2.a");
    const ungated = A.Mastery.objective(earned, "obj-6.1.a");
    const gate = A.gateFor("obj-6.2.a");
    return { gatedBefore, ungated, gatedBlocks: gate.gated.map((b) => b.id),
             unverified: gate.unverified.map((b) => b.id) };
  });
  // Knowing the steps is not being able to perform them.
  check("N1 a lab-gated objective stops at practicing however well it is answered",
    r.gatedBefore === "practicing", r.gatedBefore);
  check("N2 an ungated objective with the same record is mastered",
    r.ungated === "mastered", r.ungated);
  check("N3 the gate names the block holding it",
    JSON.stringify(r.unverified) === JSON.stringify(["6.2"]), JSON.stringify(r));

  const signed = await p.evaluate(async () => {
    const A = window.AEMT;
    await A.recordVerification("6.2", { instructor_id: "J. Jones NRP", checklist_version: "v2" });
    const earned = { successes: 3, attempts: 3, correct_items: ["a", "b", "c"],
                     correct_intervals: [1, 9, 14], last_attempts: [true, true] };
    const rec = A.verificationFor("6.2");
    return { status: A.Mastery.objective(earned, "obj-6.2.a"),
             instructor: rec.instructor_id, version: rec.checklist_version,
             checklist: rec.checklist_ref, role: rec.verifier_role, dated: !!rec.verified_at,
             unverified: A.gateFor("obj-6.2.a").unverified.length };
  });
  check("N4 an instructor sign-off releases the gate", signed.status === "mastered", signed.status);
  check("N5 the record carries who signed", signed.instructor === "J. Jones NRP");
  check("N6 which checklist, and its version",
    signed.checklist === "chk-6.2" && signed.version === "v2", JSON.stringify(signed));
  check("N7 the verifier role and a date", signed.role === "credentialed_instructor" && signed.dated);
  check("N8 and the gate is clear", signed.unverified === 0);

  // It has to survive a reload and leave in the export — this is the artifact
  // the program and the state need now NREMT no longer runs the psychomotor exam.
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => window.__AEMT_READY);
  const persisted = await p.evaluate(() => ({
    kept: !!window.AEMT.verificationFor("6.2"),
    inExport: JSON.stringify({ state: window.AEMT.state }).includes("J. Jones NRP"),
  }));
  check("N9 the sign-off survives a reload", persisted.kept === true);
  check("N10 and travels in the export", persisted.inExport === true);

  // What the learner is actually shown at the end of a lab-gated block.
  await p.evaluate(() => {
    const A = window.AEMT;
    A.state.blocks = {}; A.state.verifications = {};
    const i = A.series.blocks.findIndex((b) => b.id === "6.2");
    A.series.blocks.unshift(A.series.blocks.splice(i, 1)[0]);
    A.renderHome();
  });
  await p.click("#btn-next-block");
  await p.waitForSelector('#screen-session button.btn:text-is("Start")');
  await p.click('#screen-session button.btn:text-is("Start")');
  await p.waitForTimeout(200);
  for (let n = 0; n < 80; n++) {
    if (await p.locator("#screen-home:not(.hidden)").count()) break;
    const chk = p.locator('#screen-session button.btn:text-is("Check answer")');
    if (await chk.count()) {
      // Answer whatever renderer is on screen, well enough to enable the check.
      // Correctness does not matter here — only that the block can be driven to
      // its end panel, which is what this test is actually about.
      await p.evaluate(() => {
        const h = document.querySelector("#screen-session");
        h.querySelectorAll(".opt").forEach((o) => o.click());   // mc / mr
        h.querySelectorAll(".ob-row").forEach((r) => {          // options_box
          const b = r.querySelector(".ob-pick");
          if (b) b.click();
        });
        for (let i = 0; i < 8; i++) {                          // drag_drop
          const chip = h.querySelector(".dd-pool .dd-chip");
          const bin = h.querySelector(".dd-bin");
          if (!chip || !bin) break;
          chip.click(); bin.click();
        }
        const region = h.querySelector(".hs-region");           // hotspot
        if (region) region.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      await p.waitForTimeout(60);
      if (!(await chk.isDisabled())) await chk.click();
      await p.waitForTimeout(120);
      const conf = p.locator('.conf button.btn:text-is("Not sure")');
      if (await conf.count()) { await conf.click(); await p.waitForTimeout(100); }
    }
    let moved = false;
    for (const label of ["Got it", "Next", "Now the content", "Continue", "Finish block"]) {
      const b = p.locator(`#screen-session button.btn:text-is("${label}")`);
      if (await b.count()) { await b.first().click(); moved = true; break; }
    }
    await p.waitForTimeout(140);
    if (!moved && !(await chk.count())) break;
  }
  const shown = await p.textContent("#screen-session");
  check("N11 the app never claims the skill is done",
    !/skill complete|competent to perform|certified to perform/i.test(shown), shown.slice(0, 200));
  check("N12 and says plainly what it does claim",
    /know what to do and in what order/i.test(shown), shown.slice(-300));
  check("N13 naming the checklist it is verified against",
    /chk-6\.2/.test(shown), shown.slice(-300));
  check("N no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── O. §2.1 term cards ────────────────────────────────────────────────── */
{ const p = await open();
  const modes = await p.evaluate(() => {
    const A = window.AEMT;
    return { fresh: A.termMode(null), once: A.termMode({ reps: 1 }), twice: A.termMode({ reps: 2 }),
             thrice: A.termMode({ reps: 3 }), four: A.termMode({ reps: 4 }), many: A.termMode({ reps: 9 }) };
  });
  // §5: build and recall only once the learner has seen a card twice.
  check("O1 a new card starts on decompose", modes.fresh === "decompose" && modes.once === "decompose",
    JSON.stringify(modes));
  check("O2 it hardens to build after two exposures",
    modes.twice === "build" && modes.thrice === "build", JSON.stringify(modes));
  check("O3 and to free recall after four", modes.four === "recall" && modes.many === "recall",
    JSON.stringify(modes));

  const fuzzy = await p.evaluate(() => {
    const A = window.AEMT;
    const card = A.termById("trm-hypoglycemia");     // hypoglycemia
    return { exact: A.termMatches(card, "hypoglycemia"),
             caseSpace: A.termMatches(card, "  HypoGlycemia  "),
             synonym: A.termMatches(card, "low blood sugar"),
             oneTypo: A.termMatches(card, "hypoglycemi"),
             twoTypos: A.termMatches(card, "hypoglycemai"),
             oppositePrefix: A.termMatches(card, "hyperglycemia"),
             wrongPrefix: A.termMatches(A.termById("trm-bradycardia"), "tachycardia"),
             shortWord: A.termMatches({ term: "apnea", synonyms: [] }, "apnee"),
             empty: A.termMatches(card, "   ") };
  });
  check("O4 an exact answer matches", fuzzy.exact === true);
  check("O5 case and whitespace are normalized", fuzzy.caseSpace === true);
  check("O6 documented synonyms are accepted", fuzzy.synonym === true);
  check("O7 typos within two edits are forgiven",
    fuzzy.oneTypo === true && fuzzy.twoTypos === true, JSON.stringify(fuzzy));
  // The spec's rule taken literally accepts the opposite term: hyperglycemia
  // is two edits from hypoglycemia, and that pair is dextrose or no dextrose.
  check("O8 a flipped prefix is NOT forgiven, however close",
    fuzzy.oppositePrefix === false, "hyperglycemia matched hypoglycemia");
  check("O9 nor brady- for tachy-", fuzzy.wrongPrefix === false);
  check("O10 words of 8 characters or fewer get no fuzz at all", fuzzy.shortWord === false);
  check("O11 an empty answer is not a match", fuzzy.empty === false);

  // Each mode renders, grades dichotomously, and shows the exact spelling.
  const render = await p.evaluate(() => {
    const A = window.AEMT;
    const card = A.termById("trm-bradycardia");     // brady | card | ia
    const host = document.createElement("div"); document.body.appendChild(host);
    const out = {};

    // decompose: split after "brady" and after "card", then name each part
    const d = A.makeTermRenderer(card, "decompose");
    host.appendChild(d.el);
    out.emptyRead = d.read() === null;
    const gaps = [...host.querySelectorAll(".tc-gap")];
    gaps[4].click();                                   // brady|cardia
    [...host.querySelectorAll(".tc-gap")][8].click();   // brady|card|ia
    const kinds = ["prefix", "root", "suffix"];
    kinds.forEach((k, i) => {
      const b = host.querySelector(`.ob-pick[data-seg="${i}"][data-kind="${k}"]`);
      if (b) b.click();
    });
    out.decomposeRight = d.grade(d.read());
    d.showAnswer();
    out.decomposeShowsMeaning = /slow/.test(host.textContent);
    host.innerHTML = "";

    // build: assemble from the part bank
    const b2 = A.makeTermRenderer(card, "build");
    host.appendChild(b2.el);
    ["brady", "card", "ia"].forEach((t) => {
      const c = host.querySelector(`.dd-chip[data-part="${t}"]`); if (c) c.click();
    });
    out.buildRight = b2.grade(b2.read());
    out.buildWrong = b2.grade(["card", "brady", "ia"]);
    host.innerHTML = "";

    // recall: free text, and the exact spelling shows either way
    const r3 = A.makeTermRenderer(card, "recall");
    host.appendChild(r3.el);
    const inp = host.querySelector(".tc-input");
    inp.value = "bradycardai"; inp.dispatchEvent(new Event("input"));
    out.recallFuzzy = r3.grade(r3.read());
    r3.showAnswer();
    out.recallShowsSpelling = host.textContent.indexOf("bradycardia") !== -1;
    host.remove();
    return out;
  });
  check("O12 decompose refuses an unlabelled split", render.emptyRead === true);
  check("O13 a correct split and labeling grades correct", render.decomposeRight === true);
  check("O14 and the answer shows what each part means", render.decomposeShowsMeaning === true);
  check("O15 build grades a correctly assembled term", render.buildRight === true);
  check("O16 and rejects the right parts in the wrong order", render.buildWrong === false);
  check("O17 recall accepts a near-miss spelling", render.recallFuzzy === true);
  // Spelling matters in a legal record, so it is shown every time (§2.1).
  check("O18 and shows the exact spelling regardless", render.recallShowsSpelling === true);

  // The term bank runs on its own cap so it cannot crowd out reasoning items.
  const cap = await p.evaluate(() => {
    const A = window.AEMT;
    A.state.settings.max_new_terms_per_day = 2;
    A.state.terms = {}; A.state.new_terms_today = { date: null, count: 0 };
    const first = A.dueTerms(new Date()).length;
    // Spend the day's allowance on whichever two the queue actually offered.
    A.dueTerms(new Date()).slice(0, 2).forEach((t) => A.recordTerm(t, true, new Date()));
    const afterTwo = A.dueTerms(new Date()).filter((t) => !A.state.terms[t.id]).length;
    A.state.settings.max_new_terms_per_day = 15;
    return { first, afterTwo, total: A.series.terms.length,
             capSeparateFromItems: A.state.settings.max_new_per_day !== 2 };
  });
  // A term that wraps mid-word reads as two words, which is the opposite of
  // what decompose is teaching.
  const wrapping = await p.evaluate(() => {
    const A = window.AEMT, host = document.getElementById("screen-home");
    return A.series.terms.filter((t) => (t.parts || []).length > 1).map((t) => {
      const d = A.makeTermRenderer(t, "decompose");
      host.appendChild(d.el);
      const word = d.el.querySelector(".tc-word");
      const rows = new Set([...word.querySelectorAll(".tc-l")]
        .map((x) => Math.round(x.getBoundingClientRect().top))).size;
      d.el.remove();
      return { term: t.term, rows };
    });
  });
  check("O19 every term stays on one line",
    wrapping.every((w) => w.rows === 1),
    JSON.stringify(wrapping.filter((w) => w.rows !== 1)));
  check("O20 new terms are capped per day", cap.first === 2, String(cap.first));
  check("O21 and the cap is spent once they are seen", cap.afterTwo === 0, String(cap.afterTwo));
  check("O22 the term cap is separate from the item cap", cap.capSeparateFromItems === true);
  check("O no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── P. §2.2 hotspot and label_drag ────────────────────────────────────── */
{ const p = await open();
  const hs = await p.evaluate(() => {
    const A = window.AEMT;
    const item = A.itemById("itm-7.2.001");
    const host = document.createElement("div"); document.body.appendChild(host);
    const r = A.Render.hotspot(item); host.appendChild(r.el);
    const regions = [...host.querySelectorAll(".hs-region")];
    const pick = (id) => regions.find((x) => x.getAttribute("data-region") === id)
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    pick("pelvic");
    const wrong = r.grade(r.read());
    pick(item.answer_region);
    const right = r.grade(r.read());
    // Keyboard operable, and the labels must not give the answer away.
    const labels = regions.map((x) => x.getAttribute("aria-label"));
    const focusable = regions.every((x) => x.getAttribute("tabindex") === "0");
    const roles = regions.every((x) => x.getAttribute("role") === "button");
    r.showAnswer();
    const painted = host.querySelectorAll(".hs-right").length;
    const license = /Original schematic/.test(host.textContent);
    host.remove();
    return { right, wrong, labels, focusable, roles, painted, license };
  });
  check("P1 hotspot grades the right region correct", hs.right === true);
  check("P2 and any other region wrong", hs.wrong === false);
  check("P3 every region is keyboard focusable", hs.focusable === true);
  check("P4 with a button role", hs.roles === true);
  // "Trachea" as an accessible name would hand the answer to a screen reader.
  check("P5 the accessible names are neutral, not the answers",
    hs.labels.every((l) => /^Region \d+$/.test(l)), JSON.stringify(hs.labels));
  check("P6 showAnswer marks the right region", hs.painted === 1, String(hs.painted));
  // §2.2 — every figure's license is recorded and shown where it is used.
  check("P7 the figure carries its license", hs.license === true);

  const kb = await p.evaluate(() => {
    const A = window.AEMT;
    const host = document.createElement("div"); document.body.appendChild(host);
    const r = A.Render.hotspot(A.itemById("itm-7.2.001")); host.appendChild(r.el);
    const reg = host.querySelector('.hs-region[data-region="thoracic"]');
    reg.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    const viaEnter = r.grade(r.read());
    host.remove();
    return viaEnter;
  });
  check("P8 and is answerable from the keyboard", kb === true);

  const ld = await p.evaluate(() => {
    const A = window.AEMT;
    const item = A.itemById("itm-7.7.001");
    const host = document.createElement("div"); document.body.appendChild(host);
    const r = A.Render.label_drag(item); host.appendChild(r.el);
    const place = (pid, lid) => {
      host.querySelector(`.dd-chip[data-label="${lid}"]`).click();
      host.querySelector(`.ld-pin[data-pointer="${pid}"]`).click();
    };
    const map = item.answer_map;
    Object.keys(map).forEach((pid) => place(pid, map[pid]));
    const right = r.grade(r.read());
    const noDrag = !host.querySelector("[draggable]");
    // One label wrong makes the whole item wrong — dichotomous (§2.2).
    const ids = Object.keys(map);
    const swapped = r.grade(Object.assign({}, (() => {
      const m = {}; ids.forEach((pid) => { m[map[pid]] = pid; });
      const a = map[ids[0]], b = map[ids[1]];
      m[a] = ids[1]; m[b] = ids[0];
      return m;
    })()));
    r.showAnswer();
    const painted = host.querySelectorAll(".ld-pin.was-correct").length;
    host.remove();
    return { right, swapped, noDrag, painted, pointers: item.pointers.length };
  });
  check("P9 label_drag grades a fully correct placement", ld.right === true);
  check("P10 two labels swapped fails the whole item", ld.swapped === false);
  check("P11 it needs no drag gesture", ld.noDrag === true);
  check("P12 showAnswer places every label", ld.painted === ld.pointers, `${ld.painted}/${ld.pointers}`);
  check("P no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── Q. §2.4 evidence_flag, and the enables rule ───────────────────────── */
{ const p = await open();
  await p.evaluate(() => {
    const b = window.AEMT.series.blocks.findIndex((x) => x.id === "6.7");
    window.AEMT.series.blocks.unshift(window.AEMT.series.blocks.splice(b, 1)[0]);
    window.AEMT.state.blocks = {};
    window.AEMT.renderHome();
  });
  await p.click("#btn-next-block");
  await p.waitForSelector('#screen-session button.btn:text-is("Start")');
  await p.click('#screen-session button.btn:text-is("Start")');
  await p.waitForTimeout(250);
  const ev = await p.textContent("#screen-session");
  check("Q1 a declared divergence is shown before the content",
    /Where the book and the evidence differ/i.test(ev), ev.slice(0, 160));
  check("Q2 it gives the textbook position", /The textbook says/i.test(ev));
  check("Q3 alongside the current guidance", /Current guidance/i.test(ev));
  check("Q4 and is honest about what is still uncertain",
    /still uncertain/i.test(ev) && /without definitive evidence/i.test(ev));
  check("Q5 with its source", /Fischer|NAEMSP/.test(ev));

  // §1: A&P is instrumental, never terminal. An objective that cannot name the
  // decision it enables does not ship.
  const enables = await p.evaluate(() => {
    const A = window.AEMT;
    const v11 = A.series.objectives.filter((o) => o.chapter >= 5);
    return { total: v11.length,
             missing: v11.filter((o) => !o.enables || !o.enables.trim()).map((o) => o.id),
             tiers: [...new Set(v11.map((o) => o.tier))].sort() };
  });
  check("Q6 every Chapter 5+ objective names what it enables",
    enables.missing.length === 0, enables.missing.join(","));
  check("Q7 and carries a tier",
    JSON.stringify(enables.tiers) === JSON.stringify(["context", "core", "reference"]),
    JSON.stringify(enables.tiers));
  check("Q no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── S. A Phase 1 learner's saved progress survives the v1.1 upgrade ──────
   v1.1 added the term bank and the verification record. A learner who studied
   on the Phase 1 build has neither key, and the home screen reads both before
   it draws — so without a migration their next session is a blank page. */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    // Exactly the shape Phase 1 wrote: no terms, no verifications, schema 1.
    const v1 = { user_id: "local-old", schema_version: 1,
      items: { "itm-seed.002": { due: new Date().toISOString(), stability: 3, difficulty: 5,
                                 reps: 2, lapses: 0, state: "review",
                                 last_review: new Date().toISOString() } },
      objectives: { "obj-seed.b": { successes: 1, attempts: 1, correct_items: ["itm-seed.002"],
                                    correct_intervals: [0], last_attempts: [true] } },
      blocks: { "3.5": { attempted: true, completed_at: new Date().toISOString() } },
      streak_days: 5, last_active: null, new_today: { date: null, count: 0 },
      settings: { request_retention: 0.9, max_new_per_day: 20, session_cap: 15, course_dates: {} } };
    const m = A.migrateState(JSON.parse(JSON.stringify(v1)));
    return { schema: m.schema_version, terms: !!m.terms, verifications: !!m.verifications,
             termCap: m.settings.max_new_terms_per_day,
             keptItems: Object.keys(m.items).length, keptStreak: m.streak_days,
             keptBlock: !!m.blocks["3.5"].completed_at };
  });
  check("S1 the migration brings the document to schema 2", r.schema === 2, String(r.schema));
  check("S2 it adds the term bank", r.terms === true);
  check("S3 and the verification record", r.verifications === true);
  check("S4 and the term cap the settings never had", r.termCap === 15, String(r.termCap));
  check("S5 without losing scheduled items", r.keptItems === 1, String(r.keptItems));
  check("S6 the streak", r.keptStreak === 5, String(r.keptStreak));
  check("S7 or block completion", r.keptBlock === true);

  // And the whole thing renders rather than throwing on the missing stores.
  const rendered = await p.evaluate(() => {
    const A = window.AEMT;
    const v1 = { user_id: "local-old", schema_version: 1, items: {}, objectives: {},
                 blocks: { "3.5": { attempted: true, completed_at: null } },
                 streak_days: 2, settings: {} };
    A.state = A.migrateState(v1);
    A.renderHome();
    return { terms: A.dueTerms(new Date()).length,
             homeDrew: !!document.querySelector(".due-hero") };
  });
  check("S8 the term queue works on a migrated document", rendered.terms > 0, String(rendered.terms));
  check("S9 and the home screen draws", rendered.homeDrew === true);
  check("S no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── R. Nothing throwaway is left, and every figure is licensed ────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const imgs = A.series.items.filter((i) => i.stimulus && i.stimulus.kind === "image");
    return { terms: A.series.terms.length,
             throwaway: A.series.items.filter((i) => i.seed_throwaway).map((i) => i.id)
               .concat(A.series.blocks.filter((b) => b.seed_throwaway).map((b) => b.id))
               .concat(A.series.terms.filter((t) => t.seed_throwaway).map((t) => t.id)),
             seedChapters: Object.keys(A.series.chapter_meta)
               .filter((n) => A.series.chapter_meta[n].seed),
             figures: imgs.length,
             figuresLicensed: imgs.every((i) => !!i.stimulus.asset_license),
             placeholderLicense: imgs.filter((i) => /PLACEHOLDER/i.test(i.stimulus.asset_license))
               .map((i) => i.id) };
  });
  check("R1 the term bank is real content", r.terms >= 5, String(r.terms));
  check("R2 no throwaway content is loaded anywhere",
    r.throwaway.length === 0, r.throwaway.join(","));
  check("R3 and no chapter is marked seed", r.seedChapters.length === 0, r.seedChapters.join(","));
  // §2.2 — do not let licensing get decided informally at build time.
  check("R4 every figure records an asset_license", r.figuresLicensed === true);
  check("R5 and none of them is still a placeholder license",
    r.placeholderLicense.length === 0 && r.figures >= 3,
    r.placeholderLicense.join(",") + " of " + String(r.figures));
  check("R no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ══ CHAPTER 5 — MEDICAL TERMINOLOGY ══════════════════════════════════════
   The first authored chapter. Structural conformance to §4.2 and §5.2 is
   enforced when the file is built; what is checked here is that the chapter
   loads, replaces its placeholder, and that the safety content is right. */

/* ── T. The chapter loads and supersedes its seed ──────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch5 = (x) => x.chapter === 5;
    return { blocks: A.series.blocks.filter(ch5).length,
             items: A.series.items.filter(ch5).length,
             objectives: A.series.objectives.filter(ch5).length,
             terms: A.series.terms.length,
             seedLeft: A.series.blocks.filter((b) => ch5(b) && b.seed_throwaway).length +
                       A.series.items.filter((i) => ch5(i) && i.seed_throwaway).length +
                       A.series.terms.filter((t) => t.seed_throwaway).length,
             strandedSeed: A.series.items.filter((i) => i.seed_throwaway)
               .filter((i) => (A.series.chapter_meta[i.chapter] || {}).seed !== true)
               .map((i) => i.id),
             meta: A.series.chapter_meta[5] };
  });
  check("T1 seven blocks, as the framework specifies", r.blocks === 7, String(r.blocks));
  check("T2 fifty-nine items", r.items === 59, String(r.items));
  check("T3 and the term bank", r.terms > 200, String(r.terms));
  // An authored chapter replaces its placeholder rather than sitting beside it.
  check("T4 no seed content survives in an authored chapter", r.seedLeft === 0, String(r.seedLeft));
  check("T5 and dropping it strands no seed content elsewhere",
    r.strandedSeed.length === 0, r.strandedSeed.join(","));
  check("T6 the chapter is not marked seed", r.meta.seed === false);
  check("T7 it declares its review status honestly",
    r.meta.review_status === "released", r.meta.review_status);
  check("T8 and names its sources", (r.meta.sources || []).length >= 3,
    JSON.stringify(r.meta.sources));

  // v1.1 §1 — an objective that cannot name what it enables does not ship.
  const objs = await p.evaluate(() => window.AEMT.series.objectives.filter((o) => o.chapter === 5)
    .map((o) => ({ id: o.id, enables: o.enables, tier: o.tier })));
  check("T9 every objective names what it enables",
    objs.every((o) => o.enables && o.enables.length > 20), JSON.stringify(objs.filter((o) => !o.enables)));
  check("T10 and carries a tier", objs.every((o) => o.tier === "core"));

  // v1.0 §11.2 — nothing may trace to the textbook.
  const src = await p.evaluate(() => {
    const A = window.AEMT;
    const refs = A.series.items.filter((i) => i.chapter === 5).map((i) => i.source_ref)
      .concat(A.series.terms.map((t) => t.source_ref));
    return { missing: refs.filter((r) => !r).length,
             textbook: refs.filter((r) => /jones|bartlett|emergency care and transportation/i.test(r || "")).length,
             distinct: [...new Set(refs)].length };
  });
  check("T11 every item and term cites a source", src.missing === 0, String(src.missing));
  check("T12 none of them is the textbook", src.textbook === 0, String(src.textbook));
  check("T no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── U. The safety block. These answers are the point of Chapter 5.6. ──── */
{ const p = await open();
  const facts = await p.evaluate(() => {
    const A = window.AEMT;
    const byId = {}; A.series.items.forEach((i) => { byId[i.id] = i; });
    const correctOf = (id) => (byId[id].options || []).filter((o) => o.correct).map((o) => o.text);
    const rowsOf = (id) => (byId[id].rows || []).map((r) => r.label + "=" + r.answer);
    return { u: correctOf("itm-5.6.001")[0],
             tjc: correctOf("itm-5.6.002"),
             zeros: rowsOf("itm-5.6.003"),
             ms: correctOf("itm-5.6.004")[0],
             errorProne: correctOf("itm-5.6.008") };
  });
  // U for unit is read as a zero or a four — the failure mode is a tenfold dose.
  check("U1 U is prohibited because it is misread as a digit",
    /misread as a zero or a four/i.test(facts.u), facts.u);
  check("U2 the Do Not Use answers are U, IU and MS",
    facts.tjc.length === 3 && facts.tjc.join("|").includes("U for unit") &&
    facts.tjc.join("|").includes("IU") && facts.tjc.join("|").includes("MS"),
    JSON.stringify(facts.tjc));
  // Leading zero required, trailing zero prohibited. Both fail by ten.
  check("U3 a leading zero is required and a bare decimal is not acceptable",
    facts.zeros.includes("0.5 mg=ok") && facts.zeros.includes(".5 mg=no"),
    JSON.stringify(facts.zeros));
  check("U4 a trailing zero is not acceptable and a bare integer is",
    facts.zeros.includes("5 mg=ok") && facts.zeros.includes("5.0 mg=no"),
    JSON.stringify(facts.zeros));
  check("U5 MS is prohibited because it names two different drugs",
    /morphine sulfate or magnesium sulfate/i.test(facts.ms), facts.ms);
  check("U6 the error-prone symbols are @, cc and microgram",
    facts.errorProne.length === 3 && facts.errorProne.join("|").includes("@") &&
    facts.errorProne.join("|").includes("cc") && facts.errorProne.join("|").includes("µg"),
    JSON.stringify(facts.errorProne));
  check("U no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── V. The term bank as built, in all three modes ─────────────────────── */
{ const p = await open();
  const bank = await p.evaluate(() => {
    const A = window.AEMT;
    const parts = A.series.terms.filter((t) => t.card_kind === "part");
    const whole = A.series.terms.filter((t) => t.card_kind === "term");
    // build and decompose both require the parts to spell the term.
    const broken = whole.filter((t) => (t.parts || []).length &&
      t.parts.map((x) => x.text).join("") !== t.term).map((t) => t.term);
    return { parts: parts.length, whole: whole.length, broken,
             partModeIsRecall: A.termMode({ reps: 0 }, parts[0]),
             wholeModeStarts: A.termMode({ reps: 0 }, whole.find((t) => (t.parts || []).length > 1)),
             kinds: [...new Set(parts.map((x) => x.part_kind))].sort() };
  });
  check("V1 the bank is mostly word parts, as the framework asks",
    bank.parts > 120, String(bank.parts));
  check("V2 with whole terms alongside them", bank.whole > 40, String(bank.whole));
  check("V3 every whole term spells out from its parts",
    bank.broken.length === 0, bank.broken.join(","));
  check("V4 a one-morpheme card goes straight to production",
    bank.partModeIsRecall === "recall", bank.partModeIsRecall);
  check("V5 while a whole term starts by being taken apart",
    bank.wholeModeStarts === "decompose", bank.wholeModeStarts);
  check("V6 all four kinds of part are represented",
    JSON.stringify(bank.kinds) === JSON.stringify(["prefix", "root", "suffix", "vowel"]),
    JSON.stringify(bank.kinds));

  // The guard that matters, now against the real bank where both terms exist.
  const guard = await p.evaluate(() => {
    const A = window.AEMT;
    const hypo = A.termById("trm-hypoglycemia");
    const brady = A.termById("trm-bradycardia");
    return { exact: A.termMatches(hypo, "hypoglycemia"),
             typo: A.termMatches(hypo, "hypoglycemi"),
             synonym: A.termMatches(hypo, "low blood sugar"),
             opposite: A.termMatches(hypo, "hyperglycemia"),
             oppositeBack: A.termMatches(A.termById("trm-hyperglycemia"), "hypoglycemia"),
             bradyTachy: A.termMatches(brady, "tachycardia"),
             apnea: A.termMatches(A.termById("trm-apnea"), "dyspnea") };
  });
  check("V7 an exact answer matches", guard.exact === true);
  check("V8 a tail typo is forgiven", guard.typo === true);
  check("V9 a documented synonym is accepted", guard.synonym === true);
  // Two edits apart, and the difference is whether you give dextrose.
  check("V10 hyperglycemia is never accepted for hypoglycemia", guard.opposite === false);
  check("V11 nor the other way round", guard.oppositeBack === false);
  check("V12 nor tachycardia for bradycardia", guard.bradyTachy === false);
  check("V13 nor dyspnea for apnea", guard.apnea === false);

  // Each mode renders and grades against a real card.
  const modes = await p.evaluate(() => {
    const A = window.AEMT;
    const card = A.termById("trm-bradycardia");   // brady | card | ia
    const host = document.createElement("div"); document.body.appendChild(host);
    const out = {};
    const b = A.makeTermRenderer(card, "build");
    host.appendChild(b.el);
    ["brady", "card", "ia"].forEach((t) => {
      const c = host.querySelector(`.dd-chip[data-part="${t}"]`); if (c) c.click();
    });
    out.build = b.grade(b.read());
    host.innerHTML = "";
    const r = A.makeTermRenderer(card, "recall");
    host.appendChild(r.el);
    const inp = host.querySelector(".tc-input");
    inp.value = "bradycardia"; inp.dispatchEvent(new Event("input"));
    out.recall = r.grade(r.read());
    r.showAnswer();
    out.spelling = host.textContent.indexOf("bradycardia") !== -1;
    host.remove();
    return out;
  });
  check("V14 build assembles a real card", modes.build === true);
  check("V15 recall grades a real card", modes.recall === true);
  check("V16 and shows the exact spelling", modes.spelling === true);
  check("V no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── W. The quadrants hotspot, on an original figure ───────────────────── */
{ const p = await open();
  const hs = await p.evaluate(() => {
    const A = window.AEMT;
    const item = A.itemById("itm-5.5.002");
    const host = document.createElement("div"); document.body.appendChild(host);
    const r = A.Render.hotspot(item); host.appendChild(r.el);
    const pick = (id) => host.querySelector(`.hs-region[data-region="${id}"]`)
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    pick("luq"); const wrong = r.grade(r.read());
    pick("rlq"); const right = r.grade(r.read());
    const license = host.querySelector(".fig-lic");
    const names = [...host.querySelectorAll(".hs-region")].map((x) => x.getAttribute("aria-label"));
    host.remove();
    return { right, wrong, answer: item.answer_region, names,
             license: license ? license.textContent : null,
             regions: item.regions.length };
  });
  check("W1 the appendix is in the right lower quadrant", hs.answer === "rlq", hs.answer);
  check("W2 tapping it grades correct", hs.right === true);
  check("W3 another quadrant does not", hs.wrong === false);
  check("W4 all four quadrants are targets", hs.regions === 4, String(hs.regions));
  check("W5 the region names do not give the answer away",
    hs.names.every((n) => /^Region \d+$/.test(n)), JSON.stringify(hs.names));
  // §2.2 — original work, and the license recorded where the figure is used.
  check("W6 the figure declares its license", !!hs.license, String(hs.license));
  check("W7 and it is original rather than third-party",
    /Original schematic/i.test(hs.license || ""), hs.license);
  check("W no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── X. Chapter 1, EMS Systems ─────────────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch1 = (x) => x.chapter === 1;
    return { blocks: A.series.blocks.filter(ch1).length,
             items: A.series.items.filter(ch1).length,
             objectives: A.series.objectives.filter(ch1).length,
             seedLeft: A.series.blocks.filter((b) => ch1(b) && b.seed_throwaway).length +
                       A.series.items.filter((i) => ch1(i) && i.seed_throwaway).length,
             strandedSeed: A.series.items.filter((i) => i.seed_throwaway)
               .filter((i) => (A.series.chapter_meta[i.chapter] || {}).seed !== true)
               .map((i) => i.id),
             meta: A.series.chapter_meta[1],
             tiers: [...new Set(A.series.objectives.filter(ch1).map((o) => o.tier))].sort(),
             noEnables: A.series.objectives.filter(ch1).filter((o) => !o.enables).map((o) => o.id) };
  });
  check("X1 seven teaching blocks and an integration block",
    r.blocks === 8, String(r.blocks));
  check("X2 sixty-eight items", r.items === 68, String(r.items));
  check("X3 no seed content survives in an authored chapter", r.seedLeft === 0, String(r.seedLeft));
  check("X4 and dropping it strands no seed content elsewhere",
    r.strandedSeed.length === 0, r.strandedSeed.join(","));
  check("X5 the chapter is not marked seed", r.meta.seed === false);
  check("X6 it declares its review status honestly",
    r.meta.review_status === "released", r.meta.review_status);
  check("X7 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("X8 and the tiers are set", r.tiers.join(",") === "context,core", r.tiers.join(","));

  // v1.0 §11.2 — nothing traces to the textbook, and Kansas/AMR specifics are
  // deliberately absent: the base module has to stay portable.
  const src = await p.evaluate(() => {
    const A = window.AEMT;
    const refs = A.series.items.filter((i) => i.chapter === 1).map((i) => i.source_ref);
    const text = A.series.blocks.filter((b) => b.chapter === 1)
      .map((b) => b.callback_md + b.screens.map((x) => x.body_md).join(" ")).join(" ");
    return { missing: refs.filter((x) => !x).length,
             textbook: refs.filter((x) => /jones|bartlett|emergency care and transportation/i.test(x || "")).length,
             localClaim: /Kansas AEMT scope is|KC standing order (?:is|says)/i.test(text) };
  });
  check("X9 every item cites a source", src.missing === 0, String(src.missing));
  check("X10 none of them is the textbook", src.textbook === 0, String(src.textbook));
  check("X11 no unsourced Kansas or AMR KC specifics are asserted", src.localClaim === false);

  // 1.2 is the block the chapter is built around: scope is a legal ceiling
  // nobody on scene can move. Wrong answers here are the ones that end licenses.
  const scope = await p.evaluate(() => {
    const A = window.AEMT;
    const pick = (id) => { const it = A.itemById(id);
      return { hs: it.high_stakes, correct: (it.options || []).filter((o) => o.correct).map((o) => o.text) }; };
    return { partner: pick("itm-1.1.005"), narrower: pick("itm-1.2.003"), order: pick("itm-1.4.004") };
  });
  check("X12 a paramedic cannot widen your scope",
    /Decline/i.test(scope.partner.correct[0]) && scope.partner.hs === true,
    JSON.stringify(scope.partner));
  check("X13 protocol narrower than scope governs",
    /^No/.test(scope.narrower.correct[0]) && scope.narrower.hs === true,
    JSON.stringify(scope.narrower));
  check("X14 and neither can a physician on the radio",
    scope.order.correct.length === 1 && scope.order.hs === true, JSON.stringify(scope.order));

  // §4.2 — every block opens on a decision point and closes by answering it.
  const shape = await p.evaluate(() => window.AEMT.series.blocks.filter((b) => b.chapter === 1)
    .map((b) => ({ id: b.id, dp: !!(b.cold_open || {}).decision_point, cb: !!b.callback_md,
                   quiz: (b.quiz || []).length })));
  check("X15 every block opens on a decision point", shape.every((b) => b.dp),
    JSON.stringify(shape.filter((b) => !b.dp)));
  check("X16 and closes by answering it", shape.every((b) => b.cb));
  check("X17 every teaching block quizzes five to seven items",
    shape.filter((b) => !/INT/.test(b.id)).every((b) => b.quiz >= 5 && b.quiz <= 7),
    JSON.stringify(shape.map((b) => b.id + ":" + b.quiz)));
  check("X no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── Y. Chapter 2, Workforce Safety and Wellness ───────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch2 = (x) => x.chapter === 2;
    return { blocks: A.series.blocks.filter(ch2).length,
             items: A.series.items.filter(ch2).length,
             objectives: A.series.objectives.filter(ch2).length,
             seedLeft: A.series.blocks.filter((b) => ch2(b) && b.seed_throwaway).length +
                       A.series.items.filter((i) => ch2(i) && i.seed_throwaway).length,
             meta: A.series.chapter_meta[2],
             noEnables: A.series.objectives.filter(ch2).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch2).filter((i) => !i.source_ref).map((i) => i.id) };
  });
  check("Y1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("Y2 seventy-two items", r.items === 72, String(r.items));
  check("Y3 no seed content survives in an authored chapter", r.seedLeft === 0, String(r.seedLeft));
  check("Y4 the chapter is not marked seed", r.meta.seed === false);
  check("Y5 it declares its review status honestly",
    r.meta.review_status === "released", r.meta.review_status);
  check("Y6 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("Y7 every item cites a source", r.noSource.length === 0, r.noSource.join(","));

  // The point of this chapter is that two widely taught practices do not hold
  // up. If a rewrite ever softens these, the learner is being told the
  // comfortable thing rather than the supported one.
  const ev = await p.evaluate(() => {
    const A = window.AEMT;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const block = (id) => { const b = A.series.blocks.find((x) => x.id === id);
      return b.callback_md + " " + b.screens.map((s) => s.body_md).join(" "); };
    return { debrief: right("itm-2.8.001"), mandatory: right("itm-2.8.002"),
             treat: right("itm-2.8.006"), stages: right("itm-2.5.008"),
             presence: right("itm-2.5.006"),
             b28: block("2.8"), b25: block("2.5"), b27: block("2.7") };
  });
  check("Y8 single-session debriefing is reported as not preventing PTSD",
    /no prevention of PTSD/i.test(ev.debrief[0]), JSON.stringify(ev.debrief));
  check("Y9 and mandatory attendance is not the supported position",
    /do not compel|not compel/i.test(ev.mandatory[0]), JSON.stringify(ev.mandatory));
  check("Y10 the block states the limit of that evidence honestly",
    /individual debriefing/i.test(ev.b28) && /studied less/i.test(ev.b28));
  check("Y11 and names what is supported instead",
    /trauma-focused/i.test(ev.treat[0]) && /watchful waiting/i.test(ev.b28),
    JSON.stringify(ev.treat));
  check("Y12 the five stages are flagged as taught but unsupported",
    /not supported as a sequence/i.test(ev.stages[0]), JSON.stringify(ev.stages));
  check("Y13 while family presence is reported as supported",
    /fewer PTSD-related symptoms/i.test(ev.presence[0]), JSON.stringify(ev.presence));
  // A guideline quoted without its evidence grade is the failure mode 1.6 warns about.
  check("Y14 the fatigue guideline is quoted with its evidence grade",
    /conditional/i.test(ev.b27) && /low to very low/i.test(ev.b27));

  // The exposure clock and the scope of the roadway risk are the two facts in
  // this chapter that change what someone does in the next ten minutes.
  const facts = await p.evaluate(() => {
    const A = window.AEMT;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    return { report: right("itm-2.2.002"), first: right("itm-2.2.001"),
             fatal: right("itm-2.3.001"), stick: A.itemById("itm-2.2.001").high_stakes,
             confined: A.itemById("itm-2.3.005").high_stakes };
  });
  check("Y15 the prophylaxis window is stated, not implied",
    /72 hours/.test(facts.report[0]), JSON.stringify(facts.report));
  check("Y16 washing comes before anything else after a needlestick",
    /soap and running water/i.test(facts.first[0]), JSON.stringify(facts.first));
  check("Y17 transportation events are named as the leading cause of death",
    /Transportation/i.test(facts.fatal[0]), JSON.stringify(facts.fatal));
  check("Y18 and both are marked high stakes", facts.stick === true && facts.confined === true);

  const shape = await p.evaluate(() => window.AEMT.series.blocks.filter((b) => b.chapter === 2)
    .map((b) => ({ id: b.id, dp: !!(b.cold_open || {}).decision_point, cb: !!b.callback_md,
                   quiz: (b.quiz || []).length, screens: b.screens.length })));
  check("Y19 every block opens on a decision point and answers it",
    shape.every((b) => b.dp && b.cb), JSON.stringify(shape.filter((b) => !b.dp || !b.cb)));
  check("Y20 every teaching block runs three to five screens and quizzes five to seven items",
    shape.filter((b) => !/INT/.test(b.id))
      .every((b) => b.screens >= 3 && b.screens <= 5 && b.quiz >= 5 && b.quiz <= 7),
    JSON.stringify(shape.map((b) => b.id + ":" + b.screens + "/" + b.quiz)));
  check("Y no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── Z. Chapter 3, Medical, Legal and Ethical Issues ───────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch3 = (x) => x.chapter === 3;
    return { blocks: A.series.blocks.filter(ch3).length,
             items: A.series.items.filter(ch3).length,
             objectives: A.series.objectives.filter(ch3).length,
             seedLeft: A.series.blocks.filter((b) => ch3(b) && b.seed_throwaway).length +
                       A.series.items.filter((i) => ch3(i) && i.seed_throwaway).length,
             meta: A.series.chapter_meta[3],
             noEnables: A.series.objectives.filter(ch3).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch3).filter((i) => !i.source_ref).map((i) => i.id) };
  });
  check("Z1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("Z2 seventy-four items", r.items === 74, String(r.items));
  check("Z3 no seed content survives in an authored chapter", r.seedLeft === 0, String(r.seedLeft));
  check("Z4 the chapter is not marked seed", r.meta.seed === false);
  check("Z5 it declares its review status honestly",
    r.meta.review_status === "released", r.meta.review_status);
  check("Z6 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("Z7 every item cites a source", r.noSource.length === 0, r.noSource.join(","));

  // The four answers in this chapter that decide whether someone lives, gets
  // resuscitated against their wishes, or is left at home with a condition
  // nobody named. If a rewrite softens any of these, it is a defect.
  const law = await p.evaluate(() => {
    const A = window.AEMT;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const hs = (id) => A.itemById(id).high_stakes;
    return { blank: right("itm-3.6.002"), blankHs: hs("itm-3.6.002"),
             dnr: right("itm-3.6.003"), dnrHs: hs("itm-3.6.003"),
             unverified: right("itm-3.6.007"),
             capacity: right("itm-3.3.003"), capacityHs: hs("itm-3.3.003"),
             refusal: right("itm-3.5.001"), refusalHs: hs("itm-3.5.001"),
             abilities: (A.itemById("itm-3.3.002").options || [])
               .filter((o) => o.correct).length,
             agree: (A.itemById("itm-3.3.002").options || [])
               .filter((o) => /agree/i.test(o.text)).map((o) => o.correct) };
  });
  check("Z8 an unmarked section on a portable order means full treatment",
    /Full treatment/i.test(law.blank[0]) && law.blankHs === true, JSON.stringify(law.blank));
  check("Z9 a DNR is not do-not-treat",
    /not all care/i.test(law.dnr[0]) && law.dnrHs === true, JSON.stringify(law.dnr));
  check("Z10 an unverifiable order defaults to resuscitating",
    /Begin resuscitation/i.test(law.unverified[0]), JSON.stringify(law.unverified));
  check("Z11 capacity is about the process, not the wisdom of the decision",
    /not the wisdom/i.test(law.capacity[0]) && law.capacityHs === true, JSON.stringify(law.capacity));
  check("Z12 capacity is exactly four abilities", law.abilities === 4, String(law.abilities));
  check("Z13 and agreeing with the clinician is not one of them",
    law.agree.length === 1 && law.agree[0] === false, JSON.stringify(law.agree));
  check("Z14 a refusal needs capacity and informed risks, not a signature",
    /capacity/i.test(law.refusal[0]) && /informed of the risks/i.test(law.refusal[0]) &&
    law.refusalHs === true, JSON.stringify(law.refusal));

  // State law is what this module must not assert. The chapter has to say so.
  const local = await p.evaluate(() => {
    const A = window.AEMT;
    const text = A.series.blocks.filter((b) => b.chapter === 3)
      .map((b) => b.callback_md + " " + b.screens.map((s) => s.body_md).join(" ")).join(" ");
    return { saysStateLaw: /state law/i.test(text),
             namesKansas: /\bKansas\b/i.test(text),
             notice: (A.series.chapter_meta[3] || {}).notice || "" };
  });
  check("Z15 the chapter says plainly that the local rules are state law", local.saysStateLaw);
  check("Z16 and asserts no Kansas specifics of its own", local.namesKansas === false);
  check("Z17 the chapter notice names what was left to the overlay",
    /local overlay/i.test(local.notice), local.notice.slice(0, 120));

  // The figure is original work, and the license travels with it.
  const fig = await p.evaluate(() => window.AEMT.itemById("itm-3.6.002").stimulus);
  check("Z18 the portable-order figure is an original schematic",
    /Original schematic/i.test(fig.asset_license), String(fig.asset_license));
  check("Z19 and is not presented as a reproduction of a real form",
    /Not a reproduction/i.test(fig.asset_license), String(fig.asset_license));
  check("Z20 it carries alt text describing what is marked",
    /unmarked/i.test(fig.alt), String(fig.alt).slice(0, 80));

  const shape = await p.evaluate(() => window.AEMT.series.blocks.filter((b) => b.chapter === 3)
    .map((b) => ({ id: b.id, dp: !!(b.cold_open || {}).decision_point, cb: !!b.callback_md,
                   quiz: (b.quiz || []).length, screens: b.screens.length })));
  check("Z21 every block opens on a decision point and answers it",
    shape.every((b) => b.dp && b.cb), JSON.stringify(shape.filter((b) => !b.dp || !b.cb)));
  check("Z22 every teaching block runs three to five screens and quizzes five to seven items",
    shape.filter((b) => !/INT/.test(b.id))
      .every((b) => b.screens >= 3 && b.screens <= 5 && b.quiz >= 5 && b.quiz <= 7),
    JSON.stringify(shape.map((b) => b.id + ":" + b.screens + "/" + b.quiz)));
  check("Z no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AA. Chapter 4, Communications and Documentation ───────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch4 = (x) => x.chapter === 4;
    return { blocks: A.series.blocks.filter(ch4).length,
             items: A.series.items.filter(ch4).length,
             objectives: A.series.objectives.filter(ch4).length,
             seedLeft: A.series.blocks.filter((b) => ch4(b) && b.seed_throwaway).length +
                       A.series.items.filter((i) => ch4(i) && i.seed_throwaway).length,
             meta: A.series.chapter_meta[4],
             noEnables: A.series.objectives.filter(ch4).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch4).filter((i) => !i.source_ref).map((i) => i.id) };
  });
  check("AA1 nine teaching blocks and an integration block", r.blocks === 10, String(r.blocks));
  check("AA2 eighty-one items", r.items === 81, String(r.items));
  check("AA3 no seed content survives in an authored chapter", r.seedLeft === 0, String(r.seedLeft));
  check("AA4 the chapter is not marked seed", r.meta.seed === false);
  check("AA5 it declares its review status honestly",
    r.meta.review_status === "released", r.meta.review_status);
  check("AA6 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AA7 every item cites a source", r.noSource.length === 0, r.noSource.join(","));

  // 4.5 was written without a decision on which named handover format this
  // service uses. It must teach the structure and claim no more than the
  // evidence supports, and it must not quietly adopt one.
  const hand = await p.evaluate(() => {
    const A = window.AEMT;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const b = A.series.blocks.find((x) => x.id === "4.5");
    const text = b.callback_md + " " + b.screens.map((s) => s.body_md).join(" ");
    return { claim: right("itm-4.5.001"), text,
             notice: (A.series.chapter_meta[4] || {}).notice || "",
             namesTool: /\bSBAR\b|\bIMIST\b|\bAMBO\b|\bMIST\b/.test(text) };
  });
  check("AA8 the handover claim is structure, not a named tool",
    /Structure reduces information loss/i.test(hand.claim[0]) &&
    /weak/i.test(hand.claim[0]), JSON.stringify(hand.claim));
  check("AA9 the block does not adopt a named format of its own", hand.namesTool === false);
  check("AA10 and says the choice is a local one",
    /local layer|local overlay/i.test(hand.text), hand.text.slice(-200));
  check("AA11 the chapter notice records the undecided choice",
    /local-overlay decision|local overlay/i.test(hand.notice), hand.notice.slice(0, 140));

  // The documentation answers that decide whether a record is evidence or a
  // liability. Softening any of these would make the chapter worse than silent.
  const doc = await p.evaluate(() => {
    const A = window.AEMT;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const hs = (id) => A.itemById(id).high_stakes;
    return { correction: right("itm-4.8.001"), correctionHs: hs("itm-4.8.001"),
             falsify: right("itm-4.8.002"), audit: right("itm-4.8.008"),
             objective: right("itm-4.7.001"), objectiveHs: hs("itm-4.7.001"),
             unrecorded: right("itm-4.6.006"),
             refusal: right("itm-4.9.001"), restraint: right("itm-4.9.002") };
  });
  check("AA12 a correction shows the original entry, not a clean rewrite",
    /shows the original entry/i.test(doc.correction[0]) && doc.correctionHs === true,
    JSON.stringify(doc.correction));
  check("AA13 falsification is defined by intent to misrepresent",
    /did not happen|conceal/i.test(doc.falsify[0]), JSON.stringify(doc.falsify));
  check("AA14 and the audit trail is stated plainly",
    /logged/i.test(doc.audit[0]), JSON.stringify(doc.audit));
  check("AA15 objective means observed, measured or quoted",
    /observed or measured/i.test(doc.objective[0]) && doc.objectiveHs === true,
    JSON.stringify(doc.objective));
  check("AA16 unrecorded care is treated as not having happened",
    /not having happened/i.test(doc.unrecorded[0]), JSON.stringify(doc.unrecorded));
  check("AA17 a refusal record is a conversation, not a signature",
    /capacity assessment as a conversation/i.test(doc.refusal[0]), JSON.stringify(doc.refusal));
  check("AA18 restraint documentation includes the monitoring",
    /circulation and respiration/i.test(doc.restraint[0]), JSON.stringify(doc.restraint));

  // 4.2 rests on a real finding about interpreters. If it ever softens into
  // "use a family member if the patient agrees", the block has lost its point.
  const barrier = await p.evaluate(() => {
    const A = window.AEMT;
    const it = A.itemById("itm-4.2.001");
    return { right: (it.options || []).filter((o) => o.correct).map((o) => o.text),
             hs: it.high_stakes, src: it.source_ref };
  });
  check("AA19 family interpreters are flagged for error rate and reticence",
    /more clinically significant errors/i.test(barrier.right[0]) &&
    /withhold/i.test(barrier.right[0]) && barrier.hs === true, JSON.stringify(barrier.right));
  check("AA20 and the claim is cited to the review it comes from",
    /Flores/i.test(barrier.src), barrier.src);

  const shape = await p.evaluate(() => window.AEMT.series.blocks.filter((b) => b.chapter === 4)
    .map((b) => ({ id: b.id, dp: !!(b.cold_open || {}).decision_point, cb: !!b.callback_md,
                   quiz: (b.quiz || []).length, screens: b.screens.length })));
  check("AA21 every block opens on a decision point and answers it",
    shape.every((b) => b.dp && b.cb), JSON.stringify(shape.filter((b) => !b.dp || !b.cb)));
  check("AA22 every teaching block runs three to five screens and quizzes five to seven items",
    shape.filter((b) => !/INT/.test(b.id))
      .every((b) => b.screens >= 3 && b.screens <= 5 && b.quiz >= 5 && b.quiz <= 7),
    JSON.stringify(shape.map((b) => b.id + ":" + b.screens + "/" + b.quiz)));
  check("AA no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AB. Every chapter in the manifest is written and the seed is retired ─ */
{ const p = await open();
  const r = await p.evaluate((written) => {
    const A = window.AEMT;
    const meta = A.series.chapter_meta;
    return { writtenSeed: written.filter((n) => (meta[n] || {}).seed !== false),
             pendingSeed: [],
             throwawayLeft: A.series.items.filter((i) => i.seed_throwaway)
               .map((i) => i.chapter).filter((c, k, a) => a.indexOf(c) === k).sort(),
             itemsByChapter: written.map((n) => A.series.items.filter((i) => i.chapter === n).length),
             status: written.map((n) => (meta[n] || {}).review_status) };
  }, MANIFEST_CHAPTERS);
  check("AB1 every chapter in the manifest is authored", r.writtenSeed.length === 0, r.writtenSeed.join(","));
  check("AB2 the seed file is gone from the repository",
    !fs.existsSync(path.join(ROOT, "aemt/series-preparatory.json")));
  check("AB3 and no throwaway content remains anywhere",
    r.throwawayLeft.length === 0, JSON.stringify(r.throwawayLeft));
  check("AB4 every authored chapter carries a real item bank",
    r.itemsByChapter.every((n) => n >= 55), JSON.stringify(r.itemsByChapter));
  // Released, not reviewed: there is no second-reviewer step in this series, so
  // no chapter may carry a status that asserts one happened.
  check("AB5 every authored chapter is released",
    r.status.every((x) => x === "released"), r.status.join(","));
  check("AB6 and none of them claims to have been reviewed",
    r.status.every((x) => !/review/i.test(x)), r.status.join(","));
  check("AB no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AC. American English ──────────────────────────────────────────────── */
{ // The audience is a Kansas City service and the sources are American. A
  // British spelling in the content reads as an import, and in a terminology
  // chapter it is wrong rather than merely foreign.
  const BRITISH = new RegExp("\\b(" + [
    "paediatric[a-z]*", "haemo[a-z]+", "anaesthe[a-z]+", "oesophag[a-z]+", "foet(al|us)",
    "dyspnoea", "apnoea", "diarrhoea", "oedema", "an-?aemi[ac]", "isch-?aemi[ac]",
    "hypoglycaemi[ac]", "hyperglycaemi[ac]",
    "colour[a-z]*", "behaviour[a-z]*", "favour[a-z]*", "odour[a-z]*", "neighbour[a-z]*",
    "laboured", "honour[a-z]*", "licence[sd]?", "defence", "offence[s]?",
    "practis(e|es|ed|ing)", "centre[sd]?", "metre[s]?", "litre[s]?", "fibre[s]?",
    "judgement[s]?", "programme[s]?", "storey[s]?", "manoeuvr[a-z]*", "grey",
    "(recogni|reali|randomi|memori|summari|standardi|categori|critici|characteri|",
    "aerosoli|authori|organi|sterili|immuni|utili|prioriti|minimi|maximi|normali|",
    "emphasi|apologi|hospitali|saniti|traumati|stabili|immobili)s(e|es|ed|ing|ation|ations|able|ably)",
    "travell(ing|ed|er)", "modell(ing|ed)", "labell(ing|ed)", "cancell(ing|ed)",
    "whilst", "amongst", "learnt", "spelt", "fulfil", "enrol", "skilful",
    "sulphur", "aluminium", "analys(e|ed|es|ing)"
  ].join("|").replace(/\|\|/g, "|") + ")\\b", "gi");
  const files = ["aemt/ch01-ems-systems.json", "aemt/ch02-workforce-safety.json",
                 "aemt/ch03-medical-legal-ethical.json",
                 "aemt/ch04-communications-documentation.json",
                 "aemt/ch05-terminology.json", "aemt/ch06-lifting-and-moving.json",
                 "aemt/ch07-the-human-body.json", "aemt/ch08-pathophysiology.json",
                 "aemt/fig-body-cavities.svg",
                 "aemt/fig-upper-airway.svg",
                 "aemt/ch09-life-span-development.json",
                 "aemt/ch10-patient-assessment.json",
                 "aemt/ch11-airway-management.json",
                 "aemt/ch12-principles-of-pharmacology.json",
                 "aemt/ch13-vascular-access-medication-administration.json",
                 "aemt/ch14-shock.json",
                 "aemt/ch15-bls-resuscitation.json",
                 "aemt/ch16-medical-overview.json",
                 "aemt/ch17-respiratory-emergencies.json",
                 "aemt/ch18-cardiovascular-emergencies.json",
                 "aemt/ch19-neurologic-emergencies.json",
                 "aemt/ch20-gastrointestinal-urologic.json",
                 "aemt/ch21-endocrine-hematologic.json",
                 "aemt/ch22-immunologic-emergencies.json",
                 "aemt/ch23-toxicology.json",
                 "aemt/ch24-psychiatric-emergencies.json",
                 "aemt/ch25-gynecologic-emergencies.json",
                 "aemt/ch26-trauma-overview.json",
                 "aemt/ch27-bleeding.json",
                 "aemt/ch28-soft-tissue-trauma.json",
                 "aemt/ch29-face-neck-trauma.json",
                 "aemt/ch30-head-spine-trauma.json",
                 "aemt/ch31-chest-trauma.json",
                 "aemt/ch32-abdominal-genitourinary-trauma.json",
                 "aemt/ch33-orthopedic-trauma.json",
                 "aemt/ch34-environmental-emergencies.json",
                 "aemt/ch35-obstetrics-neonatal-care.json",
                 "aemt/ch36-pediatric-emergencies.json",
                 "aemt/ch37-geriatric-emergencies.json",
                 "aemt/ch38-patients-special-challenges.json",
                 "aemt/ch39-transport-operations.json",
                 "aemt/ch40-extrication-rescue-hazmat.json",
                 "aemt/ch41-incident-management.json",
                 "aemt/ch42-terrorism-disaster-management.json",
                 "aemt-series.html", "aemt/fig-portable-medical-order.svg",
                 "aemt/fig-abdominal-quadrants.svg"];
  for (const f of files) {
    const text = fs.readFileSync(path.join(ROOT, f), "utf8");
    const hits = [...new Set(text.match(BRITISH) || [])];
    check(`AC ${f} is written in American English`, hits.length === 0, hits.join(", "));
  }
}

/* ── AD. Settled source decisions are recorded, not remembered ─────────── */
{ const dec = fs.readFileSync(path.join(ROOT, "aemt/src/DECISIONS.md"), "utf8");
  // Pediatric ranges blocked 9.6 until a source was named. Two sources landed,
  // and they disagree — so the file has to carry both, the actual numbers, and
  // the reason for preferring one for rate and the other for pressure.
  check("AD1 the heart and respiratory rate source is the primary study",
    /Fleming S, Thompson M, Stevens R/.test(dec) && /Lancet\s*2011;377:1011/.test(dec));
  check("AD2 not the database it was read out of",
    /citation of record is Fleming, not UpToDate/i.test(dec));
  check("AD3 the centile table is transcribed, not summarized",
    /\| 2 to <3 years \| 18 \| 22–34 \| 38 \| 76 \| 92–128 \| 142 \|/.test(dec) &&
    /\| 15 to 18 years \| 11 \| 13–19 \| 22 \| 43 \| 58–92 \| 104 \|/.test(dec));
  check("AD4 blood pressure stays with the 2025 guidelines",
    /70 \+ \(2 × age in years\)/.test(dec) && /< 90 mmHg/.test(dec) &&
    /Pediatric Advanced\s+Life Support/i.test(dec));
  // The weaker half of the paper must not be presented as the stronger half.
  check("AD5 the respiratory-rate evidence base is flagged as the weaker one",
    /3,881 children against 143,346/.test(dec) && /weaker half/i.test(dec));
  check("AD6 and the ranges are not offered as a verdict on the child",
    /awake, healthy children at rest/i.test(dec) && /one finding/i.test(dec));
  check("AD7 the disagreement with the course table is recorded, not smoothed over",
    /striking\s+disagreement/i.test(dec) && /crossed the observed median/i.test(dec));
  check("AD8 the second-instructor requirement is recorded as closed",
    /Second-instructor review[\s\S]{0,80}Not part of this series/i.test(dec));

  // Chapter 9 has since been written from this decision, and the chapter file
  // must carry the same two sources rather than a remembered version of them.
  const ch9 = JSON.parse(fs.readFileSync(path.join(ROOT, "aemt/ch09-life-span-development.json"), "utf8"));
  check("AD9 chapter 9 cites both sources it was built on",
    ch9.sources.some((x) => /Fleming/.test(x)) &&
    ch9.sources.some((x) => /Pediatric Advanced Life Support/.test(x)),
    JSON.stringify(ch9.sources));
  check("AD10 and no source in the manifest is seed content any more",
    JSON.parse(fs.readFileSync(path.join(ROOT, "aemt/series.json"), "utf8"))
      .sources.every((x) => !x.seed));
}

/* ── AE. Chapter 9, Life Span Development ──────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch9 = (x) => x.chapter === 9;
    return { blocks: A.series.blocks.filter(ch9).length,
             items: A.series.items.filter(ch9).length,
             objectives: A.series.objectives.filter(ch9).length,
             seedLeft: A.series.blocks.filter((b) => ch9(b) && b.seed_throwaway).length +
                       A.series.items.filter((i) => ch9(i) && i.seed_throwaway).length,
             meta: A.series.chapter_meta[9],
             noEnables: A.series.objectives.filter(ch9).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch9).filter((i) => !i.source_ref).map((i) => i.id) };
  });
  check("AE1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AE2 seventy-five items", r.items === 75, String(r.items));
  check("AE3 no seed content survives in an authored chapter", r.seedLeft === 0, String(r.seedLeft));
  check("AE4 the chapter is not marked seed", r.meta.seed === false);
  check("AE5 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AE6 every item cites a source", r.noSource.length === 0, r.noSource.join(","));

  // 9.6 is the reason this chapter waited on a decision. The numbers have to be
  // the measured centiles, attributed to the study, and the block has to carry
  // the disagreement with the course tables rather than quietly picking a side.
  const vit = await p.evaluate(() => {
    const A = window.AEMT;
    const b = A.series.blocks.find((x) => x.id === "9.6");
    const text = b.callback_md + " " + b.screens.map((s) => s.body_md).join(" ");
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const srcOf = (id) => A.itemById(id).source_ref;
    return { text, ef: b.evidence_flag || null,
             anchors: right("itm-9.6.003"), hypo: right("itm-9.6.004"),
             hypoSrc: srcOf("itm-9.6.004"), rangeSrc: srcOf("itm-9.6.002"),
             inRange: right("itm-9.6.001"), inRangeHs: A.itemById("itm-9.6.001").high_stakes,
             falling: right("itm-9.6.009"), weak: right("itm-9.6.007"),
             quiz: b.quiz.length };
  });
  check("AE7 the block carries an evidence flag on the two sets of ranges",
    !!vit.ef && /divergence/.test(vit.ef.teach_as), JSON.stringify(vit.ef && vit.ef.teach_as));
  check("AE8 which names the study and its size",
    /143,346/.test(vit.ef.current_evidence) && /Fleming/.test(vit.ef.source_ref),
    String(vit.ef.source_ref));
  check("AE9 and states the disagreement it found",
    /striking disagreement/i.test(vit.ef.current_evidence) &&
    /crossed the observed median/i.test(vit.ef.current_evidence));
  check("AE10 the weaker half of the paper is flagged in the uncertainty, not hidden",
    /weaker half/i.test(vit.ef.uncertainty) && /awake, healthy children at rest/i.test(vit.ef.uncertainty));
  // The transcribed anchors must match the source table exactly.
  check("AE11 the heart rate anchors are the measured centiles",
    /123–164/.test(vit.text) && /98–135/.test(vit.text) &&
    /74–111/.test(vit.text) && /58–92/.test(vit.text), vit.text.slice(0, 80));
  check("AE12 and the respiratory anchors too",
    /34–57/.test(vit.text) && /22–34/.test(vit.text) && /16–22/.test(vit.text));
  check("AE13 rate items are cited to Fleming", /Fleming/.test(vit.rangeSrc), vit.rangeSrc);
  check("AE14 and the pressure item to the 2025 guidelines",
    /Pediatric Advanced Life Support/.test(vit.hypoSrc), vit.hypoSrc);
  check("AE15 the hypotension formula resolves for a 6-year-old",
    /Below 82 mmHg/.test(vit.hypo[0]), JSON.stringify(vit.hypo));
  // The two readings that get children killed.
  check("AE16 a rate inside range is not treated as reassurance",
    /still be abnormal for this child/i.test(vit.inRange[0]) && vit.inRangeHs === true,
    JSON.stringify(vit.inRange));
  check("AE17 and a falling rate in a tiring infant is deterioration",
    /precedes arrest/i.test(vit.falling[0]), JSON.stringify(vit.falling));
  check("AE18 the respiratory evidence base is flagged in an item too",
    /far smaller pool/i.test(vit.weak[0]), JSON.stringify(vit.weak));
  check("AE19 the block quizzes the full seven", vit.quiz === 7, String(vit.quiz));

  // The habit the chapter is actually built on, and the state-law boundary.
  const rest = await p.evaluate(() => {
    const A = window.AEMT;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const text = A.series.blocks.filter((b) => b.chapter === 9)
      .map((b) => b.callback_md + " " + b.screens.map((s) => s.body_md).join(" ")).join(" ");
    return { baseline: right("itm-9.5.003"), habit: right("itm-9.8.008"),
             stages: right("itm-9.7.001"), atypical: right("itm-9.5.001"),
             saysStateLaw: /state law/i.test(text), namesKansas: /\bKansas\b/.test(text) };
  });
  check("AE20 the baseline question is the geriatric answer",
    /how he usually is|normally like/i.test(rest.baseline[0]), JSON.stringify(rest.baseline));
  check("AE21 and it is named as the habit the chapter asks for",
    /what is normal for this patient/i.test(rest.habit[0]), JSON.stringify(rest.habit));
  check("AE22 atypical presentation is the expectation in late adulthood",
    /without chest pain/i.test(rest.atypical[0]), JSON.stringify(rest.atypical));
  // Same treatment the five stages of grief got in 2.5.
  check("AE23 the stage models are taught as vocabulary, not a validated sequence",
    /not validated as a fixed sequence/i.test(rest.stages[0]), JSON.stringify(rest.stages));
  check("AE24 minor consent is left to state law", rest.saysStateLaw === true);
  check("AE25 and no Kansas specific is asserted", rest.namesKansas === false);

  const shape = await p.evaluate(() => window.AEMT.series.blocks.filter((b) => b.chapter === 9)
    .map((b) => ({ id: b.id, dp: !!(b.cold_open || {}).decision_point, cb: !!b.callback_md,
                   quiz: (b.quiz || []).length, screens: b.screens.length })));
  check("AE26 every block opens on a decision point and answers it",
    shape.every((b) => b.dp && b.cb), JSON.stringify(shape.filter((b) => !b.dp || !b.cb)));
  check("AE27 every teaching block runs three to five screens and quizzes five to seven items",
    shape.filter((b) => !/INT/.test(b.id))
      .every((b) => b.screens >= 3 && b.screens <= 5 && b.quiz >= 5 && b.quiz <= 7),
    JSON.stringify(shape.map((b) => b.id + ":" + b.screens + "/" + b.quiz)));
  check("AE no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AF. 9.6 actually shows the divergence to a learner ────────────────── */
{ // The flag is only worth anything if it reaches the screen before the content.
  const p = await open();
  await p.evaluate(() => {
    const A = window.AEMT;
    const i = A.series.blocks.findIndex((x) => x.id === "9.6");
    A.series.blocks.unshift(A.series.blocks.splice(i, 1)[0]);
    A.state.blocks = {};
    A.renderHome();
  });
  await p.click("#btn-next-block");
  await p.waitForSelector("#screen-session .cold");
  check("AF1 the block opens on the two laminated cards",
    /both of them are holding real cards/i.test(await p.textContent(".cold")));
  await p.click('#screen-session button.btn:text-is("Start")');
  await p.waitForTimeout(250);
  const ev = await p.textContent("#screen-session");
  check("AF2 the divergence is shown before any content",
    /Where the book and the evidence differ/i.test(ev), ev.slice(0, 160));
  check("AF3 it names the conventional tables as the textbook position",
    /resuscitation-course tables/i.test(ev));
  check("AF4 and the measured centiles as the current position",
    /143,346 children/.test(ev) && /striking disagreement/i.test(ev));
  check("AF5 the uncertainty section carries both caveats",
    /weaker half/i.test(ev) && /awake, healthy children at rest/i.test(ev));
  check("AF6 with the study cited on screen", /Fleming/.test(ev) && /Lancet 2011/.test(ev));
  check("AF no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AG. Chapter 6, Lifting and Moving Patients ────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch6 = (x) => x.chapter === 6;
    return { blocks: A.series.blocks.filter(ch6).length,
             items: A.series.items.filter(ch6).length,
             seedLeft: A.series.blocks.filter((b) => ch6(b) && b.seed_throwaway).length +
                       A.series.items.filter((i) => ch6(i) && i.seed_throwaway).length,
             meta: A.series.chapter_meta[6],
             gated: A.series.blocks.filter((b) => ch6(b) && b.lab_gate).map((b) => b.id),
             checklists: A.series.blocks.filter((b) => ch6(b) && b.lab_gate)
               .map((b) => (b.verification || {}).checklist_ref),
             noEnables: A.series.objectives.filter(ch6).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch6).filter((i) => !i.source_ref).map((i) => i.id) };
  });
  check("AG1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AG2 seventy-four items", r.items === 74, String(r.items));
  check("AG3 no seed content survives in an authored chapter", r.seedLeft === 0, String(r.seedLeft));
  check("AG4 the chapter is not marked seed", r.meta.seed === false);
  check("AG5 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AG6 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  // A module cannot teach a psychomotor skill, and the handling blocks say so.
  check("AG7 the handling blocks are lab-gated",
    JSON.stringify(r.gated) === JSON.stringify(["6.2", "6.3", "6.7"]), JSON.stringify(r.gated));
  check("AG8 each naming its own checklist",
    JSON.stringify(r.checklists) === JSON.stringify(["chk-6.2", "chk-6.3", "chk-6.7"]),
    JSON.stringify(r.checklists));

  // 6.1 is the block most likely to be softened back into "lift with your legs".
  const back = await p.evaluate(() => {
    const A = window.AEMT;
    const b = A.series.blocks.find((x) => x.id === "6.1");
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    return { ef: b.evidence_flag || null, training: right("itm-6.1.002"),
             powered: right("itm-6.1.003"), belts: (A.itemById("itm-6.1.004").options || [])
               .filter((o) => /back belt/i.test(o.text)).map((o) => o.correct) };
  });
  check("AG9 6.1 carries the training-versus-engineering divergence",
    !!back.ef && /divergence/.test(back.ef.teach_as));
  check("AG10 stating that training does not prevent back pain",
    /does not prevent back pain/i.test(back.ef.current_evidence) &&
    /21,000 workers/.test(back.ef.current_evidence), String(back.ef.source_ref));
  check("AG11 and that the powered-equipment evidence is observational, not randomized",
    /observational before-and-after/i.test(back.ef.uncertainty) &&
    /not randomized/i.test(back.ef.uncertainty));
  check("AG12 while keeping the biomechanics of a single lift intact",
    /not in dispute/i.test(back.ef.uncertainty));
  check("AG13 the item says the same as the flag",
    /does not prevent back pain/i.test(back.training[0]), JSON.stringify(back.training));
  check("AG14 back belts are not offered as a measure that works",
    back.belts.length === 1 && back.belts[0] === false, JSON.stringify(back.belts));

  // 6.7 is the block someone on scene will contradict.
  const smr = await p.evaluate(() => {
    const A = window.AEMT;
    const b = A.series.blocks.find((x) => x.id === "6.7");
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const hs = (id) => A.itemById(id).high_stakes;
    return { ef: b.evidence_flag || null, pen: right("itm-6.7.002"), penHs: hs("itm-6.7.002"),
             goal: right("itm-6.7.001"), board: right("itm-6.7.008"),
             honest: right("itm-6.7.007"), callback: b.callback_md };
  });
  check("AG15 6.7 carries the spinal divergence", !!smr.ef && /divergence/.test(smr.ef.teach_as));
  check("AG16 no role for spinal motion restriction in penetrating trauma",
    /no role for it in penetrating trauma/i.test(smr.pen[0]) && smr.penHs === true,
    JSON.stringify(smr.pen));
  check("AG17 and the callback answers the collar question with no",
    /^No\./.test(smr.callback), smr.callback.slice(0, 60));
  check("AG18 the goal is alignment, not a named device",
    /alignment/i.test(smr.goal[0]), JSON.stringify(smr.goal));
  check("AG19 the board is an extrication tool, not a transport surface",
    /extrication and transport are separate/i.test(smr.board[0]), JSON.stringify(smr.board));
  check("AG20 and the practice's own evidence base is stated honestly",
    /without definitive evidence of clinical benefit/i.test(smr.honest[0]), JSON.stringify(smr.honest));
  check("AG21 findings rather than mechanism drive the indication",
    /findings rather than mechanism/i.test(smr.ef.current_evidence));

  const shape = await p.evaluate(() => window.AEMT.series.blocks.filter((b) => b.chapter === 6)
    .map((b) => ({ id: b.id, dp: !!(b.cold_open || {}).decision_point, cb: !!b.callback_md,
                   quiz: (b.quiz || []).length, screens: b.screens.length })));
  check("AG22 every block opens on a decision point and answers it",
    shape.every((b) => b.dp && b.cb), JSON.stringify(shape.filter((b) => !b.dp || !b.cb)));
  check("AG23 every teaching block runs three to five screens and quizzes five to seven items",
    shape.filter((b) => !/INT/.test(b.id))
      .every((b) => b.screens >= 3 && b.screens <= 5 && b.quiz >= 5 && b.quiz <= 7),
    JSON.stringify(shape.map((b) => b.id + ":" + b.screens + "/" + b.quiz)));
  check("AG no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AH. Chapter 7, The Human Body ─────────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch7 = (x) => x.chapter === 7;
    return { blocks: A.series.blocks.filter(ch7).length,
             items: A.series.items.filter(ch7).length,
             seedLeft: A.series.blocks.filter((b) => ch7(b) && b.seed_throwaway).length +
                       A.series.items.filter((i) => ch7(i) && i.seed_throwaway).length,
             meta: A.series.chapter_meta[7],
             tiers: A.series.objectives.filter(ch7).map((o) => o.tier),
             noEnables: A.series.objectives.filter(ch7).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch7).filter((i) => !i.source_ref).map((i) => i.id) };
  });
  check("AH1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AH2 seventy-three items", r.items === 73, String(r.items));
  check("AH3 no seed content survives in an authored chapter", r.seedLeft === 0, String(r.seedLeft));
  check("AH4 the chapter is not marked seed", r.meta.seed === false);
  check("AH5 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AH6 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  // v1.1 §2.4 — anatomy is where a chapter is most tempted to drill everything.
  // This one uses all three tiers, so orientation and reference stay out of the
  // review queue instead of competing with material that changes an action.
  check("AH7 the chapter uses all three tiers",
    r.tiers.includes("core") && r.tiers.includes("context") && r.tiers.includes("reference"),
    JSON.stringify(r.tiers));

  const t = await p.evaluate(() => {
    const A = window.AEMT;
    return { ctx: A.objectiveTier("obj-7.3.a"), ref: A.objectiveTier("obj-7.8.a"),
             ctxQueued: A.isQueued(A.itemById("itm-7.3.001")),
             refQueued: A.isQueued(A.itemById("itm-7.8.001")),
             coreQueued: A.isQueued(A.itemById("itm-7.4.001")) };
  });
  check("AH8 the orientation block is context and is not queued",
    t.ctx === "context" && t.ctxQueued === false, JSON.stringify(t));
  check("AH9 the look-it-up block is reference and is not queued",
    t.ref === "reference" && t.refQueued === false, JSON.stringify(t));
  check("AH10 while the core physiology is queued", t.coreQueued === true);

  // Both figures are original work and carry their license where they are used.
  const figs = await p.evaluate(() => ({
    cav: window.AEMT.itemById("itm-7.2.001").stimulus,
    air: window.AEMT.itemById("itm-7.7.001").stimulus,
  }));
  check("AH11 the cavities figure is an original schematic",
    /Original schematic/.test(figs.cav.asset_license) &&
    /Not traced/.test(figs.cav.asset_license), String(figs.cav.asset_license));
  check("AH12 and so is the airway figure",
    /Original schematic/.test(figs.air.asset_license) &&
    /Not traced/.test(figs.air.asset_license), String(figs.air.asset_license));
  check("AH13 both carry alt text that describes the figure",
    figs.cav.alt.length > 40 && figs.air.alt.length > 40);
  check("AH14 and both files exist",
    fs.existsSync(path.join(ROOT, figs.cav.ref)) && fs.existsSync(path.join(ROOT, figs.air.ref)));

  // The four physiology answers the rest of the course leans on.
  const phys = await p.evaluate(() => {
    const A = window.AEMT;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    return { vr: right("itm-7.4.001"), perf: right("itm-7.5.001"),
             bp: right("itm-7.5.003"), co: right("itm-7.4.008"),
             diaphragm: right("itm-7.2.004"), tongue: right("itm-7.7.002") };
  });
  check("AH15 ventilation and respiration are kept apart",
    /air moving in and out/i.test(phys.vr[0]) && /gas exchange/i.test(phys.vr[0]),
    JSON.stringify(phys.vr));
  check("AH16 perfusion is pump, volume and vessels",
    /pump.*volume.*vessels/i.test(phys.perf[0]), JSON.stringify(phys.perf));
  check("AH17 a normal blood pressure is not evidence of adequate perfusion",
    /until the loss is large/i.test(phys.bp[0]), JSON.stringify(phys.bp));
  check("AH18 and a normal oximeter reading is not reassurance in carbon monoxide",
    /cannot distinguish/i.test(phys.co[0]), JSON.stringify(phys.co));
  check("AH19 the moving diaphragm makes the lower chest ambiguous",
    /moves with breathing/i.test(phys.diaphragm[0]), JSON.stringify(phys.diaphragm));
  check("AH20 the tongue is named as the commonest obstruction",
    /tongue falling back/i.test(phys.tongue[0]), JSON.stringify(phys.tongue));

  const shape = await p.evaluate(() => window.AEMT.series.blocks.filter((b) => b.chapter === 7)
    .map((b) => ({ id: b.id, dp: !!(b.cold_open || {}).decision_point, cb: !!b.callback_md,
                   quiz: (b.quiz || []).length, screens: b.screens.length })));
  check("AH21 every block opens on a decision point and answers it",
    shape.every((b) => b.dp && b.cb), JSON.stringify(shape.filter((b) => !b.dp || !b.cb)));
  check("AH22 every teaching block runs three to five screens and quizzes five to seven items",
    shape.filter((b) => !/INT/.test(b.id))
      .every((b) => b.screens >= 3 && b.screens <= 5 && b.quiz >= 5 && b.quiz <= 7),
    JSON.stringify(shape.map((b) => b.id + ":" + b.screens + "/" + b.quiz)));
  check("AH no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AI. Chapter 8, Pathophysiology ────────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch8 = (x) => x.chapter === 8;
    return { blocks: A.series.blocks.filter(ch8).length,
             items: A.series.items.filter(ch8).length,
             meta: A.series.chapter_meta[8],
             noEnables: A.series.objectives.filter(ch8).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch8).filter((i) => !i.source_ref).map((i) => i.id) };
  });
  check("AI1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AI2 seventy-four items", r.items === 74, String(r.items));
  check("AI3 the chapter is not marked seed", r.meta.seed === false);
  check("AI4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AI5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));

  // 8.7 is the block a screening tool will contradict on a real call.
  const sep = await p.evaluate(() => {
    const A = window.AEMT;
    const b = A.series.blocks.find((x) => x.id === "8.7");
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    return { ef: b.evidence_flag || null, qsofa: right("itm-8.7.002"),
             def: right("itm-8.7.001"), neg: right("itm-8.7.009"),
             warm: right("itm-8.7.006"), cold: right("itm-8.7.004") };
  });
  check("AI6 8.7 carries the sepsis screening divergence",
    !!sep.ef && /divergence/.test(sep.ef.teach_as));
  check("AI7 with the strength of the recommendation attached",
    /strong recommendation/i.test(sep.ef.current_evidence) &&
    /moderate quality evidence/i.test(sep.ef.current_evidence), String(sep.ef.source_ref));
  check("AI8 and low sensitivity named as the reason",
    /low sensitivity/i.test(sep.ef.current_evidence));
  check("AI9 the uncertainty panel does not oversell the alternatives",
    /No prehospital sepsis screen has the sensitivity to rule sepsis out/i.test(sep.ef.uncertainty),
    sep.ef.uncertainty.slice(0, 120));
  check("AI10 the item matches the flag",
    /against using it as a single screening tool/i.test(sep.qsofa[0]), JSON.stringify(sep.qsofa));
  check("AI11 a negative screen does not exclude sepsis",
    /does not exclude sepsis/i.test(sep.neg[0]), JSON.stringify(sep.neg));
  check("AI12 sepsis is defined by organ dysfunction, not by a fever or a culture",
    /organ dysfunction/i.test(sep.def[0]), JSON.stringify(sep.def));
  check("AI13 the warm septic patient is still in shock",
    /dilated and leaking/i.test(sep.warm[0]), JSON.stringify(sep.warm));
  check("AI14 and hypothermia in infection is taught as a bad sign",
    /classic presentation in the old/i.test(sep.cold[0]), JSON.stringify(sep.cold));

  // The shock reasoning the rest of the course leans on.
  const shock = await p.evaluate(() => {
    const A = window.AEMT;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const hs = (id) => A.itemById(id).high_stakes;
    return { def: right("itm-8.2.001"), defHs: hs("itm-8.2.001"),
             fall: right("itm-8.4.003"), fallHs: hs("itm-8.4.003"),
             refill: right("itm-8.2.005"), beta: right("itm-8.4.004"),
             quiet: right("itm-8.5.005"), path: right("itm-8.1.001") };
  });
  check("AI15 shock is defined as a process, not a blood pressure",
    /a process, not a number/i.test(shock.def[0]) && shock.defHs === true,
    JSON.stringify(shock.def));
  check("AI16 a falling heart rate in a bleeding patient is pre-arrest",
    /pre-arrest finding/i.test(shock.fall[0]) && shock.fallHs === true, JSON.stringify(shock.fall));
  check("AI17 capillary refill gets an honest caveat rather than a promotion",
    /affected by ambient temperature/i.test(shock.refill[0]), JSON.stringify(shock.refill));
  check("AI18 beta blockade is named as hiding the tachycardia",
    /block the heart rate rise/i.test(shock.beta[0]), JSON.stringify(shock.beta));
  check("AI19 the quiet, drowsy patient is named as imminent arrest",
    /imminent respiratory arrest/i.test(shock.quiet[0]), JSON.stringify(shock.quiet));
  check("AI20 and the chapter opens on the common final path",
    /not getting enough oxygen/i.test(shock.path[0]), JSON.stringify(shock.path));

  const shape = await p.evaluate(() => window.AEMT.series.blocks.filter((b) => b.chapter === 8)
    .map((b) => ({ id: b.id, dp: !!(b.cold_open || {}).decision_point, cb: !!b.callback_md,
                   quiz: (b.quiz || []).length, screens: b.screens.length })));
  check("AI21 every block opens on a decision point and answers it",
    shape.every((b) => b.dp && b.cb), JSON.stringify(shape.filter((b) => !b.dp || !b.cb)));
  check("AI22 every teaching block runs three to five screens and quizzes five to seven items",
    shape.filter((b) => !/INT/.test(b.id))
      .every((b) => b.screens >= 3 && b.screens <= 5 && b.quiz >= 5 && b.quiz <= 7),
    JSON.stringify(shape.map((b) => b.id + ":" + b.screens + "/" + b.quiz)));
  check("AI no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AJ. The whole series, finished ────────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate((ns) => {
    const A = window.AEMT;
    return { chapters: (A.series.chapters || []).length,
             perChapter: ns.map((n) => A.series.items.filter((i) => i.chapter === n).length),
             blocks: A.series.blocks.length, items: A.series.items.length,
             terms: A.series.terms.length,
             objectives: A.series.objectives.length,
             noEnables: A.series.objectives.filter((o) => !o.enables).map((o) => o.id),
             noTier: A.series.objectives.filter((o) => !o.tier).map((o) => o.id),
             noSource: A.series.items.filter((i) => !i.source_ref).map((i) => i.id),
             textbook: A.series.items.map((i) => i.source_ref)
               .filter((x) => /jones|bartlett|emergency care and transportation/i.test(x || "")).length,
             flagged: A.series.blocks.filter((b) => b.evidence_flag).map((b) => b.id).sort(),
             flagDetail: A.series.blocks.filter((b) => b.evidence_flag).map((b) => ({
               id: b.id, src: !!b.evidence_flag.source_ref, unc: !!b.evidence_flag.uncertainty,
               teach: b.evidence_flag.teach_as })),
             gated: A.series.blocks.filter((b) => b.lab_gate).map((b) => b.id).sort(),
             status: ns.map((n) => (A.series.chapter_meta[n] || {}).review_status) };
  }, MANIFEST_CHAPTERS);
  check("AJ1 every chapter in the manifest is present", r.chapters === MANIFEST_CHAPTERS.length, String(r.chapters));
  check("AJ2 every chapter carries a real item bank",
    r.perChapter.every((n) => n >= 55), JSON.stringify(r.perChapter));
  check("AJ3 over six hundred items across the series", r.items >= 600, String(r.items));
  check("AJ4 and the term bank survives", r.terms >= 200, String(r.terms));
  check("AJ5 every objective names what it enables and carries a tier",
    r.noEnables.length === 0 && r.noTier.length === 0,
    r.noEnables.concat(r.noTier).join(","));
  check("AJ6 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  // v1.0 §11.2 — nothing in the series may trace to the textbook.
  check("AJ7 and none of them is the textbook", r.textbook === 0, String(r.textbook));
  // The divergences are the reason this series exists rather than a question bank.
  // Teaching a divergence in prose is not the same as declaring it: only a
  // declared evidence_flag gets the learner the side-by-side panel before the
  // content, and every block that argues with the textbook must have one.
  check("AJ8 one hundred three blocks declare a book-versus-evidence divergence",
    JSON.stringify(r.flagged) === JSON.stringify(["10.4", "10.5", "10.7", "11.5", "11.6", "11.7", "12.1", "12.4", "12.6", "13.1", "13.4", "13.6", "14.4", "14.5", "14.7", "15.6", "15.7", "15.8", "16.1", "16.4", "16.5", "17.2", "17.3", "17.7", "18.3", "18.4", "18.7", "19.2", "19.3", "19.5", "2.5", "2.8", "20.2", "20.3", "20.4", "21.3", "21.4", "21.7", "22.2", "22.3", "22.4", "23.1", "23.2", "23.4", "24.1", "24.3", "24.5", "25.3", "25.6", "25.7", "26.3", "26.5", "26.6", "27.3", "27.4", "27.5", "28.2", "28.6", "28.7", "29.4", "29.6", "29.8", "30.3", "30.5", "30.7", "31.2", "31.3", "31.7", "32.2", "32.4", "32.7", "33.4", "33.5", "33.7", "34.5", "34.6", "34.7", "35.6", "35.7", "35.8", "36.3", "36.4", "36.7", "37.3", "37.4", "37.6", "38.1", "38.5", "38.6", "39.3", "39.4", "39.5", "40.3", "40.7", "41.5", "41.6", "42.3", "42.5", "42.8", "6.1", "6.7", "8.7", "9.6"]),
    JSON.stringify(r.flagged));
  check("AJ8b and each one carries a source and an uncertainty",
    r.flagDetail.every((f) => f.src && f.unc && f.teach === "divergence"),
    JSON.stringify(r.flagDetail.filter((f) => !f.src || !f.unc)));
  check("AJ9 the psychomotor blocks are lab-gated rather than claimed",
    r.gated.length >= 3 && r.gated.every((id) => /^6\./.test(id)), JSON.stringify(r.gated));
  check("AJ10 every chapter is released, and none claims a review",
    r.status.every((x) => x === "released"), r.status.join(","));
  check("AJ no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AK. Every figure actually renders, and shows its license ──────────── */
{ // A figure can be well-formed data, correctly licensed in the item, and still
  // be a broken image on the screen. SVG only predefines five entities, so an
  // HTML one like &mdash; makes the whole file unparseable and it renders as
  // nothing — silently, with the item still "passing" every data-level check.
  for (const f of fs.readdirSync(path.join(ROOT, "aemt")).filter((x) => x.endsWith(".svg"))) {
    const svg = fs.readFileSync(path.join(ROOT, "aemt", f), "utf8");
    const bad = [...new Set((svg.match(/&[a-zA-Z][a-zA-Z0-9]*;/g) || [])
      .filter((e) => !["&amp;", "&lt;", "&gt;", "&quot;", "&apos;"].includes(e)))];
    check(`AK ${f} uses no entity SVG cannot parse`, bad.length === 0, bad.join(","));
  }

  const p = await open();
  const figs = await p.evaluate(async () => {
    const A = window.AEMT;
    const imgs = A.series.items.filter((i) => i.stimulus && i.stimulus.kind === "image");
    const out = [];
    for (const it of imgs) {
      const loaded = await new Promise((res) => {
        const im = new Image();
        im.onload = () => res(im.naturalWidth > 0 && im.naturalHeight > 0);
        im.onerror = () => res(false);
        im.src = it.stimulus.ref;
      });
      // Whichever path this item type takes to the screen, the license goes with it.
      const host = document.createElement("div"); document.body.appendChild(host);
      const el = A.stimulusFigure ? A.stimulusFigure(it) : null;
      const via = el || (A.stimulusEl ? A.stimulusEl(it) : null);
      if (via) host.appendChild(via);
      const shown = !!host.querySelector(".fig-lic");
      host.remove();
      out.push({ id: it.id, type: it.type, ref: it.stimulus.ref, loaded, shown,
                 alt: (it.stimulus.alt || "").length });
    }
    return out;
  });
  check("AK every image stimulus has at least one figure", figs.length >= 4, String(figs.length));
  check("AK every figure file loads as an image",
    figs.every((f) => f.loaded), figs.filter((f) => !f.loaded).map((f) => f.ref).join(","));
  check("AK every figure shows its license where it is used",
    figs.every((f) => f.shown), figs.filter((f) => !f.shown).map((f) => f.id).join(","));
  check("AK and every figure carries real alt text",
    figs.every((f) => f.alt > 40), figs.filter((f) => f.alt <= 40).map((f) => f.id).join(","));
  check("AK no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AL. The home screen survives a finished series ────────────────────── */
{ // Nine chapters of notices used to push the hero 1,500px down a phone, and 79
  // blocks with only a "next block" button meant no way to reach chapter 6.
  const p = await open({ width: 390, height: 844 });
  const m = await p.evaluate(() => {
    const doc = document.documentElement;
    const r = (sel) => { const e = document.querySelector(sel);
      return e ? Math.round(e.getBoundingClientRect().top) : -1; };
    return { overflowX: doc.scrollWidth - doc.clientWidth,
             heroTop: r(".due-hero"), nextTop: r("#btn-next-block"),
             aboutH: Math.round(document.querySelector(".about").getBoundingClientRect().height),
             notices: document.querySelectorAll(".about-n").length,
             noticesCollapsed: !document.querySelector(".about-d[open]"),
             chapterRows: document.querySelectorAll(".ch-d").length };
  });
  // Chromium still reports a layout box for children of a closed <details>, so
  // ask the browser what is actually painted rather than measuring rectangles.
  const blocksVisible = await p.locator(".ch-b:visible").count();
  check("AL1 the home screen does not scroll sideways on a phone", m.overflowX === 0, String(m.overflowX));
  check("AL2 the due-count hero is on the first screen", m.heroTop > 0 && m.heroTop < 844,
    String(m.heroTop));
  check("AL3 the chapter notices are still there", m.notices === MANIFEST_CHAPTERS.length, String(m.notices));
  check("AL4 but collapsed rather than filling the page",
    m.noticesCollapsed === true && m.aboutH < 500, String(m.aboutH));
  check("AL5 every chapter is reachable directly", m.chapterRows === MANIFEST_CHAPTERS.length, String(m.chapterRows));
  check("AL6 with its blocks collapsed until asked for", blocksVisible === 0, String(blocksVisible));

  // And the picker actually starts the block it names, not the next one in order.
  await p.locator(".ch-d").nth(5).locator("summary").click();
  await p.waitForTimeout(150);
  const ids = await p.locator(".ch-d").nth(5).locator(".ch-bi").allTextContents();
  check("AL7 chapter 6 lists its own blocks", ids[0] === "6.1" && ids.length === 9, ids.join(","));
  await p.locator(".ch-d").nth(5).locator(".ch-b").nth(6).click();
  await p.waitForSelector("#screen-session .cold");
  const started = await p.evaluate(() => window.AEMT.currentBlockId ? window.AEMT.currentBlockId() : null);
  const cold = await p.textContent("#screen-session .cold");
  check("AL8 and starts the one that was tapped, not the next unfinished one",
    /stabbing to the neck/i.test(cold), cold.slice(0, 60));
  check("AL no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AM. Chapter 10, Patient Assessment ────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 10;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[10],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             triageMap: A.itemById("itm-10.8.003").answer_map,
             triageSrc: ["itm-10.8.003", "itm-10.8.006", "itm-10.8.008", "itm-10.7.005"]
               .map((id) => A.itemById(id).source_ref),
             older: right("itm-10.8.006"), shockIdx: right("itm-10.8.008"), motor: right("itm-10.7.005"),
             gcs: right("itm-10.7.002"), notTestable: right("itm-10.7.004"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AM1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AM2 seventy-three items", r.items === 73, String(r.items));
  check("AM3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AM4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AM5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  // The three places the chapter argues with the course teaching, each with
  // the study it rests on.
  check("AM6 the pulse-to-pressure rule is flagged against Deakin and Low",
    r.flags.some(([id, src]) => id === "10.4" && /Deakin/.test(src)), JSON.stringify(r.flags));
  check("AM7 oximetry across skin pigmentation is flagged against Sjoding and the FDA",
    r.flags.some(([id, src]) => id === "10.5" && /Sjoding/.test(src) && /FDA/.test(src)), JSON.stringify(r.flags));
  check("AM8 the total GCS is flagged against the scoring study and the 2021 guideline",
    r.flags.some(([id, src]) => id === "10.7" && /Bledsoe/.test(src) && /Newgard/.test(src)), JSON.stringify(r.flags));
  // Destination follows the 2021 national field triage guideline, and its
  // thresholds are the guideline's, not remembered versions of older ones.
  check("AM9 the triage items cite the 2021 guideline",
    r.triageSrc.every((x) => /Newgard/.test(x) && /2022/.test(x)), r.triageSrc.join(" | "));
  check("AM10 red versus yellow sorted as the guideline sorts them",
    JSON.stringify(r.triageMap) === JSON.stringify({ a: "red", b: "red", c: "red", d: "yellow",
      e: "yellow", f: "yellow", g: "none" }), JSON.stringify(r.triageMap));
  check("AM11 older adults use a systolic threshold of 110", r.older.some((t) => /110/.test(t)), r.older.join(""));
  check("AM12 heart rate above systolic pressure is red", r.shockIdx.some((t) => /heart rate greater than systolic/i.test(t)));
  check("AM13 the mental status criterion is the motor score, not a total",
    r.motor.some((t) => /follow commands/i.test(t) && /below 6/.test(t)), r.motor.join(""));
  check("AM14 GCS is reported in components", r.gcs.some((t) => /eyes 3, verbal 4, motor 5/.test(t)), r.gcs.join(""));
  check("AM15 an untestable component is recorded as not testable, not as 1",
    r.notTestable.some((t) => /not testable/i.test(t)), r.notTestable.join(""));
  // Which hospital holds which designation is regional, and the chapter must
  // not guess it.
  check("AM16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC|Level I trauma center in/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AM no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AN. Chapter 11, Airway Management ──────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 11;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[11],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             target: right("itm-11.5.005"), copd: right("itm-11.5.003"), nohypox: right("itm-11.5.001"),
             adult: right("itm-11.6.002"), cyl: right("itm-11.5.004"),
             rates: A.itemById("itm-11.6.008").answer_map,
             cricoid: right("itm-11.6.007"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AN1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AN2 seventy-three items", r.items === 73, String(r.items));
  check("AN3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AN4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AN5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AN6 oxygen beyond need is flagged against the trials",
    r.flags.some(([id, src]) => id === "11.5" && /Hofmann/.test(src) && /Chu/.test(src) && /Austin/.test(src)), JSON.stringify(r.flags));
  check("AN7 cricoid pressure is flagged against IRIS",
    r.flags.some(([id, src]) => id === "11.6" && /Birenbaum/.test(src)), JSON.stringify(r.flags));
  check("AN8 the supraglottic airway is flagged against PART and AIRWAYS-2",
    r.flags.some(([id, src]) => id === "11.7" && /Wang/.test(src) && /Benger/.test(src)), JSON.stringify(r.flags));
  // Oxygen is a drug with a target, and the target depends on CO2 retention.
  check("AN9 the default saturation target is 94-98%", r.target.some((t) => /94–98%/.test(t)), r.target.join(""));
  check("AN10 carbon dioxide retainers are titrated to 88-92%", r.copd.some((t) => /88–92%/.test(t)), r.copd.join(""));
  check("AN11 no routine oxygen for a normal saturation", r.nohypox.some((t) => /^No/.test(t)), r.nohypox.join(""));
  // Ventilation rates follow the 2025 AHA guidelines.
  check("AN12 adults with a pulse are ventilated once every 6 seconds", r.adult.some((t) => /every 6 seconds/.test(t)), r.adult.join(""));
  check("AN13 children and infants once every 2-3 seconds",
    JSON.stringify(r.rates) === JSON.stringify({ a: "adult", b: "ped", c: "ped", d: "adult" }), JSON.stringify(r.rates));
  check("AN14 the cylinder sum leaves the safe residual", r.cyl.some((t) => /19 minutes/.test(t)), r.cyl.join(""));
  check("AN15 cricoid pressure is not taught as routine", r.cricoid.some((t) => /not recommended routinely/.test(t)), r.cricoid.join(""));
  check("AN16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AN no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AO. Chapter 12, Principles of Pharmacology ─────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 12;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[12],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             preg: right("itm-12.1.001"), sched: rows("itm-12.1.003"), lbkg: rows("itm-12.6.006"),
             vol: right("itm-12.8.001"), d10: right("itm-12.8.004"), cap: right("itm-12.8.007"),
             nalox: right("itm-12.INT.002"), units: right("itm-12.INT.001"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AO1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AO2 seventy-three items", r.items === 73, String(r.items));
  check("AO3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AO4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AO5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AO6 pregnancy letter categories are flagged against the 2015 labeling rule",
    r.flags.some(([id, src]) => id === "12.1" && /Pregnancy and Lactation Labeling Rule/.test(src)), JSON.stringify(r.flags));
  check("AO7 the rights are flagged as a goal, not a method",
    r.flags.some(([id, src]) => id === "12.4" && /Institute for Safe Medication Practices/.test(src)), JSON.stringify(r.flags));
  check("AO8 pediatric dosing errors are flagged against Hoyle",
    r.flags.some(([id, src]) => id === "12.6" && /Hoyle/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("AO9 the letter categories are taught as removed in 2015", r.preg.some((t) => /removed/.test(t) && /2015/.test(t)), r.preg.join(""));
  check("AO10 controlled-substance schedules match federal law",
    JSON.stringify(r.sched) === JSON.stringify({ Fentanyl: "s2", Morphine: "s2", Ketamine: "s3", Midazolam: "s4" }), JSON.stringify(r.sched));
  check("AO11 pounds convert to kilograms by 2.2",
    JSON.stringify(r.lbkg) === JSON.stringify({ "22 pounds": "k10", "44 pounds": "k20", "66 pounds": "k30" }), JSON.stringify(r.lbkg));
  check("AO12 volume is dose over concentration", JSON.stringify(r.vol) === JSON.stringify(["0.4 mL"]), r.vol.join(""));
  check("AO13 a percentage is grams per 100 mL", JSON.stringify(r.d10) === JSON.stringify(["250 mL"]), r.d10.join(""));
  check("AO14 the maximum dose caps a weight-based dose", r.cap.some((t) => /^0\.3 mg/.test(t)), r.cap.join(""));
  check("AO15 the integration child gets naloxone 2 mg in 2 mL", r.nalox.some((t) => /^2 mg, which is 2 mL/.test(t)), r.nalox.join(""));
  check("AO16 and the integration names the pounds-for-kilograms error", r.units.some((t) => /44 pounds/.test(t)), r.units.join(""));
  check("AO17 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AO no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AP. Chapter 13, Vascular Access and Medication Administration ────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 13;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[13],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             tonic: rows("itm-13.1.002"), ioFirst: right("itm-13.4.001"), aspirate: right("itm-13.6.001"),
             drip: right("itm-13.2.004"), micro: right("itm-13.7.003"), rates: rows("itm-13.7.005"),
             intRate: right("itm-13.INT.004"), fistula: right("itm-13.INT.001"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AP1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AP2 seventy-three items", r.items === 73, String(r.items));
  check("AP3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AP4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AP5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AP6 saline is flagged against SMART, BaSICS and PLUS",
    r.flags.some(([id, src]) => id === "13.1" && /Semler/.test(src) && /Zampieri/.test(src) && /Finfer/.test(src)), JSON.stringify(r.flags));
  check("AP7 IO-first in adult arrest is flagged against PARAMEDIC-3 and IVIO",
    r.flags.some(([id, src]) => id === "13.4" && /Couper/.test(src) && /Vallentin/.test(src)), JSON.stringify(r.flags));
  check("AP8 aspiration before IM injection is flagged against the CDC guidance",
    r.flags.some(([id, src]) => id === "13.6" && /Immunization/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("AP9 D5W is taught as hypotonic in the body, D50 as hypertonic",
    JSON.stringify(r.tonic) === JSON.stringify({ "0.9% sodium chloride": "iso", "Lactated Ringer’s": "iso", "5% dextrose in water": "hypo", "50% dextrose": "hyper" }), JSON.stringify(r.tonic));
  check("AP10 adult arrest access is IV first, IO as the fallback", r.ioFirst.some((t) => /IV access first/.test(t) && /IO/.test(t)), r.ioFirst.join(""));
  check("AP11 no aspiration at the recommended IM sites", r.aspirate.some((t) => /^No/.test(t)), r.aspirate.join(""));
  check("AP12 drip rate is volume times drop factor over minutes", JSON.stringify(r.drip) === JSON.stringify(["83"]), r.drip.join(""));
  check("AP13 with a microdrip set, drops per minute equals mL per hour", JSON.stringify(r.micro) === JSON.stringify(["40"]), r.micro.join(""));
  check("AP14 the drip-rate table is right",
    JSON.stringify(r.rates) === JSON.stringify({ "1,000 mL over 2 hours, 10 gtt/mL set": "c83", "250 mL over 30 minutes, 15 gtt/mL set": "c125", "60 mL/hr, 60 gtt/mL set": "c60" }), JSON.stringify(r.rates));
  check("AP15 the integration drip is 100 gtt/min", JSON.stringify(r.intRate) === JSON.stringify(["100 gtt/min"]), r.intRate.join(""));
  check("AP16 and the integration protects the dialysis fistula", r.fistula.some((t) => /fistula|dialysis/.test(t)), r.fistula.join(""));
  check("AP17 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AP no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AQ. Chapter 14, Shock ──────────────────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 14;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[14],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             types: A.itemById("itm-14.3.002").answer_map, qsofa: right("itm-14.5.002"),
             position: right("itm-14.7.001"), cardio: right("itm-14.6.001"), stop: right("itm-14.INT.005"),
             endpoints: rows("itm-14.4.008"), pedsFluid: right("itm-14.8.002"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AQ1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AQ2 seventy-three items", r.items === 73, String(r.items));
  check("AQ3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AQ4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AQ5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AQ6 the hemorrhage classes are flagged against registry data",
    r.flags.some(([id, src]) => id === "14.4" && /Mutschler/.test(src)), JSON.stringify(r.flags));
  check("AQ7 SIRS-based sepsis recognition is flagged against Sepsis-3 and the 2021 campaign",
    r.flags.some(([id, src]) => id === "14.5" && /Singer/.test(src) && /Evans/.test(src)), JSON.stringify(r.flags));
  check("AQ8 leg raising and head-down positioning are flagged against the first-aid consensus",
    r.flags.some(([id, src]) => id === "14.7" && /Singletary/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("AQ9 shock types are classified by what failed",
    JSON.stringify(r.types) === JSON.stringify({ a: "hypo", b: "dist", c: "card", d: "obs", e: "dist", f: "obs" }), JSON.stringify(r.types));
  check("AQ10 qSOFA is breathing 22, mental status and systolic 100",
    r.qsofa.length === 3 && r.qsofa.some((t) => /22/.test(t)) && r.qsofa.some((t) => /100/.test(t)) && r.qsofa.some((t) => /mental/.test(t)), r.qsofa.join("|"));
  check("AQ11 shock is positioned supine, not head down", r.position.some((t) => /supine/.test(t)), r.position.join(""));
  check("AQ12 wet lungs in cardiogenic shock hold the fluid", r.cardio.some((t) => /pulmonary edema/.test(t)), r.cardio.join(""));
  check("AQ13 bleeding is resuscitated to perfusion, not a normal pressure",
    JSON.stringify(r.endpoints) === JSON.stringify({ "A palpable radial pulse": "yes", "Improved mental status": "yes", "A normal blood pressure of 130/80": "no", "A heart rate below 80": "no" }), JSON.stringify(r.endpoints));
  check("AQ14 pediatric boluses are 10 to 20 mL/kg with reassessment", r.pedsFluid.some((t) => /10 to 20 mL\/kg/.test(t)), r.pedsFluid.join(""));
  check("AQ15 the integration stops fluid at new crackles", r.stop.some((t) => /^Stop the fluid/.test(t)), r.stop.join(""));
  check("AQ16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AQ no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AR. Chapter 15, BLS Resuscitation ──────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 15;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[15],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             rate: right("itm-15.2.001"), sga: right("itm-15.3.001"), ratio: rows("itm-15.5.002"),
             infant: right("itm-15.5.001"), choke: right("itm-15.6.001"), chokeWho: rows("itm-15.6.003"),
             postShock: right("itm-15.4.001"), tor: right("itm-15.8.002"), rosc: right("itm-15.8.004"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AR1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AR2 seventy-three items", r.items === 73, String(r.items));
  check("AR3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AR4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AR5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AR6 choking is flagged against the 2025 AHA sequence",
    r.flags.some(([id, src]) => id === "15.6" && /2025 AHA/.test(src)), JSON.stringify(r.flags));
  check("AR7 mechanical CPR is flagged against LINC and PARAMEDIC",
    r.flags.some(([id, src]) => id === "15.7" && /Rubertsson/.test(src) && /Perkins/.test(src)), JSON.stringify(r.flags));
  check("AR8 CPR to the hospital is flagged against the validated termination rule",
    r.flags.some(([id, src]) => id === "15.8" && /Morrison/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these follow the 2025 AHA guidelines.
  check("AR9 adult compressions are 100-120 a minute, 2 to 2.4 inches", r.rate.some((t) => /100 to 120/.test(t) && /2 inches/.test(t) && /2\.4 inches/.test(t)), r.rate.join(""));
  check("AR10 with an advanced airway, adults get a breath every 6 seconds", r.sga.some((t) => /every 6 seconds/.test(t)), r.sga.join(""));
  check("AR11 two rescuers use 30:2 for adults and 15:2 for children and infants",
    JSON.stringify(r.ratio) === JSON.stringify({ Adult: "r30", Child: "r15", Infant: "r15" }), JSON.stringify(r.ratio));
  check("AR12 the two-finger infant technique is gone", r.infant.some((t) => /two-thumb/.test(t) && /heel of one hand/.test(t)), r.infant.join(""));
  check("AR13 choking adults get alternating back blows and abdominal thrusts", r.choke.some((t) => /5 back blows/.test(t) && /5 abdominal thrusts/.test(t)), r.choke.join(""));
  check("AR14 infants and late pregnancy get chest thrusts, never abdominal",
    r.chokeWho["Infant"] === "bbct" && r.chokeWho["Woman in late pregnancy"] === "bbct", JSON.stringify(r.chokeWho));
  check("AR15 compressions resume after the shock without a pulse check", r.postShock.some((t) => /without checking for a pulse/.test(t)), r.postShock.join(""));
  check("AR16 the BLS termination rule has three criteria", r.tor.length === 3, r.tor.join("|"));
  check("AR17 after ROSC, oxygen is titrated to 92-98%", r.rosc.some((t) => /92 to 98%/.test(t)), r.rosc.join(""));
  check("AR18 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AR no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AS. Chapter 16, Medical Overview ───────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 16;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[16],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             news: rows("itm-16.1.004"), newsInt: right("itm-16.INT.002"), hand: rows("itm-16.4.002"),
             prec: A.itemById("itm-16.4.004").answer_map, pain: right("itm-16.5.001"), tb: right("itm-16.8.001"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AS1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AS2 seventy-three items", r.items === 73, String(r.items));
  check("AS3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AS4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AS5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AS6 the general impression is flagged against NEWS2",
    r.flags.some(([id, src]) => id === "16.1" && /NEWS2/.test(src) && /Silcock/.test(src)), JSON.stringify(r.flags));
  check("AS7 soap and water is flagged against the CDC hand hygiene guideline",
    r.flags.some(([id, src]) => id === "16.4" && /Boyce/.test(src)), JSON.stringify(r.flags));
  check("AS8 pain from vital signs is flagged against self-report and EMS disparity data",
    r.flags.some(([id, src]) => id === "16.5" && /Marco/.test(src) && /Hewes/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("AS9 NEWS2 points are scored correctly",
    JSON.stringify(r.news) === JSON.stringify({ "Respiratory rate 16": "s0", "Respiratory rate 26": "s3", "Heart rate 118": "s2", "New confusion": "s3" }), JSON.stringify(r.news));
  check("AS10 the integration NEWS2 adds to 9", r.newsInt.some((t) => /^9 /.test(t)), r.newsInt.join(""));
  check("AS11 alcohol rub for clean hands, soap and water for soil and C. difficile",
    JSON.stringify(r.hand) === JSON.stringify({ "After taking a blood pressure, hands look clean": "abhr", "Hands visibly soiled with blood": "soap", "After caring for a patient with C. difficile diarrhea": "soap", "Before touching a patient, hands look clean": "abhr" }), JSON.stringify(r.hand));
  check("AS12 TB and measles are airborne, influenza and meningitis droplet",
    r.prec.a === "air" && r.prec.d === "air" && r.prec.b === "dro" && r.prec.f === "dro", JSON.stringify(r.prec));
  check("AS13 the patient’s pain report is accepted over vital signs", r.pain.some((t) => /Accept her report/.test(t)), r.pain.join(""));
  check("AS14 suspected tuberculosis gets a fit-tested N95", r.tb.some((t) => /N95/.test(t)), r.tb.join(""));
  check("AS15 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AS no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AT. Chapter 17, Respiratory Emergencies ────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 17;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[17],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             copd: right("itm-17.3.001"), targets: rows("itm-17.3.006"), asthmaO2: right("itm-17.2.006"),
             co: right("itm-17.8.003"), bag: right("itm-17.8.001"), vent: right("itm-17.INT.005"),
             cpapNo: right("itm-17.6.002"), sounds: rows("itm-17.1.002"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AT1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AT2 seventy-three items", r.items === 73, String(r.items));
  check("AT3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AT4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AT5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AT6 nebulizer preference is flagged against the Cochrane spacer review",
    r.flags.some(([id, src]) => id === "17.2" && /Cates/.test(src)), JSON.stringify(r.flags));
  check("AT7 the hypoxic drive is flagged against the physiology",
    r.flags.some(([id, src]) => id === "17.3" && /Aubier/.test(src) && /Abdo/.test(src)), JSON.stringify(r.flags));
  check("AT8 epiglottitis as a childhood disease is flagged against post-Hib data",
    r.flags.some(([id, src]) => id === "17.7" && /Shah/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("AT9 hypoxemic COPD gets oxygen titrated to 88-92%, never withheld", r.copd.some((t) => /88 to 92%/.test(t) && /never withhold/.test(t)), r.copd.join(""));
  check("AT10 oxygen targets are assigned by CO2 retention risk",
    JSON.stringify(r.targets) === JSON.stringify({ "Known COPD with previous CO2 retention": "t88", "Pneumonia in a healthy 40-year-old": "t94", "Severe obesity with sleep-related hypoventilation": "t88", "Pulmonary embolism with no lung disease": "t94" }), JSON.stringify(r.targets));
  check("AT11 adult asthma is titrated to 93-95%", r.asthmaO2.some((t) => /93 to 95%/.test(t)), r.asthmaO2.join(""));
  check("AT12 a normal oximeter does not rule out carbon monoxide", r.co.some((t) => /Carbon monoxide/.test(t)), r.co.join(""));
  check("AT13 no paper-bag rebreathing", r.bag.some((t) => /Rebreathing can cause hypoxia/.test(t)), r.bag.join(""));
  check("AT14 asthmatics are ventilated slowly with long exhalation", r.vent.some((t) => /^Slowly/.test(t) && /exhale/.test(t)), r.vent.join(""));
  check("AT15 CPAP contraindications include pneumothorax and low consciousness", r.cpapNo.length === 4 && r.cpapNo.some((t) => /pneumothorax/.test(t)), r.cpapNo.join("|"));
  check("AT16 stridor is an upper airway sound",
    r.sounds["Stridor"] === "st" && r.sounds["Wheezing"] === "wh" && r.sounds["Crackles"] === "cr", JSON.stringify(r.sounds));
  check("AT17 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AT no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AU. Chapter 18, Cardiovascular Emergencies ─────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 18;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[18],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             aspirin: right("itm-18.4.003"), ecg10: right("itm-18.5.001"), leads: rows("itm-18.5.002"),
             o2: right("itm-18.4.004"), ntgHold: right("itm-18.4.002"), pde5: rows("itm-18.4.008"),
             intNtg: right("itm-18.INT.004"), dissect: right("itm-18.7.001"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AU1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AU2 seventy-three items", r.items === 73, String(r.items));
  check("AU3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AU4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AU5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AU6 'atypical' symptoms in women are flagged against VIRGO and the 2021 guideline",
    r.flags.some(([id, src]) => id === "18.3" && /Lichtman/.test(src) && /Gulati/.test(src)), JSON.stringify(r.flags));
  check("AU7 nitroglycerin relief as a diagnosis is flagged against Henrikson",
    r.flags.some(([id, src]) => id === "18.4" && /Henrikson/.test(src)), JSON.stringify(r.flags));
  check("AU8 arm pressure difference in dissection is flagged against Klompas",
    r.flags.some(([id, src]) => id === "18.7" && /Klompas/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("AU9 aspirin is 162-325 mg chewed, non-enteric-coated", r.aspirin.some((t) => /162 to 325 mg/.test(t) && /[Cc]hewed/.test(t)), r.aspirin.join(""));
  check("AU10 the 12-lead comes within 10 minutes", r.ecg10.some((t) => /10 minutes/.test(t)), r.ecg10.join(""));
  check("AU11 chest leads are placed by landmark",
    JSON.stringify(r.leads) === JSON.stringify({ "4th intercostal space, right of the sternum": "v1", "4th intercostal space, left of the sternum": "v2", "5th intercostal space, midclavicular line": "v4", "Midaxillary line, level with V4": "v6" }), JSON.stringify(r.leads));
  check("AU12 no reflex oxygen at normal saturation in ACS", r.o2.some((t) => /^No/.test(t)), r.o2.join(""));
  check("AU13 nitroglycerin is held for PDE-5 inhibitors and low pressure",
    r.ntgHold.length === 4 && r.pde5["Chest pain, took tadalafil yesterday"] === "no" && r.pde5["Chest pain, pressure 84/52"] === "no", JSON.stringify(r.pde5));
  check("AU14 inferior STEMI with possible RV involvement gets caution, access and medical control first", r.intNtg.some((t) => /medical control/.test(t)), r.intNtg.join(""));
  check("AU15 equal arm pressures do not exclude dissection", r.dissect.some((t) => /^No/.test(t)), r.dissect.join(""));
  check("AU16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AU no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AV. Chapter 19, Neurologic Emergencies ─────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 19;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[19],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             befast: rows("itm-19.2.002"), lkw: right("itm-19.3.002"), o2: right("itm-19.3.001"),
             bp: right("itm-19.3.004"), status: right("itm-19.5.001"), window: right("itm-19.3.008"),
             glucose: right("itm-19.1.001"), intLkw: right("itm-19.INT.001"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AV1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AV2 seventy-three items", r.items === 73, String(r.items));
  check("AV3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AV4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AV5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AV6 face-arm-speech is flagged against BE-FAST",
    r.flags.some(([id, src]) => id === "19.2" && /Aroor/.test(src)), JSON.stringify(r.flags));
  check("AV7 routine oxygen in stroke is flagged against SO2S",
    r.flags.some(([id, src]) => id === "19.3" && /Roffe/.test(src)), JSON.stringify(r.flags));
  check("AV8 the 30-minute status definition is flagged against ILAE and RAMPART",
    r.flags.some(([id, src]) => id === "19.5" && /Trinka/.test(src) && /Silbergleit/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("AV9 BE-FAST letters map to balance, eyes, face, arm and speech",
    JSON.stringify(Object.values(r.befast)) === JSON.stringify(["b", "e", "f", "a", "s"]), JSON.stringify(r.befast));
  check("AV10 last known well is the last time normal, not the time found", r.lkw.some((t) => /^2300/.test(t)) && r.intLkw.some((t) => /^0330/.test(t)), r.lkw.join("") + r.intLkw.join(""));
  check("AV11 no routine oxygen for a non-hypoxemic stroke", r.o2.some((t) => /^No/.test(t)), r.o2.join(""));
  check("AV12 stroke blood pressure is not lowered in the field", r.bp.some((t) => /^No/.test(t)), r.bp.join(""));
  check("AV13 status epilepticus is treated at 5 minutes", r.status.some((t) => /5 minutes/.test(t)), r.status.join(""));
  check("AV14 thrombectomy can help up to 24 hours", r.window.some((t) => /24 hours/.test(t)), r.window.join(""));
  check("AV15 glucose is checked before calling it a stroke", r.glucose.some((t) => /glucose/.test(t)), r.glucose.join(""));
  check("AV16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AV no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AW. Chapter 20, Gastrointestinal and Urologic Emergencies ──────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 20;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[20],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             src: rows("itm-20.3.002"), analg: right("itm-20.4.001"), ortho: right("itm-20.3.001"),
             torsion: right("itm-20.8.001"), fistula: right("itm-20.7.002"), aaa: right("itm-20.6.006"),
             k: right("itm-20.7.001"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AW1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AW2 seventy-three items", r.items === 73, String(r.items));
  check("AW3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AW4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AW5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AW6 bowel-sound auscultation is flagged against Breum",
    r.flags.some(([id, src]) => id === "20.2" && /Breum/.test(src)), JSON.stringify(r.flags));
  check("AW7 orthostatic vital signs are flagged against McGee",
    r.flags.some(([id, src]) => id === "20.3" && /McGee/.test(src)), JSON.stringify(r.flags));
  check("AW8 withholding abdominal analgesia is flagged against the Cochrane review",
    r.flags.some(([id, src]) => id === "20.4" && /Manterola/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("AW9 coffee grounds and melena are upper GI, mixed red blood lower",
    JSON.stringify(r.src) === JSON.stringify({ "Vomiting material like coffee grounds": "up", "Black, tarry, foul-smelling stool": "up", "Bright red blood mixed with stool": "low", "Vomiting bright red blood": "up" }), JSON.stringify(r.src));
  check("AW10 analgesia does not increase diagnostic error", r.analg.some((t) => /did not increase diagnostic errors/.test(t)), r.analg.join(""));
  check("AW11 normal orthostatics do not rule out a bleed", r.ortho.some((t) => /do not rule out/.test(t)), r.ortho.join(""));
  check("AW12 testicular torsion has a six-hour window", r.torsion.some((t) => /six hours/.test(t)), r.torsion.join(""));
  check("AW13 fistula bleeding gets 10 minutes of direct pressure first", r.fistula.some((t) => /10 minutes/.test(t)), r.fistula.join(""));
  check("AW14 a first stone in an older man is an aneurysm until proven otherwise", r.aaa.some((t) => /aortic aneurysm/.test(t)), r.aaa.join(""));
  check("AW15 missed dialysis with bradycardia suggests hyperkalemia", r.k.some((t) => /potassium/.test(t)), r.k.join(""));
  check("AW16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AW no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AX. Chapter 21, Endocrine and Hematologic Emergencies ─────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 21;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[21],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             threshold: right("itm-21.2.003"), d10g: right("itm-21.3.006"), sglt2: right("itm-21.4.001"),
             o2: rows("itm-21.7.006"), sulf: right("itm-21.1.001"), pump: right("itm-21.8.001"),
             release: rows("itm-21.8.005"), adrenal: right("itm-21.5.001"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AX1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AX2 seventy-three items", r.items === 73, String(r.items));
  check("AX3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AX4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AX5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AX6 D50 as the standard is flagged against D10 trials",
    r.flags.some(([id, src]) => id === "21.3" && /Moore/.test(src) && /Kiefer/.test(src)), JSON.stringify(r.flags));
  check("AX7 DKA as a high-glucose disease is flagged against the SGLT2 warning",
    r.flags.some(([id, src]) => id === "21.4" && /FDA/.test(src) && /Umpierrez/.test(src)), JSON.stringify(r.flags));
  check("AX8 oxygen in sickle pain crisis is flagged against the 2014 panel report",
    r.flags.some(([id, src]) => id === "21.7" && /Yawn/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("AX9 hypoglycemia thresholds are 70 and 54 mg/dL", r.threshold.some((t) => /54 mg\/dL/.test(t) && /70 mg\/dL/.test(t)), r.threshold.join(""));
  check("AX10 100 mL of D10 holds 10 grams", JSON.stringify(r.d10g) === JSON.stringify(["10 grams"]), r.d10g.join(""));
  check("AX11 SGLT2 inhibitors can cause DKA with near-normal glucose", r.sglt2.some((t) => /near-normal glucose/.test(t)), r.sglt2.join(""));
  check("AX12 no oxygen for a non-hypoxemic sickle pain crisis; yes for chest syndrome and stroke",
    r.o2["Pain crisis, saturation 98%, no chest symptoms"] === "no" && r.o2["Chest pain, fever and saturation 89%"] === "yes" && r.o2["New weakness of one arm and slurred speech"] === "yes", JSON.stringify(r.o2));
  check("AX13 sulfonylurea lows recur", r.sulf.some((t) => /glipizide/.test(t)), r.sulf.join(""));
  check("AX14 an insulin pump is suspended in hypoglycemia", r.pump.some((t) => /^Suspend or disconnect/.test(t)), r.pump.join(""));
  check("AX15 sulfonylurea lows and seizures are transported",
    r.release["On glipizide, glucose 38, now 110 after D10"] === "transport" && r.release["Seizure with the low glucose"] === "transport", JSON.stringify(r.release));
  check("AX16 adrenal crisis gets emergency hydrocortisone", r.adrenal.some((t) => /hydrocortisone/.test(t)), r.adrenal.join(""));
  check("AX17 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AX no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AY. Chapter 22, Immunologic Emergencies ────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 22;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[22],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             noskin: right("itm-22.2.001"), dose: right("itm-22.3.003"), site: right("itm-22.3.002"),
             repeat: right("itm-22.3.004"), contra: rows("itm-22.3.006"), auto: rows("itm-22.6.002"),
             peds: right("itm-22.INT.002"), stand: right("itm-22.4.002"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AY1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AY2 seventy-three items", r.items === 73, String(r.items));
  check("AY3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AY4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AY5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AY6 hives-required recognition is flagged against WAO 2020",
    r.flags.some(([id, src]) => id === "22.2" && /Cardona/.test(src)), JSON.stringify(r.flags));
  check("AY7 caution in older and cardiac patients is flagged",
    r.flags.some(([id, src]) => id === "22.3" && /Cardona/.test(src) && /Shaker/.test(src)), JSON.stringify(r.flags));
  check("AY8 antihistamines and steroids are flagged against the 2020 practice parameter",
    r.flags.some(([id, src]) => id === "22.4" && /Shaker/.test(src) && /Lee/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("AY9 hypotension after a sting is anaphylaxis without hives", r.noskin.some((t) => /^Yes/.test(t)), r.noskin.join(""));
  check("AY10 IM epinephrine is 0.01 mg/kg, adult maximum 0.5 mg", r.dose.some((t) => /0\.01 mg\/kg/.test(t) && /0\.5 mg/.test(t)), r.dose.join(""));
  check("AY11 the anterolateral thigh is the site", r.site.some((t) => /anterolateral thigh/.test(t)), r.site.join(""));
  check("AY12 epinephrine repeats every 5 to 15 minutes", r.repeat.some((t) => /5 to 15 minutes/.test(t)), r.repeat.join(""));
  check("AY13 no absolute contraindication — age, heart disease, pregnancy or beta blockers",
    Object.values(r.contra).every((v) => v === "no") && Object.keys(r.contra).length === 4, JSON.stringify(r.contra));
  check("AY14 auto-injector sizes follow weight",
    r.auto["A 20 kg child"] === "p15" && r.auto["A 35 kg child"] === "p30" && r.auto["An adult"] === "p30", JSON.stringify(r.auto));
  check("AY15 the 32 kg child's dose is capped at 0.3 mg", r.peds.some((t) => /^0\.3 mg/.test(t)), r.peds.join(""));
  check("AY16 anaphylactic shock patients are not stood up", r.stand.some((t) => /lying down/.test(t)), r.stand.join(""));
  check("AY17 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AY no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── AZ. Chapter 23, Toxicology ─────────────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 23;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[23],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             skin: right("itm-23.1.001"), charcoal: right("itm-23.2.001"), nal: right("itm-23.4.001"),
             tox: A.itemById("itm-23.3.002").answer_map, rev: rows("itm-23.5.004"), apap: right("itm-23.6.001"),
             caustic: right("itm-23.7.001"), first: right("itm-23.INT.002"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("AZ1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("AZ2 seventy-three items", r.items === 73, String(r.items));
  check("AZ3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("AZ4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("AZ5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("AZ6 skin fentanyl exposure is flagged against the ACMT/AACT statement",
    r.flags.some(([id, src]) => id === "23.1" && /Moss/.test(src)), JSON.stringify(r.flags));
  check("AZ7 routine charcoal is flagged against the position paper",
    r.flags.some(([id, src]) => id === "23.2" && /Chyka/.test(src)), JSON.stringify(r.flags));
  check("AZ8 large naloxone doses are flagged against Moe and the 2023 AHA update",
    r.flags.some(([id, src]) => id === "23.4" && /Moe/.test(src) && /Lavonas/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("AZ9 gloves suffice for incidental fentanyl contact", r.skin.some((t) => /nitrile gloves/.test(t)), r.skin.join(""));
  check("AZ10 charcoal is not routine and needs a protected airway", r.charcoal.some((t) => /not routine/.test(t) && /airway/.test(t)), r.charcoal.join(""));
  check("AZ11 ventilate first, then titrate naloxone", r.nal.some((t) => /^Ventilate first/.test(t)) && r.first.some((t) => /bag-mask/.test(t)), r.nal.join("") + r.first.join(""));
  check("AZ12 toxidromes sort correctly",
    JSON.stringify(r.tox) === JSON.stringify({ a: "opi", b: "sym", c: "chol", d: "anti", e: "opi", f: "sym" }), JSON.stringify(r.tox));
  check("AZ13 naloxone does not reverse xylazine or alcohol",
    r.rev["Xylazine"] === "no" && r.rev["Alcohol"] === "no" && r.rev["Fentanyl"] === "yes", JSON.stringify(r.rev));
  check("AZ14 acetaminophen overdose is transported despite feeling fine", r.apap.some((t) => /delayed liver failure/.test(t)), r.apap.join(""));
  check("AZ15 no induced vomiting or charcoal for caustics", r.caustic.some((t) => /Do not induce vomiting/.test(t)), r.caustic.join(""));
  check("AZ16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("AZ no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BA. Chapter 24, Psychiatric Emergencies ────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 24;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[24],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             ask: right("itm-24.3.001"), line: right("itm-24.3.006"), prone: right("itm-24.5.001"),
             restraint: rows("itm-24.5.004"), capacity: right("itm-24.7.002"), quiet: right("itm-24.5.005"),
             delusion: right("itm-24.4.003"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BA1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BA2 seventy-three items", r.items === 73, String(r.items));
  check("BA3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BA4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BA5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BA6 mental illness and violence is flagged against community data",
    r.flags.some(([id, src]) => id === "24.1" && /Desmarais/.test(src)), JSON.stringify(r.flags));
  check("BA7 avoiding the suicide question is flagged against the systematic review",
    r.flags.some(([id, src]) => id === "24.3" && /Dazzi/.test(src)), JSON.stringify(r.flags));
  check("BA8 'excited delirium' and prone restraint are flagged against NAEMSP and ACEP",
    r.flags.some(([id, src]) => id === "24.5" && /Kupas/.test(src) && /ACEP/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BA9 asking about suicide does not increase suicidal thoughts", r.ask.some((t) => /does not increase/.test(t)), r.ask.join(""));
  check("BA10 the crisis line is 988", JSON.stringify(r.line) === JSON.stringify(["988"]), r.line.join(""));
  check("BA11 prone restraint is ended first", r.prone.some((t) => /side or back/.test(t)), r.prone.join(""));
  check("BA12 prone, knee-on-back and hog-tie are unsafe; supine or side monitored is safe",
    r.restraint["Prone with an officer’s knee on the back"] === "unsafe" && r.restraint["Hands cuffed behind and tied to the ankles"] === "unsafe" && r.restraint["On the side, with continuous observation of breathing"] === "safe", JSON.stringify(r.restraint));
  check("BA13 capacity has four elements", r.capacity.length === 4, r.capacity.join("|"));
  check("BA14 sudden quiet in restraint means check for arrest", r.quiet.some((t) => /check breathing and pulse/.test(t)), r.quiet.join(""));
  check("BA15 delusions are neither argued nor agreed with", r.delusion.some((t) => /Neither argue nor agree/.test(t)), r.delusion.join(""));
  check("BA16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BA no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BB. Chapter 25, Gynecologic Emergencies ────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 25;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[25],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             triad: right("itm-25.3.001"), screen: right("itm-25.6.001"), strang: right("itm-25.7.001"),
             ectopicNo: rows("itm-25.3.004"), pack: right("itm-25.4.003"), trans: right("itm-25.8.001"),
             dest: right("itm-25.INT.004"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BB1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BB2 seventy-three items", r.items === 73, String(r.items));
  check("BB3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BB4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BB5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BB6 the ectopic triad is flagged against ACOG",
    r.flags.some(([id, src]) => id === "25.3" && /ACOG/.test(src)), JSON.stringify(r.flags));
  check("BB7 suspicion-only abuse screening is flagged against USPSTF",
    r.flags.some(([id, src]) => id === "25.6" && /Preventive Services/.test(src)), JSON.stringify(r.flags));
  check("BB8 visible-mark strangulation is flagged against Strack and Glass",
    r.flags.some(([id, src]) => id === "25.7" && /Strack/.test(src) && /Glass/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BB9 ectopic can rupture without vaginal bleeding", r.triad.some((t) => /without any vaginal bleeding/.test(t)), r.triad.join(""));
  check("BB10 absent bleeding and contraception do not exclude ectopic",
    r.ectopicNo["No vaginal bleeding"] === "no" && r.ectopicNo['"I’m on the pill"'] === "no" && r.ectopicNo["Shoulder-tip pain"] === "yes", JSON.stringify(r.ectopicNo));
  check("BB11 universal IPV screening of women of reproductive age", r.screen.some((t) => /Screen all women/.test(t)), r.screen.join(""));
  check("BB12 strangulation can leave no visible mark", r.strang.some((t) => /no visible neck injury/.test(t)), r.strang.join(""));
  check("BB13 the vagina is never packed", r.pack.some((t) => /external pads/.test(t)), r.pack.join(""));
  check("BB14 anyone with a uterus can be pregnant", r.trans.some((t) => /anyone with a uterus/.test(t)), r.trans.join(""));
  check("BB15 a ruptured ectopic goes to a hospital that can operate", r.dest.some((t) => /gynecologic surgery/.test(t)), r.dest.join(""));
  check("BB16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BB no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BC. Chapter 26, Trauma Overview ────────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 26;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[26],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             ke: right("itm-26.1.001"), xfirst: right("itm-26.5.001"), order: (A.itemById("itm-26.5.002").options || []).map((o) => o.text.slice(0, 1)),
             ry: rows("itm-26.4.002"), gcs: right("itm-26.INT.002"), blast: right("itm-26.3.001"), golden: right("itm-26.6.001"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BC1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BC2 seventy-three items", r.items === 73, String(r.items));
  check("BC3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BC4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BC5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BC6 intact eardrums are flagged against Harrison and the CDC primer",
    r.flags.some(([id, src]) => id === "26.3" && /Harrison/.test(src) && /CDC/.test(src)), JSON.stringify(r.flags));
  check("BC7 airway-first ordering is flagged against hemorrhage-first data",
    r.flags.some(([id, src]) => id === "26.5" && /Eastridge/.test(src)), JSON.stringify(r.flags));
  check("BC8 the golden hour is flagged against Lerner, Newgard and Haut",
    r.flags.some(([id, src]) => id === "26.6" && /Lerner/.test(src) && /Newgard/.test(src) && /Haut/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BC9 doubling speed quadruples kinetic energy", r.ke.some((t) => /four times/.test(t)), r.ke.join(""));
  check("BC10 catastrophic hemorrhage comes before the airway", r.xfirst.some((t) => /X before A/.test(t)), r.xfirst.join(""));
  check("BC11 the survey runs X, A, B, C, D, E", r.order.join("") === "XABCDE", r.order.join(""));
  check("BC12 penetrating torso injury and flail chest are red; falls and pedestrians yellow",
    JSON.stringify(Object.values(r.ry)) === JSON.stringify(["red", "yellow", "red", "yellow"]), JSON.stringify(r.ry));
  check("BC13 eyes to pain, confused words, withdraws is GCS 10", r.gcs.some((t) => /E2 V4 M4/.test(t) && /10/.test(t)), r.gcs.join(""));
  check("BC14 intact eardrums do not exclude blast lung", r.blast.some((t) => /poor marker/.test(t)), r.blast.join(""));
  check("BC15 no fixed 60-minute rule, but time matters for bleeding", r.golden.some((t) => /little evidence/.test(t) && /bleeding/.test(t)), r.golden.join(""));
  check("BC16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BC no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BD. Chapter 27, Bleeding ───────────────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 27;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[27],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             methods: rows("itm-27.3.005"), early: right("itm-27.4.001"), loosen: right("itm-27.5.001"),
             tqrules: rows("itm-27.4.005"), junction: rows("itm-27.6.005"), nose: rows("itm-27.7.004"),
             placement: right("itm-27.INT.002"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BD1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BD2 seventy-three items", r.items === 73, String(r.items));
  check("BD3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BD4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BD5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BD6 elevation and pressure points are flagged against the ACS guideline",
    r.flags.some(([id, src]) => id === "27.3" && /Bulger/.test(src)), JSON.stringify(r.flags));
  check("BD7 the last-resort tourniquet is flagged against Kragh and Teixeira",
    r.flags.some(([id, src]) => id === "27.4" && /Kragh/.test(src) && /Teixeira/.test(src)), JSON.stringify(r.flags));
  check("BD8 periodic loosening is flagged against Kragh 2008",
    r.flags.some(([id, src]) => id === "27.5" && /J Trauma 2008/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BD9 direct pressure and tourniquets recommended; elevation and pressure points not",
    JSON.stringify(Object.values(r.methods)) === JSON.stringify(["yes", "no", "no", "yes"]), JSON.stringify(r.methods));
  check("BD10 tourniquets go on early for life-threatening limb bleeding", r.early.some((t) => /Early tourniquet use/.test(t)), r.early.join(""));
  check("BD11 tourniquets are not loosened periodically", r.loosen.some((t) => /^Do not loosen/.test(t)), r.loosen.join(""));
  check("BD12 never over a joint, never a narrow cord",
    r.tqrules["Placed directly over the knee joint"] === "wrong" && r.tqrules["A narrow wire or cord as an improvised tourniquet"] === "wrong", JSON.stringify(r.tqrules));
  check("BD13 junctional wounds are packed, mid-thigh wounds tourniqueted",
    r.junction["Deep, heavily bleeding wound in the armpit"] === "pack" && r.junction["Spurting wound mid-thigh"] === "tq", JSON.stringify(r.junction));
  check("BD14 nosebleeds: lean forward and pinch the soft part, never tilt back",
    r.nose["Lean forward"] === "ok" && r.nose["Tilt the head back"] === "wrong", JSON.stringify(r.nose));
  check("BD15 the arm tourniquet goes high and not over the elbow", r.placement.some((t) => /High on the upper arm/.test(t)), r.placement.join(""));
  check("BD16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BD no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BE. Chapter 28, Soft-Tissue Trauma ─────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 28;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[28],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             water: right("itm-28.2.001"), part: A.itemById("itm-28.3.002").options.map((o) => o.text),
             impaled: rows("itm-28.3.005"), crush: right("itm-28.4.001"), depth: rows("itm-28.5.002"),
             cool: right("itm-28.6.001"), nines: rows("itm-28.7.002"), uncounted: right("itm-28.7.004"),
             lightning: rows("itm-28.8.004"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BE1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BE2 seventy-three items", r.items === 73, String(r.items));
  check("BE3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BE4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BE5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BE6 saline-only wound cleaning is flagged against the Cochrane review",
    r.flags.some(([id, src]) => id === "28.2" && /Cochrane/.test(src)), JSON.stringify(r.flags));
  check("BE7 burn cooling time is flagged against Griffin and the ILCOR review",
    r.flags.some(([id, src]) => id === "28.6" && /Griffin/.test(src) && /ILCOR/.test(src)), JSON.stringify(r.flags));
  check("BE8 burn size estimation is flagged against Harish",
    r.flags.some(([id, src]) => id === "28.7" && /Harish/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BE9 clean drinking water is acceptable for wound irrigation", r.water.some((t) => /^Yes/.test(t)), r.water.join(""));
  check("BE10 the amputated part is bagged and cooled, never put directly on ice",
    /moist/.test(r.part[2]) && /never directly on ice/.test(r.part[4]), JSON.stringify(r.part));
  check("BE11 impaled objects stay in unless they block the airway or CPR",
    r.impaled["Knife in the abdomen"] === "leave" && r.impaled["Object through the cheek blocking the airway"] === "remove", JSON.stringify(r.impaled));
  check("BE12 crush injury is prepared for before the weight is lifted", r.crush.some((t) => /before release/.test(t)), r.crush.join(""));
  check("BE13 burn depths are matched correctly",
    JSON.stringify(Object.values(r.depth)) === JSON.stringify(["sup", "part", "full"]), JSON.stringify(r.depth));
  check("BE14 burns are cooled for about twenty minutes", r.cool.some((t) => /20 minutes/.test(t)), r.cool.join(""));
  check("BE15 the adult rule of nines is right",
    JSON.stringify(Object.values(r.nines)) === JSON.stringify(["p9", "p9", "p18", "p18", "p1"]), JSON.stringify(r.nines));
  check("BE16 superficial redness is not counted in burn size",
    r.uncounted.length === 3 && r.uncounted.every((t) => !/Blistered|Full-thickness/.test(t)), r.uncounted.join("|"));
  check("BE17 lightning: the apparently dead are treated first",
    r.lightning["Unresponsive and not breathing"] === "first" && r.lightning["Awake and talking with minor burns"] === "later", JSON.stringify(r.lightning));
  check("BE18 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BE no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BF. Chapter 29, Face and Neck Trauma ───────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 29;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[29],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             adjunct: rows("itm-29.2.005"), patch: right("itm-29.4.001"), openEye: right("itm-29.5.001"),
             media: rows("itm-29.6.002"), tooth: right("itm-29.6.003"), collar: rows("itm-29.8.005"),
             neckSteps: A.itemById("itm-29.8.002").options.map((o) => o.text), pressure: right("itm-29.INT.006"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BF1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BF2 seventy-three items", r.items === 73, String(r.items));
  check("BF3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BF4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BF5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BF6 eye patching is flagged against the Cochrane review",
    r.flags.some(([id, src]) => id === "29.4" && /Cochrane/.test(src)), JSON.stringify(r.flags));
  check("BF7 tooth care is flagged against the IADT guideline",
    r.flags.some(([id, src]) => id === "29.6" && /Dent Traumatol/.test(src)), JSON.stringify(r.flags));
  check("BF8 collars for penetrating neck wounds are flagged against Haut and EAST",
    r.flags.some(([id, src]) => id === "29.8" && /Haut/.test(src) && /Velopulos/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BF9 no nasal airway when a midface or skull base fracture is suspected",
    r.adjunct["Unresponsive, no gag reflex, crushed midface"] === "opa" && r.adjunct["Unresponsive, clear fluid from the nose after a head strike"] === "opa", JSON.stringify(r.adjunct));
  check("BF10 a simple abrasion is rinsed, not patched", r.patch.some((t) => /does not speed healing/.test(t)), r.patch.join(""));
  check("BF11 an open eye gets a rigid shield without pressure", r.openEye.some((t) => /rigid shield/.test(t) && /without/.test(t)), r.openEye.join(""));
  check("BF12 milk, saline and saliva are suitable; water and a dry tissue are not",
    JSON.stringify(Object.values(r.media)) === JSON.stringify(["good", "good", "good", "poor", "poor"]), JSON.stringify(r.media));
  check("BF13 a tooth is held by the crown and never scrubbed",
    r.tooth.some((t) => /by the crown/.test(t)) && !r.tooth.some((t) => /Scrub/.test(t)), r.tooth.join("|"));
  check("BF14 penetrating neck wounds get no routine collar; blunt midline tenderness does",
    r.collar["Stab wound to the neck, alert, moving all limbs"] === "no" && r.collar["Fall from a ladder with midline neck tenderness"] === "smr", JSON.stringify(r.collar));
  check("BF15 an open neck wound is sealed with an occlusive dressing", r.neckSteps.some((t) => /occlusive dressing sealed on all sides/.test(t)), JSON.stringify(r.neckSteps));
  check("BF16 neck pressure is one-sided, never wrapped around", r.pressure.some((t) => /wound side only/.test(t)), r.pressure.join(""));
  check("BF17 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BF no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BG. Chapter 30, Head and Spine Trauma ────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 30;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[30],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             depressed: right("itm-30.2.001"), gcs: rows("itm-30.3.002"), gcs8: right("itm-30.3.006"),
             bp: right("itm-30.5.001"), targets: rows("itm-30.5.002"), rate: right("itm-30.5.006"),
             shock: rows("itm-30.6.002"), smr: rows("itm-30.7.002"), helmet: right("itm-30.8.001"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BG1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BG2 seventy-three items", r.items === 73, String(r.items));
  check("BG3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BG4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BG5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BG6 the full GCS is flagged against Gill and the 2021 triage guideline",
    r.flags.some(([id, src]) => id === "30.3" && /Gill/.test(src) && /Newgard/.test(src)), JSON.stringify(r.flags));
  check("BG7 the 90 mm Hg line in brain injury is flagged against the EPIC studies",
    r.flags.some(([id, src]) => id === "30.5" && /JAMA Surg 2017/.test(src) && /JAMA Surg 2019/.test(src)), JSON.stringify(r.flags));
  check("BG8 the routine long board is flagged against the joint position statement",
    r.flags.some(([id, src]) => id === "30.7" && /Fischer/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BG9 pressure goes around a depressed skull fracture, not on it", r.depressed.some((t) => /around the edges/.test(t)), r.depressed.join(""));
  check("BG10 GCS components are scored correctly",
    JSON.stringify(Object.values(r.gcs)) === JSON.stringify(["s4", "s6", "s2", "s1"]), JSON.stringify(r.gcs));
  check("BG11 eyes to pain, moaning, withdrawing is GCS 8", r.gcs8.some((t) => /^8/.test(t)), r.gcs8.join(""));
  check("BG12 no safe line at 90 mm Hg in brain injury", r.bp.some((t) => /no safe line at 90/.test(t)), r.bp.join(""));
  check("BG13 SpO2 90% or higher and normal EtCO2; no hyperventilation, no drift to 85",
    JSON.stringify(Object.values(r.targets)) === JSON.stringify(["ok", "wrong", "ok", "wrong"]), JSON.stringify(r.targets));
  check("BG14 adults are ventilated about once every 6 seconds", r.rate.some((t) => /every 6 seconds/.test(t)), r.rate.join(""));
  check("BG15 neurogenic shock is slow and warm; hemorrhagic is fast and cool",
    JSON.stringify(Object.values(r.shock)) === JSON.stringify(["neuro", "hemo", "neuro", "hemo"]), JSON.stringify(r.shock));
  check("BG16 spinal motion restriction is selective",
    r.smr["Midline neck tenderness"] === "yes" && r.smr["Alert, sober, no pain or tenderness, normal neuro exam, no distracting injury"] === "no", JSON.stringify(r.smr));
  check("BG17 a helmet comes off when it blocks the airway", r.helmet.some((t) => /two-person/.test(t)), r.helmet.join(""));
  check("BG18 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BG no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BH. Chapter 31, Chest Trauma ───────────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 31;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[31],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             ribs: rows("itm-31.2.003"), seal: right("itm-31.3.001"), burp: rows("itm-31.3.005"),
             tension: rows("itm-31.4.002"), hemo: rows("itm-31.5.002"), shockPattern: rows("itm-31.6.006"),
             cc: right("itm-31.7.001"), tamp: right("itm-31.6.001"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BH1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BH2 seventy-three items", r.items === 73, String(r.items));
  check("BH3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BH4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BH5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BH6 rib fractures in older adults are flagged against Bulger",
    r.flags.some(([id, src]) => id === "31.2" && /Bulger/.test(src)), JSON.stringify(r.flags));
  check("BH7 the three-sided dressing is flagged against Kheirabadi and TCCC",
    r.flags.some(([id, src]) => id === "31.3" && /Kheirabadi/.test(src) && /Butler/.test(src)), JSON.stringify(r.flags));
  check("BH8 commotio cordis survival is flagged against the Maron registry",
    r.flags.some(([id, src]) => id === "31.7" && /Heart Rhythm/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BH9 never tape the chest; support it and treat pain",
    r.ribs["Wrap tape tightly all the way around the chest"] === "wrong" && r.ribs["Treat pain per protocol so the patient can breathe deeply"] === "ok", JSON.stringify(r.ribs));
  check("BH10 an open chest wound gets a vented seal", r.seal.some((t) => /vented chest seal/.test(t)), r.seal.join(""));
  check("BH11 a worsening patient behind a seal gets it burped",
    r.burp["Worsening breathing, falling SpO2 and blood pressure"] === "burp" && r.burp["Bagging becomes much harder"] === "burp", JSON.stringify(r.burp));
  check("BH12 tension means distended neck veins with low pressure; simple has stable pressure",
    JSON.stringify(Object.values(r.tension)) === JSON.stringify(["simple", "tension", "tension", "simple"]), JSON.stringify(r.tension));
  check("BH13 shock with flat neck veins points to hemothorax",
    r.hemo["Shock with flat neck veins"] === "hemo" && r.hemo["Shock with distended neck veins"] === "tens", JSON.stringify(r.hemo));
  check("BH14 neck veins and breath sounds separate tamponade, tension and hemothorax",
    JSON.stringify(Object.values(r.shockPattern)) === JSON.stringify(["tamp", "tens", "hemo"]), JSON.stringify(r.shockPattern));
  check("BH15 commotio cordis gets CPR and the AED at once", r.cc.some((t) => /AED immediately/.test(t)), r.cc.join(""));
  check("BH16 tamponade: equal breath sounds with distended neck veins", r.tamp.some((t) => /tamponade/i.test(t)), r.tamp.join(""));
  check("BH17 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BH no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BI. Chapter 32, Abdominal and Genitourinary Trauma ───────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 32;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[32],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             exam: rows("itm-32.2.002"), spleen: right("itm-32.3.001"), wounds: right("itm-32.4.001"),
             evis: right("itm-32.5.001"), evisNot: right("itm-32.5.003"), preg: right("itm-32.7.001"),
             displace: rows("itm-32.7.005"), genital: right("itm-32.6.003"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BI1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BI2 seventy-three items", r.items === 73, String(r.items));
  check("BI3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BI4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BI5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BI6 the soft abdomen is flagged against the JAMA exam review",
    r.flags.some(([id, src]) => id === "32.2" && /Nishijima/.test(src)), JSON.stringify(r.flags));
  check("BI7 entrance and exit labels are flagged against Collins and Lantz",
    r.flags.some(([id, src]) => id === "32.4" && /Collins/.test(src)), JSON.stringify(r.flags));
  check("BI8 minor trauma in pregnancy is flagged against the EAST guideline",
    r.flags.some(([id, src]) => id === "32.7" && /Barraco/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BI9 the seat belt sign raises risk; a nontender abdomen does not rule it out",
    r.exam["Seat belt sign"] === "raise" && r.exam["No abdominal tenderness"] === "nolower", JSON.stringify(r.exam));
  check("BI10 left shoulder tip pain points to the spleen", r.spleen.some((t) => /spleen/.test(t)), r.spleen.join(""));
  check("BI11 gunshot wounds are described, not labeled", r.wounds.some((t) => /describe each wound/.test(t)), r.wounds.join(""));
  check("BI12 eviscerated bowel stays out, moist and covered",
    r.evis.some((t) => /Leave the bowel outside/.test(t) && /moist/.test(t)) && r.evisNot.some((t) => /Push the organs back/.test(t)), r.evis.join("") + "|" + r.evisNot.join("|"));
  check("BI13 never pack the vagina or tourniquet the penis", !r.genital.some((t) => /Pack the vagina/.test(t)), r.genital.join("|"));
  check("BI14 trauma after 20 weeks means fetal monitoring", r.preg.some((t) => /20 weeks/.test(t) && /monitoring/.test(t)), r.preg.join(""));
  check("BI15 during CPR in pregnancy the uterus is displaced by hand",
    r.displace["In cardiac arrest, receiving CPR"] === "manual", JSON.stringify(r.displace));
  check("BI16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BI no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BJ. Chapter 33, Orthopedic Trauma ─────────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 33;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[33],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             open: right("itm-33.1.001"), realign: right("itm-33.3.001"), rock: right("itm-33.4.001"),
             binder: right("itm-33.5.001"), traction: rows("itm-33.6.002"), hip: right("itm-33.6.001"),
             knee: right("itm-33.7.001"), intTraction: right("itm-33.INT.004"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BJ1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BJ2 seventy-three items", r.items === 73, String(r.items));
  check("BJ3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BJ4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BJ5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BJ6 springing the pelvis is flagged against Shlamovitz",
    r.flags.some(([id, src]) => id === "33.4" && /Shlamovitz/.test(src)), JSON.stringify(r.flags));
  check("BJ7 binder placement is flagged against Bonner",
    r.flags.some(([id, src]) => id === "33.5" && /Bonner/.test(src)), JSON.stringify(r.flags));
  check("BJ8 the reduced knee dislocation is flagged against Medina",
    r.flags.some(([id, src]) => id === "33.7" && /Medina/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BJ9 any wound over a fracture makes it open", r.open.some((t) => /open fracture/i.test(t)), r.open.join(""));
  check("BJ10 a pulseless angulated shaft fracture is gently realigned", r.realign.some((t) => /gentle traction/.test(t)), r.realign.join(""));
  check("BJ11 the pelvis is not rocked", r.rock.some((t) => /misses most unstable fractures/.test(t)), r.rock.join(""));
  check("BJ12 the binder goes over the greater trochanters", r.binder.some((t) => /greater trochanters/.test(t)), r.binder.join(""));
  check("BJ13 traction splints only for an isolated midshaft femur",
    JSON.stringify(Object.values(r.traction)) === JSON.stringify(["yes", "no", "no", "no"]), JSON.stringify(r.traction));
  check("BJ14 no traction splint for a hip fracture", r.hip.some((t) => /^No/.test(t)), r.hip.join(""));
  check("BJ15 a reduced knee dislocation with a pulse still needs urgent evaluation", r.knee.some((t) => /urgent evaluation/.test(t)), r.knee.join(""));
  check("BJ16 a pelvic fracture rules out the traction splint", r.intTraction.some((t) => /^No/.test(t) && /pelvic/.test(t)), r.intTraction.join(""));
  check("BJ17 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BJ no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BK. Chapter 34, Environmental Emergencies ─────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 34;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[34],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             hypo: right("itm-34.2.001"), frost: right("itm-34.3.001"), hs: right("itm-34.4.001"),
             cool: rows("itm-34.5.002"), coolFirst: right("itm-34.5.001"), drown: right("itm-34.6.001"),
             drownFacts: rows("itm-34.6.002"), spine: right("itm-34.7.001"), snake: rows("itm-34.8.002"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BK1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BK2 seventy-three items", r.items === 73, String(r.items));
  check("BK3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BK4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BK5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BK6 ice packs en route for heat stroke are flagged against the 2018 consensus",
    r.flags.some(([id, src]) => id === "34.5" && /Belval/.test(src)), JSON.stringify(r.flags));
  check("BK7 compression-only CPR for drowning is flagged against the 2024 AHA/AAP update",
    r.flags.some(([id, src]) => id === "34.6" && /Circulation 2024/.test(src)), JSON.stringify(r.flags));
  check("BK8 routine collars for submersion are flagged against Watson",
    r.flags.some(([id, src]) => id === "34.7" && /Watson/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BK9 a hypothermic patient is handled gently and kept horizontal", r.hypo.some((t) => /Gently and horizontally/.test(t)), r.hypo.join(""));
  check("BK10 frostbite is not thawed if it can refreeze", r.frost.some((t) => /^No/.test(t) && /refreeze/.test(t)), r.frost.join(""));
  check("BK11 confusion, not dry skin, defines heat stroke", r.hs.some((t) => /confusion/.test(t)), r.hs.join(""));
  check("BK12 cold-water immersion is best; ice packs alone are too slow",
    r.cool["Cold-water immersion of the body up to the neck"] === "best" && r.cool["Ice packs to the armpits and groin"] === "poor", JSON.stringify(r.cool));
  check("BK13 heat stroke is cooled before transport", r.coolFirst.some((t) => /Cool first, transport second/.test(t)), r.coolFirst.join(""));
  check("BK14 drowning CPR includes rescue breaths", r.drown.some((t) => /rescue breaths/.test(t)), r.drown.join(""));
  check("BK15 no abdominal thrusts to drain water; everyone resuscitated goes to hospital",
    r.drownFacts["Abdominal thrusts should be used to drain water from the lungs"] === "f" && r.drownFacts["Anyone who needed resuscitation should go to the hospital"] === "t", JSON.stringify(r.drownFacts));
  check("BK16 ventilation is not delayed for a collar without a high-risk mechanism", r.spine.some((t) => /do not delay ventilation/.test(t)), r.spine.join(""));
  check("BK17 no ice, shock or snake capture for snakebite",
    r.snake["Apply ice to slow the venom"] === "wrong" && r.snake["Use an electric shock on the bite"] === "wrong" && r.snake["Remove rings and watches from the bitten limb"] === "ok", JSON.stringify(r.snake));
  check("BK18 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BK no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BL. Chapter 35, Obstetrics and Neonatal Care ─────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 35;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[35], section: A.series.section,
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             crown: right("itm-35.1.001"), postpartum: right("itm-35.2.001"), previa: rows("itm-35.3.002"),
             cord: right("itm-35.4.002"), prolapse: right("itm-35.5.001"), suction: right("itm-35.6.001"),
             air: right("itm-35.7.001"), hr: rows("itm-35.7.005"), lud: right("itm-35.8.001"),
             compress: right("itm-35.7.006"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BL1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BL2 seventy-three items", r.items === 73, String(r.items));
  check("BL3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BL4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BL5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BL6 routine newborn suctioning is flagged against the 2025 neonatal guideline",
    r.flags.some(([id, src]) => id === "35.6" && /Circulation 2025/.test(src)), JSON.stringify(r.flags));
  check("BL7 100% oxygen for newborn ventilation is flagged against Saugstad and the 2020 guideline",
    r.flags.some(([id, src]) => id === "35.7" && /Saugstad/.test(src) && /Aziz/.test(src)), JSON.stringify(r.flags));
  check("BL8 tilting during maternal CPR is flagged against the AHA statement",
    r.flags.some(([id, src]) => id === "35.8" && /Jeejeebhoy/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BL9 crowning with an urge to push means deliver on scene", r.crown.some((t) => /deliver here/.test(t)), r.crown.join(""));
  check("BL10 preeclampsia can follow delivery", r.postpartum.some((t) => /Postpartum preeclampsia/.test(t)), r.postpartum.join(""));
  check("BL11 painless bright bleeding is previa; a rigid painful uterus is abruption",
    JSON.stringify(Object.values(r.previa)) === JSON.stringify(["prev", "abr", "abr", "prev"]), JSON.stringify(r.previa));
  check("BL12 a vigorous baby's cord is clamped after at least 60 seconds", r.cord.some((t) => /at least 60 seconds/.test(t)), r.cord.join(""));
  check("BL13 a prolapsed cord: lift the baby off it, never push it back", r.prolapse.some((t) => /lift the baby off the cord/.test(t)), r.prolapse.join(""));
  check("BL14 no routine suctioning of newborns", r.suction.some((t) => /not recommended/.test(t)), r.suction.join(""));
  check("BL15 term newborns are ventilated on room air", r.air.some((t) => /room air/.test(t)), r.air.join(""));
  check("BL16 compressions only below 60 after effective ventilation",
    r.hr["50 after 30 seconds of effective ventilation"] === "cpr" && r.hr["Not breathing, heart rate 110"] === "ppv", JSON.stringify(r.hr));
  check("BL17 newborn compressions are 3 to 1 with two thumbs", r.compress.some((t) => /3 compressions to 1 breath/.test(t)), r.compress.join(""));
  check("BL18 maternal CPR: flat, with the uterus pushed left by hand", r.lud.some((t) => /flat/.test(t) && /by hand/.test(t)), r.lud.join(""));
  check("BL19 the series section reaches at least special patient populations", /Preparatory to (Special Patient Populations|EMS Operations)/.test(r.section), r.section);
  check("BL20 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BL no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BM. Chapter 36, Pediatric Emergencies ───────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 36;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[36],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             pat: rows("itm-36.2.003"), rate: right("itm-36.3.002"), bvm: right("itm-36.3.001"),
             choke: rows("itm-36.3.005"), ratio: right("itm-36.3.008"), croup: right("itm-36.4.001"),
             epi: right("itm-36.4.003"), sbp: rows("itm-36.6.003"), febrile: right("itm-36.7.001"),
             cpr: right("itm-36.INT.006"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BM1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BM2 seventy-three items", r.items === 73, String(r.items));
  check("BM3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BM4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BM5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BM6 early pediatric intubation is flagged against Gausche",
    r.flags.some(([id, src]) => id === "36.3" && /Gausche/.test(src)), JSON.stringify(r.flags));
  check("BM7 cool mist for croup is flagged against the Cochrane review",
    r.flags.some(([id, src]) => id === "36.4" && /CD002870/.test(src)), JSON.stringify(r.flags));
  check("BM8 fever treatment to prevent febrile seizures is flagged against the Cochrane review",
    r.flags.some(([id, src]) => id === "36.7" && /CD003031/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BM9 the triangle separates distress, failure and shock",
    JSON.stringify(Object.values(r.pat)) === JSON.stringify(["distress", "failure", "shock"]), JSON.stringify(r.pat));
  check("BM10 a child with a pulse is ventilated once every 2 to 3 seconds", r.rate.some((t) => /every 2 to 3 seconds/.test(t)), r.rate.join(""));
  check("BM11 effective bag-mask ventilation is not interrupted for a device", r.bvm.some((t) => /no better survival/.test(t)), r.bvm.join(""));
  check("BM12 infants get back slaps and chest thrusts; children abdominal thrusts",
    JSON.stringify(Object.values(r.choke)) === JSON.stringify(["infant", "child", "cough"]), JSON.stringify(r.choke));
  check("BM13 two-rescuer child CPR is 15 to 2", r.ratio.includes("15 to 2"), r.ratio.join(""));
  check("BM14 croup is calmed, not misted", r.croup.some((t) => /probably does not help/.test(t)), r.croup.join(""));
  check("BM15 never look in the throat in epiglottitis", r.epi.some((t) => /Do not look in the throat/.test(t)), r.epi.join("|"));
  check("BM16 pediatric hypotension uses 70 plus twice the age",
    JSON.stringify(Object.values(r.sbp)) === JSON.stringify(["low", "ok", "low", "ok"]), JSON.stringify(r.sbp));
  check("BM17 fever treatment does not prevent another febrile seizure", r.febrile.some((t) => /do not prevent/.test(t)), r.febrile.join(""));
  check("BM18 compressions start below 60 with poor perfusion", r.cpr.some((t) => /chest compressions/.test(t)), r.cpr.join(""));
  check("BM19 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BM no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BN. Chapter 37, Geriatric Emergencies ───────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 37;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[37],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             delirium: rows("itm-37.3.002"), lift: right("itm-37.4.001"), abuse: right("itm-37.6.001"),
             sepsis: right("itm-37.7.001"), dnr: right("itm-37.8.004"), doc: rows("itm-37.8.005"),
             meds: rows("itm-37.2.003"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BN1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BN2 seventy-three items", r.items === 73, String(r.items));
  check("BN3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BN4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BN5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BN6 missed delirium is flagged against Han",
    r.flags.some(([id, src]) => id === "37.3" && /Han JH/.test(src)), JSON.stringify(r.flags));
  check("BN7 the uninjured lift assist is flagged against Leggatt",
    r.flags.some(([id, src]) => id === "37.4" && /Leggatt/.test(src)), JSON.stringify(r.flags));
  check("BN8 elder abuse prevalence is flagged against the 2017 meta-analysis",
    r.flags.some(([id, src]) => id === "37.6" && /Yon/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BN9 delirium is acute and fluctuating; dementia is gradual",
    JSON.stringify(Object.values(r.delirium)) === JSON.stringify(["del", "dem", "del", "dem"]), JSON.stringify(r.delirium));
  check("BN10 lift-assist patients often return within two weeks", r.lift.some((t) => /within two weeks/.test(t)), r.lift.join(""));
  check("BN11 about one in six older adults experience abuse", r.abuse.some((t) => /one in six/.test(t)), r.abuse.join(""));
  check("BN12 sepsis in older adults may come without fever", r.sepsis.some((t) => /Sepsis/.test(t) && /low temperature/.test(t)), r.sepsis.join(""));
  check("BN13 a DNR order is not do-not-treat", r.dnr.some((t) => /does not mean withholding other care/.test(t)), r.dnr.join(""));
  check("BN14 resuscitate without a valid document",
    r.doc["Family says “she wouldn’t want CPR” but no document exists"] === "start" || r.doc["Family says \"she wouldn’t want CPR\" but no document exists"] === "start", JSON.stringify(r.doc));
  check("BN15 beta-blockers mask fast heart rate; blood thinners raise bleeding",
    r.meds["Beta-blocker"] === "bb" && r.meds["Blood thinner"] === "ac", JSON.stringify(r.meds));
  check("BN16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BN no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BO. Chapter 38, Patients With Special Challenges ─────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 38;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[38],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             interp: right("itm-38.1.001"), obese: right("itm-38.3.001"), ad: right("itm-38.4.001"),
             adActions: rows("itm-38.4.005"), trach: right("itm-38.5.001"), lary: right("itm-38.5.003"),
             vad: right("itm-38.6.001"), perf: rows("itm-38.6.003"), k: right("itm-38.7.001"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BO1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BO2 seventy-three items", r.items === 73, String(r.items));
  check("BO3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BO4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BO5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BO6 family interpreters are flagged against Flores",
    r.flags.some(([id, src]) => id === "38.1" && /Flores/.test(src)), JSON.stringify(r.flags));
  check("BO7 the blocked tracheostomy is flagged against the National Tracheostomy Safety Project",
    r.flags.some(([id, src]) => id === "38.5" && /Tracheostomy Safety Project/.test(src)), JSON.stringify(r.flags));
  check("BO8 no compressions on an LVAD is flagged against the AHA statement",
    r.flags.some(([id, src]) => id === "38.6" && /Peberdy/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BO9 a trained interpreter, not a child", r.interp.some((t) => /trained interpreter/.test(t)), r.interp.join(""));
  check("BO10 severe obesity: keep the patient upright", r.obese.some((t) => /sitting up or ramped/.test(t)), r.obese.join(""));
  check("BO11 autonomic dysreflexia is named and usually bladder or bowel", r.ad.some((t) => /Autonomic dysreflexia/.test(t)), r.ad.join(""));
  check("BO12 dysreflexia: never lay flat; fix the catheter",
    r.adActions["Lay the patient flat"] === "wrong" && r.adActions["Straighten a kinked catheter tube"] === "ok", JSON.stringify(r.adActions));
  check("BO13 a blocked trach is removed, not forced", r.trach.some((t) => /remove the tube/.test(t)), r.trach.join(""));
  check("BO14 a laryngectomy patient is oxygenated through the stoma only", r.lary.some((t) => /not the face/.test(t)), r.lary.join("|"));
  check("BO15 an unresponsive LVAD patient without perfusion gets compressions", r.vad.some((t) => /start chest compressions/.test(t)), r.vad.join(""));
  check("BO16 an alert LVAD patient without a pulse is perfusing",
    r.perf["Alert and talking, no palpable pulse, pump humming"] === "ok" && r.perf["Unresponsive, Doppler mean pressure below 50"] === "bad", JSON.stringify(r.perf));
  check("BO17 missed dialysis means high potassium", r.k.some((t) => /potassium/.test(t)), r.k.join(""));
  check("BO18 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BO no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BP. Chapter 39, Transport Operations ─────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 39;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    const all = A.series.items.filter((x) => x.chapter === 35 || x.chapter === 36);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[39], section: A.series.section,
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             intersection: right("itm-39.2.001"), ls: right("itm-39.3.001"), belt: right("itm-39.4.001"),
             newborn: right("itm-39.5.001"), park: right("itm-39.6.001"), heli: right("itm-39.8.002"),
             croupLap: A.itemById("itm-36.4.007").stem,
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BP1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BP2 seventy-three items", r.items === 73, String(r.items));
  check("BP3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BP4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BP5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BP6 routine lights and siren are flagged against Watanabe, Hunt and the joint statement",
    r.flags.some(([id, src]) => id === "39.3" && /Watanabe/.test(src) && /Hunt/.test(src) && /Kupas/.test(src)), JSON.stringify(r.flags));
  check("BP7 unbelted providers are flagged against Becker",
    r.flags.some(([id, src]) => id === "39.4" && /Becker/.test(src)), JSON.stringify(r.flags));
  check("BP8 children in arms are flagged against the NHTSA recommendations",
    r.flags.some(([id, src]) => id === "39.5" && /DOT HS 811 677/.test(src)), JSON.stringify(r.flags));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BP9 stop at a red light and clear lane by lane", r.intersection.some((t) => /complete stop/.test(t)), r.intersection.join(""));
  check("BP10 lights and siren only when minutes truly matter", r.ls.some((t) => /only when minutes truly matter/.test(t)), r.ls.join(""));
  check("BP11 the patient compartment is the riskiest place unbelted", r.belt.some((t) => /patient compartment/.test(t)), r.belt.join(""));
  check("BP12 never transport a child in arms or on a lap", r.newborn.some((t) => /Never transport a child/.test(t)), r.newborn.join(""));
  check("BP13 park downstream with the engine blocking", r.park.some((t) => /Downstream/.test(t)), r.park.join(""));
  check("BP14 approach a helicopter from the front, never the uphill side",
    r.heli.some((t) => /from the front/.test(t)) && r.heli.some((t) => /uphill/.test(t)), r.heli.join("|"));
  check("BP15 the croup chapter no longer puts a child on a lap for transport", !/lap during transport/.test(r.croupLap), r.croupLap);
  check("BP16 the series section reaches EMS operations", /Preparatory to EMS Operations/.test(r.section), r.section);
  check("BP17 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BP no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BQ. Chapter 40, Extrication, Special Rescue and Hazardous Materials ─ */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 40;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[40],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             airbag: right("itm-40.2.001"), self: right("itm-40.3.001"), confined: right("itm-40.4.001"),
             hazmat: right("itm-40.5.001"), zone: right("itm-40.6.001"), decon: right("itm-40.7.001"),
             steps: A.itemById("itm-40.7.002").options.map((o) => o.text), op: right("itm-40.8.001"),
             ppe: rows("itm-40.6.003"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BQ1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BQ2 seventy-three items", r.items === 73, String(r.items));
  check("BQ3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BQ4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BQ5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BQ6 equipment-aided extrication of stable patients is flagged against the biomechanical studies",
    r.flags.some(([id, src]) => id === "40.3" && /Dixon/.test(src) && /s13049-022-00996-5/.test(src)), JSON.stringify(r.flags));
  check("BQ7 water-first decontamination is flagged against PRISM",
    r.flags.some(([id, src]) => id === "40.7" && /PRISM/.test(src)), JSON.stringify(r.flags));
  check("BQ8 exactly two flags in this chapter, none invented", r.flags.length === 2, String(r.flags.length));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BQ9 stay out of the path of undeployed airbags", r.airbag.some((t) => /out of the path/.test(t)), r.airbag.join(""));
  check("BQ10 stable alert patients may self-extricate", r.self.some((t) => /self-extrication/.test(t)), r.self.join(""));
  check("BQ11 never enter a confined space after a collapsed worker", r.confined.some((t) => /Stop the coworker/.test(t)), r.confined.join(""));
  check("BQ12 hazmat: upwind, uphill, binoculars and the guidebook", r.hazmat.some((t) => /upwind and uphill/.test(t) && /Emergency Response Guidebook/.test(t)), r.hazmat.join(""));
  check("BQ13 EMS cares for patients in the cold zone", r.zone.some((t) => /cold zone/.test(t)), r.zone.join(""));
  check("BQ14 decontamination begins with disrobing and dry blotting", r.decon.some((t) => /disrobing and dry decontamination/.test(t)), r.decon.join(""));
  check("BQ15 the decontamination sequence is disrobe, blot, rinse", /Disrobe/.test(r.steps[1]) && /Blot/.test(r.steps[2]) && /Rinse/.test(r.steps[3]), JSON.stringify(r.steps));
  check("BQ16 pesticide poisoning is a cholinergic toxidrome", r.op.some((t) => /cholinergic/.test(t)), r.op.join(""));
  check("BQ17 protective equipment levels A to D are matched",
    JSON.stringify(Object.values(r.ppe)) === JSON.stringify(["A", "B", "C", "D"]), JSON.stringify(r.ppe));
  check("BQ18 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BQ no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BR. Chapter 41, Incident Management ──────────────────────────────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 41;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[41],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             span: right("itm-41.1.004"), first: right("itm-41.4.001"), start: rows("itm-41.5.003"),
             jump: right("itm-41.5.004"), lsi: right("itm-41.6.001"), spread: right("itm-41.7.001"),
             sections: rows("itm-41.2.003"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BR1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BR2 seventy-three items", r.items === 73, String(r.items));
  check("BR3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BR4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BR5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BR6 START accuracy is flagged against Kahn",
    r.flags.some(([id, src]) => id === "41.5" && /Kahn/.test(src)), JSON.stringify(r.flags));
  check("BR7 no treatment in triage is flagged against the core criteria",
    r.flags.some(([id, src]) => id === "41.6" && /Lerner/.test(src) && /FICEMS/.test(src)), JSON.stringify(r.flags));
  check("BR8 exactly two flags in this chapter", r.flags.length === 2, String(r.flags.length));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BR9 span of control is about 3 to 7", r.span.some((t) => /3 to 7/.test(t)), r.span.join(""));
  check("BR10 the first unit takes command before treating", r.first.some((t) => /Establish command/.test(t)), r.first.join(""));
  check("BR11 START categories are right",
    JSON.stringify(Object.values(r.start)) === JSON.stringify(["green", "red", "black", "yellow", "red"]), JSON.stringify(r.start));
  check("BR12 JumpSTART gives 5 rescue breaths to an apneic child with a pulse", r.jump.some((t) => /5 rescue breaths/.test(t)), r.jump.join(""));
  check("BR13 lifesaving interventions come before the tag", r.lsi.some((t) => /before the triage category/.test(t)), r.lsi.join(""));
  check("BR14 patients are spread across hospitals", r.spread.some((t) => /Distribute patients/.test(t)), r.spread.join(""));
  check("BR15 the four general staff sections are matched",
    JSON.stringify(Object.values(r.sections)) === JSON.stringify(["ops", "plan", "log", "fin"]), JSON.stringify(r.sections));
  check("BR16 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BR no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

/* ── BS. Chapter 42, Terrorism Response and Disaster Management ───────── */
{ const p = await open();
  const r = await p.evaluate(() => {
    const A = window.AEMT;
    const ch = (x) => x.chapter === 42;
    const right = (id) => (A.itemById(id).options || []).filter((o) => o.correct).map((o) => o.text);
    const wrong = (id) => (A.itemById(id).options || []).filter((o) => !o.correct).map((o) => o.text);
    const rows = (id) => Object.fromEntries((A.itemById(id).rows || []).map((x) => [x.label, x.answer]));
    const blocks = A.series.blocks.filter(ch);
    return { blocks: blocks.length, items: A.series.items.filter(ch).length,
             meta: A.series.chapter_meta[42],
             noEnables: A.series.objectives.filter(ch).filter((o) => !o.enables).map((o) => o.id),
             noSource: A.series.items.filter(ch).filter((i) => !i.source_ref).map((i) => i.id),
             flags: blocks.filter((b) => b.evidence_flag).map((b) => [b.id, b.evidence_flag.source_ref]),
             second: right("itm-42.2.001"), warm: right("itm-42.3.001"), threat: right("itm-42.3.002"),
             rad: right("itm-42.5.001"), radRows: rows("itm-42.5.005"), nerve: right("itm-42.6.001"),
             spread: right("itm-42.7.003"), notSpread: wrong("itm-42.7.003"),
             bodies: right("itm-42.8.001"), pfa: rows("itm-42.8.003"),
             text: JSON.stringify(blocks) + JSON.stringify(A.series.items.filter(ch)) };
  });
  check("BS1 eight teaching blocks and an integration block", r.blocks === 9, String(r.blocks));
  check("BS2 seventy-three items", r.items === 73, String(r.items));
  check("BS3 authored and released, not seed", r.meta.seed === false && r.meta.review_status === "released");
  check("BS4 every objective names what it enables", r.noEnables.length === 0, r.noEnables.join(","));
  check("BS5 every item cites a source", r.noSource.length === 0, r.noSource.join(","));
  check("BS6 waiting for a fully secure scene is flagged against the Hartford Consensus",
    r.flags.some(([id, src]) => id === "42.3" && /Jacobs/.test(src)), JSON.stringify(r.flags));
  check("BS7 decontamination before care is flagged against REAC/TS and REMM",
    r.flags.some(([id, src]) => id === "42.5" && /REAC\/TS/.test(src) && /REMM/.test(src)), JSON.stringify(r.flags));
  check("BS8 bodies causing epidemics is flagged against Morgan",
    r.flags.some(([id, src]) => id === "42.8" && /Morgan/.test(src)), JSON.stringify(r.flags));
  check("BS9 exactly three flags in this chapter", r.flags.length === 3, String(r.flags.length));
  // Facts a learner will act on: these have to be right, not merely present.
  check("BS10 responders stage away from a possible secondary device", r.second.some((t) => /secondary device/.test(t) && /stage away/.test(t)), r.second.join(""));
  check("BS11 warm-zone entry is with law enforcement protection, not alone",
    r.warm.length === 1 && /law enforcement protection/.test(r.warm[0]), r.warm.join(""));
  check("BS12 THREAT starts with threat suppression and ends with transport",
    /Threat suppression/.test(r.threat[0]) && /Transport/.test(r.threat[r.threat.length - 1]), r.threat.join("|"));
  check("BS13 life-saving care comes before radiological decontamination", r.rad.some((t) => /Life-saving care comes first/.test(t)), r.rad.join(""));
  check("BS14 an exposed patient is not radioactive and scrubbing is harmful",
    JSON.stringify(Object.values(r.radRows)) === JSON.stringify(["t", "f", "t", "t"]), JSON.stringify(r.radRows));
  check("BS15 the nerve agent picture is a cholinergic toxidrome", r.nerve.some((t) => /cholinergic/.test(t)), r.nerve.join(""));
  check("BS16 anthrax and botulinum toxin are not contagious",
    r.notSpread.some((t) => /Anthrax/.test(t)) && r.notSpread.some((t) => /Botulinum/.test(t)) && !r.spread.some((t) => /Anthrax|Botulinum/.test(t)), r.spread.join("|"));
  check("BS17 bodies from natural disasters do not cause epidemics", r.bodies.some((t) => /do not cause epidemics/.test(t)), r.bodies.join(""));
  check("BS18 psychological first aid does not force retelling of trauma",
    JSON.stringify(Object.values(r.pfa)) === JSON.stringify(["t", "f", "t", "t"]), JSON.stringify(r.pfa));
  check("BS19 no Kansas or AMR KC specific is asserted in the base chapter",
    !/Kansas|AMR KC/i.test(r.text.replace(/ks-amr-kc/g, "")));
  check("BS no errors", p._errs.length === 0, p._errs.join("|"));
  await p.context().close(); }

await browser.close();
site.close();
console.log(`\n==== ${PASS} passed, ${FAIL} failed ====`);
if (fails.length) console.log("FAILURES:\n - " + fails.join("\n - "));
process.exit(FAIL ? 1 : 0);
