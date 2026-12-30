/*
 * Ejemplo aislado del acceso a una capacidad nativa (cámara) vía Capacitor.
 * En el PoC, esta lógica vive en web/assets/js/app.js (takePhoto). Se deja aquí
 * documentado el patrón para cuando el módulo `device` crezca.
 *
 * Patrón general de acceso nativo en el enfoque Pyodide/WebView:
 *   UI (JS)  ->  Plugin nativo de Capacitor  ->  resultado  ->  (opcional) Python
 * Python NO habla con el hardware directamente; recibe/consume el resultado
 * a través del puente. Esto mantiene la lógica multiplataforma.
 */
export async function takePhoto(opts = {}) {
  if (!(window.Capacitor && Capacitor.isPluginAvailable?.("Camera"))) {
    return { available: false, reason: "Cámara disponible solo en dispositivo (Capacitor)." };
  }
  const { Camera } = Capacitor.Plugins;
  const photo = await Camera.getPhoto({
    quality: opts.quality ?? 60,
    resultType: "uri",
    allowEditing: false,
  });
  return { available: true, uri: photo.webPath || photo.path };
}
