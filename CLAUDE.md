# PyMobile Framework — contexto para Claude Code

> Este archivo se carga automáticamente al iniciar Claude Code en el repo.
> Resume el proyecto, las decisiones ya tomadas, los hallazgos técnicos (para
> no re-descubrirlos) y lo que falta. Documentación extensa: `README.md`,
> `RESULTADOS-FASE1.md`, `native/README-build.md`, `docs/`.

## Qué es

PyMobile busca ser un framework para crear **apps móviles autónomas (Android/iOS)**
con **interfaz web** (HTML/CSS/Bootstrap/JS) y **lógica de negocio en Python**,
que funcionan **offline** y **sin servidor**. Objetivo rector: generar apps
autónomas, no páginas web empaquetadas.

**Este repo es un prototipo de viabilidad (Fase 1), NO el framework completo.**
Prueba que el enfoque es posible y compila en Android.

## Decisión de arquitectura (ya tomada)

Enfoque elegido: **Pyodide / WASM** — CPython compilado a WebAssembly corre
DENTRO de la WebView. Esto colapsa en una sola pieza las tres partes difíciles
de la arquitectura original (WebView + runtime Python nativo + puente). Un mismo
artefacto sirve a Android e iOS; el acceso nativo va por plugins de Capacitor.

**Plan B** (si el peso/arranque/paquetes nativos lo exigen): CPython nativo con
**Chaquopy en Android** + **soporte oficial de Python en iOS**. Documentado,
no implementado.

## Estado actual

- ✅ Python (Pyodide/WASM) offline en WebView; SQLite persistente (IDBFS).
- ✅ Puente JS↔Python con lista blanca de métodos y formato de error único.
- ✅ Módulo `device`: cámara, GPS, archivos, Bluetooth LE y NFC funcionando.
- ✅ APK de debug compilado (**25 MB**) con todo el código empaquetado.
- ✅ Arnés de medición (Playwright) y pruebas de la lógica Python (escritorio).
- ✅ **Probado en Android físico**: Python/Pyodide, SQLite, cámara, GPS, archivos,
  **Bluetooth LE** y **NFC** funcionan en dispositivo real.

