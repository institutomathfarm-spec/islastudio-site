/* Isla Studio · capa de datos de la tarjeta.
   Modo nube: Google Apps Script (config.API_URL). Modo local: localStorage.
   Las reglas son las mismas en ambos (y en apps-script-Code.gs). */
(function () {
  var C = window.ISLA_CONFIG || {};
  var META = C.VISITAS_META || 5;
  var DB_KEY = "isla_fidelidad_db_v1";
  var remote = !!(C.API_URL && /^https:\/\//.test(C.API_URL));

  function limaDate(d) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(d || new Date());
  }
  function limaStamp(d) {
    var p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d || new Date());
    var o = {}; p.forEach(function (x) { o[x.type] = x.value; });
    return o.year + "-" + o.month + "-" + o.day + " " + (o.hour === "24" ? "00" : o.hour) + ":" + o.minute;
  }
  function normPhone(v) {
    var d = String(v || "").replace(/\D/g, "");
    if (d.length === 11 && d.indexOf("51") === 0) d = d.slice(2);
    return d;
  }
  function validPhone(p) { return /^9\d{8}$/.test(p); }
  function code() {
    var a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = "";
    var r = new Uint32Array(4); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(r) : r.forEach(function (_, i) { r[i] = Math.random() * 1e9; });
    for (var i = 0; i < 4; i++) s += a[r[i] % a.length];
    return "ISLA50-" + s;
  }

  /* ---------- modo local ---------- */
  function load() { try { return JSON.parse(localStorage.getItem(DB_KEY)) || {}; } catch (e) { return {}; } }
  function save(db) { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
  function log(c, action, service) {
    c.history = c.history || [];
    c.history.unshift({ at: limaStamp(), action: action, service: service || "", visitsAfter: c.visits });
  }
  function applyStamp(c, service, source) {
    var today = limaDate();
    if (c.rewardAvailable) return { ok: false, reason: "reward" };
    if (source !== "admin" && c.lastVisit === today) return { ok: false, reason: "today" };
    c.visits = Math.min(META, (c.visits || 0) + 1);
    c.lastVisit = today;
    if (service) c.lastService = service;
    log(c, source === "admin" ? "Visita manual (estudio)" : "Visita (QR)", service);
    if (c.visits >= META) { c.rewardAvailable = true; c.rewardCode = code(); log(c, "Premio " + (C.DESCUENTO || "50%") + " desbloqueado", ""); }
    return { ok: true };
  }
  var local = {
    get: function (phone) { var db = load(); return Promise.resolve({ ok: true, client: db[normPhone(phone)] || null }); },
    list: function () { var db = load(); return Promise.resolve({ ok: true, clients: Object.keys(db).map(function (k) { return db[k]; }) }); },
    register: function (d) {
      var db = load(), p = normPhone(d.phone);
      if (!validPhone(p)) return Promise.resolve({ ok: false, reason: "phone" });
      var c = db[p], isNew = !c;
      if (!c) {
        c = db[p] = { id: "IS-" + Date.now().toString(36).toUpperCase(), createdAt: limaStamp(), name: "", phone: p, email: "", optin: true, visits: 0, lastVisit: "", rewardAvailable: false, rewardCode: "", redemptions: 0, lastService: "", history: [] };
        log(c, d.source === "admin" ? "Alta manual (estudio)" : "Registro", d.service);
      }
      c.name = String(d.name || c.name).trim(); c.email = String(d.email || c.email).trim(); c.optin = d.optin !== false;
      if (d.service) c.lastService = d.service;
      var st = null;
      if (d.stamp) st = applyStamp(c, d.service, d.source);
      save(db);
      return Promise.resolve({ ok: true, isNew: isNew, client: c, stamp: st });
    },
    stamp: function (phone, service) {
      var db = load(), c = db[normPhone(phone)];
      if (!c) return Promise.resolve({ ok: false, reason: "notfound" });
      var st = applyStamp(c, service || c.lastService, "qr"); save(db);
      return Promise.resolve({ ok: true, client: c, stamp: st });
    },
    adjust: function (phone, delta) {
      var db = load(), c = db[normPhone(phone)];
      if (!c) return Promise.resolve({ ok: false, reason: "notfound" });
      var st = { ok: true };
      if (delta > 0) st = applyStamp(c, c.lastService, "admin");
      else if (c.visits > 0) {
        c.visits -= 1; if (c.rewardAvailable && c.visits < META) { c.rewardAvailable = false; c.rewardCode = ""; }
        log(c, "Visita quitada (estudio)", "");
      }
      save(db); return Promise.resolve({ ok: true, client: c, stamp: st });
    },
    redeem: function (phone) {
      var db = load(), c = db[normPhone(phone)];
      if (!c || !c.rewardAvailable) return Promise.resolve({ ok: false, reason: "noreward" });
      var used = c.rewardCode;
      c.redemptions = (c.redemptions || 0) + 1; c.visits = 0; c.rewardAvailable = false; c.rewardCode = "";
      log(c, "Premio canjeado " + used, ""); save(db);
      return Promise.resolve({ ok: true, client: c });
    }
  };

  /* ---------- modo nube (Apps Script) ---------- */
  function apiGet(params) {
    var q = Object.keys(params).map(function (k) { return k + "=" + encodeURIComponent(params[k]); }).join("&");
    return fetch(C.API_URL + "?" + q, { method: "GET", redirect: "follow" }).then(function (r) { return r.json(); });
  }
  function apiPost(body) {
    // text/plain evita el preflight CORS que Apps Script no responde
    return fetch(C.API_URL, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }
  var pin = function () { return sessionStorage.getItem("isla_admin_pin") || ""; };
  var cloud = {
    get: function (phone) { return apiGet({ action: "get", phone: normPhone(phone) }); },
    list: function () { return apiGet({ action: "list", pin: pin() }); },
    register: function (d) { var b = Object.assign({ action: "register" }, d, { phone: normPhone(d.phone) }); if (d.source === "admin") b.pin = pin(); return apiPost(b); },
    stamp: function (phone, service) { return apiPost({ action: "stamp", phone: normPhone(phone), service: service || "" }); },
    adjust: function (phone, delta) { return apiPost({ action: "adjust", pin: pin(), phone: normPhone(phone), delta: delta }); },
    redeem: function (phone) { return apiPost({ action: "redeem", pin: pin(), phone: normPhone(phone) }); }
  };

  window.IslaStore = Object.assign({ remote: remote, limaDate: limaDate, normPhone: normPhone, validPhone: validPhone, META: META }, remote ? cloud : local);
})();
