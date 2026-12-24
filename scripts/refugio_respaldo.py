"""Operaciones de laboratorio y verificación sin conexión a Django.

La fuente siempre se abre en modo de lectura. La copia exige un nombre nuevo.
No imprime filas, identidades ni secretos.
"""
import argparse
import os
import sqlite3
from contextlib import closing
from itertools import zip_longest
from pathlib import Path

TABLAS = (
    "nucleo_mascotagremio",
    "nucleo_cuidadomascota",
    "nucleo_premiomascota",
    "nucleo_notificaciongremio",
    "nucleo_controlmascotas",
    "nucleo_intercambiomascota",
)


def lectura(path):
    return closing(sqlite3.connect(path.resolve(strict=True).as_uri() + "?mode=ro", uri=True))


def comprobar(db):
    if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise ValueError("Falló integrity_check")
    if db.execute("PRAGMA foreign_key_check").fetchone():
        raise ValueError("Referencias rotas")
    tablas = {t[0] for t in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    if not tablas.issuperset(TABLAS[:5]):
        raise ValueError("La fuente no contiene el esquema histórico requerido")
    return tablas


def comparar(antes, despues):
    previas = comprobar(antes)
    actuales = comprobar(despues)
    for tabla in TABLAS:
        if tabla not in previas:
            if tabla in actuales and despues.execute(f"SELECT 1 FROM {tabla} LIMIT 1").fetchone():
                raise ValueError("Hay intercambios posteriores al corte. Conciliar antes de continuar.")
            continue
        if tabla not in actuales:
            raise ValueError(f"Falta {tabla}")
        columnas = [c[1] for c in antes.execute(f"PRAGMA table_info({tabla})")]
        if not all(c.isidentifier() for c in columnas):
            raise ValueError("Esquema inesperado")
        if not set(columnas).issubset(c[1] for c in despues.execute(f"PRAGMA table_info({tabla})")):
            raise ValueError(f"Faltan columnas en {tabla}")
        sql = f"SELECT {','.join(columnas)} FROM {tabla} ORDER BY id"
        total = 0
        for fila, otra in zip_longest(antes.execute(sql), despues.execute(sql)):
            if fila != otra:
                raise ValueError(f"Diferencia en {tabla}. Detener y conciliar.")
            total += 1
        print(tabla, total, "OK")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operacion", choices=["copiar", "comparar"])
    parser.add_argument("origen", type=Path)
    parser.add_argument("destino", type=Path)
    args = parser.parse_args()
    with lectura(args.origen) as origen:
        comprobar(origen)
        if args.operacion == "copiar":
            os.close(os.open(args.destino, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600))
            with closing(sqlite3.connect(args.destino)) as destino:
                origen.backup(destino)
        with lectura(args.destino) as destino:
            comparar(origen, destino)


if __name__ == "__main__":
    main()
