# Tarjeta de fidelidad · Isla Studio

- `index.html` + `app.js`: tarjeta de la clienta (`/tarjeta/`). Con `?sello=1` (el QR del estudio) suma 1 visita, máximo 1 por día (hora de Lima).
- `admin.html` + `admin.js`: panel del estudio (PIN en `config.js`, por defecto 2026).
- `qr.html`: cartel para imprimir (A5/A4). `qr-sello.svg` / `qr-sello.png`: el QR solo.
- `store.js`: reglas y datos (modo local con localStorage o Google Sheets vía Apps Script).
- `apps-script-Code.gs`: backend para la hoja "Isla Studio — Registro Tarjeta de Fidelidad".
- `config.js`: `API_URL` (vacío = modo local) y PIN.

Reglas: 5 visitas → 50% en la próxima compra con código `ISLA50-XXXX`. Con premio pendiente no se suman sellos. Canjear reinicia a 0/5 y suma 1 a "Canjes".
