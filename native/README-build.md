# Integración de Capacitor y compilación a dispositivo

Este proyecto **ya tiene la integración de Capacitor hecha**: dependencias
instaladas, plugins empaquetados, plataforma **Android generada** y permisos
declarados. Lo que falta es específico de cada máquina (SDK de Android para
compilar; macOS + Xcode para iOS).

## Estado actual (ya hecho en el repositorio)

- Capacitor 9 instalado: `@capacitor/core`, `cli`, `android`, `ios`.
- Plugins instalados y empaquetados (`src/cap-bundle.js` → `web/assets/js/cap.bundle.js`):
  - `@capacitor/camera`, `@capacitor/geolocation`,
    `@capawesome/capacitor-file-picker`, `@capacitor-community/bluetooth-le`,
    `@capgo/capacitor-nfc`.
- `capacitor.config.json` configurado (webDir = `web`).
- **Plataforma Android generada** (`android/`) con los 5 plugins detectados.
- **Permisos ya declarados** en `android/app/src/main/AndroidManifest.xml`
  (ubicación, cámara, Bluetooth LE, NFC).

> ⚠️ **Node ≥ 24**: el CLI de Capacitor 9 lo exige. Comprueba con `node -v`.

## Requisitos para COMPILAR (en tu máquina)

- **Android:** Android Studio + SDK (define `ANDROID_HOME`/`local.properties`),
  JDK 21. Google Play exige páginas de 16 KB (desde 2025-11-01): usar NDK y
  herramientas al día.
- **iOS:** macOS + Xcode + CocoaPods + cuenta de desarrollador para firmar.

### Paquetes de SDK necesarios

```
platform-tools
platforms;android-37.0      # Capacitor 9 exige compileSdk >= 37
build-tools;37.0.0
```

> ⚠️ La API 37 se publica con **versiones menores** (`android-37.0`, `37.1`,
> `37.2`). Instálala con Android Studio o con command-line tools recientes; el
> `sdkmanager` clásico antiguo busca `platforms;android-37` (sin minor) y falla.
> Este PoC se **compiló con éxito** (APK de debug de 25 MB) usando `android-37.0`.

## Flujo de trabajo

```bash
# 1) Dependencias + recursos locales + bundle de plugins
npm install
npm run build          # = assets (Pyodide/Bootstrap/sqlite3) + bundle (plugins)

# 2) Cada vez que cambie algo en web/ , copiar al proyecto nativo
npx cap sync android   # copia web/ y actualiza plugins

# 3) Compilar / ejecutar
npx cap open android   # abre Android Studio (compilar y ejecutar en emulador/dispositivo)
# o por línea de comandos, con el SDK configurado:
cd android && ./gradlew assembleDebug
```

## iOS (pendiente, requiere macOS)

La plataforma iOS **no** se generó aquí (necesita CocoaPods/macOS). En un Mac:

```bash
npx cap add ios
npx cap sync ios
npx cap open ios       # Xcode: firmar y ejecutar
```

Añadir en `ios/App/App/Info.plist` las descripciones de uso (obligatorias o la
app es rechazada):

```
NSLocationWhenInUseUsageDescription  -> "Usamos tu ubicación para…"
NSCameraUsageDescription             -> "Usamos la cámara para…"
NSBluetoothAlwaysUsageDescription    -> "Usamos Bluetooth para…"
NFCReaderUsageDescription            -> "Usamos NFC para…"
```

iOS: NFC requiere *entitlement* de Core NFC y cuenta de desarrollador de pago;
Web NFC/Web Bluetooth **no** existen en Safari/iOS, por lo que allí es
obligatorio el plugin nativo.

## Estado de las capacidades por plugin

