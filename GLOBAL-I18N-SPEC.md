# 🌍 「1초 판결」 글로벌 자동 번역(i18n) 설계서

- **확정일**: 2026-12-28 (대표님 지시: *"각 나라별 언어로 작성하면 보는 사람 언어로 자동 번역이 되어야 한다"*)

## 1. 핵심 UX 원칙
1. **기기 언어 자동 감지**: 앱 실행 시 `navigator.language`로 뷰어 언어(`ko`, `en`, `ja`, `es`, `zh`, `pt`, `fr`, `id` 등) 자동 설정 (상단 🌍 버튼으로 언제든 변경 가능).
2. **UI 100% 현지화 (비용 0원)**: 탭·버튼·티어·결과 통계·광고 안내·공유 문구는 앱 내 `i18n/{lang}.json` 사전으로 오프라인 즉시 전환.
3. **사연 & 댓글 자동 번역 (`작성 시 1회 번역 + DB 캐싱`)**:
   - **원칙**: 조회할 때마다 번역하지 않고, **사연/댓글을 올릴 때(또는 특정 언어 첫 조회 시) 딱 1번만 번역해 `case_translations` 테이블에 저장**한다.
   - 같은 사연을 1만 명이 봐도 API 호출은 언어당 **1회**뿐이라 비용이 거의 들지 않는다.
4. **원문/번역 토글**: 번역된 사연·댓글에는 작은 배지(`번역됨 · 원문 보기`)를 달아 뉘앙스 오해 시 바로 원문 확인 가능.
5. **국가별 공감 맥락 보호**: 판결 결과 화면에는 **전 세계 통합 비율**과 함께 필요 시 **내 국가/언어권 vs 전체 비교**(예: "한국 71% vs 글로벌 54%")를 보여 주면 댓글·공유가 폭발적으로 늘어난다.

## 2. 무료/저비용 구현 스택 (Supabase 연결 시 즉시 적용)
- **번역 API 무료 한도**:
  - Google Cloud Translation Basic: **매월 50만 자 무료**
  - DeepL API Free: **매월 50만 자 무료**
  - 평균 사연 150자 기준 **월 약 3,300건의 신규 사연 × 다국어**까지 **0원** 처리 가능.
- **DB 스키마 추가 (`Supabase`)**:
  ```sql
  alter table cases add column source_lang text default 'ko';
  create table case_translations (
    case_id text not null,
    target_lang text not null,
    title text not null,
    option_a text not null,
    option_b text not null,
    context text,
    created_at timestamptz default now(),
    primary key (case_id, target_lang)
  );
  create table comment_translations (
    comment_id uuid not null,
    target_lang text not null,
    body text not null,
    created_at timestamptz default now(),
    primary key (comment_id, target_lang)
  );
  ```
- **Edge Function 흐름**: `GET /cases?lang=en` → `case_translations` 캐시 조회 → 없는 경우에만 번역 API 1회 호출 후 저장·반환.

## 3. 출시 단계별 적용 순서
- **v1.0 (Play Store 심사 통과용)**: UI 다국어(`ko`·`en`·`ja`·`es`) + 시드 12건 공식 번역본 즉시 내장 (**번역비 0원**).
- **v1.1 (Supabase 연결 직후)**: 유저 작성 사연·댓글 실시간 자동 번역(`case_translations` 캐싱 + DeepL/Google Translation 무료 티어).
## 4. 국가별 판결문 양식 템플릿 (2026-12-28 대표님 확정)
단순 직역이 아니라 **보는 사람 나라의 실제 법원 판결문 느낌**으로 자동 변환해서 발급한다 (공유·캡처 바이럴 극대화!):
- 🇰🇷 **한국 (`ko`)**: `대한민국 대법원 판결문` — `사건번호` · `주문` · `이유` · `배심원 N명` · 직인 도장
- 🇺🇸 **미국·영미 (`en`)**: `SUPREME COURT VERDICT` — `CASE NO.` · `RULING (AFFIRMED / OVERTURNED)` · `OPINION` · `JURY SEAL`
- 🇯🇵 **일본 (`ja`)**: `最高裁判所 判決書` — `事件番号` · `主文` · `理由` · `判決印`
- 🇪🇸 **스페인어권 (`es`)**: `SENTENCIA DEL TRIBUNAL` — `EXPEDIENTE` · `FALLO` · `MOTIVOS`
- 🇨🇳 **중국어권 (`zh`)**: `最高法院判決書` — `案號` · `主文` · `理由`
- 기타 국가: `GLOBAL COURT VERDICT` 국제 표준 템플릿 + 해당 언어 자동 번역 본문.

## 5. 현실적 글로벌 언어 범위 (거품 0%)
- **UI·버튼·판결문 틀**: 글로벌 유저 90%+를 덮는 **15개 주요 언어** 내장 (`ko, en, ja, zh-CN, zh-TW, es, pt, fr, de, id, vi, th, hi, ar(RTL), ru`).
- **유저 작성 사연·댓글**: **Google Translation / DeepL API(100개+ 언어 자동 감지·번역)** + **작성 시 1회 캐싱** (초기 월 50만 자 **0원**).
- **글로벌 공통 디자인 원칙**: 긴 설명 대신 **⚖️ 저울 · 코랄(A) vs 틸(B) 색 대비 · 큰 비율 숫자(`68% : 32%`) · 도장 애니메이션**으로 어느 나라 사람이나 0.5초 만에 직관적으로 이해되게 구성.
