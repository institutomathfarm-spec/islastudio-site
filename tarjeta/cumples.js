/* Isla Studio · panel: sección "Cumpleaños" (hoy, próximos 7 días y resto del mes) con saludo por WhatsApp.
   Solo lee los datos que ya carga el panel (IslaAdmin.clients()); no escribe nada en el Sheet. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.IslaCumples = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var DAY = 86400000;
  var MES3 = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
  var DIM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  var TPL_HOY = "¡Feliz cumpleaños, {nombre}! 🎂✨ En Isla Studio queremos celebrarte con un {descuento}% de descuento en tu cita durante el mes de tu cumpleaños. Escríbenos por aquí para agendar tu horario 💛";
  var TPL_PRONTO = "¡Hola {nombre}! Ya casi es tu cumpleaños 🎂✨ En Isla Studio queremos celebrarte con un {descuento}% de descuento en tu cita durante tu mes. Escríbenos por aquí para agendar 💛";

  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysInMonth(y, m) { return m === 2 && isLeap(y) ? 29 : DIM[m - 1]; }
  /* "Hoy" en Lima (UTC-5), sin importar la zona horaria del equipo. Devuelve "YYYY-MM-DD". */
  function limaToday(now) {
    now = now || new Date();
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(now); }
    catch (e) { return new Date(now.getTime() - 5 * 3600000).toISOString().slice(0, 10); }
  }
  /* Acepta "DD/MM" (también "D/M", "DD-MM", "DD/MM/AAAA"). Devuelve {d, m} o null. */
  function parseBday(b) {
    var s = String(b == null ? "" : b).trim(), m = /^(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.]\d{2,4})?$/.exec(s);
    if (!m) return null;
    var d = +m[1], mo = +m[2];
    if (mo < 1 || mo > 12 || d < 1 || d > DIM[mo - 1] && !(mo === 2 && d === 29)) return null;
    return { d: d, m: mo };
  }
  /* Próximo cumpleaños desde "today" (YYYY-MM-DD). 29/02 en año no bisiesto → 28/02. */
  function nextBirthday(b, today) {
    var p = parseBday(b), t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today || ""));
    if (!p || !t) return null;
    var ty = +t[1], tm = +t[2], td = +t[3], t0 = Date.UTC(ty, tm - 1, td);
    for (var y = ty; y <= ty + 1; y++) {
      var d = Math.min(p.d, daysInMonth(y, p.m)), occ = Date.UTC(y, p.m - 1, d);
      if (occ >= t0) return { days: Math.round((occ - t0) / DAY), y: y, m: p.m, d: d, bd: p.d, bm: p.m, adjusted: d !== p.d };
    }
    return null;
  }
  function daysLabel(n) { return n === 0 ? "¡Hoy!" : n === 1 ? "Mañana" : "En " + n + " días"; }
  function dateLabel(nb) { return nb.bd + " " + MES3[nb.m - 1]; }
  /* Reparte a las clientas: hoy (0), próximos 7 días (1–7), resto de este mes, y fuera. */
  function group(clients, today) {
    var t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today || "")), g = { today: [], week: [], month: [], later: 0, none: 0 };
    if (!t) return g;
    var ty = +t[1], tm = +t[2];
    (clients || []).forEach(function (c) {
      var b = c.birthday || c.cumple || "", nb = nextBirthday(b, today);
      if (!nb) { g.none++; return; }
      var item = { c: c, nb: nb, days: nb.days, label: daysLabel(nb.days), date: dateLabel(nb) };
      if (nb.days === 0) g.today.push(item);
      else if (nb.days <= 7) g.week.push(item);
      else if (nb.y === ty && nb.m === tm) g.month.push(item);
      else g.later++;
    });
    var bySoon = function (a, b) { return a.days - b.days || String(a.c.name).localeCompare(String(b.c.name), "es"); };
    g.today.sort(bySoon); g.week.sort(bySoon); g.month.sort(bySoon);
    return g;
  }
  function firstName(n) {
    var f = String(n || "").trim().split(/\s+/)[0] || "";
    if (f && (f === f.toLowerCase() || f === f.toUpperCase())) f = f.charAt(0).toUpperCase() + f.slice(1).toLowerCase();
    return f || "clienta";
  }
  function fill(tpl, name, disc) { return String(tpl).replace(/\{nombre\}/g, firstName(name)).replace(/\{descuento\}/g, String(disc)); }
  function message(name, disc, days, tpls) {
    tpls = tpls || {};
    var tpl = days === 0 ? (tpls.hoy || TPL_HOY) : (tpls.pronto || TPL_PRONTO);
    return fill(tpl, name, disc);
  }
  /* 51 + 9 dígitos, o "" si no es un celular peruano válido */
  function waNumber(p) {
    var d = String(p || "").replace(/\D/g, "");
    if (d.length === 11 && d.indexOf("51") === 0) d = d.slice(2);
    else if (d.length === 13 && d.indexOf("0051") === 0) d = d.slice(4);
    return /^9\d{8}$/.test(d) ? "51" + d : "";
  }
  function waLink(phone, text) { var n = waNumber(phone); return n ? "https://wa.me/" + n + "?text=" + encodeURIComponent(text) : ""; }
  function sentKey(phone, year) { return "isla_cumple_saludo_" + String(phone || "").replace(/\D/g, "").slice(-9) + "_" + year; }

  return { limaToday: limaToday, parseBday: parseBday, nextBirthday: nextBirthday, daysLabel: daysLabel, group: group, firstName: firstName, message: message, waNumber: waNumber, waLink: waLink, sentKey: sentKey, isLeap: isLeap, TPL_HOY: TPL_HOY, TPL_PRONTO: TPL_PRONTO, MESES: MESES };
});

