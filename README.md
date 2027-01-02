# ⚖️ 1초 판결 (One-Sec Judge) — Android · iOS 겸용 앱 패키지 (PWA + Capacitor)

- 기준일: **2026-12-28 (KST)**
- 패키지 폴더: `revenue-kit/one-sec-judge-app/`
- 앱 ID: `com.junamlee.onesecjudge` · 앱 이름: `1초 판결`
- 원본 미니앱: `mini-apps/one-sec-judge/` (`index.html`, `app.py`) — **수정하지 않고 읽기 전용 참고**만 했고, 초기 시드 12건은 `app.py`의 `SEED_CASES`와 글자까지 동일합니다.
- 이 작업에서 **직접 결제 · 외부 배포 · GitHub push · Play Console/App Store Connect 제출은 하지 않았습니다.** (로컬 제작·검증만)

> ## 🆕 v2.0 업그레이드 (2027-01-02) — 다크 법정 UI · 글로벌 4개국어 · Supabase 스키마 · 🔔 새 사건 알림
> - **다크 법정 UI (`www/index.html`)**: 딥 차콜 `#0D0F14` · 서피스 `#161922` · 경계 `#262B38` · A 버밀리온 `#FF453A` vs B 일렉트릭 틸 `#00C7BE` · 코트 골드 `#F5B700`. 큰 **A/B 스플릿 카드**, 선택 즉시 **결과 게이지 슬라이드** + **`VERDICT!`/`판결 완료!` 도장 쾅(stampSlam 0.35s)**, 합의 일치 시 **골드 펄스**, `Lv.1~9` 계급 배지 정돈, 라이트 모드 토글(`#themeBtn`, `html[data-theme="light"]`). 판결하기 탭 **광고 0개** 유지.
> - **글로벌 4개국어(KO/EN/JA/ES)**: 헤더 언어 칩 `KO EN JA ES` · `navigator.language` 자동 감지(ko*→KO, ja*→JA, es*→ES, **그 외 모든 국가→EN**) · UI 전 문자열(탭·버튼·계급·3심제·도장·토스트·빈 상태·알림) 251키 × 4개 언어 · 판결문 양식 4개(대한민국 대법원 / SUPREME COURT VERDICT / 最高裁判所 判決書 / SENTENCIA DEL TRIBUNAL) · `<title>`·OG `1-Sec Judge | 1초 판결 — Vote A vs B in 1 Second`.
> - **글로벌 시드 24건(c01~c24)**: 한국 전용 소재(축의금·명절·시댁·카톡 읽씹) 제거 후 재구성 12건 + 신규 12건, **24건 전부 ko/en/ja/es 내장**(`data-adapter.js` `SEED_CASES`, `supabase/schema.sql` 시드 INSERT).
> - **Supabase 준비(0원)**: `supabase/schema.sql` — `osj_cases` · `osj_votes`(**UNIQUE (case_id, user_id)**) · `osj_comments` + RLS(공개 읽기 / anon insert `with check` 제약 · 도배 방지 트리거). `supabase/SETUP_KO.md` 3단계 안내. `API_MODE='supabase'` 미설정 시 에러 없이 local 폴백 + 콘솔 안내.
> - **🔔 새 사건 알림**: 헤더 알림 토글(상태 `on/off/denied/unsupported` → `localStorage.osj_notify_v1`) · `Notification.requestPermission()` · `sw.js` `push` + `notificationclick`(**`?case=<id>` 딥링크**) · 새 사건 감지(local=새 사건 접수 / supabase=10초 폴링) 시 4개 언어 문구로 `registration.showNotification()`(fallback `new Notification`) · 테스트 알림 버튼. **앱 완전 종료 시 OS 푸시는 FCM / Web Push(VAPID)+Edge Function 연결 필요**(SETUP_KO.md 참고).
> - **검증**: `validate.py` **114 checks, 0 failed** · Playwright(Chromium 390×844) 콘솔 에러 0 · 미리보기 `v2-preview-ko-vote.png` · `v2-preview-en-verdict.png` · `v2-preview-ja-or-ranks.png` (+보너스 `v2-preview-ko-notify-on.png`, `v2-preview-ko-light.png`, `v2-preview-es-auto.png`).
> - **이전 버전 백업**: `backup-v1.3/` (www · validate.py · validation-report.json · docs). **빌드 소스**: `v2-src/` (`i18n.py` · `seeds.py` · `app_body.js` · `adapter_body.js` · `build.py` → `www/js/*.js` 생성).
> - **지출 0원 · GitHub push/Play 업로드 없음** (로컬 작업만).

---

## 1. 산출물 한눈에

