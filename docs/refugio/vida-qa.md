# Refugio 0.2 · Juego después del cuidado

En Chromium 156.0.8078.79 se completaron **ocho rondas de Luciérnaga y 24 entregas de polen** con una cría Funjiggo. En cada contexto se confirmó un solo POST al cuidar y ninguno durante la caricia, el juego, los reinicios ni la salida. No se registraron excepciones JavaScript sin capturar.

| Escenario | Rondas | Entregas | Captura de la segunda flor |
|---|---:|---:|---|
| Escritorio 1366 × 900, ratón y teclado | 4/4 | 12 | [PC](vida/pc.png) |
| Móvil emulado 390 × 844, táctil y teclado | 4/4 | 12 | [Móvil](vida/movil.png) |

## Repetición

Desde la raíz del repositorio ejecutar `python -B scripts/refugio_vida.py` con Playwright de Python, Chromium en `/usr/bin/chromium`, Node y las dependencias del frontend instaladas. El [script](../../scripts/refugio_vida.py) usa el servidor temporal de [refugio_visual.py](../../scripts/refugio_visual.py), bloquea las solicitudes externas, intercepta la API y regenera las capturas. No necesita cuentas, credenciales ni base de datos.

1. La simulación empieza con seis cuidados consecutivos. Alimentar devuelve el séptimo cuidado y un punto de premio. La interfaz muestra el premio y desactiva el botón de cuidado.
2. Acariciar y Jugar siguen disponibles. Tras volver y montar de nuevo el refugio en el mismo navegador aparecen una caricia y al menos un juego. El cuidado sigue registrado.
3. Luciérnaga inicia cada ronda en 0/3. El ratón arrastra la luz en PC y el dedo toca destinos en móvil. Se usa Enter en el botón de guía para la segunda flor y para todas las flores de la tercera ronda. El botón Llevar a mi compañero completa las entregas. Se verifica el mensaje de victoria tres veces, con dos reinicios y posiciones invertidas en la segunda ronda.
4. Salir del juego devuelve los controles normales. El premio permanece en un punto. En los tres desmontajes de cada contexto desaparece el lienzo y el contador de solicitudes de animación pendientes llega a cero y sigue en cero 200 ms después.

La prueba valida la interfaz ante una respuesta simulada de premio. La economía de Django se verifica por separado en la [auditoría](auditoria.md). No certifica otros navegadores, dispositivos físicos, todas las especies ni ausencia de fugas de memoria a largo plazo.

## Punto de continuidad de 0.2

Se parte de la etiqueta refugio-v0.1 en 945416c. El cuarto paseo se completa con movimiento reducido tras volver a abrir el [cuaderno](vida/memoria-movil.png). Los recuerdos son locales al navegador. El servidor conserva sus reglas y datos. Véase también la [dirección visual](arte02.md).

## Segunda verificación

Pasaron 28 pruebas de frontend mediante `cd frontend && node --test tests/*.mjs` y 51 de Django con `/workspace/quests-env/bin/python -I scripts/refugio_qa.py` desde la raíz. La integración con `python -I scripts/refugio_integracion.py` verificó consentimiento bilateral, intercambio, tres cuidados, eclosión, atlas, buzón y economía sobre SQLite temporal. ESLint del refugio está limpio. El análisis global conserva los 3468 errores y 2 avisos de la candidata, sin cambios en archivo, línea, columna, regla, severidad o mensaje.

| Intervalos entre dibujos en Chromium | PC | Móvil emulado |
|---|---:|---:|
| p95 previo con carga simultánea | 43,4 ms | 43,8 ms |
| p95 al repetir con el reloj nuevo | 17,7 ms | 17,7 ms |
| Muestras en la repetición | 574 | 698 |
| Presupuesto de referencia | 20 ms | 40 ms |

