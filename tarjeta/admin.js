/* Isla Studio · panel del estudio */
(function () {
  var S = window.IslaStore, C = window.ISLA_CONFIG, META = S.META;
  var $ = function (id) { return document.getElementById(id); };
  var all = [];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmtPhone(p) { return String(p || "").replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3"); }
  function fmtDate(s) {
    if (!s) return "—";
    var d = String(s).slice(0, 10).split("-"), m = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
    return +d[2] + " " + m[+d[1] - 1] + " " + d[0];
  }
  var tt;
  function toast(t) { $("toastTxt").textContent = t; $("toast").classList.add("is-on"); clearTimeout(tt); tt = setTimeout(function () { $("toast").classList.remove("is-on"); }, 3200); }

  // PIN
  function enter() { $("gate").hidden = true; $("app").hidden = false; load(); }
  $("fPin").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("pin").value.trim();
    if (S.remote) {
      sessionStorage.setItem("isla_admin_pin", v);
      S.list().then(function (r) { if (r.ok) { all = r.clients; enter(); } else { $("pinErr").textContent = "PIN incorrecto."; sessionStorage.removeItem("isla_admin_pin"); } })
        .catch(function () { $("pinErr").textContent = "No se pudo conectar con Google Sheets."; });
    } else if (v === String(C.ADMIN_PIN)) { sessionStorage.setItem("isla_admin_pin", v); enter(); }
    else { $("pinErr").textContent = "PIN incorrecto."; $("pin").value = ""; }
  });
  $("bLogout").addEventListener("click", function () { sessionStorage.removeItem("isla_admin_pin"); location.reload(); });
  if (sessionStorage.getItem("isla_admin_pin") && (S.remote || sessionStorage.getItem("isla_admin_pin") === String(C.ADMIN_PIN))) enter();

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

  function load() { return S.list().then(function (r) { if (r.ok) { all = r.clients || []; draw(); } }).catch(function () { toast("No se pudo cargar el registro."); }); }

  function draw() {
    var q = $("q").value.trim().toLowerCase(), f = $("filter").value, mNow = S.limaMonth();
    var nBd = all.filter(function (c) { return S.bdayMonth(c.birthday) === mNow; }).length;
    $("optBday").textContent = "Cumpleaños este mes (" + nBd + ")";
    $("sClients").textContent = all.length;
    var visits = 0, ready = 0, red = 0;
    all.forEach(function (c) {
      visits += c.totalVisits != null ? +c.totalVisits : (c.history || []).filter(function (h) { return /^Visita (\(QR\)|manual)/.test(h.action); }).length;
      if (c.rewardAvailable) ready++; red += +c.redemptions || 0;
    });
    $("sVisits").textContent = visits; $("sReady").textContent = ready; $("sRedeemed").textContent = red;
    var list = all.filter(function (c) {
      if (f === "gift" && !c.rewardAvailable) return false;
      if (f === "prog" && c.rewardAvailable) return false;
      if (f === "optin" && !c.optin) return false;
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
        "<td>" + (c.email ? '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a>" : "—") + (c.optin ? "" : ' <span class="tag" title="No acepta promociones">sin promos</span>') + "</td>" +
        "<td style=\"white-space:nowrap\">" + (c.birthday ? esc(S.bdayShort(c.birthday)) + (bdNow ? ' <span class="tag tag--bd">Este mes</span>' : "") : '<span style="color:var(--espresso-2)">—</span>') + "</td>" +
        '<td style="white-space:nowrap"><span class="dots">' + dots + "</span>" + c.visits + "/" + META + "</td>" +
        "<td>" + fmtDate(c.lastVisit) + (c.lastService ? '<br><span style="color:var(--muted);font-size:12px">' + esc(c.lastService) + "</span>" : "") + "</td>" +
        "<td>" + (c.rewardAvailable ? '<span class="tag tag--gift">50% disponible</span><br><span style="font-size:12px;font-family:ui-monospace,monospace">' + esc(c.rewardCode) + "</span>" : '<span class="tag">En progreso</span>') + "</td>" +
        "<td>" + (c.redemptions || 0) + "</td>" +
        '<td><div class="acts">' +
        '<button class="btn btn--sm" data-a="plus" data-p="' + esc(c.phone) + '"' + (c.rewardAvailable ? " disabled title=\"Canjea el premio primero\"" : "") + ">+1 visita</button>" +
        '<button class="btn btn--sm btn--ghost" data-a="minus" data-p="' + esc(c.phone) + '"' + (c.visits ? "" : " disabled") + ' aria-label="Quitar una visita">−1</button>' +
        (c.rewardAvailable ? '<button class="btn btn--sm" style="background:var(--accent);border-color:var(--accent)" data-a="redeem" data-p="' + esc(c.phone) + '">Canjear 50%</button>' : "") +
        "</div></td></tr>";
    }).join("");
  }
  S.fillBday($("nBd"), $("nBm"));
  $("q").addEventListener("input", draw); $("filter").addEventListener("change", draw);

  function replace(c) { var i = all.findIndex(function (x) { return x.phone === c.phone; }); if (i > -1) all[i] = c; else all.push(c); draw(); }
  $("rows").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-a]"); if (!b) return;
    var p = b.dataset.p, a = b.dataset.a, c = all.find(function (x) { return x.phone === p; });
    if (a === "redeem" && !confirm("¿Canjear el 50% de " + c.name + " (código " + c.rewardCode + ")? Su tarjeta vuelve a 0/" + META + ".")) return;
    if (a === "minus" && !confirm("¿Quitar una visita a " + c.name + "?")) return;
    b.disabled = true;
    var job = a === "plus" ? S.adjust(p, 1) : a === "minus" ? S.adjust(p, -1) : S.redeem(p);
    job.then(function (r) {
      if (!r.ok) { toast("No se pudo guardar."); b.disabled = false; return; }
      replace(r.client);
      toast(a === "plus" ? (r.client.rewardAvailable ? c.name + " completó su tarjeta: 50% disponible." : "Visita sumada a " + c.name + ".") : a === "minus" ? "Visita quitada." : "Premio canjeado. Tarjeta nueva para " + c.name + ".");
    }).catch(function () { toast("No se pudo conectar."); b.disabled = false; });
  });

  $("bNew").addEventListener("click", function () { $("dNew").hidden = false; setTimeout(function () { $("nName").focus(); }, 50); });
  $("fNew").addEventListener("submit", function (e) {
    e.preventDefault(); var f = e.target, p = S.normPhone(f.phone.value);
    if (!f.name.value.trim()) { f.name.focus(); return; }
    if (!S.validPhone(p)) { $("nErr").hidden = false; return; } $("nErr").hidden = true;
    var bd = S.readBday($("nBd"), $("nBm")); $("nBdErr").hidden = !bd.error; if (bd.error) return;
    S.register({ name: f.name.value, phone: p, email: f.email.value, service: f.service.value, optin: f.optin.checked, stamp: f.stamp.checked, birthday: bd.value, source: "admin" }).then(function (r) {
      if (!r.ok) { toast("No se pudo guardar."); return; }
      replace(r.client); f.reset(); $("dNew").hidden = true; toast(r.isNew ? "Clienta registrada." : "Datos actualizados.");
    }).catch(function () { toast("No se pudo conectar."); });
  });

  $("bCsv").addEventListener("click", function () {
    var head = ["Nombre", "Teléfono", "WhatsApp", "Correo", "Cumpleaños", "Acepta promociones", "Visitas", "Estado", "Código premio", "Canjes", "Última visita", "Último servicio", "Fecha registro"];
    var q = function (v) { v = String(v == null ? "" : v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [head.join(",")].concat(all.map(function (c) {
      return [c.name, "+51 " + fmtPhone(c.phone), "https://wa.me/51" + c.phone, c.email, c.birthday || "", c.optin ? "Sí" : "No", c.visits + "/" + META, c.rewardAvailable ? "50% disponible" : "En progreso", c.rewardCode || "", c.redemptions || 0, c.lastVisit || "", c.lastService || "", c.createdAt || ""].map(q).join(",");
    }));
    var blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "isla-studio-clientas-" + S.limaDate() + ".csv";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast("CSV descargado (" + all.length + " clientas).");
  });
})();
