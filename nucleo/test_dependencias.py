from django.core import signing
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from .models import CategoriaMision, DependenciaMision, EntregaMision, Etapa, Mision


@override_settings(GOOGLE_AVENTUREROS={
    'kaiser@example.invalid': 'kaiser',
    'ruoye@example.invalid': 'ruoye',
    'lea@example.invalid': 'lea',
})
class DependenciasTests(TestCase):
    def setUp(self):
        etapa = Etapa.objects.create(numero=999, estado='activa')
        self.cat = CategoriaMision.objects.create(etapa=etapa, nombre='Enemigos', slug='enemigos')
        self.arte = self.quest('Arte conceptual', 'dibujante', 'ruoye')
        self.rig = self.quest('Rig', 'programador', 'kaiser')
        self.anim = self.quest('Animación', 'programador', 'kaiser')
        self.qa = self.quest('Testing', 'beta_tester', 'lea')

    def quest(self, descripcion, rol, responsable='todos'):
        return Mision.objects.create(
            categoria=self.cat, descripcion=descripcion, roles_permitidos=rol,
            asignado_a=responsable, recompensa_puntos=3,
        )

    def auth(self, usuario='kaiser'):
        token = signing.dumps({'aventurero': usuario, 'correo': f'{usuario}@example.invalid'}, salt='taberna-login-v1')
        return {'HTTP_AUTHORIZATION': f'Bearer {token}'}

    def enlaces(self, mision, reqs, usuario='kaiser'):
        return self.client.put(reverse('kaiser_editar_dependencias', args=[mision.pk]),
                               {'prerrequisitos_ids': [q.pk for q in reqs]},
                               content_type='application/json', **self.auth(usuario))

    def tomar(self, mision, usuario='kaiser'):
        return self.client.post(reverse('tomar_mision', args=[mision.pk]), {'usuario': usuario},
                                content_type='application/json', **self.auth(usuario))

    def tablon(self, usuario='kaiser'):
        r = self.client.get(reverse('mision_aleatoria'), **self.auth(usuario))
        self.assertEqual(r.status_code, 200)
        return {q['id']: q for q in r.json()['lista_misiones']}

    def entregar(self, mision, usuario):
        r = self.client.post(reverse('mision_entregar', args=[mision.pk]),
                             {'enlace_drive': 'https://drive.google.com/file/d/test/view'},
                             content_type='application/json', **self.auth(usuario))
        self.assertEqual(r.status_code, 200, r.content)
        mision.refresh_from_db()

    def revisar(self, mision, accion='aprobar'):
        return self.client.post(reverse('kaiser_revisar_quest', args=[mision.pk]),
                                {'accion': accion, 'motivo': 'Corregir', 'fecha_entregada': mision.fecha_entregada.isoformat()},
                                content_type='application/json', **self.auth())

    def test_cadenas_visibles_sin_saltar_bloqueos(self):
        self.assertEqual(self.enlaces(self.rig, [self.arte]).status_code, 200)
        self.assertEqual(self.enlaces(self.anim, [self.rig]).status_code, 200)
        q = self.tablon()[self.rig.pk]
        self.assertTrue(q['bloqueada'])
        self.assertEqual(q['bloqueantes'][0]['aventurero'], 'Ruoye')
        cadena = self.tablon()[self.anim.pk]
        self.assertTrue(cadena['bloqueantes'][0]['bloqueada'])
        self.assertEqual(cadena['bloqueantes_raiz'][0]['id'], self.arte.pk)
        self.assertEqual(cadena['bloqueantes_raiz'][0]['aventurero'], 'Ruoye')
        self.assertNotIn('enlace_drive', q['bloqueantes'][0])
        self.assertEqual(self.tomar(self.rig).status_code, 409)
        self.assertEqual(self.tomar(self.arte, 'ruoye').status_code, 200)
        self.assertEqual(self.tablon()[self.rig.pk]['bloqueantes'][0]['estado'], 'en_progreso')
        self.entregar(self.arte, 'ruoye')
        self.assertEqual(self.tomar(self.rig).status_code, 409)
        self.assertEqual(self.revisar(self.arte, 'rechazar').status_code, 200)
        self.assertTrue(self.tablon()[self.rig.pk]['bloqueada'])
        self.entregar(self.arte, 'ruoye')
        r = self.revisar(self.arte)
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual([q['id'] for q in r.json()['desbloqueadas']], [self.rig.pk])
        self.assertFalse(self.tablon()[self.rig.pk]['bloqueada'])
        self.assertTrue(self.tablon()[self.anim.pk]['bloqueada'])
        self.assertEqual(self.tomar(self.rig).status_code, 200)

    def test_multidependencia_requiere_todas_aprobadas(self):
        self.assertEqual(self.enlaces(self.qa, [self.arte, self.rig]).status_code, 200)
        self.arte.estado = 'completada'
        self.arte.save()
        q = self.tablon('lea')[self.qa.pk]
        self.assertTrue(q['bloqueada'])
        self.assertEqual(len(q['prerrequisitos']), 2)
        self.assertEqual([x['id'] for x in q['bloqueantes']], [self.rig.pk])
        self.rig.estado = 'completada'
        self.rig.save()
        self.assertFalse(self.tablon('lea')[self.qa.pk]['bloqueada'])
        self.assertEqual(self.tomar(self.qa, 'lea').status_code, 200)

    def test_ciclos_directos_indirectos_y_autodependencia(self):
        self.assertEqual(self.enlaces(self.rig, [self.rig]).status_code, 400)
        self.assertEqual(self.enlaces(self.rig, [self.arte]).status_code, 200)
        self.assertEqual(self.enlaces(self.anim, [self.rig]).status_code, 200)
        self.assertEqual(self.enlaces(self.arte, [self.anim]).status_code, 400)
        self.assertEqual(self.enlaces(self.arte, [self.rig]).status_code, 400)
        self.assertEqual(DependenciaMision.objects.count(), 2)
        self.assertEqual(self.enlaces(self.rig, []).status_code, 200)
        self.assertEqual(self.enlaces(self.arte, [self.rig]).status_code, 200)

    def test_solo_kaiser_y_no_cambiar_aceptada(self):
        self.assertEqual(self.enlaces(self.rig, [self.arte], 'ruoye').status_code, 403)
        self.assertEqual(self.tomar(self.rig).status_code, 200)
        self.assertEqual(self.enlaces(self.rig, [self.arte]).status_code, 409)
        self.assertFalse(DependenciaMision.objects.exists())

    def test_crear_con_requisitos_y_rollback_lote(self):
        datos = dict(categoria_id=self.cat.pk, descripcion='Nuevo enemigo', prioridad=2,
                     recompensa_puntos=3, roles_permitidos=['programador'], asignado_a='todos',
                     cuenta_para_progreso=True, prerrequisitos_ids=[self.arte.pk])
        url = reverse('kaiser_crear_quests')
        r = self.client.post(url, {'quests': [datos]}, content_type='application/json', **self.auth())
        self.assertEqual(r.status_code, 201, r.content)
        creada = r.json()['misiones'][0]
        self.assertTrue(creada['bloqueada'])
        self.assertEqual(creada['prerrequisitos'][0]['id'], self.arte.pk)
        cantidad = Mision.objects.count()
        r = self.client.post(url, {'quests': [datos, {**datos, 'prerrequisitos_ids': [99999999]}]},
                             content_type='application/json', **self.auth())
        self.assertEqual(r.status_code, 400)
        self.assertEqual(Mision.objects.count(), cantidad)

    def test_sin_perder_dependencias_al_editar(self):
        self.assertEqual(self.enlaces(self.rig, [self.arte]).status_code, 200)
        datos = dict(categoria_id=self.cat.pk, descripcion='Rig mejorado', prioridad=4,
                     recompensa_puntos=8, roles_permitidos=['programador'], asignado_a='kaiser',
                     cuenta_para_progreso=True)
        r = self.client.put(reverse('kaiser_editar_quest', args=[self.rig.pk]), datos,
                            content_type='application/json', **self.auth())
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.json()['mision']['bloqueada'])
