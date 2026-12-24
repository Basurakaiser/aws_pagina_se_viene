from datetime import date, timedelta
from unittest.mock import patch

from django.core import signing
from django.test import TestCase, override_settings
from django.urls import reverse
from .miembros import AVENTUREROS
from .models import MascotaGremio, CuidadoMascota, PremioMascota, NotificacionGremio


@override_settings(GOOGLE_AVENTUREROS={f'{u}@example.invalid': u for u in AVENTUREROS})
class MascotasTests(TestCase):
    def auth(self, usuario='kaiser'):
        token = signing.dumps({'sub': f'sintetico-{usuario}', 'aventurero': usuario, 'correo': f'{usuario}@example.invalid'}, salt='taberna-login-v1')
        return {'HTTP_AUTHORIZATION': f'Bearer {token}'}

    def post(self, endpoint, datos=None, usuario='kaiser'):
        return self.client.post(reverse(endpoint), datos or {}, content_type='application/json', **self.auth(usuario))

    def get(self, endpoint, usuario='kaiser'):
        return self.client.get(reverse(endpoint), **self.auth(usuario))

    def test_sorteo_sin_repeticiones_ni_eleccion(self):
        self.assertIn(self.client.post(reverse('mascota_adoptar')).status_code, (401, 403))
        self.assertEqual(self.post('mascota_adoptar', {'especie': 'stinger'}).status_code, 400)
        for usuario in AVENTUREROS:
            r = self.post('mascota_adoptar', usuario=usuario)
            self.assertEqual(r.status_code, 201, r.content)
            self.assertIsNone(r.json()['mascota']['especie'])
            self.assertIsNone(r.json()['mascota']['atlas'])
            self.assertEqual(self.post('mascota_adoptar', usuario=usuario).json()['mascota']['atlas'], r.json()['mascota']['atlas'])
        self.assertEqual(MascotaGremio.objects.count(), len(AVENTUREROS))
        self.assertEqual(MascotaGremio.objects.values('especie').distinct().count(), len(AVENTUREROS))
        self.assertEqual(self.get('mascota_actual').json()['adopciones_disponibles'], 0)
        self.assertEqual(self.get('kaiser_mascotas', usuario='lea').status_code, 403)
        self.assertEqual(len(self.get('kaiser_mascotas').json()['mascotas']), len(AVENTUREROS))

    def test_cuidados_diarios_premio_racha_y_evolucion(self):
        self.post('mascota_adoptar', usuario='lea')
        inicio = date(2026, 12, 1)
        for dias in range(30):
            with patch('nucleo.mascotas.dia_chile', return_value=inicio + timedelta(days=dias)):
                r = self.post('mascota_cuidar', usuario='lea')
                self.assertEqual(r.status_code, 200, r.content)
                self.assertTrue(r.json()['cuidado_nuevo'])
                self.assertEqual(r.json()['premio_nuevo'], (dias+1)%7==0)
                r2 = self.post('mascota_cuidar', usuario='lea')
                self.assertFalse(r2.json()['cuidado_nuevo'])
                self.assertFalse(r2.json()['premio_nuevo'])
                etapa = r2.json()['mascota']['etapa']
                self.assertEqual(etapa, 'huevo' if dias<2 else 'cria' if dias<13 else 'juvenil' if dias<29 else 'adulto')
        self.assertEqual(CuidadoMascota.objects.count(), 30)
        self.assertEqual(PremioMascota.objects.count(), 4)
        self.assertEqual(NotificacionGremio.objects.filter(destinatario='lea', tipo='mascota_evolucion').count(), 3)
        self.assertEqual(NotificacionGremio.objects.filter(destinatario='lea', tipo='mascota_premio').count(), 4)

    def test_olvido_no_retrocede_crecimiento_y_reinicia_racha(self):
        self.post('mascota_adoptar')
        inicio = date(2026, 12, 1)
        for dias in (0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12):
            with patch('nucleo.mascotas.dia_chile', return_value=inicio + timedelta(days=dias)):
                r = self.post('mascota_cuidar')
                self.assertEqual(r.status_code, 200)
                self.assertEqual(r.json()['premio_nuevo'], dias==12)
                if dias==6:
                    self.assertEqual(r.json()['mascota']['etapa'], 'cria')
                    self.assertEqual(r.json()['mascota']['racha'], 1)
        self.assertEqual(PremioMascota.objects.count(), 1)

    def test_identidad_nombre_y_separacion_puntos(self):
        self.assertEqual(self.post('mascota_cuidar', usuario='lea').status_code, 409)
        self.post('mascota_adoptar')
        self.post('mascota_adoptar', usuario='lea')
        self.assertEqual(self.post('mascota_cuidar', {'propietario': 'lea'}).status_code, 400)
        self.assertEqual(self.post('mascota_nombre', {'nombre': 'Miku'}).status_code, 200)
        self.assertEqual(self.get('mascota_actual', usuario='lea').json()['mascota']['nombre'], '')
        mascota = MascotaGremio.objects.get(propietario='kaiser')
        from .mascotas import dia_chile
        PremioMascota.objects.create(mascota=mascota, fecha=dia_chile())
        r = self.get('ranking_miembros').json()['ranking']
        q = next(u for u in r if u['usuario']=='kaiser')
        self.assertEqual((q['puntos'], q['puntos_quests'], q['puntos_mascotas']), (1,0,1))
        r = self.get('ranking_mensual').json()['ranking']
        q = next(u for u in r if u['usuario']=='kaiser')
        self.assertEqual((q['puntos'], q['puntos_mascotas']), (0,1))
