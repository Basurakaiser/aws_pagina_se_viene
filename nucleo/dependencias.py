"""Reglas compartidas de dependencias. Un bloqueo se calcula, nunca se duplica en estado."""
from django.db.models import F, Prefetch
from rest_framework.exceptions import ValidationError
from .models import ControlDependencias, DependenciaMision, Mision


def _enlaces():
    return DependenciaMision.objects.select_related('prerrequisito__categoria__etapa')


def prefetchear_dependencias(queryset):
    return queryset.prefetch_related(Prefetch('dependencias', queryset=_enlaces()))


def obtener_grafo():
    grafo = {}
    for enlace in _enlaces():
        grafo.setdefault(enlace.mision_id, []).append(enlace)
    return grafo


def _pendientes(grafo, id_mision):
    return [e for e in grafo.get(id_mision, ()) if e.prerrequisito.estado != 'completada']


def _resumen_requisito(q, grafo=None):
    return {
        'id': q.id,
        'descripcion': q.descripcion.splitlines()[0][:180] if q.descripcion.splitlines() else f'Quest #{q.id}',
        'categoria': q.categoria.nombre if q.categoria else 'Sin categoría',
        'estado': q.estado,
        'asignado_a': q.asignado_a,
        'aventurero': q.get_asignado_a_display() if q.asignado_a != 'todos' else '',
        'etapa': q.categoria.etapa.numero if q.categoria else None,
        'publicada': bool(q.categoria and q.categoria.activa and q.categoria.etapa.estado == 'activa'),
        'bloqueada': bool(grafo is not None and q.estado == 'disponible' and _pendientes(grafo, q.id)),
    }


def estado_dependencias(mision, grafo=None):
    enlaces = mision.dependencias.all() if grafo is None else grafo.get(mision.id, ())
    dependencias = [_resumen_requisito(e.prerrequisito, grafo) for e in enlaces]
    bloqueantes = [q for q in dependencias if q['estado'] != 'completada']
    raices = []
    if grafo is not None:
        # Las primeras tareas que falta resolver en una cadena larga. Si un
        # requisito ya está en manos de un aventurero, se muestra directamente.
        pendientes = [e.prerrequisito for e in enlaces if e.prerrequisito.estado != 'completada']
        visitados = set()
        while pendientes:
            q = pendientes.pop()
            if q.id in visitados:
                continue
            visitados.add(q.id)
            siguientes = _pendientes(grafo, q.id) if q.estado == 'disponible' else []
            if siguientes:
                pendientes.extend(e.prerrequisito for e in siguientes)
            else:
                raices.append(_resumen_requisito(q, grafo))
    return {
        'prerrequisitos': dependencias,
        'bloqueantes': bloqueantes,
        'bloqueantes_raiz': sorted(raices, key=lambda q: q['id']),
        'bloqueada': mision.estado == 'disponible' and bool(bloqueantes),
    }


def bloquear_grafo():
    """Se llama al principio de transacciones de edición.

    Actualizar la fila obtiene también el bloqueo de escritura de SQLite antes de leer
    el grafo, y serializa a los distintos editores del grafo en PostgreSQL.
    """
    if not ControlDependencias.objects.filter(pk=1).update(revision=F('revision') + 1):
        ControlDependencias.objects.get_or_create(pk=1, defaults={'revision': 1})


def reemplazar_dependencias(mision, ids):
    """Debe ejecutarse dentro de una transacción con bloquear_grafo() y misión bloqueada."""
    ids = set(ids)
    if mision.id in ids:
        raise ValidationError({'prerrequisitos_ids': 'Una quest no puede depender de sí misma.'})
    if mision.estado != 'disponible' or hasattr(mision, 'entrega'):
        raise ValidationError({'prerrequisitos_ids': 'Solo se pueden cambiar las dependencias de quests disponibles sin entregas.'})
    if Mision.objects.filter(pk__in=ids).count() != len(ids):
        raise ValidationError({'prerrequisitos_ids': 'Una o más quests seleccionadas ya no existen.'})
    grafo = {}
    for objetivo, requisito in DependenciaMision.objects.values_list('mision_id', 'prerrequisito_id'):
        grafo.setdefault(objetivo, set()).add(requisito)
    # Recorremos solo los ancestros de la lista propuesta. Encontrar el objetivo
    # significa que la nueva arista crearía un ciclo directo o indirecto.
    pendientes = list(ids)
    visitados = set()
    while pendientes:
        actual = pendientes.pop()
        if actual == mision.id:
            raise ValidationError({'prerrequisitos_ids': 'Esta selección crearía una dependencia circular.'})
        if actual not in visitados:
            visitados.add(actual)
            pendientes.extend(grafo.get(actual, ()))
    anteriores = grafo.get(mision.id, set())
    if anteriores != ids:
        DependenciaMision.objects.filter(mision=mision).exclude(prerrequisito_id__in=ids).delete()
        DependenciaMision.objects.bulk_create([
            DependenciaMision(mision=mision, prerrequisito_id=pk) for pk in sorted(ids - anteriores)
        ])


def desbloqueadas_por(mision_id):
    """Después de una aprobación, devuelve solo las dependientes directas ya libres."""
    candidatas = prefetchear_dependencias(
        Mision.objects.filter(estado='disponible', dependencias__prerrequisito_id=mision_id)
    )
    return [
        {'id': q.id, 'descripcion': q.descripcion.splitlines()[0][:180] if q.descripcion.splitlines() else f'Quest #{q.id}'}
        for q in candidatas if not estado_dependencias(q)['bloqueada']
    ]
