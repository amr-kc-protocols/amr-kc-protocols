/* Builds aemt/ch16-medical-overview.json.  node aemt/src/ch16/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch16-medical-overview.json');

buildChapter({
  chapter: 16, title: 'Medical Overview',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 16.1 on the general impression alone against early warning scores such as NEWS2, 16.4 on soap and water against the CDC preference for alcohol-based hand rub, and 16.5 on judging pain from vital signs against self-report and documented disparities in EMS analgesia. Destination rules, isolation supplies and analgesics by credential level are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Medicine: Medical Overview',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Royal College of Physicians. National Early Warning Score (NEWS) 2. London: RCP; 2017',
    'Silcock DJ, Corfield AR, Gowens PA, Rooney KD. Validation of the National Early Warning Score in the prehospital setting. Resuscitation 2015;89:31-5',
    'Boyce JM, Pittet D. Guideline for hand hygiene in health-care settings. MMWR Recomm Rep 2002;51(RR-16):1-45',
    'Siegel JD, Rhinehart E, Jackson M, Chiarello L; HICPAC. 2007 Guideline for Isolation Precautions: Preventing Transmission of Infectious Agents in Healthcare Settings. CDC',
    'Marco CA, Plewa MC, Buderer N, Hymel G, Cooper J. Self-reported pain scores in the emergency department: lack of association with vital signs. Acad Emerg Med 2006;13:974-9',
    'Hewes HA, Dai M, Mann NC, Baca T, Taillac P. Prehospital pain management: disparity by age and race. Prehosp Emerg Care 2018;22:189-97',
    'Gausche-Hill M, Brown KM, Oliver ZJ, et al. An evidence-based guideline for prehospital analgesia in trauma. Prehosp Emerg Care 2014;18(suppl 1):25-34',
    'Graber ML, Franklin N, Gordon R. Diagnostic error in internal medicine. Arch Intern Med 2005;165:1493-9',
    'Powers WJ, Rabinstein AA, Ackerson T, et al. Guidelines for the early management of patients with acute ischemic stroke: 2019 update. Stroke 2019;50:e344-e418',
    'Kuhar DT, Henderson DK, Struble KA, et al. Updated US Public Health Service guidelines for the management of occupational exposures to HIV and recommendations for postexposure prophylaxis. Infect Control Hosp Epidemiol 2013;34:875-92'
  ],
  objectives, blocks, items
}, OUT, fs);
