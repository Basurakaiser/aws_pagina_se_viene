"""Compatibilidad real entre los esquemas históricos del Refugio."""
from datetime import date, timedelta

from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase
from django.utils import timezone


class MigracionRefugioTests(TransactionTestCase):
    def test_preserva_todas_las_columnas_y_no_asigna_identidades(self):
        destino = MigrationExecutor(connection).loader.graph.leaf_nodes()
        self.addCleanup(lambda: MigrationExecutor(connection).migrate(destino))
        apps = MigrationExecutor(connection).migrate([("nucleo", "0017_mascotas_gremio")]).apps
        mascota = apps.get_model("nucleo", "MascotaGremio")
        cuidado = apps.get_model("nucleo", "CuidadoMascota")
        premio = apps.get_model("nucleo", "PremioMascota")
        aviso = apps.get_model("nucleo", "NotificacionGremio")
        control = apps.get_model("nucleo", "ControlMascotas")
        control.objects.update_or_create(pk=1, defaults={"revision": 723})
        # Catálogo congelado de 0017, incluido un alias que ya no está activo.
        casos = [
            ("kaiser", "stinger", 0), ("lea", "funjiggo", 2),
            ("bentron", "belcebu", 3), ("vicho", "ojo_horus", 7),
            ("yurishin", "lagarto", 13), ("kano", "cambiaformas", 14),
            ("ruoye", "shuan", 29), ("firitoz", "planta", 30),
            ("skere", "renacuajo", 37),
        ]
        for indice, (alias, especie, dias) in enumerate(casos):
            animal = mascota.objects.create(
                propietario=alias, especie=especie, nombre="Ñ🐣" * indice,
            )
            for i in range(dias):
                fecha = date(2024, 2, 24) + timedelta(days=i + (i >= 7))
                cuidado.objects.create(mascota=animal, fecha=fecha)
                if (i + 1) % 7 == 0:
                    premio.objects.create(mascota=animal, fecha=fecha)
            aviso.objects.create(
                destinatario=alias, actor=alias, tipo="mascota_adopcion",
                titulo_quest="Huevo misterioso", mensaje="Texto histórico",
                leida_en=timezone.now() if indice % 2 else None,
            )

        # Conservar valores exactos, incluidos IDs, FKs, tiempos y estados de lectura.
        original = {}
        for modelo in (mascota, cuidado, premio, aviso, control):
            campos = [f.attname for f in modelo._meta.fields]
            original[modelo.__name__] = (campos, list(modelo.objects.order_by("pk").values_list(*campos)))

        actualizado = MigrationExecutor(connection).migrate([("nucleo", "0018_refugio")]).apps
        for nombre, (campos, filas) in original.items():
            with self.subTest(tabla=nombre):
                modelo = actualizado.get_model("nucleo", nombre)
                self.assertEqual(list(modelo.objects.order_by("pk").values_list(*campos)), filas)
        nuevas = actualizado.get_model("nucleo", "MascotaGremio")
        self.assertEqual(nuevas.objects.filter(google_sub__isnull=True).count(), len(casos))
        self.assertFalse(actualizado.get_model("nucleo", "IntercambioMascota").objects.exists())
        connection.check_constraints()


class RecuperacionRefugioTests(TransactionTestCase):
    def test_restauracion_sqlite_en_otro_destino_sin_perder_escrituras_posteriores(self):
        import sqlite3
        import uuid
        from contextlib import closing
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from .models import MascotaGremio, CuidadoMascota, IntercambioMascota

        if connection.vendor != 'sqlite':
            self.skipTest('Este ensayo utiliza la API de respaldo de SQLite.')

        def inventario(db):
            tablas = ['nucleo_mascotagremio', 'nucleo_cuidadomascota', 'nucleo_intercambiomascota',
                      'nucleo_premiomascota', 'nucleo_notificaciongremio', 'nucleo_controlmascotas']
            return {t: db.execute(f'SELECT * FROM {t} ORDER BY id').fetchall() for t in tablas}

        mascotas = [
            MascotaGremio.objects.create(propietario=alias, especie=especie, google_sub='test-' + alias)
            for alias, especie in [('lea', 'stinger'), ('kano', 'shuan')]
        ]
        IntercambioMascota.objects.create(origen=mascotas[0], destino=mascotas[1], operacion=uuid.uuid4())
        CuidadoMascota.objects.create(mascota=mascotas[0], fecha=date(2026, 6, 18))
        with TemporaryDirectory() as tmp:
            ruta = Path(tmp, 'respaldo.sqlite3')
            with closing(sqlite3.connect(ruta)) as respaldo:
                connection.connection.backup(respaldo)
                corte = inventario(respaldo)
            CuidadoMascota.objects.create(mascota=mascotas[1], fecha=date(2026, 6, 19))
            with closing(sqlite3.connect(ruta.as_uri() + '?mode=ro', uri=True)) as copia, \
                    closing(sqlite3.connect(Path(tmp, 'restaurado.sqlite3'))) as destino:
                copia.backup(destino)
                self.assertEqual(destino.execute('PRAGMA integrity_check').fetchall(), [('ok',)])
                self.assertEqual(destino.execute('PRAGMA foreign_key_check').fetchall(), [])
                self.assertEqual(inventario(destino), corte)
                self.assertEqual(len(corte['nucleo_cuidadomascota']), 1)
                self.assertEqual(len(corte['nucleo_intercambiomascota']), 1)
            self.assertEqual(CuidadoMascota.objects.count(), 2)
