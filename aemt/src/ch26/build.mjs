/* Builds aemt/ch26-trauma-overview.json.  node aemt/src/ch26/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch26-trauma-overview.json');

buildChapter({
  chapter: 26, title: 'Trauma Overview',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 26.3 on intact eardrums as a sign that blast injury is unlikely, 26.5 on airway-first ordering against hemorrhage-first XABCDE, and 26.6 on the "golden hour" as a fixed sixty-minute rule. Trauma center designations, air medical criteria and destination rules are local and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Trauma: Trauma Overview',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Newgard CD, Fischer PE, Gestring M, et al. National guideline for the field triage of injured patients: recommendations of the National Expert Panel on Field Triage, 2021. J Trauma Acute Care Surg 2022;93(2):e49-e60',
    'Eastridge BJ, Mabry RL, Seguin P, et al. Death on the battlefield (2001-2011): implications for the future of combat casualty care. J Trauma Acute Care Surg 2012;73(6 suppl 5):S431-7',
    'Galvagno SM Jr, Nahmias JT, Young DA. Advanced Trauma Life Support update 2019: management and applications for adults and special populations. Anesthesiol Clin 2019;37:13-32',
    'Lerner EB, Moscati RM. The golden hour: scientific fact or medical "urban legend"? Acad Emerg Med 2001;8:758-60',
    'Newgard CD, Schmicker RH, Hedges JR, et al. Emergency medical services intervals and survival in trauma: assessment of the "golden hour" in a North American prospective cohort. Ann Emerg Med 2010;55:235-46',
    'Haut ER, Kalish BT, Cotton BA, et al. Prehospital intravenous fluid administration is associated with higher mortality in trauma patients: a National Trauma Data Bank analysis. Ann Surg 2011;253:371-7',
    'Harrison CD, Bebarta VS, Grant GA. Tympanic membrane perforation after combat blast exposure in Iraq: a poor biomarker of primary blast injury. J Trauma 2009;67:210-1',
    'Centers for Disease Control and Prevention. Explosions and Blast Injuries: A Primer for Clinicians'
  ],
  objectives, blocks, items
}, OUT, fs);
