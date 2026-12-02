/* Builds aemt/ch31-chest-trauma.json.  node aemt/src/ch31/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch31-chest-trauma.json');

buildChapter({
  chapter: 31, title: 'Chest Trauma',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 31.2 on rib fractures in older adults, 31.3 on the three-sided dressing against vented chest seals, and 31.7 on survival from commotio cordis. Needle decompression, analgesics, fluid targets, rendezvous rules and termination of resuscitation in trauma are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Trauma: Chest Trauma',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Bulger EM, Arneson MA, Mock CN, Jurkovich GJ. Rib fractures in the elderly. J Trauma 2000;48:1040-6',
    'Kheirabadi BS, Terrazas IB, Koller A, et al. Vented versus unvented chest seals for treatment of pneumothorax and prevention of tension pneumothorax in a swine model. J Trauma Acute Care Surg 2013;75:150-6',
    'Butler FK, Dubose JJ, Otten EJ, et al. Management of open pneumothorax in Tactical Combat Casualty Care: TCCC guidelines change 13-02. J Spec Oper Med 2013;13:81-6',
    'Maron BJ, Haas TS, Ahluwalia A, et al. Increasing survival rate from commotio cordis. Heart Rhythm 2013;10:219-23',
    'Maron BJ, Gohman TE, Kyle SB, et al. Clinical profile and spectrum of commotio cordis. JAMA 2002;287:1142-6'
  ],
  objectives, blocks, items
}, OUT, fs);