La medición intercepta drawImage en el lienzo durante tres paseos. Incluye capturas y entradas automatizadas, mide llamadas de dibujo y no garantiza presentación física. La carga de CPU cambió entre pasadas. Para aislar el redondeo, tests/clock.test.mjs reproduce un minuto de marcas a décimas de milisegundo. A 60 Hz el acumulador anterior dio 2399 intervalos con cero o dos pasos y el corregido dio cero. A 30, 60, 90, 120 y 144 Hz se conservan los 3600 pasos por minuto.

## Memoria y reanudación

El cuaderno conserva por mascota la zona de caricia, ritmo, juguetes, racha y paseos. Tras tres elecciones seguidas puede cambiar de favorito sin perder el histórico. La siguiente visita retoma el índice de paseo completado. Un paseo incompleto empieza otra vez en su primera flor. Las 1080 rutas de prueba cubren 9 especies, 3 etapas, 2 modos de movimiento y 20 semillas. El máximo observado fue de 41 pasos por tramo. La luz recorre hasta 12 unidades por paso en vez de saltar 890 en el ensayo de extremo a extremo.

El módulo memory.js protege las escrituras de pestañas antiguas. Al eclosionar solo hereda caricias y cuidados del huevo. Los máximos de juegos y preferencias se combinan únicamente dentro de la misma especie. Los contadores simultáneos locales pueden subestimar dos gestos coincidentes. Los recuerdos se pierden al borrar el almacenamiento del navegador. Ninguno participa en el calendario o los puntos de Django.

Antes de publicar conviene repetir en Safari iOS y Chrome Android físicos, repetir la medición de latencia hasta la presentación física y validar el adaptador con recursos reales de DragonBones cuando estén disponibles.

Se repitieron los gestos y el desmontaje en ambas vistas con `python -I scripts/refugio_visual.py --sheet /tmp/vis3`. La [lámina de 27 poses](vida/especies.jpg) agrupa, de arriba abajo, crías, juveniles y adultos en bloques de tres filas.

## Simulación prolongada

Con `cd frontend && REFUGIO_LONG=1 node --test tests/*.mjs` pasaron las 26 pruebas que había al arrancar el ensayo. Los dos casos nuevos de almacenamiento se verificaron en la tanda corta de 28. El motor simulado se mantuvo idéntico. La matriz de 100 semillas y 600 segundos por combinación completó 129 600 000 pasos, 705 225 transiciones y cero oscilaciones según el detector de la prueba. La simulación independiente de 14 días del renacuajo adulto procesó 72 576 000 pasos, 4032 caricias, 3833 juegos y cero alimentaciones. Es tiempo acelerado de simulación, sin navegador ni conexión al servidor.

## Respuesta al lanzar juguetes

Ejecutar `python -I scripts/refugio_visual.py --input`. Se alternan pelota, pluma y burbuja 100 veces por contexto. El intervalo empieza en pointerdown y termina al regresar de drawImage durante el clic del juguete. Se excluyen los cuadros autónomos entre ambos eventos. En PC se obtuvo p95 de 0,8 ms y máximo de 1,8 ms. En móvil emulado se obtuvo p95 de 2,5 ms y máximo de 5,3 ms. Los 200 lanzamientos tuvieron dibujo y ninguno generó un POST adicional. El controlador automático pulsa y suelta rápidamente. Esta medición no incluye la presentación del compositor ni el tiempo de contacto de un dedo real.

## Dúo perfecto

Lanza una pelota, pluma o burbuja. Espera el primer contacto y pulsa Devolver o toca el juguete. Cada tercera devolución recibida forma un arco con el motivo de la especie. La versión con movimiento reducido conserva el dibujo estático. [PC](vida/sello-pc.jpg) · [Móvil emulado](vida/sello-movil.jpg).

Antes, dos rebotes espontáneos podían permitir dos devoluciones consecutivas del jugador. Ahora cada devolución registra el último contacto consumido. El motor solo avanza el dúo al recibir de nuevo el juguete. Cambiar de juguete empieza otro intercambio. La secuencia es temporal y no otorga puntos, cuidados ni objetos. La primera versión del arco quedaba parcialmente tapada por el bocadillo de emoción. El visor ahora alterna ambos durante el gesto.

