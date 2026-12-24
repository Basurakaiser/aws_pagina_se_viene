"""Eventos del gremio guardados dentro de la misma transacción que la Quest."""
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotAuthenticated
from rest_framework.response import Response
from .auth_google import sesion_verificada
from .mascotas import identidad_compatible
from .miembros import AVENTUREROS, ROLES_POR_USUARIO
from .models import Mision, NotificacionGremio
from .dependencias import desbloqueadas_por


def nombre(usuario):
    return dict(Mision.MIEMBROS_CHOICES).get(usuario, usuario)


def notificar(tipo, mision, actor, mensaje, destinatarios=()):
    titulo = (mision.descripcion.strip().splitlines() or [f'Quest #{mision.pk}'])[0][:180]
    receptores = ({'kaiser'} | set(destinatarios)) & AVENTUREROS
    NotificacionGremio.objects.bulk_create([
        NotificacionGremio(destinatario=u, actor=actor, tipo=tipo, mision=mision,
                           titulo_quest=titulo, mensaje=mensaje)
        for u in sorted(receptores)
    ])


def notificar_reserva(mision, anterior='todos'):
    nuevo = mision.asignado_a
    if nuevo == anterior:
        return
    if anterior != 'todos':
        notificar('reserva_liberada', mision, 'kaiser',
                  f'Kaiser retiró la reserva de {nombre(anterior)}.', [anterior])
    if nuevo != 'todos':
        notificar('reservada', mision, 'kaiser',
                  f'Kaiser reservó la Quest para {nombre(nuevo)}.', [nuevo])


def receptores_tablon(mision):
    if not (mision.categoria and mision.categoria.activa and mision.categoria.etapa.estado == 'activa'):
        return []
    roles = {r.strip().lower() for r in mision.roles_permitidos.split(',')}
    return [u for u, rol in ROLES_POR_USUARIO.items()
            if rol in roles and mision.asignado_a in ('todos', u)]


def notificar_desbloqueo(mision):
    notificar('desbloqueada', mision, 'kaiser',
              'Todos los requisitos están aprobados o se retiraron. La Quest está desbloqueada.',
              receptores_tablon(mision))


def notificar_bloqueo(mision, deps):
    requisitos = ', '.join(
        f"{q['descripcion']}{' (' + q['aventurero'] + ')' if q['aventurero'] else ''}"
        for q in deps['bloqueantes'][:5]
    )
    restantes = len(deps['bloqueantes']) - 5
    if restantes > 0:
        requisitos += f' y {restantes} más'
    notificar('bloqueada', mision, 'kaiser',
              f'La Quest requiere aprobar primero: {requisitos}.', receptores_tablon(mision))


def notificar_cambio_bloqueo(mision, estaba_bloqueada):
    from .dependencias import estado_dependencias
    deps = estado_dependencias(mision)
    if estaba_bloqueada and not deps['bloqueada']:
        notificar_desbloqueo(mision)
    elif not estaba_bloqueada and deps['bloqueada']:
        notificar_bloqueo(mision, deps)


def notificar_revision(mision):
    if mision.estado == 'completada':
        notificar('aprobada', mision, 'kaiser',
                  f'Kaiser aprobó la entrega de {nombre(mision.asignado_a)}. +{mision.recompensa_puntos} pts.',
                  [mision.asignado_a])
        liberadas = desbloqueadas_por(mision.pk)
        for q in Mision.objects.filter(pk__in=[d['id'] for d in liberadas]).select_related('categoria__etapa'):
            notificar_desbloqueo(q)
        return liberadas
    elif mision.estado == 'rechazada':
        notificar('correcciones', mision, 'kaiser',
                  f'Kaiser solicitó correcciones a {nombre(mision.asignado_a)}: {mision.motivo_rechazo}',
                  [mision.asignado_a])
    return []


def buzon(request):
    sesion = sesion_verificada(request)
    if not sesion:
        raise NotAuthenticated('Inicia sesión con Google para continuar.')
    usuario, sub = sesion
    qs = NotificacionGremio.objects.filter(destinatario=usuario)
    if not identidad_compatible(usuario, sub):
        qs = qs.exclude(tipo__startswith='mascota_')
    return qs


@api_view(['GET'])
def listar(request):
    qs = buzon(request)
    # Las no leídas tienen prioridad; no se pierden al cerrar el navegador.
    from django.db.models import Case, When, Value, IntegerField
    eventos = qs.order_by(Case(When(leida_en__isnull=True, then=Value(0)),
                               default=Value(1), output_field=IntegerField()), '-fecha', '-id')[:50]
    return Response({
        'sin_leer': qs.filter(leida_en__isnull=True).count(),
        'notificaciones': [
            {'id': n.pk, 'tipo': n.tipo, 'actor': n.actor, 'mision_id': n.mision_id,
             'titulo_quest': n.titulo_quest, 'mensaje': n.mensaje,
             'fecha': n.fecha, 'leida': n.leida_en is not None} for n in eventos
        ],
    })


class LecturaSerializer(serializers.Serializer):
    ids = serializers.ListField(child=serializers.IntegerField(min_value=1), max_length=50,
                               allow_empty=False, required=False)
    todo = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        if bool(attrs.get('ids')) == attrs['todo']:
            raise serializers.ValidationError('Indica los ids o todo, no ambos.')
        return attrs


@api_view(['POST'])
def leer(request):
    qs = buzon(request).filter(leida_en__isnull=True)
    serializer = LecturaSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    datos = serializer.validated_data
    if not datos['todo']:
        qs = qs.filter(pk__in=datos['ids'])
    return Response({'marcadas': qs.update(leida_en=timezone.now())})
