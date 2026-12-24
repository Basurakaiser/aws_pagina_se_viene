# Motor de criaturas y dirección de interacción

Propuesta de fase 0 sobre `0632a8a`. Los números de diseño son hipótesis de prototipo. Las mediciones de archivos sí corresponden al repositorio. No se ha integrado ningún motor.

## Qué se conserva y qué conviene aislar

- En `frontend/src/App.jsx`, la taberna de escritorio abre `refugioMascotas` con un botón fijo. En móvil lo hace `components/TabernaMovil.jsx`. `CentroMando.jsx` abre `registroMascotas` para Kaiser. Se carga el mismo componente con `lazy`, clave por pantalla y usuario y dos destinos distintos de «Volver». Hay además un cambio interno de pestaña que desmonta el hábitat sin abandonar la pantalla. Conservar las cuatro transiciones y la carga diferida.
- En `frontend/src/components/RefugioMascotas.jsx`, `Arte` sirve a la adopción (índices 0, 4 y 7), el registro y el visor. Solo este último necesita simulación. El recorte depende de `background-size:300% 300%` y posiciones de 0, 50 o 100 %. Hoy un índice inválido se convierte en cero y una etapa inválida en huevo. Es peligroso atribuir una especie o aparentar una regresión por un error de datos. Introducir un estado neutro con acción de recarga y conservar el último retrato válido solo si corresponde a la misma sesión y fase.
- `animar("feliz")` incrementa `efecto`, remonta `Arte` por su clave y borra la reacción a los 850 ms. En `RefugioMascotas.css` el salto dura 800 ms y reemplaza la respiración de 4 s. Si se copia esta clave al motor, cada caricia reiniciará la simulación. Mantener una instancia durante la vista del compañero y enviarle eventos. Evitar que CSS y motor escriban ambos la transformación del mismo cuerpo.
- `accion` mezcla la mutación HTTP, el mensaje y el gesto. Incluso un cuidado repetido produce salto. Mantener en React la gestión de espera, avance, calendario, formularios y alertas. Separar «tocaste» de «quedó registrado». `METAS`, la lista de hitos y el texto de eclosión duplican `nucleo/mascotas.py::etapa`. Cubrir por contrato las fronteras y centralizar las metas visuales. El motor nunca deduce la evolución.
- `main.jsx` usa StrictMode. Exigir montaje, limpieza y segundo montaje sin duplicar relojes ni suscripciones. `frontend/package.json` depende en ejecución de React y React DOM 19.2.8 (rangos con ^), con Vite 8.3.0 como herramienta. No hay dependencia declarada de físicas o animación esquelética.

## Elección técnica

| Alternativa | Qué resolvería bien | Coste o límite | Criterio de revisión |
|---|---|---|---|
| DOM, CSS y Web Animations | Retrato, sombra, tres gestos y accesibilidad con cambio mínimo | La línea temporal queda repartida entre estilos, eventos y React. Simular contactos o reproducir secuencias fuera del navegador exige otro modelo | Conservar para vistas estáticas, modo reducido y contingencia |
| Núcleo JS puro, Canvas 2D y controles HTML | Paso y decisiones comprobables en Node, recorte nativo de WebP y PNG, un actor y pocos accesorios | Hay que escribir proyección, selección, gestión de recursos y equivalente accesible | Primera opción para la escena de una criatura |
| Mismo núcleo con renderizador WebGL, por ejemplo PixiJS | Mallas, partículas agrupadas y composición de esqueletos | Descarga, memoria gráfica, pérdida de contexto y compatibilidad entre versiones del runtime | Comparar si el esqueleto lo exige o Canvas incumple presupuesto en un perfil representativo |
| Motor de escenas como Phaser más físicas integradas | Muchos cuerpos, minijuegos, colisiones complejas y cámaras | Duplica gestión de escena, tiempo y navegación para un solo visor. Mayor acoplamiento al runtime | Reabrir si se aprueban mundos con múltiples entidades dinámicas y obstáculos interactivos |

La decisión se valida con la misma secuencia de entrada y las mismas imágenes en escritorio y móvil. Medir tamaño incremental del fragmento diferido, tiempo hasta el primer retrato, latencias y memoria tras salir. Si Canvas falla, aislar primero el coste de resolución, sombras y decodificación. No incorporar un segundo motor completo para resolver un único filtro lento.

## Contratos propuestos

