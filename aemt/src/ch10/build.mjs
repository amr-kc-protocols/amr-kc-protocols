/* Builds aemt/ch10-patient-assessment.json.  node aemt/src/ch10/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch10-patient-assessment.json');

buildChapter({
  chapter: 10, title: 'Patient Assessment',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 10.4 on estimating systolic pressure from palpable pulses, 10.5 on pulse oximetry across skin pigmentation, and 10.7 on the total Glasgow Coma Scale in the field. Trauma destination follows the 2021 national field triage guideline; which hospitals hold which trauma designation, device availability and transport times belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Assessment',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Newgard CD, Fischer PE, Gestring M, et al. National guideline for the field triage of injured patients: recommendations of the National Expert Panel on Field Triage, 2021. J Trauma Acute Care Surg 2022;93(2):e49-e60',
    'Teasdale G, Maas A, Lecky F, et al. The Glasgow Coma Scale at 40 years: standing the test of time. Lancet Neurol 2014;13:844-54',
    'Bledsoe BE, Casey MJ, Feldman J, et al. Glasgow Coma Scale scoring is often inaccurate. Prehosp Disaster Med 2015;30:46-53',
    'Sjoding MW, Dickson RP, Iwashyna TJ, Gay SE, Valley TS. Racial bias in pulse oximetry measurement. N Engl J Med 2020;383:2477-8',
    'U.S. Food and Drug Administration. Pulse Oximeter Accuracy and Limitations: FDA Safety Communication, February 2021',
    'Muntner P, Shimbo D, Carey RM, et al. Measurement of blood pressure in humans: a scientific statement from the American Heart Association. Hypertension 2019;73:e35-e66',
    'Deakin CD, Low JL. Accuracy of the advanced trauma life support guidelines for predicting systolic blood pressure using carotid, femoral, and radial pulses. BMJ 2000;321:673-4',
    'Pickard A, Karlen W, Ansermino JM. Capillary refill time: is it still a useful clinical sign? Anesth Analg 2011;113:120-3',
    'Cretikos MA, Bellomo R, Hillman K, et al. Respiratory rate: the neglected vital sign. Med J Aust 2008;188:657-9',
    'Mehta LS, Beckie TM, DeVon HA, et al. Acute myocardial infarction in women: a scientific statement from the American Heart Association. Circulation 2016;133:916-47',
    'CDC. Guideline for Isolation Precautions: Preventing Transmission of Infectious Agents in Healthcare Settings (2007, updated 2023)',
    '2025 American Heart Association Guidelines for CPR and Emergency Cardiovascular Care'
  ],
  objectives, blocks, items
}, OUT, fs);
