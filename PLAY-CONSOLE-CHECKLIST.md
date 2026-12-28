# 📋 1초 판결 (com.junamlee.onesecjudge) — Play Console 등록 체크리스트 & 붙여넣기 자산

- 기준일: **2026-12-28 (KST)** · 대상 빌드: **v1.2.0 (versionCode 1)** · GitHub 저장소 `junamlee50-cmyk/one-sec-judge-app` (public)
- 개발자 계정: `junamlee50@gmail.com` · **`Junamlee` (`6070249394948013267`, 개인 계정)** — 스택 업! 등록 때 $25 개발자 등록비 납부 완료
- 결제: **$0** (이 앱 등록에는 추가 비용 없음)
- ⚠️ 신규 개인 계정 요건: 프로덕션 출시 전 **비공개 테스트(12명 × 14일)** 요건이 스택 업!과 동일하게 적용될 가능성이 높음 → 내부 테스트 → 비공개 테스트 12명×14일(BetaLobby 품앗이) → 프로덕션 순서.

---

## 0. 지금 상태 / 빌드 파이프라인

| 항목 | 상태 | 비고 |
|---|---|---|
| 서명 `.aab` | ⏳ 워크플로 커밋·Secrets 등록 대기 | GitHub App 토큰 403(`workflows`/`secrets`). 아래 0-A·0-B가 끝나면 Actions가 자동 빌드 |
| 워크플로 파일 | ✅ 내용 준비 완료 | `ci/build-android-aab.yml` (로컬 `.github/workflows/build-android-aab.yml`과 동일) |
| 업로드 키스토어 | ✅ 생성 완료 | `signing/upload-keystore.p12` (alias `upload`, CN=Junamlee/O=Junamlee/L=Busan/C=KR, ~2054-05-15) — **커밋·평문 노출 금지** |
| 키스토어 비밀번호 | ✅ vault 저장 | `ONESEC_JUDGE_KEYSTORE_PASSWORD` (vault named secret) |
| 키스토어 base64 | ✅ vault 저장 | `ONESEC_JUDGE_KEYSTORE_BASE64` (또는 `signing/keystore.b64.txt`) |
| 개인정보처리방침 | ✅ LIVE | `https://junamlee50-cmyk.github.io/one-sec-judge-app/privacy-policy.html` (HTTP 200, 15,526 B) |
| 웹앱(PWA) | ✅ LIVE (v1.3) | `https://junamlee50-cmyk.github.io/one-sec-judge-app/app/` (HTTP 200, og 태그 반영) |
| 아이콘 512 | ✅ 검증 | `store-assets/icon-512.png` **512×512 RGB** |
| 그래픽 이미지 | ✅ 검증 | `store-assets/feature-graphic-1024x500.png` **1024×500 RGB** |
| OG 공유 이미지 | ✅ LIVE | `.../app/og-image-1024x500.png` (1024×500, HTTP 200, 27,629 B) |
| 스마트폰 스크린샷 | ❌ **없음 (필수 2장 이상)** | 등록 전 실기기/브라우저에서 캡처 필요 — 3장 권장(아래 4번) |
| QA 검증 | ✅ **101/101 PASS** | `validate.py` (`validation-report.json`), v1.3 공유 딥링크·OG 포함 |

### 0-A. GitHub 웹에서 워크플로 파일 커밋 (대표님 클릭 1회)
1. https://github.com/junamlee50-cmyk/one-sec-judge-app/new/main/.github/workflows?filename=build-android-aab.yml
   - 새 파일 경로 `.github/workflows/build-android-aab.yml`
   - 내용: 저장소에 이미 올라간 **`ci/build-android-aab.yml` 파일 전체**를 그대로 붙여넣기 → Commit changes (main)
2. 커밋 즉시 push 트리거(`paths: .github/workflows/build-android-aab.yml`)로 Actions **Build Android AAB (1초 판결)** 가 실행됩니다.
   - 시크릿이 아직 없으면 → **debug 서명 검증용** `.aab` (Play 업로드 불가)가 나옵니다.
   - 시크릿 등록 후 *Run workflow* 재실행 → **정식 업로드 키 서명 `.aab`** (Play 업로드 가능).
3. 저장소 Actions 탭 → Artifacts **`onesecjudge-release-aab`** 다운로드.

