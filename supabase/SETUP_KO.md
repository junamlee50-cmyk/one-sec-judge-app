# ⚖️ 1초 판결 v2.0 — Supabase 실시간 DB 연결 3단계 (무료 플랜 · 0원)

> 그대로 따라 하면 **약 5분**, 비용 **0원**입니다. (Supabase Free 플랜: 500MB DB · 월 5만 MAU · 프로젝트 2개까지 무료)
> 연결하지 않아도 앱은 에러 없이 **local 모드(이 기기 저장)** 로 동작합니다.

## 3단계 요약

### 1단계 — 무료 프로젝트 만들기
1. <https://supabase.com> → **Start your project** (GitHub 계정 로그인, 카드 등록 없음)
2. **New project** → 이름 예: `onesec-judge`, Region: 가까운 곳(예: `Northeast Asia (Tokyo)`), Database Password 아무거나 저장
3. Free 플랜 그대로 **Create new project** (1~2분 뒤 프로비저닝 완료)

### 2단계 — `schema.sql` 실행
1. 왼쪽 메뉴 **SQL Editor** → **New query**
2. 이 폴더의 [`schema.sql`](./schema.sql) 파일 **전체를 복사해서 붙여넣고** → **Run** (한 번에 OK)
3. 실행되면 다음이 한꺼번에 만들어집니다.
   - 테이블: `osj_cases` (사건) · `osj_votes` (투표, **`UNIQUE (case_id, user_id)`** 로 1인 1표) · `osj_comments` (한 줄 변론)
   - **RLS 정책**: 공개 읽기 + anon insert (길이·형식·`system` 위조 금지·도배 방지 트리거 등 악용 방지 기본 제약 포함)
   - **글로벌 시드 24건** `c01`~`c24` (KO/EN/JA/ES 4개 언어 `i18n` jsonb 내장)
4. 확인: `SQL Editor` 에서 `select count(*) from public.osj_cases;` → **24** 이면 정상

### 3단계 — 주소·키 붙이기
1. 왼쪽 **Project Settings (⚙) → API** 에서 두 값을 복사
   - **Project URL** 예: `https://abcdefghij.supabase.co`
   - **anon public** key 예: `eyJhbGciOiJIUzI1NiIs...` (anon key는 공개용 키입니다. **service_role 키는 절대 넣지 마세요.**)
2. `www/js/data-adapter.js` 의 맨 위 `CONFIG` 를 채웁니다. (같은 값으로 `docs/app/js/data-adapter.js` 도)
   ```js
   API_MODE: 'supabase',
   SUPABASE_URL: 'https://abcdefghij.supabase.co',
   SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIs...'
   ```
3. 앱 새로고침 → 판결 화면 아래 힌트가 **"실시간 DB 연결됨 · 판결 화면 광고 0개 …"** 로 바뀌면 끝.

> **미설정 폴백**: `API_MODE: 'supabase'` 인데 URL/키가 비어 있으면 어댑터가 **에러 없이 local 모드로 폴백**하고 콘솔에 안내를 남깁니다 (`[1-Sec Judge] Supabase 가 설정되지 않아 local 모드로 동작합니다…`).
> **이전(v1.3) 저장본**: 이 기기의 옛 12건 한국어 시드가 있으면 첫 실행 때 24건 4개 언어 시드로 자동 교체됩니다(내 표·댓글은 유지).

## 🔔 새 사건 알림 — 지금 되는 것 / 안 되는 것 (솔직한 한계)

헤더의 **🔔** 버튼(상태 `on / off / denied / unsupported` → `localStorage` 키 `osj_notify_v1`)과 `sw.js` 의 `push`·`notificationclick` 핸들러가 들어가 있습니다. 알림 클릭 시 **`?case=<사건ID>` 딥링크로 해당 사건이 바로 열립니다.**

알림 문구(선택 언어 자동):
| 언어 | 제목 |
|---|---|
| KO | ⚖️ 새 사건 도착! 1초 판결하러 오세요 |
| EN | ⚖️ New case posted! Cast your 1-sec verdict |
| JA | ⚖️ 新しい事件が到着！1秒で判決しよう |
| ES | ⚖️ ¡Nuevo caso! Da tu veredicto en 1 segundo |

본문에는 새 사건 제목(`q`)이 들어가고, `tag: 'osj-new-case-' + id` 로 같은 사건의 중복 알림을 막습니다.

