-- ═══════════════════════════════════════════════════════════════════════════
--  1-Sec Judge (1초 판결) v2.0 — Supabase 스키마 (무료 플랜 · 0원)
--  사용법: Supabase Dashboard → SQL Editor → New query → 이 파일 전체 붙여넣기 → Run
--  구성: osj_cases (사건) · osj_votes (투표, UNIQUE(case_id,user_id)) · osj_comments (한 줄 변론)
--        + RLS 정책(공개 읽기 / anon insert + 악용 방지 제약) + 글로벌 시드 24건(c01~c24, KO/EN/JA/ES)
--  ※ 다시 실행해도 안전(idempotent)합니다.
-- ═══════════════════════════════════════════════════════════════════════════

-- ── 1. 사건 테이블 ───────────────────────────────────────────────────────────
create table if not exists public.osj_cases (
  id            text primary key
                check (id ~ '^(c[0-9]{2}|u_[0-9]+(_[a-z0-9]+)?)$'),      -- 시드 c01~c24 / 사용자 u_<ts>[_rand]
  cat           text not null default '일상' check (char_length(cat) between 1 and 12),
  q             text not null check (char_length(q) between 1 and 80),       -- 한 줄 상황
  ctx           text not null default '' check (char_length(ctx) <= 140),    -- 설명(선택)
  opt_a         text not null check (char_length(opt_a) between 1 and 50),   -- 선택지 A
  opt_b         text not null check (char_length(opt_b) between 1 and 50),   -- 선택지 B
  lang          text not null default 'ko' check (lang in ('ko','en','ja','es')),
  i18n          jsonb,                                                       -- 시드 24건: {"ko":{"q":…},"en":…,"ja":…,"es":…}
  created_by    text not null check (char_length(created_by) between 3 and 64),
  created_at    bigint not null default (extract(epoch from now())::bigint), -- unix seconds
  pinned        boolean not null default false,
  global_votes  integer check (global_votes is null or global_votes >= 0),
  global_votes_a integer check (global_votes_a is null or global_votes_a >= 0),
  court_level   smallint not null default 1 check (court_level between 1 and 3),  -- 1심/2심/3심
  appeal_note   text not null default '' check (char_length(appeal_note) <= 90),
  finalized     boolean not null default false,
  reversed      boolean not null default false,
  history       jsonb not null default '[]'::jsonb
);

-- ── 2. 투표 테이블 — UNIQUE (case_id, user_id) 로 1인 1표(재투표는 선택 변경) ──
create table if not exists public.osj_votes (
  case_id    text not null references public.osj_cases(id) on delete cascade,
  user_id    text not null check (char_length(user_id) between 3 and 64),
  pick       text not null check (pick in ('A','B')),
  counted    boolean not null default true,
  created_at bigint not null default (extract(epoch from now())::bigint),
  constraint osj_votes_case_user_key unique (case_id, user_id)
);

-- ── 3. 한 줄 변론 테이블 ─────────────────────────────────────────────────────
create table if not exists public.osj_comments (
  id         bigint generated always as identity primary key,
  case_id    text not null references public.osj_cases(id) on delete cascade,
  user_id    text not null check (char_length(user_id) between 3 and 64),
  side       text not null check (side in ('A','B')),
  body       text not null check (char_length(body) between 1 and 140),
  created_at bigint not null default (extract(epoch from now())::bigint)
);

create index if not exists osj_votes_case_idx   on public.osj_votes (case_id);
create index if not exists osj_comments_case_idx on public.osj_comments (case_id, id desc);
create index if not exists osj_cases_created_idx on public.osj_cases (created_at desc);

-- ── 4. RLS (Row Level Security) — 읽기는 공개, 쓰기는 anon 허용 + 제약 ───────
alter table public.osj_cases    enable row level security;
alter table public.osj_votes    enable row level security;
alter table public.osj_comments enable row level security;

-- 4-1) 공개 읽기 (누구나 사건·표·변론을 읽어 집계)
drop policy if exists osj_cases_read on public.osj_cases;
create policy osj_cases_read on public.osj_cases for select to anon, authenticated using (true);

drop policy if exists osj_votes_read on public.osj_votes;
create policy osj_votes_read on public.osj_votes for select to anon, authenticated using (true);

drop policy if exists osj_comments_read on public.osj_comments;
create policy osj_comments_read on public.osj_comments for select to anon, authenticated using (true);

-- 4-2) 사건 등록(anon insert) — 사용자 사건만, 길이·형식 제약으로 도배/시드 위조 차단
drop policy if exists osj_cases_insert on public.osj_cases;
create policy osj_cases_insert on public.osj_cases for insert to anon, authenticated
with check (
  created_by <> 'system'                    -- 시드(c01~c24)는 SQL Editor 로만 들어온다
  and id like 'u\_%'
  and id not like 'u_sim%'                  -- 모의 배심원 id 위조 금지
  and lang in ('ko','en','ja','es')
  and char_length(q) between 3 and 80
  and char_length(ctx) <= 140
  and char_length(opt_a) between 1 and 50
  and char_length(opt_b) between 1 and 50
  and i18n is null
  and court_level = 1
  and finalized = false
  and reversed = false
  and jsonb_array_length(coalesce(history, '[]'::jsonb)) = 0
);

