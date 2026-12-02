/* Builds aemt/ch24-psychiatric-emergencies.json.  node aemt/src/ch24/build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildChapter } from '../conform.mjs';
import { objectives, items, blocks } from './blocks.mjs';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../ch24-psychiatric-emergencies.json');

buildChapter({
  chapter: 24, title: 'Psychiatric Emergencies',
  version: '1.0.0', schema_version: 2,
  review_status: 'released',
  notice: 'Three blocks carry an evidence flag: 24.1 on mental illness and violence, 24.3 on asking directly about suicide, and 24.5 on "excited delirium" and prone restraint (NAEMSP 2021; ACEP 2021). Emergency holds, restraint authority and sedation by credential level are local law and policy and belong in the local overlay.',
  sources: [
    'NHTSA National EMS Education Standards (2021) - Medicine: Psychiatric',
    'NHTSA National EMS Scope of Practice Model (2019)',
    'Desmarais SL, Van Dorn RA, Johnson KL, Grimm KJ, Douglas KS, Swartz MS. Community violence perpetration and victimization among adults with mental illnesses. Am J Public Health 2014;104:2342-9',
    'Dazzi T, Gribble R, Wessely S, Fear NT. Psychol Med 2014;44:3361-3 (systematic review of whether asking about suicide induces suicidal ideation)',
    'Posner K, Brown GK, Stanley B, et al. The Columbia-Suicide Severity Rating Scale: initial validity and internal consistency findings from three multisite studies with adolescents and adults. Am J Psychiatry 2011;168:1266-77',
    'Kupas DF, Wydro GC, Tan DK, Kamin R, Harrell AJ, Wang A. Clinical care and restraint of agitated or combative patients by emergency medical services practitioners. Prehosp Emerg Care 2021;25:721-3',
    'American College of Emergency Physicians. ACEP Task Force Report on Hyperactive Delirium with Severe Agitation in Emergency Settings. 2021',
    'Richmond JS, Berlin JS, Fishkind AB, et al. Verbal de-escalation of the agitated patient: consensus statement of the American Association for Emergency Psychiatry Project BETA De-escalation Workgroup. West J Emerg Med 2012;13:17-25',
    'Appelbaum PS. Assessment of patients’ competence to consent to treatment. N Engl J Med 2007;357:1834-40'
  ],
  objectives, blocks, items
}, OUT, fs);
