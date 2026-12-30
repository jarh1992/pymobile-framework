/*
 * Copia el runtime de Pyodide y Bootstrap desde node_modules hacia web/assets,
 * para que la app los sirva LOCALMENTE (requisito offline: no depender de CDN).
 * Omite los .whl (paquetes opcionales): sqlite3 viene en la stdlib, no hace falta.
 */
import { mkdir, readdir, stat, copyFile } from "node:fs/promises";
import { existsSync, createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(".");
const pyDist = path.join(root, "node_modules", "pyodide");
const outPy = path.join(root, "web", "assets", "pyodide");

if (!existsSync(pyDist)) {
  console.error("No se encontró node_modules/pyodide. Ejecuta primero: npm install");
  process.exit(1);
}

await mkdir(outPy, { recursive: true });
const entries = await readdir(pyDist);
let copied = 0, bytes = 0;
for (const name of entries) {
  const src = path.join(pyDist, name);
  const s = await stat(src);
  if (!s.isFile()) continue;
  if (name.endsWith(".whl")) continue; // paquetes opcionales; no requeridos para stdlib
  await copyFile(src, path.join(outPy, name));
  copied++; bytes += s.size;
}
console.log(`Pyodide: ${copied} archivos, ${(bytes / 1e6).toFixed(1)} MB -> web/assets/pyodide/`);

// Bootstrap local
const bsCss = path.join(root, "node_modules", "bootstrap", "dist", "css", "bootstrap.min.css");
const outBs = path.join(root, "web", "assets", "bootstrap", "css");
await mkdir(outBs, { recursive: true });
if (existsSync(bsCss)) {
  await copyFile(bsCss, path.join(outBs, "bootstrap.min.css"));
  console.log("Bootstrap CSS -> web/assets/bootstrap/css/");
} else {
  console.warn("Aviso: no se encontró bootstrap en node_modules (npm install bootstrap).");
}

// --- sqlite3: paquete NO incluido en el npm "slim" de Pyodide ---
// Se obtiene del release de GitHub (extracción en streaming, sin guardar el
// tarball completo). Debe quedar en web/assets/pyodide/ para funcionar offline.
const PYODIDE_VERSION = JSON.parse(
  await (await import("node:fs/promises")).readFile(
    path.join(root, "node_modules", "pyodide", "package.json"), "utf8")
).version;
const lock = JSON.parse(
  await (await import("node:fs/promises")).readFile(
    path.join(outPy, "pyodide-lock.json"), "utf8"));
const sq = lock.packages.sqlite3;
const sqOut = path.join(outPy, sq.file_name);

function sha256(file) {
  return new Promise((resolve, reject) => {
    const h = createHash("sha256");
    createReadStream(file).on("data", (d) => h.update(d))
      .on("end", () => resolve(h.digest("hex"))).on("error", reject);
  });
}

if (existsSync(sqOut) && (await sha256(sqOut)) === sq.sha256) {
  console.log(`sqlite3 ya presente y verificado (${sq.file_name}).`);
} else {
  const url = `https://github.com/pyodide/pyodide/releases/download/${PYODIDE_VERSION}/pyodide-${PYODIDE_VERSION}.tar.bz2`;
  console.log(`Descargando ${sq.file_name} desde el release ${PYODIDE_VERSION}…`);
  try {
    // curl|tar extrae solo el miembro sqlite3 (no almacena el tarball completo)
    execFileSync("bash", ["-c",
      `curl -sL "${url}" | tar -xj --wildcards -C "${outPy}" --strip-components=1 "pyodide/${sq.file_name}"`
    ], { stdio: "inherit" });
    const got = await sha256(sqOut);
    if (got !== sq.sha256) throw new Error(`sha256 no coincide: ${got}`);
    console.log(`sqlite3 verificado y copiado (${sq.file_name}).`);
  } catch (e) {
    console.warn(
      "\nNo se pudo descargar sqlite3 automáticamente (" + e.message + ").\n" +
      "Hazlo manualmente (requiere curl y tar):\n" +
      `  curl -sL "${url}" | tar -xj --wildcards --strip-components=1 -C web/assets/pyodide "pyodide/${sq.file_name}"\n` +
      `  sha256 esperado: ${sq.sha256}\n`
    );
  }
}