La prueba tests/rally.test.mjs simula seis devoluciones por combinación de especie, etapa y juguete. En las 81 combinaciones se completaron dos sellos, un solo juego y cero alimentaciones. Se ejecutaron 30 pruebas de frontend y ESLint del refugio. Repetir la validación de teclado con `python -I scripts/refugio_visual.py --rally` y la de movimiento reducido con `python -I scripts/refugio_visual.py`.

El cuaderno recuerda los juguetes con los que la pareja completó un sello. La lista local duos solo acepta los tres juguetes conocidos que constan en las preferencias. Al escribir se combinan los recuerdos compatibles ya guardados. Una pestaña con datos antiguos no borra un sello leído del mismo navegador. El almacenamiento local sigue sin garantizar escrituras atómicas simultáneas. El huevo no recibe esta lista y los registros previos sin duos se abren con la lista vacía.

Pasaron 31 pruebas de frontend tras incorporar la memoria. En Chromium se pulsó dos veces Enter en cada uno de tres turnos, se conservó el foco y se recuperó el recuerdo de la pelota al recargar con la etapa juvenil, tanto en escritorio como en móvil emulado. Próxima comprobación en dispositivo físico con una partida por arrastre y otra con pulsaciones rápidas.

## Cambio de preferencias durante un pase

La prueba `--rally` activa el movimiento reducido con el segundo pase en vuelo. Antes del ajuste se agotaba la espera de 2500 ms para Devolver porque se detenía el reloj sin procesar la recepción. Ahora, con el lienzo visible, se resuelve el lanzamiento hasta el primer contacto o la caducidad, con un límite de 721 pasos internos. Al volver al movimiento normal se puede completar la tercera devolución. La misma prueba pasó en ambas vistas de Chromium, incluida la recuperación en etapa juvenil.

La repetición de Luciérnaga tras añadir el cuaderno de dúos completó las ocho rondas. El p95 fue de 18,5 ms en PC y 18,1 ms en móvil emulado. Las capturas de esta carpeta corresponden a esa repetición. Para la próxima revisión en hardware real, alternar la preferencia del sistema en mitad de un pase y comprobar que se conserva el foco al volver a la página.

## Invitaciones de la mascota

Al volver después de una partida, la mascota puede proponer un dúo recordado. Tras tres juegos seguidos con el mismo juguete busca variedad. Un globo muestra el juguete, el botón correspondiente queda señalado y Jugar acepta la propuesta. Se puede elegir otro juguete o acariciar a la mascota. El lanzamiento por arrastre conserva el objeto elegido al iniciar el gesto. [Escritorio](vida/invitacion-pc.png) · [Móvil emulado](vida/invitacion-movil.png).

El motor decide sin gastar números de la secuencia de movimiento. La invitación dura hasta 600 pasos activos. No se ofrece durante el sueño, con poca energía, al sostener a la criatura, durante otra partida o dentro del huevo. En movimiento reducido la propuesta inicial puede permanecer visible hasta interactuar. Ignorarla no cambia el vínculo, la energía, el confort, la posición, las preferencias ni las recompensas. La luciérnaga tiene su propia acción para evitar aceptar por accidente una petición de burbuja.

En diez minutos simulados con cada adulto y semilla 21, el primer ensayo produjo entre siete y nueve propuestas por criatura. El ajuste limita las invitaciones ignoradas a dos por periodo sin interacción. Se verificó que las nueve especies retomaran la iniciativa tras una caricia. El contador se reinicia en cada visita y no añade datos persistentes.

Repetir con `cd frontend && node --test tests/wish.test.mjs`. Desde la raíz, `python -I scripts/refugio_visual.py --rally --captures` comprueba que el dúo con pelota de la cría inspire una propuesta en la visita juvenil y que Enter la acepte sin solicitudes adicionales de cuidado. Las capturas usan cuentas simuladas. Sigue pendiente contrastar el ritmo de invitaciones con jugadores reales.

## Caricias continuas