Separar dentro de `frontend/src` el dominio reutilizable de la integración concreta. Los nombres siguientes describen responsabilidades futuras.

| Frontera | Entrada | Salida y prohibiciones |
|---|---|---|
| Adaptador del gremio | Respuesta de `mascotasApi`, generación de sesión, orden de petición, etapa anterior | Estado visual validado, identificador gráfico, capacidades y eventos confirmados. No pasa correos, tokens, puntos ni nombres al núcleo |
| Catálogo | Clave de paquete, fase, versión del manifiesto | Movimiento permitido, valores de personalidad, geometría y recursos locales permitidos. Sin URL construida desde el nombre del compañero |
| Simulación | Estado anterior, perfil, tick entero, semilla y eventos ordenados | Nuevo estado y señales semánticas. Sin DOM, reloj civil, red, aleatoriedad global ni operaciones persistentes |
| Director de animación | Intención, contacto físico, emoción, dirección y progreso de acción | Pose, orientación, posición raíz, fase normalizada, accesorios y marcas de sonido opcionales. No espera callbacks del clip para cerrar una acción |
| Presentación | Pose interpolada, geometría de pantalla y recursos preparados | Dibujo y geometría de interacción. Ciclo de preparar, montar, redimensionar, dibujar, pausar y liberar. No decide efectos de juego |
| Puente React | Disponibilidad, preferencias, foco, puntero y eventos de cambio | Controles y mensajes accesibles. Conserva el reloj en una referencia. Publica al DOM cambios significativos, nunca 60 actualizaciones de React por segundo |

**Orden causal.** En cada paso se aplican primero invalidaciones de sesión y cambios de etapa confirmados, luego entradas válidas por secuencia, decisión, integración física, contactos y emisión de pose. Una respuesta antigua no recupera un huevo ya abierto. El identificador de sesión es efímero y separado del alias en `localStorage`. Al cambiar identidad, cerrar sesión o desmontar, invalidar la generación, cancelar cargas y descartar resultados tardíos. Si se invalida un GET por un POST posterior, conciliar con una lectura nueva. Cancelar la espera del navegador no revierte una escritura del servidor.

**Ejemplo de interacción.** Con dos días acumulados, acariciar provoca un pulso y ningún POST. Incubar desde el botón da respuesta táctil visual inmediata y una espera interrumpible. Solo ante `cuidado_nuevo` y transición confirmada de huevo a cría se abre la cáscara. En esa actualización se sustituye el perfil antes de aceptar nuevos gestos. Si la textura tarda, mostrar la cría mediante el retrato alternativo y un texto de descubrimiento. Una recarga que ya devuelve cría abre directamente la vista correspondiente. Si se pierde la respuesta, releer antes de repetir. Un premio se anuncia exclusivamente por `premio_nuevo`. En caso de evolución y premio coincidentes, mostrar ambos textos y encadenar una sola celebración de cada tipo.

## Tiempo, contacto y entrada

