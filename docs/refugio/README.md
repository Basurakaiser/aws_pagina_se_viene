> **Desarrollo 0.2** · [Juego, memoria y mediciones](vida-qa.md) · [Especies y expresiones](arte02.md)

> **Versión vigente** · [Candidata 0.1 y pruebas](candidata-0.1.md) · [AWS, respaldo y recuperación](aws-0.1.md). El resto de este documento corresponde a la preproducción.

# Operación Refugio · Fase 0

**Recomendación de dirección** — Conservar la adopción, el calendario y la economía de Django. Transformar el visor en un hábitat interactivo que se pueda sustituir o apagar sin afectar el cuidado. Empezar por una eclosión de prueba y dos comportamientos opuestos. Ampliar a las nueve especies cuando se haya demostrado que el motor puede expresar ambas sin bifurcar el juego.

Base examinada `0632a8abf52b54acb01045e0bd0aeeb4e85f614b` en la rama aislada `work`. Esta entrega documenta resultados y decisiones propuestas. No incorpora lógica, arte, dependencias, cambios de esquema ni despliegues.

| Documento | Para qué usarlo |
|---|---|
| [Datos y contratos](datos.md) | Reconstruir las reglas actuales y proteger identidad, premios e historial |
| [Experimentos de caracterización](evidencia.md) | Repetir las mediciones de consultas, rachas, duplicados y concurrencia |
| [Dirección de juego y arte](diseno.md) | Producir la primera experiencia jugable y juzgar si cada criatura tiene carácter |
| [Arquitectura del motor](motor.md) | Elegir la tecnología, definir simulación, entradas, recursos y adaptadores |
| [Validación](pruebas.md) | Comparar cada cambio con la línea base y revisar escritorio y móvil |
| [Plan de producción](produccion.md) | Asignar trabajo, resolver riesgos, aceptar o revertir cada incremento |

## Mapa de integración

Se partió de 203 archivos versionados. La raíz contiene el proyecto Django y una SPA en `frontend/`. Hay una sola aplicación de dominio, `nucleo`. El inventario de Git incluye 109 archivos en `frontend/public`, 40 en `frontend/src` y 17 migraciones numeradas. No hay un servicio de simulación, biblioteca de juegos ni una canalización de CI versionada. El README describe un laboratorio de Quests y menciona `/api/misiones/`. Para caracterizar el juego mandan [las rutas actuales](../../mi_api/urls.py), los consumidores y las pruebas. Ese listado genérico no figura entre las rutas actuales.

| Límite | Recorrido observado | Implicación |
|---|---|---|
| Entrada | [Entrada.jsx](../../frontend/src/components/Entrada.jsx) → Google → [auth_google.py](../../nucleo/auth_google.py) → token de pestaña → [client.js](../../frontend/src/api/client.js) | La identificación visible persiste aparte. El motor nunca recibe token, correo ni acceso al almacenamiento de sesión. |
| Navegación | [App.jsx](../../frontend/src/App.jsx) controla pantalla, sala, personaje y Suspense. PC usa botón fijo, [TabernaMovil](../../frontend/src/components/TabernaMovil.jsx) cambia de pantalla y [CentroMando](../../frontend/src/components/CentroMando.jsx) abre el registro | Mantener las tres entradas, la vuelta al origen y la clave de montaje por pantalla y usuario. El cambio de pestaña de Kaiser también debe detener el visor. |
| Presentación | [RefugioMascotas.jsx](../../frontend/src/components/RefugioMascotas.jsx) reúne carga, formulario, registro, acciones, progreso y Arte. El efecto de 850 ms vuelve a montar Arte mediante una clave | Sustituir sólo el interior del hábitat. La reacción se convierte en evento. Remontar el motor en cada caricia perdería la trayectoria y el estado. |
| Persistencia | [models.py](../../nucleo/models.py) y [mascotas.py](../../nucleo/mascotas.py) exponen vistas DRF directas y un serializador de nombre. SQLite está configurado en [settings.py](../../mi_api/settings.py) | Mantener las transacciones cortas. Una sesión de juego sin cuidado ni edición genera cero escrituras. |
| Quests | `Etapa → CategoriaMision → Mision → EntregaMision`, relaciones en `dependencias.py`, revisión en `centro_mando.py` y `admin.py` | No reutilizar Etapa de proyecto para edad biológica ni crear una misión por interacción. Probar que siguen funcionando bloqueos y revisiones. |
| Proyecciones | [views.py](../../nucleo/views.py) alimenta NPC, Podio, registro móvil y GremioMensual. [notificaciones.py](../../nucleo/notificaciones.py) sirve el buzón común | Un premio afecta a varias pantallas. Comparar respuestas y orden visible. No emitir notificaciones por conductas efímeras. |
| Recursos | Vite copia `public` y carga componentes bajo demanda. CSS compartido en `index.css` y `GremioUI.css`. `main.jsx` activa StrictMode | Preservar carga diferida. Probar montaje doble, aislamiento de CSS y liberación de imágenes. El tamaño en disco de public (184 MiB con du) no representa transferencia inicial. |

