# Refugio · Contratos de datos y preservación

**Fase 0 · Revisión estática de `0632a8a`.** Las conclusiones describen código y esquema. No se inspeccionaron filas reales, credenciales ni cuentas. Los casos con datos anómalos son hipótesis para ensayar con datos sintéticos. Todas las medidas futuras se limitan a desarrollo aislado.

## De la identidad al compañero

1. `nucleo/auth_google.py`, funciones `login_google` y `obtener_aventurero_autenticado`. Django verifica el ID de Google, emisor y correo verificado. Busca el correo en `GOOGLE_AVENTUREROS`, exige un alias activo y emite una sesión firmada. Cada petición Bearer comprueba antigüedad máxima de ocho horas, correspondencia actual entre correo y alias y pertenencia al gremio. El campo de identidad de la mascota es **el alias**. Cambiar el correo manteniendo el alias conserva la asociación. Reutilizar un alias puede transferir la mascota, la puntuación y el buzón a otra persona.
2. `nucleo/miembros.py` deriva nueve activos de `ROLES_POR_USUARIO`. `Mision.MIEMBROS_CHOICES` en `nucleo/models.py:230` conserva además hisoka, skere y todos. La autorización especial del refugio exige literalmente `kaiser`, incluso si otro usuario tiene el rol programador. Los nombres de presentación y el alias visual vichosky de `Podio.jsx` no son claves de persistencia.
3. `frontend/src/api/client.js` lee el token de sessionStorage y lo elimina ante 401. DRF puede responder 403 ante ausencia de autenticación y el registro también devuelve 403 ante falta de permisos. Probar cada ruta con identidad sintética, sesión caducada, miembro revocado y usuario activo sin privilegios. Al recibir 403 ambiguo revalidar el perfil antes de cerrar sesión. Descartar respuestas de la sesión anterior y limpiar sonidos, escena, cachés y colas al cambiar de usuario.
4. `nucleo/migrations/0017_mascotas_gremio.py` depende de `0016_notificaciones_gremio`. Crea las cuatro tablas siguientes e inicializa la fila de coordinación con clave 1. `nucleo/models.py:738–786` contiene también el buzón compartido con las quests.

| Entidad | Hecho almacenado | Límite que debe respetar el diseño |
|---|---|---|
| MascotaGremio | ID, propietario único de 30 caracteres como máximo, especie única de hasta 32, nombre opcional de hasta 32, fecha y hora de adopción | Ni propietario ni especie son claves foráneas. La unicidad por separado impide segundas mascotas y especies repetidas en todo el gremio. |
| CuidadoMascota | Mascota y fecha civil únicas como pareja | Cada fila suma un día de crecimiento. PROTECT impide eliminar el padre mientras exista la fila. |
| PremioMascota | Mascota y fecha civil únicas como pareja | Cada fila vale un punto. PROTECT protege al padre. Ninguna restricción demuestra que hubo siete cuidados previos. |
| ControlMascotas | Contador global de escrituras | Coordina transacciones. Aumenta incluso durante reintentos válidos sin progreso y no identifica el estado de una criatura. |
| NotificacionGremio | Destinatario, actor, tipo, título, mensaje, fechas de creación y lectura, misión opcional | Los avisos de mascota carecen de referencia directa a la mascota. Preservar texto, destinatario y lectura, sin inferir vínculos por nombre. |

**Un huevo ya es una adopción definitiva.** La eclosión deriva del historial y conserva el mismo ID. Antes del primer cuidado o premio, PROTECT por sí solo no garantiza permanencia. Tampoco protege contra borrar filas hijas. Excluir acciones de reinicio, reciclaje o venta y evitar eliminaciones administrativas automáticas.

## Contrato de integración existente

Origen en `mi_api/urls.py:24–28`, `nucleo/mascotas.py` y `frontend/src/api/client.js:324–330`. Las cinco rutas verifican identidad. Mantener las respuestas durante la transición.

