"""Vinculación explícita por lotes. Jamás asigna por alias de sesión."""
import json
import sys

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from nucleo.mascotas import bloquear, sub_valido
from nucleo.models import MascotaGremio


def campos_unicos(pares):
    fila = dict(pares)
    if len(fila) != len(pares):
        raise ValueError('Campos repetidos.')
    return fila


class Command(BaseCommand):
    help = 'Valida por entrada estándar una lista JSON revisada de mascota_id, propietario y sub.'

    def add_arguments(self, parser):
        parser.add_argument('--aplicar', action='store_true', help='Confirma el lote previamente verificado.')

    def handle(self, *args, aplicar=False, **options):
        try:
            lote = json.load(sys.stdin, object_pairs_hook=campos_unicos)
        except ValueError:
            raise CommandError('Entrada JSON inválida.') from None
        if not isinstance(lote, list) or not lote:
            raise CommandError('Se requiere una lista no vacía.')
        with transaction.atomic():
            if aplicar:
                bloquear()
            ids, sujetos = set(), set()
            nuevos = 0
            for numero, fila in enumerate(lote, 1):
                if not isinstance(fila, dict) or set(fila) != {'mascota_id', 'propietario', 'sub'}:
                    raise CommandError(f'Fila {numero} con campos inválidos.')
                pk, alias, sub = fila['mascota_id'], fila['propietario'], fila['sub']
                if (type(pk) is not int or not 0 < pk < 2**63 or not isinstance(alias, str)
                        or not sub_valido(sub) or pk in ids or sub in sujetos):
                    raise CommandError(f'Fila {numero} inválida o repetida.')
                ids.add(pk)
                sujetos.add(sub)
                mascota = MascotaGremio.objects.filter(pk=pk, propietario=alias).first()
                if (not mascota or mascota.google_sub not in (None, sub)
                        or MascotaGremio.objects.filter(google_sub=sub).exclude(pk=pk).exists()):
                    raise CommandError(f'Fila {numero} en conflicto. No se aplicó el lote.')
                if mascota.google_sub is None:
                    nuevos += 1
                    if aplicar:
                        mascota.google_sub = sub
                        mascota.save(update_fields=['google_sub'])
        modo = 'Aplicado' if aplicar else 'Simulación'
        self.stdout.write(f'{modo}. Filas verificadas {len(lote)}. Vínculos nuevos {nuevos}.')