El proxy de Vite para `/api` convive con una URL absoluta predeterminada en el cliente y en Entrada. En un teléfono, la dirección de loopback apunta al propio teléfono. Para pruebas futuras usar un origen de desarrollo controlado con proxy, configurar `VITE_API_URL` con ese origen sin sufijo /api ni barra final y aislar OAuth mediante un doble de pruebas. Verificar origen, solicitudes y ausencia de tráfico externo antes de probar en hardware. No exponer el servidor ni cambiar CORS en esta fase.

## Decisiones de fase 0

| ID | Decisión propuesta y razón | Señal para revisarla |
|---|---|---|
| D1 | Mantener las cinco operaciones existentes y derivar la edad del historial. Así se puede retroceder a la pantalla anterior sin convertir partidas. | Una nueva mecánica exige persistencia entre dispositivos. Hacer entonces una propuesta de datos separada. |
| D2 | Motor local determinista, una instancia visible, Canvas 2D y controles HTML. Las miniaturas permanecen estáticas. | Si falla el presupuesto de cuadro, perfilar primero dibujo, resolución y decodificación. Comparar otro renderizador con la misma traza. |
| D3 | Compatibilidad de lectura con WebP, incorporación gradual de PNG y prueba separada de DragonBones. | Sólo aceptar el nuevo runtime con exportación reproducible, licencia verificada, paridad funcional y coste medido. |
| D4 | Emociones y necesidades de sesión. Personalidad inicial por perfil de especie y variación acotada. | Si dos sesiones requieren memoria individual, diseñar identidad estable y consentimiento antes de guardar nada. |
| D5 | Proteger la sorpresa con presentación neutra y, en un cambio coordinado posterior, representación pública del huevo independiente de la especie. | La correspondencia atlas-especie ya es observable. Cerrar la filtración para clientes antiguos exige revisar el contrato y su prueba. |
| D6 | Premiar sólo el cuidado explícito confirmado. Mantener igualdad entre especies y accesos por botón, toque y teclado. | Cualquier modificación económica necesita simulación separada y autorización. |

## Resultado y límites

Pasaron 27 pruebas de Django, incluidas cuatro de mascotas, y la compilación del cliente. ESLint sigue fallando con 3468 errores y dos advertencias. Hay evidencia adicional de 32 768 historiales de racha y dos ráfagas de ocho peticiones. Estas mediciones caracterizan la implementación actual. No se evaluaron aún la jugabilidad de un motor nuevo, dispositivos físicos, Google real ni un esqueleto de DragonBones.

**Primer trabajo al autorizar la fase 1** — Congelar el contrato y las pruebas de conservación descritas en [producción](produccion.md). La primera demostración posterior deberá permitir observar, acariciar, cuidar y volver a entrar tras la eclosión, incluso si falla el arte.
