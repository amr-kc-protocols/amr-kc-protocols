/* Builds aemt/ch15-bls-resuscitation.json.  node aemt/src/ch15/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch15-bls-resuscitation.json');

buildChapter({
  chapter: 15, title: 'BLS Resuscitation',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 15.6 on the 2025 back-blow sequence for choking, 15.7 on mechanical CPR devices after the LINC and PARAMEDIC trials, and 15.8 on continuing CPR to the hospital against a validated termination-of-resuscitation rule. Who may stop resuscitation, physician approval and whether children may ever be pronounced in the field are local policy and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Shock and Resuscitation',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Part 7: Adult Basic Life Support. 2025 American Heart Association Guidelines for CPR and Emergency Cardiovascular Care. Circulation 2025',
    'Part 6: Pediatric Basic Life Support. 2025 American Heart Association and American Academy of Pediatrics Guidelines for CPR and Emergency Cardiovascular Care. Circulation 2025',
    'Part 9: Adult Advanced Life Support. 2025 American Heart Association Guidelines for CPR and Emergency Cardiovascular Care. Circulation 2025',
    'Rubertsson S, Lindgren E, Smekal D, et al. Mechanical chest compressions and simultaneous defibrillation vs conventional cardiopulmonary resuscitation in out-of-hospital cardiac arrest: the LINC randomized trial. JAMA 2014;311:53-61',
    'Perkins GD, Lall R, Quinn T, et al. Mechanical versus manual chest compression for out-of-hospital cardiac arrest (PARAMEDIC). Lancet 2015;385:947-55',
    'Morrison LJ, Visentin LM, Kiss A, et al. Validation of a rule for termination of resuscitation in out-of-hospital cardiac arrest. N Engl J Med 2006;355:478-87',
    'Larsen MP, Eisenberg MS, Cummins RO, Hallstrom AP. Predicting survival from out-of-hospital cardiac arrest: a graphic model. Ann Emerg Med 1993;22:1652-8',
    'Aufderheide TP, Sigurdsson G, Pirrallo RG, et al. Hyperventilation-induced hypotension during cardiopulmonary resuscitation. Circulation 2004;109:1960-5'
  ],
  objectives, blocks, items
}, OUT, fs);
