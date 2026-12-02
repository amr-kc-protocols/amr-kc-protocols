/* Builds aemt/ch42-terrorism-disaster-management.json.  node aemt/src/ch42/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch42-terrorism-disaster-management.json');

buildChapter({
  chapter: 42, title: 'Terrorism Response and Disaster Management',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 42.3 on EMS entry at active shooter events under the Hartford Consensus, 42.5 on treating radioactively contaminated patients before decontamination, and 42.8 on whether bodies cause epidemics after natural disasters. Routine debriefing was flagged in Chapter 2 and is not repeated. Rescue task force participation, nerve agent antidote autoinjectors, radiation contacts and local disaster plans are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - EMS Operations: Mass-Casualty Incidents Due to Terrorism and Disaster',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Jacobs LM, et al. Improving survival from active shooter events: the Hartford Consensus. J Trauma Acute Care Surg 2013;74:1399-400',
    'Radiation Emergency Assistance Center/Training Site (REAC/TS). The medical aspects of radiation incidents. Oak Ridge, TN: Oak Ridge Institute for Science and Education',
    'US Department of Health and Human Services. Radiation Emergency Medical Management (REMM)',
    'Morgan O. Infectious disease risks from dead bodies following natural disasters. Rev Panam Salud Publica 2004;15:307-12'
  ],
  objectives, blocks, items
}, OUT, fs);
