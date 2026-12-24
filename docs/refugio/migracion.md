# Refugio · Migración de identidad y contrato de intercambio

## Alcance de la entrega

Implementación local para desarrollo. El inventario y las conclusiones de `datos.md` describen 0017 antes de estos cambios. Esta revisión incorpora `nucleo/migrations/0018_refugio.py`. El ensayo utiliza únicamente cuentas y fechas sintéticas, con SQLite temporal. Ninguna correspondencia real se ha inferido, validado o aplicado.

El esquema 0017 conserva el alias, pero carece de identificador histórico de Google. Una sesión válida de hoy demuestra control de una cuenta de hoy. Por sí sola no acredita quién recibió el huevo. Asociar por el primer inicio de sesión después de una actualización permitiría que un alias reciclado reclamase un compañero ajeno.

| Situación | Conducta del servidor |
|---|---|
| Cuenta con sesión válida, alias y sujeto sin adopciones | Puede adoptar una sola vez. Se guardan el alias y el sujeto de la sesión verificada. |
| Mascota anterior sin vínculo | Conserva propietario y cupo. Las consultas personales y escrituras devuelven HTTP 409 con código `identidad_pendiente`. Queda fuera de los socios de intercambio. |
| Alias correcto con sujeto diferente, o sujeto correcto bajo otro alias | La misma respuesta 409, sin devolver datos de la otra cuenta ni permitir otra adopción. |
| Cambio de correo con el mismo sujeto y el mismo alias activo | Accede después de que la correspondencia de correo y el token sean válidos. |
| Token sin sujeto, expirado o revocado | Se deniega el refugio. Las sesiones de pruebas incluyen sujetos sintéticos. |
| Especie ajena al catálogo en la proyección | HTTP 409 con código `catalogo_pendiente`. Se detienen nuevas asignaciones si el conjunto ocupado contiene una clave desconocida. Se conserva el registro. |

`sesion_verificada` comprueba la firma de la sesión local, sus ocho horas de validez y la autorización vigente por correo y alias. El servicio de login ya recibía el sujeto del token de Google verificado. La API de mascotas nunca acepta un sujeto aportado en el cuerpo como identidad. `google_sub` es un identificador personal interno y único. No incluirlo en respuestas de mascota, capturas, reportes, URLs ni trazas de soporte. La sesión existente puede contenerlo en su token firmado. `memoria_id` es un identificador opaco derivado con la clave del servidor a partir de la mascota y el sujeto, independiente de especie, nombre y progreso. Solo lo recibe el titular en la proyección de su propia mascota. Cambiar la clave del servidor cambia esa referencia local y exige renovar sesiones, sin alterar datos de la base.

Se preservan la composición histórica y el desglose de puntos por alias del gremio. La clasificación y los informes de Kaiser siguen siendo vistas autorizadas del gremio. No usar el número de puntos de un alias como prueba de identidad. El buzón excluye los eventos de mascota ante conflictos de identidad, tanto para leer como para marcar. La protección de este cambio se limita al Refugio. Las quests y la administración general siguen el modelo de autorización existente. Una reasignación de alias, incluso la de Kaiser, requiere revisar esas autorizaciones aparte.

## Ensayo aislado de actualización

Desde la raíz y con las dependencias de Django ya instaladas en el entorno virtual de desarrollo:

```bash
/workspace/quests-env/bin/python -I scripts/refugio_qa.py nucleo.test_migracion_refugio nucleo.test_identidad_refugio
/workspace/quests-env/bin/python -I scripts/refugio_qa.py
```

El ejecutor aísla la configuración, anula dotenv y utiliza una base de prueba temporal en archivo. La primera comprobación del esquema histórico usa MigrationExecutor en esa base desechable. Genera nueve adopciones con distintas etapas, nombres Unicode, un propietario inactivo, cuidados, premios, avisos y contador de control. Compara todas las columnas e IDs previos tras aplicar 0018 y comprueba integridad referencial. Las filas históricas quedan con `google_sub` nulo y sin intercambios. La prueba de identidad usa una entrada estándar en memoria para comprobar simulación, vinculación, repetición y reversión de lotes erróneos.

### Revisión de vínculos

