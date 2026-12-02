/* Builds aemt/ch35-obstetrics-neonatal-care.json.  node aemt/src/ch35/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch35-obstetrics-neonatal-care.json');

buildChapter({
  chapter: 35, title: 'Obstetrics and Neonatal Care',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 35.6 on routine suctioning of newborns, 35.7 on starting newborn ventilation with room air rather than 100% oxygen, and 35.8 on manual uterine displacement rather than tilting during maternal CPR. Seizure medications, uterotonics, tranexamic acid, oxygen targets by device, and obstetric and neonatal destinations are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Special Patient Populations: Obstetrics; Neonatal Care',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'American Heart Association and American Academy of Pediatrics. Part 5: Neonatal resuscitation: 2025 guidelines for cardiopulmonary resuscitation and emergency cardiovascular care. Circulation 2025;152(suppl 2):S385-S423',
    'Aziz K, Lee HC, Escobedo MB, et al. Part 5: Neonatal resuscitation: 2020 American Heart Association guidelines for cardiopulmonary resuscitation and emergency cardiovascular care. Circulation 2020;142(suppl 2):S524-S550',
    'Saugstad OD, Ramji S, Soll RF, Vento M. Resuscitation of newborn infants with 21% or 100% oxygen: an updated systematic review and meta-analysis. Neonatology 2008;94:176-82',
    'Jeejeebhoy FM, Zelop CM, Lipman S, et al. Cardiac arrest in pregnancy: a scientific statement from the American Heart Association. Circulation 2015;132:1747-73',
    'American College of Obstetricians and Gynecologists. Gestational hypertension and preeclampsia: ACOG Practice Bulletin No. 222. Obstet Gynecol 2020;135:e237-e260'
  ],
  objectives, blocks, items
}, OUT, fs);
