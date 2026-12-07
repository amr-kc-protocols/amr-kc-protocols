// Source evidence for the New Hire Exit Exam's protocol questions.
//
// For each protocol question (bank:id), the sentences in protocols-2026.pdf
// that make its keyed answer right, with the PDF page each is on. The first
// entry is on the page the question links to ("Open the protocol at page N").
// newhireexam.test.mjs reads the PDF with the app's own pdf.js and fails if a
// sentence is no longer on its page: a reworded protocol, a re-assembled PDF,
// or a question whose link has drifted.
//
// The SOG questions have no entry here, because the SOG PDF is not in the
// repo. They were checked by hand against the AMR Kansas SOGs updated
// 4/1/2026; recheck them when the SOGs change.
export const EVIDENCE = {
  'care:1': [[163, 'If family members claim a DNR exists but cannot produce it: initiate resuscitation and contact DMO'], [163, 'Verbal DNR orders are not valid in the prehospital setting']],
  'care:2': [[164, 'Transport time 30 minutes or longer: do not go. Call the hospice and DMO to plan another option'], [164, 'Mottled or blue knees, hands, or feet'], [164, 'Cheyne-Stokes breathing']],
  'care:3': [[166, 'may constitute a HIPAA violation if the patient could be identified from the context']],
  'care:4': [[167, 'Seek medical evaluation within 2 hours of bloodborne pathogen exposure']],
  'care:5': [[98, 'Secure cuffs to stretcher frame anchor points — never to side rails'], [98, 'Reassess neurovascular status every 15 minutes'], [98, 'Physician order is not required for restraint application']],
  'care:6': [[14, 'requires clinical justification and should be communicated to the receiving facility'], [171, 'saves minimal time (average 1–3 minutes)'], [171, 'it creates a conditional privilege']],
  'care:7': [[14, '(2) otherwise, or no answer — ask dispatch to reach medical control'], [14, '(3) only if both fail — the backup line']],
  'emt:1': [[71, 'may not initiate a new IV/IO or administer a bolus independently'], [11, 'the EMT must request AEMT or Paramedic assistance or contact Direct Medical Oversight']],
  'emt:2': [[8, 'surface-level stoma suctioning'], [8, 'passage of a suction catheter beyond the stoma or glottis into the lower airway']],
  'emt:3': [[10, 'EMT-only crews are not authorized to accept or transport patients with an in-place chest tube'], [10, 'contact the sending facility and Direct Medical Oversight prior to transport acceptance']],
  'emt:4': [[72, 'No medication infusion monitoring beyond isotonic crystalloid'], [162, 'the crew must notify dispatch immediately and request appropriate intercept or reassignment before departure']],
  'emt:5': [[62, 'EpiPen: 0.3 mg'], [63, 'EMT: auto-injector only (drawn-up IM is AEMT+)']],
  'emt:6': [[53, 'oral glucose 15–25 g PO'], [176, 'Recheck glucose in 15 minutes; repeat once if still <70 mg/dL']],
  'emt:7': [[53, 'Do not treat based on CGM alone']],
  'emt:8': [[60, 'already received at sending facility']],
  'emt:9': [[28, 'Apply oxygen only if SpO2 <94%']],
  'emt:10': [[88, 'Connect Flow-Safe II to oxygen at 15 L/min'], [88, 'Initiate CPAP at 5 cmH2O; titrate to 10 cmH2O'], [89, 'CPAP is contraindicated in: hypotension (SBP <90 mmHg)']],
  'aemt:1': [[74, 'The AEMT may not depart with an unauthorized infusion running']],
  'aemt:2': [[74, 'non-intubated, non-sedated patients only']],
  'aemt:3': [[75, 'beyond stopping the infusion in an emergency and maintaining IV access with normal saline'], [75, 'Do not titrate amiodarone, lidocaine, or any other infusion rate without explicit sending physician parameters and DMO guidance']],
  'aemt:4': [[64, 'Seizure: 2–5 mg IV/IO slow push or 5 mg IM'], [64, 'Behavioral sedation (PM only)']],
  'aemt:5': [[64, 'max total 200 mcg']],
  'aemt:6': [[68, 'suspected right ventricular infarction'], [23, 'hold if RV infarct suspected']],
  'aemt:7': [[62, 'Recheck glucose 5 minutes after administration'], [62, '100–250 mL IV/IO']],
  'aemt:8': [[66, 'IO pain in a conscious patient: 40–50 mg IO slowly before the flush']],
  'aemt:9': [[12, 'Central Line Access Paramedic only'], [11, 'AEMTs may not access central lines']],
  'aemt:10': [[60, 'Bradycardia (PM only): 1 mg IV every 3–5 min; max 3 mg'], [61, 'IV/IO atropine for symptomatic bradycardia remains Paramedic scope']],
  'aemt:11': [[89, 'not actual body weight'], [89, '6–8 mL/kg IBW']],
  'pm:1': [[102, 'A-fib 200 J biphasic']],
  'pm:2': [[103, 'increase output by 10% above capture threshold'], [103, 'femoral or brachial pulse, not the carotid']],
  'pm:3': [[58, '6 mg rapid IV push followed immediately by 20 mL NS flush. May repeat at 12 mg x1']],
  'pm:4': [[65, 'Ongoing sedation for intubated adult patients only. Preferred in hypotensive intubated patients']],
  'pm:5': [[88, 'Maximum two laryngoscopy attempts before escalating to supraglottic airway'], [88, 'No RSI is permitted under AMR Kansas City protocols']],
  'pm:6': [[75, 'Titration without explicit orders requires DMO consultation']],
  'pm:7': [[63, 'yields 10 mcg/mL; give 1–2 mL per push-dose'], [63, '10–20 mcg IV every 1–2 minutes']],
  'pm:8': [[67, 'Loss of patellar reflex is the earliest sign of magnesium toxicity']],
  'pm:9': [[12, 'Withdraw 5 mL blood from any port prior to use to clear heparin lock']],
  'pm:10': [[27, 'PEEP 5 cmH2O, FiO2 titrated to SpO2 94–98%'], [27, 'tidal volume 6–8 mL/kg ideal body weight']],
  'pm:11': [[69, 'titrate to QRS narrowing on ECG rather than fixed dose']],
};
