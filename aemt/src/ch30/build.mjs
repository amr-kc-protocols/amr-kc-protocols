/* Builds aemt/ch30-head-spine-trauma.json.  node aemt/src/ch30/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch30-head-spine-trauma.json');

buildChapter({
  chapter: 30, title: 'Head and Spine Trauma',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 30.3 on the full Glasgow Coma Scale in the field, 30.5 on hypotension and ventilation targets in brain injury, and 30.7 on the long backboard. Blood pressure and capnography targets, brief hyperventilation for herniation, seizure medications and spinal motion restriction devices are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Trauma: Head, Facial, Neck, and Spine Trauma; Nervous System Trauma',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Gill M, Windemuth R, Steele R, Green SM. A comparison of the Glasgow Coma Scale score to simplified alternative scores for the prediction of traumatic brain injury outcomes. Ann Emerg Med 2005;45:37-42',
    'Newgard CD, Fischer PE, Gestring M, et al. National guideline for the field triage of injured patients: recommendations of the National Expert Panel on Field Triage, 2021. J Trauma Acute Care Surg 2022;93:e49-e60',
    'Spaite DW, Hu C, Bobrow BJ, et al. Mortality and prehospital blood pressure in patients with major traumatic brain injury: implications for the hypotension threshold. JAMA Surg 2017;152:360-8',
    'Spaite DW, Bobrow BJ, Keim SM, et al. Association of statewide implementation of the prehospital traumatic brain injury treatment guidelines with patient survival following traumatic brain injury: the Excellence in Prehospital Injury Care (EPIC) study. JAMA Surg 2019;154:e191152',
    'Carney N, Totten AM, O\u2019Reilly C, et al. Guidelines for the management of severe traumatic brain injury, fourth edition. Neurosurgery 2017;80:6-15',
    'Fischer PE, Perina DG, Delbridge TR, et al. Spinal motion restriction in the trauma patient - a joint position statement. Prehosp Emerg Care 2018;22:659-61'
  ],
  objectives, blocks, items
}, OUT, fs);
