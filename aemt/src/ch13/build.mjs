/* Builds aemt/ch13-vascular-access-medication-administration.json.  node aemt/src/ch13/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch13-vascular-access-medication-administration.json');

buildChapter({
  chapter: 13, title: 'Vascular Access and Medication Administration',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 13.1 on normal saline versus balanced crystalloids, 13.4 on intraosseous-first access in adult cardiac arrest after the 2025 PARAMEDIC-3 and IVIO trials, and 13.6 on aspirating before an intramuscular injection. Which fluids, devices, routes and IO pain control each credential level may use is local scope and belongs in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Pharmacology: Medication Administration',
    'NHTSA National EMS Scope of Practice Model (2019)',
    '2025 American Heart Association Guidelines for CPR and Emergency Cardiovascular Care',
    'Semler MW, Self WH, Wanderer JP, et al. Balanced crystalloids versus saline in critically ill adults. N Engl J Med 2018;378:829-39',
    'Zampieri FG, Machado FR, Biondi RS, et al. Effect of intravenous fluid treatment with a balanced solution vs 0.9% saline solution on mortality in critically ill patients: the BaSICS randomized clinical trial. JAMA 2021;326:818-29',
    'Finfer S, Micallef S, Hammond N, et al. Balanced multielectrolyte solution versus saline in critically ill adults. N Engl J Med 2022;386:815-26',
    'Couper K, Ji C, Deakin CD, et al. A randomized trial of drug route in out-of-hospital cardiac arrest. N Engl J Med 2025;392:336-48',
    'Vallentin MF, Granfeldt A, Klitgaard TL, et al. Intraosseous or intravenous vascular access for out-of-hospital cardiac arrest. N Engl J Med 2025;392:349-60',
    'Kroger A, Bahta L, Long S, Sanchez P. General Best Practice Guidelines for Immunization. Advisory Committee on Immunization Practices, CDC',
    'O’Grady NP, Alexander M, Burns LA, et al. Guidelines for the prevention of intravascular catheter-related infections. Clin Infect Dis 2011;52:e162-93',
    'Occupational Safety and Health Administration. Bloodborne Pathogens Standard, 29 CFR 1910.1030',
    'Kuhar DT, Henderson DK, Struble KA, et al. Updated US Public Health Service guidelines for the management of occupational exposures to HIV and recommendations for postexposure prophylaxis. Infect Control Hosp Epidemiol 2013;34:875-92',
    'Simons FER, Gu X, Simons KJ. Epinephrine absorption in adults: intramuscular versus subcutaneous injection. J Allergy Clin Immunol 2001;108:871-3',
    'Infusion Nurses Society. Infusion Therapy Standards of Practice, 9th edition. J Infus Nurs 2024;47(1S)'
  ],
  objectives, blocks, items
}, OUT, fs);
