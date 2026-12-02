/* Builds aemt/ch39-transport-operations.json.  node aemt/src/ch39/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch39-transport-operations.json');

buildChapter({
  chapter: 39, title: 'Transport Operations',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 39.3 on lights and siren, 39.4 on restraint in the patient compartment, and 39.5 on children in caregivers\u2019 arms during transport. Lights-and-siren and dispatch priority policies, child restraint devices, offload procedures and air medical activation are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - EMS Operations: Principles of Safely Operating a Ground Ambulance; Air Medical',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Watanabe BL, Patterson GS, Kempema JM, et al. Is use of warning lights and sirens associated with increased risk of ambulance crashes? A contemporary analysis using National Emergency Medical Services Information System (NEMSIS) data. Ann Emerg Med 2019;74:101-9',
    'Hunt RC, Brown LH, Cabinum ES, et al. Is ambulance transport time with lights and siren faster than that without? Ann Emerg Med 1995;25:507-11',
    'Kupas DF, Zavadsky M, Burton B, et al. Joint statement on lights and siren vehicle operations on emergency medical services responses. Prehosp Emerg Care 2022;26:459-61',
    'Becker LR, Zaloshnja E, Levick N, et al. Relative risk of injury and death in ambulances and other emergency vehicles. Accid Anal Prev 2003;35:941-8',
    'National Highway Traffic Safety Administration. Working group best-practice recommendations for the safe transportation of children in emergency ground ambulances. DOT HS 811 677. Washington, DC: NHTSA; 2012'
  ],
  objectives, blocks, items
}, OUT, fs);