| Capacidad | Plugin | Estado |
|-----------|--------|--------|
| Cámara    | `@capacitor/camera` | ✅ instalado y cableado |
| GPS       | `@capacitor/geolocation` | ✅ instalado y cableado |
| Archivos  | `@capawesome/capacitor-file-picker` | ✅ instalado y cableado |
| Bluetooth | `@capacitor-community/bluetooth-le` | ✅ funcionando en dispositivo (ver nota BLE) |
| NFC       | `@capgo/capacitor-nfc` | ✅ funcionando en dispositivo (ver nota NFC) |

### Nota sobre Bluetooth LE (causa raíz del fallo en dispositivo)

El escaneo BLE fallaba en Android físico (12+/API 31+) y la causa **no eran los
permisos del manifest** (están bien declarados), sino una inconsistencia entre
el manifest y la inicialización del plugin:

- El manifest declara `BLUETOOTH_SCAN` con `android:usesPermissionFlags="neverForLocation"`.
- Por tanto el plugin **debe** inicializarse con esa misma intención:
  `BleClient.initialize({ androidNeverForLocation: true })`.
- Con `initialize()` a secas, el plugin exige además `ACCESS_FINE_LOCATION` —que
  el manifest declaró que NO se deriva del escaneo— y el escaneo falla o vuelve
  vacío. **La bandera del manifest y la opción del `initialize` deben coincidir.**

Corregido en `web/assets/js/device.js` (`bleScan`), que además:
- comprueba `BleClient.isEnabled()` antes de escanear (si el BT está apagado, da
  un mensaje claro en lugar de fallar en silencio);
- reporta el error con `e.message || e.code` (antes salía `undefined`).

Recuerda: los permisos `BLUETOOTH_SCAN`/`BLUETOOTH_CONNECT` son de **runtime** en
API 31+; el plugin los solicita ("Dispositivos cercanos") al llamar a
`requestLEScan`. Tras tocar `device.js`: `npx cap sync android` y recompilar.

### Nota sobre NFC (resuelto con plugin nativo)

**Web NFC NO sirve dentro de la WebView.** La WebView de Capacitor expone la
interfaz `NDEFReader` y `scan()` se ejecuta, pero **deniega el permiso de NFC sin
diálogo** ("NFC permission request denied"): las peticiones de permiso web en
WebView pasan por `WebChromeClient.onPermissionRequest()`, que solo gestiona
audio/vídeo/MIDI/DRM — NFC no está en esa lista. Web NFC solo funciona al servir
la app en el navegador Chrome de Android, no empaquetada.

**Solución adoptada:** plugin nativo **`@capgo/capacitor-nfc` v9** (compatible con
Capacitor 9; Android usa `NfcAdapter` en reader mode, iOS Core NFC). Lectura por
eventos: `startScanning()` + `addListener("nfcEvent", …)`. Verificado en Android
físico (lee UID y, si existen, registros NDEF).

- **Android:** solo requiere `android.permission.NFC` en el manifest (ya está).
  Es permiso **normal**, concedido en la instalación → sin solicitud en runtime.
- **iOS:** añadir `NFCReaderUsageDescription` al `Info.plist` y el entitlement de
  Core NFC (`com.apple.developer.nfc.readersession.formats`).

`device.js` (`nfcRead`) usa el plugin cuando `isNative()`, y deja Web NFC solo
como ruta de navegador.

## Qué medir en el dispositivo (criterios go/no-go, sección 17)

- **Tamaño final** del APK/IPA (el runtime WASM pesa ~15 MB).
- **Arranque en frío** en un teléfono de gama media (no solo en emulador).
- **Suspender/reanudar**: que la WebView y el estado de Python sobrevivan.
- **Modo avión**: abrir sin red y comprobar todas las funciones locales.
- **Permisos**: flujo de solicitud correcto por plataforma.

## Nota de cumplimiento (Apple 2.5.2)

Todo el código Python viaja **dentro** del paquete (en `assets/public/python/` y
el runtime en `assets/public/assets/pyodide/`). No descargar ni ejecutar código
Python obtenido por red tras la revisión.
