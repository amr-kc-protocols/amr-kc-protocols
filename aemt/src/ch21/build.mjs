/* Builds aemt/ch21-endocrine-hematologic.json.  node aemt/src/ch21/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch21-endocrine-hematologic.json');

buildChapter({
  chapter: 21, title: 'Endocrine and Hematologic Emergencies',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 21.3 on 50% against 10% dextrose for hypoglycemia, 21.4 on DKA with a near-normal glucose in patients taking SGLT2 inhibitors, and 21.7 on routine oxygen in sickle cell pain crisis. Dextrose concentration and volume, glucagon, emergency hydrocortisone and treat-and-release criteria by credential level are local scope and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Medicine: Endocrine Disorders; Hematology',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'American Diabetes Association Professional Practice Committee. Glycemic goals and hypoglycemia: Standards of Care in Diabetes 2025. Diabetes Care 2025;48(suppl 1)',
    'Moore C, Woollard M. Emerg Med J 2005;22:512-5 (trial of 10% against 50% dextrose for out-of-hospital hypoglycemia)',
    'Kiefer MV, Gene Hern H, Alter HJ, Barger JB. Dextrose 10% in the treatment of out-of-hospital hypoglycemia. Prehosp Disaster Med 2014;29:190-4',
    'Umpierrez GE, Davis GM, ElSayed NA, et al. Hyperglycemic crises in adults with diabetes: a consensus report. Diabetes Care 2024;47:1257-75',
    'U.S. Food and Drug Administration. Drug Safety Communication: SGLT2 inhibitors for diabetes may result in a serious condition of too much acid in the blood. May 15, 2015',
    'Yawn BP, Buchanan GR, Afenyi-Annan AN, et al. Management of sickle cell disease: summary of the 2014 evidence-based report by expert panel members. JAMA 2014;312:1033-48',
    'Bornstein SR, Allolio B, Arlt W, et al. Diagnosis and treatment of primary adrenal insufficiency: an Endocrine Society clinical practice guideline. J Clin Endocrinol Metab 2016;101:364-89'
  ],
  objectives, blocks, items
}, OUT, fs);
