/* Builds aemt/ch20-gastrointestinal-urologic.json.  node aemt/src/ch20/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch20-gastrointestinal-urologic.json');

buildChapter({
  chapter: 20, title: 'Gastrointestinal and Urologic Emergencies',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 20.2 on listening for bowel sounds, 20.3 on orthostatic vital signs to detect blood loss, and 20.4 on withholding analgesia so as not to mask an acute abdomen. Analgesics, antiemetics and fluid volumes by credential level are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Medicine: Abdominal and Gastrointestinal Disorders; Genitourinary and Renal',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Breum BM, Rud B, Kirkegaard T, Nordentoft T. Accuracy of abdominal auscultation for bowel obstruction. World J Gastroenterol 2015;21:10018-24',
    'McGee S, Abernethy WB, Simel DL. Is this patient hypovolemic? JAMA 1999;281:1022-9',
    'Manterola C, Vial M, Moraga J, Astudillo P. Analgesia in patients with acute abdominal pain. Cochrane Database Syst Rev 2011;(1):CD005660',
    'Laine L, Barkun AN, Saltzman JR, Martel M, Leontiadis GI. ACG Clinical Guideline: Upper Gastrointestinal and Ulcer Bleeding. Am J Gastroenterol 2021;116:899-917',
    'Pathan SA, Mitra B, Cameron PA. A systematic review and meta-analysis comparing the efficacy of nonsteroidal anti-inflammatory drugs, opioids, and paracetamol in the treatment of acute renal colic. Eur Urol 2018;73:583-95',
    'Freedman SB, Adler M, Seshadri R, Powell EC. Oral ondansetron for gastroenteritis in a pediatric emergency department. N Engl J Med 2006;354:1698-705',
    'Evans L, Rhodes A, Alhazzani W, et al. Surviving Sepsis Campaign: international guidelines for management of sepsis and septic shock 2021. Crit Care Med 2021;49:e1063-e1143'
  ],
  objectives, blocks, items
}, OUT, fs);
