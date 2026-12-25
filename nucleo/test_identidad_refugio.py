import json
from io import StringIO
from unittest.mock import patch

from django.core import signing
from django.core.management import call_command, CommandError
from django.test import TestCase, override_settings
from django.urls import reverse

from .models import MascotaGremio, NotificacionGremio


@override_settings(GOOGLE_AVENTUREROS={
    'a@example.invalid': 'lea', 'b@example.invalid': 'lea', 'c@example.invalid': 'kano',
})
class IdentidadRefugioTests(TestCase):
    def sesion(self, sub='sujeto-a', usuario='lea', correo='a'):
        token = signing.dumps({'aventurero': usuario, 'correo': f'{correo}@example.invalid', 'sub': sub},
                              salt='taberna-login-v1')
        return {'HTTP_AUTHORIZATION': f'Bearer {token}'}

    def post(self, ruta, sesion, datos=None):
        return self.client.post(reverse(ruta), datos or {}, content_type='application/json', **sesion)

    def vincular(self, filas, aplicar=True):
        salida = StringIO()
        with patch('sys.stdin', StringIO(json.dumps(filas))):
            call_command('vincular_refugio', aplicar=aplicar, stdout=salida)
        return salida.getvalue()

    def test_mascota_historica_se_vincula_con_google_autorizado(self):
        huevo = MascotaGremio.objects.create(propietario='lea', especie='planta', nombre='Brote')
        r = self.client.get(reverse('mascota_actual'), **self.sesion())
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['mascota']['nombre'], 'Brote')
        huevo.refresh_from_db()
        self.assertEqual(huevo.google_sub, 'sujeto-a')
        self.assertEqual(self.client.get(reverse('mascota_actual'), **self.sesion()).status_code, 200)
        self.assertEqual(MascotaGremio.objects.count(), 1)
        self.assertEqual(self.client.get(reverse('mascota_actual'),
                                         **self.sesion('sujeto-b', correo='b')).status_code, 409)
        self.assertEqual(self.post('mascota_cuidar', self.sesion('sujeto-b', correo='b')).status_code, 409)
        self.assertEqual(self.post('mascota_cuidar', self.sesion()).status_code, 200)
        huevo.refresh_from_db()
        self.assertEqual(huevo.google_sub, 'sujeto-a')
        self.assertEqual(huevo.cuidados.count(), 1)
        self.assertNotContains(r, 'sujeto-a')
        self.assertNotContains(r, 'planta')

    def test_mascota_historica_no_se_vincula_con_sesion_revocada(self):
        huevo = MascotaGremio.objects.create(propietario='lea', especie='planta')
        with self.settings(GOOGLE_AVENTUREROS={}):
            self.assertIn(self.client.get(reverse('mascota_actual'), **self.sesion()).status_code, (401, 403))
        huevo.refresh_from_db()
        self.assertIsNone(huevo.google_sub)

    def test_mascota_historica_no_se_vincula_con_sub_ajeno(self):
        huevo = MascotaGremio.objects.create(propietario='lea', especie='planta')
        MascotaGremio.objects.create(propietario='kano', especie='stinger', google_sub='sujeto-a')
        r = self.client.get(reverse('mascota_actual'), **self.sesion())
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()['codigo'], 'identidad_pendiente')
        huevo.refresh_from_db()
        self.assertIsNone(huevo.google_sub)

    def test_lote_inconsistente_revierte_por_completo(self):
        a = MascotaGremio.objects.create(propietario='lea', especie='planta')
        b = MascotaGremio.objects.create(propietario='kano', especie='stinger')
        fila = {'mascota_id': a.pk, 'propietario': 'lea', 'sub': 'sujeto-a'}
        repetido = json.dumps([fila]).replace('"sub":', '"sub":"duplicado","sub":')
        with patch('sys.stdin', StringIO(repetido)), self.assertRaises(CommandError):
            call_command('vincular_refugio', aplicar=True)
        for incorrecta in [
            {**fila, 'mascota_id': b.pk, 'propietario': 'kano'},
            {**fila, 'mascota_id': b.pk, 'sub': 'otro'},
            {**fila, 'sub': 'otro'},
            {**fila, 'sub': ''},
        ]:
            with self.assertRaises(CommandError):
                self.vincular([fila, incorrecta])
            self.assertFalse(MascotaGremio.objects.filter(google_sub__isnull=False).exists())

    def test_sub_obligatorio_y_revocacion(self):
        for valor in (None, '', ' ', 5, [], 'a' * 256):
            self.assertIn(self.post('mascota_adoptar', self.sesion(valor)).status_code, (401, 403))
        self.assertFalse(MascotaGremio.objects.exists())
        with self.settings(GOOGLE_AVENTUREROS={}):
            self.assertIn(self.post('mascota_adoptar', self.sesion()).status_code, (401, 403))

    def test_una_cuenta_no_reclama_otro_alias_ni_un_alias_otra_cuenta(self):
        sesion = self.sesion()
        r = self.post('mascota_adoptar', sesion)
        self.assertEqual(r.status_code, 201)
        memoria = r.json()['mascota']['memoria_id']
        for ajena in (self.sesion('sujeto-b', correo='b'), self.sesion(usuario='kano', correo='c')):
            self.assertEqual(self.post('mascota_adoptar', ajena).status_code, 409)
            self.assertEqual(self.post('mascota_cuidar', ajena).status_code, 409)
            self.assertEqual(self.client.get(reverse('mascota_actual'), **ajena).status_code, 409)
            self.assertEqual(self.client.get(reverse('notificaciones'), **ajena).json()['sin_leer'], 0)
            self.assertEqual(self.post('notificaciones_leer', ajena, {'todo': True}).json()['marcadas'], 0)
        self.assertEqual(MascotaGremio.objects.count(), 1)
        self.assertTrue(NotificacionGremio.objects.filter(destinatario='lea', leida_en=None).exists())
        # El correo cambia, pero se mantiene la misma cuenta verificada y el alias.
        r = self.post('mascota_nombre', self.sesion(correo='b'), {'nombre': 'Mora'})
        self.assertEqual(r.json()['mascota']['memoria_id'], memoria)
        self.assertEqual(r.json()['mascota']['nombre'], 'Mora')

    @override_settings(GOOGLE_AVENTUREROS={
        'a@example.invalid': 'lea', 'c@example.invalid': 'kano', 'd@example.invalid': 'ruoye',
    })
    def test_historial_privado_y_propuesta_obsoleta_en_otra_pestana(self):
        from uuid import uuid4

        a = self.sesion()
        b = self.sesion('sujeto-c', 'kano', 'c')
        c = self.sesion('sujeto-d', 'ruoye', 'd')

        def estado(sesion):
            return self.client.get(reverse('mascota_actual'), **sesion).json()

        def proponer(sesion, destino):
            versiones = {q['usuario']: q['version'] for q in estado(sesion)['socios']}
            return {'accion': 'solicitar', 'operacion': str(uuid4()), 'destino': destino,
                    'version': versiones[destino]}

        for sesion in (a, b, c):
            self.assertEqual(self.post('mascota_adoptar', sesion).status_code, 201)
        ofertas_viejas = [(a, proponer(a, 'ruoye')), (c, proponer(c, 'kano'))]
        ruta = 'mascota_intercambio'
        oferta = proponer(a, 'kano')
        self.assertEqual(self.post(ruta, a, {k: v for k, v in oferta.items() if k != 'version'}).status_code, 400)
        respuesta = self.post(ruta, a, oferta)
        self.assertEqual(respuesta.status_code, 201)
        pk = respuesta.json()['intercambios'][0]['id']
        self.assertEqual(self.post(ruta, b, {'accion': 'aceptar', 'id': pk}).status_code, 200)
        for sesion, obsoleta in ofertas_viejas:
            r = self.post(ruta, sesion, obsoleta)
            self.assertEqual(r.status_code, 409)
            self.assertEqual(r.json()['codigo'], 'huevo_actualizado')
        for sesion in (a, b):
            historial = estado(sesion)['historial_intercambios']
            self.assertEqual(len(historial), 1)
            self.assertEqual(set(historial[0]), {'id', 'origen', 'destino', 'estado', 'resuelto'})
            self.assertEqual(historial[0]['estado'], 'aceptado')
            self.assertTrue(historial[0]['resuelto'])
        self.assertEqual(estado(c)['historial_intercambios'], [])
        self.assertEqual(self.post(ruta, a, oferta).status_code, 200)
        self.assertEqual(self.post(ruta, a, proponer(a, 'ruoye')).status_code, 201)
