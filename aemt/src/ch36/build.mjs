/* Builds aemt/ch36-pediatric-emergencies.json.  node aemt/src/ch36/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch36-pediatric-emergencies.json');

buildChapter({
  chapter: 36, title: 'Pediatric Emergencies',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 36.3 on bag-mask ventilation against field intubation for children, 36.4 on humidified air for croup, and 36.7 on treating fever to prevent febrile seizures. Ventilation rates follow current AHA pediatric guidance. Pediatric airway devices, nebulized epinephrine, seizure medications, fluid volumes, mandatory reporting procedures and pediatric destinations are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Special Patient Populations: Pediatrics',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Gausche M, Lewis RJ, Stratton SJ, et al. Effect of out-of-hospital pediatric endotracheal intubation on survival and neurological outcome: a controlled clinical trial. JAMA 2000;283:783-90',
    'Moore M, Little P. Humidified air inhalation for treating croup. Cochrane Database Syst Rev 2006;(3):CD002870',
    'Offringa M, Newton R, Nevitt SJ, Vraka K. Prophylactic drug management for febrile seizures in children. Cochrane Database Syst Rev 2021;(6):CD003031',
    'Pierce MC, Kaczor K, Aldridge S, et al. Bruising characteristics discriminating physical child abuse from accidental trauma. Pediatrics 2010;125:67-74'
  ],
  objectives, blocks, items
}, OUT, fs);
