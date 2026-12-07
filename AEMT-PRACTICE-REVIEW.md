# AEMT Midterm Practice: accuracy and validity review (December 2026)

Scope: the questions in `aemt-practice-bank.js`, reviewed on 2026-12-07. The 123 questions first written were reviewed one by one, and 4 were added during the review, for 127 in all.

The practice exam prepares students for the AEMT course midterm (195 questions from the publisher's test bank, 20 chapters). Its questions are original. The midterm's questions aren't in this repository, and neither is its answer key.

## Method

For every question:

1. **Keyed answer.** Checked against the guideline, trial or standard curriculum fact that decides it, at the AEMT level.
2. **Wrong options.** Checked that each is wrong under the same source, so no option can be argued as a second right answer.
3. **Explanation.** Checked every fact in it. Where it named a trial or guideline, checked that the trial says what the explanation claims, and that the evidence is described at its real strength: randomized trial, observational study, small study, or consensus.
4. **AMR KC protocols.** Where the topic is in `protocols-2026.pdf`, checked that the exam doesn't teach something the protocol contradicts.
5. **Originality.** Compared every question and its options with the midterm text for any run of six words in a row. The midterm text was used only for this check, outside the repository.

Three guideline facts were confirmed against the published sources during the review:

- The 2025 AHA Pediatric BLS guideline removed two-finger infant compressions, in favor of the heel of one hand or two-thumb encircling ([AHA, Part 6: Pediatric BLS](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/pediatric-basic-life-support)).
- The 2014 AHA/ACC NSTE-ACS guideline says not to give nitrates within 24 hours of sildenafil or vardenafil, or 48 hours of tadalafil (Class III: Harm) ([AAFP summary](https://www.aafp.org/pubs/afp/issues/2015/0715/p151.html)).
- NICE head injury guidance (NG232, 2023) says to *consider* a CT within 8 hours for anyone on an anticoagulant, DOACs included ([NICE imaging algorithm](https://nice.org.uk/guidance/ng232/resources/imaging-algorithm-pdf-13061125549)).

## Results

**All keyed answers are correct.** After one change (cardio-3, below), no question has a second defensible answer.

**No six-word run is shared with the midterm.** Before the review, one standard clinical phrase was; that stem was reworded.

### Fixed in this review

| Question | Problem | Fix |
|---|---|---|
| cardio-3, nitroglycerin contraindication | The distractor "heart rate of 98" sat just under the older ACC/AHA caution for a heart rate over 100 | Changed to 88. The explanation now mentions the heart rate caution, and that AMR KC holds nitroglycerin below an SBP of 100 (III-16) |
| wellness-1, stress after a bad call | Said debriefing "doesn't prevent PTSD and may make some people worse," without saying what the trials studied | Now: single-session psychological debriefing isn't recommended to prevent PTSD; a Cochrane review found no benefit and some harm; WHO and NICE advise against it |
| pharm-4, nitrates and tadalafil | Left vardenafil out of the 24-hour window and didn't say how strong the recommendation is | Names sildenafil and vardenafil (24 hours) and tadalafil (48 hours), Class III: Harm, 2014 AHA/ACC |
| endo-5, head injury on apixaban | Said NICE "recommends a CT scan"; NG232 says "consider," and now covers DOACs | Matches NG232 |
| bls-2, infant CPR | Said a single rescuer uses two thumbs or the heel of one hand, a split the 2025 guideline doesn't make | Says two-finger was dropped because it often doesn't reach the needed depth; use two thumbs or the heel of one hand |
| comm-5, interpreters | "Studies of hospital encounters" overstated one study of recorded pediatric clinic visits | Describes that study |
| meds-1, IM epinephrine site | Didn't say the thigh-versus-arm evidence is a small study in healthy volunteers | Says so |
| endo-1, D10 | "About as fast as D50"; in the trial D10 was a little slower | "Nearly as fast"; a small randomized trial and observational studies |
| medical-2, value of the history | "About three-quarters"; the two studies found 76% and 82% | "Three-quarters or more" |
| cardio-4, MI without chest pain | Said these patients died more "because care was delayed" | The registry showed they less often got standard treatments |
| airway-6, supraglottic airways | Ended on a claim the trials don't test ("placing one well matters more than which device") | "A well-placed supraglottic airway is a sound choice in cardiac arrest" |
| cardio-2, oxygen in ACS | "Check your protocol's threshold" | Names the AMR KC threshold, below 94% |

### Added in this review

The first draft was light on four chapters compared with the midterm, so four questions were added: hand hygiene for C. difficile (wellness), "-ostomy" (terminology), anchoring on "intoxicated" (medical overview, a reasoning error), and onset in OPQRST (medical overview).

## Validity

### Content: follows the midterm's blueprint

Each chapter's share of the bank is within 2 questions of its share of the midterm. The **Mixed 50** set is drawn to the midterm's own chapter weights, which are stored as `mid` on each chapter, so a mixed set looks like the midterm in miniature. `test/aemtpractice.test.mjs` holds both.

| Chapter | Midterm (195) | Practice (127) |
|---|---|---|
| Workforce safety & wellness | 10 | 6 |
| Medical, legal & ethical issues | 11 | 6 |
| Communication & documentation | 9 | 5 |
| Medical terminology | 10 | 6 |
| Lifting & moving patients | 6 | 4 |
| Anatomy & physiology | 10 | 7 |
| Pathophysiology | 10 | 6 |
| Life span development | 11 | 6 |
| Patient assessment | 8 | 6 |
| Airway & ventilation | 10 | 8 |
| Principles of pharmacology | 9 | 6 |
| Medication administration & IV therapy | 12 | 8 |
| Shock | 9 | 7 |
| BLS resuscitation | 10 | 7 |
| Medical overview | 10 | 6 |
| Respiratory emergencies | 10 | 6 |
| Cardiovascular emergencies | 10 | 7 |
| Neurologic emergencies | 10 | 7 |
| GI & urologic emergencies | 10 | 6 |
| Endocrine & hematologic emergencies | 10 | 7 |

The midterm counts come from the order of its questions. The boundaries between neighboring chapters are approximate by a question or two.

### Item writing

- One best answer and four options per question, with no "all of the above" or "none of the above." Options and question order are shuffled on every attempt.
- More than half the questions are short scenarios that ask what to do or what is happening; the rest test recall, terms and calculations.
- The right answer is the longest option in 18 of 127 questions (14%) and the shortest in 27 (21%), so length gives nothing away. The test holds the longest share at a third or less.
- Every explanation says why the right answer is right and why the tempting wrong ones are wrong.

### Where the course textbook may differ

The practice exam teaches current guidance. If the midterm's key follows an older edition of the textbook, students may see a different answer on these topics. The explanation for each one says what changed:

- **Stroke:** clot-busting drugs up to 4.5 hours for many patients and thrombectomy up to 24 hours for selected ones, not only 3 hours (neuro-1).
- **Status epilepticus:** starts at 5 minutes, not 30 (neuro-3).
- **Nitrates after PDE-5 inhibitors:** 24 hours for sildenafil or vardenafil, 48 hours for tadalafil, not one window for all (pharm-4).
- **Debriefing after a critical incident:** single-session debriefing isn't recommended (wellness-1).
- **Oxygen:** titrated to 88–92% in COPD, and not given routinely in ACS with a normal SpO2 (resp-1, cardio-2).
- **Infant CPR:** two-finger compressions were dropped in 2025 (bls-2).
- **Bleeding control:** no pressure points or elevation (shock-3).

The test pins each of these answers, so an edit can't quietly bring back the older guidance.

### AMR KC protocols

The questions teach the national AEMT curriculum, and the start screen tells students to follow AMR KC protocols on the truck. Where the protocol covers the same point, it agrees with the exam: aspirin 324 mg chewed, D10 as AEMT scope, CPR at 100–120 a minute and 2–2.4 inches, two-thumb infant compressions, status epilepticus at 5 minutes, COPD SpO2 of 88–92%, and the 24–48 hour PDE-5 window. AMR KC is stricter on two thresholds, which the explanations now name: nitroglycerin is held below an SBP of 100 (AHA: 90), and chest-pain oxygen is given below 94% (AHA: 90%).

## Limits

- **One reviewer.** The questions were written and reviewed by the same author against published sources. An independent read by the course instructor or the Medical Director would catch what a single reviewer misses.
- **No item statistics.** Results stay on each student's phone, so there's no data on how hard each question is or how well it separates strong students from weak ones. After a class or two, students' reports of the questions they miss most are the place to start.
- **Practice, not prediction.** A score here shows command of the same chapters; it doesn't predict a midterm score.
- **Public.** The repository is public, so the answers can be read on GitHub. That is acceptable for practice material, and it's why the midterm's own questions aren't here.
