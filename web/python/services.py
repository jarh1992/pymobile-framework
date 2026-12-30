# -*- coding: utf-8 -*-
"""Lógica de negocio PURA (sin dependencias de Pyodide ni del navegador).

Al no depender del runtime móvil, este módulo se puede probar con CPython
de escritorio (ver tests/test_services.py). Es el patrón recomendado:
mantener la lógica testeable separada del puente y del entorno.
"""


def greet(name: str | None) -> str:
    name = (name or "").strip() or "mundo"
    return f"Hola, {name} — esto se ejecutó en Python local."


def add_numbers(a, b):
    return float(a) + float(b)


def business_summary(notes):
    """Ejemplo de regla de negocio sobre datos locales."""
    count = len(notes)
    total_chars = sum(len((n.get("text") or "")) for n in notes)
    return {
        "count": count,
        "total_chars": total_chars,
        "avg_len": (total_chars / count) if count else 0,
    }
