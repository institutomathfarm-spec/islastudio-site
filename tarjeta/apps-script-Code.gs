/**
 * Isla Studio · Tarjeta de fidelidad · Backend en Google Apps Script
 * --------------------------------------------------------------------
 * Hoja: "Isla Studio — Registro Tarjeta de Fidelidad" (pestañas Clientas e Historial).
 *
 * CÓMO ACTIVARLO (3 pasos):
 *  1. En la hoja: Extensiones → Apps Script. Borra todo, pega este archivo y guarda.
 *  2. Implementar → Nueva implementación → tipo "Aplicación web".
 *     Ejecutar como: Yo · Quién tiene acceso: Cualquier persona. Autoriza y copia la URL /exec.
 *  3. Pega esa URL en API_URL de tarjeta/config.js y publica la web.
 *
 * Si cambias el código: Implementar → Administrar implementaciones → editar → Versión nueva
 * (así la URL sigue siendo la misma).
 */

var ADMIN_PIN = '2026';          // PIN del panel del estudio (cámbialo aquí y en config.js)
var META = 5;                    // visitas para el premio
var TZ = 'America/Lima';
var SHEET_ID = '1vB6fLjyuB6b2k68UMxQ8lp0HD37SOS7D9WLP_CfP7fU'; // déjalo así si el script está dentro de la hoja

var COLS = ['ID', 'Fecha Registro', 'Nombre', 'Teléfono', 'Correo', 'Acepta Remarketing', 'Visitas Actuales',
  'Última Visita (Lima)', 'Premio 50% Disponible', 'Código Premio', 'Canjes Totales', 'Último Servicio', 'Cumpleaños'];
// Cumpleaños se guarda como texto DD/MM (ej. 14/03). Va al final para no mover las columnas existentes.
var HCOLS = ['Fecha y Hora (Lima)', 'Teléfono', 'Nombre', 'Acción', 'Servicio', 'Visitas Después'];