| # | 파일 | 내용 |
|---|---|---|
| 1 | `www/index.html` | 모바일 퍼스트 반응형 UI (다크모드·safe-area·PWA 메타). 탭 3개: **⚖️ 판결하기**(광고 0개) · **✍️ 사연 올리기** · **📋 내 고민** |
| 2 | `www/js/data-adapter.js` | `CONFIG.API_MODE = 'local' \| 'supabase'` 스위치 + `DataAdapter`(loadState/vote/submitCase/addComment/getDetailedResult/setPinned). 시드 12건, 티어·연속 적중·다수 일치 규칙은 `app.py`와 동일 |
| 3 | `www/js/ads.js` | `AdsConfig`(`provider: 'test' \| 'admob'`), 보상형 광고 인터페이스 `RewardAd.showRewarded()`, **3초 테스트 광고 모달**, 인앱결제 슬롯(`onesec_judge_noads_1100` · 1,100원) |
| 4 | `www/js/app.js` | 화면 로직. 판결(Voter) 경로에는 광고 호출이 **한 줄도 없음**. 보상형 잠금 해제는 '내 고민 → 상세 결과'에서만 |
| 5 | `www/manifest.webmanifest` · `www/sw.js` | PWA 설치(standalone) + 앱 셸 오프라인 캐시(외부 API 요청은 통과) |
| 6 | `www/icons/` | `icon-192.png` · `icon-512.png` · `maskable-512.png` · `apple-touch-icon.png`(180) |
| 7 | `capacitor.config.json` · `package.json` | Capacitor 9.2.1 (`@capacitor/core`·`android`·`ios` + `@capacitor-community/admob` 9.1.2). 스크립트: `aab`, `apk:debug`, `sync`, `open:android`, `open:ios` |
| 8 | `ci/build-android-aab.yml` | GitHub Actions용 Android **AAB** 빌드 워크플로 템플릿 (서명 시크릿 넣으면 release 서명, 없으면 debug 검증본) |
| 9 | `ci/build-ios-unsigned.yml` | GitHub Actions(macOS)용 iOS **무서명 컴파일 검증** 워크플로 템플릿 |
| 10 | `store-assets/icon-512.png` | Play 스토어 아이콘 512×512 RGB (먹색 바탕 + 크림 저울 + 코랄/틸 접시 + 골드 꼭지, 텍스트 없음) |
| 11 | `store-assets/feature-graphic-1024x500.png` | Play 그래픽 이미지 1024×500 RGB ("1초 판결 · 고민은 올리고, 판결은 1초에 · 판결 화면 광고 0개" + A 63% / B 37% 타일) |
| 12 | `store-assets/apple-touch-icon-180.png` | iOS 홈 화면 아이콘 180×180 |
| 13 | `docs/privacy-policy.html` | 개인정보처리방침 **한국어 + English**, 외부 스크립트/이미지 0개 → GitHub Pages 등에 그대로 올려 URL 제출 가능. 연락처 `junamlee50@gmail.com` / `010-5652-0502` |
| 14 | `docs/index.html` · `docs/.nojekyll` | GitHub Pages `docs/` 루트용 간단 안내 페이지 |
| 15 | `scripts/make-assets.py` | 아이콘·그래픽 재생성 스크립트 (PIL, 4배 슈퍼샘플링) |
| 16 | `validate.py` · `validation-report.json` | QA 검증 스크립트(정적 + QuickJS DOM 시뮬레이션 런타임)와 결과 JSON |

---

## 2. 핵심 설계 — 대표님 광고·수익화 원칙

### ① 판결하는 사람(Voter): 광고 **0개**
- `⚖️ 판결하기` 탭에는 배너·전면·팝업·보상형 **어떤 광고도 없습니다.** 광고 모달·잠금 시트·IAP 버튼이 이 화면 HTML에 아예 없고, `vote()` 경로에 `RewardAd` 호출이 없습니다.
- A/B 탭 → 즉시 결과(색 채움 + %) → `다음 사건 →` 연속 진행. 한 줄 변론·공유 문구도 광고 없이 됩니다(변론 목록은 가볍게 최신 3개까지, 전체는 사연 올린 사람의 상세 화면에서).
- 검증: `validate.py` 5a·5b·5c + 런타임 `10c~10f` (Voter 행동 중 광고 호출 계측값 **0회**), 전체 실행에서 광고 호출은 **포스터 보상형 1회뿐**(`10q`).

### ② 고민 올린 사람(Poster): 보상형 광고 **1회** → 상세 결과 열람
- `📋 내 고민` 탭에 내가 올린 사연이 카드로 쌓입니다(잠긴 상태: 🔒 상세 결과 보기 · 보상형 광고 1회).
- 카드를 누르면 잠금 시트가 뜨고 → **[광고 보고 상세 결과 열기]** → 보상형 광고 1회 완료 → 그 사건의
  - **전국 결과** (A/B 비율 막대·표 수·한 줄 총평: 압승/우세/초박빙/동률)
  - **유형별 통계** (연인·직장·친구·가족·소비… 유형별 사건 수·표 수·A 우세 비율, 내 사건 유형 강조)
  - **댓글 전체**
  가 열립니다.
- 잠금 해제는 **이번 실행 동안 유지**(`sessionStorage`) → 앱을 새로 켜면 다시 광고 1회. (`no-ads pass` 구매 시 영구 해제)
- **테스트 모드(기본)**: `AdsConfig.provider = 'test'` 이면 실제 광고 대신 **3초 시뮬레이션 보상형 광고 모달**이 뜹니다. 3초 동안은 닫기/보상 버튼이 잠겨 있고(중간 클릭 무시), 진행 바 0→100% 후 "보상 받고 닫기"가 열립니다. 실제 광고가 아니라는 라벨이 모달 상단에 표시됩니다.
- **실제 광고**: `provider = 'admob'` + `@capacitor-community/admob` 보상형(`prepareRewardVideoAd` → `showRewardVideoAd`, `onRewardedVideoAdReward` 이벤트)로 연결되어 있습니다. 플러그인이 없는 웹 미리보기에서는 자동으로 테스트 모달로 대체됩니다.

