/* AEMT Check — "Can an AEMT crew take this patient?"
 * ------------------------------------------------------------------------
 * Every entry comes from Determining Level of Care — Kansas City (Nov 2026),
 * the dispatch guide:
 *   Figure 1  Level of Care Key        Figure 3  Kansas City Medication List by Level
 *   Figure 2  Level of Care Lists      Figure 4  Behavioral Patients
 * If the guide and the protocols ever differ, the protocols govern — report
 * it to Clinical Education.
 *
 * Levels: bls (EMT), ils (AEMT), als (Paramedic), team (specialty team),
 * hold (not a voluntary transport yet). An AEMT crew can take bls and ils.
 *
 * The guide names antibiotics as a class ("Antibiotics*", with Zosyn,
 * cefepime, meropenem, ceftriaxone and vancomycin as examples, and "use
 * internet resource" for the rest). Common IV antibiotics are listed here
 * by that class, marked byClass, so a crew does not have to look them up.
 * Chemotherapy drugs that sound like antibiotics (-mycin, -rubicin) are
 * listed too, as chemotherapy, which is Paramedic.
 *
 * Where the guide and the 2026 protocols in this app read differently
 * (midazolam drips, behavioral sedation), the guide's level is shown with a
 * flag saying what to confirm: the guide cites the 2027 protocols.
 *
 * Items the guide still marks for confirmation (maternal and pediatric team
 * transports, the bariatric threshold) are left out, and so is the NICU team,
 * which Figure 1 sends as a team call and Figure 2 lists under BLS.
 *
 * Shared by the AEMT Check tab, the Hospital Meds cards and the header
 * search in index.html. Tests: test/aemtcheck.test.mjs.
 */