Antes se enviaba la acción de caricia entera con cada movimiento del puntero. Una pasada de cuatro segundos podía registrarse cuatro veces y el gesto corporal volvía al primer cuadro. Ahora el primer contacto usa pet y los siguientes usan stroke. La espera de 75 pasos entre caricias independientes sigue vigente. El motor integra la inclinación hacia la mano a 60 Hz, con menor amplitud en el huevo. El cuerpo recupera su postura al soltar. En movimiento reducido la inclinación no se dibuja. El teclado mantiene el acceso directo a la zona favorita.

Al recorrer la distancia de un radio corporal, los corazones acompañan la pasada. Sobre la zona favorita toman un tono dorado. En la primera revisión el disco amarillo de 50 px tapaba parte del rostro en móvil. Durante el contacto se sustituyó por una mano de 26 px con la punta junto al cursor. Se eliminó el anillo al alcanzar la criatura y se evita redibujar la misma guía en cada movimiento.

- [Mano en escritorio](vida/mano-pc.png) · [Mano en móvil emulado](vida/mano-movil.png)
- Con `cd frontend && node --test tests/stroke.test.mjs` se prueban cuatro cambios de dirección durante 240 pasos en 27 combinaciones de especie y etapa. Se comprueban el contador, la recuperación, el modo reducido y el ruido de un dedo quieto.
- Con `python -I scripts/refugio_visual.py --stroke --captures` se envían 76 movimientos de ratón o táctiles sobre la cría. En ambas vistas se registró una caricia y ninguna petición adicional de cuidado. Se verificaron las 37 pruebas de frontend, ESLint del refugio y la compilación.

## Soltar con distintas frecuencias de entrada

Se reprodujo un gesto lineal de 30 pasos con la cría Funjiggo, semilla 40. El origen era (500, 389) y el destino (620, 299). Antes, con 1, 2, 4 y 8 eventos por paso, la componente horizontal al soltar era respectivamente de 240, 120, 60 y 30 unidades por segundo. El modelo solo veía el último fragmento del movimiento. Ahora mantiene la referencia del último paso con entrada y calcula el desplazamiento completo, sin acumular impulsos.

Con `cd frontend && node --test tests/lift.test.mjs` las cuatro variantes producen 240 unidades horizontales y −180 verticales por segundo. Para cada una de las nueve especies se compararon posición, ángulo e impacto en los 60 pasos posteriores. Se cubrieron también la pausa antes de soltar, la cancelación y un segundo agarre. En movimiento reducido se descarta el impulso al soltar, ya que no hay reloj continuo. El ensayo visual usa las flechas y espacio y exige que la caída conserve la coordenada horizontal con menos de un píxel de diferencia.

Tras el ajuste pasaron 39 casos de frontend, 51 de Django y la integración con SQLite temporal, incluidos el intercambio bilateral y la eclosión. Compilación y ESLint de los módulos y pruebas del refugio correctos. Chromium superó el ensayo de gestos en ambas vistas. La siguiente validación física consiste en comparar un arrastre oblicuo en pantallas de 60 y 120 Hz y repetir con movimiento reducido, comprobando la precisión del punto de caída y el tamaño de la mano sobre las especies más pequeñas.

## Aterrizajes por especie

Se comparó el motor de 6ac126c con la variante de frenado progresivo. Con cada cría, semilla 22, centro en (610, 139), ocho pasos en la mano y suelta desde reposo, las nueve registraban exactamente 36 pasos de caída y un impacto normalizado de 1. La variante conserva la gravedad inicial y limita la velocidad según la distancia que falta para tocar el suelo. El contacto activa una oscilación amortiguada y una estela breve anclada al punto de llegada.

