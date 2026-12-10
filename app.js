/* 공통 엔진 — 셔플 큐 · 중복 방지 · 이전/다음 · 투표 · 공유
   같은 코드를 두 스낵 앱이 공유한다(내용은 /data.js). */
(function () {
  'use strict';

  var S = window.SNACK;
  if (!S || !S.items || !S.items.length) return;

  var ITEMS = S.items;
  var FILTERS = S.filters && S.filters.length ? S.filters : [{ key: 'all', label: '전체' }];
  var KEY = S.storageKey || ('apk-snack:' + (S.key || 'debate') + ':v1');
  var LABEL = {};
  FILTERS.forEach(function (f) { LABEL[f.key] = f.label; });

  var byId = Object.create(null);
  ITEMS.forEach(function (it) { byId[it.id] = it; });

  var state = { filter: 'all', seen: {}, order: {}, pos: {}, queue: {}, votes: {} };
  var done = false;

  /* ── 저장 ─────────────────────────────── */
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {}
    if (raw) {
      try {
        var p = JSON.parse(raw);
        if (p && p.v === 1) {
          if (p.filter && LABEL[p.filter]) state.filter = p.filter;
          if (p.seen && typeof p.seen === 'object') state.seen = p.seen;
          if (p.order && typeof p.order === 'object') state.order = p.order;
          if (p.pos && typeof p.pos === 'object') state.pos = p.pos;
          if (p.queue && typeof p.queue === 'object') state.queue = p.queue;
          if (p.votes && typeof p.votes === 'object') state.votes = p.votes;
        }
      } catch (e) {}
    }
    ensure(state.filter);
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        v: 1, filter: state.filter, seen: state.seen, order: state.order,
        pos: state.pos, queue: state.queue, votes: state.votes
      }));
    } catch (e) {}
  }
  function ensure(f) {
    if (!state.seen[f] || typeof state.seen[f] !== 'object') state.seen[f] = {};
    if (!Array.isArray(state.order[f])) state.order[f] = [];
    if (!Array.isArray(state.queue[f])) state.queue[f] = [];
    if (typeof state.pos[f] !== 'number') state.pos[f] = -1;
  }

  /* ── 셔플 · 덱 ────────────────────────── */
  function rnd(n) {
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(1); window.crypto.getRandomValues(a);
      return a[0] % n;
    }
    return Math.floor(Math.random() * n);
  }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = rnd(i + 1), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function deck(f) {
    return f === 'all' ? ITEMS : ITEMS.filter(function (it) { return it.facet === f; });
  }
  function idsOf(f) { return deck(f).map(function (it) { return it.id; }); }
  function remaining(f) {
    var seen = state.seen[f] || {};
    return deck(f).filter(function (it) { return !seen[it.id]; });
  }
  function draw(f) {
    ensure(f);
    var q = state.queue[f], id = null, guard = 0;
    while (q.length && guard++ < 2000) {
      var cand = q.shift();
      if (byId[cand] && !state.seen[f][cand]) { id = cand; break; }
    }
    if (!id) {
      var rem = remaining(f).map(function (it) { return it.id; });
      if (!rem.length) return false;
      state.queue[f] = q = shuffle(rem);
      return draw(f);
    }
    state.seen[f][id] = true;
    state.order[f].push(id);
    state.pos[f] = state.order[f].length - 1;
    return true;
  }

  /* ── DOM ──────────────────────────────── */
  var $ = function (id) { return document.getElementById(id); };
  var card = $('card'), badge = $('badge'), counter = $('counter'), bar = $('bar');
  var qEl = $('question'), tagA = $('tagA'), tagB = $('tagB'), takeA = $('takeA'), takeB = $('takeB');
  var numA = $('numA'), numB = $('numB'), sideA = $('sideA'), sideB = $('sideB');
  var tipEl = $('tip'), prevBtn = $('prev'), nextBtn = $('next'), navMid = $('navMid');
  var doneBox = $('done'), doneDesc = $('doneDesc'), filterBox = $('filters');

  function current() {
    var f = state.filter, ord = state.order[f], p = state.pos[f];
    return { f: f, p: p, id: ord[p], item: ord[p] ? byId[ord[p]] : null };
  }

  function buildFilters() {
    filterBox.innerHTML = '';
    FILTERS.forEach(function (f) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = f.label;
      b.setAttribute('aria-pressed', 'false');
      b.dataset.key = f.key;
      b.addEventListener('click', function () {
        if (state.filter === f.key) return;
        state.filter = f.key;
        ensure(f.key);
        done = false;
        save(); render();
      });
      filterBox.appendChild(b);
    });
  }

  function paintFilters() {
    Array.prototype.forEach.call(filterBox.children, function (b) {
      b.setAttribute('aria-pressed', b.dataset.key === state.filter ? 'true' : 'false');
    });
  }

  function paintVotes(item) {
    var v = state.votes[item.id] || { a: 0, b: 0 };
    numA.textContent = v.a || 0;
    numB.textContent = v.b || 0;
    sideA.classList.toggle('voted', (v.a || 0) > 0);
    sideB.classList.toggle('voted', (v.b || 0) > 0);
    $('resetVote').style.display = ((v.a || 0) + (v.b || 0)) > 0 ? '' : 'none';
  }

  function render() {
    ensure(state.filter);
    var f = state.filter, total = deck(f).length;

    if (!state.order[f].length) draw(f);

    var c = current();

    paintFilters();
    var tb = document.querySelector('.toolbar');
    if (tb) tb.hidden = false;
    badge.textContent = f === 'all' ? (S.badgeAll || '전체') : LABEL[f];
    doneDesc.textContent = total + '개 질문을 모두 봤어요. 새로 섞으면 다시 처음부터 돌 수 있습니다.';

    if (done) { showDone(total); return; }
    if (!c.item) { showDone(total); return; }

    card.classList.remove('is-done');
    doneBox.hidden = true;
    qEl.textContent = c.item.q;
    tagA.textContent = c.item.a.label;
    tagB.textContent = c.item.b.label;
    takeA.textContent = c.item.a.take;
    takeB.textContent = c.item.b.take;
    tipEl.textContent = c.item.tip || '';
    $('tipBox').style.display = c.item.tip ? '' : 'none';
    paintVotes(c.item);

    var human = c.p + 1;
    counter.textContent = human + ' / ' + total;
    navMid.textContent = human + ' / ' + total;
    bar.style.width = Math.max(2, Math.round(human / total * 100)) + '%';

    prevBtn.disabled = human <= 1;
    nextBtn.disabled = false;
    nextBtn.textContent = (human >= total && !remaining(f).length) ? '완주 확인 →' : '다음 →';
  }

  function showDone(total) {
    var tb = document.querySelector('.toolbar');
    if (tb) tb.hidden = true;
    card.classList.add('is-done');
    doneBox.hidden = false;
    counter.textContent = total + ' / ' + total;
    navMid.textContent = total + ' / ' + total;
    bar.style.width = '100%';
    prevBtn.disabled = state.order[state.filter].length === 0;
    nextBtn.disabled = true;
    nextBtn.textContent = '다음 →';
  }

  /* ── 이동 ─────────────────────────────── */
  function next() {
    var f = state.filter;
    ensure(f);
    if (done) return;
    var ord = state.order[f], p = state.pos[f];
    if (p < ord.length - 1) { state.pos[f] = p + 1; save(); render(); return; }
    if (remaining(f).length && draw(f)) { save(); render(); return; }
    done = true; save(); render();
  }
  function prev() {
    var f = state.filter;
    ensure(f);
    if (done) { done = false; render(); return; }
    var p = state.pos[f];
    if (p > 0) { state.pos[f] = p - 1; save(); render(); }
  }

  function reshuffleAll() {
    var f = state.filter;
    state.seen[f] = {};
    state.order[f] = [];
    state.pos[f] = -1;
    state.queue[f] = shuffle(idsOf(f));
    done = false;
    save(); render();
    toast('새로 섞었어요. 처음부터 다시!');
  }

  function shuffleRest() {
    var f = state.filter;
    ensure(f);
    var rem = remaining(f).map(function (it) { return it.id; });
    state.queue[f] = shuffle(rem);
    save();
    toast('남은 ' + rem.length + '개 주제 순서를 섞었어요');
  }

  /* ── 투표 ─────────────────────────────── */
  function vote(side) {
    var c = current();
    if (!c.item) return;
    var v = state.votes[c.item.id] || { a: 0, b: 0 };
    v[side] = (v[side] || 0) + 1;
    state.votes[c.item.id] = v;
    save(); paintVotes(c.item);
  }
  function resetVote() {
    var c = current();
    if (!c.item) return;
    delete state.votes[c.item.id];
    save(); paintVotes(c.item);
  }

  /* ── 공유 ─────────────────────────────── */
  function share() {
    var c = current();
    if (!c.item) return;
    var url = location.origin + location.pathname + '?q=' + encodeURIComponent(c.item.id);
    var text = c.item.q + '\n\n' + c.item.a.label + ': ' + c.item.a.take + '\n' + c.item.b.label + ': ' + c.item.b.take;
    if (navigator.share) {
      navigator.share({ title: document.title, text: text, url: url }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text + '\n' + url).then(function () { toast('공유 문구를 복사했어요'); },
        function () { toast('복사에 실패했어요'); });
    } else {
      toast('주소창의 ?q= 링크를 복사해 보세요');
    }
  }

  /* ── 토스트 ───────────────────────────── */
  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1900);
  }

  /* ── 딥링크(?q=ID) ────────────────────── */
  function applyDeepLink() {
    var m = /[?&]q=([^&]+)/.exec(location.search);
    if (!m) return;
    var id = decodeURIComponent(m[1]);
    if (!byId[id]) return;
    var f = 'all';
    state.filter = f; ensure(f);
    var i = state.order[f].indexOf(id);
    if (i < 0) {
      state.order[f].push(id);
      state.seen[f][id] = true;
      i = state.order[f].length - 1;
    }
    state.pos[f] = i;
    done = false;
    save();
  }

  /* ── 이벤트 ───────────────────────────── */
  prevBtn.addEventListener('click', prev);
  nextBtn.addEventListener('click', next);
  $('share').addEventListener('click', share);
  $('voteA').addEventListener('click', function () { vote('a'); });
  $('voteB').addEventListener('click', function () { vote('b'); });
  $('resetVote').addEventListener('click', resetVote);
  $('reshuffle').addEventListener('click', reshuffleAll);
  $('shuffleRest').addEventListener('click', shuffleRest);

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.key === 'ArrowRight') { next(); }
    else if (e.key === 'ArrowLeft') { prev(); }
  });

  var tx = 0, ty = 0, tracking = false;
  card.addEventListener('touchstart', function (e) {
    if (e.target.closest('button, a, summary')) { tracking = false; return; }
    var t = e.touches[0]; tx = t.clientX; ty = t.clientY; tracking = true;
  }, { passive: true });
  card.addEventListener('touchend', function (e) {
    if (!tracking) return;
    tracking = false;
    var t = e.changedTouches[0];
    var dx = t.clientX - tx, dy = t.clientY - ty;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) next(); else prev();
    }
  }, { passive: true });

  /* ── 게임 방법 시트 ───────────────────── */
  (function () {
    var m = document.getElementById('helpModal');
    if (!m) return;
    var o = document.getElementById('helpBtn'), c = document.getElementById('helpClose');
    if (o) o.addEventListener('click', function () { if (m.showModal) m.showModal(); else m.setAttribute('open',''); });
    if (c) c.addEventListener('click', function () { if (m.close) m.close(); else m.removeAttribute('open'); });
    m.addEventListener('click', function (e) { if (e.target === m && m.close) m.close(); });
  })();

  /* ── 시작 ─────────────────────────────── */
  load();
  buildFilters();
  applyDeepLink();
  render();
})();
