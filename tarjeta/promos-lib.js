/* Isla Studio · Promociones: lógica pura (segmentos, plantillas, WhatsApp). Sin acceso a la red.
   Se usa en el panel y en las pruebas. La misma lógica vive en el backend (Code.gs) y se compara en las pruebas. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.IslaPromos = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var META = 5, WA = "51963281858";
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
  var SEGMENTS = [
    { id: "todas", label: "Todas las que aceptaron" },
    { id: "cumple", label: "Cumpleañeras de este mes" },
    { id: "cerca", label: "Cerca del premio (3–4 sellos)" },
    { id: "inactivas", label: "Sin visitas en 60+ días" }
  ];
  var BAJA_WA = "Responde BAJA si no deseas recibir promociones.";

  function firstName(n) {
    var f = String(n || "").trim().split(/\s+/)[0] || "";
    if (f && (f === f.toLowerCase() || f === f.toUpperCase())) f = f.charAt(0).toUpperCase() + f.slice(1).toLowerCase();
    return f;
  }
  function fill(t, c) {
    var first = firstName(c.name) || "clienta", falta = c.rewardAvailable ? 0 : Math.max(0, META - (c.visits || 0));
    return String(t == null ? "" : t)
      .replace(/\{\s*nombre\s*\}/gi, function () { return first; })
      .replace(/\{\s*sellos\s*\}/gi, function () { return String(c.visits || 0); })
      .replace(/\{\s*faltan\s*\}/gi, function () { return String(falta); });
  }
  function daysSince(ymd, today) {
    var a = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd || "")), b = /^(\d{4})-(\d{2})-(\d{2})/.exec(today || "");
    if (!a || !b) return null;
    return Math.floor((Date.UTC(+b[1], +b[2] - 1, +b[3]) - Date.UTC(+a[1], +a[2] - 1, +a[3])) / 86400000);
  }
  function inSegment(seg, c, today) {
    if (seg === "todas") return true;
    if (seg === "cumple") return !!c.birthday && +String(c.birthday).slice(3, 5) === +String(today).slice(5, 7);
    if (seg === "cerca") return !c.rewardAvailable && c.visits >= 3 && c.visits <= 4;
    if (seg === "inactivas") { var d = daysSince(c.lastVisit || c.createdAt, today); return d !== null && d >= 60; }
    return false;
  }
  function validEmail(e) { e = String(e || "").trim(); return e.length <= 120 && /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(e); }
  /* 51 + 9 dígitos, o "" si no es un celular peruano válido */
  function waNumber(p) {
    var d = String(p || "").replace(/\D/g, "");
    if (d.length === 11 && d.indexOf("51") === 0) d = d.slice(2);
    else if (d.length === 13 && d.indexOf("0051") === 0) d = d.slice(4);
    return /^9\d{8}$/.test(d) ? "51" + d : "";
  }
  /* Quién recibe: solo con consentimiento; "noConsent" = las del segmento que se excluyen por no haber aceptado */
  function recipients(seg, clients, today, channel) {
    var res = { list: [], total: 0, noConsent: 0, noEmail: 0 };
    clients.forEach(function (c) {
      if (!inSegment(seg, c, today)) return;
      res.total++;
      if (!c.promo) { res.noConsent++; return; }
      if (channel === "Correo" && !validEmail(c.email)) { res.noEmail++; return; }
      if (channel !== "Correo" && !waNumber(c.phone)) return;
      res.list.push(c);
    });
    return res;
  }
  function longDate(t) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t || "")); return m ? (+m[3]) + " de " + MESES[+m[2] - 1] + " de " + m[1] : ""; }
  /* Texto de WhatsApp personalizado (siempre termina con la línea de baja) */
  function waText(p, c) {
    var t = "*" + fill(p.title, c) + "*\n\n" + fill(p.message, c);
    if (p.validUntil) t += "\n\nVálido hasta el " + longDate(p.validUntil) + ".";
    if (p.imageUrl) t += "\n\n" + p.imageUrl;
    return t + "\n\n" + BAJA_WA;
  }
  function waLink(p, c) { var n = waNumber(c.phone); return n ? "https://wa.me/" + n + "?text=" + encodeURIComponent(waText(p, c)) : ""; }
  return { META: META, WA: WA, SEGMENTS: SEGMENTS, BAJA_WA: BAJA_WA, firstName: firstName, fill: fill, daysSince: daysSince, inSegment: inSegment, validEmail: validEmail, waNumber: waNumber, recipients: recipients, longDate: longDate, waText: waText, waLink: waLink };
});
