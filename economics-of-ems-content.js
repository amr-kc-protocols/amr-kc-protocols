/*
  The Economics of EMS: course content
  ------------------------------------
  Everything the learner reads: the nine lessons, their knowledge checks, the
  15-question assessment, the glossary and the sources. economics-of-ems.html
  draws it; economics-of-ems-calc.js does the math. Edit this file, not the page.

  Writing rules (from the course specification, December 16, 2026):
  - Every number in an example is a synthetic teaching value. Label examples
    "Synthetic example"; never use AMR or GMR financials, local wage rates,
    staff names or employee data.
  - A claim from a source carries its citation: [[3]] or [[4,5,6]] becomes a
    link to that entry under Sources. Keep sources apart from examples.
  - Patient safety, medical necessity, patient choice, protocols, regulations
    and adequate coverage limit every financial decision. Nothing here may
    suggest an unnecessary trip, false documentation, unsafe staffing, unsafe
    flight acceptance or delayed care to improve a metric.
  - Not a CE course. Completion is recorded on this device only.

  A lesson: { n, title, minutes, lab, labNote, cards, checks }
    lab is the Economics Lab calculator the lesson links to, labNote why.
  Lesson cards: { h, kind, html, widget, lab }
    kind   read (default) | evidence (a sourced figure) | example (synthetic
           numbers) | try (an interaction) | guard (a safety limit)
    widget the interaction the page draws inside the card
    lab    the Economics Lab calculator the card links to
  Checks and the assessment: one right answer each.
*/
var ECO = {
  version: '2026-12-16',
  title: 'The Economics of EMS',
  minutes: '50\u201365',
  audience: 'EMTs, AEMTs, paramedics, FTOs, clinical education specialists, supervisors and operational leaders. No accounting background needed.',
  purpose: 'Why EMS costs what it costs, how an agency is paid, how leaders judge financial performance, and how clinical decisions affect it. The goal is better clinical-operational teamwork, not more transports or margin at the expense of care.',
  guardrail: 'Patient safety, medical necessity, patient choice, clinical protocols, regulatory obligations and adequate coverage limit every financial decision. Never run an unnecessary trip, document anything false, staff unsafely, accept an unsafe flight, or delay indicated care to improve a metric.',
  passCount: 12,

  objectives: [
    'Explain why EMS differs from a perfectly competitive market.',
    'Tell readiness costs, marginal costs and average cost per transport apart.',
    'Calculate net transport revenue (NTR) and net revenue per transport (NRT), and tell billed charges, recognized revenue and cash apart.',
    'Interpret EBITDA, margin, transport UHU, workload UHU, crew wages per unit hour and payroll hours per unit hour (PUHU).',
    'Estimate break-even utilization, a readiness funding gap, and how payer mix changes revenue.',
    'Identify the clinical documentation, workforce and dispatch factors that affect agency finances.',
    'Evaluate a clinical or operational business case with sensitivity analysis, balancing measures and PDSA.',
    'Recognize when a clinically necessary investment should go ahead even with no immediate financial return.'
  ],

  /* ── The nine lessons ─────────────────────────────────────────────── */
  lessons: [

  { n: 1, title: 'Why EMS is an imperfect market', minutes: 5, lab: null,
    labNote: 'The Economics Lab has six calculators and a sensitivity panel. The lessons ahead link to the one that goes with each topic.',
    cards: [
    { h: 'Economics in one line',
      html: `<p>Economics is how scarce resources are shared among competing needs. Supply, demand and price interact. <b>Perfect competition</b> is an abstract benchmark: buyers and sellers are well informed, what they sell is comparable, no single firm can set the market price, and firms can enter and leave freely. [[1]]</p>
<p>Real EMS markets don&rsquo;t work that way.</p>` },
    { h: 'Where EMS departs from the benchmark',
      html: `<div class="eco-table-wrap"><table class="eco-table"><caption>Market feature and the EMS reality</caption>
<thead><tr><th scope="col">The benchmark assumes</th><th scope="col">EMS reality</th></tr></thead><tbody>
<tr><th scope="row">Informed consumer choice</th><td>In an emergency a patient may lack the time, expertise, capacity or way to compare services.</td></tr>
<tr><th scope="row">Many comparable sellers</th><td>A jurisdiction may designate one provider or award an exclusive service-area contract.</td></tr>
<tr><th scope="row">Low barriers to entry</th><td>Licensing, vehicles, staffing, dispatch, contracts and clinical oversight take substantial resources.</td></tr>
<tr><th scope="row">Price signals</th><td>Medicare fee schedules, insurance contracts, municipal agreements and subsidy rules can set payment no matter what is charged.</td></tr>
<tr><th scope="row">Comparable quality</th><td>Patients and payers often can&rsquo;t judge technical quality before care.</td></tr>
<tr><th scope="row">Full cost in the transaction</th><td>A transport payment doesn&rsquo;t necessarily cover the value of having a crew ready before the call.</td></tr>
</tbody></table></div>
<p class="eco-small">Sources for the economic concepts: [[1,2]]. The EMS rows apply them to ambulance service.</p>` },
    { h: 'Five words you&rsquo;ll hear',
      html: `<dl class="eco-dl">
<dt>Opportunity cost</dt><dd>The value of the next best alternative you give up. An hour of a unit spent waiting on a bed is an hour it isn&rsquo;t covering its zone.</dd>
<dt>Information asymmetry</dt><dd>One side knows much more than the other. A patient can&rsquo;t judge an ambulance&rsquo;s clinical quality in advance. [[2]]</dd>
<dt>Externality</dt><dd>An effect on third parties. Emergency coverage benefits a whole community, including people who never call.</dd>
<dt>Moral hazard</dt><dd>Behavior can change when someone else bears part of the cost. [[2]]</dd>
<dt>Adverse selection</dt><dd>Differences in risk affect who buys insurance or a subscription. [[2]]</dd>
</dl>
<p class="eco-callout"><b>Not moral hazard:</b> a patient&rsquo;s pre-existing illness or social circumstances that affect the outcome are <b>case mix</b> (a confounder when comparing results). They are not, by themselves, moral hazard.</p>` },
    { h: 'Ordinary market vs EMS', kind: 'try', widget: 'market',
      html: `<p>In an ordinary market, price settles where supply meets demand. In EMS, patient need, payment rules and the readiness to respond shape the system, and the transport decision stays clinical. No simple demand curve can tell you what coverage is safe.</p>` },
    { h: 'Who runs EMS',
      html: `<p>Private for-profit, nonprofit, hospital-based, municipal, fire-based, volunteer and mixed systems all exist. A for-profit agency needs sustainable returns to attract capital. Public and nonprofit providers also need funding, reserves, money to replace vehicles and equipment, and accountability, but they don&rsquo;t necessarily pay profits to shareholders.</p>` }
    ],
    checks: [
    { id: 'l1c1', q: 'Someone is having a stroke. Why can&rsquo;t they shop for the best ambulance on quality and price?',
      opts: [
        { t: 'The emergency leaves no time, and they can&rsquo;t judge clinical quality or price in advance: urgency and asymmetric information.', ok: true,
          why: 'Right. Perfect competition assumes informed buyers with time to compare. A stroke patient has neither, and quality can&rsquo;t be judged before care.' },
        { t: 'Ambulance prices are posted, so there is nothing to compare.',
          why: 'Payment is mostly set by fee schedules, contracts and local agreements, not posted prices, and a patient in an emergency can&rsquo;t compare anyway.' },
        { t: 'Every ambulance service delivers identical quality.',
          why: 'Quality varies. The problem is that the patient can&rsquo;t judge it before care: information asymmetry.' },
        { t: 'Patients never pay anything for an ambulance.',
          why: 'Patients can owe coinsurance, deductibles or the full bill. The barrier to shopping is urgency and missing information, not price alone.' }
      ] }
    ] },

  { n: 2, title: 'The cost of being ready', minutes: 7, lab: 'readiness',
    labNote: 'Switch between the urban and rural examples, or change the hours, cost, TUHU and NRT, and watch the funding gap.',
    cards: [
    { h: 'Readiness has a cost before the call',
      html: `<p>A deployed ambulance needs a crew, equipment, dispatch, a station, insurance, maintenance and fleet capacity whether or not it is transporting.</p>
<ul class="eco-list">
<li><b>Variable costs</b> move with volume: fuel, some supplies, mileage-related maintenance.</li>
<li><b>Fixed or step-fixed costs</b> hold over a shift or planning period: staffed coverage, leases, major equipment. Add a unit and they step up.</li>
<li>Whether a cost is fixed or variable depends on the time horizon: over a shift a crew is fixed; over a year staffing can change.</li>
</ul>
<p>Idle but available coverage isn&rsquo;t waste. It&rsquo;s what lets the next call get a unit. One more trip can cost less to run than the <b>average</b> cost of readiness, but it can also use up scarce capacity.</p>` },
    { h: 'Why coverage can&rsquo;t follow the average',
      html: `<p>Demand is random. Coverage has to handle overlapping calls, where calls come from, how long they take and how sick patients are, response requirements, mutual aid and surges. Faster response requirements usually take more available units.</p>
<p class="eco-callout">A staffing decision needs local CAD data, response-time distributions, call concurrency and clinical risk. There is no universal UHU target.</p>` },
    { h: 'Volume drives cost per transport', kind: 'evidence', widget: 'medpac', src: [3],
      html: `<p>MedPAC&rsquo;s June 2026 analysis of 2022&ndash;23 ground ambulance data found a cost per transport of <b>$2,878</b> for organizations in the lowest transport-volume quartile, against <b>$918</b> in the highest. The volume of transports an organization provides was the strongest driver of cost per transport it identified. [[3]]</p>
<p class="eco-small">These compare groups of organizations. They don&rsquo;t show that pushing an individual crew to run more calls is safe or would lower an agency&rsquo;s cost.</p>` },
    { h: 'Urban vs rural: one unit, all year', kind: 'example', widget: 'urbanRural', lab: 'readiness',
      html: `<p>One unit deployed 24/7 for a 365-day year is <b>8,760 unit hours</b>.</p>
<ul class="eco-list">
<li><b>Urban model:</b> $174 per unit hour, $541.34 NRT, TUHU 0.310, so 2,715.6 expected transports.</li>
<li><b>Rural model:</b> $150 per unit hour, $462 NRT, TUHU 0.114, so 998.64 expected transports.</li>
</ul>` },
    { h: 'Closing the gap',
      html: `<p>When transports alone can&rsquo;t fund readiness, communities and agencies use other money: subsidies, standby revenue, tax appropriations, facility minimum guarantees, cross-subsidy from other service lines, and community funding. Economic sustainability isn&rsquo;t always possible from transports alone. [[3,4]]</p>
<p class="eco-small">Rural payment isn&rsquo;t always lower, and rural cost per transport depends on volume, geography, service intensity and funding. Don&rsquo;t read the example&rsquo;s workload or response figures as local targets.</p>` }
    ],
    checks: [
    { id: 'l2c1', q: 'A rural unit stays available 24 hours a day but runs fewer trips this year. Its fixed coverage cost doesn&rsquo;t change. What generally happens to its cost per trip?',
      opts: [
        { t: 'It rises: the same readiness cost is spread over fewer trips.', ok: true,
          why: 'Right. Cost per trip = total cost &divide; trips. With the cost of staying ready unchanged and fewer trips, each trip carries more of it.' },
        { t: 'It falls, because the crew spends more time idle.',
          why: 'Idle time still has to be paid for. Fewer trips share the same readiness cost, so the cost per trip goes up.' },
        { t: 'It stays the same: cost per trip depends only on fuel and supplies.',
          why: 'Fuel and supplies vary with trips, but much of the cost is staying ready (staffed coverage), which doesn&rsquo;t fall with fewer trips.' },
        { t: 'It can&rsquo;t be known without the payer mix.',
          why: 'Payer mix changes revenue per trip, not cost. Cost per trip here is cost &divide; trips.' }
      ] }
    ] },

  { n: 3, title: 'Where the money comes from', minutes: 8, lab: 'payer',
    labNote: 'Change payer shares and rates and see NRT and revenue move. The Revenue waterfall calculator walks one claim from charge to net revenue.',
    cards: [
    { h: 'Who pays',
      html: `<p>Payers include traditional Medicare, Medicare Advantage, Medicaid and managed Medicaid (rules vary by state and program), commercial insurance, government programs including the VA, patients paying for themselves, and contracted facilities when they are responsible under the applicable rules or agreements. Other revenue can come from events, service agreements and government support.</p>
<p><b>Payer mix</b> is the share of <b>transports</b> attributable to each payer class, not the share of dollars. Rates and collections differ by payer, so the same trip mix can bring in very different revenue.</p>` },
    { h: 'Medicare&rsquo;s share of revenue', kind: 'evidence', src: [4],
      html: `<p>The CMS/RAND 2025 Ground Ambulance Data Collection System cohort appendix reports that traditional Medicare and Medicare Advantage averaged <b>29%</b> and <b>18%</b> of transport revenue per reporting organization (NPI). [[4]]</p>
<p class="eco-small">Those are shares of revenue, not national transport shares, and not Kansas City&rsquo;s payer mix.</p>` },
    { h: 'How traditional Medicare pays',
      html: `<p>Traditional Medicare generally pays from an ambulance fee schedule built on the level of service, geographic adjustments and loaded mileage. It covers ground ambulance transport when travel in any other vehicle could endanger the patient&rsquo;s health, and other conditions are met. [[5,6]]</p>
<p>For a covered service, after the Part B deductible, the patient generally owes <b>20%</b> of the Medicare-approved amount. Secondary insurance may pay some or all of it. Actual claims can differ. [[6]]</p>` },
    { h: 'From the bill to net revenue', kind: 'example', widget: 'waterfallExample', lab: 'waterfall',
      html: `<p>The bill is <b>$1,600</b>. The Medicare-approved amount is <b>$500</b>, so the contractual reduction is $1,100. With the deductible met, Medicare pays <b>$400</b> and $100 is the patient&rsquo;s (or a secondary payer&rsquo;s) share. If the expected collection on that $100 is <b>$10</b>, expected net transport revenue is <b>$410</b> and expected noncollection is $90.</p>
<p class="eco-small">The $10 is a made-up collection estimate, not a national rate. Cash is recorded when it is actually received, and estimates can be revised later. An approved amount isn&rsquo;t profit.</p>` },
    { h: 'Payer mix changes revenue per trip', kind: 'example', widget: 'payerShift', lab: 'payer',
      html: `<p>Five made-up payer groups, each with its expected collected revenue per trip (approved payment net of expected noncollection, not the charge). Weighted together they give NRT.</p>
<p class="eco-callout"><b>Never steer care by payer.</b> The mix is something to understand and plan for, not something a crew acts on.</p>` }
    ],
    checks: [
    { id: 'l3c1', q: 'The billed charge goes up from $1,600 to $2,000. The allowed amount stays $500. What happens to expected revenue?',
      opts: [
        { t: 'Nothing automatically: payment follows the allowed amount, not the charge.', ok: true,
          why: 'Right. Medicare pays from its fee schedule and contracts pay their rates. The extra $400 of charge becomes a bigger contractual reduction, and expected revenue stays $410.' },
        { t: 'It rises by $400.',
          why: 'The payer still approves $500. The $400 increase is written off as a larger contractual reduction ($1,500 instead of $1,100).' },
        { t: 'It rises by 25%, the same as the charge.',
          why: 'Revenue isn&rsquo;t a percentage of the charge here. The approved amount, $500, sets what is paid.' },
        { t: 'It falls, because the contractual reduction grows.',
          why: 'The reduction does grow, but only because the charge grew. Expected revenue is the same $410.' }
      ] }
    ] },

  { n: 4, title: 'Reading an EMS profit and loss statement', minutes: 6, lab: 'waterfall',
    labNote: 'The top of the P&amp;L starts with one claim: follow a charge down to net revenue, and compare cash received with what was expected.',
    cards: [
    { h: 'Revenue, receivables and cash',
      html: `<p><b>Revenue</b> is what is recognized under the agency&rsquo;s accounting method. <b>Cash</b> is money actually received. <b>Accounts receivable</b> is what is still owed. Billed amounts, expected collections and deposits can all differ, and estimates are adjusted later as payments come in (sometimes called a look-back or true-up).</p>
<p class="eco-small">When revenue is recognized and how lines are grouped depend on the organization&rsquo;s accounting policies.</p>` },
    { h: 'A simplified P&amp;L', kind: 'try', widget: 'pnl',
      html: `<p>A made-up agency, in thousands of dollars, for one year with 2,000 transports. Open a line to see what changes it.</p>` },
    { h: 'What EBITDA is, and isn&rsquo;t',
      html: `<p><b>EBITDA</b> is earnings before interest, taxes, depreciation and amortization. It is <b>not</b> cash flow and <b>not</b> net profit, and it doesn&rsquo;t directly show fleet replacement needs or debt.</p>
<ul class="eco-list">
<li><b>Adjusted EBITDA</b> is a separately defined, nonstandard measure: what is added back or left out depends on the organization.</li>
<li>There is no universal rule for where items like contract penalties are booked; follow local accounting policy.</li>
<li><b>Margin</b> = the earnings measure &divide; total net revenue, never &divide; gross charges.</li>
<li>For a major investment, look at cash flow too.</li>
</ul>` }
    ],
    checks: [
    { id: 'l4c1', q: 'The agency&rsquo;s EBITDA is positive. Does that prove it has positive cash flow and a net profit?',
      opts: [
        { t: 'No. EBITDA leaves out interest, taxes, depreciation and amortization, and recognized revenue isn&rsquo;t cash until it&rsquo;s collected.', ok: true,
          why: 'Right. In the example, EBITDA of $100k becomes net income of $35k after depreciation, interest and taxes, and none of it is cash until payments arrive.' },
        { t: 'Yes. EBITDA is another name for cash flow.',
          why: 'EBITDA is an earnings measure. Cash flow depends on when money is actually collected and spent, including on vehicles and debt.' },
        { t: 'Yes. EBITDA is net income before rounding.',
          why: 'Net income subtracts depreciation, amortization, interest and taxes from EBITDA. They can turn a positive EBITDA into a loss.' },
        { t: 'Only when the margin is above 10%.',
          why: 'No margin level turns EBITDA into cash or net profit. They are different measures.' }
      ] }
    ] },

  { n: 5, title: 'The metrics leaders actually use', minutes: 8, lab: 'workload',
    labNote: 'Enter a shift&rsquo;s hours, transports and task time to see TUHU and WUHU side by side.',
    cards: [
    { h: 'The unit hour',
      html: `<p>A <b>unit hour</b> is one staffed, deployable ambulance for one hour. Two ambulances deployed for 12 hours are 24 unit hours.</p>
<p>Keep <b>payroll person-hours</b> (people paid) apart from <b>deployed unit hours</b> (ambulances available). Before comparing systems, write down the local rules for in-service, staging, transport, out-of-service, training and post-clear charting time, and use the same reporting period, comparable costs and the same transport definition. Completed transports and billed transports can differ.</p>` },
    { h: 'The metric table',
      html: `<div class="eco-table-wrap"><table class="eco-table"><caption>Common EMS operating metrics</caption>
<thead><tr><th scope="col">Metric</th><th scope="col">Formula</th><th scope="col">What it tells you</th></tr></thead><tbody>
<tr><th scope="row">NRT</th><td>Net transport revenue &divide; transports</td><td>Expected revenue per trip ($ per transport)</td></tr>
<tr><th scope="row">TUHU</th><td>Completed transports &divide; deployed unit hours</td><td>A transport rate (transports per hour), <b>not</b> a percent busy</td></tr>
<tr><th scope="row">WUHU</th><td>Total task hours &divide; deployed unit hours</td><td>The share of deployed time occupied, nontransports included</td></tr>
<tr><th scope="row">PUHU</th><td>Crew payroll person-hours &divide; deployed unit hours</td><td>Paid staffing effort per deployed ambulance hour</td></tr>
<tr><th scope="row">Crew wages per UH</th><td>Total crew wages &divide; deployed unit hours</td><td>Crew wage cost per deployed ambulance hour</td></tr>
<tr><th scope="row">Crew wages per transport</th><td>Total crew wages &divide; transports</td><td>Crew wage cost per trip</td></tr>
<tr><th scope="row">Cost per UH</th><td>Relevant total costs &divide; deployed unit hours</td><td>What an hour of deployment costs</td></tr>
<tr><th scope="row">Cost per transport</th><td>Relevant total costs &divide; transports</td><td>Average cost per trip</td></tr>
<tr><th scope="row">EBITDA margin</th><td>EBITDA &divide; total net revenue &times; 100</td><td>An operating earnings measure, not a safety score</td></tr>
</tbody></table></div>` },
    { h: 'Same TUHU, different shift', kind: 'example', widget: 'timelines', lab: 'workload',
      html: `<p>Two 12-hour shifts each complete four transports. Shift A spends 5 hours on tasks; shift B spends 9, including calls that didn&rsquo;t transport. Each block below is half an hour.</p>` },
    { h: 'Reading WUHU and TUHU',
      html: `<p>A long-distance transfer, waiting on a bed, getting back in service and a call that ends in no transport all use capacity without adding a transport. That is why WUHU and TUHU tell different stories.</p>
<ul class="eco-list">
<li>Use one local definition of when a task starts and clears. If charting after clear is excluded, measure it separately.</li>
<li>Don&rsquo;t count overlapping task time on the same unit twice. With that rule, WUHU stays between 0 and 100%.</li>
<li>TUHU can pass 1.0 when transports are short. It is a rate: never label it a percent.</li>
</ul>
<p class="eco-callout">A busy fraction of 60&ndash;70% is sometimes raised as an operational concern, but it is not an evidence-based universal cutoff, and on its own it doesn&rsquo;t diagnose fatigue.</p>` },
    { h: 'Workload and fatigue', kind: 'evidence', src: [7],
      html: `<p>Workload, time of day, sleep, consecutive shifts, breaks and trip length all affect fatigue. Evidence-based guidelines from Patterson and colleagues (2018) recommend using fatigue or sleepiness surveys to measure and monitor fatigue, shifts shorter than 24 hours, access to caffeine, the chance to nap on duty, and fatigue education. [[7]]</p>
<p class="eco-small">These are published recommendations, not current company policy. High workload should start a review with safety and dispatch leadership, never a revenue incentive.</p>` }
    ],
    checks: [
    { id: 'l5c1', q: 'Two services have the same TUHU. Why can their crews&rsquo; shifts feel very different?',
      opts: [
        { t: 'Transport times and nontransport work differ, so one can spend far more of its deployed time on tasks (a higher WUHU).', ok: true,
          why: 'Right. TUHU counts transports per hour. Long transfers, bed delays and no-transport calls fill time without changing it; WUHU shows that time.' },
        { t: 'They can&rsquo;t: the same TUHU means the same workload.',
          why: 'In the example both shifts have TUHU 0.333, but one is occupied 41.7% of the time and the other 75%.' },
        { t: 'TUHU is the percent of time busy, so both crews were equally busy.',
          why: 'TUHU is a rate (transports per unit hour), not a percent of time. Busy time is WUHU.' },
        { t: 'Because one service bills more per trip.',
          why: 'Billing per trip changes revenue, not how much of the crew&rsquo;s shift is spent on tasks.' }
      ] }
    ] },

  { n: 6, title: 'Staffing, labor and readiness efficiency', minutes: 6, lab: 'shift',
    labNote: 'Change paid minutes, crew size and the blended wage to see what moves PUHU and what moves wages per unit hour.',
    cards: [
    { h: 'Labor is the big line',
      html: `<p>Labor is commonly a major cost in ground EMS. [[4]] A figure like 60&ndash;65% of cost is one example, not a universal industry ratio.</p>
<p>The drivers: pay scales, scheduled and unscheduled hours, overtime, time-clock policy, paid education, staffing gaps, retention, recruiting and deployment. <b>Wages</b> are not the same as <b>fully loaded compensation</b>, which adds benefits and employer costs.</p>
<p class="eco-callout">Necessary off-truck hours (education, QA, maintenance, safety) are investments or obligations, not inefficiency in themselves. Published fatigue guidelines, for one, recommend fatigue education and the chance to nap on duty. [[7]]</p>` },
    { h: 'One shift, three changes', kind: 'example', widget: 'shiftScenarios', lab: 'shift',
      html: `<p>A crew of two, 12 deployed hours, 15 paid minutes before and 30 after the shift for each person, and a made-up blended wage of $65 an hour. Seven transports.</p>
<p class="eco-small">Blended rates, not actual pay, overtime rules or wage-law calculations.</p>` },
    { h: 'Finding the cause',
      html: `<ul class="eco-list">
<li><b>PUHU rising, pay rate steady:</b> more paid time per deployed hour.</li>
<li><b>PUHU flat, wages per UH rising:</b> look at wage mix, premiums or overtime.</li>
<li><b>Both rising:</b> there can be several causes.</li>
</ul>
<p>Look at pay codes, charting time, overtime, mandatory training, vacancy coverage and genuine special assignments. Never infer misconduct from a single metric.</p>` },
    { h: 'The air side',
      html: `<p>Air medical programs generally carry higher asset commitments, safety and maintenance limits, and crew and aircraft readiness costs. Model requests, completed flights, safe availability and the reasons flights weren&rsquo;t accepted, never pressure to capture flights. There&rsquo;s no universal rule about air margins or fixed staffing costs.</p>
<p class="eco-callout"><b>Flight acceptance is a safety decision.</b> A financial model never overrides weather, crew rest or aircraft limits.</p>` }
    ],
    checks: [
    { id: 'l6c1', q: 'Mandatory training hours are added without adding unit hours, and PUHU rises. What does that tell you?',
      opts: [
        { t: 'More paid time per deployed hour, which is expected here. It doesn&rsquo;t show the training is unnecessary.', ok: true,
          why: 'Right. PUHU = paid person-hours &divide; deployed hours. Paid training adds person-hours, so PUHU rises; that&rsquo;s the cost of an obligation, not proof of waste.' },
        { t: 'The training is waste and should be cut.',
          why: 'PUHU shows the cost, not the value. Mandatory and safety education is an obligation.' },
        { t: 'Crews are clocking extra time improperly.',
          why: 'Never infer misconduct from one metric. Here the cause is known: paid training hours.' },
        { t: 'Wage rates went up.',
          why: 'PUHU counts hours, not dollars. A wage change shows up in wages per unit hour.' }
      ] }
    ] },

  { n: 7, title: 'Breaking even without breaking the system', minutes: 7, lab: 'breakeven',
    labNote: 'Change cost, NRT, other revenue, the target margin and modeled capacity, and see whether the target is reachable.',
    cards: [
    { h: 'The model',
      html: `<p>Under simple straight-line assumptions (the same average cost per unit hour and the same NRT across the range you look at), with <b>H</b> deployed hours, <b>T</b> transports, <b>R</b> NRT, <b>C</b> cost per unit hour and <b>S</b> other net revenue:</p>
<div class="eco-formulas">
<p>Total modeled cost = C &times; H</p>
<p>Net transport revenue = T &times; R</p>
<p>Operating contribution = T &times; R + S &minus; C &times; H</p>
<p>Subsidy needed to break even = max(0, C &times; H &minus; T &times; R &minus; S), with S not including that subsidy</p>
<p>Break-even TUHU with no other revenue = C &divide; R</p>
<p>Break-even transports = (C &times; H &minus; S) &divide; R, not below zero; round up for whole trips</p>
<p>Margin m on total revenue = (revenue &minus; cost) &divide; revenue, so with no other revenue, target TUHU = C &divide; [R &times; (1 &minus; m)]</p>
<p>With other revenue: required TUHU = max(0, [C &times; H &divide; (1 &minus; m) &minus; S] &divide; [R &times; H])</p>
</div>` },
    { h: 'A 12-hour shift', kind: 'example', widget: 'breakEvenChart', lab: 'breakeven',
      html: `<p>$95 per unit hour, $327 NRT, a 12-hour shift. Break-even TUHU is 0.2905: 3.49 expected trips, so about 4 actual trips. A 15% margin needs TUHU 0.3418: 4.10 expected trips, about 5 actual trips.</p>
<p>If the local coverage model limits a safe TUHU to 0.292, the 15% target can&rsquo;t be reached by adding transports at these costs and payments without passing modeled capacity. The options are contract changes, subsidy, a clinically appropriate deployment redesign, or accepting a lower margin.</p>` },
    { h: 'Limits of the model', kind: 'guard',
      html: `<p>These outputs are never clinical or dispatch targets. Costs change with volume, overtime and adding units, so don&rsquo;t stretch the line beyond realistic operating ranges.</p>` }
    ],
    checks: [
    { id: 'l7c1', q: 'With no other revenue, what TUHU gives a 15% margin when cost per unit hour is C and NRT is R?',
      opts: [
        { t: 'C &divide; [R &times; 0.85]: divide by (1 &minus; margin).', ok: true,
          why: 'Right. Margin is earnings &divide; revenue, so revenue must be cost &divide; 0.85. For $95 and $327: 95 &divide; (327 &times; 0.85) = 0.3418.' },
        { t: '(C &times; 1.15) &divide; R: add 15% to cost.',
          why: 'That marks up cost by 15%, which gives a margin of 0.15 &divide; 1.15 = 13.0% on revenue, not 15%. Divide cost by 0.85 instead.' },
        { t: 'C &divide; R.',
          why: 'That&rsquo;s break-even (0% margin): 95 &divide; 327 = 0.2905.' },
        { t: '0.15 &times; C &divide; R.',
          why: 'That&rsquo;s only 15% of break-even, far below it. The target has to be above break-even.' }
      ] }
    ] },

  { n: 8, title: 'Clinical quality is an economic variable, not only a cost center', minutes: 6, lab: 'shift',
    labNote: 'Add training as other paid person-hours in the Shift labor calculator to see its cost per unit hour. The cost is real; its benefits are hypotheses to measure.',
    cards: [
    { h: 'What clinical operations does',
      html: `<p>Quality improvement, credentialing, onboarding, continuing education, medical director oversight, clinical remediation and documentation support.</p>
<p>The possible benefits are better patient outcomes, less preventable harm and fewer errors, retention, fewer preventable denials and stronger contract quality. These are <b>hypotheses to test</b>, not guaranteed savings.</p>` },
    { h: 'IFT documentation exercise', kind: 'try', widget: 'iftExercise', src: [5,8],
      html: `<p>A transfer has a signed PCS, but the chart says only &ldquo;Pt transported without incident.&rdquo; What&rsquo;s the right response? [[5,8]]</p>` },
    { h: 'A clinical investment case', kind: 'example',
      html: `<p>100 clinicians attend one paid hour at $40 loaded incremental cost per person-hour ($4,000), plus $1,000 for the instructor and materials: <b>$5,000</b> direct estimated cost.</p>
<ul class="eco-list">
<li>If the training takes units out of service, model coverage, replacement and lost revenue separately, without counting the paid hours twice.</li>
<li>Say a pilot aims to raise required ventilator and airway verification documentation from 85% to 95% in eligible IFT encounters. The cost is real; fewer denials, safety events or turnover must not be assumed.</li>
<li>Track clinical and financial outcomes together, and keep process measures apart from adverse events and actual patient outcomes.</li>
</ul>
<p class="eco-small">This IFT measure is a local proposal. It is not NEMSQA Airway-18, which looks at waveform capnography confirmation of advanced airways placed on 911 responses. [[9]]</p>` },
    { h: 'When quality improves but EBITDA falls',
      html: `<p>Some actions are clinical, ethical or legal obligations whatever their return. Other, discretionary projects are judged on clinical benefit, size of effect, resources, alternatives, uncertainty and financial sustainability together.</p>
<p>Escalate conflicts. Set explicit safety and quality floors rather than a universal acceptable margin, and include access, equity and crew safety.</p>` }
    ],
    checks: [
    { id: 'l8c1', q: 'A required safety measure improves care, but no financial return can be measured. What follows?',
      opts: [
        { t: 'It goes ahead. A lack of measurable return doesn&rsquo;t justify omitting a required safety measure; measure its clinical and operational effect.', ok: true,
          why: 'Right. Documented quality improvement has value whether or not it brings in revenue right away, and required safety measures aren&rsquo;t optional.' },
        { t: 'Pause it until it pays for itself.',
          why: 'Required safety measures are obligations. Financial return doesn&rsquo;t decide them.' },
        { t: 'Count the savings you expect as cash so the case balances.',
          why: 'Assumed savings aren&rsquo;t cash. Measure real effects; don&rsquo;t book hoped-for ones.' },
        { t: 'Delay it to protect this quarter&rsquo;s margin.',
          why: 'Delaying a required safety measure to meet a margin puts a metric ahead of patients and crews.' }
      ] }
    ] },

  { n: 9, title: 'Making better operational decisions', minutes: 6, lab: 'sensitivity',
    labNote: 'Run the wage proposal&rsquo;s base, adverse and optimistic cases, or set your own assumptions. Every value is annual.',
    cards: [
    { h: 'Decision risk', widget: 'riskMatrix',
      html: `<p>A way to think about it (not a literal equation): <b>decision risk = financial impact &times; how hard it is to reverse</b>.</p>
<p class="eco-small">The examples are illustrations, not purchase thresholds or approval policy.</p>` },
    { h: 'For a high-impact decision',
      html: `<ol class="eco-list">
<li><b>Define the root cause, the goal and the baseline.</b> Is turnover mainly about pay, working conditions, scheduling, supervision or something else?</li>
<li><b>Model the money.</b> Recurring and one-time costs, possible offsets, uncertainty and when cash moves. Account for pay compression, benefits and recruiting. An existing fixed training cost isn&rsquo;t automatically an avoidable saving.</li>
<li><b>Run a sensitivity analysis.</b> Optimistic, base and adverse cases; never count speculative or overlapping savings twice.</li>
<li><b>Plan the work.</b> Who owns it, who approves it, the timeline, and when to stop or revise.</li>
<li><b>Use PDSA.</b> Plan a small, ethical test; Do it; Study the results against your prediction; Act to adopt, adapt or abandon. [[10]]</li>
</ol>` },
    { h: 'A wage proposal', kind: 'example', widget: 'wageCase', lab: 'sensitivity',
      html: `<p>A made-up baseline of 100,000 paid hours a year and a $2 an hour increase, with 15% employer burden on the increase: <b>$230,000</b> a year in added wage cost.</p>
<p class="eco-small">Projections, not promises. Wages may still be essential to stable staffing and safe coverage: look at actual conditions.</p>` },
    { h: 'Capstone: three problems at once', kind: 'try', widget: 'capstone',
      html: `<p>An urgent QA project, rising overtime and missed contractual response standards all land in the same month. Pick a plan.</p>` },
    { h: 'A paired dashboard',
      html: `<div class="eco-dash">
<div><h3>Financial</h3><p>NRT, cost per UH, labor expense, budget variance, margin</p></div>
<div><h3>Operational</h3><p>TUHU, WUHU, response compliance, task time, offload delays, out-of-service time</p></div>
<div><h3>Clinical</h3><p>Appropriate assessments and interventions, airway verification, applicable stroke and STEMI care measures, adverse events, patient experience</p></div>
<div><h3>Workforce</h3><p>Fatigue reports, turnover, vacancy rate, overtime, missed breaks</p></div>
<div><h3>Balancing measures</h3><p>Medical necessity denials, chart completeness, safety incidents, contract performance, equity and access, staffing readiness</p></div>
</div>
<p class="eco-small">Every measure needs an exact definition and denominator. Don&rsquo;t read small samples or changes in case mix as cause and effect. [[7,9,10]]</p>` },
    { h: 'Context: an aging population', kind: 'evidence', src: [11],
      html: `<p>From 2020 to 2024 the U.S. population aged 65 and older grew 13%, against 1.4% for working-age adults aged 18&ndash;64. [[11]]</p>
<p class="eco-small">Demographic shifts may raise demand and make recruiting harder. That is not a forecast that the workforce will shrink, and AI-related job displacement isn&rsquo;t an established forecast for EMS labor supply.</p>` }
    ],
    checks: [
    { id: 'l9c1', q: 'In the wage proposal, the base case nets &minus;$20,000 a year. Which statement is right?',
      opts: [
        { t: 'It&rsquo;s a projection under one set of assumptions. Test adverse and optimistic cases, and remember the raise may still be essential to staffing stability and safe coverage.', ok: true,
          why: 'Right. The adverse case is &minus;$140,000 and the optimistic +$60,000. The decision also rests on root cause, staffing and safety, not the base number alone.' },
        { t: 'The raise loses money, so reject it.',
          why: 'One case of a projection doesn&rsquo;t decide it. Turnover, vacancies and safe coverage may make the raise essential.' },
        { t: 'Count the overtime savings twice, since they recur every year.',
          why: 'Every value here is already annual. Counting a saving twice overstates the case.' },
        { t: 'Use the optimistic +$60,000 as the expected result.',
          why: 'The optimistic case is one end of the range, not the expectation. Show all three.' }
      ] }
    ] }
  ],

  /* ── Interactions inside lessons (drawn by the page) ──────────────── */
  ift: {
    q: 'A transfer has a signed PCS, but the chart says only &ldquo;Pt transported without incident.&rdquo; What do you do?',
    opts: [
      { t: 'Document what you actually assessed and did: the patient&rsquo;s functional status, the objective reason other transport is contraindicated when that applies, the medically necessary care given, monitoring and reassessment, verified transfer details and required signatures. Send questions through approved billing or clinical channels.', ok: true,
        why: 'Right. A PCS alone doesn&rsquo;t prove medical necessity. The chart has to show the patient&rsquo;s actual condition and care, in approved systems only.' },
      { t: 'Nothing more is needed: the signed PCS proves medical necessity.',
        why: 'A PCS can support a claim, but it doesn&rsquo;t prove medical necessity by itself. Coverage criteria and objective documentation still matter.' },
      { t: 'Add the symptoms the patient probably had so the chart matches the PCS.',
        why: 'Never document anything you didn&rsquo;t assess. Invented findings are false documentation.' },
      { t: 'Paste the chart into a consumer AI app to rewrite it with better wording.',
        why: 'Patient information never goes into unauthorized AI or consumer services. Complete charts in approved systems.' }
    ]
  },
  capstone: {
    opts: [
      { t: 'Protect required coverage and clinical competency: test protected, backfilled education or short paid sessions next to the shift, use approved PCR workflow improvements, schedule a root-cause review of overtime and offload delays, and track clinical, operational and financial measures together.', ok: true,
        why: 'Right. It addresses all three problems without trading safety for margin, and it measures whether the changes work.' },
      { t: 'Cancel this quarter&rsquo;s mandatory training to cut overtime.',
        why: 'Cutting mandatory training to meet margin trades clinical competency for a number, and it doesn&rsquo;t fix the cause of the overtime.' },
      { t: 'Tell crews to finish charts faster so units clear sooner.',
        why: 'Rushing charting risks incomplete or inaccurate records. Improve the workflow instead, with approved tools.' },
      { t: 'Run more transports wherever possible to raise revenue and cover the overtime.',
        why: 'Transport decisions are clinical. Adding trips to fund overtime ignores medical necessity and doesn&rsquo;t touch the cause.' }
    ]
  },
  risk: [
    { impact: 'Lower', reverse: 'Easier', ex: 'Replacing a broken microwave', note: 'Low cost, easy to undo. Decide quickly.' },
    { impact: 'Higher', reverse: 'Easier', ex: 'A large station renovation', note: 'Costly. Plan and budget it, but its parts can be staged.' },
    { impact: 'Lower', reverse: 'Harder', ex: 'A long noncancelable lease', note: 'Locks you in. Check the terms and the need.' },
    { impact: 'Higher', reverse: 'Harder', ex: 'A permanent systemwide wage increase', note: 'High cost and hard to reverse: full analysis, sensitivity cases and an implementation plan.' }
  ],

  /* ── Final assessment: 15 questions, 12 to pass ───────────────────── */
  // kind: concept or calc. The options are shown in a new order each time;
  // their ids (a–d) and the answer stay the same.
  assessment: [
    { id: 'eco-q01', kind: 'concept', lesson: 1,
      q: 'Why is EMS not a perfectly competitive market?',
      opts: { a: 'Buyers can always compare services and choose.', b: 'Emergency decisions, information gaps and restricted entry limit competition.', c: 'Every service has the same cost.', d: 'Prices always equal charges.' },
      answer: 'b', why: 'Perfect competition assumes informed buyers, comparable sellers and free entry. In an emergency patients can&rsquo;t compare, quality can&rsquo;t be judged in advance, and licensing, contracts and readiness costs restrict entry.' },
    { id: 'eco-q02', kind: 'concept', lesson: 2,
      q: 'What mainly makes an idle, staffed ambulance costly?',
      opts: { a: 'Only fuel.', b: 'Nothing: it&rsquo;s free while idle.', c: 'Personnel and readiness resources still have to be funded.', d: 'Only insurance billing.' },
      answer: 'c', why: 'Capacity has to exist before demand. The crew, vehicle, equipment, dispatch and station cost money whether or not the unit is transporting.' },
    { id: 'eco-q03', kind: 'calc', lesson: 3,
      q: 'A $1,600 charge, a $500 allowed amount, a $400 Medicare payment and a $10 expected patient collection give an expected net transport revenue of:',
      opts: { a: '$1,600', b: '$500', c: '$410', d: '$1,100' },
      answer: 'c', why: 'Expected revenue is what is paid and expected to be collected, not the charge or the allowed amount.',
      formula: 'Expected NTR = primary payment + expected patient or secondary collection = $400 + $10 = $410' },
    { id: 'eco-q04', kind: 'calc', lesson: 3,
      q: 'What is the NRT for $520,000 of net transport revenue over 1,000 transports?',
      opts: { a: '$520', b: '$52', c: '$5,200', d: '$520,000' },
      answer: 'a', why: 'NRT is net transport revenue divided by transports.',
      formula: 'NRT = NTR &divide; transports = $520,000 &divide; 1,000 = $520' },
    { id: 'eco-q05', kind: 'concept', lesson: 4,
      q: 'When is cash received?',
      opts: { a: 'Automatically when a claim is billed.', b: 'When revenue is earned under accrual accounting.', c: 'When payment is collected.', d: 'When an allowance is calculated.' },
      answer: 'c', why: 'Recognizing revenue and collecting cash are different events. A billed or recognized amount stays a receivable until payment arrives.' },
    { id: 'eco-q06', kind: 'calc', lesson: 4,
      q: 'EBITDA is $100,000 and total net revenue is $900,000. What is the EBITDA margin?',
      opts: { a: '9%', b: '11.11%', c: '90%', d: '$800,000' },
      answer: 'b', why: 'Margin divides the earnings measure by total net revenue.',
      formula: 'EBITDA margin = EBITDA &divide; total net revenue &times; 100 = 100,000 &divide; 900,000 &times; 100 = 11.11%' },
    { id: 'eco-q07', kind: 'calc', lesson: 5,
      q: 'Four transports in 12 unit hours give a TUHU of:',
      opts: { a: '33.3%: the unit was necessarily busy a third of the time.', b: '3.0', c: '0.333 transports per unit hour.', d: '4 hours.' },
      answer: 'c', why: 'TUHU is a rate, not a share of time. How busy the unit was depends on how long each task took (WUHU).',
      formula: 'TUHU = transports &divide; unit hours = 4 &divide; 12 = 0.333 transports per unit hour' },
    { id: 'eco-q08', kind: 'calc', lesson: 5,
      q: 'Nine task hours over 12 deployed hours give a WUHU of:',
      opts: { a: '25%', b: '133%', c: '0.333', d: '75%' },
      answer: 'd', why: 'WUHU is the share of deployed time spent on tasks.',
      formula: 'WUHU = task hours &divide; deployed hours = 9 &divide; 12 = 0.75 = 75%' },
    { id: 'eco-q09', kind: 'calc', lesson: 6,
      q: '25.5 paid person-hours over 12 deployed unit hours give a PUHU of:',
      opts: { a: '2.125', b: '0.47', c: '25.5', d: '12' },
      answer: 'a', why: 'PUHU is paid staffing effort divided by deployment.',
      formula: 'PUHU = payroll person-hours &divide; deployed unit hours = 25.5 &divide; 12 = 2.125' },
    { id: 'eco-q10', kind: 'concept', lesson: 6,
      q: 'Crew wages per unit hour rise while PUHU stays the same. What&rsquo;s the most appropriate first step?',
      opts: { a: 'Accuse employees of padding hours.', b: 'Investigate pay rates, staffing mix and premiums.', c: 'Cancel QA.', d: 'Add unnecessary transports.' },
      answer: 'b', why: 'The same paid hours per unit hour cost more, so the mix of pay changed: rates, premiums, overtime or who is staffing. Investigate before acting.' },
    { id: 'eco-q11', kind: 'calc', lesson: 7,
      q: 'With a cost of $95 per unit hour and an NRT of $327, what is the approximate break-even TUHU, leaving out other revenue?',
      opts: { a: '0.15', b: '0.291', c: '0.95', d: '3.44' },
      answer: 'b', why: 'Break-even is where revenue per unit hour (TUHU &times; NRT) equals cost per unit hour.',
      formula: 'Break-even TUHU = C &divide; R = 95 &divide; 327 = 0.2905 &asymp; 0.291' },
    { id: 'eco-q12', kind: 'concept', lesson: 8,
      q: 'What does a PCS by itself establish for a nonemergency transport?',
      opts: { a: 'It automatically proves covered medical necessity.', b: 'It ensures full reimbursement.', c: 'It may support the claim but doesn&rsquo;t prove medical necessity by itself.', d: 'It replaces the crew&rsquo;s assessment.' },
      answer: 'c', why: 'Coverage criteria and objective documentation of the patient&rsquo;s condition still matter. A PCS doesn&rsquo;t guarantee payment.' },
    { id: 'eco-q13', kind: 'concept', lesson: 5,
      q: 'A crew has had unusually high workload and reports fatigue before a long transport. What&rsquo;s the best response?',
      opts: { a: 'Evaluate fatigue, coverage and safe alternatives using approved procedures.', b: 'Always accept the transport regardless.', c: 'Decide by the patient&rsquo;s payer type.', d: 'Ignore the fatigue if TUHU is low.' },
      answer: 'a', why: 'Safety limits deployment. Fatigue is a safety issue to evaluate through approved procedures, whatever the metrics or payer.' },
    { id: 'eco-q14', kind: 'concept', lesson: 9,
      q: 'What does a high-impact, hard-to-reverse wage proposal need?',
      opts: { a: 'Only the optimistic estimate.', b: 'No analysis.', c: 'Lower clinical benchmarks to pay for it.', d: 'The root cause, incremental cost and offsets, a sensitivity analysis and an implementation plan.' },
      answer: 'd', why: 'The harder a decision is to reverse and the bigger its cost, the more its uncertainty has to be managed before committing.' },
    { id: 'eco-q15', kind: 'concept', lesson: 8,
      q: 'Mandatory safety education improves clinical quality but has no demonstrated short-term return. What&rsquo;s the best response?',
      opts: { a: 'Cancel it.', b: 'Protect the required education, look for cost-efficient ways to deliver it, and measure clinical and operational outcomes.', c: 'Reduce documentation to save time.', d: 'Count the assumed savings as cash.' },
      answer: 'b', why: 'Financial metrics don&rsquo;t override clinical obligations. Delivery can be made efficient; the requirement stays.' }
  ],

  /* ── Glossary ─────────────────────────────────────────────────────── */
  glossary: [
    ['ALS / BLS / SCT', 'Advanced life support, basic life support and specialty care transport.'],
    ['Accounts receivable', 'Amounts owed to the agency that haven&rsquo;t been collected yet.'],
    ['Adverse selection', 'Differences in risk that affect who buys insurance or a subscription.'],
    ['Break-even', 'The point where revenue equals cost: earnings of zero.'],
    ['CAD', 'Computer-aided dispatch.'],
    ['Case mix', 'Variation in patient factors and severity that can influence outcome comparisons.'],
    ['Contractual reduction (allowance)', 'The difference between the billed charge and the amount a payer allows.'],
    ['CQMP', 'Clinical quality management program.'],
    ['EBITDA', 'Earnings before interest, taxes, depreciation and amortization. Not cash flow, and not net profit.'],
    ['Externality', 'An effect on third parties, such as coverage that protects people who never call.'],
    ['IFT', 'Interfacility transport.'],
    ['Incremental contribution', 'Added revenue minus incremental costs. Not the same as NRT or net margin.'],
    ['Information asymmetry', 'When one side of a transaction knows much more than the other.'],
    ['Margin', 'An earnings measure divided by total net revenue, as a percent.'],
    ['Moral hazard', 'A change in behavior when someone else bears part of the cost.'],
    ['NTR / NRT', 'Net transport revenue / net revenue per transport. Local acronyms may differ.'],
    ['Opportunity cost', 'The value of the next best alternative given up.'],
    ['Payer mix', 'The share of trips by payer category when measuring trip mix. Use an explicit denominator for revenue mix.'],
    ['PCR / ePCR', 'Patient care report, electronic patient care report.'],
    ['PCS', 'Physician certification statement. Which nonphysician statements apply depends on the requirements.'],
    ['PDSA', 'Plan, Do, Study, Act: a cycle for testing a change on a small scale.'],
    ['Readiness', 'Resources available to meet service demand, including before a call arrives.'],
    ['Sensitivity analysis', 'Testing how changing assumptions alters results.'],
    ['Subsidy', 'Nontransport funding provided to support service.'],
    ['TUHU / WUHU / PUHU', 'Transport unit-hour utilization (a transport rate), workload unit-hour utilization (the fraction of deployed time on tasks), and payroll person-hours per unit hour.'],
    ['Unit hour', 'One staffed, deployable ambulance for one hour.']
  ],

  /* ── Sources (learner-facing links; reviewed December 16, 2026) ───── */
  sources: [
    { n: 1, short: 'OpenStax, section 8.1', cite: 'OpenStax. Principles of Economics 3e, section 8.1: Perfect Competition and Why It Matters.',
      links: ['https://openstax.org/books/principles-economics-3e/pages/8-1-perfect-competition-and-why-it-matters'] },
    { n: 2, short: 'OpenStax, section 16.2', cite: 'OpenStax. Principles of Economics 3e, section 16.2: Insurance and Imperfect Information.',
      links: ['https://openstax.org/books/principles-economics-3e/pages/16-2-insurance-and-imperfect-information'] },
    { n: 3, short: 'MedPAC, June 2026', cite: 'MedPAC. June 2026 Report to the Congress, Chapter 6. Mandated report: Assessment of the Medicare Ground Ambulance Data Collection System.',
      links: ['https://www.medpac.gov/wp-content/uploads/2026/06/Jun26_Ch6_MedPAC_Report_To_Congress_SEC.pdf'] },
    { n: 4, short: 'CMS and RAND, GADCS 2025', cite: 'CMS. Medicare Ground Ambulance Data Collection System, and RAND analysis, Year 1\u20134 cohort appendix (August 2025).',
      links: ['https://www.cms.gov/medicare/payment/fee-schedules/ambulance/medicare-ground-ambulance-data-collection-system',
              'https://www.cms.gov/files/document/medicare-ground-ambulance-data-collection-system-gadcs-report-appendix-year-1-year-4-cohort-analysis.pdf'] },
    { n: 5, short: 'CMS, Ambulance Fee Schedule', cite: 'CMS. Ambulance Fee Schedule, and Medicare provider compliance tips for ambulance services.',
      links: ['https://www.cms.gov/medicare/payment/fee-schedules/ambulance',
              'https://www.cms.gov/training-education/medicare-learning-networkr-mln/compliance/medicare-provider-compliance-tips/ambulance-services'] },
    { n: 6, short: 'Medicare.gov', cite: 'Medicare.gov. Ambulance services coverage.',
      links: ['https://www.medicare.gov/coverage/ambulance-services'] },
    { n: 7, short: 'Patterson et al., 2018', cite: 'Patterson PD, et al. Evidence-Based Guidelines for Fatigue Risk Management in Emergency Medical Services. Prehosp Emerg Care. 2018;22(sup1):89\u2013101. doi:10.1080/10903127.2017.1376137.',
      links: ['https://pubmed.ncbi.nlm.nih.gov/29324069/'] },
    { n: 8, short: 'CMS, Transmittal 10171', cite: 'CMS. Transmittal 10171: certification signature requirements and medical necessity; the nonemergency ambulance medical necessity review topic; and 42 CFR 410.40, which says a signed certification statement does not alone demonstrate that a transport was medically necessary.',
      links: ['https://www.cms.gov/files/document/r10171pi.pdf',
              'https://www.cms.gov/research-statistics-data-and-systems/monitoring-programs/medicare-ffs-compliance-programs/recovery-audit-program/approved-rac-topics-items/0154-non-emergency-ambulance-services-als-and-bls-medical-necessity-and-documentation-requirements',
              'https://www.ecfr.gov/current/title-42/chapter-IV/subchapter-B/part-410/subpart-B/section-410.40'] },
    { n: 9, short: 'NEMSQA measures', cite: 'National EMS Quality Alliance. Measure set and technical specifications.',
      links: ['https://www.nemsqa.org/measures'] },
    { n: 10, short: 'IHI, Model for Improvement', cite: 'Institute for Healthcare Improvement. Model for Improvement: testing changes.',
      links: ['https://www.ihi.org/library/model-for-improvement/testing-changes'] },
    { n: 11, short: 'U.S. Census Bureau, 2025', cite: 'U.S. Census Bureau. Older Adults Outnumber Children in 11 States and Nearly Half of U.S. Counties. Press release, June 26, 2025 (Vintage 2024 estimates; context only).',
      links: ['https://www.census.gov/newsroom/press-releases/2025/older-adults-outnumber-children.html'] }
  ],
  sourceNote: 'Every number in an example is a synthetic teaching value, not an AMR or GMR financial statement, a local wage rate or company policy. Confirm policies, local metric definitions and payer rules with the responsible departments, and use live sources for current fee schedules, coverage and regulations.'
};
if (typeof module === 'object' && module.exports) module.exports = ECO;