/* ---------- interfaz ---------- */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined" || !document.getElementById("cumples")) return;
  var K = window.IslaCumples, S = window.IslaStore || {};
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var fmtPhone = function (p) { return String(p || "").replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3"); };
  var PREF = "isla_cumple_pref_v1", lastSig = null, disc = null, monthOpen = null, tpls = {}, todayOverride = null;

  function today() { return todayOverride || (S.limaDate ? S.limaDate() : K.limaToday()); }
  function defDisc() {
    var A = window.IslaAdmin, d = A && A.defaultDiscount ? +A.defaultDiscount() : 0;
    if (!d) { var e = document.querySelector("[data-disc-def]"); d = e ? parseInt(e.textContent, 10) : 0; }
    return [20, 30, 50].indexOf(d) > -1 ? d : 30;
  }
  function loadPref() { try { return JSON.parse(localStorage.getItem(PREF) || "{}") || {}; } catch (e) { return {}; } }
  function savePref(o) { try { localStorage.setItem(PREF, JSON.stringify(Object.assign(loadPref(), o))); } catch (e) {} }
  function wasSent(it) { try { return !!localStorage.getItem(K.sentKey(it.c.phone, it.nb.y)); } catch (e) { return false; } }
  function markSent(phone, year) { try { localStorage.setItem(K.sentKey(phone, year), new Date().toISOString()); } catch (e) {} }

  function waSvg() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.7 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.6-.7Z"/></svg>'; }

  function row(it, kind) {
    var c = it.c, sent = wasSent(it), n = K.waNumber(c.phone);
    var cls = "bday__row" + (kind === "today" ? " is-today" : "") + (sent ? " is-sent" : "");
    var badge = '<span class="bday__badge bday__badge--' + (kind === "today" ? "hoy" : kind === "week" ? "week" : "mes") + '">' + esc(it.label) + "</span>";
    var btn = n
      ? '<a class="btn btn--sm bday__wa' + (sent ? " is-sent" : "") + '" data-bwa="' + esc(c.phone) + '" data-byear="' + it.nb.y + '" data-bdays="' + it.days + '" href="#" target="_blank" rel="noopener" aria-label="' + (sent ? "Volver a abrir el saludo de WhatsApp para " : "Enviar por WhatsApp a ") + esc(c.name) + '">' + waSvg() + "<span>" + (sent ? "Saludada ✓" : "Enviar por WhatsApp") + "</span></a>"
      : '<span class="bday__nophone">Sin celular válido</span>';
    return '<li class="' + cls + '" data-phone="' + esc(c.phone) + '">' +
      '<div class="bday__who"><b>' + esc(c.name || "Sin nombre") + "</b>" + (sent ? ' <span class="bday__sent" title="Ya se abrió su saludo este año">Saludada ✓</span>' : "") +
      '<small>' + esc(String(c.birthday || c.cumple || "")) + (n ? ' · <a href="https://wa.me/' + n + '" target="_blank" rel="noopener">' + fmtPhone(K.waNumber(c.phone).slice(2)) + "</a>" : "") + "</small></div>" +
      '<div class="bday__when">' + badge + '<small>' + esc(it.date) + (it.nb.adjusted ? " (29 feb)" : "") + "</small></div>" +
      '<div class="bday__act">' + btn + "</div></li>";
  }
  function block(title, items, kind, id) {
    if (!items.length) return "";
    return '<div class="bday__grp bday__grp--' + kind + '"><h3 id="' + id + '">' + title + ' <span class="bday__gn">' + items.length + "</span></h3>" +
      '<ul class="bday__list" aria-labelledby="' + id + '">' + items.map(function (it) { return row(it, kind); }).join("") + "</ul></div>";
  }

  function draw(force) {
    var A = window.IslaAdmin; if (!A || !A.loaded()) return;
    if (disc == null) { var pf = loadPref(); disc = [20, 30, 50].indexOf(+pf.disc) > -1 ? +pf.disc : defDisc(); tpls = { hoy: pf.hoy || "", pronto: pf.pronto || "" }; fillEditors(); }
    var t = today(), g = K.group(A.clients(), t);
    var sig = JSON.stringify([t, disc, tpls, monthOpen, g.today.concat(g.week, g.month).map(function (it) { return [it.c.phone, it.c.name, it.c.birthday || it.c.cumple, it.days, wasSent(it)]; })]);
    if (!force && sig === lastSig) return;
    lastSig = sig;
    $("cumPills").querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", +b.dataset.bdisc === disc ? "true" : "false"); });
    var tm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
    $("cumDate").textContent = "Hoy es " + (+tm[3]) + " de " + K.MESES[+tm[2] - 1] + " (hora de Lima)";
    var soon = g.today.length + g.week.length;
    $("cumN").textContent = soon; $("cumples").classList.toggle("has-today", g.today.length > 0); $("cumples").classList.toggle("is-empty", soon === 0);
    var h = block("🎂 Cumplen hoy", g.today, "today", "cumHoy") + block("📅 Próximos 7 días", g.week, "week", "cumSem");
    if (!soon) h += '<p class="bday__none" id="cumNone">' + (g.month.length ? "No hay cumpleaños hoy ni en los próximos 7 días." : "No hay cumpleaños hoy, en los próximos 7 días ni en lo que queda del mes.") + "</p>";
    if (g.month.length) {
      var open = monthOpen == null ? false : monthOpen;
      h += '<details class="bday__month" id="cumMonth"' + (open ? " open" : "") + '><summary>Este mes: ' + (g.month.length === 1 ? "1 cumpleaños más" : g.month.length + " cumpleaños más") + ' en ' + K.MESES[+tm[2] - 1] + '</summary>' +
        '<ul class="bday__list">' + g.month.map(function (it) { return row(it, "month"); }).join("") + "</ul></details>";
    }
    if (g.none) h += '<p class="bday__nobd">' + g.none + (g.none === 1 ? " clienta no tiene" : " clientas no tienen") + " fecha de cumpleaños registrada.</p>";
    $("cumBody").innerHTML = h;
    var det = $("cumMonth");
    if (det) det.addEventListener("toggle", function () { monthOpen = det.open; });
    /* enlaces listos (el texto se recalcula al hacer clic por si cambió el descuento) */
    $("cumBody").querySelectorAll("a[data-bwa]").forEach(setHref);
  }
  function setHref(a) {
    var A = window.IslaAdmin, c = A.clients().find(function (x) { return String(x.phone) === a.dataset.bwa; }) || {};
    a.href = K.waLink(a.dataset.bwa, K.message(c.name, disc, +a.dataset.bdays, tpls)) || "#";
  }
  function fillEditors() { $("cumTplHoy").value = tpls.hoy || K.TPL_HOY; $("cumTplPronto").value = tpls.pronto || K.TPL_PRONTO; }

  $("cumPills").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-bdisc]"); if (!b) return;
    disc = +b.dataset.bdisc; savePref({ disc: disc }); draw(true);
  });
  $("cumBody").addEventListener("click", function (e) {
    var a = e.target.closest("a[data-bwa]"); if (!a) return;
    setHref(a);
    markSent(a.dataset.bwa, a.dataset.byear);
    setTimeout(function () { draw(true); }, 400);
  });
  $("cumSaveTpl").addEventListener("click", function () {
    var h = $("cumTplHoy").value.trim(), p = $("cumTplPronto").value.trim();
    tpls = { hoy: h && h !== K.TPL_HOY ? h : "", pronto: p && p !== K.TPL_PRONTO ? p : "" };
    savePref(tpls); draw(true); $("cumTplNote").textContent = "Saludo guardado en este equipo.";
  });
  $("cumResetTpl").addEventListener("click", function () { tpls = { hoy: "", pronto: "" }; savePref(tpls); fillEditors(); draw(true); $("cumTplNote").textContent = "Volvió el saludo original."; });

  /* Se engancha al refresco del panel (cada 30 s) sin tocar admin.js más de lo necesario. */
  function hook() {
    var A = window.IslaAdmin; if (!A) return;
    var prev = A.onData;
    A.onData = function () { if (typeof prev === "function") prev.apply(this, arguments); draw(); };
    draw();
  }
  hook();
  /* Si cambia el día (panel abierto pasada la medianoche), se recalcula. */
  setInterval(function () { draw(); }, 60000);
  window.IslaCumplesUI = { draw: function () { draw(true); }, setToday: function (t) { todayOverride = t || null; draw(true); } };
})();
