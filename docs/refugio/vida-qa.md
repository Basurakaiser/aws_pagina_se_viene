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

Pasaron las 26 pruebas de `cd frontend && node --test tests/*.mjs`. Antes del ajuste de reloj, bajo carga simultánea, el p95 entre dibujos fue de 43,4 ms en PC y 43,8 ms en móvil emulado. Se superaron los presupuestos de 20 y 40 ms. El reloj nuevo corrige el redondeo de tiempos en la simulación sintética. Queda repetir la medición en navegador con el reloj nuevo, verificar la integración con `python -I scripts/refugio_integracion.py` y confirmar la matriz larga con `cd frontend && REFUGIO_LONG=1 node --test tests/*.mjs` antes de considerar esta rama candidata.
