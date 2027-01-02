/*!
 * 1-Sec Judge (1초 판결) v2.0 — UI controller
 *
 *  ▸ 다크 법정(Dark Courtroom) UI · A(버밀리온 레드) vs B(일렉트릭 틸) 스플릿 카드 · 결과 게이지 · VERDICT! 도장
 *  ▸ 글로벌 4개 언어(KO / EN / JA / ES) 100% 전환 · navigator.language 자동 감지(ko→KO, ja→JA, es→ES, 그 외 전부 EN)
 *  ▸ 판결하기 탭(Voter): 광고 코드/모달이 전혀 없다. 누르면 바로 다음 사건.
 *  ▸ 사연 올리기 탭: 내 고민 접수.
 *  ▸ 내 고민 탭(Poster): 상세 결과(전체 결과·유형별 통계·댓글 전체)는
 *      - 보상형 광고 1회 시청(RewardAd.showRewarded) → 잠금 해제 (이번 실행 동안 유지), 또는
 *      - 🎟 무료 열람권 1장 사용(남의 고민 10건 판결 시 1일 최대 1장 자동 적립), 또는
 *      - 인앱결제 슬롯 '광고 없이 바로 보기 · 상단 고정 (1,100원)' 패스 → 즉시 열람
 *  ▸ 9계급 판사 · 3심제(1심 → 항소심 → 대법원) · 내 판사 성향 · 오늘의 대법원 빅매치 · ?case= 공유 딥링크
 *  ▸ 새 사건 알림(🔔): Notification 권한 요청 → 상태 저장 → 새 사건 등록/수신 시 Service Worker 알림(클릭 시 ?case= 딥링크)
 */
