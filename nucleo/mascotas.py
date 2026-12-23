"""Adopción aleatoria, cuidados diarios y recompensas verificadas en servidor."""
from datetime import timedelta
from secrets import choice
from zoneinfo import ZoneInfo

from django.db import transaction
from django.db.models import F, Count
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import serializers
from rest_framework.exceptions import NotAuthenticated, PermissionDenied

from .auth_google import obtener_aventurero_autenticado
from .miembros import AVENTUREROS
from .models import MascotaGremio, ControlMascotas, CuidadoMascota, PremioMascota, NotificacionGremio

# The atlas positions mirror the order of the original generated illustrations.
ESPECIES = {
    'stinger': ('Stinger', 0, 'Inquieto y territorial. Antenas burdeos, tenazas y alas.', 'Sustancia de su colmena'),
    'funjiggo': ('Funjiggo', 1, 'Curioso habitante de los bosques, de seis patas y ojos enormes.', 'Materia orgánica del bosque'),
    'belcebu': ('Belcebú', 2, 'Explorador de antenas largas y patas resistentes.', 'Alimento omnívoro'),
    'ojo_horus': ('Ojo de Horus', 3, 'Nube de hollín con un ojo móvil. Se reproduce por división; su cápsula lo protege.', 'Materia orgánica'),
    'lagarto': ('LAGarto', 4, 'Reptil desértico, temeroso, de grandes garras y coloración adaptable.', 'Alimento del desierto'),
    'cambiaformas': ('Cambiaformas', 5, 'Herbívoro de seis patas con alas que imitan hojas.', 'Hojas frescas'),
    'shuan': ('Shuan', 6, 'Criatura esbelta e impulsiva de largos brazos y rostro casi ausente.', 'Agua y alimento'),
    'planta': ('Planta carnívora', 7, 'Semilla de una planta carnívora del bosque, de fauces rojizas.', 'Agua y luz'),
    'renacuajo': ('Renacuajo de ciénaga', 8, 'Pequeño compañero acuático inspirado en los renacuajos del Sapo Cobrador.', 'Alimento acuático'),
}


def dia_chile():
    return timezone.localtime(timezone.now(), ZoneInfo('America/Santiago')).date()


def usuario_actual(request):
    usuario = obtener_aventurero_autenticado(request)
    if not usuario:
        raise NotAuthenticated('Inicia sesión con Google para continuar.')
    return usuario


def bloquear():
    # Se escribe antes de leer para serializar también peticiones concurrentes
    # en SQLite, y se obtiene el bloqueo de fila en PostgreSQL.
    if not ControlMascotas.objects.filter(pk=1).update(revision=F('revision') + 1):
        ControlMascotas.objects.get_or_create(pk=1, defaults={'revision': 1})


def etapa(dias):
    return 'huevo' if dias < 3 else 'cria' if dias < 14 else 'juvenil' if dias < 30 else 'adulto'


def dias_consecutivos(fechas, hoy):
    """Una racha puede continuar mañana tras un día ya cuidado; no se pierde evolución."""
    cursor = hoy if hoy in fechas else hoy - timedelta(days=1)
    hasta = cursor
    while cursor in fechas:
        cursor -= timedelta(days=1)
    return (hasta - cursor).days


def datos_mascota(mascota, hoy=None):
    if mascota is None:
        return None
    hoy = hoy or dia_chile()
    fechas = set(mascota.cuidados.values_list('fecha', flat=True))
    dias = len(fechas)
    fase = etapa(dias)
    especie, atlas, descripcion, alimento = ESPECIES[mascota.especie]
    # No se muestra el nombre de la especie antes de eclosionar.
    ultima = mascota.premios.order_by('-fecha').values_list('fecha', flat=True).first()
    racha = dias_consecutivos(fechas, hoy)
    dias_desde_premio = max(0, (hoy - ultima).days - (0 if hoy in fechas else 1)) if ultima else 7
    avance = 7 if ultima == hoy else min(7, racha, dias_desde_premio)
    return {
        'nombre': mascota.nombre,
        'especie': especie if fase != 'huevo' else None,
        'descripcion': descripcion if fase != 'huevo' else None,
        'alimento': alimento if fase != 'huevo' else None,
        'atlas': atlas, 'etapa': fase, 'dias_cuidado': dias, 'cuidada_hoy': hoy in fechas,
        'racha': racha, 'avance_semana': avance,
        'premios': mascota.premios.count(), 'premio_hoy': ultima == hoy,
        'fecha_adopcion': mascota.fecha_adopcion,
        'fecha_hoy': hoy.isoformat(),
        'semana': [
            {'fecha': (hoy - timedelta(days=i)).isoformat(),
             'cuidada': hoy - timedelta(days=i) in fechas}
            for i in range(6, -1, -1)
        ],
    }