/* ---------------- utilidades ---------------- */
function ss_() {
  try { var a = SpreadsheetApp.getActiveSpreadsheet(); if (a) return a; } catch (e) {}
  return SpreadsheetApp.openById(SHEET_ID);
}
function sheet_(name, cols) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else {
    // Hoja existente: completa los encabezados que falten (p. ej. 'Cumpleaños') sin mover nada.
    var have = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), cols.length)).getValues()[0];
    for (var i = 0; i < cols.length; i++) {
      if (String(have[i] || '') === '') {
        sh.getRange(1, i + 1).setValue(cols[i]).setFontWeight('bold');
      }
    }
  }
  return sh;
}
function clientes_() { var sh = sheet_('Clientas', COLS); sh.getRange('B:B').setNumberFormat('@'); sh.getRange('D:D').setNumberFormat('@'); sh.getRange('H:H').setNumberFormat('@'); sh.getRange('M:M').setNumberFormat('@'); return sh; }
function historial_() { var sh = sheet_('Historial', HCOLS); sh.getRange('A:B').setNumberFormat('@'); return sh; }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function str_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v == null ? '' : v); }
function phone_(v) { var d = String(v || '').replace(/\D/g, ''); if (d.length === 11 && d.indexOf('51') === 0) d = d.slice(2); return d; }
function valid_(p) { return /^9\d{8}$/.test(p); }
function yes_(v) { return v === true || v === 'Sí' || v === 'Si' || v === 'TRUE' || v === 'true'; }
function code_() {
  var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
  for (var i = 0; i < 4; i++) s += a.charAt(Math.floor(Math.random() * a.length));
  return 'ISLA50-' + s;
}
/* Cumpleaños: acepta 'DD/MM', 'DD-MM', 'DD/MM/AAAA', 'AAAA-MM-DD' o un Date de la hoja. Devuelve 'DD/MM' o '' si no es válido. */
function bday_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'dd/MM');
  var t = String(v == null ? '' : v).trim(), m, d, mo;
  if ((m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) { mo = +m[2]; d = +m[3]; }
  else if ((m = t.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-]\d{2,4})?$/))) { d = +m[1]; mo = +m[2]; }
  else return '';
  if (mo < 1 || mo > 12 || d < 1 || d > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1]) return '';
  return ('0' + d).slice(-2) + '/' + ('0' + mo).slice(-2);
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function rowToClient_(r) {
  return {
    id: str_(r[0]), createdAt: str_(r[1]), name: str_(r[2]), phone: phone_(r[3]), email: str_(r[4]),
    optin: yes_(r[5]), visits: Number(r[6]) || 0, lastVisit: str_(r[7]), rewardAvailable: yes_(r[8]),
    rewardCode: str_(r[9]), redemptions: Number(r[10]) || 0, lastService: str_(r[11]), birthday: bday_(r[12])
  };
}
function clientToRow_(c) {
  return [c.id, c.createdAt, c.name, c.phone, c.email, c.optin ? 'Sí' : 'No', c.visits, c.lastVisit,
    c.rewardAvailable ? 'Sí' : 'No', c.rewardCode, c.redemptions, c.lastService, c.birthday || ''];
}
function find_(phone) {
  var sh = clientes_(), last = sh.getLastRow();
  if (last < 2) return null;
  var vals = sh.getRange(2, 1, last - 1, COLS.length).getValues();
  for (var i = 0; i < vals.length; i++) if (phone_(vals[i][3]) === phone) return { row: i + 2, client: rowToClient_(vals[i]) };
  return null;
}
function save_(found, c) {
  var sh = clientes_();
  if (found) sh.getRange(found.row, 1, 1, COLS.length).setValues([clientToRow_(c)]);
  else sh.appendRow(clientToRow_(c));
}
function log_(c, action, service) { historial_().appendRow([now_(), c.phone, c.name, action, service || '', c.visits]); }
function history_(phone, max) {
  var sh = historial_(), last = sh.getLastRow(), out = [];
  if (last < 2) return out;
  var vals = sh.getRange(2, 1, last - 1, HCOLS.length).getValues();
  for (var i = vals.length - 1; i >= 0 && out.length < (max || 12); i--) {
    if (phone_(vals[i][1]) === phone) out.push({ at: str_(vals[i][0]), action: str_(vals[i][3]), service: str_(vals[i][4]), visitsAfter: Number(vals[i][5]) || 0 });
  }
  return out;
}
function visitCounts_() {
  var sh = historial_(), last = sh.getLastRow(), m = {};
  if (last < 2) return m;
  sh.getRange(2, 1, last - 1, 4).getValues().forEach(function (r) {
    if (/^Visita (\(QR\)|manual)/.test(String(r[3]))) { var p = phone_(r[1]); m[p] = (m[p] || 0) + 1; }
  });
  return m;
}
function withHistory_(c) { c.history = history_(c.phone, 12); return c; }

/* Regla única del sello: 1 por día (hora de Lima) por QR; el estudio puede sumar a mano. */
function stamp_(c, service, source) {
  if (c.rewardAvailable) return { ok: false, reason: 'reward' };
  if (source !== 'admin' && c.lastVisit === today_()) return { ok: false, reason: 'today' };
  c.visits = Math.min(META, c.visits + 1);
  c.lastVisit = today_();
  if (service) c.lastService = service;
  log_(c, source === 'admin' ? 'Visita manual (estudio)' : 'Visita (QR)', service);
  if (c.visits >= META) { c.rewardAvailable = true; c.rewardCode = code_(); log_(c, 'Premio 50% desbloqueado', ''); }
  return { ok: true };
}

/* ---------------- GET ---------------- */
function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.action === 'get') {
      var f = find_(phone_(p.phone));
      return json_({ ok: true, client: f ? withHistory_(f.client) : null });
    }
    if (p.action === 'list') {
      if (String(p.pin) !== ADMIN_PIN) return json_({ ok: false, reason: 'pin' });
      var sh = clientes_(), last = sh.getLastRow(), counts = visitCounts_();
      var list = last < 2 ? [] : sh.getRange(2, 1, last - 1, COLS.length).getValues()
        .filter(function (r) { return r[3] !== ''; })
        .map(function (r) { var c = rowToClient_(r); c.totalVisits = counts[c.phone] || 0; return c; });
      return json_({ ok: true, clients: list });
    }
    return json_({ ok: true, service: 'Isla Studio · Tarjeta de fidelidad' });
  } catch (err) { return json_({ ok: false, reason: 'error', message: String(err) }); }
}

