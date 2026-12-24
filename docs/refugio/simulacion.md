# Simulación y calibración del refugio

## Cómo reproducir

En el checkout de desarrollo, desde `frontend/`, con Node 24.22.3. [La batería](../../frontend/tests/engine.test.mjs) usa el ejecutor de Node y [el motor real](../../frontend/src/refugio/engine.js) sin dependencias de navegador. Las pruebas no cargan Django, credenciales, cuentas ni SQLite. La última orden requiere las dependencias de desarrollo de npm ya instaladas.

```sh
node --test tests/engine.test.mjs
REFUGIO_LONG=1 node --test tests/engine.test.mjs
./node_modules/.bin/eslint src/refugio/engine.js
```

Se eligió `node:test` para poder repetir la simulación sin instalar Vitest ni alterar el manifiesto o el archivo de bloqueo. El modo corto conserva todas las categorías y acorta los ciclos continuos. El modo largo ejecuta además el volumen de la matriz prevista y la sesión de dos semanas. Ninguna prueba necesita la hora del equipo.

## Qué se ha construido

El estado vive en memoria. `createWorld` valida la fase y el índice. `step` avanza 1/60 s. `interact` recibe gestos o confirmaciones. `snapshotMemory` genera una copia acotada y versionada de los contadores y las preferencias. La elección de especie, las fechas, el historial de cuidados y los puntos quedan en Django. Un mundo puede funcionar desconectado durante semanas sin inventar un solo día de cuidado.

- **Geometría.** El lienzo integrado usa 1000 × 600 unidades, suelo a 510 y radios de 112, 121, 138 y 152. Esta proporción deja espacio a los lados para jugar y sustituye el formato de prueba casi cuadrado de fase 0. El arrastre recuerda la distancia al centro para evitar que el compañero salte al dedo. El controlador limita la velocidad y descarta inercia antigua. La caída usa gravedad de 1410 unidades/s², integración semiimplícita y corrección de contacto. La pelota rebota con restitución 0,58, la pluma planea y la burbuja busca una franja de altura mediante un resorte amortiguado.
- **Dirección.** Una máquina de estados con duraciones limitadas ordena sueño, juego, atención al último gesto, conducta de especie y exploración. El sueño empieza por debajo de 22 % de energía y se mantiene hasta recuperar al menos 73 %. Dormir no bloquea el alimento. Una caricia produce una respuesta inmediata y una segunda mirada diferida. La frecuencia máxima de incremento de memoria es una caricia cada 75 pasos. El interés por caminar pondera curiosidad momentánea, carácter y confort. La familiaridad y el vínculo reducen el tiempo de observación de un juguete nuevo.
- **Personalidad.** Stinger vuelve al centro de su patrulla. Funjiggo investiga con saltos. Belcebú detiene su recorrido para observar. Ojo de Horus flota. LAGarto se aleja al principio de un estímulo desconocido. Cambiaformas planea y desciende. Shuan acelera y hace pausas. Planta permanece anclada salvo recolocación explícita. Renacuajo nada con impulsos y deriva. La semilla inicial determina variaciones de ritmo y dirección. El parpadeo usa una secuencia separada.
- **Memoria de versión 1.** El juego se cuenta una vez por juguete, al primer contacto. El favorito inicial depende del perfil y puede cambiar por el historial. La preferencia se reconstruye al abrir el visor, junto al vínculo. Los contadores de caricias y cuidados del huevo continúan después de la eclosión dentro de la misma clave. Las preferencias de otra especie se rechazan. Los registros de una versión incompatible se ignoran. El contador local de respuestas a alimentación o calor carece de autoridad económica. La persistencia de esta copia y su aislamiento por cuenta son responsabilidad del adaptador. Al restaurar una sesión, quedan atrás velocidad, juguetes, fatiga y eventos pendientes.
- **Reproducción.** Anotar fase, índice, memoria inicial, semilla entera y secuencia de comandos con número de paso, posición lógica y tipo de juguete. Repetir con la misma revisión del motor. El test de frecuencia ordena los eventos por paso incluso si un cuadro reúne dos actualizaciones. Compara posición, acción, estado del generador y ánimo en cada paso, más el objeto completo cada segundo.

## Qué enseñaron las comparaciones