### ③ 선택 옵션: 인앱결제 슬롯 `광고 없이 바로 보기 · 상단 고정 (1,100원)`
- 잠금 시트와 `내 고민` 헤더에 버튼이 있습니다: **"광고 없이 바로 보기 · 상단 고정 · 1,100원 (선택)"**.
- 상품 ID: `onesec_judge_noads_1100` · 가격: `1,100원` (일회성) · 혜택: 보상형 광고 없이 모든 내 고민 상세 열람 + 내 고민 목록 상단 고정(`pinned`).
- 현재는 **안내 시트만** 표시합니다(테스트/로컬 모드에서 실제 결제가 일어나지 않음). 스토어 빌드에서 **Google Play Billing / App Store StoreKit** 상품과 연결하는 자리이며, 결제 성공 시 `RewardAd.grantNoAdsPass()` + `DataAdapter.setPinned(caseId, true)`를 호출하면 됩니다(함수는 이미 준비됨).

---

## 3. 바로 미리보기 (로컬, 결제·설치 0원)

```bash
cd revenue-kit/one-sec-judge-app
python3 -m http.server 8080 --directory www
# 브라우저에서 http://localhost:8080  (또는 폰과 같은 Wi-Fi에서 PC IP:8080)
```

체험 순서:
1. **판결하기** — A/B를 연달아 누릅니다. 광고가 한 번도 안 뜨고 결과·티어가 쌓입니다.
2. **사연 올리기** — 상황·A·B 입력 → 접수 → 자동으로 `내 고민` 탭 이동(잠긴 카드).
3. 잠긴 카드의 **🔒 상세 결과 보기** → 시트에서 **[광고 보고 상세 결과 열기]** → 3초 카운트다운 → **[보상 받고 닫기]** → 상세 결과(전국 결과·유형별 통계·댓글 전체).
4. **[광고 없이 바로 보기 · 상단 고정 · 1,100원]** 버튼을 누르면 인앱결제 슬롯 안내가 뜹니다.
5. 로컬 모드라 "전국 결과"는 이 기기의 표만 집계됩니다(화면에 `로컬 모드 · 이 기기 집계` 배지). Supabase를 연결하면 `실시간 DB 집계` 배지로 바뀝니다.

---

## 3-B. v1.2 기능 — 3심제 · 나라별 판결문 · 15개 언어 (2026-12-28)

- **3심제 (`1심 지방법원 → 2심 고등법원 항소심 → 3심 대법원 상고심`)** — 사건 작성자(내 고민 상세)만:
  - 각 사건에 `courtLevel`(1/2/3) · `appealNote`(추가 변론 1줄) · `finalized`(3심 최종 확정) · `reversed`(원심 대비 역전) · `history`(심급별 판결 스냅샷) 필드.
  - 1심 결과를 연 상세 화면 아래 **[⚖️ 항소하기 · 2심 고등법원]** → 억울한 점 1줄 추가 변론 → 인지대 안내(보상형 광고 2회 또는 500원 · **테스트 모드 무료 체험**) → `courtLevel: 2`, **`⚖️ 항소심 역전!`**(판세 뒤집힘) 또는 **`⚖️ 항소심 진행 중`** 배지.
  - 2심 결과 후 **[🏛️ 상고하기 · 3심 대법원]** → 최후 추가 변론 1줄 → 3심 인지대 안내(1,100원·친구 3명·보상형 광고 3회 · **테스트 모드 무료 체험**) → `courtLevel: 3` + `finalized: true`, **`기각(원심 확정)`** 또는 **`💥 파기환송 대역전!`** 선고 → 더 이상 항소 불가(UI + `DataAdapter.appeal()` 이중 차단) → **대법원 최종 판결문 자동 발급**.
  - 테스트/로컬 모드에서는 2심 때 **모의 배심원 50명**, 3심 때 **모의 대법원 배심원 100명+** 를 결정적(사건 id+심급+변론 해시, ±20%p 스윙)으로 소환해 표를 채웁니다(`user_id: u_sim2_…/u_sim3_…`, `simulated: true`). Supabase 실서버 모드도 같은 규칙으로 투표·케이스 컬럼을 갱신합니다.
  - `⚖️ 판결하기` 카드 상단에 심급 배지(`1심 지방법원` / `2심 항소심` / `3심 대법원`), 2·3심 사건에는 **추가 변론 박스**가 함께 표시됩니다.
- **나라별 실제 법원 판결문 양식** — 현재 언어에 따라 모달 카드 · 텍스트 복사 · SVG 카드가 자동 전환:
  - 🇰🇷 `ko` 대한민국 대법원 판결문(사건번호·주문·이유·배심원 N명·직인) / 🇺🇸 `en` SUPREME COURT VERDICT(CASE NO.·RULING(AFFIRMED/OVERTURNED)·OPINION·JURY SEAL) / 🇯🇵 `ja` 最高裁判所 判決書(事件番号·主文·理由·判決印) / 🇪🇸 `es` SENTENCIA DEL TRIBUNAL(EXPEDIENTE·FALLO·MOTIVOS·SELLO) / 🇨🇳 `zh-CN` 最高法院判决书(案号·主文·理由) / 🇹🇼 `zh-TW` 最高法院判決書(案號·主文·理由) / 그 외 9개 언어는 `GLOBAL COURT VERDICT` 국제 표준 + 해당 언어 라벨.
