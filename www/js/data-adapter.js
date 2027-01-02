/*!
 * 1-Sec Judge (1초 판결) v2.0 — DataAdapter
 * 스토어 독립 앱(Play Store / App Store / PWA)에서도 동작하도록 백엔드를 추상화한다.
 *
 *   CONFIG.API_MODE = 'local'     → 이 기기(localStorage)에만 저장. 설정 0개로 즉시 동작 (기본값)
 *   CONFIG.API_MODE = 'supabase'  → Supabase 무료 실시간 DB(PostgREST)와 동기화 (미설정이면 에러 없이 local 로 폴백)
 *
 * 모든 메서드는 Promise를 돌려준다. 앱 코드(app.js)는 모드에 상관없이 동일하게 호출한다.
 * 시드 24건(c01~c24)은 KO/EN/JA/ES 4개 언어 본문을 i18n 팩으로 내장한다 (별도 번역 API·비용 0원).
 * 스키마: supabase/schema.sql · 연결 안내: supabase/SETUP_KO.md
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
    UID_KEY: 'osj_uid_v1',
    LANG: 'ko'               // 현재 표시 언어 (app.js 의 setLang 이 갱신) — 'ko' | 'en' | 'ja' | 'es'
  };

  var LANGS = ['ko', 'en', 'ja', 'es'];

  // ── 글로벌 시드 24건 (c01~c24) ──────────────────────────────────────────────
  //  각 항목: { id, cat, i18n: { ko:[q, ctx, A, B], en:[…], ja:[…], es:[…] } }
  var SEED_BASE_TS = 1735340000;
  var SEED_CASES = [
    { id: "c01", cat: "직장", i18n: {ko: ["점심 더치페이, 팀장만 두 배 비싼 메뉴를 시켰다", "계산할 때 조용히 영수증을 내미는 상황", "그냥 다 같이 똑같이 나눈다", "비싼 메뉴는 따로 계산하자고 말한다"], en: ["Lunch split: the manager ordered a dish twice as expensive as everyone else's", "Then quietly handed over the bill at checkout", "Just split it equally like everyone else", "Ask them to pay for their pricier dish"], ja: ["ランチの割り勘、部長だけ2倍高いメニューを注文した", "会計のとき、黙って伝票を回してきた", "みんなと同じように均等に割る", "高いメニューは別会計にしようと言う"], es: ["Dividir la cuenta del almuerzo: el jefe pidió un plato el doble de caro", "Y al pagar pasó la cuenta sin decir nada", "Dividir todo en partes iguales", "Decir que el plato más caro se pague aparte"]} },
    { id: "c02", cat: "연인", i18n: {ko: ["메시지는 6시간 전에 읽었는데 답이 없고, 방금 스토리를 올렸다", "별일 아닌 안부 메시지였는데 기분이 묘하다", "바빴겠거니 하고 그냥 기다린다", "기분 상했다고 솔직하게 말한다"], en: ["They read your message 6 hours ago, no reply — but just posted a story", "It was just a casual hello, yet it stings", "Assume they were busy and just wait", "Say honestly that it hurt your feelings"], ja: ["メッセージは6時間前に既読なのに返信なし、さっきストーリーを投稿した", "何でもない近況の連絡だったのに、少しモヤモヤする", "忙しかったんだろうと、そのまま待つ", "傷ついたと正直に伝える"], es: ["Leyó tu mensaje hace 6 horas y no respondió, pero acaba de subir una historia", "Solo era un saludo casual, pero molesta igual", "Pensar que estaba ocupado y esperar", "Decirle con sinceridad que te dolió"]} },
    { id: "c03", cat: "친구", i18n: {ko: ["3년 연락 없던 친구가 결혼식 청첩장만 보내왔다", "예전에 가깝던 친구, 요즘은 밥 한번 먹은 적 없다", "작은 선물만 보내고 예식에는 가지 않는다", "바쁘다며 정중히 사양하고 축하 메시지만 남긴다"], en: ["A friend you haven't heard from in 3 years sends only a wedding invitation", "You used to be close, but haven't met in ages", "Send a small gift and skip the wedding", "Politely decline and just send congratulations"], ja: ["3年連絡がなかった友達から、結婚式の招待状だけが届いた", "昔は仲が良かったが、最近は会っていない", "お祝いだけ送って式には行かない", "忙しいと丁寧に断り、お祝いのメッセージだけ送る"], es: ["Un amigo al que no ves hace 3 años solo te envía la invitación de su boda", "Antes eran cercanos, pero hace mucho que no se ven", "Enviar un regalo pequeño y no ir", "Declinar con educación y solo felicitar"]} },
    { id: "c04", cat: "소비", i18n: {ko: ["15만 원짜리 운동화, 1년에 100번 신을까 말까 고민 중", "장바구니에 넣은 지 3일째", "매일 생각나면 사는 게 이득", "일주일 더 묵혀 보고 안 잊히면 구매"], en: ["A $150 pair of sneakers — will you really wear them 100 times?", "They've been sitting in your cart for 3 days", "If you keep thinking about them, just buy them", "Wait a week and buy only if you still want them"], ja: ["1万5千円のスニーカー、年100回も履くかどうか悩んでいる", "カートに入れてから3日目", "毎日のように気になるなら買った方が得", "1週間置いて、それでも忘れられなければ買う"], es: ["Unas zapatillas de 150 €: ¿de verdad te las pondrás 100 veces?", "Llevan tres días en el carrito", "Si no dejas de pensarlo, cómpralas", "Espera una semana y cómpralas si aún las quieres"]} },
    { id: "c05", cat: "가족", i18n: {ko: ["연휴에 두 집 방문 시간이 2시간 차이로 겹쳤다", "어느 쪽을 먼저 가느냐로 매년 신경전", "거리가 먼 곳부터 먼저 들른다", "해마다 번갈아 가며 공평하게"], en: ["Holiday visits: both families live 2 hours apart and expect you at the same time", "Every year it turns into a tug-of-war over who goes first", "Visit the one farther away first", "Alternate every year so it's fair"], ja: ["連休に実家と義実家の訪問時間が2時間差で重なった", "どちらを先に行くかで毎年揉める", "遠い方から先に回る", "毎年交互に行って公平に"], es: ["Vacaciones: las dos familias viven a 2 horas y esperan tu visita el mismo día", "Cada año discuten por cuál se visita primero", "Visitar primero a la que vive más lejos", "Alternar cada año para ser justos"]} },
    { id: "c06", cat: "친구", i18n: {ko: ["여행 총무가 항공 마일리지 3만 포인트를 자기 계정에 적립했다", "정산은 정확했고, 사전에 말은 없었다", "고생값으로 넘겨준다", "말 없이 가로챈 건 기분 나쁘다"], en: ["The trip organizer collected 30,000 airline points in their own account", "The bill was split correctly, but nobody was told beforehand", "Let them keep it as thanks for the work", "It feels wrong to take it without telling anyone"], ja: ["旅行の幹事が航空マイル3万ポイントを自分の口座に貯めていた", "精算は正確で、事前の説明はなかった", "幹事の苦労代として受け入れる", "黙って自分のものにするのは気分が悪い"], es: ["El organizador del viaje se quedó con 30.000 millas en su propia cuenta", "Las cuentas estaban bien hechas, pero nadie lo sabía", "Dejarlo pasar como agradecimiento", "Me molesta que lo hiciera sin avisar"]} },
    { id: "c07", cat: "직장", i18n: {ko: ["퇴근 5분 전, 상사가 ‘내일 아침까지 될까?’", "내일 오전 회의 자료, 하면 1시간 야근", "오늘 끝내고 내일 편하게 출근한다", "오전에 하겠다고 선을 긋는다"], en: ["‘Could you get this done by tomorrow morning?’, asked 5 minutes before you leave", "A deck for tomorrow's 9 a.m. meeting — it'll take an hour of overtime", "Finish it tonight and walk in relaxed tomorrow", "Say you'll do it first thing in the morning"], ja: ["退勤5分前、上司に「明朝までにできますか？」", "明日の朝会議の資料、終わらせると1時間残業", "今日中に終えて、明日は気楽に出勤する", "明日の朝にやると言って線を引く"], es: ["«¿Lo puedes tener para mañana a primera hora?», cinco minutos antes de salir", "Es para la reunión de las 9; te costará una hora extra", "Terminarlo hoy y mañana llegar tranquilo", "Decir que lo harás a primera hora"]} },
    { id: "c08", cat: "연인", i18n: {ko: ["기념일 선물, 현금 봉투 vs 직접 고른 깜짝 선물", "사귄 지 2년 된 커플", "실용 최고, 현금이나 상품권", "정성이 먼저, 직접 고른 선물"], en: ["Anniversary gift: a cash envelope or a surprise you picked yourself?", "You've been together for two years", "Practical wins — cash or a gift card", "Thought counts — a present you chose yourself"], ja: ["記念日のプレゼント、現金封筒 vs 自分で選んだサプライズ", "付き合って2年のカップル", "実用性重視、現金かギフト券", "気持ちが先、自分で選んだ贈り物"], es: ["Regalo de aniversario: ¿un sobre con dinero o un regalo sorpresa elegido por ti?", "Llevan dos años juntos", "Lo práctico manda: dinero o tarjeta regalo", "La intención manda: algo elegido por ti"]} },
    { id: "c09", cat: "소비", i18n: {ko: ["배달비 5천 원을 아끼려고 15분 걸어가 포장해 온다", "날씨 맑고 시간은 여유 있음", "산책 겸 걸어서 포장한다", "시간이 돈, 그냥 배달시킨다"], en: ["Walk 15 minutes to pick it up and save the 5-dollar delivery fee", "Nice weather, and you have time", "Take a walk and pick it up", "Time is money — just order delivery"], ja: ["配送料を節約するため、15分歩いて受け取りに行く", "天気は良く、時間にも余裕がある", "散歩がてら歩いていく", "時は金なり、注文して届けてもらう"], es: ["Caminar 15 minutos para recogerlo y ahorrar los gastos de envío", "Hace buen tiempo y tienes tiempo de sobra", "Ir caminando y recogerlo", "El tiempo es dinero: pedir a domicilio"]} },
    { id: "c10", cat: "가족", i18n: {ko: ["부모님 용돈, 매달 같은 금액 vs 생신·연휴에 몰아서", "1년 총액은 똑같다", "매달 꾸준히 보내드리기", "기념일에 두툼하게 한 번에"], en: ["Money for your parents: monthly, or a lump sum on holidays?", "The yearly total is the same", "Send a steady amount every month", "One generous gift on special days"], ja: ["親への仕送り、毎月定額 vs 誕生日や連休にまとめて", "年間の合計額は同じ", "毎月コツコツ送る", "記念日にドンと一度に渡す"], es: ["Dinero para tus padres: ¿mensual o una suma en fiestas?", "El total anual es el mismo", "Enviar una cantidad fija cada mes", "Un regalo generoso en fechas especiales"]} },
    { id: "c11", cat: "친구", i18n: {ko: ["10년 지기 친구가 차를 빌려 달라고 한다 (보험은 내 이름)", "왕복 2시간 거리 당일치기", "믿으니까 흔쾌히 빌려준다", "사고 나면 우정 끝, 정중히 거절"], en: ["A close friend of 10 years asks to borrow your car", "A 2-hour round trip, back the same day; it's your insurance on the line", "Of course — you trust them", "If anything happens the friendship ends — say no"], ja: ["10年来の友達に車を貸してほしいと頼まれた（保険は自分の名義）", "往復2時間の日帰り", "信頼しているので快く貸す", "事故が起きたら友情も終わり、丁重に断る"], es: ["Un amigo de toda la vida te pide prestado el coche", "Un viaje de ida y vuelta de 2 horas; el seguro está a tu nombre", "Claro, confías en él", "Si pasa algo, adiós amistad: negarse con educación"]} },
    { id: "c12", cat: "연인", i18n: {ko: ["데이트 중 연인이 10분마다 주식·코인 시세를 확인한다", "밥 먹는 동안에도 휴대폰을 힐끔", "중요한 타이밍일 수 있으니 이해한다", "데이트 때는 휴대폰 내려놓자고 말한다"], en: ["On a date, your partner checks stock and crypto prices every 10 minutes", "Even during dinner, eyes keep darting to the phone", "It could be a crucial moment — be understanding", "Ask them to put the phone away on dates"], ja: ["デート中、相手が10分ごとに株や暗号資産の価格をチェックする", "食事中もスマホをチラチラ", "大事なタイミングかもしれないので理解する", "デートのときはスマホを置こうと伝える"], es: ["En una cita, tu pareja mira cada 10 minutos las criptomonedas", "Hasta mientras coméis, no deja de mirar el móvil", "Puede ser un momento clave: comprender", "Pedirle que deje el móvil en las citas"]} },
    { id: "c13", cat: "일상", i18n: {ko: ["장거리 비행, 앞사람이 좌석등받이를 끝까지 젖혔다", "다리가 길어 무릎이 닿는 상황", "장거리니 서로 이해하고 그냥 앉는다", "정중히 조금만 올려달라고 부탁한다"], en: ["On a long flight, the passenger in front reclines their seat all the way back", "Your knees are pressed against it the whole time", "It's a long flight — let it be", "Politely ask them to tilt it up a little"], ja: ["長距離フライトで、前の席の人がシートを限界まで倒してきた", "足が長くて膝が当たっている", "長旅だからお互いさま、そのまま座る", "少し戻してほしいと丁寧にお願いする"], es: ["En un vuelo largo, el pasajero de delante reclina el asiento al máximo", "Tus rodillas chocan contra él todo el rato", "Es un vuelo largo: dejarlo pasar", "Pedirle con educación que lo suba un poco"]} },
    { id: "c14", cat: "일상", i18n: {ko: ["영화관에서 뒷사람이 계속 의자를 차고 떠든다", "영화가 이미 시작됐다", "돌아보며 정중히 조용히 해달라고 한다", "기분 상할 일 없이 자리를 옮긴다"], en: ["At the cinema, the person behind keeps kicking your seat and talking", "The movie has already started", "Turn around and politely ask them to stop", "Just move seats and avoid the hassle"], ja: ["映画館で後ろの人がずっと席を蹴って話している", "映画はもう始まっている", "振り返って静かにしてほしいと丁寧に言う", "気まずくならないよう席を移る"], es: ["En el cine, el de detrás no para de dar patadas a tu asiento y hablar", "La película ya ha empezado", "Darte la vuelta y pedirle con educación que pare", "Cambiarte de sitio y evitar el conflicto"]} },
    { id: "c15", cat: "일상", i18n: {ko: ["예약한 기차 좌석에 누가 앉아 있다", "표를 보여주면 비켜줄 것 같지만, 창가 자리", "표를 보여주며 자리를 요구한다", "그냥 다른 자리에 서서 간다"], en: ["Someone is sitting in your reserved train seat", "They'd probably move if you showed your ticket — but it's the window seat", "Show your ticket and ask for your seat", "Just stand or find another seat"], ja: ["予約した列車の席に誰かが座っている", "切符を見せれば退いてくれそうだが、窓側の席", "切符を見せて席を譲ってもらう", "黙って他の席で立って行く"], es: ["Alguien está sentado en tu asiento reservado del tren", "Seguro se levanta si le enseñas el billete, pero es el asiento de ventana", "Mostrar el billete y pedir tu asiento", "Buscar otro sitio o ir de pie"]} },
    { id: "c16", cat: "친구", i18n: {ko: ["친구가 빌려 간 2만 원을 두 번이나 잊고 있다", "금액은 작지만 벌써 두 번째", "소소한 거니 그냥 넘어간다", "다음 모임에서 가볍게 꺼내 확인한다"], en: ["A friend has forgotten the $20 they borrowed — twice now", "Small amount, but it's the second time", "It's small — let it slide", "Bring it up casually at the next get-together"], ja: ["友人に貸した少額のお金を、これで2回も忘れられている", "金額は小さいが、2回目", "大した金額じゃないので流す", "次の集まりで軽く確認してみる"], es: ["Un amigo olvidó devolverte lo que te debe ya dos veces", "Es poco dinero, pero es la segunda vez", "Es poco, déjalo pasar", "Sacarlo con naturalidad la próxima vez"]} },
    { id: "c17", cat: "직장", i18n: {ko: ["팀 프로젝트인데 한 팀원은 아무것도 안 하고 같은 성과를 받는다", "기여도는 내가 8할, 발표는 다 같이", "팀장에게 사실대로 말한다", "동료 시선이 부담돼 그냥 넘어간다"], en: ["A team project where one member does nothing — and gets the same credit", "You did 80% of the work, but everyone presents together", "Tell the team lead how it really was", "Speaking up feels awkward — let it go"], ja: ["チーム課題なのに、一人は何もせず同じ評価を受ける", "貢献度は自分が8割、発表は全員一緒", "リーダーに事実を伝える", "同僚の目が気になって飲み込む"], es: ["Un trabajo en grupo donde uno no hace nada y recibe el mismo mérito", "Tú hiciste el 80% y todos presentan juntos", "Contarlo tal cual al responsable", "Te da apuro señalarlo y lo dejas pasar"]} },
    { id: "c18", cat: "직장", i18n: {ko: ["알고 보니 같은 일 하는 동료가 나보다 급여가 높다", "우연히 급여명세서를 봤고, 입사 시기는 비슷하다", "근거를 들고 인사팀에 인상 협상을 한다", "불만은 있지만 분위기상 그냥 받아들인다"], en: ["You find out a coworker doing the same job earns more than you", "You saw the pay slip by chance; you started around the same time", "Take it to HR and negotiate a raise", "It bugs you, but you let it go to keep the peace"], ja: ["同じ仕事をしている同僚の給料が、自分より高いと知った", "偶然給与明細を見てしまった。入社時期はほぼ同じ", "根拠を持って人事に昇給交渉をする", "不満はあるが、波風立てずに受け入れる"], es: ["Descubres que un compañero con el mismo puesto cobra más que tú", "Viste su nómina por casualidad; entraron casi a la vez", "Pedir un aumento en RRHH con argumentos", "Te molesta, pero lo aceptas por no crear conflicto"]} },
    { id: "c19", cat: "소비", i18n: {ko: ["점원이 거스름돈을 2만 원 더 줬다", "가게를 나서고 나서야 알았다", "그 자리에서 말하고 돌려준다", "큰돈 아니니 그냥 나온다"], en: ["The cashier hands you back $20 too much in change", "You notice only after stepping out of the store", "Go back in and return it right away", "It's not much — just walk away with it"], ja: ["レジでお釣りを多くもらったことに気づいた", "店を出てから気づいた", "すぐに戻って返す", "大した額じゃないのでそのまま帰る"], es: ["El cajero te devuelve demasiado cambio", "Te das cuenta al salir de la tienda", "Volver y devolverlo en el acto", "No es para tanto: seguir tu camino"]} },
    { id: "c20", cat: "소비", i18n: {ko: ["무료 체험 구독이 오늘 밤 끝난다, 까먹을 것 같다", "한 달에 1만 원도 안 되는 금액", "잊기 전에 지금 바로 해지한다", "쓰다가 필요 없으면 나중에 해지한다"], en: ["A free-trial subscription ends tonight and you've forgotten to cancel", "It's less than $10 a month", "Cancel it right now before you forget", "Keep it and cancel later if you don't use it"], ja: ["無料トライアルが今夜終わる。解約を忘れていた", "月に1,000円もしない金額", "忘れる前に今すぐ解約する", "使ってみて要らなければ後で解約する"], es: ["La prueba gratuita de una suscripción termina hoy y olvidaste cancelarla", "Cuesta menos de 10 € al mes", "Cancelarla ahora mismo antes de olvidar", "Dejarla y cancelar más tarde si no la uso"]} },
    { id: "c21", cat: "가족", i18n: {ko: ["주말 아침, 배우자의 부모님이 예고 없이 찾아왔다", "집에서 늦잠이나 자려던 계획", "웃으며 반갑게 맞아들인다", "다음부터는 미리 연락해 달라고 조심스레 말한다"], en: ["Your in-laws show up unannounced on a Sunday morning", "You had planned a lazy day in pajamas", "Smile and welcome them warmly", "Gently ask them to call ahead next time"], ja: ["日曜の朝、義理の両親が予告なく訪ねてきた", "家でだらだら過ごす予定だった", "笑顔で快く迎え入れる", "次からは連絡してほしいと優しく伝える"], es: ["Tus suegros aparecen sin avisar un domingo por la mañana", "Pensabas pasar el día en pijama", "Sonreír y recibirlos con cariño", "Pedirles con tacto que avisen la próxima vez"]} },
    { id: "c22", cat: "친구", i18n: {ko: ["친구가 내 사진을 허락 없이 SNS에 올렸다", "내가 제일 별로인 표정인 사진", "별일 아니니 ‘좋아요’ 누르고 넘어간다", "내려달라고 정중히 부탁한다"], en: ["A friend posts a photo of you on social media without asking", "It's the one where you look your worst", "No big deal — like it and move on", "Politely ask them to take it down"], ja: ["友達が許可なく自分の写真をSNSに投稿した", "自分が一番映りが悪い写真", "大したことないのでいいねして流す", "控えめに削除をお願いする"], es: ["Una amiga subió una foto tuya a redes sin pedirte permiso", "Es la foto en la que sales fatal", "No es para tanto: darle 'me gusta' y pasar", "Pedirle con educación que la borre"]} },
    { id: "c23", cat: "일상", i18n: {ko: ["지하철에서 옆자리 사람이 큰 소리로 통화를 한다", "30분 넘게 계속되는 통화", "이어폰을 끼고 참는다", "조용히 해달라고 정중히 부탁한다"], en: ["On the subway, the person next to you is talking loudly on the phone", "It's been going on for over 30 minutes", "Put in your earphones and endure it", "Politely ask them to keep it down"], ja: ["電車の中で隣の人が大声で電話している", "30分以上続く通話", "イヤホンをして我慢する", "静かにしてほしいと丁寧に伝える"], es: ["En el metro, la persona de al lado habla a gritos por teléfono", "Lleva más de 30 minutos de llamada", "Ponerte los auriculares y aguantar", "Pedirle con educación que baje la voz"]} },
    { id: "c24", cat: "가족", i18n: {ko: ["아이가 하고 싶어 하던 피아노를 3개월 만에 그만두겠다고 한다", "3개월째, 매주 가기 싫어한다", "시작한 건 끝까지 해내는 걸 배우게 한다", "재미없으면 그만둘 수 있다고 해준다"], en: ["Your kid wants to quit the music lessons you already paid for", "Three months in, and they dread going every week", "Make them finish what they started", "Tell them it's fine to stop if they don't enjoy it"], ja: ["子どもが、前払いした習い事を3か月でやめたいと言い出した", "3か月目、毎週行きたくないと言う", "始めたことは最後までやり遂げさせ学ばせる", "楽しくないならやめてもいいと伝える"], es: ["Tu hijo quiere dejar las clases de música que ya pagaste", "A los tres meses, ya no quiere ir ninguna semana", "Que termine lo que empezó: es una lección", "Decirle que puede dejarlo si no le gusta"]} }
  ];

  // ── helpers ────────────────────────────────────────────────────────────────
  function nowSec() { return Math.floor(Date.now() / 1000); }

  function clog(msg) {
    try { if (global.console && typeof global.console.info === 'function') global.console.info(msg); } catch (e) {}
  }
  function cwarn(msg) {
    try { if (global.console && typeof global.console.warn === 'function') global.console.warn(msg); } catch (e) {}
  }

  function normLang(lang) {
    var l = String(lang || '').toLowerCase();
    if (l.indexOf('-') > 0) l = l.split('-')[0];
    if (l.indexOf('_') > 0) l = l.split('_')[0];
    return LANGS.indexOf(l) >= 0 ? l : 'en';
  }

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

  // 사용자 사건 먼저, created_at DESC, id ASC
  function sortCases(x, y) {
    var xs = x.created_by === 'system' ? 1 : 0;
    var ys = y.created_by === 'system' ? 1 : 0;
    if (xs !== ys) return xs - ys;
    if (y.created_at !== x.created_at) return y.created_at - x.created_at;
    return x.id < y.id ? -1 : (x.id > y.id ? 1 : 0);
  }

  // 시드 언어 팩(배열) → { q, ctx, a, b } 객체
  function packOf(arr) {
    return { q: arr[0], ctx: arr[1], a: arr[2], b: arr[3] };
  }
  function seedI18n(s) {
    var pack = {};
    LANGS.forEach(function (lg) {
      var arr = s.i18n[lg] || s.i18n.en || s.i18n.ko;
      pack[lg] = packOf(arr);
    });
    return pack;
  }
  function seedCases() {
    return SEED_CASES.map(function (s, i) {
      var pack = seedI18n(s);
      var base = pack.ko || pack.en;
      return {
        id: s.id, cat: s.cat, i18n: pack,
        q: base.q, ctx: base.ctx, a: base.a, b: base.b,
        created_by: 'system', created_at: SEED_BASE_TS + i, pinned: false,
        courtLevel: 1, appealNote: '', finalized: false, reversed: false, history: []
      };
    });
  }
  // 사건을 선택 언어로: i18n 팩이 있으면 q/ctx/a/b 를 해당 언어로 덮어쓴 사본을 돌려준다
  function localizeCase(c, lang) {
    if (!c) return c;
    var out = {};
    for (var k in c) if (Object.prototype.hasOwnProperty.call(c, k)) out[k] = c[k];
    if (c.i18n) {
      var lg = normLang(lang || CONFIG.LANG || 'ko');
      var pack = c.i18n[lg] || c.i18n.en || c.i18n.ko;
      if (pack) { out.q = pack.q; out.ctx = pack.ctx || ''; out.a = pack.a; out.b = pack.b; }
    }
    return out;
  }

  // ── 9단계 실제 대한민국 법원 계급 (앱이 t('rankN') 으로 4개 언어 표시) ──────
  var RANKS = [
    { level: 1, key: 'citizen', name: '시민 배심원', icon: '⚖️', minVotes: 0, minPct: 0, minDays: 0 },
    { level: 2, key: 'clerk', name: '재판연구원', icon: '📚', minVotes: 10, minPct: 0, minDays: 0 },
    { level: 3, key: 'judge_single', name: '단독판사', icon: '⚖️', minVotes: 50, minPct: 55, minDays: 0 },
    { level: 4, key: 'judge_assoc', name: '배석판사', icon: '⚖️', minVotes: 150, minPct: 60, minDays: 0 },
    { level: 5, key: 'judge_chief', name: '부장판사', icon: '⚖️', minVotes: 400, minPct: 65, minDays: 0 },
    { level: 6, key: 'district_chief', name: '지방법원장', icon: '🏛️', minVotes: 1000, minPct: 68, minDays: 0 },
    { level: 7, key: 'high_chief', name: '고등법원장', icon: '🏛️', minVotes: 2500, minPct: 72, minDays: 0 },
    { level: 8, key: 'justice', name: '대법관', icon: '⚖️', minVotes: 5000, minPct: 75, minDays: 30 },
    { level: 9, key: 'chief_justice', name: '대법원장', icon: '👑', minVotes: 15000, minPct: 80, minDays: 90, topPct: 0.1 }
  ];

  function computeRank(stats) {
    stats = stats || {};
    var total = Number(stats.total) || 0;
    var pct = Number(stats.match_pct) || 0;
    var days = stats.active_days != null ? Number(stats.active_days) : (total > 0 ? 1 : 0);
    var cur = RANKS[0];
    for (var i = RANKS.length - 1; i >= 0; i--) {
      var r = RANKS[i];
      if (total >= r.minVotes && pct >= r.minPct && days >= r.minDays) { cur = r; break; }
    }
    var next = cur.level < RANKS.length ? RANKS[cur.level] : null;
    return {
      level: cur.level, key: cur.key, name: cur.name, icon: cur.icon,
      display: cur.level === 9 ? '👑 ' + cur.name : cur.name,
      top_pct: cur.topPct || null,
      min_votes: cur.minVotes, min_pct: cur.minPct, min_days: cur.minDays,
      next: next ? { level: next.level, name: next.name, icon: next.icon, min_votes: next.minVotes, min_pct: next.minPct, min_days: next.minDays } : null,
      need_votes: next ? Math.max(0, next.minVotes - total) : 0,
      need_pct: next ? Math.max(0, next.minPct - pct) : 0,
      need_days: next ? Math.max(0, next.minDays - days) : 0
    };
  }

  // ── ‘내 판사 성향’ 4가지 유형 (앱이 personaName/Desc/Tag 키로 4개 언어 표시) ──
  var PERSONAS = {
    ice: { id: 'ice', emoji: '🧊', name: '냉혹한 원칙주의 판사', desc: '다수의 원칙과 기준을 냉정하게 따릅니다. 감정보다 팩트가 먼저!', tag: '#원칙주의 #팩트중시' },
    warm: { id: 'warm', emoji: '💖', name: '따뜻한 인정 판사', desc: '사정을 헤아려 소수 편에도 자주 서는 따뜻한 감수성의 소유자!', tag: '#인정많은 #감성판사' },
    balance: { id: 'balance', emoji: '⚖️', name: '황금 밸런스 대법관', desc: 'A와 B를 고르게 오가며 다수 의견과도 균형을 잡습니다.', tag: '#밸런스 #팔색조' },
    fire: { id: 'fire', emoji: '🔥', name: '사이다 직진 판사', desc: '생각보다 손이 먼저! A를 향해 사이다처럼 직진합니다.', tag: '#사이다 #직진' }
  };

  function computePersona(stats) {
    stats = stats || {};
    var total = Number(stats.total) || 0;
    if (!total) return null;
    var chooseA = Number(stats.choose_a) || 0;
    var aRate = Math.round((chooseA / total) * 100);
    var mp = Number(stats.match_pct) || 0;
    var id;
    if (mp >= 60 && aRate >= 55) id = 'ice';
    else if (mp < 60 && aRate >= 55) id = 'fire';
    else if (mp >= 60) id = 'balance';
    else id = 'warm';
    var p = PERSONAS[id];
    return { id: p.id, emoji: p.emoji, name: p.name, desc: p.desc, tag: p.tag, a_rate: aRate, match_pct: mp, total: total };
  }

  function kstDay(sec) {
    var d = new Date((Number(sec) || 0) * 1000 + 9 * 3600 * 1000);
    return d.getUTCFullYear() + '-' + (d.getUTCMonth() + 1) + '-' + d.getUTCDate();
  }

  // 다수 일치·연속 적중 + 9계급·성향·활동일수. counted === false 인 표(상한 초과·0.8초 미만)는 승급 통계에서 제외.
  function computeUserStats(votes, cases, uid) {
    var byId = {};
    cases.forEach(function (c) { byId[c.id] = c; });
    var mine = votes.filter(function (v) { return v.user_id === uid; })
      .sort(function (a, b) { return (Number(a.created_at) || 0) - (Number(b.created_at) || 0); });

    var myVotes = {};
    var total = 0;
    var matched = 0;
    var streak = 0;
    var chooseA = 0;
    var chooseB = 0;
    var daySet = {};
    mine.forEach(function (v) {
      var c = byId[v.case_id];
      myVotes[v.case_id] = v.pick;
      if (!c) return;
      if (v.counted === false) return;
      total += 1;
      if (v.pick === 'A') chooseA += 1;
      else if (v.pick === 'B') chooseB += 1;
      if (v.created_at) daySet[kstDay(v.created_at)] = true;
      var agree = (c.votes_a === c.votes_b) ||
        (c.votes_a > c.votes_b && v.pick === 'A') ||
        (c.votes_b > c.votes_a && v.pick === 'B');
      if (agree) { matched += 1; streak += 1; } else { streak = 0; }
    });

    var pct = total ? Math.round((matched / total) * 100) : 0;
    var activeDays = Object.keys(daySet).length;
    if (total > 0 && activeDays === 0) activeDays = 1;
    var stats = {
      total: total, matched: matched, match_pct: pct, streak: streak,
      choose_a: chooseA, choose_b: chooseB, active_days: activeDays
    };
    var rank = computeRank(stats);
    stats.tier = rank.display;
    stats.rank = rank;
    stats.persona = computePersona(stats);

    return { stats: stats, myVotes: myVotes };
  }

  // ── 어댑터가 만드는 문장(판결 헤드라인·유형 통계·글로벌 비교 라벨) 4개 언어 ──
  var ADAPTER_I18N = {
    ko: {
      "verdictNoneHeadline": "아직 표가 없어요",
      "verdictNoneDesc": "사연을 공유하면 첫 번째 1초 판결을 받을 수 있어요.",
      "verdictTieHeadlineTpl": "팽팽한 동률! A {pa}% : B {pb}%",
      "verdictTieDescTpl": "총 {tot}표가 정확히 반으로 갈렸어요. 한 표가 승부를 가릅니다.",
      "verdictWordClose": "초박빙 우세",
      "verdictWordLandslide": "압승",
      "verdictWordLead": "우세",
      "verdictHeadlineTpl": "{w}안 {p}% — {word}",
      "verdictDescCloseTpl": "총 {tot}표, 표차 단 {diff}표. 아직 뒤집힐 수 있어요.",
      "verdictDescLandslideTpl": "총 {tot}표 중 {wv}표가 {w}안을 택했어요. 대세는 {w}안!",
      "verdictDescLeadTpl": "총 {tot}표 중 {wv}표가 {w}안. 반대편은 {lv}표예요.",
      "catNone": "표 없음",
      "catTieTpl": "무승부 {p}%",
      "catATpl": "A 우세 {p}%",
      "catBTpl": "B 우세 {p}%",
      "seedLabel": "시드 글로벌 샘플",
      "liveLabel": "실시간 글로벌 집계"
    },
    en: {
      "verdictNoneHeadline": "No votes yet",
      "verdictNoneDesc": "Share your case to get the very first 1-second verdict.",
      "verdictTieHeadlineTpl": "Dead even! A {pa}% : B {pb}%",
      "verdictTieDescTpl": "All {tot} votes split exactly in half. One vote decides it.",
      "verdictWordClose": "razor-thin lead",
      "verdictWordLandslide": "landslide",
      "verdictWordLead": "lead",
      "verdictHeadlineTpl": "Option {w} {p}% — {word}",
      "verdictDescCloseTpl": "{tot} votes, a margin of just {diff}. It can still flip.",
      "verdictDescLandslideTpl": "{wv} of {tot} votes chose option {w}. The tide is with {w}!",
      "verdictDescLeadTpl": "{wv} of {tot} votes chose option {w}; the other side has {lv}.",
      "catNone": "No votes",
      "catTieTpl": "Tie {p}%",
      "catATpl": "A leads {p}%",
      "catBTpl": "B leads {p}%",
      "seedLabel": "seeded global sample",
      "liveLabel": "live global count"
    },
    ja: {
      "verdictNoneHeadline": "まだ票がありません",
      "verdictNoneDesc": "事件を共有すると最初の1秒判決をもらえます。",
      "verdictTieHeadlineTpl": "真っ二つ！A {pa}% : B {pb}%",
      "verdictTieDescTpl": "全{tot}票がちょうど半々に分かれました。1票が勝負を決めます。",
      "verdictWordClose": "超接戦の優勢",
      "verdictWordLandslide": "圧勝",
      "verdictWordLead": "優勢",
      "verdictHeadlineTpl": "{w}案 {p}% — {word}",
      "verdictDescCloseTpl": "計{tot}票、差はわずか{diff}票。まだ逆転できます。",
      "verdictDescLandslideTpl": "全{tot}票のうち{wv}票が{w}案を支持。流れは{w}案！",
      "verdictDescLeadTpl": "全{tot}票のうち{wv}票が{w}案。反対側は{lv}票です。",
      "catNone": "票なし",
      "catTieTpl": "引き分け {p}%",
      "catATpl": "A優勢 {p}%",
      "catBTpl": "B優勢 {p}%",
      "seedLabel": "シードのグローバルサンプル",
      "liveLabel": "リアルタイムグローバル集計"
    },
    es: {
      "verdictNoneHeadline": "Aún no hay votos",
      "verdictNoneDesc": "Comparte tu caso para recibir el primer veredicto.",
      "verdictTieHeadlineTpl": "¡Empate total! A {pa}% : B {pb}%",
      "verdictTieDescTpl": "Los {tot} votos se dividieron justo por la mitad. Un voto lo decide.",
      "verdictWordClose": "ventaja mínima",
      "verdictWordLandslide": "victoria arrolladora",
      "verdictWordLead": "ventaja",
      "verdictHeadlineTpl": "Opción {w} {p}% — {word}",
      "verdictDescCloseTpl": "{tot} votos, diferencia de solo {diff}. Aún puede cambiar.",
      "verdictDescLandslideTpl": "{wv} de {tot} votos eligieron la opción {w}. ¡La tendencia es {w}!",
      "verdictDescLeadTpl": "{wv} de {tot} votos para la opción {w}; el otro lado tiene {lv}.",
      "catNone": "Sin votos",
      "catTieTpl": "Empate {p}%",
      "catATpl": "A lidera {p}%",
      "catBTpl": "B lidera {p}%",
      "seedLabel": "muestra global simulada",
      "liveLabel": "recuento global en vivo"
    }
  };

  function fmtA(s, vars) {
    return String(s == null ? '' : s).replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] != null ? String(vars[k]) : m;
    });
  }
  function at(key) {
    var d = ADAPTER_I18N[normLang(CONFIG.LANG)] || ADAPTER_I18N.en;
    return d[key] != null ? d[key] : ADAPTER_I18N.en[key];
  }
  function atLang(lang, key) {
    var d = ADAPTER_I18N[normLang(lang)] || ADAPTER_I18N.en;
    return d[key] != null ? d[key] : ADAPTER_I18N.en[key];
  }

  // 내 언어권(결과 화면 기준) vs 글로벌 비교 — 로컬 모드는 시드 글로벌 샘플임을 라벨로 명시
  function globalCompare(c, localPctA, source) {
    c = c || {};
    var own = Math.max(0, Math.min(100, Math.round(Number(localPctA) || 0)));
    if (source === 'supabase' && Number(c.global_votes) > 0) {
      var g = Math.round((Number(c.global_votes_a) || 0) / Number(c.global_votes) * 100);
      g = Math.max(0, Math.min(100, g));
      return { own_pct: own, global_pct: g, label: at('liveLabel'), is_seed: false };
    }
    var s = String(c.id || 'x');
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
    var offset = (h % 25) - 12;                      // -12 ~ +12 %p 시드 편차
    var gp = Math.max(5, Math.min(95, own + offset));
    return { own_pct: own, global_pct: gp, label: at('seedLabel'), is_seed: true };
  }

  // 오늘의 대법원 빅매치: 시드 중 표·댓글이 가장 뜨거운 1건(없으면 KST 날짜 기준 데일리 순환)
  function pickBigMatch(cases, nowMs) {
    var seeds = (cases || []).filter(function (c) { return c && c.created_by === 'system'; });
    if (!seeds.length) seeds = (cases || []).slice();
    if (!seeds.length) return null;
    var best = null;
    var bestScore = -1;
    seeds.forEach(function (c) {
      var score = (Number(c.votes_a) || 0) + (Number(c.votes_b) || 0) + (Number(c.comments) || 0) * 3;
      if (score > bestScore || (score === bestScore && best && String(c.id) < String(best.id))) {
        best = c;
        bestScore = score;
      }
    });
    if (bestScore > 0) return { id: best.id, score: bestScore, mode: 'hot' };
    var kstDays = Math.floor(((Number(nowMs) || Date.now()) + 9 * 3600 * 1000) / 86400000);
    var pick = seeds[Math.abs(kstDays) % seeds.length];
    return { id: pick.id, score: 0, mode: 'daily' };
  }

  function buildVerdict(c, lang) {
    var L = normLang(lang || CONFIG.LANG);
    var tot = c.total || 0;
    var va = c.votes_a || 0;
    var vb = c.votes_b || 0;
    if (!tot) {
      return { code: 'NONE', headline: atLang(L, 'verdictNoneHeadline'), desc: atLang(L, 'verdictNoneDesc') };
    }
    var pa = Math.round((va / tot) * 100);
    var pb = 100 - pa;
    if (va === vb) {
      return {
        code: 'TIE',
        headline: fmtA(atLang(L, 'verdictTieHeadlineTpl'), { pa: pa, pb: pb }),
        desc: fmtA(atLang(L, 'verdictTieDescTpl'), { tot: tot })
      };
    }
    var win = va > vb ? 'A' : 'B';
    var wp = win === 'A' ? pa : pb;
    var diff = Math.abs(va - vb);
    var gap = Math.abs(pa - pb);
    var word = gap <= 5 ? atLang(L, 'verdictWordClose') : (gap >= 30 ? atLang(L, 'verdictWordLandslide') : atLang(L, 'verdictWordLead'));
    var desc;
    if (gap <= 5) desc = fmtA(atLang(L, 'verdictDescCloseTpl'), { tot: tot, diff: diff });
    else if (gap >= 30) desc = fmtA(atLang(L, 'verdictDescLandslideTpl'), { tot: tot, wv: Math.max(va, vb), w: win });
    else desc = fmtA(atLang(L, 'verdictDescLeadTpl'), { tot: tot, wv: Math.max(va, vb), w: win, lv: Math.min(va, vb) });
    return { code: win, headline: fmtA(atLang(L, 'verdictHeadlineTpl'), { w: win, p: wp, word: word }), desc: desc };
  }

  // ── 3심제 (1심 지방법원 → 2심 고등법원 항소심 → 3심 대법원 상고심) ──
  var SIM2_JURORS = 50;     // 2심: 기존 미참여 유저 50명 추가 소환 (테스트 모드 모의 배심원)
  var SIM3_JURORS = 100;    // 3심: 전국 100명+ 추가 소환 (테스트 모드 모의 대법원 배심원)

  function winnerOf(va, vb) {
    va = Number(va) || 0; vb = Number(vb) || 0;
    if (va + vb === 0) return 'NONE';
    if (va === vb) return 'TIE';
    return va > vb ? 'A' : 'B';
  }
  function flipWinner(prev, next) {
    var valid = prev === 'A' || prev === 'B';
    return valid && (next === 'A' || next === 'B') && prev !== next;
  }
  function hashStr(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  // 항소·상고 시 모의 배심원 투표 시뮬레이션 (결정적: caseId + 심급 + 변론 → ±20%p 스윙)
  function simulateJurors(caseId, level, note, va, vb, n) {
    va = Number(va) || 0; vb = Number(vb) || 0;
    level = Number(level) || 2;
    n = Number(n) || (level >= 3 ? SIM3_JURORS : SIM2_JURORS);
    var total = va + vb;
    var baseA = total ? (va / total) * 100 : 50;
    var seed = hashStr(String(caseId) + '|' + level + '|' + String(note || ''));
    var swing = (seed % 41) - 20;                          // -20 ~ +20 %p
    var targetA = Math.max(5, Math.min(95, Math.round(baseA + swing)));
    var aAdd = Math.round(n * targetA / 100);
    var bAdd = n - aAdd;
    var prevWinner = winnerOf(va, vb);
    var newWinner = winnerOf(va + aAdd, vb + bAdd);
    return {
      aAdd: aAdd, bAdd: bAdd, targetA: targetA, swing: swing,
      prevWinner: prevWinner, newWinner: newWinner, reversed: flipWinner(prevWinner, newWinner)
    };
  }
  function courtLevelOf(c) {
    var lv = Number(c && c.courtLevel != null ? c.courtLevel : (c && c.court_level));
    return lv >= 1 && lv <= 3 ? lv : 1;
  }

  // raw {cases, votes, comments} → 앱 공용 상태 형태 (사건 본문은 CONFIG.LANG 언어로)
  function aggregate(raw, uid, lang) {
    var L = lang || CONFIG.LANG || 'ko';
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
      var lv = courtLevelOf(c);
      var hist = Array.isArray(c.history) ? c.history : [];
      var finalized = !!c.finalized;
      var rev = !!c.reversed;
      if (!finalized && hist.length) {
        // 아직 확정 전이면 원심(직전 심급) 스냅샷 승자와 현재 집계를 비교해 역전 여부를 판정
        var prevW = hist[hist.length - 1] && hist[hist.length - 1].winner;
        rev = flipWinner(prevW, winnerOf(va, vb));
      }
      var loc = localizeCase(c, L);
      return {
        id: loc.id, cat: loc.cat, q: loc.q, ctx: loc.ctx || '', a: loc.a, b: loc.b,
        i18n: loc.i18n || null, lang: c.lang || '',
        created_by: c.created_by, created_at: Number(c.created_at) || 0, pinned: !!c.pinned,
        votes_a: va, votes_b: vb, total: va + vb, comments: commentCount[c.id] || 0,
        global_votes: c.global_votes != null ? Number(c.global_votes) : null,
        global_votes_a: c.global_votes_a != null ? Number(c.global_votes_a) : null,
        courtLevel: lv,
        appealNote: c.appealNote != null && c.appealNote !== '' ? c.appealNote : (c.appeal_note || ''),
        finalized: finalized,
        reversed: rev,
        history: hist,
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
      commentsMap[k].reverse();                       // 최신순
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
    var L = CONFIG.LANG || 'ko';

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
      if (!g.votes) leader = atLang(L, 'catNone');
      else if (g.a_votes === g.b_votes) leader = fmtA(atLang(L, 'catTieTpl'), { p: share });
      else if (g.a_votes > g.b_votes) leader = fmtA(atLang(L, 'catATpl'), { p: share });
      else leader = fmtA(atLang(L, 'catBTpl'), { p: 100 - share });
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

    var src = source || state.source || 'local';
    return {
      case: c,
      total_votes: tot,
      pct_a: pa,
      pct_b: pb,
      verdict: buildVerdict(c, L),
      category_stats: cats,
      comments: comments || [],
      global: globalCompare(c, pa, src),
      source: src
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
    } else if (!raw.cases[0].i18n && raw.cases[0].id === 'c01') {
      // v1.3(12건 한국어 전용 시드) 로컬 저장본 → v2.0 24건 4개 언어 시드로 자동 이전 (투표·댓글은 유지)
      var oldVotes = raw.votes || [];
      var oldComments = raw.comments || [];
      raw = { cases: seedCases(), votes: oldVotes, comments: oldComments };
      writeLocalRaw(raw);
    }
    if (!Array.isArray(raw.votes)) raw.votes = [];
    if (!Array.isArray(raw.comments)) raw.comments = [];
    return raw;
  }

  function localLoadState() {
    var raw = readLocalRaw();
    var st = aggregate(raw, getUserId(), CONFIG.LANG);
    st.source = 'local';
    return st;
  }

  function localVote(caseId, pick, opts) {
    var raw = readLocalRaw();
    var exists = raw.cases.some(function (c) { return c.id === caseId; });
    if (!exists) throw new Error('not_found');
    var uid = getUserId();
    var counted = !(opts && opts.counted === false);
    // (case_id, user_id) 1표 — 다시 누르면 선택 변경
    raw.votes = raw.votes.filter(function (v) { return !(v.case_id === caseId && v.user_id === uid); });
    raw.votes.push({ case_id: caseId, user_id: uid, pick: pick, created_at: nowSec(), counted: counted });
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
      id: id, cat: p.cat, q: p.q, ctx: p.ctx || '', a: p.a, b: p.b, lang: p.lang || CONFIG.LANG || 'ko',
      created_by: uid, created_at: ts, pinned: false,
      courtLevel: 1, appealNote: '', finalized: false, reversed: false, history: []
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

  // 3심제 — 항소(1→2심) / 상고(2→3심 최종 확정)
  function localAppeal(caseId, note) {
    var raw = readLocalRaw();
    var c = null;
    raw.cases.forEach(function (x) { if (x.id === caseId) c = x; });
    if (!c) throw new Error('not_found');
    var lv = courtLevelOf(c);
    if (lv >= 3 || c.finalized) return { ok: false, error: 'finalized' };
    var nt = String(note || '').trim().slice(0, 90);
    if (!nt) return { ok: false, error: 'empty_note' };
    var va = 0, vb = 0;
    raw.votes.forEach(function (v) {
      if (v.case_id !== caseId) return;
      if (v.pick === 'A') va += 1; else if (v.pick === 'B') vb += 1;
    });
    var prevWinner = winnerOf(va, vb);
    var prevPctA = (va + vb) ? Math.round(va / (va + vb) * 100) : 0;
    var nextLv = lv + 1;
    var n = nextLv === 2 ? SIM2_JURORS : SIM3_JURORS;
    var sim = simulateJurors(caseId, nextLv, nt, va, vb, n);
    var newVa = va + sim.aAdd, newVb = vb + sim.bAdd;
    var newWinner = sim.newWinner;
    var reversed = flipWinner(prevWinner, newWinner);
    // 직전 심급(원심) 판결 스냅샷 기록
    if (!Array.isArray(c.history)) c.history = [];
    c.history.push({ level: lv, winner: prevWinner, pct_a: prevPctA, total: va + vb, note: c.appealNote || '', ts: nowSec() });
    // 모의 배심원 투표 (테스트 모드) — 실제 유저 표와 구분되는 user_id
    var base = 'u_sim' + nextLv + '_' + String(caseId).replace(/[^a-z0-9]/gi, '').slice(-10);
    var tsNow = nowSec();
    for (var i = 0; i < sim.aAdd; i++) {
      raw.votes.push({ case_id: caseId, user_id: base + '_a' + i, pick: 'A', created_at: tsNow, counted: true, simulated: true, court_level: nextLv });
    }
    for (var j = 0; j < sim.bAdd; j++) {
      raw.votes.push({ case_id: caseId, user_id: base + '_b' + j, pick: 'B', created_at: tsNow, counted: true, simulated: true, court_level: nextLv });
    }
    c.courtLevel = nextLv;
    c.appealNote = nt;
    c.reversed = reversed;
    if (nextLv === 3) {
      c.finalized = true;
      c.history.push({
        level: 3, winner: newWinner, pct_a: Math.round(newVa / (newVa + newVb) * 100),
        total: newVa + newVb, note: nt, ts: tsNow, ruling: reversed ? 'overturned' : 'affirmed'
      });
    } else {
      c.finalized = false;
    }
    writeLocalRaw(raw);
    return {
      ok: true, id: caseId, courtLevel: nextLv, finalized: !!c.finalized, reversed: reversed,
      finalRuling: nextLv === 3 ? (reversed ? 'overturned' : 'affirmed') : null,
      added: n, state: localLoadState()
    };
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
      restFetch(CONFIG.TABLES.votes + '?select=case_id,user_id,pick,created_at,counted'),
      restFetch(CONFIG.TABLES.comments + '?select=id,case_id,user_id,side,body,created_at&order=id.desc&limit=500')
    ]).then(function (parts) {
      var cases = (parts[0] || []).map(function (r) {
        var i18n = r.i18n && typeof r.i18n === 'object' ? r.i18n : null;
        return {
          id: r.id, cat: r.cat, q: r.q, ctx: r.ctx || '', a: r.opt_a, b: r.opt_b,
          i18n: i18n, lang: r.lang || '',
          created_by: r.created_by, created_at: Number(r.created_at) || 0, pinned: !!r.pinned,
          global_votes: r.global_votes != null ? Number(r.global_votes) : null,
          global_votes_a: r.global_votes_a != null ? Number(r.global_votes_a) : null,
          court_level: r.court_level != null ? Number(r.court_level) : 1,
          appeal_note: r.appeal_note || '',
          finalized: !!r.finalized,
          reversed: !!r.reversed,
          history: Array.isArray(r.history) ? r.history : []
        };
      });
      var votes = (parts[1] || []).map(function (r) {
        var v = { case_id: r.case_id, user_id: r.user_id, pick: r.pick, created_at: Number(r.created_at) || 0 };
        if (r.counted === false) v.counted = false;
        return v;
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
      var st = aggregate(raw, getUserId(), CONFIG.LANG);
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
    var row = {
      id: id, cat: p.cat, q: p.q, ctx: p.ctx || '', opt_a: p.a, opt_b: p.b,
      created_by: uid, created_at: ts, pinned: false, court_level: 1
    };
    if (p.lang) row.lang = p.lang;
    return restFetch(CONFIG.TABLES.cases, {
      method: 'POST',
      headers: { 'Prefer': 'return=minimal' },
      body: row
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

  // 3심제 (Supabase 모드) — 같은 시뮬레이션 규칙으로 항소/상고 반영
  function supabaseAppeal(caseId, note) {
    var nt = String(note || '').trim().slice(0, 90);
    if (!nt) return Promise.reject(new Error('invalid_input'));
    return supabaseLoadState().then(function (st) {
      var c = null;
      st.cases.forEach(function (x) { if (x.id === caseId) c = x; });
      if (!c) throw new Error('not_found');
      var lv = Number(c.courtLevel) || 1;
      if (lv >= 3 || c.finalized) return { ok: false, error: 'finalized' };
      var nextLv = lv + 1;
      var n = nextLv === 2 ? SIM2_JURORS : SIM3_JURORS;
      var sim = simulateJurors(caseId, nextLv, nt, c.votes_a, c.votes_b, n);
      var prevWinner = winnerOf(c.votes_a, c.votes_b);
      var prevPctA = c.total ? Math.round((c.votes_a / c.total) * 100) : 0;
      var reversed = flipWinner(prevWinner, sim.newWinner);
      var history = (c.history || []).slice();
      history.push({ level: lv, winner: prevWinner, pct_a: prevPctA, total: c.total, note: c.appealNote || '', ts: nowSec() });
      if (nextLv === 3) {
        history.push({ level: 3, winner: sim.newWinner, total: c.total + n, note: nt, ts: nowSec(), ruling: reversed ? 'overturned' : 'affirmed' });
      }
      var rows = [];
      var base = 'u_sim' + nextLv + '_' + String(caseId).replace(/[^a-z0-9]/gi, '').slice(-10);
      var tsNow = nowSec();
      for (var i = 0; i < sim.aAdd; i++) rows.push({ case_id: caseId, user_id: base + '_a' + i, pick: 'A', created_at: tsNow });
      for (var j = 0; j < sim.bAdd; j++) rows.push({ case_id: caseId, user_id: base + '_b' + j, pick: 'B', created_at: tsNow });
      return restFetch(CONFIG.TABLES.votes, {
        method: 'POST', headers: { 'Prefer': 'return=minimal' }, body: rows
      }).then(function () {
        return restFetch(CONFIG.TABLES.cases + '?id=eq.' + encodeURIComponent(caseId), {
          method: 'PATCH', headers: { 'Prefer': 'return=minimal' },
          body: { court_level: nextLv, appeal_note: nt, finalized: nextLv === 3, reversed: reversed, history: history }
        });
      }).then(function () { return supabaseLoadState(); }).then(function (s2) {
        return {
          ok: true, id: caseId, courtLevel: nextLv, finalized: nextLv === 3, reversed: reversed,
          finalRuling: nextLv === 3 ? (reversed ? 'overturned' : 'affirmed') : null, added: n, state: s2
        };
      });
    });
  }

  // ── public API ────────────────────────────────────────────────────────────
  function normalizePayload(p) {
    p = p || {};
    return {
      cat: String(p.cat || '일상').trim().slice(0, 12) || '일상',
      q: String(p.q || '').trim().slice(0, 80),
      ctx: String(p.ctx || '').trim().slice(0, 140),
      a: String(p.a || '').trim().slice(0, 50),
      b: String(p.b || '').trim().slice(0, 50),
      lang: normLang(p.lang || CONFIG.LANG || 'ko')
    };
  }

  var DataAdapter = {
    CONFIG: CONFIG,
    SEED_CASES: SEED_CASES,
    SEED_BASE_TS: SEED_BASE_TS,
    LANGS: LANGS,
    RANKS: RANKS,
    PERSONAS: PERSONAS,
    computeRank: computeRank,
    computePersona: computePersona,
    globalCompare: globalCompare,
    pickBigMatch: pickBigMatch,
    buildVerdict: buildVerdict,

    // 표시 언어 (시드 24건은 이 언어로 반환된다)
    setLang: function (lang) {
      CONFIG.LANG = normLang(lang || 'ko');
      return CONFIG.LANG;
    },
    getLang: function () { return CONFIG.LANG; },
    localizeCase: localizeCase,

    // API_MODE 가 'supabase' 여도 URL/키가 비어 있으면 local 로 안전 폴백
    getMode: function () { return (CONFIG.API_MODE === 'supabase' && supabaseReady()) ? 'supabase' : 'local'; },
    getUserId: getUserId,
    isSupabaseConfigured: supabaseReady,

    init: function () {
      var mode = this.getMode();
      if (CONFIG.API_MODE === 'supabase' && !supabaseReady()) {
        cwarn('[1-Sec Judge] Supabase 가 설정되지 않아 local 모드로 동작합니다. js/data-adapter.js 의 CONFIG.SUPABASE_URL / SUPABASE_ANON_KEY 를 채워 주세요.');
      } else if (mode === 'local') {
        clog('[1-Sec Judge] local 모드(이 기기 저장)로 동작합니다. Supabase 실시간 DB 연결은 js/data-adapter.js CONFIG 참고 (supabase/SETUP_KO.md).');
        readLocalRaw();          // 첫 실행 시 24건 글로벌 시드 생성
      }
      return Promise.resolve(mode);
    },

    loadState: function () {
      var mode = this.getMode();
      var lang = CONFIG.LANG;
      return Promise.resolve().then(function () {
        return mode === 'supabase' ? supabaseLoadState() : localLoadState();
      });
    },

    vote: function (caseId, pick, opts) {
      var mode = this.getMode();
      var cid = String(caseId || '').trim();
      var pk = String(pick || '').trim().toUpperCase();
      if (!cid || (pk !== 'A' && pk !== 'B')) return Promise.reject(new Error('invalid_input'));
      return Promise.resolve().then(function () {
        return mode === 'supabase' ? supabaseVote(cid, pk) : localVote(cid, pk, opts);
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

    // 3심제: 항소(1→2심)·상고(2→3심) — 원심 스냅샷 기록 + 모의 배심원 50/100명 소환
    appeal: function (caseId, note) {
      var mode = this.getMode();
      var cid = String(caseId || '').trim();
      var nt = String(note || '').trim().slice(0, 90);
      if (!cid) return Promise.reject(new Error('invalid_input'));
      return Promise.resolve().then(function () {
        return mode === 'supabase' ? supabaseAppeal(cid, nt) : localAppeal(cid, nt);
      });
    },
    simulateJurors: simulateJurors,
    winnerOf: winnerOf,
    SIM2_JURORS: SIM2_JURORS,
    SIM3_JURORS: SIM3_JURORS,
    seedCases: seedCases,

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
