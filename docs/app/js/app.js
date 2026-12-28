/*!
 * 1초 판결 (One-Sec Judge) — UI 컨트롤러
 *
 *  ▸ 판결하기 탭(Voter): 광고 코드/모달이 전혀 없다. 누르면 바로 다음 사건.
 *  ▸ 사연 올리기 탭: 내 고민 접수.
 *  ▸ 내 고민 탭(Poster): 상세 결과(전국 결과·유형별 통계·댓글 전체)는
 *      - 보상형 광고 1회 시청(RewardAd.showRewarded) → 잠금 해제 (이번 실행 동안 유지), 또는
 *      - 🎟 무료 열람권 1장 사용(남의 고민 10건 판결 시 1일 최대 1장 자동 적립), 또는
 *      - 인앱결제 슬롯 '광고 없이 바로 보기 · 상단 고정 (1,100원)' 패스 → 즉시 열람
 *
 *  ▸ v1.1 기능
 *      ① 진짜 법원 판결문 카드 발급 (순수 HTML/CSS + SVG 데이터 URL)
 *      ② ‘🔥 초접전! 박빙’ 배지(10%p 이하) + 1표 역전 토스트
 *      ③ 🌍 한국어/English/日本語 UI 전환 + ‘내 언어권 vs 글로벌’ 비교 바(로컬은 시드 글로벌 샘플)
 *      ④ ‘내 판사 성향’ 4유형 카드(미리보기 5건 · 정식 20건)
 *      ⑤ 매일 밤 21:00(KST) ‘오늘의 대법원 빅매치’ 상단 고정 배너 + 카운트다운
 *      + 9단계 법원 계급(대법원장), 1일 인정 판결 50건 상한, 결과 공개 컷(10명/100명)
 *
 *  ▸ v1.2 기능
 *      ① 3심제: 1심 지방법원 → 2심 고등법원 항소심(추가 변론 → 재심, 항소심 역전) → 3심 대법원 상고심
 *         (최후 변론 → 기각(원심 확정) / 파기환송 대역전 · 최종 확정 후 항소 불가 · 대법원 최종 판결문 자동 발급)
 *      ② 나라별 실제 법원 판결문 양식(대한민국 대법원 / SUPREME COURT VERDICT / 最高裁判所 / SENTENCIA / 最高法院 …)
 *      ③ 15개 주요 언어 UI 사전(ko,en,ja,zh-CN,zh-TW,es,pt,fr,de,id,vi,th,hi,ar,ru) + ar RTL 자동 전환
 *         + navigator.language 자동 감지 + 상단 15개 언어 드롭다운
 *      광고 원칙 유지: 판결하기 탭(Voter)은 1심·2심·3심 어디서나 광고 0개.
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
  var DAILY_CAP = 50;              // 1일 인정 판결 상한 (광클/꼼수 방지)
  var TICKET_EVERY = 10;           // 남의 고민 10건 판결 → 무료 열람권 1장 (1일 최대 1장)
  var MIN_VIEW_MS = 800;           // 0.8초 미만 초고속 연타는 인정 카운트 제외
  var PERSONA_PREVIEW_MIN = 5;     // 로컬 데모 미리보기 해금
  var PERSONA_FORMAL_MIN = 20;     // 정식 성향 카드 기준
  var BIG_MATCH_HOUR_KST = 21;     // 매일 밤 9시
  var SHARE_APP_URL = 'https://junamlee50-cmyk.github.io/one-sec-judge-app/app/';  // 공유용 LIVE 웹앱 주소(v1.3)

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

  // ── i18n (핵심 UI 문구 · 15개 주요 언어) ────────────────────────────────
  var LANGS = [
    { code: "ko", label: "한국어", flag: "🇰🇷" },
    { code: "en", label: "English", flag: "🇺🇸" },
    { code: "ja", label: "日本語", flag: "🇯🇵" },
    { code: "zh-CN", label: "简体中文", flag: "🇨🇳" },
    { code: "zh-TW", label: "繁體中文", flag: "🇹🇼" },
    { code: "es", label: "Español", flag: "🇪🇸" },
    { code: "pt", label: "Português", flag: "🇧🇷" },
    { code: "fr", label: "Français", flag: "🇫🇷" },
    { code: "de", label: "Deutsch", flag: "🇩🇪" },
    { code: "id", label: "Bahasa Indonesia", flag: "🇮🇩" },
    { code: "vi", label: "Tiếng Việt", flag: "🇻🇳" },
    { code: "th", label: "ไทย", flag: "🇹🇭" },
    { code: "hi", label: "हिन्दी", flag: "🇮🇳" },
    { code: "ar", label: "العربية", flag: "🇸🇦", rtl: true },
    { code: "ru", label: "Русский", flag: "🇷🇺" },
  ];
  var I18N = {
    "ko": {
      appTitle: "1초 판결",
      statVotes: "내 판결",
      statMatch: "다수 일치",
      statStreak: "연속 적중",
      statVoters: "참여자",
      tabJudge: "⚖️ 판결하기",
      tabSubmit: "✍️ 사연 올리기",
      tabMine: "📋 내 고민",
      btnShare: "공유 문구",
      btnNext: "다음 사건 →",
      formTitle: "내 고민·논쟁 올리기",
      formLead: "올린 사연은 사람들의 1초 판결을 받아요. 올린 사람만 보는 상세 결과(전국 결과·유형별 통계·댓글 전체)는 보상형 광고 1회로 열려요.",
      btnAddCase: "사건 접수하고 결과 보기",
      mineTitle: "내 고민",
      mineLead: "전국 결과 · 유형별 통계 · 댓글 전체는 보상형 광고 1회 시청 후 열려요. 판결 화면에는 광고가 없어요.",
      judgmentTitle: "📜 판결문 발급",
      hintLocal: "판결 화면 광고 0개 · 로컬 저장 모드(이 기기에만 저장)",
      hintLive: "실시간 DB 연결됨 · 판결 화면 광고 0개 · 친구를 초대해 함께 투표하세요",
      bigMatchTag: "🔥 오늘의 대법원 빅매치",
      court1: "1심 지방법원",
      court2: "2심 항소심",
      court3: "3심 대법원",
      badgeAppeal: "⚖️ 항소심 진행 중",
      badgeFinal: "🏛️ 최종 확정",
      badgeReverse2: "⚖️ 항소심 역전!",
      badgeReverse3: "💥 파기환송 대역전!",
      badgeAffirm: "⚖️ 기각 · 원심 확정",
      btnAppeal: "⚖️ 항소하기 · 2심 고등법원",
      btnSupreme: "🏛️ 상고하기 · 3심 대법원",
      btnNoMoreAppeal: "최종 확정 · 항소 불가",
      appealNoteLabel: "추가 변론",
      appealPrompt2: "억울한 점 한 줄 추가 변론을 적어 주세요.",
      appealPrompt3: "최후 추가 변론 한 줄을 적어 주세요.",
      appealFeeTitle2: "2심 항소 인지대",
      appealFeeDesc2: "보상형 광고 2회 또는 항소 인지대 500원 · 테스트 모드에서는 무료 체험으로 진행돼요. (모의 배심원 50명 추가 소환)",
      appealFeeTitle3: "3심 상고 인지대",
      appealFeeDesc3: "대법원 상고 인지대 1,100원 또는 친구 3명 초대 / 보상형 광고 3회 · 테스트 모드에서는 무료 체험으로 진행돼요. (모의 대법원 배심원 100명+ 추가 소환)",
      appealNext: "인지대 안내 보기",
      appealFree2: "무료 체험으로 항소 진행",
      appealFree3: "무료 체험으로 상고 진행",
      appealEmpty: "추가 변론을 한 줄 입력해 주세요.",
      appealDone2: "항소 접수 완료! 2심 고등법원에서 재심합니다.",
      appealDone3: "상고 접수 완료! 대법원이 최종 선고합니다.",
      rulingAffirmed: "기각 · 원심 확정",
      rulingReversed: "파기환송 · 대역전!",
      resultAgree: "다수결 일치!",
      resultDissent: "소신 판결!",
      resultFirst: "첫 판결 등록 완료!",
      jdAffirmed: "기각(원심 확정)",
      jdOverturned: "파기환송",
      jdHeader: "대한민국 대법원 판결문",
      jdBrand: "1초 판결 · 판결문",
      jdCaseNo: "사건번호",
      jdRuling: "주문",
      jdOpinion: "이유",
      jdJury: "배심원 {n}명",
      jdSeal: "직인",
      jdSummary: "한 줄 총평",
      jdHeadlineWin: "{w}안 {p}% 우세",
      jdOrderWin: "{w} 승소 ({p}%)",
      jdOrderTie: "동률 (A {pa}% : B {pb}%)",
      jdOrderNone: "표 없음 · 판결 대기",
      jdCommentWinner: "총 {n}표 중 {w}안이 다수의 선택을 받았습니다",
      jdCommentTie: "총 {n}표가 정확히 반으로 갈렸습니다",
      jdCommentNone: "첫 번째 1표를 기다리고 있습니다",
      jdFooter: "— 1초 판결 앱에서 1초 만에 판결받기",
      jdStatementName: "사건명",
      rank1: "시민 배심원",
      rank2: "재판연구원",
      rank3: "단독판사",
      rank4: "배석판사",
      rank5: "부장판사",
      rank6: "지방법원장",
      rank7: "고등법원장",
      rank8: "대법관",
      rank9: "대법원장",
      nextPrefix: "다음",
      needVotes: "판결 {n}건",
      needPct: "일치율 {p}%p",
      needDays: "활동 {d}일",
      dailyCapTpl: "오늘 인정 판결 {c}/{cap}",
      ticketTpl: "🎟 무료 열람권 {n}장",
      topRank: "최고 계급 달성!",
      topPctTpl: "상위 {p}% · ",
    },
    "en": {
      appTitle: "1-Sec Verdict",
      statVotes: "My Verdicts",
      statMatch: "Majority Match",
      statStreak: "Streak",
      statVoters: "Voters",
      tabJudge: "⚖️ Judge",
      tabSubmit: "✍️ Submit Case",
      tabMine: "📋 My Cases",
      btnShare: "Share",
      btnNext: "Next Case →",
      formTitle: "Submit Your Dilemma",
      formLead: "Your case gets 1-second verdicts from everyone. Detailed results (national results, category stats, all comments) open after 1 rewarded ad.",
      btnAddCase: "File the Case & View Result",
      mineTitle: "My Cases",
      mineLead: "National results · category stats · all comments open after 1 rewarded ad. The voting screen has zero ads.",
      judgmentTitle: "📜 Issue Judgment",
      hintLocal: "0 ads on the voting screen · Local mode (saved on this device)",
      hintLive: "Live DB connected · 0 ads on the voting screen · Invite friends to vote",
      bigMatchTag: "🔥 Today's Supreme Court Big Match",
      court1: "1st · District Court",
      court2: "2nd · Court of Appeals",
      court3: "3rd · Supreme Court",
      badgeAppeal: "⚖️ Appeal in Progress",
      badgeFinal: "🏛️ Final Ruling",
      badgeReverse2: "⚖️ OVERTURNED ON APPEAL!",
      badgeReverse3: "💥 OVERTURNED BY SUPREME COURT!",
      badgeAffirm: "⚖️ AFFIRMED · FINAL",
      btnAppeal: "⚖️ Appeal · High Court (2nd)",
      btnSupreme: "🏛️ Supreme Appeal · Supreme Court",
      btnNoMoreAppeal: "Final · No Further Appeal",
      appealNoteLabel: "Appeal Brief",
      appealPrompt2: "Add a one-line brief: why is this unfair?",
      appealPrompt3: "Add your final one-line brief to the Supreme Court.",
      appealFeeTitle2: "2nd-Instance Filing Fee",
      appealFeeDesc2: "2 rewarded ads or a 500 KRW fee · In test mode it goes ahead as a free trial. (50 simulated jurors are summoned)",
      appealFeeTitle3: "Supreme Court Filing Fee",
      appealFeeDesc3: "1,100 KRW fee, invite 3 friends, or 3 rewarded ads · In test mode it goes ahead as a free trial. (100+ simulated Supreme Court jurors are summoned)",
      appealNext: "Next: Fee Info",
      appealFree2: "Proceed Free Trial Appeal",
      appealFree3: "Proceed Free Trial Supreme Appeal",
      appealEmpty: "Please enter a one-line brief.",
      appealDone2: "Appeal filed! The High Court retries the case.",
      appealDone3: "Supreme appeal filed! The Supreme Court rules finally.",
      rulingAffirmed: "AFFIRMED · Original Ruling Stands",
      rulingReversed: "OVERTURNED · Remanded for Retrial!",
      resultAgree: "Majority Match!",
      resultDissent: "Independent Call!",
      resultFirst: "First Verdict Recorded!",
      jdAffirmed: "AFFIRMED",
      jdOverturned: "OVERTURNED",
      jdHeader: "SUPREME COURT VERDICT",
      jdBrand: "1-SEC VERDICT · JUDGMENT",
      jdCaseNo: "CASE NO.",
      jdRuling: "RULING",
      jdOpinion: "OPINION",
      jdJury: "JURY OF {n}",
      jdSeal: "JURY SEAL",
      jdSummary: "ONE-LINE SUMMARY",
      jdHeadlineWin: "{w} leads with {p}%",
      jdOrderWin: "{w} WINS ({p}%)",
      jdOrderTie: "TIE (A {pa}% : B {pb}%)",
      jdOrderNone: "NO VOTES · PENDING",
      jdCommentWinner: "Out of {n} votes, option {w} received the majority.",
      jdCommentTie: "All {n} votes split exactly in half.",
      jdCommentNone: "Waiting for the very first vote.",
      jdFooter: "— Get a verdict in 1 second on 1-Sec Verdict",
      jdStatementName: "CASE TITLE",
      rank1: "Citizen Juror",
      rank2: "Judicial Researcher",
      rank3: "Trial Judge",
      rank4: "Associate Judge",
      rank5: "Chief Judge",
      rank6: "District Court Chief",
      rank7: "High Court Chief",
      rank8: "Supreme Court Justice",
      rank9: "Chief Justice",
      nextPrefix: "Next",
      needVotes: "{n} verdicts",
      needPct: "{p}%p match",
      needDays: "{d} active days",
      dailyCapTpl: "Today's counted verdicts {c}/{cap}",
      ticketTpl: "🎟 Free passes {n}",
      topRank: "Highest rank reached!",
      topPctTpl: "Top {p}% · ",
    },
    "ja": {
      appTitle: "1秒判決",
      statVotes: "私の判決",
      statMatch: "多数一致",
      statStreak: "連続的中",
      statVoters: "参加者",
      tabJudge: "⚖️ 判決する",
      tabSubmit: "✍️ 投稿する",
      tabMine: "📋 私の悩み",
      btnShare: "共有文",
      btnNext: "次の事件 →",
      formTitle: "悩み・議論を投稿",
      formLead: "投稿した事件はみんなの1秒判決を受けます。詳細結果(全国結果・類型別統計・全コメント)はリワード広告1回で解放されます。",
      btnAddCase: "事件を受理して結果を見る",
      mineTitle: "私の悩み",
      mineLead: "全国結果・類型別統計・全コメントはリワード広告1回の視聴後に解放されます。判決画面には広告がありません。",
      judgmentTitle: "📜 判決文を発行",
      hintLocal: "判決画面広告0個 · ローカル保存モード(この端末のみ)",
      hintLive: "リアルタイムDB接続 · 判決画面広告0個 · 友達を招待して投票",
      bigMatchTag: "🔥 今日の最高裁ビッグマッチ",
      court1: "1審 地方裁判所",
      court2: "2審 控訴審",
      court3: "3審 最高裁判所",
      badgeAppeal: "⚖️ 控訴審 進行中",
      badgeFinal: "🏛️ 最終確定",
      badgeReverse2: "⚖️ 控訴審で逆転!",
      badgeReverse3: "💥 破棄差戻しの大逆転!",
      badgeAffirm: "⚖️ 棄却・原審確定",
      btnAppeal: "⚖️ 控訴する · 2審 高等裁判所",
      btnSupreme: "🏛️ 上告する · 3審 最高裁判所",
      btnNoMoreAppeal: "最終確定 · 上訴不可",
      appealNoteLabel: "追加弁論",
      appealPrompt2: "不服な点を一行の追加弁論で書いてください。",
      appealPrompt3: "最高裁への最後の追加弁論を一行で。",
      appealFeeTitle2: "2審 控訴手数料",
      appealFeeDesc2: "リワード広告2回または控訴手数料500ウォン · テストモードでは無料体験で進行します。(模擬陪審員50名を追加招集)",
      appealFeeTitle3: "3審 上告手数料",
      appealFeeDesc3: "最高裁 上告手数料1,100ウォンまたは友達3人招待／リワード広告3回 · テストモードでは無料体験で進行します。(模擬大法院陪審員100名+を追加招集)",
      appealNext: "手数料案内へ",
      appealFree2: "無料体験で控訴を進める",
      appealFree3: "無料体験で上告を進める",
      appealEmpty: "追加弁論を一行入力してください。",
      appealDone2: "控訴受理完了! 2審 高等裁判所で再審します。",
      appealDone3: "上告受理完了! 最高裁判所が最終宣告します。",
      rulingAffirmed: "棄却 · 原審確定",
      rulingReversed: "破棄差戻し · 大逆転!",
      resultAgree: "多数決一致!",
      resultDissent: "独自の判決!",
      resultFirst: "初判決を登録完了!",
      jdAffirmed: "棄却(原審確定)",
      jdOverturned: "破棄差戻し",
      jdHeader: "最高裁判所 判決書",
      jdBrand: "1秒判決 · 判決文",
      jdCaseNo: "事件番号",
      jdRuling: "主文",
      jdOpinion: "理由",
      jdJury: "陪審員 {n}名",
      jdSeal: "判決印",
      jdSummary: "ひと言総評",
      jdHeadlineWin: "{w}案 {p}% 優勢",
      jdOrderWin: "{w} 勝訴 ({p}%)",
      jdOrderTie: "同率 (A {pa}% : B {pb}%)",
      jdOrderNone: "票なし · 判決待ち",
      jdCommentWinner: "全{n}票のうち{w}案が多数の支持を受けました。",
      jdCommentTie: "全{n}票がちょうど半々に分かれました。",
      jdCommentNone: "最初の1票を待っています。",
      jdFooter: "— 1秒判決アプリで1秒で判決を",
      jdStatementName: "事件名",
      rank1: "市民陪審員",
      rank2: "裁判研究官",
      rank3: "単独判事",
      rank4: "陪席判事",
      rank5: "部長判事",
      rank6: "地方裁判所長",
      rank7: "高等裁判所長",
      rank8: "大法官",
      rank9: "大法院長",
      nextPrefix: "次は",
      needVotes: "判決{n}件",
      needPct: "一致率{p}%p",
      needDays: "活動{d}日",
      dailyCapTpl: "本日の認定判決 {c}/{cap}",
      ticketTpl: "🎟 無料閲覧券 {n}枚",
      topRank: "最高位に到達!",
      topPctTpl: "上位{p}% · ",
    },
    "zh-CN": {
      appTitle: "1秒判决",
      statVotes: "我的判决",
      statMatch: "多数一致",
      statStreak: "连续命中",
      statVoters: "参与者",
      tabJudge: "⚖️ 判决",
      tabSubmit: "✍️ 提交故事",
      tabMine: "📋 我的烦恼",
      btnShare: "分享文案",
      btnNext: "下一案件 →",
      formTitle: "提交你的烦恼·争论",
      formLead: "你提交的故事会得到大家的1秒判决。只有上传者能看到的详细结果（全国结果·分类统计·全部评论）看1次激励广告后即可打开。",
      btnAddCase: "提交案件并查看结果",
      mineTitle: "我的烦恼",
      mineLead: "全国结果·分类统计·全部评论看1次激励广告后打开。判决画面没有广告。",
      judgmentTitle: "📜 出具判决书",
      hintLocal: "判决画面广告0个 · 本地存储模式（仅存于本设备）",
      hintLive: "实时数据库已连接 · 判决画面广告0个 · 邀请朋友一起投票",
      bigMatchTag: "🔥 今日最高法院大对决",
      court1: "一审 地方法院",
      court2: "二审 上诉审",
      court3: "三审 最高法院",
      badgeAppeal: "⚖️ 上诉审进行中",
      badgeFinal: "🏛️ 最终确定",
      badgeReverse2: "⚖️ 上诉审逆转!",
      badgeReverse3: "💥 撤销发回大逆转!",
      badgeAffirm: "⚖️ 驳回 · 维持原判",
      btnAppeal: "⚖️ 上诉 · 二审 高等法院",
      btnSupreme: "🏛️ 上告 · 三审 最高法院",
      btnNoMoreAppeal: "最终确定 · 不可上诉",
      appealNoteLabel: "追加辩论",
      appealPrompt2: "请用一行追加辩论写下你觉得冤枉的地方。",
      appealPrompt3: "请写下给最高法院的最后一行追加辩论。",
      appealFeeTitle2: "二审上诉费",
      appealFeeDesc2: "2次激励广告或500韩元上诉费 · 测试模式下以免免费体验进行。(追加召集50名模拟陪审员)",
      appealFeeTitle3: "三审上告费",
      appealFeeDesc3: "最高法院上告费1,100韩元或邀请3位朋友／3次激励广告 · 测试模式下免费体验进行。(追加召集100名以上模拟大法院陪审员)",
      appealNext: "查看费用说明",
      appealFree2: "免费体验进行上诉",
      appealFree3: "免费体验进行上告",
      appealEmpty: "请输入一行追加辩论。",
      appealDone2: "上诉已受理！二审高等法院重新审理。",
      appealDone3: "上告已受理！最高法院作出最终宣判。",
      rulingAffirmed: "驳回 · 维持原判",
      rulingReversed: "撤销发回 · 大逆转!",
      resultAgree: "与多数一致!",
      resultDissent: "坚守己见的判决!",
      resultFirst: "首次判决已登记!",
      jdAffirmed: "驳回(维持原判)",
      jdOverturned: "撤销发回",
      jdHeader: "最高法院判决书",
      jdBrand: "1秒判决 · 判决书",
      jdCaseNo: "案号",
      jdRuling: "主文",
      jdOpinion: "理由",
      jdJury: "陪审员 {n}名",
      jdSeal: "印章",
      jdSummary: "一句话总评",
      jdHeadlineWin: "{w} 方 {p}% 领先",
      jdOrderWin: "{w} 胜诉 ({p}%)",
      jdOrderTie: "平局 (A {pa}% : B {pb}%)",
      jdOrderNone: "暂无票数 · 等待判决",
      jdCommentWinner: "共{n}票中，{w}方获得多数支持。",
      jdCommentTie: "{n}票正好分成一半。",
      jdCommentNone: "正在等待第一票。",
      jdFooter: "— 在1秒判决App上1秒获得判决",
      jdStatementName: "案件名称",
      rank1: "市民陪审员",
      rank2: "审判研究员",
      rank3: "独任法官",
      rank4: "陪席法官",
      rank5: "庭长法官",
      rank6: "地方法院院长",
      rank7: "高等法院院长",
      rank8: "大法官",
      rank9: "大法院院长",
      nextPrefix: "下一级",
      needVotes: "判决{n}件",
      needPct: "一致率{p}%p",
      needDays: "活跃{d}天",
      dailyCapTpl: "今日有效判决 {c}/{cap}",
      ticketTpl: "🎟 免费查看券 {n}张",
      topRank: "达成最高等级!",
      topPctTpl: "前{p}% · ",
    },
    "zh-TW": {
      appTitle: "1秒判決",
      statVotes: "我的判決",
      statMatch: "多數一致",
      statStreak: "連續命中",
      statVoters: "參與者",
      tabJudge: "⚖️ 判決",
      tabSubmit: "✍️ 提交故事",
      tabMine: "📋 我的煩惱",
      btnShare: "分享文案",
      btnNext: "下一案件 →",
      formTitle: "提交你的煩惱·爭論",
      formLead: "你提交的故事會得到大家的1秒判決。只有上傳者能看到的詳細結果（全國結果·分類統計·全部留言）看1次獎勵廣告後即可打開。",
      btnAddCase: "提交案件並查看結果",
      mineTitle: "我的煩惱",
      mineLead: "全國結果·分類統計·全部留言看1次獎勵廣告後打開。判決畫面沒有廣告。",
      judgmentTitle: "📜 出具判決書",
      hintLocal: "判決畫面廣告0個 · 本地儲存模式（僅存於本裝置）",
      hintLive: "即時資料庫已連線 · 判決畫面廣告0個 · 邀請朋友一起投票",
      bigMatchTag: "🔥 今日最高法院大對決",
      court1: "一審 地方法院",
      court2: "二審 上訴審",
      court3: "三審 最高法院",
      badgeAppeal: "⚖️ 上訴審進行中",
      badgeFinal: "🏛️ 最終確定",
      badgeReverse2: "⚖️ 上訴審逆轉!",
      badgeReverse3: "💥 撤銷發回大逆轉!",
      badgeAffirm: "⚖️ 駁回 · 維持原判",
      btnAppeal: "⚖️ 上訴 · 二審 高等法院",
      btnSupreme: "🏛️ 上告 · 三審 最高法院",
      btnNoMoreAppeal: "最終確定 · 不可上訴",
      appealNoteLabel: "追加辯論",
      appealPrompt2: "請用一行追加辯論寫下你覺得冤枉的地方。",
      appealPrompt3: "請寫下給最高法院的最後一行追加辯論。",
      appealFeeTitle2: "二審上訴費",
      appealFeeDesc2: "2次獎勵廣告或500韓元上訴費 · 測試模式下以免費體驗進行。(追加召集50名模擬陪審員)",
      appealFeeTitle3: "三審上告費",
      appealFeeDesc3: "最高法院上告費1,100韓元或邀請3位朋友／3次獎勵廣告 · 測試模式下免費體驗進行。(追加召集100名以上模擬大法院陪審員)",
      appealNext: "查看費用說明",
      appealFree2: "免費體驗進行上訴",
      appealFree3: "免費體驗進行上告",
      appealEmpty: "請輸入一行追加辯論。",
      appealDone2: "上訴已受理！二審高等法院重新審理。",
      appealDone3: "上告已受理！最高法院作出最終宣判。",
      rulingAffirmed: "駁回 · 維持原判",
      rulingReversed: "撤銷發回 · 大逆轉!",
      resultAgree: "與多數一致!",
      resultDissent: "堅守己見的判決!",
      resultFirst: "首次判決已登記!",
      jdAffirmed: "駁回(維持原判)",
      jdOverturned: "撤銷發回",
      jdHeader: "最高法院判決書",
      jdBrand: "1秒判決 · 判決書",
      jdCaseNo: "案號",
      jdRuling: "主文",
      jdOpinion: "理由",
      jdJury: "陪審員 {n}名",
      jdSeal: "印章",
      jdSummary: "一句話總評",
      jdHeadlineWin: "{w} 方 {p}% 領先",
      jdOrderWin: "{w} 勝訴 ({p}%)",
      jdOrderTie: "平局 (A {pa}% : B {pb}%)",
      jdOrderNone: "暫無票數 · 等待判決",
      jdCommentWinner: "共{n}票中，{w}方獲得多數支持。",
      jdCommentTie: "{n}票正好分成一半。",
      jdCommentNone: "正在等待第一票。",
      jdFooter: "— 在1秒判決App上1秒獲得判決",
      jdStatementName: "案件名稱",
      rank1: "市民陪審員",
      rank2: "審判研究員",
      rank3: "獨任法官",
      rank4: "陪席法官",
      rank5: "庭長法官",
      rank6: "地方法院院長",
      rank7: "高等法院院長",
      rank8: "大法官",
      rank9: "大法院院長",
      nextPrefix: "下一級",
      needVotes: "判決{n}件",
      needPct: "一致率{p}%p",
      needDays: "活躍{d}天",
      dailyCapTpl: "今日有效判決 {c}/{cap}",
      ticketTpl: "🎟 免費查看券 {n}張",
      topRank: "達成最高等級!",
      topPctTpl: "前{p}% · ",
    },
    "es": {
      appTitle: "Veredicto en 1 Seg",
      statVotes: "Mis Veredictos",
      statMatch: "Coincidencia",
      statStreak: "Racha",
      statVoters: "Votantes",
      tabJudge: "⚖️ Juzgar",
      tabSubmit: "✍️ Enviar Caso",
      tabMine: "📋 Mis Casos",
      btnShare: "Compartir",
      btnNext: "Siguiente caso →",
      formTitle: "Envía tu Dilema",
      formLead: "Tu caso recibe veredictos de 1 segundo de todos. Los resultados detallados (resultados nacionales, estadísticas por categoría, todos los comentarios) se abren tras 1 anuncio con recompensa.",
      btnAddCase: "Presentar el caso y ver resultado",
      mineTitle: "Mis Casos",
      mineLead: "Resultados nacionales · estadísticas por categoría · todos los comentarios se abren tras 1 anuncio con recompensa. La pantalla de votación no tiene anuncios.",
      judgmentTitle: "📜 Emitir Sentencia",
      hintLocal: "0 anuncios en la pantalla de votación · Modo local (guardado en este dispositivo)",
      hintLive: "BD en vivo conectada · 0 anuncios en votación · Invita a amigos a votar",
      bigMatchTag: "🔥 Gran Duelo del Tribunal Supremo",
      court1: "1.ª · Tribunal de Distrito",
      court2: "2.ª · Apelación",
      court3: "3.ª · Tribunal Supremo",
      badgeAppeal: "⚖️ Apelación en curso",
      badgeFinal: "🏛️ Sentencia firme",
      badgeReverse2: "⚖️ ¡REVOCADO EN APELACIÓN!",
      badgeReverse3: "💥 ¡ANULADO Y REENVIADO!",
      badgeAffirm: "⚖️ CONFIRMADA · FIRME",
      btnAppeal: "⚖️ Apelar · 2.ª Sala",
      btnSupreme: "🏛️ Casación · Tribunal Supremo",
      btnNoMoreAppeal: "Firme · No cabe recurso",
      appealNoteLabel: "Alegato adicional",
      appealPrompt2: "Escribe en una línea por qué es injusto.",
      appealPrompt3: "Escribe tu último alegato de una línea.",
      appealFeeTitle2: "Tasa de apelación (2.ª)",
      appealFeeDesc2: "2 anuncios con recompensa o tasa de 500 KRW · En modo prueba se hace como prueba gratuita. (Se convocan 50 jurados simulados)",
      appealFeeTitle3: "Tasa de casación (3.ª)",
      appealFeeDesc3: "1.100 KRW, invita a 3 amigos o 3 anuncios con recompensa · En modo prueba gratis. (100+ jurados simulados del Supremo)",
      appealNext: "Ver info de tasa",
      appealFree2: "Apelar en prueba gratuita",
      appealFree3: "Casación en prueba gratuita",
      appealEmpty: "Escribe un alegato de una línea.",
      appealDone2: "¡Apelación presentada! La 2.ª instancia revisa el caso.",
      appealDone3: "¡Casación presentada! El Supremo decide en firme.",
      rulingAffirmed: "CONFIRMADA · Firme el fallo previo",
      rulingReversed: "ANULADO Y REENVIADO · ¡Giro total!",
      resultAgree: "¡Coincide con la mayoría!",
      resultDissent: "¡Voto de convicción!",
      resultFirst: "¡Primer veredicto registrado!",
      jdAffirmed: "CONFIRMADA",
      jdOverturned: "ANULADO",
      jdHeader: "SENTENCIA DEL TRIBUNAL",
      jdBrand: "VEREDICTO 1 SEG · SENTENCIA",
      jdCaseNo: "EXPEDIENTE",
      jdRuling: "FALLO",
      jdOpinion: "MOTIVOS",
      jdJury: "JURADO DE {n}",
      jdSeal: "SELLO",
      jdSummary: "RESUMEN EN UNA LÍNEA",
      jdHeadlineWin: "{w} gana con {p}%",
      jdOrderWin: "{w} GANA ({p}%)",
      jdOrderTie: "EMPATE (A {pa}% : B {pb}%)",
      jdOrderNone: "SIN VOTOS · PENDIENTE",
      jdCommentWinner: "De {n} votos, la opción {w} obtuvo la mayoría.",
      jdCommentTie: "Los {n} votos se dividieron exactamente en dos.",
      jdCommentNone: "Esperando el primer voto.",
      jdFooter: "— Recibe un veredicto en 1 segundo",
      jdStatementName: "TÍTULO DEL CASO",
      rank1: "Jurado Ciudadano",
      rank2: "Investigador Judicial",
      rank3: "Juez Único",
      rank4: "Juez Asociado",
      rank5: "Juez Presidente",
      rank6: "Presidente de Distrito",
      rank7: "Presidente de Apelaciones",
      rank8: "Magistrado Supremo",
      rank9: "Presidente del Supremo",
      nextPrefix: "Siguiente",
      needVotes: "{n} veredictos",
      needPct: "+{p}%p coincidencia",
      needDays: "{d} días activos",
      dailyCapTpl: "Veredictos de hoy {c}/{cap}",
      ticketTpl: "🎟 Pases gratis {n}",
      topRank: "¡Rango máximo alcanzado!",
      topPctTpl: "Top {p}% · ",
    },
    "pt": {
      appTitle: "Veredito em 1 Seg",
      statVotes: "Meus Vereditos",
      statMatch: "Concordância",
      statStreak: "Sequência",
      statVoters: "Votantes",
      tabJudge: "⚖️ Julgar",
      tabSubmit: "✍️ Enviar Caso",
      tabMine: "📋 Meus Casos",
      btnShare: "Compartilhar",
      btnNext: "Próximo caso →",
      formTitle: "Envie seu Dilema",
      formLead: "Seu caso recebe vereditos de 1 segundo de todos. Os resultados detalhados (resultado nacional, estatísticas por categoria, todos os comentários) abrem após 1 anúncio premiado.",
      btnAddCase: "Registrar o caso e ver resultado",
      mineTitle: "Meus Casos",
      mineLead: "Resultado nacional · estatísticas por categoria · todos os comentários abrem após 1 anúncio premiado. A tela de votação não tem anúncios.",
      judgmentTitle: "📜 Emitir Sentença",
      hintLocal: "0 anúncios na tela de votação · Modo local (salvo neste dispositivo)",
      hintLive: "BD ao vivo conectada · 0 anúncios na votação · Convide amigos para votar",
      bigMatchTag: "🔥 Grande Duelo do Supremo Hoje",
      court1: "1ª · Tribunal de Distrito",
      court2: "2ª · Apelação",
      court3: "3ª · Supremo Tribunal",
      badgeAppeal: "⚖️ Apelação em andamento",
      badgeFinal: "🏛️ Decisão final",
      badgeReverse2: "⚖️ VIRADA NA APELAÇÃO!",
      badgeReverse3: "💥 ANULADO E DEVOLVIDO!",
      badgeAffirm: "⚖️ MANTIDA · FINAL",
      btnAppeal: "⚖️ Recorrer · 2ª Instância",
      btnSupreme: "🏛️ Recurso ao Supremo",
      btnNoMoreAppeal: "Final · Sem recurso",
      appealNoteLabel: "Alegato adicional",
      appealPrompt2: "Escreva em uma linha por que é injusto.",
      appealPrompt3: "Escreva seu último alegato em uma linha.",
      appealFeeTitle2: "Taxa de apelação (2ª)",
      appealFeeDesc2: "2 anúncios premiados ou taxa de 500 KRW · No modo teste segue como teste grátis. (50 jurados simulados são convocados)",
      appealFeeTitle3: "Taxa de recurso ao Supremo",
      appealFeeDesc3: "1.100 KRW, convide 3 amigos ou 3 anúncios premiados · No modo teste grátis. (100+ jurados simulados do Supremo)",
      appealNext: "Ver taxa",
      appealFree2: "Recorrer em teste grátis",
      appealFree3: "Recurso ao Supremo em teste grátis",
      appealEmpty: "Digite um alegato de uma linha.",
      appealDone2: "Apelação registrada! A 2ª instância reexamina o caso.",
      appealDone3: "Recurso ao Supremo registrado! O Supremo decide em definitivo.",
      rulingAffirmed: "MANTIDA · Decisão anterior confirmada",
      rulingReversed: "ANULADO E DEVOLVIDO · Grande virada!",
      resultAgree: "Concordou com a maioria!",
      resultDissent: "Convicção própria!",
      resultFirst: "Primeiro veredito registrado!",
      jdAffirmed: "MANTIDA",
      jdOverturned: "ANULADO",
      jdHeader: "GLOBAL COURT VERDICT",
      jdBrand: "VEREDITO 1 SEG · SENTENÇA",
      jdCaseNo: "PROCESSO Nº",
      jdRuling: "DISPOSITIVO",
      jdOpinion: "FUNDAMENTAÇÃO",
      jdJury: "JÚRI DE {n}",
      jdSeal: "SELO",
      jdSummary: "RESUMO EM UMA LINHA",
      jdHeadlineWin: "{w} vence com {p}%",
      jdOrderWin: "{w} VENCE ({p}%)",
      jdOrderTie: "EMPATE (A {pa}% : B {pb}%)",
      jdOrderNone: "SEM VOTOS · PENDENTE",
      jdCommentWinner: "De {n} votos, a opção {w} recebeu a maioria.",
      jdCommentTie: "Os {n} votos se dividiram exatamente ao meio.",
      jdCommentNone: "Aguardando o primeiro voto.",
      jdFooter: "— Receba um veredito em 1 segundo",
      jdStatementName: "TÍTULO DO CASO",
      rank1: "Jurado Cidadão",
      rank2: "Pesquisador Judicial",
      rank3: "Juiz Singular",
      rank4: "Juiz Associado",
      rank5: "Juiz Chefe",
      rank6: "Presidente do Tribunal de Distrito",
      rank7: "Presidente do Tribunal de Apelação",
      rank8: "Ministro do Supremo",
      rank9: "Presidente do Supremo",
      nextPrefix: "Próximo",
      needVotes: "{n} vereditos",
      needPct: "+{p}%p concordância",
      needDays: "{d} dias ativos",
      dailyCapTpl: "Vereditos contados hoje {c}/{cap}",
      ticketTpl: "🎟 Passes grátis {n}",
      topRank: "Patente máxima alcançada!",
      topPctTpl: "Top {p}% · ",
    },
    "fr": {
      appTitle: "Verdict en 1 Sec",
      statVotes: "Mes Verdicts",
      statMatch: "Accord majoritaire",
      statStreak: "Série",
      statVoters: "Votants",
      tabJudge: "⚖️ Juger",
      tabSubmit: "✍️ Soumettre",
      tabMine: "📋 Mes Dossiers",
      btnShare: "Partager",
      btnNext: "Affaire suivante →",
      formTitle: "Soumettez votre Dilemme",
      formLead: "Votre cas reçoit des verdicts en 1 seconde. Les résultats détaillés (résultats nationaux, stats par catégorie, tous les commentaires) s’ouvrent après 1 pub récompensée.",
      btnAddCase: "Déposer le cas et voir le résultat",
      mineTitle: "Mes Dossiers",
      mineLead: "Résultats nationaux · stats par catégorie · tous les commentaires s’ouvrent après 1 pub récompensée. L’écran de vote est sans publicité.",
      judgmentTitle: "📜 Émettre le Jugement",
      hintLocal: "0 pub sur l’écran de vote · Mode local (enregistré sur cet appareil)",
      hintLive: "BD en direct connectée · 0 pub sur le vote · Invitez vos amis à voter",
      bigMatchTag: "🔥 Grand Duel de la Cour Suprême",
      court1: "1re · Tribunal de District",
      court2: "2e · Appel",
      court3: "3e · Cour Suprême",
      badgeAppeal: "⚖️ Appel en cours",
      badgeFinal: "🏛️ Décision définitive",
      badgeReverse2: "⚖️ RENVERSÉ EN APPEL !",
      badgeReverse3: "💥 CASSÉ ET RENVOYÉ !",
      badgeAffirm: "⚖️ CONFIRMÉ · DÉFINITIF",
      btnAppeal: "⚖️ Faire appel · 2e degré",
      btnSupreme: "🏛️ Pourvoi · Cour Suprême",
      btnNoMoreAppeal: "Définitif · Sans recours",
      appealNoteLabel: "Plaidoyer supplémentaire",
      appealPrompt2: "Écrivez en une ligne pourquoi c’est injuste.",
      appealPrompt3: "Votre dernier plaidoyer en une ligne.",
      appealFeeTitle2: "Frais d’appel (2e)",
      appealFeeDesc2: "2 pubs récompensées ou 500 KRW de frais · En mode test, essai gratuit. (50 jurés simulés convoqués)",
      appealFeeTitle3: "Frais de pourvoi (3e)",
      appealFeeDesc3: "1 100 KRW, 3 amis invités ou 3 pubs récompensées · En mode test gratuit. (100+ jurés simulés de la Cour suprême)",
      appealNext: "Voir les frais",
      appealFree2: "Appel en essai gratuit",
      appealFree3: "Pourvoi en essai gratuit",
      appealEmpty: "Saisissez un plaidoyer d’une ligne.",
      appealDone2: "Appel déposé ! Le 2e degré réexamine l’affaire.",
      appealDone3: "Pourvoi déposé ! La Cour suprême tranche définitivement.",
      rulingAffirmed: "CONFIRMÉ · Décision confirmée",
      rulingReversed: "CASSÉ ET RENVOYÉ · Renversement total !",
      resultAgree: "D’accord avec la majorité !",
      resultDissent: "Verdict de conviction !",
      resultFirst: "Premier verdict enregistré !",
      jdAffirmed: "CONFIRMÉ",
      jdOverturned: "CASSÉ",
      jdHeader: "GLOBAL COURT VERDICT",
      jdBrand: "VERDICT 1 SEC · JUGEMENT",
      jdCaseNo: "DOSSIER N°",
      jdRuling: "DISPOSITIF",
      jdOpinion: "MOTIFS",
      jdJury: "JURY DE {n}",
      jdSeal: "SCEAU",
      jdSummary: "RÉSUMÉ EN UNE LIGNE",
      jdHeadlineWin: "{w} mène avec {p}%",
      jdOrderWin: "{w} L’EMPORTE ({p}%)",
      jdOrderTie: "ÉGALITÉ (A {pa}% : B {pb}%)",
      jdOrderNone: "AUCUN VOTE · EN ATTENTE",
      jdCommentWinner: "Sur {n} votes, l’option {w} a obtenu la majorité.",
      jdCommentTie: "Les {n} votes se sont partagés exactement en deux.",
      jdCommentNone: "En attente du premier vote.",
      jdFooter: "— Obtenez un verdict en 1 seconde",
      jdStatementName: "INTITULÉ",
      rank1: "Juré Citoyen",
      rank2: "Attaché de Recherche",
      rank3: "Juge Unique",
      rank4: "Juge Assesseur",
      rank5: "Juge en Chef",
      rank6: "Président du Tribunal",
      rank7: "Président de la Cour d’appel",
      rank8: "Conseiller Suprême",
      rank9: "Premier Président",
      nextPrefix: "Suivant",
      needVotes: "{n} verdicts",
      needPct: "+{p} pts d’accord",
      needDays: "{d} jours actifs",
      dailyCapTpl: "Verdicts comptés aujourd’hui {c}/{cap}",
      ticketTpl: "🎟 Pass gratuits {n}",
      topRank: "Rang suprême atteint !",
      topPctTpl: "Top {p}% · ",
    },
    "de": {
      appTitle: "1-Sek-Urteil",
      statVotes: "Meine Urteile",
      statMatch: "Mehrheits-Übereinstimmung",
      statStreak: "Serie",
      statVoters: "Wähler",
      tabJudge: "⚖️ Urteilen",
      tabSubmit: "✍️ Fall einreichen",
      tabMine: "📋 Meine Fälle",
      btnShare: "Teilen",
      btnNext: "Nächster Fall →",
      formTitle: "Reiche deinen Streitfall ein",
      formLead: "Dein Fall erhält 1-Sekunden-Urteile von allen. Detaillierte Ergebnisse (landesweite Ergebnisse, Kategorie-Statistiken, alle Kommentare) öffnen sich nach 1 Rewarded-Ad.",
      btnAddCase: "Fall einreichen und Ergebnis ansehen",
      mineTitle: "Meine Fälle",
      mineLead: "Landesweite Ergebnisse · Kategorie-Statistiken · alle Kommentare öffnen nach 1 Rewarded-Ad. Der Abstimmungsbildschirm hat keine Werbung.",
      judgmentTitle: "📜 Urteil ausstellen",
      hintLocal: "0 Werbung auf dem Abstimmungsbildschirm · Lokaler Modus (nur auf diesem Gerät)",
      hintLive: "Live-DB verbunden · 0 Werbung beim Urteilen · Lade Freunde zum Abstimmen ein",
      bigMatchTag: "🔥 Heutiges Supreme-Court-Duell",
      court1: "1. Instanz · Bezirksgericht",
      court2: "2. Instanz · Berufung",
      court3: "3. Instanz · Oberstes Gericht",
      badgeAppeal: "⚖️ Berufung läuft",
      badgeFinal: "🏛️ Rechtskräftig",
      badgeReverse2: "⚖️ IN DER BERUFUNG GEKIPPT!",
      badgeReverse3: "💥 AUFGEHOBEN UND ZURÜCKVERWIESEN!",
      badgeAffirm: "⚖️ BESTÄTIGT · RECHTSKRÄFTIG",
      btnAppeal: "⚖️ Berufung · 2. Instanz",
      btnSupreme: "🏛️ Revision · Oberstes Gericht",
      btnNoMoreAppeal: "Rechtskräftig · Kein Rechtsmittel",
      appealNoteLabel: "Zusatzplädoyer",
      appealPrompt2: "Schreibe in einer Zeile, warum das unfair ist.",
      appealPrompt3: "Dein letztes Zusatzplädoyer in einer Zeile.",
      appealFeeTitle2: "Berufungsgebühr (2. Instanz)",
      appealFeeDesc2: "2 Rewarded-Ads oder 500 KRW Gebühr · Im Testmodus als kostenlose Probe. (50 simulierte Geschworene geladen)",
      appealFeeTitle3: "Revisionsgebühr (3. Instanz)",
      appealFeeDesc3: "1.100 KRW, 3 Freunde einladen oder 3 Rewarded-Ads · Im Testmodus kostenlos. (100+ simulierte Supreme-Court-Geschworene)",
      appealNext: "Gebühr ansehen",
      appealFree2: "Berufung als kostenlose Probe",
      appealFree3: "Revision als kostenlose Probe",
      appealEmpty: "Bitte einzeiliges Plädoyer eingeben.",
      appealDone2: "Berufung eingereicht! Die 2. Instanz prüft neu.",
      appealDone3: "Revision eingereicht! Das höchste Gericht entscheidet endgültig.",
      rulingAffirmed: "BESTÄTIGT · Vorinstanz bestätigt",
      rulingReversed: "AUFGEHOBEN & ZURÜCKVERWIESEN · Riesen-Comeback!",
      resultAgree: "Mehrheit getroffen!",
      resultDissent: "Eigene Überzeugung!",
      resultFirst: "Erstes Urteil gespeichert!",
      jdAffirmed: "BESTÄTIGT",
      jdOverturned: "AUFGEHOBEN",
      jdHeader: "GLOBAL COURT VERDICT",
      jdBrand: "1-SEK-URTEIL · BESCHEID",
      jdCaseNo: "AZ.",
      jdRuling: "TENOR",
      jdOpinion: "GRÜNDE",
      jdJury: "GESCHWORENE: {n}",
      jdSeal: "SIEGEL",
      jdSummary: "FAZIT IN EINER ZEILE",
      jdHeadlineWin: "{w} vorn mit {p}%",
      jdOrderWin: "{w} GEWINNT ({p}%)",
      jdOrderTie: "GLEICHSTAND (A {pa}% : B {pb}%)",
      jdOrderNone: "KEINE STIMMEN · AUSSTEHEND",
      jdCommentWinner: "Von {n} Stimmen erhielt Option {w} die Mehrheit.",
      jdCommentTie: "Die {n} Stimmen teilten sich genau hälftig.",
      jdCommentNone: "Warte auf die erste Stimme.",
      jdFooter: "— In 1 Sekunde ein Urteil erhalten",
      jdStatementName: "FALLBEZEICHNUNG",
      rank1: "Bürgerlicher Geschworener",
      rank2: "Justizforschungsreferent",
      rank3: "Einzelrichter",
      rank4: "Beisitzender Richter",
      rank5: "Vorsitzender Richter",
      rank6: "Bezirksgerichtspräsident",
      rank7: "Berufungsgerichtspräsident",
      rank8: "Bundesrichter",
      rank9: "Oberster Gerichtspräsident",
      nextPrefix: "Nächstes",
      needVotes: "{n} Urteile",
      needPct: "+{p}%p Übereinstimmung",
      needDays: "{d} aktive Tage",
      dailyCapTpl: "Heutige gültige Urteile {c}/{cap}",
      ticketTpl: "🎟 Gratis-Pässe {n}",
      topRank: "Höchster Rang erreicht!",
      topPctTpl: "Top {p}% · ",
    },
    "id": {
      appTitle: "Vonis 1 Detik",
      statVotes: "Vonis Saya",
      statMatch: "Kecocokan Mayoritas",
      statStreak: "Beruntun",
      statVoters: "Pemilih",
      tabJudge: "⚖️ Putuskan",
      tabSubmit: "✍️ Kirim Kasus",
      tabMine: "📋 Kasus Saya",
      btnShare: "Bagikan",
      btnNext: "Kasus berikutnya →",
      formTitle: "Kirim Dilema Kamu",
      formLead: "Kasusmu mendapat vonis 1 detik dari semua orang. Hasil detail (hasil nasional, statistik kategori, semua komentar) terbuka setelah 1 iklan berhadiah.",
      btnAddCase: "Ajukan Kasus & Lihat Hasil",
      mineTitle: "Kasus Saya",
      mineLead: "Hasil nasional · statistik kategori · semua komentar terbuka setelah 1 iklan berhadiah. Layar voting tanpa iklan.",
      judgmentTitle: "📜 Terbitkan Putusan",
      hintLocal: "0 iklan di layar voting · Mode lokal (tersimpan di perangkat ini)",
      hintLive: "DB langsung terhubung · 0 iklan saat voting · Ajak teman ikut memilih",
      bigMatchTag: "🔥 Duel Mahkamah Agung Hari Ini",
      court1: "Tingkat 1 · Pengadilan Negeri",
      court2: "Tingkat 2 · Banding",
      court3: "Tingkat 3 · Mahkamah Agung",
      badgeAppeal: "⚖️ Banding berlangsung",
      badgeFinal: "🏛️ Putusan final",
      badgeReverse2: "⚖️ TERBALIK DI BANDING!",
      badgeReverse3: "💥 DIBATALKAN & DIKEMBALIKAN!",
      badgeAffirm: "⚖️ DITOLAK · PUTUSAN TETAP",
      btnAppeal: "⚖️ Banding · Tingkat 2",
      btnSupreme: "🏛️ Kasasi · Mahkamah Agung",
      btnNoMoreAppeal: "Final · Tidak bisa banding",
      appealNoteLabel: "Pembelaan tambahan",
      appealPrompt2: "Tulis satu baris kenapa ini tidak adil.",
      appealPrompt3: "Tulis pembelaan terakhirmu satu baris.",
      appealFeeTitle2: "Biaya banding (tingkat 2)",
      appealFeeDesc2: "2 iklan berhadiah atau biaya 500 KRW · Di mode uji gratis. (50 juri simulasi dipanggil)",
      appealFeeTitle3: "Biaya kasasi (tingkat 3)",
      appealFeeDesc3: "1.100 KRW, undang 3 teman, atau 3 iklan berhadiah · Di mode uji gratis. (100+ juri simulasi Mahkamah Agung)",
      appealNext: "Lihat info biaya",
      appealFree2: "Lanjut banding uji gratis",
      appealFree3: "Lanjut kasasi uji gratis",
      appealEmpty: "Masukkan pembelaan satu baris.",
      appealDone2: "Banding diajukan! Tingkat 2 memeriksa ulang.",
      appealDone3: "Kasasi diajukan! Mahkamah Agung memutus final.",
      rulingAffirmed: "DITOLAK · Putusan sebelumnya tetap",
      rulingReversed: "DIBATALKAN & DIKEMBALIKAN · Terbalik total!",
      resultAgree: "Cocok dengan mayoritas!",
      resultDissent: "Putusan keyakinan sendiri!",
      resultFirst: "Vonis pertama tercatat!",
      jdAffirmed: "DITOLAK",
      jdOverturned: "DIBATALKAN",
      jdHeader: "GLOBAL COURT VERDICT",
      jdBrand: "VONIS 1 DETIK · PUTUSAN",
      jdCaseNo: "NO. PERKARA",
      jdRuling: "AMAR PUTUSAN",
      jdOpinion: "PERTIMBANGAN",
      jdJury: "JURI {n} ORANG",
      jdSeal: "CAP",
      jdSummary: "RINGKASAN SATU BARIS",
      jdHeadlineWin: "{w} unggul {p}%",
      jdOrderWin: "{w} MENANG ({p}%)",
      jdOrderTie: "SERI (A {pa}% : B {pb}%)",
      jdOrderNone: "BELUM ADA SUARA",
      jdCommentWinner: "Dari {n} suara, opsi {w} mendapat mayoritas.",
      jdCommentTie: "{n} suara terbagi tepat dua.",
      jdCommentNone: "Menunggu suara pertama.",
      jdFooter: "— Dapat vonis dalam 1 detik",
      jdStatementName: "JUDUL PERKARA",
      rank1: "Juri Warga",
      rank2: "Peneliti Peradilan",
      rank3: "Hakim Tunggal",
      rank4: "Hakim Anggota",
      rank5: "Hakim Ketua",
      rank6: "Ketua PN",
      rank7: "Ketua PT",
      rank8: "Hakim Agung",
      rank9: "Ketua Mahkamah Agung",
      nextPrefix: "Berikutnya",
      needVotes: "{n} vonis",
      needPct: "kecocokan {p}%p",
      needDays: "{d} hari aktif",
      dailyCapTpl: "Vonis dihitung hari ini {c}/{cap}",
      ticketTpl: "🎟 Tiket gratis {n}",
      topRank: "Peringkat tertinggi tercapai!",
      topPctTpl: "Top {p}% · ",
    },
    "vi": {
      appTitle: "Phán Quyết 1 Giây",
      statVotes: "Phán quyết của tôi",
      statMatch: "Khớp đa số",
      statStreak: "Chuỗi trúng",
      statVoters: "Người bình chọn",
      tabJudge: "⚖️ Phán quyết",
      tabSubmit: "✍️ Gửi vụ việc",
      tabMine: "📋 Vụ việc của tôi",
      btnShare: "Chia sẻ",
      btnNext: "Vụ tiếp theo →",
      formTitle: "Gửi Tình Huống Tranh Cãi",
      formLead: "Vụ việc của bạn nhận phán quyết 1 giây từ mọi người. Kết quả chi tiết (kết quả toàn quốc, thống kê theo loại, toàn bộ bình luận) mở sau 1 quảng cáo có thưởng.",
      btnAddCase: "Nộp vụ việc & Xem kết quả",
      mineTitle: "Vụ việc của tôi",
      mineLead: "Kết quả toàn quốc · thống kê theo loại · toàn bộ bình luận mở sau 1 quảng cáo có thưởng. Màn hình bình chọn không có quảng cáo.",
      judgmentTitle: "📜 Phát hành bản án",
      hintLocal: "0 quảng cáo trên màn hình bình chọn · Chế độ cục bộ (lưu trên thiết bị này)",
      hintLive: "Đã kết nối DB trực tiếp · 0 quảng cáo khi bình chọn · Mời bạn bè cùng bình chọn",
      bigMatchTag: "🔥 Đại Chiến Tòa Tối Cao Hôm Nay",
      court1: "Sơ thẩm · Tòa án Cấp huyện",
      court2: "Phúc thẩm",
      court3: "Giám đốc thẩm · Tòa Tối cao",
      badgeAppeal: "⚖️ Đang phúc thẩm",
      badgeFinal: "🏛️ Chung thẩm",
      badgeReverse2: "⚖️ LẬT NGƯỢC PHÚC THẨM!",
      badgeReverse3: "💥 HỦY VÀ GIAO XÉT LẠI!",
      badgeAffirm: "⚖️ BÁC KHÁNG CÁO · GIỮ NGUYÊN",
      btnAppeal: "⚖️ Kháng cáo · Phúc thẩm",
      btnSupreme: "⚖️ Kháng nghị · Tòa Tối cao",
      btnNoMoreAppeal: "Chung thẩm · Không kháng cáo nữa",
      appealNoteLabel: "Lời biện hộ bổ sung",
      appealPrompt2: "Viết một dòng vì sao bạn thấy oan.",
      appealPrompt3: "Viết lời biện hộ cuối cùng trong một dòng.",
      appealFeeTitle2: "Án phí phúc thẩm",
      appealFeeDesc2: "2 quảng cáo có thưởng hoặc phí 500 KRW · Ở chế độ thử nghiệm miễn phí. (Triệu tập 50 bồi thẩm viên mô phỏng)",
      appealFeeTitle3: "Án phí kháng nghị",
      appealFeeDesc3: "1.100 KRW, mời 3 bạn bè hoặc 3 quảng cáo có thưởng · Ở chế độ thử nghiệm miễn phí. (Triệu tập 100+ bồi thẩm viên Tòa Tối cao mô phỏng)",
      appealNext: "Xem phí",
      appealFree2: "Kháng cáo dùng thử miễn phí",
      appealFree3: "Kháng nghị dùng thử miễn phí",
      appealEmpty: "Nhập một dòng biện hộ.",
      appealDone2: "Đã kháng cáo! Phúc thẩm xét xử lại.",
      appealDone3: "Đã kháng nghị! Tòa Tối cao tuyên quyết định cuối cùng.",
      rulingAffirmed: "BÁC · Giữ nguyên phán quyết trước",
      rulingReversed: "HỦY VÀ GIAO XÉT LẠI · Lật ngược hoàn toàn!",
      resultAgree: "Khớp đa số!",
      resultDissent: "Phán quyết theo chính kiến!",
      resultFirst: "Đã ghi nhận phán quyết đầu tiên!",
      jdAffirmed: "GIỮ NGUYÊN",
      jdOverturned: "HỦY ÁN",
      jdHeader: "GLOBAL COURT VERDICT",
      jdBrand: "PHÁN QUYẾT 1 GIÂY · BẢN ÁN",
      jdCaseNo: "SỐ VỤ ÁN",
      jdRuling: "PHẦN QUYẾT ĐỊNH",
      jdOpinion: "LÝ DO",
      jdJury: "BỒI THẨM ĐOÀN {n} NGƯỜI",
      jdSeal: "ẤN",
      jdSummary: "TÓM TẮT MỘT DÒNG",
      jdHeadlineWin: "{w} dẫn trước {p}%",
      jdOrderWin: "{w} THẮNG ({p}%)",
      jdOrderTie: "HÒA (A {pa}% : B {pb}%)",
      jdOrderNone: "CHƯA CÓ PHIẾU · CHỜ PHÁN QUYẾT",
      jdCommentWinner: "Trong {n} phiếu, phương án {w} chiếm đa số.",
      jdCommentTie: "{n} phiếu chia đúng đôi.",
      jdCommentNone: "Đang chờ phiếu bầu đầu tiên.",
      jdFooter: "— Nhận phán quyết trong 1 giây",
      jdStatementName: "TÊN VỤ ÁN",
      rank1: "Bồi thẩm viên công dân",
      rank2: "Nghiên cứu viên tư pháp",
      rank3: "Thẩm phán đơn",
      rank4: "Thẩm phán phối hợp",
      rank5: "Chánh tòa",
      rank6: "Chánh án cấp tỉnh",
      rank7: "Chánh án cấp cao",
      rank8: "Thẩm phán Tòa Tối cao",
      rank9: "Chánh án Tòa Tối cao",
      nextPrefix: "Tiếp theo",
      needVotes: "{n} phán quyết",
      needPct: "khớp {p}%p",
      needDays: "{d} ngày hoạt động",
      dailyCapTpl: "Phán quyết tính hôm nay {c}/{cap}",
      ticketTpl: "🎟 Vé xem miễn phí {n}",
      topRank: "Đạt cấp bậc cao nhất!",
      topPctTpl: "Top {p}% · ",
    },
    "th": {
      appTitle: "คำพิพากษา 1 วินาที",
      statVotes: "คำตัดสินของฉัน",
      statMatch: "ตรงกับส่วนใหญ่",
      statStreak: "ต่อเนื่อง",
      statVoters: "ผู้โหวต",
      tabJudge: "⚖️ ตัดสิน",
      tabSubmit: "✍️ ส่งเรื่องราว",
      tabMine: "📋 เรื่องของฉัน",
      btnShare: "แชร์ข้อความ",
      btnNext: "เรื่องถัดไป →",
      formTitle: "ส่งเรื่องราวของคุณ",
      formLead: "เรื่องของคุณจะได้รับคำพิพากษา 1 วินาทีจากทุกคน ผลลัพธ์ละเอียด (ผลทั่วประเทศ สถิติตามหมวด ความคิดเห็นทั้งหมด) เปิดหลังจากดูโฆษณารับรางวัล 1 ครั้ง",
      btnAddCase: "ยื่นเรื่องและดูผลลัพธ์",
      mineTitle: "เรื่องของฉัน",
      mineLead: "ผลทั่วประเทศ · สถิติตามหมวด · ความคิดเห็นทั้งหมดเปิดหลังจากดูโฆษณารับรางวัล 1 ครั้ง หน้าจอตัดสินไม่มีโฆษณา",
      judgmentTitle: "📜 ออกคำพิพากษา",
      hintLocal: "หน้าจอตัดสินมีโฆษณา 0 ชิ้น · โหมดบันทึกในเครื่อง (เก็บเฉพาะเครื่องนี้)",
      hintLive: "เชื่อมต่อฐานข้อมูลเรียลไทม์ · หน้าจอตัดสินมีโฆษณา 0 ชิ้น · ชวนเพื่อนมาลงคะแนน",
      bigMatchTag: "🔥 ศึกใหญ่ศาลสูงสุดวันนี้",
      court1: "ชั้นต้น · ศาลจังหวัด",
      court2: "อุทธรณ์",
      court3: "ชั้นฎีกา · ศาลสูงสุด",
      badgeAppeal: "⚖️ กำลังพิจารณาอุทธรณ์",
      badgeFinal: "🏛️ คำพิพากษาถึงที่สุด",
      badgeReverse2: "⚖️ พลิกคำพิพากษาในการอุทธรณ์!",
      badgeReverse3: "💥 กลับคำพิพากษาพลิกเกม!",
      badgeAffirm: "⚖️ ยกคำร้อง · ยืนตามศาลล่าง",
      btnAppeal: "⚖️ อุทธรณ์ · ชั้นอุทธรณ์",
      btnSupreme: "🏛️ ฎีกา · ศาลสูงสุด",
      btnNoMoreAppeal: "ถึงที่สุด · อุทธรณ์ไม่ได้แล้ว",
      appealNoteLabel: "คำแถลงเพิ่มเติม",
      appealPrompt2: "เขียนหนึ่งบรรทัดว่าทำไมคุณรู้สึกไม่ยุติธรรม",
      appealPrompt3: "เขียนคำแถลงสุดท้ายหนึ่งบรรทัด",
      appealFeeTitle2: "ค่าธรรมเนียมอุทธรณ์",
      appealFeeDesc2: "ดูโฆษณารับรางวัล 2 ครั้ง หรือค่าธรรมเนียม 500 วอน · โหมดทดสอบทดลองฟรี (เรียกคณะลูกขุนจำลอง 50 คน)",
      appealFeeTitle3: "ค่าธรรมเนียมฎีกา",
      appealFeeDesc3: "ค่าธรรมเนียม 1,100 วอน หรือชวนเพื่อน 3 คน / ดูโฆษณารับรางวัล 3 ครั้ง · โหมดทดสอบทดลองฟรี (เรียกคณะลูกขุนศาลสูงสุดจำลอง 100+ คน)",
      appealNext: "ดูค่าธรรมเนียม",
      appealFree2: "ดำเนินการอุทธรณ์แบบทดลองฟรี",
      appealFree3: "ดำเนินการฎีกาแบบทดลองฟรี",
      appealEmpty: "กรุณากรอกคำแถลงหนึ่งบรรทัด",
      appealDone2: "ยื่นอุทธรณ์แล้ว! ศาลอุทธรณ์พิจารณาใหม่",
      appealDone3: "ยื่นฎีกาแล้ว! ศาลสูงสุดมีคำพิพากษาถึงที่สุด",
      rulingAffirmed: "ยกคำร้อง · ยืนตามคำพิพากษาเดิม",
      rulingReversed: "กลับคำพิพากษา · พลิกเกมครั้งใหญ่!",
      resultAgree: "ตรงกับเสียงส่วนใหญ่!",
      resultDissent: "ตัดสินตามความเชื่อมั่น!",
      resultFirst: "บันทึกคำตัดสินแรกแล้ว!",
      jdAffirmed: "ยืนตามศาลล่าง",
      jdOverturned: "กลับคำพิพากษา",
      jdHeader: "GLOBAL COURT VERDICT",
      jdBrand: "คำพิพากษา 1 วินาที · คำพิพากษา",
      jdCaseNo: "เลขคดี",
      jdRuling: "คำวินิจฉัย",
      jdOpinion: "เหตุผล",
      jdJury: "คณะลูกขุน {n} คน",
      jdSeal: "ตราประทับ",
      jdSummary: "สรุปหนึ่งบรรทัด",
      jdHeadlineWin: "{w} นำด้วย {p}%",
      jdOrderWin: "ฝ่าย {w} ชนะ ({p}%)",
      jdOrderTie: "เสมอ (A {pa}% : B {pb}%)",
      jdOrderNone: "ยังไม่มีคะแนน · รอคำพิพากษา",
      jdCommentWinner: "จาก {n} คะแนน ตัวเลือก {w} ได้เสียงส่วนใหญ่",
      jdCommentTie: "คะแนน {n} เสียงแบ่งครึ่งพอดี",
      jdCommentNone: "รอคะแนนเสียงแรก",
      jdFooter: "— รับคำพิพากษาใน 1 วินาที",
      jdStatementName: "ชื่อคดี",
      rank1: "คณะลูกขุนประชาชน",
      rank2: "นักวิจัยคดี",
      rank3: "ผู้พิพากษาคนเดียว",
      rank4: "ผู้พิพากษาร่วม",
      rank5: "ผู้พิพากษาหัวหน้าคณะ",
      rank6: "อธิบดีศาลจังหวัด",
      rank7: "อธิบดีศาลอุทธรณ์",
      rank8: "ตุลาการศาลสูงสุด",
      rank9: "ประธานศาลสูงสุด",
      nextPrefix: "ต่อไป",
      needVotes: "ตัดสิน {n} เรื่อง",
      needPct: "ตรงกัน {p}%p",
      needDays: "ใช้งาน {d} วัน",
      dailyCapTpl: "คำตัดสินที่นับวันนี้ {c}/{cap}",
      ticketTpl: "🎟 ตั๋วดูฟรี {n} ใบ",
      topRank: "ถึงขั้นสูงสุดแล้ว!",
      topPctTpl: "อันดับ {p}% · ",
    },
    "hi": {
      appTitle: "1-सेकंड फ़ैसला",
      statVotes: "मेरे फ़ैसले",
      statMatch: "बहुमत मेल",
      statStreak: "लगातार सही",
      statVoters: "मतदाता",
      tabJudge: "⚖️ फ़ैसला करें",
      tabSubmit: "✍️ किस्सा भेजें",
      tabMine: "📋 मेरे मामले",
      btnShare: "शेयर करें",
      btnNext: "अगला मामला →",
      formTitle: "अपनी उलझन भेजें",
      formLead: "आपकी कहानी पर सबसे 1-सेकंड के फ़ैसले मिलते हैं। विस्तृत परिणाम (राष्ट्रीय परिणाम, श्रेणी आँकड़े, सभी टिप्पणियाँ) 1 रिवॉर्डेड विज्ञापन के बाद खुलते हैं।",
      btnAddCase: "मामला दर्ज करें और परिणाम देखें",
      mineTitle: "मेरे मामले",
      mineLead: "राष्ट्रीय परिणाम · श्रेणी आँकड़े · सभी टिप्पणियाँ 1 रिवॉर्डेड विज्ञापन के बाद खुलती हैं। वोटिंग स्क्रीन पर कोई विज्ञापन नहीं।",
      judgmentTitle: "📜 फ़ैसला जारी करें",
      hintLocal: "वोटिंग स्क्रीन पर 0 विज्ञापन · लोकल मोड (इसी डिवाइस पर सहेजा गया)",
      hintLive: "लाइव DB जुड़ा है · वोटिंग में 0 विज्ञापन · दोस्तों को वोट के लिए बुलाएँ",
      bigMatchTag: "🔥 आज का सुप्रीम कोर्ट महामुकाबला",
      court1: "प्रथम स्तर · ज़िला न्यायालय",
      court2: "द्वितीय स्तर · अपील",
      court3: "तृतीय स्तर · सर्वोच्च न्यायालय",
      badgeAppeal: "⚖️ अपील चल रही है",
      badgeFinal: "🏛️ अंतिम फ़ैसला",
      badgeReverse2: "⚖️ अपील में पलटा!",
      badgeReverse3: "💥 सुप्रीम कोर्ट ने पलटा!",
      badgeAffirm: "⚖️ अपील खारिज · पूर्व फ़ैसला बरकरार",
      btnAppeal: "⚖️ अपील करें · द्वितीय स्तर",
      btnSupreme: "🏛️ सर्वोच्च अपील · सुप्रीम कोर्ट",
      btnNoMoreAppeal: "अंतिम · आगे अपील नहीं",
      appealNoteLabel: "अतिरिक्त पैरवी",
      appealPrompt2: "एक पंक्ति में लिखें कि आपको क्यों अन्याय लगा।",
      appealPrompt3: "सर्वोच्च न्यायालय के लिए अंतिम एक पंक्ति की पैरवी लिखें।",
      appealFeeTitle2: "द्वितीय स्तर अपील शुल्क",
      appealFeeDesc2: "2 रिवॉर्डेड विज्ञापन या 500 KRW शुल्क · टेस्ट मोड में मुफ़्त ट्रायल। (50 सिम्युलेटेड जूरी बुलाए गए)",
      appealFeeTitle3: "सर्वोच्च अपील शुल्क",
      appealFeeDesc3: "1,100 KRW, 3 दोस्तों को बुलाएँ या 3 रिवॉर्डेड विज्ञापन · टेस्ट मोड में मुफ़्त। (100+ सिम्युलेटेड सुप्रीम कोर्ट जूरी)",
      appealNext: "शुल्क देखें",
      appealFree2: "मुफ़्त ट्रायल से अपील करें",
      appealFree3: "मुफ़्त ट्रायल से सर्वोच्च अपील करें",
      appealEmpty: "एक पंक्ति की पैरवी लिखें।",
      appealDone2: "अपील दर्ज! द्वितीय स्तर दोबारा सुनवाई करेगा।",
      appealDone3: "सर्वोच्च अपील दर्ज! सुप्रीम कोर्ट अंतिम फ़ैसला देगा।",
      rulingAffirmed: "खारिज · पूर्व फ़ैसला बरकरार",
      rulingReversed: "रद्द एवं पुनर्विचार · बड़ा पलटाव!",
      resultAgree: "बहुमत से मेल!",
      resultDissent: "स्वतंत्र फ़ैसला!",
      resultFirst: "पहला फ़ैसला दर्ज!",
      jdAffirmed: "पूर्व फ़ैसला बरकरार",
      jdOverturned: "रद्द",
      jdHeader: "GLOBAL COURT VERDICT",
      jdBrand: "1-सेकंड फ़ैसला · निर्णय",
      jdCaseNo: "केस नं.",
      jdRuling: "आदेश",
      jdOpinion: "कारण",
      jdJury: "जूरी {n} सदस्य",
      jdSeal: "मुहर",
      jdSummary: "एक पंक्ति सार",
      jdHeadlineWin: "{w} {p}% से आगे",
      jdOrderWin: "{w} जीत ({p}%)",
      jdOrderTie: "बराबरी (A {pa}% : B {pb}%)",
      jdOrderNone: "कोई वोट नहीं · लंबित",
      jdCommentWinner: "{n} वोटों में विकल्प {w} को बहुमत मिला।",
      jdCommentTie: "{n} वोट ठीक आधे-आधे बँटे।",
      jdCommentNone: "पहले वोट का इंतज़ार।",
      jdFooter: "— 1 सेकंड में फ़ैसला पाएँ",
      jdStatementName: "मामले का नाम",
      rank1: "नागरिक जूरी सदस्य",
      rank2: "न्यायिक शोधकर्ता",
      rank3: "एकल न्यायाधीश",
      rank4: "सह-न्यायाधीश",
      rank5: "मुख्य न्यायाधीश",
      rank6: "ज़िला न्यायालय अध्यक्ष",
      rank7: "उच्च न्यायालय अध्यक्ष",
      rank8: "सर्वोच्च न्यायाधीश",
      rank9: "मुख्य न्यायमूर्ति",
      nextPrefix: "अगला",
      needVotes: "{n} फ़ैसले",
      needPct: "मेल {p}%p",
      needDays: "{d} सक्रिय दिन",
      dailyCapTpl: "आज के गिने फ़ैसले {c}/{cap}",
      ticketTpl: "🎟 मुफ़्त पास {n}",
      topRank: "उच्चतम पद प्राप्त!",
      topPctTpl: "टॉप {p}% · ",
    },
    "ar": {
      appTitle: "حكم في ثانية",
      statVotes: "أحكامي",
      statMatch: "توافق الأغلبية",
      statStreak: "سلسلة إصابات",
      statVoters: "المصوّتون",
      tabJudge: "⚖️ احكم",
      tabSubmit: "✍️ أرسل قصتك",
      tabMine: "📋 قضاياي",
      btnShare: "مشاركة",
      btnNext: "القضية التالية ←",
      formTitle: "أرسل معضلتك",
      formLead: "تحصل قصتك على أحكام سريعة من الجميع. النتائج التفصيلية (النتائج الوطنية، إحصائيات الفئات، كل التعليقات) تُفتح بعد مشاهدة إعلان مكافأة واحد.",
      btnAddCase: "قدّم القضية واعرض النتيجة",
      mineTitle: "قضاياي",
      mineLead: "النتائج الوطنية · إحصائيات الفئات · كل التعليقات تُفتح بعد إعلان مكافأة واحد. شاشة التصويت بلا إعلانات.",
      judgmentTitle: "📜 إصدار الحكم",
      hintLocal: "0 إعلانات على شاشة التصويت · الوضع المحلي (محفوظ على هذا الجهاز)",
      hintLive: "قاعدة البيانات الحية متصلة · 0 إعلانات على التصويت · ادعُ أصدقاءك للتصويت",
      bigMatchTag: "🔥 نزال المحكمة العليا اليوم",
      court1: "الدرجة الأولى · المحكمة المحلية",
      court2: "الدرجة الثانية · الاستئناف",
      court3: "الدرجة الثالثة · المحكمة العليا",
      badgeAppeal: "⚖️ الاستئناف جارٍ",
      badgeFinal: "🏛️ حكم نهائي",
      badgeReverse2: "⚖️ انقلاب في الاستئناف!",
      badgeReverse3: "💥 نقض وإحالة — انقلاب كبير!",
      badgeAffirm: "⚖️ رفض · تأييد الحكم السابق",
      btnAppeal: "⚖️ استئناف · الدرجة الثانية",
      btnSupreme: "🏛️ الطعن · المحكمة العليا",
      btnNoMoreAppeal: "نهائي · لا استئناف بعد الآن",
      appealNoteLabel: "مرافعة إضافية",
      appealPrompt2: "اكتب في سطر واحد سبب ظلم الحكم.",
      appealPrompt3: "اكتب مرافعتك الأخيرة في سطر واحد.",
      appealFeeTitle2: "رسوم الاستئناف",
      appealFeeDesc2: "إعلانا مكافأة أو رسوم 500 وون · في وضع الاختبار تجربة مجانية. (استدعاء 50 محلفًا محاكيًا)",
      appealFeeTitle3: "رسوم الطعن",
      appealFeeDesc3: "1,100 وون أو دعوة 3 أصدقاء / 3 إعلانات مكافأة · في وضع الاختبار تجربة مجانية. (استدعاء 100+ محلف محاكي للمحكمة العليا)",
      appealNext: "عرض الرسوم",
      appealFree2: "متابعة الاستئناف بتجربة مجانية",
      appealFree3: "متابعة الطعن بتجربة مجانية",
      appealEmpty: "يرجى إدخال مرافعة من سطر واحد.",
      appealDone2: "قُبل الاستئناف! تعيد محكمة الاستئناف النظر.",
      appealDone3: "قُبل الطعن! تصدر المحكمة العليا الحكم النهائي.",
      rulingAffirmed: "رفض · تأييد الحكم السابق",
      rulingReversed: "نقض وإحالة · انقلاب كبير!",
      resultAgree: "توافق مع الأغلبية!",
      resultDissent: "حكم حسب قناعتك!",
      resultFirst: "سُجّل أول حكم!",
      jdAffirmed: "تأييد الحكم",
      jdOverturned: "نقض وإحالة",
      jdHeader: "GLOBAL COURT VERDICT",
      jdBrand: "حكم في ثانية · الحكم",
      jdCaseNo: "رقم القضية",
      jdRuling: "المنطوق",
      jdOpinion: "الأسباب",
      jdJury: "هيئة محلفين {n}",
      jdSeal: "الختم",
      jdSummary: "خلاصة في سطر",
      jdHeadlineWin: "{w} يتقدم بنسبة {p}%",
      jdOrderWin: "فاز {w} ({p}%)",
      jdOrderTie: "تعادل (A {pa}% : B {pb}%)",
      jdOrderNone: "لا أصوات · بانتظار الحكم",
      jdCommentWinner: "من أصل {n} صوتًا، حصل الخيار {w} على الأغلبية.",
      jdCommentTie: "انقسمت الأصوات الـ{n} بالتساوي تمامًا.",
      jdCommentNone: "بانتظار أول صوت.",
      jdFooter: "— احصل على حكم في ثانية واحدة",
      jdStatementName: "اسم القضية",
      rank1: "محلف مواطن",
      rank2: "باحث قضائي",
      rank3: "قاضٍ فردي",
      rank4: "قاضٍ مساعد",
      rank5: "رئيس الدائرة",
      rank6: "رئيس المحكمة المحلية",
      rank7: "رئيس محكمة الاستئناف",
      rank8: "قاضٍ في المحكمة العليا",
      rank9: "رئيس المحكمة العليا",
      nextPrefix: "التالي",
      needVotes: "{n} حكمًا",
      needPct: "توافق {p}%p",
      needDays: "{d} يوم نشاط",
      dailyCapTpl: "أحكام اليوم المحتسبة {c}/{cap}",
      ticketTpl: "🎟 تذاكر مجانية {n}",
      topRank: "وصلت إلى أعلى رتبة!",
      topPctTpl: "أفضل {p}% · ",
    },
    "ru": {
      appTitle: "Приговор за 1 сек",
      statVotes: "Мои вердикты",
      statMatch: "Совпадение с большинством",
      statStreak: "Серия",
      statVoters: "Голосующие",
      tabJudge: "⚖️ Судить",
      tabSubmit: "✍️ Подать дело",
      tabMine: "📋 Мои дела",
      btnShare: "Поделиться",
      btnNext: "Следующее дело →",
      formTitle: "Отправьте свою дилемму",
      formLead: "Ваше дело получает секундные вердикты от всех. Подробные результаты (общие итоги, статистика по категориям, все комментарии) открываются после 1 рекламы с наградой.",
      btnAddCase: "Подать дело и увидеть результат",
      mineTitle: "Мои дела",
      mineLead: "Общие итоги · статистика категорий · все комментарии открываются после 1 рекламы с наградой. На экране голосования рекламы нет.",
      judgmentTitle: "📜 Выдать приговор",
      hintLocal: "0 рекламы на экране голосования · Локальный режим (сохраняется на этом устройстве)",
      hintLive: "Подключена живая БД · 0 рекламы при голосовании · Пригласите друзей",
      bigMatchTag: "🔥 Главный матч Верховного суда",
      court1: "1-я инстанция · Окружной суд",
      court2: "2-я инстанция · Апелляция",
      court3: "3-я инстанция · Верховный суд",
      badgeAppeal: "⚖️ Апелляция идёт",
      badgeFinal: "🏛️ Окончательно",
      badgeReverse2: "⚖️ ПЕРЕЛОМ В АПЕЛЛЯЦИИ!",
      badgeReverse3: "💥 ОТМЕНЕНО И НАПРАВЛЕНО НА ПЕРЕСМОТР!",
      badgeAffirm: "⚖️ ОТКЛОНЕНО · ПРИГОВОР В СИЛЕ",
      btnAppeal: "⚖️ Подать апелляцию · 2-я инстанция",
      btnSupreme: "🏛️ Кассация · Верховный суд",
      btnNoMoreAppeal: "Окончательно · Обжалование невозможно",
      appealNoteLabel: "Дополнительная речь",
      appealPrompt2: "Напишите в одну строку, почему вы несогласны.",
      appealPrompt3: "Последняя речь в одну строку.",
      appealFeeTitle2: "Пошлина за апелляцию",
      appealFeeDesc2: "2 рекламы с наградой или пошлина 500 вон · В тест-режиме — бесплатно. (Вызваны 50 смоделированных присяжных)",
      appealFeeTitle3: "Пошлина за кассацию",
      appealFeeDesc3: "1 100 вон, пригласить 3 друзей или 3 рекламы с наградой · В тест-режиме бесплатно. (100+ смоделированных присяжных ВС)",
      appealNext: "Показать пошлину",
      appealFree2: "Подать апелляцию бесплатно (тест)",
      appealFree3: "Подать кассацию бесплатно (тест)",
      appealEmpty: "Введите речь в одну строку.",
      appealDone2: "Апелляция подана! 2-я инстанция пересматривает дело.",
      appealDone3: "Кассация подана! Верховный суд выносит окончательное решение.",
      rulingAffirmed: "ОТКЛОНЕНО · Приговор прежней инстанции в силе",
      rulingReversed: "ОТМЕНЕНО И НАПРАВЛЕНО НА ПЕРЕСМОТР · Полный разворот!",
      resultAgree: "Совпало с большинством!",
      resultDissent: "Собственное решение!",
      resultFirst: "Первый вердикт записан!",
      jdAffirmed: "ПРИГОВОР В СИЛЕ",
      jdOverturned: "ОТМЕНЕНО",
      jdHeader: "GLOBAL COURT VERDICT",
      jdBrand: "ПРИГОВОР ЗА 1 СЕК · ПРИГОВОР",
      jdCaseNo: "ДЕЛО №",
      jdRuling: "РЕЗОЛЮТИВНАЯ ЧАСТЬ",
      jdOpinion: "ОСНОВАНИЯ",
      jdJury: "ПРИСЯЖНЫХ: {n}",
      jdSeal: "ПЕЧАТЬ",
      jdSummary: "ИТОГ ОДНОЙ СТРОКОЙ",
      jdHeadlineWin: "{w} впереди — {p}%",
      jdOrderWin: "{w} ПОБЕЖДАЕТ ({p}%)",
      jdOrderTie: "НИЧЬЯ (A {pa}% : B {pb}%)",
      jdOrderNone: "ГОЛОСОВ НЕТ · ОЖИДАНИЕ",
      jdCommentWinner: "Из {n} голосов вариант {w} набрал большинство.",
      jdCommentTie: "Голоса разделились ровно пополам ({n}).",
      jdCommentNone: "Ждём первый голос.",
      jdFooter: "— Получите вердикт за 1 секунду",
      jdStatementName: "НАЗВАНИЕ ДЕЛА",
      rank1: "Народный присяжный",
      rank2: "Судебный исследователь",
      rank3: "Единоличный судья",
      rank4: "Судебный заседатель",
      rank5: "Председательствующий судья",
      rank6: "Председатель окружного суда",
      rank7: "Председатель апелляционного суда",
      rank8: "Судья Верховного суда",
      rank9: "Председатель Верховного суда",
      nextPrefix: "Следующий",
      needVotes: "{n} вердиктов",
      needPct: "совпадение {p}%p",
      needDays: "{d} активных дней",
      dailyCapTpl: "Засчитанные сегодня вердикты {c}/{cap}",
      ticketTpl: "🎟 Бесплатные пропуска: {n}",
      topRank: "Достигнут высший ранг!",
      topPctTpl: "Топ {p}% · ",
    }
  };
  var I18N_IDS = {
    brandTitle: 'appTitle',
    lblVotes: 'statVotes', lblMatch: 'statMatch', lblStreak: 'statStreak', lblVoters: 'statVoters',
    tabBtnJudge: 'tabJudge', tabBtnSubmit: 'tabSubmit', tabBtnMine: 'tabMine',
    btnShare: 'btnShare', btnNext: 'btnNext',
    formTitle: 'formTitle', formLead: 'formLead', btnAddCase: 'btnAddCase',
    mineTitle: 'mineTitle', mineLead: 'mineLead',
    judgmentBadge: 'judgmentTitle'
  };
  var LANG_NAME = {
    ko: '한국', en: 'English', ja: '日本', 'zh-CN': '中国', 'zh-TW': '台灣', es: 'Español', pt: 'Português',
    fr: 'France', de: 'Deutschland', id: 'Indonesia', vi: 'Việt Nam', th: 'ไทย', hi: 'भारत', ar: 'العربية', ru: 'Россия'
  };
  function t(key) {
    var d = I18N[state.lang] || I18N.ko;
    if (d[key] != null) return d[key];
    return I18N.ko[key] != null ? I18N.ko[key] : key;
  }
  function fmt(s, vars) {
    return String(s == null ? '' : s).replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] != null ? String(vars[k]) : m;
    });
  }
  function isRtl(lang) { return (lang || state.lang) === 'ar'; }
  function regionLabel() { return LANG_NAME[state.lang] || '한국'; }
  function globalLabel() { return state.lang === 'ko' ? '글로벌' : (state.lang === 'ja' ? 'グローバル' : 'Global'); }

  // ── helpers ────────────────────────────────────────────────────────────────
  function emptyStats() {
    return { total: 0, matched: 0, match_pct: 0, streak: 0, tier: '시민 배심원', choose_a: 0, choose_b: 0, active_days: 0 };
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

  // ── 언어 전환 (15개 주요 언어 · navigator.language 자동 감지 · ar → RTL) ──
  function matchLang(tag) {
    var low = String(tag || '').toLowerCase().replace('_', '-');
    if (!low) return 'ko';
    for (var i = 0; i < LANGS.length; i++) {
      if (LANGS[i].code.toLowerCase() === low) return LANGS[i].code;
    }
    if (low.indexOf('zh') === 0) {
      if (low.indexOf('tw') >= 0 || low.indexOf('hk') >= 0 || low.indexOf('mo') >= 0 || low.indexOf('hant') >= 0) return 'zh-TW';
      return 'zh-CN';
    }
    var base = low.split('-')[0];
    for (var j = 0; j < LANGS.length; j++) {
      if (LANGS[j].code.toLowerCase() === base) return LANGS[j].code;
    }
    return 'ko';
  }
  function detectLang() {
    try {
      var saved = global.localStorage.getItem(LANG_KEY);
      if (saved && I18N[saved]) return saved;
      var nav = (global.navigator && (global.navigator.language || global.navigator.userLanguage)) || 'ko';
      return matchLang(nav);
    } catch (e) {}
    return 'ko';
  }
  function applyI18n() {
    try {
      var de = global.document && global.document.documentElement;
      if (de) { de.lang = state.lang; de.dir = isRtl(state.lang) ? 'rtl' : 'ltr'; }
    } catch (e) {}
    var d = I18N[state.lang] || I18N.ko;
    for (var id in I18N_IDS) {
      if (!Object.prototype.hasOwnProperty.call(I18N_IDS, id)) continue;
      var el = $(id);
      if (el) el.textContent = d[I18N_IDS[id]] != null ? d[I18N_IDS[id]] : I18N.ko[I18N_IDS[id]];
    }
    var active = { ko: 'langBtnKo', en: 'langBtnEn', ja: 'langBtnJa' }[state.lang] || '';
    var ids = ['langBtnKo', 'langBtnEn', 'langBtnJa'];
    for (var i = 0; i < ids.length; i++) {
      var b = $(ids[i]);
      if (b) b.classList.toggle('active', ids[i] === active);
    }
    var sel = $('langSelect');
    if (sel) sel.value = state.lang;
  }
  function setLang(lang) {
    if (!I18N[lang]) lang = 'ko';
    state.lang = lang;
    try { global.localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    applyI18n();
    renderHint();
    renderStats();
    renderBigMatch();
    renderPersonaCard();
    if (state.cases.length) {
      if (state.tab === 'judge') renderCase();
      if (state.tab === 'mine') {
        if (state.detailId && state.lastDetail) $('detailContent').innerHTML = detailHtml(state.lastDetail);
        if (!state.detailId) renderMine();
      }
    }
    if (state.judgmentCaseId) {
      var jc = findCase(state.judgmentCaseId);
      if (jc) renderJudgment(jc);
    }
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
    return '<div class="compare-head">🌍 ' + esc(regionLabel()) + ' vs ' + esc(globalLabel()) +
        ' <small>' + esc(g.label) + '</small></div>' +
      '<div class="cmp-row"><span class="cmp-label">' + esc(regionLabel()) + '</span>' +
        '<div class="cmp-bar"><div class="cmp-fill own" style="width:' + g.own_pct + '%"></div></div>' +
        '<span class="cmp-pct">' + g.own_pct + '%</span></div>' +
      '<div class="cmp-row"><span class="cmp-label">' + esc(globalLabel()) + '</span>' +
        '<div class="cmp-bar"><div class="cmp-fill global" style="width:' + g.global_pct + '%"></div></div>' +
        '<span class="cmp-pct">' + g.global_pct + '%</span></div>' +
      '<div class="cmp-note">A안 기준 · ' + esc(regionLabel()) + ' ' + g.own_pct + '% vs ' +
        esc(globalLabel()) + ' ' + g.global_pct + '%' + (g.is_seed ? ' (시드 글로벌 샘플)' : '') + '</div>';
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
    $('verdictBox').classList.remove('show');
    $('sharePreview').classList.add('hidden');
    $('sharePreview').textContent = '';
    $('commentInput').value = '';
    $('closeBadge').classList.toggle('hidden', !isCloseRace(c));
    state.shownAt = Date.now();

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
      ? t('resultFirst') + ' (' + pick + '안 선택)'
      : (same
        ? t('resultAgree') + ' (' + maj + '안 ' + (maj === 'A' ? pa : pb) + '%)'
        : t('resultDissent') + ' (다수는 ' + maj + '안 ' + (maj === 'A' ? pa : pb) + '%)');
    $('verdictDesc').textContent = '현재 누적 투표 ' + tot + '표 (A ' + c.votes_a + '표 · B ' + c.votes_b + '표) · 다시 누르면 선택을 바꿀 수 있어요.' +
      (state.source === 'supabase' ? '' : ' · 로컬 기기 집계');
    $('closeBadge').classList.toggle('hidden', !isCloseRace(c));
    renderCompare($('verdictCompare'), c, pa, true);
    $('verdictBox').classList.add('show');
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
        state.ticketToast = '🎉 오늘의 판결 10건 달성! 내 고민 결과 무료 열람권 1장이 지급됐어요.';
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
        toast('⚡ 당신의 1표로 판세가 뒤집혔습니다!');
      } else if (tooFast) {
        toast('너무 빨라요! 0.8초 이상 보고 눌러야 승급에 인정돼요.');
      } else if (capped) {
        toast('오늘 인정 판결 50건을 모두 채웠어요. 판결은 기록되고 승급 인정은 내일 이어져요.');
      } else if (state.ticketToast) {
        toast(state.ticketToast);
        state.ticketToast = null;
      }
      renderDaily();
    }).catch(function () {
      toast('잠시 연결이 불안정해요. 다시 눌러 주세요.');
    });
  }

  function nextCase() {
    if (!state.cases.length) return;
    state.curIdx = (state.curIdx + 1) % state.cases.length;
    renderCase();
  }

  // ── v1.3 공유 딥링크: 모든 공유에 클릭 가능한 LIVE URL(?case=<사건ID>) 포함 ──
  function shareUrlForCase(c) {
    var id = c && c.id !== undefined && c.id !== null ? String(c.id) : '';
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
          function () { toast('📋 공유 링크까지 복사했어요!'); },
          function () { toast('복사가 막히면 문구를 길게 눌러 복사하세요.'); }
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
    var text = '[1초 판결] ' + c.q + '\nA: ' + c.a + '\nB: ' + c.b + '\n당신이라면?';
    var box = $('sharePreview');
    box.textContent = text + '\n' + url + '\n(길게 눌러 복사하세요)';
    box.classList.remove('hidden');
    var mode = shareViaNativeOrCopy('1초 판결', text, url);
    if (mode !== 'none') return;
    toast('공유 문구가 준비됐어요 — 길게 눌러 복사하세요.');
  }
  function shareJudgment() {
    var c = findCase(state.judgmentCaseId) || state.cases[state.curIdx];
    if (!c) return;
    var j = state.lastJudgment || judgmentFor(c);
    var text = judgmentText(j);
    var url = shareUrlForCase(c);
    var mode = shareViaNativeOrCopy('1초 판결 — 판결문', text, url);
    if (mode === 'share') { toast('📣 판결문을 공유했어요!'); return; }
    if (mode === 'clipboard') return;
    toast('복사가 막히면 위 판결문 상자를 길게 눌러 복사하세요.');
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
    toast('📩 친구가 공유한 사건이에요! 당신의 1초 판결을 기다립니다.');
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
        toast('변론 등록에 실패했어요.');
      }
    }).catch(function () { toast('잠시 연결이 불안정해요.'); });
  }

  // ── ① 법원 판결문 카드 발급 (v1.2: 나라별 실제 법원 판결문 양식 자동 전환) ──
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
      case_no: caseNo(c), question: c.q, option_a: c.a, option_b: c.b, cat: c.cat || '',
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
    var rtl = isRtl(state.lang);
    var qSvg = qLines.map(function (ln, i) {
      return '<text x="40" y="' + (110 + i * 34) + '" font-size="24" font-weight="800" fill="#171614">' + xmlEsc(ln) + '</text>';
    }).join('');
    var cSvg = cLines.map(function (ln, i) {
      return '<text x="40" y="' + (yC + i * 28) + '" font-size="18" font-weight="600" fill="#6C6860">' + xmlEsc(ln) + '</text>';
    }).join('');
    var orderFont = String(j.order).length > 20 ? 22 : 30;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="' + H + '" viewBox="0 0 600 ' + H + '"' + (rtl ? ' direction="rtl"' : '') + '>' +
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
    toast('복사가 막히면 아래 텍스트 상자를 길게 눌러 복사하세요.');
  }
  function copyToClipboard(text, fallbackEl) {
    try {
      if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === 'function') {
        global.navigator.clipboard.writeText(text).then(
          function () { toast('📋 판결문 텍스트를 복사했어요!'); },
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
    var dayWord = today
      ? (state.lang === 'en' ? 'Today' : (state.lang === 'ja' ? '本日' : '오늘'))
      : (state.lang === 'en' ? 'Tomorrow' : (state.lang === 'ja' ? '明日' : '내일'));
    $('bigMatchTimer').textContent = '⏳ ' + dayWord + ' 21:00 ' + fmtCountdown(ms);
  }
  function renderBigMatch() {
    var pick = DA.pickBigMatch(state.cases, Date.now());
    if (!pick) { $('bigMatchBanner').classList.add('hidden'); return; }
    state.bigMatchId = pick.id;
    var c = findCase(pick.id);
    $('bigMatchTag').textContent = t('bigMatchTag');
    $('bigMatchQ').textContent = c ? c.q : '';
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
    toast('⚖️ 오늘의 대법원 빅매치로 이동!');
  }

  // ── ④ 내 판사 성향 카드 ────────────────────────────────────────────────────
  function renderPersonaCard() {
    var total = state.stats.total || 0;
    var p = state.stats.persona || DA.computePersona(state.stats);
    if (total < PERSONA_PREVIEW_MIN || !p) {
      $('personaEmoji').textContent = '🔒';
      $('personaTitle').textContent = '내 판사 성향 카드';
      $('personaSub').textContent = '판결 ' + PERSONA_PREVIEW_MIN + '건부터 미리보기 해금 · 정식 기준 ' + PERSONA_FORMAL_MIN + '건 (현재 ' + total + '건)';
      $('btnPersona').textContent = '🔒 ' + total + ' / ' + PERSONA_PREVIEW_MIN + '건';
    } else {
      $('personaEmoji').textContent = p.emoji;
      $('personaTitle').textContent = p.name;
      $('personaSub').textContent = (total < PERSONA_FORMAL_MIN ? '미리보기' : '정식 결과') +
        ' · 판결 ' + total + '건 분석 (정식 기준 ' + PERSONA_FORMAL_MIN + '건)';
      $('btnPersona').textContent = '🎭 성향 카드 보기';
    }
  }
  function personaShareString(p) {
    return '[1초 판결] 내 판사 성향은 ' + p.emoji + ' ' + p.name + '!\n' + p.desc + '\n' + p.tag +
      ' · 판결 ' + p.total + '건 · 다수 일치 ' + p.match_pct + '%\n너도 1초 만에 판사 성향 테스트 해보기!';
  }
  function openPersona() {
    var total = state.stats.total || 0;
    var p = state.stats.persona || DA.computePersona(state.stats);
    if (total < PERSONA_PREVIEW_MIN || !p) {
      $('personaCardView').innerHTML = '<div class="persona-locked">🔒 아직 잠겨 있어요' +
        '<div class="persona-locked-sub">판결 ' + PERSONA_PREVIEW_MIN + '건 이상 모으면 미리보기가 열려요.<br>현재 ' + total +
        '건 · 정식 성향 카드는 ' + PERSONA_FORMAL_MIN + '건부터!</div></div>';
      $('personaShareText').classList.add('hidden');
      $('personaShareBtn').disabled = true;
    } else {
      var formal = total >= PERSONA_FORMAL_MIN;
      $('personaCardView').innerHTML =
        '<div class="persona-result">' +
          '<div class="persona-result-emoji">' + p.emoji + '</div>' +
          '<div class="persona-result-name">' + esc(p.name) + '</div>' +
          '<div class="persona-result-badge">' + (formal ? '정식 결과' : '미리보기 · 정식 기준 ' + PERSONA_FORMAL_MIN + '건') + '</div>' +
          '<div class="persona-result-desc">' + esc(p.desc) + '</div>' +
          '<div class="persona-result-stats">판결 ' + p.total + '건 · 다수 일치 ' + p.match_pct + '% · A 선택 ' + p.a_rate + '%</div>' +
          '<div class="persona-result-tag">' + esc(p.tag) + '</div>' +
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
    var mode = shareViaNativeOrCopy('1초 판결 · 내 판사 성향', text, url);
    if (mode !== 'none') return;
    toast('복사가 막히면 위 문구를 길게 눌러 복사하세요.');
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

  // ── 내 고민 (Poster) · 결과 공개 컷(10명/100명) ───────────────────────────
  function revealStage(total) {
    total = Number(total) || 0;
    if (total >= 100) return { key: 'final', label: '🏆 최종 확정 판결', pct: 100, need: 0 };
    if (total >= 10) return { key: 'first', label: '1차 결과 공개 가능', pct: 100, need: 0 };
    return { key: 'pending', label: '재판 진행 중 (' + total + ' / 10명 참여)', pct: Math.min(100, Math.round((total / 10) * 100)), need: 10 - total };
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

  // ── v1.2 3심제: 심급 배지 · 항소/상고 플로우 ──────────────────────────────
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
    $('appealCaseTitle').textContent = c.q;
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
    }).catch(function () { toast('잠시 연결이 불안정해요. 다시 눌러 주세요.'); });
  }

  function renderMine() {
    var list = mineCards();
    var el = $('mineList');
    if (!list.length) {
      el.innerHTML = '<div class="empty-card"><div class="empty-emoji">⚖️</div>' +
        '<div class="empty-title">아직 올린 고민이 없어요</div>' +
        '<p>내 고민을 올리면 사람들의 1초 판결을 받아요.<br>전국 결과·유형별 통계·댓글 전체는 보상형 광고 1회로 열려요.</p>' +
        '<button class="btn primary block" type="button" data-act="go-submit">첫 고민 올리기</button></div>';
      renderPersonaCard();
      return;
    }
    el.innerHTML = list.map(function (c) {
      var open = isUnlocked(c.id);
      var rs = revealStage(c.total || 0);
      return '<div class="mine-card">' +
        '<div class="mine-meta"><span class="cat-pill">' + esc(c.cat) + '</span>' +
          (c.pinned ? '<span class="pin-badge">📌 상단 고정</span>' : '') +
          '<span class="mine-date">' + fmtDate(c.created_at) + '</span></div>' +
        '<div class="mine-court">' + courtBadgeHtml(c.courtLevel) + courtStatusHtml(c) + '</div>' +
        '<div class="mine-q">' + esc(c.q) + '</div>' +
        '<div class="mine-opt"><span class="side-tag A">A</span>' + esc(c.a) + '</div>' +
        '<div class="mine-opt"><span class="side-tag B">B</span>' + esc(c.b) + '</div>' +
        '<div class="reveal-line"><span class="reveal-badge ' + rs.key + '">' + esc(rs.label) + '</span>' +
          '<span class="reveal-count">' + (Number(c.total) || 0) + '명 참여</span></div>' +
        (rs.key === 'pending'
          ? '<div class="reveal-bar"><div class="reveal-fill" style="width:' + rs.pct + '%"></div></div>' +
            '<button class="btn block" type="button" data-act="share-mine" data-id="' + esc(c.id) + '">📣 친구에게 공유해 판결 받기</button>'
          : '') +
        '<button class="btn ' + (open ? 'primary' : 'gold') + ' block" type="button" data-act="open" data-id="' + esc(c.id) + '">' +
          (open ? '상세 결과 보기 · 열림' : '🔒 상세 결과 보기 <small>보상형 광고 1회</small>') +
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
    var text = '[1초 판결] ' + c.q + '\nA: ' + c.a + '\nB: ' + c.b +
      '\n지금 ' + tot + '명 참여! 10명이 판결해 주면 결과가 공개돼요. 당신의 1초 판결을 기다립니다!';
    var mode = shareViaNativeOrCopy('1초 판결', text, url);
    if (mode !== 'none') return;
    toast('공유 문구가 준비됐어요 — 친구에게 공유해 보세요.');
  }

  function openGate(caseId) {
    state.pendingCaseId = caseId;
    var c = findCase(caseId);
    $('gateCaseTitle').textContent = c ? c.q : '';
    var rs = revealStage(c ? c.total : 0);
    $('gateStage').textContent = rs.label +
      (rs.key === 'pending' ? ' · 10명이 모이면 1차 결과가 열려요'
        : (rs.key === 'first' ? ' · 보상형 광고 1회 또는 무료 열람권으로 공개' : ' · 최종 확정 판결!'));
    var tks = getTickets();
    var tb = $('gateTicketBtn');
    tb.textContent = '🎟 무료 열람권 사용해서 바로 보기 (보유 ' + tks + '장)';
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
        toast('광고를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      } else {
        toast('광고를 끝까지 보지 않아 잠금이 풀리지 않았어요.');
      }
    });
  }

  function useTicketAndOpen() {
    var caseId = state.pendingCaseId;
    if (!caseId) return;
    var tks = getTickets();
    if (tks <= 0) {
      toast('무료 열람권이 없어요. 판결 10건마다 1장씩 적립돼요.');
      return;
    }
    setTickets(tks - 1);
    state.unlocked[caseId] = Date.now();
    saveUnlocked();
    closeGate();
    renderDaily();
    toast('🎟 무료 열람권 1장 사용! 상세 결과를 열었어요.');
    openDetail(caseId);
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
    var rs = revealStage(d.total_votes);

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
      '<div class="mine-meta"><span class="cat-pill">' + esc(c.cat) + '</span>' + srcBadge +
        '<span class="reveal-badge ' + rs.key + '">' + esc(rs.label) + '</span></div>' +
      '<h2 class="detail-q">' + esc(c.q) + '</h2>' +
      '<p class="detail-ctx">' + esc(c.ctx || '') + '</p>' +

      '<div class="result-block">' +
        '<div class="result-head">전국 결과 <small>총 ' + d.total_votes + '표</small></div>' +
        barRow('A', c.a, d.pct_a, c.votes_a) +
        barRow('B', c.b, d.pct_b, c.votes_b) +
        '<div class="verdict-line">' + esc(d.verdict.headline) + '</div>' +
        '<p class="verdict-sub">' + esc(d.verdict.desc) + '</p>' +
        '<div class="compare-box">' + compareHtml(c, d.pct_a) + '</div>' +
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

      '<button class="btn gold block" type="button" data-act="judgment" data-id="' + esc(c.id) + '" style="margin-top:12px;">' + esc(t('judgmentTitle')) + '</button>' +
      appealBoxHtml(c) +
      '<div class="detail-foot">' + esc(openNote) + '</div>' +
    '</div>';
  }

  function openDetail(caseId) {
    state.detailId = caseId;
    DA.getDetailedResult(caseId).then(function (d) {
      if (!d) { toast('사건을 찾을 수 없어요.'); return; }
      state.lastDetail = d;
      $('mineListView').classList.add('hidden');
      $('detailView').classList.remove('hidden');
      $('detailContent').innerHTML = detailHtml(d);
    }).catch(function () { toast('상세 결과를 불러오지 못했어요.'); });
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
    renderBigMatch();
    renderPersonaCard();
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

    // v1.2 항소·상고 시트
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

    // ① 판결문
    $('btnJudgment').addEventListener('click', function () {
      var c = state.cases[state.curIdx];
      if (c) openJudgment(c);
    });
    $('judgmentCopyBtn').addEventListener('click', copyJudgment);
    $('judgmentShareBtn').addEventListener('click', shareJudgment);
    $('judgmentCloseBtn').addEventListener('click', function () { $('judgmentOverlay').classList.add('hidden'); });

    // ④ 성향 카드
    $('btnPersona').addEventListener('click', openPersona);
    $('personaShareBtn').addEventListener('click', sharePersona);
    $('personaCloseBtn').addEventListener('click', function () { $('personaOverlay').classList.add('hidden'); });

    // ⑤ 빅매치 배너
    $('bigMatchBanner').addEventListener('click', jumpToBigMatch);

    // ③ 언어 스위치 (빠른 버튼 3개 + 15개 언어 드롭다운)
    $('langSwitch').addEventListener('click', function (e) {
      var btn = e && e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-lang]') : null;
      if (!btn) return;
      var lang = btn.dataset ? btn.dataset.lang : btn.getAttribute('data-lang');
      if (lang) setLang(lang);
    });
    $('langSelect').addEventListener('change', function (e) {
      var sel = (e && e.target) || $('langSelect');
      var lang = sel ? sel.value : $('langSelect').value;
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
      if (sub && RewardAd && typeof RewardAd.provider === 'function' && RewardAd.provider() === 'admob' && RewardAd.hasNativeAdMob && RewardAd.hasNativeAdMob()) {
        sub.textContent = 'Google AdMob 보상형 광고 1회';
      } else if (sub) {
        sub.textContent = '테스트 모드 · ' + ((AdsConfig.testWatchSeconds || 3)) + '초 시뮬레이션 광고';
      }
    } catch (e) {}
  }

  function init() {
    state.lang = detectLang();
    bindEvents();
    applyProviderLabels();
    applyI18n();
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
      toast('실시간 DB 연결에 실패했어요. 로컬 모드로 동작합니다.');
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
    DAILY_CAP: DAILY_CAP,
    TICKET_EVERY: TICKET_EVERY,
    MIN_VIEW_MS: MIN_VIEW_MS
  };

  init();
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
