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


def new_ctx(meta, local=None, session=None, with_app=True):
    import quickjs
    ctx = quickjs.Context()
    shim = (SHIM_JS
            .replace("__HTML_META__", json.dumps(json.dumps(meta)))
            .replace("__INIT_LOCAL__", json.dumps(json.dumps(local or {})))
            .replace("__INIT_SESSION__", json.dumps(json.dumps(session or {}))))
    ctx.eval(shim)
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

    # ── 6. 시드 12건 == app.py SEED_CASES ───────────────────────────────
    py_seed = None
    try:
        tree = ast.parse(APP_PY.read_text(encoding="utf-8"))
        for node in tree.body:
            if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "SEED_CASES" for t in node.targets):
                py_seed = [list(r) for r in ast.literal_eval(node.value)]
    except Exception as e:  # noqa
        check("6. read mini-apps/one-sec-judge/app.py SEED_CASES", False, repr(e))
    seed_js = None
    try:
        import quickjs
        c0 = quickjs.Context()
        c0.eval((WWW / "js" / "data-adapter.js").read_text(encoding="utf-8"))
        seed_js = json.loads(c0.eval("JSON.stringify(DataAdapter.SEED_CASES)"))
    except Exception as e:  # noqa
        check("6. read data-adapter.js SEED_CASES", False, repr(e))
    check("6. 12 seed cases identical to app.py SEED_CASES (verbatim)",
          py_seed is not None and seed_js is not None and len(py_seed) == 12 and py_seed == seed_js,
          {"app_py": len(py_seed or []), "adapter": len(seed_js or [])})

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
            "JSON.stringify({n: OSJ.state.cases.length, first: OSJ.state.cases[0].id, last: OSJ.state.cases[11].id, q: __txt('caseQ'), cat: __txt('caseCat'), count: __txt('caseCount'), hint: __txt('judgeHint'), voters: __txt('statVoters'), tier: __txt('tierChip')})"))
        r = runtime["initial"]
        check("10a. initial load: 12 seed cases, ORDER BY created_at DESC → c12 first, 1 / 12",
              r["n"] == 12 and r["first"] == "c12" and r["last"] == "c01" and r["count"] == "1 / 12" and r["q"] == py_seed[11][2] and r["voters"] == "0", r)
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
        check("10d. next case (2 / 12, c11) → tap B → 2 votes, tier 열혈 배심원, still 0 ad calls",
              r1["count"] == "2 / 12" and r1["q"] == py_seed[10][2] and r2["pctB"] == "100%" and r2["votes"] == "2"
              and r2["tier"] == "열혈 배심원" and r2["match"] == "100%" and r2["streak"] == "2" and r2["adCalls"] == 0, {"next": r1, "after": r2})

        # 10e: 한 줄 변론
        ctx.eval("__setval('commentInput', '이건 B가 맞지'); __click('btnComment');")
        flush(ctx)
        r = json.loads(ctx.eval("JSON.stringify({html: __html('commentList'), n: (OSJ.state.commentsMap['c11']||[]).length, input: __val('commentInput'), adCalls: __adCalls})"))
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
        need = ["전국 결과", "총 3표", "67%", "33%", "A안 67%", "유형별 통계", "직장", "내 사건", "댓글 전체", "2개",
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
        check("11f. API_MODE switch back to 'local' → 12 seeds from localStorage, 0 network requests",
              r["n"] == 12 and r["source"] == "local" and r["reqs"] == 0, r)
    except Exception as e:  # noqa
        import traceback
        traceback.print_exc()
        check("11. Supabase adapter runtime (QuickJS)", False, repr(e))

    # ── 요약 ─────────────────────────────────────────────────────────────
    failed = [r for r in results if not r["ok"]]
    print("\n%d checks, %d failed" % (len(results), len(failed)))
    if json_out:
        payload = {
            "package": "revenue-kit/one-sec-judge-app",
            "generated_at": "2026-12-28 (KST)",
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
