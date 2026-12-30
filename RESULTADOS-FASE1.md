# Resultados de la prueba de viabilidad (Fase 1)

Medición ejecutada con `npm run measure` (Chromium headless, Pyodide 0.26.4).
**Importante:** estas cifras son de escritorio y sirven como *piso*: en un
dispositivo móvil de gama media serán **más lentas**. La validación en
dispositivo real sigue pendiente (requiere Android SDK / macOS+Xcode).

## Qué quedó demostrado ✅

| Hipótesis de la Fase 1                                   | Resultado |
|----------------------------------------------------------|-----------|
| Python ejecutándose localmente dentro de la WebView      | ✅ Sí (Pyodide/WASM) |
| Funciona **sin conexión** (recursos locales, sin CDN)    | ✅ Sí (runtime, bootstrap y paquetes empaquetados) |
| **SQLite** operativo desde Python                         | ✅ Sí (`sqlite3` cargado como paquete) |
| **Persistencia** de datos entre cierres/recargas          | ✅ Sí (FS montado sobre IndexedDB) |
| Puente JS↔Python con contrato y **lista blanca**          | ✅ Sí (método no autorizado → `NO_METHOD`) |
| Lógica de negocio Python **testeable** en escritorio      | ✅ Sí (5/5 pruebas) |
| Módulo **`device`** (adaptadores de capacidades nativas)   | ✅ Sí (ver tabla abajo) |

## Capacidades nativas (módulo `device`)

Cada capacidad intenta el plugin nativo (Capacitor); si no, usa la API web; si
tampoco, degrada con un mensaje. Validado en el arnés (Chromium, geolocalización
simulada; selección de archivo automatizada). NFC/BLE no tienen hardware en
escritorio, por lo que se valida que **degraden correctamente**.

| Capacidad | En el arnés (escritorio) | En dispositivo (pendiente) |
|-----------|--------------------------|----------------------------|
| Cámara    | — (requiere cámara/gesto) | `@capacitor/camera` |
| GPS       | ✅ OK (ruta web, lectura persistida en SQLite) | `@capacitor/geolocation` |
| Archivos  | ✅ OK (`<input type=file>`, persistido en SQLite) | file-picker + `<input>` |
| NFC       | ✅ degradación correcta ("solo en dispositivo") | plugin NFC (iOS: Core NFC) |
| Bluetooth | ✅ degradación correcta ("solo en dispositivo") | `@capacitor-community/bluetooth-le` |

**Flujo nativo→Python→SQLite confirmado:** las lecturas de GPS y archivo se
enviaron por el puente a Python y quedaron guardadas como eventos en SQLite
(tabla `device_events`), recuperables con `device.events`.

## Métricas observadas (escritorio, piso)

- **Arranque en frío:** ~2.8 s (runtime ~2.5 s + init Python ~0.3 s).
- **Peso del runtime empaquetado:** **15.5 MB** (`pyodide` core + `sqlite3`),
  que se suma al tamaño de la app. El stdlib comprimido (~2.3 MB) y el `.wasm`
  (~10 MB) son el grueso.

## Hallazgos técnicos relevantes (que el planteamiento no anticipaba)

1. **`sqlite3` no está en la stdlib base de Pyodide.** Es un paquete *aparte*
   (`sqlite3-1.0.0.zip`) que hay que **empaquetar localmente** y cargar con
   `loadPackage("sqlite3")`. El paquete npm "slim" de Pyodide no lo incluye;
   se obtiene del release de GitHub (el script lo hace y verifica el sha256).
   → Generaliza a: *cualquier* dependencia nativa/no-pura debe existir como
   paquete precompilado a WASM y viajar dentro de la app.

2. **El puente debe ser seguro ante concurrencia.** Una primera versión usaba
   variables globales compartidas para pasar los argumentos; al solaparse dos
   llamadas (una de la UI y otra de prueba) una pisaba a la otra. Se corrigió
   llamando a `dispatch` por referencia directa (atómico desde JS). Es una
   lección de diseño para el contrato del puente del framework.

## APK de Android compilado ✅ (dato de peso real)

Se compiló el **APK de debug** de extremo a extremo:

- **`app-debug.apk` = 25 MB** (paquete `com.example.pymobile.poc`). Este es el
  **peso real** que importa para el criterio go/no-go, no solo el runtime.
- Verificado con `aapt2`: contiene **todos los permisos** (ubicación, cámara,
  Bluetooth, NFC) y, empaquetados dentro (`assets/public/…`), la **lógica
  Python** (`main.py`), el **runtime Pyodide** (`pyodide.asm.wasm`, 10 MB), el
  paquete **`sqlite3`** y el **bundle de plugins**. Es decir, todo el código
  viaja dentro del APK (coherente con Apple 2.5.2 / offline).

### Qué hizo falta para compilar aquí (y es reproducible)

1. **Node ≥ 24** para el CLI de Capacitor 9.
2. Permitir el host **`dl.google.com`** (descargas del SDK).
3. **Android SDK**: platform-tools, `platforms;android-37.0`, `build-tools;37.0.0`.
   - Detalle real: la API 37 se publica con **versiones menores**
     (`android-37.0`), que el `sdkmanager` clásico de 2024 no instala; hubo que
     usar command-line tools más nuevas. Una dependencia de Capacitor 9 **exige
     compileSdk ≥ 37**, así que 36 no basta.
4. `JDK 21` + `Gradle` (ya presentes). Build con `./gradlew assembleDebug`.

> **Pendiente de dispositivo real:** instalar el APK y medir arranque en frío,
> suspender/reanudar, modo avión y permisos. La compilación solo prueba que
> **empaqueta y construye**; el comportamiento en runtime se mide en el teléfono.

## Integración de Capacitor (hecha)

- Capacitor 9 + plugins instalados y empaquetados (esbuild): cámara, GPS,
  selector de archivos, Bluetooth LE.
- **Plataforma Android generada** (`android/`), con los 4 plugins registrados en
  Gradle y **permisos declarados** en `AndroidManifest.xml`.
- `device.js` usa el plugin nativo en dispositivo y la API web en navegador.
- **Pendiente de máquina:** compilar (Android SDK) y generar iOS (macOS+Xcode).
- **NFC:** sin plugin libre compatible con Capacitor 9 hoy; detectado y
  documentado (ver `native/README-build.md`).
- **Requisito:** el CLI de Capacitor 9 necesita **Node ≥ 24**.

## Lectura contra los criterios go / no-go (sección 17 del documento)

- **Arranque:** aceptable en escritorio; **medir en dispositivo** antes de
  decidir. Si en gama media supera ~varios segundos, mitigar con splash /
  precarga o evaluar el plan B (CPython nativo).
- **Peso:** 15.5 MB de runtime es asumible para muchas apps, pero súmese el
  shell nativo. **Medir el APK/IPA final.**
- **Paquetes:** confirmar que TODAS las dependencias del proyecto existen como
  wheels WASM; si alguna no, este enfoque no sirve para esa app → plan B.
- **Tiendas:** todo el código viaja empaquetado (compatible con Apple 2.5.2);
  falta validar el empaquetado real y Play 16 KB en dispositivo.

## Veredicto provisional

El enfoque **Pyodide/WASM es viable** para el núcleo (Python offline + SQLite +
puente + UI web) y colapsa las tres piezas difíciles de la arquitectura
original en una sola. **Falta la validación en dispositivo real** (arranque,
tamaño, suspender/reanudar, modo avión, permisos nativos) para confirmar el
"go". Mantener el plan B (Chaquopy + CPython iOS) como alternativa si falla
el peso, el arranque o la disponibilidad de algún paquete nativo.