(function(){
  var OPIOID = 'Only if the patient is not intubated and not sedated. Intubated or sedated: Paramedic.';
  var BENZO = 'Only if the patient is not intubated. Intubated: Paramedic.';
  var FIXED = 'BLS when it runs at a fixed rate through an established IV: an EMT crew monitors, maintains and stops it, with no rate changes. Your AEMT crew can take it either way.';
  var ABX = 'Antibiotic. Antibiotics are on the AEMT list as a class.';
  var CHEMO = 'Chemotherapy, even though the name sounds like an antibiotic. Chemotherapy is on the Paramedic list.';
  // Where the guide and the 2026 protocols in this app read differently. The
  // guide cites the 2027 protocols, which may have changed this; the level
  // shown stays the guide's, and the flag says what to confirm.
  var FLAG_MDZ = 'Protocol check: the 2026 protocols in this app (III-11 and the Section IV-B infusion table) limit AEMT midazolam to active seizures, and make a midazolam sedation infusion, intubated or behavioral, a Paramedic transport. This guide cites the 2027 protocols. If the two differ, the protocols govern; confirm with Clinical Education.';
  var FLAG_BH = 'Protocol check: the 2026 protocols in this app (II-23 and III-11) keep behavioral sedation Paramedic, and an AEMT does not give chemical sedation for behavioral reasons. This guide cites the 2027 protocols. If the two differ, the protocols govern; confirm with Clinical Education.';

  // [id, level, kind, name, alternative names, extra]
  var RAW = [
    // ── Figure 3 · AEMT may take (running at the sending facility) ───────
    ['amiodarone', 'ils', 'med', 'Amiodarone', ['Nexterone', 'Pacerone', 'Cordarone']],
    ['antibiotics', 'ils', 'med', 'Antibiotics', ['antibiotic', 'abx'],
      { note: 'Zosyn, cefepime (Maxipime), meropenem (Merrem), ceftriaxone (Rocephin) and vancomycin are the guide’s examples. Antibiotics often end in -cillin, -mycin or -penem, or start with cef-.',
        cond: 'Rocephin (ceftriaxone) in a newborn: Paramedic.' }],
    ['zosyn', 'ils', 'med', 'Piperacillin-tazobactam', ['Zosyn', 'pip-tazo'], { cls: 'Antibiotic' }],
    ['cefepime', 'ils', 'med', 'Cefepime', ['Maxipime'], { cls: 'Antibiotic' }],
    ['meropenem', 'ils', 'med', 'Meropenem', ['Merrem'], { cls: 'Antibiotic' }],
    ['ceftriaxone', 'ils', 'med', 'Ceftriaxone', ['Rocephin'], { cls: 'Antibiotic', cond: 'Not in a newborn. Rocephin in a newborn: Paramedic.' }],
    ['vancomycin', 'ils', 'med', 'Vancomycin', ['Vancocin', 'vanc', 'vanco'], { cls: 'Antibiotic' }],
    ['ondansetron', 'ils', 'med', 'Ondansetron', ['Zofran'], { cls: 'Antiemetic' }],
    ['metoclopramide', 'ils', 'med', 'Metoclopramide', ['Reglan'], { cls: 'Antiemetic' }],
    ['promethazine', 'ils', 'med', 'Promethazine', ['Phenergan'], { cls: 'Antiemetic' }],
    ['methylprednisolone', 'ils', 'med', 'Methylprednisolone', ['Solu-Medrol'], { cls: 'Corticosteroid' }],
    ['hydrocortisone', 'ils', 'med', 'Hydrocortisone', ['Solu-Cortef'], { cls: 'Corticosteroid' }],
    ['dexamethasone', 'ils', 'med', 'Dexamethasone', ['Decadron'], { cls: 'Corticosteroid' }],
    ['dextrose', 'ils', 'med', 'Dextrose fluids', ['D5W', 'D10W', 'D5NS', 'D5½NS', 'D5 half NS', 'D5LR', 'dextrose', 'D5', 'D10']],
    ['diphenhydramine', 'ils', 'med', 'Diphenhydramine', ['Benadryl']],
    ['fentanyl', 'ils', 'med', 'Fentanyl drip or PCA', ['Sublimaze', 'fentanyl'], { cond: OPIOID }],
    ['hydromorphone', 'ils', 'med', 'Hydromorphone drip or PCA', ['Dilaudid', 'hydromorphone'], { cond: OPIOID }],
    ['ketorolac', 'ils', 'med', 'Ketorolac', ['Toradol']],
    ['lr', 'bls', 'med', 'Lactated Ringer’s', ['LR', 'lactated ringers', 'ringers'], { cond: FIXED }],
    ['lidocaine', 'ils', 'med', 'Lidocaine drip', ['Xylocaine', 'lidocaine']],
    ['lorazepam', 'ils', 'med', 'Lorazepam drip', ['Ativan', 'lorazepam'], { cond: BENZO }],
    ['midazolam', 'ils', 'med', 'Midazolam drip', ['Versed', 'midazolam'], { cond: BENZO, flag: FLAG_MDZ }],
    ['morphine', 'ils', 'med', 'Morphine drip or PCA', ['Duramorph', 'Infumorph', 'morphine'], { cond: OPIOID }],
    ['naloxone', 'ils', 'med', 'Naloxone drip', ['Narcan', 'naloxone']],
    ['ns', 'bls', 'med', 'Normal saline', ['NS', '0.9% saline', 'sodium chloride 0.9%', 'saline'], { cond: FIXED }],
    ['halfns', 'ils', 'med', 'Half normal saline', ['½NS', 'half NS', '0.45% saline'], { cls: 'Crystalloid' }],
    ['plasmalyte', 'ils', 'med', 'Plasma-Lyte', ['Plasmalyte'], { cls: 'Crystalloid' }],
    ['normosol', 'ils', 'med', 'Normosol', [], { cls: 'Crystalloid' }],
    ['potassium', 'ils', 'med', 'Potassium in IV fluid', ['KCl', 'potassium chloride', 'potassium', '20 of K in NS'], { cond: 'Only running on a pump.' }],
    ['tpn', 'ils', 'med', 'TPN (total parenteral nutrition)', ['TPN', 'parenteral nutrition', 'PN', 'IV nutrition', 'Clinimix', 'Kabiven'],
      { cond: 'Only on a pump at the ordered rate (KSBEMS Board, 10/9/2026). With an insulin drip or any other Paramedic-list drip running: Paramedic.' }],
    ['txa', 'ils', 'med', 'Tranexamic acid', ['TXA', 'Cyklokapron']],
    ['pca', 'ils', 'med', 'PCA pump', ['PCA', 'patient-controlled analgesia'], { fig: 2,
      cond: 'Only if the patient is not intubated and not sedated. The pump stays locked; only the patient presses the button. Intubated or sedated: Paramedic.' }],
    ['ivpump', 'ils', 'med', 'IV pump running an AEMT-list medication', ['pump', 'IV pump', 'infusion pump'], { fig: 2 }],

    // Antibiotics by class (Figure 3, "Antibiotics*")
    ['cefazolin', 'ils', 'med', 'Cefazolin', ['Ancef'], { byClass: 1 }],
    ['cefoxitin', 'ils', 'med', 'Cefoxitin', ['Mefoxin'], { byClass: 1 }],
    ['cefuroxime', 'ils', 'med', 'Cefuroxime', ['Zinacef'], { byClass: 1 }],
    ['ceftazidime', 'ils', 'med', 'Ceftazidime', ['Fortaz'], { byClass: 1 }],
    ['ceftaroline', 'ils', 'med', 'Ceftaroline', ['Teflaro'], { byClass: 1 }],
    ['ampicillin', 'ils', 'med', 'Ampicillin', [], { byClass: 1 }],
    ['unasyn', 'ils', 'med', 'Ampicillin-sulbactam', ['Unasyn'], { byClass: 1 }],
    ['nafcillin', 'ils', 'med', 'Nafcillin', [], { byClass: 1 }],
    ['penicillin', 'ils', 'med', 'Penicillin G', ['penicillin'], { byClass: 1 }],
    ['ertapenem', 'ils', 'med', 'Ertapenem', ['Invanz'], { byClass: 1 }],
    ['imipenem', 'ils', 'med', 'Imipenem-cilastatin', ['Primaxin'], { byClass: 1 }],
    ['aztreonam', 'ils', 'med', 'Aztreonam', ['Azactam'], { byClass: 1 }],
    ['azithromycin', 'ils', 'med', 'Azithromycin', ['Zithromax'], { byClass: 1 }],
    ['clindamycin', 'ils', 'med', 'Clindamycin', ['Cleocin'], { byClass: 1 }],
    ['doxycycline', 'ils', 'med', 'Doxycycline', [], { byClass: 1 }],
    ['gentamicin', 'ils', 'med', 'Gentamicin', [], { byClass: 1 }],
    ['tobramycin', 'ils', 'med', 'Tobramycin', [], { byClass: 1 }],
    ['amikacin', 'ils', 'med', 'Amikacin', [], { byClass: 1 }],
    ['levofloxacin', 'ils', 'med', 'Levofloxacin', ['Levaquin'], { byClass: 1 }],
    ['ciprofloxacin', 'ils', 'med', 'Ciprofloxacin', ['Cipro'], { byClass: 1 }],
    ['moxifloxacin', 'ils', 'med', 'Moxifloxacin', ['Avelox'], { byClass: 1 }],
    ['metronidazole', 'ils', 'med', 'Metronidazole', ['Flagyl'], { byClass: 1 }],
    ['linezolid', 'ils', 'med', 'Linezolid', ['Zyvox'], { byClass: 1 }],
    ['daptomycin', 'ils', 'med', 'Daptomycin', ['Cubicin'], { byClass: 1 }],
    ['bactrim', 'ils', 'med', 'Sulfamethoxazole-trimethoprim', ['Bactrim', 'TMP-SMX'], { byClass: 1 }],

    // ── Figure 2 · BLS medications ───────────────────────────────────────
    ['oxygen', 'bls', 'med', 'Oxygen by cannula or mask', ['O2', 'oxygen', 'nasal cannula'], { fig: 2 }],
    ['salinelock', 'bls', 'med', 'Saline lock, not in use', ['saline lock', 'hep lock'], { fig: 2 }],

    // ── Figure 3 · Paramedic required ────────────────────────────────────
    ['acetaminophen', 'als', 'med', 'Acetaminophen IV', ['Ofirmev', 'IV Tylenol', 'Tylenol', 'acetaminophen']],
    ['acyclovir', 'als', 'med', 'Acyclovir', ['Zovirax']],
    ['albumin', 'als', 'med', 'Albumin and other colloids', ['Albutein', 'Plasbumin', 'albumin', 'colloid', 'Hespan', 'hetastarch']],
    ['thrombolytics', 'als', 'med', 'Alteplase, tenecteplase', ['tPA', 'Activase', 'TNKase', 'TNK', 'alteplase', 'tenecteplase', 'clot-buster', 'thrombolytic'],
      { note: 'Running, or given in the last 24 hours.' }],
    ['antifungals', 'als', 'med', 'Antifungals', ['Diflucan', 'fluconazole', 'Mycamine', 'micafungin', 'antifungal', 'amphotericin', 'voriconazole', 'Vfend', 'caspofungin', 'Cancidas']],
    ['argatroban', 'als', 'med', 'Argatroban, bivalirudin', ['Angiomax', 'argatroban', 'bivalirudin']],
    ['blood', 'als', 'med', 'Blood products', ['packed red cells', 'PRBC', 'pRBCs', 'blood', 'FFP', 'plasma', 'platelets', 'cryo', 'cryoprecipitate', 'transfusion']],
    ['calcium', 'als', 'med', 'Calcium chloride / gluconate', ['calcium', 'calcium chloride', 'calcium gluconate', 'CaCl']],
    ['chemo', 'als', 'med', 'Chemotherapy', ['chemo', 'chemotherapy'], { note: 'Look up anything you don’t recognize.' }],
    ['clevidipine', 'als', 'med', 'Clevidipine', ['Cleviprex']],
    ['dexmedetomidine', 'als', 'med', 'Dexmedetomidine', ['Precedex']],
    ['diltiazem', 'als', 'med', 'Diltiazem', ['Cardizem']],
    ['dobutamine', 'als', 'med', 'Dobutamine', ['Dobutrex']],
    ['dopamine', 'als', 'med', 'Dopamine', ['Intropin']],
    ['epi-drip', 'als', 'med', 'Epinephrine drip', ['Adrenalin', 'epi drip', 'epinephrine']],
    ['eptifibatide', 'als', 'med', 'Eptifibatide, tirofiban', ['Integrilin', 'Aggrastat', 'eptifibatide', 'tirofiban']],
    ['esmolol', 'als', 'med', 'Esmolol', ['Brevibloc']],
    ['famotidine', 'als', 'med', 'Famotidine and other H2 blockers', ['Pepcid', 'famotidine', 'H2 blocker']],
    ['phenytoin', 'als', 'med', 'Fosphenytoin, phenytoin', ['Cerebyx', 'Dilantin', 'fosphenytoin', 'phenytoin']],
    ['heparin', 'als', 'med', 'Heparin', ['heparin sodium', 'heparin drip']],
    ['hypertonic', 'als', 'med', 'Hypertonic saline', ['3% saline', '23.4% saline', 'hypertonic', '3% NaCl']],
    ['insulin', 'als', 'med', 'Insulin', ['Humulin R', 'Novolin R', 'insulin drip', 'regular insulin']],
    ['ketamine', 'als', 'med', 'Ketamine', ['Ketalar']],
    ['labetalol', 'als', 'med', 'Labetalol', ['Trandate']],
    ['levetiracetam', 'als', 'med', 'Levetiracetam', ['Keppra']],
    ['magnesium', 'als', 'med', 'Magnesium sulfate', ['Mag', 'magnesium', 'mag sulfate']],
    ['milrinone', 'als', 'med', 'Milrinone', ['Primacor']],
    ['nicardipine', 'als', 'med', 'Nicardipine', ['Cardene']],
    ['nitro', 'als', 'med', 'Nitroglycerin drip', ['Tridil', 'nitro drip', 'nitroglycerin', 'NTG']],
    ['norepinephrine', 'als', 'med', 'Norepinephrine', ['Levophed', 'norepi', 'levo']],
    ['octreotide', 'als', 'med', 'Octreotide', ['Sandostatin']],
    ['oxytocin', 'als', 'med', 'Oxytocin', ['Pitocin']],
    ['ppi', 'als', 'med', 'Pantoprazole and other PPIs', ['Protonix', 'pantoprazole', 'PPI', 'esomeprazole', 'Nexium']],
    ['paralytics', 'als', 'med', 'Paralytics', ['vecuronium', 'rocuronium', 'Zemuron', 'cisatracurium', 'Nimbex', 'paralytic', 'succinylcholine', 'Anectine']],
    ['phenobarbital', 'als', 'med', 'Phenobarbital', ['Luminal']],
    ['phenylephrine', 'als', 'med', 'Phenylephrine', ['Neo-Synephrine']],
    ['procainamide', 'als', 'med', 'Procainamide', ['Pronestyl']],
    ['propofol', 'als', 'med', 'Propofol', ['Diprivan']],
    ['bicarb', 'als', 'med', 'Sodium bicarbonate', ['bicarb', 'sodium bicarb', 'NaHCO3']],
    ['valproate', 'als', 'med', 'Valproate', ['Depacon', 'valproic acid']],
    ['vasopressin', 'als', 'med', 'Vasopressin', ['Vasostrict', 'Pitressin']],
    ['intubated-drip', 'als', 'rule', 'Any other drip in an intubated or sedated patient', ['intubated', 'intubated drip', 'ETT'],
      { note: 'Figure 3 puts any drip for an intubated or sedated patient, other than the drugs it lists, on the Paramedic list. Versed or Ativan in a sedated patient who isn’t intubated stays AEMT (Figure 4).' }],
    // Chemotherapy that sounds like an antibiotic
    ['bleomycin', 'als', 'med', 'Bleomycin', [], { cls: 'Chemotherapy', note: CHEMO }],
    ['mitomycin', 'als', 'med', 'Mitomycin', [], { cls: 'Chemotherapy', note: CHEMO }],
    ['dactinomycin', 'als', 'med', 'Dactinomycin', ['Cosmegen'], { cls: 'Chemotherapy', note: CHEMO }],
    ['doxorubicin', 'als', 'med', 'Doxorubicin', ['Adriamycin'], { cls: 'Chemotherapy', note: CHEMO }],
    ['daunorubicin', 'als', 'med', 'Daunorubicin', [], { cls: 'Chemotherapy', note: CHEMO }],

    // ── Figure 2 · Equipment and patient condition ───────────────────────
    ['cpap', 'bls', 'device', 'CPAP', []],
    ['line-capped', 'bls', 'device', 'Central line or PICC, capped and not in use', ['PICC', 'central line', 'port', 'CVC']],
    ['tubes', 'bls', 'device', 'Urinary catheter, feeding tube, NG tube', ['Foley', 'urinary catheter', 'feeding tube', 'G-tube', 'PEG', 'NG tube']],
    ['trach-mature', 'bls', 'device', 'Mature tracheostomy, no suctioning expected', ['trach', 'tracheostomy']],
    ['hospice', 'bls', 'device', 'Hospice or comfort care with DNR or TPOPP', ['hospice', 'comfort care', 'DNR', 'TPOPP']],
    ['lvad-stable', 'bls', 'device', 'LVAD, stable routine transfer', ['LVAD', 'VAD'],
      { note: 'No complaint, normal alarms, backup controller and batteries with the patient.' }],
    ['monitor', 'ils', 'device', 'Cardiac monitor ordered, no rhythm problem needing treatment', ['cardiac monitor', 'monitor', 'telemetry', 'tele']],
    ['vent-plain', 'ils', 'device', 'Ventilator with no sedation, pain, pressor or paralytic drip', ['vent', 'ventilator', 'home ventilator', 'home vent']],
    ['trach-new', 'ils', 'device', 'Trach needing suctioning, less than 7 days old, or laryngectomy', ['trach', 'tracheostomy', 'new trach', 'laryngectomy', 'suctioning']],
    ['chesttube', 'ils', 'device', 'Chest tube', ['Pleur-evac', 'pleurevac']],
    ['lvad-problem', 'ils', 'device', 'LVAD with a complaint, alarm or problem', ['LVAD', 'VAD', 'low flow alarm'],
      { note: 'Any complaint, alarm, confusion, low-flow or blood pressure concern, monitoring ordered, or transfer for a device problem.' }],
    ['chestpain', 'ils', 'device', 'Chest pain or STEMI, no heparin, thrombolytic or nitro drip', ['chest pain', 'STEMI', 'MI']],
    ['stroke', 'ils', 'device', 'Stroke, no clot-buster (tPA, TNK) in the last 24 h', ['stroke', 'CVA']],
    ['seizure', 'ils', 'device', 'Seizure in the last 24 h, or seizure precautions', ['seizure', 'seizure precautions']],
    ['sedation', 'ils', 'device', 'Sedation with Versed or Ativan, given or likely', ['sedation', 'sedated', 'Versed given', 'Ativan given'], { fig: 4, flag: FLAG_BH }],
    ['hypoglycemia', 'ils', 'device', 'Low blood sugar that was treated', ['hypoglycemia', 'low blood sugar', 'low sugar', 'glucose']],
    ['overdose', 'ils', 'device', 'Overdose after Narcan', ['overdose', 'OD']],
    ['vent-drip', 'als', 'device', 'Ventilated patient with any sedation, pain, pressor or paralytic drip', ['vent', 'ventilator']],
    ['vent-new', 'als', 'device', 'Ventilator started or changed in the last hour, or oxygen unstable', ['vent', 'ventilator', 'new vent'],
      { note: 'Also when settings are expected to change.' }],
    ['bipap', 'als', 'device', 'BiPAP', ['NIPPV']],
    ['hfnc', 'als', 'device', 'High-flow nasal cannula', ['HFNC', 'high flow', 'Optiflow', 'Vapotherm']],
    ['gcs8', 'als', 'device', 'GCS 8 or less without a breathing tube', ['GCS', 'unresponsive']],
    ['rhythm', 'als', 'device', 'Heart rhythm likely to need treatment', ['rhythm', 'arrhythmia', 'RVR', 'SVT', 'cardioversion', 'bradycardia'],
      { note: 'Adenosine, atropine, cardioversion or rate control.' }],
    ['pacing', 'als', 'device', 'Pacing pads in use; temporary pacemaker', ['pacing', 'pacer', 'pacing pads', 'temporary pacemaker', 'transvenous pacer']],
    ['artline', 'als', 'device', 'Arterial line', ['art line', 'a-line', 'arterial line']],
    ['line-access', 'als', 'device', 'Central line that must be accessed', ['central line', 'PICC', 'CVC']],
    ['chestpain-drip', 'als', 'device', 'Chest pain on heparin, a blood thinner or a nitro drip; clot-buster in the last 24 h', ['chest pain', 'STEMI', 'MI']],
    ['stroke-lytic', 'als', 'device', 'Stroke with a clot-buster (tPA, TNK) in the last 24 h', ['stroke', 'CVA']],
    ['rosc', 'als', 'device', 'Cardiac arrest with pulses back (ROSC) in the last 24 h', ['ROSC', 'post-arrest', 'cardiac arrest']],
    ['labor', 'als', 'device', 'Active labor; magnesium or Pitocin running', ['labor', 'active labor', 'OB']],
    ['mcs', 'team', 'device', 'IABP (balloon pump), Impella, ECMO', ['IABP', 'balloon pump', 'Impella', 'ECMO'], { fig: 1,
      note: 'The facility sends its team. AMR sends a Paramedic crew in a standard ambulance.' }],

    // ── Figure 4 · Behavioral patients ───────────────────────────────────
    ['bh-coop', 'bls', 'behavior', 'Behavioral patient, cooperative', ['behavioral', 'psych', 'mental health', 'hold', 'cooperative'],
      { note: 'Voluntary or on a hold. Hold or court-order paperwork travels with the patient.' }],
    ['bh-restraint', 'bls', 'behavior', 'Behavioral patient on a hold, restraints only, no sedation expected', ['behavioral', 'restraints', 'hold']],
    ['bh-benzo', 'ils', 'behavior', 'Behavioral patient, Versed or Ativan given or likely', ['behavioral', 'sedation', 'hold'], { flag: FLAG_BH }],
    ['bh-other', 'als', 'behavior', 'Behavioral patient on ketamine, propofol or Precedex', ['behavioral', 'sedation', 'ketamine', 'hold']],
    ['bh-refusing', 'hold', 'behavior', 'Voluntary patient who is uncooperative', ['behavioral', 'uncooperative', 'combative', 'refusing', 'voluntary'],
      { note: 'Not a voluntary transport. The facility should place a hold first; then use the involuntary row. AMR crews transport under a hold; they don’t start one.' }]
  ];

  var FIG = { 1: 'Figure 1 · Level of Care Key', 2: 'Figure 2 · Level of Care Lists', 3: 'Figure 3 · Kansas City Medication List', 4: 'Figure 4 · Behavioral Patients' };
  var DEFAULT_FIG = { med: 3, device: 2, behavior: 4, rule: 3 };
  var ITEMS = RAW.map(function(r){
    var x = r[5] || {}, kind = r[2];
    return { id: r[0], lvl: r[1], kind: kind, name: r[3], alt: r[4], cls: x.byClass ? 'Antibiotic' : (x.cls || ''),
             byClass: !!x.byClass, cond: x.cond || '', note: x.note || (x.byClass ? ABX : ''), flag: x.flag || '',
             fig: x.fig || DEFAULT_FIG[kind] };
  });
  var BY_ID = {}; ITEMS.forEach(function(it){ BY_ID[it.id] = it; });

  // Hospital Meds tab (index.html D.hosp_meds), by name. null: on neither
  // list, which makes it Paramedic.
  var HOSP = {
    'Norepinephrine': 'norepinephrine', 'Epinephrine': 'epi-drip', 'Vasopressin': 'vasopressin', 'Dopamine': 'dopamine',
    'Dobutamine': 'dobutamine', 'Phenylephrine': 'phenylephrine', 'Milrinone': 'milrinone', 'Propofol': 'propofol',
    'Dexmedetomidine': 'dexmedetomidine', 'Fentanyl infusion': 'fentanyl', 'Hydromorphone': 'hydromorphone',
    'Cisatracurium': 'paralytics', 'Rocuronium': 'paralytics', 'Heparin': 'heparin', 'Alteplase': 'thrombolytics',
    'Diltiazem': 'diltiazem', 'Labetalol': 'labetalol', 'Nicardipine': 'nicardipine', 'Nitroglycerin infusion': 'nitro',
    'Sodium Nitroprusside': null, 'Potassium Chloride': 'potassium', 'Magnesium Sulfate infusion': 'magnesium',
    'Insulin (Regular)': 'insulin', 'Calcium Gluconate': 'calcium', 'Sodium Bicarbonate infusion': 'bicarb',
    'Hypertonic Saline 3%': 'hypertonic', 'Vancomycin': 'vancomycin', 'Piperacillin-Tazobactam': 'zosyn',
    'Meropenem': 'meropenem', 'Acyclovir': 'acyclovir', 'Packed Red Blood Cells': 'blood', 'Fresh Frozen Plasma': 'blood',
    'Platelets': 'blood', '4-Factor PCC': null, 'Levetiracetam': 'levetiracetam', 'Fosphenytoin': 'phenytoin',
    'Mannitol': null, 'N-Acetylcysteine': null, 'Octreotide': 'octreotide', 'Furosemide': null
  };

  // ── Search ─────────────────────────────────────────────────────────────
  function norm(s){
    return String(s || '').toLowerCase().replace(/½/g, ' half ').replace(/[’']/g, '')
      .replace(/[^a-z0-9%.]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  var STOP = { or: 1, and: 1, the: 1, in: 1, of: 1, a: 1, an: 1, on: 1, with: 1, no: 1, not: 1, any: 1, to: 1, for: 1 };
  function words(s){ return s.split(' ').filter(function(w){ return w && !STOP[w]; }); }
  ITEMS.forEach(function(it){
    it.keys = [it.name].concat(it.alt, it.cls ? [it.cls] : []).map(norm);
    it.words = [];
    it.keys.forEach(function(k){ words(k).forEach(function(w){ if(it.words.indexOf(w) < 0) it.words.push(w); }); });
  });
  // Edit distance, stopping early once it passes `max`
  function dist(a, b, max){
    if(Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur, i, j;
    for(j = 0; j <= b.length; j++) prev[j] = j;
    for(i = 1; i <= a.length; i++){
      cur = [i]; var lo = i;
      for(j = 1; j <= b.length; j++){
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if(cur[j] < lo) lo = cur[j];
      }
      if(lo > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  function score(it, q, qw){
    var best = 0;
    it.keys.forEach(function(k){
      if(k === q) best = Math.max(best, 100);
      else if(k.indexOf(q) === 0) best = Math.max(best, 80);
      else if(q.length >= 3 && k.indexOf(q) > 0) best = Math.max(best, 40);
    });
    if(best < 60 && qw.length && qw.every(function(w){ return it.words.some(function(x){ return x.indexOf(w) === 0; }); }))
      best = Math.max(best, qw.length > 1 ? 70 : 60);
    if(!best && q.length >= 4){
      var max = q.length >= 7 ? 2 : 1;
      it.keys.concat(it.words).forEach(function(k){
        if(k.length >= 4 && dist(q, k, max) <= max) best = Math.max(best, 20);
      });
    }
    return best;
  }
  var KIND_ORDER = { med: 0, rule: 1, device: 2, behavior: 3 };
  var LVL_ORDER = { bls: 0, ils: 1, als: 2, team: 3, hold: 4 };
  function search(text){
    var q = norm(text), qw = words(q);
    if(!q) return [];
    var out = [];
    ITEMS.forEach(function(it){ var s = score(it, q, qw); if(s) out.push({ item: it, score: s }); });
    // Close spellings only count when nothing matches as typed
    if(out.some(function(r){ return r.score >= 40; })) out = out.filter(function(r){ return r.score >= 40; });
    out.sort(function(a, b){
      return b.score - a.score || (a.item.byClass - b.item.byClass) || KIND_ORDER[a.item.kind] - KIND_ORDER[b.item.kind]
          || LVL_ORDER[a.item.lvl] - LVL_ORDER[b.item.lvl] || (a.item.name < b.item.name ? -1 : 1);
    });
    return out;
  }
  // A name that looks like an antibiotic but isn't on either list
  function looksAntibiotic(text){
    var q = norm(text);
    return /^[a-z]{4,}$/.test(q) && (/(cillin|mycin|micin|penem|floxacin|cycline)$/.test(q) || /^cef/.test(q));
  }

  // ── Verdicts ───────────────────────────────────────────────────────────
  var PILL = { bls: 'BLS', ils: 'AEMT', als: 'Paramedic', team: 'Team', hold: 'Hold first', unknown: 'Paramedic' };
  var LINE = {
    bls: 'Yes. BLS level: an EMT crew can take it, so your AEMT crew can too.',
    ils: 'Yes, your AEMT crew can take it.',
    als: 'No. This needs a Paramedic crew.',
    team: 'Specialty team: the facility team rides with an AMR Paramedic crew.',
    hold: 'Not a voluntary transport until a hold is in place.',
    unknown: 'Not on either list, so it needs a Paramedic crew.'
  };
  function verdict(it){
    var lvl = it ? it.lvl : 'unknown';
    return { lvl: lvl, pill: PILL[lvl], line: it && it.cond && lvl === 'ils' ? 'Yes, your AEMT crew can take it, with a condition.' : LINE[lvl] };
  }
  function figure(it){ return it ? FIG[it.fig] : 'Figure 3 · on neither list'; }
  // The caller names several things: one Paramedic item, or one on neither
  // list, makes the call Paramedic; otherwise the highest level wins.
  function combine(list){
    if(!list.length) return null;
    var items = list.map(function(x){ return x.id ? BY_ID[x.id] : null; });
    var names = function(f){ return list.filter(function(x, i){ return f(items[i]); }).map(function(x){ return x.id ? BY_ID[x.id].name : x.text; }); };
    var why = [];
    list.forEach(function(x, i){
      if(!items[i]) why.push('“' + x.text + '” is on neither list');
      else if(items[i].lvl === 'als') why.push(items[i].name + ' is on the Paramedic list');
    });
    if(why.length) return { lvl: 'als', pill: PILL.als, line: 'Paramedic crew: ' + why.join('; ') + '.', conds: [] };
    var team = names(function(it){ return it.lvl === 'team'; });
    if(team.length) return { lvl: 'team', pill: PILL.team, line: LINE.team, conds: [] };
    var hold = names(function(it){ return it.lvl === 'hold'; });
    if(hold.length) return { lvl: 'hold', pill: PILL.hold, line: LINE.hold, conds: [] };
    var conds = [];
    items.forEach(function(it){ if(it.cond && it.lvl === 'ils') conds.push({ name: it.name, cond: it.cond }); });
    if(items.some(function(it){ return it.lvl === 'ils'; }))
      return { lvl: 'ils', pill: PILL.ils, line: conds.length ? 'Your AEMT crew can take it, if every condition below is met.' : 'Your AEMT crew can take it. Everything named is on the AEMT list.', conds: conds };
    return { lvl: 'bls', pill: PILL.bls, line: 'BLS: an EMT crew can take it at a fixed rate, monitor only. So can your AEMT crew.', conds: [] };
  }

  window.LOC = {
    guide: { title: 'Determining Level of Care — Kansas City', date: 'Nov 2026', aemtFrom: 'October 12, 2026' },
    items: ITEMS, byId: BY_ID, hosp: HOSP, fig: FIG,
    norm: norm, search: search, looksAntibiotic: looksAntibiotic, verdict: verdict, figure: figure, combine: combine,
    forHosp: function(name){ return Object.prototype.hasOwnProperty.call(HOSP, name) ? (HOSP[name] ? BY_ID[HOSP[name]] : null) : undefined; }
  };
})();