### ✅ 지금(별도 서버 설정 없이) 되는 것
- **앱이 열려 있거나, 백그라운드 탭/서비스워커가 살아 있는 동안** 새 사건이 등록·수신되면 **즉시 알림**이 뜹니다.
  - local 모드: 내가 새 사건을 접수하면(새 사건 등록) 알림.
  - supabase 모드: 10초 폴링(`POLL_MS`)에서 **새 `id`/`created_at` 감지** → 알림.
  - 헤더 🔔 옆 **"테스트 알림"** 버튼으로 즉시 확인 가능.
- 알림 클릭 → `?case=<id>` 사건으로 바로 이동(`sw.js notificationclick`).
- 지원 여부: Web Notification API 가 없는 기기·브라우저는 상태 `unsupported`, 사용자가 거부하면 `denied` 로 저장됩니다.
- ⚠️ 브라우저/웹뷰에서 `Notification.requestPermission()` 은 **사용자가 🔔 를 누른 그 순간**에만 물어봅니다(자동 팝업 없음).

### ❌ 지금은 안 되는 것 — **앱을 완전히 종료한 뒤의 OS 푸시**
앱 프로세스가 완전히 죽으면 브라우저·웹뷰의 자바스크립트가 돌지 않으므로 **OS 알림이 울리지 않습니다.** 이건 Supabase 만으로는 안 되고 **푸시 발송 서버**가 필요합니다. 아래 둘 다 **0원 무료 한도** 안에서 가능합니다.

1. **FCM (Firebase Cloud Messaging)** — Android/iOS 앱(스토어 빌드)용, 권장
   - Firebase 프로젝트(무료 **Spark** 플랜) → Android 앱 `com.junamlee.onesecjudge` 등록 → `google-services.json`
   - Capacitor 플러그인 **`@capacitor/push-notifications`** (무료) 추가 → `sync` → 앱에서 FCM 토큰을 받아 Supabase `osj_devices(user_id, platform, push_token)` 테이블에 저장
   - 발송: Supabase **Database Webhook**(무료) 또는 **Edge Function**(무료 한도)에서 `osj_cases` INSERT 를 감지 → FCM HTTP v1 로 푸시(제목·본문은 위 4개 언어 문구, `data.caseId` 포함) → 앱의 `sw.js push` 핸들러/플러그인 콜백이 알림 표시
2. **Web Push (VAPID)** — PWA(브라우저)용
   - `npx web-push generate-vapid-keys` (무료, 라이브러리 `web-push` 무료)
   - 앱에서 Push 구독 `pushManager.subscribe(vapidPublicKey)` → 구독 JSON 을 Supabase 에 저장
   - Supabase Edge Function / Database Webhook 에서 `web-push` 로 발송 → 서비스워커의 `push` 이벤트가 이미 받도록 구현돼 있음 (`sw.js`)
   - 한계: **iOS Safari 웹푸시는 홈 화면에 추가(PWA 설치, iOS 16.4+)** 후에만 동작. Android Chrome 은 PWA 설치 시 동작.
3. 무료 한도: FCM **무제한 무료**, Supabase Edge Function 무료 플랜 월 50만 회 호출 · Database Webhook 무료, web-push 라이브러리 무료 → **비용 0원**.

> 요약: **지금 구현 = 앱/탭/서비스워커가 살아 있는 동안의 즉시 알림(완료)** + **앱 완전 종료 시 OS 푸시 = FCM/Web Push + Edge Function 연결 시 완성(무료, 위 절차)**.

## 스키마 요약
| 테이블 | 역할 | 핵심 제약 |
|---|---|---|
| `osj_cases` | 사건(시드 24건 + 사용자 사건) | `id` `c01~c24` / `u_<ts>[_rand]`, `i18n jsonb`(4개 언어) |
| `osj_votes` | 투표 | **`UNIQUE (case_id, user_id)`** → 1인 1표, 다시 누르면 선택 변경(upsert `on_conflict=case_id,user_id`) |
| `osj_comments` | 한 줄 변론 | 1~140자, 1시간 20개 도배 방지 트리거 |

## 자주 겪는 문제
- `new row violates row-level security policy` → SQL Editor 에서 `schema.sql` 을 다시 Run (정책 누락).
- 앱은 연결됐는데 사건이 0건 → `schema.sql` 의 시드 INSERT 부분을 다시 Run (`select count(*) from public.osj_cases` = 24 확인).
- `API_MODE` 를 `'supabase'` 로 바꿨는데 local 로 보임 → URL/키 오타 확인. 콘솔 안내 문구가 뜹니다.
