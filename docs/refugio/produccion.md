# Plan de producción y continuidad

**Estado de salida de fase 0** — Investigación y línea base terminadas. Implementación pendiente de autorización. El alcance de esta operación es desarrollo aislado. Quedan fuera credenciales reales, bases de usuarios, AWS, publicación, integración con main y cambios de economía. Los ciclos futuros se describen para planificar el trabajo. No se ha programado ninguna ejecución en segundo plano.

## Secuencia de entregas

Cada fila puede ocupar varias iteraciones. El orden sigue las dependencias. No fijar fechas antes de medir la primera entrega. En cada ciclo debe poder demostrarse una mejora observable o una reducción verificable de riesgo.

| Ciclo | Responsable y trabajo acotado | Evidencia necesaria para avanzar |
|---|---|---|
| 1A · Conservación | Datos y QA. Crear laboratorios de BD temporal con guardia de ruta, inventario de campos y escenarios de [datos](datos.md). Convertir [los ensayos](evidencia.md) en regresiones repetibles | 27 pruebas originales siguen pasando. Comparación sin diferencias tras restauración sintética. Carreras por último huevo, día 14 simultáneo, fallo de avisos y medianoche sin efectos extra. Confirmar autorización de cada operación |
| 1B · Referencia de experiencia | Cliente y QA. En paralelo con 1A, preparar dobles de red basados en respuestas verificadas, capturas del visor actual, pruebas de entrada, registro, vuelta y control de solicitudes | Circulación completa PC y móvil en navegador de prueba sin red exterior. Guardar imágenes del estado previo, tiempos y lista de barreras de accesibilidad. Agotar y revocar una sesión sin mezclar identidades |
| 2 · Primera escena | Motor y cliente. Conservar visor anterior seleccionable. Usar el adaptador y una luz interactiva, huevo y Funjiggo. Empezar con WebP y un PNG autorizado de prueba. Separar el cambio de pose del montaje | Demostración de dos días acumulados a tres, caricia sin escritura, confirmación perdida, recarga, fallo de textura, reducción de movimiento y retorno al visor anterior. Sin cambios de esquema. Un mismo guion produce las mismas decisiones con y sin dibujo |
| 3 · Carácter | Diseño y motor. Añadir Planta como contraste anclado, luego Renacuajo para el agua. Ensayar necesidades, utilidad y recuperación con estímulos idénticos | Superar simulación corta y larga, explicación de decisiones y prueba de reconocimiento de [diseño](diseno.md). Ajustar el perfil si la conducta resulta ilegible. El cuidado sigue accesible durante el descanso |
| 4 · Catálogo | Arte y cliente. Extender a las seis especies restantes por familias de movimiento. Revisar las cuatro etapas y los estados del registro con Kaiser | 36 combinaciones verificadas, recursos ausentes y perfiles desconocidos con salida visible. Verificar día 14 con dos mensajes y día 30 sin reinicio. Revalidar rankings, NPC, buzón y tabernas |
| 5 · DragonBones | Integración artística en rama de desarrollo aislada tras obtener una muestra con derechos. Probar un personaje y el mismo guion que con PNG | Registrar compatibilidad y coste según [motor](motor.md). Dictamen de adoptar, posponer o descartar. Si no hay muestra, mantener PNG y marcar evaluación pendiente. La aceptación del motor base es independiente |
| 6 · Estabilización | Revisor independiente y dirección. Repetir regresión completa, fallos de recursos, pruebas de usuarios y sesiones sostenidas | Comparación con 1B, informe de PC y hardware móvil, lista de defectos residuales, reversión verificada. Sin equipo físico clasificar como validación parcial. Finalizar con demostración local y expediente para revisión |

### Primer incremento listo para asignar

1. **D-01** — Extender las pruebas de `nucleo/test_mascotas.py` en un módulo de laboratorio separado. Congelar calendario y construir nueve casos con los recuentos de [datos](datos.md). Emitir registros esperados de las cinco rutas. Usar alias sintéticos admitidos por las pruebas y ningún identificador de cuenta real.
2. **Q-01** — Reproducir las dos ráfagas de ocho peticiones, verificar destinatarios individuales y provocar una excepción en el segundo aviso del día 14. Antes y después comparar por clave los conjuntos de filas. La revisión global también debe deshacerse si falla la transacción.
3. **C-01** — Con el contrato de D-01, probar la pantalla sin modificarla. Registrar GET lento seguido de mutación, sesión vencida con 403 y doble pestaña. Si la referencia falla, adjuntar caso mínimo, impacto y comportamiento esperado. Evitar convertir el defecto en requisito del nuevo motor.
4. **A-01** — Catalogar pivotes, límites y márgenes de las cuatro hojas. Aprobar un PNG de prueba y un tablero de eclosión en movimiento normal y reducido. Si falta permiso de uso, continuar las pruebas geométricas con siluetas sintéticas.
5. **R-01** — Un revisor distinto del autor compara resultados y diffs con la referencia. Aprobar el inicio de la escena sólo con los contratos de datos y la referencia del cliente reproducibles. Una solicitud de modificación de reglas de cuidado o de identidad vuelve a dirección antes de iniciar trabajo dependiente.

## Reparto autónomo y controles

En esta fase se delegaron tres investigaciones especializadas, datos, motor y pruebas. Dirección revisó los cruces entre ellas y ejecutó caracterizaciones adicionales. Para ciclos futuros, usar hasta tres frentes simultáneos cuando haya capacidad, con un integrador responsable de contratos, dependencias y aceptación. Si no hay subagentes, ejecutar secuencialmente y separar la revisión de la autoría.

