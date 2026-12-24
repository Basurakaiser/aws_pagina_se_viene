# Mediciones adicionales sobre el código actual

Ensayos de fase 0 en 0632a8a. Métodos y resultados de ejecuciones puntuales. No se añadieron pruebas permanentes. Repetir junto con la [línea base](pruebas.md) si cambia el código.

## Aislamiento utilizado

Desde la raíz se ejecutó el Python del entorno virtual con `-B` y entorno vacío salvo PATH. Durante la importación de `mi_api.settings` se sustituyó `dotenv.load_dotenv` por una función sin efecto. Antes de `django.setup()` se fijaron `ALLOWED_HOSTS=['testserver']`, una asignación sintética de `example.invalid` y `DATABASES['default']['NAME']` en memoria o en un directorio temporal recién creado bajo /tmp. Se comprobó el destino de la conexión antes de aplicar migraciones a la base desechable. Se usó Django Client dentro del proceso con identidad de prueba como en `MascotasTests.auth`. Ninguna consulta al archivo del proyecto, a Google ni a servicios externos. Cerrar conexiones y eliminar sólo el directorio de prueba al terminar.

## Lectura y repetición

Crear por ORM una mascota por alias, primero Kaiser con Stinger, luego los otros ocho miembros en orden alfabético con las especies restantes en orden de ESPECIES. Sin cuidados ni premios. Medir cada GET con `CaptureQueriesContext(connection)` envolviendo la petición completa, autenticada como Kaiser.

| Mascotas | GET /api/mascota/ | GET /api/kaiser/mascotas/ |
|---|---|---|
| 1 | 200 · 5 consultas | 200 · 5 consultas |
| 9 | 200 · 5 consultas | 200 · 29 consultas |

El registro realiza dos consultas comunes y tres por mascota en `datos_mascota` para fechas, premio más reciente y número de premios. También transfiere todos los días de cuidado al proceso Python. La medida demuestra crecimiento de consultas, no un problema de latencia probado. Evitar actualizar este endpoint con cada cuadro. Si crece el historial, comparar agrupaciones de premios y precarga de fechas con 9 × 365 y 9 × 3650 cuidados. Exigir igualdad de DTO, calendario y rachas antes de adoptar una optimización. Recortar a siete fechas destruiría las rachas largas.

* GET propio sin sesión devolvió **403**. El cliente compartido borra el token al recibir 401. Distinguir la sesión caducada de una prohibición legítima del registro mediante el perfil autenticado.
* Dos POST vacíos de cuidado para Kaiser en el mismo día chileno produjeron `cuidado_nuevo=true` y después `false`. La revisión de ControlMascotas pasó por 1 y 2. Ambos JSON devolvieron especie nula y atlas 0, identificable como Stinger. El contador de bloqueo no sirve para detectar un nuevo evento.
* Para cada máscara de 0 a 32767 se generó un conjunto de fechas donde el bit j indica cuidado hace j días. Se comparó `dias_consecutivos` con un contador independiente que parte del índice 0 si se cuidó hoy o 1 en otro caso y avanza hasta la primera ausencia. **32 768 coincidencias**. El alcance es la racha de 15 días posibles. No cubre por sí solo premios, cambio horario ni la transición de día en la interfaz.

## Colisiones reales de solicitudes en SQLite temporal

Una BD temporal de archivo permite que varias conexiones vean los mismos registros. Con ocho hilos, un cliente por hilo, una barrera de ocho participantes antes del POST, usuario Lea y cierre de conexiones en cada hilo, se realizó una ráfaga por operación. Se usó la configuración SQLite ordinaria del proyecto.

1. En base recién migrada, enviar ocho adopciones simultáneas con objeto vacío. **Un 201 y siete 200**. Recuperar la mascota con `objects.get()` sin filtros confirmó una única fila.
2. Preparar 13 cuidados del 1 al 13 de diciembre de 2026 y un premio el día 7 por ORM. Fijar `nucleo.mascotas.dia_chile` al día 14. Enviar ocho cuidados simultáneos. **Ocho 200**, uno con ambos indicadores verdaderos y siete con ambos falsos.
3. Recontar. **14 cuidados y dos premios**. Dos avisos de adopción, dos de evolución y dos de premio, en total seis. El alta sintética de los 13 días anteriores no generaba avisos. La prueba contó tipos, sin verificar individualmente sus destinatarios.

El día 14 combina evolución y premio. La interfaz actual elige el mensaje de premio y ejecuta la misma reacción feliz. El nuevo visor debe presentar ambos hechos sin depender del orden de llegada al buzón. Una ejecución sin duplicados no demuestra ausencia de bloqueos bajo otras cargas. Pendientes la última plaza disputada por dos identidades, escrituras con cortes de conexión, repetición bajo contención sostenida y respuesta perdida al cruzar medianoche.
