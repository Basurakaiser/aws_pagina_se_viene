"""Adopción aleatoria, cuidados diarios y recompensas verificadas en servidor."""
from datetime import timedelta
from secrets import choice
from zoneinfo import ZoneInfo

from django.db import transaction
from django.db.models import F, Count, Q
from django.utils.crypto import salted_hmac
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import serializers
from rest_framework.exceptions import APIException, NotAuthenticated, PermissionDenied

from .auth_google import sesion_verificada
from .miembros import AVENTUREROS
from .models import MascotaGremio, ControlMascotas, CuidadoMascota, PremioMascota, NotificacionGremio, IntercambioMascota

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


class Conflicto(APIException):
    status_code = 409

    def __init__(self, mensaje, codigo='conflicto'):
        super().__init__({'error': mensaje, 'codigo': codigo})


def sub_valido(sub):
    return isinstance(sub, str) and 0 < len(sub) <= 255 and sub.isascii() and sub.isprintable() and ' ' not in sub


def identidad_compatible(usuario, sub):
    return sub_valido(sub) and not MascotaGremio.objects.filter(
        Q(propietario=usuario) | Q(google_sub=sub)
    ).exclude(propietario=usuario, google_sub=sub).exists()


def validar_catalogo(especies):
    if not set(especies).issubset(ESPECIES):
        raise Conflicto('Es necesario revisar el catálogo del gremio.', 'catalogo_pendiente')


def titular(request, escritura=False):
    sesion = sesion_verificada(request)
    if not sesion or not sub_valido(sesion[1]):
        raise NotAuthenticated('Inicia sesión con Google para continuar.')
    usuario, sub = sesion
    if escritura:
        # En SQLite la primera consulta de la transacción debe ser la escritura.
        bloquear()
    # Los registros anteriores a la verificación Google carecen de sub.
    # Solo se recuperan mediante una sesión firmada, cuyo correo sigue
    # autorizado para este aventurero. Nunca se acepta un alias del cliente.
    pendiente = MascotaGremio.objects.filter(propietario=usuario, google_sub__isnull=True).exists()
    if pendiente and not escritura:
        bloquear()  # Serializa la primera vinculación incluso en solicitudes GET.
    if pendiente and not MascotaGremio.objects.filter(google_sub=sub).exclude(propietario=usuario).exists():
        MascotaGremio.objects.filter(propietario=usuario, google_sub__isnull=True).update(google_sub=sub)
    if not identidad_compatible(usuario, sub):
        raise Conflicto('Es necesario verificar la titularidad con el gremio.', 'identidad_pendiente')
    mascota = MascotaGremio.objects.filter(propietario=usuario, google_sub=sub).first()
    if mascota:
        validar_catalogo([mascota.especie])
    return usuario, sub, mascota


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
    validar_catalogo([mascota.especie])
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
        'atlas': atlas if fase != 'huevo' else None, 'etapa': fase, 'dias_cuidado': dias, 'cuidada_hoy': hoy in fechas,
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


def datos_propios(mascota, hoy=None):
    datos = datos_mascota(mascota, hoy)
    if datos:
        datos['memoria_id'] = salted_hmac(
            'refugio-memoria-v1', f'{mascota.pk}:{mascota.google_sub}', algorithm='sha256'
        ).hexdigest()
    return datos


def operaciones(mascota):
    return IntercambioMascota.objects.filter(Q(origen=mascota) | Q(destino=mascota))


def pendientes(mascota):
    return operaciones(mascota).filter(estado='pendiente')


def versiones(origen, otros):
    # Cada aceptación modifica ambos huevos. Contar decisiones por titular
    # también distingue el retorno al primer huevo tras varios intercambios.
    ids = [origen.pk, *(otro.pk for otro in otros)]
    aceptadas = IntercambioMascota.objects.filter(estado='aceptado')
    enviadas = dict(aceptadas.filter(origen_id__in=ids).values_list('origen_id').annotate(n=Count('id')))
    recibidas = dict(aceptadas.filter(destino_id__in=ids).values_list('destino_id').annotate(n=Count('id')))
    revisiones = {pk: enviadas.get(pk, 0) + recibidas.get(pk, 0) for pk in ids}
    return {
        otro.pk: salted_hmac(
            'refugio-oferta-v1', f'{origen.pk}:{revisiones[origen.pk]}:{otro.pk}:{revisiones[otro.pk]}',
            algorithm='sha256',
        ).hexdigest()
        for otro in otros
    }