def aviso(mascota, tipo, mensaje):
    especie = ESPECIES[mascota.especie][0]
    NotificacionGremio.objects.bulk_create([
        NotificacionGremio(destinatario=u, actor=mascota.propietario, tipo=tipo,
                           titulo_quest=mascota.nombre or especie, mensaje=mensaje)
        for u in {mascota.propietario, 'kaiser'}
    ])


def puntos_mascotas(inicio=None, fin=None):
    qs = PremioMascota.objects.filter(mascota__propietario__in=AVENTUREROS)
    if inicio:
        qs = qs.filter(fecha__gte=inicio)
    if fin:
        qs = qs.filter(fecha__lt=fin)
    return dict(qs.values_list('mascota__propietario').annotate(total=Count('id')))


@api_view(['GET'])
def mascota_actual(request):
    usuario = usuario_actual(request)
    q = MascotaGremio.objects.filter(propietario=usuario).first()
    return Response({'mascota': datos_mascota(q), 'adopciones_disponibles': len(ESPECIES) - MascotaGremio.objects.count()})


@api_view(['POST'])
@transaction.atomic
def adoptar(request):
    usuario = usuario_actual(request)
    if request.data:
        raise serializers.ValidationError('El huevo se asigna al azar; no se admite elegir especie.')
    bloquear()
    mascota = MascotaGremio.objects.filter(propietario=usuario).first()
    if mascota is not None:
        return Response({'mascota': datos_mascota(mascota)})
    ocupadas = set(MascotaGremio.objects.values_list('especie', flat=True))
    disponibles = [especie for especie in ESPECIES if especie not in ocupadas]
    if not disponibles:
        return Response({'error': 'No quedan especies disponibles; consulta a Kaiser.'}, status=409)
    mascota = MascotaGremio.objects.create(propietario=usuario, especie=choice(disponibles))
    # La notificación no revela la especie prematuramente.
    NotificacionGremio.objects.bulk_create([
        NotificacionGremio(destinatario=u, actor=usuario, tipo='mascota_adopcion',
                           titulo_quest='Huevo misterioso',
                           mensaje='Se asignó un compañero al azar, sin repetir especie.')
        for u in {usuario, 'kaiser'}
    ])
    return Response({'mascota': datos_mascota(mascota)}, status=201)


@api_view(['POST'])
@transaction.atomic
def cuidar(request):
    usuario = usuario_actual(request)
    if request.data:
        raise serializers.ValidationError('El cuidado corresponde a hoy, según la hora de Chile.')
    bloquear()
    mascota = MascotaGremio.objects.filter(propietario=usuario).first()
    if not mascota:
        return Response({'error': 'Primero recibe tu huevo.'}, status=409)
    hoy = dia_chile()
    previo = mascota.cuidados.count()
    _, creado = CuidadoMascota.objects.get_or_create(mascota=mascota, fecha=hoy)
    premio = False
    if creado:
        fechas = set(mascota.cuidados.values_list('fecha', flat=True))
        ultima = mascota.premios.order_by('-fecha').values_list('fecha', flat=True).first()
        if dias_consecutivos(fechas, hoy) >= 7 and (ultima is None or (hoy - ultima).days >= 7):
            _, premio = PremioMascota.objects.get_or_create(mascota=mascota, fecha=hoy)
            if premio:
                aviso(mascota, 'mascota_premio', 'Siete días continuos de cuidado. +1 punto de mascota.')
        if etapa(previo) != etapa(previo + 1):
            fase = etapa(previo + 1)
            aviso(mascota, 'mascota_evolucion',
                  '¡Tu huevo se abrió! Conoce a tu compañero.' if fase == 'cria'
                  else f'Tu compañero evolucionó a la etapa {fase}.')
    return Response({'mascota': datos_mascota(mascota, hoy), 'cuidado_nuevo': creado, 'premio_nuevo': premio})


class NombreSerializer(serializers.Serializer):
    nombre = serializers.CharField(max_length=32, allow_blank=False, trim_whitespace=True)


@api_view(['POST'])
@transaction.atomic
def nombrar(request):
    usuario = usuario_actual(request)
    serializer = NombreSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    bloquear()
    mascota = MascotaGremio.objects.filter(propietario=usuario).first()
    if not mascota:
        return Response({'error': 'Primero recibe tu huevo.'}, status=409)
    mascota.nombre = serializer.validated_data['nombre']
    mascota.save(update_fields=['nombre'])
    return Response({'mascota': datos_mascota(mascota)})


@api_view(['GET'])
def registro_mascotas(request):
    if usuario_actual(request) != 'kaiser':
        raise PermissionDenied('Solo Kaiser puede consultar la gestión del refugio.')
    return Response({
        'mascotas': [{'propietario': q.propietario, **datos_mascota(q)} for q in MascotaGremio.objects.order_by('propietario')],
        'especies_disponibles': len(ESPECIES) - MascotaGremio.objects.count(),
        'integrantes': sorted(AVENTUREROS),
    })
