
/* Interfejs aplikacji. Stan w S, widok renderowany z szablonów, zdarzenia przez data-act. */
(() => {
  const E = Engine;
  const F = E.fmt;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const parseNum = (v) => { const s = String(v ?? "").trim().replace(",", "."); if (!s) return null; const n = Number(s); return isFinite(n) ? n : null; };
  const today = () => new Date().toISOString().slice(0, 10);
  const DOW = ["nd", "pn", "wt", "śr", "cz", "pt", "sb"];
  const fmtDate = (iso, withDow = true) => {
    if (!iso) return "";
    const d = new Date(iso + "T12:00:00");
    const s = `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
    return withDow ? `${DOW[d.getDay()]} ${s}` : s;
  };
  const APP_VERSION = "/*VERSION*/"; // wstawia tools/build.py
  const STORK = "/*STORK*/"; // sam bocian bez napisu (assets/stork-small.png): tam, gdzie nazwa aplikacji jest już widoczna
  const MASCOT = "/*MASCOT*/"; // logo Storklift (data URI z assets/logo-small.png, wstawia tools/build.py)
  // formularz Google ze zgłoszeniami; aplikacja sama wpisuje wersję i telefon (pola formularza: entry.*)
  const FEEDBACK_URL = "https://docs.google.com/forms/d/e/1FAIpQLSdYoIdUca2_XnEIrDSl7LDxyV-Q-695s4n1idyAw5myLxcqww/viewform?usp=pp_url";
  const FEEDBACK_FIELDS = { kind: "entry.192964621", text: "entry.1015292479", version: "entry.1894809242", device: "entry.539277771", email: "entry.1785675001" };
  const FEEDBACK_POST = FEEDBACK_URL.replace(/viewform.*$/, "formResponse");
  const FEEDBACK_KINDS = ["Błąd", "Pomysł", "Inne"];
  function deviceInfo() {
    const ua = navigator.userAgent || "";
    let os = "", m;
    if ((m = ua.match(/Android ([\d.]+)(?:; ([^;)]+))?/))) os = "Android " + m[1] + (m[2] && m[2].trim() !== "K" ? " · " + m[2].trim() : "");
    else if ((m = ua.match(/(?:iPhone|iPad).*? OS ([\d_]+)/))) os = (ua.includes("iPad") ? "iPad iOS " : "iPhone iOS ") + m[1].replace(/_/g, ".");
    else if (/Windows/.test(ua)) os = "Windows"; else if (/Mac OS X/.test(ua)) os = "Mac"; else if (/Linux/.test(ua)) os = "Linux";
    const br = (m = ua.match(/SamsungBrowser\/([\d]+)/)) ? "Samsung Internet " + m[1] : (m = ua.match(/Edg\/([\d]+)/)) ? "Edge " + m[1] : (m = ua.match(/Firefox\/([\d]+)/)) ? "Firefox " + m[1]
      : (m = ua.match(/Chrome\/([\d]+)/)) ? "Chrome " + m[1] : (m = ua.match(/Version\/([\d.]+).*Safari/)) ? "Safari " + m[1] : "";
    let mode = "przeglądarka";
    try { if (window.claude) mode = "Claude"; else if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) mode = "zainstalowana"; } catch { }
    return [os, br, mode, `${screen.width}×${screen.height}`].filter(Boolean).join(" · ");
  }
  function feedbackUrl() {
    return FEEDBACK_URL + "&" + FEEDBACK_FIELDS.version + "=" + encodeURIComponent(APP_VERSION) + "&" + FEEDBACK_FIELDS.device + "=" + encodeURIComponent(deviceInfo());
  }
  // tryb prosty / zaawansowany (settings.ui); nowe osoby: prosty, osoby z danymi: zaawansowany
  const adv = () => S.settings.ui !== "simple";
  const CALC_KEYS = ["step", "bar", "minRpe", "maxReps", "sessions", "jump", "overshoot"]; // ustawienia z karty „Obliczenia”
  const FAMILY = { squat: "Przysiad", bench: "Wyciskanie", deadlift: "Martwy ciąg", other: "Inne" };
  const MUSCLE = Starter.MUSCLES; // partie mięśniowe (klucz → nazwa)
  const FAM_MUSCLE = { squat: "quads", bench: "chest", deadlift: "back" };
  const muscleKey = (x) => (x && MUSCLE[x.muscle] ? x.muscle : (x && FAM_MUSCLE[x.family]) || "other");
  const TYPE_LABEL = { rpe: "RPE", pct_e1rm: "% e1RM", pct_max: "% TM", pct_top: "% z top seta", kg: "kg" };

  let S = E.normalize({ blocks: [], exercises: {} });

  // Wygląd: rozmiar i styl zapisujemy na tym urządzeniu (telefon i komputer mogą mieć inne).
  const SKINS = {
    brand: { name: "Storklift", desc: "Biało-czerwony jak logo. Jasny albo ciemny.", sw: ["#f4f5f7", "#e63946", "#121316", "#ffffff"], fonts: "family=Inter:wght@400;500;600;700;800" },
    pomost: { name: "Pomost", desc: "Czerń pomostu, ostre krawędzie, kolory talerzy.", sw: ["#0a0a0b", "#ffd31a", "#e8352d", "#2563ff"], fonts: "family=Big+Shoulders+Display:wght@600;700;800&family=Archivo:wght@400;500;600;700" },
  };
  const SIZES = [{ v: 0.875, name: "Mały" }, { v: 1, name: "Standard" }, { v: 1.15, name: "Duży" }, { v: 1.3, name: "Bardzo duży" }];
  // domyślny styl: Storklift (marka); dawny „Notes” zastąpiony przez Storklift (01.12.2026)
  const look = (() => { let l; try { l = { scale: 1, skin: "brand", ...JSON.parse(localStorage.getItem("trening-look") || "{}") }; } catch { l = { scale: 1, skin: "brand" }; } if (!SKINS[l.skin]) l.skin = "brand"; return l; })();
  let themeOwn = false; // czy to aplikacja ustawiła data-theme (żeby „Jak telefon” nie kasował ustawienia aplikacji Claude)
  function applyLook() {
    const root = document.documentElement;
    root.style.fontSize = 16 * (look.scale || 1) + "px";
    if (look.skin && look.skin !== "calm") root.setAttribute("data-skin", look.skin); else root.removeAttribute("data-skin");
    // jasny / ciemny: „auto” = jak telefon (bez atrybutu; w Claude decyduje aplikacja Claude)
    if (look.theme === "light" || look.theme === "dark") { root.setAttribute("data-theme", look.theme); themeOwn = true; }
    else if (themeOwn) { root.removeAttribute("data-theme"); themeOwn = false; }
    const sk = SKINS[look.skin];
    if (sk && sk.fonts && !document.getElementById("font-" + look.skin)) {
      const l = document.createElement("link"); l.id = "font-" + look.skin; l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?" + sk.fonts + "&display=swap"; document.head.appendChild(l);
    }
    try { localStorage.setItem("trening-look", JSON.stringify(look)); } catch { }
    syncThemeColor();
  }
  // pasek stanu i nawigacji telefonu w kolorze tła aplikacji (zamiast białych pasów)
  function syncThemeColor() {
    try {
      const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
      if (!bg) return;
      document.documentElement.style.background = bg;
      // jeden znacznik theme-color, w <head> (tam czyta go przeglądarka)
      document.querySelectorAll('meta[name="theme-color"]').forEach((x) => { if (x.parentNode !== document.head) x.remove(); });
      let m = document.head.querySelector('meta[name="theme-color"]');
      if (!m) { m = document.createElement("meta"); m.name = "theme-color"; document.head.appendChild(m); }
      m.content = bg;
      // wersja instalowana: manifest w kolorze stylu (z niego Android bierze kolor dolnego paska)
      const ml = document.head.querySelector('link[rel="manifest"]');
      if (ml) {
        const map = { "#0a0a0b": "manifest-pomost.webmanifest", "#0e1116": "manifest-dark.webmanifest", "#f4f5f7": "manifest-brand.webmanifest", "#0a0a0c": "manifest-brand-dark.webmanifest" };
        const want = map[bg.toLowerCase()] || "manifest.webmanifest";
        if (!ml.getAttribute("href").endsWith(want)) ml.setAttribute("href", want);
      }
    } catch { }
  }
  try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncThemeColor); } catch { }
  applyLook();
  const ui = { tab: "home", planId: null, blockId: null, wi: 0, ex: null, showUnused: false, search: "", ready: false, pos: {} };

  // ---------------------------------------------------------------- zapis danych
  const Store = {
    mode: "loading", db: null, cacheKey: "trening-app-v1", sync: "", pending: new Map(), gotMeta: false, gotBlocks: false,
    loadCache() { try { const raw = localStorage.getItem(this.cacheKey); return raw ? JSON.parse(raw) : null; } catch { return null; } },
    saveCache() {
      clearTimeout(this._ct);
      this._ct = setTimeout(() => { try { localStorage.setItem(this.cacheKey, JSON.stringify(S)); } catch { /* brak miejsca lub zablokowane */ } }, 300);
    },
    metaDoc() { return { v: 1, settings: S.settings, exercises: S.exercises, plans: S.plans, order: S.blocks.map((b) => b.id) }; },
    blockDoc(id) { const b = S.blocks.find((x) => x.id === id); return b ? JSON.parse(JSON.stringify(b)) : null; },
    touchMeta() { this.saveCache(); if (this.mode === "cloud") this.queue("app/meta", () => this.metaDoc()); else Acct.changed(); },
    touchBlock(id) { this.saveCache(); if (this.mode === "cloud") this.queue("blocks/" + id, () => this.blockDoc(id)); else Acct.changed(); },
    queue(path, get) {
      let p = this.pending.get(path);
      if (!p) { p = { timer: 0, inflight: false, dirty: false, fails: 0 }; this.pending.set(path, p); }
      p.get = get; p.dirty = true;
      clearTimeout(p.timer); p.timer = setTimeout(() => this.flush(path), 450);
      this.setSync("saving");
    },
    async flush(path) {
      const p = this.pending.get(path);
      if (!p || p.inflight || !p.dirty) return;
      p.inflight = true; p.dirty = false;
      const data = p.get();
      try {
        if (data == null) await this.db.doc(path).delete(); else await this.db.doc(path).set(data);
        p.fails = 0;
      } catch (err) {
        p.dirty = true; p.fails++;
        const code = err && err.code;
        if (code === "invalid_argument" || code === "quota_exceeded" || code === "revoked" || code === "not_granted") {
          p.dirty = false;
          toast(code === "quota_exceeded" ? "Baza jest pełna — usuń stare bloki i spróbuj ponownie." : "Nie udało się zapisać zmian w chmurze. Zapis na tym urządzeniu działa dalej.");
          this.setSync("err");
        } else {
          setTimeout(() => this.flush(path), Math.min(30000, 1500 * 2 ** p.fails));
          this.setSync("err");
        }
      } finally {
        p.inflight = false;
        if (p.dirty && !p.fails) this.flush(path);
        else if (![...this.pending.values()].some((x) => x.dirty || x.inflight)) this.setSync("ok");
      }
    },
    setSync(s) { this.sync = s; const el = $("#sync"); if (el) el.outerHTML = syncBadge(); },
    isDirty(path) { const p = this.pending.get(path); return !!(p && (p.dirty || p.inflight)); },
    async connect() {
      const cache = this.loadCache();
      if (cache && cache.blocks) { S = E.normalize(cache); pickDefault(); render(); }
      let db = null, user = null;
      try {
        if (window.claude && window.claude.use) [user, db] = await Promise.all([window.claude.use("user"), window.claude.use("db")]);
      } catch { db = null; }
      let owner = false;
      try { owner = user ? await user.isOwner() : false; } catch { owner = false; }
      if (!db || !owner) {
        this.mode = "local"; ui.ready = true; if (!S.blocks.length) pickDefault();
        if (!window.claude) Acct.init();
        render();
        try { if (!window.claude && navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch { }
        return;
      }
      this.db = db; this.mode = "cloud"; this.setSync("ok");
      db.doc("app/meta").onSnapshot((snap) => {
        this.gotMeta = true;
        if (snap.exists && !this.isDirty("app/meta")) {
          const m = snap.data();
          S.settings = { ...E.DEFAULT_SETTINGS, ...(m.settings || {}) };
          S.exercises = JSON.parse(JSON.stringify(m.exercises || {}));
          if (Array.isArray(m.plans) && m.plans.length) S.plans = JSON.parse(JSON.stringify(m.plans));
          S._order = m.order || [];
          E.normalize(S); sortBlocks();
        }
        this.afterSnap();
      }, (err) => this.onSubError(err));
      db.collection("blocks").onSnapshot((qs) => {
        this.gotBlocks = true;
        const fresh = new Map(qs.docs.map((d) => [d.id, d.data()]));
        const out = [];
        for (const [id, data] of fresh) {
          if (this.isDirty("blocks/" + id)) { const local = S.blocks.find((b) => b.id === id); if (local) { out.push(local); continue; } }
          out.push(JSON.parse(JSON.stringify(data)));
        }
        for (const b of S.blocks) if (!fresh.has(b.id) && this.isDirty("blocks/" + b.id)) out.push(b);
        S.blocks = out; E.normalize(S); sortBlocks();
        this.afterSnap();
      }, (err) => this.onSubError(err));
    },
    afterSnap() {
      if (!this.gotMeta || !this.gotBlocks) return;
      const first = !ui.ready; ui.ready = true;
      if (first || !S.blocks.some((b) => b.id === ui.blockId) || !S.plans.some((p) => p.id === ui.planId)) pickDefault();
      this.saveCache();
      if (!sheetOpen()) render(); else render(true);
    },
    onSubError(err) { this.setSync("err"); if (err && err.code === "revoked") { this.mode = "local"; render(); } },
  };
  function sortBlocks() {
    const order = S._order || [];
    S.blocks.sort((a, b) => {
      const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
      if (ia !== -1 && ib !== -1) return ia - ib;
      return (a.start || "").localeCompare(b.start || "");
    });
  }
  // w nagłówku Treningu stan zapisu tylko wtedy, gdy coś wymaga uwagi (porządki 01.12.2026); pełny stan w Profilu → Konto
  const syncTrouble = () => { const h = syncBadge(); return /sync err|czeka|Łączenie/.test(h) ? h : ""; };
  function syncBadge() {
    const m = Store.mode, s = Store.sync;
    if (m === "local" && Acct.on()) {
      const a = Acct.status;
      if (a === "conflict") return `<span id="sync" class="sync err"><i></i>Synchronizacja czeka na decyzję</span>`;
      if (a === "sync") return `<span id="sync" class="sync"><i></i>Synchronizacja…</span>`;
      if (a === "err" || Acct.meta.dirty) return `<span id="sync" class="sync ${a === "err" ? "err" : ""}"><i></i>${a === "err" ? "Brak połączenia — wyślę zmiany później" : "Zmiany czekają na wysłanie"}</span>`;
      return `<span id="sync" class="sync ok"><i></i>Zapisane na koncie</span>`;
    }
    if (m === "local") return `<span id="sync" class="sync local"><i></i>Zapis tylko na tym urządzeniu</span>`;
    if (m === "loading") return `<span id="sync" class="sync"><i></i>Łączenie…</span>`;
    if (s === "err") return `<span id="sync" class="sync err"><i></i>Brak połączenia — ponawiam zapis</span>`;
    if (s === "saving") return `<span id="sync" class="sync"><i></i>Zapisywanie…</span>`;
    return `<span id="sync" class="sync ok"><i></i>Zapisane na koncie</span>`;
  }

  // ---------------------------------------------------------------- konto i synchronizacja (Supabase; tylko wersja na GitHub Pages)
  // Jeden wiersz na konto (tabela user_state): cały stan jako JSON. Zapis warunkowy (updated_at = ostatnia znana wersja),
  // więc zmiana z innego urządzenia nie zostanie po cichu nadpisana: wtedy pytamy, które dane zostawić.
  const SB_URL = "https://hzeyvcnbxsrrxcvbsmlb.supabase.co";
  const SB_KEY = "sb_publishable_rrdy5LYPuv65EbGtcVD2uw_Qkwo6t7W"; // klucz publiczny: dostęp do danych pilnują reguły w bazie
  const Acct = {
    sess: null, meta: { uid: null, base: null, dirty: false, at: null }, status: "", ver: 0, timer: 0, chain: Promise.resolve(),
    conflict: null, email: "", codeSent: false, sending: false, ready: false,
    on() { return !!(this.sess && this.sess.user); },
    uid() { return this.sess && this.sess.user ? this.sess.user.id : null; },
    readSess() { try { return JSON.parse(localStorage.getItem("trening-auth") || "null"); } catch { return null; } },
    saveSess() { try { if (this.sess) localStorage.setItem("trening-auth", JSON.stringify(this.sess)); else localStorage.removeItem("trening-auth"); } catch { } },
    saveMeta() { try { localStorage.setItem("trening-sync", JSON.stringify(this.meta)); } catch { } },
    init() {
      this.ready = true;
      this.sess = this.readSess();
      try { this.meta = { ...this.meta, ...JSON.parse(localStorage.getItem("trening-sync") || "{}") }; } catch { }
      const fromLink = this.fromUrl();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") { if (this.on() && this.meta.dirty) this.push(); return; }
        if (!this.on()) { const s = this.readSess(); if (s && s.user) { this.sess = s; this.afterLogin(); return; } }
        this.pull();
      });
      window.addEventListener("online", () => this.pull());
      window.addEventListener("hashchange", () => { if (this.fromUrl()) this.afterLogin(); else if (ui.tab === "more") render(true); });
      // logowanie linkiem z maila w innej karcie (np. przeglądarka obok zainstalowanej aplikacji)
      window.addEventListener("storage", (ev) => {
        if (ev.key !== "trening-auth") return;
        const s = this.readSess();
        if (s && s.user && !this.on()) { this.sess = s; this.afterLogin(); }
        else if (s) this.sess = s;
      });
      if (fromLink) this.afterLogin();
      else if (this.on()) this.pull();
    },
    // po kliknięciu linku z maila Supabase wraca na stronę z tokenami w adresie (#access_token=…)
    fromUrl() {
      const h = location.hash;
      if (!h || h.length < 2 || !/access_token|error/.test(h)) return false;
      const p = new URLSearchParams(h.slice(1));
      try { history.replaceState(null, "", location.pathname + location.search); } catch { }
      if (p.get("access_token")) {
        this.setSess({ access_token: p.get("access_token"), refresh_token: p.get("refresh_token"), expires_at: p.get("expires_at"), expires_in: p.get("expires_in") });
        return this.on();
      }
      if (p.get("error")) {
        ui.tab = "more";
        setTimeout(() => toast(p.get("error_code") === "otp_expired" ? "Link z maila wygasł albo był już użyty. Wyślij nowy kod." : "Logowanie się nie udało. Spróbuj jeszcze raz."), 300);
      }
      return false;
    },
    setSess(d) {
      const prev = this.sess;
      const exp = d.expires_at ? +d.expires_at : Math.floor(Date.now() / 1000) + (+d.expires_in || 3600);
      let user = d.user ? { id: d.user.id, email: d.user.email } : null;
      if (!user) { const j = jwtPayload(d.access_token); if (j && j.sub) user = { id: j.sub, email: j.email || "" }; }
      if (!user && prev) user = prev.user;
      this.sess = { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: exp, user };
      this.saveSess();
    },
    async req(path, opts = {}, auth = true) {
      if (auth && this.sess && this.sess.expires_at - 60 < Date.now() / 1000) await this.refresh();
      const go = () => {
        const h = { apikey: SB_KEY, "Content-Type": "application/json", ...(opts.headers || {}) };
        if (auth && this.sess) h.Authorization = "Bearer " + this.sess.access_token;
        return fetch(SB_URL + path, { ...opts, headers: h });
      };
      let r = await go();
      if (r.status === 401 && auth && this.sess && await this.refresh()) r = await go();
      return r;
    },
    refresh() {
      if (this._rf) return this._rf;
      this._rf = (async () => {
        try {
          // inna karta mogła już odświeżyć sesję (wspólny localStorage)
          const st = this.readSess();
          if (st && this.sess && st.access_token !== this.sess.access_token && st.expires_at - 60 > Date.now() / 1000) { this.sess = st; return true; }
          if (!this.sess || !this.sess.refresh_token) return false;
          const r = await fetch(SB_URL + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: { apikey: SB_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: this.sess.refresh_token }) });
          if (r.ok) { this.setSess(await r.json()); return true; }
          if (r.status >= 400 && r.status < 500) this.expired();
          return false;
        } catch { return false; } finally { setTimeout(() => { this._rf = null; }, 0); }
      })();
      return this._rf;
    },
    expired() {
      this.sess = null; this.saveSess(); this.setStatus("");
      toast("Sesja wygasła. Zaloguj się ponownie — dane w telefonie zostają.");
      render(true);
    },
    async sendCode(email) {
      const r = await this.req("/auth/v1/otp?redirect_to=" + encodeURIComponent(location.origin + location.pathname), { method: "POST", body: JSON.stringify({ email, create_user: true }) }, false);
      if (!r.ok) throw await sbErr(r);
    },
    async verify(email, token) {
      const r = await this.req("/auth/v1/verify", { method: "POST", body: JSON.stringify({ type: "email", email, token }) }, false);
      if (!r.ok) throw await sbErr(r);
      this.setSess(await r.json());
      if (!this.on()) throw new Error("Logowanie się nie udało.");
      this.afterLogin();
    },
    afterLogin() {
      if (this.meta.uid !== this.uid()) this.meta = { uid: this.uid(), base: null, dirty: false, at: null };
      this.saveMeta(); this.codeSent = false;
      toast("Zalogowano: " + (this.sess.user.email || "konto"));
      render(true);
      this.pull();
    },
    logout() {
      const s = this.sess; this.sess = null; this.saveSess(); this.setStatus("");
      clearTimeout(this.timer);
      if (s) fetch(SB_URL + "/auth/v1/logout", { method: "POST", headers: { apikey: SB_KEY, Authorization: "Bearer " + s.access_token } }).catch(() => { });
    },
    // każda zmiana w danych (touchMeta/touchBlock)
    changed() {
      if (this.applying) return;
      this.ver++; this.meta.dirty = true; this.saveMeta();
      if (!this.on()) return;
      if (this.status !== "conflict") this.setStatus(this.status === "err" ? "err" : "");
      clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 2000);
    },
    setStatus(s) { this.status = s; const el = $("#sync"); if (el) el.outerHTML = syncBadge(); },
    run(fn) { this.chain = this.chain.then(() => fn.call(this)).catch((e) => this.fail(e)); return this.chain; },
    fail(e) {
      if (e && e.auth) return; // sesja wygasła, komunikat już był
      this.setStatus("err");
      clearTimeout(this.retry); this.retry = setTimeout(() => { if (this.on()) this.pull(); }, 30000);
    },
    pull() { if (this.on() && this.status !== "conflict") return this.run(this._pull); },
    push() { clearTimeout(this.timer); if (this.on() && this.status !== "conflict") return this.run(this._push); },
    rowUrl(q) { return `/rest/v1/user_state?user_id=eq.${encodeURIComponent(this.uid())}${q || ""}`; },
    async _pull() {
      if (!this.on() || this.status === "conflict") return;
      this.setStatus("sync");
      const r = await this.req(this.rowUrl("&select=updated_at"));
      if (!r.ok) throw await sbErr(r);
      const rows = await r.json();
      const remote = rows[0] ? rows[0].updated_at : null;
      if (!remote) { // konto bez danych: wysyłamy to, co jest na tym urządzeniu
        this.meta.base = null;
        if (S.blocks.length) { this.meta.dirty = true; return this._push(); }
        this.setStatus(""); return;
      }
      if (this.meta.base && sameTs(remote, this.meta.base)) { if (this.meta.dirty) return this._push(); this.setStatus(""); return; }
      return this.incoming(remote);
    },
    // na koncie jest inna wersja niż ostatnio widziana
    async incoming() {
      const r = await this.req(this.rowUrl("&select=data,updated_at"));
      if (!r.ok) throw await sbErr(r);
      const row = (await r.json())[0];
      if (!row) { this.meta.base = null; return this._push(); }
      const same = JSON.stringify(row.data) === JSON.stringify(S);
      const remoteEmpty = !(row.data && Array.isArray(row.data.blocks) && row.data.blocks.length);
      // na koncie nie ma treningów (np. pierwsze logowanie z pustego komputera): bez pytania zostają dane z tego urządzenia
      if (!same && remoteEmpty && S.blocks.length) { this.meta.base = row.updated_at; this.meta.dirty = true; this.saveMeta(); return this._push(); }
      if (same || !S.blocks.length || (this.meta.base && !this.meta.dirty)) { this.apply(row.data, row.updated_at, same); return; }
      // plany utworzone przez Claude (łącznik) dopisujemy do danych z telefonu; jeśli to była jedyna różnica, nie pytamy
      if (mergeMcpPlans(row.data) && JSON.stringify(row.data) === JSON.stringify(S)) { Store.saveCache(); this.apply(row.data, row.updated_at, true); render(); toast("Dodano plan utworzony przez Claude."); return; }
      // tutaj są zmiany, których nie ma na koncie, a konto zmieniło się gdzie indziej (albo pierwsze logowanie na urządzeniu z danymi)
      this.conflict = { data: row.data, at: row.updated_at };
      this.setStatus("conflict");
      sheetConflict();
    },
    apply(data, at, same) {
      if (!same) {
        this.applying = true;
        try { S = E.normalize(JSON.parse(JSON.stringify(data))); pickDefault(); Store.saveCache(); } finally { this.applying = false; }
      }
      this.meta.base = at; this.meta.dirty = false; this.meta.at = new Date().toISOString(); this.saveMeta();
      this.setStatus("");
      if (!same) { if (sheetOpen()) render(true); else render(); toast("Wczytano dane z konta."); }
    },
    async _push() {
      if (!this.on() || !this.meta.dirty || this.status === "conflict") { if (this.status === "sync") this.setStatus(""); return; }
      this.setStatus("sync");
      const v = this.ver, now = new Date().toISOString();
      const pref = { Prefer: "return=representation" };
      let r;
      if (this.meta.base) r = await this.req(this.rowUrl("&updated_at=eq." + encodeURIComponent(this.meta.base)), { method: "PATCH", headers: pref, body: JSON.stringify({ data: S, updated_at: now }) });
      else r = await this.req("/rest/v1/user_state", { method: "POST", headers: pref, body: JSON.stringify({ user_id: this.uid(), data: S, updated_at: now }) });
      if (r.status === 409) return this.incoming(); // wiersz już jest (inne urządzenie zdążyło)
      if (!r.ok) throw await sbErr(r);
      const rows = await r.json();
      if (!rows.length) return this.incoming(); // ktoś zmienił dane w międzyczasie
      this.meta.base = rows[0].updated_at; this.meta.at = now;
      if (this.ver === v) this.meta.dirty = false;
      this.saveMeta();
      this.setStatus("");
      if (this.meta.dirty) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 1000); }
    },
    resolve(useRemote) {
      const c = this.conflict; if (!c) return;
      this.conflict = null; this.status = "";
      if (useRemote) this.apply(c.data, c.at);
      else { mergeMcpPlans(c.data); Store.saveCache(); render(); this.meta.base = c.at; this.meta.dirty = true; this.saveMeta(); this.push(); }
    },
  };
  /** Dopisuje do S plany (z blokami i ćwiczeniami) utworzone przez Claude na koncie (plan.mcp), których nie ma w telefonie. Zwraca true, gdy coś dodano. */
  function mergeMcpPlans(remote) {
    if (!remote || !Array.isArray(remote.plans)) return false;
    let added = false;
    for (const p of remote.plans) {
      if (!p || !p.mcp || S.plans.some((x) => x.id === p.id)) continue;
      S.plans.push(JSON.parse(JSON.stringify(p))); added = true;
      for (const b of remote.blocks || []) {
        if (b.planId !== p.id || S.blocks.some((x) => x.id === b.id)) continue;
        S.blocks.push(E.normalize({ blocks: [JSON.parse(JSON.stringify(b))], plans: [p], exercises: {} }).blocks[0]);
        for (const w of b.weeks || []) for (const d of w.days || []) for (const e of d.entries || []) {
          for (const id of [e.exId, e.refEx]) if (id && !S.exercises[id] && remote.exercises && remote.exercises[id]) S.exercises[id] = JSON.parse(JSON.stringify(remote.exercises[id]));
        }
      }
    }
    if (added) S._order = S.blocks.map((x) => x.id);
    return added;
  }
  const sameTs = (a, b) => a === b || (isFinite(Date.parse(a)) && Date.parse(a) === Date.parse(b));
  function jwtPayload(t) {
    try { const p = String(t).split(".")[1].replace(/-/g, "+").replace(/_/g, "/"); return JSON.parse(decodeURIComponent(escape(atob(p + "===".slice((p.length + 3) % 4))))); } catch { return null; }
  }
  async function sbErr(r) {
    let j = {}; try { j = await r.json(); } catch { }
    const code = j.error_code || j.code || "";
    const e = new Error(j.msg || j.message || j.error_description || "Błąd serwera (" + r.status + ")");
    e.code = code; e.status = r.status;
    if (r.status === 401 || r.status === 403) e.auth = true;
    return e;
  }
  function acctMsg(e) {
    if (!e || e instanceof TypeError || !navigator.onLine) return "Brak połączenia z internetem.";
    if (/rate_limit/.test(e.code) || e.status === 429) return "Limit maili wyczerpany (kilka na godzinę). Spróbuj za godzinę.";
    if (/otp|expired|invalid|token/.test(e.code || "") || e.status === 403) return "Kod jest nieprawidłowy albo wygasł. Wyślij nowy.";
    if (/email_address_invalid|validation/.test(e.code || "")) return "Sprawdź adres e-mail.";
    return e.message || "Coś poszło nie tak.";
  }
  function fmtAgo(iso) {
    if (!iso) return "";
    const d = new Date(iso), now = new Date();
    const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    return d.toDateString() === now.toDateString() ? "dziś " + hm : `${fmtDate(d.toISOString().slice(0, 10), false)} ${hm}`;
  }
  // karta „Konto” w Więcej
  function acctCard() {
    if (Store.mode !== "local" || window.claude || !Acct.ready) return "";
    const A = Acct;
    if (A.on()) {
      return `<div class="card" style="display:grid;gap:10px" id="acct"><div class="label">Konto</div>
        <div><b>${esc(A.sess.user.email || "Zalogowano")}</b></div>${syncBadge()}
        ${A.status === "conflict" ? `<div class="btn-row"><button class="btn primary" data-act="acConflict">Wybierz, które dane zostawić</button></div>` : ""}
        <p class="small muted" style="margin:0">Dane są na serwerze i w tym telefonie. Na innym urządzeniu zaloguj się tym samym adresem, a zobaczysz to samo.${A.meta.at ? ` Ostatnia synchronizacja: ${fmtAgo(A.meta.at)}.` : ""}</p>
        <div class="btn-row"><button class="btn" data-act="acSync">Synchronizuj teraz</button><button class="btn" data-act="acLogout">Wyloguj</button></div></div>`;
    }
    if (A.codeSent) {
      return `<div class="card" style="display:grid;gap:10px" id="acct"><div class="label">Konto</div>
        <p class="small" style="margin:0">Wysłaliśmy maila na <b>${esc(A.email)}</b>. Wpisz kod z wiadomości albo kliknij w niej „Zaloguj się”. Mail może trafić do spamu.</p>
        <label class="field"><span>Kod z maila</span><input class="input num" id="ac-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="np. 123456"></label>
        <div class="btn-row"><button class="btn primary" data-act="acVerify"${A.sending ? " disabled" : ""}>Zaloguj</button></div>
        <div class="btn-row"><button class="btn" data-act="acBack">Zmień adres albo wyślij ponownie</button></div></div>`;
    }
    return `<div class="card" style="display:grid;gap:10px" id="acct"><div class="label">Konto</div>
      <p class="small muted" style="margin:0">Bez konta dane są tylko w tym telefonie. Po zalogowaniu trafiają też na serwer: nie zgubisz ich przy zmianie telefonu i zobaczysz je na komputerze. Bez hasła — dostaniesz na maila kod i link.</p>
      <label class="field"><span>E-mail</span><input class="input" id="ac-email" type="email" inputmode="email" autocomplete="email" value="${esc(A.email)}" placeholder="ty@przyklad.pl"></label>
      <div class="btn-row"><button class="btn primary" data-act="acSend"${A.sending ? " disabled" : ""}>Wyślij kod logowania</button></div></div>`;
  }
  // Połącz z Claude (łącznik MCP na serwerze Supabase: server/storklift-mcp; decyzja Pawła 13.12.2026: tylko odczyt)
  const MCP_URL = SB_URL + "/functions/v1/storklift-mcp/mcp";
  let mcpInfo = null, mcpLoading = false;
  async function mcpLoad() {
    if (mcpLoading || !Acct.on()) return;
    mcpLoading = true;
    try {
      const r = await Acct.req("/rest/v1/mcp_tokens?select=kind,expires_at,last_used_at,created_at,scope");
      const rows = r.ok ? await r.json() : [];
      const now = new Date().toISOString();
      const live = rows.filter((x) => x.kind === "refresh" && x.expires_at > now);
      const last = rows.map((x) => x.last_used_at).filter(Boolean).sort().pop() || null;
      mcpInfo = { n: live.length, last, at: Date.now(), write: live.some((x) => /\bwrite\b/.test(x.scope || "")) };
    } catch { mcpInfo = { n: 0, last: null, at: Date.now(), err: true }; }
    mcpLoading = false;
    render(true);
  }
  function claudeCard() {
    if (!acctCard() || !Acct.on()) return "";
    if (!mcpInfo || Date.now() - mcpInfo.at > 60000) setTimeout(mcpLoad, 0);
    const st = !mcpInfo ? `<span class="muted">Sprawdzam…</span>` : mcpInfo.n
      ? `<b>Połączono</b> · ${mcpInfo.write ? "odczyt i tworzenie planów" : "tylko odczyt"}${mcpInfo.last ? ` · ostatnio ${esc(fmtAgo(mcpInfo.last))}` : ""}`
      : `<span class="muted">Jeszcze nie połączono.</span>`;
    return `<div class="card" style="display:grid;gap:10px" id="claude-conn"><div class="label">Połącz z Claude</div>
      <p class="small" style="margin:0">Claude może czytać Twoje treningi z konta: plan, wyniki, RPE, notatki, e1RM i masę ciała. Jeśli przy łączeniu zaznaczysz zgodę, może też <b>tworzyć nowe plany</b> (dodaje nowy trening; istniejących planów i wyników nie zmienia ani nie usuwa). Działa też w innych czatach z AI, które obsługują łączniki (MCP).</p>
      <label class="field"><span>Adres łącznika</span><input class="input" id="mcp-url" readonly value="${esc(MCP_URL)}"></label>
      <div class="btn-row"><button class="btn" data-act="claudeCopy">Kopiuj adres</button></div>
      <ol class="small muted" style="margin:0;padding-left:1.25rem;display:grid;gap:4px">
        <li>W Claude: Ustawienia → Łączniki → „Dodaj własny łącznik”.</li>
        <li>Nazwa: <b>Storklift</b>, adres: wklej skopiowany.</li>
        <li>„Połącz” otworzy stronę Storklift: zaloguj się tym samym adresem e-mail (kodem z maila), zaznacz „Pozwól też tworzyć nowe plany”, jeśli chcesz, i daj „Połącz”.</li>
        <li>W rozmowie napisz np. „Jak mi poszedł ostatni tydzień w Storklift?” albo „Ułóż mi w Storklift plan na 4 dni”.</li>
        <li>Zmiana zgody: „Odłącz Claude” poniżej, potem w Claude połącz łącznik jeszcze raz.</li>
      </ol>
      <div class="small">${st}</div>
      ${mcpInfo && mcpInfo.n ? `<div class="btn-row"><button class="btn danger" data-act="claudeOff">Odłącz Claude</button></div>` : ""}</div>`;
  }
  function sheetConflict() {
    const c = Acct.conflict; if (!c) return;
    const n = (c.data && Array.isArray(c.data.blocks) ? c.data.blocks.length : 0);
    const plans = (c.data && Array.isArray(c.data.plans) ? c.data.plans.length : 0);
    openSheet(`<h3>Które dane zostawić?</h3>
      <p class="small" style="margin:0 0 10px">Na koncie są inne dane niż w tym telefonie — np. zmieniałeś coś na innym urządzeniu albo logujesz się pierwszy raz na telefonie, który ma już swoje treningi.</p>
      <div class="card" style="display:grid;gap:4px;margin-bottom:8px"><b>Na koncie</b><span class="small muted">${plans} ${plural(plans, "trening", "treningi", "treningów")}, ${n} ${plural(n, "blok", "bloki", "bloków")} · zmiana ${esc(fmtAgo(c.at))}</span></div>
      <div class="card" style="display:grid;gap:4px;margin-bottom:12px"><b>W tym telefonie</b><span class="small muted">${S.plans.length} ${plural(S.plans.length, "trening", "treningi", "treningów")}, ${S.blocks.length} ${plural(S.blocks.length, "blok", "bloki", "bloków")}</span></div>
      <p class="small muted" style="margin:0 0 12px">Drugie dane zostaną zastąpione. Jeśli nie masz pewności, najpierw pobierz kopię danych z tego telefonu.</p>
      <div style="display:grid;gap:8px">
        <button class="btn primary" data-act="acUseRemote">Weź dane z konta</button>
        <button class="btn" data-act="acUseLocal">Zostaw dane z tego telefonu</button>
        <button class="btn" data-act="exportJson">Pobierz kopię z tego telefonu</button></div>`, { refresh: null });
  }

  // ---------------------------------------------------------------- pomocnicze
  const block = () => S.blocks.find((b) => b.id === ui.blockId && b.planId === ui.planId) || null;
  const plan = () => S.plans.find((p) => p.id === ui.planId) || null;
  const planBlocks = (pid = ui.planId) => S.blocks.filter((b) => b.planId === pid);
  const byStartDesc = (a, b) => (b.start || "").localeCompare(a.start || "");
  const lastLogAt = (b) => { let m = ""; for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) if (e.log && e.log.at && e.log.at > m) m = e.log.at; return m; };
  // domyślnie: blok, w którym ostatnio coś zapisano; bez zapisów — najpóźniej zaczynający się
  const byActivityDesc = (a, b) => lastLogAt(b).localeCompare(lastLogAt(a)) || byStartDesc(a, b);
  const planName = (pid) => (S.plans.find((p) => p.id === pid) || {}).name || "";
  const dayClass = (di) => `d${(di % 7) + 1}`;
  // najcięższy single (1 powt.), przy dowolnym RPE; excludeId pomija wpis, który właśnie zapisujemy
  function bestSingle(exId, excludeId) {
    let best = null;
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) {
      if (e.exId !== exId || e.id === excludeId || !e.log) continue;
      const kg = Number(e.log.kg), reps = e.log.reps != null ? Number(e.log.reps) : E.targetReps(e);
      if (!(kg > 0) || reps !== 1) continue;
      if (!best || kg > best.kg) best = { kg, at: e.log.at || null };
    }
    return best;
  }
  // data (z planu) ostatniego zapisanego wyniku ćwiczenia z RPE
  function lastLoggedAt(exId) {
    let m = null;
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries)
      if (e.exId === exId && e.log && e.log.rpe != null && e.log.at && (!m || e.log.at > m)) m = e.log.at;
    return m;
  }
  const exName = (id) => (S.exercises[id] && S.exercises[id].name) || id;
  function ctxOf(ref) {
    const b = S.blocks.find((x) => x.id === ref.b);
    const w = b && b.weeks[ref.w];
    const d = w && w.days[ref.d];
    const e = d && d.entries[ref.e];
    return { b, w, wi: ref.w, d, di: ref.d, e, ei: ref.e };
  }
  function refAttr(b, wi, di, ei) { return `data-b="${esc(b.id)}" data-w="${wi}" data-d="${di}" data-e="${ei ?? ""}"`; }
  function refFrom(el) { return { b: el.dataset.b, w: +el.dataset.w, d: +el.dataset.d, e: el.dataset.e === "" ? null : +el.dataset.e }; }

  function pickDefault() {
    if (!S.plans.some((p) => p.id === ui.planId)) {
      const latest = [...S.blocks].sort(byActivityDesc)[0];
      ui.planId = latest ? latest.planId : S.plans[0] ? S.plans[0].id : null;
    }
    selectPlanBlock();
    if (!ui.ex) {
      const comp = Object.values(S.exercises).find((x) => x.comp && x.family === "squat") || Object.values(S.exercises).find((x) => x.used);
      ui.ex = comp ? comp.id : null;
    }
  }
  function selectPlanBlock(blockId) {
    const list = planBlocks();
    if (!list.length) { ui.blockId = null; ui.wi = 0; return; }
    if (!blockId) {
      // wracamy tam, gdzie użytkownik skończył w tym treningu (blok i tydzień)
      const p = ui.pos && ui.pos[ui.planId];
      const pb = p && list.find((x) => x.id === p.b);
      if (pb) { ui.blockId = pb.id; ui.wi = Math.min(Math.max(0, p.w | 0), Math.max(0, pb.weeks.length - 1)); return; }
    }
    const b = list.find((x) => x.id === blockId) || [...list].sort(byActivityDesc)[0];
    ui.blockId = b.id;
    let wi = 0;
    b.weeks.forEach((w, i) => { if (w.days.some((d) => d.entries.some((e) => e.log))) wi = i; });
    const w = b.weeks[wi];
    const allDone = w && w.days.every((d) => dClosed(b, d));
    if (allDone && b.weeks[wi + 1]) wi++;
    ui.wi = wi;
  }

  function rxText(e) {
    const sets = e.sets || "?";
    const reps = e.reps || "?";
    return `${esc(sets)} × ${esc(reps)}`;
  }
  // seria z dowolnym ciężarem i docelowym RPE = w praktyce seria "na RPE" (bez podpowiedzi z e1RM)
  const freeRpe = (e) => e.type === "kg" && e.value == null && !!e.rpe;
  function rxSub(e) {
    const v = e.value;
    let s = "";
    if (freeRpe(e)) return `@ RPE ${esc(String(e.rpe).replace(".", ","))}`;
    if (e.type === "rpe") s = v != null ? `@ RPE ${F(v)}` : "RPE —";
    else if (e.type === "pct_e1rm") s = v != null ? `${F(v)}% e1RM${e.refEx && S.exercises[e.refEx] ? " " + esc(exName(e.refEx)) : ""}` : "% e1RM —";
    else if (e.type === "pct_max") s = v != null ? `${F(v)}% TM${e.refEx && S.exercises[e.refEx] ? " " + esc(exName(e.refEx)) : ""}` : "% TM —";
    else if (e.type === "pct_top") s = v != null ? `−${F(v)}% z top seta` : "% z top seta —";
    else {
      const pm = e.prog && e.prog.m, st = e.prog && F(e.prog.step, 2);
      s = v === 0 ? "masa ciała" : pm === "linear" ? `+${st} kg po udanym treningu` : pm === "double" ? `+${st} kg po górnej granicy powt.` : v != null ? "stały ciężar" : "ciężar dowolny";
    }
    if (e.type !== "rpe" && e.rpe) s += ` · RPE ${esc(String(e.rpe).replace(".", ","))}`;
    return s;
  }

  // flagi skoków e1RM dla wpisów (liczone raz na render)
  let flagCache = null;
  function flaggedEntries() {
    if (flagCache) return flagCache;
    const set = new Map();
    const ids = new Set();
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) if (e.log) ids.add(e.exId);
    for (const id of ids) {
      for (const s of E.analyze(S, id).sessions) if (s.flagged) set.set(s.top.entryId, s);
    }
    return (flagCache = set);
  }

  // ---------------------------------------------------------------- render
  let rendering = false, renderAgain = false;
  function render(skipSheet) {
    if (rendering) { renderAgain = true; return; }
    rendering = true;
    try { renderNow(skipSheet); } finally { rendering = false; }
    if (renderAgain) { renderAgain = false; setTimeout(() => render(true), 0); }
  }
  function renderNow(skipSheet) {
    flagCache = null;
    if (ui.ready && S.settings.ui == null) { S.settings.ui = S.blocks.length ? "advanced" : "simple"; Store.touchMeta(); }
    if (ui.ready && !Object.keys(S.exercises).length && !S.blocks.length) { S.exercises = Starter.library(); S.settings.libVer = Starter.VERSION; Store.touchMeta(); }
    if (ui.ready && (S.settings.libVer || 0) < Starter.VERSION) syncLibrary();
    const app = $("#app");
    let html = "";
    let wc = WK ? wkCtx() : null;
    if (WK && !wc && ui.ready) { WK = null; wkSave(); toast("Trening w toku nie istnieje już w planie."); }
    document.body.classList.toggle("in-wk", !!wc);
    if (wc && ui.tab === "summary") ui.tab = "train";
    if (ui.tab === "summary" && !ui.summary) ui.tab = "home";
    if (!ui.ready && !S.blocks.length) html = `<div class="stack"><div class="card empty"><div class="big">Wczytywanie</div><p class="muted">Pobieram Twoje bloki treningowe.</p></div></div>`;
    else if (wc) html = viewWorkout(wc);
    else if (ui.tab === "summary") html = viewSummary();
    else if (ui.tab === "home") html = viewHome();
    else if (ui.tab === "train") html = viewTrain();
    else if (ui.tab === "progress") html = viewProgress();
    else if (ui.tab === "exercises") html = viewExercises();
    else if (ui.tab === "library") html = viewLibrary();
    else html = viewMore();
    app.innerHTML = html;
    $$(".tab[data-tab]").forEach((t) => t.setAttribute("aria-current", t.dataset.tab === (ui.tab === "exercises" ? "more" : ui.tab === "library" ? "train" : ui.tab) ? "page" : "false"));
    $$(".tab[data-v]").forEach((t) => t.setAttribute("aria-current", wc && t.dataset.v === WK.view ? "page" : "false"));
    if (ui.tab === "progress") drawChart();
    if (wc && WK.view === "cam") camAttach(); else if (cam.stream) camStop();
    if (!skipSheet && sheetOpen() && currentSheet && currentSheet.refresh) currentSheet.refresh();
    const bk = block();
    if (bk && ui.planId) ui.pos[ui.planId] = { b: bk.id, w: ui.wi };
    try { localStorage.setItem("trening-ui", JSON.stringify({ tab: ui.tab, ex: ui.ex, planId: ui.planId, pos: ui.pos, exGroup: ui.exGroup })); } catch { }
  }

  function viewTrain() {
    const p = plan();
    if (!p) {
      return `<div class="stack welcome">
        <div class="card brand-card">
          <img class="brand-logo" src="${MASCOT}" alt="Storklift">
          <div class="brand-tag">Don't be a stork. Never skip leg day.</div>
        </div>
        <div class="card" style="display:grid;gap:10px">
          <div class="big" style="font-size:1.6rem;font-weight:800;line-height:1.15">Plan, ciężary i postęp w jednym miejscu.</div>
          <p class="muted" style="margin:0">Wybierz gotowy plan albo wpisz swój. Zapisujesz, co zrobiłeś, a aplikacja podpowiada ciężary na kolejne treningi i pokazuje, jak rośnie Twoja siła.</p>
        </div>
        <button class="choice" data-act="startPlan"><b>Wybierz gotowy plan</b><span>Popularne, sprawdzone plany: 5×5, GZCLP, 5/3/1, PPL, nSuns, PHUL, Candito, Sheiko i plany na RPE. Wpisujesz tylko ciężary na start.</span></button>
        <button class="choice" data-act="newPlan"><b>Mam własny plan</b><span>Np. od trenera. Wpiszesz go sam: dni, ćwiczenia, serie, powtórzenia i RPE.</span></button>
        <button class="choice" data-act="sheetIntro"><b>Mam plan w arkuszu</b><span>Excel albo Google Sheets: przepisz plan do naszego szablonu i wczytaj go.</span></button>
        <button class="choice" data-act="importJson"><b>Wczytaj kopię</b><span>Przenosisz dane z innego telefonu albo z wersji w Claude.</span></button>
        ${Store.mode === "local" && !window.claude && !Acct.on() ? `<button class="choice" data-act="acLogin"><b>Mam już konto</b><span>Zaloguj się, a Twoje treningi wczytają się z serwera.</span></button>` : ""}
      </div>`;
    }
    const b = block();
    if (!b) {
      return `<div class="top"><div class="top-row"><div class="titles"><button class="plan-btn" data-act="plans">${esc(p.name)} <span class="caret">▾</span></button></div><div class="top-meta">${syncTrouble()}</div></div></div>
        <div class="stack"><div class="card empty"><div class="big">Pusty trening</div>
        <p class="muted">Dodaj pierwszy blok. Możesz zacząć od zera albo skopiować tydzień z innego treningu.</p>
        <button class="btn primary" data-act="newBlock">Utwórz pierwszy blok</button></div></div>`;
    }
    if (ui.wi >= b.weeks.length) ui.wi = Math.max(0, b.weeks.length - 1);
    const w = b.weeks[ui.wi];
    const dates = b.weeks.flatMap((x) => x.days.map((d) => d.date)).filter(Boolean).sort();
    const range = dates.length ? `${fmtDate(dates[0], false)} – ${fmtDate(dates[dates.length - 1], false)}` : "";
    const chips = b.weeks.map((wk, i) => {
      const done = wk.days.length && wk.days.every((d) => dClosed(null, d));
      return `<button class="chip" aria-pressed="${i === ui.wi}" data-act="week" data-i="${i}">T${i + 1}${done ? '<span class="dot" aria-label="ukończony"></span>' : ""}</button>`;
    }).join("");
    const top = `<div class="top">
      <div class="top-row">
        <div class="titles">
          <button class="plan-btn" data-act="plans" aria-label="Zmień trening">${esc(p.name)} <span class="caret">▾</span></button>
          <button class="block-btn" data-act="blocks" aria-label="Zmień blok">${esc(b.name)}<span class="caret">▾</span></button>
        </div>
        <div class="top-meta">${esc(range)}${syncTrouble() ? "<br>" + syncTrouble() : ""}</div>
      </div>
      <div class="weeks" role="toolbar" aria-label="Tygodnie">${chips}
        <button class="chip ghost" data-act="addWeek" aria-label="Dodaj tydzień">+ tydzień</button>
        <button class="chip ghost" data-act="weekMenu" aria-label="Opcje tygodnia">⋯</button>
      </div></div>`;
    // dni domyślnie zwinięte do jednej linii, rozwijane dotknięciem (decyzja Pawła 01.12.2026); stan tylko na czas otwarcia aplikacji
    const nx = nextDay();
    const days = w ? w.days.map((d, di) => (openDays.has(d.id) ? viewDay(b, ui.wi, d, di, true) : viewDayRow(b, ui.wi, d, di, nx))).join("") : "";
    const empty = !w || !w.days.length ? `<div class="card empty"><div class="big">Pusty tydzień</div><button class="btn primary" data-act="addDay">Dodaj dzień</button></div>` : "";
    // pasek tygodnia (widok A, wybór Pawła 02.12.2026): ile dni tygodnia zrobionych
    const wDone = w ? w.days.filter((d) => dClosed(b, d)).length : 0;
    const wbar = w && w.days.length ? `<div class="wk-prog"><div class="wk-prog-t"><span>Tydzień ${ui.wi + 1}</span><span><b>${wDone}</b> z ${w.days.length} ${plural(w.days.length, "treningu", "treningów", "treningów")}</span></div><div class="wk-prog-bar"><i style="width:${Math.round(wDone / w.days.length * 100)}%"></i></div></div>` : "";
    const closedBar = b.closed ? `<div class="omit-note"><span><b>Blok zakończony</b> · ${esc(fmtDate(b.closed.at))}${b.closed.note ? ` · ${esc(b.closed.note)}` : ""}</span><button class="mini-btn" data-act="blockSummary">Podsumowanie</button></div>` : "";
    return top + `<div class="stack">${closedBar}${wbar}${days}${empty}
      <button class="card lib-link" data-act="lib" data-v="mine"><span class="lib-link-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 13h8M8 16h5"/></svg></span><span class="lib-link-t"><b>Moje treningi i gotowe plany</b><span>Historia, statystyki, gotowe plany</span></span><span class="chev" aria-hidden="true">›</span></button></div>`;
  }

  // ---- Treningi i plany (podstrona Treningu, prośba Pawła 15.12.2026): moje treningi, statystyki, gotowe plany z podglądem
  let libNames = null;
  const libName = (id) => (S.exercises[id] && S.exercises[id].name) || ((libNames || (libNames = Starter.library()))[id] || {}).name || id;
  /** Sumy dla listy bloków: treningi (dni z wynikiem), pominięte, serie, objętość, czas, daty. */
  function libStats(blocks) {
    const st = { days: 0, omit: 0, sets: 0, vol: 0, ms: 0, tN: 0, first: null, last: null, ex: new Map(), months: new Map(), notes: [] };
    for (const b of blocks) for (const w of b.weeks) for (const d of w.days) {
      const logged = d.entries.filter((e) => e.log);
      if (d.omit) { st.omit++; if (d.omit.note) st.notes.push({ at: d.omit.at || d.date || "", t: d.omit.note, what: d.name }); }
      for (const e of d.entries) if (!e.log && e.omit && e.omit.note) st.notes.push({ at: e.omit.at || d.date || "", t: e.omit.note, what: libName(e.exId) });
      if (!logged.length) continue;
      st.days++;
      const dt = logged.map((e) => e.log.at).filter(Boolean).sort().pop() || d.date || "";
      if (dt) { if (!st.first || dt < st.first) st.first = dt; if (!st.last || dt > st.last) st.last = dt; st.months.set(dt.slice(0, 7), (st.months.get(dt.slice(0, 7)) || 0) + 1); }
      if (dayMs(d)) { st.ms += dayMs(d); st.tN++; }
      for (const e of logged) {
        const L = e.log, rows = Array.isArray(L.sets) && L.sets.length > 1 ? L.sets : null;
        let n = 0;
        if (rows) for (const x of rows) { n++; if (Number(x.kg) > 0 && Number(x.reps) > 0) st.vol += x.kg * x.reps; }
        else { n = planSets(e); const reps = L.reps != null ? L.reps : E.targetReps(e) || 0; if (Number(L.kg) > 0) st.vol += L.kg * reps * n; }
        st.sets += n;
        const x = st.ex.get(e.exId) || { days: new Set(), sets: 0 };
        x.days.add(d.id); x.sets += n; st.ex.set(e.exId, x);
      }
    }
    st.notes.sort((a, b) => b.at.localeCompare(a.at));
    return st;
  }
  // zwinięte karty planów w „Moje treningi” (prośba Pawła 15.12.2026), zapamiętane na urządzeniu
  const libFolded = new Set((() => { try { return JSON.parse(localStorage.getItem("trening-libfold") || "[]"); } catch { return []; } })());
  const fmtVol = (v) => (v >= 1000 ? `${F(v / 1000, 1)} t` : v > 0 ? `${F(Math.round(v))} kg` : "–");
  function libMine() {
    const plans = [...S.plans].sort((a, b) => (b.id === ui.planId) - (a.id === ui.planId) || byActivityDesc(planBlocks(a.id).sort(byActivityDesc)[0] || {}, planBlocks(b.id).sort(byActivityDesc)[0] || {}));
    const cards = plans.map((p) => {
      const list = planBlocks(p.id).sort(byStartDesc);
      const st = libStats(list);
      const dates = list.map((b) => blockFirstDate(b)).filter(Boolean).sort();
      const blocks = list.map((b) => {
        const days = b.weeks.reduce((a, w) => a + w.days.length, 0), done = b.weeks.reduce((a, w) => a + w.days.filter((d) => dClosed(null, d)).length, 0);
        const cur = p.id === ui.planId && b.id === ui.blockId;
        return `<div class="lib-blk"><button class="lib-blk-open" data-act="libOpen" data-p="${esc(p.id)}" data-id="${esc(b.id)}"><b>${esc(b.name)}${cur ? ' <span class="pill info">otwarty</span>' : ""}${b.closed ? ' <span class="pill info">zakończony</span>' : ""}</b>
          <span class="small muted">${esc(fmtDate(blockFirstDate(b), false))} · ${b.weeks.length} tyg. · ${done} z ${days} ${plural(days, "treningu", "treningów", "treningów")}</span></button>
          <button class="mini-btn" data-act="libBlockSum" data-id="${esc(b.id)}">Podsumowanie</button></div>`;
      }).join("");
      const fold = libFolded.has(p.id);
      return `<div class="card lib-plan${p.id === ui.planId ? " cur" : ""}"><div class="lib-plan-h"><button class="lib-plan-tog" data-act="libFold" data-p="${esc(p.id)}" aria-expanded="${!fold}"><span class="chev" aria-hidden="true">›</span><span class="lib-plan-tt"><span class="lib-plan-t">${esc(p.name)}${p.mcp ? ' <span class="pill info">od Claude</span>' : ""}</span>
          <span class="small muted">${list.length} ${plural(list.length, "blok", "bloki", "bloków")}${dates.length ? ` · od ${esc(fmtDate(dates[0], false))}` : ""}${st.last ? ` · ostatnio ${esc(fmtDate(st.last, false))}` : ""}</span></span></button>
          ${p.id === ui.planId ? '<span class="pill info">aktualny</span>' : `<button class="mini-btn" data-act="libOpen" data-p="${esc(p.id)}">Otwórz</button>`}</div>
        ${fold ? "" : `<div class="lib-kpis"><div><b class="num">${st.days}</b><span>${plural(st.days, "trening", "treningi", "treningów")}</span></div><div><b class="num">${st.sets}</b><span>serii</span></div><div><b class="num">${fmtVol(st.vol)}</b><span>objętość</span></div>${st.ms ? `<div><b class="num">${fmtMin(st.ms)}</b><span>czas</span></div>` : ""}</div>
        ${blocks ? `<div class="lib-blks">${blocks}</div>` : '<p class="small muted" style="margin:0">Bez bloków.</p>'}`}</div>`;
    }).join("");
    return `${cards || '<div class="card empty"><div class="big">Brak treningów</div><p class="muted">Wybierz gotowy plan albo wpisz swój.</p></div>'}
      <div class="btn-row"><button class="btn primary" data-act="newPlan">+ Nowy trening</button><button class="btn" data-act="lib" data-v="ready">+ Gotowy plan</button><button class="btn" data-act="sheetIntro">+ Z arkusza</button></div>`;
  }
  // postęp na planie (prośba Pawła 15.12.2026): zmiana e1RM na tydzień i total trójboju od pierwszego do ostatniego treningu planu
  function planProg(s) {
    if (!s.first || !s.last) return null;
    const lo = s.first.slice(0, 10), hi = s.last.slice(0, 10);
    const rows = [...s.ex.keys()].filter((id) => S.exercises[id] && !S.exercises[id].bw).map((id) => {
      const ss = E.analyze(S, id).sessions.filter((x) => x.reliable && !x.skipped && x.date && x.date.slice(0, 10) >= lo && x.date.slice(0, 10) <= hi);
      if (!ss.length) return null;
      return { id, end: ss[ss.length - 1].value, d: ss.length > 1 ? ss[ss.length - 1].value - ss[0].value : null };
    }).filter(Boolean);
    const comp = rows.filter((r) => S.exercises[r.id].comp);
    const use = (comp.some((r) => r.d != null) ? comp : rows).filter((r) => r.d != null);
    const wks = Math.max(1, daysDiff(lo, hi) / 7);
    const perWeek = use.length ? use.reduce((a, r) => a + r.d, 0) / wks : null;
    const fams = ["squat", "bench", "deadlift"].map((f) => comp.find((r) => S.exercises[r.id].family === f));
    const total = fams.every(Boolean) ? fams.reduce((a, r) => a + r.end, 0) : null;
    const totalD = total != null && fams.every((r) => r.d != null) ? fams.reduce((a, r) => a + r.d, 0) : null;
    return { perWeek, total, totalD };
  }
  const sgnKg = (v) => `${v >= 0 ? "+" : "−"}${F(Math.abs(v), 1)}`;
  function libStatsView() {
    const st = libStats(S.blocks);
    if (!st.days) return `<div class="card empty"><img class="empty-stork" src="${STORK}" alt=""><div class="big">Jeszcze bez statystyk</div><p class="muted">Pojawią się po pierwszym zapisanym treningu.</p></div>`;
    const weeks = st.first ? Math.max(1, Math.round(daysDiff(st.first, today()) / 7)) : 1;
    const top = [...st.ex.entries()].sort((a, b) => b[1].sets - a[1].sets || b[1].days.size - a[1].days.size).slice(0, 6);
    const maxD = top.length ? Math.max(1, top[0][1].sets) : 1;
    const months = []; let m = today().slice(0, 7);
    for (let i = 0; i < 6; i++) { months.unshift(m); const [y, mo] = m.split("-").map(Number); m = mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`; }
    const MON = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
    const maxM = Math.max(1, ...months.map((x) => st.months.get(x) || 0));
    const perPlan = S.plans.map((p) => ({ p, s: libStats(planBlocks(p.id)) })).filter((x) => x.s.days);
    return `<div class="card"><div class="label">Od początku${st.first ? ` · od ${esc(fmtDate(st.first, false))}` : ""}</div>
        <div class="lib-kpis lib-kpis-3"><div><b class="num">${st.days}</b><span>${plural(st.days, "trening", "treningi", "treningów")}</span></div><div><b class="num">${F(st.days / weeks, 1)}</b><span>na tydzień</span></div><div><b class="num">${st.sets}</b><span>serii</span></div>
        <div><b class="num">${fmtVol(st.vol)}</b><span>objętość</span></div><div><b class="num">${st.ms ? fmtMin(st.ms) : "–"}</b><span>czas${st.tN && st.tN < st.days ? ` (${st.tN} zmierz.)` : ""}</span></div><div><b class="num">${st.tN ? fmtMin(st.ms / st.tN) : "–"}</b><span>średnio na trening</span></div></div></div>
      <div class="card"><div class="label">Treningi w miesiącach</div><div class="mo-bars" role="img" aria-label="Liczba treningów w ostatnich 6 miesiącach">${months.map((x) => { const n = st.months.get(x) || 0; return `<div class="mo-col"><span class="num">${n || ""}</span><i style="height:${Math.round((n / maxM) * 100)}%"></i><small>${MON[Number(x.slice(5)) - 1]}</small></div>`; }).join("")}</div></div>
      <div class="card"><div class="label">Najczęściej robione ćwiczenia</div>${top.map(([id, x]) => `<div class="mus-row"><span>${esc(libName(id))}</span><span class="mus-bar"><b style="width:${Math.round((x.sets / maxD) * 100)}%"></b></span><span class="num">${x.sets} ${plural(x.sets, "seria", "serie", "serii")}</span></div>`).join("")}</div>
      ${perPlan.length > 1 ? `<div class="card"><div class="label">Według treningów</div><div class="table-wrap"><table><thead><tr><th>Trening</th><th>Treningi</th><th>Objętość</th><th>e1RM / tydz.</th><th>Total</th></tr></thead><tbody>${perPlan.map(({ p, s }) => { const g = planProg(s) || {}; return `<tr><td>${esc(p.name)}</td><td>${s.days}</td><td>${fmtVol(s.vol)}</td><td>${g.perWeek != null ? `${sgnKg(g.perWeek)} kg` : "–"}</td><td>${g.total != null ? `${F(g.total, 1)}${g.totalD != null ? ` (${sgnKg(g.totalD)})` : ""}` : "–"}</td></tr>`; }).join("")}</tbody></table></div>
        <p class="small muted" style="margin:8px 0 0">e1RM / tydz. to zmiana e1RM bojów (gdy plan ich nie ma, wszystkich ćwiczeń) od pierwszego do ostatniego treningu na planie, podzielona przez liczbę tygodni. Total to suma e1RM przysiadu, wyciskania i martwego ciągu na koniec planu, a w nawiasie zmiana od jego początku.</p></div>` : ""}
      ${st.omit || st.notes.length ? `<div class="card"><div class="label">Pominięte</div><p class="small" style="margin:0">Pominięte dni: <b>${st.omit}</b></p>${st.notes.slice(0, 5).map((n) => `<div class="sess"><div><b>${esc(n.t)}</b><div class="small muted">${esc(n.what)}${n.at ? " · " + esc(fmtDate(n.at, false)) : ""}</div></div></div>`).join("")}</div>` : ""}`;
  }
  // podgląd gotowego planu: pierwszy tydzień zbudowany tak jak przy tworzeniu (bez ciężarów startowych)
  const progCache = {};
  function progPreview(p) {
    if (!progCache[p.id]) {
      const built = Starter.build(p, {}, E.roundTo, E.rpePct);
      progCache[p.id] = { week: built.weeks[0] || [], weeks: built.rpeBlock ? 4 : built.weeks.length, cycle: built.cycle };
    }
    return progCache[p.id];
  }
  const prevRx = (e) => {
    const sr = `${e.sets || "?"}×${e.reps || "?"}`;
    if (e.type === "kg") return sr + (e.rpe ? ` @ RPE ${String(e.rpe).replace(".", ",")}` : "");
    return `${sr} ${intensityText(e)}`;
  };
  /** Wiersze dnia złączone po ćwiczeniu: „Squat · 3×5 75% TM, 1×5+ 85% TM”. */
  function prevDayRows(d) {
    const rows = [];
    for (const e of d.entries) { const r = rows[rows.length - 1]; if (r && r.exId === e.exId) r.rx.push(prevRx(e)); else rows.push({ exId: e.exId, tier: e.tier, rx: [prevRx(e)] }); }
    return rows;
  }
  function prevShot(p) {
    const pv = progPreview(p), d = pv.week[0];
    if (!d) return "";
    const rows = prevDayRows(d);
    return `<div class="shot" aria-hidden="true"><div class="shot-h"><b>${esc(d.name)}</b><span>${rows.length} ${plural(rows.length, "ćwiczenie", "ćwiczenia", "ćwiczeń")}</span></div>
      ${rows.slice(0, 4).map((r) => `<div class="shot-ex"><b>${esc(libName(r.exId))}</b><span>${esc(r.rx.length > 2 ? r.rx[0] + " …" : r.rx.join(", "))}</span></div>`).join("")}
      ${rows.length > 4 ? `<div class="shot-more">+ ${rows.length - 4} ${plural(rows.length - 4, "ćwiczenie", "ćwiczenia", "ćwiczeń")}</div>` : ""}</div>`;
  }
  function libReady() {
    const card = (p) => {
      const pv = progPreview(p);
      return `<div class="card lib-prog"><button class="lib-prog-b" data-act="libProg" data-v="${p.id}"><div class="lib-plan-t">${esc(p.name)}</div>
        <div class="small lib-meta">${p.days} ${plural(p.days, "dzień", "dni", "dni")} w tygodniu · ${esc(kindLabel(p))}${pv.weeks > 1 ? ` · rozpiska ${pv.weeks} tyg.` : ""}</div>
        ${prevShot(p)}<p class="small muted lib-desc">${esc(p.desc)}</p></button>
        <div class="btn-row"><button class="btn" data-act="libProg" data-v="${p.id}">Cały tydzień</button><button class="btn primary" data-act="startPick" data-v="${p.id}">Wybierz</button></div></div>`;
    };
    const lv = ui.libLevel || "all";
    const list = Starter.PROGRAMS.filter((p) => lv === "all" || p.level === lv);
    return `<div class="seg" role="group" aria-label="Poziom">${[["all", "Wszystkie"], ["beg", "Zaczynam"], ["mid", "Trenuję dłużej"]].map(([v, n]) => `<button data-act="libLevel" data-v="${v}" aria-pressed="${lv === v}">${n}</button>`).join("")}</div>
      <p class="small muted" style="margin:0">Sprawdzone, popularne plany. Podgląd pokazuje pierwszy trening. Ciężary wyliczy aplikacja z Twoich ciężarów na start; wszystko możesz potem zmienić.</p>
      ${list.map(card).join("")}`;
  }
  function sheetProg(id) {
    const p = Starter.PROGRAMS.find((x) => x.id === id); if (!p) return;
    const pv = progPreview(p);
    const days = pv.week.map((d) => `<div class="shot shot-full"><div class="shot-h"><b>${esc(d.name)}</b><span>${prevDayRows(d).length} ${plural(prevDayRows(d).length, "ćwiczenie", "ćwiczenia", "ćwiczeń")}</span></div>
      ${prevDayRows(d).map((r) => `<div class="shot-ex"><b>${esc(libName(r.exId))}${r.tier && /^T\d/.test(r.tier) ? ` <small>${esc(r.tier)}</small>` : ""}</b><span>${esc(r.rx.join(", "))}</span></div>`).join("")}</div>`).join("");
    openSheet(`<div><h3>${esc(p.name)}</h3><div class="sub">${p.days} ${plural(p.days, "dzień", "dni", "dni")} w tygodniu · ${esc(kindLabel(p))}${pv.weeks > 1 ? ` · rozpiska ${pv.weeks} tyg.` : ""}</div></div>
      <p class="small muted" style="margin:0">${esc(p.desc)}</p>
      <div class="label">Tydzień 1${pv.cycle > 1 ? " · kolejne tygodnie zmieniają kolejność treningów" : ""}</div>
      <div style="display:grid;gap:8px">${days}</div>
      <div class="btn-row"><button class="btn primary" data-act="startPick" data-v="${p.id}">Wybierz ten plan</button></div>`);
  }
  function viewLibrary() {
    const t = ui.libTab || "mine";
    const body = t === "stats" ? libStatsView() : t === "ready" ? libReady() : libMine();
    return `<div class="stack lib"><button class="back-link" data-act="tab" data-tab="train">‹ Trening</button><h2 class="h2">Treningi i plany</h2>
      <div class="seg" role="tablist" aria-label="Treningi i plany">${[["mine", "Moje treningi"], ["stats", "Statystyki"], ["ready", "Gotowe plany"]].map(([v, n]) => `<button role="tab" data-act="lib" data-v="${v}" aria-pressed="${t === v}" aria-selected="${t === v}">${n}</button>`).join("")}</div>
      ${body}</div>`;
  }

  // ---- Start: najbliższy trening, ten tydzień, Gniazdo (na razie zapowiedź)
  /** Najbliższy dzień do zrobienia w bieżącym bloku: pierwszy niedokończony (z wpisami), licząc od tygodnia z dzisiejszą datą. */
  function nextDay() {
    const b = block(); if (!b || b.closed) return null;
    const t = today();
    let wi0 = b.weeks.findIndex((w) => w.days.some((d) => d.date && d.date >= t));
    if (wi0 < 0) wi0 = Math.max(0, b.weeks.length - 1);
    // cofnij się, jeśli we wcześniejszym tygodniu został dzień rozpoczęty, ale niedokończony
    for (let wi = 0; wi < b.weeks.length; wi++) for (let di = 0; di < b.weeks[wi].days.length; di++) {
      const d = b.weeks[wi].days[di], n = d.entries.length, done = d.entries.filter(eDone).length;
      if (!n || done === n || d.omit) continue;
      if (wi < wi0 && done === 0) continue;
      return { b, wi, di, d, n, done };
    }
    return null;
  }
  // zmiana e1RM w tygodniu (01.12.2026, makieta): ćwiczenia z wynikiem w tym tygodniu, najpierw boje startowe;
  // e1RM po tygodniu minus e1RM sprzed tygodnia; jedno ćwiczenie = jego zmiana, kilka = suma
  function weekE1rmChange(w) {
    const dates = w.days.map((d) => d.date).filter(Boolean).sort();
    if (!dates.length) return null;
    const start = dates[0], after = E.addDays(dates[dates.length - 1], 1);
    const ids = new Set();
    for (const d of w.days) for (const e of d.entries) if (e.log && !(S.exercises[e.exId] || {}).bw) ids.add(e.exId);
    const all = [...ids].map((id) => {
      const a = E.currentE1rm(S, id, start), z = E.currentE1rm(S, id, after);
      if (!a || !z || a.low || z.low || z.manual || !(z.lastDate >= start)) return null;
      return { id, d: z.value - a.value };
    }).filter(Boolean);
    const comp = all.filter((x) => (S.exercises[x.id] || {}).comp);
    const use = comp.length ? comp : all;
    if (!use.length) return null;
    const sum = use.reduce((n, x) => n + x.d, 0);
    const one = use.length === 1 ? S.exercises[use[0].id] || {} : null;
    const label = one ? (one.comp && FAMILY[one.family] ? FAMILY[one.family].toLowerCase() : exName(use[0].id)) : comp.length ? `${use.length} ${plural(use.length, "bój", "boje", "bojów")}` : `${use.length} ${plural(use.length, "ćwiczenie", "ćwiczenia", "ćwiczeń")}`;
    return { sum, label };
  }

  // ---- smaczki marki: bocian, który opuścił dzień nóg („Don't be a stork. Never skip leg day.”)
  const isLegs = (exId) => { const x = S.exercises[exId] || {}; return x.family === "squat" || x.family === "deadlift" || ["quads", "hamstrings", "glutes"].includes(x.muscle); };
  function lastLegDay() {
    let last = null, any = false;
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) {
      if (!e.log) continue; any = true;
      if (isLegs(e.exId)) { const dt = e.log.at || d.date || ""; if (dt && (!last || dt > last)) last = dt; }
    }
    return { any, last };
  }
  function legNudge() {
    const { any, last } = lastLegDay();
    if (!any) return "";
    const days = last ? daysDiff(last, today()) : null;
    if (days != null && days < 8) return "";
    return `<div class="card stork-card"><img src="${STORK}" alt="">
      <div><b>Don't be a stork.</b><span>${days == null ? "Nie widzę jeszcze żadnego dnia nóg w Twoich wynikach." : `Ostatni dzień nóg: ${days} ${plural(days, "dzień", "dni", "dni")} temu.`} Never skip leg day.</span></div></div>`;
  }

  // ================= punkt 2 planu (01.12.2026): z danych do motywacji =================
  const COMP_FAMS = ["squat", "bench", "deadlift"];
  const compEx = (f) => Object.values(S.exercises).find((x) => x.comp && x.family === f) || null;
  // wszystkie serie z wynikiem: [{exId, kg, reps, date}]
  function allSets() {
    const out = [];
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) {
      if (!e.log) continue;
      const date = e.log.at || d.date || "";
      const list = Array.isArray(e.log.sets) && e.log.sets.length ? e.log.sets : [{ kg: e.log.kg, reps: e.log.reps != null ? e.log.reps : E.targetReps(e) }];
      for (const x of list) if (Number(x.kg) > 0 && Number(x.reps) > 0) out.push({ exId: e.exId, kg: Number(x.kg), reps: Number(x.reps), date });
    }
    return out;
  }
  // rekordy na powtórzenia: najcięższy ciężar zrobiony na co najmniej N powtórzeń
  const REP_RM = [1, 3, 5, 10];
  function repRecords() {
    const m = new Map();
    for (const x of allSets()) {
      if ((S.exercises[x.exId] || {}).bw) continue;
      const r = m.get(x.exId) || {};
      for (const n of REP_RM) if (x.reps >= n && (!r[n] || x.kg > r[n].kg)) r[n] = { kg: x.kg, date: x.date };
      m.set(x.exId, r);
    }
    return m;
  }
  // regularność: dni z wynikiem
  function trainingDates() {
    const set = new Set();
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) if (e.log) { const dt = e.log.at || d.date; if (dt) set.add(dt); }
    return set;
  }
  const mondayOf = (iso) => { const t = new Date(iso + "T12:00:00Z"); const wd = (t.getUTCDay() + 6) % 7; return E.addDays(iso, -wd); };
  function regularityCard() {
    const dates = trainingDates(); if (!dates.size) return "";
    const thisMon = mondayOf(today()), WEEKS = 12;
    const cols = [];
    for (let i = WEEKS - 1; i >= 0; i--) {
      const mon = E.addDays(thisMon, -7 * i);
      cols.push(Array.from({ length: 7 }, (_, k) => { const d = E.addDays(mon, k); return { d, on: dates.has(d), future: d > today() }; }));
    }
    // seria tygodni z treningiem (bieżący tydzień liczy się, jeśli już był trening; jeśli nie — liczymy od poprzedniego)
    let streak = 0;
    for (let i = 0; i < 104; i++) {
      const mon = E.addDays(thisMon, -7 * i); let any = false;
      for (let k = 0; k < 7; k++) if (dates.has(E.addDays(mon, k))) { any = true; break; }
      if (any) streak++; else if (i === 0) continue; else break;
    }
    const month = today().slice(0, 7), inMonth = [...dates].filter((d) => d.startsWith(month)).length;
    // czas treningów: średnia z 10 ostatnich zmierzonych, suma w tym miesiącu
    const timed = [];
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) { const ms = dayMs(d); if (!ms) continue;
      const dt = d.entries.map((e) => e.log && e.log.at).filter(Boolean).sort().pop() || d.date || ""; timed.push({ dt, ms }); }
    timed.sort((a, b) => a.dt.localeCompare(b.dt));
    const last10 = timed.slice(-10), avg = last10.length ? last10.reduce((a, x) => a + x.ms, 0) / last10.length : 0;
    const monthMs = timed.filter((x) => x.dt.startsWith(month)).reduce((a, x) => a + x.ms, 0);
    const timeLine = avg ? `<p class="small muted" style="margin:0">Średni czas treningu: <b>${fmtMin(avg)}</b>${last10.length > 1 ? ` (${last10.length} ostatnich)` : ""}${monthMs ? ` · w tym miesiącu łącznie ${fmtMin(monthMs)}` : ""}</p>` : "";
    return `<div class="card reg"><div class="label">Regularność · 12 tygodni</div>
      <div class="reg-grid" role="img" aria-label="Kalendarz treningów z 12 tygodni">${cols.map((c) => `<span class="reg-col">${c.map((x) => `<i class="${x.on ? "on" : ""}${x.future ? " fut" : ""}" title="${esc(fmtDate(x.d))}"></i>`).join("")}</span>`).join("")}</div>
      <div class="home-stats"><div><b>${streak}</b><span>${plural(streak, "tydzień", "tygodnie", "tygodni")} z rzędu</span></div><div><b>${inMonth}</b><span>${plural(inMonth, "trening", "treningi", "treningów")} w tym miesiącu</span></div><div><b>${dates.size}</b><span>wszystkich</span></div></div>${timeLine}</div>`;
  }
  // cel liczbowy: bój + kg (+ data); postęp z bieżącego e1RM, prognoza z trendu ostatnich 12 tygodni
  function goalInfo() {
    const s = S.settings, ex = s.goalEx && S.exercises[s.goalEx], kg = Number(s.goalKg);
    if (!ex || !(kg > 0)) return null;
    const cur = E.currentE1rm(S, ex.id), now = cur ? cur.value : null;
    const sess = E.analyze(S, ex.id).sessions.filter((x) => x.reliable && !x.skipped && x.date >= E.addDays(today(), -84));
    let perWeek = null;
    if (sess.length >= 3) {
      const t0 = Date.parse(sess[0].date), xs = sess.map((x) => (Date.parse(x.date) - t0) / 864e5), ys = sess.map((x) => x.value);
      const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
      const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
      if (den > 0) perWeek = (xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den) * 7;
    }
    let eta = null;
    if (now != null && now < kg && perWeek > 0.1) eta = E.addDays(today(), Math.round(((kg - now) / perWeek) * 7));
    const need = now != null && s.goalDate && s.goalDate > today() ? (kg - now) / Math.max(1, daysDiff(today(), s.goalDate) / 7) : null;
    return { ex, kg, now, pct: now ? Math.min(100, Math.round((now / kg) * 100)) : 0, perWeek, eta, need, date: s.goalDate || null };
  }
  const goalText = () => { const g = goalInfo(); const s = S.settings; return (s.goal || "").trim() || (g ? `${(FAMILY[g.ex.family] && g.ex.comp ? FAMILY[g.ex.family] : g.ex.name).toLowerCase()} ${F(g.kg, 1)} kg` : ""); };
  const MONTHS = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
  const fmtMonth = (iso) => `${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
  function goalCard() {
    const g = goalInfo();
    if (!g) return "";
    const name = g.ex.comp && FAMILY[g.ex.family] ? FAMILY[g.ex.family] : g.ex.name;
    const done = g.now != null && g.now >= g.kg;
    let line = g.now == null ? "Pierwszy wynik z RPE pokaże, gdzie jesteś." : done ? "Cel osiągnięty! Czas na nowy." : `Brakuje ${F(g.kg - g.now, 1)} kg.`;
    if (!done && g.now != null) {
      if (g.eta) line += ` Przy obecnym tempie (+${F(g.perWeek, 1)} kg/tydz.) ok. ${fmtMonth(g.eta)}.`;
      else if (g.perWeek != null) line += " Ostatnie tygodnie bez wzrostu e1RM.";
      if (g.need != null && g.need > 0) line += ` Do ${fmtDate(g.date)} potrzeba +${F(g.need, 1)} kg/tydz.`;
    }
    return `<button class="card goal-card" data-act="profEdit"><div class="label">Cel · ${esc(name)} ${F(g.kg, 1)} kg</div>
      <div class="goal-row"><b class="num">${g.now != null ? F(g.now, 1) : "–"}</b><span>/ ${F(g.kg, 1)} kg e1RM</span><span class="goal-pct">${g.pct}%</span></div>
      <div class="home-bar"><i style="width:${g.pct}%"></i></div><span class="small muted">${esc(line)}</span></button>`;
  }
  // karta zawodnika: trzy boje, suma, punkty IPF GL (klasyczny trójbój)
  const GL = { m: [1199.72839, 1025.18162, 0.00921], f: [610.32796, 1045.59282, 0.03048] };
  const glPoints = (total, bw, sex) => { const c = GL[sex]; if (!c || !(total > 0) || !(bw > 0)) return null; return (total * 100) / (c[0] - c[1] * Math.exp(-c[2] * bw)); };
  function athleteCard() {
    const rr = repRecords(), body = bodyLog(), bw = body.length ? body[body.length - 1].kg : null, sex = S.settings.glSex;
    let sumE = 0, sumR = 0, fullE = true, fullR = true;
    const rows = COMP_FAMS.map((f) => {
      const ex = compEx(f); if (!ex) { fullE = fullR = false; return ""; }
      const cur = E.currentE1rm(S, ex.id), rec = (rr.get(ex.id) || {})[1], tm = adv() && plan() ? E.baseTm(S, plan().id, ex.id) : null;
      if (cur) sumE += cur.value; else fullE = false;
      if (rec) sumR += rec.kg; else fullR = false;
      return `<tr><td><b>${esc(FAMILY[f])}</b></td><td>${cur ? F(cur.value, 1) : "–"}</td><td>${rec ? F(rec.kg, 2) : "–"}</td>${adv() ? `<td>${tm ? F(tm, 2) : "–"}</td>` : ""}</tr>`;
    }).join("");
    const pE = fullE ? glPoints(sumE, bw, sex) : null, pR = fullR ? glPoints(sumR, bw, sex) : null;
    return `<div class="card"><div class="table-wrap"><table><thead><tr><th>Bój</th><th>e1RM</th><th>Rekord</th>${adv() ? "<th>TM</th>" : ""}</tr></thead><tbody>${rows}
        <tr class="sum-row"><td><b>Suma</b></td><td><b>${fullE ? F(sumE, 1) : "–"}</b></td><td><b>${fullR ? F(sumR, 2) : "–"}</b></td>${adv() ? "<td></td>" : ""}</tr></tbody></table></div>
        <p class="small muted" style="margin:8px 0 0">Rekord = najcięższy single. Suma liczy się, gdy są wszystkie trzy boje.</p></div>
      <div class="card" style="display:grid;gap:10px"><div class="label">Punkty IPF GL (trójbój klasyczny)</div>
        <div class="seg" role="group" aria-label="Tabela punktów"><button data-act="glSex" data-v="m" aria-pressed="${sex === "m"}">Tabela męska</button><button data-act="glSex" data-v="f" aria-pressed="${sex === "f"}">Tabela żeńska</button></div>
        ${!bw ? `<p class="small muted" style="margin:0">Dodaj masę ciała w Postęp → Pomiary.</p>` : !sex ? `<p class="small muted" style="margin:0">Wybierz tabelę punktów IPF. Masa ciała: ${F(bw, 1)} kg.</p>`
          : `<div class="home-stats"><div><b>${pR != null ? F(pR, 1) : "–"}</b><span>z rekordów</span></div><div><b>${pE != null ? F(pE, 1) : "–"}</b><span>z e1RM</span></div><div><b>${F(bw, 1)}</b><span>kg masy ciała</span></div></div>`}
        <p class="small muted" style="margin:0">Punkty pozwalają porównać siłę osób o różnej masie ciała (jak na zawodach IPF). Wynik z e1RM to szacunek.</p></div>`;
  }
  function viewHome() {
    if (!plan()) return viewTrain();
    const p = plan(), nx = nextDay(), t = today();
    let hero;
    if (nx) {
      const when = nx.d.date === t ? "dziś" : nx.d.date ? fmtDate(nx.d.date) : "";
      const late = nx.d.date && nx.d.date < t && !nx.done;
      hero = `<div class="home-hero">
        <div class="home-brand"><span>Stork<b>lift</b></span><span>${esc(fmtDate(t))}</span></div>
        <div class="home-next"><span class="home-k">${nx.done ? "Trening w toku" : "Następny trening"}${when ? " · " + esc(when) : ""}${late ? " (zaległy)" : ""}</span>
          <span class="home-t">${esc(nx.d.name)}</span>
          <span class="home-s">${esc(p.name)} · ${esc(nx.b.name)} · tydzień ${nx.wi + 1} · ${nx.n} ${nx.n === 1 ? "ćwiczenie" : nx.n < 5 ? "ćwiczenia" : "ćwiczeń"}${nx.done ? ` · zrobione ${nx.done}/${nx.n}` : ""}</span></div>
        <button class="btn primary home-go" data-act="homeGo" data-w="${nx.wi}" data-d="${nx.di}">${nx.done ? "Wróć do treningu" : "Zacznij trening"}</button></div>`;
    } else {
      hero = `<div class="home-hero">
        <div class="home-brand"><span>Stork<b>lift</b></span><span>${esc(fmtDate(t))}</span></div>
        <div class="home-next"><span class="home-k">${esc(p.name)}</span><span class="home-t">${block() && block().closed ? "Blok zakończony" : "Blok zrobiony"}</span>
          <span class="home-s">${block() && block().closed ? "Zacznij nowy blok albo wybierz inny trening." : "Dodaj kolejny tydzień albo nowy blok."}</span></div>
        ${block() && block().closed ? `<button class="btn primary home-go" data-act="newBlock">Nowy blok</button>` : `<button class="btn primary home-go" data-act="tab" data-tab="train">Przejdź do planu</button>`}</div>`;
    }
    // ten tydzień: tydzień bloku z najbliższym treningiem
    const b = nx ? nx.b : block();
    const w = b && b.weeks[nx ? nx.wi : Math.max(0, b.weeks.length - 1)];
    let week = "";
    if (w) {
      const daysDone = w.days.filter((d) => dClosed(b, d)).length;
      let sets = 0, setsPlan = 0;
      for (const d of w.days) for (const e of d.entries) { const n = planSets(e); if (e.log) { sets += n; setsPlan += n; } else if (!e.omit && !d.omit && !b.closed) setsPlan += n; }
      const ch = weekE1rmChange(w);
      const chTxt = ch ? `${ch.sum >= 0 ? "+" : "−"}${F(Math.abs(ch.sum), 1)}` : "–";
      const chCls = ch ? (ch.sum > 0 ? "up" : ch.sum < 0 ? "down" : "") : "";
      const wp = setsPlan ? Math.round((sets / setsPlan) * 100) : 0;
      week = `<div class="card home-week"><div class="label">Ten tydzień · ${esc(b.name)}, tydzień ${b.weeks.indexOf(w) + 1}</div>
        <div class="home-bar" role="progressbar" aria-label="Zrobione serie w tym tygodniu" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${wp}"><i style="width:${wp}%"></i></div>
        <div class="home-stats"><div><b>${daysDone}/${w.days.length}</b><span>treningi${(() => { const t = w.days.reduce((a, d) => a + dayMs(d), 0); return t ? " · " + fmtMin(t) : ""; })()}</span></div><div><b>${sets}</b><span>z ${setsPlan} serii</span></div>
          <button class="home-e1rm ${chCls}" data-act="tab" data-v="progress" aria-label="Zmiana e1RM w tym tygodniu: ${chTxt} kg. Otwórz Postęp"><b>${chTxt}</b><span>kg e1RM${ch ? ` · ${esc(ch.label)}` : ""}</span></button></div></div>`;
    }
    const nest = `<div class="card home-nest"><div class="label">Gniazdo · wkrótce</div>
      <p class="small muted" style="margin:0">Tu pojawią się znajomi, czat z trenerem i plany od innych osób. Na razie: gotowe plany.</p>
      <button class="btn" data-act="lib" data-v="ready">Gotowe plany</button></div>`;
    return `<div class="stack home">${hero}${legNudge()}${backupBanner()}${goalCard()}${week}${nest}</div>`;
  }

  // ---- tryb treningu: jeden dzień, własny dolny pasek, podsumowanie. Trwający trening pamiętany w localStorage.
  const WK_KEY = "trening-workout";
  let WK = null; // {b: id bloku, d: id dnia, t0: ms startu, view: "plan"|"cam"|"timer", rest?: {end, dur, main, ex, done}}
  try { const w = JSON.parse(localStorage.getItem(WK_KEY) || "null"); if (w && w.b && w.d && w.t0) WK = { view: "plan", ...w }; } catch { }
  function wkSave() { try { if (WK) localStorage.setItem(WK_KEY, JSON.stringify({ b: WK.b, d: WK.d, t0: WK.t0, view: WK.view, rest: WK.rest || null })); else localStorage.removeItem(WK_KEY); } catch { } }
  function wkCtx() {
    if (!WK) return null;
    const b = S.blocks.find((x) => x.id === WK.b); if (!b) return null;
    for (let wi = 0; wi < b.weeks.length; wi++) { const di = b.weeks[wi].days.findIndex((d) => d.id === WK.d); if (di >= 0) return { b, wi, di, d: b.weeks[wi].days[di] }; }
    return null;
  }
  function wkStart(b, wi, di) {
    const d = b.weeks[wi] && b.weeks[wi].days[di]; if (!d) return;
    if (!WK || WK.d !== d.id) WK = { b: b.id, d: d.id, t0: Date.now(), view: "plan" };
    WK.view = "plan";
    ui.planId = b.planId; ui.blockId = b.id; ui.wi = wi; ui.tab = "train"; ui.summary = null;
    wkSave(); closeSheet(true); render(); window.scrollTo(0, 0);
    lnAsk();
  }
  // czas treningu zapisany przy dniu (d.wk = {t0, t1, ms}; zapisuje się przy „Zakończ”, można poprawić w menu dnia)
  const dayMs = (d) => (d && d.wk && Number(d.wk.ms) > 0 ? Number(d.wk.ms) : 0);
  const fmtMin = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? " " + (m % 60) + " min" : ""}` : `${m} min`; };
  const fmtDur = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`; };
  // serie dnia: zrobione (z wyniku) / zaplanowane
  function daySets(d) {
    let done = 0, plan = 0;
    for (const e of d.entries) { if (!e.log && e.omit) continue; const n = planSets(e); plan += n; if (e.log) done += Array.isArray(e.log.sets) && e.log.sets.length ? e.log.sets.length : n; else if (e.wip && e.wip.sets) done += e.wip.sets.length; }
    return { done, plan: Math.max(plan, done) };
  }
  function viewWorkout(c) {
    const ds = daySets(c.d), pct = ds.plan ? Math.round((ds.done / ds.plan) * 100) : 0;
    const top = `<div class="wk-top"><div class="wk-row"><div class="wk-k"><span class="wk-live">● Trening w toku · <span id="wk-time" class="num">${fmtDur(Date.now() - WK.t0)}</span></span>
        <span class="wk-name">${esc(c.d.name)}</span></div><span class="wk-sets"><b class="num">${ds.done}</b>/${ds.plan} serii</span>${restPill()}</div>
      <div class="wk-bar" role="progressbar" aria-label="Postęp serii" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div></div>`;
    let body;
    if (WK.view === "cam") body = viewCam(c);
    else if (WK.view === "timer") body = viewTimer();
    else body = viewDay(c.b, c.wi, c.d, c.di);
    return top + `<div class="stack">${body}</div>`;
  }

  // ---- kamera (krok 4): nagranie serii w trakcie treningu. Nagrania tylko w tym urządzeniu (IndexedDB „storklift-video”),
  // nie trafiają na konto. Opis (meta) w pamięci aplikacji, film (blob) osobno, wczytywany dopiero przy odtwarzaniu.
  const VDB = {
    p: null,
    open() {
      if (!this.p) this.p = new Promise((res, rej) => {
        try {
          const r = indexedDB.open("storklift-video", 1);
          r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("meta", { keyPath: "id" }); d.createObjectStore("blob"); };
          r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
        } catch (err) { rej(err); }
      });
      return this.p;
    },
    async tx(stores, mode, fn) {
      const db = await this.open();
      return new Promise((res, rej) => { const t = db.transaction(stores, mode); const out = fn(t); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
    },
  };
  let vids = []; // opisy nagrań: {id, entryId, exId, b, d, date, setNo, kg, reps, dur, mime, size, at}
  function vidLoad() {
    VDB.tx(["meta"], "readonly", (t) => t.objectStore("meta").getAll()).then((list) => { vids = (list || []).sort((a, b) => a.at - b.at); render(true); }).catch(() => { });
  }
  const vidsOf = (entryId) => vids.filter((v) => v.entryId === entryId);
  // wynik bez RPE przy serii na RPE: Postęp prosi o uzupełnienie, chyba że kliknięto „Ignoruj” (log.rpeIgn, prośba Pawła 02.12.2026)
  const missRpe = (e) => !!(e.log && e.log.rpe == null && Number(e.log.kg) > 0 && (e.type === "rpe" || e.rpe) && !e.log.rpeIgn);
  async function vidAdd(meta, blob) {
    await VDB.tx(["meta", "blob"], "readwrite", (t) => { t.objectStore("meta").put(meta); t.objectStore("blob").put(blob, meta.id); });
    vids.push(meta);
  }
  async function vidDel(id) {
    await VDB.tx(["meta", "blob"], "readwrite", (t) => { t.objectStore("meta").delete(id); t.objectStore("blob").delete(id); });
    vids = vids.filter((v) => v.id !== id);
  }
  const vidBlob = (id) => VDB.tx(["blob"], "readonly", (t) => t.objectStore("blob").get(id));
  const vidLabel = (v) => `${esc(exName(v.exId))} · seria ${v.setNo}${v.kg != null ? ` · ${F(v.kg, 2)} kg` : ""}${v.reps != null ? ` × ${v.reps}` : ""} · ${fmtDur(v.dur || 0)}`;

  const cam = { stream: null, mic: null, rec: null, chunks: [], t0: 0, facing: "environment", err: "", ei: null, starting: false, nat: false };
  // dźwięk zawsze (decyzja Pawła 01.12.2026), ale bez obróbki „jak w rozmowie” (wycinanie echa, szumów, wyrównywanie głośności):
  // to ona przełącza telefon w tryb rozmowy i zatrzymuje muzykę. Bez zgody na mikrofon: nagranie bez dźwięku.
  // Podgląd zawsze bez mikrofonu (sam obraz nie zatrzymuje muzyki). Aplikacja na Androida nagrywa natywnie (wtyczka StorkCam,
  // jak aparat w Snapchacie: nie zabiera muzyce dźwięku); przeglądarka włącza mikrofon dopiero na czas nagrywania.
  const MIC = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  const camNative = () => NATIVE && !!(window.Capacitor.isPluginAvailable && window.Capacitor.isPluginAvailable("StorkCam")) && window.Capacitor.Plugins.StorkCam;
  function camMicOff() { if (cam.mic) { cam.mic.getTracks().forEach((t) => t.stop()); cam.mic = null; } }
  function camStop() {
    if (cam.rec && cam.rec.state !== "inactive") { try { cam.rec.stop(); } catch { } }
    if (cam.stream) { cam.stream.getTracks().forEach((t) => t.stop()); cam.stream = null; }
    camMicOff();
  }
  async function camAttach() {
    const v = document.getElementById("cam-v"); if (!v) return;
    if (cam.stream) { if (v.srcObject !== cam.stream) v.srcObject = cam.stream; return; }
    if (cam.starting || cam.err || cam.nat) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { cam.err = "Ten widok nie ma dostępu do kamery. Kamera działa w aplikacji na telefonie i na stronie Storklift."; render(true); return; }
    cam.starting = true;
    try {
      const video = { facingMode: cam.facing, width: { ideal: 1280 }, height: { ideal: 720 } };
      cam.stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
      if (!WK || WK.view !== "cam") { camStop(); return; }
      const el = document.getElementById("cam-v"); if (el) el.srcObject = cam.stream;
    } catch (err) {
      cam.err = err && err.name === "NotAllowedError" ? "Brak zgody na kamerę. Zezwól na nią w ustawieniach telefonu (Aplikacje → Storklift → Uprawnienia) i wróć tutaj."
        : "Nie udało się włączyć kamery" + (err && err.name ? ` (${err.name})` : "") + ".";
      render(true);
    } finally { cam.starting = false; }
  }
  function camEntry(c) {
    const list = c.d.entries;
    if (cam.ei != null && list[cam.ei]) return { e: list[cam.ei], ei: cam.ei };
    const e = restCurrent(); const ei = e ? list.indexOf(e) : -1;
    return ei >= 0 ? { e, ei } : null;
  }
  function viewCam(c) {
    const recOn = cam.rec && cam.rec.state === "recording";
    const cur = camEntry(c);
    const opts = c.d.entries.map((e, i) => `<option value="${i}" ${cur && cur.ei === i ? "selected" : ""}>${esc(exName(e.exId))} · ${esc(rxText(e).replace(/<[^>]+>/g, ""))}</option>`).join("");
    const mine = vids.filter((v) => v.d === c.d.id);
    const list = mine.length ? `<div class="card cam-list"><div class="label">Nagrania z tego treningu</div>${mine.map((v) => `<button class="list-row" data-act="vidPlay" data-v="${esc(v.id)}"><span class="t">${vidLabel(v)}</span><span class="s">▶</span></button>`).join("")}</div>` : "";
    return `<div class="card cam">
        <div class="cam-view">${cam.err ? `<div class="cam-err">${esc(cam.err)}</div>` : `<video id="cam-v" autoplay muted playsinline></video>`}
          ${recOn || cam.nat ? `<div class="cam-rec">● ${cam.nat ? "kamera nagrywa" : `<span class="num" id="cam-time">${fmtDur(Date.now() - cam.t0)}</span>`}</div>` : ""}</div>
        <label class="field"><span>Nagrywasz</span><select class="input" id="cam-ex" data-change="camEx" ${recOn ? "disabled" : ""}>${opts}</select></label>
        <div class="cam-ctl">
          <button class="btn" data-act="camFlip" ${recOn || cam.err ? "disabled" : ""} aria-label="Zmień kamerę">⟲ Kamera</button>
          <button class="cam-shot${recOn ? " on" : ""}" data-act="camRec" ${cam.err ? "disabled" : ""} aria-label="${recOn ? "Zatrzymaj nagrywanie" : "Nagrywaj"}"><i></i></button>
          <span></span>
        </div>
        <p class="small muted" style="margin:0">Nagranie zapisze się przy wybranym ćwiczeniu (seria, ciężar, data) tylko w tym telefonie.${cam.mute ? " Bez dźwięku: brak zgody na mikrofon (Ustawienia telefonu → Aplikacje → Storklift → Uprawnienia)." : ""}</p>
      </div>${list}`;
  }
  function camSetInfo(c, e) {
    const wipN = e.wip && Array.isArray(e.wip.sets) ? e.wip.sets.length : 0;
    const setNo = e.log ? (Array.isArray(e.log.sets) && e.log.sets.length ? e.log.sets.length : planSets(e)) : wipN + 1;
    let kg = e.log ? e.log.kg : wipN ? e.wip.sets[wipN - 1].kg : null;
    if (kg == null) { const s = E.suggest(S, { b: c.b, wi: c.wi, d: c.d, di: c.di, e }); if (s && s.kg != null) kg = s.kg; }
    const reps = e.log ? e.log.reps : wipN ? e.wip.sets[wipN - 1].reps : null;
    return { setNo, kg: kg != null ? kg : null, reps: reps != null ? reps : null };
  }
  async function camStartRec() {
    const c = wkCtx(); if (!c || !cam.stream || cam.starting) return;
    const cur = camEntry(c); if (!cur) { toast("Wybierz ćwiczenie."); return; }
    if (camNative()) return camNativeRec(c, cur);
    // mikrofon dopiero teraz, żeby samo otwarcie kamery nie ruszało muzyki
    cam.starting = true;
    try { cam.mic = await navigator.mediaDevices.getUserMedia({ audio: MIC, video: false }); cam.mute = false; }
    catch { cam.mic = null; cam.mute = true; }
    finally { cam.starting = false; }
    if (!cam.stream || !WK || WK.view !== "cam") { camMicOff(); return; }
    const recStream = new MediaStream([...cam.stream.getVideoTracks(), ...(cam.mic ? cam.mic.getAudioTracks() : [])]);
    const types = ["video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    const mime = (window.MediaRecorder && types.find((t) => MediaRecorder.isTypeSupported(t))) || "";
    let rec;
    try { rec = new MediaRecorder(recStream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 2500000 }); } catch { camMicOff(); toast("Ten telefon nie potrafi nagrywać w aplikacji."); return; }
    const info = camSetInfo(c, cur.e), target = { e: cur.e, b: c.b.id, d: c.d.id, date: c.d.date || today() };
    cam.chunks = []; cam.rec = rec; cam.t0 = Date.now();
    rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) cam.chunks.push(ev.data); };
    rec.onstop = async () => {
      const dur = Date.now() - cam.t0, type = (rec.mimeType || mime || "video/webm").split(";")[0];
      const blob = new Blob(cam.chunks, { type }); cam.chunks = []; cam.rec = null; camMicOff();
      if (wakeLock) { try { wakeLock.release(); } catch { } wakeLock = null; }
      if (!blob.size) { toast("Nagranie jest puste."); render(true); return; }
      const meta = { id: "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), entryId: target.e.id, exId: target.e.exId, b: target.b, d: target.d, date: target.date, ...info, dur, mime: type, size: blob.size, at: Date.now() };
      try { await vidAdd(meta, blob); toast(`Nagranie zapisane: ${exName(meta.exId)}, seria ${meta.setNo}.`); }
      catch { toast("Nie udało się zapisać nagrania (brak miejsca?)."); }
      render(true);
    };
    rec.start(1000);
    try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then((w) => { wakeLock = w; }).catch(() => { }); } catch { }
    render(true);
  }
  // Android: nagrywa natywny ekran kamery (pełny ekran), plik wraca do aplikacji i trafia do tej samej bazy nagrań
  async function camNativeRec(c, cur) {
    const P = camNative(); if (!P) return;
    const info = camSetInfo(c, cur.e), target = { e: cur.e, b: c.b.id, d: c.d.id, date: c.d.date || today() };
    const label = `${exName(cur.e.exId)} · seria ${info.setNo}${info.kg != null ? ` · ${F(info.kg, 2)} kg` : ""}`;
    cam.nat = true;
    if (cam.stream) { cam.stream.getTracks().forEach((t) => t.stop()); cam.stream = null; } // kamera dla ekranu natywnego
    render(true);
    let r = null;
    try { r = await P.record({ facing: cam.facing, label }); } catch (err) { r = { error: String(err && err.message || err) }; }
    cam.nat = false;
    if (r && r.facing) cam.facing = r.facing;
    if (r && r.path) cam.mute = r.audio === false;
    if (r && r.path) {
      let blob = null;
      try { const res = await fetch(window.Capacitor.convertFileSrc(r.path)); if (res.ok) blob = await res.blob(); } catch { }
      if (blob && blob.size) {
        const type = "video/mp4", meta = { id: "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), entryId: target.e.id, exId: target.e.exId, b: target.b, d: target.d, date: target.date, ...info, dur: Number(r.dur) || 0, mime: type, size: blob.size, at: Date.now() };
        try { await vidAdd(meta, new Blob([blob], { type })); toast(`Nagranie zapisane: ${exName(meta.exId)}, seria ${meta.setNo}.`); }
        catch { toast("Nie udało się zapisać nagrania (brak miejsca?)."); }
      } else toast("Nie udało się odczytać nagrania.");
      P.remove({ path: r.path }).catch(() => { });
    } else if (r && r.error) toast(r.error === "perm" ? "Brak zgody na kamerę. Zezwól na nią w ustawieniach telefonu (Aplikacje → Storklift → Uprawnienia)." : "Nie udało się nagrać filmu.");
    render(true);
  }
  let wakeLock = null;
  setInterval(() => { const t = document.getElementById("cam-time"); if (t && cam.rec) t.textContent = fmtDur(Date.now() - cam.t0); }, 500);
  // wyjście z aplikacji w trakcie nagrywania: kończymy i zapisujemy nagranie
  document.addEventListener("visibilitychange", () => { if (document.hidden && cam.rec && cam.rec.state === "recording") { try { cam.rec.stop(); } catch { } } });
  async function sheetVideo(id) {
    const v = vids.find((x) => x.id === id); if (!v) return;
    let blob; try { blob = await vidBlob(id); } catch { }
    if (!blob) { toast("Nie znalazłem tego nagrania w telefonie."); return; }
    const url = URL.createObjectURL(blob);
    const file = (() => { try { return new File([blob], `storklift-${v.date}-${exName(v.exId).replace(/\W+/g, "-")}-seria${v.setNo}.${v.mime.includes("mp4") ? "mp4" : "webm"}`, { type: v.mime }); } catch { return null; } })();
    const canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
    openSheet(`<div><h3>${esc(exName(v.exId))}</h3><div class="sub">${esc(fmtDate(v.date))} · seria ${v.setNo}${v.kg != null ? ` · ${F(v.kg, 2)} kg` : ""}${v.reps != null ? ` × ${v.reps}` : ""} · ${fmtDur(v.dur || 0)}</div></div>
      <video class="vid-play" src="${url}" controls playsinline autoplay></video>
      <div class="btn-row">${canShare ? `<button class="btn" data-act="vidShare" data-v="${esc(id)}">Udostępnij</button>` : ""}<button class="btn danger" data-act="vidDel" data-v="${esc(id)}">Usuń nagranie</button></div>`, {
      mount() { vidShareFile = file; },
    });
    vidUrl = url;
  }
  let vidUrl = null, vidShareFile = null;
  function wkSummary(c) {
    let sets = 0, vol = 0;
    for (const e of c.d.entries) {
      if (!e.log) continue;
      const list = Array.isArray(e.log.sets) && e.log.sets.length ? e.log.sets : null;
      sets += list ? list.length : planSets(e);
      if (list) for (const s of list) { if (Number(s.kg) > 0 && Number(s.reps) > 0) vol += s.kg * s.reps; }
      else if (Number(e.log.kg) > 0 && Number(e.log.reps) > 0) vol += e.log.kg * e.log.reps * planSets(e);
    }
    // nowe rekordy: najlepszy e1RM ćwiczenia padł w tym dniu (i były wcześniejsze sesje) albo najcięższy single
    const recs = [], key = E.dayKey(c.b, c.wi, c.di), seen = new Set();
    for (const e of c.d.entries) {
      if (!e.log || seen.has(e.exId) || (S.exercises[e.exId] || {}).bw) continue;
      seen.add(e.exId);
      const a = E.analyze(S, e.exId);
      if (a.best && a.best.key === key && a.sessions.some((s) => s.key !== key && s.reliable && !s.skipped)) recs.push(`${exName(e.exId)}: e1RM ${F(a.best.value)} kg`);
      const singles = c.d.entries.filter((x) => x.exId === e.exId && x.log && Number(x.log.kg) > 0 && (x.log.reps != null ? Number(x.log.reps) : E.targetReps(x)) === 1);
      if (singles.length) {
        const top = Math.max(...singles.map((x) => Number(x.log.kg)));
        let prev = null;
        for (const bb of S.blocks) for (const w of bb.weeks) for (const d of w.days) if (d !== c.d) for (const x of d.entries) {
          if (x.exId !== e.exId || !x.log || !(Number(x.log.kg) > 0)) continue;
          if ((x.log.reps != null ? Number(x.log.reps) : E.targetReps(x)) === 1 && (prev == null || x.log.kg > prev)) prev = Number(x.log.kg);
        }
        if (prev != null && top > prev) recs.push(`${exName(e.exId)}: rekord ${F(top, 2)} kg (single)`);
      }
    }
    const legs = c.d.entries.some((e) => e.log && isLegs(e.exId));
    // porównanie z poprzednim razem (to samo ćwiczenie, ostatni wynik przed tym dniem)
    const cmp = [], seen2 = new Set();
    for (const e of c.d.entries) {
      if (!e.log || seen2.has(e.exId) || !(Number(e.log.kg) > 0)) continue; seen2.add(e.exId);
      const prev = E.lastLogBefore(S, e.exId, c.d.date || today(), e.id);
      cmp.push({ name: exName(e.exId), kg: Number(e.log.kg), reps: e.log.reps, prevKg: prev && Number(prev.log.kg) > 0 ? Number(prev.log.kg) : null, prevReps: prev ? prev.log.reps : null });
    }
    const nv = vids.filter((v) => v.d === c.d.id).length;
    return { bid: c.b.id, wi: c.wi, di: c.di, name: c.d.name, ms: Date.now() - WK.t0, sets, vol, recs, legs, cmp, nv, done: c.d.entries.filter((e) => e.log).length, om: c.d.entries.filter((e) => !e.log && e.omit).length, n: c.d.entries.length };
  }
  function viewSummary() {
    const s = ui.summary;
    const vol = s.vol >= 1000 ? `${F(s.vol / 1000, 1)} t` : s.vol > 0 ? `${F(Math.round(s.vol))} kg` : "–";
    const recs = s.recs.length ? `<div class="wk-rec"><span class="wk-live">${s.recs.length === 1 ? "Nowy rekord" : "Nowe rekordy"}</span>${s.recs.map((r) => `<b>${esc(r)}</b>`).join("")}</div>` : "";
    return `<div class="stack wk-sum">
      <div class="sum-hero"><img src="${STORK}" alt=""><div><div class="wk-done">Trening zakończony</div><h2 class="wk-sum-t">${esc(s.name)}</h2>
        <p class="sum-sub">${s.legs ? "Nogi zaliczone. Nie jesteś bocianem." : "Dobra robota."}${s.done < s.n ? ` Zapisane ćwiczenia: ${s.done} z ${s.n}${s.om ? `, pominięte: ${s.om}` : ""}.` : ""}</p></div></div>
      <div class="wk-kpis"><div class="card"><b class="num">${fmtDur(s.ms)}</b><span>czas</span></div><div class="card"><b class="num">${s.sets}</b><span>${s.sets === 1 ? "seria" : s.sets % 10 >= 2 && s.sets % 10 <= 4 && (s.sets % 100 < 10 || s.sets % 100 >= 20) ? "serie" : "serii"}</span></div><div class="card"><b class="num">${vol}</b><span>objętość</span></div></div>
      ${recs}
      ${s.cmp && s.cmp.length ? `<div class="card"><div class="label">W porównaniu z poprzednim razem</div>${s.cmp.map((x) => {
        const d = x.prevKg != null ? x.kg - x.prevKg : null;
        const tag = d == null ? `<span class="pill info">pierwszy raz</span>` : d > 0 ? `<span class="pill good">+${F(d, 2)} kg</span>` : d < 0 ? `<span class="pill warn">−${F(-d, 2)} kg</span>` : x.reps != null && x.prevReps != null && x.reps > x.prevReps ? `<span class="pill good">+${x.reps - x.prevReps} powt.</span>` : `<span class="pill info">bez zmian</span>`;
        return `<div class="sess"><div><b>${esc(x.name)}</b><div class="small muted">${F(x.kg, 2)} kg${x.reps != null ? ` × ${x.reps}` : ""}${x.prevKg != null ? ` · poprzednio ${F(x.prevKg, 2)} kg${x.prevReps != null ? ` × ${x.prevReps}` : ""}` : ""}</div></div>${tag}</div>`; }).join("")}</div>` : ""}
      ${s.nv ? `<button class="btn" data-act="tab" data-v="progress">Nagrania z tego treningu: ${s.nv} · zobacz w Postępie</button>` : ""}
      ${(() => { const bb = S.blocks.find((x) => x.id === s.bid); return bb && bb.weeks[s.wi] && bb.weeks[s.wi].days[s.di] ? `<button class="btn" data-act="shareDay" ${refAttr(bb, s.wi, s.di)}>Pochwal się (obraz treningu)</button>` : ""; })()}
      <button class="btn primary home-go" data-act="wkDone">Gotowe</button></div>`;
  }
  // zakończenie treningu: odhaczone serie niedokończonych ćwiczeń zapisują się jako wynik
  function wkFlushWip(c) {
    let any = false;
    c.d.entries.forEach((e, ei) => {
      if (e.log || !e.wip || !Array.isArray(e.wip.sets) || !e.wip.sets.length) return;
      const sets = e.wip.sets, last = sets[sets.length - 1];
      const s = E.suggest(S, { b: c.b, wi: c.wi, d: c.d, di: c.di, e });
      e.sug = s && s.kg != null ? s.kg : null; e.basis = s && s.basis != null ? Math.round(s.basis * 10) / 10 : null;
      e.log = { kg: last.kg, reps: last.reps, rpe: last.rpe, note: null, at: c.d.date || today() };
      if (sets.length > 1) e.log.sets = sets.map((x) => ({ ...x }));
      delete e.wip; any = true;
    });
    if (any) Store.touchBlock(c.b.id);
  }
  function wkFinishNow() {
    const c = wkCtx();
    if (c) {
      wkFlushWip(c);
      // czas treningu zostaje przy dniu (tylko gdy jest jakiś wynik); dokończenie dnia później dolicza czas
      const now = Date.now(), ms = now - WK.t0;
      if (ms >= 60000 && c.d.entries.some((e) => e.log)) {
        const p = dayMs(c.d) ? c.d.wk : null;
        c.d.wk = { t0: p && p.t0 ? p.t0 : WK.t0, t1: now, ms: (p ? Number(p.ms) : 0) + ms };
        Store.touchBlock(c.b.id);
      }
    }
    ui.summary = c ? wkSummary(c) : null;
    if (ui.summary && c && dayMs(c.d)) ui.summary.ms = dayMs(c.d);
    WK = null; restArm(); wkSave(); closeSheet(true);
    ui.tab = ui.summary ? "summary" : "home"; render(); window.scrollTo(0, 0);
  }
  function wkAskFinish(always) {
    const c = wkCtx(); if (!c) { wkFinishNow(); return; }
    const part = c.d.entries.filter((e) => !e.log && e.wip && e.wip.sets && e.wip.sets.length).length;
    const left = c.d.entries.filter((e) => !eDone(e) && !(e.wip && e.wip.sets && e.wip.sets.length)).length;
    if (!left && !part && !always) { wkFinishNow(); return; }
    openSheet(`<div><h3>Zakończyć trening?</h3><div class="sub">${!left ? "Wszystkie ćwiczenia zapisane. Zobaczysz podsumowanie." : left === c.d.entries.length ? "Nie zapisałeś jeszcze żadnego wyniku." : `Bez wyniku: ${left} z ${c.d.entries.length} ${c.d.entries.length === 1 ? "ćwiczenia" : "ćwiczeń"}.`}${part ? ` Odhaczone serie (${part === 1 ? "1 ćwiczenie" : part + " ćwiczenia"}) zapiszą się jako wynik.` : ""}</div></div>
      ${left ? `<label class="field"><span>Dlaczego pomijasz? <span class="muted small">(nieobowiązkowe)</span></span><input class="input" id="wk-omit-note" placeholder="np. ból barku, brak sprzętu, brak czasu"></label>
      <button class="btn primary" data-act="wkFinishOmit">Zakończ i pomiń pozostałe (${left})</button>
      <button class="btn" data-act="wkFinishYes">Zakończ, uzupełnię później</button>` : `<button class="btn primary" data-act="wkFinishYes">Zakończ trening</button>`}
      <button class="btn" data-act="wkStay">Wróć do treningu</button>`);
  }
  setInterval(() => { const t = document.getElementById("wk-time"); if (t && WK) t.textContent = fmtDur(Date.now() - WK.t0); restTick(); }, 1000);

  // ---- minutnik przerw: rusza sam po zapisaniu wyniku w trybie treningu (albo przyciskiem „Przerwa”).
  // Koniec przerwy zapamiętany jako godzina (WK.rest.end), więc liczy dobrze także po wyjściu z aplikacji i powrocie.
  // Domyślne czasy osobno dla bojów głównych (ćwiczenia startowe / T1 / main) i pozostałych; ostatni wybór zostaje w ustawieniach.
  // ta sama ikona zegara co „Minutnik” w dolnym pasku
  const CHECK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const DASH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M7 12h10"/></svg>';
  const CLOCK_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>`;
  const REST_MAIN = [90, 120, 180, 240, 300], REST_ACC = [45, 60, 90, 120, 180];
  const restDef = (main) => Number(main ? S.settings.restMain : S.settings.restAcc) || (main ? 180 : 90);
  const isMainEntry = (e) => !!e && ((S.exercises[e.exId] || {}).comp || e.tier === "T1" || e.tier === "main");
  let restTimer = 0;
  function restArm() {
    clearTimeout(restTimer); restTimer = 0; restNative();
    if (!WK || !WK.rest || WK.rest.done) return;
    restTimer = setTimeout(restRing, Math.max(0, WK.rest.end - Date.now()) + 50);
  }
  // ćwiczenie, które teraz robisz: pierwsze bez wyniku w dniu treningu (gdy wszystko zapisane: ostatnie)
  function restCurrent() {
    const c = wkCtx(); if (!c) return null;
    return c.d.entries.find((x) => !eDone(x)) || c.d.entries[c.d.entries.length - 1] || null;
  }
  function restStart(e) {
    if (!WK) return;
    const main = e ? isMainEntry(e) : (WK.rest ? WK.rest.main : true), dur = restDef(main);
    WK.rest = { end: Date.now() + dur * 1000, dur, main, ex: e ? exName(e.exId) : (WK.rest && WK.rest.ex) || null, done: false };
    wkSave(); restArm();
  }
  function restRing() {
    if (!WK || !WK.rest || WK.rest.done) return;
    if (Date.now() < WK.rest.end - 200) { restArm(); return; }
    WK.rest.done = true; wkSave();
    try { if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]); } catch { }
    if (!document.hidden) { restBeep(); toast("Koniec przerwy. Czas na kolejną serię."); }
    else restNotify();
    render();
  }
  let audioCtx = null;
  // dźwięk na telefonie wymaga wcześniejszego dotknięcia: „odblokowujemy” go przy zapisie lub starcie przerwy
  function restBeepPrime() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === "suspended") audioCtx.resume(); } catch { } }
  function restBeep() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      [0, 0.25, 0.5].forEach((t) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain(), at = audioCtx.currentTime + t;
        o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.3, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
        o.start(at); o.stop(at + 0.2);
      });
    } catch { }
  }
  // aplikacja na Androida (Capacitor): powiadomienie o końcu przerwy planuje system telefonu, więc przyjdzie też przy zablokowanym ekranie
  const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const LN = NATIVE && window.Capacitor.Plugins ? window.Capacitor.Plugins.LocalNotifications : null;
  const REST_NID = 7001;
  let lnPerm = "default", lnExact = true;
  function lnRefresh() {
    if (!LN) return;
    LN.checkPermissions().then((r) => { lnPerm = r.display === "granted" ? "granted" : r.display === "denied" ? "denied" : "default"; if (WK && WK.view === "timer") render(); }).catch(() => { });
    if (LN.checkExactNotificationSetting) LN.checkExactNotificationSetting().then((r) => { lnExact = r.exact_alarm !== "denied"; if (WK && WK.view === "timer") render(); }).catch(() => { });
  }
  function lnAsk() { if (LN && lnPerm === "default") LN.requestPermissions().then(lnRefresh).catch(() => { }); }
  function restNative() {
    if (!LN) return;
    const r = WK && WK.rest;
    LN.cancel({ notifications: [{ id: REST_NID }] }).catch(() => { }).finally(() => {
      if (!r || r.done || r.end <= Date.now() + 500) return;
      LN.schedule({ notifications: [{ id: REST_NID, title: "Koniec przerwy", body: "Czas na kolejną serię." + (r.ex ? ` (${r.ex})` : ""), schedule: { at: new Date(r.end), allowWhileIdle: true } }] }).catch(() => { });
    });
  }
  const canNotify = () => !!LN || (!window.claude && Store.mode !== "cloud" && "Notification" in window && "serviceWorker" in navigator && /^https?:$/.test(location.protocol));
  const notifPerm = () => (LN ? lnPerm : "Notification" in window ? Notification.permission : "denied");
  function restNotify() {
    if (LN || !canNotify() || Notification.permission !== "granted") return;
    const body = "Czas na kolejną serię." + (WK && WK.rest && WK.rest.ex ? ` (${WK.rest.ex})` : "");
    navigator.serviceWorker.ready.then((r) => r.showNotification("Koniec przerwy", { body, tag: "storklift-rest", renotify: true, vibrate: [300, 150, 300, 150, 300], icon: "icon-192.png", badge: "icon-192.png" })).catch(() => { });
  }
  // minutnik: pozostały czas (ujemny = po czasie)
  const restLeft = () => (WK && WK.rest ? Math.round((WK.rest.end - Date.now()) / 1000) : null);
  const fmtRest = (sec) => (sec < 0 ? "+" : "") + fmtDur(Math.abs(sec) * 1000);
  function restPill() {
    // na ekranie Minutnik czas jest na tarczy, więc w pasku strzałka powrotu do planu dnia
    if (WK.view === "timer") return `<button class="wk-rest idle" data-act="wkView" data-v="plan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Plan</button>`;
    const left = restLeft();
    if (left == null) return `<button class="wk-rest idle" data-act="restGo">${CLOCK_ICON}Przerwa</button>`;
    // po czasie (czerwone) dotknięcie zeruje minutnik; w trakcie przerwy otwiera ekran Minutnik
    return `<button class="wk-rest${left <= 0 ? " over" : ""}" data-act="restPill"><span class="num" id="wk-rest">${fmtRest(left)}</span><small>przerwa</small></button>`;
  }
  function restTick() {
    if (!WK) return;
    const left = restLeft();
    // po 10 minutach po czasie minutnik sam znika
    if (left != null && left < -600) { WK.rest = null; wkSave(); render(); return; }
    const pill = document.getElementById("wk-rest"); if (pill) { pill.textContent = left == null ? "" : fmtRest(left); pill.parentElement.classList.toggle("over", left <= 0); }
    const big = document.getElementById("rest-big"); if (big) big.textContent = left == null ? fmtDur(restDef(isMainEntry(restCurrent())) * 1000) : fmtRest(left);
    const ring = document.getElementById("rest-ring");
    if (ring) { const frac = left == null || left <= 0 ? 1 : Math.min(1, left / WK.rest.dur); ring.style.strokeDashoffset = String(Math.round((1 - frac) * 1000) / 1000 * 100); ring.classList.toggle("over", left != null && left <= 0); }
  }
  function viewTimer() {
    const r = WK.rest, left = restLeft(), frac = left == null || left <= 0 ? 1 : Math.min(1, left / r.dur);
    const chips = (list, main) => list.map((v) => `<button data-act="restPreset" data-v="${v}" data-main="${main ? 1 : ""}" aria-pressed="${restDef(main) === v}">${fmtDur(v * 1000)}</button>`).join("");
    const notify = canNotify() && notifPerm() === "default" ? `<button class="btn" data-act="restPerm">Włącz powiadomienie o końcu przerwy</button>
        <p class="small muted" style="margin:-0.375rem 0 0">Przyda się, gdy wyjdziesz z aplikacji albo zablokujesz telefon.</p>`
      : canNotify() && notifPerm() === "denied" ? `<p class="small muted" style="margin:0">Powiadomienia są wyłączone w ustawieniach telefonu, więc po wyjściu z aplikacji minutnik nie da znać. Po powrocie pokaże dobry czas.</p>`
      : LN && !lnExact ? `<button class="btn" data-act="restExact">Pozwól na powiadomienie co do sekundy</button>
        <p class="small muted" style="margin:-0.375rem 0 0">Bez tej zgody Android może spóźnić powiadomienie o końcu przerwy. Włącz „Alarmy i przypomnienia” dla Storklift.</p>`
      : !canNotify() ? `<p class="small muted" style="margin:0">Tutaj minutnik zadzwoni i zawibruje tylko przy otwartej aplikacji. W aplikacji zainstalowanej na telefonie może też wysłać powiadomienie.</p>` : "";
    return `<div class="card rest">
      <div class="rest-k">${left == null ? `Przerwa${restCurrent() ? ` · ${esc(exName(restCurrent().exId))}` : ""}` : `${left > 0 ? "Przerwa" : "Koniec przerwy"}${r.ex ? ` · ${esc(r.ex)}` : ""}`}</div>
      <div class="rest-dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" pathLength="100" class="rest-bg"/>
        <circle cx="60" cy="60" r="52" pathLength="100" id="rest-ring" class="rest-fg${left != null && left <= 0 ? " over" : ""}" style="stroke-dashoffset:${(1 - frac) * 100}"/></svg>
        <span class="num" id="rest-big" role="timer" aria-live="off">${left == null ? fmtDur(restDef(isMainEntry(restCurrent())) * 1000) : fmtRest(left)}</span></div>
      ${left == null ? `<button class="btn primary" data-act="restGo">Zacznij przerwę</button>`
        : `<div class="row3"><button class="btn" data-act="restAdd" data-v="-15">−15 s</button><button class="btn" data-act="restAdd" data-v="15">+15 s</button><button class="btn" data-act="restGo" data-again="1">Od nowa</button></div>
        <button class="btn" data-act="restSkip">${left > 0 ? "Pomiń przerwę" : "Wyłącz minutnik"}</button>`}
      <label class="check"><input type="checkbox" data-change="settingBool" data-key="restAuto" ${S.settings.restAuto !== false ? "checked" : ""}> Włączaj przerwę sama po zapisaniu wyniku</label>
      </div>
      <div class="card rest-set"><div class="label">Przerwa po bojach głównych</div><div class="chips">${chips(REST_MAIN, true)}</div>
      <div class="label">Po pozostałych ćwiczeniach</div><div class="chips">${chips(REST_ACC, false)}</div>${notify}</div>`;
  }

  const openDays = new Set();
  // pominięte ćwiczenie (entry.omit), pominięty dzień (day.omit), zakończony blok (block.closed) — decyzja Pawła 15.12.2026:
  // zamykają plan bez wyniku, z nieobowiązkową notatką „dlaczego”; można cofnąć. Do e1RM i progresji liczą się tylko wyniki.
  const eDone = (e) => !!(e.log || e.omit);
  const dClosed = (b, d) => !!(b && b.closed) || !!d.omit || (d.entries.length > 0 && d.entries.every(eDone));
  function viewDayRow(b, wi, d, di, nx) {
    const total = d.entries.length, done = d.entries.filter(eDone).length;
    const wipN = d.entries.reduce((n, e) => n + (!e.log && e.wip && e.wip.sets ? 1 : 0), 0);
    const logged = d.entries.filter((e) => e.log).length;
    const st = d.omit ? "pominięty" + (d.omit.note ? ": " + d.omit.note : "") : !total ? "brak ćwiczeń" : done === total ? (logged === total ? "zrobiony" : logged ? `zrobiony, pominięte ${total - logged}` : "pominięty") : b.closed ? (logged ? `${logged}/${total} ćwiczeń · blok zakończony` : "nie zrobiony · blok zakończony") : done || wipN ? `${done}/${total} ćwiczeń` : `${total} ${plural(total, "ćwiczenie", "ćwiczenia", "ćwiczeń")}`;
    const stCls = d.omit || (total && done === total && !logged) || (b.closed && done < total) ? " sk" : total && done === total ? " ok" : "";
    const when = d.date === today() ? "dziś" : fmtDate(d.date);
    const isNext = !WK && nx && nx.b.id === b.id && nx.wi === wi && nx.di === di;
    return `<section class="day day-c ${dayClass(di)}${isNext ? " next" : ""}" id="day-${esc(d.id)}" aria-label="${esc(d.name)}">
      <div class="day-row"><button class="day-tog" data-act="dayToggle" data-d="${esc(d.id)}" aria-expanded="false">
        <span class="day-st${stCls || (isNext ? " nx" : "")}" aria-hidden="true">${stCls === " sk" ? DASH_ICON : CHECK_ICON}</span><span class="day-row-t"><b>${esc(d.name)}</b><span class="${stCls === " ok" ? "ok" : ""}">${esc(st)}${dayMs(d) ? " · " + esc(fmtMin(dayMs(d))) : ""}${when ? " · " + esc(when) : ""}</span></span><span class="chev" aria-hidden="true">›</span></button>
        ${isNext ? `<button class="btn primary day-go" data-act="wkGo" ${refAttr(b, wi, di)}>Zacznij</button>` : ""}</div>
    </section>`;
  }
  function viewDay(b, wi, d, di, collapsible) {
    const total = d.entries.length, done = d.entries.filter(eDone).length, closed = dClosed(b, d);
    const groups = [];
    d.entries.forEach((e, ei) => {
      const g = groups[groups.length - 1];
      if (g && g.exId === e.exId) g.items.push([e, ei]); else groups.push({ exId: e.exId, items: [[e, ei]] });
    });
    const flags = flaggedEntries();
    const body = groups.map((g) => {
      const ex = S.exercises[g.exId] || {};
      const fam = ex.family && ex.family !== "other" ? `<small>${FAMILY[ex.family]}</small>` : "";
      const rows = g.items.map(([e, ei]) => viewEntry(b, wi, d, di, e, ei, flags)).join("");
      return `<div class="exg"><div class="exg-name">${esc(exName(g.exId))}${fam}</div>${rows}</div>`;
    }).join("");
    return `<section class="day ${dayClass(di)}" id="day-${esc(d.id)}" aria-label="${esc(d.name)}">
      <div class="day-head">${d.omit ? `<span class="day-st sk" aria-label="pominięty">${DASH_ICON}</span>` : total && done === total ? `<span class="day-st ok" aria-label="zrobiony">${CHECK_ICON}</span>` : ""}${collapsible ? `<button class="day-title day-tog-open" data-act="dayToggle" data-d="${esc(d.id)}" aria-expanded="true"><span class="chev open" aria-hidden="true">›</span>${esc(d.name)}</button>` : `<span class="day-title">${esc(d.name)}</span>`}<span class="day-date">${esc(fmtDate(d.date))}</span>
        <span class="day-count"${dayMs(d) && total && done === total ? ` title="czas treningu">${esc(fmtMin(dayMs(d)))}` : `>${done}/${total}`}</span>
        <button class="icon-btn" data-act="dayMenu" ${refAttr(b, wi, di)} aria-label="Opcje dnia">⋯</button></div>
      ${d.omit ? `<div class="omit-note"><span><b>Dzień pominięty</b>${d.omit.note ? ` · ${esc(d.omit.note)}` : ""}</span><button class="mini-btn" data-act="dayUnomit" ${refAttr(b, wi, di)}>Cofnij</button></div>` : ""}
      ${body || `<div class="exg"><p class="muted small">Brak ćwiczeń w tym dniu.</p></div>`}
      <div class="day-foot"><button class="day-add" data-act="addEntry" ${refAttr(b, wi, di)}>+ Dodaj ćwiczenie</button>
        ${!WK && total && !closed ? `<button class="day-start" data-act="wkGo" ${refAttr(b, wi, di)}>Zacznij trening ›</button>` : ""}</div>
    </section>`;
  }

  const lastKgText = (exId, log) => log.kgText ? esc(log.kgText) : num0(log.kg) ? `${F(log.kg, 2)} kg` : (S.exercises[exId] || {}).bw ? "masa ciała" : "—";
  const num0 = (v) => v != null && Number(v) > 0;
  function viewEntry(b, wi, d, di, e, ei, flags) {
    let right = "";
    if (e.log) {
      const kg = e.log.kg;
      const kgTxt = e.log.kgText ? esc(e.log.kgText) : kg != null ? `${F(kg, 2)} kg` : "—";
      const parts = [];
      if (e.log.rpe != null) parts.push(`RPE ${F(e.log.rpe)}`);
      if (e.log.reps != null) parts.push(`${e.log.reps} powt.`);
      if (Array.isArray(e.log.sets) && e.log.sets.length > 1) parts.push(`${e.log.sets.length} serie`);
      const ev = E.evaluate(S, e) || {};
      let pill = `<span class="pill good done-pill">✓ zrobione</span>`;
      if (e.skip) pill = `<span class="pill info">✓ poza e1RM</span>`;
      else if (flags.has(e.id)) pill = `<span class="pill bad">! skok e1RM +${Math.round(flags.get(e.id).change * 100)}%</span>`;
      else if (ev.over) pill = `<span class="pill warn">RPE +${F(ev.over)} ponad plan</span>`;
      else if (ev.under) pill = `<span class="pill info">lżej o ${F(ev.under)} RPE</span>`;
      right = `<div class="res"><span class="res-kg num">${kgTxt}</span><span class="res-sub">${parts.join(" · ")}</span>${pill}</div>`;
    } else if (e.omit || d.omit || b.closed) {
      right = `<div class="res"><span class="res-kg none omit-tag">${e.omit || d.omit ? "pominięte" : "nie zrobione"}</span>${e.omit && e.omit.note ? `<span class="res-sub">${esc(e.omit.note)}</span>` : ""}</div>`;
    } else {
      const s = E.suggest(S, { b, wi, d, di, e });
      const wipN = e.wip && Array.isArray(e.wip.sets) ? e.wip.sets.length : 0;
      if (wipN) { const w = e.wip.sets[wipN - 1]; right = `<div class="res"><span class="res-kg num">${w.kg != null ? F(w.kg, 2) + " kg" : "—"}</span><span class="res-sub">${w.reps != null ? w.reps + " powt." : ""}</span><span class="pill info">${wipN} z ${Math.max(wipN, planSets(e))} serii</span></div>`; }
      else if (s && s.kg != null) right = `<div class="res"><span class="res-kg sug num">${s.src === "manual" || s.src === "kg" || s.src === "prog" ? "" : "≈ "}${F(s.kg, 2)} kg</span>${s.src === "prog" ? "" : s.lo != null && s.lo !== s.hi ? `<span class="res-sub">${F(s.lo, 2)}–${F(s.hi, 2)}</span>` : ""}</div>`;
      else {
        // bez sugestii (np. ciężar dowolny @ RPE): ostatni wynik tego ćwiczenia
        const last = E.lastLogBefore(S, e.exId, d.date, e.id);
        right = last ? `<div class="res"><span class="res-sub">ostatnio</span><span class="res-kg last num">${lastKgText(e.exId, last.log)}</span><span class="res-sub">${[last.log.reps != null ? last.log.reps + " powt." : "", last.log.rpe != null ? "RPE " + F(last.log.rpe) : ""].filter(Boolean).join(" · ")}</span></div>`
          : `<div class="res"><span class="res-kg none">dobierz ciężar</span></div>`;
      }
    }
    const nv = vidsOf(e.id).length;
    if (nv) right = right.replace(/<\/div>$/, `<span class="pill info">▶ ${nv === 1 ? "nagranie" : nv + " nagrania"}</span></div>`);
    const note = e.log && e.log.note ? `<div class="note-line">„${esc(e.log.note)}”</div>` : e.note ? `<div class="note-line">${esc(e.note)}</div>` : "";
    return `<button class="entry" data-act="log" ${refAttr(b, wi, di, ei)}>
      <div class="rx"><div class="rx-main">${rxText(e)}</div><div class="rx-sub">${rxSub(e)}</div></div>${right}</button>${note}`;
  }

  // ---------------------------------------------------------------- Postęp
  function usedExercises() {
    const counts = new Map();
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) if (e.log) counts.set(e.exId, (counts.get(e.exId) || 0) + 1);
    return counts;
  }
  function viewProgress() {
    const counts = usedExercises();
    const list = Object.values(S.exercises).filter((x) => counts.has(x.id) && !x.bw);
    if (!list.length) return `<div class="stack"><h2 class="h2">Postęp</h2><div class="card empty"><img class="empty-stork" src="${STORK}" alt=""><div class="big">Brak wyników</div><p class="muted">Zapisz pierwsze serie, a tu pojawi się e1RM i jego trend.</p></div>${progTiles()}${galleryCard()}</div>`;
    if (!ui.ex || !list.some((x) => x.id === ui.ex)) ui.ex = list[0].id;
    const order = ["squat", "bench", "deadlift", "other"];
    const opts = order.map((f) => {
      const items = list.filter((x) => x.family === f).sort((a, b) => (b.comp - a.comp) || a.name.localeCompare(b.name));
      if (!items.length) return "";
      return `<optgroup label="${FAMILY[f]}">${items.map((x) => `<option value="${esc(x.id)}" ${x.id === ui.ex ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</optgroup>`;
    }).join("");
    const ex = S.exercises[ui.ex];
    const a = E.analyze(S, ui.ex);
    const cur = a.current;
    const set = S.settings;
    // zmiana w 4 tygodnie
    let delta = null;
    if (cur && cur.lastDate) {
      const ref = E.addDays(cur.lastDate, -27);
      const past = E.analyze(S, ui.ex, { before: ref }).current; // tylko z wyników, bez ręcznego e1RM
      if (past && !past.low) delta = cur.value / past.value - 1;
    }
    const sessions = a.sessions.slice().reverse();
    const flaggedCount = a.sessions.filter((s) => s.flagged).length;
    const sessHtml = sessions.slice(0, ui.allSess ? 999 : 10).map((s) => {
      const t = s.top;
      const tag = s.skipped ? `<span class="pill info">poza e1RM</span>` : s.flagged ? `<span class="pill bad">! skok +${Math.round(s.change * 100)}%</span>` : !s.reliable ? `<span class="pill info">niskie RPE</span>` : "";
      const conf = s.flagged ? `<button class="btn link" data-act="confirmSession" data-entry="${esc(t.entryId)}">To prawdziwy wynik — wlicz</button>` : "";
      return `<div class="sess"><div><div><b>${esc(fmtDate(s.date))}</b> <span class="muted small">${S.plans.length > 1 ? esc(planName((S.blocks.find((x) => x.id === s.blockId) || {}).planId)) + " · " : ""}${esc(s.blockName)} · T${s.wi + 1} · ${esc(s.dayName)}</span></div>
        <div class="small">${F(t.kg, 2)} kg × ${t.reps} @ RPE ${F(t.rpe)} ${tag}</div>${conf}</div>
        <div class="num" style="font-size:1.375rem;font-weight:700">${F(s.value)}</div></div>`;
    }).join("");
    const fam = ex.family;
    const multi = S.plans.length > 1;
    const weeks = E.weeklyByFamily(S, fam, multi ? ui.planId : null).reverse();
    const weekRows = weeks.slice(0, 16).map((r) => `<tr><td>${esc(r.blockName.replace("Blok ", "B"))} T${r.wi + 1} <span class="muted">${esc(fmtDate(r.start, false))}</span></td>
      <td>${r.sets}</td><td>${Math.round(r.reps)}</td><td>${F(r.volume / 1000, 1)}</td><td>${r.top ? F(r.top) : "–"}</td></tr>`).join("");
    return `<div class="stack">
      <h2 class="h2">Postęp</h2>
      <div class="ex-chips" role="group" aria-label="Ćwiczenie">${(() => {
        // tylko trzy boje startowe i „Inne ▾” z listą pozostałych ćwiczeń (uwaga Pawła 01.12.2026)
        const comp = ["squat", "bench", "deadlift"].map((f) => list.find((x) => x.comp && x.family === f)).filter(Boolean);
        const others = list.filter((x) => !comp.includes(x));
        const sel = others.find((x) => x.id === ui.ex);
        return comp.map((x) => `<button class="chip" data-act="progEx" data-v="${esc(x.id)}" aria-pressed="${x.id === ui.ex}">${esc({ squat: "Przysiad", bench: "Wyciskanie", deadlift: "Martwy" }[x.family])}</button>`).join("")
          + (others.length ? `<button class="chip" data-act="progOther" aria-pressed="${!!sel}">Inne ▾</button>` : "");
      })()}</div>
      <div class="card">
        <div class="hero"><span class="label">Bieżący e1RM · ${esc(ex.name)} <button class="qmark" data-act="howSheet" aria-label="Jak aplikacja liczy e1RM">?</button></span>
          <span class="hero-num">${cur ? F(cur.value) : "–"}<small>kg</small></span>
          <span class="small muted">${cur ? (cur.low ? "Mało pewne: tylko serie z niskim RPE." : `Średnia z ${Math.min(set.sessions, cur.from.length)} ostatnich sesji · serie RPE ≥ ${F(set.minRpe)}, do ${set.maxReps} powt.`) : "Brak serii, z których da się policzyć e1RM."}</span>
        </div>
        <div class="kpis">
          <div class="kpi"><div class="label">Najlepszy</div><div class="v">${a.best ? F(a.best.value) : "–"}</div><div class="small muted">${a.best ? esc(fmtDate(a.best.date)) : ""}</div></div>
          <div class="kpi"><div class="label">Zmiana 4 tyg.</div><div class="v" style="color:${delta == null ? "inherit" : delta >= 0 ? "var(--good)" : "var(--bad)"}">${delta == null ? "–" : (delta >= 0 ? "+" : "−") + F(Math.abs(delta) * 100) + "%"}</div><div class="small muted">względem e1RM sprzed 4 tygodni</div></div>
        </div>
        ${adv() && E.baseTm(S, ui.planId, ui.ex) ? `<p class="small muted" style="margin:10px 0 0">Training max (TM) w tym treningu: <b>${F(E.baseTm(S, ui.planId, ui.ex), 2)} kg</b> (do serii na % TM).</p>` : ""}${(() => { const pr = bestSingle(ui.ex); return pr ? `<p class="small muted" style="margin:6px 0 0">Rekord (najcięższy single): <b>${F(pr.kg, 2)} kg</b>${pr.at ? " · " + esc(fmtDate(pr.at, false)) : ""}.</p>` : ""; })()}
        <div class="chart-wrap" id="chart"></div>
        <div class="legend"><span><i style="background:var(--accent)"></i>e1RM sesji</span><span><i style="border:2px solid var(--muted);background:transparent"></i>niskie RPE lub pominięty (niewliczone)</span><span><i style="border:2px solid var(--bad);background:transparent"></i>podejrzany skok</span><span><i style="background:none;border-top:2px dashed var(--ink-2);border-radius:0;height:0;width:.875rem"></i>bieżący e1RM</span></div>
      </div>
      ${progTiles()}${regularityCard()}${weekMuscles()}${galleryCard()}
      ${(() => {
        const items = [];
        for (const b of S.blocks) b.weeks.forEach((w, wi) => w.days.forEach((d, di) => d.entries.forEach((e, ei) => {
          if (e.exId === ui.ex && missRpe(e)) items.push({ b, wi, d, di, ei, e, date: e.log.at || d.date || "" });
        })));
        if (!items.length) return "";
        items.sort((x, y) => y.date.localeCompare(x.date));
        const multi = S.plans.length > 1;
        const list = items.slice(0, 8).map((x) => `<div class="rpe-miss"><button class="rpe-miss-t" data-act="gotoEntry" ${refAttr(x.b, x.wi, x.di, x.ei)}><div class="t">${esc(fmtDate(x.date))} · ${F(Number(x.e.log.kg), 2)} kg × ${x.e.log.reps != null ? x.e.log.reps : esc(x.e.reps || "?")}</div><div class="s">${multi ? esc(planName(x.b.planId)) + " · " : ""}${esc(x.b.name)} · T${x.wi + 1} · ${esc(x.d.name)}</div></button>
          <span class="rpe-miss-a"><button class="mini-btn" data-act="gotoEntry" ${refAttr(x.b, x.wi, x.di, x.ei)}>Uzupełnij</button><button class="mini-btn" data-act="rpeIgnore" ${refAttr(x.b, x.wi, x.di, x.ei)}>Ignoruj</button></span></div>`).join("");
        return `<div class="banner warn" style="display:grid;gap:8px"><div>${items.length} ${items.length === 1 ? "zapisana seria nie ma" : "zapisanych serii nie ma"} RPE. Bez RPE nie da się policzyć e1RM, więc te wyniki nie trafiają na wykres ani do sugestii na kolejne tygodnie. Kliknij serię, żeby od razu uzupełnić RPE.</div>
          <div>${list}</div>${items.length > 8 ? `<div class="small">…i jeszcze ${items.length - 8}.</div>` : ""}${items.length > 1 ? `<button class="btn link rpe-all" data-act="rpeIgnore">Ignoruj wszystkie (${items.length})</button>` : ""}</div>`;
      })()}
      ${flaggedCount ? `<div class="banner bad">Masz ${flaggedCount} ${flaggedCount === 1 ? "wynik oznaczony" : "wyniki oznaczone"} jako skok e1RM powyżej ${Math.round(set.jump * 100)}%. Nie liczą się do bieżącego e1RM, dopóki ich nie potwierdzisz albo kolejna sesja nie pokaże podobnego poziomu.</div>` : ""}
      <div class="card"><div class="label" style="margin-bottom:4px">Sesje</div>${sessHtml || '<p class="muted small">Brak sesji.</p>'}
        ${sessions.length > 10 ? `<button class="btn link" data-act="allSess">${ui.allSess ? "Pokaż mniej" : `Pokaż wszystkie (${sessions.length})`}</button>` : ""}</div>
      <div class="card"><div class="label" style="margin-bottom:6px">Tygodnie · ${FAMILY[fam]}${fam === "other" ? "" : " (wszystkie warianty)"}${multi ? ` · ${esc(planName(ui.planId))}` : ""}</div>
        <div class="table-wrap"><table><thead><tr><th>Tydzień</th><th>Serie</th><th>Powt.</th><th>Tonaż t</th><th>Top e1RM</th></tr></thead><tbody>${weekRows || '<tr><td colspan="5" class="muted">Brak danych</td></tr>'}</tbody></table></div>
      </div>
    </div>`;
  }


  // ---- Postęp: przegląd wg makiety (01.12.2026): kafelki Rekordy i Pomiary, galeria nagrań
  // Rekord = najcięższy single (dowolne RPE), osobno dla każdego ćwiczenia
  function records() {
    const best = new Map();
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) {
      if (!e.log || (S.exercises[e.exId] || {}).bw) continue;
      const cand = [];
      if (Array.isArray(e.log.sets) && e.log.sets.length) e.log.sets.forEach((x) => cand.push(x)); else cand.push({ kg: e.log.kg, reps: e.log.reps != null ? e.log.reps : E.targetReps(e) });
      for (const x of cand) {
        const kg = Number(x.kg); if (!(kg > 0) || Number(x.reps) !== 1) continue;
        const cur = best.get(e.exId);
        if (!cur || kg > cur.kg) best.set(e.exId, { exId: e.exId, kg, date: e.log.at || d.date || "" });
      }
    }
    const ord = { squat: 0, bench: 1, deadlift: 2, other: 3 };
    return [...best.values()].sort((a, b) => { const A = S.exercises[a.exId] || {}, B = S.exercises[b.exId] || {}; return (ord[A.family] ?? 3) - (ord[B.family] ?? 3) || (B.comp - A.comp) || b.kg - a.kg; });
  }
  const bodyLog = () => (Array.isArray(S.settings.body) ? S.settings.body.slice().sort((a, b) => a.d.localeCompare(b.d)) : []);
  function progTiles() {
    const rec = records(), body = bodyLog(), last = body[body.length - 1];
    const ord = { squat: 0, bench: 1, deadlift: 2, other: 3 };
    const top = rec.slice().sort((a, b) => ((S.exercises[b.exId] || {}).comp - (S.exercises[a.exId] || {}).comp) || (ord[(S.exercises[a.exId] || {}).family] ?? 3) - (ord[(S.exercises[b.exId] || {}).family] ?? 3));
    const recTxt = rec.length ? top.slice(0, 3).map((r) => `<span class="tile-line"><span>${esc(FAMILY[(S.exercises[r.exId] || {}).family] && (S.exercises[r.exId] || {}).comp ? FAMILY[S.exercises[r.exId].family] : exName(r.exId))}</span><b>${F(r.kg, 2)} kg</b></span>`).join("") : `<span class="small muted">Najcięższy single (1 powt.) pojawi się tutaj.</span>`;
    let bodyTxt = `<span class="small muted">Dodaj masę ciała.</span>`;
    if (last) {
      const first = body.find((x) => x.d >= E.addDays(last.d, -30)) || body[0];
      const ch = last.kg - first.kg;
      bodyTxt = `<span class="tile-big">${F(last.kg, 1)} kg</span><span class="small muted">${esc(fmtDate(last.d))}${first !== last && Math.abs(ch) >= 0.05 ? ` · ${ch > 0 ? "+" : "−"}${F(Math.abs(ch), 1)} kg w miesiąc` : ""}</span>`;
    }
    return `<div class="tiles">
      <button class="card tile" data-act="recSheet"><span class="label">Rekordy</span>${recTxt}</button>
      <button class="card tile" data-act="bodySheet"><span class="label">Pomiary</span><span class="small muted" style="margin-top:-2px">Masa ciała</span>${bodyTxt}</button>
    </div>`;
  }
  function galleryCard() {
    const list = vids.slice().sort((a, b) => b.at - a.at);
    if (!list.length) return `<div class="card gallery"><div class="label">Galeria nagrań</div><p class="small muted" style="margin:0">Nagrania z zakładki Kamera w trakcie treningu pojawią się tutaj. Są tylko w tym telefonie.</p></div>`;
    const shown = ui.allVids ? list : list.slice(0, 6);
    return `<div class="card gallery"><div class="label">Galeria nagrań · ${list.length}</div>
      <div class="vid-grid">${shown.map((v) => `<button class="vid-tile" data-act="vidPlay" data-v="${esc(v.id)}" aria-label="Odtwórz: ${esc(exName(v.exId))}"><span class="vid-play-ic" aria-hidden="true">▶</span>
        <span class="vid-cap"><b>${esc(exName(v.exId))}</b>${v.kg != null ? F(v.kg, 2) + " kg · " : ""}${esc(fmtDate(v.date, false))}</span></button>`).join("")}</div>
      ${list.length > 6 ? `<button class="btn link" data-act="allVids">${ui.allVids ? "Pokaż mniej" : `Pokaż wszystkie (${list.length})`}</button>` : ""}</div>`;
  }
  function sheetRecords() {
    const rr = repRecords(), ord = { squat: 0, bench: 1, deadlift: 2, other: 3 };
    const ids = [...rr.keys()].sort((a, b) => { const A = S.exercises[a] || {}, B = S.exercises[b] || {}; return (B.comp - A.comp) || (ord[A.family] ?? 3) - (ord[B.family] ?? 3) || exName(a).localeCompare(exName(b)); });
    openSheet(`<div><h3>Rekordy</h3><div class="sub">Najcięższy ciężar na co najmniej 1, 3, 5 i 10 powtórzeń. Rekord (single) to kolumna 1RM.</div></div>
      ${ids.length ? `<div class="table-wrap"><table class="rm-table"><thead><tr><th>Ćwiczenie</th>${REP_RM.map((n) => `<th>${n}RM</th>`).join("")}</tr></thead><tbody>
        ${ids.map((id) => `<tr><td>${esc(exName(id))}</td>${REP_RM.map((n) => { const r = rr.get(id)[n]; return `<td${r && n === 1 ? ' class="rm1"' : ""}>${r ? F(r.kg, 2) : "–"}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`
        : `<p class="muted">Jeszcze nie ma rekordów. Zapisz pierwsze serie, a pojawią się tutaj.</p>`}`);
  }
  function sheetBody() {
    const body = bodyLog().reverse();
    openSheet(`<div><h3>Masa ciała</h3><div class="sub">Pomiary są na Twoim koncie razem z treningami.</div></div>
      <div class="row2"><label class="field"><span>Masa (kg)</span><input class="input num" id="b-kg" inputmode="decimal" placeholder="np. 82,4" value="${body[0] ? F(body[0].kg, 1) : ""}"></label>
        <label class="field"><span>Data</span><input class="input" id="b-d" type="date" value="${today()}"></label></div>
      <div class="btn-row"><button class="btn primary" data-act="bodyAdd">Zapisz pomiar</button></div>
      ${body.length ? `<div>${body.slice(0, 20).map((x) => `<div class="sess"><div><b class="num">${F(x.kg, 1)} kg</b><div class="small muted">${esc(fmtDate(x.d))}</div></div><button class="icon-btn" data-act="bodyDel" data-v="${esc(x.d)}" aria-label="Usuń pomiar z ${esc(fmtDate(x.d))}">×</button></div>`).join("")}</div>` : ""}`);
  }
  function drawChart() {
    const host = $("#chart");
    if (!host || !ui.ex) return;
    const a = E.analyze(S, ui.ex);
    const pts = a.sessions.filter((s) => s.date);
    if (pts.length < 2) { host.innerHTML = `<p class="muted small">Za mało sesji na wykres.</p>`; return; }
    const k = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
    const W = Math.max(280, host.clientWidth || 320), H = Math.round(220 * k);
    const m = { l: 40 * k, r: 12, t: 22 * k, b: 26 * k };
    const t0 = Date.parse(pts[0].date), t1 = Date.parse(pts[pts.length - 1].date);
    const vals = pts.map((p) => p.value);
    if (a.current) vals.push(a.current.value);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = Math.max(2, (hi - lo) * 0.08); lo -= pad; hi += pad;
    const stepY = niceStep((hi - lo) / 4);
    lo = Math.floor(lo / stepY) * stepY; hi = Math.ceil(hi / stepY) * stepY;
    const x = (iso) => m.l + ((Date.parse(iso) - t0) / Math.max(1, t1 - t0)) * (W - m.l - m.r);
    const y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
    let g = "";
    for (let v = lo; v <= hi + 1e-9; v += stepY) {
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/>`;
      g += `<text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="${11 * k}" fill="var(--muted)">${Math.round(v)}</text>`;
    }
    // granice bloków
    const seen = new Set();
    for (const p of pts) {
      if (seen.has(p.blockId)) continue; seen.add(p.blockId);
      const bx = x(p.date);
      g += `<line x1="${bx}" x2="${bx}" y1="${m.t - 6}" y2="${H - m.b}" stroke="var(--line)" stroke-dasharray="2 3"/>`;
      g += `<text x="${bx + 3}" y="${m.t - 9}" font-size="${10.5 * k}" fill="var(--muted)">${esc(p.blockName.replace("Blok ", "B"))}</text>`;
    }
    const inc = pts.filter((p) => p.reliable && !p.flagged && !p.skipped);
    const line = inc.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
    const area = inc.length ? `${line} L${x(inc[inc.length - 1].date).toFixed(1)},${H - m.b} L${x(inc[0].date).toFixed(1)},${H - m.b} Z` : "";
    if (area) g += `<path d="${area}" fill="var(--accent)" opacity=".08"/>`;
    if (line) g += `<path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (a.current) {
      const cy = y(a.current.value);
      g += `<line x1="${m.l}" x2="${W - m.r}" y1="${cy}" y2="${cy}" stroke="var(--ink-2)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
    }
    pts.forEach((p, i) => {
      const cx = x(p.date), cy = y(p.value);
      if (p.flagged) g += `<circle cx="${cx}" cy="${cy}" r="5.5" fill="var(--surface)" stroke="var(--bad)" stroke-width="2"/>`;
      else if (!p.reliable || p.skipped) g += `<circle cx="${cx}" cy="${cy}" r="4" fill="var(--surface)" stroke="var(--muted)" stroke-width="1.5"/>`;
      else g += `<circle cx="${cx}" cy="${cy}" r="4" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/>`;
    });
    const last = inc[inc.length - 1];
    if (last) g += `<circle cx="${x(last.date)}" cy="${y(last.value)}" r="6" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/>`;
    g += `<line id="xh" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink-2)" stroke-width="1" visibility="hidden"/>`;
    g += `<text x="${m.l}" y="${H - 6}" font-size="${11 * k}" fill="var(--muted)">${esc(fmtDate(pts[0].date, false))}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end" font-size="${11 * k}" fill="var(--muted)">${esc(fmtDate(pts[pts.length - 1].date, false))}</text>`;
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Wykres e1RM w czasie">${g}<rect x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent" id="hit"/></svg><div class="chart-tip" id="tip" hidden></div>`;
    const svg = host.querySelector("svg"), tip = $("#tip", host), xh = $("#xh", host);
    const show = (clientX) => {
      const r = svg.getBoundingClientRect();
      const px = (clientX - r.left) * (W / r.width);
      let best = pts[0], bd = Infinity;
      for (const p of pts) { const d = Math.abs(x(p.date) - px); if (d < bd) { bd = d; best = p; } }
      const cx = x(best.date);
      xh.setAttribute("x1", cx); xh.setAttribute("x2", cx); xh.setAttribute("visibility", "visible");
      const t = best.top;
      tip.innerHTML = `<b>${F(best.value)} kg</b> e1RM<br>${esc(fmtDate(best.date))} · ${esc(best.blockName)} T${best.wi + 1}<br>${F(t.kg, 2)} kg × ${t.reps} @ ${F(t.rpe)}${best.skipped ? "<br>pominięty — nie liczy się do e1RM" : best.flagged ? "<br>podejrzany skok" : !best.reliable ? "<br>niskie RPE — niewliczone" : ""}`;
      tip.hidden = false;
      const left = Math.min(r.width - tip.offsetWidth, Math.max(0, cx * (r.width / W) - tip.offsetWidth / 2));
      tip.style.left = left + "px"; tip.style.top = Math.max(0, y(best.value) * (r.height / H) - tip.offsetHeight - 12) + "px";
    };
    svg.addEventListener("pointermove", (ev) => show(ev.clientX));
    svg.addEventListener("pointerdown", (ev) => show(ev.clientX));
    // palcem: dymek zostaje po puszczeniu (chowa go dotknięcie poza wykresem); myszą: znika po zjechaniu z wykresu
    svg.addEventListener("pointerleave", (ev) => { if (ev.pointerType !== "mouse") return; tip.hidden = true; xh.setAttribute("visibility", "hidden"); });
    // przytrzymanie palca nie może zaznaczać tekstu ani otwierać menu / wyszukiwania przeglądarki
    svg.addEventListener("contextmenu", (ev) => ev.preventDefault());
    svg.addEventListener("selectstart", (ev) => ev.preventDefault());
  }
  function niceStep(raw) {
    const p = 10 ** Math.floor(Math.log10(Math.max(raw, 0.1)));
    for (const k of [1, 2, 2.5, 5, 10]) if (raw <= k * p) return k * p;
    return 10 * p;
  }

  // ---------------------------------------------------------------- Ćwiczenia
  // nowa wersja biblioteki: dopisuje brakujące ćwiczenia i partie mięśniowe; niczego nie zmienia w istniejących nazwach
  function syncLibrary() {
    const used = new Set();
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) { used.add(e.exId); if (e.refEx) used.add(e.refEx); }
    for (const p of S.plans) for (const id of Object.keys(p.bases || {})) used.add(id);
    // stare identyfikatory z pierwszej biblioteki startowej: nieużywane znikają, w ich miejsce wchodzą nowe
    for (const [oldId, newId] of Object.entries(Starter.OLD)) {
      const x = S.exercises[oldId]; if (!x) continue;
      if (!used.has(oldId) && !x.max && !x.e1rmManual) delete S.exercises[oldId];
      else if (!x.muscle) { const r = Starter.LIB.get(newId); if (r) x.muscle = r[3]; }
    }
    const names = new Set(Object.values(S.exercises).map((x) => String(x.name || "").toLowerCase()));
    for (const r of Starter.LIB.values()) if (!S.exercises[r[0]] && !names.has(r[1].toLowerCase())) S.exercises[r[0]] = Starter.make(r);
    for (const x of Object.values(S.exercises)) {
      if (!x.muscle) x.muscle = Starter.muscleOf(x) || FAM_MUSCLE[x.family] || "other";
      if (!Array.isArray(x.sec)) x.sec = (Starter.muscleOf(x) === x.muscle && Starter.secOf(x)) || [];
    }
    S.settings.libVer = Starter.VERSION;
    Store.touchMeta();
  }
  // serie robocze na partię mięśniową w tygodniu: partia główna 1, asystujące po 0,5
  const setCountOf = (e) => { const m = String(e.sets ?? "").match(/\d+/); return m ? +m[0] : 0; };
  function muscleSets(w) {
    const out = {};
    const add = (m, k, n) => { (out[m] = out[m] || { plan: 0, done: 0 })[k] += n; };
    for (const d of w.days) for (const e of d.entries) {
      const x = S.exercises[e.exId]; if (!x) continue;
      const n = setCountOf(e); if (!n) continue;
      const dn = e.log ? (Array.isArray(e.log.sets) && e.log.sets.length ? e.log.sets.length : n) : 0;
      const m = muscleKey(x);
      add(m, "plan", n); add(m, "done", dn);
      for (const s2 of x.sec || []) if (s2 !== m && MUSCLE[s2]) { add(s2, "plan", n / 2); add(s2, "done", dn / 2); }
    }
    return out;
  }
  // „Serie na partię” w Postępie (porządki 01.12.2026): tydzień z najbliższym treningiem, jak „Ten tydzień” na Starcie
  function weekMuscles() {
    const nx = nextDay(), b = nx ? nx.b : block();
    const w = b && b.weeks[nx ? nx.wi : Math.max(0, b.weeks.length - 1)];
    return w ? musclesCard(w) : "";
  }
  function howHtml() {
    const s = S.settings;
    return `<ul>
          <li><b>e1RM serii</b> = ciężar ÷ procent z tabeli RPE (Tuchscherer) dla liczby powtórzeń i RPE ostatniej serii.</li>
          <li><b>Bieżący e1RM</b> = średnia najlepszych e1RM z ${s.sessions} ostatnich sesji, tylko z serii o RPE ≥ ${F(s.minRpe)} i do ${s.maxReps} powtórzeń. Gdy takich nie ma, aplikacja bierze serie z niższym RPE i oznacza wynik jako mało pewny.</li>
          <li><b>Podejrzany skok</b>: sesja wyższa o ponad ${F(s.jump * 100)}% od bieżącego e1RM nie liczy się, dopóki jej nie potwierdzisz albo następna sesja nie pokaże podobnego poziomu.</li>
          <li><b>Sugestia na RPE</b> = bieżący e1RM × procent z tabeli dla zadanych powtórzeń i RPE. Zakres pod sugestią to ciężar na RPE o 1 punkt niżej (gorszy dzień) i wyżej (dobry dzień). Dojście do ciężaru podpowiada serie rozgrzewkowe; ostatnia, na ok. 93%, pokazuje, jaki to dzień.</li>
          <li><b>% e1RM</b> liczy się z bieżącego e1RM, <b>% TM</b> z Training maxu (TM), czyli bazy wpisanej przez Ciebie w ustawieniach treningu (a gdy jej brak, przy ćwiczeniu). TM to nie rekord ani e1RM: zwykle 85–90% rekordu, ustalasz go sam. Rekord to najcięższy single, przy dowolnym RPE. Wszystkie sugestie zaokrąglają się w dół do kroku obciążenia.</li>
          <li>Sugestia zamraża się w chwili zapisu wyniku, więc późniejsze treningi nie zmieniają przeszłości.</li>
          <li><b>Double progression</b>: gdy ostatnia seria dojdzie do górnej granicy powtórzeń przy RPE nie wyższym niż zadane, następny tydzień dostaje +krok kg. W przeciwnym razie ciężar zostaje.</li>
          <li><b>Liniowa</b>: +krok kg, gdy zrobisz zadane powtórzenia przy RPE w normie.</li>
        </ul>`;
  }
  function musclesCard(w) {
    const ms = muscleSets(w);
    const keys = Object.keys(ms).filter((k) => ms[k].plan > 0).sort((a, b) => ms[b].plan - ms[a].plan || Object.keys(MUSCLE).indexOf(a) - Object.keys(MUSCLE).indexOf(b));
    if (!keys.length) return "";
    const max = Math.max(...keys.map((k) => Math.max(ms[k].plan, ms[k].done)));
    const pct = (v) => Math.min(100, (v / max) * 100).toFixed(1);
    const rows = keys.map((k) => `<div class="mus-row"><span>${esc(MUSCLE[k])}</span><span class="mus-bar"><i style="width:${pct(ms[k].plan)}%"></i><b style="width:${pct(ms[k].done)}%"></b></span><span class="num">${F(ms[k].done)} / ${F(ms[k].plan)}</span></div>`).join("");
    return `<div class="card"><details id="mus-card" ${ui.musOpen ? "open" : ""}><summary><b>Serie na partię w tym tygodniu</b></summary>
      <div style="margin-top:8px">${rows}</div>
      <p class="small muted" style="margin:8px 0 0">Zrobione / zaplanowane serie robocze (bez rozgrzewki). Partia główna liczy się w całości, mięśnie asystujące po pół serii — np. wyciskanie: klatka 1, triceps i barki po 0,5. Partie ustawisz w zakładce Ćwiczenia.</p></details></div>`;
  }
  function viewExercises() {
    const counts = usedExercises();
    const inPlan = new Set();
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) inPlan.add(e.exId);
    const q = ui.search.trim();
    const all = Object.values(S.exercises).filter((x) => (q ? exMatch(x, q) : ui.showUnused || inPlan.has(x.id) || counts.has(x.id)));
    const byMuscle = ui.exGroup === "muscle";
    const order = byMuscle ? Object.keys(MUSCLE) : ["squat", "bench", "deadlift", "other"];
    const groups = order.map((f) => {
      const items = all.filter((x) => (byMuscle ? muscleKey(x) : x.family) === f).sort((a, b) => (b.comp - a.comp) || a.name.localeCompare(b.name));
      if (!items.length) return "";
      const rows = items.map((x) => {
        const cur = x.bw ? null : E.analyze(S, x.id).current;
        const right = cur ? `<div class="num" style="font-size:1.25rem;font-weight:700">${F(cur.value)}</div>` : `<div class="muted small">${x.bw ? "masa ciała" : "–"}</div>`;
        const secTxt = byMuscle && (x.sec || []).length ? "także: " + x.sec.filter((k) => MUSCLE[k]).map((k) => MUSCLE[k].toLowerCase()).join(", ") : "";
        const sub = [counts.get(x.id) ? `${counts.get(x.id)} wpisów` : "bez wyników", x.max ? `TM ${F(x.max, 2)} kg` : "", secTxt].filter(Boolean).join(" · ");
        return `<button class="list-row" data-act="editExercise" data-id="${esc(x.id)}"><div><div class="t">${esc(x.name)}</div><div class="s">${esc(sub)}</div></div>${right}</button>`;
      }).join("");
      return `<div class="card"><div class="label">${byMuscle ? MUSCLE[f] : FAMILY[f]} · ${items.length}</div>${rows}</div>`;
    }).join("");
    return `<div class="stack">
      <button class="back-link" data-act="tab" data-tab="more">‹ Profil</button>
      <h2 class="h2">Katalog ćwiczeń</h2>
      <input class="input" id="f-search" type="search" placeholder="Szukaj ćwiczenia" value="${esc(ui.search)}" data-input="search" aria-label="Szukaj ćwiczenia">
      <div class="seg" role="group" aria-label="Grupowanie ćwiczeń"><button data-act="exGroup" data-v="family" aria-pressed="${!byMuscle}">Według bojów</button><button data-act="exGroup" data-v="muscle" aria-pressed="${byMuscle}">Według partii</button></div>
      <label class="check"><input type="checkbox" id="f-unused" data-change="unused" ${ui.showUnused ? "checked" : ""}> Pokaż całą bibliotekę (${Object.keys(S.exercises).length} ćwiczeń), nie tylko te z planu</label>
      ${adv() && plan() ? `<button class="btn" data-act="bases">Training max (TM) · ${esc(plan().name)}</button>` : ""}
      <p class="small muted" style="margin:0">Liczba po prawej to bieżący e1RM. Bój (rodzina) decyduje, gdzie ćwiczenie liczy się w podsumowaniach tygodni.</p>
      ${groups || '<div class="card empty"><p class="muted">Nic nie znaleziono.</p></div>'}
      <button class="btn" data-act="editExercise" data-id="">+ Nowe ćwiczenie</button>
    </div>`;
  }

  // ---------------------------------------------------------------- Więcej
  function viewMore() {
    const s = S.settings;
    const stepOpts = [2.5, 1.25, 1, 0.5].map((v) => `<option value="${v}" ${s.step === v ? "selected" : ""}>${F(v, 2)} kg</option>`).join("");
    const sizes = SIZES.map((z) => `<button data-act="lookScale" data-v="${z.v}" aria-pressed="${look.scale === z.v}"><span class="size-sample"><span style="font-size:${0.8 * z.v}rem">A</span><span style="font-size:${1.1 * z.v}rem">a</span></span>${z.name}</button>`).join("");
    const skins = Object.entries(SKINS).map(([id, k]) => `<button class="look-opt" data-act="lookSkin" data-v="${id}" aria-pressed="${look.skin === id}">
      <span class="swatch">${k.sw.map((c) => `<i style="background:${c}"></i>`).join("")}</span><span><b>${k.name}</b><span>${k.desc}</span></span></button>`).join("");
    // Profil (makieta „Hybryda”, 01.12.2026): nagłówek z imieniem i celem, krótka lista, ustawienia na podstronach
    const P = {
      acct: () => acctCard() + claudeCard(),
      view: () => `      <div class="card" style="display:grid;gap:10px"><div class="label">Widok</div>
        <div class="seg" role="group" aria-label="Widok aplikacji"><button data-act="uiMode" data-v="simple" aria-pressed="${!adv()}">Prosty</button><button data-act="uiMode" data-v="advanced" aria-pressed="${adv()}">Zaawansowany</button></div>
        <p class="small muted" style="margin:0">${adv() ? "Wszystkie narzędzia: % Training maxa, % e1RM, serie z top seta, progresje, Training max, eksport do arkusza i dla AI, ustawienia obliczeń." : "Plan, zapis wyników z podpowiedzią ciężaru i postęp. Plany na RPE i kilogramach. Narzędzia dla zaawansowanych (Training max, procenty, progresje, eksporty) włączysz w widoku zaawansowanym."}</p></div>
      <div class="card" style="display:grid;gap:12px"><div class="label">Wygląd na tym urządzeniu</div>
        <div class="field"><span>Rozmiar interfejsu</span><div class="seg seg-size" role="group" aria-label="Rozmiar interfejsu">${sizes}</div></div>
        <div class="field"><span>Styl</span><div class="look-grid">${skins}</div></div>
        ${look.skin === "brand" ? `<div class="field"><span>Jasny czy ciemny</span><div class="seg" role="group" aria-label="Jasny czy ciemny">${[["auto", "Jak telefon"], ["light", "Jasny"], ["dark", "Ciemny"]].map(([v, n]) => `<button data-act="lookTheme" data-v="${v}" aria-pressed="${(look.theme || "auto") === v}">${n}</button>`).join("")}</div></div>` : `<p class="small muted" style="margin:0">Pomost jest zawsze ciemny.</p>`}</div>`,
      save: () => `      <div class="card" style="display:grid;gap:8px"><div class="label">Zapis</div>
        <label class="check"><input type="checkbox" data-change="settingBool" data-key="perSet" ${s.perSet ? "checked" : ""}> Zapisuj każdą serię osobno (ćwiczenia z kilkoma seriami)</label>
        <p class="small muted" style="margin:0">Domyślnie zapisujesz tylko ostatnią serię — to wystarcza do e1RM i sugestii. Włącz, jeśli chcesz mieć w dzienniku każdą serię z ciężarem, powtórzeniami i RPE.</p>
        <p class="small muted" style="margin:0">${Store.mode === "cloud" ? "Dane są na Twoim koncie Claude, więc to samo zobaczysz na telefonie i na komputerze. Kopia na tym urządzeniu pozwala otworzyć aplikację od razu." : Acct.on() ? "Dane są na Twoim koncie i w tym telefonie. Aplikacja działa też bez internetu: zmiany wyśle, gdy wróci połączenie." : "Ta przeglądarka trzyma dane tylko u siebie. Zrób kopię zapasową albo zaloguj się, zanim wyczyścisz dane przeglądarki."}</p></div>
      ${adv() ? `<div class="card" style="display:grid;gap:12px"><div class="label">Obliczenia</div>
        <div class="row2">
          <label class="field"><span>Krok obciążenia (zaokrąglanie w dół)</span><select class="input" id="s-step" data-change="setting" data-key="step">${stepOpts}</select></label>
          <label class="field"><span>Gryf (talerze)</span><input class="input" id="s-bar" inputmode="decimal" value="${F(s.bar, 2)}" data-change="setting" data-key="bar"></label>
          <label class="field"><span>e1RM od RPE</span><input class="input" id="s-minRpe" inputmode="decimal" value="${F(s.minRpe)}" data-change="setting" data-key="minRpe"></label>
          <label class="field"><span>e1RM do powt.</span><input class="input" id="s-maxReps" inputmode="numeric" value="${s.maxReps}" data-change="setting" data-key="maxReps"></label>
          <label class="field"><span>Średnia z sesji</span><input class="input" id="s-sessions" inputmode="numeric" value="${s.sessions}" data-change="setting" data-key="sessions"></label>
          <label class="field"><span>Próg skoku e1RM %</span><input class="input" id="s-jump" inputmode="decimal" value="${F(s.jump * 100)}" data-change="setting" data-key="jump"></label>
          <label class="field"><span>Ostrzeżenie RPE ponad plan</span><input class="input" id="s-over" inputmode="decimal" value="${F(s.overshoot)}" data-change="setting" data-key="overshoot"></label>
        </div>
        ${CALC_KEYS.some((k) => S.settings[k] !== E.DEFAULT_SETTINGS[k]) ? `<div class="btn-row"><button class="btn" data-act="resetCalc">Przywróć domyślne</button></div>
        <p class="small muted" style="margin:-4px 0 0">Domyślnie: krok ${F(E.DEFAULT_SETTINGS.step, 2)} kg, gryf ${E.DEFAULT_SETTINGS.bar} kg, e1RM od RPE ${F(E.DEFAULT_SETTINGS.minRpe)} i do ${E.DEFAULT_SETTINGS.maxReps} powt., średnia z ${E.DEFAULT_SETTINGS.sessions} sesji, próg skoku ${F(E.DEFAULT_SETTINGS.jump * 100)}%, ostrzeżenie RPE +${F(E.DEFAULT_SETTINGS.overshoot)}.</p>` : `<p class="small muted" style="margin:0">Ustawienia domyślne.</p>`}
      </div>` : ""}`,
      data: () => `      <div class="card" style="display:grid;gap:10px"><div class="label">Kopia zapasowa</div>
        <p class="small muted" style="margin:0">Plik JSON z całym planem, wynikami i ćwiczeniami. Przyda się też przy przenosinach do przyszłej aplikacji na telefon.</p>
        <div class="btn-row"><button class="btn" data-act="exportJson">Pobierz kopię</button><button class="btn" data-act="importJson">Wczytaj kopię</button></div></div>
${adv() ? `      <div class="card" style="display:grid;gap:12px"><div class="label">Eksport</div>
        ${S.plans.length > 1 ? `<label class="field"><span>Trening</span><select class="input" id="tx-plan">${S.plans.map((x) => `<option value="${esc(x.id)}" ${x.id === ui.planId ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>` : ""}
        <div class="field"><span>Arkusz kalkulacyjny (XLSX)</span>
          <span class="small muted">Cały plan z wynikami: zakładka TM i osobna zakładka na każdy blok. Otwiera się w Excelu, Google Sheets i LibreOffice.</span>
          <label class="check"><input type="checkbox" id="xl-formulas" checked> Z formułami: zmiana TM w zakładce TM przelicza ciężary</label>
          <div class="btn-row"><button class="btn" data-act="exportXlsx">Pobierz XLSX</button></div></div>
        <div class="field"><span>Plik dla czatu z AI</span>
          <span class="small muted">Plan i wyniki jako tekst z tabelami (Markdown), który czatbot czyta bez problemu. Wklej go i zadaj własne pytanie.</span>
          <label class="check"><input type="checkbox" id="tx-future"> Dołącz wszystkie przyszłe tygodnie (sam plan)</label>
          <div class="btn-row"><button class="btn" data-act="exportTrainer" data-v="copy">Kopiuj tekst</button><button class="btn" data-act="exportTrainer" data-v="file">Pobierz plik</button></div></div></div>` : ""}`,
      card: () => athleteCard(),
      about: () => `      <div class="card" style="display:grid;gap:10px"><div class="label">O aplikacji</div>
        <p class="small" style="margin:0"><b>Storklift</b> — dziennik treningu siłowego dla trójboistów: prowadzisz plan od trenera (RPE, % Training maxa, serie z top seta), a aplikacja podpowiada ciężary i liczy e1RM.</p>
        <p class="small muted" style="margin:0">${Store.mode === "cloud" ? "W tej wersji dane są na Twoim koncie Claude." : Acct.on() ? "Dane są w tym telefonie i na Twoim koncie (serwer Supabase w UE). Widzisz je tylko Ty." : "Bez logowania Twoje dane nie opuszczają tego urządzenia, dlatego rób kopie zapasowe albo załóż konto."} Aplikacja nie zastępuje trenera ani lekarza — ciężary to podpowiedzi, a decyzja na treningu należy do Ciebie.</p>
        <p class="small muted" style="margin:0">Wersja ${esc(APP_VERSION)}</p>
        ${FEEDBACK_URL ? `<div class="btn-row"><button class="btn primary" data-act="feedback">Zgłoś błąd albo pomysł</button></div>` : ""}</div>
      <div class="card"><details><summary>Jak aplikacja liczy</summary>${howHtml()}</details></div>`,
    };
    const SUB = { card: "Karta zawodnika", acct: "Konto i synchronizacja", view: "Widok i wygląd", save: "Zapis i obliczenia", data: "Kopia, eksport, import", about: "O aplikacji i zgłoszenia" };
    if (ui.sub && SUB[ui.sub]) return `<div class="stack prof-sub"><button class="back-link" data-act="profSub" data-v="">‹ Profil</button><h2 class="h2">${SUB[ui.sub]}</h2>${P[ui.sub]()}</div>`;
    ui.sub = null;
    const name = (s.name || "").trim(), goal = goalText();
    const row = (act, v, t, sub) => `<button class="prof-row" data-act="${act}" data-v="${v}"><span><span class="t">${t}</span>${sub ? `<span class="s">${sub}</span>` : ""}</span><span class="chev" aria-hidden="true">›</span></button>`;
    const acctSub = Acct.on && Acct.on() ? esc((Acct.sess && Acct.sess.user && Acct.sess.user.email) || "zalogowany") : "bez konta: dane tylko w tym telefonie";
    return `<div class="stack prof">
      <button class="prof-head" data-act="profEdit"><span class="avatar" aria-hidden="true">${esc((name || "?").charAt(0).toUpperCase())}</span>
        <span class="prof-who"><b>${name ? esc(name) : "Twój profil"}</b><span>${goal ? "cel: " + esc(goal) : "Dodaj imię i cel treningowy"}</span></span><span class="chev" aria-hidden="true">›</span></button>
      ${backupBanner()}
      <div class="card prof-list">
        ${row("profEdit", "", "Cel treningowy", goal ? esc(goal) : "np. przysiad 160 kg")}
        ${row("profSub", "card", "Karta zawodnika", "e1RM, rekordy, suma i punkty IPF")}
        ${row("tab", "exercises", "Katalog ćwiczeń", adv() ? "biblioteka, e1RM i Training max" : "biblioteka i Twoje ćwiczenia")}
        ${row("soon", "Znajomi", "Znajomi", "wkrótce w Gnieździe")}
      </div>
      <div class="label">Ustawienia</div>
      <div class="card prof-list">
        ${acctCard() ? row("profSub", "acct", "Konto i synchronizacja", acctSub) : ""}
        ${row("profSub", "view", "Widok i wygląd", (adv() ? "zaawansowany" : "prosty") + " · " + esc((SKINS[look.skin] || {}).name || ""))}
        ${row("profSub", "save", "Zapis i obliczenia", s.perSet ? "każda seria osobno" : "zapis ostatniej serii")}
        ${row("profSub", "data", "Kopia, eksport, import", "")}
        ${row("profSub", "about", "O aplikacji i zgłoszenia", "wersja " + esc(APP_VERSION))}
      </div>
    </div>`;
  }

  // ---------------------------------------------------------------- arkusze (bottom sheets)
  let currentSheet = null;
  function sheetOpen() { return !!$(".sheet-back"); }
  function openSheet(html, opts = {}) {
    const existing = $(".sheet-back .sheet");
    if (opts.replace && existing) {
      const top = existing.scrollTop;
      existing.innerHTML = `<div class="grab"></div>${html}`;
      existing.scrollTop = top;
      currentSheet = opts;
      if (opts.mount) opts.mount(existing.parentElement);
      return;
    }
    closeSheet(true);
    const back = document.createElement("div");
    back.className = "sheet-back";
    back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    back.addEventListener("click", (ev) => { if (ev.target === back) closeSheet(); });
    document.body.appendChild(back);
    swipeToClose(back);
    currentSheet = opts;
    document.body.style.overflow = "hidden";
    const first = back.querySelector("[autofocus]");
    if (first && !matchMedia("(pointer: coarse)").matches) first.focus();
    if (opts.mount) opts.mount(back);
  }
  // przeciągnięcie panelu w dół zamyka go (jak sugeruje pasek na górze); działa, gdy panel jest przewinięty do góry
  function swipeToClose(back) {
    const sh = back.querySelector(".sheet"); if (!sh) return;
    let y0 = null, dy = 0, t0 = 0, dragging = false;
    sh.addEventListener("touchstart", (ev) => {
      if (ev.touches.length !== 1) return;
      const onGrab = ev.target.closest && ev.target.closest(".grab");
      if (!onGrab && sh.scrollTop > 0) return;
      if (!onGrab && ev.target.closest && ev.target.closest("input, textarea, select")) return;
      y0 = ev.touches[0].clientY; dy = 0; t0 = Date.now(); dragging = false;
    }, { passive: true });
    sh.addEventListener("touchmove", (ev) => {
      if (y0 == null) return;
      dy = ev.touches[0].clientY - y0;
      if (!dragging && dy > 8 && sh.scrollTop <= 0) { dragging = true; sh.style.transition = "none"; }
      if (dragging) { ev.preventDefault(); sh.style.transform = `translateY(${Math.max(0, dy - 8)}px)`; }
      else if (dy < 0) y0 = null; // ruch w górę = zwykłe przewijanie
    }, { passive: false });
    const end = () => {
      if (y0 == null) return;
      y0 = null;
      if (!dragging) return;
      dragging = false;
      const fast = dy > 40 && Date.now() - t0 < 250;
      sh.style.transition = "transform .18s ease-out";
      if (dy > Math.min(140, sh.offsetHeight * 0.25) || fast) { sh.style.transform = "translateY(100%)"; setTimeout(() => closeSheet(), 170); }
      else sh.style.transform = "";
    };
    sh.addEventListener("touchend", end);
    sh.addEventListener("touchcancel", end);
  }
  function closeSheet(silent) {
    if (vidUrl) { try { URL.revokeObjectURL(vidUrl); } catch { } vidUrl = null; vidShareFile = null; }
    const el = $(".sheet-back");
    if (el) el.remove();
    currentSheet = null;
    document.body.style.overflow = "";
    if (!silent) render();
  }
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && sheetOpen()) closeSheet(); });

  let toastTimer = 0;
  function toast(msg) {
    let t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 3200);
  }

  // ---- zapis wyniku
  // widełki dnia: pasek od gorszego do lepszego dnia, kropka = sugestia
  function rangeHtml(sug) {
    if (!sug || sug.src === "frozen" || sug.lo == null || sug.hi == null || !(sug.hi > sug.lo)) return "";
    const pos = Math.max(0, Math.min(100, ((sug.kg - sug.lo) / (sug.hi - sug.lo)) * 100));
    return `<div class="sugrange" aria-label="Zakres na dzień od ${F(sug.lo, 2)} do ${F(sug.hi, 2)} kg">
        <span class="num">${F(sug.lo, 2)}</span><span class="bar"><i style="left:${pos.toFixed(1)}%"></i></span><span class="num">${F(sug.hi, 2)}</span>
      </div>
      <div class="sugrange-lab small muted"><span>gorszy dzień</span><span>dobry dzień</span></div>`;
  }
  // Kroki rozgrzewki do celu T: pusty gryf, potem równe skoki do ok. 93% T.
  // Skok ok. 20% celu, ale nie mniej niż 10 kg i nie więcej niż 25 kg (wyciskanie) / 40 kg (przysiad, martwy),
  // więc im cięższy cel, tym więcej podejść (np. 100 kg: 5 podejść, 400 kg: 10). Powtórzenia maleją z ciężarem.
  function workUpSteps(T, reps, family, step, bar) {
    const cap = family === "squat" || family === "deadlift" ? 40 : 25;
    const jump = Math.min(cap, Math.max(10, T * 0.2));
    const last = T * 0.93, first = Math.max(bar, Math.min(T * 0.45, 60));
    const n = Math.max(1, Math.ceil((last - first) / jump));
    // powtórzenia zależą od % celu, nie od powtórzeń top seta: gryf i pierwsze lekkie podejście po 5, potem 3 › 2 › 1
    const repsAt = (p, i) => (i === 0 && p < 0.6 ? 5 : p < 0.7 ? 3 : p < 0.85 ? 2 : 1);
    const out = [];
    if (T >= 60) out.push({ kg: bar, r: 5, bar: true });
    for (let i = 0; i <= n; i++) {
      const kg = E.roundTo(first + ((last - first) * i) / n, step);
      if (kg <= bar || kg >= T || out.some((x) => x.kg === kg)) continue;
      out.push({ kg, r: repsAt(kg / T, out.filter((x) => !x.bar).length) });
    }
    return out;
  }
  // dojście do top seta: kilka podejść, ostatnie (ok. 93%) to sprawdzian dnia
  function workUpHtml(c, sug) {
    const e = c.e;
    if (!sug || e.log || e.type !== "rpe" || sug.src === "frozen" || !(sug.kg >= 40)) return "";
    if ((S.exercises[e.exId] || {}).bw) return "";
    if (c.d.entries.findIndex((x) => x.exId === e.exId) !== c.d.entries.indexOf(e)) return ""; // tylko pierwsza seria ćwiczenia w dniu (top set)
    const step = S.settings.step || 2.5, bar = Number(S.settings.bar) || 20;
    const reps = E.targetReps(e) || 1;
    const out = workUpSteps(sug.kg, reps, (S.exercises[e.exId] || {}).family, step, bar);
    if (!out.length) return "";
    const pill = (kg, r, top, isBar) => `<span class="wu${top ? " wu-goal" : ""}"><b class="num">${isBar ? "gryf" : F(kg, 2)}</b>×${r}</span>`;
    return `<details class="workup"><summary>Dojście do ciężaru · ${out.length} ${out.length < 5 ? "podejścia" : "podejść"}</summary>
        <div class="wu-row">${out.map((x) => pill(x.kg, x.r, false, x.bar)).join('<span class="wu-arr">›</span>')}</div>
        <div class="wu-target"><span class="small muted">Seria robocza</span>${pill(sug.kg, reps, true)}</div>
        <p class="small muted" style="margin:0">Ostatnie podejście to sprawdzian dnia. Idzie ciężej niż zwykle: celuj w dolną granicę. Lekko i szybko: w górną.</p></details>`;
  }
  function sheetLog(ref, replace) {
    const c = ctxOf(ref);
    if (!c.e) return;
    const { b, wi, d, di, e } = c;
    const sug = E.suggest(S, { b, wi, d, di, e });
    const flags = flaggedEntries();
    const r = E.parseReps(e.reps);
    const tgtRpe = e.type === "rpe" ? E.parseRpe(e.value) : E.parseRpe(e.rpe);
    // ciężar startowy w polu
    let kg0 = e.log ? e.log.kg : sug && sug.kg != null ? sug.kg : null;
    if (kg0 == null && !e.log) { const prev = previousLog(c); if (prev) kg0 = prev.kg; }
    const reps0 = e.log && e.log.reps != null ? e.log.reps : r.kind === "fixed" ? r.min : null;
    const rpe0 = e.log ? e.log.rpe : null;
    const rpes = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
    const repChips = r.kind === "range" && r.max - r.min <= 10 ? Array.from({ length: r.max - r.min + 1 }, (_, i) => r.min + i) : null;
    const pl = kg0 ? E.plates(kg0, S.settings.bar) : null;
    const sugHtml = sug && sug.kg != null ? `<div class="sugbox">
        <div class="label">${sug.src === "frozen" ? "Sugestia z dnia zapisu" : "Sugestia"}</div>
        <div><span class="k num">${F(sug.kg, 2)} kg</span></div>
        ${rangeHtml(sug)}
        <div class="small muted">${sug.src === "pct_max" ? `z TM ${F(sug.basis, 2)} kg${sug.refEx && S.exercises[sug.refEx] ? " (" + esc(exName(sug.refEx)) + ")" : ""}` : sug.src === "pct_top" ? `z top seta ${F(sug.basis, 2)} kg` : sug.src === "manual" ? "wpisany ręcznie" : sug.src === "prog" ? `z ostatniego wyniku (${esc(F(sug.basis, 2))} kg, ${esc(fmtDate(sug.last.date))}): ${esc(sug.why)}` : sug.basis ? `z e1RM ${F(sug.basis)} kg${sug.manual ? " (wpisany ręcznie przy ćwiczeniu)" : sug.low ? " (mało pewny — serie z niskim RPE)" : ""}` : sug.src === "kg" ? "ciężar z planu" : ""}</div>
        ${workUpHtml(c, sug)}
      </div>` : sug && sug.note ? `<div class="banner info">Brak sugestii: ${esc(sug.note)}. ${sug.note === "brak TM" ? "Wpisz Training max: Profil → Katalog ćwiczeń → Training max (TM)." : sug.src === "pct_top" ? "Pojawi się po ustaleniu ciężaru top seta (wyżej w tym dniu)." : "Pojawi się po pierwszym zapisanym wyniku z RPE."}</div>` : "";
    const manualKg = e.kgMode === "manual";
    const srcHtml = e.log || (!adv() && !manualKg) ? "" : `<div class="field"><span>Ciężar sugerowany</span>
        <div class="seg" role="group" aria-label="Skąd ciężar sugerowany">
          <button data-act="srcMode" data-v="auto" ${refAttr(b, wi, di, ref.e)} aria-pressed="${!manualKg}">Z planu / e1RM</button>
          <button data-act="srcMode" data-v="manual" ${refAttr(b, wi, di, ref.e)} aria-pressed="${manualKg}">Ręcznie</button></div>
        ${manualKg ? `<input class="input num" id="f-plan" data-change="planKg" ${refAttr(b, wi, di, ref.e)} inputmode="decimal" placeholder="kg, puste = bez sugestii" value="${e.kgPlan != null ? F(e.kgPlan, 2) : ""}">` : ""}</div>`;
    const flag = flags.get(e.id);
    const flagHtml = flag ? `<div class="banner bad"><div>Ten wynik daje e1RM ${F(flag.value)} kg, czyli o ${Math.round(flag.change * 100)}% więcej niż bieżący ${F(flag.before.value)} kg. Do czasu potwierdzenia nie liczy się do sugestii.</div>
      <div class="btn-row"><button class="btn" data-act="confirmEntry" ${refAttr(b, wi, di, ref.e)}>Wynik jest prawdziwy</button></div></div>` : "";
    const prev = previousLog(c);
    const prevHtml = prev ? `<div class="small muted">Poprzednio: ${prev.kgText ? esc(prev.kgText) : F(prev.kg, 2) + " kg"}${prev.reps != null ? ` × ${prev.reps}` : ""}${prev.rpe != null ? ` @ ${F(prev.rpe)}` : ""} (${esc(fmtDate(prev.date))})</div>` : "";
    openSheet(`
      <div><h3>${esc(exName(e.exId))}</h3><div class="sub">${esc(b.name)} · T${wi + 1} · ${esc(d.name)} · <b>${rxText(e)}</b> ${rxSub(e)}</div>${prevHtml}</div>
      ${e.note ? `<div class="banner info">${esc(e.note)}</div>` : ""}
      ${srcHtml}${sugHtml}${flagHtml}
      ${setsHtml(e, kg0, reps0, rpe0)}
      ${perSetMode(e) ? "" : `<div class="field"><span>Ciężar ostatniej serii (kg)</span>
        <div class="stepper"><button data-act="kgStep" data-v="-${S.settings.step}" aria-label="Mniej">−</button>
          <input class="input num" id="f-kg" inputmode="decimal" value="${kg0 != null ? F(kg0, 2) : ""}" placeholder="kg" autofocus>
          <button data-act="kgStep" data-v="${S.settings.step}" aria-label="Więcej">+</button></div>
        <div class="plates" id="plates">${platesHtml(pl)}</div></div>
      <div class="field"><span>Powtórzenia w ostatniej serii${r.kind === "range" ? ` (zakres ${r.min}–${r.max})` : ""}</span>
        ${repChips ? `<div class="chips" id="f-reps-chips">${repChips.map((n) => `<button data-act="repsChip" data-v="${n}" aria-pressed="${reps0 === n}">${n}</button>`).join("")}</div>` : ""}
        <div class="stepper"><button data-act="repsStep" data-v="-1" aria-label="Mniej">−</button>
          <input class="input num" id="f-reps" inputmode="numeric" value="${reps0 ?? ""}" placeholder="powt.">
          <button data-act="repsStep" data-v="1" aria-label="Więcej">+</button></div></div>
      <div class="field"><span>RPE ostatniej serii${needRpe(e) ? "" : ' <span class="muted small">(nieobowiązkowe)</span>'}${tgtRpe ? ` · plan ${F(tgtRpe.min)}${tgtRpe.max !== tgtRpe.min ? "–" + F(tgtRpe.max) : ""}` : ""}</span>
        <div class="chips" id="f-rpe">${rpes.map((v) => `<button data-act="rpeChip" data-v="${v}" aria-pressed="${rpe0 === v}" class="${tgtRpe && v >= tgtRpe.min && v <= tgtRpe.max ? "hint" : ""}">${F(v)}</button>`).join("")}</div></div>`}
      ${vidsOf(e.id).length ? `<div class="field"><span>Nagrania</span>${vidsOf(e.id).map((v) => `<button class="btn vid-btn" data-act="vidPlay" data-v="${esc(v.id)}">▶ seria ${v.setNo}${v.kg != null ? ` · ${F(v.kg, 2)} kg` : ""} · ${fmtDur(v.dur || 0)}</button>`).join("")}</div>` : ""}
      <label class="field"><span>Notatka</span><textarea class="input" id="f-note" rows="2" placeholder="Jak poszło?">${esc(e.log && e.log.note || "")}</textarea></label>
      ${(S.exercises[e.exId] || {}).bw ? "" : `<label class="check"><input type="checkbox" id="f-skip" ${e.skip ? "checked" : ""}> Nie licz tego wyniku do e1RM (np. słaby dzień, choroba, ból)</label>`}
      <div class="btn-row"><button class="btn primary" data-act="saveLog" ${refAttr(b, wi, di, ref.e)}>Zapisz wynik</button></div>
      <div class="btn-row">${e.log ? `<button class="btn danger" data-act="clearLog" ${refAttr(b, wi, di, ref.e)}>Usuń wynik</button>` : e.omit ? `<button class="btn" data-act="entryUnomit" ${refAttr(b, wi, di, ref.e)}>Cofnij pominięcie</button>` : `<button class="btn" data-act="entryOmit" ${refAttr(b, wi, di, ref.e)}>Pomiń ćwiczenie</button>`}<button class="btn" data-act="editEntry" ${refAttr(b, wi, di, ref.e)}>Edytuj plan</button></div>
      ${!e.log && !e.omit ? `<p class="small muted" style="margin:0">„Pomiń ćwiczenie” zamyka je bez wyniku; notatka wyżej zapisze się jako powód.</p>` : e.omit ? `<p class="small muted" style="margin:0">Pominięte${e.omit.note ? `: „${esc(e.omit.note)}”` : ""}. Zapisanie wyniku też cofa pominięcie.</p>` : ""}
    `, {
      replace: !!replace,
      mount(root) {
        const fk = $("#f-kg", root);
        if (fk) fk.addEventListener("input", () => { const v = parseNum($("#f-kg").value); $("#plates").innerHTML = platesHtml(v ? E.plates(v, S.settings.bar) : null); });
        const box = $("#set-rows", root);
        if (box) { renumberSets(); box.addEventListener("input", syncPerSetPlates); box.addEventListener("change", syncPerSetPlates); }
      },
    });
  }
  // ---- zapis każdej serii (opcjonalny): wiersze wcześniejszych serii nad polami ostatniej serii
  const RPE_OPTS = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
  // RPE ostatniej serii potrzebne tylko tam, gdzie z niego liczy się ciężar lub progresja (seria na RPE, progresja RPE)
  const needRpe = (e) => e.type === "rpe" || !!(e.prog && e.prog.m === "rpe_step");
  const planSets = (e) => { const p = E.parseSets(e.sets); return p.max || p.min || 1; };
  const perSetMode = (e) => (S.settings.perSet && planSets(e) >= 2) || !!(e.log && Array.isArray(e.log.sets) && e.log.sets.length > 1);
  const setCount = (e) => (e.log && Array.isArray(e.log.sets) && e.log.sets.length > 1 ? e.log.sets.length : Math.min(10, planSets(e)));
  function setRowHtml(i, st, ok) {
    // ok: null = bez przycisku ✓ (wynik już zapisany), false/true = seria nieodhaczona/odhaczona
    return `<div class="setrow${ok != null ? " ok-col" : ""}${ok ? " done" : ""}"><span class="n">${i + 1}</span>
      <input class="input num s-kg" inputmode="decimal" value="${st.kg != null && st.kg !== "" ? F(st.kg, 2) : ""}" placeholder="kg" aria-label="Seria ${i + 1}: ciężar">
      <span class="x">×</span><input class="input num s-reps" inputmode="numeric" value="${st.reps ?? ""}" placeholder="powt." aria-label="Seria ${i + 1}: powtórzenia">
      <select class="input s-rpe" aria-label="Seria ${i + 1}: RPE"><option value="">RPE</option>${RPE_OPTS.map((v) => `<option value="${v}" ${Number(st.rpe) === v ? "selected" : ""}>${F(v)}</option>`).join("")}</select>${ok != null ? `<button class="s-ok" data-act="setOk" aria-pressed="${!!ok}" aria-label="Seria ${i + 1}: ${ok ? "odhaczona (dotknij, aby cofnąć)" : "odhacz"}">✓</button>` : ""}</div>`;
  }
  function setsHtml(e, kg0, reps0, rpe0) {
    const can = planSets(e) >= 2 || (e.log && e.log.sets);
    if (!can) return "";
    const toggle = `<button class="btn link" data-act="perSetToggle">${perSetMode(e) ? "Zapisuj tylko ostatnią serię" : "Zapisz każdą serię osobno"}</button>`;
    if (!perSetMode(e)) return `<div class="setlink">${toggle}</div>`;
    // wszystkie serie w jednakowych wierszach; ostatni wiersz = ostatnia seria (z niej e1RM i sugestie, RPE wymagane)
    const saved = e.log && Array.isArray(e.log.sets) && e.log.sets.length > 1 ? e.log.sets : null;
    // serie odhaczone w trakcie treningu (e.wip): na górze, dalej wiersze z ciężarem i powtórzeniami ostatniej odhaczonej
    const wip = !e.log && e.wip && Array.isArray(e.wip.sets) ? e.wip.sets : [];
    const n = Math.max(setCount(e), wip.length);
    const fill = wip.length ? wip[wip.length - 1] : { kg: kg0, reps: reps0 };
    const rows = saved || Array.from({ length: n }, (_, i) => (i < wip.length ? wip[i] : { kg: fill.kg, reps: fill.reps, rpe: i === n - 1 && !wip.length ? rpe0 : null }));
    return `<div class="field"><span>Serie <span class="muted small">(${needRpe(e) ? "RPE wymagane w ostatniej serii" : "RPE nieobowiązkowe"})</span></span>
        <div id="set-rows"${needRpe(e) ? " data-need" : ""}>${rows.map((st, i) => setRowHtml(i, st, e.log ? null : i < wip.length)).join("")}</div>
        ${e.log ? "" : `<div class="small muted">Odhacz ✓ każdą serię zaraz po jej zrobieniu. Ostatnia ✓ zapisuje wynik ćwiczenia.</div>`}
        <div class="plates" id="plates"></div>
        <div class="setlink"><button class="btn link" data-act="setAdd">+ seria</button><button class="btn link" data-act="setDel">− seria</button>${toggle}</div></div>`;
  }
  function renumberSets() {
    const rows = $$("#set-rows .setrow");
    rows.forEach((r, i) => { r.querySelector(".n").textContent = i + 1; r.classList.toggle("last", i === rows.length - 1); });
    syncPerSetPlates();
  }
  // talerze dla ciężaru ostatniej serii
  function syncPerSetPlates() {
    const rows = $$("#set-rows .setrow"); const pl = $("#plates"); if (!rows.length || !pl) return;
    const v = parseNum(rows[rows.length - 1].querySelector(".s-kg").value);
    pl.innerHTML = platesHtml(v ? E.plates(v, S.settings.bar) : null);
  }
  function platesHtml(pl) {
    if (!pl) return "";
    if (!pl.length) return `<span>sam gryf</span>`;
    const cls = { 25: "p25", 20: "p20", 15: "p15", 10: "p10", 5: "p5", 2.5: "p2", 1.25: "p1" };
    return `<span>na stronę:</span>${pl.map((p) => `<span class="plate ${cls[p]}" title="${F(p, 2)} kg">${F(p, 2)}</span>`).join("")}`;
  }
  /** Poprzedni wynik tego ćwiczenia: ta sama pozycja tydzień wcześniej, potem te same powtórzenia, potem dowolny. */
  function previousLog(c) {
    const prevWeek = c.b.weeks[c.wi - 1];
    const same = prevWeek && prevWeek.days[c.di] && prevWeek.days[c.di].entries[c.ei];
    if (same && same.exId === c.e.exId && same.log) return { ...same.log, date: same.log.at || prevWeek.days[c.di].date || "" };
    const before = c.d.date || "9999";
    let bySpec = null, any = null;
    for (const b of S.blocks) b.weeks.forEach((w, wi) => w.days.forEach((d, di) => d.entries.forEach((e) => {
      if (e.exId !== c.e.exId || !e.log || e === c.e) return;
      const date = e.log.at || d.date || "";
      if (date >= before) return;
      const cand = { ...e.log, date };
      if (!any || date > any.date) any = cand;
      if (String(e.reps) === String(c.e.reps) && String(e.sets) === String(c.e.sets) && (!bySpec || date > bySpec.date)) bySpec = cand;
    })));
    return bySpec || any;
  }


  // ---- wyszukiwanie ćwiczeń (katalog i wybór w planie): bez polskich znaków, słowa w dowolnej kolejności,
  // polskie słowa tłumaczone na angielskie nazwy (przysiad → squat), także po partii i boju
  const normTxt = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l");
  const PL_EX = { przysiad: "squat", przysiady: "squat", martwy: "deadlift", martwego: "deadlift", ciag: "deadlift", wyciskanie: "press", lawka: "bench", lawce: "bench", wioslowanie: "row", podciaganie: "pull", podciagniecia: "pull", pompki: "push", uginanie: "curl", prostowanie: "extension", wykroki: "lunge", wykrok: "lunge", hantle: "dumbbell", hantla: "dumbbell", hantlami: "dumbbell", sztanga: "barbell", sztangi: "barbell", wznosy: "raise", wznos: "raise", rozpietki: "fly", brzuch: "ab", plank: "plank", deska: "plank", wyprosty: "extension", przyciaganie: "pull", sciaganie: "pulldown", drazek: "bar", maszyna: "machine", wyciag: "cable", linka: "cable", lydki: "calf", szrugsy: "shrug", dipy: "dip", pompka: "push", hip: "hip", unoszenie: "raise", przedni: "front", tylny: "rear", wysoki: "high", niski: "low", pauza: "paused", pauzowany: "paused", stopami: "feet", nogi: "leg", nog: "leg" };
  function exHay(x) {
    if (!x._hay) Object.defineProperty(x, "_hay", { value: normTxt([x.name, FAMILY[x.family] || "", MUSCLE[x.muscle] || "", ...(x.sec || []).map((m) => MUSCLE[m] || "")].join(" ")), enumerable: false, writable: true });
    return x._hay;
  }
  function exMatch(x, q) {
    const words = normTxt(q).split(/[^a-z0-9+]+/).filter(Boolean);
    if (!words.length) return true;
    const hay = exHay(x), toks = hay.split(/[^a-z0-9+]+/);
    return words.every((w) => {
      const alt = PL_EX[w];
      const ok = (t) => toks.some((k) => k.startsWith(t)) || (t.length >= 4 && hay.includes(t));
      return ok(w) || (alt && ok(alt)) || Object.entries(PL_EX).some(([pl, en]) => pl.startsWith(w) && w.length >= 3 && ok(en));
    });
  }
  // trafienie w samą nazwę (a nie tylko w partię / mięsień asystujący) idzie wyżej
  const exMatchName = (x, q) => exMatch({ name: x.name, _hay: normTxt(x.name) }, q);
  function exSearch(q, limit) {
    const inPlan = new Set();
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) inPlan.add(e.exId);
    const nq = normTxt(q).trim();
    return Object.values(S.exercises).filter((x) => exMatch(x, q)).sort((a, b) => {
      const sa = normTxt(a.name).startsWith(nq) ? 0 : 1, sb = normTxt(b.name).startsWith(nq) ? 0 : 1;
      const na = exMatchName(a, q) ? 0 : 1, nb = exMatchName(b, q) ? 0 : 1;
      return (na - nb) || (inPlan.has(b.id) - inPlan.has(a.id)) || (sa - sb) || (b.comp - a.comp) || a.name.length - b.name.length;
    }).slice(0, limit || 8);
  }
  function exSuggestHtml(q) {
    if (!q.trim()) return "";
    const list = exSearch(q, 8);
    return list.map((x) => `<button class="sugg-row" data-act="exPick" data-v="${esc(x.id)}"><b>${esc(x.name)}</b><span>${esc(MUSCLE[x.muscle] || FAMILY[x.family] || "")}</span></button>`).join("")
      + `<button class="sugg-row sugg-new" data-act="exPickNew"><b>+ Nowe ćwiczenie „${esc(q.trim())}”</b><span>${list.length ? "nie ma go na liście" : "brak w katalogu"}</span></button>`;
  }
  // ---- edycja wpisu w planie
  // lista wyboru: najpierw ćwiczenia, które już masz w planach, potem cała biblioteka według partii mięśniowych
  function exerciseOptions(selected) {
    const inPlan = new Set();
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) inPlan.add(e.exId);
    const opt = (x) => `<option value="${esc(x.id)}" ${x.id === selected ? "selected" : ""}>${esc(x.name)}</option>`;
    const byName = (a, b) => (b.comp - a.comp) || a.name.localeCompare(b.name);
    const mine = Object.values(S.exercises).filter((x) => inPlan.has(x.id)).sort(byName);
    const rest = Object.values(S.exercises).filter((x) => !inPlan.has(x.id));
    return (mine.length ? `<optgroup label="W Twoich planach">${mine.map(opt).join("")}</optgroup>` : "") +
      Object.keys(MUSCLE).map((m) => {
        const items = rest.filter((x) => muscleKey(x) === m).sort(byName);
        return items.length ? `<optgroup label="${esc(MUSCLE[m])}">${items.map(opt).join("")}</optgroup>` : "";
      }).join("") + `<option value="__new">+ Nowe ćwiczenie…</option>`;
  }
  let entryCtx = null;
  function sheetEntry(ref, isNew) {
    const c = ctxOf(ref);
    const firstEx = (Object.values(S.exercises).find((x) => x.comp && x.family === "squat") || Object.values(S.exercises)[0] || {}).id;
    const base = isNew ? { exId: firstEx, sets: "3", reps: "5", type: "rpe", value: 7, rpe: null, prog: { m: "rpe_step", step: 0.5 }, note: null } : c.e;
    if (!base || !c.d) return;
    entryCtx = { ref, isNew, c, base, st: { type: base.type || "rpe", prog: (base.prog && base.prog.m) || "none" } };
    drawEntrySheet();
  }
  function collectEntryForm(withValue) {
    const out = {};
    ["e-ex", "e-sets", "e-reps", "e-rpe", "e-note", "e-newname", "e-newfam", "e-ref"].concat(withValue ? ["e-value"] : []).forEach((id) => { const el = $("#" + id); if (el) out[id] = el.value; });
    return out;
  }
  function drawEntrySheet(saved) {
    const { c, base: e, st, isNew, ref } = entryCtx;
    const progOpts = E.progOptions(st.type);
    if (!progOpts.includes(st.prog)) st.prog = progOpts[0];
    const unit = st.prog === "rpe_step" ? "pkt RPE" : st.prog === "pct_step" ? "%" : "kg";
    const valLabel = st.type === "rpe" ? "RPE" : st.type === "kg" ? "Ciężar kg (puste = dobierasz)" : st.type === "pct_top" ? "Ile % mniej niż top set" : "Procent";
    const byComp = (a, b) => (b.comp - a.comp) || a.name.localeCompare(b.name);
    const refOpts = Object.values(S.exercises).map((x) => ({ x, tm: E.baseTm(S, c.b.planId, x.id) })).filter((o) => o.tm).sort((a, b) => byComp(a.x, b.x));
    const refOptsE = Object.values(S.exercises).filter((x) => !x.bw).map((x) => ({ x, cur: E.currentE1rm(S, x.id) })).filter((o) => o.cur).sort((a, b) => byComp(a.x, b.x));
    const stepVal = e.prog && e.prog.m === st.prog ? e.prog.step : st.prog === "rpe_step" ? 0.5 : 2.5;
    const eAttr = refAttr(c.b, c.wi, c.di, isNew ? "" : ref.e);
    openSheet(`
      <div><h3>${isNew ? "Nowe ćwiczenie w planie" : "Edycja planu"}</h3><div class="sub">${esc(c.b.name)} · T${c.wi + 1} · ${esc(c.d.name)}</div></div>
      <div class="field"><span>Ćwiczenie</span>
        <input class="input" id="e-search" type="search" autocomplete="off" data-input="exsugg" placeholder="Szukaj: np. przysiad, squat, biceps" aria-label="Szukaj ćwiczenia w katalogu">
        <div class="sugg" id="e-sugg" role="listbox" aria-label="Podpowiedzi ćwiczeń"></div>
        <select class="input" id="e-ex" data-change="entryEx" aria-label="Wybrane ćwiczenie">${exerciseOptions(e.exId)}</select></div>
      <div class="field" id="e-new" hidden><span>Nazwa nowego ćwiczenia</span><input class="input" id="e-newname" placeholder="np. Pin Squat">
        <select class="input" id="e-newfam" aria-label="Rodzina">${Object.entries(FAMILY).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div>
      <div class="row2">
        <label class="field"><span>Serie</span><input class="input" id="e-sets" value="${esc(e.sets || "")}" placeholder="3 lub 2-3"></label>
        <label class="field"><span>Powtórzenia</span><input class="input" id="e-reps" value="${esc(e.reps || "")}" placeholder="5, 8-12, MAX"></label>
      </div>
      <div class="field"><span>Intensywność</span>
        <div class="seg" role="group" aria-label="Typ intensywności">${(adv() ? ["rpe", "pct_e1rm", "pct_max", "pct_top", "kg"] : ["rpe", "kg"].concat(["rpe", "kg"].includes(st.type) ? [] : [st.type])).map((t) => `<button data-act="entryType" data-v="${t}" aria-pressed="${st.type === t}">${TYPE_LABEL[t]}</button>`).join("")}</div></div>
      <div class="row2">
        <label class="field"><span>${valLabel}</span><input class="input" id="e-value" inputmode="decimal" value="${e.value != null && e.type === st.type ? F(e.value, 2) : ""}"></label>
        ${st.type !== "rpe" ? `<label class="field"><span>Docelowe RPE (opcja)</span><input class="input" id="e-rpe" value="${esc(e.rpe || "")}" placeholder="np. 8 lub 8-9"></label>` : "<div></div>"}
      </div>
      ${st.type === "pct_max" ? `<label class="field"><span>TM liczony z</span><select class="input" id="e-ref"><option value="">Tego ćwiczenia</option>${refOpts.map((o) => `<option value="${esc(o.x.id)}" ${e.refEx === o.x.id ? "selected" : ""}>${esc(o.x.name)} · TM ${F(o.tm, 2)} kg</option>`).join("")}</select></label>
        <p class="small muted" style="margin:0">Np. Close Grip Bench jako % TM Competition Bench Press. TM ustawiasz w zakładce Ćwiczenia (przycisk „Training max”) albo: nazwa treningu ▾ → Ustawienia treningu.</p>` : ""}
      ${st.type === "pct_e1rm" ? `<label class="field"><span>e1RM liczony z</span><select class="input" id="e-ref"><option value="">Tego ćwiczenia</option>${refOptsE.map((o) => `<option value="${esc(o.x.id)}" ${e.refEx === o.x.id ? "selected" : ""}>${esc(o.x.name)} · e1RM ${F(o.cur.value)} kg</option>`).join("")}</select></label>` : ""}
      ${st.type === "pct_top" ? `<p class="small muted" style="margin:0">Ciężar = top set tego samego ćwiczenia (wyżej w dniu) pomniejszony o ten procent. Np. 10 = 90% top seta.</p>` : ""}
      
      ${adv() ? "" : `<p class="small muted" style="margin:0">RPE: ciężar podpowie aplikacja z Twoich wyników. Kg: stały ciężar (puste pole = dobierasz sam).</p>`}
      <div class="row2" ${adv() ? "" : "hidden"}>
        <label class="field"><span>Progresja co tydzień</span><select class="input" id="e-prog" data-change="entryProg">${progOpts.map((m) => `<option value="${m}" ${m === st.prog ? "selected" : ""}>${E.PROG_LABEL[m]}</option>`).join("")}</select></label>
        ${st.prog !== "none" ? `<label class="field"><span>Krok (${unit})</span><input class="input" id="e-step" inputmode="decimal" value="${F(stepVal, 2)}"></label>` : "<div></div>"}
      </div>
      ${st.prog === "double" ? `<p class="small muted" style="margin:0">Ustaw zakres powtórzeń (np. 8-12). Ciężar rośnie o krok, gdy ostatnia seria dojdzie do górnej granicy przy RPE nie wyższym niż docelowe.</p>` : ""}
      ${st.prog === "linear" ? `<p class="small muted" style="margin:0">Ciężar rośnie o krok, gdy zrobisz zadane powtórzenia przy RPE nie wyższym niż docelowe.</p>` : ""}
      <label class="field"><span>Notatka do planu</span><textarea class="input" id="e-note" rows="2">${esc(e.note || "")}</textarea></label>
      <div class="btn-row"><button class="btn primary" data-act="saveEntry" ${eAttr}>${isNew ? "Dodaj do planu" : "Zapisz plan"}</button></div>
      ${isNew ? "" : `<div class="btn-row"><button class="btn" data-act="moveEntry" data-dir="-1" ${eAttr}>↑ Wyżej</button><button class="btn" data-act="moveEntry" data-dir="1" ${eAttr}>↓ Niżej</button><button class="btn" data-act="dupEntry" ${eAttr}>Duplikuj</button></div>
      <div class="btn-row"><button class="btn danger" data-act="delEntry" ${eAttr}>Usuń z planu</button></div>`}`, { replace: !!saved });
    if (saved) for (const [id, v] of Object.entries(saved)) { const el = $("#" + id); if (el) el.value = v; }
    toggleNewEx();
  }
  function toggleNewEx() { const sel = $("#e-ex"); const box = $("#e-new"); if (sel && box) box.hidden = sel.value !== "__new"; }
  function slugify(name) { return name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || E.uid(); }
  function familyGuess(name) {
    const n = name.toLowerCase();
    if (/squat|przysiad/.test(n) && !/split|bulgar|belt|goblet|hack|front/.test(n)) return "squat";
    if (/bench press|wyciskanie le/.test(n) && !/incline|db|dumbbell/.test(n)) return "bench";
    if (/deadlift|martwy/.test(n) && !/\bdb\b|dumbbell/.test(n)) return "deadlift";
    return "other";
  }
  function saveEntry(ref, isNew) {
    if (!entryCtx) return;
    const st = entryCtx.st;
    const c = ctxOf(ref);
    let exId = $("#e-ex").value;
    if (exId === "__new") {
      const name = $("#e-newname").value.trim();
      if (!name) { toast("Wpisz nazwę nowego ćwiczenia."); return; }
      let id = slugify(name); while (S.exercises[id] && S.exercises[id].name.toLowerCase() !== name.toLowerCase()) id += "-2";
      if (!S.exercises[id]) S.exercises[id] = { id, name, family: $("#e-newfam").value || familyGuess(name), comp: false, max: null, prog: null, bw: false, used: true };
      exId = id;
      Store.touchMeta();
    }
    const value = $("#e-value") ? parseNum($("#e-value").value) : null;
    if (st.type === "rpe" && (value == null || value < 1 || value > 10)) { toast("RPE musi być liczbą od 1 do 10."); return; }
    if ((st.type === "pct_e1rm" || st.type === "pct_max") && (value == null || value <= 0 || value > 120)) { toast("Podaj procent, np. 75."); return; }
    if (st.type === "pct_top" && (value == null || value <= 0 || value >= 100)) { toast("Podaj, o ile % mniej niż top set, np. 10."); return; }
    const progM = $("#e-prog") ? $("#e-prog").value : "none";
    const step = $("#e-step") ? parseNum($("#e-step").value) : 0;
    const entry = isNew ? { id: E.uid(), log: null } : c.e;
    // do pytania o kolejne tygodnie: które to wystąpienie starego ćwiczenia w tym dniu
    const oldEx = isNew ? null : entry.exId;
    const slot = isNew ? -1 : c.d.entries.filter((x) => x.exId === oldEx).indexOf(entry);
    const before = isNew ? null : { exId: entry.exId, sets: entry.sets, reps: entry.reps, type: entry.type, value: entry.value, rpe: entry.rpe, prog: { ...(entry.prog || { m: "none", step: 0 }) }, refEx: entry.refEx };
    entry.exId = exId;
    entry.sets = $("#e-sets").value.trim() || null;
    entry.reps = $("#e-reps").value.trim() || null;
    entry.type = st.type; entry.value = value;
    entry.rpe = $("#e-rpe") ? ($("#e-rpe").value.trim() || null) : null;
    entry.prog = { m: progM, step: progM === "none" ? 0 : step ?? 0 };
    if ((st.type === "pct_max" || st.type === "pct_e1rm") && $("#e-ref") && $("#e-ref").value && $("#e-ref").value !== exId) entry.refEx = $("#e-ref").value; else delete entry.refEx;
    entry.note = $("#e-note").value.trim() || null;
    if (!entry.log) { delete entry.sug; delete entry.basis; }
    if (isNew) c.d.entries.push(entry);
    S.exercises[exId] && (S.exercises[exId].used = true);
    Store.touchBlock(c.b.id);
    closeSheet();
    if (isNew || !askPropagate(c, before, entry, slot)) toast(isNew ? "Dodano do planu." : "Plan zapisany.");
  }
  // ---- zmiana wpisu: zapytaj, czy zmienić też w kolejnych tygodniach bloku (to samo miejsce w tym dniu)
  // przenosimy: ćwiczenie, serie, powtórzenia, docelowe RPE, progresję, a typ intensywności z wartością tylko przy zmianie typu
  // (sama wartość RPE / % zwykle rośnie z tygodnia na tydzień według planu, więc jej nie nadpisujemy)
  let propagateCtx = null;
  const progText = (p) => !p || p.m === "none" ? "bez progresji" : `${E.PROG_LABEL[p.m] || p.m}${p.step ? ` (${p.m === "rpe_step" ? "+" + F(p.step) + " RPE" : p.m === "pct_step" ? "+" + F(p.step) + "%" : "+" + F(p.step, 2) + " kg"})` : ""}`;
  function entryChanges(before, after) {
    const ch = [];
    if (before.exId !== after.exId) ch.push({ k: "exId", t: `ćwiczenie: ${esc(exName(before.exId))} → <b>${esc(exName(after.exId))}</b>` });
    if (String(before.sets ?? "") !== String(after.sets ?? "") || String(before.reps ?? "") !== String(after.reps ?? "")) ch.push({ k: "setsreps", t: `serie × powtórzenia: ${esc(before.sets || "?")} × ${esc(before.reps || "?")} → <b>${esc(after.sets || "?")} × ${esc(after.reps || "?")}</b>` });
    if (before.type !== after.type) ch.push({ k: "type", t: `intensywność: ${esc(TYPE_LABEL[before.type] || before.type)} → <b>${esc(TYPE_LABEL[after.type] || after.type)}</b>` });
    if (String(before.rpe ?? "") !== String(after.rpe ?? "")) ch.push({ k: "rpe", t: `docelowe RPE: ${esc(before.rpe || "brak")} → <b>${esc(after.rpe || "brak")}</b>` });
    const bp = before.prog || {}, ap = after.prog || {};
    if ((bp.m || "none") !== (ap.m || "none") || Number(bp.step || 0) !== Number(ap.step || 0)) ch.push({ k: "prog", t: `progresja: ${esc(progText(bp))} → <b>${esc(progText(ap))}</b>` });
    return ch;
  }
  function askPropagate(c, before, after, slot) {
    const changes = entryChanges(before, after);
    if (!changes.length) return false;
    const targets = [];
    let logged = 0;
    for (let wi = c.wi + 1; wi < c.b.weeks.length; wi++) {
      const d = c.b.weeks[wi].days[c.di]; if (!d) continue;
      const t = d.entries.filter((x) => x.exId === before.exId)[slot];
      if (!t) continue;
      if (t.log) { logged++; continue; }
      targets.push({ wi, id: t.id });
    }
    if (!targets.length) return false;
    propagateCtx = { bId: c.b.id, di: c.di, keys: changes.map((x) => x.k), src: { exId: after.exId, sets: after.sets, reps: after.reps, type: after.type, value: after.value, rpe: after.rpe, prog: { ...(after.prog || {}) }, refEx: after.refEx }, targets };
    const weeks = targets.map((t) => "T" + (t.wi + 1)).join(", ");
    openSheet(`<div><h3>Zmienić też w kolejnych tygodniach?</h3><div class="sub">${esc(c.b.name)} · ${esc(c.d.name)} · ${esc(exName(before.exId))}</div></div>
      <p style="margin:0">W tygodniu ${c.wi + 1} zmieniłeś:</p>
      <ul style="margin:0;padding-left:1.2rem">${changes.map((x) => `<li>${x.t}</li>`).join("")}</ul>
      <p class="small muted" style="margin:0">To samo miejsce planu jest w tygodniach ${weeks}. Zmienią się tylko rzeczy z listy wyżej${changes.some((x) => x.k === "type") ? "" : " — np. zaplanowane RPE czy procent w tamtych tygodniach zostaną, jak są"}.${logged ? ` Pominę ${logged} ${logged === 1 ? "serię, która ma" : "serie, które mają"} już zapisany wynik.` : ""}</p>
      <div class="btn-row"><button class="btn primary" data-act="applyPropagate">Tak, zmień w ${targets.length} ${targets.length === 1 ? "tygodniu" : "tygodniach"}</button></div>
      <div class="btn-row"><button class="btn" data-act="closeSheet">Nie, tylko ten tydzień</button></div>`);
    return true;
  }
  function applyPropagate() {
    const pc = propagateCtx; propagateCtx = null; if (!pc) return;
    const b = S.blocks.find((x) => x.id === pc.bId); if (!b) return;
    const src = pc.src, has = (k) => pc.keys.includes(k);
    let n = 0;
    for (const t of pc.targets) {
      const d = b.weeks[t.wi] && b.weeks[t.wi].days[pc.di];
      const e = d && d.entries.find((x) => x.id === t.id);
      if (!e || e.log) continue;
      if (has("exId")) { e.exId = src.exId; if (e.refEx === src.exId) delete e.refEx; }
      if (has("setsreps")) { e.sets = src.sets; e.reps = src.reps; }
      if (has("type")) { e.type = src.type; e.value = src.value; if (src.refEx) e.refEx = src.refEx; else delete e.refEx; }
      if (has("rpe")) e.rpe = src.rpe;
      if (has("prog")) e.prog = { ...src.prog };
      delete e.sug; delete e.basis; n++;
    }
    Store.touchBlock(b.id); closeSheet();
    toast(`Zmieniono w ${n} ${n === 1 ? "tygodniu" : "tygodniach"}.`);
  }


  // ---- ćwiczenie w bibliotece
  // pytanie o datę treningu: tylko przy pierwszym wyniku w dniu, gdy to najbliższy niezrobiony trening
  // (żaden późniejszy dzień planu nie ma wyników) — uzupełnianie starych dni nie pyta
  function shouldAskDate(c) {
    if (!c.d || !c.d.date || c.d.date === today()) return false;
    for (const b of planBlocks(c.b.planId)) for (const w of b.weeks) for (const d of w.days)
      if (d !== c.d && d.date && d.date > c.d.date && d.entries.some((e) => e.log)) return false;
    return true;
  }
  let dateCtx = null;
  function sheetDayDate(ref, then) {
    const c = ctxOf(ref); if (!c.d) return;
    dateCtx = { ref, then };
    const delta = daysDiff(c.d.date, today());
    const later = delta > 0 ? `${delta} ${plural(delta, "dzień", "dni", "dni")} później` : `${-delta} ${plural(-delta, "dzień", "dni", "dni")} wcześniej`;
    openSheet(`<div><h3>Trening był dziś?</h3><div class="sub">${esc(c.d.name || "Dzień")} ma w planie datę ${esc(fmtDate(c.d.date))}, a dziś jest ${esc(fmtDate(today()))} (${later}).</div></div>
      <p class="small muted" style="margin:0">Przesunięcie zachowuje odstępy między treningami: kolejne dni planu przesuną się o tyle samo. Daty wyników z tego dnia też się zmienią.</p>
      <div style="display:grid;gap:8px">
        <button class="btn primary" data-act="dayDate" data-v="all">Tak — przesuń ten dzień i kolejne</button>
        <button class="btn" data-act="dayDate" data-v="one">Tak — przesuń tylko ten dzień</button>
        <button class="btn" data-act="dayDate" data-v="keep">Nie, zostaw datę z planu</button></div>`, { refresh: null });
  }
  // ---- zgłoszenia: wysyłane z aplikacji do formularza Google (wersja i telefon dochodzą w tle)
  let fbKind = "Błąd";
  function sheetFeedback() {
    const mail = Acct.on() ? Acct.sess.user.email || "" : "";
    openSheet(`<div><h3>Zgłoś błąd albo pomysł</h3><div class="sub">Trafi prosto do twórcy aplikacji.</div></div>
      <div class="seg" role="group" aria-label="Rodzaj zgłoszenia">${FEEDBACK_KINDS.map((k) => `<button data-act="fbKind" data-v="${esc(k)}" aria-pressed="${fbKind === k}">${esc(k)}</button>`).join("")}</div>
      <label class="field"><span>Co się stało albo co byś zmienił?</span><textarea class="input" id="fb-text" rows="5" placeholder="${fbKind === "Błąd" ? "Np. po zapisaniu wyniku zniknęła sugestia ciężaru w kolejnym tygodniu." : "Opisz swój pomysł."}"></textarea></label>
      <label class="field"><span>E-mail do kontaktu (nieobowiązkowo)</span><input class="input" id="fb-email" type="email" inputmode="email" autocomplete="email" value="${esc(mail)}" placeholder="jeśli chcesz odpowiedzi"></label>
      <p class="small muted" style="margin:0">Razem ze zgłoszeniem wyślemy wersję aplikacji i rodzaj telefonu (${esc(deviceInfo())}) — to pomaga znaleźć błąd. Żadnych danych treningowych.</p>
      <div class="btn-row"><button class="btn primary" data-act="fbSend">Wyślij</button></div>`, { refresh: null });
  }
  function fbQueue() { try { return JSON.parse(localStorage.getItem("trening-feedback-queue") || "[]"); } catch { return []; } }
  function fbSaveQueue(q) { try { if (q.length) localStorage.setItem("trening-feedback-queue", JSON.stringify(q)); else localStorage.removeItem("trening-feedback-queue"); } catch { } }
  async function fbPost(item) {
    const body = new URLSearchParams({ [FEEDBACK_FIELDS.kind]: item.kind, [FEEDBACK_FIELDS.text]: item.text, [FEEDBACK_FIELDS.version]: item.version, [FEEDBACK_FIELDS.device]: item.device, [FEEDBACK_FIELDS.email]: item.email || "" });
    // Google nie pozwala odczytać odpowiedzi (no-cors): błąd sieci = nie wysłano, każda odpowiedź = wysłano
    await fetch(FEEDBACK_POST, { method: "POST", mode: "no-cors", body });
  }
  async function fbFlush() {
    const q = fbQueue(); if (!q.length || !navigator.onLine) return;
    const left = [];
    for (const it of q) { try { await fbPost(it); } catch { left.push(it); } }
    fbSaveQueue(left);
    if (left.length < q.length) toast(`Wysłano ${q.length - left.length} ${plural(q.length - left.length, "zaległe zgłoszenie", "zaległe zgłoszenia", "zaległych zgłoszeń")}. Dzięki!`);
  }
  window.addEventListener("online", () => fbFlush());
  setTimeout(fbFlush, 3000);
  async function fbSend() {
    const text = ($("#fb-text") || {}).value ? $("#fb-text").value.trim() : "";
    const email = ($("#fb-email") || {}).value ? $("#fb-email").value.trim() : "";
    if (text.length < 3) { toast("Opisz krótko, o co chodzi."); return; }
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast("Sprawdź adres e-mail albo zostaw puste pole."); return; }
    const item = { kind: fbKind, text, email, version: APP_VERSION, device: deviceInfo() };
    const btn = $('[data-act="fbSend"]'); if (btn) btn.disabled = true;
    try { await fbPost(item); closeSheet(true); toast("Wysłano. Dzięki za zgłoszenie!"); }
    catch {
      if (window.claude) { closeSheet(true); window.open(feedbackUrl(), "_blank", "noopener"); return; } // wersja w Claude może blokować wysyłkę: zwykły formularz
      fbSaveQueue([...fbQueue(), item]); closeSheet(true); toast("Brak internetu — wyślę zgłoszenie, gdy wróci połączenie.");
    }
  }
  function sheetExercise(id) {
    const x = id ? S.exercises[id] : { id: "", name: "", family: "other", muscle: "other", max: null, bw: false, comp: false };
    openSheet(`
      <div><h3>${id ? esc(x.name) : "Nowe ćwiczenie"}</h3>${id ? `<div class="sub">Bieżący e1RM: ${(() => { const c = E.currentE1rm(S, id); return c ? F(c.value) + " kg" + (c.manual ? " (wpisany ręcznie)" : "") : "–"; })()}</div>` : ""}</div>
      <label class="field"><span>Nazwa</span><input class="input" id="x-name" value="${esc(x.name)}"></label>
      <label class="field"><span>Partia mięśniowa</span><select class="input" id="x-mus">${Object.entries(MUSCLE).map(([k, v]) => `<option value="${k}" ${muscleKey(x) === k ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>
      <div class="field"><span>Mięśnie asystujące (liczą się po pół serii)</span><div class="chips">${Object.entries(MUSCLE).filter(([k]) => k !== "other").map(([k, v]) => `<label class="mchip"><input type="checkbox" class="x-sec" value="${k}" ${(x.sec || []).includes(k) ? "checked" : ""}><span>${esc(v)}</span></label>`).join("")}</div></div>
      <label class="field"><span>Bój (do podsumowań tygodni)</span><select class="input" id="x-fam">${Object.entries(FAMILY).map(([k, v]) => `<option value="${k}" ${x.family === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label class="field" ${adv() ? "" : "hidden"}><span>Training max, TM (kg) — domyślny dla serii na % TM</span><input class="input" id="x-max" inputmode="decimal" value="${x.max != null ? F(x.max, 2) : ""}" placeholder="np. 140"></label>
      ${id && adv() ? `<label class="field"><span>Ręczny e1RM (kg) — np. po przerwie</span><input class="input" id="x-e1rm" inputmode="decimal" value="${x.e1rmManual ? F(x.e1rmManual.value, 2) : ""}" placeholder="puste = liczony z wyników">
        <span class="small muted">${x.e1rmManual ? `Wpisany ${esc(fmtDate(x.e1rmManual.date, false))}. ` : ""}Sugestie liczą się z tej wartości do pierwszego nowego wyniku tego ćwiczenia, potem aplikacja wraca do e1RM z wyników.</span></label>` : ""}
      <label class="check"><input type="checkbox" id="x-comp" ${x.comp ? "checked" : ""}> Bój startowy</label>
      <label class="check"><input type="checkbox" id="x-bw" ${x.bw ? "checked" : ""}> Ćwiczenie z masą ciała (bez e1RM; ciężar to obciążenie dodatkowe)</label>
      <div class="btn-row"><button class="btn primary" data-act="saveExercise" data-id="${esc(id || "")}">Zapisz</button></div>
    `);
  }
  function saveExercise(id) {
    const name = $("#x-name").value.trim();
    if (!name) { toast("Wpisz nazwę."); return; }
    let x = id ? S.exercises[id] : null;
    if (!x) {
      let nid = slugify(name); while (S.exercises[nid]) nid += "-2";
      x = S.exercises[nid] = { id: nid, prog: { m: "none", step: 0 }, used: false };
    }
    x.name = name; x.family = $("#x-fam").value; x.muscle = $("#x-mus").value; x.sec = $$(".x-sec").filter((c) => c.checked && c.value !== x.muscle).map((c) => c.value).slice(0, 3); x.max = parseNum($("#x-max").value);
    x.comp = $("#x-comp").checked; x.bw = $("#x-bw").checked;
    if ($("#x-e1rm")) {
      const mv = parseNum($("#x-e1rm").value);
      if (mv != null && mv > 0) { if (!x.e1rmManual || x.e1rmManual.value !== mv) x.e1rmManual = { value: mv, date: today() }; const la = lastLoggedAt(x.id); if (la) x.e1rmManual.after = la; }
      else delete x.e1rmManual;
    }
    Store.touchMeta(); closeSheet(); toast("Zapisano ćwiczenie.");
  }

  // ---- bloki
  function sheetBlocks() {
    const rows = planBlocks().sort(byStartDesc).map((b) => {
      const n = b.weeks.reduce((a, w) => a + w.days.reduce((x, d) => x + d.entries.filter((e) => e.log).length, 0), 0);
      return `<button class="list-row" data-act="pickBlock" data-id="${esc(b.id)}"><div><div class="t">${esc(b.name)}${b.id === ui.blockId ? " · wybrany" : ""}${b.closed ? " · zakończony" : ""}</div><div class="s">${esc(fmtDate(b.start, false))} · ${b.weeks.length} tyg. · ${n} wyników</div></div><span class="muted">›</span></button>`;
    }).join("");
    openSheet(`<div><h3>Bloki</h3><div class="sub">${esc((plan() || {}).name || "")}</div></div><div>${rows || '<p class="muted">Brak bloków.</p>'}</div>
      <div class="btn-row"><button class="btn primary" data-act="newBlock">+ Nowy blok</button>${block() ? `<button class="btn" data-act="blockSettings">Ustawienia bloku</button>` : ""}</div>`);
  }
  function nextMonday(iso) {
    const d = iso ? new Date(iso + "T12:00:00Z") : new Date();
    d.setUTCDate(d.getUTCDate() + 1);
    while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }
  // ---- nowy trening / nowy blok (wspólny formularz ze szkicem)
  const DAY_OFFSETS = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
  function draftOptions(selected) {
    const groups = [...S.plans].map((p) => {
      const list = planBlocks(p.id).sort(byStartDesc);
      if (!list.length) return "";
      return `<optgroup label="${esc(p.name)}">${list.map((b) => `<option value="${esc(b.id)}" ${b.id === selected ? "selected" : ""}>${esc(b.name)} · ${esc(fmtDate(b.start, false))}</option>`).join("")}</optgroup>`;
    }).join("");
    return `<option value="" ${!selected ? "selected" : ""}>Czysta karta</option>${groups}`;
  }
  function draftExtra(srcId) {
    const sb = S.blocks.find((b) => b.id === srcId);
    if (!sb) {
      return `<label class="field"><span>Dni treningowe w tygodniu</span><select class="input" id="nb-days">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<option value="${n}" ${n === 3 ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <p class="small muted" style="margin:0">Powstaną puste dni, do których dodasz ćwiczenia. Kolejne tygodnie zbudujesz przyciskiem „+ tydzień”.</p>`;
    }
    const n = sb.weeks.reduce((a, w) => Math.max(a, w.days.reduce((x, d) => x + d.entries.length, 0)), 0);
    return `<label class="field"><span>Który tydzień skopiować</span><select class="input" id="nb-week">${sb.weeks.map((w, i) => `<option value="${i}">Tydzień ${i + 1} · ${w.days.length} dni</option>`).join("")}</select></label>
      <p class="small muted" style="margin:0">Szkic bierze dni, ćwiczenia, serie, powtórzenia, intensywność i metody progresji (do ${n} pozycji). Bez wyników. Wszystko możesz potem zmienić.</p>`;
  }
  function sheetCreate(kind) {
    const isPlan = kind === "plan";
    const latestAll = [...S.blocks].sort(byStartDesc)[0];
    const latestPlan = planBlocks().sort(byStartDesc)[0];
    const ref = isPlan ? latestAll : latestPlan || latestAll;
    const lastDate = ref ? ref.weeks.flatMap((w) => w.days.map((d) => d.date)).filter(Boolean).sort().pop() : null;
    const start = isPlan ? nextMonday(today()) : nextMonday(lastDate || today());
    const src = isPlan ? "" : latestPlan ? latestPlan.id : "";
    const n = planBlocks().length + 1;
    openSheet(`<div><h3>${isPlan ? "Nowy trening" : "Nowy blok"}</h3><div class="sub">${isPlan ? "Osobny plan z własnymi blokami. e1RM ćwiczeń jest wspólny, więc sugestie od razu korzystają z Twojej historii." : `${esc((plan() || {}).name || "")} · sugestie od razu liczą się z aktualnych e1RM.`}</div></div>
      ${isPlan ? `<label class="field"><span>Nazwa treningu</span><input class="input" id="np-name" placeholder="np. Hipertrofia jesień" autofocus></label>` : ""}
      <label class="field"><span>${isPlan ? "Nazwa pierwszego bloku" : "Nazwa bloku"}</span><input class="input" id="nb-name" value="Blok ${isPlan ? 1 : n}"></label>
      <label class="field"><span>Data pierwszego treningu</span><input class="input" id="nb-start" type="date" value="${start}"></label>
      <label class="field"><span>${isPlan ? "Użyć szkicu z innego planu?" : "Na start"}</span><select class="input" id="nb-src" data-change="draftSrc">${draftOptions(src)}</select></label>
      <div id="draft-extra" style="display:grid;gap:12px">${draftExtra(src)}</div>
      <div class="btn-row"><button class="btn primary" data-act="createFromSheet" data-kind="${kind}">${isPlan ? "Utwórz trening" : "Utwórz blok"}</button></div>`);
  }
  function createFromSheet(kind) {
    const isPlan = kind === "plan";
    let planId = ui.planId;
    if (isPlan) {
      const pname = $("#np-name").value.trim();
      if (!pname) { toast("Nazwij trening, np. „Hipertrofia jesień”."); $("#np-name").focus(); return; }
      planId = "p" + E.uid();
      S.plans.push({ id: planId, name: pname, created: today() });
    }
    const start = $("#nb-start").value || today();
    if (isPlan) {
      const srcB = S.blocks.find((b) => b.id === $("#nb-src").value);
      const srcP = srcB && S.plans.find((x) => x.id === srcB.planId);
      if (srcP && srcP.bases) S.plans.find((x) => x.id === planId).bases = { ...srcP.bases };
    }
    const name = $("#nb-name").value.trim() || `Blok ${planBlocks(planId).length + 1}`;
    const sb = S.blocks.find((b) => b.id === $("#nb-src").value);
    let week;
    if (sb) week = E.copyWeek(sb.weeks[+($("#nb-week") ? $("#nb-week").value : 0)] || sb.weeks[0], start);
    else {
      const nd = +($("#nb-days") ? $("#nb-days").value : 1);
      week = { days: (DAY_OFFSETS[nd] || [0]).map((off, i) => ({ id: E.uid(), name: `Dzień ${i + 1}`, date: E.addDays(start, off), entries: [] })) };
    }
    const id = "b" + E.uid();
    S.blocks.push({ id, planId, name, start, weeks: [week] });
    S._order = S.blocks.map((x) => x.id);
    ui.planId = planId; ui.blockId = id; ui.wi = 0;
    Store.touchBlock(id); Store.touchMeta();
    closeSheet(); window.scrollTo(0, 0);
    toast(isPlan ? "Utworzono trening." : "Utworzono blok.");
    if (adv() && usesTm(planId)) sheetBases(planId, true);
  }

  // ---- plan na start: wybór z katalogu popularnych planów + ciężary startowe
  const startCtx = { step: "pick", prog: null };
  const KIND_LABEL = { linear: "stały ciężar, rośnie po każdym treningu", "531": "% Training maxa, cykl 3–4 tygodni", pct: "% maksa, gotowa rozpiska", rpe: "RPE, ciężar dobiera aplikacja" };
  const kindLabel = (p) => p.label || KIND_LABEL[p.kind];
  function sheetStart(replace) {
    const sc = startCtx;
    if (sc.step === "pick" || !sc.prog) {
      const card = (p) => `<button class="choice" data-act="startPick" data-v="${p.id}"><b>${esc(p.name)}</b><span class="meta">${p.days} dni w tygodniu · ${kindLabel(p)}</span><span>${esc(p.desc)}</span></button>`;
      openSheet(`<div><h3>Wybierz plan</h3><div class="sub">Sprawdzone, popularne plany. Każdy możesz potem zmienić: ćwiczenia, serie, powtórzenia.</div></div>
        <div class="welcome" style="display:grid;gap:10px"><div class="label">Zaczynam (trenuję do roku)</div>${Starter.PROGRAMS.filter((p) => p.level === "beg").map(card).join("")}
        <div class="label" style="margin-top:6px">Trenuję dłużej (ponad rok)</div>${Starter.PROGRAMS.filter((p) => p.level === "mid").map(card).join("")}</div>`, { replace: !!replace });
      return;
    }
    const p = Starter.PROGRAMS.find((x) => x.id === sc.prog);
    const need = p.kind === "531" || p.kind === "pct";
    const hint = p.kind === "linear" ? "Z tego aplikacja ustawi ciężar na pierwszy trening, z zapasem na progres. Puste pole: start od pustego gryfu (martwy ciąg 40 kg)."
      : p.kind === "531" || (p.kind === "pct" && p.tm < 1) ? "Z tego aplikacja wyliczy Training max (ok. 90% Twojego maksa), od którego liczą się wszystkie procenty. Pola są potrzebne."
      : p.kind === "pct" ? "Z tego aplikacja oszacuje Twój maks (1RM), od którego liczą się wszystkie procenty. Pola są potrzebne. Znasz swój maks? Popraw go potem w Training max."
      : "Dzięki temu podpowiedzi będą od pierwszego treningu. Bez tego w 1. tygodniu dobierzesz ciężar sam, a aplikacja nauczy się z Twoich wyników.";
    openSheet(`<div><h3>${esc(p.name)}</h3><div class="sub">${p.days} dni w tygodniu · ${kindLabel(p)}</div></div>
      <p class="small muted" style="margin:0">${esc(p.desc)}</p>
      <label class="field"><span>Pierwszy trening</span><input class="input" id="st-date" type="date" value="${nextMonday(today())}"></label>
      <div class="field"><span>Ciężar, z którym robisz 5 powtórzeń i masz jeszcze 2 w zapasie ${need ? "" : '<span class="muted small">(opcjonalnie)</span>'}</span>
        <span class="small muted">${hint}</span>
        <div class="row2">${p.lifts.map((id) => `<label class="field"><span>${esc((S.exercises[id] || Starter.library()[id] || {}).name || id)}</span><input class="input num st-lift" data-ex="${id}" inputmode="decimal" placeholder="kg"></label>`).join("")}</div></div>
      ${p.kind === "linear" ? `<p class="small muted" style="margin:0">Ciężar na każdy trening liczy się na bieżąco z Twojego ostatniego wyniku: rośnie, gdy zrobisz wszystkie powtórzenia, zostaje, gdy nie. Kolejne tygodnie dodasz przyciskiem „+ tydzień”.</p>` : ""}
      <div class="btn-row"><button class="btn primary" data-act="createStarter">Utwórz plan</button></div>
      <div class="btn-row"><button class="btn" data-act="startBack">← Inny plan</button></div>`, { replace: !!replace });
  }
  function createStarter() {
    const p = Starter.PROGRAMS.find((x) => x.id === startCtx.prog); if (!p) return;
    const w5 = {};
    $$(".st-lift").forEach((inp) => { const v = parseNum(inp.value); if (v > 0) w5[inp.dataset.ex] = v; });
    if ((p.kind === "531" || p.kind === "pct") && p.lifts.some((id) => !(w5[id] > 0))) { toast("Wpisz ciężary dla wszystkich bojów — z nich liczy się Training max."); return; }
    const built = Starter.build(p, w5, E.roundTo, E.rpePct);
    const lib = Starter.library();
    for (const w of built.weeks) for (const d of w) for (const e of d.entries) { if (!S.exercises[e.exId] && lib[e.exId]) S.exercises[e.exId] = lib[e.exId]; if (S.exercises[e.exId]) S.exercises[e.exId].used = true; }
    for (const [id, v] of Object.entries(built.e1rm)) if (S.exercises[id]) S.exercises[id].e1rmManual = { value: v, date: today() };
    const start = ($("#st-date") && $("#st-date").value) || nextMonday(today());
    const planId = "p" + E.uid();
    S.plans.push({ id: planId, name: p.name, created: today(), ...(Object.keys(built.bases).length ? { bases: built.bases } : {}) });
    const offsFor = (n) => (built.offs && built.offs[n]) || DAY_OFFSETS[n] || DAY_OFFSETS[3];
    const mkWeek = (days, wi) => ({ days: days.map((d, i) => ({ id: E.uid(), name: d.name, date: E.addDays(start, wi * 7 + offsFor(days.length)[i]), entries: d.entries.map((e) => ({ ...e, id: E.uid(), log: null })) })) });
    const b = { id: "b" + E.uid(), planId, name: "Blok 1", start, weeks: built.weeks.map(mkWeek) };
    if (built.live) b.live = true; // ciężar liczony na bieżąco z wyników (plany liniowe)
    if (built.cycle > 1) b.cycle = built.cycle; // rotacja treningów: „+ tydzień” bierze tydzień sprzed cyklu
    if (built.rpeBlock) {
      // RPE: 3 tygodnie z progresją RPE, tydzień 4 lżejszy (top sety jak w tyg. 1, bez serii zejściowych, akcesoria −1 seria)
      const w1 = b.weeks[0];
      for (let i = 0; i < 3; i++) b.weeks.push(E.nextWeek(b, S.settings));
      b.weeks[3].days.forEach((d, di) => {
        const src = w1.days[di].entries;
        d.name += " · lżej";
        d.entries = d.entries.map((e, i) => { if (e.type === "rpe" && src[i]) e.value = src[i].value; if (e.type === "kg") e.sets = String(Math.max(1, (parseInt(e.sets, 10) || 2) - 1)); return e; }).filter((e) => e.type !== "pct_top");
      });
    }
    S.blocks.push(b); S._order = S.blocks.map((x) => x.id);
    ui.planId = planId; ui.blockId = b.id; ui.wi = 0; ui.tab = "train";
    Store.touchBlock(b.id); Store.touchMeta();
    startCtx.step = "pick"; startCtx.prog = null;
    closeSheet(); window.scrollTo(0, 0);
    toast("Plan gotowy. Zacznij od dnia 1.");
  }
  // ---- treningi (plany)
  function sheetPlans() {
    const rows = S.plans.map((p) => {
      const list = planBlocks(p.id);
      const dates = list.map((b) => b.start).filter(Boolean).sort();
      const sub = list.length ? `${list.length} ${list.length === 1 ? "blok" : list.length < 5 ? "bloki" : "bloków"} · od ${fmtDate(dates[0], false)}` : "bez bloków";
      return `<button class="list-row" data-act="pickPlan" data-id="${esc(p.id)}"><div><div class="t">${esc(p.name)}${p.id === ui.planId ? " · wybrany" : ""}</div><div class="s">${esc(sub)}</div></div><span class="muted">›</span></button>`;
    }).join("");
    openSheet(`<div><h3>Treningi</h3><div class="sub">Każdy trening ma własne bloki. Historia e1RM ćwiczeń jest wspólna.</div></div>
      <div>${rows || '<p class="muted">Nie masz jeszcze treningu.</p>'}</div>
      <div class="btn-row"><button class="btn primary" data-act="newPlan">+ Nowy trening</button><button class="btn" data-act="startPlan">+ Gotowy plan</button><button class="btn" data-act="sheetIntro">+ Z arkusza</button>${plan() ? `<button class="btn" data-act="planSettings">Ustawienia treningu</button>` : ""}</div>`);
  }
  // ---- Training max (TM) w treningu
  const stepKg = () => (S.settings && S.settings.step) || 2.5;
  const usesTm = (pid) => { const p = S.plans.find((x) => x.id === pid); return !!(p && p.bases && Object.keys(p.bases).length) || planBlocks(pid).some((b) => b.weeks.some((w) => w.days.some((d) => d.entries.some((e) => e.type === "pct_max")))); };
  function baseExercises(pid) {
    const ids = new Set();
    const p = S.plans.find((x) => x.id === pid);
    Object.keys((p && p.bases) || {}).forEach((i) => ids.add(i));
    for (const b of planBlocks(pid)) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) if (e.type === "pct_max") ids.add(e.refEx || e.exId);
    Object.values(S.exercises).forEach((x) => { if (x.comp) ids.add(x.id); });
    return [...ids].filter((i) => S.exercises[i]).sort((a, b) => (S.exercises[b].comp - S.exercises[a].comp) || S.exercises[a].name.localeCompare(S.exercises[b].name));
  }
  function sheetBases(pid, fresh) {
    const p = S.plans.find((x) => x.id === pid); if (!p) return;
    const rows = baseExercises(pid).map((id) => {
      const x = S.exercises[id];
      const cur = x.bw ? null : E.currentE1rm(S, id);
      const stale = cur && cur.lastDate && daysDiff(cur.lastDate, today()) > 42;
      const pr = bestSingle(id);
      const info = [cur ? `e1RM ${F(cur.value)} kg${cur.lastDate ? " · " + fmtDate(cur.lastDate, false) : ""}${cur.manual ? " (ręczny)" : ""}` : "brak e1RM", pr ? `rekord ${F(pr.kg, 2)} kg` : ""].filter(Boolean).join(" · ");
      const val = E.baseTm(S, pid, id);
      return `<div class="field"><span>${esc(x.name)}</span>
        <input class="input tm-in" data-ex="${esc(id)}" inputmode="decimal" value="${val != null ? F(val, 2) : ""}" placeholder="TM (kg)" aria-label="TM: ${esc(x.name)}">
        <span class="small muted">${esc(info)}${stale ? ` · <b style="color:var(--bad)">ostatni wynik ${daysDiff(cur.lastDate, today())} dni temu — sprawdź TM</b>` : ""}</span></div>`;
    }).join("");
    openSheet(`<div><h3>Training max (TM)</h3><div class="sub">${esc(p.name)}</div></div>
      <p class="small muted" style="margin:0">TM to ciężar bazowy, od którego liczą się serie na % TM w tym treningu. Ustalasz go sam, zwykle to 85–90% rekordu. e1RM obok jest tylko podpowiedzią. Puste pole: bierze się TM zapisany przy ćwiczeniu.</p>
      <div class="btn-row"><button class="btn" data-act="fillTm" data-v="1">Wstaw e1RM</button><button class="btn" data-act="fillTm" data-v="0.9">Wstaw 90% e1RM</button></div>
      ${rows || '<p class="muted">Brak ćwiczeń. Oznacz boje jako „Bój startowy” w zakładce Ćwiczenia.</p>'}
      <div class="btn-row"><button class="btn primary" data-act="saveBases" data-pid="${esc(pid)}">${fresh ? "Zapisz i zacznij" : "Zapisz TM"}</button>${fresh ? `<button class="btn" data-act="closeSheet">Pomiń</button>` : ""}</div>`);
  }
  function sheetPr(exId, kg, pid) {
    const cur = E.baseTm(S, pid, exId);
    const t90 = E.roundTo(kg * 0.9, stepKg());
    openSheet(`<div><h3>Nowy rekord: ${F(kg, 2)} kg</h3><div class="sub">${esc(exName(exId))} · najcięższy single</div></div>
      <p class="small muted" style="margin:0">Rekord sam nic nie zmienia. ${cur ? `Training max (TM) w tym treningu to ${F(cur, 2)} kg. ` : ""}Chcesz ustawić nowy TM?</p>
      <div class="btn-row"><button class="btn primary" data-act="setTm" data-pid="${esc(pid)}" data-ex="${esc(exId)}" data-v="${kg}">TM = ${F(kg, 2)} kg (rekord)</button></div>
      <div class="btn-row"><button class="btn" data-act="setTm" data-pid="${esc(pid)}" data-ex="${esc(exId)}" data-v="${t90}">TM = ${F(t90, 2)} kg (90% rekordu)</button><button class="btn" data-act="closeSheet">Zostaw bez zmian</button></div>`);
  }
  function setTm(pid, exId, v) {
    const p = S.plans.find((x) => x.id === pid); if (!p || !(v > 0)) return;
    p.bases = p.bases || {}; p.bases[exId] = v;
    Store.touchMeta(); closeSheet(); toast(`TM ${exName(exId)}: ${F(v, 2)} kg.`);
  }
  // ---- przesuwanie dat
  function blockFirstDate(b) {
    let m = null;
    for (const w of b.weeks) for (const d of w.days) if (d.date && (!m || d.date < m)) m = d.date;
    return m || b.start || null;
  }
  function planFirstDate(pid = ui.planId) {
    let m = null;
    for (const b of planBlocks(pid)) { const f = blockFirstDate(b); if (f && (!m || f < m)) m = f; }
    return m;
  }
  const daysDiff = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
  function shiftBlockDates(b, delta) {
    if (b.start) b.start = E.addDays(b.start, delta);
    for (const w of b.weeks) for (const d of w.days) {
      if (d.date) d.date = E.addDays(d.date, delta);
      for (const e of d.entries) if (e.log && e.log.at) e.log.at = E.addDays(e.log.at, delta);
    }
  }
  function sheetPlanSettings() {
    const p = plan(); if (!p) return;
    const nb = planBlocks().length;
    openSheet(`<div><h3>${esc(p.name)}</h3></div>
      <label class="field"><span>Nazwa treningu</span><input class="input" id="ps-name" value="${esc(p.name)}"></label>
      <div class="btn-row"><button class="btn primary" data-act="renamePlan">Zapisz nazwę</button></div>
      ${adv() ? `<div class="btn-row"><button class="btn" data-act="bases">Training max (TM)…</button></div>` : ""}
      <div class="field"><span>Przesuń daty całego treningu</span>
        <input class="input" id="ps-start" type="date" value="${planFirstDate() || ""}" aria-label="Nowa data pierwszego dnia">
        <span class="small muted">Wpisz, kiedy naprawdę był pierwszy dzień. Wszystkie bloki, tygodnie i dni (razem z datami zapisanych wyników) przesuną się o tę samą liczbę dni.</span></div>
      <div class="btn-row"><button class="btn" data-act="shiftPlan">Przesuń daty</button></div>
      <div class="banner bad"><div>Usunięcie treningu kasuje ${nb} ${nb === 1 ? "blok" : "bloków"} z planem i wynikami. Najpierw możesz pobrać kopię w zakładce Więcej.</div>
        <div class="btn-row"><button class="btn danger" data-act="deletePlan">Usuń trening na zawsze</button></div></div>`);
  }
  // podsumowanie bloku (przy zakończeniu i na żądanie): treningi zrobione / pominięte / niezrobione, serie, objętość, e1RM bojów
  function blockStats(b) {
    let dDone = 0, dOmit = 0, dLeft = 0, eLog = 0, eOmit = 0, eLeft = 0, sets = 0, vol = 0, tMs = 0, tN = 0;
    const dates = [];
    for (const w of b.weeks) for (const d of w.days) {
      const logged = d.entries.filter((e) => e.log);
      if (dayMs(d)) { tMs += dayMs(d); tN++; }
      if (d.omit) dOmit++; else if (d.entries.length && d.entries.every(eDone)) { if (logged.length) dDone++; else dOmit++; } else if (logged.length) dDone++; else dLeft++;
      for (const e of d.entries) {
        if (e.log) {
          eLog++; const L = e.log;
          if (L.at) dates.push(L.at);
          const rows = Array.isArray(L.sets) && L.sets.length > 1 ? L.sets : null;
          if (rows) for (const x of rows) { sets++; if (Number(x.kg) > 0 && Number(x.reps) > 0) vol += x.kg * x.reps; }
          else { const n = planSets(e), reps = L.reps != null ? L.reps : E.targetReps(e) || 0; sets += n; if (Number(L.kg) > 0) vol += L.kg * reps * n; }
        } else if (e.omit || d.omit) eOmit++; else eLeft++;
      }
    }
    dates.sort();
    const first = blockFirstDate(b) || dates[0] || null, last = dates[dates.length - 1] || null;
    const lifts = [];
    for (const id of Object.keys(S.exercises)) {
      const x = S.exercises[id]; if (!x.comp || x.bw) continue;
      if (!b.weeks.some((w) => w.days.some((d) => d.entries.some((e) => e.exId === id && e.log)))) continue;
      const before = first ? E.analyze(S, id, { before: first }).current : null;
      const after = E.analyze(S, id, { before: last ? E.addDays(last, 1) : undefined }).current;
      lifts.push({ name: x.name, before: before ? before.value : null, after: after ? after.value : null });
    }
    return { dDone, dOmit, dLeft, eLog, eOmit, eLeft, sets, vol, first, last, lifts, tMs, tN };
  }
  function sheetBlockSummary(b) {
    b = b || block(); if (!b) return;
    const st = blockStats(b);
    const vol = st.vol >= 1000 ? `${F(st.vol / 1000, 1)} t` : st.vol > 0 ? `${F(Math.round(st.vol))} kg` : "–";
    const lifts = st.lifts.map((x) => { const d = x.before != null && x.after != null ? x.after - x.before : null;
      return `<div class="sess"><div><b>${esc(x.name)}</b><div class="small muted">e1RM ${x.before != null ? F(x.before) + " → " : ""}${x.after != null ? F(x.after) + " kg" : "–"}</div></div>${d != null ? `<span class="pill ${d >= 0 ? "info" : "warn"}">${d >= 0 ? "+" : "−"}${F(Math.abs(d))} kg</span>` : ""}</div>`; }).join("");
    openSheet(`<div><h3>${esc(b.name)}</h3><div class="sub">${b.closed ? `Zakończony ${esc(fmtDate(b.closed.at))}` : "W trakcie"}${st.first ? ` · od ${esc(fmtDate(st.first))}` : ""}${st.last ? ` · ostatni wynik ${esc(fmtDate(st.last))}` : ""}</div></div>
      ${b.closed && b.closed.note ? `<p class="small" style="margin:0">„${esc(b.closed.note)}”</p>` : ""}
      <div class="wk-kpis"><div class="card"><b class="num">${st.dDone}</b><span>treningi zrobione</span></div><div class="card"><b class="num">${st.dOmit}</b><span>pominięte</span></div><div class="card"><b class="num">${st.dLeft}</b><span>niezrobione</span></div></div>
      <div class="wk-kpis"><div class="card"><b class="num">${st.eLog}</b><span>ćwiczeń z wynikiem</span></div><div class="card"><b class="num">${st.sets}</b><span>serii</span></div><div class="card"><b class="num">${vol}</b><span>objętość</span></div></div>
      ${st.tN ? `<p class="small" style="margin:0">Czas treningów: <b>${fmtMin(st.tMs)}</b> łącznie, średnio ${fmtMin(st.tMs / st.tN)}${st.tN < st.dDone ? ` (zmierzone ${st.tN} z ${st.dDone})` : ""}</p>` : ""}
      ${lifts ? `<div class="card"><div class="label">Boje startowe w bloku</div>${lifts}</div>` : ""}
      ${!b.closed ? `<p class="small muted" style="margin:0">Blok zamkniesz w Ustawieniach bloku → „Zakończ blok”.</p>` : ""}`);
  }
  function sheetBlockSettings() {
    const b = block(); if (!b) return;
    openSheet(`<div><h3>${esc(b.name)}</h3></div>
      <label class="field"><span>Nazwa</span><input class="input" id="bs-name" value="${esc(b.name)}"></label>
      <div class="btn-row"><button class="btn primary" data-act="renameBlock">Zapisz nazwę</button></div>
      <div class="field"><span>Przesuń daty bloku</span>
        <input class="input" id="bs-start" type="date" value="${blockFirstDate(b) || ""}" aria-label="Nowa data pierwszego dnia bloku">
        <label class="check"><input type="checkbox" id="bs-after" checked> Przesuń też kolejne bloki tego treningu</label>
        <span class="small muted">Wszystkie dni bloku (i daty zapisanych wyników) przesuną się o tę samą liczbę dni.</span></div>
      <div class="btn-row"><button class="btn" data-act="shiftBlock">Przesuń daty</button></div>
      ${b.closed ? `<div class="card" style="display:grid;gap:8px"><div class="label">Blok zakończony · ${esc(fmtDate(b.closed.at))}</div>${b.closed.note ? `<p class="small" style="margin:0">„${esc(b.closed.note)}”</p>` : ""}
        <div class="btn-row"><button class="btn" data-act="blockSummary">Podsumowanie bloku</button><button class="btn" data-act="blockReopen">Wznów blok</button></div></div>`
        : `<div class="card" style="display:grid;gap:8px"><div class="label">Zakończ blok</div>
        <p class="small muted" style="margin:0">Nie robisz go dalej? Blok zostanie zamknięty i podliczony. Niezrobione dni zostaną w planie jako niewykonane, wyniki zostają. Możesz go później wznowić.</p>
        <label class="field"><span>Dlaczego? <span class="muted small">(nieobowiązkowe)</span></span><input class="input" id="bs-close-note" placeholder="np. zmiana planu, kontuzja, zawody"></label>
        <div class="btn-row"><button class="btn" data-act="blockClose">Zakończ blok</button></div></div>`}
      <div class="banner bad"><div>Usunięcie bloku kasuje jego plan i wszystkie wyniki. Najpierw możesz pobrać kopię w zakładce Więcej.</div>
        <div class="btn-row"><button class="btn danger" data-act="deleteBlock">Usuń blok na zawsze</button></div></div>`);
  }

  // ---- tygodnie i dni
  let weekDraft = null;
  function sheetAddWeek() {
    const b = block(); if (!b || !b.weeks.length) return;
    const { week, whys, from } = E.nextWeekDraft(b, S.settings);
    const last = b.weeks[from - 1];
    weekDraft = { blockId: b.id, week, removed: new Set() };
    const notLogged = b.live ? 0 : last.days.reduce((a, d) => a + d.entries.filter((e) => !e.log).length, 0);
    const days = week.days.map((d, di) => `<div class="nw-day ${dayClass(di)}"><div class="nw-day-head"><b>${esc(d.name)}</b> <span>${esc(fmtDate(d.date))}</span></div>
      ${d.entries.map((e) => nwRow(e, whys[e.id])).join("") || '<p class="small muted" style="margin:6px 0">Brak ćwiczeń.</p>'}</div>`).join("");
    openSheet(`<div><h3>Tydzień ${b.weeks.length + 1}</h3><div class="sub">Zbudowany z tygodnia ${from} według metod progresji${b.cycle > 1 ? " (kolejność treningów jak w planie)" : ""}, daty +${7 * (b.weeks.length - from + 1)} dni. Popraw liczby przed dodaniem albo pomiń ćwiczenie (✕).</div></div>
      ${notLogged ? `<div class="banner warn">W tygodniu ${b.weeks.length} ${notLogged} ${notLogged === 1 ? "wpis nie ma" : "wpisów nie ma"} wyniku. Progresja kg (liniowa, double) zostawi tam ciężar bez zmian.</div>` : ""}
      <div class="nw-list">${days}</div>
      <div class="btn-row"><button class="btn primary" data-act="createWeek">Dodaj tydzień ${b.weeks.length + 1}</button></div>`);
  }
  function nwRow(e, why) {
    const v = e.value;
    const pre = e.type === "rpe" ? "@ RPE" : e.type === "kg" ? "" : "@";
    const unit = e.type === "kg" ? "kg" : e.type === "pct_e1rm" ? "% e1RM" : e.type === "pct_max" ? "% TM" : e.type === "pct_top" ? "% z top seta" : "";
    const changed = why && !/^(zostaje|brak)/.test(why);
    return `<div class="nw-row" id="nw-${esc(e.id)}">
      <div class="nw-name"><span>${esc(exName(e.exId))}</span><button class="icon-btn nw-x" data-act="nwToggle" data-id="${esc(e.id)}" aria-label="Pomiń w tym tygodniu">✕</button></div>
      <div class="nw-fields">
        <input class="input nw-in nw-s" id="nw-${esc(e.id)}-sets" value="${esc(e.sets || "")}" aria-label="Serie">
        <span>×</span>
        <input class="input nw-in nw-r" id="nw-${esc(e.id)}-reps" value="${esc(e.reps || "")}" aria-label="Powtórzenia">
        ${pre ? `<span>${pre}</span>` : ""}
        <input class="input nw-in nw-v" id="nw-${esc(e.id)}-val" inputmode="decimal" value="${v != null ? F(v, 2) : ""}" placeholder="${e.type === "kg" ? (e.prog && (e.prog.m === "linear" || e.prog.m === "double") ? "auto" : "dobierz") : ""}" aria-label="${e.type === "rpe" ? "RPE" : e.type === "kg" ? "Ciężar" : "Procent"}">
        ${unit ? `<span>${unit}</span>` : ""}
      </div>
      <div class="nw-why${changed && !/bieżąco/.test(why) ? " up" : ""}">${esc(why || "bez zmian")}</div>
    </div>`;
  }
  function createWeek() {
    const b = S.blocks.find((x) => x.id === (weekDraft && weekDraft.blockId));
    if (!b) return;
    const week = weekDraft.week;
    for (const d of week.days) {
      d.entries = d.entries.filter((e) => !weekDraft.removed.has(e.id));
      for (const e of d.entries) {
        const g = (k) => { const el = $(`#nw-${CSS.escape(e.id)}-${k}`); return el ? el.value.trim() : null; };
        const sets = g("sets"), reps = g("reps"), val = g("val");
        if (sets !== null) e.sets = sets || null;
        if (reps !== null) e.reps = reps || null;
        if (val !== null) {
          const n = parseNum(val);
          if (e.type === "rpe") { if (n != null && n >= 1 && n <= 10) e.value = n; }
          else e.value = n;
        }
      }
    }
    b.weeks.push(week);
    ui.wi = b.weeks.length - 1;
    weekDraft = null;
    Store.touchBlock(b.id); closeSheet(); window.scrollTo(0, 0);
    toast(`Dodano tydzień ${b.weeks.length}.`);
  }
  function sheetWeekMenu() {
    const b = block(); if (!b) return;
    openSheet(`<div><h3>Tydzień ${ui.wi + 1}</h3><div class="sub">${esc(b.name)}</div></div>
      <div class="btn-row"><button class="btn" data-act="addDay">+ Dodaj dzień</button><button class="btn" data-act="shareWeek">Udostępnij tydzień</button></div>
      ${b.weeks.length > 1 ? `<div class="banner bad"><div>Usunięcie tygodnia kasuje jego plan i wyniki.</div><div class="btn-row"><button class="btn danger" data-act="deleteWeek">Usuń tydzień ${ui.wi + 1}</button></div></div>` : ""}`);
  }
  function sheetDayMenu(ref) {
    const c = ctxOf(ref); if (!c.d) return;
    openSheet(`<div><h3>${esc(c.d.name)}</h3><div class="sub">${esc(c.b.name)} · T${c.wi + 1}</div></div>
      <div class="row2"><label class="field"><span>Nazwa</span><input class="input" id="dm-name" value="${esc(c.d.name)}"></label>
      <label class="field"><span>Data</span><input class="input" id="dm-date" type="date" value="${esc(c.d.date || "")}"></label></div>
      <label class="field"><span>Czas treningu (min) <span class="muted small">zapisuje się sam po „Zakończ”; możesz poprawić</span></span><input class="input" id="dm-time" inputmode="numeric" value="${dayMs(c.d) ? Math.round(dayMs(c.d) / 60000) : ""}" placeholder="np. 75"></label>
      <label class="check"><input type="checkbox" id="dm-all" checked> Zmień nazwę tego dnia we wszystkich tygodniach bloku</label>
      <div class="btn-row"><button class="btn primary" data-act="saveDay" ${refAttr(c.b, c.wi, c.di)}>Zapisz</button><button class="btn" data-act="shareDay" ${refAttr(c.b, c.wi, c.di)}>Udostępnij dzień</button></div>
      ${c.d.omit ? `<div class="card" style="display:grid;gap:8px"><div class="label">Dzień pominięty${c.d.omit.at ? " · " + esc(fmtDate(c.d.omit.at)) : ""}</div>${c.d.omit.note ? `<p class="small" style="margin:0">„${esc(c.d.omit.note)}”</p>` : ""}<div class="btn-row"><button class="btn" data-act="dayUnomit" ${refAttr(c.b, c.wi, c.di)}>Cofnij pominięcie</button></div></div>`
        : `<div class="card" style="display:grid;gap:8px"><div class="label">Pomiń dzień</div>
        <p class="small muted" style="margin:0">Dzień wypada? Pominięty dzień jest zamknięty: aplikacja nie będzie Cię na niego kierować. Zapisane wyniki zostają.</p>
        <label class="field"><span>Dlaczego? <span class="muted small">(nieobowiązkowe)</span></span><input class="input" id="dm-omit" placeholder="np. choroba, wyjazd, brak czasu"></label>
        <div class="btn-row"><button class="btn" data-act="dayOmit" ${refAttr(c.b, c.wi, c.di)}>Pomiń dzień</button></div></div>`}
      <div class="banner bad"><div>Usunięcie dnia kasuje jego ćwiczenia i wyniki w tym tygodniu.</div><div class="btn-row"><button class="btn danger" data-act="deleteDay" ${refAttr(c.b, c.wi, c.di)}>Usuń dzień</button></div></div>`);
  }

  // ---- kopia zapasowa
  async function exportJson() {
    const data = JSON.stringify({ app: "trening", v: 1, exported: new Date().toISOString(), settings: S.settings, exercises: S.exercises, plans: S.plans, blocks: S.blocks }, null, 1);
    if (await saveFile(`trening-kopia-${today()}.json`, data, "application/json", "Kopia")) {
      try { localStorage.setItem("trening-backup-at", today()); localStorage.removeItem("trening-backup-snooze"); } catch { }
      render();
    }
  }
  // ---- przypomnienie o kopii (tylko wersja z danymi w telefonie)
  const BACKUP_DAYS = 7;
  function backupDue() {
    if (Store.mode === "cloud" || Acct.on()) return null;
    let last = null, snooze = null;
    try { last = localStorage.getItem("trening-backup-at"); snooze = localStorage.getItem("trening-backup-snooze"); } catch { return null; }
    if (snooze && snooze > today()) return null;
    // pierwszy zapisany wynik: bez wyników nie ma czego chronić
    let first = null;
    for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) if (e.log && e.log.at && (!first || e.log.at < first)) first = e.log.at;
    if (!first) return null;
    const since = last || null;
    const days = since ? daysDiff(since, today()) : null;
    if (days != null && days < BACKUP_DAYS) return null;
    return { days };
  }
  function backupBanner() {
    const due = backupDue(); if (!due) return "";
    return `<div class="banner warn"><div><b>Zrób kopię zapasową.</b> ${due.days == null ? "Nie masz jeszcze żadnej kopii." : `Ostatnia kopia: ${due.days} dni temu.`} Dane są tylko w tym telefonie, więc odinstalowanie aplikacji albo wyczyszczenie danych przeglądarki je skasuje.</div>
      <div class="btn-row"><button class="btn primary" data-act="exportJson">Pobierz kopię</button><button class="btn" data-act="backupLater">Przypomnij za 3 dni</button></div></div>`;
  }
  // intensywność jako zwykły tekst (eksport, obrazy)
  function intensityText(e) {
    const v = e.value; let t;
    if (freeRpe(e)) return `@ RPE ${String(e.rpe).replace(".", ",")}`;
    if (e.type === "rpe") t = `@ RPE ${F(v)}`;
    else if (e.type === "pct_e1rm") t = `${F(v)}% e1RM${e.refEx ? " (" + exName(e.refEx) + ")" : ""}`;
    else if (e.type === "pct_max") t = `${F(v)}% TM${e.refEx ? " (" + exName(e.refEx) + ")" : ""}`;
    else if (e.type === "pct_top") t = `−${F(v)}% z top seta`;
    else t = v != null ? (v === 0 ? "masa ciała" : `${F(v, 2)} kg`) : "";
    if (e.type !== "rpe" && e.rpe) t += `${t ? " · " : ""}RPE ${String(e.rpe).replace(".", ",")}`;
    return t;
  }
  // wszystkie zapisane serie jako tekst, np. „100×5, 100×5 @7, 102,5×4 @8”
  function setsText(L) {
    if (!L || !Array.isArray(L.sets) || L.sets.length < 2) return "";
    return L.sets.map((x) => `${x.kg != null ? F(x.kg, 2) : "?"}×${x.reps ?? "?"}${x.rpe != null ? " @" + F(x.rpe) : ""}`).join(", ");
  }
  function logText(e) {
    const L = e.log; if (!L) return null;
    const kg = L.kgText || (L.kg != null && L.kg > 0 ? `${F(L.kg, 2)} kg` : "BW");
    return { kg, rest: `× ${L.reps != null ? L.reps : (e.reps || "?")}${L.rpe != null ? " @ " + F(L.rpe) : ""}` };
  }

  // ---- obraz dnia / tygodnia do udostępnienia (canvas -> PNG)
  let shareCtx = null;
  function sheetShare(kind, ref) {
    const c = kind === "day" ? ctxOf(ref) : { b: block(), wi: ui.wi };
    if (!c.b) return;
    const days = kind === "day" ? [{ d: c.d, di: c.di }] : c.b.weeks[c.wi].days.map((d, di) => ({ d, di }));
    const anyLog = days.some(({ d }) => d.entries.some((e) => e.log));
    shareCtx = { kind, b: c.b, wi: c.wi, days, withLog: anyLog, withNotes: false };
    drawShareSheet();
  }
  function drawShareSheet(replace) {
    const sc = shareCtx;
    openSheet(`<div><h3>${sc.kind === "day" ? "Obraz dnia" : "Obraz tygodnia"}</h3><div class="sub">Do wrzucenia na Discord, Instagram albo forum.</div></div>
      <div class="seg" role="group" aria-label="Co pokazać"><button data-act="shareOpt" data-k="withLog" data-v="0" aria-pressed="${!sc.withLog}">Sam plan</button><button data-act="shareOpt" data-k="withLog" data-v="1" aria-pressed="${sc.withLog}">Plan + wykonanie</button></div>
      <label class="check"><input type="checkbox" id="sh-notes" data-change="shareNotes" ${sc.withNotes ? "checked" : ""}> Pokaż notatki</label>
      <div class="btn-row"><button class="btn primary" data-act="shareSave">Zapisz obraz</button></div>
      <img id="sh-img" alt="Podgląd obrazu" style="width:100%;border-radius:12px;border:1px solid var(--line);display:block">`, { replace: !!replace });
    const cv = renderShare(sc);
    $("#sh-img").src = cv.toDataURL("image/png");
  }
  function renderShare(sc) {
    const cs = getComputedStyle(document.documentElement);
    const v = (n, fb) => (cs.getPropertyValue(n) || "").trim() || fb;
    const col = { bg: v("--bg", "#eef1f5"), sf: v("--surface", "#fff"), ink: v("--ink", "#10141b"), ink2: v("--ink-2", "#3a4250"), mu: v("--muted", "#7a8394"), ac: v("--accent", "#1d4ed8"), line: v("--line", "#dde2ea") };
    const fD = v("--font-display", "Arial Narrow, sans-serif"), fB = v("--font-body", "system-ui, sans-serif");
    const W = 1080, P = 64, plan = S.plans.find((x) => x.id === sc.b.planId);
    const title = sc.kind === "day" ? `${sc.days[0].d.name}` : `${sc.b.name} · Tydzień ${sc.wi + 1}`;
    const kicker = sc.kind === "day" ? `${plan ? plan.name + " · " : ""}${sc.b.name} · T${sc.wi + 1}` : (plan ? plan.name : "");
    const dts = sc.days.map(({ d }) => d.date).filter(Boolean).sort();
    const sub = sc.kind === "day" ? fmtDate(sc.days[0].d.date) : dts.length ? `${fmtDate(dts[0], false)} – ${fmtDate(dts[dts.length - 1], false)}` : "";
    const fit = (ctx, t, w) => { if (ctx.measureText(t).width <= w) return t; while (t.length > 1 && ctx.measureText(t + "…").width > w) t = t.slice(0, -1); return t + "…"; };
    // jeden przebieg rysuje (draw=true) albo tylko mierzy wysokość
    const pass = (ctx, k, draw) => {
      let y = P;
      const font = (w, sz, fam) => { ctx.font = `${w} ${Math.round(sz * k)}px ${fam}`; };
      const text = (t, x, yy, color, align = "left") => { if (draw) { ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(t, x, yy); } };
      font(700, 30, fB); y += 30 * k; text(kicker.toUpperCase(), P, y, col.ac);
      font(800, 84, fD); y += 88 * k; text(fit(ctx, title.toUpperCase(), W - 2 * P), P, y, col.ink);
      if (sub) { font(500, 34, fB); y += 50 * k; text(sub, P, y, col.mu); }
      y += 36 * k;
      for (const { d, di } of sc.days) {
        const dayCol = v(`--d${(di % 7) + 1}`, col.ac);
        if (sc.kind === "week") {
          y += 14 * k;
          if (draw) { ctx.fillStyle = dayCol; ctx.fillRect(P, y, 10 * k, 44 * k); }
          font(800, 44, fD); text(`${d.name}`.toUpperCase(), P + 26 * k, y + 38 * k, col.ink);
          if (d.date) { const w0 = ctx.measureText(`${d.name}`.toUpperCase()).width; font(500, 28, fB); text(fmtDate(d.date), P + 26 * k + w0 + 18 * k, y + 37 * k, col.mu); }
          y += 64 * k;
        }
        const ents = d.entries;
        if (!ents.length) { font(500, 30, fB); y += 40 * k; text("Odpoczynek", P, y, col.mu); }
        for (const e of ents) {
          const L = sc.withLog ? logText(e) : null;
          const rightW = L ? 330 * k : 0;
          if (draw) { ctx.fillStyle = col.line; ctx.fillRect(P, y, W - 2 * P, Math.max(1, 2 * k)); }
          y += 16 * k;
          font(700, 36, fB); y += 38 * k; text(fit(ctx, exName(e.exId), W - 2 * P - rightW - 16 * k), P, y, col.ink);
          if (L) { font(800, 46, fD); text(L.kg, W - P, y + 2 * k, col.ink, "right"); }
          font(500, 30, fB); y += 40 * k;
          const rx = `${e.sets || "?"} × ${e.reps || "?"}${intensityText(e) ? "  " + intensityText(e) : ""}`;
          text(fit(ctx, rx, W - 2 * P - rightW - 16 * k), P, y, col.ink2);
          if (L) { font(500, 30, fB); text(L.rest, W - P, y, col.mu, "right"); }
          const notes = sc.withNotes ? [e.note, e.log && e.log.note].filter(Boolean).join(" · ").replace(/\s+/g, " ") : "";
          if (notes) { font("italic 400", 27, fB); y += 36 * k; text(fit(ctx, notes, W - 2 * P), P, y, col.mu); }
          y += 18 * k;
        }
      }
      y += 30 * k;
      font(600, 26, fB); y += 26 * k; text("Storklift", W - P, y, col.mu, "right");
      return y + P * 0.75;
    };
    const cv = document.createElement("canvas");
    const ctx = cv.getContext("2d");
    // dopasuj skalę tak, by obraz zmieścił się w formacie 4:5 (1080×1350); przy bardzo długim tygodniu obraz się wydłuża
    let k = 1, h = pass(ctx, 1, false);
    // dzień: dopasuj do 4:5; tydzień: pełna wielkość, obraz rośnie w dół (jak długi zrzut ekranu)
    if (sc.kind === "day" && h > 1350) { k = Math.max(0.62, 1350 / h); h = pass(ctx, k, false); }
    cv.width = W; cv.height = Math.max(1350, Math.ceil(h));
    ctx.fillStyle = col.bg; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.textBaseline = "alphabetic";
    pass(ctx, k, true);
    return cv;
  }
  async function shareSave() {
    const sc = shareCtx; if (!sc) return;
    const cv = renderShare(sc);
    const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
    if (!blob) { toast("Nie udało się utworzyć obrazu."); return; }
    const base = sc.kind === "day" ? `${sc.b.name}-t${sc.wi + 1}-${sc.days[0].d.name}` : `${sc.b.name}-tydzien-${sc.wi + 1}`;
    await saveFile(`${slugify(base)}.png`, blob, "image/png", "Obraz");
  }


  // ---- wczytywanie planu z arkusza: eksport z aplikacji albo szablon (XLSX lub CSV), bez bibliotek
  async function unzip(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf), files = {};
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("to nie jest plik XLSX");
    const n = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      const lo = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      const raw = u8.subarray(lo, lo + csize);
      if (method === 0) files[name] = raw;
      else if (method === 8) {
        if (typeof DecompressionStream === "undefined") throw new Error("ta przeglądarka nie umie rozpakować pliku");
        const out = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
        files[name] = new Uint8Array(out);
      }
      p += 46 + nl + xl + cl;
    }
    return files;
  }
  // arkusze jako tablice wierszy; komórka = {v: tekst lub liczba, f: true gdy formuła}
  async function readXlsx(buf) {
    const files = await unzip(buf);
    const txt = (n) => (files[n] ? new TextDecoder().decode(files[n]) : null);
    const xml = (n) => { const t = txt(n); return t ? new DOMParser().parseFromString(t, "application/xml") : null; };
    const shared = [];
    const ss = xml("xl/sharedStrings.xml");
    if (ss) for (const si of ss.getElementsByTagName("si")) shared.push([...si.getElementsByTagName("t")].map((t) => t.textContent).join(""));
    const wb = xml("xl/workbook.xml"), rels = xml("xl/_rels/workbook.xml.rels");
    if (!wb) throw new Error("brak arkuszy w pliku");
    const relMap = {};
    if (rels) for (const r of rels.getElementsByTagName("Relationship")) relMap[r.getAttribute("Id")] = r.getAttribute("Target");
    const sheets = [];
    for (const sh of wb.getElementsByTagName("sheet")) {
      const rid = sh.getAttribute("r:id") || sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
      let target = relMap[rid] || "";
      target = target.replace(/^\/?xl\//, "").replace(/^\//, "");
      const doc = xml("xl/" + target); if (!doc) continue;
      const rows = [];
      for (const row of doc.getElementsByTagName("row")) {
        const ri = (+row.getAttribute("r") || rows.length + 1) - 1;
        const cells = [];
        for (const c of row.getElementsByTagName("c")) {
          const ref = c.getAttribute("r") || ""; const letters = ref.replace(/\d+/g, "");
          let ci = 0; for (const ch of letters) ci = ci * 26 + (ch.charCodeAt(0) - 64); ci -= 1;
          const t = c.getAttribute("t"), f = c.getElementsByTagName("f")[0], vEl = c.getElementsByTagName("v")[0];
          let v = vEl ? vEl.textContent : "";
          if (t === "s") v = shared[+v] ?? "";
          else if (t === "inlineStr") v = [...c.getElementsByTagName("t")].map((x) => x.textContent).join("");
          else if (t !== "str" && t !== "e" && v !== "" && !isNaN(+v)) v = +v;
          if (ci >= 0) cells[ci] = { v, f: !!f };
        }
        rows[ri] = cells;
      }
      sheets.push({ name: sh.getAttribute("name"), rows });
    }
    return sheets;
  }
  function readCsv(text) {
    const first = text.split(/\r?\n/)[0] || "";
    const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ";" : (first.includes("\t") ? "\t" : ",");
    const rows = []; let row = [], cur = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cur); cur = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return [{ name: "Plan", rows: rows.map((r) => r.map((v) => ({ v: v.trim() !== "" && !isNaN(+v.replace(",", ".")) ? +v.replace(",", ".") : v, f: false }))) }];
  }
  const cv = (row, i) => { const c = row && row[i]; return c && c.v != null ? c.v : ""; };
  const cstr = (row, i) => String(cv(row, i)).trim();
  const pnum = (x) => { if (typeof x === "number") return x; const n = parseFloat(String(x).replace(",", ".")); return isFinite(n) ? n : null; };
  // tekst intensywności -> {type, value, rpe, ref}
  function parseIntensity(text) {
    let t = String(text ?? "").trim(), rpe = null;
    const tail = t.match(/\s*·\s*RPE\s*([\d.,\-–]+)\s*$/i);
    if (tail) { rpe = tail[1].replace(",", ".").replace("–", "-"); t = t.slice(0, tail.index).trim(); }
    let m;
    if (!t) return { type: "kg", value: null, rpe };
    if ((m = t.match(/^@?\s*RPE\s*([\d.,]+)/i))) return { type: "rpe", value: pnum(m[1]), rpe: null };
    if ((m = t.match(/^[-−–]\s*([\d.,]+)\s*%/))) return { type: "pct_top", value: pnum(m[1]), rpe };
    if ((m = t.match(/^([\d.,]+)\s*%\s*e1RM\s*(?:\((.+)\))?/i))) return { type: "pct_e1rm", value: pnum(m[1]), rpe, ref: m[2] || null };
    if ((m = t.match(/^([\d.,]+)\s*%\s*(?:TM|1RM|max)?\s*(?:\((.+)\))?/i))) return { type: "pct_max", value: pnum(m[1]), rpe, ref: m[2] || null };
    if ((m = t.match(/^([\d.,]+)\s*kg/i))) return { type: "kg", value: pnum(m[1]), rpe };
    if (/masa cia|^bw$/i.test(t)) return { type: "kg", value: 0, rpe };
    if ((m = t.match(/^([\d.,]+)$/))) { const v = pnum(m[1]); return v <= 10 ? { type: "rpe", value: v, rpe: null } : { type: "kg", value: v, rpe }; }
    return { type: "kg", value: null, rpe, note: t };
  }
  // nazwa ćwiczenia -> id (istniejące, z biblioteki startowej albo nowe)
  function exerciseByName(name, created) {
    const n = String(name || "").trim(); if (!n) return null;
    const low = n.toLowerCase();
    const hit = Object.values(S.exercises).find((x) => x.name.toLowerCase() === low) || Object.values(created).find((x) => x.name.toLowerCase() === low);
    if (hit) return hit.id;
    const lib = Object.values(Starter.library()).find((x) => x.name.toLowerCase() === low);
    if (lib) { created[lib.id] = lib; return lib.id; }
    let id = slugify(n); while (S.exercises[id] || created[id]) id += "-2";
    created[id] = { id, name: n, family: familyGuess(n), comp: false, max: null, prog: { m: "none", step: 0 }, bw: false, used: true };
    return id;
  }
  const plural = (n, one, few, many) => (n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
  const titleCase = (t) => { const s0 = String(t || "").toLowerCase(); return s0.charAt(0).toUpperCase() + s0.slice(1); };
  // „pn 23.11” + rok z zakresu dat bloku
  function dayDate(txt, yearHint, monthHint) {
    const m = String(txt || "").match(/(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?/); if (!m) return null;
    let y = m[3] ? +m[3] : yearHint; if (!y) return null;
    if (!m[3] && monthHint && +m[2] < monthHint) y += 1;
    return `${y}-${String(+m[2]).padStart(2, "0")}-${String(+m[1]).padStart(2, "0")}`;
  }
  // format 1: eksport z aplikacji (zakładka TM + zakładki bloków)
  function parseAppExport(sheets) {
    const created = {}, bases = {}, blocks = [];
    let planName = null, logs = 0, entries = 0;
    const tm = sheets.find((x) => x.name === "TM");
    if (tm) for (const r of tm.rows) { if (!r) continue; const name = cstr(r, 0), v = pnum(cv(r, 1)); if (name && v > 0 && !/krok|ćwiczenie|training max/i.test(name)) { const id = exerciseByName(name, created); if (id) bases[id] = v; } }
    for (const sh of sheets) {
      if (sh.name === "TM") continue;
      const R = sh.rows; if (!R[3] || cstr(R[3], 0) !== "Ćwiczenie") continue;
      const title = cstr(R[0], 0); const dot = title.lastIndexOf(" · ");
      if (!planName && dot > 0) planName = title.slice(0, dot);
      const bName = dot > 0 ? title.slice(dot + 3) : sh.name;
      const range = cstr(R[1], 0).match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
      const y0 = range ? +range[3] : new Date().getFullYear(), m0 = range ? +range[2] : 1;
      const weekCols = []; (R[2] || []).forEach((c, i) => { if (c && /^TYDZIE/i.test(String(c.v))) weekCols.push(i); });
      const weeks = weekCols.map(() => ({ days: [] }));
      let dayIdx = -1;
      for (let ri = 4; ri < R.length; ri++) {
        const r = R[ri]; if (!r) continue;
        const isEntryRow = weekCols.some((c) => /×/.test(cstr(r, c)));
        if (!isEntryRow) {
          const name = cstr(r, 0); if (!name) continue;
          dayIdx++;
          weekCols.forEach((c, wi) => weeks[wi].days[dayIdx] = { id: E.uid(), name: titleCase(name), date: dayDate(cstr(r, c), y0, m0), entries: [] });
          continue;
        }
        if (dayIdx < 0) continue;
        const names = cstr(r, 0).split(" / ").map((x) => x.trim()).filter((x) => x && x !== "…");
        weekCols.forEach((c, wi) => {
          const planTxt = cstr(r, c); if (!/×/.test(planTxt)) return;
          const [sets, reps] = planTxt.split("×").map((x) => x.trim());
          let inten = cstr(r, c + 1), exN = names[0];
          for (const nm of names) if (inten.startsWith(nm + ": ")) { exN = nm; inten = inten.slice(nm.length + 2); }
          const it = parseIntensity(inten);
          const exId = exerciseByName(exN, created); if (!exId) return;
          const e = { id: E.uid(), exId, sets: sets === "?" ? null : sets, reps: reps === "?" ? null : reps, type: it.type, value: it.value, rpe: it.rpe, prog: { m: "none", step: 0 }, note: it.note || null, log: null };
          if (it.ref) { const rid = exerciseByName(it.ref, created); if (rid && rid !== exId) e.refEx = rid; }
          const kgC = r[c + 2], repsV = cv(r, c + 3), rpeV = pnum(cv(r, c + 4));
          const notes = cstr(r, c + 5).split(" · ").map((x) => x.trim()).filter(Boolean);
          let sets2 = null; const rest = [];
          for (const nt of notes) {
            if (nt === "poza e1RM") e.skip = true;
            else if (nt.startsWith("serie: ")) sets2 = nt.slice(7).split(",").map((x) => { const mm = x.trim().match(/^([\d.,?]+)×([\d?A-Za-z]+)(?:\s*@([\d.,]+))?/); return mm ? { kg: pnum(mm[1]), reps: pnum(mm[2]), rpe: mm[3] ? pnum(mm[3]) : null } : null; }).filter(Boolean);
            else rest.push(nt);
          }
          const done = kgC && !kgC.f && kgC.v !== "" && (repsV !== "" || rpeV != null || typeof kgC.v === "number");
          const d = weeks[wi].days[dayIdx];
          if (done) {
            // liczba, „BW” albo tekst w rodzaju „0>5>10” (zapisany jako kgText, ciężar = ostatnia liczba)
            let kg, kgText = null;
            if (typeof kgC.v === "number") kg = kgC.v;
            else if (/^BW$/i.test(String(kgC.v).trim())) kg = 0;
            else { const nums = String(kgC.v).match(/\d+(?:[.,]\d+)?/g) || []; kg = nums.length ? pnum(nums[nums.length - 1]) : null; kgText = String(kgC.v); }
            e.log = { kg, reps: pnum(repsV), rpe: rpeV, note: rest.length ? rest.join(" · ") : null, at: (d && d.date) || today() };
            if (kgText) e.log.kgText = kgText;
            if (sets2 && sets2.length > 1) e.log.sets = sets2;
            logs++;
          } else if (rest.length) e.note = [e.note, ...rest].filter(Boolean).join(" · ");
          if (d) { d.entries.push(e); entries++; }
        });
      }
      const ws = weeks.map((w) => ({ days: w.days.filter(Boolean) })).filter((w) => w.days.length);
      if (ws.length) blocks.push({ id: "b" + E.uid(), name: bName, start: ws[0].days[0].date || null, weeks: ws });
    }
    return { kind: "export", planName: planName || "Plan z arkusza", blocks, bases, created, logs, entries };
  }
  // format 2: szablon. Nowy (15.12.2026): zakładka na każdy dzień („Dzień 1”…, nazwa dnia w B1), kolumny Ćwiczenie, Serie,
  // Powtórzenia, Intensywność (RPE / kg / % TM / % e1RM / mniej o %), Wartość, Notatka. Stary: jedna zakładka z kolumnami Tydzień i Dzień.
  const TPL_KIND = { rpe: (v) => `RPE ${v}`, kg: (v) => `${v} kg`, "% tm": (v) => `${v}% TM`, "% e1rm": (v) => `${v}% e1RM`, "mniej o %": (v) => `-${v}%` };
  function parseTemplate(sheets, fileName) {
    const created = {}; const weeks = new Map(); let entries = 0;
    for (const sh of sheets) {
      const hi = sh.rows.findIndex((r) => r && r.some((c) => c && /^ćwiczenie$/i.test(String(c.v).trim())));
      if (hi < 0) continue;
      const head = sh.rows[hi].map((c) => String(c ? c.v : "").trim().toLowerCase());
      const col = (re) => head.findIndex((h) => re.test(h));
      const cW = col(/^tydzie/), cD = col(/^dzie/), cE = col(/^ćwiczenie/), cS = col(/^serie/), cR = col(/^powt/), cI = col(/^intensyw|^ciężar|^rpe|^rodzaj/), cV = col(/^warto/), cN = col(/^notatk|^uwag/);
      // nazwa dnia dla zakładki bez kolumny „Dzień”: komórka obok „Nazwa dnia” nad tabelą, inaczej nazwa zakładki
      let sheetDay = sh.name;
      for (let ri = 0; ri < hi; ri++) { const r = sh.rows[ri]; if (r && /^nazwa dnia/i.test(cstr(r, 0)) && cstr(r, 1)) sheetDay = cstr(r, 1); }
      for (let ri = hi + 1; ri < sh.rows.length; ri++) {
        const r = sh.rows[ri]; if (!r) continue;
        const exN = cstr(r, cE); if (!exN) continue;
        const wk = cW >= 0 ? (pnum(cv(r, cW)) || 1) : 1;
        const dn = cD >= 0 ? (cstr(r, cD) || "Dzień 1") : sheetDay;
        if (!weeks.has(wk)) weeks.set(wk, new Map());
        const days = weeks.get(wk); if (!days.has(dn)) days.set(dn, []);
        let iTxt = cI >= 0 ? cstr(r, cI) : "";
        const vTxt = cV >= 0 ? cstr(r, cV).replace(/\s*(kg|%)$/i, "") : "";
        const kind = TPL_KIND[iTxt.toLowerCase()];
        if (kind) iTxt = vTxt ? kind(vTxt) : "";
        else if (vTxt && iTxt) iTxt = `${iTxt} ${vTxt}`;
        else if (vTxt) iTxt = vTxt;
        const it = parseIntensity(iTxt);
        const exId = exerciseByName(exN, created);
        const e = { id: E.uid(), exId, sets: cS >= 0 ? (cstr(r, cS) || null) : null, reps: cR >= 0 ? (cstr(r, cR) || null) : null, type: it.type, value: it.value, rpe: it.rpe, prog: { m: "none", step: 0 }, note: [it.note, cN >= 0 ? cstr(r, cN) : ""].filter(Boolean).join(" · ") || null, log: null };
        if (it.ref) { const rid = exerciseByName(it.ref, created); if (rid && rid !== exId) e.refEx = rid; }
        days.get(dn).push(e); entries++;
      }
    }
    if (!entries) return null;
    const ws = [...weeks.keys()].sort((a, b) => a - b).map((k) => ({ days: [...weeks.get(k).entries()].map(([name, ents]) => ({ id: E.uid(), name, date: null, entries: ents })) }));
    return { kind: "template", planName: String(fileName || "Plan z arkusza").replace(/\.(xlsx|csv)$/i, "").replace(/^szablon-planu$/i, "Mój plan"), blocks: [{ id: "b" + E.uid(), name: "Blok 1", start: null, weeks: ws }], bases: {}, created, logs: 0, entries };
  }
  let sheetImport = null;
  async function sheetFile(file) {
    let sheets;
    try {
      if (/\.csv$/i.test(file.name)) sheets = readCsv(await file.text());
      else sheets = await readXlsx(await file.arrayBuffer());
    } catch (err) { toast("Nie udało się odczytać pliku: " + (err && err.message ? err.message : "nieznany błąd") + "."); return; }
    let res = null;
    if (sheets.some((x) => x.name === "TM") || sheets.some((x) => x.rows[3] && cstr(x.rows[3], 0) === "Ćwiczenie")) res = parseAppExport(sheets);
    if (!res || !res.entries) res = parseTemplate(sheets, file.name);
    if (!res || !res.entries) {
      openSheet(`<div><h3>Nie rozpoznałem tego arkusza</h3></div>
        <p style="margin:0">Aplikacja czyta dwa rodzaje arkuszy: wyeksportowany z aplikacji i szablon planu. Każdy trener układa arkusz inaczej, więc innego formatu na razie nie odczytam.</p>
        <p class="small muted" style="margin:0">Pobierz szablon (zakładka na każdy dzień, listy z ćwiczeniami z biblioteki), przepisz do niego plan i wczytaj go tutaj.</p>
        <div class="btn-row"><button class="btn primary" data-act="sheetTemplate">Pobierz szablon</button></div>`);
      return;
    }
    sheetImport = res;
    const nWeeks = res.blocks.reduce((a, b) => a + b.weeks.length, 0);
    const newEx = Object.values(res.created).filter((x) => !Starter.library()[x.id]);
    const needDate = res.blocks.some((b) => b.weeks.some((w) => w.days.some((d) => !d.date)));
    openSheet(`<div><h3>Wczytać plan z arkusza?</h3><div class="sub">${res.kind === "export" ? "Arkusz wyeksportowany z aplikacji" : "Szablon planu"}</div></div>
      <label class="field"><span>Nazwa treningu</span><input class="input" id="si-name" value="${esc(res.planName)}"></label>
      <ul style="margin:0;padding-left:1.1rem">
        <li>${res.blocks.length} ${plural(res.blocks.length, "blok", "bloki", "bloków")}, ${nWeeks} ${plural(nWeeks, "tydzień", "tygodnie", "tygodni")}, ${res.entries} pozycji w planie</li>
        ${res.logs ? `<li>${res.logs} zapisanych wyników</li>` : ""}
        ${Object.keys(res.bases).length ? `<li>Training max dla ${Object.keys(res.bases).length} ćwiczeń</li>` : ""}
        ${newEx.length ? `<li>Nowe ćwiczenia (${newEx.length}): ${newEx.slice(0, 8).map((x) => esc(x.name)).join(", ")}${newEx.length > 8 ? "…" : ""}</li>` : ""}
      </ul>
      ${needDate ? `<label class="field"><span>Pierwszy trening</span><input class="input" id="si-date" type="date" value="${nextMonday(today())}"></label>` : ""}
      ${res.kind === "export" ? `<p class="small muted" style="margin:0">Metody progresji nie są zapisywane w arkuszu, więc kolejne tygodnie dodasz ręcznie albo ustawisz progresję w edycji ćwiczeń.</p>` : ""}
      <p class="small muted" style="margin:0">Plan wczyta się jako nowy trening. Obecne dane zostają bez zmian.</p>
      <div class="btn-row"><button class="btn primary" data-act="sheetConfirm">Wczytaj jako nowy trening</button></div>`);
  }
  function sheetConfirm() {
    const res = sheetImport; if (!res) return;
    for (const [id, x] of Object.entries(res.created)) if (!S.exercises[id]) S.exercises[id] = { ...x, used: true };
    const planId = "p" + E.uid();
    const name = ($("#si-name") && $("#si-name").value.trim()) || res.planName;
    S.plans.push({ id: planId, name, created: today(), ...(Object.keys(res.bases).length ? { bases: res.bases } : {}) });
    const start = ($("#si-date") && $("#si-date").value) || nextMonday(today());
    let wOff = 0;
    for (const b of res.blocks) {
      b.planId = planId;
      b.weeks.forEach((w, wi) => {
        const offs = DAY_OFFSETS[w.days.length] || DAY_OFFSETS[Math.min(7, w.days.length)] || [0];
        w.days.forEach((d, di) => { if (!d.date) d.date = E.addDays(start, (wOff + wi) * 7 + (offs[di] ?? di)); });
      });
      wOff += b.weeks.length;
      if (!b.start) b.start = b.weeks[0] && b.weeks[0].days[0] ? b.weeks[0].days[0].date : start;
      S.blocks.push(b); Store.touchBlock(b.id);
    }
    for (const b of res.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) if (S.exercises[e.exId]) S.exercises[e.exId].used = true;
    S._order = S.blocks.map((x) => x.id);
    ui.planId = planId; ui.blockId = res.blocks[0] ? res.blocks[0].id : null; ui.wi = 0; ui.tab = "train";
    Store.touchMeta(); sheetImport = null;
    closeSheet(); window.scrollTo(0, 0);
    toast(`Wczytano plan „${name}”.`);
  }
  // szablon planu do pobrania (prośba Pawła 15.12.2026): zakładka na każdy z 7 dni, 15 wierszy na ćwiczenia (można pisać dalej),
  // listy rozwijane: ćwiczenia z biblioteki (w Google Sheets i nowym Excelu z podpowiedziami przy pisaniu), serie, powtórzenia, rodzaj intensywności
  async function downloadTemplate() {
    const SB = xlStyleBook(), st = SB.style;
    const ROWS = 15, DV_ROWS = 200, H = ["Ćwiczenie", "Serie", "Powtórzenia", "Intensywność", "Wartość", "Notatka"];
    const names = [...new Set([...Object.values(Starter.library()).map((x) => x.name), ...Object.values(S.exercises).map((x) => x.name)])].filter(Boolean).sort((a, b) => a.localeCompare(b));
    const SETS = ["1", "2", "3", "4", "5", "6", "8", "10"], REPS = ["1", "2", "3", "4", "5", "6", "8", "10", "12", "15", "20", "3-5", "6-8", "8-10", "8-12", "10-15", "12-15", "MAX"];
    const KINDS = ["RPE", "kg", "% TM", "% e1RM", "mniej o %"];
    const lists = [{ cells: [{ v: "Ćwiczenia z biblioteki", s: st({ font: "b" }) }, { v: "Serie", s: st({ font: "b" }) }, { v: "Powtórzenia", s: st({ font: "b" }) }, { v: "Intensywność", s: st({ font: "b" }) }] }];
    for (let i = 0; i < Math.max(names.length, REPS.length); i++) lists.push({ cells: [names[i] != null ? { v: names[i] } : null, SETS[i] != null ? { v: SETS[i] } : null, REPS[i] != null ? { v: REPS[i] } : null, KINDS[i] != null ? { v: KINDS[i] } : null] });
    const hd = st({ font: "white", fill: "121316", h: "center" }), hdL = st({ font: "white", fill: "121316" });
    const daySheet = (n) => {
      const rows = [
        { h: 24, cells: [{ v: "Nazwa dnia:", s: st({ font: "b" }) }, { v: `Dzień ${n}`, s: st({ font: "b", fill: "FDECEE", border: "B" }) }, { v: "", s: st({ fill: "FDECEE", border: "B" }) }, { v: "", s: st({ fill: "FDECEE", border: "B" }) }] },
        { h: 20, cells: [{ v: n === 1 ? "Wpisz albo wybierz z listy. Zostaw dzień pusty, jeśli go nie ma — aplikacja go pominie. Potrzebujesz więcej wierszy? Pisz dalej pod tabelą." : "Pusty dzień zostanie pominięty.", s: st({ font: "sub" }) }] },
        { h: 22, cells: H.map((v, i) => ({ v, s: i === 0 || i === 5 ? hdL : hd })) },
      ];
      for (let i = 0; i < ROWS; i++) {
        const f = i % 2 ? "F3F3F3" : "FFFFFF";
        rows.push({ h: 20, cells: H.map((_, ci) => ({ v: "", s: st({ fill: f, border: "RB", h: ci >= 1 && ci <= 4 ? "center" : undefined }) })) });
      }
      const last = 3 + DV_ROWS;
      return { name: `Dzień ${n}`, xml: xlSheet(rows, { widths: [36, 8, 13, 15, 10, 30], freezeRow: 3, open: true, active: n === 1, merges: ["B1:D1"], dv: [
        { ref: `A4:A${last}`, list: `Listy!$A$2:$A$${names.length + 1}`, title: "Ćwiczenie", prompt: "Zacznij pisać albo wybierz z listy (nazwy jak w aplikacji). Nowa nazwa też zadziała." },
        { ref: `B4:B${last}`, list: `Listy!$B$2:$B$${SETS.length + 1}`, title: "Serie", prompt: "Liczba serii. Możesz wpisać też inną." },
        { ref: `C4:C${last}`, list: `Listy!$C$2:$C$${REPS.length + 1}`, title: "Powtórzenia", prompt: "Liczba albo zakres, np. 8-10, albo MAX." },
        { ref: `D4:D${last}`, list: `Listy!$D$2:$D$${KINDS.length + 1}`, title: "Intensywność", prompt: "RPE, kg, % TM, % e1RM albo „mniej o %” (lżej od serii wyżej). Puste = ciężar dobierasz sam." },
      ] }) };
    };
    const info = [
      "Szablon planu Storklift",
      "1. Każda zakładka na dole to jeden dzień treningowy (Dzień 1 … Dzień 7). W komórce obok „Nazwa dnia” możesz wpisać np. „Przysiad i wyciskanie”.",
      "2. Jeden wiersz = jedno ćwiczenie (albo grupa serii). Ćwiczenie wybierasz z listy albo zaczynasz pisać — arkusz podpowiada nazwy z biblioteki aplikacji.",
      "3. Serie i Powtórzenia: wybierz z listy albo wpisz własne (np. 8-10, MAX).",
      "4. Intensywność + Wartość: RPE 8 · kg 80 · % TM 75 (procent Training maxa) · % e1RM 70 · mniej o % 10 (lżej od serii wyżej). Puste = ciężar dobierasz sam.",
      "5. Puste dni i puste wiersze aplikacja pominie. Więcej niż 15 ćwiczeń? Pisz dalej pod tabelą — listy działają do 200. wiersza.",
      "6. To jeden tydzień planu. Kolejne tygodnie zbudujesz w aplikacji przyciskiem „+ tydzień” (z progresją).",
      "Gotowy plik wczytasz w aplikacji: Trening → Moje treningi i gotowe plany → „+ Z arkusza”. Z Google Sheets: Plik → Pobierz → Microsoft Excel (.xlsx).",
    ].map((v, i) => ({ h: i ? 22 : 28, cells: [{ v, s: st({ font: i ? "n" : "title" }) }] }));
    const sheets = [{ name: "Instrukcja", xml: xlSheet(info, { widths: [130] }) }, ...[1, 2, 3, 4, 5, 6, 7].map(daySheet), { name: "Listy", hidden: true, xml: xlSheet(lists, { widths: [40, 8, 13, 14], open: true }) }];
    const wbx = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="1"/></bookViews><sheets>${sheets.map((x, i) => `<sheet name="${xesc(x.name)}" sheetId="${i + 1}"${x.hidden ? ' state="hidden"' : ""} r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`;
    const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((x, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((x, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
    const data = zipStore([{ name: "[Content_Types].xml", data: ct }, { name: "_rels/.rels", data: rels }, { name: "xl/workbook.xml", data: wbx }, { name: "xl/_rels/workbook.xml.rels", data: wbRels }, { name: "xl/styles.xml", data: SB.xml() }, ...sheets.map((x, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: x.xml }))]);
    await saveFile("szablon-planu.xlsx", data, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Szablon");
  }
  function sheetSheetIntro() {
    openSheet(`<div><h3>Plan z arkusza</h3><div class="sub">Excel, Google Sheets albo LibreOffice (plik .xlsx lub .csv)</div></div>
      <p style="margin:0">Aplikacja odczyta dwa rodzaje arkuszy:</p>
      <ul style="margin:0;padding-left:1.1rem"><li><b>Szablon planu</b> — zakładka na każdy dzień tygodnia, ćwiczenia, serie, powtórzenia i intensywność wybierasz z list. Pobierz go, przepisz swój plan (np. od trenera) i wczytaj.</li><li><b>Arkusz wyeksportowany z tej aplikacji</b> — razem z wynikami i Training maxem.</li></ul>
      <p class="small muted" style="margin:0">Dowolnego innego arkusza na razie nie odczytam, bo każdy trener układa go inaczej.</p>
      <div class="btn-row"><button class="btn primary" data-act="sheetPick">Wybierz plik</button><button class="btn" data-act="sheetTemplate">Pobierz szablon</button></div>`);
  }

  // ---- eksport dla trenera (Markdown: czytelny dla człowieka i dla czatu z AI)
  function trainerText(pid, future) {
    const p = S.plans.find((x) => x.id === pid); if (!p) return "";
    const fd = (iso) => iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "";
    const cell = (t) => String(t ?? "").replace(/\|/g, "/").replace(/\n/g, " ");
    const rx = (e) => intensityText(e) || "ciężar dobierany";
    const o = [];
    o.push(`# ${p.name} — plan i wyniki`, ``, `Eksport z aplikacji Storklift, ${fd(today())}.`, ``);
    o.push(`## Jak czytać`,
      `- **Plan**: serie × powtórzenia i intensywność: \`@ RPE x\` (cel RPE ostatniej serii), \`% TM\` (procent Training maxa; w nawiasie ćwiczenie, od którego liczony), \`% e1RM\`, \`−x% z top seta\` (seria zejściowa lżejsza o x% od top seta).`,
      `- **Sugestia**: ciężar wyliczony przez aplikację (z e1RM dla RPE, z TM dla %), zaokrąglony w dół do ${F(S.settings.step || 2.5, 2)} kg.`,
      `- **Wykonanie**: ciężar × powtórzenia @ RPE ostatniej serii. „poza e1RM” = wynik celowo pominięty w liczeniu e1RM (słaby dzień).`,
      `- e1RM z tabeli RPE (Tuchscherer): średnia z ${S.settings.sessions || 2} ostatnich wiarygodnych sesji (RPE ≥ ${F(S.settings.minRpe || 6)}, do ${S.settings.maxReps || 10} powt.). Rekord = najcięższy single.`, ``);
    const comps = Object.values(S.exercises).filter((x) => x.comp && !x.bw).sort((a, b) => a.name.localeCompare(b.name));
    if (comps.length) {
      o.push(`## Boje startowe — stan na dziś`, ``, `| Bój | Bieżący e1RM | Najlepszy e1RM sesji | Training max | Rekord |`, `|---|---|---|---|---|`);
      for (const x of comps) {
        const a = E.analyze(S, x.id), cur = E.currentE1rm(S, x.id), tm = E.baseTm(S, pid, x.id), pr = bestSingle(x.id);
        o.push(`| ${cell(x.name)} | ${cur ? F(cur.value) + " kg" : "—"} | ${a.best ? `${F(a.best.value)} kg (${fd(a.best.date)})` : "—"} | ${tm ? F(tm, 2) + " kg" : "—"} | ${pr ? `${F(pr.kg, 2)} kg (${fd(pr.at)})` : "—"} |`);
      }
      o.push(``);
    }
    const blocks = planBlocks(pid).slice().sort((a, b) => (blockFirstDate(a) || "").localeCompare(blockFirstDate(b) || ""));
    // wszystkie tygodnie po kolei; bez "przyszłych" pokazujemy do ostatniego z wynikami + jeden następny
    let idx = 0, last = -1;
    const flat = blocks.map((b) => b.weeks.map((w, wi) => { const i = idx++; if (w.days.some((d) => d.entries.some((e) => e.log))) last = i; return { w, wi, i }; }));
    blocks.forEach((b, bi) => {
      const weeks = flat[bi].filter((x) => future || x.i <= last + 1);
      if (!weeks.length) return;
      o.push(`## ${b.name}`, ``);
      for (const { w, wi } of weeks) {
        const any = w.days.some((d) => d.entries.some((e) => e.log));
        o.push(`### ${b.name} · Tydzień ${wi + 1}${any ? "" : " (jeszcze nie zrobiony)"}`, ``);
        w.days.forEach((d, di) => {
          o.push(`**${d.name}** · ${fd(d.date)} (data z planu)${dayMs(d) ? ` · czas treningu ${fmtMin(dayMs(d))}` : ""}${d.omit ? ` · DZIEŃ POMINIĘTY${d.omit.note ? " (" + d.omit.note + ")" : ""}` : ""}`, ``, `| Ćwiczenie | Plan | Sugestia | Wykonanie | Notatka |`, `|---|---|---|---|---|`);
          for (const e of d.entries) {
            let sg = null;
            if (!(e.log && e.sug == null)) { try { const x = E.suggest(S, { b, wi, d, di, e }); sg = x && x.kg > 0 ? F(x.kg, 2) + " kg" : null; } catch { sg = null; } }
            const L = e.log;
            const done = L ? `${L.kgText || (L.kg != null && L.kg > 0 ? F(L.kg, 2) + " kg" : "BW")} × ${L.reps != null ? L.reps : (e.reps || "?")}${L.rpe != null ? " @ " + F(L.rpe) : " (bez RPE)"}${e.skip ? " · poza e1RM" : ""}` : e.omit ? `pominięte${e.omit.note ? " (" + e.omit.note + ")" : ""}` : "—";
            const note = [e.note ? "plan: " + e.note : "", setsText(L) ? "serie: " + setsText(L) : "", L && L.note ? L.note : ""].filter(Boolean).join(" / ");
            o.push(`| ${cell(exName(e.exId))} | ${cell(`${e.sets || "?"} × ${e.reps || "?"} ${rx(e)}`)} | ${sg || "—"} | ${cell(done)} | ${cell(note)} |`);
          }
          o.push(``);
        });
      }
    });
    return o.join("\n");
  }

  // ---- eksport XLSX (własny zapis pliku: zip bez kompresji + XML arkusza)
  const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zipStore(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let off = 0;
    const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    for (const f of files) {
      const name = enc.encode(f.name), data = typeof f.data === "string" ? enc.encode(f.data) : f.data, crc = crc32(data);
      const head = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0)];
      parts.push(new Uint8Array(head), name, data);
      central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), name);
      off += head.length + name.length + data.length;
    }
    const cSize = central.reduce((a, x) => a + x.length, 0);
    const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cSize), ...u32(off), ...u16(0)]);
    const all = [...parts, ...central, end], out = new Uint8Array(all.reduce((a, x) => a + x.length, 0));
    let p = 0; for (const x of all) { out.set(x, p); p += x.length; }
    return out;
  }
  const xesc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  const colL = (n) => { let s = ""; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  // kolory jak w arkuszu trenera: mocny pasek dnia + jasne tło kolumny sugestii
  const XL_DAY = ["A4C2F4", "B6D7A8", "EA9999", "FFE599", "B4A7D6", "F9CB9C", "A2C4C9"]; // paski dni jak w arkuszu trenera
  const XL_ROW = ["D9D9D9", "F3F3F3"]; // naprzemienne szarości wierszy ćwiczeń
  // style budowane w locie: spec -> numer stylu (fonty, wypełnienia i ramki bez duplikatów)
  function xlStyleBook() {
    const FONT = { n: '<font><sz val="11"/><name val="Arial"/></font>', b: '<font><b/><sz val="11"/><name val="Arial"/></font>', title: '<font><b/><sz val="16"/><name val="Arial"/></font>', sub: '<font><sz val="10"/><color rgb="FF6B7280"/><name val="Arial"/></font>', white: '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>', i: '<font><i/><sz val="10"/><color rgb="FF555555"/><name val="Arial"/></font>', small: '<font><sz val="10"/><name val="Arial"/></font>' };
    const fonts = [], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'], xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>'];
    const fontIdx = {}, fillIdx = {}, borderIdx = {}, xfIdx = {};
    const getFont = (k) => { if (!(k in fontIdx)) { fontIdx[k] = fonts.length; fonts.push(FONT[k]); } return fontIdx[k]; };
    getFont("n");
    const getFill = (hex) => { if (!hex) return 0; if (!(hex in fillIdx)) { fillIdx[hex] = fills.length; fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="FF${hex}"/></patternFill></fill>`); } return fillIdx[hex]; };
    const getBorder = (k) => {
      if (!k) return 0;
      if (!(k in borderIdx)) {
        const left = k.includes("L") ? '<left style="thick"><color rgb="FF262626"/></left>' : "<left/>";
        const right = k.includes("R") ? '<right style="thin"><color rgb="FFA6A6A6"/></right>' : "<right/>";
        const bottom = k.includes("B") ? '<bottom style="thin"><color rgb="FFBFBFBF"/></bottom>' : "<bottom/>";
        borderIdx[k] = borders.length; borders.push(`<border>${left}${right}<top/>${bottom}<diagonal/></border>`);
      }
      return borderIdx[k];
    };
    const style = (sp = {}) => {
      const key = JSON.stringify(sp);
      if (!(key in xfIdx)) {
        const al = [sp.h ? `horizontal="${sp.h}"` : "", 'vertical="center"', sp.wrap ? 'wrapText="1"' : ""].filter(Boolean).join(" ");
        xfIdx[key] = xfs.length;
        xfs.push(`<xf numFmtId="0" fontId="${getFont(sp.font || "n")}" fillId="${getFill(sp.fill)}" borderId="${getBorder(sp.border)}" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${al}/></xf>`);
      }
      return xfIdx[key];
    };
    const xml = () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="${borders.length}">${borders.join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="1"><dxf><font><b val="0"/><i/><color rgb="FF9A9A9A"/></font></dxf></dxfs></styleSheet>`;
    return { style, xml };
  }
  // arkusz z listy wierszy: wiersz = {h, cells: [{v, s, f}]}; poza tabelą wszystko ukryte
  function xlSheet(rows, opts) {
    const cell = (c, ri, ci) => {
      if (!c) return "";
      const r = `${colL(ci)}${ri + 1}`, st = c.s ? ` s="${c.s}"` : "";
      if (c.f) return typeof c.v === "string" && c.v !== "" ? `<c r="${r}"${st} t="str"><f>${xesc(c.f)}</f><v>${xesc(c.v)}</v></c>` : `<c r="${r}"${st}><f>${xesc(c.f)}</f>${typeof c.v === "number" ? `<v>${c.v}</v>` : ""}</c>`;
      if (typeof c.v === "number") return `<c r="${r}"${st}><v>${c.v}</v></c>`;
      if (c.v == null || c.v === "") return c.s ? `<c r="${r}"${st}/>` : "";
      return `<c r="${r}"${st} t="inlineStr"><is><t xml:space="preserve">${xesc(c.v)}</t></is></c>`;
    };
    const body = rows.map((row, ri) => `<row r="${ri + 1}" ht="${row.h || 17}" customHeight="1">${row.cells.map((c, ci) => cell(c, ri, ci)).join("")}</row>`).join("");
    const n = opts.widths.length;
    const cols = `<cols>${opts.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}${opts.open ? "" : `<col min="${n + 1}" max="16384" width="9" hidden="1"/>`}</cols>`;
    const fr = opts.freezeRow || 0, fc = opts.freezeCol || 0;
    const tl = `${colL(fc)}${fr + 1}`;
    const pane = fr || fc ? `<pane${fc ? ` xSplit="${fc}"` : ""}${fr ? ` ySplit="${fr}"` : ""} topLeftCell="${tl}" activePane="${fr && fc ? "bottomRight" : fr ? "bottomLeft" : "topRight"}" state="frozen"/>` : "";
    const views = `<sheetViews><sheetView showGridLines="0" workbookViewId="0"${opts.active ? ' tabSelected="1"' : ""}>${pane}</sheetView></sheetViews>`;
    const merges = opts.merges && opts.merges.length ? `<mergeCells count="${opts.merges.length}">${opts.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : "";
    const cf = opts.cf && opts.cf.length ? opts.cf.map((ref, i) => `<conditionalFormatting sqref="${ref}"><cfRule type="expression" dxfId="0" priority="${i + 1}"><formula>_xlfn.ISFORMULA(${ref.split(":")[0]})</formula></cfRule></conditionalFormatting>`).join("") : "";
    // listy rozwijane (szablon planu): {ref, list: "A,B" albo zakres "Listy!$A$2:$A$9", prompt}; bez błędu przy własnym wpisie
    const dv = opts.dv && opts.dv.length ? `<dataValidations count="${opts.dv.length}">${opts.dv.map((d) => `<dataValidation type="list" allowBlank="1" showInputMessage="${d.prompt ? 1 : 0}" showErrorMessage="0"${d.prompt ? ` promptTitle="${xesc(d.title || "")}" prompt="${xesc(d.prompt)}"` : ""} sqref="${d.ref}"><formula1>${xesc(d.list.includes("!") ? d.list : `"${d.list}"`)}</formula1></dataValidation>`).join("")}</dataValidations>` : "";
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${views}<sheetFormatPr defaultRowHeight="17"${opts.open ? "" : ' zeroHeight="1"'}/>${cols}<sheetData>${body}</sheetData>${merges}${cf}${dv}</worksheet>`;
  }
  function buildXlsx(pid, withF) {
    const p = S.plans.find((x) => x.id === pid);
    const step = S.settings.step || 2.5;
    const fd = (iso) => iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "";
    const blocks = planBlocks(pid).slice().sort((a, b) => (blockFirstDate(a) || "").localeCompare(blockFirstDate(b) || ""));
    const SB = xlStyleBook(), st = SB.style;
    const num = (v) => (/^\d+(\.\d+)?$/.test(String(v ?? "")) ? Number(v) : (v ?? ""));
    // --- zakładka TM
    const tmIds = baseExercises(pid), tmRow = {};
    const tm = [];
    tm.push({ h: 26, cells: [{ v: `${p.name} · Training max (TM)`, s: st({ font: "title" }) }] });
    tm.push({ h: 30, cells: [{ v: withF ? "Zmień TM w kolumnie B, a ciężary liczone z % TM i z top seta w zakładkach bloków przeliczą się same (zaokrąglenie w dół do kroku)." : "Wartości z aplikacji z dnia eksportu.", s: st({ font: "sub", wrap: true }) }] });
    tm.push({ h: 8, cells: [] });
    tm.push({ cells: [{ v: "Krok obciążenia (kg)", s: st({ font: "b", fill: XL_ROW[1], border: "B" }) }, { v: step, s: st({ font: "b", fill: XL_ROW[1], border: "B", h: "center" }) }, { v: "", s: st({ fill: XL_ROW[1], border: "B" }) }, { v: "", s: st({ fill: XL_ROW[1], border: "B" }) }] });
    tm.push({ h: 8, cells: [] });
    tm.push({ h: 20, cells: ["Ćwiczenie", "TM (kg)", "Bieżący e1RM", "Rekord (single)"].map((v, i) => ({ v, s: st({ font: "white", fill: "434343", h: i ? "center" : undefined }) })) });
    tmIds.forEach((id, i) => {
      const cur = S.exercises[id].bw ? null : E.currentE1rm(S, id), pr = bestSingle(id), t = E.baseTm(S, pid, id), fill = XL_ROW[i % 2];
      tm.push({ cells: [{ v: exName(id), s: st({ fill, border: "B" }) }, { v: t != null ? t : "", s: st({ font: "b", fill, border: "B", h: "center" }) }, { v: cur ? Math.round(cur.value * 10) / 10 : "", s: st({ fill, border: "B", h: "center" }) }, { v: pr ? pr.kg : "", s: st({ fill, border: "B", h: "center" }) }] });
      tmRow[id] = tm.length;
    });
    const STEP = "TM!$B$4";
    const sheets = [{ name: "TM", xml: xlSheet(tm, { widths: [38, 12, 14, 16], merges: ["A1:D1", "A2:D2"] }) }];
    // --- zakładki bloków: tygodnie od lewej do prawej, ćwiczenia w wierszach
    // "Ciężar kg": sugestia jako formuła (wyblakła kursywa); wpisany wynik ją zastępuje i robi się pogrubiony
    const WC = ["Plan", "Intensywność", "Ciężar kg", "Powt.", "RPE", "Notatka"];
    const WMIN = [6, 10, 10, 6, 5, 10], WMAX = [11, 30, 14, 9, 6, 34];
    const used = new Set(["TM"]);
    const tlen = (v) => (v == null ? 0 : String(v).length);
    blocks.forEach((b, bIdx) => {
      let name = (b.name || "Blok").replace(/[\[\]:*?\/\\]/g, " ").slice(0, 31).trim() || "Blok";
      while (used.has(name)) name = (name.slice(0, 28) + " " + (used.size + 1)).slice(0, 31);
      used.add(name);
      const nW = b.weeks.length, NC = WC.length, nCols = 1 + nW * NC;
      const c0 = (wi) => 1 + wi * NC; // pierwsza kolumna tygodnia (0-based)
      const rows = [], merges = [], cfCols = new Set();
      const widths = [12, ...Array(nW).fill(0).flatMap(() => WC.map((h) => h.length + 2))];
      const fit = (ci, v, bold) => { widths[ci] = Math.max(widths[ci], Math.ceil(tlen(v) * (bold ? 1.12 : 1.02)) + 2); };
      const full = (cells) => { while (cells.length < nCols) cells.push(null); return cells; };
      const dts = b.weeks.flatMap((w) => w.days.map((d) => d.date)).filter(Boolean).sort();
      rows.push({ h: 26, cells: [{ v: `${p.name} · ${b.name}`, s: st({ font: "title" }) }] });
      rows.push({ cells: [{ v: dts.length ? `${fd(dts[0])} – ${fd(dts[dts.length - 1])}` : "", s: st({ font: "sub" }) }] });
      const wh = full([{ v: "", s: st({ fill: "262626" }) }]), ch = full([{ v: "Ćwiczenie", s: st({ font: "b", fill: "BFBFBF", border: "R" }) }]);
      b.weeks.forEach((w, wi) => {
        const wd = w.days.map((d) => d.date).filter(Boolean).sort();
        for (let k = 0; k < NC; k++) {
          wh[c0(wi) + k] = { v: k ? "" : `TYDZIEŃ ${wi + 1}${wd.length ? "   " + fmtDate(wd[0], false) + " – " + fmtDate(wd[wd.length - 1], false) : ""}`, s: st({ font: "white", fill: "262626", h: "center", border: k ? undefined : "L" }) };
          ch[c0(wi) + k] = { v: WC[k], s: st({ font: "b", fill: "BFBFBF", h: k === 1 ? "right" : k === NC - 1 ? undefined : "center", border: k ? "R" : "LR" }) };
        }
        merges.push(`${colL(c0(wi))}3:${colL(c0(wi) + NC - 1)}3`);
      });
      rows.push({ h: 22, cells: wh }); rows.push({ h: 20, cells: ch });
      const nDays = Math.max(0, ...b.weeks.map((w) => w.days.length));
      for (let di = 0; di < nDays; di++) {
        const dayFill = XL_DAY[di % XL_DAY.length];
        const dn = (b.weeks.find((w) => w.days[di]) || { days: [] }).days[di];
        const band = full([{ v: (dn ? dn.name : `Dzień ${di + 1}`).toUpperCase(), s: st({ font: "b", fill: dayFill, border: "R" }) }]);
        b.weeks.forEach((w, wi) => { const d = w.days[di]; for (let k = 0; k < NC; k++) band[c0(wi) + k] = { v: !k && d && d.date ? fmtDate(d.date) : "", s: st({ font: "b", fill: dayFill, border: k ? undefined : "L" }) }; });
        rows.push({ h: 20, cells: band });
        const nSlots = Math.max(0, ...b.weeks.map((w) => (w.days[di] ? w.days[di].entries.length : 0)));
        const rowOf = b.weeks.map(() => ({}));
        for (let si = 0; si < nSlots; si++) {
          const r = rows.length + 1, fill = XL_ROW[si % 2];
          const names = [];
          b.weeks.forEach((w) => { const e = w.days[di] && w.days[di].entries[si]; if (e && !names.includes(exName(e.exId))) names.push(exName(e.exId)); });
          const exLabel = names.slice(0, 2).join(" / ") + (names.length > 2 ? " / …" : "");
          fit(0, exLabel, true);
          const cells = full([{ v: exLabel, s: st({ font: "b", fill, border: "RB" }) }]);
          b.weeks.forEach((w, wi) => {
            const d = w.days[di], e = d && d.entries[si], col = c0(wi);
            const S0 = (k, sp) => st({ fill, border: k ? "RB" : "LRB", ...sp });
            if (!e) { for (let k = 0; k < NC; k++) cells[col + k] = { v: "", s: S0(k) }; return; }
            rowOf[wi][e.id] = r;
            const L = e.log;
            const KG = colL(col + 2);
            const kgS = S0(2, { font: "b", h: "center" });
            let kgCell;
            if (L) kgCell = { v: L.kgText ? L.kgText : L.kg != null && L.kg > 0 ? Number(L.kg) : "BW", s: kgS };
            else {
              // sugestia: widełki tam, gdzie aplikacja je liczy (RPE), inaczej jeden ciężar
              let x = null; try { x = E.suggest(S, { b, wi, d, di, e }); } catch { x = null; }
              const kg = x && x.kg > 0 ? x.kg : null;
              const range = x && x.lo != null && x.hi != null && x.lo !== x.hi && x.lo > 0 ? `${F(x.lo, 2)}–${F(x.hi, 2)}` : null;
              let f = null, v = null;
              const val = Number(e.value);
              if (withF && e.kgMode !== "manual" && e.type === "pct_max" && val > 0 && tmRow[e.refEx || e.exId]) { f = `QUOTIENT(TM!$B$${tmRow[e.refEx || e.exId]}*${val / 100},${STEP})*${STEP}`; v = kg; }
              else if (withF && e.kgMode !== "manual" && e.type === "pct_top" && val > 0) {
                const i = d.entries.indexOf(e); let top = null;
                for (let k = i - 1; k >= 0; k--) if (d.entries[k].exId === e.exId && d.entries[k].type !== "pct_top") { top = d.entries[k]; break; }
                const t = top && rowOf[wi][top.id];
                if (t) { f = `IF(ISNUMBER(${KG}${t}),QUOTIENT(${KG}${t}*${(100 - val) / 100},${STEP})*${STEP},${kg != null ? kg : '""'})`; v = kg; }
              }
              if (!f && range) { f = `"${range}"`; v = range; }
              else if (!f && kg != null) { f = String(kg); v = kg; }
              kgCell = f ? { f, v: v != null ? v : undefined, s: kgS } : { v: "", s: kgS };
              if (f) cfCols.add(col + 2);
              fit(col + 2, v != null ? (typeof v === "number" ? F(v, 2) : v) : "", false);
            }
            if (L) fit(col + 2, typeof kgCell.v === "number" ? F(kgCell.v, 2) : kgCell.v, true);
            const nm = names.length > 1 ? `${exName(e.exId)}: ` : "";
            const note = [e.note, setsText(L) ? "serie: " + setsText(L) : "", L && L.note ? L.note.replace(/\s+/g, " ") : "", e.skip ? "poza e1RM" : ""].filter(Boolean).join(" · ");
            const plan = `${e.sets || "?"} × ${e.reps || "?"}`, inten = nm + intensityText(e);
            const reps = L ? (L.reps != null ? Number(L.reps) : num(e.reps)) : "", rpe = L && L.rpe != null ? Number(L.rpe) : "";
            cells[col] = { v: plan, s: S0(0, { h: "center" }) }; fit(col, plan);
            cells[col + 1] = { v: inten, s: S0(1, { h: "right" }) }; fit(col + 1, inten);
            cells[col + 2] = kgCell;
            cells[col + 3] = { v: reps, s: S0(3, { h: "center" }) }; fit(col + 3, reps);
            cells[col + 4] = { v: rpe, s: S0(4, { h: "center" }) }; fit(col + 4, rpe);
            cells[col + 5] = { v: note, s: S0(5, { font: "i" }) }; fit(col + 5, note);
          });
          rows.push({ h: 19, cells });
        }
      }
      // szerokości: dopasowane do treści, w rozsądnych granicach
      widths[0] = Math.min(42, Math.max(14, widths[0]));
      for (let ci = 1; ci < nCols; ci++) { const k = (ci - 1) % NC; widths[ci] = Math.min(WMAX[k], Math.max(WMIN[k], widths[ci])); }
      const cf = [...cfCols].map((ci) => `${colL(ci)}5:${colL(ci)}${rows.length}`);
      sheets.push({ name, xml: xlSheet(rows, { widths, freezeRow: 4, freezeCol: 1, merges, active: bIdx === 0, cf }) });
    });
    const xlStylesXml = SB.xml();
    const wb = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="${sheets.length > 1 ? 1 : 0}"/></bookViews><sheets>${sheets.map((x, i) => `<sheet name="${xesc(x.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`;
    const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((x, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
    const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((x, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`;
    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
    return zipStore([{ name: "[Content_Types].xml", data: ct }, { name: "_rels/.rels", data: rels }, { name: "xl/workbook.xml", data: wb }, { name: "xl/_rels/workbook.xml.rels", data: wbRels }, { name: "xl/styles.xml", data: xlStylesXml },
      ...sheets.map((x, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: x.xml }))]);
  }
  async function exportXlsx() {
    const pid = ($("#tx-plan") && $("#tx-plan").value) || ui.planId;
    const p = S.plans.find((x) => x.id === pid); if (!p) return;
    let data;
    try { data = buildXlsx(pid, !$("#xl-formulas") || $("#xl-formulas").checked); } catch (err) { console.error(err); toast("Nie udało się utworzyć arkusza."); return; }
    await saveFile(`${slugify(p.name) || "trening"}-${today()}.xlsx`, data, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Arkusz");
  }
  async function exportTrainer(mode) {
    const pid = ($("#tx-plan") && $("#tx-plan").value) || ui.planId;
    const p = S.plans.find((x) => x.id === pid); if (!p) return;
    const text = trainerText(pid, $("#tx-future") && $("#tx-future").checked);
    if (mode === "copy") {
      try { await navigator.clipboard.writeText(text); toast("Skopiowano. Wklej w czacie."); }
      catch { toast("Schowek niedostępny. Użyj „Pobierz plik”."); }
      return;
    }
    await saveFile(`${slugify(p.name) || "trening"}-wyniki-${today()}.md`, text, "text/markdown", "Plik");
  }
  async function saveFile(name, data, mime, label) {
    let dl = null;
    try { dl = window.claude && window.claude.use ? await window.claude.use("downloads") : null; } catch { dl = null; }
    if (dl) {
      try { await dl.save({ filename: name, data }); toast(`${label} gotowy.`); return true; }
      catch (err) { if (!err || err.code !== "declined") toast("Nie udało się zapisać pliku. Spróbuj ponownie."); }
      return false;
    }
    if (!window.claude) {
      // poza Claude: arkusz udostępniania (telefon) albo zwykłe pobranie pliku
      try {
        const file = new File([data], name, { type: mime });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return true; }
      } catch (err) { if (err && err.name === "AbortError") return false; }
      const url = URL.createObjectURL(new Blob([data], { type: mime }));
      const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast(`${label} zapisany.`); return true;
    }
    try { await navigator.clipboard.writeText(data); toast("Pobieranie niedostępne — skopiowałem zawartość do schowka."); return true; }
    catch { toast("Pobieranie i schowek są tu niedostępne."); return false; }
  }
  function importFile(file) {
    const fr = new FileReader();
    fr.onload = () => {
      let data;
      try { data = JSON.parse(fr.result); } catch { toast("To nie jest poprawny plik kopii (JSON)."); return; }
      if (!data || !Array.isArray(data.blocks) || typeof data.exercises !== "object") { toast("W pliku brakuje bloków lub ćwiczeń."); return; }
      pendingImport = data;
      openSheet(`<div><h3>Wczytać kopię?</h3><div class="sub">${(data.plans || []).length || 1} tren., ${data.blocks.length} bloków, ${Object.keys(data.exercises).length} ćwiczeń.</div></div>
        <div class="banner bad"><div>Obecne dane zostaną zastąpione zawartością pliku.</div><div class="btn-row"><button class="btn danger" data-act="confirmImport">Zastąp moje dane</button></div></div>`);
    };
    fr.readAsText(file);
  }
  let pendingImport = null;
  function confirmImport() {
    const data = pendingImport; if (!data) return;
    const oldIds = S.blocks.map((b) => b.id);
    S = E.normalize({ settings: data.settings, exercises: data.exercises, plans: data.plans, blocks: data.blocks });
    S._order = S.blocks.map((b) => b.id);
    if (Store.mode === "cloud") {
      for (const id of oldIds) if (!S.blocks.some((b) => b.id === id)) Store.queue("blocks/" + id, () => null);
      for (const b of S.blocks) Store.touchBlock(b.id);
    }
    Store.touchMeta();
    pendingImport = null; pickDefault(); closeSheet(); toast("Wczytano kopię.");
  }

  // ---------------------------------------------------------------- zdarzenia
  const actions = {
    tab(el) { ui.tab = el.dataset.tab || el.dataset.v; ui.sub = null; closeSheet(true); render(); window.scrollTo(0, 0); },
    profSub(el) { ui.sub = el.dataset.v || null; render(); window.scrollTo(0, 0); },
    soon(el) { toast(`${el.dataset.v}: wkrótce.`); },
    profEdit() {
      const s = S.settings;
      openSheet(`<div><h3>Twój profil</h3><div class="sub">Imię i cel widać tylko u Ciebie.</div></div>
        <label class="field"><span>Imię</span><input class="input" id="p-name" maxlength="40" value="${esc(s.name || "")}" placeholder="np. Paweł"></label>
        <div class="field"><span>Cel liczbowy (pasek postępu na Starcie)</span>
          <div class="row2"><select class="input" id="p-gex" aria-label="Ćwiczenie celu"><option value="">— bez celu —</option>${COMP_FAMS.map(compEx).filter(Boolean).concat(Object.values(S.exercises).filter((x) => !x.comp && !x.bw && usedExercises().has(x.id))).map((x) => `<option value="${esc(x.id)}" ${s.goalEx === x.id ? "selected" : ""}>${esc(x.comp && FAMILY[x.family] ? FAMILY[x.family] : x.name)}</option>`).join("")}</select>
          <input class="input num" id="p-gkg" inputmode="decimal" placeholder="kg e1RM" value="${s.goalKg ? F(s.goalKg, 1) : ""}" aria-label="Cel w kg"></div>
          <label class="field"><span class="small muted">Do kiedy (nieobowiązkowe)</span><input class="input" id="p-gdate" type="date" value="${esc(s.goalDate || "")}"></label></div>
        <label class="field"><span>Opis celu (nieobowiązkowe)</span><input class="input" id="p-goal" maxlength="80" value="${esc(s.goal || "")}" placeholder="np. start na mistrzostwach okręgu"></label>
        <div class="btn-row"><button class="btn primary" data-act="profSave">Zapisz</button></div>`);
    },
    profSave() {
      S.settings.name = ($("#p-name").value || "").trim() || null; S.settings.goal = ($("#p-goal").value || "").trim() || null;
      const gk = parseNum($("#p-gkg").value);
      S.settings.goalEx = $("#p-gex").value || null; S.settings.goalKg = S.settings.goalEx && gk > 0 ? gk : null; S.settings.goalDate = S.settings.goalEx ? $("#p-gdate").value || null : null;
      Store.touchMeta(); closeSheet(); toast("Zapisano profil.");
    },
    homeGo(el) {
      const nx = nextDay(); if (!nx) { ui.tab = "train"; render(); return; }
      wkStart(nx.b, nx.wi, nx.di);
    },
    wkGo(el) { const c = ctxOf(refFrom(el)); if (c.b && c.d) wkStart(c.b, c.wi, c.di); },
    wkView(el) { if (!WK) return; if (el.dataset.v === "cam") cam.err = ""; WK.view = el.dataset.v; wkSave(); closeSheet(true); render(); window.scrollTo(0, 0); },
    wkFinish() { wkAskFinish(); },
    // „Przerwa” (zegar) / „Zacznij przerwę”: czas według ćwiczenia, które teraz robisz; „Od nowa”: ta sama przerwa jeszcze raz
    restGo(el) { restStart(el && el.dataset.again && WK && WK.rest ? null : restCurrent()); restBeepPrime(); render(); },
    restAdd(el) {
      if (!WK || !WK.rest) return;
      const d = Number(el.dataset.v), now = Date.now();
      WK.rest.end = d > 0 ? Math.max(now, WK.rest.end) + d * 1000 : Math.max(now, WK.rest.end + d * 1000); WK.rest.dur = Math.max(15, WK.rest.dur + d);
      WK.rest.done = WK.rest.done && WK.rest.end <= now;
      wkSave(); restArm(); render();
    },
    camRec() {
      if (cam.nat) return;
      if (cam.rec && cam.rec.state === "recording") { try { cam.rec.stop(); } catch { } return; }
      camStartRec();
    },
    camFlip() { if (cam.nat) return; cam.facing = cam.facing === "environment" ? "user" : "environment"; camStop(); cam.err = ""; render(true); },
    vidPlay(el) { sheetVideo(el.dataset.v); },
    vidShare() { if (vidShareFile) navigator.share({ files: [vidShareFile], title: "Storklift" }).catch(() => { }); },
    async vidDel(el) {
      const id = el.dataset.v;
      if (el.dataset.sure !== "1") { el.dataset.sure = "1"; el.textContent = "Na pewno usunąć?"; return; }
      try { await vidDel(id); toast("Usunięto nagranie."); } catch { toast("Nie udało się usunąć nagrania."); }
      closeSheet();
    },
    dayToggle(el) { const id = el.dataset.d; if (openDays.has(id)) openDays.delete(id); else openDays.add(id); render(); },
    recSheet() { sheetRecords(); },
    bodySheet() { sheetBody(); },
    allVids() { ui.allVids = !ui.allVids; render(); },
    bodyAdd() {
      const kg = parseNum($("#b-kg").value), d = $("#b-d").value || today();
      if (!(kg > 20 && kg < 400)) { toast("Wpisz masę ciała w kg, np. 82,4."); return; }
      const list = Array.isArray(S.settings.body) ? S.settings.body.filter((x) => x.d !== d) : [];
      list.push({ d, kg: Math.round(kg * 10) / 10 }); S.settings.body = list; Store.touchMeta();
      toast("Zapisano pomiar."); sheetBody(); render(true);
    },
    bodyDel(el) { S.settings.body = (S.settings.body || []).filter((x) => x.d !== el.dataset.v); Store.touchMeta(); sheetBody(); render(true); },
    exPick(el) {
      const sel = $("#e-ex"); if (!sel) return;
      sel.value = el.dataset.v; const q = $("#e-search"); if (q) q.value = ""; const box = $("#e-sugg"); if (box) box.innerHTML = "";
      toggleNewEx(); sel.dispatchEvent(new Event("change", { bubbles: true }));
    },
    exPickNew() {
      const sel = $("#e-ex"), q = $("#e-search"); if (!sel) return;
      const name = q ? q.value.trim() : ""; sel.value = "__new"; toggleNewEx();
      const nn = $("#e-newname"); if (nn && name) nn.value = name.charAt(0).toUpperCase() + name.slice(1);
      if (q) q.value = ""; const box = $("#e-sugg"); if (box) box.innerHTML = "";
    },
    progEx(el) { ui.ex = el.dataset.v; ui.allSess = false; closeSheet(true); render(); window.scrollTo(0, 0); },
    progOther() {
      const counts = usedExercises();
      const list = Object.values(S.exercises).filter((x) => counts.has(x.id) && !x.bw && !(x.comp && ["squat", "bench", "deadlift"].includes(x.family) && Object.values(S.exercises).find((y) => y.comp && y.family === x.family) === x));
      const groups = ["squat", "bench", "deadlift", "other"].map((f) => {
        const items = list.filter((x) => x.family === f).sort((a, b) => a.name.localeCompare(b.name));
        return items.length ? `<div class="label" style="margin-top:6px">${esc(FAMILY[f])}</div>${items.map((x) => `<button class="list-row" data-act="progEx" data-v="${esc(x.id)}"><span class="t">${esc(x.name)}</span><span class="s">${x.id === ui.ex ? "wybrane" : "›"}</span></button>`).join("")}` : "";
      }).join("");
      openSheet(`<div><h3>Inne ćwiczenia</h3><div class="sub">Ćwiczenia z zapisanymi wynikami.</div></div><div>${groups || '<p class="muted">Brak innych ćwiczeń z wynikami.</p>'}</div>`);
    },
    howSheet() { openSheet(`<div><h3>Jak aplikacja liczy</h3><div class="sub">e1RM, sugestie ciężaru i progresje.</div></div><div class="how">${howHtml()}</div>`); },
    glSex(el) { S.settings.glSex = el.dataset.v; Store.touchMeta(); render(); },
    restPill() {
      const left = restLeft();
      if (left != null && left <= 0) { WK.rest = null; wkSave(); restArm(); render(); return; }
      WK.view = "timer"; wkSave(); closeSheet(true); render(); window.scrollTo(0, 0);
    },
    restSkip() { if (!WK) return; WK.rest = null; wkSave(); restArm(); render(); },
    restPreset(el) {
      const v = Number(el.dataset.v), main = !!el.dataset.main;
      S.settings[main ? "restMain" : "restAcc"] = v; Store.touchMeta();
      // trwająca przerwa tego rodzaju dostaje nowy czas od momentu startu
      if (WK && WK.rest && WK.rest.main === main) { const start = WK.rest.end - WK.rest.dur * 1000; WK.rest.dur = v; WK.rest.end = start + v * 1000; WK.rest.done = false; if (WK.rest.end <= Date.now()) WK.rest.end = Date.now(); wkSave(); restArm(); }
      render();
    },
    restPerm() { if (LN) { LN.requestPermissions().then(lnRefresh).catch(() => { }); return; } try { Notification.requestPermission().then(() => render()); } catch { } },
    restExact() { if (LN && LN.changeExactNotificationSetting) LN.changeExactNotificationSetting().then(lnRefresh).catch(() => { }); },
    wkFinishYes() { wkFinishNow(); },
    wkFinishOmit() {
      const c = wkCtx(); if (!c) { wkFinishNow(); return; }
      const note = ($("#wk-omit-note") && $("#wk-omit-note").value.trim()) || null;
      wkFlushWip(c);
      for (const e of c.d.entries) if (!eDone(e)) e.omit = { note, at: today() };
      Store.touchBlock(c.b.id);
      wkFinishNow();
    },
    entryOmit(el) {
      const c = ctxOf(refFrom(el)); if (!c.e || c.e.log) return;
      const note = ($("#f-note") && $("#f-note").value.trim()) || null;
      c.e.omit = { note, at: today() }; delete c.e.wip;
      Store.touchBlock(c.b.id); closeSheet(); toast("Pominięto ćwiczenie."); render();
    },
    entryUnomit(el) {
      const c = ctxOf(refFrom(el)); if (!c.e) return;
      delete c.e.omit; Store.touchBlock(c.b.id); closeSheet(); toast("Cofnięto pominięcie."); render();
    },
    dayOmit(el) {
      const c = ctxOf(refFrom(el)); if (!c.d) return;
      const note = ($("#dm-omit") && $("#dm-omit").value.trim()) || null;
      c.d.omit = { note, at: today() };
      if (WK && WK.d === c.d.id) { WK = null; restArm(); wkSave(); }
      Store.touchBlock(c.b.id); closeSheet(); toast("Dzień pominięty. Następny trening: kolejny dzień planu."); render();
    },
    dayUnomit(el) {
      const c = ctxOf(refFrom(el)); if (!c.d) return;
      delete c.d.omit; Store.touchBlock(c.b.id); closeSheet(true); toast("Cofnięto pominięcie dnia."); render();
    },
    blockClose() {
      const b = block(); if (!b) return;
      const note = ($("#bs-close-note") && $("#bs-close-note").value.trim()) || null;
      b.closed = { at: today(), note };
      if (WK && WK.b === b.id) { WK = null; restArm(); wkSave(); }
      Store.touchBlock(b.id); closeSheet(true); render(); sheetBlockSummary(b);
    },
    blockReopen() {
      const b = block(); if (!b) return;
      delete b.closed; Store.touchBlock(b.id); closeSheet(true); toast("Blok wznowiony."); render();
    },
    blockSummary() { sheetBlockSummary(); },
    async claudeCopy() {
      try { await navigator.clipboard.writeText(MCP_URL); toast("Skopiowano adres łącznika."); }
      catch { const el = $("#mcp-url"); if (el) { el.focus(); el.select(); } toast("Zaznaczyłem adres — skopiuj go."); }
    },
    async claudeOff() {
      if (!Acct.on()) return;
      try {
        const r = await Acct.req(`/rest/v1/mcp_tokens?user_id=eq.${encodeURIComponent(Acct.uid())}`, { method: "DELETE" });
        if (!r.ok) throw new Error();
        mcpInfo = { n: 0, last: null, at: Date.now() };
        toast("Odłączono. Claude nie ma już dostępu do Twoich treningów.");
      } catch { toast("Nie udało się odłączyć. Sprawdź internet i spróbuj znowu."); }
      render(true);
    },
    rpeIgnore(el) {
      let n = 0;
      if (el.dataset.b) { const c = ctxOf(refFrom(el)); if (c.e && missRpe(c.e)) { c.e.log.rpeIgn = true; Store.touchBlock(c.b.id); n = 1; } }
      else for (const b of S.blocks) { let t = false; for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) if (e.exId === ui.ex && missRpe(e)) { e.log.rpeIgn = true; t = true; n++; } if (t) Store.touchBlock(b.id); }
      if (n) toast(n === 1 ? "Ukryte. Ten wynik dalej nie liczy się do e1RM." : `Ukryte (${n}). Te wyniki dalej nie liczą się do e1RM.`);
      render();
    },
    wkStay() { closeSheet(); },
    wkDone() { ui.summary = null; ui.tab = "home"; render(); window.scrollTo(0, 0); },
    week(el) { ui.wi = +el.dataset.i; render(); },
    blocks() { sheetBlocks(); },
    pickBlock(el) { selectPlanBlock(el.dataset.id); closeSheet(); window.scrollTo(0, 0); },
    newBlock() { sheetCreate("block"); },
    newPlan() { sheetCreate("plan"); },
    createFromSheet(el) { createFromSheet(el.dataset.kind); },
    plans() { sheetPlans(); },
    lib(el) { ui.libTab = el.dataset.v || "mine"; if (ui.tab !== "library") { ui.tab = "library"; window.scrollTo(0, 0); } closeSheet(true); render(); },
    libLevel(el) { ui.libLevel = el.dataset.v; render(); },
    libFold(el) { const id = el.dataset.p; if (libFolded.has(id)) libFolded.delete(id); else libFolded.add(id); try { localStorage.setItem("trening-libfold", JSON.stringify([...libFolded])); } catch { } render(true); },
    libProg(el) { sheetProg(el.dataset.v); },
    libBlockSum(el) { sheetBlockSummary(S.blocks.find((b) => b.id === el.dataset.id)); },
    libOpen(el) { ui.planId = el.dataset.p; selectPlanBlock(el.dataset.id || undefined); ui.tab = "train"; render(); window.scrollTo(0, 0); },
    pickPlan(el) { ui.planId = el.dataset.id; selectPlanBlock(); closeSheet(); window.scrollTo(0, 0); },
    planSettings() { sheetPlanSettings(); },
    bases() { if (ui.planId) sheetBases(ui.planId, false); },
    closeSheet() { closeSheet(); },
    fillTm(el) {
      const f = parseNum(el.dataset.v) || 1;
      $$(".tm-in").forEach((inp) => { const x = S.exercises[inp.dataset.ex]; const cur = x && !x.bw ? E.currentE1rm(S, inp.dataset.ex) : null; if (cur) inp.value = F(E.roundTo(cur.value * f, stepKg()), 2); });
    },
    saveBases(el) {
      const p = S.plans.find((x) => x.id === el.dataset.pid); if (!p) return;
      p.bases = p.bases || {};
      $$(".tm-in").forEach((inp) => { const v = parseNum(inp.value); if (v != null && v > 0) p.bases[inp.dataset.ex] = v; else delete p.bases[inp.dataset.ex]; });
      Store.touchMeta(); closeSheet(); toast("Zapisano Training max.");
    },
    setTm(el) { setTm(el.dataset.pid, el.dataset.ex, parseNum(el.dataset.v)); },
    renamePlan() { const p = plan(); if (!p) return; p.name = $("#ps-name").value.trim() || p.name; Store.touchMeta(); closeSheet(); },
    deletePlan() {
      const p = plan(); if (!p) return;
      const gone = planBlocks(p.id).map((b) => b.id);
      S.blocks = S.blocks.filter((b) => b.planId !== p.id);
      S.plans = S.plans.filter((x) => x.id !== p.id);
      S._order = S.blocks.map((x) => x.id);
      if (Store.mode === "cloud") for (const id of gone) Store.queue("blocks/" + id, () => null);
      Store.touchMeta(); ui.planId = null; pickDefault(); closeSheet(); toast("Usunięto trening.");
    },
    shiftPlan() {
      const p = plan(); if (!p) return;
      const nv = $("#ps-start").value, old = planFirstDate();
      if (!nv || !old) { toast("Wybierz datę pierwszego dnia."); return; }
      const delta = daysDiff(old, nv);
      if (!delta) { toast("Data jest taka sama, nic nie zmieniono."); return; }
      for (const b of planBlocks()) { shiftBlockDates(b, delta); Store.touchBlock(b.id); }
      closeSheet(); toast(`Przesunięto daty o ${Math.abs(delta)} dni ${delta > 0 ? "do przodu" : "wstecz"}.`);
    },
    shiftBlock() {
      const b = block(); if (!b) return;
      const nv = $("#bs-start").value, old = blockFirstDate(b);
      if (!nv || !old) { toast("Wybierz datę pierwszego dnia."); return; }
      const delta = daysDiff(old, nv);
      if (!delta) { toast("Data jest taka sama, nic nie zmieniono."); return; }
      const list = $("#bs-after").checked ? planBlocks().filter((x) => x.id === b.id || (x.start || "") > (b.start || "")) : [b];
      for (const x of list) { shiftBlockDates(x, delta); Store.touchBlock(x.id); }
      closeSheet(); toast(`Przesunięto daty o ${Math.abs(delta)} dni ${delta > 0 ? "do przodu" : "wstecz"}.`);
    },
    blockSettings() { sheetBlockSettings(); },
    renameBlock() { const b = block(); if (!b) return; b.name = $("#bs-name").value.trim() || b.name; Store.touchBlock(b.id); closeSheet(); },
    deleteBlock() {
      const b = block(); if (!b) return;
      S.blocks = S.blocks.filter((x) => x.id !== b.id); S._order = S.blocks.map((x) => x.id);
      if (Store.mode === "cloud") Store.queue("blocks/" + b.id, () => null);
      Store.touchMeta(); selectPlanBlock(); closeSheet(); toast("Usunięto blok.");
    },
    addWeek() { sheetAddWeek(); },
    createWeek() { createWeek(); },
    nwToggle(el) {
      if (!weekDraft) return;
      const id = el.dataset.id, row = $("#nw-" + CSS.escape(id));
      const off = !weekDraft.removed.has(id);
      if (off) weekDraft.removed.add(id); else weekDraft.removed.delete(id);
      row.classList.toggle("removed", off);
      $$("input", row).forEach((i) => { i.disabled = off; });
      el.textContent = off ? "↺" : "✕";
      el.setAttribute("aria-label", off ? "Przywróć" : "Pomiń w tym tygodniu");
    },
    weekMenu() { sheetWeekMenu(); },
    deleteWeek() { const b = block(); if (!b || b.weeks.length < 2) return; b.weeks.splice(ui.wi, 1); ui.wi = Math.max(0, ui.wi - 1); Store.touchBlock(b.id); closeSheet(); toast("Usunięto tydzień."); },
    addDay() {
      const b = block(); if (!b) return;
      const w = b.weeks[ui.wi];
      const lastDate = w.days.map((d) => d.date).filter(Boolean).sort().pop();
      w.days.push({ id: E.uid(), name: `Dzień ${w.days.length + 1}`, date: lastDate ? E.addDays(lastDate, 1) : today(), entries: [] });
      Store.touchBlock(b.id); closeSheet();
    },
    dayMenu(el) { sheetDayMenu(refFrom(el)); },
    saveDay(el) {
      const c = ctxOf(refFrom(el)); if (!c.d) return;
      const name = $("#dm-name").value.trim() || c.d.name;
      if ($("#dm-all").checked) c.b.weeks.forEach((w) => { if (w.days[c.di] && w.days[c.di].name === c.d.name) w.days[c.di].name = name; });
      c.d.name = name; c.d.date = $("#dm-date").value || c.d.date;
      const tv = $("#dm-time") ? $("#dm-time").value.trim() : null;
      if (tv !== null) {
        const n = parseNum(tv);
        if (!tv) delete c.d.wk;
        else if (n > 0 && n < 1440 && Math.round(n) !== Math.round(dayMs(c.d) / 60000)) c.d.wk = { ...(c.d.wk || {}), ms: Math.round(n) * 60000, manual: true };
      }
      Store.touchBlock(c.b.id); closeSheet();
    },
    deleteDay(el) { const c = ctxOf(refFrom(el)); if (!c.w) return; c.w.days.splice(c.di, 1); Store.touchBlock(c.b.id); closeSheet(); toast("Usunięto dzień."); },
    addEntry(el) { sheetEntry(refFrom(el), true); },
    log(el) { sheetLog(refFrom(el)); },
    editEntry(el) { const ref = refFrom(el); sheetEntry(ref, false); },
    entryType(el) {
      if (!entryCtx) return;
      const sv = collectEntryForm(false);
      entryCtx.st.type = el.dataset.v;
      drawEntrySheet(sv);
    },
    saveEntry(el) { const ref = refFrom(el); saveEntry(ref, el.dataset.e === ""); },
    moveEntry(el) {
      const ref = refFrom(el); const c = ctxOf(ref); const dir = +el.dataset.dir;
      const j = c.ei + dir; if (j < 0 || j >= c.d.entries.length) return;
      const arr = c.d.entries; [arr[c.ei], arr[j]] = [arr[j], arr[c.ei]];
      Store.touchBlock(c.b.id); closeSheet();
    },
    dupEntry(el) {
      const c = ctxOf(refFrom(el));
      const copy = JSON.parse(JSON.stringify(c.e)); copy.id = E.uid(); copy.log = null; delete copy.sug; delete copy.basis; delete copy.ok;
      c.d.entries.splice(c.ei + 1, 0, copy); Store.touchBlock(c.b.id); closeSheet(); toast("Zduplikowano.");
    },
    delEntry(el) { const c = ctxOf(refFrom(el)); c.d.entries.splice(c.ei, 1); Store.touchBlock(c.b.id); closeSheet(); toast("Usunięto z planu."); },
    srcMode(el) {
      const ref = refFrom(el); const c = ctxOf(ref); if (!c.e || c.e.log) return;
      if (el.dataset.v === "manual") {
        if (c.e.kgMode !== "manual") { const s = E.suggest(S, c); c.e.kgPlan = s && s.kg != null ? s.kg : null; }
        c.e.kgMode = "manual";
      } else { delete c.e.kgMode; delete c.e.kgPlan; }
      Store.touchBlock(c.b.id); render(true); sheetLog(ref, true);
    },
    kgStep(el) { const inp = $("#f-kg"); const v = (parseNum(inp.value) ?? 0) + parseNum(el.dataset.v); inp.value = F(Math.max(0, v), 2); inp.dispatchEvent(new Event("input")); },
    repsStep(el) { const inp = $("#f-reps"); const v = Math.max(0, (parseNum(inp.value) ?? 0) + parseNum(el.dataset.v)); inp.value = v; $$("#f-reps-chips button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.v === v))); },
    repsChip(el) { $("#f-reps").value = el.dataset.v; $$("#f-reps-chips button").forEach((b) => b.setAttribute("aria-pressed", String(b === el))); },
    rpeChip(el) { const on = el.getAttribute("aria-pressed") !== "true"; $$("#f-rpe button").forEach((b) => b.setAttribute("aria-pressed", "false")); el.setAttribute("aria-pressed", String(on)); },
    saveLog(el) {
      const ref = refFrom(el); const c = ctxOf(ref); if (!c.e) return;
      const setRows = $$("#set-rows .setrow").map((r) => ({ kg: parseNum(r.querySelector(".s-kg").value), reps: parseNum(r.querySelector(".s-reps").value), rpe: parseNum(r.querySelector(".s-rpe").value) }));
      const lastRow = setRows.length ? setRows[setRows.length - 1] : null;
      const kg = lastRow ? lastRow.kg : parseNum($("#f-kg").value);
      const reps = lastRow ? lastRow.reps : parseNum($("#f-reps").value);
      const rpeBtn = $('#f-rpe button[aria-pressed="true"]');
      const rpe = lastRow ? lastRow.rpe : rpeBtn ? parseNum(rpeBtn.dataset.v) : null;
      const note = $("#f-note").value.trim() || null;
      if (kg == null && rpe == null) { toast("Wpisz ciężar albo wybierz RPE."); return; }
      if ($("#f-plan") && !c.e.log) { const pv = parseNum($("#f-plan").value); c.e.kgPlan = pv != null && pv > 0 ? pv : null; }
      if (!c.e.log) {
        const s = E.suggest(S, c);
        c.e.sug = s && s.kg != null ? s.kg : null;
        c.e.basis = s && s.basis != null ? Math.round(s.basis * 10) / 10 : null;
      }
      // pierwszy wynik w dniu, który jest „następnym” treningiem planu, a data w planie ≠ dziś → zapytamy o datę
      const dayWasEmpty = !c.d.entries.some((x) => x.log);
      const prevKgText = c.e.log && c.e.log.kgText && c.e.log.kg === kg ? c.e.log.kgText : undefined;
      c.e.log = { kg, reps: reps != null ? Math.round(reps) : null, rpe, note, at: c.d.date || today() };
      // wcześniejsze serie (jeśli zapisywane osobno): lista wszystkich serii, ostatnia = pola główne
      if (lastRow) {
        const rows = setRows.slice(0, -1).filter((x) => x.kg != null || x.reps != null)
          .map((x) => ({ kg: x.kg, reps: x.reps != null ? Math.round(x.reps) : null, rpe: x.rpe }));
        if (rows.length) c.e.log.sets = [...rows, { kg, reps: c.e.log.reps, rpe }];
      }
      if (prevKgText) c.e.log.kgText = prevKgText;
      delete c.e.ok; delete c.e.wip; delete c.e.omit;
      if ($("#f-skip") && $("#f-skip").checked) c.e.skip = true; else delete c.e.skip;
      Store.touchBlock(c.b.id);
      closeSheet();
      // tryb treningu: po zapisie rusza przerwa (chyba że to było ostatnie ćwiczenie dnia)
      if (WK && c.d.id === WK.d && S.settings.restAuto !== false && c.d.entries.some((x) => !eDone(x))) { restStart(c.e); restBeepPrime(); render(); }
      const flag = flaggedEntries().get(c.e.id);
      const noRpe = rpe == null && kg != null && kg > 0 && needRpe(c.e) && !(S.exercises[c.e.exId] || {}).bw;
      const prAsk = kg > 0 && reps === 1 && !(S.exercises[c.e.exId] || {}).bw
        && (c.d.date || today()) >= E.addDays(today(), -45) && (E.baseTm(S, c.b.planId, c.e.exId) || (S.exercises[c.e.exId] || {}).comp)
        && (() => { const pr = bestSingle(c.e.exId, c.e.id); return !pr || kg > pr.kg; })();
      const askDate = dayWasEmpty && shouldAskDate(c);
      const msg = c.e.skip ? "Zapisano. Ten wynik nie liczy się do e1RM." : flag ? `Zapisano. Skok e1RM +${Math.round(flag.change * 100)}% — sprawdź wynik.` : noRpe ? "Zapisano. Bez RPE ten wynik nie liczy się do e1RM." : "Zapisano wynik.";
      if (!askDate || msg !== "Zapisano wynik.") toast(msg);
      const pr = prAsk && adv() ? () => sheetPr(c.e.exId, kg, c.b.planId) : null;
      if (askDate) sheetDayDate(ref, pr); else if (pr) pr();
    },
    dayDate(el) {
      const ctx = dateCtx; dateCtx = null; if (!ctx) { closeSheet(); return; }
      const c = ctxOf(ctx.ref); const mode = el.dataset.v;
      if (c.d && c.d.date && mode !== "keep") {
        const from = c.d.date, delta = daysDiff(from, today());
        if (mode === "one") {
          c.d.date = today();
          for (const e of c.d.entries) if (e.log) e.log.at = today();
          Store.touchBlock(c.b.id);
        } else {
          // ten dzień i wszystkie późniejsze w tym treningu (także kolejne bloki)
          for (const b of planBlocks(c.b.planId)) {
            let touched = false;
            if (b.start && b.start > from) { b.start = E.addDays(b.start, delta); touched = true; }
            for (const w of b.weeks) for (const d of w.days) if (d.date && d.date >= from) {
              d.date = E.addDays(d.date, delta); touched = true;
              for (const e of d.entries) if (e.log && e.log.at) e.log.at = E.addDays(e.log.at, delta);
            }
            if (touched) Store.touchBlock(b.id);
          }
        }
        toast(mode === "one" ? "Ten dzień ma teraz dzisiejszą datę." : `Przesunięto ten dzień i kolejne o ${Math.abs(delta)} ${plural(Math.abs(delta), "dzień", "dni", "dni")} ${delta > 0 ? "do przodu" : "wstecz"}.`);
      }
      closeSheet(true); render();
      if (ctx.then) ctx.then();
    },
    clearLog(el) { const c = ctxOf(refFrom(el)); c.e.log = null; delete c.e.skip; delete c.e.sug; delete c.e.basis; delete c.e.ok; Store.touchBlock(c.b.id); closeSheet(); toast("Usunięto wynik."); },
    confirmEntry(el) { const c = ctxOf(refFrom(el)); c.e.ok = true; Store.touchBlock(c.b.id); closeSheet(); toast("Wynik wliczony do e1RM."); },
    confirmSession(el) {
      const id = el.dataset.entry;
      for (const b of S.blocks) for (const w of b.weeks) for (const d of w.days) for (const e of d.entries) if (e.id === id) { e.ok = true; Store.touchBlock(b.id); }
      render(); toast("Wynik wliczony do e1RM.");
    },
    allSess() { ui.allSess = !ui.allSess; render(); },
    editExercise(el) { sheetExercise(el.dataset.id || null); },
    saveExercise(el) { saveExercise(el.dataset.id || null); },
    exportJson() { exportJson(); },
    applyPropagate() { applyPropagate(); },
    startPlan() { startCtx.step = "pick"; sheetStart(); },
    startPick(el) { startCtx.prog = el.dataset.v; startCtx.step = "details"; sheetStart(true); },
    startBack() { startCtx.step = "pick"; sheetStart(true); },
    createStarter() { createStarter(); },
    sheetIntro() { sheetSheetIntro(); },
    sheetPick() { $("#f-sheet").click(); },
    sheetTemplate() { downloadTemplate(); },
    sheetConfirm() { sheetConfirm(); },
    resetCalc() { for (const k of CALC_KEYS) S.settings[k] = E.DEFAULT_SETTINGS[k]; Store.touchMeta(); render(); toast("Przywrócono domyślne obliczenia."); },
    uiMode(el) { S.settings.ui = el.dataset.v === "simple" ? "simple" : "advanced"; Store.touchMeta(); render(); toast(adv() ? "Widok zaawansowany." : "Widok prosty."); },
    perSetToggle(el) {
      S.settings.perSet = !S.settings.perSet; Store.touchMeta();
      const btn = $('[data-act="saveLog"]'); if (btn) sheetLog(refFrom(btn), true);
    },
    setAdd() {
      const box = $("#set-rows"); if (!box) return;
      const rows = $$("#set-rows .setrow"), lastRow = rows[rows.length - 1];
      const st = lastRow ? { kg: parseNum(lastRow.querySelector(".s-kg").value), reps: parseNum(lastRow.querySelector(".s-reps").value), rpe: null } : { kg: null, reps: null, rpe: null };
      box.insertAdjacentHTML("beforeend", setRowHtml(rows.length, st, lastRow && lastRow.classList.contains("ok-col") ? false : null)); renumberSets();
    },
    // odhaczenie serii (zapis każdej serii): zapisuje serie do tej włącznie jako zrobione, zamyka okno i włącza przerwę;
    // ostatnia seria zapisuje cały wynik; ✓ na już odhaczonej serii cofa ją (i późniejsze)
    setOk(el) {
      const btn = $('[data-act="saveLog"]'); if (!btn) return;
      const ref = refFrom(btn); const c = ctxOf(ref); if (!c.e || c.e.log) return;
      const rowsEl = $$("#set-rows .setrow"), i = rowsEl.indexOf(el.closest(".setrow"));
      if (i < 0) return;
      const rows = rowsEl.map((r) => ({ kg: parseNum(r.querySelector(".s-kg").value), reps: parseNum(r.querySelector(".s-reps").value), rpe: parseNum(r.querySelector(".s-rpe").value) }));
      if (el.getAttribute("aria-pressed") === "true") {
        c.e.wip = { sets: rows.slice(0, i) }; if (!c.e.wip.sets.length) delete c.e.wip;
        Store.touchBlock(c.b.id); rowsEl.forEach((r, j) => { if (j >= i) { r.classList.remove("done"); r.querySelector(".s-ok").setAttribute("aria-pressed", "false"); } }); render(true);
        return;
      }
      if (i === rowsEl.length - 1) { actions.saveLog(btn); return; }
      const done = rows.slice(0, i + 1);
      const bad = done.findIndex((x) => x.kg == null && x.reps == null);
      if (bad >= 0) { toast(`Wpisz ciężar lub powtórzenia w serii ${bad + 1}.`); return; }
      c.e.wip = { sets: done.map((x) => ({ kg: x.kg, reps: x.reps != null ? Math.round(x.reps) : null, rpe: x.rpe })) };
      Store.touchBlock(c.b.id);
      closeSheet();
      if (WK && c.d.id === WK.d && S.settings.restAuto !== false) { restStart(c.e); restBeepPrime(); }
      render();
      toast(`Seria ${i + 1} z ${rowsEl.length} zapisana.`);
    },
    setDel() { const rows = $$("#set-rows .setrow"); if (rows.length > 1) { rows[rows.length - 1].remove(); renumberSets(); } },
    settingBool(el) { S.settings[el.dataset.key] = !!el.checked; Store.touchMeta(); render(); toast("Ustawienie zapisane."); },
    gotoEntry(el) {
      const ref = refFrom(el); const b = S.blocks.find((x) => x.id === ref.b); if (!b) return;
      ui.planId = b.planId; ui.blockId = b.id; ui.wi = ref.w; ui.tab = "train";
      closeSheet(true); render(); window.scrollTo(0, 0);
      sheetLog(ref);
    },
    backupLater() { try { localStorage.setItem("trening-backup-snooze", E.addDays(today(), 3)); } catch { } render(); },
    exportTrainer(el) { exportTrainer(el.dataset.v); },
    exportXlsx() { exportXlsx(); },
    shareWeek() { sheetShare("week"); },
    shareDay(el) { sheetShare("day", refFrom(el)); },
    shareOpt(el) { if (!shareCtx) return; shareCtx[el.dataset.k] = el.dataset.v === "1"; drawShareSheet(true); },
    shareSave() { shareSave(); },
    lookScale(el) { look.scale = parseFloat(el.dataset.v) || 1; applyLook(); render(); },
    lookSkin(el) { look.skin = el.dataset.v; applyLook(); render(); },
    lookTheme(el) { look.theme = el.dataset.v; applyLook(); render(); },
    importJson() { $("#f-import").click(); },
    feedback() { sheetFeedback(); },
    fbKind(el) { fbKind = FEEDBACK_KINDS.includes(el.dataset.v) ? el.dataset.v : "Inne"; $$('[data-act="fbKind"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === fbKind))); },
    fbSend() { fbSend(); },
    exGroup(el) { ui.exGroup = el.dataset.v === "muscle" ? "muscle" : "family"; render(); },
    async acSend() {
      const v = ($("#ac-email") || {}).value; const email = String(v || "").trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast("Wpisz poprawny adres e-mail."); return; }
      Acct.email = email; Acct.sending = true; Acct.codeTried = false; render(true);
      try { await Acct.sendCode(email); Acct.codeSent = true; toast("Wysłano. Sprawdź skrzynkę."); }
      catch (e) { toast(acctMsg(e)); }
      finally { Acct.sending = false; render(true); }
    },
    async acVerify() {
      const code = String(($("#ac-code") || {}).value || "").replace(/\s/g, "");
      if (!/^\d{6,10}$/.test(code)) { toast("Wpisz kod z maila (same cyfry)."); return; }
      Acct.sending = true; Acct.codeTried = true;
      try { await Acct.verify(Acct.email, code); } catch (e) { toast(acctMsg(e)); } finally { Acct.sending = false; render(true); }
    },
    acBack() { Acct.codeSent = false; render(true); },
    acSync() { Acct.meta.dirty ? Acct.push() : Acct.pull(); },
    acLogout() { Acct.logout(); render(); toast("Wylogowano. Dane zostają w tym telefonie."); },
    acConflict() { sheetConflict(); },
    acUseRemote() { closeSheet(true); Acct.resolve(true); render(); },
    acUseLocal() { closeSheet(true); Acct.resolve(false); render(); toast("Wysyłam dane z tego telefonu na konto."); },
    acLogin() { ui.tab = "more"; render(); window.scrollTo(0, 0); const f = $("#ac-email"); if (f) f.focus(); },
    confirmImport() { confirmImport(); },
  };
  const changes = {
    camEx(el) { cam.ei = Number(el.value); },
    settingBool(el) { actions.settingBool(el); },
    shareNotes(el) { if (!shareCtx) return; shareCtx.withNotes = !!el.checked; drawShareSheet(true); },
    progressEx(el) { ui.ex = el.value; ui.allSess = false; render(); },
    unused(el) { ui.showUnused = el.checked; render(); },
    setting(el) {
      const k = el.dataset.key; let v = parseNum(el.value);
      if (v == null) { render(); return; }
      if (k === "jump") v = v / 100;
      if (k === "sessions" || k === "maxReps") v = Math.max(1, Math.round(v));
      S.settings[k] = v; Store.touchMeta(); render(); toast("Ustawienie zapisane.");
    },
    sheetFile(el) { if (el.files && el.files[0]) sheetFile(el.files[0]); el.value = ""; },
    importFile(el) { if (el.files && el.files[0]) importFile(el.files[0]); el.value = ""; },
    entryEx() { toggleNewEx(); },
    planKg(el) {
      const c = ctxOf(refFrom(el)); if (!c.e || c.e.log) return;
      const old = c.e.kgPlan; const v = parseNum(el.value);
      c.e.kgPlan = v != null && v > 0 ? v : null;
      Store.touchBlock(c.b.id); render(true);
      const f = $("#f-kg");
      if (f && (f.value === "" || parseNum(f.value) === old)) { f.value = c.e.kgPlan != null ? F(c.e.kgPlan, 2) : ""; f.dispatchEvent(new Event("input")); }
    },
    draftSrc(el) { const box = $("#draft-extra"); if (box) box.innerHTML = draftExtra(el.value); },
    entryProg(el) {
      if (!entryCtx) return;
      const sv = collectEntryForm(true);
      entryCtx.st.prog = el.value;
      drawEntrySheet(sv);
    },
  };
  document.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-act]");
    if (!el) return;
    const fn = actions[el.dataset.act];
    if (fn) { ev.preventDefault(); fn(el); }
  });
  document.addEventListener("change", (ev) => {
    const el = ev.target.closest("[data-change]");
    if (el && changes[el.dataset.change]) changes[el.dataset.change](el);
  });
  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if (el.dataset && el.dataset.input === "exsugg") { const box = $("#e-sugg"); if (box) box.innerHTML = exSuggestHtml(el.value); return; }
    if (el.dataset && el.dataset.input === "search") {
      ui.search = el.value;
      const pos = el.selectionStart;
      render();
      const s = $("#f-search"); if (s) { s.focus(); try { s.setSelectionRange(pos, pos); } catch { } }
    }
  });
  document.addEventListener("toggle", (ev) => { if (ev.target && ev.target.id === "mus-card") ui.musOpen = ev.target.open; }, true);
  // przesunięcie palcem w bok na zakładce Trening: poprzedni / następny tydzień bloku.
  // Plan jedzie za palcem; po puszczeniu wyjeżdża w bok, a nowy tydzień wjeżdża z drugiej strony.
  (() => {
    const app = document.getElementById("app");
    const reduce = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };
    let st = null; // {x0, y0, t0, mode: null|"h"|"v", el, dx}
    const pane = () => app.querySelector(":scope > .stack");
    const set = (el, x, ms, ease) => { el.style.transition = ms ? `transform ${ms}ms ${ease || "cubic-bezier(.2,.7,.2,1)"}, opacity ${ms}ms` : "none"; el.style.transform = x ? `translateX(${x}px)` : ""; };
    app.addEventListener("touchstart", (ev) => {
      st = null;
      if (ui.tab !== "train" || WK || sheetOpen() || ev.touches.length !== 1 || !block()) return;
      const t = ev.target;
      if (t.closest && t.closest(".weeks, .table-wrap, input, textarea, select, canvas, .top")) return;
      const el = pane(); if (!el) return;
      st = { x0: ev.touches[0].clientX, y0: ev.touches[0].clientY, t0: Date.now(), mode: null, el, dx: 0 };
    }, { passive: true });
    app.addEventListener("touchmove", (ev) => {
      if (!st) return;
      const p = ev.touches[0], dx = p.clientX - st.x0, dy = p.clientY - st.y0;
      if (!st.mode) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        st.mode = Math.abs(dx) > Math.abs(dy) * 1.5 ? "h" : "v";
        if (st.mode === "v") { st = null; return; }
      }
      const b = block(); const ni = ui.wi + (dx < 0 ? 1 : -1);
      const edge = ni < 0 || ni >= b.weeks.length;
      st.dx = edge ? dx * 0.3 : dx; // na krańcach bloku: opór
      set(st.el, st.dx, 0);
    }, { passive: true });
    const end = () => {
      if (!st) return;
      const s0 = st; st = null;
      if (s0.mode !== "h") return;
      const b = block(); const dir = s0.dx < 0 ? 1 : -1; const ni = ui.wi + dir;
      const W = app.clientWidth || 360;
      const fast = Math.abs(s0.dx) > 40 && Date.now() - s0.t0 < 300;
      const go = ni >= 0 && ni < b.weeks.length && (Math.abs(s0.dx) > W * 0.22 || fast);
      if (!go) {
        set(s0.el, 0, 260);
        if ((ni < 0 || ni >= b.weeks.length) && Math.abs(s0.dx) > 25) toast(ni < 0 ? "To pierwszy tydzień bloku." : "To ostatni tydzień bloku.");
        return;
      }
      const out = reduce() ? 0 : 200;
      set(s0.el, -dir * W, out, "cubic-bezier(.4,0,1,1)"); s0.el.style.opacity = "0.4";
      setTimeout(() => {
        ui.wi = ni; render();
        const el = pane(); if (!el) return;
        const tab = app.querySelector(`.weeks [data-act="week"][data-i="${ni}"]`); if (tab) tab.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
        if (reduce()) return;
        set(el, dir * W * 0.6, 0); el.style.opacity = "0.4";
        requestAnimationFrame(() => requestAnimationFrame(() => { set(el, 0, 320); el.style.opacity = "1"; }));
      }, out);
    };
    app.addEventListener("touchend", end, { passive: true });
    app.addEventListener("touchcancel", end, { passive: true });
  })();
  // przycisk „wstecz” telefonu (wersja na telefon, nie w Claude): zamyka otwarte okno, potem wraca do planu,
  // a aplikację zamyka dopiero drugie naciśnięcie w ciągu 2 s. Na górze historii trzymamy jeden wpis-strażnika.
  (() => {
    if (window.claude || !history.pushState) return;
    let armed = false, rearm = 0;
    const guard = () => { try { history.pushState({ storkliftGuard: 1 }, ""); } catch { } };
    try { if (!(history.state && history.state.storkliftGuard)) { history.replaceState({ storkliftBase: 1 }, ""); guard(); } } catch { }
    window.addEventListener("popstate", () => {
      clearTimeout(rearm);
      if (sheetOpen()) { closeSheet(); guard(); armed = false; return; }
      // w trakcie treningu „wstecz” nie wychodzi: z Kamery/Minutnika wraca do planu dnia, na planie pyta o zakończenie
      if (WK && wkCtx()) {
        guard(); armed = false;
        if (WK.view !== "plan") { WK.view = "plan"; wkSave(); render(); window.scrollTo(0, 0); } else wkAskFinish(true);
        return;
      }
      if (ui.tab === "more" && ui.sub) { ui.sub = null; render(); window.scrollTo(0, 0); guard(); armed = false; return; }
      if (ui.tab === "summary") { ui.summary = null; ui.tab = "home"; render(); window.scrollTo(0, 0); guard(); armed = false; return; }
      if (ui.tab !== "home" && plan()) { ui.tab = ui.tab === "exercises" ? "more" : ui.tab === "library" ? "train" : "home"; render(); window.scrollTo(0, 0); guard(); armed = false; return; }
      if (!armed) {
        // pierwsze „wstecz” na planie: zostajemy na wpisie bazowym, kolejne naciśnięcie zamknie aplikację
        armed = true; toast("Naciśnij „wstecz” jeszcze raz, aby zamknąć aplikację.");
        rearm = setTimeout(() => { armed = false; guard(); }, 2000);
      }
    });
  })();
  // dymek wykresu: chowa się po dotknięciu poza wykresem
  document.addEventListener("pointerdown", (ev) => {
    if (ev.target.closest && ev.target.closest("#chart")) return;
    const t = $("#tip"); if (t) t.hidden = true;
    const xh = $("#xh"); if (xh) xh.setAttribute("visibility", "hidden");
  });
  let rz = 0;
  window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (ui.tab === "progress") drawChart(); }, 150); });

  // ---------------------------------------------------------------- start
  try { const u = JSON.parse(localStorage.getItem("trening-ui") || "{}"); if (u.ex) ui.ex = u.ex; if (u.planId) ui.planId = u.planId; if (u.pos && typeof u.pos === "object") ui.pos = u.pos; if (u.exGroup) ui.exGroup = u.exGroup; } catch { }
  render();
  lnRefresh();
  vidLoad();
  restArm();
  // po powrocie do aplikacji: dokończ przerwę, która minęła w tle, i odśwież czas
  document.addEventListener("visibilitychange", () => { if (!document.hidden) lnRefresh(); if (!document.hidden && WK && WK.rest) { if (!WK.rest.done && Date.now() >= WK.rest.end) { WK.rest.done = true; wkSave(); render(); } restTick(); restArm(); } });
  Store.connect();
})();

