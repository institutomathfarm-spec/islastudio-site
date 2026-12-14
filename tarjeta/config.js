/* =========================================================
   Isla Studio · Tarjeta de fidelidad · CONFIGURACIÓN
   ---------------------------------------------------------
   1) API_URL: pega aquí la URL de tu Apps Script (termina en /exec).
      Mientras esté vacía, la tarjeta funciona en "modo local":
      cada navegador guarda sus propios datos (sirve para probar).
      Con la URL puesta, todos los celulares guardan en tu Google Sheet
      "Isla Studio — Registro Tarjeta de Fidelidad".
   2) ADMIN_PIN: PIN de 4 dígitos del panel (solo se usa en modo local).
      Ojo: este archivo es público. Cuando conectes Google Sheets, el PIN
      que vale es el de ADMIN_PIN en Apps Script (Code.gs), que nadie ve:
      cámbialo allí por uno propio y no hace falta escribirlo aquí.
   ========================================================= */
window.ISLA_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbz069bmFGhE7vqcqg5TSeHE5j5PJYbj1irfZn9w__LvUODZ_VFTybkCnZfCdtCLEpNW1w/exec",
  ADMIN_PIN: "2026",
  VISITAS_META: 5,
  DESCUENTO: "50%",
  WHATSAPP: "51963281858",
  SHEET_URL: "https://docs.google.com/spreadsheets/d/1vB6fLjyuB6b2k68UMxQ8lp0HD37SOS7D9WLP_CfP7fU/edit",
  SERVICIOS: ["Uñas", "Masajes", "Hidrofacial", "Pedicure"]
};
