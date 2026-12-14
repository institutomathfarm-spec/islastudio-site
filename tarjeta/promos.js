/* Isla Studio · panel · sección Promociones (correo y WhatsApp a clientas que aceptaron) */
(function () {
  var A = window.IslaAdmin, S = window.IslaStore, P = window.IslaPromos;
  if (!A || !S || !P) return;
  var $ = function (id) { return document.getElementById(id); };
  var esc = A.esc, DRAFT = "isla_promo_borrador";
  var camps = [], info = { quota: null, queue: 0, trigger: null }, isOpen = false, busy = false, waState = null, loaded = false;

  function supported() { return !!(S.remote && A.features().promos); }
  function plural(n, a, b) { return n === 1 ? a : b; }
  function form() { return { title: $("pTitle").value.trim(), message: $("pMsg").value.trim(), imageUrl: $("pImg").value.trim(), validUntil: $("pValid").value, segment: $("pSeg").value }; }
  function today() { return S.limaDate(); }
  function problem(p) {
    if (!p.title) return "Escribe un título.";
    if (!p.message) return "Escribe el mensaje.";
    if (p.imageUrl && !/^https:\/\/[^\s"'<>]+$/i.test(p.imageUrl)) return "La imagen debe ser un enlace que empiece con https://";
    if (p.validUntil && p.validUntil < today()) return "La vigencia ya pasó. Elige una fecha de hoy en adelante.";
    return "";
  }
  var ERR = {
    title: "Falta el título.", message: "Falta el mensaje.", segment: "Elige a quién se envía.", image: "El enlace de la imagen no es válido (debe empezar con https://).",
    valid: "La fecha de vigencia no es válida.", expired: "La vigencia ya pasó.", norecipients: "No hay clientas con consentimiento para esta promo.",
    pin: "PIN incorrecto.", locked: "Demasiados intentos. Espera unos minutos."
  };
  function errText(r) { return (r && ERR[r.reason]) || "No se pudo completar. Inténtalo de nuevo."; }

  /* ---------- abrir / cerrar ---------- */
  function setOpen(v) {
    isOpen = v; $("promoBody").hidden = !v; $("bPromoToggle").textContent = v ? "Cerrar" : "Abrir"; $("bPromoToggle").setAttribute("aria-expanded", v ? "true" : "false");
    if (v) { refreshInfo(); render(); }
  }
  $("bPromoToggle").addEventListener("click", function () { setOpen(!isOpen); });
  $("promo").querySelector(".promo__head").addEventListener("click", function (e) { if (e.target.closest("button, a")) return; setOpen(!isOpen); });
  var goPromo = document.getElementById("bGoPromo");
  if (goPromo) goPromo.addEventListener("click", function () { setOpen(true); $("promo").scrollIntoView({ behavior: "smooth", block: "start" }); });

  function refreshInfo() {
    if (!supported()) return Promise.resolve();
    return S.promoList().then(function (r) {
      if (!r || !r.ok) return;
      camps = r.campaigns || []; info = { quota: r.quota, queue: r.queue || 0, trigger: r.trigger }; loaded = true; renderHistory(); renderQueue();
    }).catch(function () {});
  }

  /* ---------- render ---------- */
  function pr(f) { return { title: f.title, message: f.message, imageUrl: f.imageUrl, validUntil: f.validUntil }; }
  var SAMPLE = { name: "Camila Rojas", phone: "987654321", visits: 3, rewardAvailable: false, email: "camila@correo.com", promo: true };
  function render() {
    var ok = supported();
    $("promoOff").hidden = ok;
    $("promoMain").hidden = !ok;
    var all = A.clients();
    if (!ok) {
      $("promoOff").innerHTML = !S.remote ? "<b>Promociones necesita Google Sheets.</b> Conecta el panel a tu hoja (toca «Modo local» arriba) para enviar promociones a tus clientas."
        : "<b>Promociones todavía no está activa.</b> Falta publicar la versión nueva del script de Google (Code.gs v5). Mientras tanto, el resto del panel funciona con normalidad. Pídele a tu asistente que lo active y vuelve a entrar.";
      $("promoSummary").textContent = "";
      return;
    }
    var td = today(), nOk = all.filter(function (c) { return c.promo; }).length;
    $("promoSummary").textContent = nOk + " de " + all.length + " clientas aceptaron recibir promociones";
    var f = form(), seg = f.segment;
    // opciones del segmento con su conteo
    Array.prototype.forEach.call($("pSeg").options, function (o) {
      var s = P.SEGMENTS.filter(function (x) { return x.id === o.value; })[0], n = P.recipients(o.value, all, td, "WhatsApp").list.length;
      o.textContent = s.label + " (" + n + ")";
    });
    var em = P.recipients(seg, all, td, "Correo"), wa = P.recipients(seg, all, td, "WhatsApp");
    $("pcEmail").textContent = em.list.length; $("pcWa").textContent = wa.list.length;
    $("pcNoMail").textContent = em.noEmail ? " · " + em.noEmail + " sin correo válido" : "";
    $("pcExcl").innerHTML = em.noConsent ? "<b>" + em.noConsent + "</b> " + plural(em.noConsent, "clienta de este grupo no aceptó", "clientas de este grupo no aceptaron") + " promociones y " + plural(em.noConsent, "queda excluida", "quedan excluidas") + "." : "Nadie queda excluida en este grupo.";
    // vista previa con una clienta del grupo
    var smp = wa.list[0] || em.list[0], isEx = !smp; smp = smp || SAMPLE;
    var p = pr(f), shown = { title: f.title || "Título de tu promo", message: f.message || "Aquí verás tu mensaje con el nombre de cada clienta.", imageUrl: f.imageUrl, validUntil: f.validUntil };
    $("pvWho").textContent = (isEx ? "Ejemplo: " : "Así lo verá ") + P.firstName(smp.name) + " · " + (smp.visits || 0) + " " + plural(smp.visits || 0, "sello", "sellos");
    $("pvSubj").textContent = P.fill(shown.title, smp);
    $("pvBody").textContent = P.waText(shown, smp).replace(/^\*(.*)\*\n\n/, "$1\n\n");
    var img = $("pvImg"); if (f.imageUrl && /^https:\/\//i.test(f.imageUrl)) { img.src = f.imageUrl; img.hidden = false; } else { img.hidden = true; img.removeAttribute("src"); }
    // botones
    var pb = problem(f), n = em.list.length;
    $("bPromoMail").textContent = "Enviar por correo a " + n + " " + plural(n, "clienta", "clientas");
    $("bPromoMail").disabled = busy || !!pb || n === 0;
    $("bPromoWa").textContent = "Preparar envío por WhatsApp (" + wa.list.length + ")";
    $("bPromoWa").disabled = busy || !!pb || wa.list.length === 0;
    $("pHint").textContent = pb || (n === 0 && wa.list.length === 0 ? "Nadie con consentimiento en este grupo. Marca «acepta promos» en la tabla de clientas cuando alguien lo diga en recepción." : "");
    renderHistory(); renderQueue();
  }
  function renderQueue() {
    var q = $("promoQueue");
    if (!info.queue) { q.hidden = true; return; }
    q.hidden = false;
    q.innerHTML = "<b>" + info.queue + " " + plural(info.queue, "correo", "correos") + " en cola.</b> " +
      (info.trigger === false ? "El envío automático no está instalado: usa «Continuar envío» cuando quieras mandar los que caben hoy. " : "Salen solos, por tandas, cuando hay cupo diario de Gmail. ") +
      '<button class="btn btn--sm btn--ghost" id="bQueueGo" type="button">Continuar envío</button>';
    $("bQueueGo").addEventListener("click", function () { continueMail(""); });
  }
  function renderHistory() {
    var ul = $("promoHist"); $("promoHistEmpty").hidden = camps.length > 0;
    if (!loaded && !camps.length) { $("promoHistEmpty").textContent = "Cargando historial…"; } else $("promoHistEmpty").textContent = "Todavía no has enviado promociones.";
    ul.innerHTML = camps.map(function (c) {
      var wa = c.channel === "WhatsApp", tot = c.total || 0;
      var stat = wa ? "<b>" + c.sent + "/" + tot + "</b> enviados por WhatsApp" : "<b>" + c.sent + "</b> enviados" + (c.pending ? " · " + c.pending + " en cola" : "") + (c.skipped ? " · " + c.skipped + " omitidos" : "") + (c.errors ? " · " + c.errors + " con error" : "");
      var act = wa ? '<button class="btn btn--sm btn--ghost" data-ph="wa" data-id="' + esc(c.id) + '">' + (c.sent < tot ? "Continuar lista" : "Ver lista") + "</button>" :
        (c.pending ? '<button class="btn btn--sm btn--ghost" data-ph="mail" data-id="' + esc(c.id) + '">Continuar envío</button>' : "");
      return '<li><div><b>' + esc(c.title) + "</b><small>" + esc(String(c.at).slice(0, 10).split("-").reverse().join("/")) + " · " + esc(c.segment) + "</small></div>" +
        '<div><span class="tag' + (wa ? "" : " tag--gift") + '">' + esc(c.channel) + "</span></div><div class=\"promo__stat\">" + stat + "<small>" + tot + " " + plural(tot, "destinataria", "destinatarias") + "</small></div><div class=\"acts\">" + act + "</div></li>";
    }).join("");
  }
  $("promoHist").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-ph]"); if (!b) return;
    if (b.dataset.ph === "wa") openWa(b.dataset.id); else continueMail(b.dataset.id);
  });

  /* ---------- formulario ---------- */
  function saveDraft() { try { sessionStorage.setItem(DRAFT, JSON.stringify(form())); } catch (e) {} }
  function loadDraft() {
    try { var d = JSON.parse(sessionStorage.getItem(DRAFT) || "null"); if (d) { $("pTitle").value = d.title || ""; $("pMsg").value = d.message || ""; $("pImg").value = d.imageUrl || ""; $("pValid").value = d.validUntil || ""; if (d.segment) $("pSeg").value = d.segment; } } catch (e) {}
  }
  $("pSeg").innerHTML = P.SEGMENTS.map(function (s) { return '<option value="' + s.id + '">' + esc(s.label) + "</option>"; }).join("");
  $("pValid").min = today();
  loadDraft();
  ["pTitle", "pMsg", "pImg", "pValid", "pSeg"].forEach(function (id) { $(id).addEventListener("input", function () { saveDraft(); render(); }); $(id).addEventListener("change", function () { saveDraft(); render(); }); });
  document.querySelectorAll("[data-ins]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = $("pMsg"), s = t.selectionStart == null ? t.value.length : t.selectionStart, e = t.selectionEnd == null ? s : t.selectionEnd, tag = b.dataset.ins;
      t.value = t.value.slice(0, s) + tag + t.value.slice(e); t.focus(); t.selectionStart = t.selectionEnd = s + tag.length; saveDraft(); render();
    });
  });
  $("fPromo").addEventListener("submit", function (e) { e.preventDefault(); });

  /* ---------- correo ---------- */
  var mailCtx = null;
  function setMail(stage) { ["mConfirm", "mProgress", "mDone"].forEach(function (id) { $(id).hidden = id !== stage; }); }
  $("bPromoMail").addEventListener("click", function () {
    var f = form(); if (problem(f)) return;
    var n = P.recipients(f.segment, A.clients(), today(), "Correo").list.length; if (!n) return;
    mailCtx = { p: f, n: n };
    var q = info.quota, rest = q != null ? Math.max(0, n - q) : 0, now = q != null ? Math.min(n, q) : n;
    $("mTitle").textContent = f.title;
    $("mCount").textContent = n;
    $("mWho").textContent = (P.SEGMENTS.filter(function (s) { return s.id === f.segment; })[0] || {}).label;
    $("mQuota").innerHTML = q == null ? "Se envía desde el Gmail del estudio (islaperuislaperu@gmail.com)." :
      "Se envía desde islaperuislaperu@gmail.com. Gmail deja enviar <b>" + q + "</b> correos más hoy" + (rest ? ": saldrán <b>" + now + "</b> ahora y los otros <b>" + rest + "</b> quedan en cola y salen solos cuando haya cupo." : ", así que saldrán todos hoy.");
    $("mOk").textContent = "Sí, enviar a " + n + " " + plural(n, "clienta", "clientas"); $("mOk").disabled = false;
    setMail("mConfirm"); $("dMail").hidden = false;
  });
  $("mCancel").addEventListener("click", function () { if (!busy) $("dMail").hidden = true; });
  function bar(done, total, label) {
    $("mBar").style.width = (total ? Math.min(100, done / total * 100) : 0) + "%"; $("mProgTxt").textContent = label;
  }
  $("mOk").addEventListener("click", function () {
    if (!mailCtx || busy) return;
    busy = true; $("mOk").disabled = true; setMail("mProgress"); bar(0, mailCtx.n, "Enviando… 0 de " + mailCtx.n); render();
    S.promoEmailSend(mailCtx.p, mailCtx.n).then(function (r) {
      if (!r.ok) { busy = false; render(); if (r.reason === "count") { setMail("mDone"); $("mDoneTxt").textContent = "Cambió el número de clientas (ahora son " + r.count + "). No se envió nada: revisa y vuelve a confirmar."; refreshInfo(); return; } setMail("mDone"); $("mDoneTxt").textContent = errText(r) + " No se envió nada."; return; }
      var st = { id: r.campaign.id, total: r.total, sent: r.sent, handled: r.sent + r.skipped + r.errors, errors: r.errors, skipped: r.skipped };
      return mailLoop(st, r);
    }).catch(function () { busy = false; setMail("mDone"); $("mDoneTxt").textContent = "Se cortó la conexión. Si ya se había creado el envío, lo que falte queda en cola (míralo en el historial y usa «Continuar envío»)."; refreshInfo(); render(); });
  });
  function mailLoop(st, r) {
    bar(st.handled, st.total, "Enviando… " + st.sent + " de " + st.total);
    if (r.pending > 0 && !r.quotaOut && (r.sent + r.skipped + r.errors) > 0) {
      return S.promoEmailContinue(st.id).then(function (x) {
        if (!x.ok) return finishMail(st, x, true);
        st.sent += x.sent; st.handled += x.sent + x.skipped + x.errors; st.errors += x.errors; st.skipped += x.skipped; return mailLoop(st, x);
      });
    }
    return finishMail(st, r);
  }
  function finishMail(st, r, broke) {
    busy = false; setMail("mDone");
    var rest = Math.max(0, st.total - st.handled);
    $("mDoneTxt").innerHTML = "<b>" + st.sent + " " + plural(st.sent, "correo enviado", "correos enviados") + "</b> de " + st.total + "." +
      (st.skipped ? " " + st.skipped + " omitidos (ya no aceptan o sin correo)." : "") + (st.errors ? " " + st.errors + " con error." : "") +
      (rest ? " <b>" + rest + " quedan en cola</b>: " + (r.quotaOut ? "se acabó el cupo diario de Gmail; salen solos cuando se renueve." : "usa «Continuar envío» del historial.") : " ¡Listo!") + (broke ? " (Se interrumpió; revisa el historial.)" : "");
    A.toast(rest ? "Correo enviado a " + st.sent + "; " + rest + " en cola." : "Promo enviada a " + st.sent + " " + plural(st.sent, "clienta", "clientas") + ".");
    refreshInfo().then(render);
  }
  function continueMail(id) {
    if (busy) return; busy = true; render();
    $("dMail").hidden = false; setMail("mProgress"); $("mTitle").textContent = "Continuando el envío"; bar(0, 1, "Enviando…");
    var st = { id: id, total: 0, sent: 0, handled: 0, errors: 0, skipped: 0 };
    S.promoEmailContinue(id).then(function (r) {
      if (!r.ok) { busy = false; setMail("mDone"); $("mDoneTxt").textContent = errText(r); render(); return; }
      st.total = r.sent + r.skipped + r.errors + r.pending; st.sent = r.sent; st.handled = r.sent + r.skipped + r.errors; st.errors = r.errors; st.skipped = r.skipped;
      return mailLoop(st, r);
    }).catch(function () { busy = false; setMail("mDone"); $("mDoneTxt").textContent = "No se pudo conectar."; render(); });
  }
  $("mClose").addEventListener("click", function () { $("dMail").hidden = true; });

  /* ---------- WhatsApp (semimanual: tú tocas «Enviar» en cada fila) ---------- */
  $("bPromoWa").addEventListener("click", function () {
    var f = form(); if (problem(f) || busy) return;
    busy = true; render();
    S.promoWaCreate(f).then(function (r) {
      busy = false;
      if (!r.ok) { A.toast(errText(r)); render(); return; }
      waState = { camp: r.campaign, recs: r.recipients }; drawWa(); $("dWa").hidden = false; refreshInfo().then(render);
    }).catch(function () { busy = false; A.toast("No se pudo conectar."); render(); });
  });
  function openWa(id) {
    S.promoDetail(id).then(function (r) {
      if (!r.ok) { A.toast("No se pudo abrir la lista."); return; }
      waState = { camp: r.campaign, recs: r.recipients }; drawWa(); $("dWa").hidden = false;
    }).catch(function () { A.toast("No se pudo conectar."); });
  }
  function waDone() { return waState.recs.filter(function (x) { return x.state === "Enviado"; }).length; }
  function drawWa() {
    var c = waState.camp, recs = waState.recs, done = waDone(), only = $("wOnly").checked;
    $("wTitle").textContent = c.title; $("wProg").textContent = done + "/" + recs.length + " enviados";
    $("wBar").style.width = (recs.length ? done / recs.length * 100 : 0) + "%";
    $("wList").innerHTML = recs.filter(function (x) { return !only || x.state !== "Enviado"; }).map(function (x) {
      var link = P.waLink(c, { name: x.name, phone: x.phone, visits: x.visits, rewardAvailable: x.rewardAvailable });
      var right = x.state === "Enviado" ? '<span class="wdone">Enviado ✓</span> <a class="textlink wagain" href="' + esc(link) + '" target="_blank" rel="noopener">Abrir otra vez</a>' :
        (x.consent === false ? '<span class="tag">Se dio de baja</span>' : '<a class="btn btn--sm" data-wp="' + esc(x.phone) + '" href="' + esc(link) + '" target="_blank" rel="noopener">Enviar</a>');
      return '<li class="' + (x.state === "Enviado" ? "is-done" : "") + '"><div><b>' + esc(x.name || "Sin nombre") + "</b><small>" + esc(A.fmtPhone(x.phone)) + "</small></div><div class=\"wact\">" + right + "</div></li>";
    }).join("") || '<li class="wempty">¡Terminaste la lista!</li>';
  }
  $("wOnly").addEventListener("change", function () { if (waState) drawWa(); });
  $("wList").addEventListener("click", function (e) {
    var a = e.target.closest("a[data-wp]"); if (!a || !waState) return;
    // el enlace abre WhatsApp en otra pestaña (no se cancela); aquí solo se marca la fila
    var ph = a.dataset.wp, rec = waState.recs.filter(function (x) { return x.phone === ph; })[0]; if (!rec || rec.state === "Enviado") return;
    rec.state = "Enviado"; setTimeout(drawWa, 0);
    S.promoMark(waState.camp.id, ph).then(function (r) {
      if (!r.ok) { rec.state = "Pendiente"; drawWa(); A.toast("No se pudo marcar como enviado. Inténtalo otra vez."); }
      else refreshInfo();
    }).catch(function () { rec.state = "Pendiente"; drawWa(); A.toast("No se pudo marcar como enviado."); });
  });
  $("wClose").addEventListener("click", function () { $("dWa").hidden = true; });

  /* ---------- datos del panel ---------- */
  A.onData = function () { $("promo").hidden = false; if (supported() && !loaded && isOpen) refreshInfo(); if (supported()) { $("pValid").min = today(); } render(); };
  if (A.loaded()) A.onData();
})();
