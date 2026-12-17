# Tarjeta de fidelidad · Isla Studio

- `index.html` + `app.js`: tarjeta de la clienta (`/tarjeta/`). Con `?sello=1` (el QR del estudio) la clienta se registra una sola vez; en cada visita el QR crea una **solicitud de visita pendiente** (máximo 1 por día, hora de Lima). El sello se suma cuando recepción la confirma.
- `admin.html` + `admin.js`: panel del estudio. Arriba, "Visitas por confirmar" (se actualiza solo cada ~30 s). El PIN lo valida el servidor.
- `qr.html`: cartel para imprimir (A5/A4). `stand.html`: cartel de recepción. `qr-sello.svg` / `qr-sello.png`: el QR solo.
- `store.js`: reglas y datos (modo local con localStorage o Google Sheets vía Apps Script).
- `config.js`: `API_URL` (vacío = modo local). No contiene ningún PIN.

El backend (Apps Script) no se publica en esta web: vive en un archivo privado del estudio.

Reglas: 5 visitas confirmadas → 50% en la próxima compra con código `ISLA50-XXXX`. Con premio pendiente no se suman sellos. Canjear reinicia a 0/5 y suma 1 a "Canjes".

## Promociones (panel)
- `promos.js` + `promos-lib.js`: sección "Promociones" del panel. La lógica pura (segmentos, marcadores {nombre} {sellos} {faltan}, texto de WhatsApp) está en `promos-lib.js` y se compara contra el backend en las pruebas.
- Solo se envía a clientas con **AceptaPromos = Sí** (casilla opcional del registro o marcada por recepción). Cada correo trae "Darme de baja"; el texto de WhatsApp termina con "Responde BAJA si no deseas recibir promociones."
- Correo: lo envía el backend (MailApp, desde el Gmail del estudio) respetando la cuota diaria; lo que no cabe queda en la hoja `ColaCorreos` y sale solo. WhatsApp: lista semimanual (cada fila abre wa.me con el mensaje listo).
- Hojas nuevas: `Promociones`, `EnviosPromo`, `ColaCorreos`. Si el backend es el anterior, la sección muestra un aviso y el resto del panel funciona igual.
- `/img/brand/logo-isla-email.png`: logo PNG con fondo transparente para el correo (WebP no se ve en todos los clientes de correo).

## Descuento del premio (50%, 30% o 20%)
- En el panel, la barra **Descuento del premio** elige el descuento por defecto de la tarjeta (botones 50% / 30% / 20%). Se guarda en la propiedad `DEFAULT_DISCOUNT` de Apps Script.
- En el registro, cada clienta tiene un selector **Descuento**: «Por defecto (X%)» o un valor propio (50%, 30%, 20%). El valor propio se guarda en la columna **P · Descuento (%)** de `Clientas` (vacío = usa el del estudio). El alta manual (+ Nueva clienta) también permite elegirlo.
- Al **Canjear**, una ventana deja confirmar el descuento que se aplica (preseleccionado con el de la clienta). Queda en `Historial` como `Canje premio (30% desc.) CÓDIGO`.
- La tarjeta de la clienta muestra su descuento efectivo; antes de identificarse muestra el del estudio. Con el backend anterior (v5) todo sigue en 50% y el panel avisa que el cambio de descuento aún no está activo.
- Siguen siendo 5 visitas.