- **15개 주요 언어 UI 틀** — `ko, en, ja, zh-CN, zh-TW, es, pt, fr, de, id, vi, th, hi, ar, ru` 사전 84키(탭·버튼·계급 9단계·결과·판결문 헤더·항소/상고·인지대 안내) × 15언어.
  - `ar`(아랍어) 선택 시 `<html dir="rtl">` 자동 전환(그 외 `ltr`), `navigator.language` 자동 감지, 상단에 3개 빠른 버튼(한/영/일) + **15개 언어 드롭다운**(`#langSelect`), 선택은 `localStorage(osj_lang_v1)` 저장.
  - `sw.js` 캐시 버전 `one-sec-judge-shell-v4`(v1.3).
- **광고 원칙 그대로**: `⚖️ 판결하기`(Voter) 탭은 1심·2심·3심 어디서나 광고·잠금·IAP 요소 **0개**(항소·상고 시트/인지대 안내는 `내 고민` 상세에서만, 테스트 모드 무료 체험 · 광고 호출 0).

---

## 3-C. v1.3 기능 — 공유 딥링크 + OG 미리보기 (2026-12-28)

- **공유 URL**: 사건 공유·내 고민 공유·판결문 공유는 `https://junamlee50-cmyk.github.io/one-sec-judge-app/app/?case=<사건ID>`, 성향 공유는 `https://junamlee50-cmyk.github.io/one-sec-judge-app/app/`.
- **공유 방식**: `navigator.share({ title, text, url })`(안드로이드·아이폰 네이티브 공유 시트 → 카톡·문자) → 미지원 시 URL 포함 문구를 클립보드 복사(`sharePreview`/`personaShareText` 문구 상자 폴백 유지).
- **딥링크 직행**: 앱 시작 시 `location.search`의 `case`(우선 `URLSearchParams`, 미지원 환경은 정규식 폴백)를 읽어 일치하는 사건이 있으면 `⚖️ 판결하기` 탭에서 그 사건을 바로 열어줌. 없는 ID면 기본 첫 사건으로 안전 폴백.
- **판결문 공유 버튼**: 판결문 모달에 `#judgmentShareBtn` (`📣 판결문 공유`) 추가.
- **OG 태그**: `www/index.html`·`docs/index.html`·`docs/app/index.html`에 `og:title`·`og:description`·`og:image`(`…/app/og-image-1024x500.png`)·`og:url`·`twitter:card=summary_large_image`.
- **동기화**: `www/` 와 `docs/app/` 동일(검증 22a).

---

## 4. 검증 결과

```bash
python3 revenue-kit/one-sec-judge-app/validate.py --json revenue-kit/one-sec-judge-app/validation-report.json
```

- **101/101 checks PASS** (0 failed) — v1.0(46) + v1.1(23) + **v1.2(25: `19a`~`19l` 3심제, `20a`~`20f` 나라별 판결문, `21a`~`21g` 15개 언어·RTL·드롭다운·sw v4·Voter 광고 0)** + **v1.3(7: `22a`~`22g` 공유 딥링크·navigator.share·클립보드/문구상자 폴백·?case= 직행·OG 태그 3곳)** — 결과 원문: `validation-report.json`
- 정적: 필수 파일 22개, `capacitor.config.json`(appId/appName/webDir), `package.json`, `manifest.webmanifest`, JS 문법(esprima) 4개 파일, HTML 태그 밸런스·중복 id 0·`$()`/`getElementById` 60개 참조 전부 존재, `<canvas>` 0개, 스크립트 로드 순서, PWA/iOS 메타, **#tabJudge 광고 요소 0개**, 시드 12건 `app.py`와 완전 일치, 이미지 해상도/모드(512/180/1024×500/192/maskable), 개인정보처리방침(한/영·연락처·AdMob·Supabase·1,100원·외부 리소스 없음), CI YAML 2개 파싱, Android 패치 스크립트 **드라이런**(시크릿 없음→debug 서명, 있음→release 서명, VIBRATE·portrait·app_name·AdMob meta-data).
- 런타임(QuickJS + DOM 시뮬레이션): 첫 로드(시드 12건, 최신 `c12` 먼저), Voter A 투표→결과·통계·광고 0회, 다음 사건 B 투표→`열혈 배심원`, 한 줄 변론·공유(광고 0회), 사연 접수(빈 값 오류→성공→내 고민 잠긴 카드), 다른 이용자 3표(A2:B1)+변론 2개 반영, 잠금 시트(광고/1,100원/나중에), **보상형 3초 카운트다운**(0%→50%→100%, 1.5초 중간 클릭 무시, 3초 후 '보상 받고 닫기'), 상세 결과(A 67% : B 33%·유형별 통계·댓글 전체 2개·세션 저장), 재열람 시 광고 생략, IAP 안내 시트, no-ads pass 시 광고 생략, **전체 실행 광고 호출 총 1회**, Supabase 모드(3개 GET·upsert POST·submit·comment·detail·local 복귀 0요청).
- 에셋 재생성: `python3 revenue-kit/one-sec-judge-app/scripts/make-assets.py`

---

## 5. Android 빌드·출시 순서