def resumen_oferta(oferta):
    return {
        'id': oferta.pk, 'origen': oferta.origen.propietario,
        'destino': oferta.destino.propietario, 'estado': oferta.estado,
    }


def caducar(mascota):
    pendientes(mascota).update(estado='caducado', resuelto=timezone.now())


def refugio(mascota, hoy=None):
    datos = datos_propios(mascota, hoy)
    socios, ofertas, historial = [], [], []
    if mascota:
        resueltas = (operaciones(mascota).exclude(estado='pendiente').select_related('origen', 'destino')
                     .order_by('-resuelto', '-pk')[:10])
        historial = [{**resumen_oferta(q), 'resuelto': q.resuelto} for q in resueltas]
    if datos and datos['etapa'] == 'huevo':
        huevos = (MascotaGremio.objects.exclude(pk=mascota.pk)
                  .filter(google_sub__isnull=False, propietario__in=AVENTUREROS, especie__in=ESPECIES)
                  .annotate(dias=Count('cuidados')).filter(dias__lt=3).order_by('propietario'))
        versiones_actuales = versiones(mascota, huevos)
        socios = [{'usuario': q.propietario, 'version': versiones_actuales[q.pk]} for q in huevos]
        ofertas = [
            resumen_oferta(q)
            for q in pendientes(mascota).select_related('origen', 'destino').order_by('pk')
        ]
    return {
        'mascota': datos, 'socios': socios, 'intercambios': ofertas, 'historial_intercambios': historial,
        'adopciones_disponibles': len(ESPECIES) - MascotaGremio.objects.count(),
    }


@api_view(['GET'])
@transaction.atomic
def mascota_actual(request):
    return Response(refugio(titular(request)[2]))


@api_view(['POST'])
@transaction.atomic
def adoptar(request):
    usuario, sub, mascota = titular(request, escritura=True)
    if request.data:
        raise serializers.ValidationError('El huevo se asigna al azar; no se admite elegir especie.')
    if mascota is not None:
        return Response(refugio(mascota))
    ocupadas = set(MascotaGremio.objects.values_list('especie', flat=True))
    validar_catalogo(ocupadas)
    disponibles = [especie for especie in ESPECIES if especie not in ocupadas]
    if not disponibles:
        return Response({'error': 'No quedan especies disponibles; consulta a Kaiser.'}, status=409)
    mascota = MascotaGremio.objects.create(propietario=usuario, google_sub=sub, especie=choice(disponibles))
    # La notificación no revela la especie prematuramente.
    NotificacionGremio.objects.bulk_create([
        NotificacionGremio(destinatario=u, actor=usuario, tipo='mascota_adopcion',
                           titulo_quest='Huevo misterioso',
                           mensaje='Se asignó un compañero al azar, sin repetir especie.')
        for u in {usuario, 'kaiser'}
    ])
    return Response(refugio(mascota), status=201)


@api_view(['POST'])
@transaction.atomic
def cuidar(request):
    _, _, mascota = titular(request, escritura=True)
    if request.data:
        raise serializers.ValidationError('El cuidado corresponde a hoy, según la hora de Chile.')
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
            if fase == 'cria':
                caducar(mascota)
            aviso(mascota, 'mascota_evolucion',
                  '¡Tu huevo se abrió! Conoce a tu compañero.' if fase == 'cria'
                  else f'Tu compañero evolucionó a la etapa {fase}.')
    # Al abrirse el huevo, incluir de inmediato las ofertas que acaban de caducar.
    cambio = creado and etapa(previo) == 'huevo' and etapa(previo + 1) == 'cria'
    respuesta = refugio(mascota, hoy) if cambio else {'mascota': datos_propios(mascota, hoy)}
    return Response({**respuesta, 'cuidado_nuevo': creado, 'premio_nuevo': premio})


class NombreSerializer(serializers.Serializer):
    nombre = serializers.CharField(max_length=32, allow_blank=False, trim_whitespace=True)


@api_view(['POST'])
@transaction.atomic
def nombrar(request):
    _, _, mascota = titular(request, escritura=True)
    serializer = NombreSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    if not mascota:
        return Response({'error': 'Primero recibe tu huevo.'}, status=409)
    mascota.nombre = serializer.validated_data['nombre']
    mascota.save(update_fields=['nombre'])
    return Response(refugio(mascota))


@api_view(['GET'])
@transaction.atomic
def registro_mascotas(request):
    if titular(request)[0] != 'kaiser':
        raise PermissionDenied('Solo Kaiser puede consultar la gestión del refugio.')
    return Response({
        'mascotas': [{'propietario': q.propietario, **datos_mascota(q)} for q in MascotaGremio.objects.order_by('propietario')],
        'especies_disponibles': len(ESPECIES) - MascotaGremio.objects.count(),
        'integrantes': sorted(AVENTUREROS),
    })


