/* Builds aemt/ch29-face-neck-trauma.json.  node aemt/src/ch29/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch29-face-neck-trauma.json');

buildChapter({
  chapter: 29, title: 'Face and Neck Trauma',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 29.4 on patching an eye after a corneal abrasion, 29.6 on caring for a knocked-out tooth, and 29.8 on spinal immobilization for penetrating neck wounds. Tooth replantation by EMS, airway devices by credential and trauma destinations are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Trauma: Face and Neck Trauma',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Lim CHL, Turner A, Lim BX. Patching for corneal abrasion. Cochrane Database Syst Rev 2016;(7):CD004764',
    'Fouad AF, Abbott PV, Tsilingaridis G, et al. International Association of Dental Traumatology guidelines for the management of traumatic dental injuries: 2. Avulsion of permanent teeth. Dent Traumatol 2020;36:331-42',
    'Haut ER, Kalish BT, Efron DT, et al. Spine immobilization in penetrating trauma: more harm than good? J Trauma 2010;68:115-21',
    'Velopulos CG, Shihab HM, Lottenberg L, et al. Prehospital spine immobilization/spinal motion restriction in penetrating trauma: a practice management guideline from the Eastern Association for the Surgery of Trauma (EAST). J Trauma Acute Care Surg 2018;84:736-44',
    'Strack GB, McClane GE, Hawley D. A review of 300 attempted strangulation cases. Part I: criminal legal issues. J Emerg Med 2001;21:303-9'
  ],
  objectives, blocks, items
}, OUT, fs);
