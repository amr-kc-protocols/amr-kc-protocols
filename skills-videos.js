/* Skills Videos — the procedure demonstrations posted in the Field Guide.
 *
 * Source: Quarterly_Procedure_Videos.xlsx (Section V, 2026 protocols). Only
 * videos that passed every check are here: the link resolves on YouTube
 * (oEmbed, Dec 3, 2026), the title and channel match, it sits on the right
 * procedure and scope, and no open flag remains on the source or the
 * content. Held videos stay in the spreadsheet's App status column until
 * their check is cleared; test/videos.test.mjs fails if one appears here.
 *
 * scope: all = EMT, AEMT and PM; aemt = AEMT and PM; pm = paramedic only.
 * Titles are YouTube's own and are escaped when rendered.
 */
window.SKILL_VIDEO_QUARTERS = [
  {q:1, name:'Airway & breathing'},
  {q:2, name:'Access & cardiac'},
  {q:3, name:'Trauma'},
  {q:4, name:'Specialty care'},
];
window.SKILL_VIDEOS = [
  {q:1, c:"V-1", skill:"Two-person BVM", scope:"all",
   note:"Two-person setup and mask seal: one provider holds the seal, one squeezes.",
   videos:[
     {id:"3miDnZOhAjU", title:"Bag-Valve-Mask Ventilation: Two-Person Bag-Valve-Mask Technique | Difficult Airway", channel:"Medmastery"},
   ]},
  {q:1, c:"V-2", skill:"Oxygen administration", scope:"all",
   note:"Cannula and mask equipment review.",
   videos:[
     {id:"WOhn6oBJq5s", title:"Oxygen Administration", channel:"UNM EMT"},
   ]},
  {q:1, c:"V-3A", skill:"Upper-airway suction", scope:"all",
   note:"Yankauer demonstration.",
   videos:[
     {id:"TAZLx-Dmk08", title:"How To Perform Suction | EMT Skill", channel:"Chicago EMT Training"},
   ]},
  {q:1, c:"V-6", skill:"LTV 1200 ventilation", scope:"aemt",
   note:"Device setup. Practice the failure-to-BVM transition in lab.",
   videos:[
     {id:"6zYAtB_igZo", title:"Vyaire LTV 1200: Unboxing, Overview, and Setup", channel:"ReNew Biomedical"},
   ]},
  {q:1, c:"V-18", skill:"OPA and NPA insertion", scope:"all",
   note:"Airway adjunct demonstration on a manikin: OPA, NPA, i-gel and BVM.",
   videos:[
     {id:"3oWsRdLe-gE", title:"BLS Airway Adjuncts Made EASY | OPA, NPA, I-gel & BVM Explained | 2026", channel:"Ross Training Academy"},
   ]},
  {q:1, c:"V-19", skill:"i-gel supraglottic airway", scope:"all",
   note:"Manufacturer training from Intersurgical (USA).",
   videos:[
     {id:"YuG6k6ndBpM", title:"i-gel® supraglottic airway from Intersurgical - training and guidance (USA)", channel:"intersurgical"},
   ]},
  {q:2, c:"V-7", skill:"Peripheral IV access", scope:"aemt",
   note:"Insertion demonstration.",
   videos:[
     {id:"ZLImaClqezE", title:"Peripheral IV Insertion (Venipuncture) - Clinical Nursing Skills | @LevelUpRN", channel:"Level Up RN"},
   ]},
  {q:2, c:"V-8", skill:"EZ-IO access", scope:"aemt",
   note:"Adult proximal tibia, the preferred site in V-8. Other sites need separate practice.",
   videos:[
     {id:"ZZMAVZhrDHE", title:"Arrow® EZ-IO® System - Proximal Tibia Site Identification and Needle Insertion (Adult, Alert)", channel:"Teleflex"},
   ]},
  {q:2, c:"V-14", skill:"Cardiac monitoring and 12-lead ECG", scope:"all",
   note:"Electrode placement and acquisition. AEMT 12-lead interpretation is limited to STEMI recognition.",
   videos:[
     {id:"JV7HjpLpHcE", title:"12 Lead ECG Placement Example - How to Perform a 12 Lead", channel:"MiniMedLessons"},
   ]},
  {q:2, c:"V-15", skill:"Synchronized cardioversion", scope:"pm",
   note:"LIFEPAK 15 controls. Use V-15 for energy selection.",
   videos:[
     {id:"BqiIBE8avO4", title:"How to Perform Synchronised Cardioversion | Lifepak 15 | Paramedic Guide", channel:"AllThingsParamedic"},
   ]},
  {q:2, c:"V-16", skill:"Transcutaneous pacing", scope:"pm",
   note:"LIFEPAK 15 controls. Confirm mechanical capture with a femoral or brachial pulse, not the monitor alone.",
   videos:[
     {id:"-b4FY5wpYV8", title:"How to Pace a Patient: Transcutaneous Pacing on the Lifepak 15", channel:"AllThingsParamedic"},
   ]},
  {q:2, c:"V-20", skill:"Glucometry", scope:"all",
   note:"Fingerstick and meter use. Practice on the local meter.",
   videos:[
     {id:"kj2SvB-xfTw", title:"How To Take a Blood Sugar | EMT Skill", channel:"Chicago EMT Training"},
   ]},
  {q:2, c:"V-21", skill:"AED operation", scope:"all",
   note:"American Red Cross adult AED demo. Practice AED mode on the LIFEPAK 15.",
   videos:[
     {id:"in8j2Q2z3HE", title:"How to Use an AED on an Adult", channel:"American Red Cross"},
   ]},
  {q:2, c:"V-30", skill:"LIFEPAK 15 operation", scope:"all",
   note:"Defibrillation on the LIFEPAK 15. Modes are assigned by credential.",
   videos:[
     {id:"qme0Ia9KSgc", title:"Lifepak 15 Part 1: How to Defibrillate | Paramedic & Critical Care Guide", channel:"AllThingsParamedic"},
   ]},
  {q:3, c:"V-22", skill:"Tourniquet application", scope:"all",
   note:"Combat Application Tourniquet (CAT). SOFTT-W hardware differs.",
   videos:[
     {id:"wWVne7cUrm8", title:"Stop The Bleed: Tourniquet Application", channel:"PrepMedic"},
   ]},
  {q:3, c:"V-23", skill:"Wound packing and pressure dressing", scope:"all",
   note:"Hemostatic gauze packing from the Committee on TCCC. Practice the pressure dressing in lab.",
   videos:[
     {id:"AsKihlJMDjg", title:"Hemostatic Gauze / Wound Packing", channel:"CoTCCC Committee-on-TCCC"},
   ]},
  {q:3, c:"V-25", skill:"Traction splint", scope:"all",
   note:"Sager in the first video (placed medially), Hare in the second (placed laterally).",
   videos:[
     {id:"evT6Loj_keM", title:"Sager Traction Splint | EMS Training & Education | EMT - EMR - Paramedic - Rescue - First Responders", channel:"Lomeli EMS Productions"},
     {id:"1MNuglsBcF8", title:"Hare Traction Splint Tutorial for EMT Students | EMT Skills Demo", channel:"EMS Training with Captain Dalton"},
   ]},
  {q:3, c:"V-26", skill:"Extremity splinting", scope:"all",
   note:"Joint and long-bone splinting.",
   videos:[
     {id:"_-FDGSw_GQU", title:"NREMT Skills Sheet: Introduction to Extremity Splinting - Joint and Long Bone", channel:"Best Practice Medicine"},
   ]},
  {q:3, c:"V-27", skill:"Spinal motion restriction", scope:"all",
   note:"Apply the selection and transport criteria in V-27.",
   videos:[
     {id:"wJjHuqeVj1g", title:"Spinal Motion Restriction", channel:"JEMS - Emergency Medical Services"},
   ]},
  {q:4, c:"V-12", skill:"Behavioral sedation", scope:"pm",
   note:"EMS case-based webinar on the agitated patient. Use V-12 for medication orders and post-sedation monitoring.",
   videos:[
     {id:"5YSctxyTVB8", title:"Do No Harm - EMS Care of the Extremely Agitated Patient", channel:"National Association of EMS Educators [NAEMSE]"},
   ]},
  {q:4, c:"V-13", skill:"Sapphire infusion pump", scope:"aemt",
   note:"Starting a continuous mL/h infusion, then updating a running one. AEMTs set up only medications within AEMT scope.",
   videos:[
     {id:"abKSQ6mt-CM", title:"Starting Continuous mLh Only When Using The Sapphire Infusion Pump | Eitan Medical", channel:"Eitan Medical"},
     {id:"jTlTKcs3K44", title:"Continuous Updating Infusion Parameters Using The Sapphire Infusion Pump | Eitan Medical", channel:"Eitan Medical"},
   ]},
  {q:4, c:"V-17A", skill:"LVAD monitoring", scope:"all",
   note:"HeartMate 3 overview and field assessment. Crews monitor; they do not adjust the device.",
   videos:[
     {id:"EYLkFn5LGa4", title:"An Overview of the Left Ventricular Assist Device (LVAD) for EMS", channel:"Division of EMS"},
   ]},
  {q:4, c:"V-17B", skill:"Chest tube monitoring", scope:"aemt",
   note:"Atrium Oasis example. Keep the drain upright and below the chest; never clamp unless ordered.",
   videos:[
     {id:"ksQeLBpvPD0", title:"Chest Tubes: Use and Maintenance of the Atrium Oasis", channel:"Nursing Education"},
   ]},
  {q:4, c:"V-17C", skill:"Arterial line monitoring", scope:"pm",
   note:"Transducer and waveform review for an existing line. Level at the phlebostatic axis.",
   videos:[
     {id:"E0vnD33rDwg", title:"Arterial Lines (A-Line) for Nursing Students: Step-by-Step Setup, Waveform Interpretation, & Safety", channel:"SimpleNursing"},
   ]},
];
