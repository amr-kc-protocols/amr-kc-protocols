/*
 * AEMT Check — page test
 * ----------------------
 * The AEMT Check tab (index.html#aemt, lists in aemt-check.js) answers the
 * question Dispatch asks an AEMT crew: can you take this patient? Every drip,
 * device and patient on Determining Level of Care — Kansas City (Nov 2026) is
 * in it. This suite defends the lists against the guide, and the tab itself:
 *
 *   A1  the lists are well formed: unique ids, known levels, figures 1-4
 *   A2  every drug the guide names is found by its brand or generic name, at
 *       the guide's level (Figure 3), with the guide's conditions
 *   A3  a drug on neither list is Paramedic; a likely antibiotic says check
 *   A4  the caller's list: one Paramedic or unknown item makes the call
 *       Paramedic; otherwise the highest level wins, with every condition
 *   A5  every Hospital Meds drug has a level
 *   A6  it is precached, so it opens with no signal
 *   A7  the tab: search, Try chips, misspellings, Show all, browse sections
 *   A8  the caller's list on the page, with focus kept for keyboard users
 *   A9  the ways in: Home (first On shift tile), Hosp Meds banner, badges and
 *       detail, More, the header search, a shared #aemt link
 *   A10 it lays out on every screen it is opened on, with no errors
 *   A11 axe-core finds no accessibility violation
 *   A12 Hosp Meds: starting or titrating a hospital-supplied medication in
 *       transport needs an authorizing physician, on the list and every drug
 *
 * Run:  cd test && npm install && npm test
 */
import http from 'http';
import fs from 'fs';
import vm from 'vm';
import { readFile } from 'fs/promises';
import { extname, join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.pdf':'application/pdf' };

let pass = 0, fail = 0; const fails = [];
function ok(name, cond, extra) { if (cond) pass++; else { fail++; fails.push(name + (extra ? ('  [' + extra + ']') : '')); }
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (!cond && extra ? ('  [' + extra + ']') : '')); }

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(join(ROOT, 'aemt-check.js'), 'utf8'), ctx);
const LOC = ctx.window.LOC;
const INDEX = fs.readFileSync(join(ROOT, 'index.html'), 'utf8');
const top = (q) => { const r = LOC.search(q); return r.length ? r[0] : null; };

/* A1 — well formed */
console.log('A1 data');
{ ok('A1 the lists load', LOC && LOC.items.length >= 120, LOC && LOC.items.length);
  const ids = LOC.items.map(i => i.id);
  ok('A1 every id is unique', new Set(ids).size === ids.length);
  ok('A1 every level is bls, ils, als, team or hold', LOC.items.every(i => ['bls', 'ils', 'als', 'team', 'hold'].includes(i.lvl)));
  ok('A1 every kind is med, device, behavior or rule', LOC.items.every(i => ['med', 'device', 'behavior', 'rule'].includes(i.kind)));
  ok('A1 every item cites Figure 1-4', LOC.items.every(i => [1, 2, 3, 4].includes(i.fig) && /^Figure [1-4] · /.test(LOC.figure(i))));
  ok('A1 every item has a name and a list of other names', LOC.items.every(i => i.name && Array.isArray(i.alt)));
  ok('A1 the guide and its dates', LOC.guide.title === 'Determining Level of Care — Kansas City' && LOC.guide.date === 'Nov 2026'
     && LOC.guide.aemtFrom === 'October 12, 2026');
  ok('A1 items the guide marks unconfirmed are left out (maternal, bariatric, NICU)',
     !LOC.items.some(i => /maternal|bariatric|nicu|obstetric/i.test([i.name].concat(i.alt).join(' ')))); }

