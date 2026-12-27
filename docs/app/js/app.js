/*!
 * 1초 판결 (One-Sec Judge) — UI 컨트롤러
 *
 *  ▸ 판결하기 탭(Voter): 광고 코드/모달이 전혀 없다. 누르면 바로 다음 사건.
 *  ▸ 사연 올리기 탭: 내 고민 접수.
 *  ▸ 내 고민 탭(Poster): 상세 결과(전국 결과·유형별 통계·댓글 전체)는
 *      - 보상형 광고 1회 시청(RewardAd.showRewarded) → 잠금 해제 (이번 실행 동안 유지), 또는
 *      - 인앱결제 슬롯 '광고 없이 바로 보기 · 상단 고정 (1,100원)' 패스 → 즉시 열람
 */
(function (global) {
  'use strict';

  var DA = global.DataAdapter;
  var RewardAd = global.RewardAd;
  var AdsConfig = global.AdsConfig || (RewardAd && RewardAd.config) || { iap: { productId: 'onesec_judge_noads_1100', priceLabel: '1,100원' } };

  var UNLOCK_KEY = 'osj_unlocked_session_v1';

  var state = {
    cases: [],
    myVotes: {},
    stats: emptyStats(),
    voterCount: 0,
    commentsMap: {},
    curIdx: 0,
    tab: 'judge',
    detailId: null,
    pendingCaseId: null,
    unlocked: loadUnlocked(),
    source: 'local'
  };

  // ── helpers ────────────────────────────────────────────────────────────────
  function emptyStats() { return { total: 0, matched: 0, match_pct: 0, streak: 0, tier: '신입 배심원' }; }
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
    });
  }
  function findCase(id) {
    for (var i = 0; i < state.cases.length; i++) if (state.cases[i].id === id) return state.cases[i];
    return null;
  }
  function indexOfCase(id) {
    for (var i = 0; i < state.cases.length; i++) if (state.cases[i].id === id) return i;
    return -1;
  }
  function loadUnlocked() {
    try {
      var d = JSON.parse(global.sessionStorage.getItem(UNLOCK_KEY) || '{}');
      return d && typeof d === 'object' ? d : {};
    } catch (e) { return {}; }
  }
  function saveUnlocked() {
    try { global.sessionStorage.setItem(UNLOCK_KEY, JSON.stringify(state.unlocked)); } catch (e) {}
  }
  function isUnlocked(caseId) {
    if (RewardAd && RewardAd.isNoAdsPass && RewardAd.isNoAdsPass()) return true;
    return !!state.unlocked[caseId];
  }
  function fmtDate(ts) {
    try {
      var d = new Date((Number(ts) || 0) * 1000);
      var y = d.getFullYear();
      var m = d.getMonth() + 1;
      var dd = d.getDate();
      return y + '.' + (m < 10 ? '0' + m : m) + '.' + (dd < 10 ? '0' + dd : dd);
    } catch (e) { return ''; }
  }

  var audioCtx = null;
  function playGavel() {
    try {
      var Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      var ctx = audioCtx;
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(190, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(68, ctx.currentTime + 0.11);
      g.gain.setValueAtTime(0.22, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.15);
    } catch (e) {}
  }
  function vibrate(ms) {
    try {
      if (global.navigator && typeof global.navigator.vibrate === 'function') global.navigator.vibrate(ms);
    } catch (e) {}
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  // ── 통계 · 힌트 ────────────────────────────────────────────────────────────
  function renderStats() {
    $('statVotes').textContent = state.stats.total || 0;
    $('statMatch').textContent = (state.stats.match_pct || 0) + '%';
    $('statStreak').textContent = state.stats.streak || 0;
    $('statVoters').textContent = state.voterCount || 0;
    $('tierChip').textContent = state.stats.tier || '신입 배심원';
  }

  function renderHint() {
    var live = state.source === 'supabase';
    $('judgeHint').textContent = live
      ? '실시간 DB 연결됨 · 판결 화면 광고 0개 · 친구를 초대해 함께 투표하세요'
      : '판결 화면 광고 0개 · 로컬 저장 모드(이 기기에만 저장)';
  }

  // ── 판결하기 탭 (광고 0개) ────────────────────────────────────────────────
  function commentItemHtml(m) {
    var side = m.side === 'B' ? 'B' : 'A';
    return '<div class="comment-item"><span class="side-tag ' + side + '">' + side + '</span>' +
      esc(m.body) + (m.mine ? ' <span class="mine-tag">(나)</span>' : '') + '</div>';
  }

  function renderComments(caseId) {
    var list = state.commentsMap[caseId] || [];
    var el = $('commentList');
    if (!list.length) {
      el.innerHTML = '<div class="comment-empty">첫 한 줄 변론을 남겨 보세요!</div>';
      return;
    }
    var shown = list.slice(0, 3);                 // 투표 화면은 가볍게 3개까지(광고 없음). 전체는 '내 고민'에서.
    var html = shown.map(commentItemHtml).join('');
    if (list.length > 3) html += '<div class="comment-more">외 ' + (list.length - 3) + '개 변론</div>';
    el.innerHTML = html;
  }

  function renderCase() {
    if (!state.cases.length) return;
    if (state.curIdx >= state.cases.length) state.curIdx = 0;
    if (state.curIdx < 0) state.curIdx = 0;
    var c = state.cases[state.curIdx];

    $('caseCat').textContent = c.cat;
    $('caseCount').textContent = (state.curIdx + 1) + ' / ' + state.cases.length;
    $('caseQ').textContent = c.q;
    $('caseCtx').textContent = c.ctx || '1초 만에 직감으로 골라 주세요.';
    $('textA').textContent = c.a;
    $('textB').textContent = c.b;

    $('choicesWrap').classList.remove('revealed');
    $('btnA').classList.remove('picked');
    $('btnB').classList.remove('picked');
    $('fillA').style.width = '0%';
    $('fillB').style.width = '0%';
    $('verdictBox').classList.remove('show');
    $('sharePreview').classList.add('hidden');
    $('sharePreview').textContent = '';
    $('commentInput').value = '';

    var pick = state.myVotes[c.id];
    if (pick) showResult(c, pick);
  }

  function showResult(c, pick) {
    var tot = c.total || 0;
    var pa = tot ? Math.round((c.votes_a / tot) * 100) : (pick === 'A' ? 100 : 0);
    var pb = tot ? 100 - pa : (pick === 'B' ? 100 : 0);

    $('choicesWrap').classList.add('revealed');
    $(pick === 'A' ? 'btnA' : 'btnB').classList.add('picked');
    $('pctA').textContent = pa + '%';
    $('pctB').textContent = pb + '%';
    requestAnimationFrame(function () {
      $('fillA').style.width = pa + '%';
      $('fillB').style.width = pb + '%';
    });

    var maj = c.votes_a === c.votes_b ? pick : (c.votes_a > c.votes_b ? 'A' : 'B');
    var same = pick === maj;
    $('verdictTitle').textContent = tot <= 1
      ? '첫 판결 등록 완료! (' + pick + '안 선택)'
      : (same
        ? '다수결 일치! (' + maj + '안 ' + (maj === 'A' ? pa : pb) + '%)'
        : '소신 판결! (다수는 ' + maj + '안 ' + (maj === 'A' ? pa : pb) + '%)');
    $('verdictDesc').textContent = '현재 누적 투표 ' + tot + '표 (A ' + c.votes_a + '표 · B ' + c.votes_b + '표) · 다시 누르면 선택을 바꿀 수 있어요.' +
      (state.source === 'supabase' ? '' : ' · 로컬 기기 집계');
    $('verdictBox').classList.add('show');
    renderComments(c.id);
  }

  function vote(pick) {
    var c = state.cases[state.curIdx];
    if (!c) return;
    playGavel();
    vibrate(25);
    DA.vote(c.id, pick).then(function (d) {
      applyState(d);
      var idx = indexOfCase(c.id);
      if (idx >= 0) state.curIdx = idx;
      var updated = findCase(c.id) || c;
      showResult(updated, pick);
    }).catch(function () {
      toast('잠시 연결이 불안정해요. 다시 눌러 주세요.');
    });
  }

  function nextCase() {
    if (!state.cases.length) return;
    state.curIdx = (state.curIdx + 1) % state.cases.length;
    renderCase();
  }

  function shareCase() {
    var c = state.cases[state.curIdx];
    if (!c) return;
    var text = '[1초 판결] ' + c.q + '\nA: ' + c.a + '\nB: ' + c.b + '\n당신이라면?';
    var box = $('sharePreview');
    box.textContent = text + '\n(길게 눌러 복사하세요)';
    box.classList.remove('hidden');
    try {
      if (global.navigator && typeof global.navigator.share === 'function') {
        global.navigator.share({ title: '1초 판결', text: text }).catch(function () {});
      }
    } catch (e) {}
  }

  function addComment() {
    var c = state.cases[state.curIdx];
    if (!c) return;
    var inp = $('commentInput');
    var body = inp.value.trim();
    if (!body) return;
    var side = state.myVotes[c.id] || 'A';
    DA.addComment(c.id, side, body).then(function (d) {
      if (d && d.ok) {
        inp.value = '';
        state.commentsMap[c.id] = d.comments;
        renderComments(c.id);
      } else {
        toast('변론 등록에 실패했어요.');
      }
    }).catch(function () { toast('잠시 연결이 불안정해요.'); });
  }

  // ── 사연 올리기 ────────────────────────────────────────────────────────────
  function setFormMsg(text, kind) {
    var m = $('formMsg');
    m.textContent = text;
    m.classList.remove('ok');
    m.classList.remove('err');
    if (kind) m.classList.add(kind);
  }

  function submitCase() {
    var cat = $('inCat').value || '일상';
    var q = $('inQ').value.trim();
    var ctx = $('inCtx').value.trim();
    var a = $('inA').value.trim();
    var b = $('inB').value.trim();

    if (!q || !a || !b) {
      setFormMsg('상황, 선택지 A, 선택지 B를 모두 입력해 주세요.', 'err');
      return;
    }
    setFormMsg('접수 중…', null);
    DA.submitCase({ cat: cat, q: q, ctx: ctx, a: a, b: b }).then(function (d) {
      if (!d || !d.ok) {
        setFormMsg('접수에 실패했어요. 다시 눌러 주세요.', 'err');
        return;
      }
      applyState(d.state);
      $('inQ').value = '';
      $('inCtx').value = '';
      $('inA').value = '';
      $('inB').value = '';
      setFormMsg('접수 완료! 내 고민에서 상세 결과를 확인하세요.', 'ok');
      switchTab('mine');
      toast('사건이 접수됐어요. 내 고민에 올라갔어요!');
    }).catch(function () {
      setFormMsg('잠시 연결이 불안정해요. 다시 눌러 주세요.', 'err');
    });
  }

  // ── 내 고민 (Poster) ───────────────────────────────────────────────────────
  function mineCards() {
    var uid = DA.getUserId();
    var list = state.cases.filter(function (c) { return c.created_by === uid; });
    list.sort(function (a, b) {
      var ap = a.pinned ? 1 : 0;
      var bp = b.pinned ? 1 : 0;
      if (ap !== bp) return bp - ap;
      if (b.created_at !== a.created_at) return b.created_at - a.created_at;
      return a.id < b.id ? -1 : 1;
    });
    return list;
  }

  function renderMine() {
    var list = mineCards();
    var el = $('mineList');
    if (!list.length) {
      el.innerHTML = '<div class="empty-card"><div class="empty-emoji">⚖️</div>' +
        '<div class="empty-title">아직 올린 고민이 없어요</div>' +
        '<p>내 고민을 올리면 사람들의 1초 판결을 받아요.<br>전국 결과·유형별 통계·댓글 전체는 보상형 광고 1회로 열려요.</p>' +
        '<button class="btn primary block" type="button" data-act="go-submit">첫 고민 올리기</button></div>';
      return;
    }
    el.innerHTML = list.map(function (c) {
      var open = isUnlocked(c.id);
      return '<div class="mine-card">' +
        '<div class="mine-meta"><span class="cat-pill">' + esc(c.cat) + '</span>' +
          (c.pinned ? '<span class="pin-badge">📌 상단 고정</span>' : '') +
          '<span class="mine-date">' + fmtDate(c.created_at) + '</span></div>' +
        '<div class="mine-q">' + esc(c.q) + '</div>' +
        '<div class="mine-opt"><span class="side-tag A">A</span>' + esc(c.a) + '</div>' +
        '<div class="mine-opt"><span class="side-tag B">B</span>' + esc(c.b) + '</div>' +
        '<button class="btn ' + (open ? 'primary' : 'gold') + ' block" type="button" data-act="open" data-id="' + esc(c.id) + '">' +
          (open ? '상세 결과 보기 · 열림' : '🔒 상세 결과 보기 <small>보상형 광고 1회</small>') +
        '</button>' +
      '</div>';
    }).join('');
  }

  function openGate(caseId) {
    state.pendingCaseId = caseId;
    var c = findCase(caseId);
    $('gateCaseTitle').textContent = c ? c.q : '';
    $('gateOverlay').classList.remove('hidden');
  }
  function closeGate() {
    $('gateOverlay').classList.add('hidden');
  }

  function requestDetail(caseId) {
    if (isUnlocked(caseId)) { openDetail(caseId); return; }
    openGate(caseId);
  }

  function watchRewardAndOpen() {
    var caseId = state.pendingCaseId;
    if (!caseId) return;
    closeGate();
    RewardAd.showRewarded().then(function (res) {
      if (res && res.rewarded) {
        state.unlocked[caseId] = Date.now();
        saveUnlocked();
        openDetail(caseId);
      } else if (res && res.reason) {
        toast('광고를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      } else {
        toast('광고를 끝까지 보지 않아 잠금이 풀리지 않았어요.');
      }
    });
  }

  function barRow(letter, text, pct, votes) {
    return '<div class="res-row ' + (letter === 'A' ? 'a' : 'b') + '">' +
      '<div class="res-top"><span class="side-tag ' + letter + '">' + letter + '</span>' +
        '<span class="res-text">' + esc(text) + '</span>' +
        '<span class="res-pct">' + pct + '%</span></div>' +
      '<div class="res-bar"><div class="res-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="res-votes">' + votes + '표</div>' +
    '</div>';
  }

  function detailHtml(d) {
    var c = d.case;
    var srcBadge = d.source === 'supabase'
      ? '<span class="src-badge live">실시간 DB 집계</span>'
      : '<span class="src-badge local">로컬 모드 · 이 기기 집계</span>';
    var openNote = (RewardAd && RewardAd.isNoAdsPass && RewardAd.isNoAdsPass())
      ? '광고 없는 패스 적용 중'
      : '보상형 광고 1회 시청으로 열림 · 이번 실행 동안 유지';

    var catRows = d.category_stats.map(function (g) {
      var isMine = g.cat === c.cat;
      return '<tr class="' + (isMine ? 'row-mine' : '') + '">' +
        '<td>' + esc(g.cat) + (isMine ? '<span class="my-dot">내 사건</span>' : '') + '</td>' +
        '<td>' + g.cases + '건</td>' +
        '<td>' + g.votes + '표</td>' +
        '<td>' + esc(g.leader) + '</td></tr>';
    }).join('');

    var commentsHtml = d.comments.length
      ? d.comments.map(commentItemHtml).join('')
      : '<div class="comment-empty">아직 한 줄 변론이 없어요.</div>';

    return '<div class="detail-card">' +
      '<div class="mine-meta"><span class="cat-pill">' + esc(c.cat) + '</span>' + srcBadge + '</div>' +
      '<h2 class="detail-q">' + esc(c.q) + '</h2>' +
      '<p class="detail-ctx">' + esc(c.ctx || '') + '</p>' +

      '<div class="result-block">' +
        '<div class="result-head">전국 결과 <small>총 ' + d.total_votes + '표</small></div>' +
        barRow('A', c.a, d.pct_a, c.votes_a) +
        barRow('B', c.b, d.pct_b, c.votes_b) +
        '<div class="verdict-line">' + esc(d.verdict.headline) + '</div>' +
        '<p class="verdict-sub">' + esc(d.verdict.desc) + '</p>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-head">유형별 통계 <small>전체 ' + state.cases.length + '건 · ' + d.category_stats.length + '개 유형</small></div>' +
        '<table class="cat-table"><thead><tr><th>유형</th><th>사건</th><th>표</th><th>우세</th></tr></thead>' +
        '<tbody>' + catRows + '</tbody></table>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-head">댓글 전체 <small>' + d.comments.length + '개</small></div>' +
        '<div class="comment-list">' + commentsHtml + '</div>' +
      '</div>' +

      '<div class="detail-foot">' + esc(openNote) + '</div>' +
    '</div>';
  }

  function openDetail(caseId) {
    state.detailId = caseId;
    DA.getDetailedResult(caseId).then(function (d) {
      if (!d) { toast('사건을 찾을 수 없어요.'); return; }
      $('mineListView').classList.add('hidden');
      $('detailView').classList.remove('hidden');
      $('detailContent').innerHTML = detailHtml(d);
    }).catch(function () { toast('상세 결과를 불러오지 못했어요.'); });
  }

  function backToMineList() {
    state.detailId = null;
    $('detailView').classList.add('hidden');
    $('mineListView').classList.remove('hidden');
    renderMine();
  }

  function openIap() {
    var note = $('iapNote');
    var iap = AdsConfig.iap || {};
    if (RewardAd && RewardAd.isNoAdsPass && RewardAd.isNoAdsPass()) {
      note.textContent = '광고 없는 패스가 이미 적용되어 있어요.';
    } else {
      note.innerHTML = '테스트/로컬 모드에서는 실제 결제가 진행되지 않아요. 스토어 빌드에서 ' +
        '<b>Google Play Billing · App Store StoreKit</b> 상품 <code>' + esc(iap.productId || 'onesec_judge_noads_1100') + '</code> (' +
        esc(iap.priceLabel || '1,100원') + ')과 연결되는 슬롯입니다.';
    }
    $('iapOverlay').classList.remove('hidden');
  }

  // ── 상태 반영 · 탭 ─────────────────────────────────────────────────────────
  function applyState(d) {
    if (!d) return;
    state.cases = d.cases || [];
    state.myVotes = d.my_votes || {};
    state.stats = d.stats || emptyStats();
    state.voterCount = Number(d.voter_count || 0);
    state.commentsMap = d.comments || {};
    state.source = d.source || state.source;
    renderStats();
    renderHint();
    if (state.tab === 'judge') renderCase();
    if (state.tab === 'mine' && !state.detailId) renderMine();
  }

  function switchTab(name) {
    state.tab = name;
    $('tabJudge').classList.toggle('hidden', name !== 'judge');
    $('tabSubmit').classList.toggle('hidden', name !== 'submit');
    $('tabMine').classList.toggle('hidden', name !== 'mine');
    $('tabBtnJudge').classList.toggle('active', name === 'judge');
    $('tabBtnSubmit').classList.toggle('active', name === 'submit');
    $('tabBtnMine').classList.toggle('active', name === 'mine');
    if (name === 'judge') renderCase();
    if (name === 'mine') {
      state.detailId = null;
      $('detailView').classList.add('hidden');
      $('mineListView').classList.remove('hidden');
      renderMine();
    }
  }

  function refreshSilently() {
    DA.loadState().then(function (d) { applyState(d); }).catch(function () {});
  }

  function bindEvents() {
    $('btnA').addEventListener('click', function () { vote('A'); });
    $('btnB').addEventListener('click', function () { vote('B'); });
    $('btnNext').addEventListener('click', nextCase);
    $('btnShare').addEventListener('click', shareCase);
    $('btnComment').addEventListener('click', addComment);
    $('btnAddCase').addEventListener('click', submitCase);

    $('tabBtnJudge').addEventListener('click', function () { switchTab('judge'); });
    $('tabBtnSubmit').addEventListener('click', function () { switchTab('submit'); });
    $('tabBtnMine').addEventListener('click', function () { switchTab('mine'); });

    $('mineList').addEventListener('click', function (e) {
      var btn = e && e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-act]') : null;
      if (!btn) return;
      var act = btn.dataset ? btn.dataset.act : btn.getAttribute('data-act');
      var id = btn.dataset ? btn.dataset.id : btn.getAttribute('data-id');
      if (act === 'open' && id) requestDetail(id);
      else if (act === 'go-submit') switchTab('submit');
    });

    $('gateWatchBtn').addEventListener('click', watchRewardAndOpen);
    $('gateLaterBtn').addEventListener('click', closeGate);
    $('gateIapBtn').addEventListener('click', openIap);
    $('btnNoAdsPass').addEventListener('click', openIap);
    $('iapCloseBtn').addEventListener('click', function () { $('iapOverlay').classList.add('hidden'); });
    $('detailClose').addEventListener('click', backToMineList);

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.tab === 'judge') refreshSilently();
    });
  }

  function registerServiceWorker() {
    try {
      var nav = global.navigator;
      var loc = global.location;
      if (nav && 'serviceWorker' in nav && loc && /^https?:$/.test(loc.protocol) &&
          nav.serviceWorker && typeof nav.serviceWorker.register === 'function') {
        nav.serviceWorker.register('sw.js').catch(function () {});
      }
    } catch (e) {}
  }

  function startPolling() {
    if (DA.getMode() !== 'supabase') return;
    var ms = (DA.CONFIG && DA.CONFIG.POLL_MS) || 10000;
    setInterval(function () {
      if (document.hidden) return;
      if (state.tab !== 'judge' || state.detailId) return;
      refreshSilently();
    }, ms);
  }

  function applyProviderLabels() {
    try {
      var sub = $('gateWatchSub');
      if (sub && RewardAd && typeof RewardAd.provider === 'function' && RewardAd.provider() === 'admob' && RewardAd.hasNativeAdMob && RewardAd.hasNativeAdMob()) {
        sub.textContent = 'Google AdMob 보상형 광고 1회';
      } else if (sub) {
        sub.textContent = '테스트 모드 · ' + ((AdsConfig.testWatchSeconds || 3)) + '초 시뮬레이션 광고';
      }
    } catch (e) {}
  }

  function init() {
    bindEvents();
    applyProviderLabels();
    renderStats();
    DA.init().then(function () { return DA.loadState(); }).then(function (d) {
      applyState(d);
      renderCase();
      renderMine();
      startPolling();
    }).catch(function () {
      toast('실시간 DB 연결에 실패했어요. 로컬 모드로 동작합니다.');
      renderHint();
      renderCase();
      renderMine();
    });
    registerServiceWorker();
  }

  // 테스트·디버그에서 상태를 들여다볼 수 있도록 노출
  global.OSJ = {
    state: state,
    switchTab: switchTab,
    requestDetail: requestDetail,
    openDetail: openDetail,
    backToMineList: backToMineList,
    renderMine: renderMine,
    renderCase: renderCase,
    refreshSilently: refreshSilently
  };

  init();
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
