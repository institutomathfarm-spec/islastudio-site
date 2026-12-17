/* Isla Studio · panel del estudio */
(function () {
  var S = window.IslaStore, C = window.ISLA_CONFIG, META = S.META;
  var $ = function (id) { return document.getElementById(id); };
  var all = [], pend = [], seen = null, timer = null, pendSig = null, feats = {}, loadedOnce = false;
  /* DESCUENTO (v6): por defecto del estudio (defD) y propio de cada clienta (c.discount vacío = usa el del estudio). */
  var defD = 50, discSupported = !S.remote, rdPhone = null, rdChoice = 50;
  function dflt(c) { return c ? (S.normDiscount(c.discount) || defD) : defD; }          // descuento configurado
  function eff(c) { return c ? (S.normDiscount(c.effectiveDiscount) || dflt(c)) : defD; } // el que muestra su tarjeta
  var OLD_MSG = "El sistema de Google Sheets todavía no está actualizado para cambiar el descuento. Se mantiene 50% hasta que se active la nueva versión.";
  function unsupported(r) { return r && (r.reason === "action" || r.reason === "phone"); }
  function drawDisc() {
    document.querySelectorAll("#discPills .pill").forEach(function (b) { b.setAttribute("aria-pressed", +b.dataset.disc === defD ? "true" : "false"); b.disabled = !discSupported; });
    document.querySelectorAll("[data-disc-def]").forEach(function (e) { e.textContent = defD + "%"; });
    $("discBar").classList.toggle("is-old", !discSupported);
    var nd = $("nDisc"); if (nd) nd.options[0].textContent = "Por defecto (" + defD + "%)";
    if (!discSupported) { $("discNote").textContent = OLD_MSG; $("discNote").hidden = false; }
  }
  $("discPills").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-disc]"); if (!b) return;
    var n = +b.dataset.disc; if (n === defD) return;
    if (!discSupported) { $("discNote").textContent = OLD_MSG; $("discNote").hidden = false; return; }
    if (!confirm("¿Cambiar el descuento por defecto a " + n + "%? Las clientas sin descuento propio verán " + n + "% en su tarjeta.")) return;
    $("discPills").querySelectorAll("button").forEach(function (k) { k.disabled = true; });
    S.setDefaultDiscount(n).then(function (r) {
      if (r.ok) { defD = S.normDiscount(r.defaultDiscount) || n; all.forEach(function (c) { if (!S.normDiscount(c.discount)) c.effectiveDiscount = defD; }); toast("Descuento por defecto: " + defD + "%."); draw(); }
      else if (unsupported(r)) { discSupported = false; toast(OLD_MSG); }
      else if (r.reason === "pin" || r.reason === "locked") toast(pinMsg(r));
      else toast("No se pudo guardar el descuento.");
    }).catch(function () { toast("No se pudo conectar."); }).then(drawDisc);
  });
  function discSelect(c) {
    var own = S.normDiscount(c.discount) || "";
    return '<select class="dsel' + (own ? " is-own" : "") + '" data-disc-p="' + esc(c.phone) + '" aria-label="Descuento de ' + esc(c.name) + '"' + (discSupported ? "" : ' title="Se activa al actualizar el sistema en Google"') + (discSupported ? "" : " disabled") + ">" +
      '<option value=""' + (own ? "" : " selected") + ">Por defecto (" + defD + "%)</option>" +
      S.DISCOUNTS.map(function (d) { return '<option value="' + d + '"' + (own === d ? " selected" : "") + ">" + d + "%</option>"; }).join("") + "</select>";
  }
  $("rows").addEventListener("change", function (e) {
    var s = e.target.closest("select[data-disc-p]"); if (!s) return;
    var c = all.find(function (x) { return x.phone === s.dataset.discP; }); if (!c) return;
    var v = s.value;
    if (!discSupported) { toast(OLD_MSG); draw(); return; }
    s.disabled = true;
    S.setClientDiscount(c.phone, v).then(function (r) {
      if (r.ok) { replace(r.client); toast(v ? "Descuento de " + c.name + ": " + v + "%." : c.name + " usa el descuento por defecto (" + defD + "%)."); }
      else if (unsupported(r)) { discSupported = false; toast(OLD_MSG); draw(); drawDisc(); }
      else if (r.reason === "pin" || r.reason === "locked") { toast(pinMsg(r)); draw(); }
      else { toast(r.reason === "discount" ? "Ese descuento no es válido." : "No se pudo guardar el descuento."); draw(); }
    }).catch(function () { toast("No se pudo conectar."); draw(); });
  });
  // Canje: ventana para confirmar el descuento que se aplica
  function openRedeem(c) {
    rdPhone = c.phone; rdChoice = eff(c);
    $("rdWhat").innerHTML = "<b>" + esc(c.name) + "</b> completó sus 5 visitas (código <span style=\"font-family:ui-monospace,monospace\">" + esc(c.rewardCode) + "</span>). Su tarjeta vuelve a 0/" + META + ".";
    var own = S.normDiscount(c.discount);
    $("rdHint").textContent = own ? "Esta clienta tiene un descuento propio de " + own + "%." : "Esta clienta usa el descuento por defecto del estudio (" + defD + "%).";
    $("rdNote").hidden = discSupported; $("rdNote").textContent = "El sistema de Google Sheets todavía no anota el descuento del canje; se registrará como antes.";
    drawRd(); $("dRedeem").hidden = false; setTimeout(function () { $("rdOk").focus(); }, 50);
  }
  function drawRd() { $("rdPills").querySelectorAll(".pill").forEach(function (b) { b.setAttribute("aria-checked", +b.dataset.disc === rdChoice ? "true" : "false"); }); $("rdOk").textContent = "Canjear " + rdChoice + "%"; }
  $("rdPills").addEventListener("click", function (e) { var b = e.target.closest("button[data-disc]"); if (b) { rdChoice = +b.dataset.disc; drawRd(); } });
  $("rdCancel").addEventListener("click", function () { $("dRedeem").hidden = true; rdPhone = null; });
  $("rdOk").addEventListener("click", function () {
    var c = all.find(function (x) { return x.phone === rdPhone; }); if (!c) { $("dRedeem").hidden = true; return; }
    var chosen = rdChoice; $("rdOk").disabled = true;
    S.redeem(c.phone, discSupported ? chosen : undefined).then(function (r) {
      if (!r.ok && r.reason === "discount" && discSupported) {   // backend anterior que no acepta el descuento: canje normal
        discSupported = false; return S.redeem(c.phone).then(function (r2) { if (r2.ok) r2.oldBackend = true; return r2; });
      }
      return r;
    }).then(function (r) {
      $("rdOk").disabled = false;
      if (!r.ok) { toast(r.reason === "noreward" ? "Esa clienta ya no tiene un premio por canjear." : "No se pudo guardar."); load(true); $("dRedeem").hidden = true; return; }
      $("dRedeem").hidden = true; rdPhone = null; replace(r.client);
      var got = S.normDiscount(r.discount);
      toast("Premio canjeado" + (got ? " con " + got + "% de descuento" : "") + ". Tarjeta nueva para " + c.name + ".");
    }).catch(function () { $("rdOk").disabled = false; toast("No se pudo conectar."); });
  });
  function promoOf(c) { return feats.promos ? !!c.promo : !!c.optin; }
  function promoTag(c) {
    if (!promoOf(c)) return ' <span class="tag" title="No aceptó promociones">sin promos</span>';
    return feats.promos ? ' <span class="tag tag--gift" title="Aceptó recibir promociones' + (c.promoAt ? ' el ' + fmtDate(c.promoAt) : '') + '">promos ✓</span>' : '';
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmtPhone(p) { return String(p || "").replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3"); }
  function fmtDate(s) {
    if (!s) return "—";
    var d = String(s).slice(0, 10).split("-"), m = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
    return +d[2] + " " + m[+d[1] - 1] + " " + d[0];
  }
  var tt;
  function toast(t) { $("toastTxt").textContent = t; $("toast").classList.add("is-on"); clearTimeout(tt); tt = setTimeout(function () { $("toast").classList.remove("is-on"); }, 3200); }

  // PIN: lo valida el servidor (propiedad ADMIN_PIN de Apps Script). En modo local solo hay un PIN de pruebas.
  function pinMsg(r) { return r && r.reason === "locked" ? "Demasiados intentos. Espera unos minutos e inténtalo otra vez." : "PIN incorrecto."; }
  function enter() { $("gate").hidden = true; $("app").hidden = false; load(); clearInterval(timer); timer = setInterval(function () { if (!document.hidden) load(true); }, C.REFRESH_MS || 30000); }
  $("fPin").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("pin").value.trim();
    if (S.remote) {
      sessionStorage.setItem("isla_admin_pin", v);
      S.list().then(function (r) {
        if (r.ok) { enter(); }
        else { $("pinErr").textContent = pinMsg(r); sessionStorage.removeItem("isla_admin_pin"); $("pin").value = ""; }
      }).catch(function () { $("pinErr").textContent = "No se pudo conectar con Google Sheets."; sessionStorage.removeItem("isla_admin_pin"); });
    } else if (v === S.LOCAL_PIN) { sessionStorage.setItem("isla_admin_pin", v); enter(); }
    else { $("pinErr").textContent = "PIN incorrecto."; $("pin").value = ""; }
  });
  $("bLogout").addEventListener("click", function () { sessionStorage.removeItem("isla_admin_pin"); location.reload(); });
  if (sessionStorage.getItem("isla_admin_pin") && (S.remote || sessionStorage.getItem("isla_admin_pin") === S.LOCAL_PIN)) enter();

  // estado de conexión
  $("status").classList.toggle("is-live", S.remote);
  $("statusTxt").textContent = S.remote ? "Conectado a Google Sheets" : "Modo local · conectar Google Sheets";
  $("setupState").textContent = S.remote ? "Conectado: cada visita se guarda en tu Google Sheet." : "Aún no está conectado. Los datos se guardan solo en este navegador.";
  $("setupState").className = "notice" + (S.remote ? " notice--ok" : "");
  if (C.SHEET_URL) { $("sheetA").href = C.SHEET_URL; $("sheetLink").innerHTML = '<a href="' + esc(C.SHEET_URL) + '" target="_blank" rel="noopener">Abrir Google Sheet</a>'; }
  $("status").addEventListener("click", function () { $("dSetup").hidden = false; });
  document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", function () { b.closest(".drawer").hidden = true; }); });
  document.querySelectorAll(".drawer").forEach(function (d) { d.addEventListener("click", function (e) { if (e.target === d) d.hidden = true; }); });
  addEventListener("keydown", function (e) { if (e.key === "Escape") document.querySelectorAll(".drawer").forEach(function (d) { d.hidden = true; }); });

  window.IslaAdmin = { clients: function () { return all; }, features: function () { return feats; }, loaded: function () { return loadedOnce; }, toast: toast, esc: esc, fmtPhone: fmtPhone, fmtDate: fmtDate };

  function load(quiet) {
    return S.list().then(function (r) {
      if (!r.ok) {
        if (r.reason === "pin" || r.reason === "locked") { sessionStorage.removeItem("isla_admin_pin"); toast(pinMsg(r)); setTimeout(function () { location.reload(); }, 1200); }
        return;
      }
      all = r.clients || []; pend = r.pending || []; feats = r.features || {}; loadedOnce = true;
      defD = S.normDiscount(r.defaultDiscount) || 50; discSupported = !S.remote || !!feats.discount; drawDisc();
      var ids = pend.map(function (x) { return x.id; });
      if (seen && ids.some(function (id) { return seen.indexOf(id) < 0; })) toast("Nueva visita por confirmar.");
      seen = ids; draw();
      $("syncTxt").textContent = "Actualizado " + new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", timeZone: "America/Lima" }) + " · se actualiza sola cada 30 s";
    }).catch(function () { if (!quiet) toast("No se pudo cargar el registro."); else $("syncTxt").textContent = "Sin conexión · reintentando…"; });
  }

  // Visitas por confirmar
  function drawPending() {
    var t = S.limaDate();
    $("pendN").textContent = pend.length; $("pending").classList.toggle("is-empty", !pend.length);
    $("pendEmpty").hidden = pend.length > 0;
    document.title = (pend.length ? "(" + pend.length + ") " : "") + "Panel del estudio · Tarjeta de fidelidad | Isla Studio";
    var sig = pend.map(function (x) { return x.id + ":" + ((all.find(function (k) { return k.phone === x.phone; }) || {}).visits); }).join("|");
    if (sig === pendSig) return;   // sin cambios: no se vuelve a dibujar (así un clic nunca se pierde en un refresco)
    pendSig = sig;
    $("pendList").innerHTML = pend.slice().sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); }).map(function (x) {
      var c = all.find(function (k) { return k.phone === x.phone; }) || {}, cnt = c.visits != null ? c.visits : 0;
      var when = String(x.at).slice(11, 16) + (x.date && x.date !== t ? " · " + fmtDate(x.date) : "");
      return '<li data-id="' + esc(x.id) + '">' +
        "<div><b>" + esc(x.name || c.name || "Sin nombre") + '</b><small>Lleva ' + cnt + "/" + META + (c.rewardAvailable ? " · tiene premio sin canjear" : " visitas") + "</small></div>" +
        '<div><a href="https://wa.me/51' + esc(x.phone) + '" target="_blank" rel="noopener">' + fmtPhone(x.phone) + "</a></div>" +
        '<div><span class="svc">' + esc(x.service || "—") + "</span><small>" + esc(when) + "</small></div>" +
        '<div class="acts"><button class="btn btn--sm" data-pa="confirm" data-id="' + esc(x.id) + '">Confirmar</button>' +
        '<button class="btn btn--sm btn--ghost" data-pa="reject" data-id="' + esc(x.id) + '">Rechazar</button></div></li>';
    }).join("");
  }
  $("pendList").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-pa]"); if (!b) return;
    var id = b.dataset.id, a = b.dataset.pa, x = pend.find(function (q) { return q.id === id; }); if (!x) return;
    if (a === "reject" && !confirm("¿Rechazar la visita de " + x.name + "? No se suma el sello.")) return;
    var row = b.closest("li"); row.querySelectorAll("button").forEach(function (k) { k.disabled = true; });
    (a === "confirm" ? S.confirm(id) : S.reject(id)).then(function (r) {
      if (r.ok) {
        pend = pend.filter(function (q) { return q.id !== id; }); seen = pend.map(function (q) { return q.id; });
        replace(r.client);
        toast(a === "confirm" ? (r.client.rewardAvailable ? x.name + " completó su tarjeta: " + eff(r.client) + "% disponible." : "Visita confirmada: " + x.name + " lleva " + r.client.visits + "/" + META + ".") : "Visita rechazada.");
      } else if (r.reason === "resolved" || r.reason === "norequest") { toast("Esa visita ya estaba resuelta."); load(true); }
      else if (r.reason === "reward") { toast(x.name + " tiene un premio sin canjear. Canjéalo primero y luego confirma."); row.querySelectorAll("button").forEach(function (k) { k.disabled = false; }); }
      else if (r.reason === "pin" || r.reason === "locked") { toast(pinMsg(r)); }
      else { toast("No se pudo guardar."); row.querySelectorAll("button").forEach(function (k) { k.disabled = false; }); }
    }).catch(function () { toast("No se pudo conectar."); row.querySelectorAll("button").forEach(function (k) { k.disabled = false; }); });
  });
  $("bRefresh").addEventListener("click", function () { load(); });

  function draw() {
    drawPending();
    if (window.IslaAdmin && window.IslaAdmin.onData) window.IslaAdmin.onData();
    var q = $("q").value.trim().toLowerCase(), f = $("filter").value, mNow = S.limaMonth();
    var nBd = all.filter(function (c) { return S.bdayMonth(c.birthday) === mNow; }).length;
    $("optBday").textContent = "Cumpleaños este mes (" + nBd + ")";
    $("sClients").textContent = all.length;
    var visits = 0, ready = 0, red = 0;
    all.forEach(function (c) {
      visits += c.totalVisits != null ? +c.totalVisits : (c.history || []).filter(function (h) { return /^Visita (\(QR\)|\(confirmada\)|manual)/.test(h.action); }).length;
      if (c.rewardAvailable) ready++; red += +c.redemptions || 0;
    });
    $("sVisits").textContent = visits; $("sReady").textContent = ready; $("sRedeemed").textContent = red;
    var list = all.filter(function (c) {
      if (f === "gift" && !c.rewardAvailable) return false;
      if (f === "prog" && c.rewardAvailable) return false;
      if (f === "optin" && !promoOf(c)) return false;
      if (f === "bday" && S.bdayMonth(c.birthday) !== mNow) return false;
      return !q || [c.name, c.phone, c.email].join(" ").toLowerCase().indexOf(q.replace(/\s/g, "")) > -1 || String(c.name).toLowerCase().indexOf(q) > -1;
    }).sort(function (a, b) { return (b.rewardAvailable - a.rewardAvailable) || String(b.lastVisit || b.createdAt).localeCompare(String(a.lastVisit || a.createdAt)); });
    $("empty").hidden = all.length > 0;
    $("rows").innerHTML = list.map(function (c) {
      var dots = ""; for (var i = 1; i <= META; i++) dots += '<i class="' + (i <= c.visits ? "on" : "") + '"></i>';
      var bdNow = S.bdayMonth(c.birthday) === mNow;
      return "<tr" + (bdNow ? ' class="bd-now"' : "") + ">" +
        '<td class="nm">' + esc(c.name) + "</td>" +
        '<td><a href="https://wa.me/51' + esc(c.phone) + '" target="_blank" rel="noopener" title="Escribir por WhatsApp">' + fmtPhone(c.phone) + "</a></td>" +
        "<td>" + (c.email ? '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>" : "—") + promoTag(c) + "</td>" +
        "<td style=\"white-space:nowrap\">" + (c.birthday ? esc(S.bdayShort(c.birthday)) + (bdNow ? ' <span class="tag tag--bd">Este mes</span>' : "") : '<span style="color:var(--espresso-2)">—</span>') + "</td>" +
        '<td style="white-space:nowrap"><span class="dots">' + dots + "</span>" + c.visits + "/" + META + "</td>" +
        '<td class="dcell">' + discSelect(c) + "</td>" +
        "<td>" + fmtDate(c.lastVisit) + (c.lastService ? '<br><span style="color:var(--muted);font-size:12px">' + esc(c.lastService) + "</span>" : "") + "</td>" +
        "<td>" + (c.rewardAvailable ? '<span class="tag tag--gift">' + eff(c) + '% disponible</span><br><span style="font-size:12px;font-family:ui-monospace,monospace">' + esc(c.rewardCode) + "</span>" : '<span class="tag">En progreso</span>') + "</td>" +
        "<td>" + (c.redemptions || 0) + "</td>" +
        '<td><div class="acts">' +
        '<button class="btn btn--sm" data-a="plus" data-p="' + esc(c.phone) + '"' + (c.rewardAvailable ? " disabled title=\"Canjea el premio primero\"" : "") + ">+1 visita</button>" +
        '<button class="btn btn--sm btn--ghost" data-a="minus" data-p="' + esc(c.phone) + '"' + (c.visits ? "" : " disabled") + ' aria-label="Quitar una visita">−1</button>' +
        (c.rewardAvailable ? '<button class="btn btn--sm" style="background:var(--accent);border-color:var(--accent)" data-a="redeem" data-p="' + esc(c.phone) + '">Canjear</button>' : "") +
        (feats.promos ? '<button class="btn btn--sm btn--ghost" data-a="consent" data-p="' + esc(c.phone) + '" title="' + (c.promo ? "Dejar de enviarle promociones" : "Marcar que aceptó recibir promociones") + '">' + (c.promo ? "Quitar promos" : "Acepta promos") + "</button>" : "") +
        "</div></td></tr>";
    }).join("");
  }
  S.fillBday($("nBd"), $("nBm"));
  $("q").addEventListener("input", draw); $("filter").addEventListener("change", draw);

  function replace(c) { var i = all.findIndex(function (x) { return x.phone === c.phone; }); if (i > -1) all[i] = c; else all.push(c); draw(); }
  $("rows").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-a]"); if (!b) return;
    var p = b.dataset.p, a = b.dataset.a, c = all.find(function (x) { return x.phone === p; });
    if (a === "redeem") { openRedeem(c); return; }
    if (a === "minus" && !confirm("¿Quitar una visita a " + c.name + "?")) return;
    if (a === "consent" && !confirm(c.promo ? "¿Dejar de enviarle promociones a " + c.name + "?" : "¿Confirmas que " + c.name + " aceptó recibir promociones por WhatsApp y correo? Se guarda la fecha de hoy.")) return;
    b.disabled = true;
    var job = a === "plus" ? S.adjust(p, 1) : a === "minus" ? S.adjust(p, -1) : S.consent(p, !c.promo);
    job.then(function (r) {
      if (!r.ok) { toast("No se pudo guardar."); b.disabled = false; return; }
      replace(r.client);
      toast(a === "consent" ? (r.client.promo || r.client.optin && !feats.promos ? c.name + " ahora recibe promociones." : c.name + " ya no recibe promociones.") : a === "plus" ? (r.client.rewardAvailable ? c.name + " completó su tarjeta: " + eff(r.client) + "% disponible." : "Visita sumada a " + c.name + ".") : a === "minus" ? "Visita quitada." : "Premio canjeado. Tarjeta nueva para " + c.name + ".");
    }).catch(function () { toast("No se pudo conectar."); b.disabled = false; });
  });

  $("bNew").addEventListener("click", function () { $("dNew").hidden = false; setTimeout(function () { $("nName").focus(); }, 50); });
  $("fNew").addEventListener("submit", function (e) {
    e.preventDefault(); var f = e.target, p = S.normPhone(f.phone.value);
    if (!f.name.value.trim()) { f.name.focus(); return; }
    if (!S.validPhone(p)) { $("nErr").hidden = false; return; } $("nErr").hidden = true;
    var bd = S.readBday($("nBd"), $("nBm")); $("nBdErr").hidden = !bd.error; if (bd.error) return;
    var payload = { name: f.name.value, phone: p, email: f.email.value, service: f.service.value, optin: f.promos.checked, promos: f.promos.checked, stamp: f.stamp.checked, birthday: bd.value, source: "admin" };
    if (discSupported && $("nDisc").value) payload.discount = +$("nDisc").value;
    S.register(payload).then(function (r) {
      if (!r.ok) { toast("No se pudo guardar."); return; }
      replace(r.client); f.reset(); $("dNew").hidden = true; toast(r.isNew ? "Clienta registrada." : "Datos actualizados.");
    }).catch(function () { toast("No se pudo conectar."); });
  });

  $("bCsv").addEventListener("click", function () {
    var head = ["Nombre", "Teléfono", "WhatsApp", "Correo", "Cumpleaños", "Acepta promociones", "Visitas", "Descuento", "Estado", "Código premio", "Canjes", "Última visita", "Último servicio", "Fecha registro"];
    var q = function (v) { v = String(v == null ? "" : v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [head.join(",")].concat(all.map(function (c) {
      return [c.name, "+51 " + fmtPhone(c.phone), "https://wa.me/51" + c.phone, c.email, c.birthday || "", promoOf(c) ? "Sí" : "No", c.visits + "/" + META, eff(c) + "%" + (S.normDiscount(c.discount) ? "" : " (por defecto)"), c.rewardAvailable ? eff(c) + "% disponible" : "En progreso", c.rewardCode || "", c.redemptions || 0, c.lastVisit || "", c.lastService || "", c.createdAt || ""].map(q).join(",");
    }));
    var blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "isla-studio-clientas-" + S.limaDate() + ".csv";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast("CSV descargado (" + all.length + " clientas).");
  });
})();
