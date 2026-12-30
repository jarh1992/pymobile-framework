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

window.CapCore = {
  isNativePlatform: () => Capacitor.isNativePlatform(),
  getPlatform: () => Capacitor.getPlatform(),
  isPluginAvailable: (n) => Capacitor.isPluginAvailable(n),
};

window.Cap = { Camera, Geolocation, FilePicker, BleClient };

// NFC: no hay plugin libre compatible con Capacitor 9 al momento de escribir.
// Ver native/README-build.md. device.js detecta Web NFC / plugin si aparece.
