/* Builds aemt/ch22-immunologic-emergencies.json.  node aemt/src/ch22/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch22-immunologic-emergencies.json');

buildChapter({
  chapter: 22, title: 'Immunologic Emergencies',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 22.2 on anaphylaxis without skin signs (WAO 2020), 22.3 on epinephrine in older and cardiac patients, and 22.4 on antihistamines and steroids to treat anaphylaxis and prevent biphasic reactions (2020 practice parameter). Epinephrine formulations, doses, devices and who may give them are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Medicine: Immunology',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Cardona V, Ansotegui IJ, Ebisawa M, et al. World Allergy Organization anaphylaxis guidance 2020. World Allergy Organ J 2020;13:100472',
    'Shaker MS, Wallace DV, Golden DBK, et al. Anaphylaxis - a 2020 practice parameter update, systematic review, and GRADE analysis. J Allergy Clin Immunol 2020;145:1082-123',
    'Pumphrey RS. Lessons for management of anaphylaxis from a study of fatal reactions. Clin Exp Allergy 2000;30:1144-50',
    'Pumphrey RS. Fatal posture in anaphylactic shock. J Allergy Clin Immunol 2003;112:451-2',
    'Lee S, Bellolio MF, Hess EP, Erwin P, Murad MH, Campbell RL. Time of onset and predictors of biphasic anaphylactic reactions: a systematic review and meta-analysis. J Allergy Clin Immunol Pract 2015;3:408-16',
    'Simons FER, Gu X, Simons KJ. Epinephrine absorption in adults: intramuscular versus subcutaneous injection. J Allergy Clin Immunol 2001;108:871-3',
    'Sicherer SH, Simons FER; Section on Allergy and Immunology. Epinephrine for first-aid management of anaphylaxis. Pediatrics 2017;139:e20164006',
    'Visscher PK, Vetter RS, Camazine S. Removing bee stings. Lancet 1996;348:301-2'
  ],
  objectives, blocks, items
}, OUT, fs);
