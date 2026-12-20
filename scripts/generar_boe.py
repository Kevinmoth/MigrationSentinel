#!/usr/bin/env python3
"""Genera boe_epicos.json desde la lista de BoE épicos de nivel 80.

Uso:  python scripts/generar_boe.py

La lista de objetos "Bound on Equip" (ligados al equipar) que usa la regla de
acumulación está en Boes_nuevo.xlsx. Se admite también la CSV antigua como
respaldo. Cada entrada del catálogo guarda nombre, ranura, ilvl y de dónde sale,
para poder explicar el hallazgo.
"""
from __future__ import annotations

import csv
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent


def buscar_fuente() -> Path:
    """Prefiere el xlsx nuevo y, si no está, la CSV que se usaba antes."""
    for patron in ("Boes_nuevo.xlsx", "BoE*.xlsx", "*BoE*.xlsx"):
        for ruta in sorted(RAIZ.glob(patron)):
            if ruta.is_file():
                return ruta
    candidatas = sorted(RAIZ.glob("BoE*.csv")) + sorted(RAIZ.glob("*BoE*.csv"))
    if not candidatas:
        raise SystemExit("No se encuentra la lista de BoE (xlsx o csv) en la raíz del repositorio")
    return candidatas[0]


def leer_filas(ruta: Path) -> list[dict]:
    if ruta.suffix.lower() == ".xlsx":
        try:
            import openpyxl
        except ImportError:
            raise SystemExit("Para leer %s hace falta openpyxl: pip install openpyxl" % ruta.name)
        hoja = openpyxl.load_workbook(ruta, read_only=True, data_only=True).active
        filas = hoja.iter_rows(values_only=True)
        cabecera = ["" if c is None else str(c).strip() for c in next(filas, ())]
        return [dict(zip(cabecera, fila)) for fila in filas]
    with ruta.open(encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh))


def texto(valor) -> str:
    return "" if valor is None else str(valor).strip()


def entero(valor) -> int:
    try:
        return int(float(valor))
    except (TypeError, ValueError):
        return 0


def main() -> None:
    ruta = buscar_fuente()
    filas = leer_filas(ruta)

    catalogo = {}
    for f in filas:
        id_ = entero(f.get("ID"))
        if not id_:
            continue
        grupo = texto(f.get("Raid / Profesión") or f.get("Raid / Profesion"))
        info = catalogo.setdefault(str(id_), {
            # La web está en español y el nombre del objeto se muestra tal cual,
            # así que se usa el nombre español (con la CSV antigua, el inglés).
            "nombre": texto(f.get("Nombre (ES)") or f.get("Nombre") or f.get("Nombre (EN)")),
            "slot": texto(f.get("Slot")),
            "ilvl": entero(f.get("iLvl")),
            "origen": texto(f.get("Origen")),
            "grupo": grupo,
        })
        # una misma pieza puede caer en dos sitios (BCE, NSU, ICC...)
        fuentes = info.setdefault("fuentes", [])
        if grupo and grupo not in fuentes:
            fuentes.append(grupo)

    salida = RAIZ / "boe_epicos.json"
    salida.write_text(json.dumps(catalogo, ensure_ascii=False, indent=0, sort_keys=True),
                      encoding="utf-8")
    print("origen:  %s (%d filas)" % (ruta.name, len(filas)))
    print("escrito: %s (%.0f KB, %d objetos)" % (
        salida.name, salida.stat().st_size / 1024, len(catalogo)))


if __name__ == "__main__":
    main()
