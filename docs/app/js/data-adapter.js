/*!
 * 1초 판결 (One-Sec Judge) — DataAdapter
 * 스토어 독립 앱(Play Store / App Store / PWA)에서도 동작하도록 백엔드를 추상화한다.
 *
 *   CONFIG.API_MODE = 'local'     → 이 기기(localStorage)에만 저장. 설정 0개로 즉시 동작 (기본값)
 *   CONFIG.API_MODE = 'supabase'  → Supabase 무료 실시간 DB(PostgREST)와 동기화
 *
 * 모든 메서드는 Promise를 돌려준다. 앱 코드(app.js)는 모드에 상관없이 동일하게 호출한다.
 * 초기 시드 12건은 기존 미니앱 mini-apps/one-sec-judge/app.py 의 SEED_CASES 와 글자까지 동일하다.
 */
(function (global) {
  'use strict';

  var CONFIG = {
    // ─────────────────────────────────────────────────────────────────────────
    //  연결 스위치: 'local' (기본, 설정 없이 바로 동작) | 'supabase'
    // ─────────────────────────────────────────────────────────────────────────
    API_MODE: 'local',

    // Supabase 무료 프로젝트 → Project Settings > API 에서 복사 (anon public key만 사용)
    SUPABASE_URL: '',        // 예: 'https://abcdefghijkl.supabase.co'
    SUPABASE_ANON_KEY: '',   // 예: 'eyJhbGciOiJIUzI1NiIs...'

    TABLES: {
      cases: 'osj_cases',
      votes: 'osj_votes',
      comments: 'osj_comments'
    },

    POLL_MS: 10000,          // supabase 모드에서 화면 복귀/주기 새로고침 간격(ms)
    LOCAL_KEY: 'osj_local_v1',
    UID_KEY: 'osj_uid_v1'
  };

  // app.py SEED_CASES 와 동일 (id, cat, q, ctx, opt_a, opt_b)
  var SEED_BASE_TS = 1735340000;
  var SEED_CASES = [
    ['c01', '직장', '점심 1/N인데 팀장이 혼자 메뉴 2배 비싼 거 시킴', '결제할 때 조용히 계산서 내미는 상황', '말없이 그냥 똑같이 N분의 1', '본인 먹은 건 따로 계산하자고 말함'],
    ['c02', '연인', '카톡 읽씹 6시간째, 인스타 스토리는 방금 올라옴', '별일 아닌 안부 연락이었는데 기분이 묘함', '바빴겠거니 하고 그냥 기다린다', '기분 상했다고 솔직하게 말한다'],
    ['c03', '친구', '결혼식 축의금, 3년 연락 없던 친구가 모바일 청첩장만 보냄', '예전 대학 동기, 밥도 안 먹음', '축의금 5만 원만 보내고 안 감', '읽고 축하 멘트만 하고 패스'],
    ['c04', '소비', '18만 원짜리 운동화, 1년에 100번 신을까 말까 고민 중', '장바구니 넣은 지 3일째', '매일 생각나면 사는 게 이득', '일주일 더 묵혀 보고 안 잊히면 구매'],
    ['c05', '가족', '명절 당일, 친정 vs 시댁 방문 시간 2시간 차이 논쟁', '어느 쪽 먼저 가느냐로 매년 신경전', '거리가 먼 곳부터 먼저 들른다', '올해·내년 번갈아 가며 공평하게'],
    ['c06', '친구', '여행 총무가 항공권 마일리지 3만 포인트를 본인 걸로 적립함', '현금 할인은 없었고 정산은 정확했음', '총무 고생값으로 넘겨 준다', '사전에 말 안 했으니 기분 나쁘다'],
    ['c07', '직장', "퇴근 5분 전 상사가 '혹시 이거 내일 아침까지 가능?'", '내일 오전 회의 자료, 야근하면 1시간 걸림', '오늘 끝내고 내일 편하게 출근', '내일 아침 출근해서 한다고 선 그음'],
    ['c08', '연인', "기념일 선물로 '현금 봉투' vs '내가 고른 깜짝 선물'", '사귄 지 2년 된 커플', '실용 최고, 현금이나 상품권', '정성이 먼저, 직접 고른 선물'],
    ['c09', '소비', '배달비 4,500원 아끼려고 걸어서 15분 포장하러 가기', '날씨 맑고 시간 여유 있음', '산책 겸 당연히 걸어서 포장', '시간이 돈, 그냥 배달 시킨다'],
    ['c10', '가족', '부모님께 드릴 용돈, 10만 원×12달 vs 명절·생신 몰아주기', '연간 총액은 똑같이 120만 원', '매달 10만 원 꾸준히 드리기', '명절·생신 때 두툼하게 한 방에'],
    ['c11', '친구', '10년 지기 친구가 차 빌려 달라고 함 (보험은 내 이름)', '근교 2시간 거리 당일치기', '믿으니까 흔쾌히 빌려 준다', '사고 나면 우정 끝, 정중히 거절'],
    ['c12', '연인', '데이트 중 상대가 10분마다 주식·코인 시세 확인함', '밥 먹는 동안에도 휴대폰 힐끔', '중요한 타이밍일 수 있으니 이해', '데이트 땐 폰 내려놓자고 요청']
  ];

  // ── helpers ────────────────────────────────────────────────────────────────
  function nowSec() { return Math.floor(Date.now() / 1000); }

  function getLS() {
    try { return global.localStorage; } catch (e) { return null; }
  }

  function getUserId() {
    var ls = getLS();
    var uid = 'u_local_guest';
    try {
      uid = ls.getItem(CONFIG.UID_KEY);
      if (!uid) {
        uid = 'u_l_' + Math.floor(Date.now()).toString(36) + Math.random().toString(36).slice(2, 8);
        ls.setItem(CONFIG.UID_KEY, uid);
      }
    } catch (e) { /* storage 차단 환경 */ }
    return uid;
  }

  // app.py ORDER BY: (사용자 사건 먼저), created_at DESC, id ASC
  function sortCases(x, y) {
    var xs = x.created_by === 'system' ? 1 : 0;
    var ys = y.created_by === 'system' ? 1 : 0;
    if (xs !== ys) return xs - ys;
    if (y.created_at !== x.created_at) return y.created_at - x.created_at;
    return x.id < y.id ? -1 : (x.id > y.id ? 1 : 0);
  }

  function seedCases() {
    return SEED_CASES.map(function (r, i) {
      return {
        id: r[0], cat: r[1], q: r[2], ctx: r[3], a: r[4], b: r[5],
        created_by: 'system', created_at: SEED_BASE_TS + i, pinned: false
      };
    });
  }

  // app.py compute_user_stats 와 동일한 규칙(티어·연속 적중·다수 일치)
  function computeUserStats(votes, cases, uid) {
    var byId = {};
    cases.forEach(function (c) { byId[c.id] = c; });
    var mine = votes.filter(function (v) { return v.user_id === uid; })
      .sort(function (a, b) { return (Number(a.created_at) || 0) - (Number(b.created_at) || 0); });

    var myVotes = {};
    var total = 0;
    var matched = 0;
    var streak = 0;
    mine.forEach(function (v) {
      var c = byId[v.case_id];
      myVotes[v.case_id] = v.pick;
      if (!c) return;
      total += 1;
      var agree = (c.votes_a === c.votes_b) ||
        (c.votes_a > c.votes_b && v.pick === 'A') ||
        (c.votes_b > c.votes_a && v.pick === 'B');
      if (agree) { matched += 1; streak += 1; } else { streak = 0; }
    });

    var pct = total ? Math.round((matched / total) * 100) : 0;
    var tier = '신입 배심원';
    if (total >= 20 && pct >= 70) tier = '상위 1% 눈치왕';
    else if (total >= 12) tier = '대법관';
    else if (total >= 6) tier = '수석 판사';
    else if (total >= 2) tier = '열혈 배심원';

    return {
      stats: { total: total, matched: matched, match_pct: pct, streak: streak, tier: tier },
      myVotes: myVotes
    };
  }

  function buildVerdict(c) {
    var tot = c.total || 0;
    var va = c.votes_a || 0;
    var vb = c.votes_b || 0;
    if (!tot) {
      return { code: 'NONE', headline: '아직 표가 없어요', desc: '사연을 공유하면 첫 번째 1초 판결을 받을 수 있어요.' };
    }
    var pa = Math.round((va / tot) * 100);
    var pb = 100 - pa;
    if (va === vb) {
      return {
        code: 'TIE',
        headline: '팽팽한 동률! A ' + pa + '% : B ' + pb + '%',
        desc: '총 ' + tot + '표가 정확히 반으로 갈렸어요. 한 표가 승부를 가릅니다.'
      };
    }
    var win = va > vb ? 'A' : 'B';
    var wp = win === 'A' ? pa : pb;
    var diff = Math.abs(va - vb);
    var gap = Math.abs(pa - pb);
    var word = gap <= 5 ? '초박빙 우세' : (gap >= 30 ? '압승' : '우세');
    var desc;
    if (gap <= 5) desc = '총 ' + tot + '표, 표차 단 ' + diff + '표. 아직 뒤집힐 수 있어요.';
    else if (gap >= 30) desc = '총 ' + tot + '표 중 ' + Math.max(va, vb) + '표가 ' + win + '안을 택했어요. 대세는 ' + win + '안!';
    else desc = '총 ' + tot + '표 중 ' + Math.max(va, vb) + '표가 ' + win + '안. 반대편은 ' + Math.min(va, vb) + '표예요.';
    return { code: win, headline: win + '안 ' + wp + '% — ' + word, desc: desc };
  }

  // raw {cases, votes, comments} → 앱 공용 상태 형태
  function aggregate(raw, uid) {
    var byId = {};
    var voteA = {};
    var voteB = {};
    var commentCount = {};
    var voters = {};

    raw.cases.forEach(function (c) {
      byId[c.id] = c;
      voteA[c.id] = 0;
      voteB[c.id] = 0;
      commentCount[c.id] = 0;
    });

    raw.votes.forEach(function (v) {
      if (!byId[v.case_id]) return;
      if (v.pick === 'A') voteA[v.case_id] += 1;
      else if (v.pick === 'B') voteB[v.case_id] += 1;
      voters[v.user_id] = true;
    });

    raw.comments.forEach(function (m) {
      if (byId[m.case_id]) commentCount[m.case_id] += 1;
    });

    var cases = raw.cases.map(function (c) {
      var va = voteA[c.id] || 0;
      var vb = voteB[c.id] || 0;
      return {
        id: c.id, cat: c.cat, q: c.q, ctx: c.ctx || '', a: c.a, b: c.b,
        created_by: c.created_by, created_at: Number(c.created_at) || 0, pinned: !!c.pinned,
        votes_a: va, votes_b: vb, total: va + vb, comments: commentCount[c.id] || 0,
        is_user: c.created_by !== 'system',
        mine: c.created_by === uid
      };
    });
    cases.sort(sortCases);

    var calc = computeUserStats(raw.votes, cases, uid);

    var commentsMap = {};
    raw.comments.slice()
      .sort(function (x, y) { return (Number(x.id) || 0) - (Number(y.id) || 0); })
      .forEach(function (m) {
        (commentsMap[m.case_id] = commentsMap[m.case_id] || []).push({
          id: m.id, side: m.side, body: m.body, mine: m.user_id === uid,
          user_id: m.user_id, created_at: Number(m.created_at) || 0
        });
      });
    Object.keys(commentsMap).forEach(function (k) {
      commentsMap[k].reverse();                       // 최신순 (app.py: ORDER BY id DESC)
      if (commentsMap[k].length > 80) commentsMap[k] = commentsMap[k].slice(0, 80);
    });

    return {
      cases: cases,
      my_votes: calc.myVotes,
      stats: calc.stats,
      voter_count: Object.keys(voters).length,
      comments: commentsMap,
      source: 'local'
    };
  }

  function buildDetail(state, comments, caseId, source) {
    var c = null;
    state.cases.forEach(function (x) { if (x.id === caseId) c = x; });
    if (!c) return null;

    var tot = c.total || 0;
    var pa = tot ? Math.round((c.votes_a / tot) * 100) : 0;
    var pb = tot ? 100 - pa : 0;

    // 유형별 통계 — 전체 사건을 분류별로 묶어 투표 규모와 A 우세 비율 집계
    var byCat = {};
    state.cases.forEach(function (x) {
      var g = byCat[x.cat] || (byCat[x.cat] = { cat: x.cat, cases: 0, votes: 0, a_votes: 0, b_votes: 0 });
      g.cases += 1;
      g.votes += x.total;
      g.a_votes += x.votes_a;
      g.b_votes += x.votes_b;
    });
    var cats = Object.keys(byCat).map(function (k) {
      var g = byCat[k];
      var share = g.votes ? Math.round((g.a_votes / g.votes) * 100) : null;
      var leader;
      if (!g.votes) leader = '표 없음';
      else if (g.a_votes === g.b_votes) leader = '무승부 ' + share + '%';
      else if (g.a_votes > g.b_votes) leader = 'A 우세 ' + share + '%';
      else leader = 'B 우세 ' + (100 - share) + '%';
      return {
        cat: g.cat, cases: g.cases, votes: g.votes, a_votes: g.a_votes, b_votes: g.b_votes,
        a_share: share, leader: leader
      };
    });
    cats.sort(function (x, y) {
      if (x.cat === c.cat && y.cat !== c.cat) return -1;
      if (y.cat === c.cat && x.cat !== c.cat) return 1;
      if (y.votes !== x.votes) return y.votes - x.votes;
      return x.cat < y.cat ? -1 : (x.cat > y.cat ? 1 : 0);
    });

    return {
      case: c,
      total_votes: tot,
      pct_a: pa,
      pct_b: pb,
      verdict: buildVerdict(c),
      category_stats: cats,
      comments: comments || [],
      source: source || state.source || 'local'
    };
  }

  // ── LOCAL mode (localStorage) ─────────────────────────────────────────────
  function writeLocalRaw(raw) {
    try { getLS().setItem(CONFIG.LOCAL_KEY, JSON.stringify(raw)); } catch (e) { /* quota / private mode */ }
  }

  function readLocalRaw() {
    var raw = null;
    try { raw = JSON.parse(getLS().getItem(CONFIG.LOCAL_KEY) || 'null'); } catch (e) { raw = null; }
    if (!raw || !Array.isArray(raw.cases) || !raw.cases.length) {
      raw = { cases: seedCases(), votes: [], comments: [] };
      writeLocalRaw(raw);
    }
    if (!Array.isArray(raw.votes)) raw.votes = [];
    if (!Array.isArray(raw.comments)) raw.comments = [];
    return raw;
  }

  function localLoadState() {
    var raw = readLocalRaw();
    var st = aggregate(raw, getUserId());
    st.source = 'local';
    return st;
  }

  function localVote(caseId, pick) {
    var raw = readLocalRaw();
    var exists = raw.cases.some(function (c) { return c.id === caseId; });
    if (!exists) throw new Error('not_found');
    var uid = getUserId();
    // (case_id, user_id) 1표 — 다시 누르면 선택 변경 (app.py INSERT OR REPLACE 와 동일)
    raw.votes = raw.votes.filter(function (v) { return !(v.case_id === caseId && v.user_id === uid); });
    raw.votes.push({ case_id: caseId, user_id: uid, pick: pick, created_at: nowSec() });
    writeLocalRaw(raw);
    return localLoadState();
  }

  function localSubmitCase(p) {
    var raw = readLocalRaw();
    var uid = getUserId();
    var ts = nowSec();
    var id = 'u_' + (ts * 1000);
    while (raw.cases.some(function (c) { return c.id === id; })) { ts += 1; id = 'u_' + (ts * 1000); }
    raw.cases.push({
      id: id, cat: p.cat, q: p.q, ctx: p.ctx || '', a: p.a, b: p.b,
      created_by: uid, created_at: ts, pinned: false
    });
    writeLocalRaw(raw);
    return { ok: true, id: id, state: localLoadState() };
  }

  function localAddComment(caseId, side, body) {
    var raw = readLocalRaw();
    var exists = raw.cases.some(function (c) { return c.id === caseId; });
    if (!exists) throw new Error('not_found');
    var uid = getUserId();
    var maxId = raw.comments.reduce(function (m, c) { return Math.max(m, Number(c.id) || 0); }, 0);
    raw.comments.push({
      id: maxId + 1, case_id: caseId, user_id: uid, side: side, body: body, created_at: nowSec()
    });
    writeLocalRaw(raw);
    var list = raw.comments
      .filter(function (m) { return m.case_id === caseId; })
      .sort(function (a, b) { return b.id - a.id; })
      .map(function (m) { return { id: m.id, side: m.side, body: m.body, mine: m.user_id === uid }; });
    return { ok: true, case_id: caseId, comments: list };
  }

  function localDetail(caseId) {
    var raw = readLocalRaw();
    var st = localLoadState();
    var uid = getUserId();
    var list = raw.comments
      .filter(function (m) { return m.case_id === caseId; })
      .sort(function (a, b) { return b.id - a.id; })
      .map(function (m) {
        return { id: m.id, side: m.side, body: m.body, mine: m.user_id === uid, created_at: m.created_at };
      });
    return buildDetail(st, list, caseId, 'local');
  }

  function localSetPinned(caseId, pinned) {
    var raw = readLocalRaw();
    raw.cases.forEach(function (c) { if (c.id === caseId) c.pinned = !!pinned; });
    writeLocalRaw(raw);
    return localLoadState();
  }

  // ── SUPABASE mode (PostgREST over fetch) ──────────────────────────────────
  function supabaseReady() {
    return !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
  }

  function restUrl(path) {
    return String(CONFIG.SUPABASE_URL).replace(/\/+$/, '') + '/rest/v1/' + path;
  }

  function restFetch(path, opts) {
    if (!supabaseReady()) return Promise.reject(new Error('supabase_not_configured'));
    if (typeof global.fetch !== 'function') return Promise.reject(new Error('fetch_unavailable'));
    opts = opts || {};
    var headers = {
      'apikey': CONFIG.SUPABASE_ANON_KEY,
      'Authorization': 'Bearer ' + CONFIG.SUPABASE_ANON_KEY,
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    };
    if (opts.headers) {
      Object.keys(opts.headers).forEach(function (k) { headers[k] = opts.headers[k]; });
    }
    var init = { method: opts.method || 'GET', headers: headers };
    if (opts.body !== undefined) init.body = JSON.stringify(opts.body);

    return global.fetch(restUrl(path), init).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) {
          var err = new Error('supabase_http_' + res.status);
          err.status = res.status;
          err.body = t;
          throw err;
        });
      }
      if (res.status === 204) return null;
      return res.text().then(function (t) { return t ? JSON.parse(t) : null; });
    });
  }

  function supabaseLoadRaw() {
    return Promise.all([
      restFetch(CONFIG.TABLES.cases + '?select=*'),
      restFetch(CONFIG.TABLES.votes + '?select=case_id,user_id,pick,created_at'),
      restFetch(CONFIG.TABLES.comments + '?select=id,case_id,user_id,side,body,created_at&order=id.desc&limit=500')
    ]).then(function (parts) {
      var cases = (parts[0] || []).map(function (r) {
        return {
          id: r.id, cat: r.cat, q: r.q, ctx: r.ctx || '', a: r.opt_a, b: r.opt_b,
          created_by: r.created_by, created_at: Number(r.created_at) || 0, pinned: !!r.pinned
        };
      });
      var votes = (parts[1] || []).map(function (r) {
        return { case_id: r.case_id, user_id: r.user_id, pick: r.pick, created_at: Number(r.created_at) || 0 };
      });
      var comments = (parts[2] || []).map(function (r) {
        return {
          id: r.id, case_id: r.case_id, user_id: r.user_id, side: r.side, body: r.body,
          created_at: Number(r.created_at) || 0
        };
      });
      return { cases: cases, votes: votes, comments: comments };
    });
  }

  function supabaseLoadState() {
    return supabaseLoadRaw().then(function (raw) {
      var st = aggregate(raw, getUserId());
      st.source = 'supabase';
      return st;
    });
  }

  function supabaseVote(caseId, pick) {
    var uid = getUserId();
    return restFetch(CONFIG.TABLES.votes + '?on_conflict=case_id,user_id', {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: { case_id: caseId, user_id: uid, pick: pick, created_at: nowSec() }
    }).then(function () { return supabaseLoadState(); });
  }

  function supabaseSubmitCase(p) {
    var uid = getUserId();
    var ts = nowSec();
    var id = 'u_' + (ts * 1000) + '_' + Math.random().toString(36).slice(2, 6);
    return restFetch(CONFIG.TABLES.cases, {
      method: 'POST',
      headers: { 'Prefer': 'return=minimal' },
      body: {
        id: id, cat: p.cat, q: p.q, ctx: p.ctx || '', opt_a: p.a, opt_b: p.b,
        created_by: uid, created_at: ts, pinned: false
      }
    }).then(function () { return supabaseLoadState(); })
      .then(function (st) { return { ok: true, id: id, state: st }; });
  }

  function supabaseAddComment(caseId, side, body) {
    var uid = getUserId();
    return restFetch(CONFIG.TABLES.comments, {
      method: 'POST',
      headers: { 'Prefer': 'return=minimal' },
      body: { case_id: caseId, user_id: uid, side: side, body: body, created_at: nowSec() }
    }).then(function () {
      return restFetch(
        CONFIG.TABLES.comments + '?select=id,side,body,user_id&case_id=eq.' +
        encodeURIComponent(caseId) + '&order=id.desc'
      );
    }).then(function (rows) {
      return {
        ok: true,
        case_id: caseId,
        comments: (rows || []).map(function (r) {
          return { id: r.id, side: r.side, body: r.body, mine: r.user_id === uid };
        })
      };
    });
  }

  function supabaseDetail(caseId) {
    var uid = getUserId();
    var stateP = supabaseLoadState();
    var commentsP = restFetch(
      CONFIG.TABLES.comments + '?select=id,side,body,user_id,created_at&case_id=eq.' +
      encodeURIComponent(caseId) + '&order=id.desc'
    );
    return Promise.all([stateP, commentsP]).then(function (arr) {
      var st = arr[0];
      var list = (arr[1] || []).map(function (r) {
        return { id: r.id, side: r.side, body: r.body, mine: r.user_id === uid, created_at: r.created_at };
      });
      return buildDetail(st, list, caseId, 'supabase');
    });
  }

  function supabaseSetPinned(caseId, pinned) {
    return restFetch(CONFIG.TABLES.cases + '?id=eq.' + encodeURIComponent(caseId), {
      method: 'PATCH',
      headers: { 'Prefer': 'return=minimal' },
      body: { pinned: !!pinned }
    }).then(function () { return supabaseLoadState(); });
  }

  // ── public API ────────────────────────────────────────────────────────────
  function normalizePayload(p) {
    p = p || {};
    return {
      cat: String(p.cat || '일상').trim().slice(0, 12) || '일상',
      q: String(p.q || '').trim().slice(0, 80),
      ctx: String(p.ctx || '').trim().slice(0, 140),
      a: String(p.a || '').trim().slice(0, 50),
      b: String(p.b || '').trim().slice(0, 50)
    };
  }

  var DataAdapter = {
    CONFIG: CONFIG,
    SEED_CASES: SEED_CASES,
    SEED_BASE_TS: SEED_BASE_TS,

    getMode: function () { return CONFIG.API_MODE === 'supabase' ? 'supabase' : 'local'; },
    getUserId: getUserId,
    isSupabaseConfigured: supabaseReady,

    init: function () {
      if (this.getMode() === 'local') {
        readLocalRaw();          // 첫 실행 시 시드 12건 생성
      }
      return Promise.resolve(this.getMode());
    },

    loadState: function () {
      var mode = this.getMode();
      return Promise.resolve().then(function () {
        return mode === 'supabase' ? supabaseLoadState() : localLoadState();
      });
    },

    vote: function (caseId, pick) {
      var mode = this.getMode();
      var cid = String(caseId || '').trim();
      var pk = String(pick || '').trim().toUpperCase();
      if (!cid || (pk !== 'A' && pk !== 'B')) return Promise.reject(new Error('invalid_input'));
      return Promise.resolve().then(function () {
        return mode === 'supabase' ? supabaseVote(cid, pk) : localVote(cid, pk);
      });
    },

    submitCase: function (payload) {
      var mode = this.getMode();
      var p = normalizePayload(payload);
      if (!p.q || !p.a || !p.b) return Promise.reject(new Error('missing_fields'));
      return Promise.resolve().then(function () {
        return mode === 'supabase' ? supabaseSubmitCase(p) : localSubmitCase(p);
      });
    },

    addComment: function (caseId, side, body) {
      var mode = this.getMode();
      var cid = String(caseId || '').trim();
      var sd = String(side || 'A').trim().toUpperCase();
      var text = String(body || '').trim().slice(0, 120);
      if (!cid || (sd !== 'A' && sd !== 'B') || !text) return Promise.reject(new Error('invalid_input'));
      return Promise.resolve().then(function () {
        return mode === 'supabase' ? supabaseAddComment(cid, sd, text) : localAddComment(cid, sd, text);
      });
    },

    getDetailedResult: function (caseId) {
      var mode = this.getMode();
      var cid = String(caseId || '').trim();
      return Promise.resolve().then(function () {
        return mode === 'supabase' ? supabaseDetail(cid) : localDetail(cid);
      });
    },

    setPinned: function (caseId, pinned) {
      var mode = this.getMode();
      var cid = String(caseId || '').trim();
      return Promise.resolve().then(function () {
        return mode === 'supabase' ? supabaseSetPinned(cid, pinned) : localSetPinned(cid, pinned);
      });
    },

    // 테스트/초기화용
    _resetLocal: function () {
      try {
        getLS().removeItem(CONFIG.LOCAL_KEY);
        getLS().removeItem(CONFIG.UID_KEY);
      } catch (e) {}
    }
  };

  global.CONFIG = CONFIG;
  global.DataAdapter = DataAdapter;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