class IntercambioSerializer(serializers.Serializer):
    accion = serializers.ChoiceField(choices=('solicitar', 'aceptar', 'rechazar', 'cancelar'))
    destino = serializers.ChoiceField(choices=sorted(AVENTUREROS), required=False)
    operacion = serializers.UUIDField(required=False)
    version = serializers.CharField(required=False, min_length=64, max_length=64)
    id = serializers.IntegerField(min_value=1, max_value=2**63 - 1, required=False)

    def validate(self, attrs):
        campos = {'accion', 'destino', 'operacion', 'version'} if attrs['accion'] == 'solicitar' else {'accion', 'id'}
        if set(self.initial_data) != campos:
            raise serializers.ValidationError('Los campos no corresponden a la acción.')
        return attrs


def validar_huevos(*mascotas):
    for mascota in mascotas:
        if (not mascota or mascota.propietario not in AVENTUREROS or not sub_valido(mascota.google_sub)
                or etapa(mascota.cuidados.count()) != 'huevo'):
            raise Conflicto('Se necesitan dos huevos disponibles antes de la eclosión.')
        validar_catalogo([mascota.especie])


def solicitar(origen, destino, operacion, version):
    if destino == origen.propietario:
        raise serializers.ValidationError('Selecciona a otro integrante.')
    anterior = origen.ofertas.select_related('destino').filter(operacion=operacion).first()
    if anterior:
        if anterior.destino.propietario != destino:
            raise Conflicto('La operación ya corresponde a otro intercambio.')
        return 200
    otro = MascotaGremio.objects.filter(propietario=destino).first()
    validar_huevos(origen, otro)
    if versiones(origen, [otro])[otro.pk] != version:
        raise Conflicto('Alguno de los huevos cambió. Actualiza el refugio antes de proponer otro intercambio.',
                        'huevo_actualizado')
    if pendientes(origen).filter(Q(origen=otro) | Q(destino=otro)).exists():
        raise Conflicto('Ya existe una solicitud pendiente entre ambos.')
    IntercambioMascota.objects.create(origen=origen, destino=otro, operacion=operacion)
    return 201


def resolver(mascota, accion, solicitud_id):
    oferta = IntercambioMascota.objects.select_related('origen', 'destino').filter(pk=solicitud_id).first()
    if not oferta or mascota.pk != (oferta.origen_id if accion == 'cancelar' else oferta.destino_id):
        raise PermissionDenied('Solo el participante autorizado puede realizar esta acción.')
    estado = {'aceptar': 'aceptado', 'rechazar': 'rechazado', 'cancelar': 'cancelado'}[accion]
    if oferta.estado == estado:
        return
    if oferta.estado != 'pendiente':
        raise Conflicto('Esta solicitud ya no está pendiente.')
    oferta.estado, oferta.resuelto = estado, timezone.now()
    oferta.save(update_fields=['estado', 'resuelto'])
    if accion == 'aceptar':
        origen, destino = oferta.origen, oferta.destino
        validar_huevos(origen, destino)
        # UNIQUE es inmediato en SQLite. El marcador solo existe dentro de
        # esta transacción y nunca reemplaza una clave ajena al catálogo.
        reserva = '_intercambio_'
        if MascotaGremio.objects.filter(especie=reserva).exists():
            raise Conflicto('Es necesario revisar el catálogo del gremio.')
        MascotaGremio.objects.filter(pk=origen.pk).update(especie=reserva)
        MascotaGremio.objects.filter(pk=destino.pk).update(especie=origen.especie)
        MascotaGremio.objects.filter(pk=origen.pk).update(especie=destino.especie)
        mascota.especie = origen.especie
        # Cada consentimiento se refería a los huevos anteriores.
        caducar(origen)
        caducar(destino)


@api_view(['POST'])
@transaction.atomic
def intercambio(request):
    _, _, mascota = titular(request, escritura=True)
    serializer = IntercambioSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    if not mascota:
        raise Conflicto('Primero recibe tu huevo.')
    datos = serializer.validated_data
    status = 200
    if datos['accion'] == 'solicitar':
        status = solicitar(mascota, datos['destino'], datos['operacion'], datos['version'])
    else:
        resolver(mascota, datos['accion'], datos['id'])
    return Response(refugio(mascota), status=status)
