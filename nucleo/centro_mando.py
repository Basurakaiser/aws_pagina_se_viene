"""API del maestro del gremio. La identidad se valida en el servidor."""
from django.core.exceptions import ValidationError as ModelValidationError
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from .miembros import AVENTUREROS, ROLES_POR_USUARIO
from .dependencias import bloquear_grafo, estado_dependencias, obtener_grafo, reemplazar_dependencias
from .models import CategoriaMision, Etapa, Mision
from .notificaciones import notificar_reserva, notificar_cambio_bloqueo, notificar_revision
from .views import aventurero_actual, datos_quest_personal, roles_de_mision


def exigir_kaiser(request):
    if aventurero_actual(request) != 'kaiser':
        raise PermissionDenied('Solo Kaiser puede utilizar el centro de mando.')


def datos_quest(mision, grafo=None):
    return {
        **datos_quest_personal(mision),
        **estado_dependencias(mision, grafo),
        'asignado_a': mision.asignado_a,
        'roles_permitidos': sorted(roles_de_mision(mision)),
        'cuenta_para_progreso': mision.cuenta_para_progreso,
        'fecha_completada': mision.fecha_completada,
        'visible_tablon': bool(
            mision.estado in ('disponible', 'en_progreso', 'entregada', 'rechazada') and mision.categoria
            and mision.categoria.activa and mision.categoria.etapa.estado == 'activa'
        ),
    }


class QuestGestionSerializer(serializers.Serializer):
    categoria_id = serializers.PrimaryKeyRelatedField(
        source='categoria',
        queryset=CategoriaMision.objects.filter(activa=True).exclude(etapa__estado='completada'),
    )
    descripcion = serializers.CharField(max_length=10000)
    prioridad = serializers.IntegerField(min_value=0, max_value=5)
    recompensa_puntos = serializers.ChoiceField(choices=tuple(Mision.PERGAMINOS_POR_PUNTOS))
    roles_permitidos = serializers.ListField(
        child=serializers.ChoiceField(choices=Mision.ROL_CHOICES),
        allow_empty=False, max_length=len(Mision.ROL_CHOICES),
    )
    asignado_a = serializers.ChoiceField(
        choices=[(v, n) for v, n in Mision.MIEMBROS_CHOICES if v in AVENTUREROS or v == 'todos']
    )
    cuenta_para_progreso = serializers.BooleanField()
    prerrequisitos_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1), max_length=50, required=False,
    )

    def validate(self, attrs):
        roles = list(dict.fromkeys(attrs['roles_permitidos']))
        miembro = attrs['asignado_a']
        if miembro != 'todos' and ROLES_POR_USUARIO[miembro] not in roles:
            raise serializers.ValidationError({'asignado_a': 'El aventurero reservado no tiene un rol permitido.'})
        attrs['roles_permitidos'] = ','.join(roles)
        return attrs

    def create(self, validated_data):
        ids = validated_data.pop('prerrequisitos_ids', [])
        mision = guardar_mision(Mision(**validated_data, estado='disponible'))
        if ids:
            reemplazar_dependencias(mision, ids)
        return mision

    def update(self, instance, validated_data):
        ids = validated_data.pop('prerrequisitos_ids', None)
        for campo, valor in validated_data.items():
            setattr(instance, campo, valor)
        mision = guardar_mision(instance)
        if ids is not None:
            reemplazar_dependencias(mision, ids)
        return mision


def guardar_mision(mision):
    try:
        mision.full_clean()
        mision.save()
    except ModelValidationError as exc:
        raise ValidationError(getattr(exc, 'message_dict', {'quest': exc.messages}))
    return mision


@api_view(['GET'])
def centro_mando(request):
    exigir_kaiser(request)
    misiones = Mision.objects.select_related('categoria__etapa', 'entrega').order_by('-prioridad', '-id')
    grafo = obtener_grafo()
    categorias = CategoriaMision.objects.select_related('etapa').all()
    etapa = Etapa.objects.filter(estado='activa').first()
    return Response({
        'misiones': [datos_quest(q, grafo) for q in misiones],
        'categorias': [
            {'id': c.id, 'nombre': c.nombre, 'etapa': c.etapa.numero, 'etapa_estado': c.etapa.estado,
             'activa': c.activa}
            for c in categorias
        ],
        'miembros': [
            {'id': nombre, 'nombre': etiqueta, 'rol': ROLES_POR_USUARIO[nombre]}
            for nombre, etiqueta in Mision.MIEMBROS_CHOICES if nombre in AVENTUREROS
        ],
        'roles': [{'id': r, 'nombre': etiqueta} for r, etiqueta in Mision.ROL_CHOICES],
        'puntos_validos': list(Mision.PERGAMINOS_POR_PUNTOS),
        'etapa_activa': {
            'numero': etapa.numero, 'nombre': etapa.nombre, 'progreso': etapa.progreso()
        } if etapa else None,
    })


