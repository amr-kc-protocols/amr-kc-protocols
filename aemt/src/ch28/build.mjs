/* Builds aemt/ch28-soft-tissue-trauma.json.  node aemt/src/ch28/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch28-soft-tissue-trauma.json');

buildChapter({
  chapter: 28, title: 'Soft-Tissue Trauma',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 28.2 on sterile saline against tap water for wound cleaning, 28.6 on how long to cool a burn, and 28.7 on estimating burn size. Burn fluid rates, burn center and hand surgery destinations, crush protocols and analgesics are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Trauma: Soft-Tissue Trauma',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Fernandez R, Griffiths R. Water for wound cleansing. Cochrane Database Syst Rev 2012;(2):CD003861',
    'Griffin B, Cabilan CJ, Ayoub B, et al. Cool running water first aid decreases skin grafting requirements in pediatric burns: a cohort study of two thousand four hundred ninety-five children. Ann Emerg Med 2020;75:75-85',
    'ILCOR First Aid Task Force. Duration of cooling with water for thermal burns as a first aid intervention: a systematic review. Burns 2022;48:251-62',
    'Harish V, Raymond AP, Issler AC, et al. Accuracy of burn size estimation in patients transferred to adult Burn Units in Sydney, Australia: an audit of 698 patients. Burns 2015;41:91-9',
    'Rossiter ND, Chapman P, Haywood IA. How big is a hand? Burns 1996;22:230-1',
    'Sever MS, Vanholder R. Recommendation for the management of crush victims in mass disasters. Nephrol Dial Transplant 2012;27(suppl 1):i1-i67'
  ],
  objectives, blocks, items
}, OUT, fs);
