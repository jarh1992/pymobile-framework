/*
 * Punto de entrada que empaqueta los plugins de Capacitor (esbuild) y los
 * expone en `window` para que la app (sin framework) los use con <script>.
 *
 * El MISMO archivo sirve en dispositivo (implementación nativa del plugin) y en
 * navegador (implementación web del plugin, si existe). device.js decide cuál
 * usar según `CapCore.isNativePlatform()`.
 *
 * Construir con:  npm run bundle   (genera web/assets/js/cap.bundle.js)
 */
import { Capacitor } from "@capacitor/core";
import { Camera } from "@capacitor/camera";
import { Geolocation } from "@capacitor/geolocation";
import { FilePicker } from "@capawesome/capacitor-file-picker";
import { BleClient } from "@capacitor-community/bluetooth-le";
import { CapacitorNfc } from "@capgo/capacitor-nfc";

window.CapCore = {
  isNativePlatform: () => Capacitor.isNativePlatform(),
  getPlatform: () => Capacitor.getPlatform(),
  isPluginAvailable: (n) => Capacitor.isPluginAvailable(n),
};

window.Cap = { Camera, Geolocation, FilePicker, BleClient, CapacitorNfc };

// NFC: plugin nativo @capgo/capacitor-nfc (compatible con Capacitor 9).
// Android usa NfcAdapter (reader mode); iOS, Core NFC. No existe en web: ahí
// device.js recurre a Web NFC (solo navegador Chrome, no dentro de la WebView).
