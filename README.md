# PyMobile — Prueba de viabilidad técnica (Fase 1)

Esqueleto que valida la hipótesis central del proyecto: **ejecutar Python
localmente, sin conexión, dentro de una WebView**, con interfaz web
(HTML/CSS/Bootstrap), **SQLite** persistente y un **puente JS↔Python**
formalizado. Corresponde a la Fase 1 ("go / no-go") del documento de
fundamentación.

El enfoque implementado es **Pyodide/WASM** (CPython compilado a WebAssembly
que corre dentro del motor JS de la WebView). Es el que mejor encaja con los
principios del proyecto y el recomendado a validar primero (sección 15.2 del
documento). El plan B —Chaquopy en Android + CPython oficial en iOS— se
documenta pero no se implementa aquí.

## Estado del proyecto

**Prototipo de viabilidad (Fase 1) — no es aún el framework completo.** Valida
que el enfoque es técnicamente posible y construye en Android. El framework por
módulos (`core`, `ui`, `runtime`, `auth`, `api`, `cli`…) descrito en la
fundamentación es trabajo posterior.

### Funciona y está verificado ✅
- Python (Pyodide/WASM) offline en la WebView, SQLite persistente, puente JS↔Python.
- GPS y selección de archivos (plugin nativo en dispositivo / API web en navegador).
- **APK de debug compilado** (25 MB) con todo el código empaquetado.

### Limitaciones conocidas ⚠️
- **NFC:** sin plugin libre compatible con Capacitor 9; detectado y documentado.
- **Bluetooth LE:** requiere solicitud de permisos en runtime y un contexto de
  escaneo real; pendiente de afinar en dispositivo.
- **Medición en dispositivo real** (arranque en frío, suspender/reanudar, modo
  avión) pendiente.
- **iOS** no generado aún (requiere macOS + Xcode).
- `compileSdk` en 37 vía `android-37.0`; ver `native/README-build.md`.

## Qué demuestra

- ✅ Interfaz web **local** (Bootstrap incluido, sin CDN).
- ✅ **Python local** ejecutando lógica de negocio (saludo, suma, resumen).
- ✅ **SQLite** (stdlib de Python) con datos que **persisten** entre recargas
  (montando el FS sobre IndexedDB).
- ✅ **Puente JS↔Python** con contrato único: asíncrono, JSON, lista blanca de
  métodos, formato de error uniforme (ver `web/python/main.py`).
- ✅ **Offline-first**: service worker que precarga todo (navegador/PWA); en
  Capacitor los recursos ya son locales.
- ✅ Módulo **`device`** con adaptadores para **cámara, GPS, selección de
  archivos, NFC y Bluetooth**: cada uno usa el plugin nativo (Capacitor), la
  API web equivalente, o degrada con un mensaje claro. Las lecturas se guardan
  en SQLite vía Python (flujo nativo→puente→Python→base de datos).
- ✅ **Medición** automatizada de arranque, persistencia, capacidades y peso.

## Estructura

```
pymobile-poc/
├── web/                     # lo que se empaqueta en la app (webDir)
│   ├── index.html           # UI + CSP estricta
│   ├── assets/
│   │   ├── bootstrap/       # Bootstrap local (copiado por el script)
│   │   ├── pyodide/         # runtime Python local (copiado por el script)
│   │   ├── css/app.css
│   │   └── js/
│   │       ├── cap.bundle.js # plugins de Capacitor empaquetados (generado)
│   │       ├── bridge.js    # carga Pyodide, monta SQLite, expone PyMobile.call
│   │       ├── device.js    # adaptadores: cámara, GPS, archivos, NFC, Bluetooth
│   │       └── app.js       # UI; capacidades nativas + lista de eventos
│   ├── python/
│   │   ├── services.py      # lógica pura (testeable en escritorio)
│   │   ├── db.py            # SQLite
│   │   └── main.py          # CONTRATO del puente (dispatch + lista blanca)
│   └── sw.js                # offline-first (navegador/PWA)
├── scripts/
│   ├── fetch-pyodide.mjs    # copia runtime+bootstrap a web/assets (local)
│   └── measure.mjs          # mide arranque/persistencia/peso con Playwright
├── src/cap-bundle.js        # entrada esbuild: importa y expone los plugins
├── tests/test_services.py   # pruebas de lógica con CPython de escritorio
├── native/                  # guía de build + estado por plugin (incl. NFC)
├── android/                 # proyecto Android generado (permisos ya puestos)
├── capacitor.config.json
├── pymobile.toml            # config conceptual de la app
└── package.json
```

## Ejecutar (en este entorno / cualquier Linux o macOS con Node)

```bash
cd pymobile-poc
npm install            # dependencias (pyodide, bootstrap, capacitor, plugins…)
npm run build          # recursos locales (Pyodide/Bootstrap/sqlite3) + bundle de plugins

# Opción A: medición automatizada (headless, imprime métricas)
npm run measure

# Opción B: abrir en el navegador manualmente
npm run serve          # http://localhost:8000
```

> **Nota Node:** el navegador/medición funcionan con Node 18+. El **CLI de
> Capacitor 9 requiere Node ≥ 24** (solo para `npx cap …`).

Pruebas de la lógica Python (sin navegador):

```bash
npm run test:py        # o: python3 tests/test_services.py
```

## Integración de Capacitor (ya hecha)

- Capacitor 9 + plugins instalados: cámara, GPS, selector de archivos y BLE.
- Plugins empaquetados con esbuild (`src/cap-bundle.js` → `web/assets/js/cap.bundle.js`).
- **Plataforma Android generada** (`android/`) con los **permisos ya declarados**
  en `AndroidManifest.xml` (ubicación, cámara, Bluetooth LE, NFC).
- `device.js` usa el **plugin nativo en dispositivo** y la **API web en navegador**.

Lo único que falta es específico de cada máquina: **compilar** (Android SDK) y
**generar iOS** (macOS + Xcode). Pasos completos, estado por plugin y la nota
sobre NFC en [`native/README-build.md`](native/README-build.md).

```bash
npm run build          # reconstruye recursos + bundle
npx cap sync android   # copia web/ al proyecto Android (requiere Node ≥ 24)
npx cap open android   # abre Android Studio para compilar/ejecutar
```

## Criterios go / no-go a comprobar (sección 17 del documento)

1. **Tamaño** del paquete (el runtime WASM pesa decenas de MB).
2. **Arranque en frío** aceptable en un dispositivo de gama media.
3. Los **paquetes** necesarios existen como puros o precompilados a WASM.
4. Cumple políticas de tienda (**Apple 2.5.2**, **Play 16 KB**).

Si algún criterio falla, repetir con el plan B (Chaquopy + CPython iOS)
antes de construir el núcleo del framework (Fase 2).
