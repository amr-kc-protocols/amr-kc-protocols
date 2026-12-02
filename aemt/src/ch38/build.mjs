/* Builds aemt/ch38-patients-special-challenges.json.  node aemt/src/ch38/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch38-patients-special-challenges.json');

buildChapter({
  chapter: 38, title: 'Patients With Special Challenges',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 38.1 on family members as interpreters, 38.5 on managing a blocked tracheostomy, and 38.6 on chest compressions in patients with ventricular assist devices. The tracheostomy guideline is cited without its journal name, whose British spelling the series style check excludes. Home ventilator management and tracheostomy tube replacement by credential, VAD center destinations, interpreter services and community resources are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Special Patient Populations: Patients With Special Challenges',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Flores G, Laws MB, Mayo SJ, et al. Errors in medical interpretation and their potential clinical consequences in pediatric encounters. Pediatrics 2003;111:6-14',
    'McGrath BA, Bates L, Atkinson D, Moore JA, for the National Tracheostomy Safety Project. Multidisciplinary guidelines for the management of tracheostomy and laryngectomy airway emergencies. 2012;67:1025-41',
    'Peberdy MA, Gluck JA, Ornato JP, et al. Cardiopulmonary resuscitation in adults and children with mechanical circulatory support: a scientific statement from the American Heart Association. Circulation 2017;135:e1115-e1134'
  ],
  objectives, blocks, items
}, OUT, fs);