### 0-B. GitHub Actions Secrets 4개 (repo Settings → Secrets and variables → Actions → New repository secret)
https://github.com/junamlee50-cmyk/one-sec-judge-app/settings/secrets/actions

| Secret 이름 | 값 |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | vault `ONESEC_JUDGE_KEYSTORE_BASE64` 또는 `revenue-kit/one-sec-judge-app/signing/keystore.b64.txt` 전체 (3,608자) |
| `ANDROID_KEYSTORE_PASSWORD` | vault `ONESEC_JUDGE_KEYSTORE_PASSWORD` |
| `ANDROID_KEY_ALIAS` | `upload` |
| `ANDROID_KEY_PASSWORD` | vault `ONESEC_JUDGE_KEYSTORE_PASSWORD` 와 같은 값 |

> 비밀번호 값은 채팅·문서·커밋 어디에도 평문으로 적지 않는다. 브라우저 로그인(GitHub) 후 `gh secret set` 또는 `browser_fill_secret(secret_name=…)`으로 vault에서 바로 넣는다.
> 키스토어(`upload-keystore.p12`)는 앱 업데이트(같은 업로드 키) 때마다 필요 — 백업 필수, 잃으면 업로드 키 초기화 요청이 필요하다.

---

## 1. 앱 기본 정보 (Play Console → 앱 만들기)

| 필드 | 값 |
|---|---|
| 앱 이름 (≤30자) | **`1초 판결 — 고민은 올리고, 판결은 1초에`** (24자) |
| 기본 언어 | 한국어 (`ko`) — 앱 UI 15개 언어 지원 |
| 패키지 이름 | `com.junamlee.onesecjudge` |
| 앱 또는 게임 | **앱** (게임 아님) |
| 무료/유료 | **무료** (광고 + 추후 선택 인앱결제 슬롯) |
| 카테고리 | **엔터테인먼트** (대안: 라이프스타일) |
| 태그 | 설문 · 재미 · 커뮤니티 (콘솔 추천에서 선택) |
| 이메일 (공개) | `junamlee50@gmail.com` |
| 공개 전화번호 (판매자 선언·처리방침 기재) | `010-5652-0502` |
| 웹사이트 | `https://junamlee50-cmyk.github.io/one-sec-judge-app/` |
| 개인정보처리방침 URL | `https://junamlee50-cmyk.github.io/one-sec-judge-app/privacy-policy.html` |
| 버전 | `versionName 1.2.0` · `versionCode 1` |

---

## 2. 스토어 등록정보 — 붙여넣기 문안

### 2-1. 짧은 설명 (≤80자, 57자)
```
고민은 올리고, 판결은 1초에! A vs B 1초 투표, 판결 화면 광고 0개 · 3심제 대법원 판결문
```