-- 4-3) 사건 수정 — 3심제 진행 상태(항소/상고)와 상단 고정만 바꿀 수 있다 (본문은 못 바꿈)
drop policy if exists osj_cases_update on public.osj_cases;
create policy osj_cases_update on public.osj_cases for update to anon, authenticated
  using (true)
  with check (
    court_level between 1 and 3
    and char_length(appeal_note) <= 90
    and jsonb_typeof(history) = 'array'
    and char_length(q) between 1 and 80
  );
revoke update on public.osj_cases from anon, authenticated;
grant update (court_level, appeal_note, finalized, reversed, history, pinned) on public.osj_cases to anon, authenticated;

-- 4-4) 투표 — insert + update(선택 변경, on_conflict upsert). pick 은 A/B 만, id 형식 제한
drop policy if exists osj_votes_insert on public.osj_votes;
create policy osj_votes_insert on public.osj_votes for insert to anon, authenticated
with check (
  pick in ('A','B')
  and user_id like 'u\_%'
  and user_id not like 'u_sim%'
  and created_at > extract(epoch from now())::bigint - 86400
  and created_at < extract(epoch from now())::bigint + 3600
);

drop policy if exists osj_votes_update on public.osj_votes;
create policy osj_votes_update on public.osj_votes for update to anon, authenticated
  using (user_id like 'u\_%' and user_id not like 'u_sim%')
  with check (pick in ('A','B') and user_id like 'u\_%' and user_id not like 'u_sim%');

-- 4-5) 한 줄 변론 — insert 만, 1~140자, 사용자 id 형식 제한
drop policy if exists osj_comments_insert on public.osj_comments;
create policy osj_comments_insert on public.osj_comments for insert to anon, authenticated
with check (
  side in ('A','B')
  and char_length(body) between 1 and 140
  and user_id like 'u\_%'
  and user_id not like 'u_sim%'
  and created_at > extract(epoch from now())::bigint - 86400
  and created_at < extract(epoch from now())::bigint + 3600
);

-- 4-6) 도배 방지: 같은 user_id 는 1시간에 변론 20개까지
create or replace function public.osj_guard_comment_rate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.osj_comments c
      where c.user_id = new.user_id
        and c.created_at > extract(epoch from now())::bigint - 3600) >= 20 then
    raise exception 'rate_limited: too many comments per hour';
  end if;
  return new;
end $$;

drop trigger if exists osj_comment_rate on public.osj_comments;
create trigger osj_comment_rate before insert on public.osj_comments
for each row execute function public.osj_guard_comment_rate();