/* ---------------- POST ---------------- */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var phone = phone_(d.phone), isAdmin = String(d.pin || '') === ADMIN_PIN;
    if (!valid_(phone)) return json_({ ok: false, reason: 'phone' });
    var f = find_(phone), c = f ? f.client : null, st = null;

    if (d.action === 'register') {
      if (d.source === 'admin' && !isAdmin) return json_({ ok: false, reason: 'pin' });
      var isNew = !c;
      if (!c) {
        c = { id: 'IS-' + Date.now().toString(36).toUpperCase(), createdAt: now_(), name: '', phone: phone, email: '', optin: true,
          visits: 0, lastVisit: '', rewardAvailable: false, rewardCode: '', redemptions: 0, lastService: '', birthday: '' };
      }
      c.name = String(d.name || c.name).trim().slice(0, 80);
      c.email = String(d.email || c.email).trim().slice(0, 120);
      c.optin = d.optin !== false;
      if (d.service) c.lastService = String(d.service).slice(0, 40);
      var bd = bday_(d.birthday); if (bd) c.birthday = bd;   // solo se sobrescribe si llega uno válido
      if (isNew) log_(c, d.source === 'admin' ? 'Alta manual (estudio)' : 'Registro', d.service);
      if (d.stamp) st = stamp_(c, d.service, d.source === 'admin' ? 'admin' : 'qr');
      save_(f, c);
      return json_({ ok: true, isNew: isNew, client: withHistory_(c), stamp: st });
    }
    if (!c) return json_({ ok: false, reason: 'notfound' });

    if (d.action === 'stamp') {
      st = stamp_(c, String(d.service || c.lastService).slice(0, 40), 'qr');
      save_(f, c);
      return json_({ ok: true, client: withHistory_(c), stamp: st });
    }
    if (!isAdmin) return json_({ ok: false, reason: 'pin' });

    if (d.action === 'adjust') {
      st = { ok: true };
      if (Number(d.delta) > 0) st = stamp_(c, c.lastService, 'admin');
      else if (c.visits > 0) {
        c.visits -= 1;
        if (c.rewardAvailable && c.visits < META) { c.rewardAvailable = false; c.rewardCode = ''; }
        log_(c, 'Visita quitada (estudio)', '');
      }
      save_(f, c);
      return json_({ ok: true, client: withHistory_(c), stamp: st });
    }
    if (d.action === 'redeem') {
      if (!c.rewardAvailable) return json_({ ok: false, reason: 'noreward' });
      var used = c.rewardCode;
      c.redemptions += 1; c.visits = 0; c.rewardAvailable = false; c.rewardCode = '';
      log_(c, 'Premio canjeado ' + used, '');
      save_(f, c);
      return json_({ ok: true, client: withHistory_(c) });
    }
    return json_({ ok: false, reason: 'action' });
  } catch (err) {
    return json_({ ok: false, reason: 'error', message: String(err) });
  } finally { lock.releaseLock(); }
}

/* Prueba rápida desde el editor: Ejecutar → testFlujo (crea y borra una clienta de prueba). */
function testFlujo() {
  var p = '900000000';
  var post = function (o) { return JSON.parse(doPost({ postData: { contents: JSON.stringify(o) } }).getContent()); };
  Logger.log(post({ action: 'register', name: 'Prueba', phone: p, email: 'prueba@example.com', service: 'Uñas', stamp: true }));
  Logger.log(post({ action: 'stamp', phone: p }));                       // debe decir reason: today
  Logger.log(post({ action: 'adjust', pin: ADMIN_PIN, phone: p, delta: 1 }));
  Logger.log(JSON.parse(doGet({ parameter: { action: 'list', pin: ADMIN_PIN } }).getContent()).clients.length + ' clientas');
  var f = find_(p); if (f) clientes_().deleteRow(f.row);
}
