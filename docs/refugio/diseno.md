# Dirección de juego · La primera visita que merece repetirse

## Intención y límites

El jugador debe poder decir «reconocí a mi compañero por cómo se acercó». La otra prueba es práctica. Si tiene diez segundos, debe poder cuidar y salir sabiendo qué quedó guardado. Si decide quedarse dos minutos después del cuidado, la criatura debe darle motivos para observarla sin exigir otro pago ni otra tarea.

Hoy `RefugioMascotas.jsx` hace saltar el retrato y muestra un corazón tanto al adoptar como al cuidar y acariciar. El retrato respira en un ciclo de cuatro segundos. Una caricia al huevo no añade un día, aunque su señal de éxito es parecida a la de incubar. El calendario, nombre y detalle de premios ya son útiles. Conservar esas funciones y cambiar la gramática de las respuestas.

| Acción | Respuesta inmediata local | Confirmación persistente | Si se interrumpe |
|---|---|---|---|
| Recibir un huevo | El nido queda iluminado y se indica que la adopción es permanente y aleatoria. Las muestras de huevo son decorativas | Al confirmar por servidor se deposita un único huevo. En una adopción repetida se presenta el existente | Consultar estado. Si se agotó el cupo ofrecer actualizar y explicar que Kaiser puede revisar el registro |
| Acariciar o usar el botón equivalente | Ondulación corta sobre la zona tocada, seguida de una respuesta según postura. El huevo devuelve un pulso | Ninguna. Mensaje de afecto sin sello ni suma de días | Soltar el puntero y volver a reposo. No solicitar red |
| Incubar o alimentar | Se acerca la luz o el alimento. Botón pendiente, navegación disponible | Sello de hoy, calendario y fase desde el JSON. Si ya se cuidó, mostrar la fecha confirmada y omitir segunda celebración | Ante respuesta perdida, mostrar «Comprobando el cuidado» y releer. Si falla, mantener el último estado marcado como pendiente de verificar |
| Nombrar | Mantener borrador y contador de longitud. Permitir nombre antes de la eclosión | Mostrar el texto guardado con el recorte del servidor, sin reiniciar el animal | Preservar borrador sólo dentro de la misma sesión. Si hay otro nombre remoto, permitir comparar antes de sobrescribir |
| Invitar a jugar | Aparece un estímulo del hábitat. La criatura puede observar, investigar o descansar | Ninguna. No consumir inventario, puntos ni cuidados | Retirar el estímulo. Una criatura que descansa continúa siendo cuidable |

### Secuencia de eclosión

Duraciones de ensayo desde la confirmación del tercer día. El sello y el texto de progreso se actualizan al recibir la respuesta. La secuencia admite saltar, cerrar y movimiento reducido.

1. **0–250 ms.** La luz del nido se recoge hacia la base. El huevo se asienta sobre el mismo punto de apoyo que ocupará la cría. Ninguna partícula tapa el botón.
2. **250–700 ms.** Un pulso de luz recorre el borde. Con una imagen opaca usar una transición entre viñetas completas. Reservar grietas y fragmentos para capas dibujadas expresamente.
3. **700–1350 ms.** Revelar la silueta y después la cría en su primera pose estable. Mostrar el nombre elegido encima y la especie debajo, también si se nombró el huevo. Con textura ausente mostrar la ficha y permitir reintentar el arte.
4. **1350–2200 ms.** Primera iniciativa de especie. Funjiggo descubre una espora al borde del nido. Planta se orienta hacia un claro. El control vuelve a la conducta ordinaria. Nunca repetir la eclosión por recarga, cambio de tamaño o redistribución de componentes.

En movimiento reducido, un cambio de ilustración y el texto «El huevo se abrió. Conociste a Funjiggo» transmiten lo esencial. La narración accesible se emite una sola vez. Al pasar de 13 a 14 días continuos, combinar «Ya es juvenil. Ganaste 1 punto de compañero» y conservar por separado el nuevo progreso hacia adulto. Si sólo se conoce el estado tras reconectar, presentar «Juvenil · 14 cuidados · 2 puntos en total» con los valores recibidos. No inferir un premio nuevo del recuento local.

## Una escena con lectura clara

