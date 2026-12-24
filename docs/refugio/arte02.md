# Refugio 0.2 · Gestos y dirección visual

La pose se evalúa por paso de simulación, sin reloj propio ni mutación del mundo. La ilustración mantiene sus proporciones. El giro sobre un apoyo calculado desplaza el centro del cuerpo al respirar, observar o comer. La cadencia de los pasos varía por especie y se atenúa al detenerse. No se aplica elevación de pisada a la planta ni al huevo. El motor físico conserva el control del agarre y de la caída.

En las caras con ojos visibles se utilizan guías por etapa en una celda de 150 unidades. Dos reflejos siguen la posición del juguete o la mirada autónoma. Los párpados se recortan dentro de cada ojo y dejan una curva ascendente durante la caricia. Los rostros sin ojos definidos mantienen su anatomía original. Para recalibrar un atlas hay que comprobar el centro y semiejes de cada ojo, la orientación en spriteFacing y la línea de apoyo en bottom.

La caricia deja corazones junto al punto de contacto. El reloj del efecto usa el último contacto registrado para que el movimiento continuo del puntero no reinicie los corazones a cada evento. La luciérnaga guiada utiliza la mirada del actor y su dibujo pertenece a la capa superior del entorno. El bocadillo de reacción se sitúa preferentemente detrás de la cabeza.

| Compañero | Acento durante juego, gesto especial y cuidado |
|---|---|
| Stinger | Celdas hexagonales de ámbar |
| Funjiggo | Esporas con filamentos |
| Belcebú | Arena y fragmentos de roca |
| Ojo de Horus | Lunas de hollín en órbita y párpado luminoso |
| LAGarto | Escamas que cambian de color |
| Cambiaformas | Hojas que giran |
| Shuan | Trazos cortos de velocidad |
| Planta | Flores de cinco pétalos |
| Renacuajo | Burbujas con reflejos |

El huevo comparte una sola apariencia y motas de calor sin información de especie. Con movimiento reducido se omiten los giros, la elevación cosmética, las partículas de respuesta y el parpadeo espontáneo. Permanecen la expresión de descanso y caricia y los indicadores de ánimo.

La frontera de DragonBones sigue siendo la pose. El adaptador de imagen pinta ojos locales, mientras que un esqueleto puede usar look, attention, mood, action y ticks para sus propias pistas. Ambos comparten los efectos de escenario. Los datos valence y arousal quedan disponibles para el adaptador. La compatibilidad se ensayó con el doble de pruebas existente, sin instalar un esqueleto real.

En el ensayo instrumental se recorrieron 23 520 cuadros lógicos con un contexto de dibujo simulado, 28 combinaciones de etapa y apariencia y ambos ajustes de movimiento. Se verificaron argumentos numéricos finitos y equilibrio de save y restore. Este ensayo no mide la velocidad del dispositivo. La inspección de capturas de incubación, crías y Ojo de Horus adulto motivó aclarar la línea del párpado sobre el hollín y retirar su rubor.