### A. GitHub Actions로 AAB 받기 (권장 — 손 풀 일이 가장 적음)
1. GitHub에 새 저장소 생성 (예: `one-sec-judge-app`, private 가능 — 대표님 계정 `junamlee50-cmyk`).
2. 이 폴더(`revenue-kit/one-sec-judge-app/`)의 내용을 저장소 루트로 push(또는 GitHub 웹 업로드).
3. `ci/build-android-aab.yml` 파일을 저장소의 **`.github/workflows/build-android-aab.yml`** 로 복사.
4. GitHub → Actions 탭 → **Build Android AAB (1초 판결)** → *Run workflow*.
5. 완료되면 실행 화면 아래 Artifacts에서 **`onesecjudge-release-aab`** 다운로드(`app-release.aab`).

> 워크플로가 자동으로: `versionCode 1` · `versionName "1.2.0"` · 앱 이름 `1초 판결` · VIBRATE · portrait · AdMob meta-data · **런처 아이콘 교체(`android-assets/icons/` → Capacitor res)** · gradle JVM 힙 2048m 을 적용합니다.
> 런처 아이콘 재생성: `python3 scripts/make-android-icons.py` (적응형 전경은 108dp 안전 영역 66dp 안에 저울 심볼 배치).

**서명 키(Play 업로드용) — 시크릿 4개**
시크릿이 없으면 debug 키로 서명된 검증용 AAB가 나옵니다(Play 업로드 불가). 저장소 *Settings → Secrets and variables → Actions* 에 아래 4개를 넣으면 release 서명됩니다.

```bash
# 키스토어 생성 (Android Studio 번들 JDK의 keytool 또는 JDK 21 설치 PC)
keytool -genkeypair -v -keystore onesecjudge-upload.jks -alias onesecjudge \
  -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 onesecjudge-upload.jks > onesecjudge-upload.jks.b64   # macOS: base64 -i 파일 -o 출력
```
| Secret 이름 | 값 |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `onesecjudge-upload.jks.b64` 내용 전체 |
| `ANDROID_KEYSTORE_PASSWORD` | 키스토어 비밀번호 |
| `ANDROID_KEY_ALIAS` | `onesecjudge` |
| `ANDROID_KEY_PASSWORD` | 키 비밀번호 |

> 🔑 키스토어와 비밀번호는 절대 잃어버리지 마세요(이후 모든 업데이트의 upload key). 스택 업!의 키와 **다른 새 키**를 쓰세요. 안전한 곳에 백업.

### B. Play Console 등록 (사람이 로그인해서 진행 — 이 패키지는 하지 않음)
1. **앱 만들기**: 앱 이름 `1초 판결`, 기본 언어 한국어, 앱(무료), 광고 포함 **예**(보상형 광고).
   - Google Play 개발자 계정은 `junamlee50@gmail.com`으로 이미 보유(스택 업! 때 등록) → **$25 재지불 없음**.
2. **스토어 등록정보**: 앱 아이콘 `store-assets/icon-512.png`, 그래픽 이미지 `store-assets/feature-graphic-1024x500.png`, 스크린샷 2장 이상(실기기 캡처 필요 — 아직 없음), 짧은/긴 설명.
3. **앱 콘텐츠**: 개인정보처리방침 URL(`docs/`를 GitHub Pages에 올린 주소), 데이터 안전 양식(익명 식별자·사용자 작성 콘텐츠·광고 ID 고지), 콘텐츠 등급 설문(IARC), 타깃 연령.
4. **출시 트랙**: 내부 테스트 → 비공개 테스트(신규 개인 계정은 **12명 × 14일** 요건, 스택 업! 때와 동일) → 프로덕션.
5. **런처 아이콘(1회)**: Android Studio에서 `npx cap open android` → `app > res` 우클릭 → *New > Image Asset* → `store-assets/icon-512.png` 선택 → Background `#171614` → Generate.

### C. 로컬 Android Studio 빌드 (선택)
```bash
cd revenue-kit/one-sec-judge-app
npm install                    # Capacitor 9.2.1 + Admob 9.1.2
npx cap add android            # android/ 폴더 최초 생성
npx cap sync android
npx cap open android           # Android Studio → Build > Generate Signed App Bundle
# 또는 CLI: npm run aab  → android/app/build/outputs/bundle/release/*.aab
```
- `AndroidManifest.xml`에 `VIBRATE` 권한·`screenOrientation="portrait"`·AdMob `APPLICATION_ID` meta-data, `strings.xml` 앱 이름 `1초 판결` — CI 워크플로의 패치 스크립트가 자동으로 해 주며, 로컬 빌드에서는 같은 내용을 수동으로 넣으면 됩니다(빠진 값을 CI 패치 코드에서 복사해도 됨). `www/js/ads.js`의 `androidAppId` 값을 그대로 읽어 meta-data에 넣습니다.
- Capacitor 기본 템플릿 최신 `targetSdk`가 그대로 Play 요건을 충족합니다.

---

## 6. iOS 빌드·출시 순서

> iOS는 **Mac + Xcode 16 이상 + CocoaPods** 가 필요하고, App Store 제출에는 **Apple Developer Program 가입($99/년, 대표님 직접 결제)** 이 필요합니다.

### A. 무료 PWA로 먼저 출시 (결제 0원 — 추천 첫 단계)
`www/` 폴더를 GitHub Pages(저장소 Settings → Pages → Branch main / root 또는 `/docs`) 또는 Cloudflare Pages에 올리면, iPhone Safari에서 **공유 → 홈 화면에 추가**, Android Chrome에서 **앱 설치**로 아이콘·전체화면·오프라인 앱 셸이 그대로 동작합니다. 스토어 심사 없이 지금 바로 배포 가능합니다.