- **Composición.** Mantener madera, marco de latón y pergamino de `RefugioMascotas.css`. Interior con tres planos de valor tonal. Fondo mate con una fuente de luz, plano medio de acción con horizonte de contacto y primer plano de objetos pequeños fuera de la silueta. La sombra debe responder a la altura. Evitar desplazar una ilustración sobre un fondo con sombra ya pintada.
- **PC.** Conservar la distribución actual de visor y columna de datos. Arriba mostrar nombre, etapa, cuidado y acción. Situar la semana y el próximo hito en la columna lateral. Mantener foco al actualizar y una salida visible. Las miniaturas de Kaiser no ejecutan simulaciones.
- **Móvil.** Primero vuelta, nombre y cuidado pendiente. Después el visor, las dos acciones principales y un resumen de crecimiento. Formulario, semana y reglas debajo. Ajustar la altura según espacio disponible en horizontal. Al abrir el teclado permitir desplazar el formulario dentro del contenedor fijo. Mantener un borde libre para iniciar scroll y no depender de hover.
- **Sonido y tacto opcionales.** Ensayar un roce de hojas, un tintineo de sello y una nota de descubrimiento. Silencio inicial, activación intencional y cese al salir. Cada sonido tiene equivalente visual y textual. No conectar estos efectos a las notificaciones del gremio.
- **Ritmo.** Dejar pausas visibles. Una sola novedad de entorno a la vez. Ante caricias repetidas variar orientación y pausa en lugar de acelerar o apilar corazones. Evitar destellos, sobresaltos fuertes y síntomas de sufrimiento por ausencia.

## Laboratorio creativo

Primera comparación con la misma luz desplazándose de izquierda a derecha. Planta permanece anclada y se inclina. Funjiggo decide seguirla tras una pausa y frena cerca de ella. Añadir luego Renacuajo para probar inercia en agua. La [tabla de especies](motor.md) completa los otros seis perfiles. Separar el juicio sobre arte del juicio sobre movimiento mediante dos pasadas, primero con siluetas equivalentes y después con ilustración. Los ensayos son propuestas y sus umbrales son provisionales.

| Prioridad | Experimento | Comparación y criterio para conservarlo |
|---|---|---|
| 1 | Reciprocidad. Tras un toque suave, el animal vuelve por iniciativa propia al punto de contacto tras unos segundos | Frente a un salto uniforme, 4 de 5 observadores deben explicar qué causó el regreso sin pista verbal. Si parece un bucle, variar la anticipación y revisar la mirada |
| 1 | Huella de carácter. El mismo objeto atrae a un explorador y hace que un animal cauto observe desde cobertura | Alternar orden y ocultar nombres. Al menos 8 de 10 identifican los dos temperamentos en clips de 15 s. Igualar el tamaño del efecto visual entre versiones |
| 2 | Microhábitat reactivo. El paso de un animal mueve hierba y el nadador deja ondas que alcanzan la orilla | Comparar con fondo estático a igual semilla. Aceptar sólo si mejora la lectura del contacto en al menos 4 de 5 revisiones sin romper fluidez ni tapar la silueta |
| 2 | Cuaderno de campo con láminas de etapas ya alcanzadas y pistas de alimentación | Derivar láminas de la etapa actual sin inventar fechas de hitos ni descubrir especies ajenas. Cuatro de cinco jugadores encuentran cómo cuidar y qué cambió en menos de 10 s |
| 3 | Eco del gremio. Un motivo ambiental celebra un logro de proyecto ya visible para el miembro | Sólo con datos ya autorizados y disponibles. Desactivarlo debe dejar idénticos permisos, tráfico de escritura, posiciones y premios. Descartar si distrae del cuidado |
| Investigación | Memoria de preferencias entre sesiones | Ensayar primero en sesiones sintéticas. Si los jugadores perciben continuidad por el perfil sin almacenar nada, conservar esa opción. Para persistir preferencias aplicar la revisión de datos previa |

Para cada prueba registrar consigna, variante, semilla, dispositivo, respuesta literal anonimizada y motivo de error. Preguntar primero «¿Qué hizo y por qué?» y después «¿Quedó cuidado hoy?». Las muestras pequeñas guían iteraciones, sin pretensión estadística. Una confusión entre acariciar y registrar el día obliga a revisar las señales aunque la variante sea la más atractiva.