| Solicitud | Resultado y casos límite |
|---|---|
| GET /api/mascota/ | Devuelve mascota o null y adopciones_disponibles. La disponibilidad es informativa y puede cambiar entre la consulta y la decisión. |
| POST /api/mascota/adoptar/ con {} | Escoge con secrets.choice entre especies libres. 201 en alta, 200 al repetir con la misma identidad incluso con cupo agotado, 409 sin cupo para un nuevo propietario. Un cuerpo con datos da 400. |
| POST /api/mascota/cuidar/ con {} | 409 sin adopción. 400 si se mandan datos. 200 con mascota, cuidado_nuevo y premio_nuevo. Repetición el mismo día devuelve ambos indicadores falsos. |
| POST /api/mascota/nombre/ | Nombre obligatorio tras recortar espacios, entre 1 y 32 caracteres. 400 si es inválido, 409 si falta la mascota. Puede nombrarse un huevo. Devuelve mascota, sin cambiar fecha ni progreso. |
| GET /api/kaiser/mascotas/ | 403 para otro miembro. Devuelve todas las mascotas con propietario, especies_disponibles e integrantes activos ordenados. Es una consulta sin facultad de reasignación. |

La proyección `datos_mascota` incluye nombre, especie de presentación, descripción, alimento, atlas, etapa, días, cuidado de hoy, racha, avance semanal, total de premios, premio de hoy, fecha de adopción, fecha local y siete entradas cronológicas de calendario. No expone ID de mascota, código de especie estable, historial completo ni versión individual. En fase inicial conservarla y consumirla mediante un adaptador. Evitar deducir la historia completa de los siete días visibles.

### Identidad artística y misterio

`ESPECIES` asigna posiciones fijas del atlas en este orden.

| Posición | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|---|
| Clave | stinger | funjiggo | belcebu | ojo_horus | lagarto | cambiaformas | shuan | planta | renacuajo |

Durante el huevo se ocultan especie, descripción y alimento, pero se envía la posición. `Arte` en `RefugioMascotas.jsx` selecciona la misma celda de cuadrícula 3×3 para cada etapa. Es posible inferir la especie. Conservar el atlas en el contrato antiguo y declarar el misterio como recurso narrativo mientras ese contrato exista. Para ocultación efectiva, decidir expresamente si se retira esa pista visual. Una versión posterior podría dar al huevo una apariencia independiente de la especie y revelar el código estable al eclosionar. Contemplar también el registro, la precarga de recursos, etiquetas accesibles y cachés. Mientras la API antigua revele el índice no se puede prometer secreto. Con sorteo sin repetición tampoco se evita la deducción por descarte del último huevo.

Congelar la tabla de equivalencias al pasar a PNG o esqueletos. No renombrar claves en la base por cambios de traducción. Un recurso ausente debe degradarse a una silueta, conservar las acciones de cuidado y reportar un diagnóstico local. Una especie desconocida en datos requiere revisión, pues el acceso directo a `ESPECIES[mascota.especie]` puede interrumpir incluso la lista completa de Kaiser.

## Calendario y economía

`mi_api/settings.py` usa UTC y fechas conscientes de zona. `dia_chile` toma la fecha en America/Santiago. El servidor calcula el día una vez obtenido el bloqueo de escritura. No usar intervalos de 24 horas ni el reloj del dispositivo para decidir un cuidado.

