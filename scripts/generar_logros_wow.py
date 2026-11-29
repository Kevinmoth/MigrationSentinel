#!/usr/bin/env python3
"""Genera web/logros-wow.js a partir de achievements.json.

Uso:  python scripts/generar_logros_wow.py /ruta/a/achievements.json

El JSON original (1.820 logros, 2 MB) trae icono, categoria y el arbol de
requisitos completo. Para el tooltip de la web solo hace falta el nombre, la
descripcion, la faccion y los primeros requisitos, asi que se escribe un mapa
compacto id -> [nombre, descripcion, faccion, requisitos, total].

Los requisitos se recortan porque hay metas con mas de 400; el tooltip muestra
los primeros y una linea con los que faltan. No editar logros-wow.js a mano.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "web" / "logros-wow.js"
MAX_REQUISITOS = 8


def main() -> None:
    origen = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ.parent / "achievements.json"
    if not origen.exists():
        raise SystemExit("no encuentro %s" % origen)

    datos = json.loads(origen.read_text(encoding="utf-8"))
    logros = {}
    for a in datos["achievements"]:
        reqs = a.get("requirements") or []
        cortos = []
        for r in reqs[:MAX_REQUISITOS]:
            nombre = (r.get("name") or "").strip()
            if not nombre:
                continue
            cantidad = r.get("quantity") or 1
            cortos.append([nombre, cantidad] if cantidad > 1 else [nombre])
        logros[str(a["id"])] = [
            (a.get("name") or "").strip(),
            (a.get("description") or "").strip(),
            a.get("faction", 3),
            cortos,
            len(reqs),
        ]

    texto = json.dumps(logros, ensure_ascii=False, separators=(",", ":"))
    contenido = (
        "// Descripciones de logros 3.3.5 para el tooltip de la web.\n"
        "// Generado desde achievements.json; no editar a mano.\n"
        "// Ejecutar scripts/generar_logros_wow.py\n"
        "window.LOGROS_WOW = " + texto + ";\n"
    )
    SALIDA.write_text(contenido, encoding="utf-8")

    print("escrito %s (%.0f KB) con %d logros"
          % (SALIDA.relative_to(RAIZ), SALIDA.stat().st_size / 1024, len(logros)))


if __name__ == "__main__":
    main()
