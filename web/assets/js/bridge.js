/*
 * PyMobile — Puente JS ↔ Python (Pyodide/WASM)
 * -------------------------------------------------
 * Responsabilidades:
 *   1. Cargar el runtime Python (Pyodide) desde archivos LOCALES (no CDN).
 *   2. Montar /data sobre IndexedDB (IDBFS) para que SQLite persista offline.
 *   3. Cargar las fuentes Python de la app e importar `main`.
 *   4. Exponer window.PyMobile.call(method, params) -> Promise.
 *
 * Contrato (coincide con web/python/main.py):
 *   - Toda llamada es asíncrona (nunca bloquea el hilo de UI).
 *   - Solo cruzan datos JSON-serializables.
 *   - Respuesta OK  -> resuelve con `data`.
 *   - Respuesta error -> rechaza con Error {code, message, detail}.
 */
(function () {
  "use strict";

  const METRICS = {};
  const state = { ready: false, pyodide: null };

  // Métodos que modifican datos: tras ejecutarlos, se persiste a IndexedDB.
  const MUTATING = new Set(["notes.add"]);

  function syncfs(populate) {
    return new Promise((resolve, reject) => {
      state.pyodide.FS.syncfs(populate, (err) => (err ? reject(err) : resolve()));
    });
  }

  async function loadText(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error("No se pudo cargar " + url + " (" + r.status + ")");
    return await r.text();
  }

  async function boot() {
    const t0 = performance.now();

    // 1) Runtime Python local
    state.pyodide = await loadPyodide({ indexURL: "./assets/pyodide/" });
    const t1 = performance.now();

    // 2) Sistema de archivos persistente para SQLite
    const FS = state.pyodide.FS;
    try { FS.mkdir("/data"); } catch (e) { /* ya existe */ }
    FS.mount(FS.filesystems.IDBFS, {}, "/data");
    await syncfs(true); // cargar datos previos desde IndexedDB

    // 2.5) sqlite3 NO viene en la stdlib base de Pyodide: es un paquete aparte.
    // Debe estar empaquetado localmente (assets/pyodide/sqlite3-*.zip) para offline.
    await state.pyodide.loadPackage("sqlite3");

    // 3) Fuentes Python de la app
    try { FS.mkdir("/app"); } catch (e) { /* ya existe */ }
    for (const f of ["services.py", "db.py", "main.py"]) {
      FS.writeFile("/app/" + f, await loadText("./python/" + f));
    }
    state.pyodide.runPython("import sys; sys.path.insert(0, '/app')");
    await state.pyodide.runPythonAsync("import main");
    // Referencia directa a la función dispatch (evita estado global compartido,
    // que no es seguro ante llamadas concurrentes al puente).
    state.dispatch = state.pyodide.pyimport("main").dispatch;
    const t2 = performance.now();

    METRICS.pyodideLoadMs = Math.round(t1 - t0);
    METRICS.pythonInitMs = Math.round(t2 - t1);
    METRICS.bootMs = Math.round(t2 - t0);
    window.__PYMOBILE_METRICS = METRICS;

    state.ready = true;
    window.dispatchEvent(new CustomEvent("pymobile:ready", { detail: METRICS }));
  }

  async function call(method, params) {
    if (!state.ready) throw new Error("PyMobile aún no está listo");
    // Llamada directa a dispatch(method, params_json). Es síncrona en Python y
    // atómica desde JS (no hay await entre el paso de argumentos y la ejecución),
    // por lo que es segura aunque varias llamadas se solapen.
    const resJson = state.dispatch(method, JSON.stringify(params || {}));
    const res = JSON.parse(resJson);
    if (!res.ok) {
      const err = new Error((res.error && res.error.message) || "Error en el puente");
      err.code = res.error && res.error.code;
      err.detail = res.error && res.error.detail;
      throw err;
    }
    if (MUTATING.has(method)) await syncfs(false); // persistir cambios
    return res.data;
  }

  window.PyMobile = {
    get ready() { return state.ready; },
    call: call,
    boot: boot,
  };

  window.addEventListener("DOMContentLoaded", function () {
    boot().catch(function (e) {
      console.error("Fallo al iniciar PyMobile:", e);
      window.dispatchEvent(new CustomEvent("pymobile:error", { detail: String(e) }));
    });
  });
})();