- `etapa` usa el número de fechas distintas. Huevo de 0 a 2, cría de 3 a 13, juvenil de 14 a 29 y adulto desde 30. La fecha de adopción y el tiempo de pantalla no aceleran la evolución.
- `dias_consecutivos` cuenta desde hoy si hubo cuidado y desde ayer en caso contrario. La racha permanece disponible durante el día pendiente. La primera ausencia completa rompe la continuidad sin descontar crecimiento.
- `cuidar` crea un premio únicamente con cuidado nuevo, racha de al menos siete y ningún premio anterior o al menos siete días desde el último. `avance_semana` vale 7 el día premiado. Después toma el mínimo de siete, racha y días transcurridos desde el premio, descontando hoy si todavía está pendiente. Sin premio previo el tercer límite es siete. La ventana `semana` siempre incluye hoy y los seis días anteriores.
- `aviso` envía un evento por tipo y destinatario al conjunto de propietario y Kaiser. Kaiser como propietario recibe una sola copia. La adopción crea un aviso genérico. El día 14 continuo produce premio y evolución en la misma transacción. `nucleo/notificaciones.py` devuelve hasta 50 mensajes priorizando pendientes de lectura. Evitar que interacciones de juego saturen ese buzón.
- `puntos_mascotas` agrupa premios de propietarios activos. `nucleo/views.py:533–748` suma mascotas y quests en estadísticas y ranking general. En el mensual separa mascotas, filtra sus fechas en el intervalo local desde el primer día inclusive hasta el siguiente mes exclusivo y **solo las quests determinan puestos**. En diciembre de 2026 hay una descripción de premio mensual, sin adjudicación automática. Un nuevo gesto o logro cosmético nunca debería alterar esa competición.
- El general desempata por misiones completadas y conserva el orden de las opciones al persistir el empate. `Podio.jsx:165–180` recalcula posiciones por puntos y lista fija. Puede diferir del servidor. `TabernaMovil.jsx` usa el orden recibido. El mensual comparte posición por igualdad de puntos. Crear un escenario que muestre estas diferencias antes de cambiar cualquier desempate.

### Oráculo mínimo para pruebas futuras

| Historia sintética | Resultado esperado |
|---|---|
| Cuidado diario del 1 al 14 de enero | Eclosión el 3, premios el 7 y 14, juvenil el 14. Repetir el último POST no genera avisos adicionales. |
| Consultar el 8 antes del cuidado, tras siete días continuos | Racha 7, avance 0, premio_hoy falso. El primer cuidado del 8 deja racha 8 y avance 1. |
| Cuidar del 1 al 7, omitir el 8, volver del 9 al 15 | El 9 tras cuidar se tienen 8 días acumulados, racha 1 y etapa cría. Segundo premio el 15. |
| Cuidar del 26 de diciembre al 1 de enero | El premio pertenece a enero y suma al general. No altera el orden mensual. |
| Cuidar a ambos lados de la medianoche local y en transiciones horarias | Una fila por fecha chilena observada. Dos horas repetidas de una misma fecha generan un solo cuidado. |
| Dos usuarios empatados a 8 puntos generales, uno con 2 quests y otro con 1 | El servidor coloca primero a quien completó 2. Comparar con la presentación de escritorio y móvil. |

## Riesgos y decisiones de control

| Prioridad | Riesgo y evidencia | Prevención y comprobación obligatoria |
|---|---|---|
| Crítica | Reasignar o retirar un alias cambia acceso y visibilidad de premios. El registro cuenta todas las adopciones pero recorre integrantes activos. | Prohibir reasignación implícita. Simular una baja, un alias histórico y dos correos para un alias. Conservar los vínculos y advertir cualquier diferencia entre activos y propietarios. |
| Crítica | Nueve activos y nueve especies dejan margen cero. El cupo se calcula restando todas las mascotas, incluso inactivas. | Simular nueve ocupadas con un propietario inactivo y un activo sin huevo. Exigir 409 sin pérdida. Decidir ampliación de catálogo antes de incorporar más miembros. |
| Crítica | Duplicación o pérdida de recompensas por reintentos y doble pestaña. | Conservar atomicidad, bloqueo y restricciones. Ensayar concurrentemente con conexiones independientes a SQLite temporal en archivo. Verificar valores finales y cantidad de avisos, además de respuestas. |
| Crítica | Restaurar una copia antigua tras nuevas escrituras puede perder cuidados válidos. | Ensayar reversión de aplicación con esquema ampliado intacto. No restaurar indiscriminadamente ni revertir 0017, cuya inversión elimina tablas. |
| Alta | Una respuesta perdida al cambiar de día podría provocar un segundo cuidado legítimo en otra fecha sin intención. | Tras reconectar consultar GET y comparar fecha_hoy con la fecha observada al actuar. Si cambió, pedir una acción nueva. No reproducir automáticamente una cola sin conexión. |
| Alta | Dos renombrados se sobrescriben aunque las transacciones se serialicen. | Capturar conflicto con dos clientes. Para una futura edición persistente usar revisión por mascota y rechazo de escrituras obsoletas. No reutilizar el contador global. |
| Alta | Fallo entre insertar cuidado, premio y aviso. | Inyectar en pruebas una excepción en la creación de avisos del día 14. Comprobar que ningún cambio parcial queda escrito. Reintentar y verificar ambos eventos por destinatario. |
| Media | Cada proyección lee todas las fechas y consulta premios por separado. En registro hay una consulta de mascotas, tres por mascota y un conteo de cupo en el flujo actual. | Medir consultas y latencia con 0, 1 y 9 mascotas y varios años sintéticos. Evitar llamadas por fotograma. Optimizar solo tras medir y comparar resultados completos. |

