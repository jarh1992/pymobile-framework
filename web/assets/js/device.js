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
  async function nfcRead() {
    // No hay plugin NFC libre compatible con Capacitor 9 (ver README). Si en el
    // futuro se añade uno, quedará registrado y se detecta aquí.
    const avail = window.CapCore && window.CapCore.isPluginAvailable;
    if (avail && (window.CapCore.isPluginAvailable("Nfc") || window.CapCore.isPluginAvailable("NFC"))) {
      return no("nfc", "Plugin NFC presente: acerca una etiqueta (no simulable aquí).");
    }
    if ("NDEFReader" in window) {
      return no("nfc", "Web NFC disponible (Android/Chrome): requiere gesto del usuario para escanear.");
    }
    return no("nfc", "NFC requiere dispositivo + plugin compatible con Capacitor 9 (ver native/README-build.md).");
  }

  // ------------------------------------------------------------ BLUETOOTH ----
  async function bleScan(opts) {
    opts = opts || {};
    if (isNative() && P().BleClient) {
      try {
        await P().BleClient.initialize();
        const devices = [];
        await P().BleClient.requestLEScan({}, (res) => {
          if (res && res.device) devices.push(res.device.deviceId);
        });
        await new Promise((r) => setTimeout(r, opts.timeoutMs || 2500));
        await P().BleClient.stopLEScan();
        const data = { devices: devices.length };
        await persist("ble", data);
        return ok("ble", "capacitor", data);
      } catch (e) {
        return no("ble", "BLE no disponible: " + e.message);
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
