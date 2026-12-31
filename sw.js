const CACHE = 'amrkc-2026-v128';
const ASSETS = [
  './', './index.html', './manifest.json',
  // Crew security question — every page loads it first, so it must work offline
  './auth-gate.js',
  './icon-192.png', './icon-193.png', './icon-512.png',
  './educator.jpg', './protocols-2026.pdf',
  // Protocol viewer — opens the PDF at the right page on every phone, offline
  './protocols.html', './protocols-index.js',
  // Shown in place of a page that isn't saved here, so a tap with no signal
  // says why instead of reloading Home at the page's address
  './offline.html', './favicon.ico',
  // The On shift tools on Home — opened mid-call, often in a basement or a
  // rural stretch with no signal, so they're saved up front like the
  // protocols. The ImageTrend screenshots (imagetrend-assets/, 1.7 MB) are
  // not: the job aid reads without them, and they're saved once viewed.
  './ift-call-guide.html', './imagetrend-job-aid.html', './narcotics-logging.html',
  // Skills Videos list — the videos stream from YouTube, but the list of what
  // to watch, and the protocol each one supports, should open with no signal
  './skills-videos.js',
  './pdfjs/pdf.min.mjs', './pdfjs/pdf.worker.min.mjs',
  // Protocol Quiz and Daily 5 — one shared question bank and engine
  './quiz.html', './quiz-daily5.html', './quiz-bank.js', './quiz-kit.js', './quiz-kit.css',
  // Caregiver Signature Form PDF: the library that writes it, the letterhead
  // and the Calibri-metric font subset. The form is used on scene, so all
  // three have to be here before the crew loses signal.
  './jspdf.umd.min.js', './amr-logo.png', './fonts/KCFormSans-Bold.ttf',
  // Shared signature pad — the caregiver form cannot be signed without it
  './sigpad.js', './sigpad.css',
  // Backend sync — must be cached, or a learner who opens an academy offline
  // loses the outbox that would have carried their completion up later
  './amr-backend.js',
  // Alaris pump training — small, and it gets opened at a bedside handoff
  // where a crew may have no signal and has never opened the page before
  './alaris-pump.html',
  // Medication math — same reason: it gets opened to check a dose, not to browse
  './med-math.html',
  // ABG practice — generated gases and the case bank are all in the page,
  // so it drills offline between calls
  './abg-practice.html',
  // EKG rhythm reading — every strip is drawn by the page itself, so the
  // lessons and all of the practice work with no signal
  './ekg-reading.html',
  // Chart Rx — played between calls, often with no signal. The shell and the
  // question bank both have to be here, or a round cannot start offline.
  // Kansas license renewal guide — read on a phone, often far from signal
  './kansas-relicensure.html',
  './chart-rx.html', './chart-rx/questions.json', './chart-rx/aemt-scope.json',
  // New Hire Exit Exam — taken at the end of orientation; the bank is a
  // separate file, and both have to be here for the exam to run offline
  './new-hire-exam.html', './new-hire-exam-bank.js',
  // AEMT Midterm Practice: original questions on the midterm's 20 chapters
  './aemt-practice.html', './aemt-practice-bank.js',
  './aemt-followup.html', './aemt-followup-bank.js', './aemt-followup-plans.js',
  // Independence 911 Quiz: the follow-up to the Independence mutual-aid class;
  // the bank is a separate file, and both have to be here to run offline
  './independence-quiz.html', './independence-quiz-bank.js',
  // The Economics of EMS: the page, its lessons and its calculators are three
  // files, and all three have to be here for a lesson or the Lab to open offline
  './economics-of-ems.html', './economics-of-ems-content.js', './economics-of-ems-calc.js',
  // Megacode Timer: the page and its timing rules, so a practice code runs with no signal
  './megacode-timer.html', './megacode-timer.js',
  // AEMT Check — the dispatch level of care lists, for index.html#aemt
  './aemt-check.js',
  // Certificates are made on the device, so the PDF library has to be here offline too
  './pdf-lib.min.js',
  // AEMT series — a study block is opened on a post-run window in a bay, and
  // the whole point of the queue is that it runs client-side with no network.
  // The shell, the content and the scheduler all have to be here already.
  './aemt-series.html',
  './aemt/series.json',
  './aemt/ch01-ems-systems.json',
  './aemt/ch02-workforce-safety.json',
  './aemt/ch03-medical-legal-ethical.json',
  './aemt/ch04-communications-documentation.json',
  './aemt/ch05-terminology.json',
  './aemt/ch06-lifting-and-moving.json',
  './aemt/ch07-the-human-body.json',
  './aemt/ch08-pathophysiology.json',
  './aemt/ch09-life-span-development.json',
  './aemt/ch10-patient-assessment.json',
  './aemt/ch11-airway-management.json',
  './aemt/ch12-principles-of-pharmacology.json',
  './aemt/ch13-vascular-access-medication-administration.json',
  './aemt/ch14-shock.json',
  './aemt/ch15-bls-resuscitation.json',
  './aemt/ch16-medical-overview.json',
  './aemt/ch17-respiratory-emergencies.json',
  './aemt/ch18-cardiovascular-emergencies.json',
  './aemt/ch19-neurologic-emergencies.json',
  './aemt/ch20-gastrointestinal-urologic.json',
  './aemt/ch21-endocrine-hematologic.json',
  './aemt/ch22-immunologic-emergencies.json',
  './aemt/ch23-toxicology.json',
  './aemt/ch24-psychiatric-emergencies.json',
  './aemt/ch25-gynecologic-emergencies.json',
  './aemt/ch26-trauma-overview.json',
  './aemt/ch27-bleeding.json',
  './aemt/ch28-soft-tissue-trauma.json',
  './aemt/ch29-face-neck-trauma.json',
  './aemt/ch30-head-spine-trauma.json',
  './aemt/ch31-chest-trauma.json',
  './aemt/ch32-abdominal-genitourinary-trauma.json',
  './aemt/ch33-orthopedic-trauma.json',
  './aemt/ch34-environmental-emergencies.json',
  './aemt/ch35-obstetrics-neonatal-care.json',
  './aemt/ch36-pediatric-emergencies.json',
  './aemt/ch37-geriatric-emergencies.json',
  './aemt/ch38-patients-special-challenges.json',
  './aemt/ch39-transport-operations.json',
  './aemt/ch40-extrication-rescue-hazmat.json',
  './aemt/ch41-incident-management.json',
  './aemt/ch42-terrorism-disaster-management.json',
  './aemt/fsrs-5.4.2.umd.js',
  './aemt/fig-portable-medical-order.svg',
  './aemt/fig-body-cavities.svg',
  './aemt/fig-upper-airway.svg',
  './aemt/fig-abdominal-quadrants.svg'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  // Never cache backend traffic. Writes are POSTs and already skipped above,
  // but auth and REST reads must not be served from a stale cache either —
  // a cached token response or query result would be wrong the moment it
  // was replayed. amr-backend.js handles its own offline behaviour.
  const url = new URL(e.request.url);
  if (/\.supabase\.(co|in)$/.test(url.hostname)) return;

  // Network-first: always try network, fall back to cache if offline
  e.respondWith(
    fetch(e.request).then(res => {
      // Update cache with fresh response (same-origin + CDN cors responses)
      if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return res;
    }).catch(() => {
      // Offline fallback — serve from cache. A page is matched without its
      // query (the protocol viewer is opened with ?p=&y=). A page that isn't
      // saved gets offline.html, which says so: it used to get index.html,
      // which looked like the tap had just reloaded Home. Scripts, styles and
      // other assets never get a page.
      const nav = e.request.mode === 'navigate';
      const opts = nav || /\/protocols\.html$/.test(url.pathname) ? { ignoreSearch: true } : undefined;
      return caches.match(e.request, opts).then(cached => {
        if (cached) return cached;
        if (nav) return caches.match('./offline.html').then(r => r || caches.match('./index.html'));
        return Response.error();
      });
    })
  );
});

// Notify all open tabs when a new version is available
self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});
