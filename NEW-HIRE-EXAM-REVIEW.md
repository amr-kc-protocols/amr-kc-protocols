# New Hire Exit Exam: accuracy and validity review (December 2026)

Scope: the 61 questions in `new-hire-exam-bank.js`, checked on 2026-12-06 against:

- `protocols-2026.pdf` (178 pages), for the 39 protocol questions;
- the AMR Kansas Standard Operating Guidelines, updated 4/1/2026, for the 22 SOG questions. Only the KC Metro, Cass County and all-Kansas sections were used.

Page numbers are PDF pages.

## Method

For every question:

1. **Keyed answer.** Found the sentence in the source that makes it right, and confirmed it applies at the level being tested.
2. **Wrong options.** Confirmed each is wrong under the same source, so no option could be argued as a second right answer.
3. **Explanation.** Checked every fact in it against the source. Where it said more than the source does, it was cut back.
4. **Reference and link.** Checked that the SOG or protocol cited is the one the fact comes from, and that "Open the protocol at page N" opens the page the answer is on.

The protocol checks are now automated. `test/newhireexam.evidence.mjs` lists the 66 source sentences for the 39 protocol questions, and `test/newhireexam.test.mjs` reads the PDF with the app's own pdf.js and fails if any sentence is no longer on its page. Breaking one page link and one dose on purpose made the test fail on both.

## Results

**All 61 keyed answers are correct.** No question has a second defensible answer.

### Fixed in this review

| Question | Problem | Fix |
|---|---|---|
| Needlestick: evaluation within 2 hours (TP06) | Linked to p.166 (where TP06 starts); the 2-hour rule is on p.167 | Link to p.167 |
| EMT fluid bolus (III-20) | Linked to the scope page (p.11); "may not … administer a bolus independently" is on p.71 | Link to p.71; III-20 cited first |
| AEMT fentanyl maximum 200 mcg (III-10) | Linked to p.63; the dose is on p.64 | Link to p.64 |
| AEMT nitroglycerin, RV infarction (III-16) | Linked to p.67; the contraindication is on p.68 | Link to p.68 |
| AEMT D10 dose and 5-minute recheck (III-7) | Linked to p.61; the dose is on p.62 | Link to p.62 |
| AEMT lidocaine for IO pain (III-13) | Linked to p.65; the IO dose is on p.66 | Link to p.66 |
| Cardioversion energies (V-15) | Linked to p.101; the energies are on p.102 | Link to p.102 |
| Pacing capture and output (V-16) | Linked to p.102; capture and output steps are on p.103 | Link to p.103 |
| Two failed laryngoscopy attempts (V-4) | Linked to p.87; the two-attempt limit and no-RSI rule are on p.88 | Link to p.88 |
| Magnesium toxicity, patellar reflex (III-14) | Linked to p.66; the sentence is on p.67 | Link to p.67 |
| Post-ROSC ventilator settings (II-8) | Linked to p.26; the settings are on p.27 | Link to p.27 |
| AEMT fentanyl explanation | Said to keep naloxone at hand; III-10 doesn't say that (Section IV-B does, for fentanyl drips) | Cut to what III-10 says: check SpO2, RR, BP and mental status after each dose |
| Ketamine explanation | Called midazolam "the only behavioral sedation agent"; the PDF doesn't say "only" | Now: behavioral sedation is midazolam, Paramedic only (III-11) |
| Norepinephrine titration explanation | Paraphrased the diversion rule loosely | Now quotes IV-C and Appendix C: persistent hypotension at maximum rate means diversion; don't delay diversion for DMO when the patient is critically unstable |
| Maternal/fetal stem | Said "OPRMC team"; SOG 412 says Overland Park Regional | Matches SOG 412 |

Separately, in the same branch: the Protocol Quiz taught that EMTs give epinephrine "by autoinjector or IM". III-8 says auto-injector only, and the quiz now does too.

### For the Medical Director

1. **Titrating to the transport defaults.** Section IV (p.73) lists "transport defaults" (MAP ≥65 and others) to use unless the sending physician gives other parameters. Section IV-C (p.75) says Paramedics titrate only with an explicit sending-physician order, and otherwise need DMO. The exam teaches p.75: the MAP 65 default is a target, not an order to titrate. A careful reader could take p.73 the other way. Consider one sentence on p.73 saying the defaults don't by themselves authorize titration.
2. **Oral glucose dose (III-23).** One EMT question uses 15–25 g, recheck in 15 minutes, repeat once. The November review lists this dose as awaiting sign-off. If it changes, the question and its evidence entry change with it, and the test will flag it.

## Validity

- **Content.** Every level gets the same 18 operations questions and 7 patient care policy questions, then questions on its own scope. Paramedics also get controlled substances and maternal/fetal transport. Nothing asks a level about care it can't give, except to test that it can't (for example, an EMT and a chest tube).
- **Item writing.** One best answer, four options, no "all/none of the above". Options and question order are shuffled each attempt. The right answer is the longest option in 12 of 61 questions and the shortest in 10, so length gives nothing away; the test holds this.
- **Pass mark.** 80%, rounded up: 28 of 35, 29 of 36, 32 of 40.
- **Limits.** This is a content review, not a psychometric one. There is no difficulty or discrimination data, because results aren't collected anywhere; only the certificates reach the Clinical Educator. After a few classes, the questions most often missed (from what new hires report, or a short tally) are the ones to look at first. The repo is public, so the answers can be read on GitHub; the exam suits learning, not high-stakes testing.
