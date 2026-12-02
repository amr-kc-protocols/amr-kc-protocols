/* Builds aemt/ch33-orthopedic-trauma.json.  node aemt/src/ch33/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch33-orthopedic-trauma.json');

buildChapter({
  chapter: 33, title: 'Orthopedic Trauma',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 33.4 on springing the pelvis to test stability, 33.5 on where to place a pelvic binder, and 33.7 on a knee dislocation that has reduced. Traction splints are taught with their contraindications and without a flag, because outcome evidence is limited. Splint and binder devices, reduction of dislocations, analgesics and destinations are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Trauma: Orthopedic Trauma',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Shlamovitz GZ, Mower WR, Bergman J, et al. How (un)useful is the pelvic ring stability examination in diagnosing mechanically unstable pelvic fractures in blunt trauma patients? J Trauma 2009;66:815-20',
    'Bonner TJ, Eardley WGP, Newell N, et al. Accurate placement of a pelvic binder improves reduction of unstable fractures of the pelvic ring. J Bone Joint Surg Br 2011;93:1524-8',
    'Medina O, Arom GA, Yeranosian MG, et al. Vascular and nerve injury after knee dislocation: a systematic review. Clin Orthop Relat Res 2014;472:2621-9'
  ],
  objectives, blocks, items
}, OUT, fs);