-- ── 5. 글로벌 시드 24건 (c01~c24 · KO/EN/JA/ES 4개 언어 내장) ─────────────────
--  i18n = {"ko":{"q":…,"ctx":…,"a":…,"b":…}, "en":{…}, "ja":{…}, "es":{…}}
--  q/ctx/opt_a/opt_b 컬럼은 한국어 원문(폴백)이다.

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c01', '직장', '점심 더치페이, 팀장만 두 배 비싼 메뉴를 시켰다', '계산할 때 조용히 영수증을 내미는 상황', '그냥 다 같이 똑같이 나눈다', '비싼 메뉴는 따로 계산하자고 말한다', 'ko', '{"ko": {"q": "점심 더치페이, 팀장만 두 배 비싼 메뉴를 시켰다", "ctx": "계산할 때 조용히 영수증을 내미는 상황", "a": "그냥 다 같이 똑같이 나눈다", "b": "비싼 메뉴는 따로 계산하자고 말한다"}, "en": {"q": "Lunch split: the manager ordered a dish twice as expensive as everyone else''s", "ctx": "Then quietly handed over the bill at checkout", "a": "Just split it equally like everyone else", "b": "Ask them to pay for their pricier dish"}, "ja": {"q": "ランチの割り勘、部長だけ2倍高いメニューを注文した", "ctx": "会計のとき、黙って伝票を回してきた", "a": "みんなと同じように均等に割る", "b": "高いメニューは別会計にしようと言う"}, "es": {"q": "Dividir la cuenta del almuerzo: el jefe pidió un plato el doble de caro", "ctx": "Y al pagar pasó la cuenta sin decir nada", "a": "Dividir todo en partes iguales", "b": "Decir que el plato más caro se pague aparte"}}'::jsonb, 'system', 1735340000)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c02', '연인', '메시지는 6시간 전에 읽었는데 답이 없고, 방금 스토리를 올렸다', '별일 아닌 안부 메시지였는데 기분이 묘하다', '바빴겠거니 하고 그냥 기다린다', '기분 상했다고 솔직하게 말한다', 'ko', '{"ko": {"q": "메시지는 6시간 전에 읽었는데 답이 없고, 방금 스토리를 올렸다", "ctx": "별일 아닌 안부 메시지였는데 기분이 묘하다", "a": "바빴겠거니 하고 그냥 기다린다", "b": "기분 상했다고 솔직하게 말한다"}, "en": {"q": "They read your message 6 hours ago, no reply — but just posted a story", "ctx": "It was just a casual hello, yet it stings", "a": "Assume they were busy and just wait", "b": "Say honestly that it hurt your feelings"}, "ja": {"q": "メッセージは6時間前に既読なのに返信なし、さっきストーリーを投稿した", "ctx": "何でもない近況の連絡だったのに、少しモヤモヤする", "a": "忙しかったんだろうと、そのまま待つ", "b": "傷ついたと正直に伝える"}, "es": {"q": "Leyó tu mensaje hace 6 horas y no respondió, pero acaba de subir una historia", "ctx": "Solo era un saludo casual, pero molesta igual", "a": "Pensar que estaba ocupado y esperar", "b": "Decirle con sinceridad que te dolió"}}'::jsonb, 'system', 1735340001)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c03', '친구', '3년 연락 없던 친구가 결혼식 청첩장만 보내왔다', '예전에 가깝던 친구, 요즘은 밥 한번 먹은 적 없다', '축의금만 보내고 예식에는 가지 않는다', '바쁘다며 정중히 사양하고 축하 메시지만 남긴다', 'ko', '{"ko": {"q": "3년 연락 없던 친구가 결혼식 청첩장만 보내왔다", "ctx": "예전에 가깝던 친구, 요즘은 밥 한번 먹은 적 없다", "a": "축의금만 보내고 예식에는 가지 않는다", "b": "바쁘다며 정중히 사양하고 축하 메시지만 남긴다"}, "en": {"q": "A friend you haven''t heard from in 3 years sends only a wedding invitation", "ctx": "You used to be close, but haven''t met in ages", "a": "Send a small gift and skip the wedding", "b": "Politely decline and just send congratulations"}, "ja": {"q": "3年連絡がなかった友達から、結婚式の招待状だけが届いた", "ctx": "昔は仲が良かったが、最近は会っていない", "a": "お祝いだけ送って式には行かない", "b": "忙しいと丁寧に断り、お祝いのメッセージだけ送る"}, "es": {"q": "Un amigo al que no ves hace 3 años solo te envía la invitación de su boda", "ctx": "Antes eran cercanos, pero hace mucho que no se ven", "a": "Enviar un regalo pequeño y no ir", "b": "Declinar con educación y solo felicitar"}}'::jsonb, 'system', 1735340002)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c04', '소비', '15만 원짜리 운동화, 1년에 100번 신을까 말까 고민 중', '장바구니에 넣은 지 3일째', '매일 생각나면 사는 게 이득', '일주일 더 묵혀 보고 안 잊히면 구매', 'ko', '{"ko": {"q": "15만 원짜리 운동화, 1년에 100번 신을까 말까 고민 중", "ctx": "장바구니에 넣은 지 3일째", "a": "매일 생각나면 사는 게 이득", "b": "일주일 더 묵혀 보고 안 잊히면 구매"}, "en": {"q": "A $150 pair of sneakers — will you really wear them 100 times?", "ctx": "They''ve been sitting in your cart for 3 days", "a": "If you keep thinking about them, just buy them", "b": "Wait a week and buy only if you still want them"}, "ja": {"q": "1万5千円のスニーカー、年100回も履くかどうか悩んでいる", "ctx": "カートに入れてから3日目", "a": "毎日のように気になるなら買った方が得", "b": "1週間置いて、それでも忘れられなければ買う"}, "es": {"q": "Unas zapatillas de 150 €: ¿de verdad te las pondrás 100 veces?", "ctx": "Llevan tres días en el carrito", "a": "Si no dejas de pensarlo, cómpralas", "b": "Espera una semana y cómpralas si aún las quieres"}}'::jsonb, 'system', 1735340003)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c05', '가족', '연휴에 두 집 방문 시간이 2시간 차이로 겹쳤다', '어느 쪽을 먼저 가느냐로 매년 신경전', '거리가 먼 곳부터 먼저 들른다', '해마다 번갈아 가며 공평하게', 'ko', '{"ko": {"q": "연휴에 두 집 방문 시간이 2시간 차이로 겹쳤다", "ctx": "어느 쪽을 먼저 가느냐로 매년 신경전", "a": "거리가 먼 곳부터 먼저 들른다", "b": "해마다 번갈아 가며 공평하게"}, "en": {"q": "Holiday visits: both families live 2 hours apart and expect you at the same time", "ctx": "Every year it turns into a tug-of-war over who goes first", "a": "Visit the one farther away first", "b": "Alternate every year so it''s fair"}, "ja": {"q": "連休に実家と義実家の訪問時間が2時間差で重なった", "ctx": "どちらを先に行くかで毎年揉める", "a": "遠い方から先に回る", "b": "毎年交互に行って公平に"}, "es": {"q": "Vacaciones: las dos familias viven a 2 horas y esperan tu visita el mismo día", "ctx": "Cada año discuten por cuál se visita primero", "a": "Visitar primero a la que vive más lejos", "b": "Alternar cada año para ser justos"}}'::jsonb, 'system', 1735340004)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c06', '친구', '여행 총무가 항공 마일리지 3만 포인트를 자기 계정에 적립했다', '정산은 정확했고, 사전에 말은 없었다', '고생값으로 넘겨준다', '말 없이 가로챈 건 기분 나쁘다', 'ko', '{"ko": {"q": "여행 총무가 항공 마일리지 3만 포인트를 자기 계정에 적립했다", "ctx": "정산은 정확했고, 사전에 말은 없었다", "a": "고생값으로 넘겨준다", "b": "말 없이 가로챈 건 기분 나쁘다"}, "en": {"q": "The trip organizer collected 30,000 airline points in their own account", "ctx": "The bill was split correctly, but nobody was told beforehand", "a": "Let them keep it as thanks for the work", "b": "It feels wrong to take it without telling anyone"}, "ja": {"q": "旅行の幹事が航空マイル3万ポイントを自分の口座に貯めていた", "ctx": "精算は正確で、事前の説明はなかった", "a": "幹事の苦労代として受け入れる", "b": "黙って自分のものにするのは気分が悪い"}, "es": {"q": "El organizador del viaje se quedó con 30.000 millas en su propia cuenta", "ctx": "Las cuentas estaban bien hechas, pero nadie lo sabía", "a": "Dejarlo pasar como agradecimiento", "b": "Me molesta que lo hiciera sin avisar"}}'::jsonb, 'system', 1735340005)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c07', '직장', '퇴근 5분 전, 상사가 ‘내일 아침까지 될까?’', '내일 오전 회의 자료, 하면 1시간 야근', '오늘 끝내고 내일 편하게 출근한다', '오전에 하겠다고 선을 긋는다', 'ko', '{"ko": {"q": "퇴근 5분 전, 상사가 ‘내일 아침까지 될까?’", "ctx": "내일 오전 회의 자료, 하면 1시간 야근", "a": "오늘 끝내고 내일 편하게 출근한다", "b": "오전에 하겠다고 선을 긋는다"}, "en": {"q": "‘Could you get this done by tomorrow morning?’, asked 5 minutes before you leave", "ctx": "A deck for tomorrow''s 9 a.m. meeting — it''ll take an hour of overtime", "a": "Finish it tonight and walk in relaxed tomorrow", "b": "Say you''ll do it first thing in the morning"}, "ja": {"q": "退勤5分前、上司に「明朝までにできますか？」", "ctx": "明日の朝会議の資料、終わらせると1時間残業", "a": "今日中に終えて、明日は気楽に出勤する", "b": "明日の朝にやると言って線を引く"}, "es": {"q": "«¿Lo puedes tener para mañana a primera hora?», cinco minutos antes de salir", "ctx": "Es para la reunión de las 9; te costará una hora extra", "a": "Terminarlo hoy y mañana llegar tranquilo", "b": "Decir que lo harás a primera hora"}}'::jsonb, 'system', 1735340006)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c08', '연인', '기념일 선물, 현금 봉투 vs 직접 고른 깜짝 선물', '사귄 지 2년 된 커플', '실용 최고, 현금이나 상품권', '정성이 먼저, 직접 고른 선물', 'ko', '{"ko": {"q": "기념일 선물, 현금 봉투 vs 직접 고른 깜짝 선물", "ctx": "사귄 지 2년 된 커플", "a": "실용 최고, 현금이나 상품권", "b": "정성이 먼저, 직접 고른 선물"}, "en": {"q": "Anniversary gift: a cash envelope or a surprise you picked yourself?", "ctx": "You''ve been together for two years", "a": "Practical wins — cash or a gift card", "b": "Thought counts — a present you chose yourself"}, "ja": {"q": "記念日のプレゼント、現金封筒 vs 自分で選んだサプライズ", "ctx": "付き合って2年のカップル", "a": "実用性重視、現金かギフト券", "b": "気持ちが先、自分で選んだ贈り物"}, "es": {"q": "Regalo de aniversario: ¿un sobre con dinero o un regalo sorpresa elegido por ti?", "ctx": "Llevan dos años juntos", "a": "Lo práctico manda: dinero o tarjeta regalo", "b": "La intención manda: algo elegido por ti"}}'::jsonb, 'system', 1735340007)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c09', '소비', '배달비 5천 원을 아끼려고 15분 걸어가 포장해 온다', '날씨 맑고 시간은 여유 있음', '산책 겸 걸어서 포장한다', '시간이 돈, 그냥 배달시킨다', 'ko', '{"ko": {"q": "배달비 5천 원을 아끼려고 15분 걸어가 포장해 온다", "ctx": "날씨 맑고 시간은 여유 있음", "a": "산책 겸 걸어서 포장한다", "b": "시간이 돈, 그냥 배달시킨다"}, "en": {"q": "Walk 15 minutes to pick it up and save the 5-dollar delivery fee", "ctx": "Nice weather, and you have time", "a": "Take a walk and pick it up", "b": "Time is money — just order delivery"}, "ja": {"q": "配送料を節約するため、15分歩いて受け取りに行く", "ctx": "天気は良く、時間にも余裕がある", "a": "散歩がてら歩いていく", "b": "時は金なり、注文して届けてもらう"}, "es": {"q": "Caminar 15 minutos para recogerlo y ahorrar los gastos de envío", "ctx": "Hace buen tiempo y tienes tiempo de sobra", "a": "Ir caminando y recogerlo", "b": "El tiempo es dinero: pedir a domicilio"}}'::jsonb, 'system', 1735340008)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c10', '가족', '부모님 용돈, 매달 같은 금액 vs 생신·연휴에 몰아서', '1년 총액은 똑같다', '매달 꾸준히 보내드리기', '기념일에 두툼하게 한 번에', 'ko', '{"ko": {"q": "부모님 용돈, 매달 같은 금액 vs 생신·연휴에 몰아서", "ctx": "1년 총액은 똑같다", "a": "매달 꾸준히 보내드리기", "b": "기념일에 두툼하게 한 번에"}, "en": {"q": "Money for your parents: monthly, or a lump sum on holidays?", "ctx": "The yearly total is the same", "a": "Send a steady amount every month", "b": "One generous gift on special days"}, "ja": {"q": "親への仕送り、毎月定額 vs 誕生日や連休にまとめて", "ctx": "年間の合計額は同じ", "a": "毎月コツコツ送る", "b": "記念日にドンと一度に渡す"}, "es": {"q": "Dinero para tus padres: ¿mensual o una suma en fiestas?", "ctx": "El total anual es el mismo", "a": "Enviar una cantidad fija cada mes", "b": "Un regalo generoso en fechas especiales"}}'::jsonb, 'system', 1735340009)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c11', '친구', '10년 지기 친구가 차를 빌려 달라고 한다 (보험은 내 이름)', '왕복 2시간 거리 당일치기', '믿으니까 흔쾌히 빌려준다', '사고 나면 우정 끝, 정중히 거절', 'ko', '{"ko": {"q": "10년 지기 친구가 차를 빌려 달라고 한다 (보험은 내 이름)", "ctx": "왕복 2시간 거리 당일치기", "a": "믿으니까 흔쾌히 빌려준다", "b": "사고 나면 우정 끝, 정중히 거절"}, "en": {"q": "A close friend of 10 years asks to borrow your car", "ctx": "A 2-hour round trip, back the same day; it''s your insurance on the line", "a": "Of course — you trust them", "b": "If anything happens the friendship ends — say no"}, "ja": {"q": "10年来の友達に車を貸してほしいと頼まれた（保険は自分の名義）", "ctx": "往復2時間の日帰り", "a": "信頼しているので快く貸す", "b": "事故が起きたら友情も終わり、丁重に断る"}, "es": {"q": "Un amigo de toda la vida te pide prestado el coche", "ctx": "Un viaje de ida y vuelta de 2 horas; el seguro está a tu nombre", "a": "Claro, confías en él", "b": "Si pasa algo, adiós amistad: negarse con educación"}}'::jsonb, 'system', 1735340010)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c12', '연인', '데이트 중 연인이 10분마다 주식·코인 시세를 확인한다', '밥 먹는 동안에도 휴대폰을 힐끔', '중요한 타이밍일 수 있으니 이해한다', '데이트 때는 휴대폰 내려놓자고 말한다', 'ko', '{"ko": {"q": "데이트 중 연인이 10분마다 주식·코인 시세를 확인한다", "ctx": "밥 먹는 동안에도 휴대폰을 힐끔", "a": "중요한 타이밍일 수 있으니 이해한다", "b": "데이트 때는 휴대폰 내려놓자고 말한다"}, "en": {"q": "On a date, your partner checks stock and crypto prices every 10 minutes", "ctx": "Even during dinner, eyes keep darting to the phone", "a": "It could be a crucial moment — be understanding", "b": "Ask them to put the phone away on dates"}, "ja": {"q": "デート中、相手が10分ごとに株や暗号資産の価格をチェックする", "ctx": "食事中もスマホをチラチラ", "a": "大事なタイミングかもしれないので理解する", "b": "デートのときはスマホを置こうと伝える"}, "es": {"q": "En una cita, tu pareja mira cada 10 minutos las criptomonedas", "ctx": "Hasta mientras coméis, no deja de mirar el móvil", "a": "Puede ser un momento clave: comprender", "b": "Pedirle que deje el móvil en las citas"}}'::jsonb, 'system', 1735340011)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c13', '일상', '장거리 비행, 앞사람이 좌석등받이를 끝까지 젖혔다', '다리가 길어 무릎이 닿는 상황', '장거리니 서로 이해하고 그냥 앉는다', '정중히 조금만 올려달라고 부탁한다', 'ko', '{"ko": {"q": "장거리 비행, 앞사람이 좌석등받이를 끝까지 젖혔다", "ctx": "다리가 길어 무릎이 닿는 상황", "a": "장거리니 서로 이해하고 그냥 앉는다", "b": "정중히 조금만 올려달라고 부탁한다"}, "en": {"q": "On a long flight, the passenger in front reclines their seat all the way back", "ctx": "Your knees are pressed against it the whole time", "a": "It''s a long flight — let it be", "b": "Politely ask them to tilt it up a little"}, "ja": {"q": "長距離フライトで、前の席の人がシートを限界まで倒してきた", "ctx": "足が長くて膝が当たっている", "a": "長旅だからお互いさま、そのまま座る", "b": "少し戻してほしいと丁寧にお願いする"}, "es": {"q": "En un vuelo largo, el pasajero de delante reclina el asiento al máximo", "ctx": "Tus rodillas chocan contra él todo el rato", "a": "Es un vuelo largo: dejarlo pasar", "b": "Pedirle con educación que lo suba un poco"}}'::jsonb, 'system', 1735340012)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c14', '일상', '영화관에서 뒷사람이 계속 의자를 차고 떠든다', '영화가 이미 시작됐다', '돌아보며 정중히 조용히 해달라고 한다', '기분 상할 일 없이 자리를 옮긴다', 'ko', '{"ko": {"q": "영화관에서 뒷사람이 계속 의자를 차고 떠든다", "ctx": "영화가 이미 시작됐다", "a": "돌아보며 정중히 조용히 해달라고 한다", "b": "기분 상할 일 없이 자리를 옮긴다"}, "en": {"q": "At the cinema, the person behind keeps kicking your seat and talking", "ctx": "The movie has already started", "a": "Turn around and politely ask them to stop", "b": "Just move seats and avoid the hassle"}, "ja": {"q": "映画館で後ろの人がずっと席を蹴って話している", "ctx": "映画はもう始まっている", "a": "振り返って静かにしてほしいと丁寧に言う", "b": "気まずくならないよう席を移る"}, "es": {"q": "En el cine, el de detrás no para de dar patadas a tu asiento y hablar", "ctx": "La película ya ha empezado", "a": "Darte la vuelta y pedirle con educación que pare", "b": "Cambiarte de sitio y evitar el conflicto"}}'::jsonb, 'system', 1735340013)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c15', '일상', '예약한 기차 좌석에 누가 앉아 있다', '표를 보여주면 비켜줄 것 같지만, 창가 자리', '표를 보여주며 자리를 요구한다', '그냥 다른 자리에 서서 간다', 'ko', '{"ko": {"q": "예약한 기차 좌석에 누가 앉아 있다", "ctx": "표를 보여주면 비켜줄 것 같지만, 창가 자리", "a": "표를 보여주며 자리를 요구한다", "b": "그냥 다른 자리에 서서 간다"}, "en": {"q": "Someone is sitting in your reserved train seat", "ctx": "They''d probably move if you showed your ticket — but it''s the window seat", "a": "Show your ticket and ask for your seat", "b": "Just stand or find another seat"}, "ja": {"q": "予約した列車の席に誰かが座っている", "ctx": "切符を見せれば退いてくれそうだが、窓側の席", "a": "切符を見せて席を譲ってもらう", "b": "黙って他の席で立って行く"}, "es": {"q": "Alguien está sentado en tu asiento reservado del tren", "ctx": "Seguro se levanta si le enseñas el billete, pero es el asiento de ventana", "a": "Mostrar el billete y pedir tu asiento", "b": "Buscar otro sitio o ir de pie"}}'::jsonb, 'system', 1735340014)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c16', '친구', '친구가 빌려 간 2만 원을 두 번이나 잊고 있다', '금액은 작지만 벌써 두 번째', '소소한 거니 그냥 넘어간다', '다음 모임에서 가볍게 꺼내 확인한다', 'ko', '{"ko": {"q": "친구가 빌려 간 2만 원을 두 번이나 잊고 있다", "ctx": "금액은 작지만 벌써 두 번째", "a": "소소한 거니 그냥 넘어간다", "b": "다음 모임에서 가볍게 꺼내 확인한다"}, "en": {"q": "A friend has forgotten the $20 they borrowed — twice now", "ctx": "Small amount, but it''s the second time", "a": "It''s small — let it slide", "b": "Bring it up casually at the next get-together"}, "ja": {"q": "友人に貸した少額のお金を、これで2回も忘れられている", "ctx": "金額は小さいが、2回目", "a": "大した金額じゃないので流す", "b": "次の集まりで軽く確認してみる"}, "es": {"q": "Un amigo olvidó devolverte lo que te debe ya dos veces", "ctx": "Es poco dinero, pero es la segunda vez", "a": "Es poco, déjalo pasar", "b": "Sacarlo con naturalidad la próxima vez"}}'::jsonb, 'system', 1735340015)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c17', '직장', '팀 프로젝트인데 한 팀원은 아무것도 안 하고 같은 성과를 받는다', '기여도는 내가 8할, 발표는 다 같이', '팀장에게 사실대로 말한다', '동료 시선이 부담돼 그냥 넘어간다', 'ko', '{"ko": {"q": "팀 프로젝트인데 한 팀원은 아무것도 안 하고 같은 성과를 받는다", "ctx": "기여도는 내가 8할, 발표는 다 같이", "a": "팀장에게 사실대로 말한다", "b": "동료 시선이 부담돼 그냥 넘어간다"}, "en": {"q": "A team project where one member does nothing — and gets the same credit", "ctx": "You did 80% of the work, but everyone presents together", "a": "Tell the team lead how it really was", "b": "Speaking up feels awkward — let it go"}, "ja": {"q": "チーム課題なのに、一人は何もせず同じ評価を受ける", "ctx": "貢献度は自分が8割、発表は全員一緒", "a": "リーダーに事実を伝える", "b": "同僚の目が気になって飲み込む"}, "es": {"q": "Un trabajo en grupo donde uno no hace nada y recibe el mismo mérito", "ctx": "Tú hiciste el 80% y todos presentan juntos", "a": "Contarlo tal cual al responsable", "b": "Te da apuro señalarlo y lo dejas pasar"}}'::jsonb, 'system', 1735340016)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c18', '직장', '알고 보니 같은 일 하는 동료가 나보다 급여가 높다', '우연히 급여명세서를 봤고, 입사 시기는 비슷하다', '근거를 들고 인사팀에 인상 협상을 한다', '불만은 있지만 분위기상 그냥 받아들인다', 'ko', '{"ko": {"q": "알고 보니 같은 일 하는 동료가 나보다 급여가 높다", "ctx": "우연히 급여명세서를 봤고, 입사 시기는 비슷하다", "a": "근거를 들고 인사팀에 인상 협상을 한다", "b": "불만은 있지만 분위기상 그냥 받아들인다"}, "en": {"q": "You find out a coworker doing the same job earns more than you", "ctx": "You saw the pay slip by chance; you started around the same time", "a": "Take it to HR and negotiate a raise", "b": "It bugs you, but you let it go to keep the peace"}, "ja": {"q": "同じ仕事をしている同僚の給料が、自分より高いと知った", "ctx": "偶然給与明細を見てしまった。入社時期はほぼ同じ", "a": "根拠を持って人事に昇給交渉をする", "b": "不満はあるが、波風立てずに受け入れる"}, "es": {"q": "Descubres que un compañero con el mismo puesto cobra más que tú", "ctx": "Viste su nómina por casualidad; entraron casi a la vez", "a": "Pedir un aumento en RRHH con argumentos", "b": "Te molesta, pero lo aceptas por no crear conflicto"}}'::jsonb, 'system', 1735340017)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c19', '소비', '점원이 거스름돈을 2만 원 더 줬다', '가게를 나서고 나서야 알았다', '그 자리에서 말하고 돌려준다', '큰돈 아니니 그냥 나온다', 'ko', '{"ko": {"q": "점원이 거스름돈을 2만 원 더 줬다", "ctx": "가게를 나서고 나서야 알았다", "a": "그 자리에서 말하고 돌려준다", "b": "큰돈 아니니 그냥 나온다"}, "en": {"q": "The cashier hands you back $20 too much in change", "ctx": "You notice only after stepping out of the store", "a": "Go back in and return it right away", "b": "It''s not much — just walk away with it"}, "ja": {"q": "レジでお釣りを多くもらったことに気づいた", "ctx": "店を出てから気づいた", "a": "すぐに戻って返す", "b": "大した額じゃないのでそのまま帰る"}, "es": {"q": "El cajero te devuelve demasiado cambio", "ctx": "Te das cuenta al salir de la tienda", "a": "Volver y devolverlo en el acto", "b": "No es para tanto: seguir tu camino"}}'::jsonb, 'system', 1735340018)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c20', '소비', '무료 체험 구독이 오늘 밤 끝난다, 까먹을 것 같다', '한 달에 1만 원도 안 되는 금액', '잊기 전에 지금 바로 해지한다', '쓰다가 필요 없으면 나중에 해지한다', 'ko', '{"ko": {"q": "무료 체험 구독이 오늘 밤 끝난다, 까먹을 것 같다", "ctx": "한 달에 1만 원도 안 되는 금액", "a": "잊기 전에 지금 바로 해지한다", "b": "쓰다가 필요 없으면 나중에 해지한다"}, "en": {"q": "A free-trial subscription ends tonight and you''ve forgotten to cancel", "ctx": "It''s less than $10 a month", "a": "Cancel it right now before you forget", "b": "Keep it and cancel later if you don''t use it"}, "ja": {"q": "無料トライアルが今夜終わる。解約を忘れていた", "ctx": "月に1,000円もしない金額", "a": "忘れる前に今すぐ解約する", "b": "使ってみて要らなければ後で解約する"}, "es": {"q": "La prueba gratuita de una suscripción termina hoy y olvidaste cancelarla", "ctx": "Cuesta menos de 10 € al mes", "a": "Cancelarla ahora mismo antes de olvidar", "b": "Dejarla y cancelar más tarde si no la uso"}}'::jsonb, 'system', 1735340019)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c21', '가족', '주말 아침, 배우자의 부모님이 예고 없이 찾아왔다', '집에서 늦잠이나 자려던 계획', '웃으며 반갑게 맞아들인다', '다음부터는 미리 연락해 달라고 조심스레 말한다', 'ko', '{"ko": {"q": "주말 아침, 배우자의 부모님이 예고 없이 찾아왔다", "ctx": "집에서 늦잠이나 자려던 계획", "a": "웃으며 반갑게 맞아들인다", "b": "다음부터는 미리 연락해 달라고 조심스레 말한다"}, "en": {"q": "Your in-laws show up unannounced on a Sunday morning", "ctx": "You had planned a lazy day in pajamas", "a": "Smile and welcome them warmly", "b": "Gently ask them to call ahead next time"}, "ja": {"q": "日曜の朝、義理の両親が予告なく訪ねてきた", "ctx": "家でだらだら過ごす予定だった", "a": "笑顔で快く迎え入れる", "b": "次からは連絡してほしいと優しく伝える"}, "es": {"q": "Tus suegros aparecen sin avisar un domingo por la mañana", "ctx": "Pensabas pasar el día en pijama", "a": "Sonreír y recibirlos con cariño", "b": "Pedirles con tacto que avisen la próxima vez"}}'::jsonb, 'system', 1735340020)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c22', '친구', '친구가 내 사진을 허락 없이 SNS에 올렸다', '내가 제일 별로인 표정인 사진', '별일 아니니 ‘좋아요’ 누르고 넘어간다', '내려달라고 정중히 부탁한다', 'ko', '{"ko": {"q": "친구가 내 사진을 허락 없이 SNS에 올렸다", "ctx": "내가 제일 별로인 표정인 사진", "a": "별일 아니니 ‘좋아요’ 누르고 넘어간다", "b": "내려달라고 정중히 부탁한다"}, "en": {"q": "A friend posts a photo of you on social media without asking", "ctx": "It''s the one where you look your worst", "a": "No big deal — like it and move on", "b": "Politely ask them to take it down"}, "ja": {"q": "友達が許可なく自分の写真をSNSに投稿した", "ctx": "自分が一番映りが悪い写真", "a": "大したことないのでいいねして流す", "b": "控えめに削除をお願いする"}, "es": {"q": "Una amiga subió una foto tuya a redes sin pedirte permiso", "ctx": "Es la foto en la que sales fatal", "a": "No es para tanto: darle ''me gusta'' y pasar", "b": "Pedirle con educación que la borre"}}'::jsonb, 'system', 1735340021)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c23', '일상', '지하철에서 옆자리 사람이 큰 소리로 통화를 한다', '30분 넘게 계속되는 통화', '이어폰을 끼고 참는다', '조용히 해달라고 정중히 부탁한다', 'ko', '{"ko": {"q": "지하철에서 옆자리 사람이 큰 소리로 통화를 한다", "ctx": "30분 넘게 계속되는 통화", "a": "이어폰을 끼고 참는다", "b": "조용히 해달라고 정중히 부탁한다"}, "en": {"q": "On the subway, the person next to you is talking loudly on the phone", "ctx": "It''s been going on for over 30 minutes", "a": "Put in your earphones and endure it", "b": "Politely ask them to keep it down"}, "ja": {"q": "電車の中で隣の人が大声で電話している", "ctx": "30分以上続く通話", "a": "イヤホンをして我慢する", "b": "静かにしてほしいと丁寧に伝える"}, "es": {"q": "En el metro, la persona de al lado habla a gritos por teléfono", "ctx": "Lleva más de 30 minutos de llamada", "a": "Ponerte los auriculares y aguantar", "b": "Pedirle con educación que baje la voz"}}'::jsonb, 'system', 1735340022)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

