/*
 * PyMobile — Lógica de interfaz (demo Fase 1).
 * Llama a Python a través de window.PyMobile.call(...) y muestra el acceso
 * a una función nativa (cámara) a través de Capacitor cuando corre en dispositivo.
 */
(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const log = (msg) => {
    const el = $("#log");
    el.textContent = "> " + msg + "\n" + el.textContent;
  };

  function setStatus(text, cls) {
    const el = $("#status");
    el.textContent = text;
    el.className = "badge " + (cls || "text-bg-secondary");
  }

  window.addEventListener("pymobile:ready", (e) => {
    const m = e.detail || {};
    setStatus("Python listo (offline)", "text-bg-success");
    log(
      "Arranque: " + m.bootMs + " ms (runtime " + m.pyodideLoadMs +
      " ms + init " + m.pythonInitMs + " ms)"
    );
    $("#controls").removeAttribute("disabled");
    refreshNotes();
    refreshEvents();
  });

  window.addEventListener("pymobile:error", (e) => {
    setStatus("Error al iniciar", "text-bg-danger");
    log("ERROR: " + e.detail);
  });

  async function refreshNotes() {
    try {
      const r = await PyMobile.call("notes.list", {});
      const ul = $("#notes");
      ul.innerHTML = "";
      r.notes.forEach((n) => {
        const li = document.createElement("li");
        li.className = "list-group-item d-flex justify-content-between";
        li.innerHTML =
          '<span>' + escapeHtml(n.text) + '</span>' +
          '<small class="text-muted">#' + n.id + '</small>';
        ul.appendChild(li);
      });
      const s = await PyMobile.call("notes.summary", {});
      $("#summary").textContent =
        s.count + " nota(s) · " + s.total_chars + " caracteres · media " +
        s.avg_len.toFixed(1);
    } catch (err) {
      log("ERROR notes.list: " + err.message);
    }
  }

  async function refreshEvents() {
    try {
      const r = await PyMobile.call("device.events", {});
      const ul = $("#events");
      ul.innerHTML = "";
      $("#eventsEmpty").style.display = r.events.length ? "none" : "block";
      r.events.forEach((ev) => {
        const li = document.createElement("li");
        li.className = "list-group-item";
        li.innerHTML =
          '<span class="badge text-bg-secondary me-2">' + ev.kind + "</span>" +
          escapeHtml(JSON.stringify(ev.payload));
        ul.appendChild(li);
      });
    } catch (err) {
      log("ERROR device.events: " + err.message);
    }
  }

  // Ejecuta un adaptador de capacidad, informa el resultado y refresca eventos.
  async function runCapability(label, fn) {
    try {
      const r = await fn();
      if (r && r.ok) {
        log(label + " ✓ (" + r.via + "): " + JSON.stringify(r.data));
        refreshEvents();
      } else {
        log(label + " — " + (r ? r.reason : "sin resultado"));
      }
    } catch (err) {
      log(label + " ERROR: " + err.message);
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  }

  // --- Wiring de la UI ---
  window.addEventListener("DOMContentLoaded", () => {
    $("#btnGreet").addEventListener("click", async () => {
      const name = $("#nameInput").value;
      const r = await PyMobile.call("demo.greet", { name });
      log(r.message);
    });

    $("#btnAdd").addEventListener("click", async () => {
      const r = await PyMobile.call("demo.add", { a: 20, b: 22 });
      log("demo.add(20, 22) = " + r.result);
    });

    $("#btnAddNote").addEventListener("click", async () => {
      const text = $("#noteInput").value;
      try {
        await PyMobile.call("notes.add", { text });
        $("#noteInput").value = "";
        log("Nota guardada en SQLite (persistida en el dispositivo).");
        refreshNotes();
      } catch (err) {
        log("ERROR notes.add: " + err.message + " [" + (err.code || "") + "]");
      }
    });

    $("#btnCamera").addEventListener("click", () => runCapability("Cámara", () => PyMobileDevice.takePhoto()));
    $("#btnGps").addEventListener("click", () => runCapability("GPS", () => PyMobileDevice.getLocation()));
    $("#btnFile").addEventListener("click", () => runCapability("Archivo", () => PyMobileDevice.pickFile()));
    $("#btnNfc").addEventListener("click", () => runCapability("NFC", () => PyMobileDevice.nfcRead()));
    $("#btnBle").addEventListener("click", () => runCapability("Bluetooth", () => PyMobileDevice.bleScan()));
  });

})();