/* A2 — the guide's names, at the guide's level */
console.log('\nA2 Figure 3, by name');
const FIG3 = {
  ils: ['Amiodarone', 'Zosyn', 'Maxipime', 'Merrem', 'Rocephin', 'Vancomycin', 'Zofran', 'Reglan', 'Phenergan', 'Solu-Medrol',
        'Solu-Cortef', 'Decadron', 'D5W', 'D10W', 'D5LR', 'Benadryl', 'Sublimaze', 'Dilaudid', 'Toradol', 'Xylocaine', 'Ativan',
        'Versed', 'Duramorph', 'Infumorph', 'Narcan', 'Plasma-Lyte', 'Normosol', 'KCl', 'TPN', 'Clinimix', 'Kabiven', 'TXA', 'Cyklokapron'],
  bls: ['NS', 'LR'],
  als: ['Ofirmev', 'Zovirax', 'Albutein', 'tPA', 'TNKase', 'Diflucan', 'Mycamine', 'Angiomax', 'FFP', 'Cleviprex', 'Precedex',
        'Cardizem', 'Dobutrex', 'Intropin', 'Adrenalin', 'Integrilin', 'Aggrastat', 'Brevibloc', 'Pepcid', 'Cerebyx', 'Dilantin',
        'Heparin', 'Humulin R', 'Ketalar', 'Trandate', 'Keppra', 'Primacor', 'Cardene', 'Tridil', 'Levophed', 'Sandostatin',
        'Pitocin', 'Protonix', 'Zemuron', 'Nimbex', 'Luminal', 'Neo-Synephrine', 'Pronestyl', 'Diprivan', 'Depacon', 'Vasostrict'],
};
for (const [lvl, names] of Object.entries(FIG3)) {
  const wrong = names.filter(n => { const t = top(n); return !t || t.score < 80 || t.item.lvl !== lvl; })
    .map(n => { const t = top(n); return n + '=' + (t ? t.item.id + ':' + t.item.lvl + ':' + t.score : 'none'); });
  ok(`A2 every ${lvl.toUpperCase()} name in the guide is found first, at ${lvl}`, wrong.length === 0, wrong.join(', '));
}
{ const B = LOC.byId;
  ok('A2 opioid drips and PCAs: not intubated and not sedated',
     ['fentanyl', 'hydromorphone', 'morphine'].every(id => /not intubated and not sedated/.test(B[id].cond) && /Intubated or sedated: Paramedic/.test(B[id].cond)));
  ok('A2 Versed and Ativan drips: not intubated',
     ['midazolam', 'lorazepam'].every(id => /not intubated\./.test(B[id].cond) && !/sedated/.test(B[id].cond)));
  ok('A2 TPN: on a pump; with insulin, Paramedic', /pump/.test(B.tpn.cond) && /insulin/.test(B.tpn.cond) && /Paramedic/.test(B.tpn.cond));
  ok('A2 potassium only on a pump', /pump/.test(B.potassium.cond));
  ok('A2 Rocephin in a newborn is Paramedic', /newborn/.test(B.ceftriaxone.cond));
  ok('A2 NS and LR: BLS at a fixed rate', ['ns', 'lr'].every(id => B[id].lvl === 'bls' && /fixed rate/.test(B[id].cond)));
  const v = LOC.verdict(B.fentanyl);
  ok('A2 a conditional AEMT item says so in its answer', v.lvl === 'ils' && /with a condition/.test(v.line), v.line);
  ok('A2 a plain AEMT item says yes', LOC.verdict(B.zosyn).line === 'Yes, your AEMT crew can take it.');
  ok('A2 a Paramedic item says no', /^No\. This needs a Paramedic crew/.test(LOC.verdict(B.norepinephrine).line));
  ok('A2 Figure 2: chest tube AEMT, art line Paramedic',
     top('chest tube').item.lvl === 'ils' && top('art line').item.lvl === 'als',
     ['chest tube', 'art line'].map(q => q + '=' + (top(q) ? top(q).item.id + ':' + top(q).item.lvl : 'none')).join(' '));
  const vent = LOC.search('ventilator').map(r => r.item.id + ':' + r.item.lvl);
  ok('A2 Figure 2: a vent shows both rows, AEMT with no drips and Paramedic with one',
     vent.includes('vent-plain:ils') && vent.includes('vent-drip:als') && vent.includes('vent-new:als'), vent.join(' '));
  ok('A2 Figure 1: IABP, Impella and ECMO are a team call', ['IABP', 'Impella', 'ECMO'].every(q => top(q) && top(q).item.lvl === 'team'));
  ok('A2 Figure 4: an uncooperative voluntary patient needs a hold first', B['bh-refusing'].lvl === 'hold');
  ok('A2 Figure 4: Versed or Ativan given is AEMT; ketamine, propofol or Precedex is Paramedic',
     B['bh-benzo'].lvl === 'ils' && B['bh-other'].lvl === 'als');
  ok('A2 where the 2026 protocols read differently, the card says what to confirm',
     /III-11/.test(B.midazolam.flag) && /2027/.test(B.midazolam.flag) && /Clinical Education/.test(B.midazolam.flag)
     && /II-23/.test(B['bh-benzo'].flag) && B.sedation.flag === B['bh-benzo'].flag, B.midazolam.flag);
  ok('A2 the flag does not change the guide\'s level', ['midazolam', 'bh-benzo', 'sedation'].every(id => B[id].lvl === 'ils'));
  ok('A2 only those three carry a flag', LOC.items.filter(i => i.flag).map(i => i.id).sort().join() === 'bh-benzo,midazolam,sedation'); }

