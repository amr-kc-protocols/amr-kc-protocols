/* Quiz kit: the shared engine behind the Protocol Quiz and the Daily 5.
 *
 * QuizKit.mount(root, config) renders three screens (setup, question,
 * results) into `root`. The questions and their fields are described at the
 * top of quiz-bank.js. A level's pool is every list it names, so a Paramedic
 * is also asked the EMT and AEMT questions.
 *
 * config = {
 *   title, subtitle, appName, homeHref, homeLabel,
 *   banks, topics,           // QUIZ_BANK, QUIZ_TOPICS
 *   levels: [{id, label, banks:['emt', ...]}],
 *   mode: 'full' | 'daily',
 *   storageKey,              // progress, shared by both quizzes
 *   oldKey,                  // the previous key: only the level is kept
 *   dailyKey, dailyCount,    // streak (daily mode)
 *   otherHref                // the full quiz, linked from the Daily 5
 * }
 *
 * Saved under storageKey:
 *   q     {id: [times asked, times right, last one right 1/0, day number]}
 *   run   the quiz in progress; daily: today's five in progress
 */
(function(){
  'use strict';

  var PDF = 'protocols.html?p=';
  var LETTERS = ['A','B','C','D','E','F'];

  function esc(s){ return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function shuffle(a, rnd){ a = a.slice(); rnd = rnd || Math.random; for(var i=a.length-1;i>0;i--){ var j=Math.floor(rnd()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
  function load(key){ try{ var v = JSON.parse(localStorage.getItem(key)); return v && typeof v === 'object' ? v : {}; }catch(e){ return {}; } }
  function save(key, val){ try{ localStorage.setItem(key, JSON.stringify(val)); }catch(e){} }
  function plural(n, w){ return n + ' ' + w + (n === 1 ? '' : 's'); }

  // ── Days ───────────────────────────────────────────────────────────────
  // dayStr is the form d5stats has always used; dayNum counts days.
  function dayStr(d){ return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); }
  function dayNum(d){ return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  function dayFromNum(n){ var u = new Date(n * 864e5); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); }

  // The streak is only alive if the last day done was today or yesterday.
  function liveStreak(st){
    if(!st || !st.lastDone) return 0;
    var n = dayNum(new Date());
    return (st.lastDone === dayStr(dayFromNum(n)) || st.lastDone === dayStr(dayFromNum(n-1))) ? (st.streak || 0) : 0;
  }

  // ── Picking questions ──────────────────────────────────────────────────
  // A repeatable random source, so every phone gets the same Daily 5.
  function seeded(str){
    var h = 1779033703 ^ str.length;
    for(var i=0;i<str.length;i++){ h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    return function(){
      h |= 0; h = h + 0x6D2B79F5 | 0;
      var t = Math.imul(h ^ h >>> 15, 1 | h);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Today's set: deal the whole list out, `count` a day, then reshuffle. No
  // question comes back until the rest have been asked.
  function dailySet(ids, count, day, level){
    var days = Math.max(1, Math.floor(ids.length / count));
    var deck = shuffle(ids.slice().sort(), seeded(level + ':' + Math.floor(day / days)));
    var at = (day % days) * count;
    return deck.slice(at, at + count);
  }

  // The usual quiz: missed questions most likely, then new ones, then ones
  // you know. Your own level counts double, and no topic takes over.
  function pickMix(pool, n, stats, ownIds, day, rnd){
    rnd = rnd || Math.random;
    var byCat = {};
    pool.forEach(function(q){ var s = stats[q.id]; if(!s) return; var c = byCat[q.cat] = byCat[q.cat] || [0,0]; c[0]++; c[1] += s[2]; });
    var ranked = pool.map(function(q){
      var s = stats[q.id], c = byCat[q.cat];
      var w = !s ? 4 : !s[2] ? 8 : (day - s[3] > 14 ? 2 : 0.5);
      if(ownIds[q.id]) w *= 2;
      if(c && c[0] >= 4 && c[1] / c[0] < 0.7) w *= 1.5;
      return { q: q, k: Math.pow(rnd(), 1 / w) };
    }).sort(function(a, b){ return b.k - a.k; });
    var topics = {}; pool.forEach(function(q){ topics[q.cat] = 1; });
    var cap = Math.max(2, Math.ceil(n * 2 / Object.keys(topics).length)), used = {}, out = [], rest = [];
    ranked.forEach(function(r){
      if(out.length < n && (used[r.q.cat] || 0) < cap){ used[r.q.cat] = (used[r.q.cat] || 0) + 1; out.push(r.q); }
      else rest.push(r.q);
    });
    return shuffle(out.concat(rest.slice(0, Math.max(0, n - out.length))), rnd);
  }

  // Order of the choices: 0 is the right answer, 1… are the wrong ones. When
  // they differ only in their numbers they go lowest to highest.
  function optionOrder(q, rnd){
    var all = [q.a].concat(q.x), idx = all.map(function(_, i){ return i; });
    var shape = function(s){ return s.replace(/[\d.,]+/g, '#'); };
    if(all.every(function(s){ return /^\d/.test(s) && shape(s) === shape(all[0]); })){
      var val = function(i){ return parseFloat(all[i].replace(/,/g, '')); };
      return idx.sort(function(a, b){ return val(a) - val(b); });
    }
    return shuffle(idx, rnd);
  }

  function mount(root, cfg){
    var daily = cfg.mode === 'daily', COUNT = cfg.dailyCount || 5;
    var ALL = {};   // id -> question
    Object.keys(cfg.banks).forEach(function(b){ cfg.banks[b].forEach(function(q){ ALL[q.id] = q; }); });

    // ── Progress ─────────────────────────────────────────────────────────
    // Read again before every change: the two quizzes can be open at once.
    var store;
    function read(){
      store = load(cfg.storageKey);
      store.q = store.q && typeof store.q === 'object' ? store.q : {};
      return store;
    }
    function update(fn){ read(); fn(store); save(cfg.storageKey, store); }
    read();
    if(cfg.oldKey && !store.level){
      var old = load(cfg.oldKey).lastLevel;
      if(old) update(function(s){ s.level = old; });
      try{ localStorage.removeItem(cfg.oldKey); }catch(e){}
    }
    function streakStats(){ return daily ? load(cfg.dailyKey) : {}; }

    var S = { level: null, length: 10, focus: 'mix', view: 'setup', run: null };
    function hasLevel(id){ return cfg.levels.some(function(l){ return l.id === id; }); }
    (function(){
      var last = (daily && streakStats().lastScope) || store.level;
      if(last === 'all') last = 'pm';
      S.level = hasLevel(last) ? last : cfg.levels[0].id;
    })();

    function levelObj(id){ return cfg.levels.filter(function(l){ return l.id === id; })[0]; }
    function pool(level){ return [].concat.apply([], levelObj(level).banks.map(function(b){ return cfg.banks[b] || []; })); }
    function ownIds(level){
      // What this level adds to the one below it
      var i = cfg.levels.indexOf(levelObj(level)), below = i > 0 ? cfg.levels[i-1].banks : [], out = {};
      levelObj(level).banks.forEach(function(b){ if(i > 0 && below.indexOf(b) < 0) cfg.banks[b].forEach(function(q){ out[q.id] = 1; }); });
      return out;
    }
    function isRight(q){ var s = store.q[q.id]; return !!(s && s[2]); }
    function isMissed(q){ var s = store.q[q.id]; return !!(s && !s[2]); }
    function missed(level){ return pool(level).filter(isMissed); }
    function focusPool(){
      var p = pool(S.level);
      if(S.focus === 'missed') return p.filter(isMissed);
      if(S.focus === 'mix') return p;
      return p.filter(function(q){ return q.cat === S.focus; });
    }

    // A saved quiz, if it still makes sense with today's question bank
    function savedRun(){
      var r = store[daily ? 'daily' : 'run'];
      if(!r || !hasLevel(r.level) || !Array.isArray(r.ids) || !r.ids.length || !Array.isArray(r.order) || !Array.isArray(r.picks)) return null;
      if(daily && r.day !== dayNum(new Date())) return null;
      return r.ids.every(function(id, i){ return ALL[id] && r.order[i] && r.order[i].length === ALL[id].x.length + 1; }) ? r : null;
    }
    function saveRun(){
      if(S.run.kind === 'practice') return;
      update(function(s){ s[daily ? 'daily' : 'run'] = S.run; });
    }
    function clearRun(){ if(S.run.kind !== 'practice') update(function(s){ delete s[daily ? 'daily' : 'run']; }); }

    // ── Shell ────────────────────────────────────────────────────────────
    root.innerHTML =
      '<header class="qk-bar">'
      + '<a class="qk-back" href="'+esc(cfg.homeHref)+'" aria-label="&#x2190; '+esc(cfg.homeLabel)+'">&#x2190; '+esc(cfg.homeLabel)+'</a>'
      + '<div class="qk-bar-title"><span>'+esc(cfg.appName)+'</span> '+esc(cfg.title)+'</div>'
      + (daily ? '<div class="qk-streak" id="qk-streak"></div>' : '<div class="qk-bar-sp"></div>')
      + '</header>'
      + '<main class="qk-main" id="qk-main"></main>'
      + '<div class="qk-sr" aria-live="polite" id="qk-live"></div>';
    var main = root.querySelector('#qk-main');
    function live(t){ var l = root.querySelector('#qk-live'); l.textContent = ''; setTimeout(function(){ l.textContent = t; }, 30); }
    function paintStreak(){ var el = root.querySelector('#qk-streak'); if(el) el.innerHTML = '<b>'+liveStreak(streakStats())+'</b> day streak'; }
    paintStreak();

    // ── Setup ────────────────────────────────────────────────────────────
    function meter(right, total){ return '<span class="qk-meter" aria-hidden="true"><i style="width:'+(total ? right/total*100 : 0)+'%"></i></span>'; }
    function rightCount(list){ return list.filter(isRight).length; }

    function levelCard(){
      var h = '<section class="qk-card"><h2 class="qk-label">Your level</h2><div class="qk-levels qk-three" role="group" aria-label="Your level">';
      cfg.levels.forEach(function(l){
        var on = S.level === l.id;
        h += '<button type="button" aria-pressed="'+on+'" class="qk-level lv-'+esc(l.id)+(on?' on':'')+'" data-level="'+esc(l.id)+'">'
           + '<span class="qk-level-name">'+esc(l.label)+'</span>'+(daily ? '' : ' <span class="qk-level-sub">'+pool(l.id).length+' questions</span>')+'</button>';
      });
      return h + '</div></section>';
    }

    function dailySetup(){
      var st = streakStats(), today = dayNum(new Date()), done = st.lastDone === dayStr(new Date());
      var r = savedRun(), h = '';
      h += '<section class="qk-hero"><div class="qk-eyebrow">'+esc(cfg.subtitle)+'</div><h1>'+esc(cfg.title)+'</h1>'
         + '<p>'+(done ? 'Done for today'+(st.lastScore && st.lastScore.day === today ? ': '+st.lastScore.right+' of '+st.lastScore.of+' right' : '')+'. New questions tomorrow.'
                       : 'Everyone at your level gets the same '+COUNT+' today. Compare with your partner.')+'</p>'
         + '<div class="qk-stats"><div><b>'+liveStreak(st)+'</b> <span>Day streak</span></div>'
         + '<div><b>'+(st.bestStreak||0)+'</b> <span>Best streak</span></div>'
         + '<div><b>'+(st.totalDone||0)+'</b> <span>Days done</span></div></div></section>';
      h += levelCard();
      h += '<div class="qk-actions">';
      if(done) h += '<button type="button" class="qk-btn primary" data-act="practice">Practice '+COUNT+' more</button>';
      else if(r && r.level === S.level && r.picks.length) h += '<button type="button" class="qk-btn primary" data-act="resume">Continue: '+r.picks.length+' of '+r.ids.length+' done</button>';
      else h += '<button type="button" class="qk-btn primary" data-act="start">Start today&rsquo;s '+COUNT+'</button>';
      if(cfg.otherHref) h += '<a class="qk-btn ghost" href="'+esc(cfg.otherHref)+'">Protocol Quiz: pick a topic</a>';
      h += '</div>';
      if(done) h += '<p class="qk-fine">Practice doesn&rsquo;t change your streak.</p>';
      return h;
    }

    function fullSetup(){
      var p = pool(S.level), right = rightCount(p), r = savedRun(), h = '';
      if(S.focus === 'missed' && !missed(S.level).length) S.focus = 'mix';
      h += '<section class="qk-hero"><div class="qk-eyebrow">'+esc(cfg.subtitle)+'</div><h1>'+esc(cfg.title)+'</h1>'
         + '<p>Every answer shows the protocol&rsquo;s own words and opens the page.</p></section>';
      if(r) h += '<section class="qk-card qk-resume"><div><b>Quiz in progress</b> <span>'+esc(levelObj(r.level).label)+' &middot; '+r.picks.length+' of '+r.ids.length+' answered</span></div>'
               + '<button type="button" class="qk-btn primary" data-act="resume">Continue</button></section>';
      h += levelCard();

      var total = focusPool().length, lens = [10, 25].filter(function(n){ return n < total; }).concat(0);
      var len = lens.indexOf(S.length) < 0 ? 0 : S.length;   // a short topic is asked whole
      h += '<section class="qk-card"><h2 class="qk-label">How many</h2><div class="qk-chips" role="group" aria-label="How many">';
      lens.forEach(function(n){ h += '<button type="button" class="qk-chip'+(len===n?' on':'')+'" data-length="'+n+'" aria-pressed="'+(len===n)+'">'+(n || 'All '+total)+'</button>'; });
      h += '</div></section>';

      h += '<section class="qk-card"><h2 class="qk-label">What to practice</h2><div class="qk-topics" role="group" aria-label="What to practice">';
      function tile(id, name, sub, m, wide){
        var on = S.focus === id;
        return '<button type="button" class="qk-topic'+(on?' on':'')+(wide?' wide':'')+'" data-focus="'+esc(id)+'" aria-pressed="'+on+'"><b>'+esc(name)+'</b> <span>'+sub+'</span>'+(m||'')+'</button>';
      }
      h += tile('mix', 'Mixed', 'Missed and new questions first &middot; '+right+' of '+p.length+' right so far', meter(right, p.length), true);
      var m = missed(S.level).length;
      if(m) h += tile('missed', 'Missed', plural(m, 'question')+' to try again', '', true);
      cfg.topics.forEach(function(c){
        var list = p.filter(function(q){ return q.cat === c; }); if(!list.length) return;
        var ok = rightCount(list);
        h += tile(c, c, ok+' of '+list.length+' right', meter(ok, list.length));
      });
      h += '</div></section>';

      h += '<div class="qk-go"><button type="button" class="qk-btn primary" data-act="start">Start '+plural(len || total, 'question')+' <span>'
         + esc(levelObj(S.level).label)+' &middot; '+esc(S.focus === 'mix' ? 'Mixed' : S.focus === 'missed' ? 'Missed' : S.focus)+'</span></button></div>';
      return h;
    }

    // `keep` is the control that was tapped: stay where we are and leave focus on it
    function renderSetup(keep){
      S.view = 'setup'; S.run = null; read();
      main.innerHTML = daily ? dailySetup() : fullSetup();
      if(keep){ var el = root.querySelector(keep); if(el) el.focus({ preventScroll: true }); }
      else window.scrollTo(0, 0);
    }

    // ── Run ──────────────────────────────────────────────────────────────
    function begin(kind, qs){
      if(!qs.length) return renderSetup();
      S.run = { kind: kind, level: S.level, day: dayNum(new Date()), ids: qs.map(function(q){ return q.id; }),
                order: qs.map(function(q){ return optionOrder(q); }), picks: [] };
      update(function(s){ s.level = S.level; });
      saveRun();
      renderQuestion();
    }
    function start(){
      var today = dayNum(new Date());
      if(daily) return begin('daily', dailySet(pool(S.level).map(function(q){ return q.id; }), COUNT, today, S.level).map(function(id){ return ALL[id]; }));
      var p = focusPool(), n = S.length || p.length;
      begin(S.focus === 'mix' || S.focus === 'missed' ? S.focus : 'topic', pickMix(p, Math.min(n, p.length), store.q, ownIds(S.level), today));
    }
    function practice(){
      var today = dayNum(new Date()), p = pool(S.level);
      var set = dailySet(p.map(function(q){ return q.id; }), COUNT, today, S.level);
      begin('practice', pickMix(p.filter(function(q){ return set.indexOf(q.id) < 0; }), COUNT, store.q, ownIds(S.level), today));
    }
    function resume(){
      read(); var r = savedRun(); if(!r) return renderSetup();
      S.run = r; S.level = r.level;
      if(r.picks.length >= r.ids.length) finish(); else renderQuestion();
    }

    function optText(q, k){ return k === 0 ? q.a : q.x[k-1]; }
    function why(q){
      return '<p>'+esc(q.exp)+'</p>'
        + '<blockquote class="qk-src"><span>2026 protocols &middot; '+esc(q.ref)+'</span>&ldquo;'+esc(q.src)+'&rdquo;</blockquote>'
        + '<a class="qk-open" href="'+PDF+q.page+'" target="_blank" rel="noopener">Open the protocol at page '+q.page+' &rsaquo;</a>';
    }

    function renderQuestion(){
      S.view = 'question';
      var r = S.run, i = r.picks.length, q = ALL[r.ids[i]], n = r.ids.length;
      var h = '<div class="qk-progress" role="progressbar" aria-label="Quiz progress" aria-valuemin="0" aria-valuemax="'+n+'" aria-valuenow="'+i+'"><i style="width:'+(i/n*100)+'%"></i></div>'
            + '<div class="qk-qmeta"><span>Question '+(i+1)+' of '+n+'</span> <span class="qk-cat">'+esc(q.cat)+'</span></div>'
            + '<h1 class="qk-q" tabindex="-1" id="qk-q">'+esc(q.q)+'</h1>'
            + '<div class="qk-opts" role="group" aria-labelledby="qk-q">';
      r.order[i].forEach(function(k, pos){
        h += '<button type="button" class="qk-opt" data-k="'+k+'"><span class="qk-key">'+LETTERS[pos]+'</span> <span class="qk-opt-t">'+esc(optText(q, k))+'</span></button>';
      });
      h += '</div><div id="qk-feedback"></div>'
         + '<button type="button" class="qk-btn ghost qk-stop" data-act="setup">'+(r.kind === 'practice' ? 'Stop' : 'Stop and save')+'</button>';
      main.innerHTML = h;
      window.scrollTo(0, 0);
      root.querySelector('#qk-q').focus({ preventScroll: true });
    }

    function answer(k){
      var r = S.run, i = r.picks.length, q = ALL[r.ids[i]], ok = k === 0;
      if(root.querySelector('.qk-fb')) return; // already answered
      r.picks.push(k);
      update(function(s){
        var a = s.q[q.id] || [0,0,0,0];
        s.q[q.id] = [a[0]+1, a[1]+(ok?1:0), ok?1:0, dayNum(new Date())];
      });
      saveRun();
      root.querySelectorAll('.qk-opt').forEach(function(b){
        var bk = +b.getAttribute('data-k');
        b.disabled = true;
        b.classList.add(bk === 0 ? 'correct' : bk === k ? 'wrong' : 'dim');
      });
      var last = r.picks.length === r.ids.length;
      root.querySelector('#qk-feedback').innerHTML = '<div class="qk-fb '+(ok?'ok':'no')+'"><div class="qk-fb-h">'+(ok ? 'Correct' : 'Not quite')+'</div>'
             + (!ok ? '<div class="qk-fb-ans">Answer: '+esc(q.a)+'</div>' : '') + why(q)
             + '</div><div class="qk-next"><button type="button" class="qk-btn primary" data-act="next">'+(last ? 'See results' : 'Next question')+' &#x2192;</button></div>';
      var stop = root.querySelector('.qk-stop'); if(stop && last) stop.remove();
      live((ok ? 'Correct. ' : 'Incorrect. The answer is ' + q.a + '. ') + q.exp);
      root.querySelector('[data-act="next"]').focus({ preventScroll: true });
      showFeedback();
    }
    // Bring the explanation into view above the Next button, but never scroll
    // its first line off the top.
    function showFeedback(){
      var fb = root.querySelector('.qk-fb'), nx = root.querySelector('.qk-next'), bar = root.querySelector('.qk-bar');
      var b = fb.getBoundingClientRect(), need = b.bottom - (window.innerHeight - nx.offsetHeight);
      var room = b.top - bar.offsetHeight - 10;
      if(need > 0 && room > 0) window.scrollBy(0, Math.min(need, room));
    }

    function next(){ if(S.run.picks.length >= S.run.ids.length) finish(); else renderQuestion(); }

    // ── Results ──────────────────────────────────────────────────────────
    function finish(){
      S.view = 'results';
      var r = S.run, n = r.ids.length, note = '';
      var rows = r.ids.map(function(id, i){ return { q: ALL[id], pick: r.picks[i], ok: r.picks[i] === 0 }; });
      var score = rows.filter(function(a){ return a.ok; }).length, pct = Math.round(score / n * 100);
      clearRun();

      if(r.kind === 'daily'){
        // Credit the day the set was started, even if it's now past midnight
        var st = streakStats(), today = dayStr(dayFromNum(r.day)), streak = st.streak || 1;
        if(st.lastDone !== today){
          streak = st.lastDone === dayStr(dayFromNum(r.day - 1)) ? (st.streak || 0) + 1 : 1;
          st.streak = streak; st.bestStreak = Math.max(streak, st.bestStreak || 0);
          st.totalDone = (st.totalDone || 0) + 1; st.lastDone = today; st.lastScope = r.level;
          st.lastScore = { day: r.day, right: score, of: n };
          save(cfg.dailyKey, st);
        }
        note = streak === 1 ? 'Streak started' : streak + '-day streak';
        paintStreak();
      } else if(r.kind === 'practice') note = 'Practice. Your streak is unchanged.';

      var tone = pct >= 90 ? 'great' : pct >= 75 ? 'good' : pct >= 60 ? 'fair' : 'low';
      var wrong = rows.filter(function(a){ return !a.ok; });
      S.wrong = wrong.map(function(a){ return a.q; });
      var C = 2 * Math.PI * 52;
      var h = '<section class="qk-result tone-'+tone+'">'
            + '<svg class="qk-ring" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="bg"/>'
            + '<circle cx="60" cy="60" r="52" class="fg" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+(C*(1-pct/100)).toFixed(1)+'"/></svg>'
            + '<h1 class="qk-pct" tabindex="-1"><b>'+pct+'%</b> <span>'+score+' of '+n+' right</span></h1>'
            + '<div class="qk-result-msg">'+(wrong.length ? 'Missed questions come up more often until you get them right.' : 'All right. Nice work.')+'</div>'
            + (note ? '<div class="qk-note ok">'+esc(note)+'</div>' : '')
            + '</section>';

      if(wrong.length){
        h += '<section class="qk-card"><h2 class="qk-label">What you missed</h2>';
        wrong.forEach(function(a){
          h += '<div class="qk-miss"><div class="qk-miss-q">'+esc(a.q.q)+'</div>'
             + '<div class="qk-miss-you">You chose: '+esc(optText(a.q, a.pick))+'</div>'
             + '<div class="qk-miss-ans">Answer: '+esc(a.q.a)+'</div>' + why(a.q) + '</div>';
        });
        h += '</section>';
      }

      var byCat = {}, order = [];
      rows.forEach(function(a){ var c = a.q.cat; if(!byCat[c]){ byCat[c] = [0,0]; order.push(c); } byCat[c][1]++; if(a.ok) byCat[c][0]++; });
      if(order.length > 1 && n >= 10){
        order.sort(function(a, b){ return cfg.topics.indexOf(a) - cfg.topics.indexOf(b); });
        h += '<section class="qk-card"><h2 class="qk-label">By topic</h2>';
        order.forEach(function(c){
          var b = byCat[c], p = Math.round(b[0] / b[1] * 100);
          h += '<div class="qk-cat-row"><span>'+esc(c)+'</span> <div class="qk-cat-bar"><i class="'+(p>=75?'hi':p>=50?'mid':'lo')+'" style="width:'+p+'%"></i></div> <b>'+b[0]+'/'+b[1]+'</b></div>';
        });
        h += '</section>';
      }

      h += '<div class="qk-actions">';
      if(wrong.length && !daily) h += '<button type="button" class="qk-btn primary" data-act="retry">Try '+(wrong.length === 1 ? 'it' : 'those '+wrong.length)+' again</button>';
      h += '<button type="button" class="qk-btn'+(wrong.length && !daily ? '' : ' primary')+'" data-act="setup">'+(daily ? 'Done' : 'New quiz')+'</button>'
         + (daily && cfg.otherHref ? '<a class="qk-btn ghost" href="'+esc(cfg.otherHref)+'">Protocol Quiz: pick a topic</a>' : '') + '</div>';
      main.innerHTML = h;
      window.scrollTo(0, 0);
      root.querySelector('.qk-pct').focus({ preventScroll: true });
      live('Finished. ' + score + ' of ' + n + ' right, ' + pct + ' percent.');
    }

    // ── Events ───────────────────────────────────────────────────────────
    root.addEventListener('click', function(e){
      var t = e.target.closest('button'); if(!t || !root.contains(t)) return;
      var v;
      if((v = t.getAttribute('data-level')) !== null){ S.level = v; S.focus = 'mix'; S.length = S.length || 10; renderSetup('[data-level="'+v+'"]'); return; }
      if((v = t.getAttribute('data-length')) !== null){ S.length = +v; renderSetup('[data-length="'+v+'"]'); return; }
      if((v = t.getAttribute('data-focus')) !== null){ S.focus = v; S.length = S.length || 10; renderSetup('[data-focus="'+v+'"]'); return; }
      if(t.classList.contains('qk-opt')){ answer(+t.getAttribute('data-k')); return; }
      var act = t.getAttribute('data-act');
      if(act === 'start') start();
      else if(act === 'practice') practice();
      else if(act === 'resume') resume();
      else if(act === 'retry') begin('missed', shuffle(S.wrong));
      else if(act === 'next') next();
      else if(act === 'setup') renderSetup();
    });
    document.addEventListener('keydown', function(e){
      if(e.altKey || e.ctrlKey || e.metaKey || S.view !== 'question') return;
      var opts = root.querySelectorAll('.qk-opt:not([disabled])');
      if(opts.length){
        var k = e.key.toUpperCase(), idx = /^[1-6]$/.test(k) ? +k - 1 : LETTERS.indexOf(k);
        if(idx >= 0 && opts[idx]){ opts[idx].click(); e.preventDefault(); }
      } else if(e.key === 'Enter' && !(document.activeElement && document.activeElement.closest('a,button'))){
        var nb = root.querySelector('[data-act="next"]'); if(nb){ nb.click(); e.preventDefault(); }
      }
    });
    // Coming back with the Back button can show a frozen copy of the page
    window.addEventListener('pageshow', function(e){ if(e.persisted && S.view === 'setup'){ renderSetup(); paintStreak(); } });

    renderSetup();
  }

  window.QuizKit = { mount: mount, liveStreak: liveStreak, dailySet: dailySet, pickMix: pickMix, optionOrder: optionOrder };
})();
