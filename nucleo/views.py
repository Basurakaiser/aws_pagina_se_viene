from django.utils import timezone
from django.shortcuts import get_object_or_404
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from django.db.models import Count, Sum
from .miembros import AVENTUREROS, ROLES_POR_USUARIO
from django.db import transaction
from rest_framework.exceptions import PermissionDenied, NotAuthenticated, ValidationError
from .auth_google import obtener_aventurero_autenticado
from .dependencias import estado_dependencias, obtener_grafo
from .notificaciones import nombre, notificar
from .mascotas import puntos_mascotas

from rest_framework import viewsets
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .models import (
    Etapa,
    CategoriaMision,
    Mision,
    EntregaMision,
    Publicacion,
    OpcionDialogo,
)

from .serializers import (
    EtapaSerializer,
    CategoriaMisionSerializer,
    MisionSerializer,
    PublicacionSerializer,
    OpcionDialogoCrearSerializer,
)


# Autorización basada en el token firmado por Django tras verificar Google.
# No se acepta localStorage, parámetros de URL ni el cuerpo como identidad.
def aventurero_actual(request):
    nombre = obtener_aventurero_autenticado(request)
    if not nombre:
        raise NotAuthenticated('Inicia sesión con Google para continuar.')
    return nombre


def exigir_propietario(request, nombre):
    actual = aventurero_actual(request)
    if actual != str(nombre).strip().lower():
        raise PermissionDenied('No puedes actuar en nombre de otro aventurero.')
    return actual


# ==================================================
# DASHBOARD / PROGRESO DEL PROYECTO
# ==================================================

@api_view(['GET'])
def dashboard_proyecto(request):
    aventurero_actual(request)
    etapa = (
        Etapa.objects
        .filter(estado='activa')
        .prefetch_related(
            'categorias',
            'categorias__misiones'
        )
        .order_by('numero')
        .first()
    )

    if not etapa:
        return Response({
            'etapa_activa': None,
            'mensaje': 'No hay ninguna etapa activa.'
        })

    serializer = EtapaSerializer(etapa)

    return Response({
        'etapa_activa': serializer.data
    })


# ==================================================
# HISTORIAL DE ETAPAS
# ==================================================

@api_view(['GET'])
def historial_etapas(request):
    aventurero_actual(request)
    etapas = (
        Etapa.objects
        .all()
        .prefetch_related(
            'categorias',
            'categorias__misiones'
        )
        .order_by('numero')
    )

    serializer = EtapaSerializer(
        etapas,
        many=True
    )

    return Response({
        'cantidad': etapas.count(),
        'etapas': serializer.data
    })


# ==================================================
# DETALLE DE UNA ETAPA
# ==================================================

@api_view(['GET'])
def detalle_etapa(request, numero_etapa):
    aventurero_actual(request)
    etapa = get_object_or_404(
        Etapa.objects.prefetch_related(
            'categorias',
            'categorias__misiones'
        ),
        numero=numero_etapa
    )

    serializer = EtapaSerializer(etapa)

    return Response({
        'etapa': serializer.data
    })


def roles_de_mision(mision):
    return {
        rol.strip().lower()
        for rol in (mision.roles_permitidos or '').split(',')
        if rol.strip()
    }


# ==================================================
# MISIÓN ALEATORIA / DISPONIBLES
# ==================================================

