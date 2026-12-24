# Operación Refugio 0.1 · Candidata local congelada

**Decisión técnica** — Apta para revisión de lanzamiento tras pasar las pruebas locales descritas aquí. Sin publicación, fusión ni validación en AWS. Este informe prevalece sobre las decisiones provisionales de [fase 0](README.md) y los recuentos intermedios. El código de la candidata está en la rama aislada work, sobre 0632a8a. Identificar la revisión para entrega con `git rev-parse HEAD` en el commit de congelación.

**Pendiente de autorización y del entorno de destino** — Verificar infraestructura, procedimiento de mantenimiento, respaldo recuperable y titulares heredados. Probar OAuth y un teléfono real en preproducción. La guía de [AWS y recuperación](aws-0.1.md) asume una EC2 con proxy Nginx y SQLite local sobre EBS. No se ha inspeccionado la cuenta. Los bloques Bash pasaron comprobación sintáctica. Las operaciones de datos se ensayaron con bases temporales. Ni la configuración del servidor ni los certificados se han probado en AWS.

## Alcance de 0.1

- **Persistencia**. Django mantiene la adopción, propietario, especie, nombre, cuidados, evolución derivada, premios, notificaciones e intercambios. La migración 0018 añade un identificador de Google único y anulable y un historial de ofertas. No sustituye asignaciones. Las mascotas anteriores permanecen reservadas. Requieren verificación antes de que su titular pueda entrar. Ningún primer inicio de sesión puede apropiarse de ellas. [Instrucciones de vinculación](migracion.md).
- **Sorpresa**. Un PNG con alfa y una apariencia común para todos los huevos. La API devuelve null para especie, descripción, alimento y atlas hasta la eclosión, incluso al administrador del registro. La memoria, el comportamiento y los recursos solicitados durante incubación son independientes de la especie. Los datos vistos en versiones anteriores no se pueden retirar del conocimiento de un jugador. Con nueve especies únicas conocidas, conocer las otras ocho permite deducir la última por descarte. No se han ampliado los cupos.
- **Intercambio**. Requiere propuesta vigente y aceptación explícita del destinatario. Las dos criaturas por descubrir se intercambian. Cada persona conserva su ficha, nombre elegido, fecha de adopción, cuidados, titularidad y premios. Las propuestas incompatibles caducan al aceptar o eclosionar. Se puede cancelar o rechazar y consultar las últimas decisiones. Un UUID identifica la solicitud y una versión opaca detecta cambios en cualquiera de los dos huevos. No hay compraventa, rarezas ni ventajas.
- **Cuidado y crecimiento**. Calor o comida por botón o arrastre. Un cuidado por fecha de Santiago. Etapas a 3, 14 y 30 días acumulados. Un punto por siete consecutivos con separación mínima de siete días desde el premio anterior. No modifica el ganador mensual. El cliente concilia las respuestas perdidas mediante lectura, sin repetir automáticamente la escritura.
- **Juego**. Nueve perfiles, expresiones, caricias con la mano, levantar y soltar, tres juguetes y devoluciones. El visor admite teclado, puntero y movimiento reducido. La simulación se detiene al ocultarse o desmontarse. Se permite seguir cuidando si la ilustración no carga. El jugador puede recargarla.
- **Límites de persistencia**. El vínculo recreativo, los contadores de caricias, juegos y preferencias son locales al navegador y se guardan por clave opaca si existe almacenamiento. Pueden perderse al borrar datos o diferir entre dispositivos. La posición, el ánimo y la energía son de sesión. No intervienen en premios ni en la evolución. Las reglas y el historial son del servidor.

## Verificación final en desarrollo aislado

| Control | Resultado |
|---|---|
| Django, sistema y esquema | 51/51, sin omisiones. Incluye las 27 pruebas previas. La prueba histórica usa ahora un sujeto sintético en la sesión y añade aserción de atlas nulo. Cero incidencias y ninguna migración pendiente de generar |
| Migración y recuperación | Nueve expedientes en 0017, identidad no inferida, comparación de campos y relaciones en 0018. Respaldo y restauración sobre otra ruta, comprobaciones de integridad, conservación del estado posterior en el origen. El auxiliar de copia detectó un cambio provocado y rechazó sobrescribir una copia existente |
| Concurrencia | Siete escenarios con conexiones independientes, incluidos en la suite. Cinco repeticiones previas de las siete carreras, 35/35. [Detalles del laboratorio](auditoria.md) |
| Motor y presentación | 16/16 con Node en modo largo. 129 600 000 pasos de la matriz de perfiles y 72 576 000 de actividad de dos semanas. 4032 caricias, 3799 juegos con contacto, cero cuidados creados por la simulación. [Experimentos](simulacion.md) |
| Integración | Chromium 156, React compilado, servidor Django y SQLite temporal. Tres participantes sintéticos, acceso al registro, adopción, nombres, intercambio, eclosión y repetición sin duplicar. Solo proveedor de Google y calendario sustituidos. [Método](integracion.md) |
| Cliente | Build correcto. Fragmento diferido JS de Refugio 36,86 kB, 15,06 kB gzip, sin imágenes. ESLint de archivos propios sin diagnósticos. El global devuelve 1 con exactamente los 3468 errores y dos advertencias anteriores. Coinciden archivo, gravedad, regla, línea, columna, mensaje y multiplicidad |
| Navegador | Prueba de gestos con datos simulados, ratón a 1366×900 y tacto emulado a 390×844. Se revisaron 19 anchos de 320 a 1920, incluido 844×390, sin desbordamiento horizontal. Se probaron soltar fuera del objetivo, pérdida de respuesta, recurso averiado, nombre largo, modo reducido, recompensas y cierre. Se generaron las 36 vistas de etapa e índice |
| Rendimiento | En la iteración de estabilización, tres rondas de 60 s por perfil tras 10 s de calentamiento y 50 cierres por perfil. Sin dibujo detectado tras cerrar. PC 59,87–59,99 FPS, peor intervalo p95 17,7 ms, coste JS p95 máximo 0,7 ms. Móvil emulado 59,85–59,99 FPS, 17,9 ms y 0,5 ms. Respuesta al dibujo p95 ≤ 3,1 ms en el ensayo de juguetes. Los datos miden llamadas de Canvas en Chromium sin pantalla. No incluyen latencia de pantalla física ni acreditan batería o temperatura |

