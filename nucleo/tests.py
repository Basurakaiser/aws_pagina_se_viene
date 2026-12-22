from datetime import datetime, timezone as utc
from unittest.mock import patch

from django.core import signing
from django.test import TestCase, override_settings
from django.urls import reverse
from .models import CategoriaMision, Etapa, Mision
from .admin import MisionAdminForm

DICIEMBRE = datetime(2026, 12, 21, 20, tzinfo=utc.utc)


@override_settings(GOOGLE_AVENTUREROS={
    'test-kaiser@example.invalid': 'kaiser',
    'test-lea@example.invalid': 'lea',
    'test-skere@example.invalid': 'skere',
})
class GremioMensualTests(TestCase):
    def token(self, usuario):
        return signing.dumps(
            {'aventurero': usuario, 'correo': f'test-{usuario}@example.invalid'},
            salt='taberna-login-v1',
        )

    def mision(self, usuario, puntos, fecha=None, estado='completada'):
        return Mision.objects.create(
            asignado_a=usuario,
            recompensa_puntos=puntos,
            fecha_completada=fecha,
            estado=estado,
            descripcion='Quest de prueba',
        )

    def ranking(self, ahora=DICIEMBRE, usuario='kaiser'):
        with patch('nucleo.views.timezone.now', return_value=ahora):
            return self.client.get(
                reverse('ranking_mensual'),
                HTTP_AUTHORIZATION=f'Bearer {self.token(usuario)}',
            )

    def test_solo_quests_aprobadas_del_mes_en_chile(self):
        # 1 dic. 00:00 UTC aún es noviembre en Chile.
        self.mision('ruoye', 8, datetime(2026, 12, 1, 0, tzinfo=utc.utc))
        self.mision('ruoye', 3, datetime(2026, 12, 1, 3, tzinfo=utc.utc))
        self.mision('ruoye', 5, DICIEMBRE)
        self.mision('ruoye', 21, None)
        self.mision('ruoye', 13, DICIEMBRE, estado='entregada')
        self.mision('lea', 8, DICIEMBRE)
        self.mision('skere', 34, DICIEMBRE)
        self.mision('ruoye', 2, datetime(2026, 12, 31, 20, tzinfo=utc.utc))

        respuesta = self.ranking()
        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.json()
        miembros = {p['usuario']: p for p in datos['ranking']}
        self.assertEqual(datos['cierre'], '2026-12-31')
        self.assertEqual(datos['premio']['fecha'], '2026-12-31')
        self.assertEqual(miembros['ruoye']['puntos'], 8)
        self.assertEqual(miembros['ruoye']['misiones_completadas'], 2)
        self.assertEqual(miembros['lea']['puntos'], 8)
        self.assertEqual(miembros['lea']['posicion'], miembros['ruoye']['posicion'])
        self.assertEqual(miembros['kano']['puntos'], 0)
        self.assertNotIn('skere', miembros)

        # Se conserva el ranking acumulado (incluido el registro anterior a diciembre).
        historico = self.client.get(
            reverse('ranking_miembros'),
            HTTP_AUTHORIZATION=f'Bearer {self.token("kaiser")}',
        ).json()['ranking']
        self.assertEqual(next(p['puntos'] for p in historico if p['usuario'] == 'ruoye'), 39)
        self.assertTrue(Mision.objects.filter(asignado_a='skere').exists())

    def test_enero_nuevo_mes_y_sin_premio_de_diciembre(self):
        self.mision('lea', 13, datetime(2027, 1, 1, 2, 59, tzinfo=utc.utc))
        self.mision('lea', 5, datetime(2027, 1, 1, 3, 0, tzinfo=utc.utc))
        respuesta = self.ranking(datetime(2027, 1, 1, 3, 1, tzinfo=utc.utc))
        datos = respuesta.json()
        self.assertEqual(datos['mes'], 1)
        self.assertEqual(datos['anio'], 2027)
        self.assertIsNone(datos['premio'])
        self.assertEqual(next(p['puntos'] for p in datos['ranking'] if p['usuario'] == 'lea'), 5)

    def test_acceso_para_lea_y_revocado_para_skere(self):
        self.assertEqual(self.ranking(usuario='lea').status_code, 200)
        self.assertIn(self.ranking(usuario='skere').status_code, (401, 403))
        self.assertIn(self.client.get(reverse('ranking_mensual')).status_code, (401, 403))

    def test_lea_puede_tomar_una_quest_beta_tester(self):
        etapa = Etapa.objects.create(numero=999, estado='activa')
        categoria = CategoriaMision.objects.create(etapa=etapa, nombre='QA', slug='qa')
        mision = Mision.objects.create(
            categoria=categoria, descripcion='Probar juego', roles_permitidos='beta_tester',
        )
        respuesta = self.client.post(
            reverse('tomar_mision', args=[mision.id]),
            data={'usuario': 'lea'},
            content_type='application/json',
            HTTP_AUTHORIZATION=f'Bearer {self.token("lea")}',
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        mision.refresh_from_db()
        self.assertEqual(mision.asignado_a, 'lea')

    def test_admin_excluye_skere_de_nuevas_asignaciones(self):
        nuevos = dict(MisionAdminForm().fields['asignado_a'].choices)
        self.assertIn('lea', nuevos)
        self.assertNotIn('skere', nuevos)
        antigua = self.mision('skere', 1)
        historicos = dict(MisionAdminForm(instance=antigua).fields['asignado_a'].choices)
        self.assertIn('skere', historicos)