/* A3 — on neither list */
console.log('\nA3 neither list');
{ ok('A3 Lasix is on neither list', !LOC.search('Lasix').some(r => r.score >= 40));
  ok('A3 neither list means Paramedic', LOC.verdict(null).lvl === 'unknown' && /Paramedic/.test(LOC.verdict(null).line));
  ok('A3 cefdinir looks like an antibiotic; Lasix does not', LOC.looksAntibiotic('cefdinir') && LOC.looksAntibiotic('Ampicillin')
     && !LOC.looksAntibiotic('Lasix') && !LOC.looksAntibiotic('ab'));
  ok('A3 chemotherapy that sounds like an antibiotic is Paramedic',
     ['Bleomycin', 'Mitomycin', 'Adriamycin', 'Dactinomycin'].every(q => top(q) && top(q).item.lvl === 'als' && top(q).item.cls === 'Chemotherapy'));
  ok('A3 by-class antibiotics are AEMT and marked by class',
     LOC.items.filter(i => i.byClass).length >= 20 && LOC.items.filter(i => i.byClass).every(i => i.lvl === 'ils' && i.cls === 'Antibiotic'));
  ok('A3 a close spelling is offered, never ranked as a match', (() => { const r = LOC.search('levofed'); return r.length && r[0].item.id === 'norepinephrine' && r[0].score < 40; })());
  ok('A3 an exact name outranks a close spelling', top('Precedex').item.id === 'dexmedetomidine' && top('Precedex').score === 100); }

/* A4 — the caller's list */
console.log('\nA4 caller\'s list');
{ const c = LOC.combine;
  ok('A4 empty: no answer', c([]) === null);
  ok('A4 NS alone: BLS', c([{ id: 'ns' }]).lvl === 'bls');
  ok('A4 NS and Zosyn: AEMT, nothing to meet', (r => r.lvl === 'ils' && r.conds.length === 0)(c([{ id: 'ns' }, { id: 'zosyn' }])));
  ok('A4 TPN and NS: AEMT, with the TPN condition', (r => r.lvl === 'ils' && r.conds.length === 1 && r.conds[0].name.startsWith('TPN'))(c([{ id: 'tpn' }, { id: 'ns' }])));
  const ins = c([{ id: 'tpn' }, { id: 'insulin' }]);
  ok('A4 TPN and insulin: Paramedic, and it says why', ins.lvl === 'als' && /Insulin is on the Paramedic list/.test(ins.line), ins.line);
  const unk = c([{ id: 'zosyn' }, { text: 'Lasix' }]);
  ok('A4 an unknown drug makes it Paramedic, named', unk.lvl === 'als' && /“Lasix” is on neither list/.test(unk.line), unk.line);
  ok('A4 a team device outranks AEMT drips', c([{ id: 'zosyn' }, { id: 'mcs' }]).lvl === 'team');
  ok('A4 a Paramedic drug outranks a team device', c([{ id: 'norepinephrine' }, { id: 'mcs' }]).lvl === 'als');
  ok('A4 an uncooperative voluntary patient: hold first', c([{ id: 'ns' }, { id: 'bh-refusing' }]).lvl === 'hold'); }

/* A5 — Hospital Meds */
// (checked on the page below, against D.hosp_meds)

/* A6 — precache */
{ const sw = fs.readFileSync(join(ROOT, 'sw.js'), 'utf8');
  ok('A6 aemt-check.js is precached', /'\.\/aemt-check\.js'/.test(sw));
  ok('A6 index.html loads it', /<script src="aemt-check\.js"><\/script>/.test(INDEX)); }

