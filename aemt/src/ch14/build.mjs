/* Builds aemt/ch14-shock.json.  node aemt/src/ch14/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch14-shock.json');

buildChapter({
  chapter: 14, title: 'Shock',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 14.4 on the four classes of hemorrhagic shock against registry data, 14.5 on recognizing sepsis after Sepsis-3 and the 2021 Surviving Sepsis Campaign, and 14.7 on raising the legs or head-down positioning for shock. Fluid volumes, targets and sepsis alert criteria are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Shock and Resuscitation',
    'NHTSA National EMS Scope of Practice Model (2019)',
    '2025 American Heart Association Guidelines for CPR and Emergency Cardiovascular Care',
    'Mutschler M, Nienaber U, Brockamp T, et al. A critical reappraisal of the ATLS classification of hypovolaemic shock: does it really reflect clinical reality? Resuscitation 2013;84:309-13',
    'Bickell WH, Wall MJ Jr, Pepe PE, et al. Immediate versus delayed fluid resuscitation for hypotensive patients with penetrating torso injuries. N Engl J Med 1994;331:1105-9',
    'Singer M, Deutschman CS, Seymour CW, et al. The Third International Consensus Definitions for Sepsis and Septic Shock (Sepsis-3). JAMA 2016;315:801-10',
    'Evans L, Rhodes A, Alhazzani W, et al. Surviving Sepsis Campaign: international guidelines for management of sepsis and septic shock 2021. Crit Care Med 2021;49:e1063-e1143',
    'Singletary EM, Zideman DA, De Buck EDJ, et al. Part 9: First Aid: 2015 International Consensus on First Aid Science With Treatment Recommendations. Circulation 2015;132(suppl 1):S269-S311',
    'Mattox KL, Bickell W, Pepe PE, Burch J, Feliciano D. Prospective MAST study in 911 patients. J Trauma 1989;29:1104-12',
    'Schriger DL, Baraff L. Defining normal capillary refill: variation with age, sex, and temperature. Ann Emerg Med 1988;17:932-5'
  ],
  objectives, blocks, items
}, OUT, fs);
