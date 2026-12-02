/* Builds aemt/ch34-environmental-emergencies.json.  node aemt/src/ch34/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch34-environmental-emergencies.json');

buildChapter({
  chapter: 34, title: 'Environmental Emergencies',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 34.5 on cooling exertional heat stroke before transport, 34.6 on rescue breaths in drowning resuscitation, and 34.7 on spinal precautions for submersion victims. Snakebite first aid is taught as consensus without a flag, because the US crotaline algorithm did not evaluate field care. Core temperature measurement by credential, rewarming devices, hypothermic arrest destinations, antivenom and hyperbaric referral are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Medicine: Environmental Emergencies',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Belval LN, Casa DJ, Adams WM, et al. Consensus statement - prehospital care of exertional heat stroke. Prehosp Emerg Care 2018;22:392-7',
    'American Heart Association and American Academy of Pediatrics. 2024 focused update on special circumstances: resuscitation following drowning. Circulation 2024;150:e501-e516',
    'Watson RS, Cummings P, Quan L, et al. Cervical spine injuries among submersion victims. J Trauma 2001;51:658-62',
    'Visscher PK, Vetter RS, Camazine S. Removing bee stings. Lancet 1996;348:301-2'
  ],
  objectives, blocks, items
}, OUT, fs);
