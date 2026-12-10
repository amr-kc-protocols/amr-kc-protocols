// Independence 911 Quiz: question bank for independence-quiz.html.
//
// The follow-up to the class "Taking a 911 Call in Independence, Missouri"
// (AMR KC Clinical Education, December 10, 2026), for AMR KC crews running
// mutual-aid 911 calls for AMR Independence.
//
// Sources, and only these:
//   - AMR Independence, Level of Care & Tiered Response, pp. 10–12
//   - Email answers from AMR Independence leadership, December 10, 2026:
//     Matthew Sneed (Operations Manager, West Region) and Marianne Kilgore, NRP
//   - AMR KC Clinical Education confirmations, December 10, 2026 (LOGIS,
//     MARCER for TCD destinations, Centerpoint for medical control)
//   - MARCER / KC Region Time Critical Diagnosis Plan, effective Jan 17, 2025
//   - protocols-2026.pdf, the 2026 AMR KC Medical Protocols. `page` is the PDF
//     page, so the quiz can open the protocol at the right spot.
//
// Nothing here asks about what Independence hasn't answered yet: response
// modes, who may cancel a responding ALS unit, who may release Police,
// pediatric vital-sign ranges, or the ePCR when Fire treated first. When those
// answers come, add questions for them and bump INDEP_VERSION.
//
// Each question: id, cat (topic shown on the results), q, opts (four plain
// strings; the page letters and shuffles them), ans (index into opts), exp,
// ref, page (KC protocol questions only). Explanations must not point at an
// option letter, because the options are shuffled. Everyone answers the same
// set. test/independencequiz.test.mjs guards the structure.
var INDEP_VERSION = '2026-12-10';
var INDEP_PASS = 0.8;
var INDEP_BANK = [

  // ── Dispatch and radio ─────────────────────────────────────────────────
  {id:1, cat:'Dispatch and radio',
   q:'You get a mutual-aid assignment in Independence. Where do you accept the call and make your status changes?',
   opts:['By radio to Independence dispatch; LOGIS isn’t used there','In LOGIS, the same as in KC Metro','By phone to the Independence on-duty supervisor','On IFD Dispatch, so Fire hears it too'], ans:1,
   exp:'One Independence 911 center dispatches AMR, Fire and Police. KC crews use the LOGIS device exactly as they do at home: accept the call there and make every status change there.',
   ref:'AMR KC Clinical Education confirmation; M. Sneed, AMR Independence, Dec 10, 2026'},
  {id:2, cat:'Dispatch and radio',
   q:'Which radio talkgroup carries your AMR traffic on an Independence call?',
   opts:['IFD Dispatch','The KC Metro AMR talkgroup','AMR INDEP','Whichever channel Fire is using on scene'], ans:2,
   exp:'AMR traffic in Independence is on AMR INDEP. You can listen to Independence Fire on IFD Dispatch, but keep AMR traffic off it. If you need ALS right away, ask on the radio, not by phone message.',
   ref:'M. Sneed, AMR Independence, Dec 10, 2026'},
  {id:3, cat:'Dispatch and radio',
   q:'Your LOGIS device and your radio both fail in the middle of an Independence call. What does Independence want you to do?',
   opts:['Finish the call and report it at the end of the shift','Call Independence Fire on their station line','Ask Centerpoint to relay your statuses','Use a personal phone to call the on-duty supervisor'], ans:3,
   exp:'The fallback is a personal phone call to the on-duty supervisor (ODS) at 816-547-2310 for guidance. Report and document the failure too, as KC TP01 requires.',
   ref:'M. Sneed, AMR Independence, Dec 10, 2026; KC TP01'},

  // ── Scene safety ───────────────────────────────────────────────────────
  {id:4, cat:'Scene safety',
   q:'Inside a house, someone pulls a knife. You and your partner get out. What do you call over the Independence radio?',
   opts:['Code purple','Code red','An all-call on IFD Dispatch','A request for a welfare check'], ans:0,
   exp:'A crew in danger calls code purple on the AMR radio. In Independence it sends everyone, AMR supervisors included. Leave together first; take the patient only if you can do it safely.',
   ref:'M. Kilgore, NRP, and M. Sneed, AMR Independence, Dec 10, 2026'},
  {id:5, cat:'Scene safety',
   q:'Dispatch didn’t stage an assault call, but what you hear on the way makes you uneasy. What does Independence expect?',
   opts:['Go in; only dispatch can stage a call','Your call: stage nearby and wait for Police','Park at the address with your lights off','Ask Fire to enter first and clear the scene'], ans:1,
   exp:'Staging is at the crew’s discretion in Independence, whether or not dispatch staged the call. Stage usually a few blocks away, unless dispatch says farther, and wait for Independence Police.',
   ref:'M. Sneed and M. Kilgore, AMR Independence, Dec 10, 2026'},
  {id:6, cat:'Scene safety',
   q:'You’re staged for Police on an Independence call. How do you find out the scene is secure?',
   opts:['An officer waves you in from the curb outside','You go in after 10 minutes with no update','Dispatch tells you, after Police report it','Fire calls you on IFD Dispatch'], ans:2,
   exp:'Once Independence Police secure the scene, they tell dispatch, and dispatch tells you. If you’re no longer needed, the cancel comes from dispatch too.',
   ref:'M. Sneed, AMR Independence, Dec 10, 2026'},

  // ── Fire, Police and crashes ───────────────────────────────────────────
  {id:7, cat:'Fire, Police and crashes',
   q:'How does Independence Fire decide whether to come to a medical call?',
   opts:['They come to every 911 medical call in the city','Only when the AMR crew on scene asks for them','Key words in the call, like chest pain; not guaranteed','Only when the call is dispatched as ALS'], ans:2,
   exp:'IFD uses criteria-based dispatch: key words such as chest pain, unresponsive or shortness of breath. There’s no guarantee they come, so don’t count on them. If you need Fire, request them through AMR dispatch.',
   ref:'M. Sneed, AMR Independence, Dec 10, 2026'},
  {id:8, cat:'Fire, Police and crashes',
   q:'You’re the first unit at a crash with several patients. What does Independence want to hear from you?',
   opts:['A size-up, color triage count, and what to send','The vehicle count and the nearest cross street','Nothing until Fire arrives and takes command','A full head-to-toe report on each patient'], ans:0,
   exp:'The first crew gives dispatch a size-up of the scene, a patient count by triage color (green, yellow, red, black), the resources needed, and whether they should come ALS or BLS, emergent or not.',
   ref:'M. Kilgore, NRP, AMR Independence, Dec 10, 2026'},
  {id:9, cat:'Fire, Police and crashes',
   q:'At a traffic crash in Independence, who coordinates the medical care?',
   opts:['Independence Fire, because they have command','Police, until the scene is clear','Whichever agency arrived first','AMR; Fire runs incident command'], ans:3,
   exp:'IFD establishes incident command at crashes, but all medical care is coordinated by AMR. If a BC or QRV is on the call, they take command of AMR’s response.',
   ref:'M. Sneed, AMR Independence, Dec 10, 2026'},

  // ── ALS criteria ───────────────────────────────────────────────────────
  {id:10, cat:'ALS criteria',
   q:'Which of these, by itself, meets Independence’s criteria for ALS transport?',
   opts:['A saline lock started before you arrived','An isolated ankle injury with good pulses','A GCS of 14 in a patient whose baseline is 15','A 40-year-old with a small cut on the hand'], ans:2,
   exp:'A GCS of 14 or lower, unless that is the patient’s baseline, is one of Independence’s seven ALS indications. A saline lock alone doesn’t make a patient ALS, and an isolated, stable injury can go BLS if nothing else applies.',
   ref:'AMR Independence, Level of Care & Tiered Response, p. 10'},
  {id:11, cat:'ALS criteria',
   q:'An adult at rest has these vital signs. Which one is an Independence ALS trigger?',
   opts:['Heart rate 112','Breathing rate 28','Systolic BP 96','Diastolic BP 104'], ans:2,
   exp:'The adult triggers are heart rate under 60 or over 120, breathing rate under 10 or over 30, systolic under 100 or over 180, and diastolic over 120. Only the systolic of 96 is outside them.',
   ref:'AMR Independence, Level of Care & Tiered Response, p. 10'},
  {id:12, cat:'ALS criteria',
   q:'Independence lists a few questions that each make a patient an ALS transport if the answer is yes. Which is one of them?',
   opts:['Is the patient high-risk, such as on a blood thinner?','Did the patient call 911 themselves?','Is the ride to the hospital more than 10 minutes long?','Does the patient have a saline lock?'], ans:0,
   exp:'The four questions: vitals outside the triggers when you’re ready to go; getting or needing ALS care; unstable; or high-risk (under 12, over 65, blood thinners, history). Any yes means ALS transport. A saline lock alone is fine for BLS.',
   ref:'AMR Independence, Level of Care & Tiered Response, p. 10'},
  {id:13, cat:'ALS criteria',
   q:'Your patient was speaking in short phrases and is now drowsy, with poor chest rise. What happens right away?',
   opts:['A nonrebreather mask, then recheck in 5 minutes','Get a full history before treating','Place an iGel before trying a BVM','Assist with a BVM; partner requests ALS'], ans:3,
   exp:'Drowsy with poor chest rise means breathing is inadequate. One EMT assists ventilation with a BVM now, and the partner requests ALS at the same time. Severe shortness of breath or respiratory failure is an Independence ALS indication.',
   ref:'KC VIII-C1 Airway Management; AMR Independence, Level of Care & Tiered Response, p. 10', page:144},

  // ── Wait or go ─────────────────────────────────────────────────────────
  {id:14, cat:'Wait or go',
   q:'Your patient now meets ALS criteria. What is the first step in Independence’s ALS upgrade flowchart?',
   opts:['Ask dispatch for ALS and its ETA','Load and go, then tell dispatch en route','Call Centerpoint for permission to transport','Ask Fire to send a paramedic'], ans:0,
   exp:'The BLS crew requests the ALS intercept and the estimated wait through dispatch. Dispatch decides what to send (an ALS ambulance, a QRV or an ALS supervisor) and tells you which unit is coming and when.',
   ref:'AMR Independence, Level of Care & Tiered Response, pp. 11–12'},
  {id:15, cat:'Wait or go',
   q:'ALS is 4 minutes out and the right hospital is 15 minutes away. Your patient needs ALS but isn’t time-critical. What do you do?',
   opts:['Go now and meet ALS on the way','Wait for ALS and keep treating','Transport BLS and let dispatch know','Ask Fire for a paramedic to ride along'], ans:1,
   exp:'If ALS will reach you before you could reach the hospital, wait and keep treating. Rapid BLS transport is only for time-critical patients who are closer to the hospital than ALS is to you.',
   ref:'AMR Independence, Level of Care & Tiered Response, pp. 11–12'},
  {id:16, cat:'Wait or go',
   q:'Suspected stroke. ALS is 15 minutes out, the stroke center is 5 minutes away, and no Fire paramedic is on scene. What does Independence expect?',
   opts:['Wait for ALS, because a BLS unit can’t carry an ALS patient','Transport without delay; meet ALS en route if you can','Wait on scene for Fire to send a paramedic','Call Centerpoint and wait for an answer before moving'], ans:1,
   exp:'For a time-critical patient (suspected MI or stroke, or one who needs rapid definitive care) who is closer to the hospital than ALS is to you, don’t delay: transport, and meet ALS en route if you can. It is an exception to normal operations, never the plan.',
   ref:'AMR Independence, Level of Care & Tiered Response, pp. 11–12; M. Kilgore, NRP, Dec 10, 2026'},

  // ── Authority and handoff ──────────────────────────────────────────────
  {id:17, cat:'Authority and handoff',
   q:'An Independence Fire paramedic says your patient meets ALS criteria. You disagree. What does Independence require of your crew?',
   opts:['Decline; the transport crew sets the level of care','Relay their ALS intercept request through dispatch','Have the Fire paramedic call it in on IFD Dispatch','Transport BLS and note the disagreement in the chart'], ans:1,
   exp:'When Fire paramedics find ALS criteria in the presence of a BLS ambulance, the BLS crew makes the ALS intercept request through dispatch. BLS crews can’t refuse to relay it.',
   ref:'AMR Independence, Level of Care & Tiered Response, pp. 11–12'},
  {id:18, cat:'Authority and handoff',
   q:'On scene: a Fire paramedic, a Fire EMT, and you as the transport EMT. Under Independence’s order of on-scene authority, who is highest?',
   opts:['You, because your crew transports','The Fire EMT, because Fire arrived first','Whoever has the most years in EMS','The Fire paramedic'], ans:3,
   exp:'The order is: QRV paramedic or EMS/Fire EMS chief officer, then the transport paramedic, then the Fire paramedic, then the transport EMT, then the Fire EMT. The highest authority’s decision stands until a higher one arrives or medical control directs otherwise.',
   ref:'AMR Independence, Level of Care & Tiered Response, pp. 10–12'},
  {id:19, cat:'Authority and handoff',
   q:'Fire and your crew have both treated the patient when the ALS unit arrives. Who gives ALS a report?',
   opts:['Only Fire, because they treated first','Both your crew and Fire','Only your crew, because you’re the transport unit','Nobody; ALS starts a fresh assessment'], ans:1,
   exp:'When ALS arrives, they want a report from the ambulance crew and from Fire. Have yours ready: what you found, what changed, and what you did.',
   ref:'M. Kilgore, NRP, AMR Independence, Dec 10, 2026'},

  // ── Stroke and TCD ─────────────────────────────────────────────────────
  {id:20, cat:'Stroke and TCD',
   q:'The spouse says the patient was normal at 08:20, was found on the floor at 08:55, and 911 was called at 09:10. What is last known well?',
   opts:['08:55','09:10','08:20','The time you reach the patient'], ans:2,
   exp:'Last known well is the last time the patient was seen normal: 08:20. Being found at 08:55 and the call at 09:10 come later. Using either would make the patient look earlier in the treatment window than they are.',
   ref:'KC VIII-A9 Stroke / CVA; class Case A', page:137},
  {id:21, cat:'Stroke and TCD',
   q:'Your BLS crew has a patient with a positive BE-FAST. Under the MARCER Time Critical Diagnosis plan, where does the patient go?',
   opts:['The closest appropriate stroke center','The closest ER, whatever its stroke level','A comprehensive stroke center, however far','The hospital the patient prefers'], ans:0,
   exp:'For a BLS unit, MARCER sends stroke patients to the closest appropriate stroke center: comprehensive, primary or referral. A positive stroke screen is also an Independence ALS indication, so request ALS.',
   ref:'MARCER Time Critical Diagnosis Plan (eff. Jan 17, 2025), p. 17'},

  // ── Refusals ───────────────────────────────────────────────────────────
  {id:22, cat:'Refusals',
   q:'Under KC TP04, a patient has decision-making capacity if they can understand the information, appreciate the consequences, reason about the options, and…',
   opts:['state the date and who the president is','sign the refusal form','communicate a consistent choice','name a family member you can call'], ans:2,
   exp:'The four parts of capacity are understand, appreciate, reason, and communicate a consistent choice. Knowing the date is orientation, not capacity, and signing a form proves neither. Independence uses the same refusal standards as KC Metro.',
   ref:'KC TP04 Consent and Refusal of Treatment; M. Sneed, Dec 10, 2026', page:165},
  {id:23, cat:'Refusals',
   q:'A 45-year-old on apixaban passed out briefly after an assault. They know their name and the date but keep asking what happened. Can they refuse?',
   opts:['Yes; alert and oriented means capacity','Yes, as long as they sign the form','Only if a family member agrees','No; their capacity is in doubt'], ans:3,
   exp:'Being alert and oriented isn’t capacity. Asking the same question again and again means new memory loss, and a patient without capacity can’t refuse. The blackout and the blood thinner also meet Independence ALS criteria. If it’s confusing on scene, call a QRV or Centerpoint.',
   ref:'M. Sneed and M. Kilgore, AMR Independence, Dec 10, 2026; class Case B'},
  {id:24, cat:'Refusals',
   q:'Independence says some patients go to the closest most appropriate ER instead of being released on their own refusal. Which patient is one?',
   opts:['A 16-year-old who isn’t emancipated','An alert adult who explains the risks back to you','An adult who only declines a bandage for a scrape','A patient whose ride home is already waiting'], ans:0,
   exp:'Independence lists three: a patient whose condition or mental status is uncertain, one who is intoxicated without decision-making capacity, and a minor who isn’t emancipated. They are transported to the closest most appropriate ER.',
   ref:'M. Kilgore, NRP, AMR Independence, Dec 10, 2026'},
  {id:25, cat:'Refusals',
   q:'Your two-EMT crew has a patient who wants to refuse, and there’s confusion on scene about whether they can. Who does Independence say you can call?',
   opts:['A QRV, or Centerpoint by radio','Independence Police','The patient’s own doctor','KC Metro dispatch'], ans:0,
   exp:'A BLS crew can complete a refusal the same as an ALS crew, unless the patient needs care or assessment beyond BLS scope; then call ALS to handle it. If there’s confusion on scene, call a QRV or contact Centerpoint by radio for medical control.',
   ref:'M. Sneed, AMR Independence, Dec 10, 2026'}
];