- **Datos** controla ensayos del servidor, casos sintéticos y conservación. Cualquier ampliación del esquema requiere una decisión explícita previa. Entrega DTO de referencia para el cliente.
- **Motor y arte** controla sólo núcleo, catálogo y adaptadores. Entrega trazas por tick, límites de entrada y lista de recursos. Sin acceso a transportes autenticados.
- **Cliente y QA** controla pruebas de componentes, navegación y capturas. El integrador asigna una sola persona a cada archivo compartido, especialmente App, RefugioMascotas y client. Al cerrar un ciclo intercambiar revisores y ejecutar de nuevo las verificaciones críticas.
- **Dirección** revisa hipótesis y acepta una única variante por defecto. Sólo este frente coordina manifiestos y lockfiles y registra cambios de contrato. Usar el checkout aislado existente, sin worktrees adicionales salvo petición expresa. Cada laboratorio usa una ruta temporal distinta para base, salidas y registros.

### Protocolo de un ciclo

1. Recuperar último informe, revisión Git, cambios locales y deuda conocida. Verificar que el entorno no carga credenciales ni apunta a una BD existente. Si hay duda, detener las escrituras y continuar revisión estática.
2. Escoger el riesgo de mayor impacto pendiente. Escribir hipótesis, escenario mínimo, métrica, tolerancia y mecanismo de reversión antes del cambio. Reservar archivos y comunicar contratos a los otros frentes.
3. Ejecutar la referencia. Contrastar una sola variable por experimento con el mismo guion, semilla, recursos y dispositivo. Repetir tres veces los ensayos de tiempo. Conservar resultados desfavorables.
4. Ejecutar regresión de área, controles comunes y simulación corta. Al integrar, ejecutar las verificaciones P0 y la matriz visual aplicable. Antes de ampliar catálogo, exigir simulación prolongada y revisión humana del movimiento.
5. Si falla, reducir al primer tick, petición o cambio de estado divergente. Clasificar si el defecto es previo, introducido o ambiental. Tras dos variantes sin mejora, revisar la hipótesis y reducir alcance experimental, sin bajar criterios para declarar éxito.
6. Archivar evidencia, actualizar decisiones y riesgos, dejar la siguiente tarea verificable. En una nueva sesión revalidar el estado local y reiniciar únicamente servicios de prueba. Ningún proceso vivo sirve como prueba de continuidad.

## Criterios globales de aceptación

| ID | Condición de cierre | Si falla |
|---|---|---|
| AC1 · Integridad | Cero cambios no previstos en identidad, especie, fecha de adopción, cuidados, nombres, premios y lectura de avisos. Coinciden rankings y proyecciones esperados con reloj fijo | Bloquear integración. Conservar el laboratorio para diagnóstico. No borrar ni recalcular historial |
| AC2 · Autoridad | Cero escrituras autónomas. Cuidado y premio únicos por día. El alias mostrado no otorga permisos. Ante solicitud incierta releer y exigir nueva intención si cambió el día | Desactivar la ruta experimental. Auditar el registro de solicitudes y volver al contrato vigente |
| AC3 · Continuidad | Montar y desmontar 50 veces, con medición intermedia a 20. Cero bucles, punteros capturados o listeners del visor tras salir. Sin crecimiento sostenido de recursos retenidos | Revisar destrucción, cargas pendientes y caché. Reducir a retrato estático |
| AC4 · Jugabilidad | En todas las etapas se puede cuidar por botón con teclado y tacto, reconocer si el cuidado se guardó, cambiar nombre y regresar. Controles disponibles sin animación. Superar ensayo de legibilidad | Revisar señales y tiempos. No compensar añadiendo más indicadores o estímulos sin volver a probar |
| AC5 · Coste | Aplicar los presupuestos p95 del motor y comparar carga fría con la referencia de 1B. No cargar runtime esquelético en Entrada, Taberna ni registro estático. Sin peticiones por cuadro | Perfilar y degradar efectos. Si persiste, mantener el adaptador anterior |
| AC6 · Calidad | Suite original y nueva sin fallos introducidos, compilación correcta, sin diagnósticos adicionales de ESLint por archivo y regla. Cada excepción previa lleva evidencia. Diferencias visuales revisadas | Separar saneamiento heredado. No silenciar reglas ni renovar capturas automáticamente |
| AC7 · Reversibilidad | Abrir el visor antiguo con los datos sintéticos recién modificados por el nuevo y viceversa. Falla de PNG, esqueleto o contexto conserva controles y progreso | Bloquear el cambio de visor por defecto hasta tener retorno comprobado |

**Tratamiento de incidentes.** Al detectar posible pérdida, duplicación o mezcla de identidad, detener inmediatamente el experimento afectado. Congelar evidencias sintéticas, reconstruir el orden de solicitudes y comprobar el resultado persistido. Desactivar el nuevo visor y verificar el anterior sobre el mismo estado. Restaurar copias sólo en un destino temporal separado para comparar. No compensar un incidente con escrituras manuales ni revertir migraciones destructivas.

### Registro persistente sugerido para cada iteración

Guardar un informe breve bajo `docs/refugio/ciclos/` con identificador, revisión inicial y final, responsable y revisor, hipótesis, archivos tocados, riesgos y decisión. Incluir versiones, órdenes, códigos de salida, pruebas ejecutadas y omitidas, escenario, semillas, resultados por dispositivo, enlaces relativos a evidencia autorizada y siguiente paso. No guardar tokens, cuentas, perfiles reales, volcados de bases ni capturas que incluyan personas identificables. Un resultado pendiente de hardware o de derechos artísticos debe permanecer visible en el siguiente informe.

**Punto de reanudación actual** — Fase 0, revisión 0632a8a. Próximas tareas D-01 y A-01. Q-01 y C-01 usan la caracterización como referencia. No hay funcionalidades nuevas que retirar ni migraciones que revertir.
