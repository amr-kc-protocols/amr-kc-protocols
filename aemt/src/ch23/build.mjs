/* Builds aemt/ch23-toxicology.json.  node aemt/src/ch23/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch23-toxicology.json');

buildChapter({
  chapter: 23, title: 'Toxicology',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 23.1 on fentanyl exposure through the skin (ACMT/AACT), 23.2 on routine activated charcoal (AACT/EAPCCT), and 23.4 on large naloxone doses for fentanyl. Naloxone products and doses, charcoal, and leave-behind naloxone programs by credential level are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Medicine: Toxicology',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Moss MJ, Warrick BJ, Nelson LS, et al. ACMT and AACT position statement: preventing occupational fentanyl and fentanyl analog exposure to emergency responders. Clin Toxicol 2018;56:297-300',
    'Chyka PA, Seger D, Krenzelok EP, Vale JA. Position paper: single-dose activated charcoal. Clin Toxicol 2005;43:61-87',
    'Lavonas EJ, Akpunonu PD, Arens AM, et al. 2023 American Heart Association focused update on the management of patients with cardiac arrest or life-threatening toxicity due to poisoning. Circulation 2023;148:e149-e184',
    'Moe J, Godwin J, Purssell R, et al. Naloxone dosing in the era of ultra-potent opioid overdoses: a systematic review. CJEM 2020;22:178-86',
    'Friedman J, Montero F, Bourgois P, et al. Xylazine spreads across the US: a growing component of the increasingly synthetic and polysubstance overdose crisis. Drug Alcohol Depend 2022;233:109380',
    'Heard KJ. Acetylcysteine for acetaminophen poisoning. N Engl J Med 2008;359:285-92',
    'Part 7: Adult Basic Life Support. 2025 American Heart Association Guidelines for CPR and Emergency Cardiovascular Care. Circulation 2025'
  ],
  objectives, blocks, items
}, OUT, fs);
