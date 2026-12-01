/* Builds aemt/ch12-principles-of-pharmacology.json.  node aemt/src/ch12/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch12-principles-of-pharmacology.json');

buildChapter({
  chapter: 12, title: 'Principles of Pharmacology',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 12.1 on pregnancy letter categories, removed from prescription labeling in 2015; 12.4 on the rights of medication administration as a goal rather than a method; and 12.6 on how often prehospital pediatric doses are wrong. Drugs named here illustrate principles and are not a formulary. Which medications each credential level carries and gives is local scope and belongs in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Pharmacology',
    'NHTSA National EMS Scope of Practice Model (2019)',
    '2025 American Heart Association Guidelines for CPR and Emergency Cardiovascular Care',
    'U.S. Food and Drug Administration. Content and Format of Labeling for Human Prescription Drug and Biological Products; Requirements for Pregnancy and Lactation Labeling. Federal Register 2014;79:72063-103',
    'U.S. Drug Enforcement Administration. Controlled Substances Act schedules (21 U.S.C. 812; 21 CFR 1308)',
    'Institute for Safe Medication Practices. The five rights: a destination without a map. ISMP Medication Safety Alert! January 25, 2007',
    'Institute for Safe Medication Practices. ISMP List of High-Alert Medications in Acute Care Settings (2024)',
    'Hoyle JD, Davis AT, Putman KK, Trytko JA, Fales WD. Medication dosing errors in pediatric patients treated by emergency medical services. Prehosp Emerg Care 2012;16:59-66',
    'American Geriatrics Society 2023 Updated AGS Beers Criteria for Potentially Inappropriate Medication Use in Older Adults. J Am Geriatr Soc 2023;71:2052-81'
  ],
  objectives, blocks, items
}, OUT, fs);
