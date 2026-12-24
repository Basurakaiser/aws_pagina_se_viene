"""Pruebas de contratos, fallos y carreras en el servidor real de Django."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from threading import Barrier
from unittest.mock import patch
from uuid import uuid4

from django.core import signing
from django.db import connection, connections
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.urls import reverse

from .mascotas import ESPECIES, dia_chile
from .miembros import AVENTUREROS
from .models import (
    ControlMascotas, CuidadoMascota, IntercambioMascota, MascotaGremio,
    NotificacionGremio, PremioMascota,
)

CUENTAS = {f"{u}@example.invalid": u for u in AVENTUREROS}
HOY = date(2026, 12, 31)
DIA = timedelta(days=1)
CAMBIO = "mascota_intercambio"


def resolver(pk, accion="aceptar"):
    return {"id": pk, "accion": accion}


def especies():
    return dict(MascotaGremio.objects.values_list("propietario", "especie"))


def historial():
    return (
        list(MascotaGremio.objects.order_by("pk").values_list(
            "pk", "google_sub", "propietario", "nombre", "fecha_adopcion",
        )),
        list(CuidadoMascota.objects.order_by("pk").values_list()),
        list(PremioMascota.objects.order_by("pk").values_list()),
    )


class Laboratorio:
    def setUp(self):
        super().setUp()
        reloj = patch("nucleo.mascotas.dia_chile", return_value=HOY)
        self.hoy = reloj.start()
        self.addCleanup(reloj.stop)

    def peticion(self, usuario, ruta="mascota_actual", cuerpo=None):
        datos = {
            "aventurero": usuario, "correo": f"{usuario}@example.invalid",
            "sub": f"sintetico-{usuario}",
        }
        token = signing.dumps(datos, salt="taberna-login-v1")
        cliente = Client(HTTP_AUTHORIZATION=f"Bearer {token}")
        if cuerpo is None:
            return cliente.get(reverse(ruta))
        return cliente.post(reverse(ruta), cuerpo, content_type="application/json")

    def api(self, usuario, ruta="mascota_actual", cuerpo=None, codigo=200):
        respuesta = self.peticion(usuario, ruta, cuerpo)
        self.assertEqual(respuesta.status_code, codigo, respuesta.content)
        return respuesta.json()

    def adoptar(self, usuario, dias=0):
        self.api(usuario, "mascota_adoptar", {}, 201)
        mascota = MascotaGremio.objects.get(propietario=usuario)
        CuidadoMascota.objects.bulk_create([
            CuidadoMascota(mascota=mascota, fecha=HOY - i * DIA)
            for i in range(1, dias + 1)
        ])
        return mascota

    def solicitar(self, origen, destino):
        versiones = {s["usuario"]: s["version"] for s in self.api(origen)["socios"]}
        return {
            "accion": "solicitar", "destino": destino, "operacion": str(uuid4()),
            "version": versiones.get(destino, "x" * 64),
        }

    def ofrecer(self, origen="lea", destino="kano"):
        datos = self.solicitar(origen, destino)
        self.api(origen, CAMBIO, datos, 201)
        return IntercambioMascota.objects.get(operacion=datos["operacion"])


@override_settings(GOOGLE_AVENTUREROS=CUENTAS)
class IntercambiosTests(Laboratorio, TestCase):
    def setUp(self):
        super().setUp()
        self.lea = self.adoptar("lea", 1)
        self.kano = self.adoptar("kano", 2)
        self.adoptar("vicho")
        self.api("lea", "mascota_nombre", {"nombre": "Luna"})
        self.iniciales = especies()

    def assertOculto(self, mascota):
        self.assertEqual(mascota["etapa"], "huevo")
        for campo in ("atlas", "especie", "descripcion", "alimento"):
            self.assertIsNone(mascota[campo])
        self.assertNotIn("google_sub", mascota)

    def test_consentimiento_reintentos_y_eclosion_tras_intercambio(self):
        antes = historial()
        memorias = {u: self.api(u)["mascota"]["memoria_id"] for u in ("lea", "kano")}
        self.assertNotEqual(memorias["lea"], memorias["kano"])
        oferta = self.solicitar("lea", "kano")
        respuesta = self.api("lea", CAMBIO, oferta, 201)
        self.assertOculto(respuesta["mascota"])
        pk = respuesta["intercambios"][0]["id"]
        self.api("lea", CAMBIO, oferta)
        self.api("lea", CAMBIO, {**oferta, "destino": "vicho"}, 409)
        self.api("kano", CAMBIO, self.solicitar("kano", "lea"), 409)
        self.assertEqual(self.api("vicho")["intercambios"], [])
        self.assertEqual(len(self.api("kano")["intercambios"]), 1)
        for actor in ("lea", "vicho"):
            self.api(actor, CAMBIO, resolver(pk), 403)
        self.assertEqual(especies(), self.iniciales)
        confirmacion = self.api("kano", CAMBIO, resolver(pk))
        self.assertOculto(confirmacion["mascota"])
        self.assertEqual(confirmacion["intercambios"], [])
        self.api("kano", CAMBIO, resolver(pk))
        self.api("lea", CAMBIO, oferta)
        self.assertEqual(IntercambioMascota.objects.count(), 1)
        self.assertEqual(IntercambioMascota.objects.get().estado, "aceptado")
        self.assertEqual(historial(), antes)
        self.assertEqual(especies(), {**self.iniciales, "lea": self.kano.especie, "kano": self.lea.especie})
        registro = self.api("kaiser", "kaiser_mascotas")
        for mascota in registro["mascotas"]:
            self.assertOculto(mascota)
            self.assertNotIn("memoria_id", mascota)
        for usuario in ("lea", "kano"):
            mascota = self.api(usuario, "mascota_adoptar", {})["mascota"]
            self.assertOculto(mascota)
            self.assertEqual(mascota["memoria_id"], memorias[usuario])
        criatura = self.api("kano", "mascota_cuidar", {})["mascota"]
        self.assertEqual(criatura["etapa"], "cria")
        self.assertEqual(criatura["atlas"], ESPECIES[self.lea.especie][1])
        self.assertEqual(criatura["especie"], ESPECIES[self.lea.especie][0])
        self.api("kano", CAMBIO, self.solicitar("kano", "lea"), 409)
        self.api("lea", CAMBIO, self.solicitar("lea", "kano"), 409)

    def test_catalogo_heredado_invalido_no_se_reescribe_ni_se_revela(self):
        MascotaGremio.objects.filter(pk=self.kano.pk).update(especie="clave_obsoleta")
        antes = historial()
        for usuario, ruta, cuerpo in [
            ("kano", "mascota_actual", None),
            ("kano", "mascota_cuidar", {}),
            ("kaiser", "mascota_adoptar", {}),
            ("kaiser", "kaiser_mascotas", None),
            ("lea", CAMBIO, self.solicitar("lea", "kano")),
        ]:
            with self.subTest(ruta=ruta):
                error = self.api(usuario, ruta, cuerpo, 409)
                self.assertEqual(error["codigo"], "catalogo_pendiente")
                self.assertNotIn("clave_obsoleta", str(error))
        self.assertEqual(historial(), antes)
        self.assertEqual(especies()["kano"], "clave_obsoleta")
        self.assertFalse(IntercambioMascota.objects.exists())

    def test_rechazo_cancelacion_y_permisos(self):
        for accion, actor, otro, estado in (
            ("rechazar", "kano", "lea", "rechazado"),
            ("cancelar", "lea", "kano", "cancelado"),
        ):
            oferta = self.ofrecer()
            self.api(otro, CAMBIO, resolver(oferta.pk, accion), 403)
            self.api(actor, CAMBIO, resolver(oferta.pk, accion))
            self.api(actor, CAMBIO, resolver(oferta.pk, accion))
            self.api("kano", CAMBIO, resolver(oferta.pk), 409)
            oferta.refresh_from_db()
            self.assertEqual(oferta.estado, estado)
            self.assertIsNotNone(oferta.resuelto)
            self.assertEqual(especies(), self.iniciales)

    def test_contrato_invalido_y_sin_huevo(self):
        for datos in [
            self.solicitar("lea", "lea"), self.solicitar("lea", "inexistente"), {"accion": "solicitar", "destino": "kano"},
            {**self.solicitar("lea", "kano"), "origen": "vicho"}, {"accion": "aceptar", "id": -1},
        ]:
            with self.subTest(datos=datos):
                self.api("lea", CAMBIO, datos, 400)
        self.api("lea", CAMBIO, self.solicitar("lea", "kaiser"), 409)
        self.api("kaiser", CAMBIO, self.solicitar("kaiser", "lea"), 409)
        self.assertFalse(IntercambioMascota.objects.exists())

    def test_eclosion_caduca_oferta_aunque_ya_estuviera_abierta(self):
        oferta = self.ofrecer()
        self.api("kano", "mascota_cuidar", {})
        self.api("kano", CAMBIO, resolver(oferta.pk), 409)
        oferta.refresh_from_db()
        self.assertEqual(oferta.estado, "caducado")
        self.assertEqual(especies(), self.iniciales)

    def test_aceptar_caduca_otras_ofertas_entrantes_y_salientes(self):
        elegida = self.ofrecer()
        otra = self.ofrecer("vicho", "lea")
        tercera = self.ofrecer("kano", "vicho")
        self.api("kano", CAMBIO, resolver(elegida.pk))
        self.api("lea", CAMBIO, resolver(otra.pk), 409)
        self.api("vicho", CAMBIO, resolver(tercera.pk), 409)
        self.assertEqual(IntercambioMascota.objects.filter(estado="caducado").count(), 2)
        self.assertEqual(self.api("vicho")["intercambios"], [])

    def test_corte_durante_intercambio_revierte_hasta_el_ultimo_campo(self):
        oferta = self.ofrecer()
        antes = historial()
        avisos = list(NotificacionGremio.objects.values_list())

        def interrumpir(execute, sql, params, many, context):
            resultado = execute(sql, params, many, context)
            if sql.startswith('UPDATE "nucleo_mascotagremio"') and '"especie"' in sql:
                raise RuntimeError("Corte entre escrituras")
            return resultado

        with connection.execute_wrapper(interrumpir), self.assertRaisesMessage(RuntimeError, "Corte entre escrituras"):
            self.peticion("kano", CAMBIO, resolver(oferta.pk))
        oferta.refresh_from_db()
        self.assertEqual(oferta.estado, "pendiente")
        self.assertEqual(especies(), self.iniciales)
        self.assertEqual(historial(), antes)
        self.assertEqual(list(NotificacionGremio.objects.values_list()), avisos)
        self.api("kano", CAMBIO, resolver(oferta.pk))
        self.assertEqual(especies()["lea"], self.kano.especie)


@override_settings(GOOGLE_AVENTUREROS=CUENTAS)
class CalendarioRefugioTests(Laboratorio, TestCase):
    def test_cambio_de_hora_chileno_cuenta_fechas_y_no_horas(self):
        self.adoptar("lea")
        self.hoy.side_effect = dia_chile
        for utc, dia, nuevo in [
            ("2026-04-05T02:59", "2026-04-04", True),
            ("2026-04-05T03:00", "2026-04-04", False),  # Se repiten las 23 horas.
            ("2026-04-05T04:00", "2026-04-05", True),
            ("2026-09-06T03:59", "2026-09-05", True),
            ("2026-09-06T04:00", "2026-09-06", True),   # Se salta la medianoche.
        ]:
            instante = datetime.fromisoformat(utc).replace(tzinfo=timezone.utc)
            with self.subTest(utc=utc), patch("django.utils.timezone.now", return_value=instante):
                resultado = self.api("lea", "mascota_cuidar", {})
                self.assertEqual(resultado["mascota"]["fecha_hoy"], dia)
                self.assertIs(resultado["cuidado_nuevo"], nuevo)
        self.assertEqual(CuidadoMascota.objects.count(), 4)

    def test_12_semanas_con_reintentos_y_ausencias(self):
        self.adoptar("kaiser")
        inicio = date(2024, 2, 26)
        vistos = set()
        racha = premios = evoluciones = 0
        for i in range(84):
            hoy = inicio + i * DIA
            self.hoy.return_value = hoy
            if i in {7, 8, 18, 34, 36, 37, 65}:
                racha = 0
                continue
            racha += 1
            vistos.add(hoy)
            premios += int(racha % 7 == 0)
            evoluciones += int(len(vistos) in {3, 14, 30})
            with self.subTest(hoy=hoy):
                cuidado = self.api("kaiser", "mascota_cuidar", {})
                self.assertTrue(cuidado["cuidado_nuevo"])
                self.assertEqual(cuidado["premio_nuevo"], racha % 7 == 0)
                m = cuidado["mascota"]
                self.assertEqual(m["dias_cuidado"], len(vistos))
                self.assertEqual(m["racha"], racha)
                self.assertEqual(m["premios"], premios)
                self.assertEqual(m["avance_semana"], (racha - 1) % 7 + 1)
                self.assertEqual(m["semana"], [
                    {"fecha": d.isoformat(), "cuidada": d in vistos}
                    for d in (hoy - j * DIA for j in range(6, -1, -1))
                ])
                repetido = self.api("kaiser", "mascota_cuidar", {})
                self.assertEqual(repetido["mascota"], m)
                self.assertFalse(repetido["cuidado_nuevo"] or repetido["premio_nuevo"])
        self.assertEqual(NotificacionGremio.objects.filter(tipo="mascota_premio").count(), premios)
        self.assertEqual(NotificacionGremio.objects.filter(tipo="mascota_evolucion").count(), evoluciones)

    def test_dia_14_corte_reintento_y_cambio_de_mes(self):
        mascota = self.adoptar("lea", 13)
        PremioMascota.objects.create(mascota=mascota, fecha=HOY - 7 * DIA)
        antes = historial()
        with patch("nucleo.mascotas.aviso", side_effect=RuntimeError("Corte de avisos")):
            with self.assertRaisesMessage(RuntimeError, "Corte de avisos"):
                self.peticion("lea", "mascota_cuidar", {})
        self.assertEqual(historial(), antes)
        self.api("lea", "mascota_cuidar", {})
        self.api("lea", "mascota_cuidar", {})
        for tipo in ("mascota_premio", "mascota_evolucion"):
            self.assertCountEqual(
                NotificacionGremio.objects.filter(tipo=tipo).values_list("destinatario", flat=True),
                ["kaiser", "lea"],
            )
        self.assertEqual(self.api("lea")["mascota"]["etapa"], "juvenil")
        self.hoy.return_value = HOY + DIA
        m = self.api("lea")["mascota"]
        self.assertEqual((m["avance_semana"], m["racha"], m["cuidada_hoy"]), (0, 14, False))
        for hora, puntos_mes in ((2, 2), (3, 0)):
            instante = datetime(2027, 1, 1, hora, 59, tzinfo=timezone.utc)
            with patch("django.utils.timezone.now", return_value=instante):
                for ruta, puntos, mascotas in [
                    ("ranking_mensual", 0, puntos_mes), ("ranking_miembros", 2, 2),
                ]:
                    filas = self.api("lea", ruta)["ranking"]
                    fila = next(f for f in filas if f["usuario"] == "lea")
                    self.assertEqual((fila["puntos"], fila["puntos_mascotas"]), (puntos, mascotas))


@override_settings(GOOGLE_AVENTUREROS=CUENTAS)
class CarrerasRefugioTests(Laboratorio, TransactionTestCase):
    """La caché compartida de SQLite en memoria usa bloqueos distintos a los de archivo."""

    def setUp(self):
        super().setUp()
        if connection.vendor == "sqlite" and connection.is_in_memory_db():
            self.skipTest("Necesita SQLite temporal de archivo con scripts/refugio_qa.py")

    def competir(self, *peticiones):
        barrera = Barrier(len(peticiones), timeout=10)

        def ejecutar(datos):
            try:
                barrera.wait()
                return self.peticion(*datos)
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=len(peticiones)) as grupo:
            return list(grupo.map(ejecutar, peticiones))

    def test_adoptar_en_cuatro_pestanas_sin_fila_de_control(self):
        ControlMascotas.objects.all().delete()
        respuestas = self.competir(*[("lea", "mascota_adoptar", {})] * 4)
        self.assertCountEqual([r.status_code for r in respuestas], [201, 200, 200, 200])
        self.assertEqual(MascotaGremio.objects.count(), 1)
        self.assertEqual(NotificacionGremio.objects.filter(tipo="mascota_adopcion").count(), 2)
        self.assertEqual(ControlMascotas.objects.count(), 1)

    def test_dos_miembros_y_una_especie_libre(self):
        for i, especie in enumerate(list(ESPECIES)[:-1]):
            MascotaGremio.objects.create(propietario=f"historico-{i}", especie=especie)
        respuestas = self.competir(("lea", "mascota_adoptar", {}), ("kano", "mascota_adoptar", {}))
        self.assertCountEqual([r.status_code for r in respuestas], [201, 409])
        self.assertCountEqual(especies().values(), ESPECIES.keys())

    def test_dia_siete_solo_un_premio(self):
        self.adoptar("lea", 6)
        respuestas = self.competir(*[("lea", "mascota_cuidar", {})] * 4)
        self.assertTrue(all(r.status_code == 200 for r in respuestas))
        for campo in ("cuidado_nuevo", "premio_nuevo"):
            self.assertEqual(sum(r.json()[campo] for r in respuestas), 1)
        self.assertEqual(PremioMascota.objects.count(), 1)
        self.assertEqual(CuidadoMascota.objects.count(), 7)
        self.assertEqual(NotificacionGremio.objects.filter(tipo="mascota_premio").count(), 2)

    def test_solicitudes_cruzadas_no_conceden_consentimiento_implicito(self):
        self.adoptar("lea")
        self.adoptar("kano")
        antes = especies()
        respuestas = self.competir(
            ("lea", CAMBIO, self.solicitar("lea", "kano")),
            ("kano", CAMBIO, self.solicitar("kano", "lea")),
        )
        self.assertCountEqual([r.status_code for r in respuestas], [201, 409])
        self.assertEqual(IntercambioMascota.objects.get().estado, "pendiente")
        self.assertEqual(especies(), antes)

    def test_solo_una_de_dos_ofertas_sobre_el_mismo_huevo_puede_aceptarse(self):
        self.adoptar("lea")
        self.adoptar("kano")
        self.adoptar("vicho")
        antes = especies()
        a = self.ofrecer("lea", "kano")
        b = self.ofrecer("lea", "vicho")
        respuestas = self.competir(
            ("kano", CAMBIO, resolver(a.pk)),
            ("vicho", CAMBIO, resolver(b.pk)),
        )
        self.assertCountEqual([r.status_code for r in respuestas], [200, 409])
        activo = IntercambioMascota.objects.get(estado="aceptado").destino.propietario
        self.assertEqual(IntercambioMascota.objects.filter(estado="caducado").count(), 1)
        self.assertEqual(especies(), {**antes, "lea": antes[activo], activo: antes["lea"]})

    def test_aceptacion_doble_no_devuelve_los_huevos(self):
        lea = self.adoptar("lea")
        kano = self.adoptar("kano")
        oferta = self.ofrecer()
        respuestas = self.competir(*[("kano", CAMBIO, resolver(oferta.pk))] * 2)
        self.assertEqual([r.status_code for r in respuestas], [200, 200])
        self.assertEqual(especies(), {"kano": lea.especie, "lea": kano.especie})

    def test_aceptacion_contra_eclosion_solo_admite_dos_ordenes(self):
        lea = self.adoptar("lea")
        kano = self.adoptar("kano", 2)
        oferta = self.ofrecer()
        aceptar, cuidar = self.competir(
            ("kano", CAMBIO, resolver(oferta.pk)), ("kano", "mascota_cuidar", {}),
        )
        self.assertEqual(cuidar.status_code, 200)
        self.assertIn(aceptar.status_code, (200, 409))
        oferta.refresh_from_db()
        if aceptar.status_code == 200:
            self.assertEqual(oferta.estado, "aceptado")
            self.assertEqual(especies(), {"kano": lea.especie, "lea": kano.especie})
        else:
            self.assertEqual(oferta.estado, "caducado")
            self.assertEqual(especies(), {"kano": kano.especie, "lea": lea.especie})
        self.assertEqual(cuidar.json()["mascota"]["especie"], ESPECIES[especies()["kano"]][0])
