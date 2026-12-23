from django.core import signing
from django.test import TestCase, override_settings
from django.urls import reverse
from .models import CategoriaMision, Etapa, Mision, NotificacionGremio


@override_settings(GOOGLE_AVENTUREROS={
    'kaiser@example.invalid': 'kaiser', 'ruoye@example.invalid': 'ruoye',
    'lea@example.invalid': 'lea', 'yurishin@example.invalid': 'yurishin',
})
class NotificacionesTests(TestCase):
    def setUp(self):
        etapa = Etapa.objects.create(numero=999, estado='activa')
        self.cat = CategoriaMision.objects.create(etapa=etapa, nombre='Enemigos', slug='enemigos')
        self.arte = self.quest('Arte conceptual', 'dibujante', 'ruoye')
        self.qa = self.quest('Testing', 'beta_tester', 'lea')

    def quest(self, descripcion, rol, responsable='todos'):
        return Mision.objects.create(categoria=self.cat, descripcion=descripcion,
                                     roles_permitidos=rol, asignado_a=responsable, recompensa_puntos=3)

    def auth(self, usuario):
        token = signing.dumps({'aventurero': usuario, 'correo': f'{usuario}@example.invalid'}, salt='taberna-login-v1')
        return {'HTTP_AUTHORIZATION': f'Bearer {token}'}

    def api(self, metodo, nombre, usuario, datos=None, args=(), query=''):
        return getattr(self.client, metodo)(
            reverse(nombre, args=args) + query, **({'data': datos, 'content_type': 'application/json'} if datos is not None else {}),
            **self.auth(usuario))

    def tomar(self, mision, usuario):
        return self.api('post', 'tomar_mision', usuario, {'usuario': usuario}, [mision.pk])

    def entregar(self, mision, usuario):
        r = self.api('post', 'mision_entregar', usuario, {'enlace_drive': 'https://drive.google.com/file/d/test/view'}, [mision.pk])
        self.assertEqual(r.status_code, 200)
        mision.refresh_from_db()

    def revisar(self, mision, accion='aprobar'):
        return self.api('post', 'kaiser_revisar_quest', 'kaiser',
                        {'accion': accion, 'motivo': 'Corregir', 'fecha_entregada': mision.fecha_entregada.isoformat()}, [mision.pk])

    def enlaces(self, mision, reqs):
        return self.api('put', 'kaiser_editar_dependencias', 'kaiser',
                        {'prerrequisitos_ids': [q.pk for q in reqs]}, [mision.pk])

    def buzon(self, usuario):
        r = self.api('get', 'notificaciones', usuario)
        self.assertEqual(r.status_code, 200)
        return r.json()

    def tablon(self, usuario, todas=False):
        r = self.api('get', 'mision_aleatoria', usuario, query='?alcance=todas' if todas else '')
        self.assertEqual(r.status_code, 200)
        return {q['id']: q for q in r.json()['lista_misiones']}

    def eventos(self, usuario, tipo):
        return NotificacionGremio.objects.filter(destinatario=usuario, tipo=tipo)

    def test_tablero_muestra_reservas_y_estados_sin_permitir_tomarlas(self):
        q = self.tablon('yurishin')[self.arte.pk]
        self.assertTrue(q['reservada'])
        self.assertFalse(q['puede_tomar'])
        self.assertEqual(q['aventurero'], 'Ruoye')
        self.assertEqual(self.tomar(self.arte, 'yurishin').status_code, 403)
        self.assertNotIn(self.arte.pk, self.tablon('lea'))
        self.assertIn(self.arte.pk, self.tablon('lea', todas=True))
        self.assertTrue(self.tablon('ruoye')[self.arte.pk]['puede_tomar'])
        self.assertEqual(self.tomar(self.arte, 'ruoye').status_code, 200)
        q = self.tablon('ruoye')[self.arte.pk]
        self.assertTrue(q['es_propia'])
        self.assertEqual(q['estado'], 'en_progreso')
        self.assertFalse(q['puede_tomar'])
        self.entregar(self.arte, 'ruoye')
        q = self.tablon('lea', todas=True)[self.arte.pk]
        self.assertEqual(q['estado'], 'entregada')
        self.assertNotIn('enlace_drive', q)
        self.assertEqual(self.revisar(self.arte, 'rechazar').status_code, 200)
        self.assertEqual(self.tablon('lea', todas=True)[self.arte.pk]['estado'], 'rechazada')
        self.entregar(self.arte, 'ruoye')
        self.assertEqual(self.revisar(self.arte).status_code, 200)
        self.assertNotIn(self.arte.pk, self.tablon('lea', todas=True))

    def test_eventos_privados_y_lectura_independiente(self):
        self.assertIn(self.client.get(reverse('notificaciones')).status_code, (401, 403))
        self.assertIn(self.client.post(reverse('notificaciones_leer')).status_code, (401, 403))
        self.assertEqual(self.tomar(self.arte, 'ruoye').status_code, 200)
        self.assertEqual(self.eventos('kaiser', 'tomada').count(), 1)
        propia = self.buzon('ruoye')
        otra = self.buzon('kaiser')
        self.assertEqual(propia['sin_leer'], 1)
        self.assertEqual(otra['sin_leer'], 1)
        self.assertEqual(self.buzon('lea')['sin_leer'], 0)
        self.assertEqual(self.api('post', 'notificaciones_leer', 'ruoye', {'ids': [otra['notificaciones'][0]['id']]}).json()['marcadas'], 0)
        self.assertEqual(self.buzon('kaiser')['sin_leer'], 1)
        self.assertEqual(self.api('post', 'notificaciones_leer', 'ruoye', {'ids': [propia['notificaciones'][0]['id']]}).json()['marcadas'], 1)
        self.assertEqual(self.buzon('ruoye')['sin_leer'], 0)
        self.assertTrue(self.buzon('ruoye')['notificaciones'][0]['leida'])
        self.assertEqual(self.api('post', 'notificaciones_leer', 'kaiser', {'todo': True}).json()['marcadas'], 1)

    def test_revision_y_desbloqueo_sin_duplicados(self):
        self.assertEqual(self.enlaces(self.qa, [self.arte]).status_code, 200)
        self.assertTrue(self.tablon('lea')[self.qa.pk]['bloqueada'])
        self.assertTrue(self.tablon('lea')[self.qa.pk]['reservada'])
        self.assertEqual(self.eventos('lea', 'bloqueada').count(), 1)
        self.assertEqual(self.tomar(self.arte, 'ruoye').status_code, 200)
        self.entregar(self.arte, 'ruoye')
        self.assertEqual(self.eventos('kaiser', 'entregada').count(), 1)
        self.assertEqual(self.revisar(self.arte, 'rechazar').status_code, 200)
        self.assertEqual(self.eventos('ruoye', 'correcciones').count(), 1)
        self.assertFalse(self.eventos('lea', 'desbloqueada').exists())
        self.entregar(self.arte, 'ruoye')
        self.assertEqual(self.revisar(self.arte).status_code, 200)
        self.assertEqual(self.revisar(self.arte).status_code, 409)
        self.assertEqual(self.eventos('lea', 'desbloqueada').count(), 1)
        self.assertEqual(self.eventos('kaiser', 'desbloqueada').count(), 1)
        self.assertEqual(self.eventos('ruoye', 'aprobada').count(), 1)
        self.assertFalse(self.eventos('yurishin', 'desbloqueada').exists())

    def test_reservas_y_liberacion_y_rollback(self):
        datos = dict(categoria_id=self.cat.pk, descripcion='Nueva arte', prioridad=1,
                     recompensa_puntos=3, roles_permitidos=['dibujante'],
                     asignado_a='ruoye', cuenta_para_progreso=True)
        r = self.api('post', 'kaiser_crear_quests', 'kaiser', {'quests': [datos, {**datos, 'prerrequisitos_ids': [999999]}]})
        self.assertEqual(r.status_code, 400)
        self.assertFalse(NotificacionGremio.objects.exists())
        r = self.api('post', 'kaiser_crear_quests', 'kaiser', datos)
        self.assertEqual(r.status_code, 201)
        pk = r.json()['misiones'][0]['id']
        self.assertEqual(self.eventos('ruoye', 'reservada').count(), 1)
        self.assertEqual(self.api('put', 'kaiser_editar_quest', 'kaiser', datos, [pk]).status_code, 200)
        self.assertEqual(self.eventos('ruoye', 'reservada').count(), 1)
        self.assertEqual(self.api('put', 'kaiser_editar_quest', 'kaiser', {**datos, 'asignado_a': 'yurishin'}, [pk]).status_code, 200)
        self.assertEqual(self.eventos('ruoye', 'reserva_liberada').count(), 1)
        self.assertEqual(self.eventos('yurishin', 'reservada').count(), 1)
        self.assertEqual(self.api('put', 'kaiser_editar_quest', 'kaiser', {**datos, 'asignado_a': 'todos'}, [pk]).status_code, 200)
        self.assertEqual(self.eventos('yurishin', 'reserva_liberada').count(), 1)

    def test_abandono_y_retirar_requisitos(self):
        self.assertEqual(self.enlaces(self.qa, [self.arte]).status_code, 200)
        self.assertEqual(self.enlaces(self.qa, []).status_code, 200)
        self.assertEqual(self.eventos('lea', 'desbloqueada').count(), 1)
        self.assertEqual(self.enlaces(self.qa, []).status_code, 200)
        self.assertEqual(self.eventos('lea', 'desbloqueada').count(), 1)
        self.assertEqual(self.tomar(self.arte, 'ruoye').status_code, 200)
        self.assertEqual(self.api('post', 'mision_abandonar', 'ruoye', {}, [self.arte.pk]).status_code, 200)
        self.assertEqual(self.api('post', 'mision_abandonar', 'ruoye', {}, [self.arte.pk]).status_code, 403)
        self.assertEqual(self.eventos('kaiser', 'abandonada').count(), 1)
        self.assertTrue(self.tablon('yurishin')[self.arte.pk]['puede_tomar'])