1. Simular a 60 pasos por segundo con acumulador y reloj monótono. Interpolar las dos últimas poses al dibujar con `requestAnimationFrame`. Limitar el intervalo recibido a 100 ms y ejecutar hasta cinco pasos por cuadro. Descartar deuda de pasos completos sobrante y contarla para diagnóstico. Las comparaciones deterministas usan el mismo número de pasos y eventos por tick, no segundos de reloj real durante bloqueos.
2. Definir un espacio de referencia de 1100 × 1000 unidades, origen superior izquierdo, suelo en y=840 y límites laterales con margen de 50. Ajustar por la menor escala de ambos ejes, centrar y extender solo el fondo al espacio sobrante. Invertir la misma transformación para el puntero después de descontar borde y desplazamiento del contenedor. El DPR afecta al búfer, nunca a la física. Observar tamaño y orientación con ResizeObserver. Mantener posición lógica al rotar.
3. Usar un pie central y una cápsula corporal definida por arte. Integrar velocidad y luego posición con Euler semiimplícito. Para caminar, limitar aceleración, velocidad y frenada según distancia al objetivo. Para saltar, calcular el impulso a partir de altura y gravedad. Como ensayo, gravedad 2400 unidades/s² e impulso vertical −600 dan unos 75 de elevación y 0,5 s de vuelo ideal. Comprobar cruce del suelo, corregir penetración y anular velocidad normal al aterrizar. Emitir un solo contacto al pasar de aire a suelo. Recortar por el tamaño de la pose y margen de cabeza antes del impulso. Sombra bajo el pie, menor y más tenue al subir.
4. Un huevo se mece alrededor del nido, una planta pivota sobre la raíz, un nadador permanece en una banda de agua y un flotante sigue un objetivo con amortiguación. Esos perfiles excluyen estados incompatibles antes de elegir una acción. Si se introducen juguetes rápidos, probar barrido de trayectoria y radio frente al cuerpo para evitar atravesarlo entre ticks. Diferir articulaciones y colisiones entre personajes hasta medir una necesidad.
5. Pointer Events para ratón, lápiz y tacto. Aceptar un puntero principal, discriminar toque y trazo a unos 8 píxeles CSS y validar contactos con elipses locales transformadas, también al mirar a izquierda. Consolidar movimientos por tick y limitar el afecto ganado por gesto. Permitir desplazamiento vertical y zoom. Si el navegador toma el gesto, liberar captura en cancelación, pérdida de foco, rotación o desmontaje. Reservar un eventual arrastre bidimensional a un objeto explícito. Nunca convertir un arrastre en cuidado ni lanzar violentamente al animal.
6. Mantener los botones HTML con foco visible, operación por teclado y alternativa al trazo. El lienzo decorativo tendrá descripción equivalente fuera de él. Anunciar solo cambios deliberados mediante un estado accesible. En movimiento reducido, sustituir saltos y desplazamientos por poses quietas, símbolos y texto. No codificar las necesidades únicamente por color o sonido.

Ocultar pestaña, retirar el visor de pantalla o abrir el registro detiene el reloj. Al volver, reiniciar el acumulador y revalidar el estado remoto si procede, en especial tras medianoche de Santiago. Ninguna deuda de hambre ni simulación acelerada por ausencia. El estado del motor se puede perder por completo sin invalidar el progreso.

## Hacer legible una personalidad

Ensayar una máquina de estados jerárquica con elección por utilidad. Una secuencia fija de clips es fácil de revisar pero repetitiva. Un árbol completo de comportamiento encarece las combinaciones de especie, gesto y estado físico. Una puntuación pequeña y observable permite explicar por qué el compañero eligió algo, con estados de ejecución que aseguran que termine la acción.

- **Necesidades.** Energía, comodidad y curiosidad en [0,1]. Como valores de ensayo, energía inicial 0,7, coste de juego 0,025/s, recuperación al descansar 0,04/s, curiosidad acumulada 0,01/s en calma y consumida 0,05/s al explorar. Una caricia aceptada suma 0,1 de comodidad con dos segundos de reposo. Acotar siempre. El hambre o calor diarios reflejan `cuidada_hoy`. El descanso no cancela la posibilidad de alimentar.
- **Emoción.** Valencia y activación suavizadas hacia un equilibrio por perfil. Un estímulo breve eleva la activación y después se disipa con semivida de cuatro segundos. Expresar comodidad por postura relajada e interés por orientación y pausa de anticipación. Evitar un estado triste permanente, castigos por ausencia o mensajes de culpa.
- **Personalidad.** Rasgos estáticos de curiosidad, sociabilidad y cautela tomados del catálogo. Variar tiempos y decisiones mediante semilla reproducible de sesión. No usar esos rasgos en premios. Durante la incubación, perfil común y señales genéricas para las nueve celdas.
- **Decisión.** Cada 15 ticks, filtrar acciones por capacidades, suelo y enfriamiento. Como primer modelo, puntuar descanso por 1 − energía, exploración por 0,6 × curiosidad + 0,4 × rasgo curioso y aproximación por 0,6 × señal reciente + 0,4 × sociabilidad. Penalizar las dos últimas acciones repetidas y resolver empates con generador sembrado. En energía inferior a 0,2 priorizar descanso hasta 0,55, salvo estímulo directo. Si nada es elegible, volver a observar.
- **Ejecución.** Anticipación, acción y recuperación con duración, punto de contacto y tiempo máximo por intención. Exigir ventaja de 0,15 durante dos evaluaciones y un mínimo de 1,5 s para cambiar voluntariamente. Interrumpen de inmediato las confirmaciones de fase y la entrada explícita, respetando la caída física ya iniciada. Agrupar caricias repetidas en una reacción y limitar a un gesto pendiente. Registrar en ensayos semilla, tick, puntuaciones, exclusiones, decisión y motivo de salida.

