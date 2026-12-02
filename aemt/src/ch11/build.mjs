/* Builds aemt/ch11-airway-management.json.  node aemt/src/ch11/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch11-airway-management.json');

buildChapter({
  chapter: 11, title: 'Airway Management',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 11.5 on oxygen given to patients who are not hypoxemic, 11.6 on cricoid pressure during bag-mask ventilation, and 11.7 on the supraglottic airway as a first advanced airway in cardiac arrest. Which airway devices, CPAP equipment and pressures each credential level may use is local scope and belongs in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Airway Management, Respiration, and Artificial Ventilation',
    'NHTSA National EMS Scope of Practice Model (2019)',
    '2025 American Heart Association Guidelines for CPR and Emergency Cardiovascular Care',
    'Chu DK, Kim LH, Young PJ, et al. Mortality and morbidity in acutely ill adults treated with liberal versus conservative oxygen therapy (IOTA). Lancet 2018;391:1693-705',
    'Hofmann R, James SK, Jernberg T, et al. Oxygen therapy in suspected acute myocardial infarction. N Engl J Med 2017;377:1240-9',
    'Austin MA, Wills KE, Blizzard L, Walters EH, Wood-Baker R. Effect of high flow oxygen on mortality in chronic obstructive pulmonary disease patients in prehospital setting. BMJ 2010;341:c5462',
    'O’Driscoll BR, Howard LS, Earis J, Mak V. BTS guideline for oxygen use in adults in healthcare and emergency settings. Thorax 2017;72(Suppl 1):ii1-ii90',
    'Birenbaum A, Hajage D, Roche S, et al. Effect of cricoid pressure compared with a sham procedure in the rapid sequence induction of anesthesia: the IRIS randomized clinical trial. JAMA Surg 2019;154:9-17',
    'Wang HE, Schmicker RH, Daya MR, et al. Effect of a strategy of initial laryngeal tube insertion vs endotracheal intubation on 72-hour survival in adults with out-of-hospital cardiac arrest. JAMA 2018;320:769-78',
    'Benger JR, Kirby K, Black S, et al. Effect of a strategy of a supraglottic airway device vs tracheal intubation during out-of-hospital cardiac arrest on functional outcome: the AIRWAYS-2 randomized clinical trial. JAMA 2018;320:779-91',
    'Goodacre S, Stevens JW, Pandor A, et al. Prehospital noninvasive ventilation for acute respiratory failure. Acad Emerg Med 2014;21:960-70',
    'Aufderheide TP, Sigurdsson G, Pirrallo RG, et al. Hyperventilation-induced hypotension during cardiopulmonary resuscitation. Circulation 2004;109:1960-5'
  ],
  objectives, blocks, items
}, OUT, fs);
