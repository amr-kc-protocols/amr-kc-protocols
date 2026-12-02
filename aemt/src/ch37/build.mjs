/* Builds aemt/ch37-geriatric-emergencies.json.  node aemt/src/ch37/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch37-geriatric-emergencies.json');

buildChapter({
  chapter: 37, title: 'Geriatric Emergencies',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 37.3 on recognizing delirium in older adults, 37.4 on outcomes after lift-assist calls, and 37.6 on how common elder abuse is. Lift-assist and refusal policies, adult protective services reporting, geriatric trauma criteria and state advance directive forms are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Special Patient Populations: Geriatrics',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Han JH, Zimmerman EE, Cutler N, et al. Delirium in older emergency department patients: recognition, risk factors, and psychomotor subtypes. Acad Emerg Med 2009;16:193-200',
    'Leggatt L, et al. Morbidity and mortality associated with prehospital lift-assist calls. Prehosp Emerg Care 2017. doi:10.1080/10903127.2017.1317893',
    'Yon Y, Mikton CR, Gassoumis ZD, Wilber KH. Elder abuse prevalence in community settings: a systematic review and meta-analysis. Lancet Glob Health 2017;5:e147-e156'
  ],
  objectives, blocks, items
}, OUT, fs);
