/*
 * PyMobile — Módulo `device`: adaptadores de capacidades nativas.
 * -----------------------------------------------------------------
 * Estrategia por capacidad (sección 5.8 del documento):
 *   1) En DISPOSITIVO (Capacitor nativo) -> plugin real (window.Cap.*).
 *   2) En NAVEGADOR/WebView sin nativo   -> API web equivalente.
 *   3) Sin ninguna de las dos            -> degradar con mensaje claro.
 *
 * Los plugins se empaquetan en cap.bundle.js (ver src/cap-bundle.js).
 * Toda lectura exitosa se envía a Python (device.event) y se guarda en SQLite:
 * flujo hardware -> puente -> Python -> base de datos.
 */
(function () {
  "use strict";

  const isNative = () => !!(window.CapCore && window.CapCore.isNativePlatform && window.CapCore.isNativePlatform());
  const P = () => window.Cap || {};
  const ok = (kind, via, data) => ({ ok: true, kind, via, data });
  const no = (kind, reason) => ({ ok: false, kind, reason });

  // --- Helpers NDEF (decodifican los registros que entrega el plugin NFC) ---
  const bytesToStr = (bytes) => {
    try { return new TextDecoder("utf-8").decode(new Uint8Array(bytes || [])); }
    catch (_) { return null; }
  };
  const bytesToHex = (bytes) => (bytes || []).map((b) => b.toString(16).padStart(2, "0")).join(":");

  // Prefijos de URI del estándar NFC Forum (los más comunes; resto -> "").
  const URI_PREFIXES = [
    "", "http://www.", "https://www.", "http://", "https://", "tel:", "mailto:",
    "ftp://anonymous:anonymous@", "ftp://ftp.", "ftps://", "sftp://", "smb://",
    "nfs://", "ftp://", "dav://", "news:", "telnet://", "imap:", "rtsp://",
    "urn:", "pop:", "sip:", "sips:", "tftp:", "btspp://", "btl2cap://", "btgoep://",
    "tcpobex://", "irdaobex://", "file://", "urn:epc:id:", "urn:epc:tag:",
    "urn:epc:pat:", "urn:epc:raw:", "urn:epc:", "urn:nfc:",
  ];

  // Convierte un registro NDEF (bytes) a algo legible. Best-effort.
  function mapNdefRecord(rec) {
    const typeStr = bytesToStr(rec.type);
    let text = null;
    try {
      if (rec.tnf === 1 && typeStr === "T") {
        // Registro de texto: [estado][lang][texto]; bits 0-5 del estado = long. idioma.
        const langLen = (rec.payload[0] || 0) & 0x3f;
        text = bytesToStr(rec.payload.slice(1 + langLen));
      } else if (rec.tnf === 1 && typeStr === "U") {
        // Registro URI: [codigo-prefijo][resto].
        text = (URI_PREFIXES[rec.payload[0]] || "") + bytesToStr(rec.payload.slice(1));
      } else {
        text = bytesToStr(rec.payload);
      }
    } catch (_) { text = null; }
    return { tnf: rec.tnf, type: typeStr, text };
  }

  async function persist(kind, data) {
    try {
      if (window.PyMobile && window.PyMobile.ready) {
        await window.PyMobile.call("device.event", { kind, payload: data });
      }
    } catch (e) {
      console.warn("No se pudo persistir el evento", kind, e);
    }
  }

  // ---------------------------------------------------------------- GPS ----
  async function getLocation(opts) {
    opts = opts || {};
    if (isNative() && P().Geolocation) {
      try {
        const pos = await P().Geolocation.getCurrentPosition({ enableHighAccuracy: !!opts.highAccuracy });
        const data = { lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy };
        await persist("gps", data);
        return ok("gps", "capacitor", data);
      } catch (e) {
        return no("gps", "Permiso denegado o sin señal: " + e.message);
      }
    }
    if (navigator.geolocation) {
      try {
        const pos = await new Promise((res, rej) =>
          navigator.geolocation.getCurrentPosition(res, rej, { timeout: 10000, enableHighAccuracy: !!opts.highAccuracy }));
        const data = { lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy };
        await persist("gps", data);
        return ok("gps", "web", data);
      } catch (e) {
        return no("gps", "Permiso denegado o sin señal: " + (e && e.message || e));
      }
    }
    return no("gps", "Geolocalización no disponible en esta plataforma.");
  }

  // ------------------------------------------------------------- ARCHIVO ----
  async function pickFile(opts) {
    opts = opts || {};
    if (isNative() && P().FilePicker) {
      try {
        const r = await P().FilePicker.pickFiles({ readData: false });
        const f = (r.files && r.files[0]) || null;
        if (!f) return no("file", "No se seleccionó archivo.");
        const data = { name: f.name, size: f.size, type: f.mimeType || "desconocido", preview: null };
        await persist("file", data);
        return ok("file", "capacitor", data);
      } catch (e) {
        return no("file", "Selección cancelada: " + e.message);
      }
    }
    // Ruta web: <input type=file> (funciona también dentro de la WebView)
    const input = document.getElementById("filePicker");
    if (input) {
      return await new Promise((resolve) => {
        input.value = "";
        input.onchange = async () => {
          const f = input.files && input.files[0];
          if (!f) return resolve(no("file", "No se seleccionó archivo."));
          let preview = null;
          if ((f.type.startsWith("text/") || /json|toml|xml|csv/.test(f.type) || f.size < 4096) && f.size < 1e6) {
            preview = (await f.text().catch(() => null));
            if (preview) preview = preview.slice(0, 200);
          }
          const data = { name: f.name, size: f.size, type: f.type || "desconocido", preview };
          await persist("file", data);
          resolve(ok("file", "web", data));
        };
        input.click();
      });
    }
    return no("file", "Selección de archivos no disponible en esta plataforma.");
  }

  // ---------------------------------------------------------------- NFC ----
  // Lectura real de etiquetas NFC. Dos rutas:
  //   1) DISPOSITIVO: plugin nativo @capgo/capacitor-nfc (Android NfcAdapter /
  //      iOS Core NFC). Es la ruta válida dentro de la app empaquetada.
  //   2) NAVEGADOR: Web NFC (NDEFReader), SOLO en Chrome de Android al servir la
  //      app. NO funciona dentro de la WebView de Capacitor (la WebView deniega
  //      el permiso de NFC sin diálogo); por eso para la app usamos el plugin.
  // El permiso Android NFC es "normal" (concedido en la instalación por el
  // manifest), así que no hay solicitud en runtime.
  async function nfcRead(opts) {
    opts = opts || {};

    // --- Ruta 1: plugin nativo (dispositivo) ---
    if (isNative() && P().CapacitorNfc) {
      const Nfc = P().CapacitorNfc;
      let listener = null;
      let timer = null;
      try {
        const { supported } = await Nfc.isSupported();
        if (!supported) return no("nfc", "El dispositivo no tiene hardware NFC.");
        const { status } = await Nfc.getStatus();
        if (status !== "NFC_OK") {
          return no("nfc", status === "NFC_DISABLED"
            ? "NFC está desactivado; actívalo en los ajustes del sistema."
            : "NFC no disponible (" + status + ").");
        }

        const result = await new Promise((resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error("tiempo agotado: no se acercó ninguna etiqueta.")),
            opts.timeoutMs || 15000
          );
          Nfc.addListener("nfcEvent", (event) => {
            const tag = (event && event.tag) || {};
            resolve({
              serialNumber: (tag.id && tag.id.length) ? bytesToHex(tag.id) : null,
              tagType: tag.type || null,
              techTypes: tag.techTypes || [],
              records: (tag.ndefMessage || []).map(mapNdefRecord),
            });
          }).then((h) => { listener = h; }).catch(reject);
          Nfc.startScanning().catch(reject);
        });

        await persist("nfc", result);
        return ok("nfc", "capacitor", result);
      } catch (e) {
        return no("nfc", "NFC: " + (e && (e.message || e.code) || e));
      } finally {
        if (timer) clearTimeout(timer);
        if (listener) { try { await listener.remove(); } catch (_) {} }
        try { await Nfc.stopScanning(); } catch (_) {}
      }
    }

    // --- Ruta 2: Web NFC (solo navegador Chrome de Android) ---
    // IMPORTANTE: `scan()` exige activación por gesto; la UI invoca nfcRead en el
    // click, así que NO se pone ningún `await` antes de llamarlo.
    if (typeof NDEFReader !== "undefined") {
      try {
        const reader = new NDEFReader();
        const ctrl = new AbortController();
        const result = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            ctrl.abort();
            reject(new Error("tiempo agotado: no se acercó ninguna etiqueta."));
          }, opts.timeoutMs || 15000);
          reader.onreadingerror = () => {
            clearTimeout(timer); ctrl.abort();
            reject(new Error("no se pudo leer la etiqueta; acércala bien al lector."));
          };
          reader.onreading = (event) => {
            clearTimeout(timer); ctrl.abort();
            const records = [];
            for (const rec of event.message.records) {
              let value = null;
              try {
                value = new TextDecoder(rec.encoding || "utf-8").decode(rec.data);
              } catch (_) { value = null; }
              records.push({ recordType: rec.recordType, mediaType: rec.mediaType || null, text: value });
            }
            resolve({ serialNumber: event.serialNumber || null, records });
          };
          reader.scan({ signal: ctrl.signal }).catch((e) => { clearTimeout(timer); reject(e); });
        });
        await persist("nfc", result);
        return ok("nfc", "web-nfc", result);
      } catch (e) {
        return no("nfc", "NFC (Web NFC): " + (e && (e.message || e.name) || e) +
          " — dentro de la app usa el plugin nativo; Web NFC solo va en Chrome.");
      }
    }

    // --- Ruta 3: sin NFC disponible ---
    return no("nfc", "NFC no disponible: sin plugin nativo ni Web NFC (ver native/README-build.md).");
  }

  // ------------------------------------------------------------ BLUETOOTH ----
  async function bleScan(opts) {
    opts = opts || {};
    if (isNative() && P().BleClient) {
      try {
        // El manifest declara BLUETOOTH_SCAN con `neverForLocation`; para que
        // el plugin NO exija además ACCESS_FINE_LOCATION hay que inicializar con
        // androidNeverForLocation:true. Si no coinciden, el escaneo falla o
        // vuelve vacío en Android 12+ (API 31+). Esta era la causa del fallo.
        await P().BleClient.initialize({ androidNeverForLocation: true });

        // El adaptador debe estar encendido; si no, el escaneo falla sin
        // explicación. Los permisos BLUETOOTH_SCAN/CONNECT (runtime en API 31+)
        // los solicita el propio plugin al llamar a requestLEScan.
        const enabled = await P().BleClient.isEnabled();
        if (!enabled) {
          return no("ble", "El Bluetooth está apagado. Actívalo e inténtalo de nuevo.");
        }

        const seen = new Map();
        await P().BleClient.requestLEScan({ allowDuplicates: false }, (res) => {
          if (res && res.device) seen.set(res.device.deviceId, res.device.name || null);
        });
        await new Promise((r) => setTimeout(r, opts.timeoutMs || 4000));
        await P().BleClient.stopLEScan();
        const data = { devices: seen.size };
        await persist("ble", data);
        return ok("ble", "capacitor", data);
      } catch (e) {
        return no("ble", "BLE falló: " + (e && (e.message || e.code) || e));
      }
    }
    if (navigator.bluetooth) {
      return no("ble", "Web Bluetooth disponible: requiere gesto del usuario para elegir un dispositivo.");
    }
    return no("ble", "Bluetooth LE disponible solo en dispositivo con plugin BLE.");
  }

  // ---------------------------------------------------------------- Cámara --
  async function takePhoto(opts) {
    opts = opts || {};
    if (isNative() && P().Camera) {
      try {
        const photo = await P().Camera.getPhoto({ quality: opts.quality || 60, resultType: "uri", allowEditing: false });
        const data = { uri: photo.webPath || photo.path };
        await persist("file", { name: "foto", type: "image", uri: data.uri });
        return ok("camera", "capacitor", data);
      } catch (e) {
        return no("camera", "Cámara cancelada/falló: " + e.message);
      }
    }
    return no("camera", "Cámara disponible solo en dispositivo (Capacitor).");
  }

  window.PyMobileDevice = {
    getLocation: getLocation,
    pickFile: pickFile,
    nfcRead: nfcRead,
    bleScan: bleScan,
    takePhoto: takePhoto,
  };
})();
