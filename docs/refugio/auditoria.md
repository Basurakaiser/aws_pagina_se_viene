# Refugio · Auditoría del servidor y laboratorio de regresión

## Veredicto del ciclo con esquema 0018

La ejecución completa de desarrollo pasó **50 de 50 pruebas**, sin errores, omisiones ni fallos esperados, en 5,314 segundos de pruebas. Django informó cero incidencias en `check` y ninguna diferencia en `makemigrations --check --dry-run`. Las siete carreras pasaron además en cinco ejecuciones independientes con archivos SQLite nuevos, 35 de 35 casos. Es una muestra de concurrencia, sin garantía de explorar todos los órdenes posibles.

La [línea base](pruebas.md) de `0632a8a` tenía 27 pruebas. Se conservaron esos casos y se ajustó el contrato del huevo para exigir identidad sintética verificada y atlas nulo. Las 23 pruebas adicionales se distribuyen así.

| Fuente | Casos | Evidencia |
|---|---:|---|
| [Migración](../../nucleo/test_migracion_refugio.py) | 1 | Comparación íntegra de filas antes y después de 0018 |
| [Identidad](../../nucleo/test_identidad_refugio.py) | 5 | Titularidad, cambio de correo, revocación, buzón, historial privado, versiones caducadas, validación y aplicación atómica de lotes |
| [IntercambiosTests](../../nucleo/test_laboratorio_refugio.py) | 7 | Consentimiento, permisos, repetición, vencimiento, catálogo y reversión |
| CalendarioRefugioTests | 3 | Horario chileno, simulación de 12 semanas, avisos y clasificaciones |
| CarrerasRefugioTests | 7 | Solicitudes concurrentes HTTP simuladas con vistas y SQLite reales |

### Repetición segura

Desde la raíz con las dependencias instaladas en el entorno virtual. Usar [el ejecutor aislado](../../scripts/refugio_qa.py) para las pruebas nuevas. La reproducción en memoria descrita en fase 0 omitiría las siete carreras porque SQLite con caché compartida en memoria usa mecanismos de bloqueo distintos.

```bash
/workspace/quests-env/bin/python -I scripts/refugio_qa.py
```

Para repetir solo las carreras en cinco bases independientes en Bash, interrumpiendo ante el primer error, ejecutar lo siguiente.

```bash
set -eu
for i in 1 2 3 4 5; do
  /workspace/quests-env/bin/python -I scripts/refugio_qa.py nucleo.test_laboratorio_refugio.CarrerasRefugioTests
done
```

El proceso hijo recibe un entorno mínimo, directorio personal temporal y configuración explícita. Se deshabilita y sustituye la carga de dotenv, se crea una clave efímera y se dejan vacías las variables de Google. Las pruebas aportan sesiones sintéticas con correos de `example.invalid`. Los chequeos usan memoria y el ejecutor de Django crea y destruye el archivo de prueba en un directorio temporal único. El script admite etiquetas de `nucleo` y no permite seleccionar otros comandos ni ajustes. No se examinó ninguna fila del entorno real.

## Qué se verificó

**Migración y titularidad.** MigrationExecutor crea el estado histórico 0017 antes de cargar nueve adopciones, incluida una de un alias retirado. Los casos cubren 0, 2, 3, 7, 13, 14, 29, 30 y 37 cuidados, con huecos, nombres Unicode y fechas que cruzan el 29 de febrero. Se comparan IDs, vínculos, fechas, propietario, especie, nombre, 135 cuidados, 17 premios, nueve avisos leídos o pendientes y la fila de coordinación. Los nueve sujetos de Google quedan nulos y no se inventa ningún intercambio. Vincular requiere revisión explícita. El conjunto de pruebas de identidad confirma que un lote inconsistente no se aplica parcialmente y que repetir uno válido no reasigna la mascota.

