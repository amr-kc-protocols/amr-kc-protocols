# AEMT Midterm Practice: accuracy and validity review (December 2026)

Scope: the questions in `aemt-practice-bank.js`, reviewed on 2026-12-07. The 123 questions first written were reviewed one by one, and 4 were added during the review, for 127. The bank was then expanded to 292 questions; the new 165 were checked the same way (see [Expansion to 292 questions](#expansion-to-292-questions)).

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

| Chapter | Midterm (195) | Practice (292) |
|---|---|---|
| Workforce safety & wellness | 10 | 15 |
| Medical, legal & ethical issues | 11 | 17 |
| Communication & documentation | 9 | 13 |
| Medical terminology | 10 | 15 |
| Lifting & moving patients | 6 | 9 |
| Anatomy & physiology | 10 | 15 |
| Pathophysiology | 10 | 15 |
| Life span development | 11 | 16 |
| Patient assessment | 8 | 12 |
| Airway & ventilation | 10 | 15 |
| Principles of pharmacology | 9 | 14 |
| Medication administration & IV therapy | 12 | 18 |
| Shock | 9 | 13 |
| BLS resuscitation | 10 | 15 |
| Medical overview | 10 | 15 |
| Respiratory emergencies | 10 | 15 |
| Cardiovascular emergencies | 10 | 15 |
| Neurologic emergencies | 10 | 15 |
| GI & urologic emergencies | 10 | 15 |
| Endocrine & hematologic emergencies | 10 | 15 |

The midterm counts come from the order of its questions. The boundaries between neighboring chapters are approximate by a question or two.

### Item writing

- One best answer and four options per question, with no "all of the above" or "none of the above." Options and question order are shuffled on every attempt.
- About half the questions (147 of 292) are short scenarios that ask what to do or what is happening; the rest test recall, terms and calculations.
- The right answer is the longest option in 33 of 292 questions (11%) and the shortest in 61 (21%), so length gives nothing away. The test holds the longest share between a tenth and a third.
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
- **Pain relief for abdominal pain:** older teaching withheld it so as not to “mask” the diagnosis; trials show it doesn’t (gi-15).
- **Drowning:** CPR with rescue breaths, not compressions only, per the 2024 AHA/AAP update (bls-15).

The test pins each of these answers, so an edit can't quietly bring back the older guidance.

### AMR KC protocols

The questions teach the national AEMT curriculum, and the start screen tells students to follow AMR KC protocols on the truck. Where the protocol covers the same point, it agrees with the exam: aspirin 324 mg chewed, D10 as AEMT scope, CPR at 100–120 a minute and 2–2.4 inches, two-thumb infant compressions, status epilepticus at 5 minutes, COPD SpO2 of 88–92%, and the 24–48 hour PDE-5 window. AMR KC is stricter on two thresholds, which the explanations now name: nitroglycerin is held below an SBP of 100 (AHA: 90), and chest-pain oxygen is given below 94% (AHA: 90%).

## Expansion to 292 questions

In December 2026 the bank grew from 127 to 292 questions, about one and a half times the midterm, so a student can take several Mixed 50 sets before questions repeat much. Every chapter grew in proportion to its midterm weight (table above). The new questions cover midterm topics the first bank didn't reach, for example:
- consent of minors, duty to act, abandonment, mandatory reporting
- radio technique, the Joint Commission “Do Not Use” abbreviations, refusal documentation
- cardiac output, afterload and receptor effects
- pediatric shock and the PALS hypotension formula
- CPR with an advanced airway, drowning and opioid arrest with a pulse
- qSOFA, measles precautions, croup, the defibrillator vest, TIA, ileus, an aortic aneurysm, glucagon failure and hemophilia

**Method.** Each new question got the same four checks as the first review:
1. The keyed answer.
2. That each wrong option is wrong.
3. Every fact in the explanation.
4. Agreement with `protocols-2026.pdf` where it covers the point.

All 292 were compared with the midterm text again. Five new questions shared a six-word run with it, all common clinical phrases such as “the pulse of an unresponsive infant.” Those five were reworded, and none remain.

**Checked against published sources:**
- ZOLL’s LifeVest guidance for EMS (cardio-8). Don’t touch the patient while the vest treats. The response buttons are for the patient only. To use your own defibrillator, disconnect the vest’s monitor from its belt; the garment can stay on ([ZOLL EMS pocket card](https://lifevest.zoll.com/-/media/lifevest-zoll-com/medical-professionals/first-responder-resources/lifevest_ems_pocketcard.ashx)).
- The 2024 AHA/AAP focused update on drowning (bls-15). CPR with breaths, not compressions only, and trained rescuers may start with breaths ([AHA](https://professional.heart.org/en/science-news/2024-aha-and-aap-focused-update-on-special-circumstances-resuscitation-following-drowning/top-things-to-know)).
- Mandatory reporting (legal-11). A search couldn’t confirm the current Kansas or Missouri statute text for EMS. The question therefore rests on the AMR KC protocol: “EMS providers are mandatory reporters in the state of Kansas,” and “reasonable suspicion is the threshold.” It doesn’t name a statute.

**Changed while checking:**
- neuro-15 (TIA) had said not to take aspirin at home because a bleed must be ruled out first. NICE advises aspirin right away for a suspected TIA, so the explanation now says only that aspirin and waiting are no substitute for urgent evaluation.
- legal-10’s answer now says the DNR “applies only if he arrests,” matching TP03 (“Provide comfort care as appropriate”).

**Second accuracy pass.** Before the pull request, all 165 new questions were read again: stem, every option, explanation and source. Seven were tightened:

| Question | Problem | Fix |
|---|---|---|
| wellness-13, vaccines | “Which bloodborne disease” treated all four options as bloodborne, though syphilis spreads mainly through sex | Asks which of these infections has a vaccine |
| ap-8, drive to breathe | Leaned on the “hypoxic drive” idea for COPD | Matches resp-1: extra oxygen raises CO2 mainly through ventilation-perfusion changes |
| airway-12, bagging too fast | A wrong option (“oxygen saturation falls”) could be argued as a real effect | Replaced with a clearly wrong one (oxygen toxicity within minutes) |
| airway-14, CPAP | Assumed every device has an adjustable starting pressure | “If your device allows” |
| pharm-13, expired naloxone | The stem didn’t say whether another vial was available, so using the expired one could be argued | The stem says there is another vial |
| shock-10, sepsis | Stated the antibiotic-timing link without its evidence level | Says it comes from large observational studies |
| cardio-15, 12-lead | Cited the AHA generally | Cites the 2025 ACC/AHA ACS guideline: a 12-lead within 10 minutes of first contact, and early cath lab activation by EMS |

Citations written from memory were checked against published sources:
- [GRIEV_ING (Hobgood et al., Acad Emerg Med 2005)](https://pure.psu.edu/en/publications/the-educational-intervention-grieving-improves-the-death-notifica/).
- [The 2018 EMS fatigue guidelines](https://www.pittwire.pitt.edu/pittwire/features-articles/new-national-guidelines-aim-to-combat-fatigue-emergency-shift-workers): napping on duty, caffeine, shifts under 24 hours, fatigue surveys and training, all on weak evidence.
- [The Cochrane review of analgesia in acute abdominal pain](https://www.cochrane.org/CD005660/ANAESTH_analgesia-patients-acute-abdominal-pain): eight trials, no rise in diagnostic error.
- [NICE NG128’s aspirin for suspected TIA](https://www.nice.org.uk/guidance/ng128/resources/stroke-and-transient-ischaemic-attack-in-over-16s-diagnosis-andinitial-management-pdf-66141665603269).
- [The orthostatic hypotension consensus definition](https://pubmed.ncbi.nlm.nih.gov/21431947/): 20 systolic or 10 diastolic within 3 minutes.
- [The 2025 ACC/AHA ACS guideline](https://www.ahajournals.org/doi/10.1161/CIR.0000000000001309).

**AMR KC protocols.** Eighteen questions now cite the protocol. All of these new ones agree with it:

| Question | Protocol point |
|---|---|
| legal-11 | Mandatory reporting |
| legal-15 | Cutting around wounds at a crime scene (TP14, TP10) |
| comm-8 | Refusal documentation (TP04) |
| comm-11 | Family and confidentiality (TP05) |
| legal-10 | Comfort care with a DNR (TP03) |
| wellness-10 | Staging for a weapon threat (TP14) |
| shock-10, medical-11 | qSOFA |
| neuro-11 | The Cincinnati scale |
| cardio-11 | Nitroglycerin every 5 minutes up to 3 doses, only with an SBP of 100 or higher |
| cardio-15 | AEMTs acquire and transmit a 12-lead |
| meds-12 | Pediatric IM epinephrine, 0.01 mg/kg up to 0.3 mg |
| endo-14 | Oral glucose, 15 to 25 g |
| gi-14 | Permissive hypotension of 80 to 90 in a ruptured aneurysm |
| resp-13 | Vented chest seals |
| airway-14 | CPAP contraindications |

**Pinned.** The test pins ten more guideline- or protocol-dependent answers:
- advanced airway breaths
- CPR pauses
- drowning
- PALS hypotension
- pediatric epinephrine
- KC nitroglycerin
- qSOFA
- pain relief for abdominal pain
- Tdap in pregnancy
- EMS fatigue

**Grief stages.** The grief questions (wellness-2, wellness-15) use the Kübler-Ross stages, which the course teaches. The newer explanation notes that they are a teaching model and that real grief doesn’t follow a set order.

## Limits

- **One reviewer.** The questions were written and reviewed by the same author against published sources, the 165 added questions included. An independent read by the course instructor or the Medical Director would catch what a single reviewer misses.
- **No item statistics.** Results stay on each student's phone, so there's no data on how hard each question is or how well it separates strong students from weak ones. After a class or two, students' reports of the questions they miss most are the place to start.
- **Practice, not prediction.** A score here shows command of the same chapters; it doesn't predict a midterm score.
- **Public.** The repository is public, so the answers can be read on GitHub. That is acceptable for practice material, and it's why the midterm's own questions aren't here.