@api_view(['POST'])
@transaction.atomic
def crear_quests(request):
    exigir_kaiser(request)
    bloquear_grafo()
    datos = request.data
    multiple = isinstance(datos, dict) and 'quests' in datos
    if multiple:
        datos = datos['quests']
        if not isinstance(datos, list) or not 1 <= len(datos) <= 30:
            raise ValidationError({'quests': 'Puedes crear entre 1 y 30 quests por lote.'})
    serializer = QuestGestionSerializer(data=datos, many=multiple)
    serializer.is_valid(raise_exception=True)
    guardadas = serializer.save()
    for q in (guardadas if multiple else [guardadas]):
        notificar_reserva(q)
        notificar_cambio_bloqueo(q, False)
    return Response({'misiones': [datos_quest(q) for q in guardadas] if multiple else [datos_quest(guardadas)]}, status=201)


@api_view(['PUT'])
@transaction.atomic
def editar_quest(request, mision_id):
    exigir_kaiser(request)
    bloquear_grafo()
    mision = get_object_or_404(Mision.objects.select_for_update(), id=mision_id)
    if mision.estado != 'disponible' or hasattr(mision, 'entrega'):
        return Response({'error': 'Solo se pueden editar quests disponibles que no tengan entregas.'}, status=409)
    anterior = mision.asignado_a
    bloqueada = estado_dependencias(mision)['bloqueada']
    serializer = QuestGestionSerializer(mision, data=request.data)
    serializer.is_valid(raise_exception=True)
    mision = serializer.save()
    notificar_reserva(mision, anterior)
    notificar_cambio_bloqueo(mision, bloqueada)
    return Response({'mision': datos_quest(mision)})


class DependenciasSerializer(serializers.Serializer):
    prerrequisitos_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1), max_length=50,
    )


@api_view(['PUT'])
@transaction.atomic
def editar_dependencias(request, mision_id):
    exigir_kaiser(request)
    bloquear_grafo()
    mision = get_object_or_404(Mision.objects.select_for_update(), id=mision_id)
    if mision.estado != 'disponible' or hasattr(mision, 'entrega'):
        return Response({'error': 'Solo se pueden editar dependencias antes de que se acepte la Quest.'}, status=409)
    serializer = DependenciasSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    bloqueada = estado_dependencias(mision)['bloqueada']
    reemplazar_dependencias(mision, serializer.validated_data['prerrequisitos_ids'])
    notificar_cambio_bloqueo(mision, bloqueada)
    return Response({'mision': datos_quest(mision)})


class RevisionSerializer(serializers.Serializer):
    accion = serializers.ChoiceField(choices=('aprobar', 'rechazar'))
    motivo = serializers.CharField(max_length=2000, allow_blank=True, required=False, default='')
    fecha_entregada = serializers.DateTimeField()

    def validate(self, attrs):
        if attrs['accion'] == 'rechazar' and not attrs['motivo']:
            raise serializers.ValidationError({'motivo': 'Explica qué aspectos se deben corregir.'})
        return attrs


@api_view(['POST'])
@transaction.atomic
def revisar_quest(request, mision_id):
    exigir_kaiser(request)
    serializer = RevisionSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    datos = serializer.validated_data
    bloquear_grafo()
    mision = get_object_or_404(Mision.objects.select_for_update(), id=mision_id)
    if (mision.estado != 'entregada' or not hasattr(mision, 'entrega')
            or mision.fecha_entregada != datos['fecha_entregada']):
        return Response({'error': 'La entrega cambió o ya fue revisada. Actualiza el centro de mando.'}, status=409)
    ahora = timezone.now()
    aprobar = datos['accion'] == 'aprobar'
    # Transición condicional: los puntos se calculan desde las quests completadas.
    actualizadas = Mision.objects.filter(
        pk=mision.pk, estado='entregada', fecha_entregada=datos['fecha_entregada']
    ).update(
        estado='completada' if aprobar else 'rechazada',
        fecha_revision=ahora,
        fecha_completada=ahora if aprobar else None,
        motivo_rechazo='' if aprobar else datos['motivo'],
    )
    if not actualizadas:
        return Response({'error': 'La entrega cambió. Actualiza el centro de mando.'}, status=409)
    mision.refresh_from_db()
    liberadas = notificar_revision(mision)
    return Response({
        'mision': datos_quest(mision),
        'desbloqueadas': liberadas,
    })
