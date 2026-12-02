/* Builds aemt/ch41-incident-management.json.  node aemt/src/ch41/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch41-incident-management.json');

buildChapter({
  chapter: 41, title: 'Incident Management',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Two blocks carry an evidence flag: 41.5 on how accurate START triage is, and 41.6 on lifesaving interventions during triage under the Model Uniform Core Criteria. Routine debriefing was flagged in Chapter 2 and is not repeated. The regional triage system, MCI plan, tag formats, multi-patient transport and hospital coordination are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - EMS Operations: Incident Management; Mass-Casualty Incidents',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Federal Emergency Management Agency. National Incident Management System, third edition. Washington, DC: FEMA; 2017',
    'Kahn CA, Schultz CH, Miller KT, Anderson CL. Does START triage work? An outcomes assessment after a disaster. Ann Emerg Med 2009;54:424-30',
    'Lerner EB, Cone DC, Weinstein ES, et al. Mass casualty triage: an evaluation of the science and refinement of a national guideline. Disaster Med Public Health Prep 2011;5:129-37',
    'Federal Interagency Committee on Emergency Medical Services. National implementation of the Model Uniform Core Criteria for mass casualty incident triage. Washington, DC: FICEMS; 2014'
  ],
  objectives, blocks, items
}, OUT, fs);
