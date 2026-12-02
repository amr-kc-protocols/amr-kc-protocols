/* Builds aemt/ch19-neurologic-emergencies.json.  node aemt/src/ch19/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch19-neurologic-emergencies.json');

buildChapter({
  chapter: 19, title: 'Neurologic Emergencies',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 19.2 on face-arm-speech screening and posterior strokes (BE-FAST), 19.3 on routine oxygen in acute stroke (SO2S), and 19.5 on when a seizure becomes status epilepticus (ILAE 2015; RAMPART). Stroke destinations, severity scales and seizure medications by credential level are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Medicine: Neurology',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Powers WJ, Rabinstein AA, Ackerson T, et al. Guidelines for the early management of patients with acute ischemic stroke: 2019 update. Stroke 2019;50:e344-e418',
    'Aroor S, Singh R, Goldstein LB. BE-FAST (Balance, Eyes, Face, Arm, Speech, Time): reducing the proportion of strokes missed using the FAST mnemonic. Stroke 2017;48:479-81',
    'Roffe C, Nevatte T, Sim J, et al. Effect of routine low-dose oxygen supplementation on death and disability in adults with acute stroke: the Stroke Oxygen Study randomized clinical trial. JAMA 2017;318:1125-35',
    'Anderson CS, Arima H, Lavados P, et al. Cluster-randomized, crossover trial of head positioning in acute stroke. N Engl J Med 2017;376:2437-47',
    'Nogueira RG, Jadhav AP, Haussen DC, et al. Thrombectomy 6 to 24 hours after stroke with a mismatch between deficit and infarct. N Engl J Med 2018;378:11-21',
    'Trinka E, Cock H, Hesdorffer D, et al. A definition and classification of status epilepticus. Epilepsia 2015;56:1515-23',
    'Glauser T, Shinnar S, Gloss D, et al. Evidence-based guideline: treatment of convulsive status epilepticus in children and adults. Epilepsy Curr 2016;16:48-61',
    'Silbergleit R, Durkalski V, Lowenstein D, et al. Intramuscular versus intravenous therapy for prehospital status epilepticus. N Engl J Med 2012;366:591-600',
    'Perry JJ, Stiell IG, Sivilotti ML, et al. Clinical decision rules to rule out subarachnoid hemorrhage for acute headache. JAMA 2013;310:1248-55',
    'Teasdale G, Maas A, Lecky F, et al. The Glasgow Coma Scale at 40 years: standing the test of time. Lancet Neurol 2014;13:844-54'
  ],
  objectives, blocks, items
}, OUT, fs);