| Especie | Pasos | Impacto | Reacción |
|---|---:|---:|---|
| Stinger | 37 | 0,61 | Frena y deja celdas de ámbar |
| Funjiggo | 36 | 1,00 | Sacude esporas |
| Belcebú | 36 | 1,00 | Afirma las patas y desplaza arena |
| Ojo de Horus | 37 | 0,58 | Vuelve a flotar sobre el anillo |
| LAGarto | 36 | 0,94 | Se agazapa entre las piedras |
| Cambiaformas | 37 | 0,59 | Se posa entre hojas |
| Shuan | 36 | 1,00 | Frena con las patas |
| Planta carnívora | 36 | 0,92 | Se fija al tocar el suelo y balancea las hojas |
| Renacuajo | 37 | 0,60 | Deja una onda y burbujas al recuperar profundidad |

El impacto es un parámetro visual sin daño ni efecto económico. Las partículas desaparecen en 54 pasos como máximo, se omiten con movimiento reducido y no se dibujan para el huevo. Soltar a ras de suelo sin velocidad termina la caída en el primer paso. El resultado de un nuevo agarre descarta la estela anterior.

Con `cd frontend && node --test tests/landing.test.mjs` se comprueban las 27 combinaciones de especie y etapa, el reinicio del agarre, la identidad de los nueve nidos y la conservación de memoria. Desde la raíz, `python -I scripts/refugio_visual.py --landings /tmp/aterrizajes` levanta cada cría con cuatro pulsaciones de flecha, suelta con espacio y captura la recuperación. [Escritorio](vida/aterrizajes-pc.jpg) · [Móvil emulado](vida/aterrizajes-mobile.jpg). La captura depende del instante de dibujo. Las comparaciones numéricas se realizan en el motor con paso fijo.

## Señal de luz

Con Mover seleccionado, toca una zona libre del claro para llamar a la criatura. Con el foco en el lienzo, Mayús y una flecha lateral colocan la señal a la izquierda o a la derecha. Una segunda señal sustituye a la primera. Deslizar el puntero más de diez píxeles o cancelar el contacto no activa la llamada. Durante Luciérnaga, las flechas y los toques siguen guiando la luz del paseo.

El compañero mira antes de acercarse. Su cautela y confianza modulan la pausa. La posición vertical guía su mirada y la horizontal marca un destino alcanzable, limitado por el radio de su cuerpo. Se reutilizan la aceleración y el frenado de cada especie. La planta responde con las hojas y las criaturas con poca energía miran desde donde están. La señal respeta el sueño, la comida, los juguetes, las caídas y el agarre. Los huevos quedan fuera de la interacción.

La señal es efímera y se dibuja en el escenario, fuera del actor. No crea un segundo reloj, no modifica los contadores de memoria y no envía peticiones. Con movimiento reducido se resuelve en pasos internos acotados y se dibuja el resultado estático. No hay puntos ni objetos por responder.

- `cd frontend && node --test tests/signal.test.mjs` comprueba 648 recorridos con 12 semillas, dos extremos, tres etapas y nueve especies. El máximo fue de 402 pasos hasta responder. También se prueban los cambios de dirección, el descanso y la interrupción por otros gestos.
- `python -I scripts/refugio_visual.py --signal --captures` verifica la aproximación de Funjiggo, el regreso con teclado y movimiento reducido, y la respuesta de la planta. Solo se admite la petición de cuidado necesaria para preparar la eclosión simulada.
- [Escritorio](vida/senal-pc.png) · [Móvil emulado](vida/senal-movil.png). Queda probar la comodidad del gesto y la legibilidad de la luz sobre fondos brillantes en pantallas físicas.

## Su rincón

Dos caricias registradas consecutivamente en el mismo tercio del hábitat enseñan a la mascota un lugar de descanso. Cuenta la posición de la criatura al comenzar la caricia. Mantener la mano o repetir pulsaciones durante los 75 pasos de espera no permite saltarse la segunda caricia. Para cambiar el rincón basta repetir el gesto en otra zona. Un lecho de hojas marca el lugar. Se ajustó su posición de dibujo para que la sombra no ocultara el borde.

La criatura vuelve por iniciativa propia cuando está disponible. Una señal de luz puede desviar su camino y el sueño tiene prioridad. La planta mira hacia el lugar sin desplazarse. En movimiento reducido el lecho y el cuaderno siguen visibles sin activar el reloj continuo.

