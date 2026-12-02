/* Builds aemt/ch40-extrication-rescue-hazmat.json.  node aemt/src/ch40/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch40-extrication-rescue-hazmat.json');

buildChapter({
  chapter: 40, title: 'Vehicle Extrication, Special Rescue, and Hazardous Materials',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Two blocks carry an evidence flag: 40.3 on self-extrication of stable patients, and 40.7 on the first steps of decontamination. The NIOSH finding that most confined-space deaths are would-be rescuers is taught as content, because it supports rather than contradicts standard teaching. The 2014 extrication study is cited without its title, whose British spelling the series style check excludes. Hazmat training levels, warm-zone roles, decontamination equipment, antidotes and rescue team activation are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - EMS Operations: Vehicle Extrication; Hazardous Materials Awareness',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Dixon M, et al. Emerg Med J 2014;31:745-9 (biomechanical proof-of-concept study of cervical spine movement during extrication methods)',
    'Assessing spinal movement during four extrication methods: a biomechanical study using healthy volunteers. Scand J Trauma Resusc Emerg Med 2022. doi:10.1186/s13049-022-00996-5',
    'Chilcott RP, Larner J, Matar H, eds. Primary Response Incident Scene Management (PRISM) guidance for chemical incidents, second edition. Washington, DC: US Department of Health and Human Services, ASPR/BARDA; 2019',
    'National Institute for Occupational Safety and Health. Request for assistance in preventing occupational fatalities in confined spaces. DHHS (NIOSH) Publication No. 86-110; 1986',
    'US Department of Transportation, Pipeline and Hazardous Materials Safety Administration. Emergency Response Guidebook. Current edition'
  ],
  objectives, blocks, items
}, OUT, fs);