## Ocho revisiones efectuadas

| Revisión | Ajuste y verificación |
|---|---|
| Juego | El juguete aparecía encima del cuerpo. Ahora parte de un lateral o se arrastra. Las devoluciones requieren contacto previo. Tres devoluciones por especie siguen contabilizando una sola partida |
| Personalidad | LAGarto se dirigía hacia el estímulo que debía evitar. Se corrigió la dirección. 100 pares de ensayos distinguieron acercamiento y retirada |
| Arte e interfaz | Se sustituyó el huevo opaco, se añadieron cinco fondos originales, detalles por hábitat y expresiones. Se revisaron la lámina de especies, capturas de juego y calendario |
| Movimiento | Ajustes de apoyo por ilustración y respuesta al impacto. En 100 sueltas, salto máximo por paso p95 de 14,1 unidades frente a 271 de reposición instantánea |
| Móvil | El límite de 160 pasos dejaba 151 de 1000 juegos reducidos sin contacto. Se avanzó hasta el primer contacto con tope de 720. 1000/1000 en el ensayo. Probados caricias separadas, arrastre, cancelación fuera del objetivo y devolución |
| Datos y seguridad | Bloqueo de reclamación por alias, caducidad de oferta, validación de catálogo y transacción del registro. Verificados conflictos, carrera por el último huevo y reversión ante errores |
| Rendimiento | Se corrigió la medición que sumaba dibujos inmediatos al contador de cuadros. La segunda serie cuenta solo dibujos del reloj y calcula la frecuencia entre el primer y último cuadro |
| Mantenimiento | Separación de simulación, presentación, reloj y datos. La confirmación de cuidado se consume una vez. Pruebas de recurso faltante, montaje repetido y adaptador de esqueleto simulado |

## Evidencia visual

[Incubación en PC](evidencia/huevo-pc.jpg) · [Eclosión en PC](evidencia/eclosion-pc.jpg) · [Juego en PC](evidencia/juego-pc.jpg) · [Incubación móvil](evidencia/huevo-movil.jpg) · [Eclosión móvil](evidencia/eclosion-movil.jpg) · [Juego móvil](evidencia/juego-movil.jpg) · [Nueve especies y tres etapas](evidencia/catalogo.jpg)

El catálogo compone capturas de la prueba visual. Los fondos y el huevo son recursos generados para esta entrega. Las criaturas proceden de las ilustraciones del repositorio. Los nombres, días y semanas de las capturas son ejemplos sintéticos independientes. La verificación de la economía usa la suite Django.

## Reproducir

En la raíz de este entorno de desarrollo, con las dependencias ya instaladas. Para la prueba de navegador se necesita Playwright en el Python del sistema y Chromium en PATH. Los laboratorios no leen .env de producción. En la compilación manual usar un checkout de desarrollo sin archivos .env locales.

```bash
/workspace/quests-env/bin/python -I scripts/refugio_qa.py
python -I scripts/refugio_integracion.py
python -I scripts/refugio_visual.py
# Medición extensa y 50 cierres por perfil
python -I scripts/refugio_visual.py --long
cd frontend
REFUGIO_LONG=1 node --test tests/*.mjs
./node_modules/.bin/eslint src/refugio src/components/RefugioMascotas.jsx src/api/client.js tests
npm run build
npm run lint
```

## Reservado para 0.2

Conservar el núcleo y el adaptador opcional de [armaduras](../../frontend/src/refugio/rig.js). Se probó con dobles, sin instalar DragonBones ni habilitarlo en la interfaz. Evaluar exportación y licencia al recibir un esqueleto autorizado. Pendientes también memoria compartida entre dispositivos, pruebas perceptivas con jugadores y ensayos térmicos de 15 minutos en hardware. Mantener el cupo actual. Si aumenta el gremio, estudiar nuevas especies con las mismas reglas o una lista de espera antes de cambiar cualquier restricción.

No se ha ejecutado ninguna operación sobre datos reales. La revisión de navegadores físicos, identidad real y publicación sigue pendiente.
