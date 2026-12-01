/* Builds aemt/ch17-respiratory-emergencies.json.  node aemt/src/ch17/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch17-respiratory-emergencies.json');

buildChapter({
  chapter: 17, title: 'Respiratory Emergencies',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 17.2 on nebulizers against inhalers with spacers in acute asthma, 17.3 on the "hypoxic drive" explanation for oxygen-induced hypercapnia in COPD, and 17.7 on epiglottitis as a disease of children after Hib vaccination. Bronchodilators, ipratropium, IM epinephrine for asthma, nitrates and CPAP settings by credential level are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Medicine: Respiratory',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Global Initiative for Asthma. Global Strategy for Asthma Management and Prevention. GINA; 2024',
    'Global Initiative for Chronic Obstructive Lung Disease. Global Strategy for the Diagnosis, Management, and Prevention of COPD. GOLD; 2025',
    'Cates CJ, Welsh EJ, Rowe BH. Holding chambers (spacers) versus nebulisers for beta-agonist treatment of acute asthma. Cochrane Database Syst Rev 2013;(9):CD000052',
    'Aubier M, Murciano D, Milic-Emili J, et al. Effects of the administration of O2 on ventilation and blood gases in patients with chronic obstructive pulmonary disease during acute respiratory failure. Am Rev Respir Dis 1980;122:747-54',
    'Abdo WF, Heunks LM. Oxygen-induced hypercapnia in COPD: myths and facts. Crit Care 2012;16:323',
    'Austin MA, Wills KE, Blizzard L, Walters EH, Wood-Baker R. Effect of high flow oxygen on mortality in chronic obstructive pulmonary disease patients in prehospital setting. BMJ 2010;341:c5462',
    'O’Driscoll BR, Howard LS, Earis J, Mak V. BTS guideline for oxygen use in adults in healthcare and emergency settings. Thorax 2017;72(suppl 1):ii1-ii90',
    'Shah RK, Stocks C. Epiglottitis in the Hemophilus influenzae type B vaccine era: changing trends. Laryngoscope 2010;120:1256-62',
    'Goodacre S, Stevens JW, Pandor A, et al. Prehospital noninvasive ventilation for acute respiratory failure. Acad Emerg Med 2014;21:960-70',
    'Hampson NB. Pulse oximetry in severe carbon monoxide poisoning. Chest 1998;114:1036-41'
  ],
  objectives, blocks, items
}, OUT, fs);
