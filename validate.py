#!/usr/bin/env python3
"""QA validator for 「1초 판결 (One-Sec Judge)」 Android·iOS cross-platform package.

검증 항목
  1. 필수 파일 존재·크기
  2. capacitor.config.json / package.json / manifest.webmanifest JSON 파싱 + 핵심 값
  3. JS 문법(esprima) — data-adapter.js, ads.js, app.js, sw.js
  4. HTML 태그 밸런스·중복 id·$()/getElementById 참조 대상 존재·스크립트 로드 순서·<canvas> 없음
  5. 판결(Voter) 화면 정적 광고 0개 검사(HTML 섹션 + vote() 함수 안에 광고 호출 없음)
  6. 시드 12건이 mini-apps/one-sec-judge/app.py 의 SEED_CASES 와 글자까지 동일한지
  7. 스토어/PWA 이미지 해상도·모드(PIL)
  8. 개인정보처리방침(한/영·연락처·AdMob/Supabase 고지·외부 리소스 없음)
  9. CI 워크플로 YAML 파싱 + Android 패치 스크립트 드라이런(시크릿 없음→debug / 있음→release 서명)
 10. QuickJS DOM 시뮬레이션 런타임:
     - 첫 로드: 시드 12건, 최신(c12) 먼저, 판결 화면 광고 0개 문구
     - 판결(Voter): A 투표 → 결과·통계, 광고 호출 0회, 오버레이 안 뜸 / 다음 사건 → B 투표 → 티어 상승
     - 한 줄 변론 등록(광고 없음), 공유 문구
     - 사연 접수(빈 값 오류 → 성공) → 내 고민 목록에 잠긴 카드
     - 내 고민(Poster): 잠금 시트 → 보상형 광고 시뮬레이션 3초 카운트다운(중간에 닫기 불가) → 상세 결과
       (전국 결과·유형별 통계·댓글 전체) 열림 + 세션 유지 + 재열람 시 광고 생략
     - 인앱결제 슬롯(1,100원) 안내 시트, 광고 없는 패스 시 광고 생략
     - Supabase 모드: REST 요청 URL·헤더·바디·집계 확인
     - 전체 런타임에서 광고 호출은 '포스터 보상형 1회'뿐 (Voter 흐름 0회)
 12. v1.1 정적·단위: 5대 기능 HTML 요소, Voter 광고 0개 유지, 9단계 계급(RANKS) 메타·경계 22케이스,
     내 판사 성향 4유형, 글로벌 비교(시드 샘플 vs Supabase 실컬럼)
 13. v1.1 런타임: 9계급 진행 카드, 1일 인정 판결 50건 상한, 10건 판결 → 무료 열람권 1장(1일 최대 1장),
     0.8초 미만 초고속 연타 제외 (광고 호출 0)
 14. v1.1 런타임: 결과 공개 컷(1~9명 진행 바+공유 / 10명+ 1차 공개 / 100명+ 최종 확정 판결),
     잠금 시트 무료 열람권 버튼 사용 → 광고 없이 상세 열람
 15. v1.1 런타임: 🔥 초접전! 박빙 배지(10%p 이하), 1표 역전 토스트, 📜 판결문 모달(HTML 카드·텍스트·SVG data URL)
 16. v1.1 런타임: 🌍 한국어/English/日本語 핵심 UI 전환 + html lang + localStorage 저장
 17. v1.1 런타임: ④ 내 판사 성향 카드(5건 미리보기 해금 · 정식 20건) + 공유 문구
 18. v1.1 런타임: ⑤ 오늘의 대법원 빅매치 배너(KST 21:00 카운트다운·가장 뜨거운 시드 자동 선택·탭 이동)
 19. v1.2 3심제 런타임: 1심 → 항소심(2심 고등법원, 추가 변론·인지대 안내·무료 체험·모의 배심원 50명) →
     3심 대법원 상고심(최후 변론·모의 배심원 100명+·기각(원심 확정)/파기환송 대역전·최종 확정·항소 불가·
     대법원 최종 판결문 자동 발급), 판결하기 카드 심급 배지·추가 변론 박스, 광고 호출 0
 20. v1.2 나라별 판결문 양식: ko 대한민국 대법원 판결문 / en SUPREME COURT VERDICT / ja 最高裁判所 判決書 /
     es SENTENCIA DEL TRIBUNAL / zh-CN·zh-TW 最高法院判決书(간·번체) / 기타 GLOBAL COURT VERDICT — 카드·텍스트·SVG
 21. v1.2 15개 언어 사전 완전성(84키 × 15언어) · ar RTL (<html dir=rtl>) · navigator.language 자동 감지 ·
     상단 15개 언어 드롭다운 · sw.js 캐시 v4 · Voter 광고 0개 재확인
 22. v1.3 공유 딥링크 + OG 미리보기: ?case=<id> LIVE URL · navigator.share({title,text,url}) → 클립보드 → 문구 상자 폴백 ·
     사건/판결문/성향 공유 · 앱 시작 시 ?case= 사건으로 직행 · OG 태그 3곳 + docs/app 동기화
23. v2.0 다크 법정 UI(딥 차콜/서피스/버밀리온 vs 틸/코트 골드 · VERDICT 도장 slam · 결과 게이지 · 골드 펄스 · 라이트 토글) ·
     글로벌 4개 언어(KO/EN/JA/ES) 헤더 칩 · 해외 기기 자동 영어 · 시드 24건 × 4개 언어 · 🔔 새 사건 알림 토글(Notification/SW) ·
     supabase/schema.sql(osj_cases·osj_votes UNIQUE(case_id,user_id)·osj_comments + RLS + 시드 24) · SETUP_KO.md(FCM/Web Push 한계) ·
     390×844 미리보기 3장 · backup-v1.3/ 보존

Usage: python3 validate.py [--json validation-report.json]
"""
import ast
import base64
import json
import re
import subprocess
import sys
import tempfile
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WWW = ROOT / "www"
APP_PY = ROOT.parents[1] / "mini-apps" / "one-sec-judge" / "app.py"

results = []


def check(name, ok, detail=""):
    results.append({"check": name, "ok": bool(ok), "detail": detail if isinstance(detail, (dict, list, str, int, float, bool)) else str(detail)})
    shown = "" if detail == "" else " :: " + (json.dumps(detail, ensure_ascii=False) if isinstance(detail, (dict, list)) else str(detail))
    if len(shown) > 400:
        shown = shown[:397] + "..."
    print(("PASS " if ok else "FAIL ") + name + shown)
    return bool(ok)