// ── The page ────────────────────────────────────────────────────────────
const srv = http.createServer(async (q, r) => {
  try { const u = decodeURIComponent(q.url.split('?')[0]); const d = await readFile(join(ROOT, u === '/' ? 'index.html' : u));
    r.writeHead(200, { 'content-type': MIME[extname(u)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end('not found'); }
});
await new Promise(r => srv.listen(0, r));
const ORIGIN = `http://localhost:${srv.address().port}`;

async function launch() {
  const envExe = process.env.CHROMIUM_PATH;
  const known = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
  const exe = envExe || (fs.existsSync(known) ? known : null);
  try { return await chromium.launch(exe ? { executablePath: exe } : {}); }
  catch { return await chromium.launch(); }
}
const browser = await launch();

async function open(w, h, hash) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  const page = await c.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERR:' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/net::ERR|Failed to load resource/.test(m.text())) errs.push('CONSOLE:' + m.text()); });
  await page.goto(ORIGIN + '/index.html' + (hash || ''));
  await page.waitForTimeout(300);
  const gate = page.locator('text=I Understand');
  if (await gate.count()) { await gate.first().click(); await page.waitForTimeout(400); }
  page._errs = errs;
  return page;
}
const cards = (p) => p.locator('#lc-res .lc-card').evaluateAll(cs => cs.map(c => ({
  name: c.querySelector('.lc-name').textContent, pill: c.querySelector('.lc-pill').textContent,
  cls: c.className, cond: (c.querySelector('.lc-cond') || {}).textContent || '', flag: (c.querySelector('.lc-flag') || {}).textContent || '' })));
const typeQ = async (p, q) => { await p.fill('#lc-q', q); await p.waitForTimeout(80); };

/* A5 — every Hospital Meds drug has a level */
console.log('\nA5 Hospital Meds');
{ const p = await open(390, 844, '#hosp');
  await p.waitForSelector('.hm-card');
  const names = await p.evaluate(() => D.hosp_meds.map(d => d.name));
  const unmapped = names.filter(n => LOC.forHosp(n) === undefined);
  ok('A5 every Hospital Meds drug is mapped to a level', unmapped.length === 0, unmapped.join(', '));
  const stale = Object.keys(LOC.hosp).filter(n => !names.includes(n));
  ok('A5 no mapping names a drug that is gone', stale.length === 0, stale.join(', '));
  ok('A5 every mapping points at a real item', Object.values(LOC.hosp).every(id => id === null || LOC.byId[id]));
  ok('A5 drugs on neither list are Paramedic', ['Sodium Nitroprusside', 'Furosemide', 'Mannitol'].every(n => LOC.forHosp(n) === null));

  /* A9 — Hosp Meds: banner, badges, detail */
  ok('A9 Hosp Meds opens with the AEMT Check banner', await p.locator('.lc-banner[data-goto="aemt"]').count() === 1);
  const chips = await p.locator('.hm-card').evaluateAll(cs => cs.map(c => ({
    name: c.getAttribute('aria-label'), chip: (c.querySelector('.lc-chip') || {}).textContent || '' })));
  ok('A9 every drug card wears its level', chips.length === names.length && chips.every(c => c.chip), chips.filter(c => !c.chip).map(c => c.name).join(','));
  const chipOf = (n) => (chips.find(c => c.name.startsWith(n + ',')) || {}).chip;
  ok('A9 Norepinephrine: Paramedic', chipOf('Norepinephrine') === 'Paramedic', chipOf('Norepinephrine'));
  ok('A9 Fentanyl infusion: AEMT, starred for its condition', chipOf('Fentanyl infusion') === 'AEMT *', chipOf('Fentanyl infusion'));
  ok('A9 Vancomycin: AEMT, no star', chipOf('Vancomycin') === 'AEMT', chipOf('Vancomycin'));
  ok('A9 Furosemide (on neither list): Paramedic', chipOf('Furosemide') === 'Paramedic', chipOf('Furosemide'));
  ok('A9 the badge is read out with the card', chips.every(c => c.name.includes(', ' + c.chip.replace(/ \*$/, '') + ' (dispatch level')),
     chips.filter(c => !c.name.includes(c.chip.replace(/ \*$/, '') + ' (dispatch level')).map(c => c.name).join(' | '));
  ok('A9 and the condition behind a star', chips.filter(c => / \*$/.test(c.chip)).every(c => /only under a condition\)$/.test(c.name)));
  await p.locator('.hm-card[aria-label^="Fentanyl infusion,"]').click(); await p.waitForTimeout(200);
  const block = await p.locator('.lc-mini').textContent().catch(() => '');
  ok('A9 the drug\'s page shows its dispatch level and condition', /AEMT/.test(block) && /not intubated and not sedated/.test(block) && /Figure 3/.test(block), block);
  ok('A9 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

/* A12 — Hosp Meds: an authorizing physician to start or titrate */
console.log('\nA12 Hosp Meds: authorizing physician');
{ const p = await open(390, 844, '#hosp');
  await p.waitForSelector('.hm-card');
  const RULE = /Initiating or titrating (a hospital-supplied medication|this medication) during transport requires an order from an authorizing physician: the sending physician or DMO\. An order never extends your scope of practice\./;
  const list = await p.locator('#lv .hm-auth').allInnerTexts();
  ok('A12 the list says it once, under the AEMT Check banner, before the first drug', list.length === 1 && RULE.test(list[0].replace(/\s+/g, ' ')) &&
    await p.evaluate(() => { const n = document.querySelector('#lv .hm-auth'), b = document.querySelector('#lv .lc-banner'), c = document.querySelector('#lv .hm-card');
      return !!(b.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) && !!(n.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING); }), list.join('|'));
  ok('A12 the note is above the fold on a 390 x 844 phone', await p.locator('#lv .hm-auth').evaluate(n => n.getBoundingClientRect().bottom <= window.innerHeight - 80));
  ok('A12 its DMO opens medical control', await p.locator('#lv .hm-auth a[href="#dmo"]').count() === 1);
  const n = await p.evaluate(() => D.hosp_meds.length), miss = [];
  for (let i = 0; i < n; i++) {
    const t = await p.evaluate(i => { openHospMed(i); const a = document.querySelector('#dv-body .hm-auth'); return a ? a.innerText.replace(/\s+/g, ' ') : ''; }, i);
    if (!/this medication/.test(t) || !RULE.test(t)) miss.push(await p.evaluate(i => D.hosp_meds[i].name, i));
  }
  ok('A12 every drug\'s page carries it', miss.length === 0, miss.join(', '));
  await p.evaluate(() => openHospMed(0)); await p.waitForTimeout(150);
  ok('A12 on a drug\'s page it comes right after the critical warning', await p.evaluate(() => { const c = document.querySelector('#dv-body .critical'); return !!c && c.nextElementSibling && c.nextElementSibling.classList.contains('hm-auth'); }));
  await p.locator('#dv-body .hm-auth a[href="#dmo"]').click(); await p.waitForTimeout(200);
  ok('A12 and its DMO opens medical control', (await p.locator('#dv-title').textContent()) === 'Medical Control');
  ok('A12 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

{ const p = await open(390, 844, '#hosp');
  await p.waitForSelector('.lc-banner');
  await p.click('.lc-banner'); await p.waitForTimeout(200);
  ok('A9 the banner opens AEMT Check', await p.locator('#lc-q').count() === 1);
  ok('A9 Hosp Meds stays lit on the tab bar', await p.locator('#nav .nb[data-tab="hosp"]').evaluate(b => b.classList.contains('on')));
  ok('A9 the address keeps the tab', /#aemt$/.test(p.url()), p.url());
  await p.click('.lc-wrap .sub-back'); await p.waitForTimeout(200);
  ok('A9 Back returns to Hospital Meds', await p.locator('.lc-banner').count() === 1);
  ok('A9 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

/* A7 — the tab */
console.log('\nA7 the tab');
{ const p = await open(390, 844, '#aemt');
  await p.waitForSelector('#lc-q');
  ok('A7 it opens with the title and the guide\'s dates', /AEMT Check/.test(await p.locator('.lc-title').textContent())
     && /OCTOBER 12, 2026/.test(await p.locator('.lc-hero').textContent()) && /NOV 2026/.test(await p.locator('.lc-hero').textContent()));
  ok('A7 the search box has a label', await p.locator('label[for="lc-q"]').count() === 1);
  ok('A7 the rules come first, seven of them', await p.locator('.lc-rules li').count() === 7);
  const secs = await p.locator('#lc-browse details.lc-sec').evaluateAll(ds => ds.map(d => d.id + ':' + d.querySelectorAll('.lc-row').length));
  ok('A7 eight browse sections, none empty', secs.length === 8 && secs.every(s => !/:0$/.test(s)), secs.join(' '));
  // Every item but the chemotherapy look-alikes, which are there for the search, not the guide
  const rows = await p.locator('#lc-browse .lc-row').count(), want = LOC.items.filter(i => i.cls !== 'Chemotherapy').length;
  ok('A7 the browse sections hold every item from the guide', rows === want, rows + ' of ' + want);

  await typeQ(p, 'Levophed');
  let cs = await cards(p);
  ok('A7 Levophed: Norepinephrine, Paramedic', cs.length === 1 && cs[0].name === 'Norepinephrine' && cs[0].pill === 'Paramedic', JSON.stringify(cs));
  ok('A7 the status line counts the matches', (await p.locator('#lc-status').textContent()) === '1 match for “Levophed”');
  ok('A7 the lists hide while searching', await p.locator('#lc-browse').isHidden());

  await p.click('[data-lctry="Dilaudid PCA"]'); await p.waitForTimeout(80);
  cs = await cards(p);
  ok('A7 a Try chip searches: Dilaudid PCA is AEMT with its condition', cs[0] && cs[0].name.startsWith('Hydromorphone') && cs[0].pill === 'AEMT'
     && /not intubated and not sedated/.test(cs[0].cond), JSON.stringify(cs[0]));
  ok('A7 the box shows what the chip searched', (await p.inputValue('#lc-q')) === 'Dilaudid PCA');

  await typeQ(p, 'Versed');
  cs = await cards(p);
  ok('A7 Versed: AEMT, not intubated, with the protocol check', cs[0] && cs[0].pill === 'AEMT' && /not intubated/.test(cs[0].cond)
     && /III-11/.test(cs[0].flag), JSON.stringify(cs[0]));

  await typeQ(p, 'levofed');
  ok('A7 a misspelling offers the close match', /Did you mean/.test(await p.locator('#lc-res').textContent())
     && (await cards(p)).some(c => c.name === 'Norepinephrine'));
  ok('A7 …and still says what to do if it is not that', (await cards(p)).some(c => /lvl-unknown/.test(c.cls)));

  await typeQ(p, 'Lasix');
  cs = await cards(p);
  ok('A7 Lasix: on neither list, Paramedic', cs.length === 1 && /lvl-unknown/.test(cs[0].cls) && cs[0].pill === 'Paramedic');
  await typeQ(p, 'cefdinir');
  cs = await cards(p);
  ok('A7 cefdinir: check it is an antibiotic first', cs.length === 1 && /lvl-check/.test(cs[0].cls) && /Confirm/.test(cs[0].cond));

  await typeQ(p, 'drip');
  const n = LOC.search('drip').length;
  ok('A7 a broad search shows twelve, then Show all', (await cards(p)).length === 12 && n > 12
     && (await p.locator('[data-lcall]').textContent()) === 'Show all ' + n);
  await p.click('[data-lcall]'); await p.waitForTimeout(80);
  ok('A7 Show all shows every match', (await cards(p)).length === n);

  await p.click('[data-lcx]'); await p.waitForTimeout(80);
  ok('A7 clearing the search brings the lists back, focus in the box', await p.locator('#lc-browse').isVisible()
     && await p.evaluate(() => document.activeElement.id === 'lc-q') && (await p.inputValue('#lc-q')) === '');
  ok('A7 the quiz link', await p.locator('.lc-quiz[href="chart-rx.html#aemt"]').count() === 1);
  ok('A7 no errors', p._errs.length === 0, p._errs.join('|'));

  /* A8 — the caller's list */
  console.log('\nA8 caller\'s list on the page');
  await typeQ(p, 'Zosyn');
  await p.click('[data-lcadd="zosyn"]'); await p.waitForTimeout(80);
  ok('A8 adding presses the button and keeps focus on it', (await p.getAttribute('[data-lcadd="zosyn"]', 'aria-pressed')) === 'true'
     && await p.evaluate(() => document.activeElement.getAttribute('data-lcadd') === 'zosyn'));
  await typeQ(p, 'TPN'); await p.click('[data-lcadd="tpn"]'); await p.waitForTimeout(80);
  let tray = await p.locator('.lc-tray').evaluate(t => ({ cls: t.className, pill: t.querySelector('.lc-tray-v .lc-pill').textContent,
    conds: t.querySelectorAll('.lc-cond').length, chips: t.querySelectorAll('.lc-chipx').length }));
  ok('A8 Zosyn + TPN: AEMT, with the TPN condition', /lvl-ils/.test(tray.cls) && tray.pill === 'AEMT' && tray.conds === 1 && tray.chips === 2, JSON.stringify(tray));
  await typeQ(p, 'Levophed'); await p.click('[data-lcadd="norepinephrine"]'); await p.waitForTimeout(80);
  let line = await p.locator('.lc-tray-v').textContent();
  ok('A8 add Levophed: Paramedic, and why', /^Paramedic/.test(line) && /Norepinephrine is on the Paramedic list/.test(line), line);
  await p.click('[data-lcdel="2"]'); await p.waitForTimeout(80);
  ok('A8 removing it brings back AEMT', (await p.locator('.lc-tray-v .lc-pill').textContent()) === 'AEMT');
  await typeQ(p, 'Lasix'); await p.click('[data-lcaddtext="Lasix"]'); await p.waitForTimeout(80);
  line = await p.locator('.lc-tray-v').textContent();
  ok('A8 a drug on neither list makes it Paramedic', /“Lasix” is on neither list/.test(line), line);
  await p.click('[data-lcclear]'); await p.waitForTimeout(80);
  ok('A8 Clear list empties it, focus back in the box', await p.locator('.lc-tray').count() === 0
     && await p.evaluate(() => document.activeElement.id === 'lc-q'));
  ok('A8 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

/* A9 — Home, More, header search */
console.log('\nA9 the ways in');
{ const p = await open(390, 844, '#home');
  await p.waitForSelector('.stat-strip');
  const first = await p.evaluate(() => {
    const sec = [...document.querySelectorAll('.home-sec')].find(s => s.textContent.trim() === 'On shift');
    const strip = sec && sec.nextElementSibling; const t = strip && strip.firstElementChild;
    return t ? { goto: t.getAttribute('data-goto'), cls: t.className, tag: t.tagName } : null; });
  ok('A9 AEMT Check is the first tile under On shift', first && first.goto === 'aemt' && /tile-loc/.test(first.cls) && first.tag === 'BUTTON', JSON.stringify(first));
  const wide = await p.locator('.tile-loc').evaluate(t => t.getBoundingClientRect().width / t.parentElement.getBoundingClientRect().width);
  ok('A9 it spans the row', wide > 0.9, wide.toFixed(2));
  await p.click('.tile-loc'); await p.waitForTimeout(200);
  ok('A9 the Home tile opens AEMT Check', await p.locator('#lc-q').count() === 1);
  ok('A9 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

{ const p = await open(390, 844, '#home');
  await p.waitForSelector('.stat-strip');
  await p.fill('#srch', 'Levophed'); await p.waitForTimeout(400);
  const srow = await p.locator('.lc-srow').evaluateAll(rs => rs.map(r => r.textContent));
  ok('A9 the header search answers with the level', srow.length >= 1 && /^Paramedic/.test(srow[0]) && /Norepinephrine/.test(srow[0]), JSON.stringify(srow));
  await p.locator('.lc-srow').first().click(); await p.waitForTimeout(250);
  ok('A9 …and opens AEMT Check on that search', (await p.inputValue('#lc-q')) === 'Levophed'
     && (await cards(p)).some(c => c.name === 'Norepinephrine') && (await p.inputValue('#srch')) === '');
  await p.fill('#srch', 'zz'); await p.waitForTimeout(400);
  ok('A9 a search it does not know adds nothing', await p.locator('.lc-srow').count() === 0);
  ok('A9 no errors', p._errs.length === 0, p._errs.join('|'));
  await p.context().close(); }

{ const p = await open(390, 844, '#more');
  await p.waitForSelector('.more-hub');
  const first = await p.evaluate(() => { const l = document.getElementById('more-shift');
    const list = l && l.nextElementSibling; const c = list && list.firstElementChild;
    return c ? c.getAttribute('data-goto') : null; });
  ok('A9 More → On shift opens with AEMT Check', first === 'aemt', first);
  // The lookup and the quiz used to be "AEMT Check" and "AEMT Scope Check", one word apart
  const titles = await p.$$eval('.more-card', els => els.map(c => [c.getAttribute('data-goto') || c.getAttribute('href'),
    c.querySelector('.more-card-title').textContent]));
  const named = t => titles.filter(([, n]) => /AEMT Check|Scope Check/i.test(n)).map(([h]) => h);
  ok('A9 only the lookup is called AEMT Check', named().join() === 'aemt', JSON.stringify(named()));
  ok('A9 the practice test is the AEMT Scope Quiz', titles.some(([h, n]) => h === 'chart-rx.html#aemt' && n === 'AEMT Scope Quiz'), JSON.stringify(titles.filter(([h]) => /chart-rx/.test(h))));
  await p.context().close(); }

/* A10 — layout */
console.log('\nA10 layout');
for (const [label, w, h] of [['phone 320', 320, 640], ['phone 390', 390, 844], ['tablet 820', 820, 1180], ['Toughbook 1366', 1366, 768]]) {
  const p = await open(w, h, '#aemt');
  await p.waitForSelector('#lc-q');
  await p.evaluate(() => document.querySelectorAll('#lc-browse details').forEach(d => { d.open = true; }));
  const m1 = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await typeQ(p, 'Versed'); await p.click('[data-lcadd="midazolam"]');
  await typeQ(p, 'Pantoprazole and other PPIs'); await p.click('[data-lcadd="ppi"]');
  await typeQ(p, 'drip'); await p.click('[data-lcall]'); await p.waitForTimeout(80);
  const m = await p.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    clipped: [...document.querySelectorAll('.lc-name,.lc-pill,.lc-add,.lc-chipx')].filter(e => e.scrollWidth > e.clientWidth + 1).length,
    small: [...document.querySelectorAll('.lc-add,.lc-try button,.lc-chipx button,.lc-x')].filter(e => e.getBoundingClientRect().height < 32).length,
    cols: getComputedStyle(document.querySelector('.lc-grid')).gridTemplateColumns.split(' ').length,
  }));
  ok(`A10 ${label}: no sideways scroll, lists open`, m1 <= 0, 'overflow=' + m1);
  ok(`A10 ${label}: no sideways scroll, results and list`, m.overflow <= 0, 'overflow=' + m.overflow);
  ok(`A10 ${label}: nothing cut off`, m.clipped === 0, m.clipped + ' clipped');
  ok(`A10 ${label}: buttons are big enough to tap`, m.small === 0, m.small + ' small');
  if (w < 700) ok(`A10 ${label}: one column of cards`, m.cols === 1, m.cols + ' columns');
  else ok(`A10 ${label}: cards go multi-column`, m.cols >= 2, m.cols + ' columns');
  ok(`A10 ${label}: no errors`, p._errs.length === 0, p._errs.join('|'));
  await p.context().close();
}

/* A11 — accessibility */
console.log('\nA11 accessibility (axe-core)');
{ const axePath = join(ROOT, 'test/node_modules/axe-core/axe.min.js');
  if (!fs.existsSync(axePath)) ok('A11 axe-core is installed (cd test && npm install)', false);
  else {
    const AXE = await readFile(axePath, 'utf8');
    const found = [];
    const states = [
      ['tab, lists open', '#aemt', async p => p.evaluate(() => document.querySelectorAll('#lc-browse details').forEach(d => { d.open = true; }))],
      ['tab, results and list', '#aemt', async p => { await typeQ(p, 'Zosyn'); await p.click('[data-lcadd="zosyn"]');
        await typeQ(p, 'Lasix'); await p.click('[data-lcaddtext="Lasix"]'); await typeQ(p, 'Versed'); }],
      ['tab, a close spelling', '#aemt', async p => typeQ(p, 'levofed')],
      ['Hosp Meds', '#hosp', null],
    ];
    for (const [label, hash, setup] of states) {
      const p = await open(390, 844, hash);
      await p.waitForSelector(hash === '#hosp' ? '.hm-card' : '#lc-q');
      if (setup) await setup(p);
      await p.addScriptTag({ content: AXE });
      // Fonts are blocked in the sandbox, so contrast is measured on the fallback face; the colors are the same.
      const r = await p.evaluate(() => window.axe.run(document.getElementById('lv'), { resultTypes: ['violations'] }));
      r.violations.forEach(v => v.nodes.forEach(n => found.push(`${label}: ${v.id} ${n.target.join(' ')}`)));
      await p.context().close();
    }
    ok('A11 no violations on AEMT Check or the Hosp Meds badges', found.length === 0, found.slice(0, 6).join(' | '));
  } }

console.log(`\n==== ${pass} passed, ${fail} failed ====`);
if (fails.length) console.log('FAILURES:\n - ' + fails.join('\n - '));
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
