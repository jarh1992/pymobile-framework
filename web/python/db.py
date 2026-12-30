# -*- coding: utf-8 -*-
"""Acceso a datos con SQLite (biblioteca estándar, incluida en Pyodide).

La base de datos vive en /data/app.db. Desde JavaScript se monta /data sobre
IndexedDB (IDBFS) para que los datos SOBREVIVAN a cierres y recargas de la
app — así se demuestra la persistencia local offline.
"""
import json
import os
import sqlite3

DB_PATH = "/data/app.db"
_conn = None


def get_conn():
    global _conn
    if _conn is None:
        os.makedirs("/data", exist_ok=True)
        _conn = sqlite3.connect(DB_PATH)
        _conn.execute(
            """
            CREATE TABLE IF NOT EXISTS notes (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                text       TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        _conn.execute(
            """
            CREATE TABLE IF NOT EXISTS device_events (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                kind       TEXT NOT NULL,           -- gps | file | nfc | ble
                payload    TEXT NOT NULL,           -- JSON con el detalle de la lectura
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        _conn.commit()
    return _conn


def add_note(text: str):
    conn = get_conn()
    cur = conn.execute("INSERT INTO notes(text) VALUES (?)", (text,))
    conn.commit()
    return {"id": cur.lastrowid, "text": text}


def list_notes():
    conn = get_conn()
    rows = conn.execute(
        "SELECT id, text, created_at FROM notes ORDER BY id DESC"
    ).fetchall()
    return [{"id": r[0], "text": r[1], "created_at": r[2]} for r in rows]


# --- Eventos de capacidades nativas (GPS, archivos, NFC, Bluetooth) ---

def add_event(kind: str, payload: dict):
    """Registra una lectura de una capacidad nativa. Demuestra el flujo
    nativo -> puente -> Python -> SQLite."""
    conn = get_conn()
    cur = conn.execute(
        "INSERT INTO device_events(kind, payload) VALUES (?, ?)",
        (kind, json.dumps(payload, ensure_ascii=False)),
    )
    conn.commit()
    return {"id": cur.lastrowid, "kind": kind}


def list_events(limit: int = 50):
    conn = get_conn()
    rows = conn.execute(
        "SELECT id, kind, payload, created_at FROM device_events "
        "ORDER BY id DESC LIMIT ?",
        (int(limit),),
    ).fetchall()
    return [
        {"id": r[0], "kind": r[1], "payload": json.loads(r[2]), "created_at": r[3]}
        for r in rows
    ]