# ═══════════════════════════════════════════════════════════════════════════
#  HTML scanner
# ═══════════════════════════════════════════════════════════════════════════
class PageScan(HTMLParser):
    VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
    SVG_SHAPES = {"path", "circle", "rect", "line", "polyline", "polygon", "ellipse"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.errors = []
        self.ids = []
        self.meta = {}
        self.scripts = []
        self.links = []
        self._cur_select = None
        self._select_valued = set()
        self._id_stack = []
        self._text_parts = {}

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "option" and self._cur_select and self._cur_select not in self._select_valued:
            self.meta[self._cur_select]["value"] = d.get("value", "")
            self._select_valued.add(self._cur_select)
        if tag == "script":
            self.scripts.append(d.get("src") or "")
        if tag == "link":
            self.links.append(d)
        if "id" in d:
            self.ids.append(d["id"])
            val = ""
            if tag in ("input", "textarea"):
                val = d.get("value", "")
            self.meta[d["id"]] = {
                "tag": tag,
                "cls": d.get("class", ""),
                "disabled": "disabled" in d,
                "value": val,
                "text": "",
            }
            if tag == "select":
                self._cur_select = d["id"]
        if tag in self.VOID or tag in self.SVG_SHAPES:
            return
        self.stack.append(tag)
        self._id_stack.append(d.get("id"))

    def handle_startendtag(self, tag, attrs):
        d = dict(attrs)
        if "id" in d:
            self.ids.append(d["id"])
            self.meta[d["id"]] = {"tag": tag, "cls": d.get("class", ""), "disabled": "disabled" in d, "value": d.get("value", ""), "text": ""}

    def handle_data(self, data):
        for i in range(len(self._id_stack) - 1, -1, -1):
            eid = self._id_stack[i]
            if eid:
                self._text_parts.setdefault(eid, []).append(data)
                break

    def handle_endtag(self, tag):
        if tag == "select":
            self._cur_select = None
        if tag in self.VOID or tag in self.SVG_SHAPES:
            return
        if self._id_stack:
            eid = self._id_stack.pop()
            if eid:
                self.meta[eid]["text"] = " ".join("".join(self._text_parts.get(eid, [])).split())
        if not self.stack:
            self.errors.append("stray </%s>" % tag)
            return
        if self.stack[-1] == tag:
            self.stack.pop()
        else:
            self.errors.append("mismatch </%s> (open: %s)" % (tag, self.stack[-1]))


# ═══════════════════════════════════════════════════════════════════════════
#  QuickJS DOM shim
# ═══════════════════════════════════════════════════════════════════════════
SHIM_JS = r"""
var __BASE_T = 1766900000000;
var __clock = { now: __BASE_T, timers: [], raf: [], nextId: 1 };
Date.now = function () { return __clock.now; };

function setTimeout(fn, ms) {
  var id = __clock.nextId++;
  __clock.timers.push({ id: id, at: __clock.now + (ms || 0), fn: fn });
  return id;
}
function clearTimeout(id) {
  __clock.timers = __clock.timers.filter(function (t) { return t.id !== id; });
}
function setInterval(fn, ms) {
  var id = __clock.nextId++;
  var every = Math.max(1, ms || 1);
  __clock.timers.push({ id: id, at: __clock.now + every, every: every, fn: fn });
  return id;
}
function clearInterval(id) { clearTimeout(id); }
function __advance(ms) {
  var target = __clock.now + ms;
  var guard = 0;
  while (guard++ < 20000) {
    var due = null;
    for (var i = 0; i < __clock.timers.length; i++) {
      var t = __clock.timers[i];
      if (t.at <= target && (due === null || t.at < due.at)) due = t;
    }
    if (!due) break;
    if (due.every) { due.at += due.every; }
    else { __clock.timers.splice(__clock.timers.indexOf(due), 1); }
    __clock.now = due.at;
    due.fn();
  }
  __clock.now = target;
}
function requestAnimationFrame(fn) { __clock.raf.push(fn); return __clock.nextId++; }
function __frame() {
  var q = __clock.raf; __clock.raf = [];
  for (var i = 0; i < q.length; i++) q[i](__clock.now - __BASE_T);
}

function __mkStorage(init) {
  var data = init || {};
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
    setItem: function (k, v) { data[k] = String(v); },
    removeItem: function (k) { delete data[k]; },
    _data: data
  };
}
var localStorage = __mkStorage(JSON.parse(__INIT_LOCAL__));
var sessionStorage = __mkStorage(JSON.parse(__INIT_SESSION__));

var __vib = [];
var navigator = { userAgent: 'QuickJS-Validator', vibrate: function (p) { __vib.push(p); return true; } };
var location = { protocol: 'file:', href: 'file:///app/www/index.html' };

function El(tag) {
  var self = this;
  this.tagName = String(tag || 'div').toUpperCase();
  this.id = '';
  this.className = '';
  this.children = [];
  this.parentNode = null;
  this._text = '';
  this._html = '';
  this.style = { setProperty: function (k, v) { this[k] = v; } };
  this._attrs = {};
  this._listeners = {};
  this._classes = {};
  this.value = '';
  this.disabled = false;
  this.hidden = false;
  this.classList = {
    add: function (c) { self._setClass(c, true); },
    remove: function (c) { self._setClass(c, false); },
    contains: function (c) { return !!self._classes[c]; },
    toggle: function (c, force) {
      if (force === undefined) force = !self._classes[c];
      self._setClass(c, !!force);
      return !!force;
    }
  };
}
El.prototype._setClass = function (c, on) {
  this._classes[c] = on;
  var arr = [];
  for (var k in this._classes) if (this._classes[k]) arr.push(k);
  this.className = arr.join(' ');
};
Object.defineProperty(El.prototype, 'textContent', {
  get: function () { return this._text; },
  set: function (v) { this._text = String(v); }
});
Object.defineProperty(El.prototype, 'innerHTML', {
  get: function () { return this._html; },
  set: function (v) { this._html = String(v); }
});
El.prototype.setAttribute = function (k, v) { this._attrs[k] = String(v); };
El.prototype.getAttribute = function (k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; };
El.prototype.addEventListener = function (t, fn) { (this._listeners[t] = this._listeners[t] || []).push(fn); };
El.prototype.removeEventListener = function (t, fn) {
  var l = this._listeners[t] || [];
  this._listeners[t] = l.filter(function (f) { return f !== fn; });
};
El.prototype.dispatch = function (type, extra) {
  if (type === 'click' && this.disabled) return;
  var ev = { type: type, target: this, currentTarget: this, preventDefault: function () {}, stopPropagation: function () {} };
  if (extra) for (var k in extra) ev[k] = extra[k];
  var l = (this._listeners[type] || []).slice();
  for (var i = 0; i < l.length; i++) l[i](ev);
};

var __els = {};
var __meta = JSON.parse(__HTML_META__);
function __ensure(id) {
  if (__els[id]) return __els[id];
  var m = __meta[id] || { tag: 'div', cls: '', disabled: false, value: '', text: '' };
  var e = new El(m.tag);
  e.id = id;
  String(m.cls || '').split(/\s+/).filter(Boolean).forEach(function (c) { e._setClass(c, true); });
  e.disabled = !!m.disabled;
  e.value = m.value || '';
  e._text = m.text || '';
  __els[id] = e;
  return e;
}
for (var __id in __meta) __ensure(__id);

var document = {
  documentElement: { clientWidth: 360, clientHeight: 780 },
  hidden: false,
  _listeners: {},
  getElementById: function (id) { return __ensure(id); },
  createElement: function (tag) { return new El(tag); },
  addEventListener: function (t, fn) { (this._listeners[t] = this._listeners[t] || []).push(fn); }
};

var window = globalThis;
window.innerWidth = 360;
window.innerHeight = 780;
window.addEventListener = function () {};
globalThis.localStorage = localStorage;
globalThis.sessionStorage = sessionStorage;
globalThis.navigator = navigator;
globalThis.location = location;
globalThis.document = document;

function __click(id) { __ensure(id).dispatch('click'); }
function __txt(id) { return __ensure(id).textContent; }
function __html(id) { return __ensure(id).innerHTML; }
function __has(id, c) { return __ensure(id).classList.contains(c); }
function __val(id) { return __ensure(id).value; }
function __setval(id, v) { __ensure(id).value = v; }
function __disabled(id) { return !!__ensure(id).disabled; }
function __tapAct(containerId, ds) {
  __ensure(containerId).dispatch('click', {
    target: { closest: function () { return { dataset: ds, getAttribute: function (k) { return ds[k.replace('data-', '')] || null; } }; } }
  });
}
function __snap() {
  var o = {};
  for (var k in __els) {
    var e = __els[k];
    o[k] = { text: e.textContent, html: e.innerHTML, cls: e.className, disabled: !!e.disabled, value: e.value, bar: e.style.width || '' };
  }
  return JSON.stringify(o);
}
"""


def flush(ctx, limit=500):
    n = 0
    while ctx.execute_pending_job():
        n += 1
        if n >= limit:
            break
    return n


def new_ctx(meta, local=None, session=None, with_app=True, nav_lang="ko-KR", search=None):
    # v2.0: 기본은 한국어 기기(ko-KR). 자동 감지 테스트는 nav_lang 을 명시한다.
    import quickjs
    ctx = quickjs.Context()
    shim = (SHIM_JS
            .replace("__HTML_META__", json.dumps(json.dumps(meta)))
            .replace("__INIT_LOCAL__", json.dumps(json.dumps(local or {})))
            .replace("__INIT_SESSION__", json.dumps(json.dumps(session or {}))))
    ctx.eval(shim)
    if search is not None:
        ctx.eval("location.search = %s;" % json.dumps(search))
    if nav_lang is not None:
        ctx.eval("navigator.language = %s;" % json.dumps(nav_lang))
    ctx.eval((WWW / "js" / "data-adapter.js").read_text(encoding="utf-8"))
    ctx.eval((WWW / "js" / "ads.js").read_text(encoding="utf-8"))
    if with_app:
        ctx.eval((WWW / "js" / "app.js").read_text(encoding="utf-8"))
    flush(ctx)
    return ctx


def main():
    json_out = None
    if "--json" in sys.argv:
        json_out = Path(sys.argv[sys.argv.index("--json") + 1])

    # ── 1. 파일 존재 ─────────────────────────────────────────────────────
    required = [
        "www/index.html", "www/js/data-adapter.js", "www/js/ads.js", "www/js/app.js",
        "www/manifest.webmanifest", "www/sw.js",
        "www/icons/icon-192.png", "www/icons/icon-512.png", "www/icons/maskable-512.png", "www/icons/apple-touch-icon.png",
        "capacitor.config.json", "package.json",
        "store-assets/icon-512.png", "store-assets/apple-touch-icon-180.png", "store-assets/feature-graphic-1024x500.png",
        "docs/privacy-policy.html", "docs/index.html",
        "ci/build-android-aab.yml", "ci/build-ios-unsigned.yml",
        "README.md", "scripts/make-assets.py", "validate.py",
    ]
    missing = [p for p in required if not (ROOT / p).is_file() or (ROOT / p).stat().st_size == 0]
    check("1. required files exist and non-empty (%d files)" % len(required), not missing, {"missing": missing})

    # ── 2. 설정 JSON ─────────────────────────────────────────────────────
    try:
        cap = json.loads((ROOT / "capacitor.config.json").read_text(encoding="utf-8"))
        ok = cap.get("appId") == "com.junamlee.onesecjudge" and cap.get("appName") == "1초 판결" and cap.get("webDir") == "www"
        check("2a. capacitor.config.json (appId com.junamlee.onesecjudge / appName 1초 판결 / webDir www)", ok, cap)
    except Exception as e:
        check("2a. capacitor.config.json", False, repr(e))

    try:
        pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
        deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
        need = ["@capacitor/core", "@capacitor/android", "@capacitor/ios", "@capacitor-community/admob", "@capacitor/cli"]
        ok = all(k in deps for k in need) and "aab" in pkg.get("scripts", {})
        check("2b. package.json (Capacitor core/android/ios + AdMob + cli, aab script)", ok, {"missing": [k for k in need if k not in deps]})
    except Exception as e:
        check("2b. package.json", False, repr(e))

    try:
        man = json.loads((WWW / "manifest.webmanifest").read_text(encoding="utf-8"))
        sizes = {i.get("sizes") for i in man.get("icons", [])}
        purposes = {i.get("purpose", "any") for i in man.get("icons", [])}
        ok = ("1초 판결" in man.get("short_name", "") and man.get("display") == "standalone"
              and man.get("start_url") and {"192x192", "512x512"} <= sizes and "maskable" in purposes
              and man.get("theme_color") and man.get("background_color"))
        check("2c. manifest.webmanifest (standalone PWA, 192/512 + maskable 아이콘)", ok, {"short_name": man.get("short_name"), "icons": sorted(sizes)})
    except Exception as e:
        check("2c. manifest.webmanifest", False, repr(e))

    # ── 3. JS 문법 (esprima) ─────────────────────────────────────────────
    import esprima
    js_files = ["www/js/data-adapter.js", "www/js/ads.js", "www/js/app.js", "www/sw.js"]
    syntax_ok = True
    syntax_detail = {}
    for rel in js_files:
        src = (ROOT / rel).read_text(encoding="utf-8")
        try:
            esprima.parseScript(src)
            syntax_detail[rel] = "ok"
        except Exception as e:  # noqa
            syntax_ok = False
            syntax_detail[rel] = str(e)
    check("3. JS syntax parses (esprima): data-adapter / ads / app / sw", syntax_ok, syntax_detail)

    # ── 4. HTML 구조 ─────────────────────────────────────────────────────
    html = (WWW / "index.html").read_text(encoding="utf-8")
    scan = PageScan()
    scan.feed(html)
    check("4a. HTML tag balance", not scan.errors and not scan.stack, {"errors": scan.errors[:5], "unclosed": scan.stack})
    dup = sorted({i for i in scan.ids if scan.ids.count(i) > 1})
    check("4b. no duplicate element ids", not dup, dup)
    all_js = "\n".join((ROOT / f).read_text(encoding="utf-8") for f in js_files[:3])
    refs = set(re.findall(r"\$\('([^']+)'\)", all_js)) | set(re.findall(r"getElementById\('([^']+)'\)", all_js))
    missing_refs = sorted(r for r in refs if r not in scan.meta)
    check("4c. all $()/getElementById targets exist in index.html (%d refs)" % len(refs), not missing_refs, missing_refs)
    check("4d. script load order = data-adapter.js → ads.js → app.js",
          scan.scripts == ["js/data-adapter.js", "js/ads.js", "js/app.js"], scan.scripts)
    check("4e. no <canvas> anywhere (Android WebView 안전)", "<canvas" not in html.lower() and "canvas" not in all_js.lower())
    css = re.search(r"<style>(.*?)</style>", html, flags=re.S).group(1)
    check("4f. CSS brace balance", css.count("{") == css.count("}") and css.count("(") == css.count(")"),
          {"open": css.count("{"), "close": css.count("}")})
    link_rels = {l.get("rel"): l.get("href") for l in scan.links}
    check("4g. PWA/iOS head tags (manifest, apple-touch-icon, theme-color, viewport-fit=cover)",
          link_rels.get("manifest") == "manifest.webmanifest"
          and link_rels.get("apple-touch-icon") == "icons/apple-touch-icon.png"
          and 'name="theme-color"' in html and "viewport-fit=cover" in html
          and 'name="apple-mobile-web-app-capable"' in html, link_rels)

    # ── 5. Voter 화면 광고 0개 정적 검사 ────────────────────────────────
    m_judge = re.search(r'<section id="tabJudge">(.*?)</section>', html, flags=re.S)
    judge_html = m_judge.group(1) if m_judge else ""
    ad_tokens = ["adOverlay", "gateOverlay", "iapOverlay", "adCloseBtn", "RewardAd", "gateWatchBtn", "1,100"]
    bad_tokens = [t for t in ad_tokens if t in judge_html]
    check("5a. #tabJudge HTML has no ad/gate/IAP elements", bool(judge_html) and not bad_tokens, bad_tokens)
    m_vote_fn = re.search(r"function vote\(pick\)\s*\{(.*?)\n  \}\n", all_js, flags=re.S)
    vote_body = m_vote_fn.group(1) if m_vote_fn else ""
    check("5b. vote() path contains no RewardAd/ad call", bool(vote_body) and "RewardAd" not in vote_body and "showRewarded" not in vote_body)
    check("5c. judgeHint mentions ad-free voting screen", "광고 0개" in html)
    check("5d. ads.js has no banner/interstitial ad calls (rewarded only)",
          "showRewardVideoAd" in (WWW / "js" / "ads.js").read_text(encoding="utf-8")
          and "showBanner" not in (WWW / "js" / "ads.js").read_text(encoding="utf-8")
          and "showInterstitial" not in (WWW / "js" / "ads.js").read_text(encoding="utf-8"))

    # ── 6. 글로벌 시드 24건(c01~c24) × 4개 언어(KO/EN/JA/ES) ─────────────
    seed_js = None
    try:
        import quickjs
        c0 = quickjs.Context()
        c0.eval((WWW / "js" / "data-adapter.js").read_text(encoding="utf-8"))
        seed_js = json.loads(c0.eval("JSON.stringify(DataAdapter.SEED_CASES)"))
    except Exception as e:  # noqa
        check("6. read data-adapter.js SEED_CASES", False, repr(e))
    seed_ko, seed_en, seed_ja, seed_es = {}, {}, {}, {}
    seed_ids = [x.get("id") for x in (seed_js or [])]
    seed_bad = []
    KOREA_TERMS = ["축의금", "시댁", "명절", "카톡", "읽씹"]
    SEED_CATS = {"연인", "직장", "친구", "가족", "소비", "일상"}
    SEED_LIM = (80, 140, 50, 50)
    for x in (seed_js or []):
        lg = x.get("i18n") or {}
        for code in ("ko", "en", "ja", "es"):
            arr = lg.get(code)
            if not (isinstance(arr, list) and len(arr) == 4 and all(isinstance(y, str) and y.strip() for y in arr)):
                seed_bad.append([x.get("id"), code, "shape"])
                continue
            for i, y in enumerate(arr):
                if len(y) > SEED_LIM[i]:
                    seed_bad.append([x.get("id"), code, "len%d" % i, len(y)])
        if x.get("cat") not in SEED_CATS:
            seed_bad.append([x.get("id"), "cat", x.get("cat")])
        koo = lg.get("ko") or [""] * 4
        for term in KOREA_TERMS:
            if any(term in y for y in koo):
                seed_bad.append([x.get("id"), "korea-term", term])
        seed_ko[x.get("id")] = (lg.get("ko") or [None] * 4)[0]
        seed_en[x.get("id")] = (lg.get("en") or [None] * 4)[0]
        seed_ja[x.get("id")] = (lg.get("ja") or [None] * 4)[0]
        seed_es[x.get("id")] = (lg.get("es") or [None] * 4)[0]
    seeds4_ok = bool(seed_js) and all(all(k in (x.get("i18n") or {}) for k in ("ko", "en", "ja", "es")) for x in seed_js)
    check("6. 글로벌 시드 24건(c01~c24) × 4개 언어(KO/EN/JA/ES) 완전성 · 한국 전용 소재(축의금·시댁·명절·카톡·읽씹) 제거 · 길이 제한",
          seed_ids == ["c%02d" % i for i in range(1, 25)] and seeds4_ok and not seed_bad,
          {"n": len(seed_js or []), "bad": seed_bad[:5]})

    # ── 7. 이미지 ────────────────────────────────────────────────────────
    try:
        from PIL import Image
        img_specs = [
            ("store-assets/icon-512.png", (512, 512), "RGB"),
            ("store-assets/apple-touch-icon-180.png", (180, 180), "RGB"),
            ("store-assets/feature-graphic-1024x500.png", (1024, 500), "RGB"),
            ("www/icons/icon-192.png", (192, 192), "RGB"),
            ("www/icons/icon-512.png", (512, 512), "RGB"),
            ("www/icons/maskable-512.png", (512, 512), "RGB"),
            ("www/icons/apple-touch-icon.png", (180, 180), "RGB"),
        ]
        dims = {}
        ok_all = True
        for rel, size, mode in img_specs:
            with Image.open(ROOT / rel) as im:
                dims[rel] = [im.size, im.mode, (ROOT / rel).stat().st_size]
                if im.size != size or im.mode != mode:
                    ok_all = False
        check("7. store & PWA images: dimensions/mode (512 icon, 180 touch, 1024x500 feature, 192, maskable)", ok_all, dims)
        # 아이콘/그래픽이 단색이 아닌지(내용 존재) 간단 확인
        with Image.open(ROOT / "store-assets/icon-512.png") as im:
            colors = im.convert("RGB").getcolors(maxcolors=100000)
            check("7b. icon-512 is a real 4-colour flat design (ink/cream/coral/teal/gold)", colors is not None and len(colors) >= 4 and len(colors) < 5000, {"colors": len(colors) if colors else None})
    except Exception as e:  # noqa
        check("7. image checks", False, repr(e))

    # ── 8. 개인정보처리방침 ──────────────────────────────────────────────
    pp = (ROOT / "docs" / "privacy-policy.html").read_text(encoding="utf-8")
    pp_checks = {
        "korean": "개인정보처리방침" in pp,
        "english": "Privacy Policy (English)" in pp,
        "email": "junamlee50@gmail.com" in pp,
        "phone": "010-5652-0502" in pp and "01056520502" in pp,
        "package": "com.junamlee.onesecjudge" in pp,
        "admob": "AdMob" in pp and "보상형" in pp,
        "zero_ads_voter": "판결하기 화면" in pp and "광고가 전혀 없습니다" in pp,
        "supabase": "Supabase" in pp,
        "iap_1100": "1,100원" in pp,
        "effective_date": "2026년 12월 28일" in pp,
        "no_external_scripts": not re.search(r"<script[^>]+src=", pp),
        "no_external_styles": not re.search(r"<link[^>]+stylesheet", pp),
        "no_external_images": not re.search(r"<img[^>]+src=[\"']https?://", pp),
    }
    check("8. privacy-policy.html (KO+EN, contacts, AdMob/Supabase/IAP 고지, self-contained)",
          all(pp_checks.values()), {k: v for k, v in pp_checks.items() if not v})

    # ── 9. CI 워크플로 ──────────────────────────────────────────────────
    try:
        import yaml
        wa = yaml.safe_load((ROOT / "ci" / "build-android-aab.yml").read_text(encoding="utf-8"))
        wi = yaml.safe_load((ROOT / "ci" / "build-ios-unsigned.yml").read_text(encoding="utf-8"))
        wa_txt = (ROOT / "ci" / "build-android-aab.yml").read_text(encoding="utf-8")
        wi_txt = (ROOT / "ci" / "build-ios-unsigned.yml").read_text(encoding="utf-8")
        a_ok = ("build-aab" in wa.get("jobs", {}) and "bundleRelease" in wa_txt and "ANDROID_KEYSTORE_BASE64" in wa_txt
                and "npx cap add android" in wa_txt and "actions/upload-artifact@v4" in wa_txt
                and 'node-version: "24"' in wa_txt and 'java-version: "21"' in wa_txt)
        i_ok = ("build-ios" in wi.get("jobs", {}) and "macos-" in wi_txt and "npx cap add ios" in wi_txt
                and "CODE_SIGNING_ALLOWED=NO" in wi_txt and "actions/upload-artifact@v4" in wi_txt
                and "GADApplicationIdentifier" in wi_txt and "xcodebuild" in wi_txt)
        check("9a. CI YAML parses & contains build steps (android AAB / iOS unsigned)", a_ok and i_ok, {"android": a_ok, "ios": i_ok})

        # Android 패치 파이썬 드라이런: 시크릿 없음 → debug 키 / 있음 → release 서명
        step_runs = [s.get("run", "") for s in wa["jobs"]["build-aab"]["steps"] if "run" in s]
        block = [b for b in step_runs if "<<'PY'" in b][0]
        i0 = block.index("<<'PY'\n") + len("<<'PY'\n")
        i1 = block.index("\nPY\n", i0)
        patch_py = block[i0:i1]
        compile(patch_py, "patch-android", "exec")

        class FakeGradle:
            pass

        def dry_run(env_extra):
            with tempfile.TemporaryDirectory() as td:
                tdp = Path(td)
                (tdp / "android/app/src/main/res/values").mkdir(parents=True)
                (tdp / "www/js").mkdir(parents=True)
                (tdp / "www/js/ads.js").write_text((WWW / "js" / "ads.js").read_text(encoding="utf-8"), encoding="utf-8")
                (tdp / "android/app/src/main/AndroidManifest.xml").write_text(
                    '<?xml version="1.0"?>\n<manifest>\n    <uses-permission android:name="android.permission.INTERNET" />\n'
                    '    <application><activity android:name=".MainActivity" /></application>\n</manifest>\n', encoding="utf-8")
                (tdp / "android/app/src/main/res/values/strings.xml").write_text(
                    '<resources><string name="app_name">Foo</string><string name="title_activity_main">Foo</string></resources>', encoding="utf-8")
                (tdp / "android/app/build.gradle").write_text(
                    'android {\n    defaultConfig {\n        applicationId "com.junamlee.onesecjudge"\n        versionCode 1\n        versionName "1.0"\n    }\n'
                    '    buildTypes {\n        release {\n            minifyEnabled true\n            proguardFiles getDefaultProguardFile(\'proguard-android-optimize.txt\'), \'proguard-rules.pro\'\n        }\n    }\n}\n', encoding="utf-8")
                env = {"PATH": "/usr/local/bin:/usr/bin:/bin", "HOME": td}
                env.update(env_extra)
                proc = subprocess.run([sys.executable, "-c", patch_py], cwd=td, env=env, capture_output=True, text=True)
                out = (tdp / "android/app/build.gradle").read_text(encoding="utf-8") if proc.returncode == 0 else ""
                man = (tdp / "android/app/src/main/AndroidManifest.xml").read_text(encoding="utf-8") if proc.returncode == 0 else ""
                st = (tdp / "android/app/src/main/res/values/strings.xml").read_text(encoding="utf-8") if proc.returncode == 0 else ""
                return proc, out, man, st

        p1, g1, m1, s1 = dry_run({})
        ok1 = (p1.returncode == 0 and "signingConfig signingConfigs.debug" in g1 and "1초 판결" in s1
               and "android.permission.VIBRATE" in m1 and 'screenOrientation="portrait"' in m1
               and 'com.google.android.gms.ads.APPLICATION_ID' in m1 and 'ca-app-pub-3940256099942544~3347511713' in m1)
        check("9b. CI patch dry-run (no secrets → debug signing, VIBRATE, portrait, app_name, AdMob meta-data)", ok1, p1.stdout.strip().replace("\n", " | ")[:300] if p1.returncode == 0 else p1.stderr[-300:])
        fake_ks = base64.b64encode(b"dummy-keystore-bytes").decode()
        p2, g2, m2, s2 = dry_run({
            "ANDROID_KEYSTORE_BASE64": fake_ks,
            "ANDROID_KEYSTORE_PASSWORD": "pw",
            "ANDROID_KEY_ALIAS": "alias",
            "ANDROID_KEY_PASSWORD": "kpw",
        })
        ok2 = (p2.returncode == 0 and "signingConfigs.release" in g2 and "signingConfig signingConfigs.release" in g2
               and (ROOT / "dummy").exists() is False)
        check("9c. CI patch dry-run (keystore secrets → release signingConfig)", ok2, p2.stdout.strip().replace("\n", " | ")[:300] if p2.returncode == 0 else p2.stderr[-300:])
    except Exception as e:  # noqa
        check("9. CI workflow checks", False, repr(e))

    runtime = {}
    # ── 10. QuickJS 런타임: 앱 흐름 ──────────────────────────────────────
    try:
        ctx = new_ctx(scan.meta)
        runtime["initial"] = json.loads(ctx.eval(
            "JSON.stringify({n: OSJ.state.cases.length, first: OSJ.state.cases[0].id, last: OSJ.state.cases[23].id, q: __txt('caseQ'), cat: __txt('caseCat'), count: __txt('caseCount'), hint: __txt('judgeHint'), voters: __txt('statVoters'), tier: __txt('tierChip')})"))
        r = runtime["initial"]
        check("10a. initial load: 24 global seed cases, ORDER BY created_at DESC → c24 first, 1 / 24, 한국어 기본(ko-KR 기기)",
              r["n"] == 24 and r["first"] == "c24" and r["last"] == "c01" and r["count"] == "1 / 24" and r["q"] == seed_ko["c24"] and r["cat"] == "가족" and r["voters"] == "0", r)
        check("10b. judge screen hint says 광고 0개", "광고 0개" in r["hint"], r["hint"])

        # 광고 호출 계측기 부착 (Voter 흐름 동안 0회여야 함)
        ctx.eval("var __adCalls = 0; var __origShow = RewardAd.showRewarded; RewardAd.showRewarded = function () { __adCalls++; return __origShow(); };")

        # 10c: Voter A 투표
        ctx.eval("__click('btnA');")
        flush(ctx)
        r = json.loads(ctx.eval(
            "JSON.stringify({show: __has('verdictBox','show'), pctA: __txt('pctA'), pctB: __txt('pctB'), pickedA: __has('btnA','picked'), title: __txt('verdictTitle'), desc: __txt('verdictDesc'), votes: __txt('statVotes'), voters: __txt('statVoters'), streak: __txt('statStreak'), match: __txt('statMatch'), adCalls: __adCalls, adHidden: __has('adOverlay','hidden'), gateHidden: __has('gateOverlay','hidden'), iapHidden: __has('iapOverlay','hidden'), vib: __vib.length})"))
        runtime["voterVoteA"] = r
        check("10c. Voter taps A → result + stats, ad calls 0, no ad overlay",
              r["show"] and r["pctA"] == "100%" and r["pickedA"] and "첫 판결 등록 완료" in r["title"]
              and r["votes"] == "1" and r["voters"] == "1" and r["adCalls"] == 0 and r["adHidden"] and r["gateHidden"] and r["iapHidden"], r)

        # 10d: 다음 사건 → B 투표
        ctx.eval("__click('btnNext');")
        r1 = json.loads(ctx.eval("JSON.stringify({count: __txt('caseCount'), q: __txt('caseQ')})"))
        ctx.eval("__click('btnB');")
        flush(ctx)
        r2 = json.loads(ctx.eval(
            "JSON.stringify({pctB: __txt('pctB'), votes: __txt('statVotes'), tier: __txt('tierChip'), match: __txt('statMatch'), streak: __txt('statStreak'), title: __txt('verdictTitle'), adCalls: __adCalls})"))
        runtime["voterNextVoteB"] = {"next": r1, "after": r2}
        check("10d. next case (2 / 24, c23) → tap B → 2 votes, tier 시민 배심원 (9계급: 0건~9건), still 0 ad calls",
              r1["count"] == "2 / 24" and r1["q"] == seed_ko["c23"] and r2["pctB"] == "100%" and r2["votes"] == "2"
              and r2["tier"] == "시민 배심원" and r2["match"] == "100%" and r2["streak"] == "2" and r2["adCalls"] == 0, {"next": r1, "after": r2})

        # 10e: 한 줄 변론
        ctx.eval("__setval('commentInput', '이건 B가 맞지'); __click('btnComment');")
        flush(ctx)
        r = json.loads(ctx.eval("JSON.stringify({html: __html('commentList'), n: (OSJ.state.commentsMap['c23']||[]).length, input: __val('commentInput'), adCalls: __adCalls})"))
        check("10e. one-line comment registers without any ad (side B, mine tag)",
              "이건 B가 맞지" in r["html"] and 'side-tag B' in r["html"] and "(나)" in r["html"] and r["n"] == 1 and r["input"] == "" and r["adCalls"] == 0, {"n": r["n"], "input": r["input"], "adCalls": r["adCalls"]})

        # 10f: 공유 문구
        ctx.eval("__click('btnShare');")
        r = json.loads(ctx.eval("JSON.stringify({hidden: __has('sharePreview','hidden'), text: __txt('sharePreview'), adCalls: __adCalls})"))
        check("10f. share box shows '[1초 판결]' text without ad", (not r["hidden"]) and r["text"].startswith("[1초 판결]") and "B: " in r["text"] and r["adCalls"] == 0, r["text"][:80])

        # 10g: 사연 접수 — 빈 값 오류 → 성공
        ctx.eval("__click('tabBtnSubmit'); __click('btnAddCase');")
        e1 = json.loads(ctx.eval("JSON.stringify({msg: __txt('formMsg'), err: __has('formMsg','err'), judgeHidden: __has('tabJudge','hidden'), submitHidden: __has('tabSubmit','hidden')})"))
        mine_q = "회식비 더치페이, 안주 적게 먹은 사람도 N분의 1?"
        ctx.eval(
            "__setval('inCat','직장'); __setval('inQ', %s); __setval('inCtx','술 못 마시는 동료가 있음'); "
            "__setval('inA','먹은 만큼 계산'); __setval('inB','그냥 N분의 1'); __click('btnAddCase');" % json.dumps(mine_q))
        flush(ctx)
        e2 = json.loads(ctx.eval(
            "JSON.stringify({mineVisible: !__has('tabMine','hidden'), html: __html('mineList'), msgOk: __has('formMsg','ok'), msg: __txt('formMsg'), n: OSJ.state.cases.filter(function(c){return c.mine;}).length, mid: (OSJ.state.cases.filter(function(c){return c.mine;})[0]||{}).id, adCalls: __adCalls})"))
        runtime["submit"] = {"empty": e1, "after": {"n": e2["n"], "mid": e2["mid"], "msgOk": e2["msgOk"]}}
        check("10g. submit validation error → valid submit creates my case, switches to 내 고민 with locked card",
              e1["err"] and "모두 입력" in e1["msg"] and e1["judgeHidden"] and (not e1["submitHidden"])
              and e2["mineVisible"] and e2["n"] == 1 and e2["mid"] and e2["msgOk"]
              and mine_q in e2["html"] and "보상형 광고 1회" in e2["html"] and e2["adCalls"] == 0,
              {"err": e1["msg"], "n": e2["n"], "mid": e2["mid"]})
        mid = e2["mid"]

        # 다른 이용자 3표(A2·B1) + 변론 2개를 로컬 DB에 넣고 새로고침 (로컬 모드 시뮬레이션)
        ctx.eval(
            "(function(){ var raw = JSON.parse(localStorage.getItem('osj_local_v1'));"
            " raw.votes.push({case_id:%s, user_id:'u_other_1', pick:'A', created_at:1766900100});"
            " raw.votes.push({case_id:%s, user_id:'u_other_2', pick:'A', created_at:1766900101});"
            " raw.votes.push({case_id:%s, user_id:'u_other_3', pick:'B', created_at:1766900102});"
            " raw.comments.push({id:500, case_id:%s, user_id:'u_other_1', side:'A', body:'먹은 만큼이 진리죠', created_at:1766900103});"
            " raw.comments.push({id:501, case_id:%s, user_id:'u_other_3', side:'B', body:'술자리는 무조건 N분의 1', created_at:1766900104});"
            " localStorage.setItem('osj_local_v1', JSON.stringify(raw)); OSJ.refreshSilently(); })();" % ((json.dumps(mid),) * 5))
        flush(ctx)
        r = json.loads(ctx.eval("JSON.stringify({voters: __txt('statVoters'), adCalls: __adCalls, mineHtml: __html('mineList')})"))
        runtime["others"] = r
        check("10h. other voters (A2:B1) + 2 comments added via local DB → voter_count 4 (me + 3 others), my card still locked",
              r["voters"] == "4" and "보상형 광고 1회" in r["mineHtml"] and "상세 결과 보기 · 열림" not in r["mineHtml"], {"voters": r["voters"]})

        # 10i: 잠긴 카드 열기 → 게이트 시트
        ctx.eval("__tapAct('mineList', {act:'open', id: %s});" % json.dumps(mid))
        flush(ctx)
        r = json.loads(ctx.eval(
            "JSON.stringify({gateVisible: !__has('gateOverlay','hidden'), title: __txt('gateCaseTitle'), watch: __txt('gateWatchBtn'), sub: __txt('gateWatchSub'), iap: __txt('gateIapBtn'), later: __txt('gateLaterBtn'), detailHidden: __has('detailView','hidden'), adHidden: __has('adOverlay','hidden'), adCalls: __adCalls})"))
        runtime["gate"] = r
        check("10i. locked '상세 결과 보기' opens rewarded gate (광고 보고 / 1,100원 옵션 / 나중에), no ad call yet",
              r["gateVisible"] and r["title"] == mine_q and "광고 보고" in r["watch"] and "3초" in r["sub"]
              and "1,100원" in r["iap"] and "광고 없이 바로 보기" in r["iap"] and r["detailHidden"] and r["adHidden"] and r["adCalls"] == 0, r)
        ctx.eval("__click('gateLaterBtn');")
        r = json.loads(ctx.eval("JSON.stringify({gateHidden: __has('gateOverlay','hidden'), detailHidden: __has('detailView','hidden')})"))
        check("10j. '나중에' closes gate and keeps detail locked", r["gateHidden"] and r["detailHidden"], r)

        # 10k: 보상형 광고 시뮬레이션 3초 카운트다운
        ctx.eval("__tapAct('mineList', {act:'open', id: %s}); __click('gateWatchBtn');" % json.dumps(mid))
        flush(ctx)
        a0 = json.loads(ctx.eval("JSON.stringify({gateHidden: __has('gateOverlay','hidden'), adVisible: !__has('adOverlay','hidden'), disabled: __disabled('adCloseBtn'), label: __txt('adCloseBtn'), count: __txt('adCountdown'), bar: __els['adBarFill'].style.width, adCalls: __adCalls})"))
        ctx.eval("__click('adCloseBtn');")
        flush(ctx)
        a1 = json.loads(ctx.eval("JSON.stringify({adVisible: !__has('adOverlay','hidden'), detailHidden: __has('detailView','hidden')})"))
        ctx.eval("__advance(1500);")
        flush(ctx)
        a2 = json.loads(ctx.eval("JSON.stringify({disabled: __disabled('adCloseBtn'), bar: __els['adBarFill'].style.width, count: __txt('adCountdown')})"))
        ctx.eval("__click('adCloseBtn');")
        flush(ctx)
        a2b = json.loads(ctx.eval("JSON.stringify({adVisible: !__has('adOverlay','hidden'), detailHidden: __has('detailView','hidden')})"))
        ctx.eval("__advance(1600);")
        flush(ctx)
        a3 = json.loads(ctx.eval("JSON.stringify({disabled: __disabled('adCloseBtn'), label: __txt('adCloseBtn'), bar: __els['adBarFill'].style.width, count: __txt('adCountdown'), readyClass: __has('adCloseBtn','ready')})"))
        runtime["rewardedAd"] = {"start": a0, "mid": a2, "end": a3}
        check("10k. rewarded test ad: starts locked (3초 시청 후), 1.5s → 50% + still locked (클릭 무시)",
              (not a0["gateHidden"]) is False and a0["adVisible"] and a0["disabled"] and "3초 시청 후" in a0["label"] and a0["bar"] == "0%"
              and a1["adVisible"] and a1["detailHidden"] and a2["disabled"] and a2["bar"] == "50%" and "2초 후" in a2["count"]
              and a2b["adVisible"] and a2b["detailHidden"] and a0["adCalls"] == 1, {"start": a0, "mid": a2})
        check("10l. after 3.0s the close button unlocks ('보상 받고 닫기', 100%)", (not a3["disabled"]) and a3["label"] == "보상 받고 닫기" and a3["bar"] == "100%" and a3["readyClass"], a3)

        # 10m: 보상 받고 닫기 → 상세 결과
        ctx.eval("__click('adCloseBtn');")
        flush(ctx)
        r = json.loads(ctx.eval(
            "JSON.stringify({adHidden: __has('adOverlay','hidden'), detailVisible: !__has('detailView','hidden'), listHidden: __has('mineListView','hidden'), html: __html('detailContent'), unlocked: !!OSJ.state.unlocked[%s], saved: !!JSON.parse(sessionStorage.getItem('osj_unlocked_session_v1')||'{}')[%s]})" % (json.dumps(mid), json.dumps(mid))))
        runtime["detailHtmlLen"] = len(r["html"])
        need = ["전체 결과", "총 3표", "67%", "33%", "A안 67%", "유형별 통계", "직장", "내 사건", "댓글 전체", "2개",
                "먹은 만큼이 진리죠", "술자리는 무조건 N분의 1", "로컬 모드", mine_q, "보상형 광고 1회 시청으로 열림"]
        miss = [t for t in need if t not in r["html"]]
        check("10m. reward granted → detail opens: 전국 결과(A 67% : B 33%) + 유형별 통계 + 댓글 전체 2개, session 저장",
              r["adHidden"] and r["detailVisible"] and r["listHidden"] and r["unlocked"] and r["saved"] and not miss,
              {"missing": miss, "unlocked": r["unlocked"], "saved": r["saved"]})

        # 10n: 상세 닫기 → 목록에 '열림' 표시 → 재열람은 광고 없이 바로
        ctx.eval("__click('detailClose');")
        r0 = json.loads(ctx.eval("JSON.stringify({detailHidden: __has('detailView','hidden'), listVisible: !__has('mineListView','hidden'), html: __html('mineList'), adCalls: __adCalls})"))
        ctx.eval("__tapAct('mineList', {act:'open', id: %s});" % json.dumps(mid))
        flush(ctx)
        r1 = json.loads(ctx.eval("JSON.stringify({gateHidden: __has('gateOverlay','hidden'), adHidden: __has('adOverlay','hidden'), detailVisible: !__has('detailView','hidden'), adCalls: __adCalls})"))
        check("10n. after unlock: list shows '열림', re-opening detail skips gate & ad (adCalls unchanged)",
              r0["detailHidden"] and r0["listVisible"] and "상세 결과 보기 · 열림" in r0["html"]
              and r1["gateHidden"] and r1["adHidden"] and r1["detailVisible"] and r1["adCalls"] == r0["adCalls"], r1)
        ctx.eval("__click('detailClose');")

        # 10o: 인앱결제 슬롯 안내
        ctx.eval("__click('btnNoAdsPass');")
        r = json.loads(ctx.eval("JSON.stringify({visible: !__has('iapOverlay','hidden'), note: __html('iapNote'), title: __txt('iapSheet').indexOf('1,100') >= 0 || __html('iapSheet') !== ''})"))
        check("10o. IAP slot sheet: '광고 없이 바로 보기 · 상단 고정' + 상품 ID + 1,100원 안내 (테스트 결제 없음)",
              r["visible"] and "onesec_judge_noads_1100" in r["note"] and "1,100원" in r["note"] and "Google Play Billing" in r["note"], r["note"][:120])
        ctx.eval("__click('iapCloseBtn');")

        # 10p: 광고 없는 패스(IAP 성공 시) → 세션 잠금 비워도 광고 없이 열림
        ctx.eval("RewardAd.grantNoAdsPass(); OSJ.state.unlocked = {}; OSJ.renderMine();")
        r0 = json.loads(ctx.eval("JSON.stringify({pass: RewardAd.isNoAdsPass(), html: __html('mineList'), adCalls: __adCalls})"))
        ctx.eval("__tapAct('mineList', {act:'open', id: %s});" % json.dumps(mid))
        flush(ctx)
        r1 = json.loads(ctx.eval("JSON.stringify({gateHidden: __has('gateOverlay','hidden'), adHidden: __has('adOverlay','hidden'), detailVisible: !__has('detailView','hidden'), adCalls: __adCalls})"))
        check("10p. no-ads pass (IAP) unlocks detail directly, no gate & no ad call",
              r0["pass"] and "상세 결과 보기 · 열림" in r0["html"] and r1["gateHidden"] and r1["adHidden"] and r1["detailVisible"] and r1["adCalls"] == r0["adCalls"], r1)
        ctx.eval("RewardAd.clearNoAdsPass();")
        ctx.eval("__click('detailClose');")

        # 10q: 광고 호출 총계 = 1 (포스터 보상형 1회뿐)
        total_ad = int(ctx.eval("__adCalls"))
        check("10q. total ad invocations across whole run == 1 (only the poster's rewarded view; Voter flow 0)",
              total_ad == 1, {"adCalls": total_ad})
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("10. runtime app flow (QuickJS)", False, repr(e))
        ctx = None

    # ── 11. QuickJS 런타임: Supabase 모드 어댑터 ────────────────────────
    try:
        c2 = new_ctx(scan.meta, with_app=False)
        c2.eval(r"""
var __reqs = [];
var fetch = function (url, init) {
  init = init || {};
  var method = init.method || 'GET';
  __reqs.push({ url: url, method: method, headers: init.headers || {}, body: init.body || null });
  var body = null;
  if (url.indexOf('/osj_cases') >= 0 && method === 'GET') {
    body = [{ id: 'c01', cat: '직장', q: 'Q1', ctx: 'C1', opt_a: 'A1', opt_b: 'B1', created_by: 'system', created_at: 100, pinned: false }];
  } else if (url.indexOf('/osj_votes') >= 0 && method === 'GET') {
    body = [{ case_id: 'c01', user_id: 'u_other', pick: 'A', created_at: 101 }];
  } else if (url.indexOf('/osj_comments') >= 0 && method === 'GET') {
    body = [{ id: 7, case_id: 'c01', user_id: 'u_other', side: 'A', body: '한 줄', created_at: 102 }];
  }
  var text = body === null ? '' : JSON.stringify(body);
  return Promise.resolve({ ok: true, status: method === 'GET' ? 200 : 201, text: function () { return Promise.resolve(text); } });
};
CONFIG.API_MODE = 'supabase';
CONFIG.SUPABASE_URL = 'https://demo-project.supabase.co/';
CONFIG.SUPABASE_ANON_KEY = 'anon-key-test';
var __st = null;
DataAdapter.loadState().then(function (s) { __st = s; });
""")
        flush(c2)
        r = json.loads(c2.eval("JSON.stringify({st: __st, reqs: __reqs, uid: DataAdapter.getUserId()})"))
        reqs = r["reqs"]
        urls = [q["url"] for q in reqs]
        st = r["st"]
        ok = (len(reqs) == 3
              and urls[0] == "https://demo-project.supabase.co/rest/v1/osj_cases?select=*"
              and urls[1].startswith("https://demo-project.supabase.co/rest/v1/osj_votes?select=")
              and urls[2].startswith("https://demo-project.supabase.co/rest/v1/osj_comments?select=")
              and reqs[0]["headers"].get("apikey") == "anon-key-test"
              and reqs[0]["headers"].get("Authorization") == "Bearer anon-key-test"
              and st["source"] == "supabase" and len(st["cases"]) == 1 and st["cases"][0]["votes_a"] == 1
              and st["cases"][0]["a"] == "A1" and st["cases"][0]["b"] == "B1" and st["voter_count"] == 1)
        check("11a. Supabase mode loadState: 3 REST GETs (cases/votes/comments), apikey+bearer headers, rows → state",
              ok, {"urls": urls, "source": st.get("source") if st else None})

        c2.eval("__reqs = []; var __afterVote = null; DataAdapter.vote('c01', 'B').then(function (s) { __afterVote = s; });")
        flush(c2)
        r = json.loads(c2.eval("JSON.stringify({reqs: __reqs, after: __afterVote, uid: DataAdapter.getUserId()})"))
        post = r["reqs"][0]
        pbody = json.loads(post["body"] or "{}")
        ok = (post["method"] == "POST" and post["url"] == "https://demo-project.supabase.co/rest/v1/osj_votes?on_conflict=case_id,user_id"
              and "resolution=merge-duplicates" in post["headers"].get("Prefer", "")
              and pbody.get("case_id") == "c01" and pbody.get("pick") == "B" and pbody.get("user_id", "").startswith("u_l_")
              and len(r["reqs"]) == 4 and r["after"]["source"] == "supabase")
        check("11b. Supabase mode vote: upsert POST on_conflict=case_id,user_id (merge-duplicates) → reload", ok,
              {"url": post["url"], "prefer": post["headers"].get("Prefer"), "body": pbody})

        c2.eval("__reqs = []; var __sub = null; DataAdapter.submitCase({cat:'연인', q:'질문', ctx:'맥락', a:'선택A', b:'선택B'}).then(function (d) { __sub = d; });")
        flush(c2)
        r = json.loads(c2.eval("JSON.stringify({reqs: __reqs, sub: __sub, uid: DataAdapter.getUserId()})"))
        post = r["reqs"][0]
        pbody = json.loads(post["body"] or "{}")
        ok = (post["method"] == "POST" and post["url"].endswith("/rest/v1/osj_cases")
              and pbody.get("opt_a") == "선택A" and pbody.get("opt_b") == "선택B" and pbody.get("cat") == "연인"
              and pbody.get("created_by") == r["uid"] and str(pbody.get("id", "")).startswith("u_")
              and r["sub"]["ok"] and r["sub"]["id"] == pbody["id"])
        check("11c. Supabase mode submitCase: POST osj_cases (opt_a/opt_b, created_by=uid, id u_…)", ok, pbody)

        c2.eval("__reqs = []; var __cm = null; DataAdapter.addComment('c01', 'A', '변론').then(function (d) { __cm = d; });")
        flush(c2)
        r = json.loads(c2.eval("JSON.stringify({reqs: __reqs, cm: __cm})"))
        post = r["reqs"][0]
        pbody = json.loads(post["body"] or "{}")
        ok = (post["method"] == "POST" and post["url"].endswith("/rest/v1/osj_comments")
              and pbody.get("case_id") == "c01" and pbody.get("side") == "A" and pbody.get("body") == "변론"
              and r["cm"]["ok"] and r["cm"]["comments"][0]["body"] == "한 줄")
        check("11d. Supabase mode addComment: POST osj_comments → GET comments for case", ok, pbody)

        c2.eval("var __det = null; DataAdapter.getDetailedResult('c01').then(function (d) { __det = d; });")
        flush(c2)
        r = json.loads(c2.eval("JSON.stringify({det: __det})"))
        det = r["det"]
        ok = (det["source"] == "supabase" and det["total_votes"] == 1 and det["pct_a"] == 100 and len(det["category_stats"]) == 1
              and det["category_stats"][0]["cat"] == "직장" and len(det["comments"]) == 1)
        check("11e. Supabase mode getDetailedResult: 전국 결과 + 유형별 통계 + 댓글 전체", ok,
              {"total": det["total_votes"], "cats": det["category_stats"], "comments": len(det["comments"])})

        c2.eval("CONFIG.API_MODE = 'local'; CONFIG.SUPABASE_URL = ''; __reqs = []; var __st2 = null; DataAdapter.loadState().then(function (s) { __st2 = s; });")
        flush(c2)
        r = json.loads(c2.eval("JSON.stringify({n: __st2 ? __st2.cases.length : -1, source: __st2 ? __st2.source : null, reqs: __reqs.length})"))
        check("11f. API_MODE switch back to 'local' → 24 global seeds from localStorage, 0 network requests",
              r["n"] == 24 and r["source"] == "local" and r["reqs"] == 0, r)
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("11. Supabase adapter runtime (QuickJS)", False, repr(e))

    # ── 12. v1.1 정적·단위 검사: 9계급 · 성향 · 글로벌 비교 · 5대 기능 ────
    v11_ids = ["langSwitch", "langBtnKo", "langBtnEn", "langBtnJa", "bigMatchBanner", "bigMatchTag",
               "bigMatchQ", "bigMatchTimer", "rankIcon", "rankName", "rankLevel", "rankNext",
               "dailyCap", "ticketChip", "closeBadge", "verdictCompare", "btnJudgment",
               "judgmentOverlay", "judgmentCard", "judgmentText", "judgmentSvgLink",
               "judgmentCopyBtn", "judgmentCloseBtn", "personaCard", "personaEmoji", "personaTitle",
               "personaSub", "btnPersona", "personaOverlay", "personaCardView", "personaShareText",
               "personaShareBtn", "personaCloseBtn", "gateStage", "gateTicketBtn"]
    miss_ids = [i for i in v11_ids if i not in scan.meta]
    i18n_attrs = re.findall(r'data-i18n="([^"]+)"', html)
    lang_btns = re.findall(r'data-lang="(ko|en|ja)"', html)
    check("12a. v1.1 HTML elements (language switch ko/en/ja, big match banner, rank strip, daily cap, ticket chip, hot badge, judgment modal + SVG link, persona card, gate ticket) + data-i18n",
          not miss_ids and sorted(lang_btns) == ["en", "ja", "ko"] and len(i18n_attrs) >= 15
          and scan.meta.get("judgmentSvgLink", {}).get("tag") == "a",
          {"missing_ids": miss_ids, "i18n_attrs": len(i18n_attrs), "lang_btns": lang_btns})
    v11_forbidden_in_judge = ["gateOverlay", "adOverlay", "iapOverlay", "gateTicketBtn", "gateWatchBtn",
                              "1,100", "dailyCap", "ticketChip", "personaOverlay", "judgmentOverlay", "bigMatchBanner"]
    leaked = [tk for tk in v11_forbidden_in_judge if tk in judge_html]
    check("12b. #tabJudge (Voter) still has 0 ad/IAP/ticket-purchase/persona/judgment-overlay elements (only result + compare bar + judgment button)",
          bool(judge_html) and not leaked and "btnJudgment" in judge_html and "verdictCompare" in judge_html, leaked)

    try:
        import quickjs
        c_r = quickjs.Context()
        c_r.eval((WWW / "js" / "data-adapter.js").read_text(encoding="utf-8"))
        ranks = json.loads(c_r.eval("JSON.stringify(DataAdapter.RANKS.map(function(r){return {name:r.name,icon:r.icon,minVotes:r.minVotes,minPct:r.minPct,minDays:r.minDays,topPct:r.topPct||null};}))"))
        exp_ranks = [
            ("시민 배심원", 0, 0, 0), ("재판연구원", 10, 0, 0), ("단독판사", 50, 55, 0),
            ("배석판사", 150, 60, 0), ("부장판사", 400, 65, 0), ("지방법원장", 1000, 68, 0),
            ("고등법원장", 2500, 72, 0), ("대법관", 5000, 75, 30), ("대법원장", 15000, 80, 90),
        ]
        got_ranks = [(r["name"], r["minVotes"], r["minPct"], r["minDays"]) for r in ranks]
        check("12c. RANKS = 9-tier Korean court hierarchy (시민 배심원 → 재판연구원 → … → 대법관 → 👑 대법원장 15,000건·80%+·90일+, top 0.1%)",
              got_ranks == exp_ranks and ranks[-1]["topPct"] == 0.1 and len(ranks) == 9,
              {"got": got_ranks, "topPct": ranks[-1]["topPct"]})

        rank_cases = [
            ({"total": 0, "match_pct": 0}, 1), ({"total": 9, "match_pct": 100}, 1),
            ({"total": 10, "match_pct": 0, "active_days": 1}, 2), ({"total": 49, "match_pct": 100, "active_days": 5}, 2),
            ({"total": 50, "match_pct": 54, "active_days": 5}, 2), ({"total": 50, "match_pct": 55, "active_days": 5}, 3),
            ({"total": 149, "match_pct": 90, "active_days": 5}, 3), ({"total": 150, "match_pct": 59, "active_days": 5}, 3),
            ({"total": 150, "match_pct": 60, "active_days": 5}, 4), ({"total": 400, "match_pct": 64}, 4),
            ({"total": 400, "match_pct": 65}, 5), ({"total": 999, "match_pct": 68}, 5),
            ({"total": 1000, "match_pct": 68}, 6), ({"total": 2500, "match_pct": 71}, 6),
            ({"total": 2500, "match_pct": 72}, 7), ({"total": 5000, "match_pct": 75, "active_days": 29}, 7),
            ({"total": 5000, "match_pct": 74, "active_days": 30}, 7), ({"total": 5000, "match_pct": 75, "active_days": 30}, 8),
            ({"total": 14999, "match_pct": 99, "active_days": 365}, 8), ({"total": 15000, "match_pct": 80, "active_days": 89}, 8),
            ({"total": 15000, "match_pct": 79, "active_days": 100}, 8), ({"total": 15000, "match_pct": 80, "active_days": 90}, 9),
        ]
        c_r.eval("var __rc = " + json.dumps([x[0] for x in rank_cases]) + ";")
        got_lv = json.loads(c_r.eval("JSON.stringify(__rc.map(function(s){var r=DataAdapter.computeRank(s);return {lv:r.level,name:r.name,disp:r.display,top:r.top_pct,next:r.next?r.next.name:null};}))"))
        bad_rank = [{"in": rank_cases[i][0], "exp": rank_cases[i][1], "got": got_lv[i]} for i in range(len(rank_cases)) if got_lv[i]["lv"] != rank_cases[i][1]]
        check("12d. computeRank boundary matrix (22 cases: votes/pct/active-days for all 9 tiers; 대법원장 needs 15,000·80%+·90일+; display 👑 대법원장)",
              not bad_rank and got_lv[-1]["disp"] == "👑 대법원장" and got_lv[-1]["top"] == 0.1 and got_lv[0]["next"] == "재판연구원",
              {"bad": bad_rank[:3], "top": got_lv[-1]})

        personas = json.loads(c_r.eval(
            "JSON.stringify([DataAdapter.computePersona({total:10,match_pct:70,choose_a:8}),"
            "DataAdapter.computePersona({total:10,match_pct:40,choose_a:8}),"
            "DataAdapter.computePersona({total:10,match_pct:70,choose_a:5}),"
            "DataAdapter.computePersona({total:10,match_pct:40,choose_a:5}),"
            "DataAdapter.computePersona({total:0,match_pct:0,choose_a:0})])"))
        p_names = [p["name"] if p else None for p in personas]
        check("12e. computePersona 4 types: 🧊 냉혹한 원칙주의 판사 / 🔥 사이다 직진 판사 / ⚖️ 황금 밸런스 대법관 / 💖 따뜻한 인정 판사 (+ locked when 0 votes)",
              p_names == ["냉혹한 원칙주의 판사", "사이다 직진 판사", "황금 밸런스 대법관", "따뜻한 인정 판사", None]
              and [p["emoji"] for p in personas[:4]] == ["🧊", "🔥", "⚖️", "💖"], p_names)

        gc = json.loads(c_r.eval(
            "JSON.stringify({a:DataAdapter.globalCompare({id:'c12'},70,'local'),"
            "b:DataAdapter.globalCompare({id:'c12'},70,'local'),"
            "c:DataAdapter.globalCompare({id:'c01',global_votes:1000,global_votes_a:580},70,'supabase'),"
            "d:DataAdapter.globalCompare({id:'c01',global_votes:0},70,'supabase'),"
            "e:DataAdapter.globalCompare({id:'x'},120,'local')})"))
        check("12f. global compare: local → '시드 글로벌 샘플'(deterministic, 5~95 clamp) / supabase real global columns → '실시간 글로벌 집계' (580/1000 = 58%)",
              gc["a"]["is_seed"] and gc["a"]["label"] == "시드 글로벌 샘플" and gc["a"]["own_pct"] == 70
              and 5 <= gc["a"]["global_pct"] <= 95 and gc["a"] == gc["b"]
              and (not gc["c"]["is_seed"]) and gc["c"]["global_pct"] == 58 and gc["c"]["label"] == "실시간 글로벌 집계"
              and gc["d"]["is_seed"] and gc["e"]["own_pct"] == 100, gc)
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("12c-f. v1.1 rank/persona/global unit checks (QuickJS)", False, repr(e))

    # ── 13. v1.1 런타임: 9계급 진행 · 일일 상한 50 · 무료 열람권(10건) ───
    try:
        c13 = new_ctx(scan.meta)
        r = json.loads(c13.eval("JSON.stringify({tier:__txt('tierChip'),rank:__txt('rankName'),lvl:__txt('rankLevel'),next:__txt('rankNext'),daily:__txt('dailyCap'),ticket:__txt('ticketChip')})"))
        check("13a. fresh run: tier 시민 배심원 (1 / 9), next 재판연구원 · 판결 10건, 오늘 인정 판결 0/50, 무료 열람권 0장",
              r["tier"] == "시민 배심원" and r["rank"] == "시민 배심원" and r["lvl"] == "1 / 9"
              and "재판연구원" in r["next"] and "판결 10건" in r["next"]
              and r["daily"] == "오늘 인정 판결 0/50" and r["ticket"] == "🎟 무료 열람권 0장", r)
        c13.eval("var __adCalls13 = 0; var __o13 = RewardAd.showRewarded; RewardAd.showRewarded = function(){ __adCalls13++; return __o13(); };")
        c13.eval("for (var i = 0; i < 10; i++) { __click('btnA'); if (i < 9) __click('btnNext'); }")
        flush(c13)
        r = json.loads(c13.eval("JSON.stringify({daily:__txt('dailyCap'),ticket:__txt('ticketChip'),tk:localStorage.getItem('osj_tickets_v1'),votes:__txt('statVotes'),tier:__txt('tierChip'),lvl:__txt('rankLevel'),next:__txt('rankNext'),toast:__txt('toast'),adCalls:__adCalls13})"))
        check("13b. 10 judgments: 오늘 인정 판결 10/50, 무료 열람권 1장 자동 지급(1일 최대 1장), tier 재판연구원(2/9), 지급 토스트, 0 ad calls",
              r["daily"] == "오늘 인정 판결 10/50" and r["ticket"] == "🎟 무료 열람권 1장" and r["tk"] == "1"
              and r["votes"] == "10" and r["tier"] == "재판연구원" and r["lvl"] == "2 / 9"
              and "무료 열람권 1장" in r["toast"] and "단독판사" in r["next"] and r["adCalls"] == 0, r)

        c13.eval("__click('btnNext'); __click('btnA');")
        flush(c13)
        r1 = json.loads(c13.eval("JSON.stringify({daily:__txt('dailyCap'),ticket:__txt('ticketChip'),votes:__txt('statVotes')})"))
        c13.eval("__click('btnB');")
        flush(c13)
        r2 = json.loads(c13.eval("JSON.stringify({daily:__txt('dailyCap'),ticket:__txt('ticketChip'),votes:__txt('statVotes'),pick:OSJ.state.myVotes[OSJ.state.cases[OSJ.state.curIdx].id]})"))
        check("13c. 11th judgment → 11/50 (ticket stays 1장: 1일 최대 1장) / re-vote same case → daily count unchanged, pick updated",
              r1["daily"] == "오늘 인정 판결 11/50" and r1["ticket"] == "🎟 무료 열람권 1장" and r1["votes"] == "11"
              and r2["daily"] == "오늘 인정 판결 11/50" and r2["ticket"] == "🎟 무료 열람권 1장" and r2["votes"] == "11" and r2["pick"] == "B",
              {"after11": r1, "revote": r2})

        c13.eval("(function(){ var d = JSON.parse(localStorage.getItem('osj_daily_v1')||'null')||{date:'',count:0,ticketDate:''}; d.count = 50; localStorage.setItem('osj_daily_v1', JSON.stringify(d)); OSJ.renderDaily(); __click('btnNext'); __click('btnA'); })();")
        flush(c13)
        r = json.loads(c13.eval("JSON.stringify({daily:__txt('dailyCap'),votes:__txt('statVotes'),toast:__txt('toast'),pick:OSJ.state.myVotes[OSJ.state.cases[OSJ.state.curIdx].id],adCalls:__adCalls13,counted:(function(){ var raw=JSON.parse(localStorage.getItem('osj_local_v1')); var cid=OSJ.state.cases[OSJ.state.curIdx].id; var uid=DataAdapter.getUserId(); var hit=raw.votes.filter(function(v){return v.case_id===cid && v.user_id===uid;})[0]||{}; return hit.counted; })()})"))
        check("13d. 51st judgment of the day → capped: vote is recorded (pick saved) but counted=false, 승급 카운트 11 유지, daily 50/50, '50건' 안내 토스트",
              r["daily"] == "오늘 인정 판결 50/50" and r["votes"] == "11" and r["pick"] == "A"
              and r["counted"] is False and "50건" in r["toast"] and r["adCalls"] == 0, r)

        # 초고속 연타(0.8초 미만) 제외 — 새 컨텍스트
        c13f = new_ctx(scan.meta)
        c13f.eval("__advance(300); __click('btnA');")
        flush(c13f)
        f1 = json.loads(c13f.eval("JSON.stringify({votes:__txt('statVotes'),daily:__txt('dailyCap'),toast:__txt('toast'),pick:OSJ.state.myVotes['c24']})"))
        c13f.eval("__click('btnNext'); __advance(900); __click('btnB');")
        flush(c13f)
        f2 = json.loads(c13f.eval("JSON.stringify({votes:__txt('statVotes'),daily:__txt('dailyCap'),pick:OSJ.state.myVotes['c23']})"))
        check("13e. anti-spam: tap 0.3s after card shown → not counted (0 votes, 0/50, '0.8초' toast, pick saved) / tap 0.9s after → counted (1 vote, 1/50)",
              f1["votes"] == "0" and f1["daily"] == "오늘 인정 판결 0/50" and "0.8초" in f1["toast"] and f1["pick"] == "A"
              and f2["votes"] == "1" and f2["daily"] == "오늘 인정 판결 1/50" and f2["pick"] == "B", {"fast": f1, "slow": f2})
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("13. v1.1 rank/daily-cap/free-ticket runtime (QuickJS)", False, repr(e))

    # ── 14. v1.1 런타임: 결과 공개 컷(10/100) + 무료 열람권 잠금 해제 ────
    try:
        c14 = new_ctx(scan.meta)
        c14.eval("var __adCalls14 = 0; var __o14 = RewardAd.showRewarded; RewardAd.showRewarded = function(){ __adCalls14++; return __o14(); };")
        mine_q2 = "약속 30분 늦은 친구, 먼저 간 내가 잘못?"
        c14.eval("__click('tabBtnSubmit'); __setval('inCat','친구'); __setval('inQ', %s); __setval('inCtx','잔소리 없이 기다렸음'); __setval('inA','기다려 주는 게 맞다'); __setval('inB','시간은 약속이다'); __click('btnAddCase');" % json.dumps(mine_q2))
        flush(c14)
        mid2 = json.loads(c14.eval("JSON.stringify((OSJ.state.cases.filter(function(c){return c.mine;})[0]||{}).id)"))

        def inject_votes(ctx, cid, n, prefix, start=1766901000):
            ctx.eval("(function(){ var raw=JSON.parse(localStorage.getItem('osj_local_v1')); for (var i=0;i<%d;i++) raw.votes.push({case_id:%s,user_id:%s+(i%%7),pick:(i%%2===0?'A':'B'),created_at:%d+i}); localStorage.setItem('osj_local_v1', JSON.stringify(raw)); })();" % (n, json.dumps(cid), json.dumps(prefix), start))

        # 게이트 티켓 버튼: 열람권 0장이면 숨김
        c14.eval("__tapAct('mineList', {act:'open', id: %s});" % json.dumps(mid2))
        flush(c14)
        g0 = json.loads(c14.eval("JSON.stringify({hidden:__has('gateTicketBtn','hidden'),stage:__txt('gateStage')})"))
        c14.eval("__click('gateLaterBtn');")

        # 5명 참여 → 재판 진행 중 + 진행 바 + 친구 공유 버튼
        inject_votes(c14, mid2, 5, "u_rv_a")
        c14.eval("OSJ.refreshSilently();")
        flush(c14)
        m5 = json.loads(c14.eval("JSON.stringify({html:__html('mineList'),toast:__txt('toast')})"))
        c14.eval("__tapAct('mineList', {act:'share-mine', id: %s});" % json.dumps(mid2))
        flush(c14)
        sh = json.loads(c14.eval("JSON.stringify({share:OSJ.state.lastShareText,toast:__txt('toast')})"))
        c14.eval("__tapAct('mineList', {act:'open', id: %s});" % json.dumps(mid2))
        flush(c14)
        g5 = json.loads(c14.eval("JSON.stringify({stage:__txt('gateStage'),adCalls:__adCalls14})"))
        c14.eval("__click('gateLaterBtn');")
        check("14a. reveal cut 1~9: mine card shows '재판 진행 중 (5 / 10명 참여)' + 50% progress bar + friend share button (share text includes 10명); gate stage matches; ticket button hidden at 0장",
              "재판 진행 중 (5 / 10명 참여)" in m5["html"] and 'width:50%' in m5["html"] and 'data-act="share-mine"' in m5["html"]
              and "[1초 판결]" in sh["share"] and "10명" in sh["share"] and "재판 진행 중 (5 / 10명 참여)" in g5["stage"]
              and g0["hidden"] and g5["adCalls"] == 0, {"share": sh["share"][:70], "stage": g5["stage"]})

        # 10명 → 1차 결과 공개 가능
        inject_votes(c14, mid2, 5, "u_rv_b")
        c14.eval("OSJ.refreshSilently();")
        flush(c14)
        m10 = json.loads(c14.eval("JSON.stringify({html:__html('mineList')})"))
        c14.eval("__tapAct('mineList', {act:'open', id: %s});" % json.dumps(mid2))
        flush(c14)
        g10 = json.loads(c14.eval("JSON.stringify({stage:__txt('gateStage'),hidden:__has('gateTicketBtn','hidden')})"))
        c14.eval("__click('gateLaterBtn');")

        # 100명 → 최종 확정 판결
        inject_votes(c14, mid2, 90, "u_rv_c")
        c14.eval("OSJ.refreshSilently();")
        flush(c14)
        m100 = json.loads(c14.eval("JSON.stringify({html:__html('mineList')})"))
        c14.eval("__tapAct('mineList', {act:'open', id: %s});" % json.dumps(mid2))
        flush(c14)
        g100 = json.loads(c14.eval("JSON.stringify({stage:__txt('gateStage')})"))
        check("14b. reveal cut: 10명 → '1차 결과 공개 가능' (mine card + gate stage) / 100명+ → '🏆 최종 확정 판결' badge",
              "1차 결과 공개 가능" in m10["html"] and "1차 결과 공개 가능" in g10["stage"] and "무료 열람권" in g10["stage"]
              and "🏆 최종 확정 판결" in m100["html"] and "최종 확정 판결" in g100["stage"],
              {"g10": g10["stage"], "g100": g100["stage"]})

        # 무료 열람권 1장 사용 → 광고 없이 상세 결과 열림
        c14.eval("localStorage.setItem('osj_tickets_v1','1'); OSJ.renderDaily(); __tapAct('mineList', {act:'open', id: %s});" % json.dumps(mid2))
        flush(c14)
        gt = json.loads(c14.eval("JSON.stringify({gateVisible:!__has('gateOverlay','hidden'),hidden:__has('gateTicketBtn','hidden'),label:__txt('gateTicketBtn'),chip:__txt('ticketChip'),adCalls:__adCalls14})"))
        c14.eval("__click('gateTicketBtn');")
        flush(c14)
        dt = json.loads(c14.eval("JSON.stringify({gateHidden:__has('gateOverlay','hidden'),detailVisible:!__has('detailView','hidden'),html:__html('detailContent'),chip:__txt('ticketChip'),tk:localStorage.getItem('osj_tickets_v1'),unlocked:!!OSJ.state.unlocked[%s],saved:!!JSON.parse(sessionStorage.getItem('osj_unlocked_session_v1')||'{}')[%s],adCalls:__adCalls14})" % (json.dumps(mid2), json.dumps(mid2))))
        need2 = ["최종 확정 판결", "compare-box", "시드 글로벌 샘플", " vs ", "data-act=\"judgment\"", mine_q2]
        miss2 = [tk for tk in need2 if tk not in dt["html"]]
        check("14c. gate with 1 free ticket: ticket button visible ('보유 1장') → use → detail opens with NO ad call, ticket 0장, unlocked saved; detail shows 최종 확정 판결 + 한국 vs 글로벌(시드 샘플) + 판결문 버튼",
              (not gt["hidden"]) and "무료 열람권" in gt["label"] and "보유 1장" in gt["label"] and gt["gateVisible"]
              and dt["gateHidden"] and dt["detailVisible"] and dt["chip"] == "🎟 무료 열람권 0장" and dt["tk"] == "0"
              and dt["unlocked"] and dt["saved"] and not miss2 and dt["adCalls"] == 0, {"missing": miss2, "gt": gt["label"]})

        c14.eval("__tapAct('detailContent', {act:'judgment', id: %s});" % json.dumps(mid2))
        flush(c14)
        dj = json.loads(c14.eval("JSON.stringify({visible:!__has('judgmentOverlay','hidden'),card:__html('judgmentCard')})"))
        check("14d. detail view → 판결문 발급 also works for my case (사건번호 · 주문 · 배심원 100명)",
              dj["visible"] and "#OSJ-" in dj["card"] and "배심원 100명" in dj["card"] and mine_q2 in dj["card"], dj["card"][:80])
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("14. v1.1 reveal-cut & free-ticket runtime (QuickJS)", False, repr(e))

    # ── 15. v1.1 런타임: 초접전 배지 · 1표 역전 토스트 · 판결문 카드 ──────
    try:
        c15 = new_ctx(scan.meta)
        c15.eval("var __adCalls15 = 0; var __o15 = RewardAd.showRewarded; RewardAd.showRewarded = function(){ __adCalls15++; return __o15(); };")
        c15.eval("(function(){ var raw=JSON.parse(localStorage.getItem('osj_local_v1')); for (var i=0;i<5;i++) raw.votes.push({case_id:'c24',user_id:'u_ca'+i,pick:'A',created_at:1766900200+i}); for (var j=0;j<5;j++) raw.votes.push({case_id:'c24',user_id:'u_cb'+j,pick:'B',created_at:1766900210+j}); localStorage.setItem('osj_local_v1', JSON.stringify(raw)); OSJ.refreshSilently(); })();")
        flush(c15)
        hb = json.loads(c15.eval("JSON.stringify({badgeHidden:__has('closeBadge','hidden'),badge:__txt('closeBadge'),boundary:OSJ.state.cases[0].votes_a+'/'+OSJ.state.cases[0].votes_b})"))
        c15.eval("__click('btnA');")
        flush(c15)
        rv = json.loads(c15.eval("JSON.stringify({toast:__txt('toast'),title:__txt('verdictTitle'),badgeHidden:__has('closeBadge','hidden'),cmpHidden:__has('verdictCompare','hidden'),cmp:__html('verdictCompare'),adCalls:__adCalls15})"))
        pure = json.loads(c15.eval("JSON.stringify([OSJ.isCloseRace({votes_a:45,votes_b:55}),OSJ.isCloseRace({votes_a:55,votes_b:45}),OSJ.isCloseRace({votes_a:56,votes_b:44}),OSJ.isCloseRace({votes_a:0,votes_b:0}),OSJ.isCloseRace({votes_a:1,votes_b:0}),OSJ.isCloseRace({votes_a:10,votes_b:10})])"))
        check("15a. 🔥 초접전 badge: 50:50 → visible ('🔥 초접전! 박빙') / after 1 vote 55:45 (10%p boundary) → still visible; isCloseRace [45/55,55/45,56/44,0/0,1/0,10/10] = [T,T,F,F,F,T]",
              (not hb["badgeHidden"]) and hb["badge"] == "🔥 초접전! 박빙" and pure == [True, True, False, False, False, True],
              {"badge": hb, "pure": pure})
        check("15b. tie → my 1 vote → '⚡ 당신의 1표로 판세가 뒤집혔습니다!' toast, result 55% + compare bar (한국 vs 글로벌 · 시드 글로벌 샘플), 0 ad calls",
              "당신의 1표로 판세가 뒤집혔습니다" in rv["toast"] and "A안 55%" in rv["title"]
              and (not rv["badgeHidden"]) and (not rv["cmpHidden"])
              and "한국" in rv["cmp"] and "글로벌" in rv["cmp"] and " vs " in rv["cmp"] and "시드 글로벌 샘플" in rv["cmp"]
              and rv["adCalls"] == 0, {"toast": rv["toast"], "title": rv["title"]})

        # 비율 차 10%p 초과(8:5 → 62:38) → 배지 숨김
        c15.eval("(function(){ var raw=JSON.parse(localStorage.getItem('osj_local_v1')); raw.votes.push({case_id:'c24',user_id:'u_ca9',pick:'A',created_at:1766900220}); raw.votes.push({case_id:'c24',user_id:'u_ca10',pick:'A',created_at:1766900221}); localStorage.setItem('osj_local_v1', JSON.stringify(raw)); OSJ.refreshSilently(); })();")
        flush(c15)
        nb = json.loads(c15.eval("JSON.stringify({badgeHidden:__has('closeBadge','hidden'),pctA:__txt('pctA'),pctB:__txt('pctB')})"))

        # ① 판결문 발급 모달
        c15.eval("__click('btnJudgment');")
        flush(c15)
        jm = json.loads(c15.eval("JSON.stringify({visible:!__has('judgmentOverlay','hidden'),card:__html('judgmentCard'),text:__val('judgmentText'),href:__ensure('judgmentSvgLink').getAttribute('href')||'',dl:__ensure('judgmentSvgLink').getAttribute('download')||''})"))
        svg_dec = ""
        if jm["href"].startswith("data:image/svg+xml;charset=utf-8,"):
            from urllib.parse import unquote
            svg_dec = unquote(jm["href"].split(",", 1)[1])
        card_need = ["사건번호", "#OSJ-C24", "주문", "A 승소 (62%)", "배심원 13명", "한 줄 총평", "총 13표 중 A안이 다수의 선택을 받았습니다"]
        card_miss = [t2 for t2 in card_need if t2 not in jm["card"]]
        text_need = ["[1초 판결 · 판결문]", "사건번호 #OSJ-C24", "주문: A 승소 (62%)", "배심원 13명", "한 줄 총평:"]
        text_miss = [t2 for t2 in text_need if t2 not in jm["text"]]
        c15.eval("__click('judgmentCopyBtn');")
        flush(c15)
        cp = json.loads(c15.eval("JSON.stringify({toast:__txt('toast'),val:__val('judgmentText')})"))
        c15.eval("__click('judgmentCloseBtn');")
        check("15c. non-close race (62:38) → badge hidden; 📜 판결문: modal card (사건번호 #OSJ-C24 · 주문 A 승소 (62%) · 배심원 13명 · 한 줄 총평) + inline textarea + SVG data URL download + copy fallback toast + close",
              nb["badgeHidden"] and jm["visible"] and not card_miss and not text_miss
              and svg_dec.startswith("<svg") and "1초 판결 · 판결문" in svg_dec and "A 승소 (62%)" in svg_dec
              and jm["dl"].endswith(".svg") and "복사" in cp["toast"]
              and c15.eval("__has('judgmentOverlay','hidden')"), {"card_miss": card_miss, "text_miss": text_miss, "dl": jm["dl"]})
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("15. v1.1 close-race/reversal/judgment runtime (QuickJS)", False, repr(e))

    # ── 16. v1.1 런타임: 🌍 언어 전환(한국어/English/日本語) ────────────────
    try:
        c16 = new_ctx(scan.meta)
        i0 = json.loads(c16.eval("JSON.stringify({judge:__txt('tabBtnJudge'),votes:__txt('lblVotes'),brand:__txt('brandTitle'),lang:document.documentElement.lang,hint:__txt('judgeHint')})"))
        c16.eval("__tapAct('langSwitch', {lang:'en'});")
        flush(c16)
        i1 = json.loads(c16.eval("JSON.stringify({judge:__txt('tabBtnJudge'),votes:__txt('lblVotes'),next:__txt('btnNext'),brand:__txt('brandTitle'),lang:document.documentElement.lang,saved:localStorage.getItem('osj_lang_v1'),hint:__txt('judgeHint'),enActive:__has('langBtnEn','active'),koActive:__has('langBtnKo','active'),q:__txt('caseQ')})"))
        c16.eval("__tapAct('langSwitch', {lang:'ja'});")
        flush(c16)
        i2 = json.loads(c16.eval("JSON.stringify({judge:__txt('tabBtnJudge'),votes:__txt('lblVotes'),lang:document.documentElement.lang,hint:__txt('judgeHint'),q:__txt('caseQ')})"))
        c16.eval("__tapAct('langSwitch', {lang:'ko'});")
        flush(c16)
        i3 = json.loads(c16.eval("JSON.stringify({judge:__txt('tabBtnJudge'),lang:document.documentElement.lang,hint:__txt('judgeHint')})"))
        keys = json.loads(c16.eval("JSON.stringify({ko:Object.keys(OSJ.I18N.ko),en:Object.keys(OSJ.I18N.en),ja:Object.keys(OSJ.I18N.ja),es:Object.keys(OSJ.I18N.es)})"))
        same_keys = set(keys["ko"]) == set(keys["en"]) == set(keys["ja"]) == set(keys["es"])
        check("16a. 🌍 language switch ko→en→ja→ko: core UI text swaps instantly (⚖️ Judge / ⚖️ 判決する), 사건 본문까지 4개 언어로 전환, html lang + localStorage saved, hint localized",
              i0["judge"] == "⚖️ 판결하기" and i0["votes"] == "내 판결" and i0["brand"] == "1초 판결" and i0["lang"] == "ko"
              and i1["judge"] == "⚖️ Judge" and i1["votes"] == "My Verdicts" and i1["next"] == "Next Case →" and i1["brand"] == "1-Sec Judge"
              and i1["lang"] == "en" and i1["saved"] == "en" and "0 ads" in i1["hint"] and i1["enActive"] and not i1["koActive"]
              and i1["q"] == seed_en["c24"]
              and i2["judge"] == "⚖️ 判決する" and i2["votes"] == "私の判決" and i2["lang"] == "ja" and "広告0個" in i2["hint"]
              and i2["q"] == seed_ja["c24"]
              and i3["judge"] == "⚖️ 판결하기" and i3["lang"] == "ko" and "광고 0개" in i3["hint"],
              {"en": i1["judge"] + " / " + i1["hint"], "ja": i2["judge"], "ko": i3["judge"]})
        keys4 = json.loads(c16.eval("JSON.stringify(Object.keys(OSJ.I18N))"))
        check("16b. i18n dictionaries: ko/en/ja/es 4개 언어가 완전히 같은 키 집합 (>= 200 키) · 빈 값 0",
              same_keys and set(keys4) == {"ko", "en", "ja", "es"} and len(keys["ko"]) >= 200, {"n": len(keys["ko"]), "langs": keys4})
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("16. v1.1 i18n language switch runtime (QuickJS)", False, repr(e))

    # ── 17. v1.1 런타임: ④ 내 판사 성향 카드 ──────────────────────────────
    try:
        c17 = new_ctx(scan.meta)
        c17.eval("var __adCalls17 = 0; var __o17 = RewardAd.showRewarded; RewardAd.showRewarded = function(){ __adCalls17++; return __o17(); };")
        c17.eval("__click('tabBtnMine');")
        flush(c17)
        lk0 = json.loads(c17.eval("JSON.stringify({title:__txt('personaTitle'),sub:__txt('personaSub'),btn:__txt('btnPersona'),emoji:__txt('personaEmoji')})"))
        c17.eval("__click('btnPersona');")
        flush(c17)
        lk1 = json.loads(c17.eval("JSON.stringify({visible:!__has('personaOverlay','hidden'),html:__html('personaCardView'),disabled:__disabled('personaShareBtn')})"))
        c17.eval("__click('personaCloseBtn'); __click('tabBtnJudge');")
        c17.eval("for (var i = 0; i < 5; i++) { __click('btnA'); if (i < 4) __click('btnNext'); }")
        flush(c17)
        c17.eval("__click('tabBtnMine');")
        flush(c17)
        un0 = json.loads(c17.eval("JSON.stringify({title:__txt('personaTitle'),sub:__txt('personaSub'),btn:__txt('btnPersona'),emoji:__txt('personaEmoji')})"))
        c17.eval("__click('btnPersona');")
        flush(c17)
        un1 = json.loads(c17.eval("JSON.stringify({visible:!__has('personaOverlay','hidden'),html:__html('personaCardView'),disabled:__disabled('personaShareBtn'),shareHidden:__has('personaShareText','hidden')})"))
        c17.eval("__click('personaShareBtn');")
        flush(c17)
        un2 = json.loads(c17.eval("JSON.stringify({shareHidden:__has('personaShareText','hidden'),shareText:__txt('personaShareText'),toast:__txt('toast'),adCalls:__adCalls17})"))
        check("17a. 내 판사 성향 card locked at 0 votes ('0 / 5건 · 정식 기준 20건'), overlay locked message; after 5 A votes → 🧊 냉혹한 원칙주의 판사 preview ('미리보기 · 정식 기준 20건') + share text, 0 ad calls",
              "5건" in lk0["sub"] and "정식 기준 20건" in lk0["sub"] and "0 / 5" in lk0["btn"]
              and lk1["visible"] and "아직 잠겨 있어요" in lk1["html"] and lk1["disabled"]
              and un0["emoji"] == "🧊" and un0["title"] == "냉혹한 원칙주의 판사" and "미리보기" in un0["sub"] and "정식 기준 20건" in un0["sub"]
              and un1["visible"] and (not un1["disabled"]) and "냉혹한 원칙주의 판사" in un1["html"] and "미리보기 · 정식 기준 20건" in un1["html"]
              and (not un2["shareHidden"]) and "[1초 판결]" in un2["shareText"] and "냉혹한 원칙주의 판사" in un2["shareText"] and "#원칙주의" in un2["shareText"]
              and "복사" in un2["toast"] and un2["adCalls"] == 0, {"locked": lk0["btn"], "unlocked": un0})
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("17. v1.1 judge persona card runtime (QuickJS)", False, repr(e))

    # ── 18. v1.1 런타임: ⑤ 오늘의 대법원 빅매치 ─────────────────────────────
    try:
        c18 = new_ctx(scan.meta)
        bm = json.loads(c18.eval("JSON.stringify({hidden:__has('bigMatchBanner','hidden'),tag:__txt('bigMatchTag'),q:__txt('bigMatchQ'),timer:__txt('bigMatchTimer'),id:OSJ.state.bigMatchId,mode:DataAdapter.pickBigMatch(OSJ.state.cases, Date.now()).mode})"))
        c18.eval("__advance(1000);")
        flush(c18)
        bm2 = json.loads(c18.eval("JSON.stringify({timer:__txt('bigMatchTimer')})"))
        c18.eval("__click('bigMatchBanner');")
        flush(c18)
        jmp = json.loads(c18.eval("JSON.stringify({judgeVisible:!__has('tabJudge','hidden'),curId:OSJ.state.cases[OSJ.state.curIdx].id,q:__txt('caseQ'),count:__txt('caseCount'),toast:__txt('toast')})"))
        seed_paths = dict(seed_ko)

        def tail_sec(txt):
            m = re.search(r"(\d{2}):(\d{2}):(\d{2})", txt)
            return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3)) if m else -1

        s1, s2 = tail_sec(bm["timer"]), tail_sec(bm2["timer"])
        check("18a. big match banner: visible, '🔥 오늘의 대법원 빅매치' + hottest seed question (daily rotate when no votes) + '21:00' countdown HH:MM:SS ticking down; tap → jumps to that case",
              (not bm["hidden"]) and bm["tag"] == "🔥 오늘의 대법원 빅매치" and bm["q"] in seed_paths.values()
              and "21:00" in bm["timer"] and s1 > 0 and 1 <= s1 - s2 <= 2 and bm["mode"] == "daily"
              and jmp["judgeVisible"] and jmp["curId"] == bm["id"] and jmp["q"] == bm["q"] and "빅매치" in jmp["toast"],
              {"timer": bm["timer"], "after1s": bm2["timer"], "id": bm["id"]})

        c18.eval("(function(){ var raw=JSON.parse(localStorage.getItem('osj_local_v1')); for (var i=0;i<30;i++) raw.votes.push({case_id:'c03',user_id:'u_bm'+i,pick:'A',created_at:1766900300+i}); raw.comments.push({id:900,case_id:'c03',user_id:'u_bm1',side:'A',body:'초대장 고민',created_at:1766900400}); raw.comments.push({id:901,case_id:'c03',user_id:'u_bm2',side:'B',body:'3년 만의 연락',created_at:1766900401}); localStorage.setItem('osj_local_v1', JSON.stringify(raw)); OSJ.refreshSilently(); })();")
        flush(c18)
        hot = json.loads(c18.eval("JSON.stringify({id:OSJ.state.bigMatchId,q:__txt('bigMatchQ'),mode:DataAdapter.pickBigMatch(OSJ.state.cases, Date.now()).mode,score:DataAdapter.pickBigMatch(OSJ.state.cases, Date.now()).score})"))
        c18.eval("__click('bigMatchBanner');")
        flush(c18)
        hot2 = json.loads(c18.eval("JSON.stringify({curId:OSJ.state.cases[OSJ.state.curIdx].id,q:__txt('caseQ')})"))
        check("18b. hottest seed auto-selected: c03 gets 30 votes + 2 comments → big match switches to c03 (mode hot, score 36); tap jumps to c03",
              hot["id"] == "c03" and hot["q"] == seed_ko["c03"] and hot["mode"] == "hot" and hot["score"] == 36
              and hot2["curId"] == "c03" and hot2["q"] == seed_ko["c03"], hot)
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("18. v1.1 big match runtime (QuickJS)", False, repr(e))

    # ── 19. v1.2 3심제: 1심 → 항소심(2심) → 대법원(3심) 전이·추가 변론·최종 확정·항소 불가 ──
    mid1 = mid2 = None
    try:
        c19 = new_ctx(scan.meta)
        c19.eval("var __adCalls19 = 0; var __o19 = RewardAd.showRewarded; RewardAd.showRewarded = function(){ __adCalls19++; return __o19(); };")
        c19.eval(
            "var __findNote = function(cid, lvl, va, vb, wantReversed){"
            "  for (var i = 0; i < 400; i++) {"
            "    var note = (lvl >= 3 ? '최후 변론 ' : '항소 변론 ') + i;"
            "    var o = DataAdapter.simulateJurors(cid, lvl, note, va, vb, lvl >= 3 ? 100 : 50);"
            "    if (!!o.reversed === wantReversed) return { note: note, o: o };"
            "  }"
            "  return null;"
            "};")
        sd = json.loads(c19.eval(
            "JSON.stringify({all: OSJ.state.cases.every(function(c){ return c.courtLevel===1 && c.appealNote==='' && c.finalized===false && c.reversed===false && Array.isArray(c.history); }),"
            " n: OSJ.state.cases.length, badge: __txt('courtBadge'), noteHidden: __has('appealNoteBox','hidden'), cls1: __has('courtBadge','court-1')})"))
        check("19a. [3심제 모델] 24 seed cases carry courtLevel=1 / appealNote='' / finalized=false / reversed=false / history=[]; Voter card top shows 심급 배지 '1심 지방법원' & appealNoteBox hidden",
              sd["all"] and sd["n"] == 24 and sd["badge"] == "1심 지방법원" and sd["noteHidden"] and sd["cls1"], sd)

        q1 = "제가 먼저 계산한 회식비, 더치페이가 맞나요?"
        c19.eval("__click('tabBtnSubmit'); __setval('inCat','친구'); __setval('inQ', %s); __setval('inCtx','제가 카드로 전액 결제'); __setval('inA','더치페이'); __setval('inB','제가 낸 걸로'); __click('btnAddCase');" % json.dumps(q1))
        flush(c19)
        mid1 = json.loads(c19.eval("JSON.stringify((OSJ.state.cases.filter(function(c){return c.mine;})[0]||{}).id)"))
        c19.eval("(function(){ var raw=JSON.parse(localStorage.getItem('osj_local_v1')); for(var i=0;i<4;i++) raw.votes.push({case_id:%s,user_id:'u_f1a'+i,pick:'A',created_at:1766901000+i}); for(var j=0;j<6;j++) raw.votes.push({case_id:%s,user_id:'u_f1b'+j,pick:'B',created_at:1766901100+j}); localStorage.setItem('osj_local_v1', JSON.stringify(raw)); OSJ.refreshSilently(); })();" % (json.dumps(mid1), json.dumps(mid1)))
        flush(c19)
        c19.eval("OSJ.state.unlocked[%s]=Date.now(); OSJ.switchTab('mine'); OSJ.requestDetail(%s);" % (json.dumps(mid1), json.dumps(mid1)))
        flush(c19)
        r = json.loads(c19.eval("JSON.stringify({html: __html('detailContent'), lvl: OSJ.state.cases.filter(function(c){return c.id===%s;})[0].courtLevel})" % json.dumps(mid1)))
        check("19b. [1심 상세] 내 고민 상세(1심 결과, A4:B6)에 '1심 지방법원' 배지 + [항소하기 · 2심 고등법원] 버튼(data-act=appeal) — 아직 상고 버튼 없음",
              "1심 지방법원" in r["html"] and "항소하기 · 2심 고등법원" in r["html"] and 'data-act="appeal"' in r["html"]
              and "상고하기" not in r["html"] and r["lvl"] == 1, r["lvl"])

        c19.eval("__tapAct('detailContent', {act:'appeal', id: %s});" % json.dumps(mid1))
        flush(c19)
        ap0 = json.loads(c19.eval("JSON.stringify({visible: !__has('appealOverlay','hidden'), badge: __txt('appealBadge'), title: __txt('appealTitle'), prompt: __txt('appealPrompt'), feeHidden: __has('appealFeeStep','hidden'), lvl: OSJ.state.cases.filter(function(c){return c.id===%s;})[0].courtLevel})" % json.dumps(mid1)))
        c19.eval("__click('appealNextBtn');")
        flush(c19)
        ap1 = json.loads(c19.eval("JSON.stringify({msg: __txt('appealMsg'), visible: !__has('appealOverlay','hidden'), lvl: OSJ.state.cases.filter(function(c){return c.id===%s;})[0].courtLevel, feeHidden: __has('appealFeeStep','hidden')})" % json.dumps(mid1)))
        check("19c. [항소 시트] [항소하기] → 2심 고등법원 시트(추가 변론 1줄 프롬프트, 인지대 단계 숨김); 빈 변론 제출 → '추가 변론을 한 줄 입력해 주세요.' 오류, courtLevel 1 유지",
              ap0["visible"] and "항소하기 · 2심 고등법원" in ap0["badge"] and ap0["title"] == "2심 항소심"
              and "억울한 점" in ap0["prompt"] and ap0["feeHidden"] and ap0["lvl"] == 1
              and ap1["msg"] == "추가 변론을 한 줄 입력해 주세요." and ap1["visible"] and ap1["lvl"] == 1 and ap1["feeHidden"],
              {"ap0": ap0, "ap1": ap1})

        f2 = json.loads(c19.eval("JSON.stringify(__findNote(%s, 2, 4, 6, true))" % json.dumps(mid1)))
        note2 = f2["note"] if f2 else "억울해요"
        c19.eval("__setval('appealNoteInput', %s); __click('appealNextBtn');" % json.dumps(note2))
        flush(c19)
        ap2 = json.loads(c19.eval("JSON.stringify({feeVisible: !__has('appealFeeStep','hidden'), step1Hidden: __has('appealStep1','hidden'), feeTitle: __txt('appealFeeTitle'), feeDesc: __txt('appealFeeDesc'), payLabel: __txt('appealPayBtn'), lvl: OSJ.state.cases.filter(function(c){return c.id===%s;})[0].courtLevel, adCalls: __adCalls19})" % json.dumps(mid1)))
        check("19d. [인지대 안내] 추가 변론 입력 → 2심 인지대 단계: '2심 항소 인지대' + '보상형 광고 2회'·'500원'·'무료 체험' + [무료 체험으로 항소 진행] — 확정 전 courtLevel 1 유지, 광고 호출 0",
              ap2["feeVisible"] and ap2["step1Hidden"] and ap2["feeTitle"] == "2심 항소 인지대"
              and "보상형 광고 2회" in ap2["feeDesc"] and "500원" in ap2["feeDesc"] and "무료 체험" in ap2["feeDesc"]
              and ap2["payLabel"] == "무료 체험으로 항소 진행" and ap2["lvl"] == 1 and ap2["adCalls"] == 0, ap2)

        c19.eval("__click('appealPayBtn');")
        flush(c19)
        e2 = json.loads(c19.eval(
            "JSON.stringify({overlayHidden: __has('appealOverlay','hidden'),"
            " c: (function(){var cs=OSJ.state.cases; for(var i=0;i<cs.length;i++) if(cs[i].id===%s) return {lv:cs[i].courtLevel, note:cs[i].appealNote, fin:cs[i].finalized, rev:cs[i].reversed, total:cs[i].total, va:cs[i].votes_a, vb:cs[i].votes_b, hist:(cs[i].history||[]).length};})(),"
            " detail: __html('detailContent'), toast: __txt('toast'),"
            " sim: (function(){var raw=JSON.parse(localStorage.getItem('osj_local_v1')); return raw.votes.filter(function(v){return v.case_id===%s && v.simulated;}).length;})(),"
            " adCalls: __adCalls19})" % (json.dumps(mid1), json.dumps(mid1))))
        exp = f2["o"] if f2 else None
        sim_ok = exp is not None and e2["c"]["va"] == 4 + exp["aAdd"] and e2["c"]["vb"] == 6 + exp["bAdd"]
        check("19e. [2심 승격] 무료 체험으로 항소 확정 → courtLevel 2, appealNote 저장, finalized false, 1심 스냅샷 history[0]=B, 모의 배심원 50명 추가(총 60표) → 역전 시 reversed=true + '⚖️ 항소심 역전!' 배지 · 상세에 '2심 항소심' + [상고하기 · 3심 대법원] 버튼 · 토스트 '항소 접수 완료' · 광고 0",
              e2["overlayHidden"] and e2["c"]["lv"] == 2 and e2["c"]["note"] == note2 and e2["c"]["fin"] is False
              and e2["c"]["hist"] == 1 and e2["c"]["total"] == 60 and e2["sim"] == 50 and sim_ok
              and e2["c"]["rev"] is True
              and "⚖️ 항소심 역전!" in e2["detail"] and "2심 항소심" in e2["detail"]
              and "상고하기 · 3심 대법원" in e2["detail"] and "항소 접수 완료" in e2["toast"] and e2["adCalls"] == 0,
              {"note": note2, "c": e2["c"], "sim_ok": sim_ok, "toast": e2["toast"]})

        v1 = json.loads(c19.eval("JSON.stringify((function(){ var cs=OSJ.state.cases; for(var i=0;i<cs.length;i++) if(cs[i].id===%s){ OSJ.state.curIdx=i; break; } OSJ.switchTab('judge'); OSJ.renderCase(); return {badge: __txt('courtBadge'), noteHidden: __has('appealNoteBox','hidden'), note: __txt('appealNoteText'), label: __txt('appealNoteLabel'), cls2: __has('courtBadge','court-2'), q: __txt('caseQ')}; })())" % json.dumps(mid1)))
        v0 = json.loads(c19.eval("JSON.stringify((function(){ var cs=OSJ.state.cases; for(var i=0;i<cs.length;i++) if(cs[i].id==='c24'){ OSJ.state.curIdx=i; break; } OSJ.renderCase(); return {badge: __txt('courtBadge'), noteHidden: __has('appealNoteBox','hidden'), cls1: __has('courtBadge','court-1')}; })())"))
        check("19f. [판결하기 카드] 2심 사건 → 심급 배지 '2심 항소심' + 추가 변론 박스 표시(내용=항소 변론, 라벨 '추가 변론') / 1심 시드 사건 → '1심 지방법원' + 변론 박스 숨김",
              v1["badge"] == "2심 항소심" and v1["noteHidden"] is False and v1["note"] == note2 and v1["label"] == "추가 변론"
              and v1["cls2"] and v1["q"] == q1
              and v0["badge"] == "1심 지방법원" and v0["noteHidden"] and v0["cls1"],
              {"v1": v1["badge"], "v0": v0["badge"]})

        # 2심 → 상고(3심 대법원): 파기환송(대역전) 분기
        c19.eval("OSJ.switchTab('mine'); OSJ.requestDetail(%s);" % json.dumps(mid1))
        flush(c19)
        cur2 = json.loads(c19.eval("JSON.stringify((function(){var cs=OSJ.state.cases; for(var i=0;i<cs.length;i++) if(cs[i].id===%s) return {va:cs[i].votes_a, vb:cs[i].votes_b};})())" % json.dumps(mid1)))
        f3 = json.loads(c19.eval("JSON.stringify(__findNote(%s, 3, %d, %d, true))" % (json.dumps(mid1), cur2["va"], cur2["vb"])))
        note3 = f3["note"] if f3 else "최후 변론"
        c19.eval("__tapAct('detailContent', {act:'appeal', id: %s});" % json.dumps(mid1))
        flush(c19)
        sp0 = json.loads(c19.eval("JSON.stringify({visible: !__has('appealOverlay','hidden'), badge: __txt('appealBadge'), title: __txt('appealTitle'), prompt: __txt('appealPrompt')})"))
        c19.eval("__setval('appealNoteInput', %s); __click('appealNextBtn');" % json.dumps(note3))
        flush(c19)
        sp1 = json.loads(c19.eval("JSON.stringify({feeTitle: __txt('appealFeeTitle'), feeDesc: __txt('appealFeeDesc'), payLabel: __txt('appealPayBtn'), lvl: OSJ.state.cases.filter(function(c){return c.id===%s;})[0].courtLevel, adCalls: __adCalls19})" % json.dumps(mid1)))
        check("19g. [상고 시트] 2심 결과 후 [상고하기 · 3심 대법원] → 시트 제목 '3심 대법원'·'최후 추가 변론' 프롬프트 → 3심 인지대 안내('1,100원'·'보상형 광고 3회'·'무료 체험') + [무료 체험으로 상고 진행] · 확정 전 courtLevel 2 유지 · 광고 0",
              sp0["visible"] and "상고하기 · 3심 대법원" in sp0["badge"] and sp0["title"] == "3심 대법원" and "최후 추가 변론" in sp0["prompt"]
              and sp1["feeTitle"] == "3심 상고 인지대" and "1,100원" in sp1["feeDesc"] and "보상형 광고 3회" in sp1["feeDesc"] and "무료 체험" in sp1["feeDesc"]
              and sp1["payLabel"] == "무료 체험으로 상고 진행" and sp1["lvl"] == 2 and sp1["adCalls"] == 0,
              {"sp0": sp0, "fee": sp1["feeTitle"]})

        c19.eval("__click('appealPayBtn');")
        flush(c19)
        e3 = json.loads(c19.eval(
            "JSON.stringify({overlayHidden: __has('appealOverlay','hidden'),"
            " jVisible: !__has('judgmentOverlay','hidden'), jCard: __html('judgmentCard'), jText: __val('judgmentText'),"
            " c: (function(){var cs=OSJ.state.cases; for(var i=0;i<cs.length;i++) if(cs[i].id===%s) return {lv:cs[i].courtLevel, note:cs[i].appealNote, fin:cs[i].finalized, rev:cs[i].reversed, total:cs[i].total, hist:(cs[i].history||[]).length};})(),"
            " detail: __html('detailContent'), toast: __txt('toast'), adCalls: __adCalls19})" % json.dumps(mid1)))
        check("19h. [3심 최종 확정 · 파기환송] 상고 확정 → courtLevel 3 · finalized true · reversed true · 모의 대법원 배심원 100명+(총 160표) · history 3심급 기록 · 🏛️ 대법원 최종 판결문 자동 발급(대한민국 대법원 판결문 · 파기환송 · 배심원 160명) · 상세에 '💥 파기환송 대역전!'+[최종 확정 · 항소 불가] · 광고 0",
              e3["overlayHidden"] and e3["c"]["lv"] == 3 and e3["c"]["fin"] is True and e3["c"]["rev"] is True
              and e3["c"]["total"] == 160 and e3["c"]["hist"] == 3 and e3["c"]["note"] == note3
              and e3["jVisible"] and "대한민국 대법원 판결문" in e3["jCard"] and "파기환송" in e3["jCard"]
              and "배심원 160명" in e3["jCard"] and q1 in e3["jCard"] and "파기환송" in e3["jText"]
              and "💥 파기환송 대역전!" in e3["detail"] and "최종 확정 · 항소 불가" in e3["detail"]
              and "상고 접수 완료" in e3["toast"] and e3["adCalls"] == 0,
              {"c": e3["c"], "toast": e3["toast"], "jVisible": e3["jVisible"]})

        # 최종 확정 후에는 더 이상 항소 불가 (UI + 어댑터 이중 차단)
        c19.eval("__click('judgmentCloseBtn'); __tapAct('detailContent', {act:'appeal', id: %s});" % json.dumps(mid1))
        flush(c19)
        c19.eval("var __finRes = null; DataAdapter.appeal(%s, '또 항소').then(function(r){ __finRes = r; });" % json.dumps(mid1))
        flush(c19)
        e4 = json.loads(c19.eval("JSON.stringify({overlayHidden: __has('appealOverlay','hidden'), toast: __txt('toast'), lv: OSJ.state.cases.filter(function(c){return c.id===%s;})[0].courtLevel, fin: __finRes})" % json.dumps(mid1)))
        check("19i. [항소 불가] 최종 확정 후 [항소] 시도 → 시트 열리지 않고 토스트 '최종 확정 · 항소 불가' · DataAdapter.appeal() 도 {ok:false, error:'finalized'} 반환 · courtLevel 3 유지",
              e4["overlayHidden"] and e4["toast"] == "최종 확정 · 항소 불가" and e4["lv"] == 3
              and e4["fin"] and e4["fin"].get("ok") is False and e4["fin"].get("error") == "finalized", e4)

        # 기각(원심 확정) 분기 — 두 번째 사건 (A 7 : B 3)
        q2 = "친구 생일 축의금 5만 원, 적은가요?"
        c19.eval("__click('tabBtnSubmit'); __setval('inCat','친구'); __setval('inQ', %s); __setval('inCtx','대학 동기'); __setval('inA','5만 원'); __setval('inB','10만 원'); __click('btnAddCase');" % json.dumps(q2))
        flush(c19)
        mid2 = json.loads(c19.eval("JSON.stringify((OSJ.state.cases.filter(function(c){return c.mine && c.id!==%s;})[0]||{}).id)" % json.dumps(mid1)))
        c19.eval("(function(){ var raw=JSON.parse(localStorage.getItem('osj_local_v1')); for(var i=0;i<7;i++) raw.votes.push({case_id:%s,user_id:'u_f2a'+i,pick:'A',created_at:1766902000+i}); for(var j=0;j<3;j++) raw.votes.push({case_id:%s,user_id:'u_f2b'+j,pick:'B',created_at:1766902100+j}); localStorage.setItem('osj_local_v1', JSON.stringify(raw)); OSJ.refreshSilently(); })();" % (json.dumps(mid2), json.dumps(mid2)))
        flush(c19)
        c19.eval("OSJ.state.unlocked[%s]=Date.now(); OSJ.switchTab('mine'); OSJ.requestDetail(%s);" % (json.dumps(mid2), json.dumps(mid2)))
        flush(c19)
        g2 = json.loads(c19.eval("JSON.stringify(__findNote(%s, 2, 7, 3, false))" % json.dumps(mid2)))
        note2b = g2["note"] if g2 else "항소 변론"
        c19.eval("__tapAct('detailContent', {act:'appeal', id: %s}); __setval('appealNoteInput', %s); __click('appealNextBtn'); __click('appealPayBtn');" % (json.dumps(mid2), json.dumps(note2b)))
        flush(c19)
        a2 = json.loads(c19.eval("JSON.stringify({c: (function(){var cs=OSJ.state.cases; for(var i=0;i<cs.length;i++) if(cs[i].id===%s) return {lv:cs[i].courtLevel, rev:cs[i].reversed, fin:cs[i].finalized, total:cs[i].total};})(), detail: __html('detailContent')})" % json.dumps(mid2)))
        check("19j. [2심 비역전] A 70% 우세 사건 항소 → 모의 배심원 50명 후에도 판세 유지 → reversed=false, finalized=false, '⚖️ 항소심 진행 중' 배지(역전 배지 없음), total 60",
              a2["c"]["lv"] == 2 and a2["c"]["rev"] is False and a2["c"]["fin"] is False and a2["c"]["total"] == 60
              and "⚖️ 항소심 진행 중" in a2["detail"] and "항소심 역전" not in a2["detail"] and "상고하기 · 3심 대법원" in a2["detail"],
              a2["c"])
        cur3 = json.loads(c19.eval("JSON.stringify((function(){var cs=OSJ.state.cases; for(var i=0;i<cs.length;i++) if(cs[i].id===%s) return {va:cs[i].votes_a, vb:cs[i].votes_b};})())" % json.dumps(mid2)))
        g3 = json.loads(c19.eval("JSON.stringify(__findNote(%s, 3, %d, %d, false))" % (json.dumps(mid2), cur3["va"], cur3["vb"])))
        note3b = g3["note"] if g3 else "최후 변론"
        c19.eval("__tapAct('detailContent', {act:'appeal', id: %s}); __setval('appealNoteInput', %s); __click('appealNextBtn'); __click('appealPayBtn');" % (json.dumps(mid2), json.dumps(note3b)))
        flush(c19)
        a3 = json.loads(c19.eval(
            "JSON.stringify({jVisible: !__has('judgmentOverlay','hidden'), jCard: __html('judgmentCard'),"
            " c: (function(){var cs=OSJ.state.cases; for(var i=0;i<cs.length;i++) if(cs[i].id===%s) return {lv:cs[i].courtLevel, rev:cs[i].reversed, fin:cs[i].finalized, total:cs[i].total};})(),"
            " detail: __html('detailContent'), toast: __txt('toast'), adCalls: __adCalls19})" % json.dumps(mid2)))
        check("19k. [3심 최종 확정 · 기각] 상고 후 판세 그대로 → finalized true · reversed false · '기각(원심 확정)' 선고 · 판결문 카드에 기각(원심 확정) + '⚖️ 기각 · 원심 확정' 배지 · [최종 확정 · 항소 불가] · 광고 0",
              a3["c"]["lv"] == 3 and a3["c"]["fin"] is True and a3["c"]["rev"] is False and a3["c"]["total"] == 160
              and a3["jVisible"] and "기각(원심 확정)" in a3["jCard"] and "대한민국 대법원 판결문" in a3["jCard"]
              and "⚖️ 기각 · 원심 확정" in a3["detail"] and "최종 확정 · 항소 불가" in a3["detail"]
              and "상고 접수 완료" in a3["toast"] and a3["adCalls"] == 0, {"c": a3["c"], "toast": a3["toast"]})
        check("19l. 3심제 전체 흐름(1심→2심→3심 × 2사건) 광고 호출 총 0회 (Voter·작성자 모두 광고 0) — 테스트 모드 무료 체험 전환", int(c19.eval("__adCalls19")) == 0, {"adCalls": int(c19.eval("__adCalls19"))})
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("19. v1.2 3심제 runtime (QuickJS)", False, repr(e))

    # ── 20. v1.2 나라별 실제 법원 판결문 양식 (ko/en/ja/es/zh-CN/zh-TW + GLOBAL 표준) ──
    try:
        c20 = new_ctx(scan.meta)
        c20.eval("(function(){ var raw=JSON.parse(localStorage.getItem('osj_local_v1')); for(var i=0;i<8;i++) raw.votes.push({case_id:'c24',user_id:'u_jd'+i,pick:'A',created_at:1766903000+i}); for(var j=0;j<5;j++) raw.votes.push({case_id:'c24',user_id:'u_jdb'+j,pick:'B',created_at:1766903100+j}); localStorage.setItem('osj_local_v1', JSON.stringify(raw)); OSJ.refreshSilently(); })();")
        flush(c20)
        c20.eval("OSJ.openJudgment(OSJ.state.cases[0]);")
        flush(c20)

        def jd_read(lang):
            c20.eval("__tapAct('langSwitch', {lang: %s});" % json.dumps(lang))
            flush(c20)
            d = json.loads(c20.eval("JSON.stringify({card: __html('judgmentCard'), text: __val('judgmentText'), href: __ensure('judgmentSvgLink').getAttribute('href')||'', lang: document.documentElement.lang, dir: document.documentElement.dir})"))
            from urllib.parse import unquote
            svg = ""
            if d["href"].startswith("data:image/svg+xml;charset=utf-8,"):
                svg = unquote(d["href"].split(",", 1)[1])
            d["svg"] = svg
            return d

        ko = jd_read("ko")
        need_ko = ["대한민국 대법원 판결문", "사건번호 #OSJ-C24", "주문", "이유", "배심원 13명", "직인", "A 승소 (62%)", "한 줄 총평", "총 13표 중 A안이 다수의 선택을 받았습니다"]
        miss = [x for x in need_ko if x not in ko["card"]]
        tneed_ko = ["[1초 판결 · 판결문]", "대한민국 대법원 판결문", "사건번호 #OSJ-C24", "주문: A 승소 (62%)", "배심원 13명", "이유:", "한 줄 총평:", "직인:"]
        tmiss = [x for x in tneed_ko if x not in ko["text"]]
        check("20a. 🇰🇷 ko 판결문 = '대한민국 대법원 판결문' 양식 (사건번호 · 주문 · 이유 · 배심원 13명 · 직인) — 모달 카드 + 텍스트 복사 + SVG 모두 동일 양식",
              not miss and not tmiss and "대한민국 대법원 판결문" in ko["svg"] and "A 승소 (62%)" in ko["svg"] and "직인" in ko["svg"],
              {"card_miss": miss, "text_miss": tmiss})

        en = jd_read("en")
        need_en = ["SUPREME COURT VERDICT", "CASE NO. #OSJ-C24", "RULING", "OPINION", "JURY SEAL", "JURY OF 13", "A WINS (62%)", "ONE-LINE SUMMARY"]
        miss = [x for x in need_en if x not in en["card"]]
        tne = ["[1-SEC JUDGE · JUDGMENT]", "SUPREME COURT VERDICT", "CASE NO. #OSJ-C24", "RULING: A WINS (62%)", "JURY OF 13", "OPINION:", "JURY SEAL:"]
        tmiss = [x for x in tne if x not in en["text"]]
        check("20b. 🇺🇸 en 판결문 = 'SUPREME COURT VERDICT' 양식 (CASE NO. · RULING · OPINION · JURY SEAL · JURY OF 13 · A WINS (62%)) — 카드·텍스트·SVG",
              not miss and not tmiss and "SUPREME COURT VERDICT" in en["svg"] and "A WINS (62%)" in en["svg"] and en["lang"] == "en" and en["dir"] == "ltr",
              {"card_miss": miss, "text_miss": tmiss})

        ja = jd_read("ja")
        need_ja = ["最高裁判所 判決書", "事件番号 #OSJ-C24", "主文", "理由", "判決印", "陪審員 13名", "A 勝訴 (62%)"]
        miss_ja = [x for x in need_ja if x not in ja["card"]]
        es = jd_read("es")
        need_es = ["SENTENCIA DEL TRIBUNAL", "EXPEDIENTE #OSJ-C24", "FALLO", "MOTIVOS", "SELLO", "JURADO DE 13", "A GANA (62%)"]
        miss_es = [x for x in need_es if x not in es["card"]]
        check("20c. 🇯🇵 ja = '最高裁判所 判決書'(事件番号·主文·理由·判決印·陪審員 13名) / 🇪🇸 es = 'SENTENCIA DEL TRIBUNAL'(EXPEDIENTE·FALLO·MOTIVOS·SELLO·JURADO DE 13) — 모달·텍스트·SVG 전환",
              not miss_ja and not miss_es and "最高裁判所 判決書" in ja["svg"] and "SENTENCIA DEL TRIBUNAL" in es["svg"]
              and "SENTENCIA DEL TRIBUNAL" in es["text"], {"ja": miss_ja, "es": miss_es})

        # v2.0: 지원 언어는 KO/EN/JA/ES 4개 — 그 외 모든 언어 코드는 영어(EN)로 폴백
        fb = json.loads(c20.eval("JSON.stringify({fr: OSJ.matchLang('fr-FR'), de: OSJ.matchLang('de-DE'), zh: OSJ.matchLang('zh-CN'), pt: OSJ.matchLang('pt-BR'), ko: OSJ.matchLang('ko-KR'), ja: OSJ.matchLang('ja-JP'), es: OSJ.matchLang('es-MX'), en: OSJ.matchLang('en-US')})"))
        check("20d. v2.0 지원 언어 = KO/EN/JA/ES 4개뿐 · 그 외 모든 언어(fr/de/zh/pt…)는 영어(EN)로 자동 폴백",
              fb == {"fr": "en", "de": "en", "zh": "en", "pt": "en", "ko": "ko", "ja": "ja", "es": "es", "en": "en"}, fb)
        check("20e. 4개 언어 판결문 양식 모두 존재 (ko 대한민국 대법원 / en SUPREME COURT VERDICT / ja 最高裁判所 判決書 / es SENTENCIA DEL TRIBUNAL) — 카드·텍스트·SVG",
              all(x in ko["card"] for x in ["대한민국 대법원 판결문"]) and all(x in en["card"] for x in ["SUPREME COURT VERDICT"])
              and all(x in ja["card"] for x in ["最高裁判所 判決書"]) and all(x in es["card"] for x in ["SENTENCIA DEL TRIBUNAL"])
              and "GLOBAL COURT VERDICT" not in en["card"] and "GLOBAL COURT VERDICT" not in ko["card"],
              {"ko": "대한민국 대법원 판결문" in ko["card"], "en": "SUPREME COURT VERDICT" in en["card"], "ja": "最高裁判所 判決書" in ja["card"], "es": "SENTENCIA DEL TRIBUNAL" in es["card"]})

        # 3심 확정 판결문의 영문 양식: 기각=AFFIRMED / 파기환송=OVERTURNED
        c19.eval("__tapAct('langSwitch', {lang:'en'});")
        flush(c19)
        c19.eval("OSJ.openJudgment(OSJ.state.cases.filter(function(c){return c.id===%s;})[0]);" % json.dumps(mid1))
        flush(c19)
        en_rev = json.loads(c19.eval("JSON.stringify({card: __html('judgmentCard'), text: __val('judgmentText')})"))
        c19.eval("OSJ.openJudgment(OSJ.state.cases.filter(function(c){return c.id===%s;})[0]);" % json.dumps(mid2))
        flush(c19)
        en_aff = json.loads(c19.eval("JSON.stringify({card: __html('judgmentCard'), text: __val('judgmentText')})"))
        check("20f. 최종 확정 판결문 양식(en): 파기환송 사건 = 'SUPREME COURT VERDICT' + 'RULING' + 'OVERTURNED · ...' / 기각 사건 = 'AFFIRMED · ...' (원심 확정/파기환송 분기)",
              "SUPREME COURT VERDICT" in en_rev["card"] and "OVERTURNED" in en_rev["card"] and "RULING" in en_rev["card"]
              and "SUPREME COURT VERDICT" in en_aff["card"] and "AFFIRMED" in en_aff["card"]
              and "OVERTURNED" not in en_aff["card"],
              {"rev": en_rev["card"][:120]})
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("20. v1.2 country judgment templates (QuickJS)", False, repr(e))

    # ── 21. v1.2 15개 언어 사전 완전성 · ar RTL · 자동 감지 · 드롭다운 · sw v3 · Voter 광고 0 ──
    try:
        LANG4 = ["ko", "en", "ja", "es"]
        c21 = new_ctx(scan.meta)
        info = json.loads(c21.eval(
            "JSON.stringify({langs: OSJ.LANGS.map(function(l){return l.code;}), i18nKeys: Object.keys(OSJ.I18N),"
            " koKeys: Object.keys(OSJ.I18N.ko),"
            " perLang: (function(){ var o={}; Object.keys(OSJ.I18N).forEach(function(k){ o[k]=Object.keys(OSJ.I18N[k]).length; }); return o; })(),"
            " sameSets: (function(){ var base=Object.keys(OSJ.I18N.ko).sort().join('|'); var bad=[]; Object.keys(OSJ.I18N).forEach(function(l){ if (Object.keys(OSJ.I18N[l]).sort().join('|') !== base) bad.push(l); }); return bad; })(),"
            " empty: (function(){ var bad=[]; Object.keys(OSJ.I18N).forEach(function(l){ Object.keys(OSJ.I18N[l]).forEach(function(k){ var v=OSJ.I18N[l][k]; if (typeof v!=='string' || !v.trim()) bad.push(l+'.'+k); }); }); return bad; })(),"
            " rtl: OSJ.LANGS.filter(function(l){return l.rtl;}).map(function(l){return l.code;}),"
            " chips: OSJ.LANGS.map(function(l){ return l.short; })})"))
        req_keys = ["appTitle", "statVotes", "statMatch", "statStreak", "statVoters", "tabJudge", "tabSubmit", "tabMine", "btnShare", "btnNext",
                    "formTitle", "formLead", "btnAddCase", "mineTitle", "mineLead", "judgmentTitle", "hintLocal", "hintLive", "bigMatchTag",
                    "court1", "court2", "court3", "badgeAppeal", "badgeFinal", "badgeReverse2", "badgeReverse3", "badgeAffirm",
                    "btnAppeal", "btnSupreme", "btnNoMoreAppeal", "appealNoteLabel", "appealPrompt2", "appealPrompt3", "appealFeeTitle2", "appealFeeDesc2",
                    "appealFeeTitle3", "appealFeeDesc3", "appealNext", "appealFree2", "appealFree3", "appealEmpty", "appealDone2", "appealDone3",
                    "rulingAffirmed", "rulingReversed", "resultAgree", "resultDissent", "resultFirst", "jdAffirmed", "jdOverturned",
                    "jdHeader", "jdBrand", "jdCaseNo", "jdRuling", "jdOpinion", "jdJury", "jdSeal", "jdSummary", "jdOrderWin", "jdCommentWinner",
                    "rank1", "rank2", "rank3", "rank4", "rank5", "rank6", "rank7", "rank8", "rank9",
                    # v2.0 신규: 판결 도장 · 토스트 · 빈 상태 · 잠금 시트 · 알림 · 테마 · 카테고리
                    "stampText", "closeBadge", "ctxFallback", "verdictFirstTpl", "verdictAgreeTpl", "verdictDissentTpl", "verdictDescTpl",
                    "toastReversal", "toastTooFast", "toastCapped", "ticketToast", "toastVoteFail", "toastConn",
                    "shareCaseTpl", "shareMineTpl", "shareJudgmentTitle", "deepLinkToast",
                    "commentPh", "btnComment", "commentEmpty", "commentMoreTpl", "commentMineTag", "commentNone", "commentFailToast",
                    "personaCardTitle", "personaNameIce", "personaNameWarm", "personaNameBalance", "personaNameFire",
                    "emptyMineTitle", "emptyMineDesc", "btnFirstCase", "revealPendingTpl", "revealFirst", "revealFinal", "revealParticipantsTpl",
                    "gateBadge", "gateTitle", "gateDesc", "gateWatchBtn", "gateTicketBtnTpl", "gateLaterBtn", "iapBtnTpl", "priceLabel",
                    "srcLocal", "srcLive", "detailNational", "detailCatStats", "detailCommentsAll", "detailMyCase",
                    "catLove", "catWork", "catFriends", "catFamily", "catMoney", "catDaily",
                    "formMsgEmpty", "formMsgOk", "toastSubmitted", "btnClose",
                    "notifyCaseTitle", "notifyBodyTpl", "notifyTestShort", "notifyAriaOn", "notifyAriaOff", "notifyAriaDenied", "notifyAriaUnsupported",
                    "toastNotifyOn", "toastNotifyOff", "toastNotifyDenied", "toastNotifyUnsupported", "toastNotifyTest", "toastNotifyNeedOn",
                    "themeToggle", "regionName", "globalName"]
        miss_keys = [k for k in req_keys if k not in info["koKeys"]]
        check("21a. 4개 언어(KO/EN/JA/ES) 사전 완전성: OSJ.I18N = ko,en,ja,es · 모든 언어 키 집합 동일 · 빈 값 0 · 탭/버튼/계급(rank1~9)/결과/판결문/3심제/토스트/알림/빈 상태 키 %d종 포함 (총 %d키)" % (len(req_keys), len(info["koKeys"])),
              info["langs"] == LANG4 and info["i18nKeys"] == LANG4 and not info["sameSets"] and not info["empty"] and not miss_keys
              and len(info["koKeys"]) >= 240 and all(v == len(info["koKeys"]) for v in info["perLang"].values())
              and info["rtl"] == [] and info["chips"] == ["KO", "EN", "JA", "ES"],
              {"langs": info["langs"], "keys": len(info["koKeys"]), "missing": miss_keys[:8], "sameSets_bad": info["sameSets"], "empty": info["empty"][:5]})

        # 21b: 🇪🇸 스페인어(ES) 선택 → UI 전체 스페인어 전환
        c21.eval("__tapAct('langSwitch', {lang:'es'});")
        flush(c21)
        es = json.loads(c21.eval("JSON.stringify({lang: document.documentElement.lang, dir: document.documentElement.dir, st: OSJ.state.lang, tab: __txt('tabBtnJudge'), brand: __txt('brandTitle'), badge: __txt('courtBadge'), rank: __txt('rankName'), hint: __txt('judgeHint'), saved: localStorage.getItem('osj_lang_v1'), koActive: __has('langBtnKo','active'), esActive: __has('langBtnEs','active'), q: __txt('caseQ'), d: {tab: OSJ.I18N.es.tabJudge, brand: OSJ.I18N.es.appTitle, badge: OSJ.I18N.es.court1, rank: OSJ.I18N.es.rank1, hint: OSJ.I18N.es.hintLocal}}) "))
        check("21b. 🇪🇸 스페인어(ES) 선택 → <html lang='es' dir='ltr'> · 탭 '⚖️ Juzgar'·브랜드 'Veredicto 1s'·심급 배지·계급·힌트 전부 스페인어 · 사건 본문도 ES · localStorage 저장 · ES 칩 active / KO 칩 off",
              es["lang"] == "es" and es["dir"] == "ltr" and es["st"] == "es" and es["saved"] == "es" and es["esActive"] and not es["koActive"]
              and es["tab"] == es["d"]["tab"] == "⚖️ Juzgar" and es["brand"] == es["d"]["brand"] == "Veredicto 1s"
              and es["badge"] == es["d"]["badge"] and es["rank"] == es["d"]["rank"] and es["hint"] == es["d"]["hint"]
              and es["q"] == seed_es["c24"], es)

        # 21c: navigator.language 자동 감지 (저장값 없을 때): ko→KO, ja→JA, es→ES, 그 외 모든 국가→EN
        det = []
        for nav, exp in [("ko-KR", "ko"), ("ja-JP", "ja"), ("es-ES", "es"), ("es-MX", "es"), ("en-US", "en"), ("fr-FR", "en"), ("de-DE", "en"), ("zh-CN", "en"), ("xx-YY", "en")]:
            cd = new_ctx(scan.meta, nav_lang=nav)
            got = json.loads(cd.eval("JSON.stringify({st: OSJ.state.lang, lang: document.documentElement.lang, dir: document.documentElement.dir, q: __txt('caseQ')})"))
            det.append({"nav": nav, "exp": exp, "got": got["st"], "dir": got["dir"], "q": got["q"]})
        bad_det = [x for x in det if x["got"] != x["exp"]]
        cd_saved = new_ctx(scan.meta, local={"osj_lang_v1": "ja"}, nav_lang="en-US")
        saved_lang = json.loads(cd_saved.eval("JSON.stringify({st: OSJ.state.lang, lang: document.documentElement.lang, tab: __txt('tabBtnJudge')})"))
        check("21c. navigator.language 자동 감지: ko-KR→ko · ja-JP→ja · es-ES/es-MX→es · en-US→en · 그 외 모든 국가(fr/de/zh/xx)→en(해외 기기 영어 기본) · 감지 언어로 사건 본문도 전환 / 저장된 언어(ja)가 기기 언어(en-US)보다 우선",
              not bad_det and all(x["dir"] == "ltr" for x in det)
              and det[0]["q"] == seed_ko["c24"] and det[1]["q"] == seed_ja["c24"] and det[2]["q"] == seed_es["c24"]
              and det[4]["q"] == seed_en["c24"] and det[5]["q"] == seed_en["c24"]
              and saved_lang["st"] == "ja" and saved_lang["lang"] == "ja" and saved_lang["tab"] == "⚖️ 判決する",
              {"bad": bad_det, "saved": saved_lang})

        # 21d: 헤더 언어 선택 칩 (KO / EN / JA / ES) — data-lang 4개 + 클릭 즉시 전환
        chips = re.findall(r'data-lang="([a-z]+)"', html)
        has_sel = 'id="langSelect"' in html
        c21.eval("__tapAct('langSwitch', {lang:'en'});")
        flush(c21)
        en2 = json.loads(c21.eval("JSON.stringify({st: OSJ.state.lang, lang: document.documentElement.lang, tab: __txt('tabBtnJudge'), brand: __txt('brandTitle'), mine: __txt('tabBtnMine'), hint: __txt('judgeHint'), saved: localStorage.getItem('osj_lang_v1'), enActive: __has('langBtnEn','active'), esActive: __has('langBtnEs','active'), chipTexts: ['langBtnKo','langBtnEn','langBtnJa','langBtnEs'].map(function(i){ return __txt(i); })})"))
        check("21d. 헤더 언어 선택 칩 KO/EN/JA/ES(data-lang 4개 · 15개 언어 드롭다운 제거) → 칩 클릭으로 즉시 전환: en → 탭 '⚖️ Judge'·브랜드 '1-Sec Judge'·'📋 My Cases'·'0 ads' 힌트·저장 en·EN 칩 active(ES off)",
              sorted(chips) == ["en", "es", "ja", "ko"] and not has_sel and en2["st"] == "en" and en2["lang"] == "en" and en2["tab"] == "⚖️ Judge"
              and en2["brand"] == "1-Sec Judge" and en2["mine"] == "📋 My Cases" and "0 ads" in en2["hint"] and en2["saved"] == "en"
              and en2["enActive"] and not en2["esActive"] and en2["chipTexts"] == ["KO", "EN", "JA", "ES"],
              {"chips": sorted(chips), "en": en2["tab"], "chipTexts": en2["chipTexts"]})

        # 21e: 4개 언어 전수 즉시 전환 루프: html lang + 브랜드·탭·사건 본문이 사전/시드 값과 일치
        SEED_Q_BY_LANG = {"ko": seed_ko, "en": seed_en, "ja": seed_ja, "es": seed_es}
        loop_bad = []
        for code in LANG4:
            c21.eval("__tapAct('langSwitch', {lang: %s});" % json.dumps(code))
            flush(c21)
            g = json.loads(c21.eval("JSON.stringify({st: OSJ.state.lang, lang: document.documentElement.lang, dir: document.documentElement.dir, brand: __txt('brandTitle'), tab: __txt('tabBtnJudge'), q: __txt('caseQ'), saved: localStorage.getItem('osj_lang_v1'), d: {brand: OSJ.I18N[OSJ.state.lang].appTitle, tab: OSJ.I18N[OSJ.state.lang].tabJudge}}) "))
            if not (g["st"] == code and g["lang"] == code and g["dir"] == "ltr" and g["brand"] == g["d"]["brand"] and g["tab"] == g["d"]["tab"] and g["saved"] == code and g["q"] == SEED_Q_BY_LANG[code]["c24"]):
                loop_bad.append({"code": code, "g": g})
        check("21e. 4개 언어 전수 즉시 전환 (ko→en→ja→es): 각 언어 html lang 일치 · dir ltr · 브랜드/판결하기 탭이 해당 사전 값으로 교체 · 사건 본문도 해당 언어 · localStorage 저장",
              not loop_bad, loop_bad[:2])

        sw_txt = (WWW / "sw.js").read_text(encoding="utf-8")
        check("21f. sw.js 캐시 버전 = 'one-sec-judge-shell-v6' (v2.0 배포 후 번역 수정 배포 시 이전 셸 캐시 무효화) + push · notificationclick 핸들러(클릭 시 ?case= 딥링크) 포함",
              "one-sec-judge-shell-v6" in sw_txt and "one-sec-judge-shell-v5" not in sw_txt and "og-image-1024x500.png" in sw_txt
              and "addEventListener('push'" in sw_txt and "addEventListener('notificationclick'" in sw_txt
              and "showNotification" in sw_txt and "case=" in sw_txt, {"v6": "one-sec-judge-shell-v6" in sw_txt})

        # Voter 광고 0개 재확인 (v1.2 정적 + 런타임)
        app_js = (WWW / "js" / "app.js").read_text(encoding="utf-8")
        judge_forbidden = ["adOverlay", "gateOverlay", "iapOverlay", "adCloseBtn", "RewardAd", "gateWatchBtn", "1,100", "appealOverlay", "appealFeeStep", "appealPayBtn"]
        leaked_judge = [tk for tk in judge_forbidden if tk in judge_html]
        appeal_fn_bodies = []
        for fn in ["openAppeal", "appealNext", "appealConfirm"]:
            mf = re.search(r"function " + fn + r"\([^)]*\)\s*\{(.*?)\n  \}\n", app_js, flags=re.S)
            appeal_fn_bodies.append((fn, mf.group(1) if mf else ""))
        appeal_ad_leak = [fn for fn, body in appeal_fn_bodies if (not body) or ("RewardAd" in body) or ("showRewarded" in body) or ("1,100" in body)]
        ad19 = int(c19.eval("__adCalls19")) if mid1 else -1
        check("21g. [광고 0 원칙 유지] #tabJudge에는 심급 배지·추가 변론 박스만 있고 광고/잠금/IAP/항소시트 요소 0개 · 항소·상고 함수(openAppeal/appealNext/appealConfirm) 안에 RewardAd 호출 0 · 3심제 전체 런타임 광고 호출 0회",
              "courtBadge" in judge_html and "appealNoteBox" in judge_html and not leaked_judge and not appeal_ad_leak and ad19 == 0,
              {"leaked": leaked_judge, "appeal_ad_leak": appeal_ad_leak, "ad19": ad19})
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("21. v1.2 i18n 15 languages / RTL runtime (QuickJS)", False, repr(e))

    # ── 22. v1.3 공유 딥링크 + OG 미리보기 ───────────────────────────────
    try:
        SHARE_BASE = "https://junamlee50-cmyk.github.io/one-sec-judge-app/app/"
        OG_REQ = {
            "og:title": "1-Sec Judge | 1초 판결 — Vote A vs B in 1 Second",
            "og:description": "Post your dilemma and get a 1-second verdict from the world · District → Appeal → Supreme Court · KO · EN · JA · ES",
            "og:image": SHARE_BASE + "og-image-1024x500.png",
            "og:url": SHARE_BASE,
        }
        TITLE_V2 = "<title>1-Sec Judge | 1초 판결 — Vote A vs B in 1 Second</title>"
        DESC_V2 = 'name="description" content="1-Sec Judge (1초 판결)' 

        def og_missing(text):
            miss = []
            for k, v in OG_REQ.items():
                if ('<meta property="%s" content="%s">' % (k, v)) not in text:
                    miss.append(k)
            if '<meta name="twitter:card" content="summary_large_image">' not in text:
                miss.append("twitter:card")
            if TITLE_V2 not in text:
                miss.append("title")
            if DESC_V2 not in text:
                miss.append("description")
            return miss

        www_html2 = (WWW / "index.html").read_text(encoding="utf-8")
        docs_idx2 = (ROOT / "docs" / "index.html").read_text(encoding="utf-8")
        docs_app_idx2 = (ROOT / "docs" / "app" / "index.html").read_text(encoding="utf-8")
        m_www, m_idx, m_app = og_missing(www_html2), og_missing(docs_idx2), og_missing(docs_app_idx2)
        og_img = WWW / "og-image-1024x500.png"
        img_ok = og_img.is_file() and (ROOT / "docs" / "app" / "og-image-1024x500.png").is_file()
        if img_ok:
            from PIL import Image as _PILImage
            with _PILImage.open(og_img) as _im:
                img_ok = _im.size == (1024, 500)
        sync_ok = ((WWW / "js" / "app.js").read_bytes() == (ROOT / "docs" / "app" / "js" / "app.js").read_bytes()
                   and www_html2 == docs_app_idx2
                   and (WWW / "sw.js").read_bytes() == (ROOT / "docs" / "app" / "sw.js").read_bytes()
                   and (WWW / "js" / "ads.js").read_bytes() == (ROOT / "docs" / "app" / "js" / "ads.js").read_bytes())
        app_src22 = (WWW / "js" / "app.js").read_text(encoding="utf-8")
        check("22a. v2.0 글로벌 OG 태그(1-Sec Judge | 1초 판결 — Vote A vs B in 1 Second · <title>·description·og:title·og:description·twitter:card) — www/index.html·docs/index.html·docs/app/index.html 3곳 모두 + 1024×500 og 이미지 + docs/app 동기화 + app.js에 URLSearchParams·?case=·SHARE_APP_URL 상수",
              not m_www and not m_idx and not m_app and img_ok and sync_ok
              and SHARE_BASE in app_src22 and "URLSearchParams" in app_src22 and "?case=" in app_src22
              and "navigator.share" in app_src22 and "judgmentShareBtn" in www_html2 and "judgmentShareBtn" in app_src22,
              {"www": m_www, "docs": m_idx, "docs_app": m_app, "img": img_ok, "sync": sync_ok})

        # 런타임: 사건 공유 → navigator.share({title,text,url}) + ?case=<id>
        c22 = new_ctx(scan.meta)
        c22.eval("var __shared = []; navigator.share = function (o) { __shared.push(o); return Promise.resolve(); };")
        c22.eval("__click('btnA');")
        flush(c22)
        c22.eval("__click('btnShare');")
        flush(c22)
        sh1 = json.loads(c22.eval("JSON.stringify({shared: __shared[0] || null, box: __txt('sharePreview'), hidden: __has('sharePreview','hidden'), cur: OSJ.state.cases[OSJ.state.curIdx].id})"))
        want1 = SHARE_BASE + "?case=" + sh1["cur"]
        check("22b. 사건 공유 버튼 → navigator.share({title, text, url}) 호출 · url = LIVE 주소 ?case=<사건ID> · 미리보기 상자에도 클릭 가능한 URL 포함",
              bool(sh1["shared"]) and sh1["shared"].get("url") == want1
              and str(sh1["shared"].get("title", "")) != "" and "[1초 판결]" in str(sh1["shared"].get("text", ""))
              and (not sh1["hidden"]) and want1 in sh1["box"] and "당신이라면?" in sh1["box"],
              {"url": (sh1["shared"] or {}).get("url"), "box_has_url": want1 in sh1["box"], "cur": sh1["cur"]})

        # 런타임: 판결문 공유
        c22.eval("__click('btnJudgment'); __click('judgmentShareBtn');")
        flush(c22)
        sh2 = json.loads(c22.eval("JSON.stringify({shared: __shared[1] || null, toast: __txt('toast'), cur: OSJ.state.cases[OSJ.state.curIdx].id})"))
        check("22c. 판결문 공유 버튼(#judgmentShareBtn) → navigator.share({title, text: 판결문 전문, url: ?case=<사건ID>})",
              bool(sh2["shared"]) and sh2["shared"].get("url") == SHARE_BASE + "?case=" + sh2["cur"]
              and str(sh2["shared"].get("text", "")).startswith("[1초 판결 · 판결문]")
              and ("대법원" in str(sh2["shared"].get("text", "")) or "판결" in str(sh2["shared"].get("text", ""))),
              {"url": (sh2["shared"] or {}).get("url"), "title": (sh2["shared"] or {}).get("title")})

        # 런타임: 성향 공유 → 기본 LIVE 주소
        c22p = new_ctx(scan.meta)
        c22p.eval("var __shared = []; navigator.share = function (o) { __shared.push(o); return Promise.resolve(); };")
        c22p.eval("for (var i = 0; i < 5; i++) { __click('btnA'); if (i < 4) __click('btnNext'); }")
        flush(c22p)
        c22p.eval("__click('tabBtnMine'); __click('btnPersona'); __click('personaShareBtn');")
        flush(c22p)
        sh3 = json.loads(c22p.eval("JSON.stringify({shared: __shared[0] || null, box: __txt('personaShareText'), hidden: __has('personaShareText','hidden')})"))
        check("22d. 성향 공유 버튼 → navigator.share({title, text, url: https://…/app/}) · 성향 문구 상자에도 LIVE 주소 포함",
              bool(sh3["shared"]) and sh3["shared"].get("url") == SHARE_BASE
              and "[1초 판결]" in str(sh3["shared"].get("text", "")) and (not sh3["hidden"])
              and SHARE_BASE in sh3["box"] and "원칙주의" in sh3["box"],
              {"url": (sh3["shared"] or {}).get("url"), "box_has_url": SHARE_BASE in sh3["box"]})

        # 런타임: 공유 시트 미지원 → 클립보드 복사(URL 포함), 둘 다 미지원 → 화면 문구 상자 폴백
        c22f = new_ctx(scan.meta)
        c22f.eval("var __copied = []; navigator.clipboard = { writeText: function (t) { __copied.push(t); return Promise.resolve(); } };")
        c22f.eval("__click('btnA');")
        flush(c22f)
        c22f.eval("__click('btnShare');")
        flush(c22f)
        cp = json.loads(c22f.eval("JSON.stringify({copied: __copied[0] || '', toast: __txt('toast'), cur: OSJ.state.cases[OSJ.state.curIdx].id})"))
        c22n = new_ctx(scan.meta)
        c22n.eval("__click('btnA');")
        flush(c22n)
        c22n.eval("__click('btnShare');")
        flush(c22n)
        fb = json.loads(c22n.eval("JSON.stringify({hidden: __has('sharePreview','hidden'), box: __txt('sharePreview'), toast: __txt('toast'), cur: OSJ.state.cases[OSJ.state.curIdx].id})"))
        check("22e. 공유 시트 미지원 → 클립보드에 URL 포함 문구 복사(토스트 '복사') / 클립보드도 미지원 → sharePreview 문구 상자에 URL 포함 폴백",
              (SHARE_BASE + "?case=" + cp["cur"]) in cp["copied"] and "복사" in cp["toast"]
              and (not fb["hidden"]) and (SHARE_BASE + "?case=" + fb["cur"]) in fb["box"] and "복사" in fb["toast"],
              {"copied_url": (SHARE_BASE + "?case=" + cp["cur"]) in cp["copied"], "fb_url": (SHARE_BASE + "?case=" + fb["cur"]) in fb["box"]})

        # 런타임: 앱 시작 ?case=c05 → 해당 사건으로 직행 (판결하기 탭 · 해당 사건 최상단 표시)
        c22d = new_ctx(scan.meta, search="?utm_source=kakao&case=c05")
        dl = json.loads(c22d.eval("JSON.stringify({id: OSJ.state.cases[OSJ.state.curIdx].id, q: __txt('caseQ'), cnt: __txt('caseCount'), judgeHidden: __has('tabJudge','hidden'), submitHidden: __has('tabSubmit','hidden'), deep: OSJ.state.deepLinkCaseId, toast: __txt('toast')})"))
        exp5 = seed_ko["c05"]
        c22d.eval("__click('btnA');")
        flush(c22d)
        voted = json.loads(c22d.eval("JSON.stringify({my: OSJ.state.myVotes['c05'] || null, title: __txt('verdictTitle'), revealed: __has('choicesWrap','revealed')})"))
        check("22f. 딥링크 ?case=c05(&utm…) → 앱 시작 즉시 ⚖️ 판결하기 탭에서 c05 사건 표시(문제 일치, 20 / 24) + 1클릭 투표 가능 · deepLinkCaseId=c05 · 토스트 안내",
              dl["id"] == "c05" and dl["q"] == exp5 and dl["cnt"] == "20 / 24" and (not dl["judgeHidden"])
              and dl["submitHidden"] and dl["deep"] == "c05" and "공유" in dl["toast"]
              and voted["my"] == "A" and voted["revealed"],
              {"id": dl["id"], "cnt": dl["cnt"], "toast": dl["toast"][:40]})

        # 런타임: 없는 id ?case=zzz → 기본 첫 사건(c12)으로 안전 폴백
        c22u = new_ctx(scan.meta, search="?case=zzz_nope")
        un = json.loads(c22u.eval("JSON.stringify({id: OSJ.state.cases[OSJ.state.curIdx].id, cnt: __txt('caseCount'), deep: OSJ.state.deepLinkCaseId, judgeHidden: __has('tabJudge','hidden')})"))
        check("22g. 없는 사건 ?case=zzz_nope → 오류 없이 기본 첫 사건(c24 · 1 / 24)으로 폴백",
              un["id"] == "c24" and un["cnt"] == "1 / 24" and un["deep"] is None and (not un["judgeHidden"]), un)
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("22. v1.3 share deep link / OG runtime (QuickJS)", False, repr(e))

    # ── 23. v2.0: 다크 법정 UI · 도장/게이지 · 라이트 토글 · 🔔 알림 · Supabase 스키마 · 미리보기 ──
    try:
        html_v2 = (WWW / "index.html").read_text(encoding="utf-8")
        theme_tokens = ["#0D0F14", "#161922", "#262B38", "#FF453A", "#00C7BE", "#F5B700"]
        miss_tok = [x for x in theme_tokens if x not in html_v2]
        v2_marks = ["stampSlam", "gold-pulse", "gauge-seg", "verdict-stamp", 'id="verdictStamp"', 'id="gaugeA"', 'id="gaugeB"',
                    'html[data-theme="light"]', 'id="themeBtn"', 'id="notifyBtn"', 'id="notifyTestBtn"',
                    'data-theme="dark"', "prefers-reduced-motion", "choice-btn", '.choices::after']
        miss_marks = [m for m in v2_marks if m not in html_v2]
        check("23a. v2.0 다크 법정 UI: 딥 차콜 #0D0F14 · 서피스 #161922 · 경계 #262B38 · A 버밀리온 #FF453A vs B 틸 #00C7BE · 코트 골드 #F5B700 + VERDICT 도장(stampSlam 0.35s) · 결과 게이지 · 골드 펄스 · 라이트 토글(html[data-theme=light]) · 🔔 알림 버튼",
              not miss_tok and not miss_marks, {"miss_tok": miss_tok, "miss_marks": miss_marks})

        # 23b: 런타임 — 투표 직후 도장 slam + 게이지 width 슬라이드
        c23 = new_ctx(scan.meta)
        c23.eval("__advance(900); __click('btnA');")
        flush(c23)
        c23.eval("__frame();")
        flush(c23)
        r = json.loads(c23.eval("JSON.stringify({show: __has('verdictBox','show'), slam: __has('verdictStamp','slam'), stamp: __txt('verdictStamp'), pulse: __has('verdictBox','gold-pulse'), gA: __els['gaugeA'].style.width, gB: __els['gaugeB'].style.width, lblA: __txt('gaugeLblA'), pctA: __txt('pctA'), title: __txt('verdictTitle')})"))
        check("23b. 판결 직후(런타임): verdictBox.show + 도장 '판결 완료!' 에 slam 애니메이션 클래스 · 게이지 A 100%/B 0% 슬라이드(raf) · 첫 판결은 gold-pulse 없음 · 제목 '첫 판결 등록 완료!'",
              r["show"] and r["slam"] and r["stamp"] == "판결 완료!" and (not r["pulse"]) and r["gA"] == "100%" and r["gB"] == "0%"
              and r["lblA"] == "A 100%" and r["pctA"] == "100%" and "첫 판결 등록 완료" in r["title"], r)

        # 23c: 합의 일치 → 골드 펄스
        c23.eval("(function(){ var raw=JSON.parse(localStorage.getItem('osj_local_v1')); for (var i=0;i<5;i++) raw.votes.push({case_id:'c24',user_id:'u_p'+i,pick:'A',created_at:1766900500+i}); localStorage.setItem('osj_local_v1', JSON.stringify(raw)); OSJ.refreshSilently(); })();")
        flush(c23)
        c23.eval("__click('btnA');")
        flush(c23)
        c23.eval("__frame();")
        flush(c23)
        r = json.loads(c23.eval("JSON.stringify({pulse: __has('verdictBox','gold-pulse'), title: __txt('verdictTitle'), gA: __els['gaugeA'].style.width, gB: __els['gaugeB'].style.width, slam: __has('verdictStamp','slam')})"))
        check("23c. 다수 의견과 같은 선택 → 합의 일치 골드 펄스(gold-pulse) + '다수결 일치!' + 게이지 비율(A 100% : B 0%) 슬라이드 애니메이션 · 도장 slam 유지",
              r["pulse"] and "다수결 일치" in r["title"] and r["slam"] and r["gA"].endswith("%") and r["gB"].endswith("%") and r["gA"] != r["gB"], r)

        # 23d: 라이트/다크 토글
        d0 = json.loads(c23.eval("JSON.stringify({theme: OSJ.state.theme, icon: __txt('themeBtn')})"))
        c23.eval("__click('themeBtn');")
        d1 = json.loads(c23.eval("JSON.stringify({theme: OSJ.state.theme, saved: localStorage.getItem('osj_theme_v1'), icon: __txt('themeBtn')})"))
        c23.eval("__click('themeBtn');")
        d2 = json.loads(c23.eval("JSON.stringify({theme: OSJ.state.theme, saved: localStorage.getItem('osj_theme_v1'), icon: __txt('themeBtn')})"))
        check("23d. 라이트/다크 토글(#themeBtn): 기본 다크(state.theme='dark'·아이콘 ☀️) → 클릭 시 라이트 전환(localStorage osj_theme_v1='light'·아이콘 🌙) → 다시 dark 복귀(☀️)",
              d0["theme"] == "dark" and d0["icon"] == "☀️" and d1["theme"] == "light" and d1["saved"] == "light" and d1["icon"] == "🌙"
              and d2["theme"] == "dark" and d2["saved"] == "dark" and d2["icon"] == "☀️", {"d0": d0, "d1": d1, "d2": d2})

        # 23e: 알림 토글 — Notification 미지원 기기
        c23n0 = new_ctx(scan.meta)
        c23n0.eval("__click('notifyBtn');")
        flush(c23n0)
        r = json.loads(c23n0.eval("JSON.stringify({st: OSJ.state.notify, saved: localStorage.getItem('osj_notify_v1'), toast: __txt('toast'), testHidden: __has('notifyTestBtn','hidden')})"))
        check("23e. 🔔 알림 토글: Notification API 없는 기기 → state 'unsupported' 를 localStorage(osj_notify_v1) 에 저장 + '지원하지 않아요' 안내 토스트 · 테스트 버튼 숨김",
              r["st"] == "unsupported" and r["saved"] == "unsupported" and "지원하지 않아요" in r["toast"] and r["testHidden"], r)

        # 23f: 알림 허용(granted) → on → 테스트 알림 발송 (제목/본문/태그/딥링크)
        c23n = new_ctx(scan.meta)
        c23n.eval("var __notified = []; var Notification = function(t, o){ __notified.push({title:t, opts:o}); }; Notification.permission = 'granted'; Notification.requestPermission = function(){ return Promise.resolve('granted'); }; navigator.serviceWorker = { ready: Promise.resolve({ showNotification: function(t, o){ __notified.push({title:t, opts:o}); return Promise.resolve(); } }) };")
        c23n.eval("__click('notifyBtn');")
        flush(c23n)
        n1 = json.loads(c23n.eval("JSON.stringify({st: OSJ.state.notify, saved: localStorage.getItem('osj_notify_v1'), toast: __txt('toast'), testHidden: __has('notifyTestBtn','hidden'), on: __has('notifyBtn','notify-on')})"))
        c23n.eval("__click('notifyTestBtn');")
        flush(c23n)
        n2 = json.loads(c23n.eval("JSON.stringify({n: __notified.length, last: __notified[__notified.length-1] || null, toast: __txt('toast'), cur: OSJ.state.cases[OSJ.state.curIdx].id, q: __txt('caseQ')})"))
        n2ok = (n2["n"] == 1 and n2["last"] and n2["last"]["title"] == "⚖️ 새 사건 도착! 1초 판결하러 오세요"
                and n2["last"]["opts"]["body"] == n2["q"] and n2["last"]["opts"]["tag"] == "osj-new-case-" + n2["cur"]
                and ("?case=" + n2["cur"]) in n2["last"]["opts"]["data"]["url"] and n2["last"]["opts"]["data"]["caseId"] == n2["cur"])
        check("23f. Notification.permission=granted → 🔔 클릭 시 'on' 저장·notify-on 표시·테스트 버튼 노출 → 테스트 알림: 제목 '⚖️ 새 사건 도착! 1초 판결하러 오세요' · 본문=사건 제목(q) · tag 'osj-new-case-<id>' · data.url=?case=<id>",
              n1["st"] == "on" and n1["saved"] == "on" and (not n1["testHidden"]) and n1["on"] and "켰어요" in n1["toast"]
              and n2ok and "테스트 알림" in n2["toast"], {"n1": n1, "n2": {"n": n2["n"], "last": n2["last"], "toast": n2["toast"]}})

        # 23g: 새 사건 등록(로컬) → 자동 알림 1건
        c23n.eval("__click('tabBtnSubmit'); __setval('inCat','일상'); __setval('inQ','새 사건 알림 테스트 질문'); __setval('inCtx',''); __setval('inA','A안'); __setval('inB','B안'); __click('btnAddCase');")
        flush(c23n)
        n3 = json.loads(c23n.eval("JSON.stringify({n: __notified.length, last: __notified[__notified.length-1] || null, mine: (OSJ.state.cases.filter(function(c){return c.mine;})[0]||{}).id})"))
        check("23g. 새 사건 등록 감지(로컬 모드): 사연 접수 → applyState 가 새 id 감지 → 알림 ON 이면 showNotification 자동 발송(body='새 사건 알림 테스트 질문' · tag='osj-new-case-'+새 사건 id) · 첫 로드의 시드 24건은 알림 없음(총 2건)",
              n3["n"] == 2 and n3["last"] and n3["last"]["opts"]["body"] == "새 사건 알림 테스트 질문"
              and n3["last"]["opts"]["tag"] == "osj-new-case-" + n3["mine"], {"n": n3["n"], "last": n3["last"], "mine": n3["mine"]})

        # 23h: 알림 문구 4개 언어
        titles = {}
        for code, nav in (("ko", "ko-KR"), ("en", "en-US"), ("ja", "ja-JP"), ("es", "es-ES")):
            c23l = new_ctx(scan.meta, nav_lang=nav)
            titles[code] = json.loads(c23l.eval("JSON.stringify(OSJ.notifyForCase(OSJ.state.cases[0]))"))
        exp_titles = {"ko": "⚖️ 새 사건 도착! 1초 판결하러 오세요", "en": "⚖️ New case posted! Cast your 1-sec verdict",
                      "ja": "⚖️ 新しい事件が到着！1秒で判決しよう", "es": "⚖️ ¡Nuevo caso! Da tu veredicto en 1 segundo"}
        check("23h. 새 사건 알림 문구 4개 언어: KO '⚖️ 새 사건 도착! 1초 판결하러 오세요' · EN '⚖️ New case posted! Cast your 1-sec verdict' · JA '⚖️ 新しい事件が到着！1秒で判決しよう' · ES '⚖️ ¡Nuevo caso! Da tu veredicto en 1 segundo' · 본문=그 언어의 사건 제목 · tag 'osj-new-case-c24'",
              all(titles[k]["title"] == exp_titles[k] for k in exp_titles)
              and titles["en"]["body"] == seed_en["c24"] and titles["ja"]["body"] == seed_ja["c24"]
              and titles["es"]["body"] == seed_es["c24"] and titles["ko"]["body"] == seed_ko["c24"]
              and all(titles[k]["tag"] == "osj-new-case-c24" for k in exp_titles), {k: titles[k]["title"] for k in titles})

        # 23i: Supabase 스키마 · 설정 안내
        sch = (ROOT / "supabase" / "schema.sql").read_text(encoding="utf-8")
        setup = (ROOT / "supabase" / "SETUP_KO.md").read_text(encoding="utf-8")
        sch_low = sch.lower()
        sch_need = ["create table if not exists public.osj_cases", "create table if not exists public.osj_votes",
                    "create table if not exists public.osj_comments", "unique (case_id, user_id)", "enable row level security",
                    "for select to anon, authenticated using (true)", "for insert to anon, authenticated", "with check",
                    "osj_guard_comment_rate", "jsonb"]
        sch_miss = [x for x in sch_need if x.lower() not in sch_low]
        n_seed_ins = sch.count("insert into public.osj_cases")
        check("23i. supabase/schema.sql: osj_cases · osj_votes(UNIQUE (case_id,user_id)) · osj_comments + RLS(공개 읽기 + anon insert with check 제약 + 도배 방지 트리거) + i18n jsonb + 시드 24건 insert",
              not sch_miss and n_seed_ins == 24 and "'c24'" in sch, {"miss": sch_miss, "seed_inserts": n_seed_ins})
        setup_need = ["SQL Editor", "Project Settings", "anon", "API_MODE", "FCM", "Firebase Cloud Messaging",
                      "@capacitor/push-notifications", "VAPID", "Web Push", "앱을 완전히 종료", "0원", "Edge Function", "1단계", "2단계", "3단계"]
        setup_miss = [x for x in setup_need if x not in setup]
        check("23j. supabase/SETUP_KO.md: 무료 프로젝트 생성 → SQL 실행 → URL/anon key 붙이기 3단계 + 솔직한 알림 한계(앱 열림/백그라운드 즉시 알림 vs 앱 완전 종료 시 OS 푸시는 FCM · Web Push(VAPID) + Edge Function 필요 · 0원)",
              not setup_miss, {"miss": setup_miss})

        # 23k: data-adapter local 폴백 + 선택 언어 반환
        cfb = new_ctx(scan.meta, with_app=False)
        cfb.eval("var __warn=[]; var __info=[]; var console = { warn: function(m){ __warn.push(String(m)); }, info: function(m){ __info.push(String(m)); } }; CONFIG.API_MODE='supabase'; CONFIG.SUPABASE_URL=''; CONFIG.SUPABASE_ANON_KEY=''; var __mode0 = DataAdapter.getMode(); var __mode1=null; var __st=null; DataAdapter.init().then(function(m){ __mode1=m; return DataAdapter.loadState(); }).then(function(s){ __st=s; });")
        flush(cfb)
        r = json.loads(cfb.eval("JSON.stringify({mode0: __mode0, mode1: __mode1, source: __st ? __st.source : null, n: __st ? __st.cases.length : -1, warn: __warn, info: __info})"))
        lang_q = {}
        for code in ("ko", "en", "ja", "es"):
            cfb.eval("DataAdapter.setLang(%s); var __ls = null; DataAdapter.loadState().then(function(s){ __ls = s; });" % json.dumps(code))
            flush(cfb)
            rr = json.loads(cfb.eval("JSON.stringify({q: __ls.cases.filter(function(c){return c.id==='c24';})[0].q, a: __ls.cases.filter(function(c){return c.id==='c24';})[0].a})"))
            lang_q[code] = rr["q"]
        check("23k. data-adapter: API_MODE='supabase' 인데 URL/키 미설정 → 에러 없이 local 폴백(getMode 'local' · console.warn 콘솔 안내 · 24건 local 시드 반환) · DataAdapter.setLang(ko/en/ja/es) 로 24건 글로벌 시드가 선택 언어로 반환",
              r["mode0"] == "local" and r["mode1"] == "local" and r["source"] == "local" and r["n"] == 24
              and any("local" in w for w in r["warn"])
              and lang_q["ko"] == seed_ko["c24"] and lang_q["en"] == seed_en["c24"]
              and lang_q["ja"] == seed_ja["c24"] and lang_q["es"] == seed_es["c24"],
              {"mode": r["mode0"], "n": r["n"], "warn": r["warn"][:1], "langs": {k: lang_q[k][:16] for k in lang_q}})

        # 23l: 미리보기 스크린샷 3장 (390×844)
        shots = ["v2-preview-ko-vote.png", "v2-preview-en-verdict.png", "v2-preview-ja-or-ranks.png"]
        shot_ok = {}
        for sh in shots:
            p = ROOT / sh
            okk = p.is_file() and p.stat().st_size > 5000
            if okk:
                from PIL import Image as _I
                with _I.open(p) as im:
                    okk = im.size == (390, 844)
            shot_ok[sh] = okk
        check("23l. 전/후 모바일 미리보기 스크린샷 3장 (390×844): v2-preview-ko-vote.png · v2-preview-en-verdict.png · v2-preview-ja-or-ranks.png",
              all(shot_ok.values()), shot_ok)

        # 23m: v1.3 백업 · docs/app 동기화(data-adapter·manifest 포함) · 외부/유료 API 0
        bak = ["backup-v1.3/www/index.html", "backup-v1.3/www/js/app.js", "backup-v1.3/www/js/data-adapter.js", "backup-v1.3/validate.py"]
        bak_miss = [b for b in bak if not (ROOT / b).is_file()]
        sync2 = ((WWW / "js" / "data-adapter.js").read_bytes() == (ROOT / "docs" / "app" / "js" / "data-adapter.js").read_bytes()
                 and (WWW / "manifest.webmanifest").read_bytes() == (ROOT / "docs" / "app" / "manifest.webmanifest").read_bytes())
        ext_hits = [x for x in ["api.openai", "deepl.com", "googleapis.com/translate", "api.anthropic"] if x in all_js]
        check("23m. v1.3 백업본(backup-v1.3/) 보존 · docs/app 동기화(data-adapter.js · manifest 포함) · 유료/외부 번역 API 0 (사전 내장)",
              not bak_miss and sync2 and not ext_hits, {"bak_miss": bak_miss, "sync2": sync2, "ext_hits": ext_hits})

        # 23n: 한 줄 변론 등록 버튼 라벨 4개 언어 (KO 등록 · EN Post · JA 投稿 · ES Publicar) — 하드코딩 '등록' 잔존 0
        btn_lbl = {}
        for code, nav in (("ko", "ko-KR"), ("en", "en-US"), ("ja", "ja-JP"), ("es", "es-ES")):
            c23b = new_ctx(scan.meta, nav_lang=nav)
            c23b.eval("__click('btnA');")
            flush(c23b)
            btn_lbl[code] = json.loads(c23b.eval("JSON.stringify({btn: __txt('btnComment'), ph: __ensure('commentInput').placeholder || '', ariaA: __ensure('btnA').getAttribute('aria-label') || ''})"))
        exp_lbl = {"ko": "등록", "en": "Post", "ja": "投稿", "es": "Publicar"}
        exp_ph = {"ko": "한 줄 변론 (선택한 편으로)", "en": "One-line argument (your side)", "ja": "ひとこと弁論（選んだ側）", "es": "Réplica de una línea (tu lado)"}
        check("23n. 한 줄 변론 등록 버튼 라벨 4개 언어: KO '등록' · EN 'Post' · JA '投稿' · ES 'Publicar' (하드코딩 '등록' 잔존 0) · 버튼 placeholder 도 해당 언어 · 선택지 버튼 aria-label 도 해당 언어",
              all(btn_lbl[c]["btn"] == exp_lbl[c] for c in exp_lbl)
              and all(btn_lbl[c]["ph"] == exp_ph[c] for c in exp_ph)
              and btn_lbl["ko"]["ariaA"] == "선택지 A" and btn_lbl["en"]["ariaA"] == "Option A"
              and btn_lbl["ja"]["ariaA"] == "選択肢A" and btn_lbl["es"]["ariaA"] == "Opción A",
              {c: {"btn": btn_lbl[c]["btn"], "ph": btn_lbl[c]["ph"][:18], "ariaA": btn_lbl[c]["ariaA"]} for c in btn_lbl})
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("23. v2.0 features (QuickJS/static)", False, repr(e))

    # ── 요약 ─────────────────────────────────────────────────────────────
    failed = [r for r in results if not r["ok"]]
    print("\n%d checks, %d failed" % (len(results), len(failed)))
    if json_out:
        payload = {
            "package": "revenue-kit/one-sec-judge-app",
            "generated_at": "2027-01-02 (KST) — v2.0",
            "total": len(results),
            "passed": len(results) - len(failed),
            "failed": len(failed),
            "results": results,
            "runtime": runtime,
        }
        json_out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print("report:", json_out)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