### Nueve firmas visuales para ensayar

Derivadas de `nucleo/mascotas.py::ESPECIES`. Las acciones son propuestas creativas. La primera versión puede expresarlas con trayectoria, orientación y elementos del entorno. Reservar articulación localizada a dibujos adicionales o huesos.

| Índice y especie | Señal anticipatoria y conducta | Límite de diseño |
|---|---|---|
| 0 Stinger | Vigila el borde de su colmena, hace una salida corta y regresa | Sin ataque al puntero |
| 1 Funjiggo | Se detiene ante una espora luminosa y la sigue en zigzag | Pausas legibles antes de girar |
| 2 Belcebú | Explora el perímetro y cambia de ruta al encontrar una piedra | Frenar antes del borde |
| 3 Ojo de Horus | Nube suspendida que sigue una mota antes de volver a la cápsula | La división es un eco visual, nunca otra adopción |
| 4 LAGarto | Busca sombra ante un movimiento brusco y vuelve al cesar | No bloquear las caricias |
| 5 Cambiaformas | Se confunde con hojas quietas y emerge al pasar una brisa | Conservar silueta y zona de contacto |
| 6 Shuan | Anticipación corta y carrera impulsiva hacia una gota | Aceleración y frenada acotadas |
| 7 Planta carnívora | Se inclina hacia un haz de luz y recoge gotas | Raíz inmóvil |
| 8 Renacuajo de ciénaga | Sigue burbujas con pequeños impulsos y deriva | Permanecer en el agua |

Para probar variedad, elegir primero Planta, Funjiggo y Renacuajo. Comparten protocolo pero fuerzan tres locomociones. En una prueba ciega con nombres ocultos preguntar qué buscaba la criatura y qué cambió tras el gesto. Si se identifica solo el efecto brillante, reforzar la anticipación corporal antes de añadir partículas.

## Producción de arte y compatibilidad

Inspección local con `identify` de `frontend/public/recursos/imagenes/mascotas/`. Las celdas se deducen de la cuadrícula 3 × 3 de `Arte`. No son nueve fotogramas sucesivos.

| Archivo | Dimensiones | Celda | Transparencia | Bytes de archivo |
|---|---|---|---|---:|
| huevo.webp | 1254 × 1254 | 418 × 418 | Opaco | 237950 |
| cria.webp | 1260 × 1260 | 420 × 420 | Alfa | 359104 |
| juvenil.webp | 1260 × 1260 | 420 × 420 | Alfa | 413718 |
| adulto.webp | 1260 × 1260 | 420 × 420 | Alfa | 495592 |

Las cuatro superficies decodificadas equivaldrían a unos 24,2 MiB en RGBA de ocho bits, antes de copias, escalados o texturas GPU. Eso no mide la memoria real del navegador. Cargar la fase visible y, durante transición confirmada, la entrante. Liberar la anterior al terminar y compartir recursos entre miniaturas. El registro puede necesitar las cuatro hojas simultáneamente. Comparar ahí miniaturas independientes si la memoria lo justifica.

**Manifiesto versionado por etapa y aspecto.** Declarar versión, procedencia y permiso de uso, archivo, tamaño fuente, rectángulo de recorte, tamaño lógico sin recortar, desplazamiento del recorte, pivote de apoyo normalizado, orientación de referencia, escala, margen seguro, elipses de interacción, puntos de boca, cabeza y sombra, clips semánticos y respaldo. Verificar dimensiones y límites antes del dibujo. Para la hoja actual, columna igual al resto de dividir índice entre tres y fila igual a la parte entera de esa división. Multiplicar por el ancho de celda de la fase. Un PNG RGBA independiente usa todo el archivo como rectángulo. Si se recorta el margen transparente hay que restituir el desplazamiento original para evitar saltos.

**Fase provisional.** Pedir PNG sRGB con alfa limpio, sin sombra incrustada, escala de referencia y margen para la acción. Validar sobre blanco, negro y fondo del refugio para detectar halos. Mantener el huevo opaco actual en su medallón de incubadora hasta recibir un recorte auténtico. Evitar retirar colores por umbral. Usar imágenes estáticas para poses y dibujos separados para parpadeo, saludo o apoyo cuando estén disponibles. Evitar estirar una figura plana para fingir pasos. Sin ciclo de marcha, limitar el recorrido a movimientos compatibles con la pose. Sombras, huellas y reacción de hojas comunican peso. El nombre del archivo del huevo y las cargas previas no deben añadir pistas sobre la especie. El índice actual ya permite inferirla por correlación con otras hojas, así que el secreto fuerte requeriría otro contrato del servidor.

