# -*- coding: utf-8 -*-
"""Punto de entrada del lado Python y CONTRATO DEL PUENTE JS↔Python.

Principios (ver secciones 7 y 16.3 del documento de fundamentación):
  - Superficie mínima: solo los métodos registrados en HANDLERS son invocables
    (lista blanca). Cualquier otro método se rechaza.
  - Datos JSON-serializables en ambos sentidos.
  - Formato único de respuesta: {"ok": true, "data": ...}
                              o {"ok": false, "error": {"code","message","detail"}}
  - La validación de entrada ocurre AQUÍ, antes de tocar la lógica/datos.
"""
import json

import services
import db

HANDLERS = {}


def handler(name):
    def deco(fn):
        HANDLERS[name] = fn
        return fn
    return deco


@handler("app.ping")
def _ping(params):
    return {"pong": True, "echo": params}


@handler("demo.greet")
def _greet(params):
    return {"message": services.greet(params.get("name"))}


@handler("demo.add")
def _add(params):
    return {"result": services.add_numbers(params.get("a", 0), params.get("b", 0))}


@handler("notes.add")
def _notes_add(params):
    text = (params.get("text") or "").strip()
    if not text:
        raise ValueError("El texto de la nota no puede estar vacío")
    return db.add_note(text)


@handler("notes.list")
def _notes_list(params):
    return {"notes": db.list_notes()}


@handler("notes.summary")
def _notes_summary(params):
    return services.business_summary(db.list_notes())


# --- Capacidades nativas: la UI lee el hardware (vía Capacitor/Web API) y
# envía el resultado a Python, que lo valida y lo persiste en SQLite. ---

_VALID_KINDS = {"gps", "file", "nfc", "ble"}


@handler("device.event")
def _device_event(params):
    kind = params.get("kind")
    if kind not in _VALID_KINDS:
        raise ValueError("Tipo de evento no válido: " + str(kind))
    payload = params.get("payload")
    if not isinstance(payload, dict):
        raise ValueError("payload debe ser un objeto")
    return db.add_event(kind, payload)


@handler("device.events")
def _device_events(params):
    return {"events": db.list_events(int(params.get("limit", 50)))}


def dispatch(method, params_json):
    """Único punto de entrada llamado desde JavaScript."""
    try:
        params = json.loads(params_json) if params_json else {}
    except Exception as e:  # noqa: BLE001
        return json.dumps({
            "ok": False,
            "error": {"code": "BAD_PARAMS", "message": "params no es JSON válido", "detail": str(e)},
        })

    fn = HANDLERS.get(method)
    if fn is None:
        return json.dumps({
            "ok": False,
            "error": {"code": "NO_METHOD", "message": "método no autorizado: " + str(method)},
        })

    try:
        data = fn(params)
        return json.dumps({"ok": True, "data": data})
    except Exception as e:  # noqa: BLE001
        return json.dumps({
            "ok": False,
            "error": {"code": "HANDLER_ERROR", "message": str(e)},
        })