| Experimento | Resultado medido | Decisión |
|---|---|---|
| Curiosidad frente a cautela con una pluma en (850, 180), 100 pares de crías, semillas 1–100 | En el primer ensayo LAGarto elegía el borde derecho al partir del centro y avanzaba hacia la pluma. Alcanzaba x ≥ 525 en 13 iteraciones de índice inicial cero. Al elegir el refugio opuesto al objetivo, en los 100 pares Funjiggo avanzó, LAGarto se retiró a los 45 pasos y Funjiggo tocó primero la pluma. Medianas de 116 y 267 pasos, unos 1,93 y 4,45 s | Conservar la dirección relativa al estímulo. El umbral previsto de 70/100 se supera en este estímulo. Falta verificar reconocimiento humano sin etiquetas |
| 100 sueltas quietas de las cuatro fases desde alturas distintas | Reponer directamente en el suelo supondría un desplazamiento p95 de 271 unidades en un cuadro lógico. Con gravedad, el p95 del mayor salto de posición entre pasos fue de 14,10 unidades y el p95 de aterrizaje fue de 37 pasos, unos 617 ms | Conservar la caída acotada. La comparación cubre el centro físico, sin medir percepción ni latencia de dispositivo |
| 1000 invitaciones con las tres clases de juguete y las nueve especies ya eclosionadas, sin mostrar estados intermedios | Con un corte fijo de 160 pasos, 151 seguían sin contacto. Al detenerse en el primer contacto con límite de 720, completaron las 1000, con máximo de 441 pasos | Para movimiento reducido, resolver la interacción y dibujar una vez. El ensayo utiliza compañeros despiertos y recién inicializados |
| Nueve trayectorias con semilla 42 durante 285 pasos | Las secuencias de posición y ángulo redondeados distinguen los nueve perfiles. La raíz se mantiene en x=500 y el nadador se separa del plano de suelo | La diferenciación numérica es verificable. La claridad visual requiere una prueba aparte |

## Resultado de las dos baterías

**12 de 12 pruebas pasaron en cada modo**, sin omisiones. La comprobación de ESLint sobre `src/refugio/engine.js` terminó sin diagnósticos. Los resultados se refieren a los archivos de desarrollo, derivados de la revisión base `0632a8a`.

| Carga | Evidencia |
|---|---|
| 9 índices × 4 etapas × 3 semillas (1, 271, 98765) × 60 s | Sin divergencias lógicas entre ejecución de referencia y agrupaciones de 30, 60 y 120 Hz. El huevo se comprueba con los nueve índices para exigir que el perfil sea siempre neutro |
| Autonomía larga, 9 × 4 × 100 semillas (1 a 100) × 600 s | 129 600 000 pasos. 703 377 transiciones, unas 19,54 por minuto. Cero ráfagas de tres cambios en menos de dos segundos y cero mutaciones de contadores de interacción. 20 133 entradas en sueño y 19 692 salidas. La ventana se cierra con 441 escenarios todavía dormidos |
| Distribución de pasos autónomos | 44 156 943 en reposo, 31 616 379 en iniciativa propia, 19 965 774 observando, 14 623 665 dormido y 19 237 239 en desplazamiento. No había estímulos del usuario |
| 42 visitas de 30 s por especie, 378 visitas en total | Pasaron de huevo a cría, juvenil y adulto mediante entradas sintéticas en los días 3, 14 y 30. Se reconstruyeron 42 caricias y 42 confirmaciones de cuidado por compañero. No se conectó este ensayo a la economía real |
| Catorce días seguidos, Renacuajo adulto, semilla 224 | 72 576 000 pasos. Una invitación cada cinco minutos, un arrastre, una suelta y una caricia por ciclo. De 4032 invitaciones, 3799 tuvieron contacto y las demás no incrementaron el contador. Se registraron 1252 juegos con pelota, 1267 con pluma y 1280 con burbuja. Terminó con 4032 caricias, cero cuidados automáticos y la misma etapa |
| Reanudación | El motor ignora campos temporales externos de 1, 24 y 720 horas al hidratar. El ensayo verifica independencia del reloj civil. La suspensión de pestañas y las reconexiones de red se comprueban en el navegador |

En las pruebas largas se verifican límites de posición, velocidad, mirada, inclinación, energía, confort, curiosidad, vínculo, reacción, parpadeo y posición de juguetes. La matriz completa mide pasos de simulación en Node. No acredita fluidez gráfica, reconocimiento por jugadores, consumo de batería ni rendimiento táctil en dispositivos físicos.
