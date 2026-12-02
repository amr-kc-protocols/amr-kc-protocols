/* Builds aemt/ch32-abdominal-genitourinary-trauma.json.  node aemt/src/ch32/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch32-abdominal-genitourinary-trauma.json');

buildChapter({
  chapter: 32, title: 'Abdominal and Genitourinary Trauma',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 32.2 on how far to trust the abdominal exam, 32.4 on labeling entrance and exit wounds, and 32.7 on minor trauma in pregnancy. Fluid targets, analgesics, evidence handling and obstetric and pediatric trauma destinations are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Trauma: Abdominal and Genitourinary Trauma',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Nishijima DK, Simel DL, Wisner DH, Holmes JF. Does this adult patient have a blunt intra-abdominal injury? JAMA 2012;307:1517-27',
    'Collins KA, Lantz PE. Interpretation of fatal, multiple, and exiting gunshot wounds by trauma specialists. J Forensic Sci 1994;39:94-9',
    'Barraco RD, Chiu WC, Clancy TV, et al. Practice management guidelines for the diagnosis and management of injury in the pregnant patient: the EAST Practice Management Guidelines Work Group. J Trauma 2010;69:211-4'
  ],
  objectives, blocks, items
}, OUT, fs);