(function (global) {
  'use strict';

  var DA = global.DataAdapter;
  var RewardAd = global.RewardAd;
  var AdsConfig = global.AdsConfig || (RewardAd && RewardAd.config) || { iap: { productId: 'onesec_judge_noads_1100', priceLabel: '1,100원' } };

  var UNLOCK_KEY = 'osj_unlocked_session_v1';
  var LANG_KEY = 'osj_lang_v1';
  var DAILY_KEY = 'osj_daily_v1';
  var TICKET_KEY = 'osj_tickets_v1';
  var THEME_KEY = 'osj_theme_v1';
  var NOTIFY_KEY = 'osj_notify_v1';
  var DAILY_CAP = 50;              // 1일 인정 판결 상한 (광클/꼼수 방지)
  var TICKET_EVERY = 10;           // 남의 고민 10건 판결 → 무료 열람권 1장 (1일 최대 1장)
  var MIN_VIEW_MS = 800;           // 0.8초 미만 초고속 연타는 인정 카운트 제외
  var PERSONA_PREVIEW_MIN = 5;     // 로컬 데모 미리보기 해금
  var PERSONA_FORMAL_MIN = 20;     // 정식 성향 카드 기준
  var BIG_MATCH_HOUR_KST = 21;     // 매일 밤 9시 (KST)
  var SHARE_APP_URL = 'https://junamlee50-cmyk.github.io/one-sec-judge-app/app/';  // 공유용 LIVE 웹앱 주소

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
    source: 'local',
    lang: 'ko',
    theme: 'dark',
    notify: 'off',
    knownCases: {},
    casesLoadedOnce: false,
    daily: null,
    bigMatchId: null,
    shownAt: Date.now(),
    uncounted: {},
    ticketToast: null,
    lastShareText: '',
    lastShareUrl: '',
    deepLinkCaseId: null,
    lastJudgment: null,
    judgmentCaseId: null,
    lastDetail: null,
    appealId: null,
    appealNoteDraft: ''
  };

  // ── i18n (KO / EN / JA / ES — 4개 언어 100% 커버리지) ───────────────────────
  var LANGS = [
    { code: "ko", label: "한국어", short: "KO" },
    { code: "en", label: "English", short: "EN" },
    { code: "ja", label: "日本語", short: "JA" },
    { code: "es", label: "Español", short: "ES" }
  ];

  var I18N = {
    "ko": {
      "appTitle": "1초 판결",
      "statVotes": "내 판결",
      "statMatch": "다수 일치",
      "statStreak": "연속 적중",
      "statVoters": "참여자",
      "tabJudge": "⚖️ 판결하기",
      "tabSubmit": "✍️ 사연 올리기",
      "tabMine": "📋 내 고민",
      "btnShare": "공유 문구",
      "btnNext": "다음 사건 →",
      "formTitle": "내 고민·논쟁 올리기",
      "formLead": "올린 사연은 사람들의 1초 판결을 받아요. 올린 사람만 보는 상세 결과(전체 결과·유형별 통계·댓글 전체)는 보상형 광고 1회로 열려요.",
      "btnAddCase": "사건 접수하고 결과 보기",
      "mineTitle": "내 고민",
      "mineLead": "전체 결과 · 유형별 통계 · 댓글 전체는 보상형 광고 1회 시청 후 열려요. 판결 화면에는 광고가 없어요.",
      "judgmentTitle": "📜 판결문 발급",
      "hintLocal": "판결 화면 광고 0개 · 로컬 저장 모드(이 기기에만 저장)",
      "hintLive": "실시간 DB 연결됨 · 판결 화면 광고 0개 · 친구를 초대해 함께 투표하세요",
      "bigMatchTag": "🔥 오늘의 대법원 빅매치",
      "court1": "1심 지방법원",
      "court2": "2심 항소심",
      "court3": "3심 대법원",
      "badgeAppeal": "⚖️ 항소심 진행 중",
      "badgeFinal": "🏛️ 최종 확정",
      "badgeReverse2": "⚖️ 항소심 역전!",
      "badgeReverse3": "💥 파기환송 대역전!",
      "badgeAffirm": "⚖️ 기각 · 원심 확정",
      "btnAppeal": "⚖️ 항소하기 · 2심 고등법원",
      "btnSupreme": "🏛️ 상고하기 · 3심 대법원",
      "btnNoMoreAppeal": "최종 확정 · 항소 불가",
      "appealNoteLabel": "추가 변론",
      "appealPrompt2": "억울한 점 한 줄 추가 변론을 적어 주세요.",
      "appealPrompt3": "최후 추가 변론 한 줄을 적어 주세요.",
      "appealFeeTitle2": "2심 항소 인지대",
      "appealFeeDesc2": "보상형 광고 2회 또는 항소 인지대 500원 · 테스트 모드에서는 무료 체험으로 진행돼요. (모의 배심원 50명 추가 소환)",
      "appealFeeTitle3": "3심 상고 인지대",
      "appealFeeDesc3": "대법원 상고 인지대 1,100원 또는 친구 3명 초대 / 보상형 광고 3회 · 테스트 모드에서는 무료 체험으로 진행돼요. (모의 대법원 배심원 100명+ 추가 소환)",
      "appealNext": "인지대 안내 보기",
      "appealFree2": "무료 체험으로 항소 진행",
      "appealFree3": "무료 체험으로 상고 진행",
      "appealEmpty": "추가 변론을 한 줄 입력해 주세요.",
      "appealDone2": "항소 접수 완료! 2심 고등법원에서 재심합니다.",
      "appealDone3": "상고 접수 완료! 대법원이 최종 선고합니다.",
      "rulingAffirmed": "기각 · 원심 확정",
      "rulingReversed": "파기환송 · 대역전!",
      "resultAgree": "다수결 일치!",
      "resultDissent": "소신 판결!",
      "resultFirst": "첫 판결 등록 완료!",
      "jdAffirmed": "기각(원심 확정)",
      "jdOverturned": "파기환송",
      "jdHeader": "대한민국 대법원 판결문",
      "jdBrand": "1초 판결 · 판결문",
      "jdCaseNo": "사건번호",
      "jdRuling": "주문",
      "jdOpinion": "이유",
      "jdJury": "배심원 {n}명",
      "jdSeal": "직인",
      "jdSummary": "한 줄 총평",
      "jdHeadlineWin": "{w}안 {p}% 우세",
      "jdOrderWin": "{w} 승소 ({p}%)",
      "jdOrderTie": "동률 (A {pa}% : B {pb}%)",
      "jdOrderNone": "표 없음 · 판결 대기",
      "jdCommentWinner": "총 {n}표 중 {w}안이 다수의 선택을 받았습니다",
      "jdCommentTie": "총 {n}표가 정확히 반으로 갈렸습니다",
      "jdCommentNone": "첫 번째 1표를 기다리고 있습니다",
      "jdFooter": "— 1초 판결 앱에서 1초 만에 판결받기",
      "jdStatementName": "사건명",
      "rank1": "시민 배심원",
      "rank2": "재판연구원",
      "rank3": "단독판사",
      "rank4": "배석판사",
      "rank5": "부장판사",
      "rank6": "지방법원장",
      "rank7": "고등법원장",
      "rank8": "대법관",
      "rank9": "대법원장",
      "nextPrefix": "다음",
      "needVotes": "판결 {n}건",
      "needPct": "일치율 {p}%p",
      "needDays": "활동 {d}일",
      "dailyCapTpl": "오늘 인정 판결 {c}/{cap}",
      "ticketTpl": "🎟 무료 열람권 {n}장",
      "topRank": "최고 계급 달성!",
      "topPctTpl": "상위 {p}% · ",
      "themeToggle": "라이트/다크 전환",
      "notifyAriaOn": "새 사건 알림 켜짐 — 누르면 끄기",
      "notifyAriaOff": "새 사건 알림 꺼짐 — 누르면 켜기",
      "notifyAriaDenied": "알림이 차단됨 — 브라우저 설정에서 허용 필요",
      "notifyAriaUnsupported": "알림 미지원 기기",
      "notifyTestShort": "테스트 알림",
      "notifyCaseTitle": "⚖️ 새 사건 도착! 1초 판결하러 오세요",
      "notifyBodyTpl": "{q}",
      "toastNotifyOn": "🔔 새 사건 알림을 켰어요. 새 사건이 올라오면 알려드릴게요.",
      "toastNotifyOff": "🔕 새 사건 알림을 껐어요.",
      "toastNotifyDenied": "브라우저 설정에서 알림이 차단되어 있어요. 주소창 옆 자물쇠에서 알림을 허용해 주세요.",
      "toastNotifyUnsupported": "이 기기·브라우저는 알림을 지원하지 않아요.",
      "toastNotifyTest": "🔔 테스트 알림을 보냈어요!",
      "toastNotifyNeedOn": "새 사건 알림이 꺼져 있어요. 🔔 알림을 먼저 켜 주세요.",
      "rankLvTpl": "Lv.{n}",
      "bigMatchDayToday": "오늘",
      "bigMatchDayTomorrow": "내일",
      "bigMatchTimerTpl": "⏳ {day} 21:00 {t}",
      "toastBigMatchJump": "⚖️ 오늘의 대법원 빅매치로 이동!",
      "ctxFallback": "1초 만에 직감으로 골라 주세요.",
      "closeBadge": "🔥 초접전! 박빙",
      "stampText": "판결 완료!",
      "verdictFirstTpl": "첫 판결 등록 완료! ({p}안 선택)",
      "verdictAgreeTpl": "다수결 일치! ({w}안 {pc}%)",
      "verdictDissentTpl": "소신 판결! (다수는 {w}안 {pc}%)",
      "verdictDescTpl": "현재 누적 투표 {tot}표 (A {va}표 · B {vb}표) · 다시 누르면 선택을 바꿀 수 있어요.",
      "verdictLocalSuffix": " · 로컬 기기 집계",
      "toastReversal": "⚡ 당신의 1표로 판세가 뒤집혔습니다!",
      "toastTooFast": "너무 빨라요! 0.8초 이상 보고 눌러야 승급에 인정돼요.",
      "toastCapped": "오늘 인정 판결 50건을 모두 채웠어요. 판결은 기록되고 승급 인정은 내일 이어져요.",
      "ticketToast": "🎉 오늘의 판결 10건 달성! 내 고민 결과 무료 열람권 1장이 지급됐어요.",
      "toastVoteFail": "잠시 연결이 불안정해요. 다시 눌러 주세요.",
      "toastConn": "잠시 연결이 불안정해요.",
      "shareCaseTpl": "[1초 판결] {q}\nA: {a}\nB: {b}\n👉 내 판결: {pick} · {p}%\n당신이라면?",
      "shareLongPress": "(길게 눌러 복사하세요)",
      "shareCopiedToast": "📋 공유 링크까지 복사했어요!",
      "shareBlockedToast": "복사가 막히면 문구를 길게 눌러 복사하세요.",
      "shareReadyToast": "공유 문구가 준비됐어요 — 길게 눌러 복사하세요.",
      "shareJudgmentTitle": "1초 판결 — 판결문",
      "shareJudgmentDoneToast": "📣 판결문을 공유했어요!",
      "shareJudgmentCopyHint": "복사가 막히면 위 판결문 상자를 길게 눌러 복사하세요.",
      "shareMineTpl": "[1초 판결] {q}\nA: {a}\nB: {b}\n지금 {tot}명 참여! 10명이 판결해 주면 결과가 공개돼요. 당신의 1초 판결을 기다립니다!",
      "shareMineToast": "공유 문구가 준비됐어요 — 친구에게 공유해 보세요.",
      "deepLinkToast": "📩 친구가 공유한 사건이에요! 당신의 1초 판결을 기다립니다.",
      "commentPh": "한 줄 변론 (선택한 편으로)",
      "btnComment": "등록",
      "appealNotePh": "예: 그날 제가 먼저 계산했어요",
      "commentEmpty": "첫 한 줄 변론을 남겨 보세요!",
      "commentMoreTpl": "외 {n}개 변론",
      "commentMineTag": "(나)",
      "commentNone": "아직 한 줄 변론이 없어요.",
      "commentFailToast": "변론 등록에 실패했어요.",
      "btnClose": "닫기",
      "judgmentSvgSave": "🖼 SVG 카드 저장",
      "judgmentCopyBtn": "📋 텍스트 복사",
      "judgmentShareBtn": "📣 판결문 공유",
      "judgmentCopyToast": "📋 판결문 텍스트를 복사했어요!",
      "copyFallbackToast": "복사가 막히면 아래 텍스트 상자를 길게 눌러 복사하세요.",
      "personaCardTitle": "내 판사 성향 카드",
      "personaLockedSubTpl": "판결 {a}건부터 미리보기 해금 · 정식 기준 {b}건",
      "personaNowTpl": " (현재 {n}건)",
      "btnPersonaSee": "보기",
      "btnPersonaLockedTpl": "🔒 {n} / {a}건",
      "btnPersonaOpen": "🎭 성향 카드 보기",
      "personaPreview": "미리보기",
      "personaFormal": "정식 결과",
      "personaSubTpl": "{kind} · 판결 {n}건 분석 (정식 기준 {m}건)",
      "personaLockedTitle": "🔒 아직 잠겨 있어요",
      "personaLockedDescTpl": "판결 {a}건 이상 모으면 미리보기가 열려요.<br>현재 {n}건 · 정식 성향 카드는 {b}건부터!",
      "personaBadgePreviewTpl": "미리보기 · 정식 기준 {b}건",
      "personaStatsTpl": "판결 {n}건 · 다수 일치 {m}% · A 선택 {a}%",
      "personaShareBtn": "공유 문구 복사",
      "personaShareTpl": "[1초 판결] 내 판사 성향은 {emoji} {name}!\n{desc}\n{tag} · 판결 {total}건 · 다수 일치 {match}%\n너도 1초 만에 판사 성향 테스트 해보기!",
      "personaShareTitle": "1초 판결 · 내 판사 성향",
      "personaShareHintToast": "복사가 막히면 위 문구를 길게 눌러 복사하세요.",
      "personaNameIce": "냉혹한 원칙주의 판사",
      "personaDescIce": "다수의 원칙과 기준을 냉정하게 따릅니다. 감정보다 팩트가 먼저!",
      "personaTagIce": "#원칙주의 #팩트중시",
      "personaNameWarm": "따뜻한 인정 판사",
      "personaDescWarm": "사정을 헤아려 소수 편에도 자주 서는 따뜻한 감수성의 소유자!",
      "personaTagWarm": "#인정많은 #감성판사",
      "personaNameBalance": "황금 밸런스 대법관",
      "personaDescBalance": "A와 B를 고르게 오가며 다수 의견과도 균형을 잡습니다.",
      "personaTagBalance": "#밸런스 #팔색조",
      "personaNameFire": "사이다 직진 판사",
      "personaDescFire": "생각보다 손이 먼저! A를 향해 사이다처럼 직진합니다.",
      "personaTagFire": "#사이다 #직진",
      "formCatLabel": "분류",
      "catLove": "연인",
      "catWork": "직장",
      "catFriends": "친구",
      "catFamily": "가족",
      "catMoney": "소비",
      "catDaily": "일상",
      "formQLabel": "한 줄 상황",
      "formQPh": "예: 더치페이할 때 쿠폰 쓴 사람 몫은?",
      "formCtxLabel": "설명 (선택)",
      "formCtxPh": "짧게 맥락을 적어 주세요",
      "formALabel": "선택지 A",
      "formAPh": "예: 할인 전 금액으로 나누기",
      "formBLabel": "선택지 B",
      "formBPh": "예: 할인된 실제 결제액으로 나누기",
      "formMsgEmpty": "상황, 선택지 A, 선택지 B를 모두 입력해 주세요.",
      "formMsgSubmitting": "접수 중…",
      "formMsgFail": "접수에 실패했어요. 다시 눌러 주세요.",
      "formMsgConn": "잠시 연결이 불안정해요. 다시 눌러 주세요.",
      "formMsgOk": "접수 완료! 내 고민에서 상세 결과를 확인하세요.",
      "toastSubmitted": "사건이 접수됐어요. 내 고민에 올라갔어요!",
      "noAdsPassBtn": "광고 없이 바로 보기 · 상단 고정",
      "priceLabel": "1,100원",
      "pinBadge": "📌 상단 고정",
      "revealPendingTpl": "재판 진행 중 ({n} / 10명 참여)",
      "revealFirst": "1차 결과 공개 가능",
      "revealFinal": "🏆 최종 확정 판결",
      "revealParticipantsTpl": "{n}명 참여",
      "btnShareMine": "📣 친구에게 공유해 판결 받기",
      "btnOpenLocked": "🔒 상세 결과 보기",
      "btnOpenLockedSub": "보상형 광고 1회",
      "btnOpenUnlocked": "상세 결과 보기 · 열림",
      "emptyMineTitle": "아직 올린 고민이 없어요",
      "emptyMineDesc": "내 고민을 올리면 사람들의 1초 판결을 받아요.<br>전체 결과·유형별 통계·댓글 전체는 보상형 광고 1회로 열려요.",
      "btnFirstCase": "첫 고민 올리기",
      "gateBadge": "🔒 상세 결과 잠김",
      "gateTitle": "전체 결과 · 유형별 통계 · 댓글 전체",
      "gateDesc": "보상형 광고 1회를 끝까지 보면 이 사건의 상세 결과가 열립니다. <b>판결 화면에는 광고가 없어요.</b>",
      "gateStagePendingSuffix": " · 10명이 모이면 1차 결과가 열려요",
      "gateStageFirstSuffix": " · 보상형 광고 1회 또는 무료 열람권으로 공개",
      "gateStageFinalSuffix": " · 최종 확정 판결!",
      "gateWatchBtn": "광고 보고 상세 결과 열기",
      "gateWatchSubTestTpl": "테스트 모드 · {s}초 시뮬레이션 광고",
      "gateWatchSubAdmob": "Google AdMob 보상형 광고 1회",
      "gateTicketBtnTpl": "🎟 무료 열람권 사용해서 바로 보기 (보유 {n}장)",
      "iapBtnTpl": "광고 없이 바로 보기 · 상단 고정 · {price}",
      "gateLaterBtn": "나중에",
      "toastAdFail": "광고를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
      "toastAdNotFinished": "광고를 끝까지 보지 않아 잠금이 풀리지 않았어요.",
      "toastNoTicket": "무료 열람권이 없어요. 판결 10건마다 1장씩 적립돼요.",
      "toastTicketUsed": "🎟 무료 열람권 1장 사용! 상세 결과를 열었어요.",
      "toastCaseNotFound": "사건을 찾을 수 없어요.",
      "toastDetailFail": "상세 결과를 불러오지 못했어요.",
      "adSim": "테스트 광고 시뮬레이션 · 실제 광고 아님",
      "adCopySub": "광고를 보고 있어요…",
      "iapBadge": "인앱결제 슬롯 · 선택",
      "iapDescHtml": "가격: <b>{price}</b> (일회성)<br>혜택: 보상형 광고 없이 모든 내 고민의 상세 결과 열람 + 내 고민 목록 상단 고정",
      "iapNoteActive": "광고 없는 패스가 이미 적용되어 있어요.",
      "iapNoteTestHtml": "테스트/로컬 모드에서는 실제 결제가 진행되지 않아요. 스토어 빌드에서 <b>Google Play Billing · App Store StoreKit</b> 상품 <code>{pid}</code> ({price})과 연결되는 슬롯입니다.",
      "detailBack": "← 내 고민으로",
      "srcLive": "실시간 DB 집계",
      "srcLocal": "로컬 모드 · 이 기기 집계",
      "openNoteAd": "보상형 광고 1회 시청으로 열림 · 이번 실행 동안 유지",
      "openNotePass": "광고 없는 패스 적용 중",
      "detailNational": "전체 결과",
      "detailTotalTpl": "총 {n}표",
      "detailCatStats": "유형별 통계",
      "detailCatStatsSubTpl": "전체 {n}건 · {m}개 유형",
      "detailThCat": "유형",
      "detailThCases": "사건",
      "detailThVotes": "표",
      "detailThLead": "우세",
      "detailMyCase": "내 사건",
      "detailCommentsAll": "댓글 전체",
      "detailCommentsCountTpl": "{n}개",
      "detailVotesTpl": "{n}표",
      "compareHeadTpl": "🌍 {region} vs {global}",
      "compareNoteTpl": "A안 기준 · {region} {own}% vs {global} {gl}%{seed}",
      "compareSeedSuffix": " (시드 글로벌 샘플)",
      "regionName": "한국",
      "globalName": "글로벌"
    },
    "en": {
      "appTitle": "1-Sec Judge",
      "statVotes": "My Verdicts",
      "statMatch": "Majority Match",
      "statStreak": "Streak",
      "statVoters": "Voters",
      "tabJudge": "⚖️ Judge",
      "tabSubmit": "✍️ Submit Case",
      "tabMine": "📋 My Cases",
      "btnShare": "Share",
      "btnNext": "Next Case →",
      "formTitle": "Submit Your Dilemma",
      "formLead": "Your case gets 1-second verdicts from everyone. Detailed results (global results, category stats, all comments) open after 1 rewarded ad.",
      "btnAddCase": "File the Case & View Result",
      "mineTitle": "My Cases",
      "mineLead": "Global results · category stats · all comments open after 1 rewarded ad. The voting screen has zero ads.",
      "judgmentTitle": "📜 Issue Judgment",
      "hintLocal": "0 ads on the voting screen · Local mode (saved on this device)",
      "hintLive": "Live DB connected · 0 ads on the voting screen · Invite friends to vote",
      "bigMatchTag": "🔥 Today's Supreme Court Big Match",
      "court1": "1st · District Court",
      "court2": "2nd · Court of Appeals",
      "court3": "3rd · Supreme Court",
      "badgeAppeal": "⚖️ Appeal in Progress",
      "badgeFinal": "🏛️ Final Ruling",
      "badgeReverse2": "⚖️ OVERTURNED ON APPEAL!",
      "badgeReverse3": "💥 OVERTURNED BY SUPREME COURT!",
      "badgeAffirm": "⚖️ AFFIRMED · FINAL",
      "btnAppeal": "⚖️ Appeal · High Court (2nd)",
      "btnSupreme": "🏛️ Supreme Appeal · Supreme Court",
      "btnNoMoreAppeal": "Final · No Further Appeal",
      "appealNoteLabel": "Appeal Brief",
      "appealPrompt2": "Add a one-line brief: why is this unfair?",
      "appealPrompt3": "Add your final one-line brief to the Supreme Court.",
      "appealFeeTitle2": "2nd-Instance Filing Fee",
      "appealFeeDesc2": "2 rewarded ads or a 500 KRW fee · In test mode it goes ahead as a free trial. (50 simulated jurors are summoned)",
      "appealFeeTitle3": "Supreme Court Filing Fee",
      "appealFeeDesc3": "1,100 KRW fee, invite 3 friends, or 3 rewarded ads · In test mode it goes ahead as a free trial. (100+ simulated Supreme Court jurors are summoned)",
      "appealNext": "Next: Fee Info",
      "appealFree2": "Proceed Free Trial Appeal",
      "appealFree3": "Proceed Free Trial Supreme Appeal",
      "appealEmpty": "Please enter a one-line brief.",
      "appealDone2": "Appeal filed! The High Court retries the case.",
      "appealDone3": "Supreme appeal filed! The Supreme Court rules finally.",
      "rulingAffirmed": "AFFIRMED · Original Ruling Stands",
      "rulingReversed": "OVERTURNED · Remanded for Retrial!",
      "resultAgree": "Majority Match!",
      "resultDissent": "Independent Call!",
      "resultFirst": "First Verdict Recorded!",
      "jdAffirmed": "AFFIRMED",
      "jdOverturned": "OVERTURNED",
      "jdHeader": "SUPREME COURT VERDICT",
      "jdBrand": "1-SEC JUDGE · JUDGMENT",
      "jdCaseNo": "CASE NO.",
      "jdRuling": "RULING",
      "jdOpinion": "OPINION",
      "jdJury": "JURY OF {n}",
      "jdSeal": "JURY SEAL",
      "jdSummary": "ONE-LINE SUMMARY",
      "jdHeadlineWin": "{w} leads with {p}%",
      "jdOrderWin": "{w} WINS ({p}%)",
      "jdOrderTie": "TIE (A {pa}% : B {pb}%)",
      "jdOrderNone": "NO VOTES · PENDING",
      "jdCommentWinner": "Out of {n} votes, option {w} received the majority.",
      "jdCommentTie": "All {n} votes split exactly in half.",
      "jdCommentNone": "Waiting for the very first vote.",
      "jdFooter": "— Get a verdict in 1 second on 1-Sec Judge",
      "jdStatementName": "CASE TITLE",
      "rank1": "Citizen Juror",
      "rank2": "Judicial Researcher",
      "rank3": "Trial Judge",
      "rank4": "Associate Judge",
      "rank5": "Chief Judge",
      "rank6": "District Court Chief",
      "rank7": "High Court Chief",
      "rank8": "Supreme Court Justice",
      "rank9": "Chief Justice",
      "nextPrefix": "Next",
      "needVotes": "{n} verdicts",
      "needPct": "{p}%p match",
      "needDays": "{d} active days",
      "dailyCapTpl": "Today's counted verdicts {c}/{cap}",
      "ticketTpl": "🎟 Free passes {n}",
      "topRank": "Highest rank reached!",
      "topPctTpl": "Top {p}% · ",
      "themeToggle": "Light / Dark",
      "notifyAriaOn": "New case alerts on — tap to turn off",
      "notifyAriaOff": "New case alerts off — tap to turn on",
      "notifyAriaDenied": "Alerts blocked — allow them in browser settings",
      "notifyAriaUnsupported": "Alerts not supported on this device",
      "notifyTestShort": "Test alert",
      "notifyCaseTitle": "⚖️ New case posted! Cast your 1-sec verdict",
      "notifyBodyTpl": "{q}",
      "toastNotifyOn": "🔔 New case alerts are on. We'll ping you when a case is posted.",
      "toastNotifyOff": "🔕 New case alerts turned off.",
      "toastNotifyDenied": "Notifications are blocked in your browser settings. Allow them from the lock icon next to the address bar.",
      "toastNotifyUnsupported": "This device or browser does not support notifications.",
      "toastNotifyTest": "🔔 Test alert sent!",
      "toastNotifyNeedOn": "New case alerts are off. Turn on 🔔 alerts first.",
      "rankLvTpl": "Lv.{n}",
      "bigMatchDayToday": "Today",
      "bigMatchDayTomorrow": "Tomorrow",
      "bigMatchTimerTpl": "⏳ {day} 21:00 {t}",
      "toastBigMatchJump": "⚖️ Jumped to today's Supreme Court Big Match!",
      "ctxFallback": "Go with your gut — you have 1 second.",
      "closeBadge": "🔥 Too close to call!",
      "stampText": "VERDICT!",
      "verdictFirstTpl": "First verdict recorded! ({p} chosen)",
      "verdictAgreeTpl": "Majority match! (Option {w} {pc}%)",
      "verdictDissentTpl": "Independent call! (Majority chose {w} {pc}%)",
      "verdictDescTpl": "Votes so far: {tot} (A {va} · B {vb}) · Tap again to change your pick.",
      "verdictLocalSuffix": " · counted on this device",
      "toastReversal": "⚡ Your single vote flipped the race!",
      "toastTooFast": "Too fast! Look for at least 0.8s before tapping to count toward your rank.",
      "toastCapped": "You've hit today's 50 counted verdicts. Votes are still saved; rank progress resumes tomorrow.",
      "ticketToast": "🎉 10 verdicts today! You earned 1 free pass to unlock your case results.",
      "toastVoteFail": "Connection hiccup. Please tap again.",
      "toastConn": "The connection is unstable.",
      "shareCaseTpl": "[1-Sec Judge] {q}\nA: {a}\nB: {b}\n👉 My verdict: {pick} · {p}%\nWhat would you pick?",
      "shareLongPress": "(long-press to copy)",
      "shareCopiedToast": "📋 Copied with the share link!",
      "shareBlockedToast": "If copying is blocked, long-press the text to copy.",
      "shareReadyToast": "Share text is ready — long-press to copy.",
      "shareJudgmentTitle": "1-Sec Judge — Judgment",
      "shareJudgmentDoneToast": "📣 Judgment shared!",
      "shareJudgmentCopyHint": "If copying fails, long-press the judgment box above.",
      "shareMineTpl": "[1-Sec Judge] {q}\nA: {a}\nB: {b}\n{tot} people have voted! The result opens at 10 votes. Waiting for your 1-second verdict!",
      "shareMineToast": "Share text is ready — send it to a friend.",
      "deepLinkToast": "📩 A case shared by a friend! It's waiting for your 1-sec verdict.",
      "commentPh": "One-line argument (your side)",
      "btnComment": "Post",
      "appealNotePh": "e.g. I paid first that day",
      "commentEmpty": "Be the first to leave a one-line argument!",
      "commentMoreTpl": "+{n} more arguments",
      "commentMineTag": "(you)",
      "commentNone": "No one-line arguments yet.",
      "commentFailToast": "Couldn't post your argument.",
      "btnClose": "Close",
      "judgmentSvgSave": "🖼 Save SVG card",
      "judgmentCopyBtn": "📋 Copy text",
      "judgmentShareBtn": "📣 Share judgment",
      "judgmentCopyToast": "📋 Judgment text copied!",
      "copyFallbackToast": "If copying fails, long-press the text box below.",
      "personaCardTitle": "My Judge Persona",
      "personaLockedSubTpl": "Preview unlocks at {a} verdicts · full card at {b}",
      "personaNowTpl": " (now {n})",
      "btnPersonaSee": "View",
      "btnPersonaLockedTpl": "🔒 {n} / {a}",
      "btnPersonaOpen": "🎭 View persona card",
      "personaPreview": "Preview",
      "personaFormal": "Full result",
      "personaSubTpl": "{kind} · based on {n} verdicts (full at {m})",
      "personaLockedTitle": "🔒 Still locked",
      "personaLockedDescTpl": "Collect {a} verdicts to unlock the preview.<br>You have {n} · the full persona card starts at {b}!",
      "personaBadgePreviewTpl": "Preview · full at {b}",
      "personaStatsTpl": "{n} verdicts · {m}% majority match · {a}% chose A",
      "personaShareBtn": "Copy share text",
      "personaShareTpl": "[1-Sec Judge] My judge persona is {emoji} {name}!\n{desc}\n{tag} · {total} verdicts · {match}% majority match\nTest your judge persona in 1 second!",
      "personaShareTitle": "1-Sec Judge · My Judge Persona",
      "personaShareHintToast": "If copying fails, long-press the text above.",
      "personaNameIce": "The Ruthless Rulebook Judge",
      "personaDescIce": "Calmly follows the majority's principles and standards. Facts before feelings!",
      "personaTagIce": "#ByTheBook #FactsFirst",
      "personaNameWarm": "The Warm-Hearted Judge",
      "personaDescWarm": "Weighs the circumstances and often sides with the underdog — a warm heart!",
      "personaTagWarm": "#Compassionate #HeartOverHead",
      "personaNameBalance": "The Golden Balance Justice",
      "personaDescBalance": "Moves evenly between A and B, keeping balance with the majority too.",
      "personaTagBalance": "#Balanced #AllRounder",
      "personaNameFire": "The Straight-Shooter Judge",
      "personaDescFire": "Acts before overthinking! Shoots straight for A.",
      "personaTagFire": "#StraightShooter #Bold",
      "formCatLabel": "Category",
      "catLove": "Love",
      "catWork": "Work",
      "catFriends": "Friends",
      "catFamily": "Family",
      "catMoney": "Money",
      "catDaily": "Daily",
      "formQLabel": "One-line situation",
      "formQPh": "e.g. When splitting the bill, who keeps the coupon discount?",
      "formCtxLabel": "Details (optional)",
      "formCtxPh": "Add a short context",
      "formALabel": "Option A",
      "formAPh": "e.g. Split the pre-discount amount",
      "formBLabel": "Option B",
      "formBPh": "e.g. Split what was actually paid",
      "formMsgEmpty": "Please fill in the situation, option A and option B.",
      "formMsgSubmitting": "Submitting…",
      "formMsgFail": "Submission failed. Please try again.",
      "formMsgConn": "Connection hiccup. Please try again.",
      "formMsgOk": "Submitted! Check the detailed result in My Cases.",
      "toastSubmitted": "Case filed! It's now in My Cases.",
      "noAdsPassBtn": "View without ads · Pin to top",
      "priceLabel": "₩1,100",
      "pinBadge": "📌 Pinned",
      "revealPendingTpl": "In session ({n} / 10 votes)",
      "revealFirst": "First results unlocked",
      "revealFinal": "🏆 Final verdict",
      "revealParticipantsTpl": "{n} voters",
      "btnShareMine": "📣 Share with friends to get verdicts",
      "btnOpenLocked": "🔒 View detailed result",
      "btnOpenLockedSub": "1 rewarded ad",
      "btnOpenUnlocked": "View detailed result · Open",
      "emptyMineTitle": "No cases yet",
      "emptyMineDesc": "Post a dilemma and get 1-second verdicts from everyone.<br>Global results, category stats and all comments open after 1 rewarded ad.",
      "btnFirstCase": "Post your first case",
      "gateBadge": "🔒 Detailed result locked",
      "gateTitle": "Global results · Category stats · All comments",
      "gateDesc": "Watch 1 rewarded ad to the end and this case's detailed result opens. <b>The voting screen has no ads.</b>",
      "gateStagePendingSuffix": " · The first result opens at 10 votes",
      "gateStageFirstSuffix": " · Opens with 1 rewarded ad or a free pass",
      "gateStageFinalSuffix": " · Final verdict!",
      "gateWatchBtn": "Watch ad & open detailed result",
      "gateWatchSubTestTpl": "Test mode · {s}-second simulated ad",
      "gateWatchSubAdmob": "1 Google AdMob rewarded ad",
      "gateTicketBtnTpl": "🎟 Use a free pass to open now ({n} left)",
      "iapBtnTpl": "View without ads · Pin to top · {price}",
      "gateLaterBtn": "Later",
      "toastAdFail": "Couldn't load the ad. Please try again in a moment.",
      "toastAdNotFinished": "You didn't finish the ad, so it stays locked.",
      "toastNoTicket": "No free passes left. You earn 1 for every 10 verdicts.",
      "toastTicketUsed": "🎟 Free pass used! Detailed result opened.",
      "toastCaseNotFound": "Case not found.",
      "toastDetailFail": "Couldn't load the detailed result.",
      "adSim": "Simulated test ad · not a real ad",
      "adCopySub": "Watching your ad…",
      "iapBadge": "In-app purchase slot · optional",
      "iapDescHtml": "Price: <b>{price}</b> (one-time)<br>Benefits: open every detailed result without rewarded ads + pin your cases to the top",
      "iapNoteActive": "The no-ads pass is already active.",
      "iapNoteTestHtml": "In test/local mode no real payment is made. In store builds this slot connects to <b>Google Play Billing · App Store StoreKit</b> product <code>{pid}</code> ({price}).",
      "detailBack": "← My Cases",
      "srcLive": "Live DB count",
      "srcLocal": "Local mode · counted on this device",
      "openNoteAd": "Opened with 1 rewarded ad · stays open this session",
      "openNotePass": "No-ads pass active",
      "detailNational": "Global results",
      "detailTotalTpl": "{n} votes",
      "detailCatStats": "Category stats",
      "detailCatStatsSubTpl": "{n} cases · {m} categories",
      "detailThCat": "Category",
      "detailThCases": "Cases",
      "detailThVotes": "Votes",
      "detailThLead": "Leader",
      "detailMyCase": "my case",
      "detailCommentsAll": "All comments",
      "detailCommentsCountTpl": "{n}",
      "detailVotesTpl": "{n} votes",
      "compareHeadTpl": "🌍 {region} vs {global}",
      "compareNoteTpl": "Based on Option A · {region} {own}% vs {global} {gl}%{seed}",
      "compareSeedSuffix": " (seeded global sample)",
      "regionName": "English",
      "globalName": "Global"
    },
    "ja": {
      "appTitle": "1秒判決",
      "statVotes": "私の判決",
      "statMatch": "多数一致",
      "statStreak": "連続的中",
      "statVoters": "参加者",
      "tabJudge": "⚖️ 判決する",
      "tabSubmit": "✍️ 投稿する",
      "tabMine": "📋 私の悩み",
      "btnShare": "共有文",
      "btnNext": "次の事件 →",
      "formTitle": "悩み・議論を投稿",
      "formLead": "投稿した事件はみんなの1秒判決を受けます。詳細結果（全体結果・類型別統計・全コメント）はリワード広告1回で解放されます。",
      "btnAddCase": "事件を受理して結果を見る",
      "mineTitle": "私の悩み",
      "mineLead": "全体結果・類型別統計・全コメントはリワード広告1回の視聴後に解放されます。判決画面には広告がありません。",
      "judgmentTitle": "📜 判決文を発行",
      "hintLocal": "判決画面広告0個 · ローカル保存モード(この端末のみ)",
      "hintLive": "リアルタイムDB接続 · 判決画面広告0個 · 友達を招待して投票",
      "bigMatchTag": "🔥 今日の最高裁ビッグマッチ",
      "court1": "1審 地方裁判所",
      "court2": "2審 控訴審",
      "court3": "3審 最高裁判所",
      "badgeAppeal": "⚖️ 控訴審 進行中",
      "badgeFinal": "🏛️ 最終確定",
      "badgeReverse2": "⚖️ 控訴審で逆転!",
      "badgeReverse3": "💥 破棄差戻しの大逆転!",
      "badgeAffirm": "⚖️ 棄却・原審確定",
      "btnAppeal": "⚖️ 控訴する · 2審 高等裁判所",
      "btnSupreme": "🏛️ 上告する · 3審 最高裁判所",
      "btnNoMoreAppeal": "最終確定 · 上訴不可",
      "appealNoteLabel": "追加弁論",
      "appealPrompt2": "不服な点を一行の追加弁論で書いてください。",
      "appealPrompt3": "最高裁への最後の追加弁論を一行で。",
      "appealFeeTitle2": "2審 控訴手数料",
      "appealFeeDesc2": "リワード広告2回または控訴手数料500ウォン · テストモードでは無料体験で進行します。(模擬陪審員50名を追加招集)",
      "appealFeeTitle3": "3審 上告手数料",
      "appealFeeDesc3": "最高裁 上告手数料1,100ウォンまたは友達3人招待／リワード広告3回 · テストモードでは無料体験で進行します。(模擬大法院陪審員100名+を追加招集)",
      "appealNext": "手数料案内へ",
      "appealFree2": "無料体験で控訴を進める",
      "appealFree3": "無料体験で上告を進める",
      "appealEmpty": "追加弁論を一行入力してください。",
      "appealDone2": "控訴受理完了! 2審 高等裁判所で再審します。",
      "appealDone3": "上告受理完了! 最高裁判所が最終宣告します。",
      "rulingAffirmed": "棄却 · 原審確定",
      "rulingReversed": "破棄差戻し · 大逆転!",
      "resultAgree": "多数決一致!",
      "resultDissent": "独自の判決!",
      "resultFirst": "初判決を登録完了!",
      "jdAffirmed": "棄却(原審確定)",
      "jdOverturned": "破棄差戻し",
      "jdHeader": "最高裁判所 判決書",
      "jdBrand": "1秒判決 · 判決文",
      "jdCaseNo": "事件番号",
      "jdRuling": "主文",
      "jdOpinion": "理由",
      "jdJury": "陪審員 {n}名",
      "jdSeal": "判決印",
      "jdSummary": "ひと言総評",
      "jdHeadlineWin": "{w}案 {p}% 優勢",
      "jdOrderWin": "{w} 勝訴 ({p}%)",
      "jdOrderTie": "同率 (A {pa}% : B {pb}%)",
      "jdOrderNone": "票なし · 判決待ち",
      "jdCommentWinner": "全{n}票のうち{w}案が多数の支持を受けました。",
      "jdCommentTie": "全{n}票がちょうど半々に分かれました。",
      "jdCommentNone": "最初の1票を待っています。",
      "jdFooter": "— 1秒判決アプリで1秒で判決を",
      "jdStatementName": "事件名",
      "rank1": "市民陪審員",
      "rank2": "裁判研究官",
      "rank3": "単独判事",
      "rank4": "陪席判事",
      "rank5": "部長判事",
      "rank6": "地方裁判所長",
      "rank7": "高等裁判所長",
      "rank8": "大法官",
      "rank9": "大法院長",
      "nextPrefix": "次は",
      "needVotes": "判決{n}件",
      "needPct": "一致率{p}%p",
      "needDays": "活動{d}日",
      "dailyCapTpl": "本日の認定判決 {c}/{cap}",
      "ticketTpl": "🎟 無料閲覧券 {n}枚",
      "topRank": "最高位に到達!",
      "topPctTpl": "上位{p}% · ",
      "themeToggle": "ライト/ダーク切替",
      "notifyAriaOn": "新着事件の通知オン — 押すとオフ",
      "notifyAriaOff": "新着事件の通知オフ — 押すとオン",
      "notifyAriaDenied": "通知がブロック中 — ブラウザ設定で許可が必要",
      "notifyAriaUnsupported": "通知非対応の端末",
      "notifyTestShort": "テスト通知",
      "notifyCaseTitle": "⚖️ 新しい事件が到着！1秒で判決しよう",
      "notifyBodyTpl": "{q}",
      "toastNotifyOn": "🔔 新着事件の通知をオンにしました。新しい事件が届いたらお知らせします。",
      "toastNotifyOff": "🔕 新着事件の通知をオフにしました。",
      "toastNotifyDenied": "ブラウザの設定で通知がブロックされています。アドレスバー横の鍵アイコンから許可してください。",
      "toastNotifyUnsupported": "この端末・ブラウザは通知に対応していません。",
      "toastNotifyTest": "🔔 テスト通知を送りました！",
      "toastNotifyNeedOn": "新着事件の通知がオフです。まず🔔通知をオンにしてください。",
      "rankLvTpl": "Lv.{n}",
      "bigMatchDayToday": "本日",
      "bigMatchDayTomorrow": "明日",
      "bigMatchTimerTpl": "⏳ {day} 21:00 {t}",
      "toastBigMatchJump": "⚖️ 今日の最高裁ビッグマッチへ移動！",
      "ctxFallback": "直感で1秒で選んでください。",
      "closeBadge": "🔥 大接戦！",
      "stampText": "判決完了!",
      "verdictFirstTpl": "初判決を登録完了！({p}案を選択)",
      "verdictAgreeTpl": "多数決一致！({w}案 {pc}%)",
      "verdictDissentTpl": "独自の判決！(多数は{w}案 {pc}%)",
      "verdictDescTpl": "現在の累計投票 {tot}票（A {va}票・B {vb}票）· もう一度押すと選択を変更できます。",
      "verdictLocalSuffix": " · この端末で集計",
      "toastReversal": "⚡ あなたの1票で形勢が逆転しました！",
      "toastTooFast": "早すぎます！0.8秒以上見てから押すと昇格に認定されます。",
      "toastCapped": "本日の認定判決50件をすべて達成しました。判決は記録され、昇格認定は明日また続きます。",
      "ticketToast": "🎉 本日の判決10件達成！自分の悩みの結果を見る無料閲覧券が1枚付与されました。",
      "toastVoteFail": "接続が不安定です。もう一度押してください。",
      "toastConn": "接続が不安定です。",
      "shareCaseTpl": "[1秒判決] {q}\nA: {a}\nB: {b}\n👉 私の判決: {pick} · {p}%\nあなたなら？",
      "shareLongPress": "(長押しでコピー)",
      "shareCopiedToast": "📋 共有リンクまでコピーしました！",
      "shareBlockedToast": "コピーできない場合は文を長押ししてコピーしてください。",
      "shareReadyToast": "共有文の準備ができました — 長押しでコピーしてください。",
      "shareJudgmentTitle": "1秒判決 — 判決文",
      "shareJudgmentDoneToast": "📣 判決文を共有しました！",
      "shareJudgmentCopyHint": "コピーできない場合は上の判決文ボックスを長押ししてください。",
      "shareMineTpl": "[1秒判決] {q}\nA: {a}\nB: {b}\n現在{tot}人が参加！10人が判決すると結果が公開されます。あなたの1秒判決を待っています！",
      "shareMineToast": "共有文の準備ができました — 友達に送ってみましょう。",
      "deepLinkToast": "📩 友達が共有した事件です！あなたの1秒判決を待っています。",
      "commentPh": "ひとこと弁論（選んだ側）",
      "btnComment": "投稿",
      "appealNotePh": "例：あの日は私が先に払いました",
      "commentEmpty": "最初のひとこと弁論を残してみましょう！",
      "commentMoreTpl": "他{n}件の弁論",
      "commentMineTag": "（自分）",
      "commentNone": "まだひとこと弁論はありません。",
      "commentFailToast": "弁論の登録に失敗しました。",
      "btnClose": "閉じる",
      "judgmentSvgSave": "🖼 SVGカードを保存",
      "judgmentCopyBtn": "📋 テキストをコピー",
      "judgmentShareBtn": "📣 判決文を共有",
      "judgmentCopyToast": "📋 判決文のテキストをコピーしました！",
      "copyFallbackToast": "コピーできない場合は下のテキスト欄を長押ししてください。",
      "personaCardTitle": "私の裁判官タイプ",
      "personaLockedSubTpl": "判決{a}件からプレビュー解放 · 正式は{b}件",
      "personaNowTpl": "（現在{n}件）",
      "btnPersonaSee": "見る",
      "btnPersonaLockedTpl": "🔒 {n} / {a}件",
      "btnPersonaOpen": "🎭 タイプカードを見る",
      "personaPreview": "プレビュー",
      "personaFormal": "正式結果",
      "personaSubTpl": "{kind} · 判決{n}件を分析（正式基準{m}件）",
      "personaLockedTitle": "🔒 まだロックされています",
      "personaLockedDescTpl": "判決を{a}件以上集めるとプレビューが開きます。<br>現在{n}件 · 正式タイプカードは{b}件から！",
      "personaBadgePreviewTpl": "プレビュー · 正式基準{b}件",
      "personaStatsTpl": "判決{n}件 · 多数一致{m}% · A選択{a}%",
      "personaShareBtn": "共有文をコピー",
      "personaShareTpl": "[1秒判決] 私の裁判官タイプは{emoji} {name}！\n{desc}\n{tag} · 判決{total}件 · 多数一致{match}%\nあなたも1秒で裁判官タイプ診断！",
      "personaShareTitle": "1秒判決 · 私の裁判官タイプ",
      "personaShareHintToast": "コピーできない場合は上の文を長押ししてください。",
      "personaNameIce": "冷徹な原則主義の裁判官",
      "personaDescIce": "多数の原則と基準を冷静に重んじます。感情より事実が先！",
      "personaTagIce": "#原則主義 #事実重視",
      "personaNameWarm": "温かい人情派の裁判官",
      "personaDescWarm": "事情をくみ取り、少数派に立つことも多い温かい感性の持ち主！",
      "personaTagWarm": "#人情派 #感性派",
      "personaNameBalance": "黄金バランスの大法官",
      "personaDescBalance": "AとBを行き来しながら、多数意見ともバランスを取ります。",
      "personaTagBalance": "#バランス #七変化",
      "personaNameFire": "直球勝負の裁判官",
      "personaDescFire": "考えるより手が先！Aに向かって一直線。",
      "personaTagFire": "#直球 #一直線",
      "formCatLabel": "カテゴリ",
      "catLove": "恋愛",
      "catWork": "仕事",
      "catFriends": "友達",
      "catFamily": "家族",
      "catMoney": "お金",
      "catDaily": "日常",
      "formQLabel": "ひとこと状況",
      "formQPh": "例：割り勘のとき、クーポンを使った人の分は？",
      "formCtxLabel": "説明（任意）",
      "formCtxPh": "簡単に状況を書いてください",
      "formALabel": "選択肢A",
      "formAPh": "例：割引前の金額で割り勘",
      "formBLabel": "選択肢B",
      "formBPh": "例：割引後の実払い額で割り勘",
      "formMsgEmpty": "状況・選択肢A・選択肢Bをすべて入力してください。",
      "formMsgSubmitting": "受付中…",
      "formMsgFail": "受付に失敗しました。もう一度お試しください。",
      "formMsgConn": "接続が不安定です。もう一度押してください。",
      "formMsgOk": "受付完了！私の悩みで詳細結果を確認してください。",
      "toastSubmitted": "事件を受け付けました。私の悩みに追加されました！",
      "noAdsPassBtn": "広告なしで見る · 上部に固定",
      "priceLabel": "1,100ウォン",
      "pinBadge": "📌 上部固定",
      "revealPendingTpl": "審理中（{n} / 10人参加）",
      "revealFirst": "1次結果の公開可能",
      "revealFinal": "🏆 最終確定判決",
      "revealParticipantsTpl": "{n}人参加",
      "btnShareMine": "📣 友達に共有して判決をもらう",
      "btnOpenLocked": "🔒 詳細結果を見る",
      "btnOpenLockedSub": "リワード広告1回",
      "btnOpenUnlocked": "詳細結果を見る · 解放済み",
      "emptyMineTitle": "まだ投稿した悩みはありません",
      "emptyMineDesc": "悩みを投稿すると、みんなの1秒判決が届きます。<br>全体結果・類型別統計・全コメントはリワード広告1回で解放されます。",
      "btnFirstCase": "最初の悩みを投稿する",
      "gateBadge": "🔒 詳細結果ロック中",
      "gateTitle": "全体結果・類型別統計・全コメント",
      "gateDesc": "リワード広告1回を最後まで見ると、この事件の詳細結果が開きます。<b>判決画面には広告がありません。</b>",
      "gateStagePendingSuffix": " · 10人が集まると1次結果が開きます",
      "gateStageFirstSuffix": " · リワード広告1回または無料閲覧券で公開",
      "gateStageFinalSuffix": " · 最終確定判決！",
      "gateWatchBtn": "広告を見て詳細結果を開く",
      "gateWatchSubTestTpl": "テストモード · {s}秒のシミュレーション広告",
      "gateWatchSubAdmob": "Google AdMob リワード広告1回",
      "gateTicketBtnTpl": "🎟 無料閲覧券を使って今すぐ見る（残り{n}枚）",
      "iapBtnTpl": "広告なしで見る · 上部に固定 · {price}",
      "gateLaterBtn": "後で",
      "toastAdFail": "広告を読み込めませんでした。しばらくしてから再試行してください。",
      "toastAdNotFinished": "広告を最後まで見なかったため、ロックは解除されませんでした。",
      "toastNoTicket": "無料閲覧券がありません。判決10件ごとに1枚たまります。",
      "toastTicketUsed": "🎟 無料閲覧券を1枚使用！詳細結果を開きました。",
      "toastCaseNotFound": "事件が見つかりません。",
      "toastDetailFail": "詳細結果を読み込めませんでした。",
      "adSim": "テスト広告シミュレーション · 実際の広告ではありません",
      "adCopySub": "広告を見ています…",
      "iapBadge": "アプリ内課金スロット · 任意",
      "iapDescHtml": "価格：<b>{price}</b>（買い切り）<br>特典：リワード広告なしで自分の悩みの詳細結果をすべて閲覧＋私の悩みリストの上部固定",
      "iapNoteActive": "広告なしパスはすでに適用されています。",
      "iapNoteTestHtml": "テスト/ローカルモードでは実際の支払いは発生しません。ストアビルドでは <b>Google Play Billing · App Store StoreKit</b> 商品 <code>{pid}</code>（{price}）と連携するスロットです。",
      "detailBack": "← 私の悩みへ",
      "srcLive": "リアルタイムDB集計",
      "srcLocal": "ローカルモード · この端末で集計",
      "openNoteAd": "リワード広告1回の視聴で解放 · 今回の起動中は維持",
      "openNotePass": "広告なしパス適用中",
      "detailNational": "全体結果",
      "detailTotalTpl": "計{n}票",
      "detailCatStats": "類型別統計",
      "detailCatStatsSubTpl": "全体{n}件 · {m}カテゴリ",
      "detailThCat": "類型",
      "detailThCases": "事件",
      "detailThVotes": "票",
      "detailThLead": "優勢",
      "detailMyCase": "自分の事件",
      "detailCommentsAll": "コメント全体",
      "detailCommentsCountTpl": "{n}件",
      "detailVotesTpl": "{n}票",
      "compareHeadTpl": "🌍 {region} vs {global}",
      "compareNoteTpl": "A案基準 · {region} {own}% vs {global} {gl}%{seed}",
      "compareSeedSuffix": "（シードのグローバルサンプル）",
      "regionName": "日本",
      "globalName": "グローバル"
    },
    "es": {
      "appTitle": "Veredicto 1s",
      "statVotes": "Mis Veredictos",
      "statMatch": "Coincidencia",
      "statStreak": "Racha",
      "statVoters": "Votantes",
      "tabJudge": "⚖️ Juzgar",
      "tabSubmit": "✍️ Enviar Caso",
      "tabMine": "📋 Mis Casos",
      "btnShare": "Compartir",
      "btnNext": "Siguiente caso →",
      "formTitle": "Envía tu Dilema",
      "formLead": "Tu caso recibe veredictos de 1 segundo de todos. Los resultados detallados (resultados globales, estadísticas por categoría, todos los comentarios) se abren tras 1 anuncio con recompensa.",
      "btnAddCase": "Presentar el caso y ver resultado",
      "mineTitle": "Mis Casos",
      "mineLead": "Resultados globales · estadísticas por categoría · todos los comentarios se abren tras 1 anuncio con recompensa. La pantalla de votación no tiene anuncios.",
      "judgmentTitle": "📜 Emitir Sentencia",
      "hintLocal": "0 anuncios en la pantalla de votación · Modo local (guardado en este dispositivo)",
      "hintLive": "BD en vivo conectada · 0 anuncios en votación · Invita a amigos a votar",
      "bigMatchTag": "🔥 Gran Duelo del Tribunal Supremo",
      "court1": "1.ª · Tribunal de Distrito",
      "court2": "2.ª · Apelación",
      "court3": "3.ª · Tribunal Supremo",
      "badgeAppeal": "⚖️ Apelación en curso",
      "badgeFinal": "🏛️ Sentencia firme",
      "badgeReverse2": "⚖️ ¡REVOCADO EN APELACIÓN!",
      "badgeReverse3": "💥 ¡ANULADO Y REENVIADO!",
      "badgeAffirm": "⚖️ CONFIRMADA · FIRME",
      "btnAppeal": "⚖️ Apelar · 2.ª Sala",
      "btnSupreme": "🏛️ Casación · Tribunal Supremo",
      "btnNoMoreAppeal": "Firme · No cabe recurso",
      "appealNoteLabel": "Alegato adicional",
      "appealPrompt2": "Escribe en una línea por qué es injusto.",
      "appealPrompt3": "Escribe tu último alegato de una línea.",
      "appealFeeTitle2": "Tasa de apelación (2.ª)",
      "appealFeeDesc2": "2 anuncios con recompensa o tasa de 500 KRW · En modo prueba se hace como prueba gratuita. (Se convocan 50 jurados simulados)",
      "appealFeeTitle3": "Tasa de casación (3.ª)",
      "appealFeeDesc3": "1.100 KRW, invita a 3 amigos o 3 anuncios con recompensa · En modo prueba gratis. (100+ jurados simulados del Supremo)",
      "appealNext": "Ver info de tasa",
      "appealFree2": "Apelar en prueba gratuita",
      "appealFree3": "Casación en prueba gratuita",
      "appealEmpty": "Escribe un alegato de una línea.",
      "appealDone2": "¡Apelación presentada! La 2.ª instancia revisa el caso.",
      "appealDone3": "¡Casación presentada! El Supremo decide en firme.",
      "rulingAffirmed": "CONFIRMADA · Firme el fallo previo",
      "rulingReversed": "ANULADO Y REENVIADO · ¡Giro total!",
      "resultAgree": "¡Coincide con la mayoría!",
      "resultDissent": "¡Voto de convicción!",
      "resultFirst": "¡Primer veredicto registrado!",
      "jdAffirmed": "CONFIRMADA",
      "jdOverturned": "ANULADO",
      "jdHeader": "SENTENCIA DEL TRIBUNAL",
      "jdBrand": "VEREDICTO 1S · SENTENCIA",
      "jdCaseNo": "EXPEDIENTE",
      "jdRuling": "FALLO",
      "jdOpinion": "MOTIVOS",
      "jdJury": "JURADO DE {n}",
      "jdSeal": "SELLO",
      "jdSummary": "RESUMEN EN UNA LÍNEA",
      "jdHeadlineWin": "{w} gana con {p}%",
      "jdOrderWin": "{w} GANA ({p}%)",
      "jdOrderTie": "EMPATE (A {pa}% : B {pb}%)",
      "jdOrderNone": "SIN VOTOS · PENDIENTE",
      "jdCommentWinner": "De {n} votos, la opción {w} obtuvo la mayoría.",
      "jdCommentTie": "Los {n} votos se dividieron exactamente en dos.",
      "jdCommentNone": "Esperando el primer voto.",
      "jdFooter": "— Recibe un veredicto en 1 segundo",
      "jdStatementName": "TÍTULO DEL CASO",
      "rank1": "Jurado Ciudadano",
      "rank2": "Investigador Judicial",
      "rank3": "Juez Único",
      "rank4": "Juez Asociado",
      "rank5": "Juez Presidente",
      "rank6": "Presidente de Distrito",
      "rank7": "Presidente de Apelaciones",
      "rank8": "Magistrado Supremo",
      "rank9": "Presidente del Supremo",
      "nextPrefix": "Siguiente",
      "needVotes": "{n} veredictos",
      "needPct": "+{p}%p coincidencia",
      "needDays": "{d} días activos",
      "dailyCapTpl": "Veredictos de hoy {c}/{cap}",
      "ticketTpl": "🎟 Pases gratis {n}",
      "topRank": "¡Rango máximo alcanzado!",
      "topPctTpl": "Top {p}% · ",
      "themeToggle": "Claro / Oscuro",
      "notifyAriaOn": "Avisos activados — toca para desactivar",
      "notifyAriaOff": "Avisos desactivados — toca para activar",
      "notifyAriaDenied": "Avisos bloqueados — permite en el navegador",
      "notifyAriaUnsupported": "Avisos no compatibles",
      "notifyTestShort": "Aviso de prueba",
      "notifyCaseTitle": "⚖️ ¡Nuevo caso! Da tu veredicto en 1 segundo",
      "notifyBodyTpl": "{q}",
      "toastNotifyOn": "🔔 Avisos activados. Te avisaremos cuando se publique un caso nuevo.",
      "toastNotifyOff": "🔕 Avisos de casos nuevos desactivados.",
      "toastNotifyDenied": "Las notificaciones están bloqueadas en el navegador. Permítelas desde el candado junto a la barra de direcciones.",
      "toastNotifyUnsupported": "Este dispositivo o navegador no admite notificaciones.",
      "toastNotifyTest": "🔔 ¡Aviso de prueba enviado!",
      "toastNotifyNeedOn": "Los avisos están desactivados. Activa primero 🔔.",
      "rankLvTpl": "Nv.{n}",
      "bigMatchDayToday": "Hoy",
      "bigMatchDayTomorrow": "Mañana",
      "bigMatchTimerTpl": "⏳ {day} 21:00 {t}",
      "toastBigMatchJump": "⚖️ ¡Al Gran Duelo del Tribunal Supremo de hoy!",
      "ctxFallback": "Elige por instinto en 1 segundo.",
      "closeBadge": "🔥 ¡Demasiado reñido!",
      "stampText": "¡VEREDICTO!",
      "verdictFirstTpl": "¡Primer veredicto registrado! (Elegiste {p})",
      "verdictAgreeTpl": "¡Coincide con la mayoría! (Opción {w} {pc}%)",
      "verdictDissentTpl": "¡Voto propio! (La mayoría eligió {w} {pc}%)",
      "verdictDescTpl": "Votos acumulados: {tot} (A {va} · B {vb}) · Toca de nuevo para cambiar tu elección.",
      "verdictLocalSuffix": " · contado en este dispositivo",
      "toastReversal": "⚡ ¡Tu voto ha dado la vuelta!",
      "toastTooFast": "¡Demasiado rápido! Mira al menos 0.8 s antes de pulsar para que cuente.",
      "toastCapped": "Has llegado a los 50 veredictos contados de hoy. Se guardan igual; el rango sigue mañana.",
      "ticketToast": "🎉 ¡10 veredictos hoy! Has ganado 1 pase gratis para ver tus resultados.",
      "toastVoteFail": "Conexión inestable. Vuelve a intentarlo.",
      "toastConn": "La conexión es inestable.",
      "shareCaseTpl": "[Veredicto 1s] {q}\nA: {a}\nB: {b}\n👉 Mi veredicto: {pick} · {p}%\n¿Y tú qué eliges?",
      "shareLongPress": "(mantén pulsado para copiar)",
      "shareCopiedToast": "📋 ¡Copiado con el enlace!",
      "shareBlockedToast": "Si no se puede copiar, mantén pulsado el texto.",
      "shareReadyToast": "Texto listo: mantén pulsado para copiar.",
      "shareJudgmentTitle": "Veredicto 1s — Sentencia",
      "shareJudgmentDoneToast": "📣 ¡Sentencia compartida!",
      "shareJudgmentCopyHint": "Si falla la copia, mantén pulsado el recuadro de arriba.",
      "shareMineTpl": "[Veredicto 1s] {q}\nA: {a}\nB: {b}\n¡Ya votaron {tot}! El resultado se abre con 10 votos. ¡Esperamos tu veredicto de 1 segundo!",
      "shareMineToast": "Texto listo: envíalo a un amigo.",
      "deepLinkToast": "📩 ¡Un caso compartido por un amigo! Espera tu veredicto de 1 segundo.",
      "commentPh": "Réplica de una línea (tu lado)",
      "btnComment": "Publicar",
      "appealNotePh": "Ej.: Ese día pagué yo primero",
      "commentEmpty": "¡Sé el primero en dejar tu réplica!",
      "commentMoreTpl": "+{n} réplicas más",
      "commentMineTag": "(tú)",
      "commentNone": "Aún no hay réplicas.",
      "commentFailToast": "No se pudo publicar la réplica.",
      "btnClose": "Cerrar",
      "judgmentSvgSave": "🖼 Guardar tarjeta SVG",
      "judgmentCopyBtn": "📋 Copiar texto",
      "judgmentShareBtn": "📣 Compartir sentencia",
      "judgmentCopyToast": "📋 ¡Texto de la sentencia copiado!",
      "copyFallbackToast": "Si falla la copia, mantén pulsado el cuadro de abajo.",
      "personaCardTitle": "Mi perfil de juez",
      "personaLockedSubTpl": "Vista previa desde {a} veredictos · completo a los {b}",
      "personaNowTpl": " (ahora {n})",
      "btnPersonaSee": "Ver",
      "btnPersonaLockedTpl": "🔒 {n} / {a}",
      "btnPersonaOpen": "🎭 Ver mi tarjeta",
      "personaPreview": "Vista previa",
      "personaFormal": "Resultado completo",
      "personaSubTpl": "{kind} · análisis de {n} veredictos (completo a los {m})",
      "personaLockedTitle": "🔒 Aún bloqueado",
      "personaLockedDescTpl": "Reúne {a} veredictos para abrir la vista previa.<br>Llevas {n} · la tarjeta completa llega a los {b}.",
      "personaBadgePreviewTpl": "Vista previa · completo a los {b}",
      "personaStatsTpl": "{n} veredictos · {m}% de coincidencia · {a}% eligió A",
      "personaShareBtn": "Copiar texto para compartir",
      "personaShareTpl": "[Veredicto 1s] ¡Mi perfil de juez es {emoji} {name}!\n{desc}\n{tag} · {total} veredictos · {match}% de coincidencia\n¡Descubre tu perfil de juez en 1 segundo!",
      "personaShareTitle": "Veredicto 1s · Mi perfil de juez",
      "personaShareHintToast": "Si falla la copia, mantén pulsado el texto de arriba.",
      "personaNameIce": "El juez implacable de las reglas",
      "personaDescIce": "Sigue con frialdad los principios y normas de la mayoría. ¡Los hechos antes que los sentimientos!",
      "personaTagIce": "#PorLasReglas #HechosPrimero",
      "personaNameWarm": "El juez de corazón cálido",
      "personaDescWarm": "Considera las circunstancias y a menudo se pone del lado minoritario. ¡Tiene buen corazón!",
      "personaTagWarm": "#Compasivo #Corazón",
      "personaNameBalance": "El juez del equilibrio dorado",
      "personaDescBalance": "Se mueve con equilibrio entre A y B y también con la mayoría.",
      "personaTagBalance": "#Equilibrio #Versátil",
      "personaNameFire": "El juez directo",
      "personaDescFire": "¡Actúa antes de pensar! Va directo a por la opción A.",
      "personaTagFire": "#Directo #SinRodeos",
      "formCatLabel": "Categoría",
      "catLove": "Amor",
      "catWork": "Trabajo",
      "catFriends": "Amigos",
      "catFamily": "Familia",
      "catMoney": "Dinero",
      "catDaily": "Día a día",
      "formQLabel": "Situación en una línea",
      "formQPh": "Ej.: Al dividir la cuenta, ¿quién se queda el descuento?",
      "formCtxLabel": "Detalles (opcional)",
      "formCtxPh": "Añade un poco de contexto",
      "formALabel": "Opción A",
      "formAPh": "Ej.: Dividir el importe sin descuento",
      "formBLabel": "Opción B",
      "formBPh": "Ej.: Dividir lo que se pagó de verdad",
      "formMsgEmpty": "Completa la situación, la opción A y la opción B.",
      "formMsgSubmitting": "Enviando…",
      "formMsgFail": "No se pudo enviar. Inténtalo de nuevo.",
      "formMsgConn": "Conexión inestable. Inténtalo de nuevo.",
      "formMsgOk": "¡Enviado! Consulta el resultado detallado en Mis Casos.",
      "toastSubmitted": "¡Caso presentado! Ya está en Mis Casos.",
      "noAdsPassBtn": "Ver sin anuncios · Fijar arriba",
      "priceLabel": "1.100 ₩",
      "pinBadge": "📌 Fijado",
      "revealPendingTpl": "En sesión ({n} / 10 votos)",
      "revealFirst": "Primeros resultados disponibles",
      "revealFinal": "🏆 Veredicto final",
      "revealParticipantsTpl": "{n} votos",
      "btnShareMine": "📣 Compartir con amigos para recibir veredictos",
      "btnOpenLocked": "🔒 Ver resultado detallado",
      "btnOpenLockedSub": "1 anuncio con recompensa",
      "btnOpenUnlocked": "Ver resultado detallado · Abierto",
      "emptyMineTitle": "Aún no has enviado casos",
      "emptyMineDesc": "Publica un dilema y recibe veredictos de 1 segundo.<br>Los resultados globales, estadísticas y comentarios se abren tras 1 anuncio con recompensa.",
      "btnFirstCase": "Publicar mi primer caso",
      "gateBadge": "🔒 Resultado detallado bloqueado",
      "gateTitle": "Resultados globales · Estadísticas · Todos los comentarios",
      "gateDesc": "Mira 1 anuncio con recompensa hasta el final y se abrirá el resultado detallado. <b>La pantalla de votación no tiene anuncios.</b>",
      "gateStagePendingSuffix": " · El primer resultado se abre con 10 votos",
      "gateStageFirstSuffix": " · Se abre con 1 anuncio o un pase gratis",
      "gateStageFinalSuffix": " · ¡Veredicto final!",
      "gateWatchBtn": "Ver anuncio y abrir el resultado",
      "gateWatchSubTestTpl": "Modo de prueba · anuncio simulado de {s} s",
      "gateWatchSubAdmob": "1 anuncio con recompensa de Google AdMob",
      "gateTicketBtnTpl": "🎟 Usar un pase gratis ahora (quedan {n})",
      "iapBtnTpl": "Ver sin anuncios · Fijar arriba · {price}",
      "gateLaterBtn": "Más tarde",
      "toastAdFail": "No se pudo cargar el anuncio. Inténtalo de nuevo en un momento.",
      "toastAdNotFinished": "No terminaste el anuncio, así que sigue bloqueado.",
      "toastNoTicket": "No tienes pases. Ganas 1 por cada 10 veredictos.",
      "toastTicketUsed": "🎟 ¡Pase gratis usado! Resultado abierto.",
      "toastCaseNotFound": "No se encontró el caso.",
      "toastDetailFail": "No se pudo cargar el resultado detallado.",
      "adSim": "Anuncio simulado · no es un anuncio real",
      "adCopySub": "Viendo tu anuncio…",
      "iapBadge": "Compra dentro de la app · opcional",
      "iapDescHtml": "Precio: <b>{price}</b> (pago único)<br>Ventajas: abre todos los resultados detallados sin anuncios + fija tus casos arriba",
      "iapNoteActive": "El pase sin anuncios ya está activo.",
      "iapNoteTestHtml": "En modo prueba/local no se realiza ningún pago real. En las builds de tienda este espacio se conecta con <b>Google Play Billing · App Store StoreKit</b> producto <code>{pid}</code> ({price}).",
      "detailBack": "← Mis Casos",
      "srcLive": "Recuento en vivo",
      "srcLocal": "Modo local · contado en este dispositivo",
      "openNoteAd": "Abierto con 1 anuncio · sigue así en esta sesión",
      "openNotePass": "Pase sin anuncios activo",
      "detailNational": "Resultados globales",
      "detailTotalTpl": "{n} votos",
      "detailCatStats": "Estadísticas por categoría",
      "detailCatStatsSubTpl": "{n} casos · {m} categorías",
      "detailThCat": "Categoría",
      "detailThCases": "Casos",
      "detailThVotes": "Votos",
      "detailThLead": "Lidera",
      "detailMyCase": "mi caso",
      "detailCommentsAll": "Todos los comentarios",
      "detailCommentsCountTpl": "{n}",
      "detailVotesTpl": "{n} votos",
      "compareHeadTpl": "🌍 {region} vs {global}",
      "compareNoteTpl": "Según la opción A · {region} {own}% vs {global} {gl}%{seed}",
      "compareSeedSuffix": " (muestra global simulada)",
      "regionName": "Español",
      "globalName": "Global"
    }
  };

  // 정적 요소 HTML id → 사전 키 (applyI18n 이 textContent 를 채운다)
  var I18N_IDS = {
    brandTitle: 'appTitle',
    lblVotes: 'statVotes', lblMatch: 'statMatch', lblStreak: 'statStreak', lblVoters: 'statVoters',
    tabBtnJudge: 'tabJudge', tabBtnSubmit: 'tabSubmit', tabBtnMine: 'tabMine',
    btnShare: 'btnShare', btnNext: 'btnNext', btnJudgment: 'judgmentTitle', btnComment: 'btnComment',
    formTitle: 'formTitle', formLead: 'formLead', btnAddCase: 'btnAddCase',
    formCatLabel: 'formCatLabel', formQLabel: 'formQLabel', formCtxLabel: 'formCtxLabel',
    formALabel: 'formALabel', formBLabel: 'formBLabel',
    mineTitle: 'mineTitle', mineLead: 'mineLead',
    judgmentBadge: 'judgmentTitle', judgmentSvgLink: 'judgmentSvgSave', judgmentCopyBtn: 'judgmentCopyBtn',
    judgmentShareBtn: 'judgmentShareBtn', judgmentCloseBtn: 'btnClose',
    personaBadge: 'personaCardTitle', personaShareBtn: 'personaShareBtn', personaCloseBtn: 'btnClose',
    gateBadge: 'gateBadge', gateTitle: 'gateTitle', gateWatchBtn: 'gateWatchBtn', gateLaterBtn: 'gateLaterBtn',
    iapBadge: 'iapBadge', iapTitle: 'iapTitle', iapCloseBtn: 'btnClose',
    appealCancelBtn: 'btnClose',
    detailClose: 'detailBack',
    adSim: 'adSim', adCopyTitle: 'appTitle', adCopySub: 'adCopySub',
    verdictStamp: 'stampText',
    notifyTestLbl: 'notifyTestShort'
  };

  function t(key) {
    var d = I18N[state.lang] || I18N.en;
    if (d[key] != null) return d[key];
    return I18N.en[key] != null ? I18N.en[key] : (I18N.ko[key] != null ? I18N.ko[key] : key);
  }
  function fmt(s, vars) {
    return String(s == null ? '' : s).replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] != null ? String(vars[k]) : m;
    });
  }
  function regionLabel() { return t('regionName'); }
  function globalLabel() { return t('globalName'); }
  function priceLabel() { return t('priceLabel'); }

  // ── helpers ────────────────────────────────────────────────────────────────
  function emptyStats() {
    return { total: 0, matched: 0, match_pct: 0, streak: 0, tier: '', choose_a: 0, choose_b: 0, active_days: 0 };
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
    });
  }
  function xmlEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[m];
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

  // 사건 본문(시드 24건은 4개 언어 내장)을 현재 언어로 꺼낸다
  function L(c, field) {
    if (!c) return '';
    if (field === 'cat') return catLabel(c.cat);
    var i18n = c.i18n;
    if (i18n) {
      var pack = i18n[state.lang] || i18n.en || i18n.ko;
      if (pack && pack[field] != null && pack[field] !== '') return pack[field];
      var fb = i18n.en || i18n.ko;
      if (fb && fb[field] != null && fb[field] !== '') return fb[field];
    }
    return c[field] != null ? c[field] : '';
  }
  var CAT_KEYS = { '연인': 'catLove', '직장': 'catWork', '친구': 'catFriends', '가족': 'catFamily', '소비': 'catMoney', '일상': 'catDaily' };
  function catLabel(cat) {
    var k = CAT_KEYS[cat];
    return k ? t(k) : (cat || '');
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

  // ── 테마 (다크 법정 기본 · 라이트 토글) ──────────────────────────────────────
  function loadTheme() {
    try {
      var v = global.localStorage.getItem(THEME_KEY);
      if (v === 'light' || v === 'dark') return v;
    } catch (e) {}
    return 'dark';
  }
  function applyTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    try {
      var de = global.document && global.document.documentElement;
      if (de && typeof de.setAttribute === 'function') de.setAttribute('data-theme', state.theme);
    } catch (e) {}
    var tb = $('themeBtn');
    if (tb) {
      tb.textContent = state.theme === 'light' ? '🌙' : '☀️';
      var aria = t('themeToggle');
      if (typeof tb.setAttribute === 'function') tb.setAttribute('aria-label', aria);
      tb.title = aria;
    }
  }
  function toggleTheme() {
    var next = state.theme === 'light' ? 'dark' : 'light';
    try { global.localStorage.setItem(THEME_KEY, next); } catch (e) {}
    applyTheme(next);
  }

  // ── 새 사건 알림 (Notification + Service Worker) ─────────────────────────────
  function notifySupported() {
    try { return typeof global.Notification !== 'undefined'; } catch (e) { return false; }
  }
  function notifyPermission() {
    try { if (typeof global.Notification === 'undefined') return 'unsupported'; return global.Notification.permission || 'default'; } catch (e) { return 'unsupported'; }
  }
  function loadNotify() {
    try {
      var v = global.localStorage.getItem(NOTIFY_KEY);
      if (v === 'on' || v === 'off' || v === 'denied' || v === 'unsupported') return v;
    } catch (e) {}
    return 'off';
  }
  function saveNotify(v) {
    state.notify = v;
    try { global.localStorage.setItem(NOTIFY_KEY, v); } catch (e) {}
  }
  function renderNotifyBtn() {
    var btn = $('notifyBtn');
    if (!btn) return;
    var st = state.notify;
    btn.classList.toggle('notify-on', st === 'on');
    btn.classList.toggle('notify-blocked', st === 'denied' || st === 'unsupported');
    if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-pressed', st === 'on' ? 'true' : 'false');
    var aria = st === 'on' ? t('notifyAriaOn')
      : (st === 'denied' ? t('notifyAriaDenied') : (st === 'unsupported' ? t('notifyAriaUnsupported') : t('notifyAriaOff')));
    if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-label', aria);
    btn.title = aria;
    var tb = $('notifyTestBtn');
    if (tb) tb.classList.toggle('hidden', st !== 'on');
  }
  function requestPermissionCompat() {
    return new Promise(function (resolve) {
      try {
        if (typeof global.Notification === 'undefined') { resolve('unsupported'); return; }
        var r = global.Notification.requestPermission(function (res) { resolve(res || notifyPermission()); });
        if (r && typeof r.then === 'function') r.then(function (res) { resolve(res); }, function () { resolve(notifyPermission()); });
      } catch (e) { resolve('denied'); }
    });
  }
  function afterNotifyPermission(res) {
    if (res === 'granted') { saveNotify('on'); renderNotifyBtn(); toast(t('toastNotifyOn')); }
    else if (res === 'denied') { saveNotify('denied'); renderNotifyBtn(); toast(t('toastNotifyDenied')); }
    else { saveNotify('off'); renderNotifyBtn(); }
  }
  function turnNotifyOn() {
    if (state.notify === 'unsupported' || !notifySupported()) {
      saveNotify('unsupported'); renderNotifyBtn(); toast(t('toastNotifyUnsupported')); return;
    }
    var perm = notifyPermission();
    if (perm === 'granted') { saveNotify('on'); renderNotifyBtn(); toast(t('toastNotifyOn')); return; }
    if (perm === 'denied') { saveNotify('denied'); renderNotifyBtn(); toast(t('toastNotifyDenied')); return; }
    requestPermissionCompat().then(function (res) { afterNotifyPermission(res); });
  }
  function toggleNotify() {
    if (state.notify === 'on') {
      if (notifyPermission() === 'denied') { saveNotify('denied'); renderNotifyBtn(); toast(t('toastNotifyDenied')); return; }
      saveNotify('off'); renderNotifyBtn(); toast(t('toastNotifyOff'));
      return;
    }
    turnNotifyOn();
  }
  function notifyForCase(c) {
    return {
      title: t('notifyCaseTitle'),
      body: fmt(t('notifyBodyTpl'), { q: c ? L(c, 'q') : '' }),
      tag: 'osj-new-case-' + (c ? c.id : 'test'),
      caseId: c ? c.id : ''
    };
  }
  function fallbackNotification(p) {
    try {
      if (typeof global.Notification === 'undefined') return;
      var n = new global.Notification(p.title, { body: p.body, tag: p.tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: shareUrlForCase({ id: p.caseId }), caseId: p.caseId } });
      n.onclick = function () {
        try { if (typeof global.focus === 'function') global.focus(); } catch (e) {}
        if (p.caseId) openCaseById(p.caseId);
      };
    } catch (e) {}
  }
  // registration.showNotification 우선 (Service Worker) → 없으면 new Notification 폴백
  function fireNotification(p) {
    if (state.notify !== 'on') return false;
    if (notifyPermission() !== 'granted') return false;
    var opts = {
      body: p.body, tag: p.tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
      data: { url: shareUrlForCase({ id: p.caseId }), caseId: p.caseId }
    };
    var usedSw = false;
    try {
      var sw = global.navigator && global.navigator.serviceWorker;
      if (sw && sw.ready && typeof sw.ready.then === 'function') {
        usedSw = true;
        sw.ready.then(function (reg) {
          try {
            if (reg && typeof reg.showNotification === 'function') reg.showNotification(p.title, opts);
            else fallbackNotification(p);
          } catch (e) { fallbackNotification(p); }
        }, function () { fallbackNotification(p); });
      }
    } catch (e) { usedSw = false; }
    if (!usedSw) fallbackNotification(p);
    return true;
  }
  function notifyNewCase(c) {
    if (!c || state.notify !== 'on' || notifyPermission() !== 'granted') return false;
    return fireNotification(notifyForCase(c));
  }
  function openCaseById(id) {
    var idx = indexOfCase(id);
    if (idx < 0) return false;
    state.curIdx = idx;
    switchTab('judge');
    renderCase();
    return true;
  }
  function sendTestNotification() {
    if (state.notify !== 'on') { toast(t('toastNotifyNeedOn')); return; }
    if (notifyPermission() !== 'granted') { toast(t('toastNotifyDenied')); return; }
    var c = state.cases[state.curIdx] || state.cases[0] || null;
    fireNotification(notifyForCase(c));
    toast(t('toastNotifyTest'));
  }
  // 새 사건 감지: 첫 로드 이후 새로 등장한 사건(로컬=내 사건 접수, supabase=폴링으로 수신) → 알림
  function trackNewCases(cases) {
    var seen = {};
    var fresh = [];
    (cases || []).forEach(function (c) { seen[c.id] = 1; if (!state.knownCases[c.id]) fresh.push(c); });
    var first = !state.casesLoadedOnce;
    state.knownCases = seen;
    state.casesLoadedOnce = true;
    if (first) return;
    fresh.forEach(function (c) { notifyNewCase(c); });
  }

  // ── 일일 인정 판결 카운터 · 무료 열람권 ────────────────────────────────────
  function todayKst() {
    var d = new Date(Date.now() + 9 * 3600 * 1000);
    return d.getUTCFullYear() + '-' + (d.getUTCMonth() + 1) + '-' + d.getUTCDate();
  }
  function loadDaily() {
    var d = null;
    try { d = JSON.parse(global.localStorage.getItem(DAILY_KEY) || 'null'); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') d = { date: todayKst(), count: 0, ticketDate: '' };
    if (d.date !== todayKst()) d = { date: todayKst(), count: 0, ticketDate: d.ticketDate || '' };
    if (typeof d.count !== 'number' || d.count < 0) d.count = 0;
    return d;
  }
  function saveDaily(d) {
    try { global.localStorage.setItem(DAILY_KEY, JSON.stringify(d)); } catch (e) {}
  }
  function getTickets() {
    try { return Math.max(0, parseInt(global.localStorage.getItem(TICKET_KEY) || '0', 10) || 0); } catch (e) { return 0; }
  }
  function setTickets(n) {
    try { global.localStorage.setItem(TICKET_KEY, String(Math.max(0, n))); } catch (e) {}
  }
  function addTicket(n) { var tk = getTickets() + Math.max(0, n); setTickets(tk); return tk; }
  function renderDaily() {
    var d = loadDaily();
    state.daily = d;
    $('dailyCap').textContent = fmt(t('dailyCapTpl'), { c: Math.min(d.count, DAILY_CAP), cap: DAILY_CAP });
    $('ticketChip').textContent = fmt(t('ticketTpl'), { n: getTickets() });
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

  // ── 통계 · 계급 · 힌트 ────────────────────────────────────────────────────
  function renderStats() {
    $('statVotes').textContent = state.stats.total || 0;
    $('statMatch').textContent = (state.stats.match_pct || 0) + '%';
    $('statStreak').textContent = state.stats.streak || 0;
    $('statVoters').textContent = state.voterCount || 0;

    var rank = state.stats.rank || DA.computeRank(state.stats);
    var rankLabel = t('rank' + rank.level);
    $('tierChip').textContent = (rank.level === 9 ? '👑 ' : '') + rankLabel;
    $('rankIcon').textContent = rank.icon || '⚖️';
    $('rankName').textContent = rankLabel;
    $('rankLevel').textContent = rank.level + ' / ' + DA.RANKS.length;
    if ($('rankLv')) $('rankLv').textContent = fmt(t('rankLvTpl'), { n: rank.level });
    if ($('rankDots')) {
      var dots = '';
      for (var i = 1; i <= DA.RANKS.length; i++) dots += '<span class="rank-dot' + (i <= rank.level ? ' on' : '') + '"></span>';
      $('rankDots').innerHTML = dots;
    }
    var nx = rank.next;
    if (!nx) {
      $('rankNext').textContent = (rank.top_pct ? fmt(t('topPctTpl'), { p: rank.top_pct }) : '') + t('topRank');
    } else {
      var bits = [];
      if (rank.need_votes > 0) bits.push(fmt(t('needVotes'), { n: rank.need_votes }));
      if (rank.need_pct > 0) bits.push(fmt(t('needPct'), { p: rank.need_pct }));
      if (rank.need_days > 0) bits.push(fmt(t('needDays'), { d: rank.need_days }));
      $('rankNext').textContent = t('nextPrefix') + ' ' + nx.icon + ' ' + t('rank' + nx.level) + (bits.length ? ' · ' + bits.join(' · ') : '');
    }
    renderDaily();
  }

  function renderHint() {
    var live = state.source === 'supabase';
    $('judgeHint').textContent = live ? t('hintLive') : t('hintLocal');
  }

  // ── 언어 전환 (KO/EN/JA/ES · navigator.language 자동 감지 · 그 외 전부 EN) ──
  function matchLang(tag) {
    var low = String(tag || '').toLowerCase().replace('_', '-');
    if (low.indexOf('ko') === 0) return 'ko';
    if (low.indexOf('ja') === 0) return 'ja';
    if (low.indexOf('es') === 0) return 'es';
    return 'en';
  }
  function detectLang() {
    try {
      var saved = global.localStorage.getItem(LANG_KEY);
      if (saved && I18N[saved]) return saved;
      var nav = (global.navigator && (global.navigator.language || global.navigator.userLanguage)) || '';
      return matchLang(nav);
    } catch (e) {}
    return 'en';
  }
  function applyI18n() {
    try {
      var de = global.document && global.document.documentElement;
      if (de) { de.lang = state.lang; de.dir = 'ltr'; }
    } catch (e) {}
    for (var id in I18N_IDS) {
      if (!Object.prototype.hasOwnProperty.call(I18N_IDS, id)) continue;
      var el = $(id);
      if (el) el.textContent = t(I18N_IDS[id]);
    }
    if ($('gateDesc')) $('gateDesc').innerHTML = t('gateDesc');
    if ($('iapDesc')) $('iapDesc').innerHTML = fmt(t('iapDescHtml'), { price: priceLabel() });
    // 언어 선택 칩 (KO / EN / JA / ES)
    var chipIds = { ko: 'langBtnKo', en: 'langBtnEn', ja: 'langBtnJa', es: 'langBtnEs' };
    for (var code in chipIds) {
      var b = $(chipIds[code]);
      if (b) b.classList.toggle('active', code === state.lang);
    }
    // 폼 라벨·placeholder
    if ($('inQ')) $('inQ').placeholder = t('formQPh');
    if ($('inCtx')) $('inCtx').placeholder = t('formCtxPh');
    if ($('inA')) $('inA').placeholder = t('formAPh');
    if ($('inB')) $('inB').placeholder = t('formBPh');
    if ($('commentInput')) $('commentInput').placeholder = t('commentPh');
    if ($('appealNoteInput')) $('appealNoteInput').placeholder = t('appealNotePh');
    // 선택지 버튼 aria-label (화면 낭독기용 — 4개 언어)
    if ($('btnA') && typeof $('btnA').setAttribute === 'function') $('btnA').setAttribute('aria-label', t('formALabel'));
    if ($('btnB') && typeof $('btnB').setAttribute === 'function') $('btnB').setAttribute('aria-label', t('formBLabel'));
    // 분류 <option> 라벨
    var sel = $('inCat');
    if (sel && sel.options) {
      for (var oi = 0; oi < sel.options.length; oi++) {
        var opt = sel.options[oi];
        var ov = opt.value || (opt.getAttribute && opt.getAttribute('value')) || '';
        if (CAT_KEYS[ov]) opt.textContent = t(CAT_KEYS[ov]);
      }
    }
    // 가격 표시 버튼
    if ($('gateIapBtn')) $('gateIapBtn').textContent = fmt(t('iapBtnTpl'), { price: priceLabel() });
    if ($('btnNoAdsPass')) $('btnNoAdsPass').textContent = fmt(t('iapBtnTpl'), { price: priceLabel() });
    if ($('gateWatchSub') && state.cases.length >= 0) applyProviderLabels();
    renderNotifyBtn();
    applyTheme(state.theme);
  }
  function setLang(lang) {
    if (!I18N[lang]) lang = 'en';
    state.lang = lang;
    try { global.localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    if (DA.setLang) DA.setLang(lang);
    if (RewardAd && RewardAd.setLang) RewardAd.setLang(lang);
    applyI18n();
    renderHint();
    renderStats();
    renderBigMatch();
    renderPersonaCard();
    if (state.cases.length) {
      if (state.tab === 'judge') renderCase();
      if (state.tab === 'mine') {
        if (state.detailId) openDetail(state.detailId);
        else renderMine();
      }
    }
    if (state.judgmentCaseId) {
      var jc = findCase(state.judgmentCaseId);
      if (jc) renderJudgment(jc);
    }
    DA.loadState().then(function (d) {
      if (state.lang !== lang) return;
      applyState(d);
      if (state.tab === 'mine' && state.detailId) openDetail(state.detailId);
    }).catch(function () {});
  }

  // ── ② 초접전 배지 · 판세 역전 ─────────────────────────────────────────────
  function leaderSign(va, vb) { return va === vb ? 0 : (va > vb ? 1 : -1); }
  function isCloseRace(c) {
    var tot = (Number(c.votes_a) || 0) + (Number(c.votes_b) || 0);
    if (tot < 1) return false;
    var pa = Math.round(((Number(c.votes_a) || 0) / tot) * 100);
    var pb = 100 - pa;
    return Math.abs(pa - pb) <= 10;
  }

  // ── ③ 내 언어권 vs 글로벌 비교 바 ─────────────────────────────────────────
  function compareHtml(c, pctA) {
    var g = DA.globalCompare(c, pctA, state.source);
    var seedNote = g.is_seed ? t('compareSeedSuffix') : '';
    return '<div class="compare-head">' + esc(fmt(t('compareHeadTpl'), { region: regionLabel(), global: globalLabel() })) +
        ' <small>' + esc(g.is_seed ? t('compareSeedSuffix').trim() : t('compareLiveLabel')) + '</small></div>' +
      '<div class="cmp-row"><span class="cmp-label">' + esc(regionLabel()) + '</span>' +
        '<div class="cmp-bar"><div class="cmp-fill own" style="width:' + g.own_pct + '%"></div></div>' +
        '<span class="cmp-pct">' + g.own_pct + '%</span></div>' +
      '<div class="cmp-row"><span class="cmp-label">' + esc(globalLabel()) + '</span>' +
        '<div class="cmp-bar"><div class="cmp-fill global" style="width:' + g.global_pct + '%"></div></div>' +
        '<span class="cmp-pct">' + g.global_pct + '%</span></div>' +
      '<div class="cmp-note">' + esc(fmt(t('compareNoteTpl'), { region: regionLabel(), own: g.own_pct, global: globalLabel(), gl: g.global_pct, seed: seedNote })) + '</div>';
  }
  function renderCompare(el, c, pctA, show) {
    if (!el) return;
    if (!show) { el.innerHTML = ''; el.classList.add('hidden'); return; }
    el.innerHTML = compareHtml(c, pctA);
    el.classList.remove('hidden');
  }

  // ── 판결하기 탭 (광고 0개) ────────────────────────────────────────────────
  function commentItemHtml(m) {
    var side = m.side === 'B' ? 'B' : 'A';
    return '<div class="comment-item"><span class="side-tag ' + side + '">' + side + '</span>' +
      esc(m.body) + (m.mine ? ' <span class="mine-tag">' + esc(t('commentMineTag')) + '</span>' : '') + '</div>';
  }

  function renderComments(caseId) {
    var list = state.commentsMap[caseId] || [];
    var el = $('commentList');
    if (!list.length) {
      el.innerHTML = '<div class="comment-empty">' + esc(t('commentEmpty')) + '</div>';
      return;
    }
    var shown = list.slice(0, 3);                 // 투표 화면은 가볍게 3개까지(광고 없음). 전체는 '내 고민'에서.
    var html = shown.map(commentItemHtml).join('');
    if (list.length > 3) html += '<div class="comment-more">' + esc(fmt(t('commentMoreTpl'), { n: list.length - 3 })) + '</div>';
    el.innerHTML = html;
  }

  function renderCase() {
    if (!state.cases.length) return;
    if (state.curIdx >= state.cases.length) state.curIdx = 0;
    if (state.curIdx < 0) state.curIdx = 0;
    var c = state.cases[state.curIdx];

    $('caseCat').textContent = L(c, 'cat');
    $('caseCount').textContent = (state.curIdx + 1) + ' / ' + state.cases.length;
    $('caseQ').textContent = L(c, 'q');
    $('caseCtx').textContent = L(c, 'ctx') || t('ctxFallback');
    $('textA').textContent = L(c, 'a');
    $('textB').textContent = L(c, 'b');
    $('closeBadge').textContent = t('closeBadge');

    // v1.2 심급 배지 + 2·3심 추가 변론 박스
    var lv = Number(c.courtLevel) || 1;
    var cb = $('courtBadge');
    cb.textContent = t('court' + lv);
    cb.classList.remove('court-1');
    cb.classList.remove('court-2');
    cb.classList.remove('court-3');
    cb.classList.add('court-' + lv);
    var hasNote = lv >= 2 && !!c.appealNote;
    $('appealNoteBox').classList.toggle('hidden', !hasNote);
    if (hasNote) {
      $('appealNoteLabel').textContent = t('appealNoteLabel');
      $('appealNoteText').textContent = c.appealNote;
    } else {
      $('appealNoteText').textContent = '';
    }

    $('choicesWrap').classList.remove('revealed');
    $('btnA').classList.remove('picked');
    $('btnB').classList.remove('picked');
    $('fillA').style.width = '0%';
    $('fillB').style.width = '0%';
    if ($('gaugeA')) $('gaugeA').style.width = '0%';
    if ($('gaugeB')) $('gaugeB').style.width = '0%';
    if ($('gaugeLblA')) $('gaugeLblA').textContent = 'A 0%';
    if ($('gaugeLblB')) $('gaugeLblB').textContent = 'B 0%';
    $('verdictBox').classList.remove('show');
    $('verdictBox').classList.remove('gold-pulse');
    if ($('verdictStamp')) $('verdictStamp').classList.remove('slam');
    $('sharePreview').classList.add('hidden');
    $('sharePreview').textContent = '';
    $('commentInput').value = '';
    $('closeBadge').classList.toggle('hidden', !isCloseRace(c));
    state.shownAt = Date.now();

    var pick = state.myVotes[c.id];
    if (pick) showResult(c, pick, { silent: true });
  }

  function showResult(c, pick, opts) {
    opts = opts || {};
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
      if ($('gaugeA')) $('gaugeA').style.width = pa + '%';
      if ($('gaugeB')) $('gaugeB').style.width = pb + '%';
      if ($('gaugeLblA')) $('gaugeLblA').textContent = 'A ' + pa + '%';
      if ($('gaugeLblB')) $('gaugeLblB').textContent = 'B ' + pb + '%';
    });

    var maj = c.votes_a === c.votes_b ? pick : (c.votes_a > c.votes_b ? 'A' : 'B');
    var same = pick === maj;
    var majPct = maj === 'A' ? pa : pb;
    $('verdictTitle').textContent = tot <= 1
      ? fmt(t('verdictFirstTpl'), { p: pick })
      : (same
        ? fmt(t('verdictAgreeTpl'), { w: maj, pc: majPct })
        : fmt(t('verdictDissentTpl'), { w: maj, pc: majPct }));
    $('verdictDesc').textContent = fmt(t('verdictDescTpl'), { tot: tot, va: c.votes_a, vb: c.votes_b }) +
      (state.source === 'supabase' ? '' : t('verdictLocalSuffix'));
    $('closeBadge').classList.toggle('hidden', !isCloseRace(c));
    renderCompare($('verdictCompare'), c, pa, true);
    $('verdictBox').classList.toggle('gold-pulse', same && tot > 1);
    $('verdictBox').classList.add('show');
    if (!opts.silent) {
      // VERDICT! 도장 쾅 — 애니메이션 재시작
      var st = $('verdictStamp');
      if (st) {
        st.classList.remove('slam');
        try { void st.offsetWidth; } catch (e) {}
        st.classList.add('slam');
      }
    } else if ($('verdictStamp')) {
      $('verdictStamp').classList.add('slam');
    }
    renderComments(c.id);
  }

  function vote(pick) {
    var c = state.cases[state.curIdx];
    if (!c) return;
    playGavel();
    vibrate(25);

    var va0 = Number(c.votes_a) || 0;
    var vb0 = Number(c.votes_b) || 0;
    var beforeSign = leaderSign(va0, vb0);
    var beforeTotal = va0 + vb0;

    // ── 어뷰징 방지: 0.8초 미만 초고속 연타 제외 · 1일 인정 판결 50건 상한 ──
    var daily = loadDaily();
    var already = !!state.myVotes[c.id];
    var elapsed = Date.now() - (state.shownAt || 0);
    var tooFast = !already && elapsed > 0 && elapsed < MIN_VIEW_MS;
    var capped = !already && daily.count >= DAILY_CAP;
    var counted = already ? !state.uncounted[c.id] : !(tooFast || capped);

    if (counted && !already) {
      daily.count += 1;
      saveDaily(daily);
      if (daily.count >= TICKET_EVERY && daily.ticketDate !== daily.date) {
        daily.ticketDate = daily.date;
        saveDaily(daily);
        addTicket(1);
        state.ticketToast = t('ticketToast');
      }
    }
    if (!counted && !already) state.uncounted[c.id] = true;
    if (counted && state.uncounted[c.id]) delete state.uncounted[c.id];

    DA.vote(c.id, pick, { counted: counted }).then(function (d) {
      applyState(d);
      var idx = indexOfCase(c.id);
      if (idx >= 0) state.curIdx = idx;
      var updated = findCase(c.id) || c;
      showResult(updated, pick);

      var afterSign = leaderSign(Number(updated.votes_a) || 0, Number(updated.votes_b) || 0);
      var pickSign = pick === 'A' ? 1 : -1;
      var reversed = beforeTotal > 0 && afterSign === pickSign && beforeSign !== pickSign;
      if (reversed) {
        state.ticketToast = null;
        toast(t('toastReversal'));
      } else if (tooFast) {
        toast(t('toastTooFast'));
      } else if (capped) {
        toast(t('toastCapped'));
      } else if (state.ticketToast) {
        toast(state.ticketToast);
        state.ticketToast = null;
      }
      renderDaily();
    }).catch(function () {
      toast(t('toastVoteFail'));
    });
  }

  function nextCase() {
    if (!state.cases.length) return;
    state.curIdx = (state.curIdx + 1) % state.cases.length;
    renderCase();
  }

  // ── 공유 딥링크: 모든 공유에 클릭 가능한 LIVE URL(?case=<사건ID>) 포함 ──────
  function shareUrlForCase(c) {
    var id = c && c.id !== undefined && c.id !== null ? String(c.id) : '';
    if (!id || id === 'test') return SHARE_APP_URL;
    return id ? (SHARE_APP_URL + '?case=' + encodeURIComponent(id)) : SHARE_APP_URL;
  }
  function getQueryParam(name) {
    try {
      var search = global.location && global.location.search ? String(global.location.search) : '';
      if (!search) return null;
      if (typeof global.URLSearchParams === 'function') {
        return new global.URLSearchParams(search).get(name);
      }
      var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(search);
      return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
    } catch (e) { return null; }
  }
  // 네이티브 공유 시트(navigator.share) → 지원 안 하면 클립보드 복사 → 둘 다 안 되면 화면 문구 상자 폴백
  function shareViaNativeOrCopy(title, text, url) {
    state.lastShareText = text + (url ? '\n' + url : '');
    state.lastShareUrl = url || '';
    try {
      if (global.navigator && typeof global.navigator.share === 'function') {
        var payload = { title: title, text: text };
        if (url) payload.url = url;
        var p = global.navigator.share(payload);
        if (p && typeof p.catch === 'function') p.catch(function () {});
        return 'share';
      }
    } catch (e) {}
    try {
      if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
        var q = global.navigator.clipboard.writeText(state.lastShareText);
        if (q && typeof q.then === 'function') q.then(
          function () { toast(t('shareCopiedToast')); },
          function () { toast(t('shareBlockedToast')); }
        );
        return 'clipboard';
      }
    } catch (e) {}
    return 'none';
  }
  function shareCase() {
    var c = state.cases[state.curIdx];
    if (!c) return;
    var url = shareUrlForCase(c);
    var pick = state.myVotes[c.id] || 'A';
    var tot = (Number(c.votes_a) || 0) + (Number(c.votes_b) || 0);
    var pa = tot ? Math.round((c.votes_a / tot) * 100) : (pick === 'A' ? 100 : 0);
    var pb = tot ? 100 - pa : (pick === 'B' ? 100 : 0);
    var text = fmt(t('shareCaseTpl'), { q: L(c, 'q'), a: L(c, 'a'), b: L(c, 'b'), pick: pick, p: pick === 'A' ? pa : pb });
    var box = $('sharePreview');
    box.textContent = text + '\n' + url + '\n' + t('shareLongPress');
    box.classList.remove('hidden');
    var mode = shareViaNativeOrCopy(t('appTitle'), text, url);
    if (mode !== 'none') return;
    toast(t('shareReadyToast'));
  }
  function shareJudgment() {
    var c = findCase(state.judgmentCaseId) || state.cases[state.curIdx];
    if (!c) return;
    var j = state.lastJudgment || judgmentFor(c);
    var text = judgmentText(j);
    var url = shareUrlForCase(c);
    var mode = shareViaNativeOrCopy(t('shareJudgmentTitle'), text, url);
    if (mode === 'share') { toast(t('shareJudgmentDoneToast')); return; }
    if (mode === 'clipboard') return;
    toast(t('shareJudgmentCopyHint'));
  }
  function applyDeepLink() {
    var cid = getQueryParam('case');
    if (!cid) return false;
    var idx = indexOfCase(cid);
    if (idx < 0) {
      var low = String(cid).toLowerCase();
      for (var i = 0; i < state.cases.length; i++) {
        if (String(state.cases[i].id).toLowerCase() === low) { idx = i; break; }
      }
    }
    if (idx < 0) return false;
    state.curIdx = idx;
    state.deepLinkCaseId = state.cases[idx].id;
    switchTab('judge');
    renderCase();
    toast(t('deepLinkToast'));
    return true;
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
        toast(t('commentFailToast'));
      }
    }).catch(function () { toast(t('toastConn')); });
  }

  // ── ① 법원 판결문 카드 발급 (나라별 실제 법원 판결문 양식 자동 전환) ──────
  function caseNo(c) {
    var id = String(c.id || '').toUpperCase();
    if (id.indexOf('U_') === 0) return '#OSJ-' + id.replace('U_', 'U-');
    return '#OSJ-' + id;
  }
  function judgmentTpl() {
    return {
      header: t('jdHeader'), brand: t('jdBrand'), caseNo: t('jdCaseNo'), ruling: t('jdRuling'),
      opinion: t('jdOpinion'), jury: t('jdJury'), seal: t('jdSeal'), summary: t('jdSummary'),
      appealNote: t('appealNoteLabel')
    };
  }
  function judgmentFor(c) {
    var va = Number(c.votes_a) || 0;
    var vb = Number(c.votes_b) || 0;
    var tot = va + vb;
    var pa = tot ? Math.round((va / tot) * 100) : 0;
    var pb = 100 - pa;
    var tpl = judgmentTpl();
    var baseOrder, headline, comment, winner;
    if (!tot) {
      winner = 'NONE';
      baseOrder = t('jdOrderNone');
      headline = baseOrder;
      comment = t('jdCommentNone');
    } else if (va === vb) {
      winner = 'TIE';
      baseOrder = fmt(t('jdOrderTie'), { pa: pa, pb: pb });
      headline = baseOrder;
      comment = fmt(t('jdCommentTie'), { n: tot });
    } else {
      winner = va > vb ? 'A' : 'B';
      var wp = winner === 'A' ? pa : pb;
      baseOrder = fmt(t('jdOrderWin'), { w: winner, p: wp });
      headline = fmt(t('jdHeadlineWin'), { w: winner, p: wp });
      comment = fmt(t('jdCommentWinner'), { n: tot, w: winner });
    }
    var lv = Number(c.courtLevel) || 1;
    var finalized = !!c.finalized;
    var reversed = !!c.reversed;
    var order = baseOrder;
    if (finalized) {
      // 3심 대법원 최종 선고: 기각(원심 확정) 또는 파기환송(대역전)
      order = (reversed ? t('jdOverturned') : t('jdAffirmed')) + ' · ' + baseOrder;
    }
    return {
      case_no: caseNo(c), question: L(c, 'q'), option_a: L(c, 'a'), option_b: L(c, 'b'), cat: L(c, 'cat'),
      order: order, winner: winner, pct_a: pa, pct_b: pb, jurors: tot,
      headline: headline, comment: comment, tpl: tpl,
      court_level: lv, court_label: t('court' + lv), appeal_note: c.appealNote || '',
      finalized: finalized, reversed: reversed
    };
  }
  function judgmentText(j) {
    var tpl = j.tpl || judgmentTpl();
    var lines = [
      '[' + tpl.brand + ']',
      tpl.header,
      tpl.caseNo + ' ' + j.case_no,
      t('jdStatementName') + ': ' + j.question,
      'A: ' + j.option_a + ' / B: ' + j.option_b,
      tpl.ruling + ': ' + j.order,
      fmt(tpl.jury, { n: j.jurors }),
      tpl.opinion + ': ' + j.comment,
      tpl.summary + ': ' + j.headline
    ];
    if (j.court_level >= 2) {
      lines.push(t('court' + j.court_level) + ' · ' + tpl.appealNote + ': ' + j.appeal_note);
    }
    lines.push(tpl.seal + ': ' + tpl.header);
    lines.push(t('jdFooter'));
    return lines.join('\n');
  }
  function wrapText(s, n) {
    s = String(s || '');
    var out = [];
    for (var i = 0; i < s.length && out.length < 3; i += n) out.push(s.slice(i, i + n));
    return out.length ? out : [''];
  }
  function judgmentSvg(j) {
    var tpl = j.tpl || judgmentTpl();
    var qLines = wrapText(j.question, 22);
    var yOrder = 118 + qLines.length * 34 + 10;
    var boxH = 90;
    var yJ = yOrder + boxH + 40;
    var cLines = wrapText(j.comment, 26);
    var yC = yJ + 50;
    var H = Math.max(470, yC + cLines.length * 28 + 70);
    var qSvg = qLines.map(function (ln, i) {
      return '<text x="40" y="' + (110 + i * 34) + '" font-size="24" font-weight="800" fill="#171614">' + xmlEsc(ln) + '</text>';
    }).join('');
    var cSvg = cLines.map(function (ln, i) {
      return '<text x="40" y="' + (yC + i * 28) + '" font-size="18" font-weight="600" fill="#6C6860">' + xmlEsc(ln) + '</text>';
    }).join('');
    var orderFont = String(j.order).length > 20 ? 22 : 30;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="' + H + '" viewBox="0 0 600 ' + H + '">' +
      '<rect width="600" height="100%" rx="28" fill="#FAF7F2"/>' +
      '<rect x="16" y="16" width="568" height="' + (H - 32) + '" rx="22" fill="none" stroke="#B97F00" stroke-width="2"/>' +
      '<text x="40" y="52" font-size="20" font-weight="900" fill="#B97F00">' + xmlEsc(tpl.header) + '</text>' +
      '<text x="40" y="78" font-size="13" font-weight="800" fill="#6C6860">' + xmlEsc(tpl.caseNo + ' ' + j.case_no) + '</text>' +
      '<text x="560" y="52" font-size="12" text-anchor="end" fill="#6C6860">' + xmlEsc(t('court' + j.court_level)) + '</text>' +
      qSvg +
      '<rect x="40" y="' + yOrder + '" width="520" height="' + boxH + '" rx="16" fill="#FFF7DF" stroke="#C98A00" stroke-opacity="0.28"/>' +
      '<text x="58" y="' + (yOrder + 26) + '" font-size="13" font-weight="700" fill="#B97F00">' + xmlEsc(tpl.ruling) + '</text>' +
      '<text x="58" y="' + (yOrder + 64) + '" font-size="' + orderFont + '" font-weight="900" fill="#171614">' + xmlEsc(j.order) + '</text>' +
      '<text x="40" y="' + yJ + '" font-size="16" font-weight="700" fill="#6C6860">' + xmlEsc(fmt(tpl.jury, { n: j.jurors }) + ' · A ' + j.pct_a + '% : B ' + j.pct_b + '%') + '</text>' +
      '<text x="40" y="' + (yJ + 24) + '" font-size="13" font-weight="800" fill="#B97F00">' + xmlEsc(tpl.opinion) + '</text>' +
      cSvg +
      '<text x="40" y="' + (H - 22) + '" font-size="13" font-weight="700" fill="#6C6860">' + xmlEsc(tpl.summary + ' · ' + tpl.brand) + '</text>' +
      '<circle cx="520" cy="' + (H - 48) + '" r="28" fill="none" stroke="#C0392B" stroke-width="3"/>' +
      '<text x="520" y="' + (H - 44) + '" font-size="11" font-weight="900" text-anchor="middle" fill="#C0392B">' + xmlEsc(tpl.seal) + '</text>' +
    '</svg>';
  }
  function judgmentCardHtml(j) {
    var tpl = j.tpl || judgmentTpl();
    return '<div class="jc-court">' + esc(tpl.header) + '</div>' +
      '<div class="jc-seal">⚖️</div>' +
      '<div class="jc-no">' + esc(tpl.caseNo) + ' ' + esc(j.case_no) + '</div>' +
      '<div class="jc-q">' + esc(j.question) + '</div>' +
      '<div class="jc-opt"><span class="side-tag A">A</span>' + esc(j.option_a) + '<br><span class="side-tag B">B</span>' + esc(j.option_b) + '</div>' +
      '<div class="jc-order"><small>' + esc(tpl.ruling) + '</small>' + esc(j.order) + '</div>' +
      '<div class="jc-courtline">' + esc(j.court_label) + '</div>' +
      '<div class="jc-meta">' + esc(fmt(tpl.jury, { n: j.jurors })) + ' · A ' + j.pct_a + '% : B ' + j.pct_b + '%</div>' +
      (j.appeal_note ? '<div class="jc-appeal">' + esc(tpl.appealNote) + ' — ' + esc(j.appeal_note) + '</div>' : '') +
      '<div class="jc-opinion"><small>' + esc(tpl.opinion) + '</small>' + esc(j.comment) + '</div>' +
      '<div class="jc-comment">' + esc(tpl.summary) + ' — ' + esc(j.headline) + '</div>' +
      '<div class="jc-stamp"><span>' + esc(tpl.header) + '</span><b>' + esc(tpl.seal) + '</b></div>';
  }
  function renderJudgment(c) {
    var j = judgmentFor(c);
    state.lastJudgment = j;
    $('judgmentCard').innerHTML = judgmentCardHtml(j);
    $('judgmentText').value = judgmentText(j);
    try {
      $('judgmentSvgLink').setAttribute('href', 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(judgmentSvg(j)));
      $('judgmentSvgLink').setAttribute('download', 'onesec-judgment-' + String(c.id).replace(/[^a-z0-9]/gi, '') + '.svg');
    } catch (e) {}
    return j;
  }
  function openJudgment(c) {
    if (!c) return;
    state.judgmentCaseId = c.id;
    renderJudgment(c);
    $('judgmentOverlay').classList.remove('hidden');
  }
  function legacyCopy(text, el) {
    try {
      if (el && el.tagName === 'TEXTAREA') {
        el.value = text;
        if (typeof el.focus === 'function') el.focus();
        if (typeof el.select === 'function') el.select();
      }
      if (global.document && typeof global.document.execCommand === 'function') global.document.execCommand('copy');
    } catch (e) {}
    toast(t('copyFallbackToast'));
  }
  function copyToClipboard(text, fallbackEl) {
    try {
      if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
        global.navigator.clipboard.writeText(text).then(
          function () { toast(t('judgmentCopyToast')); },
          function () { legacyCopy(text, fallbackEl); }
        );
        return;
      }
    } catch (e) {}
    legacyCopy(text, fallbackEl);
  }
  function copyJudgment() {
    var txt = $('judgmentText').value || '';
    if (!txt) return;
    copyToClipboard(txt, $('judgmentText'));
  }

  // ── ⑤ 오늘의 대법원 빅매치 (매일 밤 21:00 KST) ─────────────────────────────
  function msUntil21Kst(nowMs) {
    var kst = nowMs + 9 * 3600 * 1000;
    var dayStart = Math.floor(kst / 86400000) * 86400000;
    var target = dayStart + BIG_MATCH_HOUR_KST * 3600 * 1000;
    if (kst >= target) target += 86400000;
    return target - kst;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtCountdown(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    return pad2(Math.floor(s / 3600)) + ':' + pad2(Math.floor((s % 3600) / 60)) + ':' + pad2(s % 60);
  }
  function updateBigMatchTimer() {
    var now = Date.now();
    var ms = msUntil21Kst(now);
    var d = new Date(now + 9 * 3600 * 1000);
    var today = d.getUTCHours() < BIG_MATCH_HOUR_KST;
    var dayWord = today ? t('bigMatchDayToday') : t('bigMatchDayTomorrow');
    $('bigMatchTimer').textContent = fmt(t('bigMatchTimerTpl'), { day: dayWord, t: fmtCountdown(ms) });
  }
  function renderBigMatch() {
    var pick = DA.pickBigMatch(state.cases, Date.now());
    if (!pick) { $('bigMatchBanner').classList.add('hidden'); return; }
    state.bigMatchId = pick.id;
    var c = findCase(pick.id);
    $('bigMatchTag').textContent = t('bigMatchTag');
    $('bigMatchQ').textContent = c ? L(c, 'q') : '';
    updateBigMatchTimer();
    $('bigMatchBanner').classList.remove('hidden');
  }
  function jumpToBigMatch() {
    var idx = indexOfCase(state.bigMatchId);
    if (idx < 0) return;
    state.curIdx = idx;
    switchTab('judge');
    renderCase();
    try { if (typeof global.scrollTo === 'function') global.scrollTo(0, 0); } catch (e) {}
    toast(t('toastBigMatchJump'));
  }

  // ── ④ 내 판사 성향 카드 ────────────────────────────────────────────────────
  var PERSONA_KEYS = { ice: 'Ice', warm: 'Warm', balance: 'Balance', fire: 'Fire' };
  function personaText(p) {
    var k = PERSONA_KEYS[p && p.id] || 'Ice';
    return {
      id: p.id, emoji: p.emoji, total: p.total, a_rate: p.a_rate, match_pct: p.match_pct,
      name: t('personaName' + k), desc: t('personaDesc' + k), tag: t('personaTag' + k)
    };
  }
  function renderPersonaCard() {
    var total = state.stats.total || 0;
    var p = state.stats.persona || DA.computePersona(state.stats);
    if (total < PERSONA_PREVIEW_MIN || !p) {
      $('personaEmoji').textContent = '🔒';
      $('personaTitle').textContent = t('personaCardTitle');
      $('personaSub').textContent = fmt(t('personaLockedSubTpl'), { a: PERSONA_PREVIEW_MIN, b: PERSONA_FORMAL_MIN }) + fmt(t('personaNowTpl'), { n: total });
      $('btnPersona').textContent = fmt(t('btnPersonaLockedTpl'), { n: total, a: PERSONA_PREVIEW_MIN });
    } else {
      var pt = personaText(p);
      $('personaEmoji').textContent = pt.emoji;
      $('personaTitle').textContent = pt.name;
      $('personaSub').textContent = fmt(t('personaSubTpl'), {
        kind: total < PERSONA_FORMAL_MIN ? t('personaPreview') : t('personaFormal'),
        n: total, m: PERSONA_FORMAL_MIN
      });
      $('btnPersona').textContent = t('btnPersonaOpen');
    }
  }
  function personaShareString(p) {
    var pt = personaText(p);
    return fmt(t('personaShareTpl'), { emoji: pt.emoji, name: pt.name, desc: pt.desc, tag: pt.tag, total: pt.total, match: pt.match_pct });
  }
  function openPersona() {
    var total = state.stats.total || 0;
    var p = state.stats.persona || DA.computePersona(state.stats);
    if (total < PERSONA_PREVIEW_MIN || !p) {
      $('personaCardView').innerHTML = '<div class="persona-locked">' + esc(t('personaLockedTitle')) +
        '<div class="persona-locked-sub">' + fmt(t('personaLockedDescTpl'), { a: PERSONA_PREVIEW_MIN, n: total, b: PERSONA_FORMAL_MIN }) + '</div></div>';
      $('personaShareText').classList.add('hidden');
      $('personaShareBtn').disabled = true;
    } else {
      var pt = personaText(p);
      var formal = total >= PERSONA_FORMAL_MIN;
      $('personaCardView').innerHTML =
        '<div class="persona-result">' +
          '<div class="persona-result-emoji">' + pt.emoji + '</div>' +
          '<div class="persona-result-name">' + esc(pt.name) + '</div>' +
          '<div class="persona-result-badge">' + esc(formal ? t('personaFormal') : fmt(t('personaBadgePreviewTpl'), { b: PERSONA_FORMAL_MIN })) + '</div>' +
          '<div class="persona-result-desc">' + esc(pt.desc) + '</div>' +
          '<div class="persona-result-stats">' + esc(fmt(t('personaStatsTpl'), { n: pt.total, m: pt.match_pct, a: pt.a_rate })) + '</div>' +
          '<div class="persona-result-tag">' + esc(pt.tag) + '</div>' +
        '</div>';
      $('personaShareText').textContent = personaShareString(p);
      $('personaShareText').classList.add('hidden');
      $('personaShareBtn').disabled = false;
    }
    $('personaOverlay').classList.remove('hidden');
  }
  function sharePersona() {
    var p = state.stats.persona || DA.computePersona(state.stats);
    if (!p) return;
    var text = personaShareString(p);
    var url = SHARE_APP_URL;
    var box = $('personaShareText');
    box.textContent = text + '\n' + url;
    box.classList.remove('hidden');
    var mode = shareViaNativeOrCopy(t('personaShareTitle'), text, url);
    if (mode !== 'none') return;
    toast(t('personaShareHintToast'));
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
      setFormMsg(t('formMsgEmpty'), 'err');
      return;
    }
    setFormMsg(t('formMsgSubmitting'), null);
    DA.submitCase({ cat: cat, q: q, ctx: ctx, a: a, b: b, lang: state.lang }).then(function (d) {
      if (!d || !d.ok) {
        setFormMsg(t('formMsgFail'), 'err');
        return;
      }
      applyState(d.state);
      $('inQ').value = '';
      $('inCtx').value = '';
      $('inA').value = '';
      $('inB').value = '';
      setFormMsg(t('formMsgOk'), 'ok');
      switchTab('mine');
      toast(t('toastSubmitted'));
    }).catch(function () {
      setFormMsg(t('formMsgConn'), 'err');
    });
  }

  // ── 내 고민 (Poster) · 결과 공개 컷(10명/100명) ───────────────────────────
  function revealStage(total) {
    total = Number(total) || 0;
    if (total >= 100) return { key: 'final', label: t('revealFinal'), pct: 100, need: 0 };
    if (total >= 10) return { key: 'first', label: t('revealFirst'), pct: 100, need: 0 };
    return { key: 'pending', label: fmt(t('revealPendingTpl'), { n: total }), pct: Math.min(100, Math.round((total / 10) * 100)), need: 10 - total };
  }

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

  // ── 3심제: 심급 배지 · 항소/상고 플로우 ──────────────────────────────────
  function courtBadgeHtml(lv) {
    lv = Number(lv) || 1;
    if (lv < 1) lv = 1;
    if (lv > 3) lv = 3;
    return '<span class="court-badge court-' + lv + '">' + esc(t('court' + lv)) + '</span>';
  }
  function courtStatusHtml(c) {
    if (!c) return '';
    var lv = Number(c.courtLevel) || 1;
    if (c.finalized) {
      return c.reversed
        ? '<span class="court-status reversed">' + esc(t('badgeReverse3')) + '</span>'
        : '<span class="court-status affirmed">' + esc(t('badgeAffirm')) + '</span>';
    }
    if (lv === 2) {
      return c.reversed
        ? '<span class="court-status reversed">' + esc(t('badgeReverse2')) + '</span>'
        : '<span class="court-status progress">' + esc(t('badgeAppeal')) + '</span>';
    }
    return '';
  }
  function appealBoxHtml(c) {
    var lv = Number(c.courtLevel) || 1;
    var html = '<div class="appeal-box">' +
      '<div class="appeal-head">' + courtBadgeHtml(lv) + courtStatusHtml(c) + '</div>';
    if (lv >= 2 && c.appealNote) {
      html += '<div class="appeal-note-line"><b>' + esc(t('appealNoteLabel')) + '</b>' + esc(c.appealNote) + '</div>';
    }
    if (c.finalized) {
      html += '<div class="appeal-final">' + esc(c.reversed ? t('rulingReversed') : t('rulingAffirmed')) + '</div>' +
        '<button class="btn block" type="button" disabled>' + esc(t('btnNoMoreAppeal')) + '</button>';
    } else if (lv === 1) {
      html += '<button class="btn gold block" type="button" data-act="appeal" data-id="' + esc(c.id) + '">' + esc(t('btnAppeal')) + '</button>';
    } else {
      html += '<button class="btn gold block" type="button" data-act="appeal" data-id="' + esc(c.id) + '">' + esc(t('btnSupreme')) + '</button>';
    }
    html += '</div>';
    return html;
  }
  function openAppeal(caseId) {
    var c = findCase(caseId);
    if (!c) return;
    var lv = Number(c.courtLevel) || 1;
    if (c.finalized || lv >= 3) {
      toast(t('btnNoMoreAppeal'));
      return;
    }
    var nextLv = lv + 1;
    state.appealId = caseId;
    state.appealNoteDraft = '';
    $('appealBadge').textContent = nextLv === 2 ? t('btnAppeal') : t('btnSupreme');
    $('appealTitle').textContent = t('court' + nextLv);
    $('appealPrompt').textContent = nextLv === 2 ? t('appealPrompt2') : t('appealPrompt3');
    $('appealCaseTitle').textContent = L(c, 'q');
    $('appealNoteInput').value = '';
    $('appealMsg').textContent = '';
    $('appealFeeTitle').textContent = nextLv === 2 ? t('appealFeeTitle2') : t('appealFeeTitle3');
    $('appealFeeDesc').textContent = nextLv === 2 ? t('appealFeeDesc2') : t('appealFeeDesc3');
    $('appealPayBtn').textContent = nextLv === 2 ? t('appealFree2') : t('appealFree3');
    $('appealNextBtn').textContent = t('appealNext');
    $('appealStep1').classList.remove('hidden');
    $('appealFeeStep').classList.add('hidden');
    $('appealOverlay').classList.remove('hidden');
  }
  function closeAppeal() {
    state.appealId = null;
    state.appealNoteDraft = '';
    $('appealOverlay').classList.add('hidden');
  }
  function appealNext() {
    var c = findCase(state.appealId);
    if (!c) return;
    var note = String($('appealNoteInput').value || '').trim();
    if (!note) {
      $('appealMsg').textContent = t('appealEmpty');
      return;
    }
    $('appealMsg').textContent = '';
    state.appealNoteDraft = note.slice(0, 90);
    $('appealStep1').classList.add('hidden');
    $('appealFeeStep').classList.remove('hidden');
  }
  function appealConfirm() {
    var c = findCase(state.appealId);
    if (!c) return;
    var note = state.appealNoteDraft || '';
    if (!note) {
      $('appealMsg').textContent = t('appealEmpty');
      return;
    }
    var cid = c.id;
    DA.appeal(cid, note).then(function (r) {
      if (!r || !r.ok) {
        toast(t('btnNoMoreAppeal'));
        return;
      }
      $('appealOverlay').classList.add('hidden');
      state.appealId = null;
      state.appealNoteDraft = '';
      applyState(r.state);
      var updated = findCase(cid);
      if (state.tab === 'mine' && state.detailId === cid) openDetail(cid);
      toast(r.courtLevel >= 3 ? t('appealDone3') : t('appealDone2'));
      if (r.courtLevel >= 3 && updated) openJudgment(updated);   // 대법원 최종 판결문 자동 발급
    }).catch(function () { toast(t('toastConn')); });
  }

  function renderMine() {
    var list = mineCards();
    var el = $('mineList');
    if (!list.length) {
      el.innerHTML = '<div class="empty-card"><div class="empty-emoji">⚖️</div>' +
        '<div class="empty-title">' + esc(t('emptyMineTitle')) + '</div>' +
        '<p>' + t('emptyMineDesc') + '</p>' +
        '<button class="btn primary block" type="button" data-act="go-submit">' + esc(t('btnFirstCase')) + '</button></div>';
      renderPersonaCard();
      return;
    }
    el.innerHTML = list.map(function (c) {
      var open = isUnlocked(c.id);
      var rs = revealStage(c.total || 0);
      return '<div class="mine-card">' +
        '<div class="mine-meta"><span class="cat-pill">' + esc(L(c, 'cat')) + '</span>' +
          (c.pinned ? '<span class="pin-badge">' + esc(t('pinBadge')) + '</span>' : '') +
          '<span class="mine-date">' + fmtDate(c.created_at) + '</span></div>' +
        '<div class="mine-court">' + courtBadgeHtml(c.courtLevel) + courtStatusHtml(c) + '</div>' +
        '<div class="mine-q">' + esc(L(c, 'q')) + '</div>' +
        '<div class="mine-opt"><span class="side-tag A">A</span>' + esc(L(c, 'a')) + '</div>' +
        '<div class="mine-opt"><span class="side-tag B">B</span>' + esc(L(c, 'b')) + '</div>' +
        '<div class="reveal-line"><span class="reveal-badge ' + rs.key + '">' + esc(rs.label) + '</span>' +
          '<span class="reveal-count">' + esc(fmt(t('revealParticipantsTpl'), { n: Number(c.total) || 0 })) + '</span></div>' +
        (rs.key === 'pending'
          ? '<div class="reveal-bar"><div class="reveal-fill" style="width:' + rs.pct + '%"></div></div>' +
            '<button class="btn block" type="button" data-act="share-mine" data-id="' + esc(c.id) + '">' + esc(t('btnShareMine')) + '</button>'
          : '') +
        '<button class="btn ' + (open ? 'primary' : 'gold') + ' block" type="button" data-act="open" data-id="' + esc(c.id) + '">' +
          (open ? esc(t('btnOpenUnlocked')) : esc(t('btnOpenLocked')) + ' <small>' + esc(t('btnOpenLockedSub')) + '</small>') +
        '</button>' +
      '</div>';
    }).join('');
    renderPersonaCard();
  }

  function shareMine(caseId) {
    var c = findCase(caseId);
    if (!c) return;
    var url = shareUrlForCase(c);
    var tot = Number(c.total) || 0;
    var text = fmt(t('shareMineTpl'), { q: L(c, 'q'), a: L(c, 'a'), b: L(c, 'b'), tot: tot });
    var mode = shareViaNativeOrCopy(t('appTitle'), text, url);
    if (mode !== 'none') return;
    toast(t('shareMineToast'));
  }

  function openGate(caseId) {
    state.pendingCaseId = caseId;
    var c = findCase(caseId);
    $('gateCaseTitle').textContent = c ? L(c, 'q') : '';
    var rs = revealStage(c ? c.total : 0);
    $('gateStage').textContent = rs.label +
      (rs.key === 'pending' ? t('gateStagePendingSuffix')
        : (rs.key === 'first' ? t('gateStageFirstSuffix') : t('gateStageFinalSuffix')));
    var tks = getTickets();
    var tb = $('gateTicketBtn');
    tb.textContent = fmt(t('gateTicketBtnTpl'), { n: tks });
    tb.classList.toggle('hidden', tks <= 0);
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
        toast(t('toastAdFail'));
      } else {
        toast(t('toastAdNotFinished'));
      }
    });
  }

  function useTicketAndOpen() {
    var caseId = state.pendingCaseId;
    if (!caseId) return;
    var tks = getTickets();
    if (tks <= 0) {
      toast(t('toastNoTicket'));
      return;
    }
    setTickets(tks - 1);
    state.unlocked[caseId] = Date.now();
    saveUnlocked();
    closeGate();
    renderDaily();
    toast(t('toastTicketUsed'));
    openDetail(caseId);
  }

  function barRow(letter, text, pct, votes) {
    return '<div class="res-row ' + (letter === 'A' ? 'a' : 'b') + '">' +
      '<div class="res-top"><span class="side-tag ' + letter + '">' + letter + '</span>' +
        '<span class="res-text">' + esc(text) + '</span>' +
        '<span class="res-pct">' + pct + '%</span></div>' +
      '<div class="res-bar"><div class="res-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="res-votes">' + esc(fmt(t('detailVotesTpl'), { n: votes })) + '</div>' +
    '</div>';
  }

  function detailHtml(d) {
    var c = d.case;
    var srcBadge = d.source === 'supabase'
      ? '<span class="src-badge live">' + esc(t('srcLive')) + '</span>'
      : '<span class="src-badge local">' + esc(t('srcLocal')) + '</span>';
    var openNote = (RewardAd && RewardAd.isNoAdsPass && RewardAd.isNoAdsPass())
      ? t('openNotePass')
      : t('openNoteAd');
    var rs = revealStage(d.total_votes);

    var catRows = d.category_stats.map(function (g) {
      var isMine = g.cat === c.cat;
      return '<tr class="' + (isMine ? 'row-mine' : '') + '">' +
        '<td>' + esc(catLabel(g.cat)) + (isMine ? '<span class="my-dot">' + esc(t('detailMyCase')) + '</span>' : '') + '</td>' +
        '<td>' + g.cases + '</td>' +
        '<td>' + g.votes + '</td>' +
        '<td>' + esc(g.leader) + '</td></tr>';
    }).join('');

    var commentsHtml = d.comments.length
      ? d.comments.map(commentItemHtml).join('')
      : '<div class="comment-empty">' + esc(t('commentNone')) + '</div>';

    return '<div class="detail-card">' +
      '<div class="mine-meta"><span class="cat-pill">' + esc(L(c, 'cat')) + '</span>' + srcBadge +
        '<span class="reveal-badge ' + rs.key + '">' + esc(rs.label) + '</span></div>' +
      '<h2 class="detail-q">' + esc(L(c, 'q')) + '</h2>' +
      '<p class="detail-ctx">' + esc(L(c, 'ctx') || '') + '</p>' +

      '<div class="result-block">' +
        '<div class="result-head">' + esc(t('detailNational')) + ' <small>' + esc(fmt(t('detailTotalTpl'), { n: d.total_votes })) + '</small></div>' +
        barRow('A', L(c, 'a'), d.pct_a, c.votes_a) +
        barRow('B', L(c, 'b'), d.pct_b, c.votes_b) +
        '<div class="verdict-line">' + esc(d.verdict.headline) + '</div>' +
        '<p class="verdict-sub">' + esc(d.verdict.desc) + '</p>' +
        '<div class="compare-box">' + compareHtml(c, d.pct_a) + '</div>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-head">' + esc(t('detailCatStats')) + ' <small>' + esc(fmt(t('detailCatStatsSubTpl'), { n: state.cases.length, m: d.category_stats.length })) + '</small></div>' +
        '<table class="cat-table"><thead><tr><th>' + esc(t('detailThCat')) + '</th><th>' + esc(t('detailThCases')) + '</th><th>' + esc(t('detailThVotes')) + '</th><th>' + esc(t('detailThLead')) + '</th></tr></thead>' +
        '<tbody>' + catRows + '</tbody></table>' +
      '</div>' +

      '<div class="result-block">' +
        '<div class="result-head">' + esc(t('detailCommentsAll')) + ' <small>' + esc(fmt(t('detailCommentsCountTpl'), { n: d.comments.length })) + '</small></div>' +
        '<div class="comment-list">' + commentsHtml + '</div>' +
      '</div>' +

      '<button class="btn gold block" type="button" data-act="judgment" data-id="' + esc(c.id) + '" style="margin-top:12px;">' + esc(t('judgmentTitle')) + '</button>' +
      appealBoxHtml(c) +
      '<div class="detail-foot">' + esc(openNote) + '</div>' +
    '</div>';
  }

  function openDetail(caseId) {
    state.detailId = caseId;
    DA.getDetailedResult(caseId).then(function (d) {
      if (!d) { toast(t('toastCaseNotFound')); return; }
      state.lastDetail = d;
      $('mineListView').classList.add('hidden');
      $('detailView').classList.remove('hidden');
      $('detailContent').innerHTML = detailHtml(d);
    }).catch(function () { toast(t('toastDetailFail')); });
  }

  function backToMineList() {
    state.detailId = null;
    state.lastDetail = null;
    $('detailView').classList.add('hidden');
    $('mineListView').classList.remove('hidden');
    renderMine();
  }

  function openIap() {
    var note = $('iapNote');
    var iap = AdsConfig.iap || {};
    if (RewardAd && RewardAd.isNoAdsPass && RewardAd.isNoAdsPass()) {
      note.textContent = t('iapNoteActive');
    } else {
      note.innerHTML = fmt(t('iapNoteTestHtml'), { pid: esc(iap.productId || 'onesec_judge_noads_1100'), price: priceLabel() });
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
    renderBigMatch();
    renderPersonaCard();
    if (state.tab === 'judge') renderCase();
    if (state.tab === 'mine' && !state.detailId) renderMine();
    trackNewCases(state.cases);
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

    $('themeBtn').addEventListener('click', toggleTheme);
    $('notifyBtn').addEventListener('click', toggleNotify);
    $('notifyTestBtn').addEventListener('click', sendTestNotification);

    $('mineList').addEventListener('click', function (e) {
      var btn = e && e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-act]') : null;
      if (!btn) return;
      var act = btn.dataset ? btn.dataset.act : btn.getAttribute('data-act');
      var id = btn.dataset ? btn.dataset.id : btn.getAttribute('data-id');
      if (act === 'open' && id) requestDetail(id);
      else if (act === 'go-submit') switchTab('submit');
      else if (act === 'share-mine' && id) shareMine(id);
    });

    $('detailContent').addEventListener('click', function (e) {
      var btn = e && e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-act]') : null;
      if (!btn) return;
      var act = btn.dataset ? btn.dataset.act : btn.getAttribute('data-act');
      var id = btn.dataset ? btn.dataset.id : btn.getAttribute('data-id');
      if (act === 'judgment') openJudgment(findCase(id || state.detailId));
      else if (act === 'appeal') openAppeal(id || state.detailId);
    });

    // 3심제 항소·상고 시트
    $('appealNextBtn').addEventListener('click', appealNext);
    $('appealPayBtn').addEventListener('click', appealConfirm);
    $('appealCancelBtn').addEventListener('click', closeAppeal);

    $('gateWatchBtn').addEventListener('click', watchRewardAndOpen);
    $('gateLaterBtn').addEventListener('click', closeGate);
    $('gateIapBtn').addEventListener('click', openIap);
    $('gateTicketBtn').addEventListener('click', useTicketAndOpen);
    $('btnNoAdsPass').addEventListener('click', openIap);
    $('iapCloseBtn').addEventListener('click', function () { $('iapOverlay').classList.add('hidden'); });
    $('detailClose').addEventListener('click', backToMineList);

    // 판결문
    $('btnJudgment').addEventListener('click', function () {
      var c = state.cases[state.curIdx];
      if (c) openJudgment(c);
    });
    $('judgmentCopyBtn').addEventListener('click', copyJudgment);
    $('judgmentShareBtn').addEventListener('click', shareJudgment);
    $('judgmentCloseBtn').addEventListener('click', function () { $('judgmentOverlay').classList.add('hidden'); });

    // 성향 카드
    $('btnPersona').addEventListener('click', openPersona);
    $('personaShareBtn').addEventListener('click', sharePersona);
    $('personaCloseBtn').addEventListener('click', function () { $('personaOverlay').classList.add('hidden'); });

    // 빅매치 배너
    $('bigMatchBanner').addEventListener('click', jumpToBigMatch);

    // 언어 선택 칩 (KO / EN / JA / ES)
    $('langSwitch').addEventListener('click', function (e) {
      var btn = e && e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-lang]') : null;
      if (!btn) return;
      var lang = btn.dataset ? btn.dataset.lang : btn.getAttribute('data-lang');
      if (lang) setLang(lang);
    });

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
      if (!sub) return;
      if (RewardAd && typeof RewardAd.provider === 'function' && RewardAd.provider() === 'admob' && RewardAd.hasNativeAdMob && RewardAd.hasNativeAdMob()) {
        sub.textContent = t('gateWatchSubAdmob');
      } else {
        sub.textContent = fmt(t('gateWatchSubTestTpl'), { s: (AdsConfig.testWatchSeconds || 3) });
      }
    } catch (e) {}
  }

  function init() {
    state.lang = detectLang();
    state.theme = loadTheme();
    state.notify = loadNotify();
    if (DA.setLang) DA.setLang(state.lang);
    if (RewardAd && RewardAd.setLang) RewardAd.setLang(state.lang);
    bindEvents();
    applyI18n();
    applyProviderLabels();
    renderHint();
    renderStats();
    renderPersonaCard();
    renderBigMatch();
    DA.init().then(function () { return DA.loadState(); }).then(function (d) {
      applyState(d);
      if (!applyDeepLink()) renderCase();
      renderMine();
      startPolling();
    }).catch(function () {
      toast(t('toastConn'));
      renderHint();
      renderCase();
      renderMine();
    });
    setInterval(updateBigMatchTimer, 1000);
    registerServiceWorker();
  }

  // 테스트·디버그에서 상태를 들여다볼 수 있도록 노출
  global.OSJ = {
    state: state,
    I18N: I18N,
    I18N_IDS: I18N_IDS,
    LANGS: LANGS,
    switchTab: switchTab,
    requestDetail: requestDetail,
    openDetail: openDetail,
    backToMineList: backToMineList,
    renderMine: renderMine,
    renderCase: renderCase,
    refreshSilently: refreshSilently,
    renderDaily: renderDaily,
    renderBigMatch: renderBigMatch,
    renderPersonaCard: renderPersonaCard,
    jumpToBigMatch: jumpToBigMatch,
    openGate: openGate,
    useTicketAndOpen: useTicketAndOpen,
    openJudgment: openJudgment,
    shareUrlForCase: shareUrlForCase,
    getQueryParam: getQueryParam,
    applyDeepLink: applyDeepLink,
    shareCase: shareCase,
    shareMine: shareMine,
    sharePersona: sharePersona,
    shareJudgment: shareJudgment,
    SHARE_APP_URL: SHARE_APP_URL,
    renderJudgment: renderJudgment,
    judgmentCardHtml: judgmentCardHtml,
    judgmentFor: judgmentFor,
    judgmentSvg: judgmentSvg,
    judgmentText: judgmentText,
    openAppeal: openAppeal,
    closeAppeal: closeAppeal,
    appealBoxHtml: appealBoxHtml,
    courtBadgeHtml: courtBadgeHtml,
    courtStatusHtml: courtStatusHtml,
    openPersona: openPersona,
    revealStage: revealStage,
    isCloseRace: isCloseRace,
    setLang: setLang,
    matchLang: matchLang,
    fmt: fmt,
    t: t,
    L: L,
    catLabel: catLabel,
    toggleNotify: toggleNotify,
    sendTestNotification: sendTestNotification,
    notifyForCase: notifyForCase,
    openCaseById: openCaseById,
    toggleTheme: toggleTheme,
    applyTheme: applyTheme,
    DAILY_CAP: DAILY_CAP,
    TICKET_EVERY: TICKET_EVERY,
    MIN_VIEW_MS: MIN_VIEW_MS
  };

  init();
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
