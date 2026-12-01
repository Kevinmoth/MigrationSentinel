#!/usr/bin/env python3
"""Genera web/objetos.js con el nombre de cada objeto a partir de la BD local.

Uso:  python scripts/generar_objetos_web.py

Lee bd_objetos/objetos_wow_3355.csv (id, nombre_es, ...) y escribe el mapa
ID -> nombre que usa la bitacora para mostrar la entrega de objetos. El CSV
no se versiona, asi que este script es el origen del archivo generado.
"""
from __future__ import annotations

import csv
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
WEB = RAIZ / "web"
CSV = RAIZ / "bd_objetos" / "objetos_wow_3355.csv"


def main() -> None:
    nombres: dict[str, str] = {}
    with CSV.open(encoding="utf-8", errors="replace", newline="") as f:
        for fila in csv.DictReader(f):
            nombre = (fila.get("nombre_es") or "").strip()
            if nombre:
                nombres[fila["id"]] = nombre

    partes = [
        "// Nombres de objetos 3.3.5 (ID -> nombre en espanol). Generado desde",
        "// bd_objetos/objetos_wow_3355.csv. No editar a mano: ejecutar",
        "// scripts/generar_objetos_web.py",
        "const OBJETOS = " + json.dumps(nombres, ensure_ascii=False, separators=(",", ":")) + ";",
    ]
    salida = WEB / "objetos.js"
    salida.write_text("\n".join(partes), encoding="utf-8")

    print("escrito %s (%.0f KB)" % (salida.relative_to(RAIZ), salida.stat().st_size / 1024))
    print("objetos con nombre: %d" % len(nombres))


if __name__ == "__main__":
    main()