El bloqueo en `bloquear` actualiza mediante F la fila 1 antes de leer, incluso para nombrar. SQLite serializa escritores. La presencia de una transacción no descarta esperas ni errores de bloqueo. Registrar y reproducir esos fallos en pruebas. Mantener movimientos, físicas y reacciones fuera de esta ruta. Un GET combina varias consultas y puede observar una escritura intermedia entre lecturas. Solicitar una proyección nueva ante inconsistencias y descartar respuestas tardías anteriores a la última mutación.

## Evolución del esquema y ensayo de recuperación

**Primera entrega propuesta sin migración.** El motor recibe hechos del servidor y mantiene estados transitorios de sesión. Ningún evento artístico puede crear cuidados, emitir premios ni cambiar propietario. Las respuestas confirmadas desencadenan celebraciones. Si se pierde una respuesta, reconstruir el estado con GET sin inventar indicadores de novedad.

**Solo si se valida la necesidad de continuidad entre dispositivos**, diseñar una extensión opcional uno a uno por ID de mascota, con esquema versionado, revisión propia, instante UTC y rasgos acotados. Una fila ausente equivale a valores iniciales. Calcular las necesidades al abrir con tiempo transcurrido limitado y sin castigos por ausencia. Registrar únicamente elecciones significativas. No duplicar etapa, puntos ni racha. Un comando nuevo con efectos persistentes requerirá clave de operación por identidad, validación del servidor y transacción que incluya el resultado reutilizable.

Procedimiento futuro de aceptación en laboratorio:

1. Crear en una ruta temporal exclusiva una base vacía y otra sintética migrada a 0017. Verificar la ruta efectiva de conexión antes de cualquier escritura. Poblar estados de 0, 2, 3, 6, 7, 13, 14, 29 y 30 cuidados con nueve especies distintas. Separar escenarios históricos y datos inválidos en bases independientes.
2. Congelar el reloj, guardar un respaldo coherente mediante la API de copia de SQLite y verificar que se puede abrir y restaurar en otra ruta temporal. Registrar filas ordenadas por ID, relaciones, fechas, lectura del buzón y resultados de las cinco rutas, estadísticas y dos rankings.
3. Ensayar migración desde vacío y ampliación desde 0017. Comparar campo por campo las tablas previas y sus proyecciones bajo el mismo reloj. Repetir inicialización sin duplicar filas. Verificar integridad referencial y unicidad. Cualquier diferencia no pactada bloquea el paso de fase.
4. Simular escritura con ambos clientes, interrumpir la ampliación en un punto controlado y volver al lector anterior sin eliminar tablas. Comparar contra el estado esperado **incluidas las escrituras aceptadas durante el ensayo**. Probar aparte restauración de la copia previa con su propio corte temporal.
5. Clasificar inconsistencias antes de continuar. Un premio sin historial completo, una fecha futura o un alias inactivo deben conservarse para revisión. Nunca recalcular ni borrar el histórico para lograr que una comprobación pase.

La cobertura actual específica en `nucleo/test_mascotas.py` comprende cuatro métodos con identidades sintéticas y días simulados. Ya cubre sorteo, repetición, evolución, continuidad, aislamiento básico y separación de puntos. Los ensayos anteriores son requisitos futuros y no se presentan como pruebas ejecutadas.
