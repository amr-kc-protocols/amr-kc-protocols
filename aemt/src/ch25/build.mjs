/* Builds aemt/ch25-gynecologic-emergencies.json.  node aemt/src/ch25/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch25-gynecologic-emergencies.json');

buildChapter({
  chapter: 25, title: 'Gynecologic Emergencies',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 25.3 on the "classic triad" of ectopic pregnancy (ACOG 2018), 25.6 on asking about abuse only when injuries look suspicious (USPSTF 2018), and 25.7 on visible neck injury as the sign of strangulation. Mandatory reporting, consent for minors, forensic-exam destinations and sexual-assault resources are local law and policy and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Medicine: Gynecology',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'American College of Obstetricians and Gynecologists. ACOG Practice Bulletin No. 193: Tubal ectopic pregnancy. Obstet Gynecol 2018;131:e91-e103',
    'US Preventive Services Task Force. Screening for intimate partner violence, elder abuse, and abuse of vulnerable adults: final recommendation statement. JAMA 2018;320:1678-87',
    'Strack GB, McClane GE, Hawley D. A review of 300 attempted strangulation cases. Part I: criminal legal issues. J Emerg Med 2001;21:303-9',
    'Glass N, Laughon K, Campbell J, et al. Non-fatal strangulation is an important risk factor for homicide of women. J Emerg Med 2008;35:329-35',
    'U.S. Department of Justice, Office on Violence Against Women. A National Protocol for Sexual Assault Medical Forensic Examinations: Adults/Adolescents. 2nd ed. 2013'
  ],
  objectives, blocks, items
}, OUT, fs);