1. Trabajar con registros de laboratorio. Mantener fuera del repositorio cualquier documento de identificación. No introducir credenciales, tokens ni correos en el lote. Acreditar el vínculo de forma independiente con evidencia histórica fiable. Si falta, dejar la reserva intacta y registrar la incidencia sin fabricar un sujeto.
2. El comando de Django `vincular_refugio` lee por entrada estándar una lista JSON. Cada elemento requiere exactamente `mascota_id` entero positivo, `propietario` tal como consta en la adopción y `sub` como cadena. La clave es opaca y conserva mayúsculas y ceros iniciales. El operador es responsable de verificar la evidencia y la procedencia. El comando valida la coherencia de datos y no certifica por sí mismo la identidad humana.
3. Con ajustes de laboratorio que apunten exclusivamente a SQLite temporal, ejecutar primero sin opciones de escritura. El resultado informa únicamente del número de filas y vínculos nuevos. Comprobar el lote y el destino antes de usar `--aplicar` con la misma entrada. El comando normal de Django cargaría la configuración predeterminada si se omiten los ajustes de laboratorio. Para el ensayo reproducible de este proyecto usar los dos comandos de pruebas de arriba, que ejercitan el flujo sin tocar esa configuración.
4. La aplicación toma el bloqueo compartido con las escrituras del refugio y revalida el lote completo. Un ID o sujeto repetido, una discrepancia entre ID y alias, un vínculo distinto ya existente o un sujeto usado por otra mascota abortan toda la transacción. Repetir una correspondencia idéntica deja los vínculos sin cambios. El contador técnico de coordinación puede avanzar.
5. Verificar que el mismo titular conserva nombre, ID, fecha de adopción, cuidados, etapa, racha, premios, avisos y desglose del ranking. Comprobar que un segundo sujeto para el alias no puede ver la proyección individual, cuidar, renombrar, intercambiar ni marcar como leídos los avisos de mascota. No se implementó transferencia de titularidad, borrado ni reasignación masiva.

### Recuperación

Antes de cualquier ensayo con datos persistentes de laboratorio, obtener una copia coherente en reposo con la API de respaldo de SQLite y probar su restauración en otra ruta temporal. Comparar recuentos y filas ordenadas, incluidas fechas, claves y vínculos. Al detectar divergencias, detener escrituras y conservar tanto el respaldo como el estado posterior para conciliación. Retroceder el esquema a 0017 eliminaría vínculos y decisiones de intercambio. Volver al servidor anterior también reabriría el acceso por alias y revelaría el atlas de los huevos. Para investigar, aislar una copia, mantener el acceso del refugio cerrado y recuperar con un lector compatible con 0018. Los ensayos de actualización no equivalen a una restauración de un entorno externo.

## Contrato y garantías

- GET `/api/mascota/` incluye `socios` con alias y versión opaca de otros huevos vinculados y `intercambios` con las solicitudes pendientes propias. Cada solicitud contiene ID, alias de origen, alias de destino y estado. Sin huevo, ambas listas están vacías. El campo privado `historial_intercambios` conserva las diez últimas decisiones del titular ordenadas por resolución descendente, incluso después de eclosionar. Añade `resuelto` en ISO 8601 y omite datos de especie, operación y sujetos. Los POST de adopción y nombre devuelven la proyección completa. El de cuidado mantiene sus indicadores de novedad.
- POST `/api/mascota/intercambio/` recibe para solicitar `{"accion":"solicitar","destino":"kano","version":"<valor de socios[i].version>","operacion":"c57be472-f97c-42dd-ae2c-9588e1e59d69"}`. Copiar la versión opaca de 64 caracteres del socio seleccionado. El UUID del ejemplo es sintético. La versión se deriva de ambas adopciones y el número de intercambios aceptados por cada una. Una nueva solicitud en vuelo durante otro intercambio devuelve 409 con código `huevo_actualizado` si alguno cambió antes de la escritura. Esto también protege frente a dos intercambios sucesivos que devuelvan el mismo huevo. Volver a consultar y pedir una decisión nueva. Generar uno por intención y reutilizarlo únicamente ante reintentos de esa intención. La creación devuelve 201. El mismo origen, operación y destino devuelven 200 con el estado actual incluso si ya se resolvió. Reusar la operación con otro destino o abrir otra oferta pendiente en la misma pareja devuelve 409. Se permiten varias parejas pendientes.
- Resolver con `{"accion":"aceptar","id":1}`, `rechazar` o `cancelar`. Solo el destinatario acepta o rechaza. Solo el emisor cancela. La misma decisión repetida devuelve 200 sin repetir efectos. Decisiones incompatibles devuelven 409. La identidad ajena recibe 403. La acción y los campos se validan estrictamente.
- La transacción serializa con adopción y cuidado mediante la fila 1 de ControlMascotas. En la aceptación vuelve a verificar que ambos estén activos, vinculados y con menos de tres cuidados. Cambia únicamente las dos claves de especie usando un marcador transitorio para respetar la restricción inmediata de unicidad en SQLite. La decisión y los tres cambios se confirman o revierten juntos. El propietario conserva su propio nombre de mascota, fecha, ID, cuidados, memoria y premios. Caducan las demás propuestas sobre ambos huevos. Al tercer cuidado caducan las propuestas del huevo que eclosiona.
- Mientras la etapa sea huevo, `atlas`, `especie`, `descripcion` y `alimento` valen null, incluso en la consulta de Kaiser. Los intercambios no envían atributos de especie. La regla de exclusividad hace posible deducir por descarte la última especie si se conocen las demás por fuera de la respuesta. Mantener el catálogo sin repetición es un requisito independiente.
- Las reglas económicas permanecen en `cuidar`. Una fecha de Chile admite un cuidado. Siete días consecutivos y siete días desde el último premio habilitan un punto al crear el cuidado. Las restricciones por mascota y fecha permanecen vigentes. Los intercambios, interacciones locales y rasgos artísticos no conceden puntos ni modifican los umbrales 3, 14 y 30. El ranking del mes sigue ordenado por quests.
