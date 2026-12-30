/*
 * Arnés de medición de la Fase 1 (criterios go / no-go, sección 17).
 * Sirve web/ por HTTP local, abre la app en Chromium headless (Playwright) y:
 *   - mide el arranque en frío (runtime + init de Python),
 *   - ejecuta funciones Python locales,
 *   - guarda una nota en SQLite y COMPRUEBA que persiste tras recargar,
 *   - informa el tamaño del runtime empaquetado.
 *
 * No prueba un dispositivo real: mide el núcleo (Python/WASM/SQLite/puente).
 * El arranque en un móvil de gama media será MÁS LENTO; úsese esto como piso.
 */
import http from "node:http";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
// Playwright está preinstalado globalmente en este entorno; se carga vía CJS.
// En una máquina normal basta con: import { chromium } from "playwright";
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = require("/opt/node-tools/node_modules/playwright/index.js"));
}

const WEB = path.resolve("web");
const PORT = 8787;
const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm",
  ".zip": "application/zip", ".py": "text/plain", ".map": "application/json",
  ".data": "application/octet-stream", ".ico": "image/x-icon",
};

const server = http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p === "/") p = "/index.html";
    const fp = path.join(WEB, p);
    const buf = await readFile(fp);
    res.setHeader("Content-Type", MIME[path.extname(fp)] || "application/octet-stream");
    res.end(buf);
  } catch {
    res.statusCode = 404;
    res.end("404");
  }
});
await new Promise((r) => server.listen(PORT, r));

const browser = await chromium.launch();
// Geolocalización simulada para validar el adaptador GPS (ruta web) sin hardware.
const ctx = await browser.newContext({
  geolocation: { latitude: 40.4168, longitude: -3.7038, accuracy: 12 },
  permissions: ["geolocation"],
});
const page = await ctx.newPage();
page.on("console", (m) => { if (m.type() === "error") console.log("  [console.error]", m.text()); });
page.on("pageerror", (e) => console.log("  [pageerror]", e.message));

const url = `http://localhost:${PORT}/`;
console.log("Abriendo", url, "…");
await page.goto(url, { waitUntil: "load" });
await page.waitForFunction(() => window.PyMobile && window.PyMobile.ready, null, { timeout: 180000 });

const metrics = await page.evaluate(() => window.__PYMOBILE_METRICS);
console.log("\n=== Arranque en frío (Chromium headless) ===");
console.log(`  runtime Pyodide : ${metrics.pyodideLoadMs} ms`);
console.log(`  init Python     : ${metrics.pythonInitMs} ms`);
console.log(`  TOTAL boot      : ${metrics.bootMs} ms`);

console.log("\n=== Pruebas funcionales ===");
const greet = await page.evaluate(() => window.PyMobile.call("demo.greet", { name: "PyMobile" }));
console.log("  demo.greet =>", greet.message);
const add = await page.evaluate(() => window.PyMobile.call("demo.add", { a: 21, b: 21 }));
console.log("  demo.add(21,21) =>", add.result);

const added = await page.evaluate(
  () => window.PyMobile.call("notes.add", { text: "Nota offline " + new Date().toISOString() })
);
console.log("  notes.add => id", added.id);
const list1 = await page.evaluate(() => window.PyMobile.call("notes.list", {}));
console.log("  notes.list (sesión 1) =>", list1.notes.length, "nota(s)");

// Validación del rechazo del contrato (método no autorizado + validación)
const rejected = await page.evaluate(async () => {
  try { await window.PyMobile.call("os.system", { cmd: "echo nope" }); return "NO rechazó (mal)"; }
  catch (e) { return e.code; }
});
console.log("  llamada a método no autorizado =>", rejected, "(se espera NO_METHOD)");

// Persistencia: recargar y comprobar que la nota sigue en SQLite (IDBFS)
console.log("\n=== Persistencia (recarga de la app) ===");
await page.reload({ waitUntil: "load" });
await page.waitForFunction(() => window.PyMobile && window.PyMobile.ready, null, { timeout: 180000 });
const list2 = await page.evaluate(async () => {
  try { return { ok: true, data: await window.PyMobile.call("notes.list", {}) }; }
  catch (e) { return { ok: false, error: String(e), code: e.code }; }
});
if (!list2.ok) {
  console.log("  notes.list (tras recargar) => ERROR:", list2.error, list2.code || "");
}
const n2 = list2.ok && list2.data && list2.data.notes ? list2.data.notes.length : -1;
const persisted = list2.ok && n2 >= list1.notes.length && list1.notes.length > 0;
console.log("  notes.list (tras recargar) =>", n2, "nota(s) — persistencia:", persisted ? "OK ✅" : "FALLÓ ❌");

const summary = await page.evaluate(async () => {
  try { return await window.PyMobile.call("notes.summary", {}); }
  catch (e) { return { error: String(e) }; }
});
console.log("  notes.summary =>", summary);

// === Capacidades nativas (adaptadores del módulo `device`) ===
console.log("\n=== Capacidades nativas ===");

// GPS: ruta web con geolocalización simulada -> debe tener éxito y persistir.
const loc = await page.evaluate(async () => {
  try { return await window.PyMobileDevice.getLocation(); }
  catch (e) { return { ok: false, reason: String(e) }; }
});
console.log("  GPS  =>", loc.ok ? `OK ✅ (${loc.via}) ${JSON.stringify(loc.data)}` : "— " + loc.reason);

// Archivo: ruta web (<input type=file>) automatizada con setInputFiles.
await page.evaluate(() => { window.__filePromise = window.PyMobileDevice.pickFile(); });
await page.setInputFiles("#filePicker", path.resolve("pymobile.toml"));
const file = await page.evaluate(() => window.__filePromise);
console.log("  File =>", file.ok ? `OK ✅ (${file.via}) ${file.data.name} (${file.data.size} B)` : "— " + file.reason);

// NFC y BLE: sin hardware en escritorio -> degradación informativa correcta.
const nfc = await page.evaluate(() => window.PyMobileDevice.nfcRead());
console.log("  NFC  =>", nfc.ok ? "OK" : "degradado ✅ — " + nfc.reason);
const ble = await page.evaluate(() => window.PyMobileDevice.bleScan());
console.log("  BLE  =>", ble.ok ? "OK" : "degradado ✅ — " + ble.reason);

// Eventos nativos persistidos por Python en SQLite (GPS + archivo).
const events = await page.evaluate(() => window.PyMobile.call("device.events", {}));
console.log("  eventos nativos en SQLite =>", events.events.length,
  "(" + events.events.map((e) => e.kind).join(", ") + ")");

await browser.close();
server.close();

// Tamaño del runtime empaquetado (indicador de peso de la app)
async function dirSize(d) {
  let t = 0;
  for (const n of await readdir(d)) {
    const s = await stat(path.join(d, n));
    if (s.isFile()) t += s.size;
  }
  return t;
}
const pySize = await dirSize(path.resolve("web/assets/pyodide"));
console.log("\n=== Peso ===");
console.log(`  runtime Pyodide empaquetado: ${(pySize / 1e6).toFixed(1)} MB (se suma al tamaño de la app)`);
console.log("\nListo. Revisa estas cifras contra los criterios go/no-go de la sección 17.");