### 2-2. 긴 설명 (≤4,000자)
```
⚖️ 1초 판결 — 고민은 올리고, 판결은 1초에
"A vs B, 고민될 땐 1초 만에 판결받으세요."

친구·연인·직장·가족 사이에서 누가 더 잘못했는지, 뭐가 맞는지 헷갈리는 순간이 있죠.
1초 판결에서는 전 세계 배심원이 1초 만에 A 또는 B를 눌러 판결해 줍니다.

✦ 이런 앱이에요
• 판결하기 — A vs B 카드를 보고 직감으로 1초 만에 선택. 결과와 다수 의견 비율이 바로 나옵니다.
• 사연 올리기 — 내 고민을 올리면 다른 사람들이 판결해 줍니다. 10명이 모이면 1차 결과, 100명이 넘으면 최종 확정 판결!
• 내 고민 — 내가 올린 사연의 전국 결과 · 유형별 통계 · 한 줄 변론 전체를 확인해요.
• 3심제 — 1심 지방법원 → 2심 고등법원 항소심 → 3심 대법원 상고심. 억울하면 항소하고, 대법원 최종 판결문까지 받아 보세요.
• 나라별 판결문 — 대한민국 대법원 · 미국 연방대법원 · 일본 최고재판소 · 스페인 · 중국 · 대만 등 6종 판결문 양식.
• 15개 언어 지원 — 한국어 · English · 日本語 · 中文(간체/번체) · Español · Português · Français · Deutsch · Bahasa Indonesia · Tiếng Việt · ไทย · हिन्दी · العربية(RTL) · Русский.
• 내 판사 성향 — 내 판결 패턴을 분석해 판사 성향 카드를 만들어 줍니다. 9단계 법원 계급으로 승급 도전!
• 오늘의 대법원 빅매치 — 매일 밤 21:00, 가장 뜨거운 사건으로 배심원 총출동.
• 한 줄 변론 — 판결하며 한 줄 의견을 남기고 다른 배심원의 변론을 구경해요.

✦ 판결 화면에는 광고가 0개
판결하는 사람에게는 배너 · 전면 · 팝업 · 보상형 어떤 광고도 나오지 않습니다.
광고는 사연을 올린 사람이 '내 고민 → 상세 결과'를 직접 열어 보고 싶을 때만 보상형 광고 1회로 열립니다.

✦ 공유하면 함께 판결
친구에게 사건을 공유하면, 클릭해서 바로 그 사건에 투표할 수 있는 링크가 함께 전달됩니다.

✦ 개인정보는 최소한만
회원가입 · 로그인 없음. 이름 · 이메일 · 전화번호 · 연락처 · 위치 · 사진을 묻지 않습니다. 익명 식별자는 기기에서 무작위로 만들어집니다.
개인정보처리방침: https://junamlee50-cmyk.github.io/one-sec-judge-app/privacy-policy.html

※ 현재 버전은 이 기기에만 저장하는 로컬 모드와 테스트 광고 모드로 동작합니다. 실시간 집계 · 실제 광고 연결은 업데이트로 제공될 수 있으며, 변경 시 이 설명과 개인정보처리방침을 갱신합니다. 앱 안의 선택 인앱결제(광고 없이 바로 보기 · 1,100원)는 현재 안내 화면만 제공되며 실제 청구되지 않습니다.

문의: junamlee50@gmail.com
```

### 2-3. 이미지 자산
| 자산 | 규격 | 파일 | 상태 |
|---|---|---|---|
| 앱 아이콘 | 512×512 PNG | `store-assets/icon-512.png` (RGB) | ✅ |
| 그래픽 이미지 | 1024×500 PNG | `store-assets/feature-graphic-1024x500.png` (RGB) | ✅ |
| 휴대전화 스크린샷 | 2~8장, 1080×1920(9:16) 권장 | — | ❌ **캡처 필요** (아래 4번) |
| 태블릿 스크린샷 | 7인치 이상(선택, 없어도 됨) | — | — |

---

## 3. 앱 콘텐츠 (Play Console → 정책 → 앱 콘텐츠, 11개 항목)

| 항목 | 답변 초안 | 근거 |
|---|---|---|
| 1. 개인정보처리방침 | URL: `https://junamlee50-cmyk.github.io/one-sec-judge-app/privacy-policy.html` | 라이브 HTTP 200, 한국어·English |
| 2. 앱 액세스 권한 | **모든 기능이 제한 없이 이용 가능** (로그인·계정 없음) | 익명 로컬 앱 |
| 3. 광고 | **현재 제출 빌드: 광고 없음(아니요)** — 테스트 모드 | 아래 '광고 선언' 참고 |
| 4. 콘텐츠 등급 설문 | IARC 설문 — 아래 3-2 초안 | UGC 있음 |
| 5. 타깃층(연령) | **만 14세 이상** (아동 대상 아님, 만 14세 미만 대상 불가) | 처리방침 §7 |
| 6. 데이터 보안 | 아래 3-1 초안 | API_MODE=local, provider=test |
| 7. 데이터 삭제 | (계정 생성 앱만 해당) — **해당 없음** | 계정 없음 |
| 8. 뉴스 앱 | **아니요** | — |
| 9. 금융 기능 | **없음** (대출·투자·결제 아님) | — |
| 10. 건강 앱 | **아니요** | — |
| 11. 정부 앱 | **아니요** | — |
| (참고) 앱 내 구매 | **아니요** — 선택 상품 `onesec_judge_noads_1100`은 안내 슬롯만, Billing 미연결 | `www/js/ads.js` |

### 3-1. 데이터 보안(Data safety) 초안

