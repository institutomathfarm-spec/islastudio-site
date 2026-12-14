/* Isla Studio · tarjeta de fidelidad (clienta) */
(function () {
  var S = window.IslaStore, C = window.ISLA_CONFIG, META = S.META;
  var MY = "isla_mi_celular";
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var fromQR = params.get("sello") === "1";
  var current = null;
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="#3a2810" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.2 4.2L19 7"/></svg>';
  var GIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1.5-3.5-5-3.5-5-1.2C7 7 9.5 7 12 7Zm0 0c1.5-3.5 5-3.5 5-1.2C17 7 14.5 7 12 7Z"/></svg>';

  function fmtPhone(p) { return p ? p.replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3") : ""; }
  function fmtDate(s) {
    if (!s) return "";
    var d = String(s).slice(0, 10).split("-");
    var m = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
    return +d[2] + " " + m[+d[1] - 1] + " " + d[0];
  }
  function show(view) {
    ["vRegister", "vLookup", "vCard"].forEach(function (v) { $(v).hidden = v !== view; });
  }
  function msg(text, ok) {
    var m = $("msg");
    if (!text) { m.hidden = true; return; }
    m.textContent = text; m.className = "notice" + (ok ? " notice--ok" : ""); m.hidden = false;
  }
  var tt;
  function toast(text) {
    $("toastTxt").textContent = text; var t = $("toast");
    t.classList.add("is-on"); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove("is-on"); }, 4200);
  }

  function renderStamps(n, animateIdx) {
    var h = "";
    for (var i = 1; i <= META; i++) {
      var on = i <= n, last = i === META;
      h += '<span class="stamp' + (on ? " is-on" : "") + (i === animateIdx ? " is-new" : "") + '">' +
        (last ? "<b>50<small>%</small></b>" + (on ? "" : '<span class="tag">Tu premio</span>') :
          (on ? CHECK : '<span class="n">' + i + "</span>")) + "</span>";
    }
    $("stamps").innerHTML = h;
    $("stamps").setAttribute("aria-label", n + " de " + META + " visitas");
    $("count").textContent = n;
    $("barFill").style.width = (n / META * 100) + "%";
  }

  function setTitle(a, em) { $("title").textContent = a; $("titleEm").textContent = em; }
  function resetTitle() { $("title").innerHTML = "Tu 5<sup>a</sup> visita"; $("titleEm").textContent = "tiene premio"; }

  function render(c, animateIdx) {
    current = c;
    if (!c) { renderStamps(0); $("cardName").textContent = "Tu nombre aquí"; $("cardNo").innerHTML = "San Martín de Porres<br>Lima"; $("bdBox").hidden = true; $("coupon").hidden = true; return; }
    renderStamps(c.visits || 0, animateIdx);
    $("cardName").textContent = c.name || "";
    $("cardNo").innerHTML = "N.º " + esc((c.id || "").replace(/^IS-/, "")) + "<br>" + fmtPhone(c.phone) + (c.birthday ? "<br>Cumple " + esc(S.bdayShort(c.birthday)) : "");
    if (c.rewardAvailable) setTitle("¡Tu premio está listo,", firstName(c.name) + "!"); else setTitle("Hola,", firstName(c.name));
    var left = META - (c.visits || 0);
    $("subtitle").textContent = c.rewardAvailable ? "Completaste tus cinco visitas. Usa tu cupón en tu próxima compra." :
      (left === 1 ? "Te falta una visita para tu 50% de descuento." : "Te faltan " + left + " visitas para tu 50% de descuento.");
    $("rewardNote").hidden = !!c.rewardAvailable;
    // cupón
    var cp = $("coupon");
    if (c.rewardAvailable) {
      $("cCode").textContent = c.rewardCode; $("cName").textContent = c.name; $("cPhone").textContent = fmtPhone(c.phone);
      var t = "Hola Isla Studio, soy " + c.name + " (" + fmtPhone(c.phone) + "). Completé mi tarjeta de fidelidad y quiero separar mi cita con el 50% de descuento. Mi código es " + c.rewardCode + ".";
      $("cWa").href = "https://wa.me/" + C.WHATSAPP + "?text=" + encodeURIComponent(t);
      if (cp.hidden && animateIdx) cp.classList.add("is-new");
      cp.hidden = false;
    } else cp.hidden = true;
    // historial
    var hist = (c.history || []).filter(function (h) { return /Visita|Premio|Registro|Alta/.test(h.action); }).slice(0, 8);
    $("hist").innerHTML = hist.length ? hist.map(function (h) {
      return "<li><b>" + esc(h.action.replace(" (QR)", "")) + (h.service ? " · " + esc(h.service) : "") + "</b><span>" + fmtDate(h.at) + "</span></li>";
    }).join("") : '<li><span>Aún no tienes visitas registradas.</span></li>';
    renderBday(c);
    $("nextTip").textContent = c.lastVisit ? "Última visita: " + fmtDate(c.lastVisit) + ". Escanea el QR del estudio en cada cita para sumar tu sello." : "Escanea el QR del estudio en tu cita para sumar tu primer sello.";
    show("vCard");
  }
  // Cumpleaños: muestra la fecha o pide registrarla
  function renderBday(c) {
    var box = $("bdBox"), txt = $("bdText"), f = $("fBday");
    box.hidden = false; box.classList.remove("bd--now"); $("eBd2").hidden = true;
    if (c.birthday) {
      f.hidden = true;
      var now = S.bdayMonth(c.birthday) === S.limaMonth();
      box.classList.toggle("bd--now", now);
      txt.innerHTML = now ? "<b>Este mes es tu cumpleaños (" + esc(S.bdayText(c.birthday)) + ").</b> Pide tu descuento de cumpleaños en tu próxima cita."
        : "<b>Tu cumpleaños: " + esc(S.bdayText(c.birthday)) + ".</b> En el mes de tu cumpleaños tienes un descuento en Isla Studio.";
    } else {
      txt.innerHTML = "<b>Registra tu fecha de nacimiento</b> y recibe un descuento en el mes de tu cumpleaños.";
      f.hidden = false;
    }
  }
  function firstName(n) { return String(n || "").trim().split(/\s+/)[0] || ""; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function confetti() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var cv = document.createElement("canvas"); cv.className = "confetti"; document.body.appendChild(cv);
    var x = cv.getContext("2d"), W = cv.width = innerWidth * devicePixelRatio, H = cv.height = innerHeight * devicePixelRatio;
    var cols = ["#8a4f3d", "#c98a72", "#ede4da", "#241f1c", "#b9785f"], ps = [];
    for (var i = 0; i < 120; i++) ps.push({ x: W / 2, y: H * .35, vx: (Math.random() - .5) * 18 * devicePixelRatio, vy: (Math.random() * -14 - 4) * devicePixelRatio, s: (4 + Math.random() * 6) * devicePixelRatio, c: cols[i % cols.length], r: Math.random() * 6 });
    var t0 = performance.now();
    (function f(t) {
      x.clearRect(0, 0, W, H);
      ps.forEach(function (p) { p.vy += .45 * devicePixelRatio; p.x += p.vx; p.y += p.vy; p.vx *= .99; p.r += .1; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); });
      if (t - t0 < 2600) requestAnimationFrame(f); else cv.remove();
    })(t0);
  }

  function afterStamp(res) {
    var c = res.client, st = res.stamp;
    if (st && st.ok) {
      render(c, c.visits);
      if (c.rewardAvailable) { toast("¡Quinta visita! Tu 50% de descuento ya está activo."); confetti(); msg(""); }
      else { toast("Sello sumado. Llevas " + c.visits + " de " + META + " visitas."); msg(""); }
    } else {
      render(c);
      if (st && st.reason === "today") msg("Ya registraste tu visita de hoy. Vuelve en tu próxima cita para sumar otro sello.", true);
      else if (st && st.reason === "reward") msg("Ya completaste tus 5 visitas. Usa tu cupón de 50% en tu próxima compra y empieza una tarjeta nueva.", true);
    }
    cleanURL();
  }
  function cleanURL() { if (fromQR) { fromQR = false; history.replaceState(null, "", location.pathname); } }
  function fail(e) { console.warn(e); msg("No pudimos conectar. Revisa tu internet e inténtalo de nuevo."); }

  function open(phone) {
    return S.get(phone).then(function (r) {
      if (!r.ok || !r.client) return null;
      localStorage.setItem(MY, r.client.phone);
      if (fromQR) return S.stamp(r.client.phone, r.client.lastService).then(afterStamp).then(function () { return true; });
      render(r.client); return true;
    });
  }

  // registro
  $("fRegister").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, phone = S.normPhone(f.phone.value), email = f.email.value.trim(), ok = true;
    $("ePhone").hidden = S.validPhone(phone); if (!S.validPhone(phone)) ok = false;
    var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email); $("eEmail").hidden = emailOk; if (!emailOk) ok = false;
    var bd = S.readBday($("rBday"), $("rBmon")); $("eBday").hidden = !bd.error; if (bd.error) ok = false;
    if (!f.name.value.trim()) { f.name.focus(); return; }
    if (!ok) return;
    var b = $("bRegister"); b.disabled = true; b.textContent = "Activando…";
    S.register({ name: f.name.value, phone: phone, email: email, optin: f.optin.checked, service: f.service.value, birthday: bd.value, stamp: fromQR }).then(function (r) {
      if (!r.ok) { $("ePhone").hidden = false; return; }
      localStorage.setItem(MY, r.client.phone);
      if (fromQR) afterStamp(r);
      else { render(r.client); toast(r.isNew ? "¡Listo! Tu tarjeta está activa." : "Encontramos tu tarjeta."); msg(r.isNew ? "Tu tarjeta está activa. En tu próxima cita escanea el QR del estudio para sumar tu primer sello." : "", true); }
      scrollTo({ top: 0, behavior: "smooth" });
    }).catch(fail).finally(function () { b.disabled = false; b.textContent = "Activar mi tarjeta"; });
  });

  // buscar
  $("fLookup").addEventListener("submit", function (e) {
    e.preventDefault();
    var p = S.normPhone($("lPhone").value), er = $("eLookup");
    if (!S.validPhone(p)) { er.textContent = "Revisa tu número: debe tener 9 dígitos y empezar con 9."; er.hidden = false; return; }
    var b = $("bLookup"); b.disabled = true;
    open(p).then(function (found) {
      if (!found) { er.textContent = "No encontramos una tarjeta con ese número. Actívala aquí abajo."; er.hidden = false; $("rPhone").value = p; }
      else { er.hidden = true; scrollTo({ top: 0, behavior: "smooth" }); }
    }).catch(fail).finally(function () { b.disabled = false; });
  });

  // guardar cumpleaños desde la tarjeta (clientas que se registraron sin él)
  $("fBday").addEventListener("submit", function (e) {
    e.preventDefault();
    var bd = S.readBday($("bDay"), $("bMon"));
    if (bd.error || !bd.value || !current) { $("eBd2").hidden = false; return; }
    $("eBd2").hidden = true;
    var b = $("bBday"); b.disabled = true;
    S.register({ phone: current.phone, birthday: bd.value }).then(function (r) {
      if (r.ok && r.client && r.client.birthday) { render(r.client); toast("Listo, guardamos tu cumpleaños."); }
      else msg("Todavía no pudimos guardar tu cumpleaños. Inténtalo de nuevo más tarde.");
    }).catch(fail).finally(function () { b.disabled = false; });
  });

  document.querySelectorAll("[data-go]").forEach(function (a) {
    a.addEventListener("click", function () { show(a.dataset.go === "lookup" ? "vLookup" : "vRegister"); msg(""); });
  });
  $("bSwitch").addEventListener("click", function () { localStorage.removeItem(MY); render(null); resetTitle(); $("rewardNote").hidden = false; show("vLookup"); msg(""); });

  // inicio
  S.fillBday($("rBday"), $("rBmon")); S.fillBday($("bDay"), $("bMon"));
  renderStamps(0);
  if (fromQR) $("regLead").textContent = "Estás en el estudio: activa tu tarjeta y te sumamos tu primera visita de hoy.";
  var mine = localStorage.getItem(MY);
  if (mine) open(mine).then(function (found) { if (!found) { localStorage.removeItem(MY); show("vRegister"); } }).catch(function (e) { fail(e); show("vRegister"); });
  else show("vRegister");
})();
