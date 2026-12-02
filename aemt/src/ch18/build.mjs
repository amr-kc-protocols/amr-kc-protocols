/* Builds aemt/ch18-cardiovascular-emergencies.json.  node aemt/src/ch18/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch18-cardiovascular-emergencies.json');

buildChapter({
  chapter: 18, title: 'Cardiovascular Emergencies',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 18.3 on "atypical" heart attack symptoms in women, 18.4 on relief with nitroglycerin as a sign of cardiac pain, and 18.7 on a blood pressure difference between the arms in aortic dissection. Who acquires, transmits or interprets a 12-lead, who may give nitroglycerin and under what conditions, and STEMI destinations are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Medicine: Cardiovascular',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Rao SV, O’Donoghue ML, Ruel M, et al. 2025 ACC/AHA/ACEP/NAEMSP/SCAI Guideline for the Management of Patients With Acute Coronary Syndromes. Circulation 2025',
    'Gulati M, Levy PD, Mukherjee D, et al. 2021 AHA/ACC/ASE/CHEST/SAEM/SCCT/SCMR Guideline for the Evaluation and Diagnosis of Chest Pain. Circulation 2021;144:e368-e454',
    'Lichtman JH, Leifheit EC, Safdar B, et al. Sex differences in the presentation and perception of symptoms among young patients with myocardial infarction: evidence from the VIRGO study. Circulation 2018;137:781-90',
    'Henrikson CA, Howell EE, Bush DE, et al. Chest pain relief by nitroglycerin does not predict active coronary artery disease. Ann Intern Med 2003;139:979-86',
    'Klompas M. Does this patient have an acute thoracic aortic dissection? JAMA 2002;287:2262-72',
    'ISIS-2 Collaborative Group. Intravenous streptokinase, oral aspirin, both, or neither among 17,187 cases of suspected acute myocardial infarction. Lancet 1988;2:349-60',
    'Hofmann R, James SK, Jernberg T, et al. Oxygen therapy in suspected acute myocardial infarction. N Engl J Med 2017;377:1240-9',
    'Part 9: Adult Advanced Life Support. 2025 American Heart Association Guidelines for CPR and Emergency Cardiovascular Care. Circulation 2025',
    'Shen WK, Sheldon RS, Benditt DG, et al. 2017 ACC/AHA/HRS Guideline for the Evaluation and Management of Patients With Syncope. Circulation 2017;136:e60-e122',
    'Heidenreich PA, Bozkurt B, Aguilar D, et al. 2022 AHA/ACC/HFSA Guideline for the Management of Heart Failure. Circulation 2022;145:e895-e1032'
  ],
  objectives, blocks, items
}, OUT, fs);