### B. Xcode 로컬 빌드 (Mac)
```bash
cd revenue-kit/one-sec-judge-app
npm install
npx cap add ios               # ios/ 폴더 최초 생성 (CocoaPods pod install 자동)
npx cap sync ios
npx cap open ios              # Xcode
```
1. Xcode → Target `App` → **Signing & Capabilities**: Team 선택(Apple ID), Bundle Identifier `com.junamlee.onesecjudge` 확인.
2. `ios/App/App/Info.plist`에 추가(ci 워크플로와 동일 내용):
   - `CFBundleDisplayName` = `1초 판결`
   - `GADApplicationIdentifier` = 본인 AdMob iOS 앱 ID (지금은 Google 테스트 ID `ca-app-pub-3940256099942544~1458002511`)
   - `NSUserTrackingUsageDescription` = "더 관련성 높은 광고를 보여 드리기 위해 광고 식별자를 사용합니다…"
3. 실기기(개발자 모드)에서 실행 확인 → **Product > Archive** → Organizer → **Distribute App → App Store Connect**.
4. App Store Connect: 앱 레코드 생성(번들 ID `com.junamlee.onesecjudge`, 이름 `1초 판결`), 개인정보처리방침 URL, 연령 등급, 스크린샷(6.9"/6.5" 필수), 심사 제출.

### C. GitHub Actions 미리보기 (무서명 컴파일 검증)
`ci/build-ios-unsigned.yml`을 저장소의 `.github/workflows/`에 복사하면 `macos-15` 러너에서 `cap add ios` → Info.plist 패치 → `xcodebuild … CODE_SIGNING_ALLOWED=NO`로 **실기기용 무서명 `.app`** 컴파일을 검증하고 `onesecjudge-ios-unsigned.zip` 아티팩트를 남깁니다. **서명이 없어 App Store 제출용은 아닙니다.**(제출은 위 B의 Xcode 서명 Archive로)
- Actions macOS 러너는 private 저장소 무료 한도(월 2,000분)에 macOS 배수가 붙으니 자주 돌리지 마세요.

---

## 7. Supabase 무료 실시간 DB — 5분 연결 체크리스트

