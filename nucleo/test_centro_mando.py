from django.core import signing
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from .models import CategoriaMision, EntregaMision, Etapa, Mision


@override_settings(GOOGLE_AVENTUREROS={
    'kaiser@example.invalid': 'kaiser', 'lea@example.invalid': 'lea'
})
class CentroMandoTests(TestCase):
    def setUp(self):
        etapa = Etapa.objects.create(numero=999, estado='activa')
        self.categoria = CategoriaMision.objects.create(etapa=etapa, nombre='QA', slug='qa')
        self.datos = dict(categoria_id=self.categoria.pk, descripcion='Probar el menú',
                          prioridad=3, recompensa_puntos=8, roles_permitidos=['beta_tester'],
                          asignado_a='lea', cuenta_para_progreso=True)
        self.quest = Mision.objects.create(categoria=self.categoria, descripcion='Otra quest',
                                         recompensa_puntos=8, roles_permitidos='beta_tester',
                                         asignado_a='lea')

    def auth(self, usuario='kaiser'):
        token = signing.dumps({'aventurero': usuario, 'correo': f'{usuario}@example.invalid'},
                              salt='taberna-login-v1')
        return {'HTTP_AUTHORIZATION': f'Bearer {token}'}

    def post(self, nombre, datos, args=(), usuario='kaiser'):
        return self.client.post(reverse(nombre, args=args), data=datos,
                                content_type='application/json', **self.auth(usuario))

    def editar(self, datos, usuario='kaiser'):
        return self.client.put(reverse('kaiser_editar_quest', args=[self.quest.pk]),
                               data=datos, content_type='application/json', **self.auth(usuario))

    def test_acceso_solo_kaiser(self):
        for nombre, args in [('kaiser_centro', ()), ('kaiser_crear_quests', ()),
                             ('kaiser_editar_quest', (self.quest.pk,)),
                             ('kaiser_revisar_quest', (self.quest.pk,))]:
            metodo = self.client.get if nombre == 'kaiser_centro' else (
                self.client.put if nombre == 'kaiser_editar_quest' else self.client.post)
            url = reverse(nombre, args=args)
            self.assertIn(metodo(url).status_code, (401, 403))
            self.assertEqual(metodo(url, **self.auth('lea')).status_code, 403)
        r = self.client.get(reverse('kaiser_centro'), **self.auth())
        self.assertEqual(r.status_code, 200)
        self.assertIn(self.quest.pk, [q['id'] for q in r.json()['misiones']])

    def test_crear_reservar_y_editar(self):
        r = self.post('kaiser_crear_quests', {'quests': [self.datos]})
        self.assertEqual(r.status_code, 201, r.content)
        q = Mision.objects.get(pk=r.json()['misiones'][0]['id'])
        self.assertEqual((q.estado, q.asignado_a, q.recompensa_puntos), ('disponible', 'lea', 8))
        self.assertIn(q.numero_pergamino, Mision.PERGAMINOS_POR_PUNTOS[8])
        self.assertEqual(self.editar({**self.datos, 'descripcion': 'Editada'}).status_code, 200)
        self.quest.refresh_from_db()
        self.assertEqual(self.quest.descripcion, 'Editada')
        self.quest.estado = 'en_progreso'
        self.quest.save()
        self.assertEqual(self.editar(self.datos).status_code, 409)

    def test_reserva_incompatible_y_lote_atomico(self):
        anterior = Mision.objects.count()
        invalida = {**self.datos, 'roles_permitidos': ['programador']}
        self.assertEqual(self.post('kaiser_crear_quests', {'quests': [self.datos, invalida]}).status_code, 400)
        self.assertEqual(Mision.objects.count(), anterior)
        self.assertEqual(self.post('kaiser_crear_quests', {'quests': []}).status_code, 400)
        self.assertEqual(self.post('kaiser_crear_quests', {**self.datos, 'asignado_a': 'skere'}).status_code, 400)
        self.assertEqual(self.post('kaiser_crear_quests', {**self.datos, 'recompensa_puntos': 100}).status_code, 400)

    def test_revision_no_duplica_puntos_y_protege_entrega_actual(self):
        self.quest.estado = 'entregada'
        self.quest.fecha_entregada = timezone.now()
        self.quest.save()
        EntregaMision.objects.create(mision=self.quest, enlace_drive='https://drive.google.com/file/d/test/view')
        anterior = self.quest.fecha_entregada.isoformat()
        args = [self.quest.pk]
        self.assertEqual(self.post('kaiser_revisar_quest', {'accion': 'rechazar', 'motivo': '  ', 'fecha_entregada': anterior}, args).status_code, 400)
        self.assertEqual(self.post('kaiser_revisar_quest', {'accion': 'rechazar', 'motivo': 'Corregir menú', 'fecha_entregada': anterior}, args).status_code, 200)
        self.quest.refresh_from_db()
        self.assertEqual(self.quest.estado, 'rechazada')
        self.assertEqual(self.quest.motivo_rechazo, 'Corregir menú')
        self.assertIsNone(self.quest.fecha_completada)
        self.quest.estado = 'entregada'
        self.quest.fecha_entregada = timezone.now()
        self.quest.motivo_rechazo = ''
        self.quest.save()
        self.assertEqual(self.post('kaiser_revisar_quest', {'accion': 'aprobar', 'fecha_entregada': anterior}, args).status_code, 409)
        actual = self.quest.fecha_entregada.isoformat()
        self.assertEqual(self.post('kaiser_revisar_quest', {'accion': 'aprobar', 'fecha_entregada': actual}, args).status_code, 200)
        self.assertEqual(self.post('kaiser_revisar_quest', {'accion': 'aprobar', 'fecha_entregada': actual}, args).status_code, 409)
        self.quest.refresh_from_db()
        self.assertEqual(self.quest.estado, 'completada')
        self.assertIsNotNone(self.quest.fecha_completada)
        self.assertEqual(self.quest.recompensa_puntos, 8)