La memoria local de la versión 1 añade corner y lastCorner. Solo se admiten las tres posiciones predefinidas del escenario. No se guardan coordenadas de pantalla. Se ignoran los datos de otros perfiles y del huevo. Los registros antiguos se abren sin rincón hasta aprender uno. Se conserva el dato válido de una pestaña con más caricias al combinar recuerdos compatibles. La escritura entre pestañas sigue sin ser atómica. No hay cambios en datos del servidor, puntos ni evolución.

- `cd frontend && node --test tests/corner.test.mjs` cubre 81 combinaciones de ubicación, etapa y especie. Una segunda simulación de 21 visitas por especie, tres minutos activos por visita, completó 2 041 200 pasos, 386 inicios de regreso y 331 despertares. Se cambió de zona en la visita 11. Se comprobaron los límites físicos, dos caricias por visita y cero alimentaciones.
- `python -I scripts/refugio_visual.py --corner --captures` enseña el rincón derecho a una cría, recarga con el mismo identificador en etapa juvenil y comprueba el cuaderno y la posición tras el regreso. Se verificó una sola solicitud de cuidado para la eclosión simulada.
- [Escritorio](vida/rincon-pc.png) · [Móvil emulado](vida/rincon-movil.png). Se repitieron los gestos y el cierre en Chromium. Sigue pendiente probar la interacción con jugadores y teléfonos físicos.

## Visitas simultáneas en un navegador

Esta revisión actualiza las limitaciones de concurrencia descritas en los ensayos anteriores. Para repetir el caso ejecutar `python -I scripts/refugio_visual.py --tabs` en un origen local. La prueba usa dos páginas del mismo contexto de Chromium y un identificador de mascota sintético. Retiene el bloqueo de escritura hasta que ambas páginas han interactuado.

- En 5b06ef7 la combinación por máximos guardó una sola caricia de dos. El rincón no se aprendió.
- La primera variante sumó las diferencias con Web Locks. Cuando ambas pestañas también lanzaron un juguete se observó un registro con dos caricias y un juego y, en otra ejecución, uno con una caricia y dos juegos.
- La variante actual usa una transacción de lectura y escritura en IndexedDB por actualización y Web Locks cuando está disponible. Se conserva la clave de localStorage que usa 0.1 para la lectura inicial y la notificación entre pestañas. Una revisión numérica permite preferir el registro transaccional más reciente cuando la copia local está atrasada. El motor integra los recuerdos recibidos sin reiniciar la postura, la partida o el reloj.
- En PC y móvil emulado se verificaron dos caricias, el rincón central y dos juegos antes de recargar. Dos ráfagas de diez lanzamientos llevaron el total a 22 juegos y 22 usos de pelota. Se comprobó una tercera caricia sin Web Locks. Un fallo de cuota simulado mantuvo la cuarta caricia solo en la visita afectada y mostró el aviso en el cuaderno. No hubo solicitudes adicionales de cuidado.

Los registros antiguos siguen siendo legibles. Las preferencias y juegos se combinan por incremento y los dúos por unión. Los cuidados siguen usando el máximo local y la autoridad del servidor. La memoria recreativa no autoriza acciones ni genera puntos. Las pestañas con un huevo antiguo no reemplazan la memoria de la cría.

### Límites y recuperación

La base local refugio.recuerdos y la clave de localStorage viven en el navegador. No hay sincronización entre dispositivos. Si IndexedDB no está disponible se conserva la escritura local con menor protección ante concurrencia. Las dos tecnologías no comparten una transacción atómica. Un cierre abrupto con escrituras pendientes, la intervención de un cliente antiguo o el borrado manual de una sola copia pueden ocasionar divergencias. Para borrar voluntariamente todos los recuerdos locales hay que cerrar las pestañas del refugio y eliminar ambas copias de esa mascota. Esta operación no forma parte de la actualización. No hay migraciones del servidor para esta revisión.