insert into public.osj_cases (id, cat, q, ctx, opt_a, opt_b, lang, i18n, created_by, created_at)
values ('c24', '가족', '아이가 하고 싶어 하던 피아노를 3개월 만에 그만두겠다고 한다', '3개월째, 매주 가기 싫어한다', '시작한 건 끝까지 해내는 걸 배우게 한다', '재미없으면 그만둘 수 있다고 해준다', 'ko', '{"ko": {"q": "아이가 하고 싶어 하던 피아노를 3개월 만에 그만두겠다고 한다", "ctx": "3개월째, 매주 가기 싫어한다", "a": "시작한 건 끝까지 해내는 걸 배우게 한다", "b": "재미없으면 그만둘 수 있다고 해준다"}, "en": {"q": "Your kid wants to quit the music lessons you already paid for", "ctx": "Three months in, and they dread going every week", "a": "Make them finish what they started", "b": "Tell them it''s fine to stop if they don''t enjoy it"}, "ja": {"q": "子どもが、前払いした習い事を3か月でやめたいと言い出した", "ctx": "3か月目、毎週行きたくないと言う", "a": "始めたことは最後までやり遂げさせ学ばせる", "b": "楽しくないならやめてもいいと伝える"}, "es": {"q": "Tu hijo quiere dejar las clases de música que ya pagaste", "ctx": "A los tres meses, ya no quiere ir ninguna semana", "a": "Que termine lo que empezó: es una lección", "b": "Decirle que puede dejarlo si no le gusta"}}'::jsonb, 'system', 1735340023)
on conflict (id) do update set
  cat = excluded.cat, q = excluded.q, ctx = excluded.ctx, opt_a = excluded.opt_a, opt_b = excluded.opt_b,
  lang = excluded.lang, i18n = excluded.i18n, created_by = 'system';

-- ── 6. 확인용 (선택) ─────────────────────────────────────────────────────────
-- select count(*) as cases from public.osj_cases;              -- 24 이면 정상
-- select id, left(q, 24) as q, i18n ? 'en' as has_en from public.osj_cases order by id limit 5;
