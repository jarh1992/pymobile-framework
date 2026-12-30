# -*- coding: utf-8 -*-
"""Pruebas de la lógica de negocio con CPython de escritorio.

Demuestra el patrón de la sección 8: la lógica pura se prueba SIN navegador
ni runtime móvil. Ejecuta:  python3 tests/test_services.py
(o con pytest si está instalado).
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "web", "python"))
import services  # noqa: E402


def test_greet_default():
    assert "mundo" in services.greet("")


def test_greet_name():
    assert "PyMobile" in services.greet("PyMobile")


def test_add():
    assert services.add_numbers(2, 3) == 5


def test_summary_empty():
    s = services.business_summary([])
    assert s["count"] == 0 and s["avg_len"] == 0


def test_summary_values():
    s = services.business_summary([{"text": "ab"}, {"text": "cdef"}])
    assert s["count"] == 2 and s["total_chars"] == 6 and s["avg_len"] == 3


if __name__ == "__main__":
    import traceback

    fns = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    ok = 0
    for fn in fns:
        try:
            fn()
            ok += 1
            print("PASS", fn.__name__)
        except Exception:
            print("FAIL", fn.__name__)
            traceback.print_exc()
    print(f"\n{ok}/{len(fns)} pruebas superadas")
    sys.exit(0 if ok == len(fns) else 1)
