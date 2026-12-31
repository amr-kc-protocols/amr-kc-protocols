/*
 * Make the personal links for the AEMT Midterm Follow-Up
 * ------------------------------------------------------
 *   node tools/aemt-followup-links.mjs BLUEPRINTS.json LINKS.csv
 *
 * BLUEPRINTS.json has the students' names and midterm results. LINKS.csv gets
 * each student's name and link. KEEP BOTH OUT OF THIS REPOSITORY, which is
 * public; the script refuses to read or write them inside it.
 *
 * It rewrites aemt-followup-plans.js with one encrypted plan per student and
 * no names. Running it again makes new keys, so links sent before stop working.
 *
 * A concept's question id is its topic plus its place among that topic's
 * concepts in the blueprint's conceptCatalog (see aemt-followup-bank.js).
 */
import fs from 'fs';
import vm from 'vm';
import { randomBytes, createHash, createCipheriv } from 'crypto';
import { join, dirname, resolve, relative, isAbsolute } from 'path';
import { fileURLToPath } from 'url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = 'https://amr-kc-protocols.github.io/amr-kc-protocols/aemt-followup.html';
const [inFile, outFile] = process.argv.slice(2);
const die = m => { console.error(m); process.exit(1); };
if (!inFile || !outFile) die('Usage: node tools/aemt-followup-links.mjs BLUEPRINTS.json LINKS.csv');
for (const f of [inFile, outFile]) {
  const r = relative(ROOT, resolve(f));
  if (!r.startsWith('..') && !isAbsolute(r)) die(f + ' is inside this public repository. Keep it somewhere else.');
}

const bp = JSON.parse(fs.readFileSync(inFile, 'utf8'));
const ctx = {};
vm.runInNewContext(fs.readFileSync(join(ROOT, 'aemt-followup-bank.js'), 'utf8'), ctx);
const bank = new Set(ctx.AFU_BANK.map(q => q.id));
const size = t => ctx.AFU_BANK.filter(q => q.sec === t).length;

const seen = {}, idOf = {};
for (const c of bp.conceptCatalog) {
  seen[c.topic] = (seen[c.topic] || 0) + 1;
  idOf[c.id] = c.topic + '-' + seen[c.topic];
  if (!bank.has(idOf[c.id])) die('No question for concept ' + c.id);
}

const plans = [], rows = ['Student,Link'];
for (const s of bp.students) {
  const n = {};
  for (const t of s.topics) {
    if (t.items > size(t.topic)) die(`${t.topic} needs ${t.items} questions and has ${size(t.topic)}`);
    n[t.topic] = t.items;
  }
  const total = Object.values(n).reduce((a, b) => a + b, 0);
  if (total !== s.examLength) die(`A student's topics add up to ${total}, not ${s.examLength}`);
  const c = s.retestConcepts.map(id => idOf[id] || die('Unknown concept ' + id));
  const key = randomBytes(32), iv = randomBytes(12);
  // Padded to one size, so the length doesn't show how much a student missed.
  const text = Buffer.from(JSON.stringify({ n, c }).padEnd(4096));
  if (text.length !== 4096) die('Plan too long');
  const enc = createCipheriv('aes-256-gcm', key, iv);
  const box = Buffer.concat([iv, enc.update(text), enc.final(), enc.getAuthTag()]).toString('base64url');
  plans.push([createHash('sha256').update(key).digest('hex').slice(0, 16), box]);
  rows.push(`"${s.student.replace(/"/g, '""')}",${PAGE}#k=${key.toString('base64url')}`);
}
plans.sort((a, b) => (a[0] < b[0] ? -1 : 1));   // not in the blueprint's order

fs.writeFileSync(join(ROOT, 'aemt-followup-plans.js'),
`/*
  AEMT Midterm Follow-Up · question plans
  Made by tools/aemt-followup-links.mjs. Don't edit by hand.
  One encrypted plan (AES-256-GCM) per personal link. The keys are only in the
  links, never here. There are no names in the plans.
*/
var AFU_PLANS = {
${plans.map(([id, b]) => `  '${id}': '${b}'`).join(',\n')}
};
`);
fs.writeFileSync(outFile, rows.join('\n') + '\n', { mode: 0o600 });
console.log(`${plans.length} links written to ${outFile}`);