1. [supabase.com](https://supabase.com) → **New project** (무료, 리전은 **Northeast Asia (Seoul)** 권장).
2. **SQL Editor** → 아래 SQL을 통째로 붙여넣고 **Run**.
3. **Project Settings → API** → `Project URL` 과 `anon public` key 복사.
4. `www/js/data-adapter.js` 맨 위 `CONFIG` 수정:
   ```js
   API_MODE: 'supabase',
   SUPABASE_URL: 'https://<프로젝트>.supabase.co',
   SUPABASE_ANON_KEY: 'eyJhbGciOi...',
   ```
5. 확인: 브라우저 일반 창 + 시크릿 창에서 같은 사건에 각각 투표 → 새로고침하면 두 표가 합산. `내 고민` 상세에 **`실시간 DB 집계`** 배지가 뜨면 성공. (10초 폴링 + 화면 복귀 시 새로고침, `POLL_MS`로 조절)
6. (선택) 무료 플랜 한도·휴면 정책은 Supabase 요금 페이지에서 확인(초기 규모에 충분). Supabase는 장기 미사용 프로젝트를 일시정지할 수 있으니 운영 시작 후엔 주기적으로 접속.

```sql
-- 1초 판결 — Supabase 스키마 (SQL Editor에 통째로 붙여넣고 Run)
create table if not exists osj_cases (
  id text primary key,
  cat text not null,
  q text not null,
  ctx text not null default '',
  opt_a text not null,
  opt_b text not null,
  created_by text not null,
  created_at bigint not null,
  pinned boolean not null default false
);
create table if not exists osj_votes (
  case_id text not null references osj_cases(id) on delete cascade,
  user_id text not null,
  pick text not null check (pick in ('A','B')),
  created_at bigint not null,
  primary key (case_id, user_id)
);
create table if not exists osj_comments (
  id bigserial primary key,
  case_id text not null references osj_cases(id) on delete cascade,
  user_id text not null,
  side text not null check (side in ('A','B')),
  body text not null,
  created_at bigint not null
);

alter table osj_cases enable row level security;
alter table osj_votes enable row level security;
alter table osj_comments enable row level security;

drop policy if exists osj_cases_read on osj_cases;
drop policy if exists osj_cases_insert on osj_cases;
drop policy if exists osj_cases_update on osj_cases;
drop policy if exists osj_votes_read on osj_votes;
drop policy if exists osj_votes_insert on osj_votes;
drop policy if exists osj_votes_update on osj_votes;
drop policy if exists osj_comments_read on osj_comments;
drop policy if exists osj_comments_insert on osj_comments;

create policy osj_cases_read   on osj_cases   for select using (true);
create policy osj_cases_insert on osj_cases   for insert with check (true);
create policy osj_cases_update on osj_cases   for update using (true) with check (true);   -- 1,100원 패스 '상단 고정'용(안 쓰면 삭제)
create policy osj_votes_read   on osj_votes   for select using (true);
create policy osj_votes_insert on osj_votes   for insert with check (true);
create policy osj_votes_update on osj_votes   for update using (true) with check (true);   -- 투표 변경(upsert)
create policy osj_comments_read   on osj_comments for select using (true);
create policy osj_comments_insert on osj_comments for insert with check (true);

-- 초기 시드 12건 (app.py SEED_CASES 와 동일)
insert into osj_cases (id, cat, q, ctx, opt_a, opt_b, created_by, created_at, pinned) values
('c01','직장','점심 1/N인데 팀장이 혼자 메뉴 2배 비싼 거 시킴','결제할 때 조용히 계산서 내미는 상황','말없이 그냥 똑같이 N분의 1','본인 먹은 건 따로 계산하자고 말함','system',1735340000,false),
('c02','연인','카톡 읽씹 6시간째, 인스타 스토리는 방금 올라옴','별일 아닌 안부 연락이었는데 기분이 묘함','바빴겠거니 하고 그냥 기다린다','기분 상했다고 솔직하게 말한다','system',1735340001,false),
('c03','친구','결혼식 축의금, 3년 연락 없던 친구가 모바일 청첩장만 보냄','예전 대학 동기, 밥도 안 먹음','축의금 5만 원만 보내고 안 감','읽고 축하 멘트만 하고 패스','system',1735340002,false),
('c04','소비','18만 원짜리 운동화, 1년에 100번 신을까 말까 고민 중','장바구니 넣은 지 3일째','매일 생각나면 사는 게 이득','일주일 더 묵혀 보고 안 잊히면 구매','system',1735340003,false),
('c05','가족','명절 당일, 친정 vs 시댁 방문 시간 2시간 차이 논쟁','어느 쪽 먼저 가느냐로 매년 신경전','거리가 먼 곳부터 먼저 들른다','올해·내년 번갈아 가며 공평하게','system',1735340004,false),
('c06','친구','여행 총무가 항공권 마일리지 3만 포인트를 본인 걸로 적립함','현금 할인은 없었고 정산은 정확했음','총무 고생값으로 넘겨 준다','사전에 말 안 했으니 기분 나쁘다','system',1735340005,false),
('c07','직장','퇴근 5분 전 상사가 ''혹시 이거 내일 아침까지 가능?''','내일 오전 회의 자료, 야근하면 1시간 걸림','오늘 끝내고 내일 편하게 출근','내일 아침 출근해서 한다고 선 그음','system',1735340006,false),
('c08','연인','기념일 선물로 ''현금 봉투'' vs ''내가 고른 깜짝 선물''','사귄 지 2년 된 커플','실용 최고, 현금이나 상품권','정성이 먼저, 직접 고른 선물','system',1735340007,false),
('c09','소비','배달비 4,500원 아끼려고 걸어서 15분 포장하러 가기','날씨 맑고 시간 여유 있음','산책 겸 당연히 걸어서 포장','시간이 돈, 그냥 배달 시킨다','system',1735340008,false),
('c10','가족','부모님께 드릴 용돈, 10만 원×12달 vs 명절·생신 몰아주기','연간 총액은 똑같이 120만 원','매달 10만 원 꾸준히 드리기','명절·생신 때 두툼하게 한 방에','system',1735340009,false),
('c11','친구','10년 지기 친구가 차 빌려 달라고 함 (보험은 내 이름)','근교 2시간 거리 당일치기','믿으니까 흔쾌히 빌려 준다','사고 나면 우정 끝, 정중히 거절','system',1735340010,false),
('c12','연인','데이트 중 상대가 10분마다 주식·코인 시세 확인함','밥 먹는 동안에도 휴대폰 힐끔','중요한 타이밍일 수 있으니 이해','데이트 땐 폰 내려놓자고 요청','system',1735340011,false)
on conflict (id) do nothing;

-- v1.2 3심제(1심 → 2심 항소심 → 3심 대법원) 컬럼 — 기존 테이블이 있으면 한 번만 실행
alter table osj_cases add column if not exists court_level int  not null default 1;
alter table osj_cases add column if not exists appeal_note text not null default '';
alter table osj_cases add column if not exists finalized   boolean not null default false;
alter table osj_cases add column if not exists reversed    boolean not null default false;
alter table osj_cases add column if not exists history     jsonb   not null default '[]'::jsonb;
```

> 참고: 익명 앱이라 anon 키로 누구나 사연·투표·변론을 insert할 수 있는 정책입니다(로그인 없음). 스팸·욕설 대응(신고·숨김, 또는 Supabase Edge Function 검열)은 운영 시작 후 다듬으면 됩니다.

---

## 8. AdMob 보상형 광고 — 광고 단위 ID 넣는 위치

`www/js/ads.js` 맨 위 `AdsConfig` 한 곳만 바꾸면 됩니다.

```js
provider: 'admob',                                  // 'test' → 'admob'
admob: {
  androidRewardedUnitId: 'ca-app-pub-…/…',          // ① Android 보상형 광고 단위 ID
  iosRewardedUnitId:     'ca-app-pub-…/…',          // ② iOS 보상형 광고 단위 ID
  androidAppId:          'ca-app-pub-…~…',          // ③ Android 앱 ID (CI 패치가 AndroidManifest meta-data에 자동 삽입)
  iosAppId:              'ca-app-pub-…~…'           // ④ iOS 앱 ID (ci iOS 워크플로/수동으로 Info.plist GADApplicationIdentifier)
}
```
1. [AdMob](https://admob.google.com) → **앱 추가**(Android/iOS 각각) → 앱 ID(③④) 생성.
2. **광고 단위 → 보상형** 생성 → 광고 단위 ID(①②).
3. `@capacitor-community/admob`은 `package.json`에 이미 포함(9.1.2) → `npm install && npx cap sync` 후 빌드하면 `window.Capacitor.Plugins.AdMob`이 잡히고, `provider: 'admob'`일 때 `prepareRewardVideoAd` → `showRewardVideoAd` → `onRewardedVideoAdReward` 이벤트로 보상 처리합니다.
4. 지금 들어 있는 값은 **Google 공식 테스트 ID**입니다(실제 수익 없음, 테스트 광고만 표시). 출시 전에 위 4개를 본인 값으로 교체.
5. iOS는 ATT(앱 추적 투명성) 권한 문구(`NSUserTrackingUsageDescription`)가 Info.plist에 있어야 하며, AdMob 동의(UMP) 메시지는 AdMob 콘솔의 개인정보 메시지 설정을 따르면 됩니다.
6. **광고를 켜기 전까지는 `provider: 'test'` 그대로** 두면 3초 시뮬레이션 모달로 UX를 그대로 쓸 수 있습니다.

---

## 9. 대표님이 직접 결정·진행할 사항 요약

| # | 결정/작업 | 비용 | 비고 |
|---|---|---|---|
| 1 | **Apple Developer Program 가입** → iOS App Store 출시 여부·시점 | **$99/년** (직접 결제) | Mac·Xcode 필요. 무료로 먼저 `www/` PWA 배포 가능(아이폰 홈 화면 추가) |
| 2 | **Google Play 새 앱 만들기** (`1초 판결`) | $0 | 개발자 계정 `junamlee50@gmail.com` 이미 보유(스택 업! 등록으로 $25 지불 완료). 신규 개인 계정은 비공개 테스트 12명×14일 요건 |
| 3 | **AdMob 계정 + 보상형 광고 단위 ID 2개(Android/iOS) + 앱 ID 2개** | $0 | `www/js/ads.js`의 `AdsConfig`에 입력. 그 전엔 테스트 모드(3초 모달) |
| 4 | **Supabase 프로젝트 생성**(무료) → 위 SQL 실행 → URL/anon key 입력 | $0 | `www/js/data-adapter.js`의 `CONFIG`. 안 하면 로컬 모드로 그대로 동작 |
| 5 | **개인정보처리방침 공개 URL** — `docs/` 폴더를 GitHub Pages에 올리기 | $0 | 스토어 등록정보에 `https://<계정>.github.io/<저장소>/privacy-policy.html` 입력 |
| 6 | **인앱결제 `광고 없이 바로 보기 · 상단 고정 1,100원` 실제 판매 여부** | $0~ | 판매하려면 Play Console·App Store Connect에 상품 `onesec_judge_noads_1100` 등록 + 결제 연동(Billing/StoreKit) |
| 7 | **스토어 스크린샷 2장 이상** (실기기 캡처) | $0 | 아직 없음. 앱을 폰에서 열어 ① 판결하기 ② 상세 결과(또는 잠금 시트) 캡처 (Play: 1080×1920 권장) |
| 8 | **업로드 키스토어 생성·백업** + GitHub Secrets 4개 | $0 | 잃어버리면 업데이트 불가. 스택 업! 키와 별도로 |
| 9 | **GitHub 저장소 공개/비공개** 결정 → `ci/*.yml`을 `.github/workflows/`에 복사 | $0 | private + Actions macOS는 무료 한도 소모 큼 |
| 10 | 앱 카테고리·등급 설문·데이터 안전 답변 확정 | $0 | 카테고리: 엔터테인먼트(또는 라이프스타일), 광고 포함: 예 |

---

## 10. 폴더 구조

```
revenue-kit/one-sec-judge-app/
├── README.md                       ← 이 문서
├── capacitor.config.json           ← appId com.junamlee.onesecjudge / appName 1초 판결 / webDir www
├── package.json                    ← Capacitor 9.2.1 + @capacitor-community/admob 9.1.2
├── validate.py · validation-report.json
├── www/                            ← 웹 자산 = PWA 루트 = Capacitor webDir
│   ├── index.html                  ← OG 미리보기 메타 태그(v1.3)
│   ├── manifest.webmanifest
│   ├── sw.js                       ← 캐시 v4
│   ├── og-image-1024x500.png       ← OG 공유 카드 이미지
│   ├── js/{data-adapter.js, ads.js, app.js}
│   └── icons/{icon-192.png, icon-512.png, maskable-512.png, apple-touch-icon.png}
├── store-assets/{icon-512.png, apple-touch-icon-180.png, feature-graphic-1024x500.png}
├── android-assets/icons/           ← Android 런처 아이콘(적응형 전경 포함, CI가 res로 복사)
├── docs/{privacy-policy.html, index.html, .nojekyll}   ← GitHub Pages 루트로 그대로 사용
├── docs/app/                       ← www/ 와 동일 동기화
├── ci/{build-android-aab.yml, build-ios-unsigned.yml}  ← .github/workflows/ 로 복사
└── scripts/{make-assets.py, make-android-icons.py}     ← 아이콘·그래픽 재생성
```

> `ios/`·`android/` 네이티브 폴더는 `npx cap add android|ios`가 Capacitor 템플릿으로 생성합니다(용량·서명 이슈로 여기에는 두지 않음). 이 패키지의 `capacitor.config.json`·`package.json`이 양 플랫폼 공통 설정입니다.