### Limitaciones conocidas / TODO
- **NFC:** ✅ **funcionando en dispositivo real** (lee UID + registros NDEF).
  Resuelto con el plugin nativo **`@capgo/capacitor-nfc`** (compatible con
  Capacitor 9). Web NFC NO sirve dentro de la WebView (ver hallazgo técnico #6).
- **Bluetooth LE:** ✅ **funcionando en dispositivo real**. Falló al principio por
  la inconsistencia `neverForLocation`; corregido con
  `initialize({ androidNeverForLocation: true })` (ver hallazgo técnico #5).
- **Medición en dispositivo real:** ✅ hecha en un Android físico (lo esencial
  funciona). Falta aún cuantificar arranque en frío, suspender/reanudar y modo
  avión con números concretos; lo del arnés automatizado sigue siendo escritorio.
- **iOS** no generado (requiere macOS + Xcode + CocoaPods).

## Mapa del repositorio

```
web/                      # lo que se empaqueta en la app (webDir de Capacitor)
  index.html              # UI + CSP
  python/                 # lógica Python (corre en Pyodide)
    services.py           #   lógica PURA, testeable en escritorio
    db.py                 #   SQLite (notas + device_events)
    main.py               #   CONTRATO del puente: dispatch + lista blanca
  assets/js/
    bridge.js             # carga Pyodide, monta SQLite (IDBFS), expone PyMobile.call
    device.js             # adaptadores: cámara, GPS, archivos, NFC, Bluetooth
    app.js                # UI
    cap.bundle.js         # (GENERADO) plugins de Capacitor empaquetados
src/cap-bundle.js         # entrada esbuild que importa y expone los plugins
scripts/
  fetch-pyodide.mjs       # descarga runtime + bootstrap + sqlite3 a web/assets (local)
  measure.mjs             # mide arranque/persistencia/capacidades/peso (Playwright)
tests/test_services.py    # pruebas de la lógica Python con CPython de escritorio
native/README-build.md    # build a dispositivo, permisos, estado por plugin
android/                  # proyecto Android generado (permisos ya puestos)
docs/                     # documento de fundamentación + anexo de análisis
pymobile.toml             # config conceptual de la app
```

**Recursos NO versionados** (se regeneran): `node_modules/`, `web/assets/pyodide/`,
`web/assets/bootstrap/`, `web/assets/js/cap.bundle.js`, `*.apk`, salidas de build.

## Cómo construir y probar

```bash
npm install
npm run build          # recursos locales (Pyodide/Bootstrap/sqlite3) + bundle de plugins
npm run measure        # medición automatizada en Chromium headless
npm run serve          # abre http://localhost:8000 en el navegador
npm run test:py        # pruebas de la lógica Python (sin navegador)
```

### Requisitos reales del entorno (gotchas confirmados)
- **Node ≥ 24** SOLO para el CLI de Capacitor 9 (`npx cap …`). El navegador/medición van con Node 18+.
- **JDK 21** + **Gradle** para compilar Android.
- **Android SDK:** `platform-tools`, `platforms;android-37.0`, `build-tools;37.0.0`.
  - API 37 se publica con **versiones menores** (`android-37.0`); el `sdkmanager`
    clásico antiguo busca `android-37` (sin minor) y falla. Usar Android Studio
    o command-line tools recientes.
  - **Capacitor 9 exige compileSdk ≥ 37** (36 no basta; lo rechaza el build).

### Build a dispositivo
```bash
npm run build
npx cap sync android   # copia web/ al proyecto Android (Node ≥ 24)
npx cap open android   # Android Studio → compilar/ejecutar
cd android && ./gradlew assembleDebug   # APK en app/build/outputs/apk/debug/
```

## Hallazgos técnicos (NO re-descubrir)

1. **`sqlite3` no está en la stdlib base de Pyodide**: es un paquete aparte
   (`sqlite3-*.zip`) que hay que empaquetar localmente y cargar con
   `loadPackage("sqlite3")`. Generaliza: toda dependencia no-pura debe existir
   como wheel WASM y viajar dentro de la app.
2. **El puente debe ser seguro ante concurrencia**: NO usar variables globales
   compartidas para pasar argumentos (dos llamadas solapadas se pisan). Se llama
   a `dispatch` por referencia directa (atómico desde JS). Ver `bridge.js`.
3. **Persistencia de SQLite**: el FS de Pyodide se monta sobre **IndexedDB
   (IDBFS)** y se sincroniza tras escrituras; así sobrevive a recargas/cierres.
4. **Cumplimiento de tiendas**: todo el código Python viaja DENTRO del paquete
   (Apple 2.5.2). Nada de descargar/ejecutar código Python por red tras la
   revisión. Google Play exige páginas de 16 KB (Chaquopy ≥ v17 si se usa).
5. **BLE y `neverForLocation` (causa del fallo de Bluetooth en dispositivo)**:
   el manifest declara `BLUETOOTH_SCAN` con `android:usesPermissionFlags="neverForLocation"`,
   PERO el plugin `@capacitor-community/bluetooth-le` v9 debe inicializarse en
   consecuencia: `BleClient.initialize({ androidNeverForLocation: true })`. Si se
   llama a `initialize()` sin esa opción, el plugin exige además
   `ACCESS_FINE_LOCATION` (que el manifest declaró que NO se deriva del escaneo)
   y el escaneo **falla o vuelve vacío** en Android 12+ (API 31+). La bandera del
   manifest y la opción del `initialize` DEBEN coincidir. Además: comprobar
   `isEnabled()` antes de escanear (si el BT está apagado, falla sin explicación)
   y no confiar en `e.message` para el error (suele venir `undefined`; usar
   `e.message || e.code`). Ver `web/assets/js/device.js` (`bleScan`).
6. **NFC: Web NFC NO funciona dentro de la WebView (usar plugin nativo)**. La
   WebView de Capacitor *expone* la interfaz `NDEFReader` (existe y `scan()` se
   ejecuta), pero **deniega el permiso de NFC sin diálogo** ("NFC permission
   request denied"): las peticiones de permiso web en WebView pasan por
   `WebChromeClient.onPermissionRequest()`, que solo gestiona audio/vídeo/MIDI/
   DRM — NFC no está en esa lista. Web NFC solo sirve al servir la app en Chrome
   de Android, no empaquetada. Solución adoptada: plugin nativo
   **`@capgo/capacitor-nfc` v9** (Android `NfcAdapter` reader mode; iOS Core NFC).
   Lectura por eventos: `startScanning()` + `addListener("nfcEvent", …)`. El
   permiso `android.permission.NFC` es **normal** (concedido en la instalación por
   el manifest), por eso NO hay solicitud en runtime. `device.js` (`nfcRead`) usa
   el plugin si `isNative()`, y Web NFC solo como ruta de navegador.

## Contrato del puente JS↔Python

- Definido en `web/python/main.py` (dict `HANDLERS` + `dispatch`).
- Desde JS: `await window.PyMobile.call(metodo, params)` → resuelve con `data`
  o rechaza con `Error {code, message, detail}`.
- Solo métodos en la lista blanca; solo datos JSON-serializables; validación en
  Python antes de tocar lógica/datos.
- Métodos actuales: `app.ping`, `demo.greet`, `demo.add`, `notes.add`,
  `notes.list`, `notes.summary`, `device.event`, `device.events`.

## Próximos pasos sugeridos (roadmap)

Todas las capacidades nativas del PoC están validadas en dispositivo. Pendiente:

1. **Números de dispositivo**: cuantificar arranque en frío, suspender/reanudar y
   modo avión con medidas concretas (hasta ahora solo validación cualitativa).
2. **iOS**: generar en macOS (`npx cap add ios`), Info.plist con usage descriptions
   (incluido `NFCReaderUsageDescription`); NFC requiere entitlement de Core NFC.
3. Empezar el **framework por módulos** (core, ui, runtime, auth, database, api,
   notifications, device, build, cli) descrito en `docs/`, sobre esta base ya validada.

## Convenciones

- Mantener la **lógica Python pura** en `services.py` (testeable sin navegador).
- Tras cambios en `web/`, correr `npm run build` y `npx cap sync android`.
- No versionar recursos generados ni secretos. No incrustar claves de servidor
  en el paquete móvil.
- Idioma del proyecto: español (documentación y comentarios).
