/* Builds aemt/ch27-bleeding.json.  node aemt/src/ch27/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch27-bleeding.json');

buildChapter({
  chapter: 27, title: 'Bleeding',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 27.3 on elevation and pressure points (ACS guideline), 27.4 on the tourniquet as a last resort, and 27.5 on loosening a tourniquet periodically. Hemostatic products, tourniquet models, conversion protocols and tranexamic acid by credential level are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Trauma: Bleeding',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Bulger EM, Snyder D, Schoelles K, et al. An evidence-based prehospital guideline for external hemorrhage control: American College of Surgeons Committee on Trauma. Prehosp Emerg Care 2014;18:163-73',
    'Kragh JF Jr, Walters TJ, Baer DG, et al. Survival with emergency tourniquet use to stop bleeding in major limb trauma. Ann Surg 2009;249:1-7',
    'Teixeira PGR, Brown CVR, Emigh B, et al. Civilian prehospital tourniquet use is associated with improved survival in patients with peripheral vascular injury. J Am Coll Surg 2018;226:769-76',
    'Kragh JF Jr, Walters TJ, Baer DG, et al. Practical use of emergency tourniquets to stop bleeding in major limb trauma. J Trauma 2008;64(2 suppl):S38-49',
    'Tunkel DE, Anne S, Payne SC, et al. Clinical practice guideline: nosebleed (epistaxis). Otolaryngol Head Neck Surg 2020;162(1 suppl):S1-S38',
    'American College of Surgeons Committee on Trauma. Stop the Bleed: bleeding control education program'
  ],
  objectives, blocks, items
}, OUT, fs);