**A. 현재 제출 빌드 (v1.2.0 / v1.3 웹코드, `API_MODE='local'`, `AdsConfig.provider='test'`)**
- 앱이 기기 밖으로 전송하는 데이터: **없음**. 사연·투표·변론·익명 식별자는 기기(앱 내부 저장소/localStorage)에만 저장되고 외부 서버로 보내지 않음.
- → **"데이터를 수집하거나 공유하지 않음"** 으로 신고가 사실에 맞음.
  - 데이터 수집: 아니요 (모든 항목 '수집하지 않음')
  - 데이터 공유: 아니요
  - 보안 관행: 데이터 미수집이므로 항목 비활성.
- 단, 광고 플러그인(`@capacitor-community/admob`)은 앱에 포함되어 있고 AndroidManifest에 Google 테스트 앱 ID가 들어감. 테스트 모드에서는 AdMob 초기화·광고 호출 코드가 실행되지 않음.
- 참고: Play Console은 앱에 광고 SDK가 포함만 됐다는 이유로 데이터 보안 신고를 강제하지 않지만, **AdMob을 실제로 켜는 순간("provider='admob'") 반드시 아래 B로 신고를 바꿔야 함**.

**B. AdMob 실제 연결 + Supabase 실시간 DB 모드로 전환할 때 (업데이트 시 갱신용)**
| Play 데이터 유형 | 수집 | 공유 | 선택/필수 | 용도 | 비고 |
|---|---|---|---|---|---|
| 앱 활동 — 앱 내 상호작용 (사연·투표·변론/댓글) | 예 (Supabase 모드) | 예(공개 게시) | 선택 | 앱 기능(집계·커뮤니티) | 익명, 계정 없음 |
| 앱 활동 — 기타 사용자 제작 콘텐츠 | 예 | 예 | 선택 | 앱 기능 | 최대 120자 변론 등 |
| 기기 또는 기타 ID — 광고 ID | 예 (AdMob) | 예 (Google) | 선택 | 광고 | Android 광고 ID |
| 기기 또는 기타 ID — 익명 기기 식별자 | 예 | 아니요(로컬만) | 필수 | 앱 기능(중복 투표 방지) | `u_l_…` 무작위 |
| 위치 / 연락처 / 금융정보 / 사진 / 메시지 / 건강 | 아니요 | — | — | — | 수집 안 함 |
- 보안 관행: 전송 중 데이터 암호화 **예** (HTTPS), 데이터 삭제 요청 **예** (`junamlee50@gmail.com` / 010-5652-0502, 영업일 7일 내), 아동 대상 아님.
- 광고 ID 처리에 관한 자세한 내용은 개인정보처리방침 §3·§5에 이미 기재.

### 3-2. 콘텐츠 등급(IARC) 설문 답변 초안
- 카테고리: **참고/엔터테인먼트 앱** (게임 아님)
- 폭력(사실적·만화적), 유혈, 성적 콘텐츠/노출, 욕설, 알코올·담배·약물, 공포/불안, 도박: **모두 없음**
- 사용자 제작 콘텐츠(UGC): **있음** — 익명 이용자가 사연·한줄 변론 작성 (실시간 DB 모드에서 다른 이용자에게 공개)
- 사용자 간 상호작용/커뮤니케이션: **있음** (투표·댓글)
- 사용자 위치 공유: **없음**
- 개인정보 공유: **없음** (이름·연락처·사진 등 요구하지 않음)
- 디지털 구매(현재 빌드): **없음** (인앱결제 슬롯 미연결)
- 무제한 인터넷 접근: **아니요** (외부 웹 브라우저 열람 기능 없음; 광고만 해당 시 '예' 아님)
- **예상 등급: 만 12세 이상(또는 15세 이상)** — 폭력·성·약물 요소 전무, 익명 UGC 포함. 최종 등급은 콘솔 설문 결과를 따름.
- UGC 신고·삭제 절차: 문의 이메일로 요청 시 7일 내 숨김·삭제 (개인정보처리방침 §6에 기재됨).