**Prueba de DragonBones separada y reversible.**

1. Seleccionar un esqueleto autorizado representativo, por ejemplo una criatura con patas y alas. Registrar versión del exportador, licencia de recursos y runtime, versión exacta y procedencia del paquete, mantenimiento, dependencias, compatibilidad ESM/Vite y soporte real en móviles. Nada de ello se ha verificado todavía. Si la licencia o compatibilidad quedan sin demostrar, conservar PNG.
2. Validar el conjunto de datos de esqueleto, descriptor de atlas y texturas como una unidad con versión coherente. Resolver armadura, ranuras, escala, eje Y, pivotes y mapa de clips de reposo, atención, afecto, alimentación, evolución y descanso. Si falta un clip, degradar a reposo o pose estática. Si falta la armadura, volver a PNG, al recorte WebP o al texto, en ese orden.
3. Importar el runtime solo para perfiles autorizados y visibles. Avanzarlo desde el mismo reloj. Desactivar su reloj autónomo. La trayectoria pertenece a la simulación y la animación se exporta en el sitio. Usar huesos para orientar mirada y marcar el contacto visual de boca y comida. Las marcas de clip pueden disparar efectos locales deduplicados por acción y ciclo. Nunca disparan POST ni modifican necesidades. Liberar armadura, reloj, escuchas y referencias a texturas al destruir la escena.
4. Reproducir idéntica traza con PNG y esqueleto. Exigir mismas decisiones, contactos lógicos y peticiones. Diferencia de punto de apoyo en reposo ≤2 % de la altura corporal, salvo flotantes con ancla propia. Forzar clip ausente, atlas incompatible, carga abortada y pérdida de contexto. Si WebGL es necesario, comprobar recuperación o degradación sin reiniciar el cuidado. Ante incompatibilidad sostenida, evaluar exportación previa de secuencias rasterizadas con derechos adecuados.

## Ensayos antes de ampliar alcance

- **Vertical mínimo futuro.** Huevo, eclosión y una criatura terrestre con recursos provisionales y respuestas simuladas. Una sesión con doble clic, respuesta tardía, cambio de usuario y retorno a taberna debe terminar sin estado cruzado. Ningún evento autónomo envía solicitudes de escritura.
- **Reproducción.** Misma versión, semilla y entradas por tick a 30, 60 y 120 cuadros/s. Comparar decisión exacta y posición con tolerancia de 0,01 unidades en checkpoints de igual tick. Verificar valores finitos, cotas, ausencia de doble aterrizaje y salida de estados temporales. Incluir un bloqueo de 2 s y pestaña oculta durante una hora con reloj falso.
- **Recursos.** Matriz de 36 combinaciones de índice y fase, más datos desconocidos, archivo truncado, inversión horizontal, escala 1× y 2× y cambio de orientación. Ninguna celda vecina visible. El entorno del huevo oculta datos específicos y la versión reducida sigue permitiendo todas las acciones.
- **Rendimiento objetivo.** En compilación de producción local, medir tras calentamiento durante 60 s con idéntica traza. Intervalo p95 entre cuadros ≤20 ms en PC a 60 Hz y ≤40 ms en móvil a 30 FPS. Coste JS del motor p95 ≤4 y ≤8 ms respectivamente. Respuesta visual local p95 ≤100 ms desde entrada, registrada aparte de la red. Empezar por limitar DPR a 2, reducir partículas y resolución, después bajar frecuencia de dibujo sin alterar los ticks. Al salir, cero bucles y listeners del visor activos. Comparar recursos retenidos tras veinte entradas y salidas.
- **Salida segura.** Escoger presentación por configuración de desarrollo con opción de volver al visor estático. Si falla el renderizador, el formulario, las acciones, el calendario y el registro siguen funcionando. La reversión del visor no necesita migraciones ni restaurar datos.

Para cada ensayo conservar en el informe versión del catálogo y del motor, perfil, semilla, secuencia, plataforma, tamaño, DPR, preferencia de movimiento y primer tick divergente. Usar únicamente datos sintéticos. Las capturas, mediciones y pruebas de percepción pertenecen a fases futuras.
