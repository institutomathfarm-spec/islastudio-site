# Tarjeta de fidelidad · Isla Studio

- `index.html` + `app.js`: tarjeta de la clienta (`/tarjeta/`). Con `?sello=1` (el QR del estudio) la clienta se registra una sola vez; en cada visita el QR crea una **solicitud de visita pendiente** (máximo 1 por día, hora de Lima). El sello se suma cuando recepción la confirma.
- `admin.html` + `admin.js`: panel del estudio. Arriba, "Visitas por confirmar" (se actualiza solo cada ~30 s). El PIN lo valida el servidor.
- `qr.html`: cartel para imprimir (A5/A4). `stand.html`: cartel de recepción. `qr-sello.svg` / `qr-sello.png`: el QR solo.
- `store.js`: reglas y datos (modo local con localStorage o Google Sheets vía Apps Script).
- `config.js`: `API_URL` (vacío = modo local). No contiene ningún PIN.

El backend (Apps Script) no se publica en esta web: vive en un archivo privado del estudio.

Reglas: 5 visitas confirmadas → 50% en la próxima compra con código `ISLA50-XXXX`. Con premio pendiente no se suman sellos. Canjear reinicia a 0/5 y suma 1 a "Canjes".