@api_view(['GET'])
def obtener_mision_aleatoria(request):
    usuario = aventurero_actual(request)
    rol_usuario = ROLES_POR_USUARIO.get(usuario)
    if not rol_usuario:
        return Response(
            {'error': 'Debes indicar un aventurero válido.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    misiones = (
        Mision.objects
        .filter(
            estado__in=('disponible', 'en_progreso', 'entregada', 'rechazada'),
            categoria__activa=True,
            categoria__etapa__estado='activa'
        )
        .select_related(
            'categoria',
            'categoria__etapa'
        )
    )

    lista_misiones = []
    grafo = obtener_grafo()

    alcance = request.query_params.get('alcance', 'roles')
    for mision in misiones:
        rol_permitido = rol_usuario in roles_de_mision(mision)
        if not rol_permitido and alcance != 'todas':
            continue
        deps = estado_dependencias(mision, grafo)

        roles_lista = [
            dict(Mision.ROL_CHOICES).get(rol.strip().lower(), rol.strip().capitalize())
            for rol in mision.roles_permitidos.split(',')
            if rol.strip()
        ]

        lista_misiones.append({
            **deps,
            'estado': mision.estado,
            'asignado_a': mision.asignado_a,
            'aventurero': nombre(mision.asignado_a) if mision.asignado_a != 'todos' else '',
            'reservada': mision.estado == 'disponible' and mision.asignado_a != 'todos',
            'puede_tomar': (rol_permitido and mision.estado == 'disponible'
                            and mision.asignado_a in ('todos', usuario) and not deps['bloqueada']),
            'es_propia': mision.asignado_a == usuario and mision.estado != 'disponible',
            'id': mision.id,
            'categoria_id': mision.categoria_id,
            'categoria': mision.categoria.nombre,
            'categoria_slug': mision.categoria.slug,
            'etapa': mision.categoria.etapa.numero,
            'roles_lista': roles_lista,
            'descripcion': mision.descripcion,
            'prioridad': mision.prioridad,
            'recompensa_puntos': mision.recompensa_puntos,
            'numero_pergamino': mision.numero_pergamino,
            'imagen_url': (
                f"/recursos/imagenes/pergaminos/"
                f"pergamino{mision.numero_pergamino}.webp"
            ),
        })

    return Response({
        'lista_misiones': lista_misiones
    })


# ==================================================
# MISIÓN ACTIVA DE UN USUARIO
# ==================================================

def datos_quest_personal(mision):
    entrega = getattr(mision, 'entrega', None)
    return {
        'id': mision.id,
        'categoria_id': mision.categoria_id,
        'categoria': mision.categoria.nombre if mision.categoria else 'Sin categoría',
        'categoria_slug': mision.categoria.slug if mision.categoria else '',
        'etapa': mision.categoria.etapa.numero if mision.categoria else None,
        'descripcion': mision.descripcion,
        'prioridad': mision.prioridad,
        'recompensa_puntos': mision.recompensa_puntos,
        'numero_pergamino': mision.numero_pergamino,
        'imagen_url': f"/recursos/imagenes/pergaminos/pergamino{mision.numero_pergamino}.webp",
        'roles_lista': [dict(Mision.ROL_CHOICES).get(rol, rol) for rol in sorted(roles_de_mision(mision))],
        'estado': mision.estado,
        'fecha_tomada': mision.fecha_tomada,
        'fecha_entregada': mision.fecha_entregada,
        'fecha_revision': mision.fecha_revision,
        'motivo_rechazo': mision.motivo_rechazo,
        'enlace_drive': entrega.enlace_drive if entrega else '',
        'comentario': entrega.comentario if entrega else '',
    }


@api_view(['GET'])
def obtener_mision_activa_usuario(request, nombre_usuario):
    usuario = exigir_propietario(request, nombre_usuario)
    mision = Mision.objects.filter(asignado_a=usuario, estado='en_progreso').select_related(
        'categoria', 'categoria__etapa', 'entrega'
    ).first()
    datos = datos_quest_personal(mision) if mision else None
    return Response({'tiene_mision': bool(mision), **(datos or {}), 'mision': datos})


@api_view(['GET'])
def mis_quests(request):
    usuario = aventurero_actual(request)
    misiones = Mision.objects.filter(
        asignado_a=usuario, estado__in=('en_progreso', 'entregada', 'rechazada'),
    ).select_related('categoria', 'categoria__etapa', 'entrega').order_by('-fecha_tomada', '-id')
    return Response({'misiones': [datos_quest_personal(mision) for mision in misiones]})


@api_view(['POST'])
@transaction.atomic
def abandonar_mision(request, mision_id):
    usuario = aventurero_actual(request)
    mision = get_object_or_404(Mision.objects.select_for_update(), id=mision_id)
    if mision.asignado_a != usuario:
        raise PermissionDenied('Solo quien tomó la Quest puede abandonarla.')
    if mision.estado != 'en_progreso':
        return Response({'error': 'Solo puedes abandonar una Quest en progreso.'}, status=409)
    if EntregaMision.objects.filter(mision=mision).exists():
        return Response({'error': 'Esta Quest tiene una entrega anterior; consulta al maestro del gremio.'}, status=409)
    actualizadas = Mision.objects.filter(
        id=mision.id, estado='en_progreso', asignado_a=usuario
    ).update(estado='disponible', asignado_a='todos', fecha_tomada=None,
             fecha_entregada=None, fecha_completada=None, motivo_rechazo='', fecha_revision=None)
    if not actualizadas:
        return Response({'error': 'La Quest cambió de estado. Actualiza la pantalla.'}, status=409)
    notificar('abandonada', mision, usuario, f'{nombre(usuario)} devolvió la Quest al tablón.', [usuario])
    return Response({'mensaje': 'Quest devuelta al tablón.'})


# ==================================================
# TOMAR MISIÓN
# ==================================================

@api_view(['POST'])
@transaction.atomic
def tomar_mision(
    request,
    mision_id
):
    # Autenticar antes de consultar la existencia de la misión.
    usuario = aventurero_actual(request)
    solicitado = str(request.data.get('usuario') or usuario).strip().lower()
    if solicitado != usuario:
        raise PermissionDenied('No puedes tomar misiones para otro aventurero.')

    mision = get_object_or_404(
        Mision.objects.select_for_update().select_related(
            'categoria',
            'categoria__etapa'
        ),
        id=mision_id
    )

    if not usuario:
        return Response(
            {
                'error': 'Falta indicar el usuario.'
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    if usuario not in AVENTUREROS:
        return Response(
            {
                'error': 'El usuario indicado no es válido.'
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    rol_usuario = ROLES_POR_USUARIO.get(usuario)
    if not rol_usuario:
        return Response(
            {'error': 'Este aventurero no tiene un rol configurado.'},
            status=status.HTTP_400_BAD_REQUEST
        )

    if rol_usuario not in roles_de_mision(mision):
        return Response(
            {'error': 'Esta Quest no está permitida para tu rol.'},
            status=status.HTTP_403_FORBIDDEN
        )

    if mision.asignado_a not in ('todos', usuario):
        raise PermissionDenied('Esta Quest está reservada para otro aventurero.')

    if mision.estado != 'disponible':
        return Response(
            {
                'error': 'Esta misión ya no está disponible.'
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    if not mision.categoria:
        return Response(
            {
                'error':
                    'La misión no tiene una categoría válida.'
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    if not mision.categoria.activa:
        return Response(
            {
                'error':
                    'La categoría de esta misión no está activa.'
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    if mision.categoria.etapa.estado != 'activa':
        return Response(
            {
                'error':
                    'Esta misión no pertenece a la etapa activa.'
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    dependencias = estado_dependencias(mision)
    if dependencias['bloqueada']:
        return Response({
            'error': 'Esta Quest está bloqueada hasta aprobar todos sus prerrequisitos.',
            'bloqueantes': dependencias['bloqueantes'],
        }, status=status.HTTP_409_CONFLICT)

    ya_tiene_mision = (
        Mision.objects
        .filter(
            asignado_a=usuario,
            estado='en_progreso'
        )
        .exists()
    )

    if ya_tiene_mision:
        return Response(
            {
                'error':
                    'Ya tienes una misión en progreso.'
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    mision.asignado_a = usuario
    mision.estado = 'en_progreso'
    mision.fecha_tomada = timezone.now()

    mision.full_clean()
    mision.save()

    notificar('tomada', mision, usuario, f'{nombre(usuario)} comenzó la Quest.', [usuario])
    return Response({
        'mensaje': 'Quest tomada correctamente.',
        'mision_id': mision.id
    })


# ==================================================
# ENTREGAR MISIÓN
# ==================================================

@api_view(['POST'])
@transaction.atomic
def entregar_mision(
    request,
    mision_id
):
    usuario = aventurero_actual(request)
    mision = get_object_or_404(
        Mision.objects.select_for_update(),
        id=mision_id
    )
    if mision.asignado_a != usuario:
        raise PermissionDenied('Solo quien tomó la quest puede entregarla.')

    if mision.estado not in ('en_progreso', 'rechazada'):
        return Response(
            {
                'error':
                    'Solo puedes entregar una Quest en progreso o rechazada.'
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    enlace_drive = str(
        request.data.get(
            'enlace_drive',
            ''
        )
    ).strip()

    comentario = str(
        request.data.get(
            'comentario',
            ''
        )
    ).strip()

    entrega, _ = (
        EntregaMision.objects
        .update_or_create(
            mision=mision,
            defaults={
                'enlace_drive': enlace_drive,
                'comentario': comentario,
            }
        )
    )

    mision.estado = 'entregada'
    mision.fecha_entregada = timezone.now()
    mision.motivo_rechazo = ''
    mision.fecha_revision = None

    mision.full_clean()
    mision.save()

    notificar('entregada', mision, usuario, f'{nombre(usuario)} entregó la Quest. Pendiente de revisión.', [usuario])
    return Response({
        'mensaje': (
            'Quest entregada. '
            'Queda pendiente de revisión.'
        ),
        'entrega': {
            'id': entrega.id,
            'enlace_drive': entrega.enlace_drive,
            'comentario': entrega.comentario,
        }
    })


# ==================================================
# HISTORIAL / ARCHIVOS DE UN MIEMBRO
# ==================================================

@api_view(['GET'])
def archivos_miembro(
    request,
    nombre_usuario
):
    aventurero_actual(request)
    misiones = (
        Mision.objects
        .filter(
            asignado_a=nombre_usuario,
            estado='completada'
        )
        .select_related(
            'categoria',
            'categoria__etapa',
            'entrega'
        )
        .order_by(
            '-fecha_completada',
            '-id'
        )
    )

    serializer = MisionSerializer(
        misiones,
        many=True
    )

    return Response({
        'usuario': nombre_usuario,
        'cantidad': misiones.count(),
        'misiones': serializer.data,
    })


# ==================================================
# ESTADÍSTICAS DEL MIEMBRO
# ==================================================

@api_view(['GET'])
def estadisticas_miembro(
    request,
    nombre_usuario
):
    aventurero_actual(request)
    misiones_completadas = (
        Mision.objects
        .filter(
            asignado_a=nombre_usuario,
            estado='completada'
        )
        .select_related(
            'categoria',
            'categoria__etapa'
        )
        .order_by(
            '-fecha_completada'
        )
    )

    resultado = (
        misiones_completadas
        .aggregate(
            total=Sum(
                'recompensa_puntos'
            )
        )
    )

    puntos_totales = (
        resultado['total']
        or 0
    )

    puntos_de_mascotas = puntos_mascotas().get(nombre_usuario, 0)

    cantidad_misiones = (
        misiones_completadas.count()
    )

    categorias = {}

    for mision in misiones_completadas:
        if not mision.categoria:
            continue

        clave = mision.categoria_id

        if clave not in categorias:
            categorias[clave] = {
                'categoria_id':
                    mision.categoria_id,

                'categoria':
                    mision.categoria.slug,

                'nombre':
                    mision.categoria.nombre,

                'etapa':
                    mision.categoria.etapa.numero,

                'cantidad': 0,
                'puntos': 0,
            }

        categorias[clave]['cantidad'] += 1

        categorias[clave]['puntos'] += (
            mision.recompensa_puntos
        )

    return Response({
        'usuario': nombre_usuario,
        'puntos_totales': puntos_totales + puntos_de_mascotas,
        'puntos_quests': puntos_totales,
        'puntos_mascotas': puntos_de_mascotas,
        'misiones_completadas': cantidad_misiones,
        'categorias': list(
            categorias.values()
        ),
    })


# ==================================================
# RANKING GENERAL
# ==================================================

@api_view(['GET'])
def ranking_miembros(request):
    aventurero_actual(request)
    ranking = []
    mascotas = puntos_mascotas()

    for valor, nombre in Mision.MIEMBROS_CHOICES:
        if valor not in AVENTUREROS:
            continue

        misiones = (
            Mision.objects
            .filter(
                asignado_a=valor,
                estado='completada'
            )
        )

        resultado = misiones.aggregate(
            total=Sum(
                'recompensa_puntos'
            )
        )

        puntos = (
            resultado['total']
            or 0
        )

        ranking.append({
            'usuario': valor,
            'nombre': nombre,
            'puntos': puntos + mascotas.get(valor, 0),
            'puntos_quests': puntos,
            'puntos_mascotas': mascotas.get(valor, 0),
            'misiones_completadas':
                misiones.count(),
        })

    ranking.sort(
        key=lambda miembro: (
            miembro['puntos'],
            miembro['misiones_completadas']
        ),
        reverse=True
    )

    for posicion, miembro in enumerate(
        ranking,
        start=1
    ):
        miembro['posicion'] = posicion

    return Response({
        'ranking': ranking
    })


# ==================================================
# RANKING DEL MES (horario de Chile)
# ==================================================

@api_view(['GET'])
def ranking_mensual(request):
    aventurero_actual(request)
    zona = ZoneInfo('America/Santiago')
    ahora = timezone.localtime(timezone.now(), zona)
    inicio = datetime(ahora.year, ahora.month, 1, tzinfo=zona)
    fin = datetime(
        ahora.year + (ahora.month == 12),
        ahora.month % 12 + 1,
        1,
        tzinfo=zona,
    )

    totales = {
        fila['asignado_a']: fila
        for fila in Mision.objects.filter(
            asignado_a__in=AVENTUREROS,
            estado='completada',
            fecha_completada__gte=inicio,
            fecha_completada__lt=fin,
            fecha_completada__lte=ahora,
        ).values('asignado_a').annotate(
            puntos=Sum('recompensa_puntos'),
            misiones_completadas=Count('id'),
        )
    }

    mascotas_mes = puntos_mascotas(inicio.date(), fin.date())
    ranking = [
        {
            'usuario': usuario,
            'nombre': nombre,
            'puntos': totales.get(usuario, {}).get('puntos', 0),
            'puntos_mascotas': mascotas_mes.get(usuario, 0),
            'misiones_completadas': totales.get(usuario, {}).get('misiones_completadas', 0),
        }
        for usuario, nombre in Mision.MIEMBROS_CHOICES
        if usuario in AVENTUREROS
    ]
    ranking.sort(key=lambda miembro: (-miembro['puntos'], miembro['nombre'].casefold()))

    # Los empates por puntos comparten posición. No adjudicamos el premio automáticamente.
    posicion = 0
    anterior = None
    for indice, miembro in enumerate(ranking, start=1):
        if miembro['puntos'] != anterior:
            posicion = indice
            anterior = miembro['puntos']
        miembro['posicion'] = posicion

    cierre = (fin.date() - timedelta(days=1)).isoformat()
    premio = None
    if (ahora.year, ahora.month) == (2026, 12):
        premio = {
            'fecha': cierre,
            'descripcion': '$25.000 CLP o una caja misteriosa',
        }

    return Response({
        'anio': ahora.year,
        'mes': ahora.month,
        'inicio': inicio.date().isoformat(),
        'cierre': cierre,
        'zona_horaria': 'America/Santiago',
        'premio': premio,
        'ranking': ranking,
    })


# Guardar una conversación y sus respuestas en una única transacción.
@api_view(['POST'])
@transaction.atomic
def guardar_conversacion(request):
    usuario = aventurero_actual(request)
    if not isinstance(request.data, dict):
        raise ValidationError('El contenido debe ser un objeto.')
    identificador = request.data.get('id')
    publicacion = None
    if identificador is not None:
        try:
            identificador = int(identificador)
        except (TypeError, ValueError):
            raise ValidationError('Identificador inválido.')
        publicacion = get_object_or_404(Publicacion.objects.select_for_update(), pk=identificador)
        if publicacion.autor != usuario:
            raise PermissionDenied('Solo puedes editar tu personaje.')
        if request.data.get('tipo') != publicacion.tipo:
            raise ValidationError('No puedes cambiar el tipo de publicación existente.')

    datos = {k: request.data[k] for k in ('tipo', 'titulo', 'contenido', 'activo') if k in request.data}
    datos['autor'] = usuario
    serializer = PublicacionSerializer(publicacion, data=datos)
    serializer.is_valid(raise_exception=True)
    publicacion = serializer.save(autor=usuario)

    opciones = request.data.get('opciones', [])
    if not isinstance(opciones, list) or len(opciones) > 30:
        raise ValidationError('Envía una lista de hasta 30 respuestas.')
    if publicacion.tipo != 'dialogo' and opciones:
        raise ValidationError('Solo los diálogos pueden tener respuestas.')
    existentes = {o.pk: o for o in publicacion.opciones_dialogo.select_for_update()}
    guardadas = set()
    for orden, opcion in enumerate(opciones, 1):
        if not isinstance(opcion, dict):
            raise ValidationError('Respuesta inválida.')
        opcion_id = opcion.get('id')
        instancia = None
        if opcion_id is not None:
            try:
                opcion_id = int(opcion_id)
            except (ValueError, TypeError):
                raise ValidationError('Identificador de respuesta inválido.')
            if opcion_id not in existentes or opcion_id in guardadas:
                raise ValidationError('La respuesta no pertenece a este diálogo o está duplicada.')
            instancia = existentes[opcion_id]
        datos_opcion = {
            'dialogo_origen': publicacion.pk,
            'texto': opcion.get('texto', ''),
            'dialogo_destino': opcion.get('dialogo_destino') or None,
            'orden': orden,
            'activo': opcion.get('activo', True),
        }
        os = OpcionDialogoCrearSerializer(instancia, data=datos_opcion)
        os.is_valid(raise_exception=True)
        destino = os.validated_data.get('dialogo_destino')
        if destino and (destino.pk == publicacion.pk or destino.autor != usuario or destino.tipo != 'dialogo'):
            raise ValidationError('El destino debe ser otro diálogo de tu propio personaje.')
        guardadas.add(os.save().pk)

    publicacion.opciones_dialogo.exclude(pk__in=guardadas).delete()
    return Response(PublicacionSerializer(publicacion).data)


# ==================================================
# PUBLICACIONES
# ==================================================

class PublicacionViewSet(
    viewsets.ModelViewSet
):
    serializer_class = (
        PublicacionSerializer
    )

    authentication_classes = []
    permission_classes = []

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        aventurero_actual(request)

    def perform_create(self, serializer):
        usuario = aventurero_actual(self.request)
        autor = self.request.data.get('autor')
        if autor and autor != usuario:
            raise PermissionDenied('No puedes publicar como otro personaje.')
        serializer.save(autor=usuario)

    def perform_update(self, serializer):
        usuario = aventurero_actual(self.request)
        if serializer.instance.autor != usuario:
            raise PermissionDenied('No puedes modificar publicaciones ajenas.')
        serializer.save(autor=usuario)

    def perform_destroy(self, instance):
        if instance.autor != aventurero_actual(self.request):
            raise PermissionDenied('No puedes borrar publicaciones ajenas.')
        instance.delete()

    def get_queryset(self):
        publicaciones = (
            Publicacion.objects
            .all()
            .prefetch_related(
                'opciones_dialogo'
            )
        )

        autor = (
            self.request
            .query_params
            .get('autor')
        )

        tipo = (
            self.request
            .query_params
            .get('tipo')
        )

        if autor:
            publicaciones = (
                publicaciones.filter(
                    autor=autor
                )
            )

        if tipo:
            publicaciones = (
                publicaciones.filter(
                    tipo=tipo
                )
            )

        return publicaciones


# ==================================================
# OPCIONES DE DIÁLOGO
# ==================================================

class OpcionDialogoViewSet(
    viewsets.ModelViewSet
):
    serializer_class = (
        OpcionDialogoCrearSerializer
    )

    authentication_classes = []
    permission_classes = []

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        aventurero_actual(request)

    def _validar_dialogos(self, origen, destino=None):
        usuario = aventurero_actual(self.request)
        if origen.autor != usuario or (destino is not None and destino.autor != usuario):
            raise PermissionDenied('Solo puedes editar diálogos de tu personaje.')

    def perform_create(self, serializer):
        origen = serializer.validated_data['dialogo_origen']
        destino = serializer.validated_data.get('dialogo_destino')
        self._validar_dialogos(origen, destino)
        serializer.save()

    def perform_update(self, serializer):
        instance = serializer.instance
        self._validar_dialogos(instance.dialogo_origen)
        origen = serializer.validated_data.get('dialogo_origen', instance.dialogo_origen)
        destino = serializer.validated_data.get('dialogo_destino', instance.dialogo_destino)
        self._validar_dialogos(origen, destino)
        serializer.save()

    def perform_destroy(self, instance):
        self._validar_dialogos(instance.dialogo_origen)
        instance.delete()

    def get_queryset(self):
        opciones = (
            OpcionDialogo.objects
            .all()
            .select_related(
                'dialogo_origen',
                'dialogo_destino'
            )
        )

        dialogo = (
            self.request
            .query_params
            .get('dialogo')
        )

        if dialogo:
            opciones = (
                opciones.filter(
                    dialogo_origen_id=dialogo
                )
            )

        return opciones