### 3-3. 광고 선언 (사실 그대로)
- **현재 v1.2 테스트 모드(`AdsConfig.provider='test'`)**: 실제 AdMob 광고 **미표시**. '광고 보고 상세 결과 열기'를 누르면 3초 시뮬레이션 모달이 뜨고 상단에 "테스트 모드 · 실제 광고 아님" 라벨이 표시됨.
- → **현재 제출 빌드 기준 Play Console '광고 포함' = 아니요**가 사실에 맞음.
- **대표님 절대 원칙(코드로 검증됨 — `validate.py` 5a~5c, 10c~10f, 21g)**:
  - **판결자(Voter) 화면: 광고 0개** — 배너·전면·팝업·보상형 어떤 광고도 없음. 광고 호출 코드 0회(런타임 계측).
  - **고민 작성자(Poster): '내 고민 → 상세 결과' 열람 시 보상형 광고 1회** — 작성자가 직접 버튼을 누를 때만.
- **AdMob 실제 ID 연결 + `provider='admob'` 변경 시**: Play Console '광고 포함 = 예'로 변경, 데이터 보안 '광고 ID 수집·공유' 추가. (AdMob 앱 ID·보상형 단위 ID는 `www/js/ads.js`의 `AdsConfig.admob` 한 곳에서 교체 — 현재는 Google 공식 테스트 ID.)

---

## 4. ⚠️ 등록 전 남은 필수 항목 — 스크린샷 (2장 이상)
현재 `store-assets/`에 **스마트폰 스크린샷이 없습니다**. Play Console은 스토어 등록정보에 휴대전화 스크린샷 **최소 2장**을 요구합니다.
권장 캡처 3장 (1080×1920, 9:16):
1. **⚖️ 판결하기** — A/B 선택 전 카드 화면 (광고 0개 힌트 포함)
2. **판결 결과 + 판결문** — 결과 비율·`.judgment-card`(대한민국 대법원 판결문)
3. **📋 내 고민** — 잠금 카드 / 잠금 시트('광고 보고 상세 열기 · 테스트 모드')
- 방법: 안드로이드 폰에서 LIVE 웹앱 `https://junamlee50-cmyk.github.io/one-sec-judge-app/app/` 또는 테스트 빌드 실행 → 스크린샷 → 상단 상태바 잘라 1080×1920로 저장 (스택 업! 때처럼).
- 앱 내부 테스트 트랙에 `.aab`를 올린 뒤 그 앱에서 캡처해도 됩니다.

---

## 5. Play Console 등록 순서 (브라우저 작업용)
1. **앱 만들기**: 앱 이름 `1초 판결 — 고민은 올리고, 판결은 1초에` · 기본 언어 한국어 · 앱 · 무료 · 약관 확인.
2. **대시보드 → 스토어 등록정보**: 2-1·2-2 붙여넣기, 아이콘 512·그래픽 1024×500 업로드, 스크린샷 3장 업로드.
3. **앱 콘텐츠**: 3번 표대로 11개 항목 채우기 (개인정보처리방침 URL, 콘텐츠 등급 설문, 타깃층, 데이터 보안, 광고).
4. **테스트 → 내부 테스트**: 새 버전 만들기 → `onesecjudge-release-aab`에서 받은 **정식 서명 `app-release.aab`** 업로드 → versionName `1.2.0` (versionCode 1) → 출시 노트(예: "첫 출시 — 1초 판결 v1.2.0 (3심제·나라별 판결문·15개 언어·공유 딥링크)") → 검토 제출.
   - 내부 테스트 참여 링크·테스터 이메일 등록 (본인 Gmail).
5. **비공개 테스트 12명 × 14일**: 신규 개인 계정 요건. 스택 업!처럼 BetaLobby 품앗이 등록(참여 링크는 내부 테스트 후 생성).
6. **프로덕션 출시**: 12명×14일 집계 충족 후 프로덕션 트랙에 같은 `.aab` 승격 제출.

---

## 6. 참고 파일
- `README.md` — 앱 기능 설명·AdMob 연결·Supabase 연결 절차
- `validate.py` · `validation-report.json` — 101/101 검증 결과
- `docs/privacy-policy.html` — 개인정보처리방침 원문 (LIVE 200)
- `signing/GITHUB_SECRETS_README.txt` — Secrets 4개 등록 안내 (비밀번호 평문 없음)
- `ci/build-android-aab.yml` — GitHub Actions 워크플로 원본 (`.github/workflows/`로 복사·커밋 대상)
- `store-assets/{icon-512.png, feature-graphic-1024x500.png}` · `www/og-image-1024x500.png`
- 웹앱 공유 딥링크: `https://junamlee50-cmyk.github.io/one-sec-judge-app/app/?case=<사건ID>`