**Intercambio.** Solo el destinatario puede aceptar. La propuesta se vincula a la versión de ambos huevos para que una pestaña desactualizada no consienta un cambio de especie distinto. Dos solicitudes cruzadas no equivalen a consentimiento. La aceptación cambia únicamente las especies de las dos mascotas en el historial de adopción y cuidados. El ID, identificador de memoria privada, sujeto, alias, nombre, fecha e historial de cada propietario permanecen en su sitio. Se conserva el orden de los avisos previos ante fallo. El huevo no publica especie, descripción, alimento ni índice de atlas. La tercera atención descubre la especie recibida. La respuesta del registro de Kaiser también oculta esos campos y omite el identificador de memoria privada. El catálogo sin repetición permite que el último huevo sea deducible por descarte.

**Cortes y reintentos.** Se provoca una excepción después de la primera escritura SQL de especie, cuando ya se ha tocado la solicitud. Se comprueba que el compromiso sigue pendiente, no queda un marcador temporal y se puede aceptar de nuevo. Otra excepción al emitir los avisos del día 14 prueba la reversión de cuidado y premio. Reenviar la misma operación después de una confirmación simula una respuesta perdida. Reutilizar el UUID para otro destinatario devuelve 409. Una aceptación repetida no intercambia de vuelta. La eclosión o el intercambio de uno de los participantes invalida las ofertas anteriores afectadas.

**Reloj y puntos.** Se ejercitan los cambios de abril y septiembre de 2026 en Santiago a partir de instantes UTC. La hora repetida no genera un segundo cuidado y saltar a la 01:00 inicia una fecha nueva. La simulación de 84 días incluye siete ausencias, 77 cuidados válidos y 77 repeticiones. Un oráculo basado en las fechas visitadas contrasta cada semana móvil, racha, avance y premio. Se cuentan los avisos cuando el propietario es Kaiser. El día 14 de Lea produce una evolución y un premio, con una copia de cada aviso por destinatario. Al cambiar de diciembre a enero los dos puntos permanecen en el histórico y dejan de figurar en el desglose mensual, sin puntuar como quests.

**Carreras.** TransactionTestCase usa una barrera de hilos y clientes independientes. Cada hilo cierra su conexión al finalizar. Se prueban cuatro adopciones del mismo titular sin fila de control, dos aspirantes a la última especie, cuatro cuidados en el día siete, ofertas cruzadas, dos aceptaciones sobre un mismo huevo en ofertas distintas, doble aceptación de una oferta y aceptación simultánea con la eclosión. En el último caso se comprueba que la especie revelada corresponde al estado final tanto si gana la aceptación como si gana la eclosión.

## Hallazgos y límites

- Durante la revisión se detectó que el registro de Kaiser leía las mascotas y los cuidados en consultas separadas sin transacción. El controlador ahora reúne esas consultas en una transacción bajo SQLite. La carrera directa entre registro y escritura no se midió.
- Una clave de especie heredada ajena al catálogo podía provocar un error de proyección. Se añadió la validación y se verificó el código 409 `catalogo_pendiente` al consultar, cuidar, adoptar, listar o proponer un intercambio con la fila afectada. Se preserva el valor desconocido para revisión y no se expone al cliente.
- La identidad privada depende de que la revisión del vínculo use el sujeto de Google correcto. La verificación de un lote sintético no certifica datos históricos ni autoriza migrar una base real.
- La simulación prueba excepciones transaccionales y reintentos de aplicación. No reproduce pérdida física del dispositivo, disco lleno, interrupción eléctrica o restauración desde una copia externa. Revertir 0018 por sí sola eliminaría vínculos e intercambios nuevos. Cualquier ensayo de restauración deberá usar una copia sintética completa y verificar sus claves antes de considerar una operación real.
- El alcance es Django con SQLite de archivo. No se midieron PostgreSQL, carga sostenida, OAuth real, navegadores ni teléfonos en este laboratorio. La aceptación visual y del motor necesita evidencias separadas.
