# Refugio · Prueba de navegador con Django y SQLite

**Alcance.** La [prueba reutilizable](../../scripts/refugio_integracion.py) compila React con Vite, sirve la aplicación mediante WhiteNoise y Django en el mismo origen local, y usa Chromium sin interfaz para entrar por la puerta de la taberna. Las solicitudes HTTP de la aplicación pasan por las vistas, serializadores, firma de sesión, permisos y transacciones del proyecto. No se sustituyen las respuestas de la API.

Desde la raíz, con las dependencias ya instaladas en `frontend/node_modules` y `/workspace/quests-env`, ejecutar el siguiente comando con el Python del sistema que incluye Playwright.

```bash
python -I scripts/refugio_integracion.py
```

El ejecutor de esta nube usa Playwright 1.62.0 y Chromium 156.0.8078.79 en `/usr/bin/chromium`. El proceso hijo usa el entorno Python de Django, crea una clave efímera y un directorio temporal nuevo, aplica migraciones al archivo SQLite de ese directorio y compila allí los recursos. Comprueba la ruta de la base antes de migrar. La comprobación independiente de filas abre SQLite en modo solo lectura. El servidor se enlaza a 127.0.0.1 en un puerto asignado por el sistema y se detiene al terminar. No se carga dotenv con Python ni con Vite y los contextos de navegador bloquean peticiones fuera del origen del laboratorio.

## Escenario observado

| Paso | Comprobaciones |
|---|---|
| Entrada de tres participantes | Tres contextos separados con identidades ficticias autorizadas. Lea y Kaiser usan 1366×768. Kano usa 390×844 con capacidad táctil habilitada y la ruta de TabernaMovil. |
| Adopción y nombre | Dos respuestas 201, especies distintas en SQLite y nombres Brisa y Luna elegidos desde la interfaz. En cada respuesta de huevo se comprueba que atlas, especie, descripción y alimento sean nulos. |
| Registro | Lea y Kano no ven el control administrativo. La solicitud directa de Lea recibe el **403 esperado**, que figura en el registro de Django. Kaiser abre el registro con 200. Los dos huevos ocultan identidad de especie, sujeto de Google y memoria privada. |
| Propuesta | Pulsar Proponer no crea una fila. Al confirmar, se crea una sola pendiente con 201. Kano abre Aceptar y las especies permanecen intactas hasta confirmar. |
| Consentimiento | Kano confirma. SQLite muestra una operación aceptada, con las dos especies permutadas y los nombres vinculados a sus propietarios originales. Lea actualiza y ve la aceptación en su historial. |
| Incubación | Se avanza la fecha de cuidado al 1, 2 y 3 de diciembre de 2026. Tres pulsaciones válidas en Incubar, una por día. El botón de cuidado queda deshabilitado tras cada una. Se observa el uso de incubacion.png y se comprueba que no se solicite ningún atlas de crecimiento antes del tercer cuidado. |
| Eclosión | El servidor, el mensaje de Kano y el registro de Kaiser muestran la especie recibida por Kano. Su índice coincide con la entrada del catálogo correspondiente a la especie que antes tenía Lea. Se solicita cria.webp, desaparece el intercambio y se habilita el juego. Lea aún tiene un huevo. |
| Repetición y economía | Se repite el último POST con la sesión de Kano. La respuesta conserva la mascota sin otorgar otro cuidado o premio. SQLite confirma tres fechas únicas de Kano, cero premios y dos destinatarios de evolución, Kaiser y Kano. |

Para aceptar la ejecución se exige salida 0, los tres mensajes de verificación y ausencia de excepciones JavaScript, errores HTTP de servidor y fallos de descarga de ilustraciones del refugio. El sorteo es el de la aplicación. La comparación usa las especies asignadas en cada ejecución.

## Límites

El laboratorio sustituye el SDK de Google en el contexto del navegador y la verificación remota del proveedor dentro del proceso temporal. El formulario de entrada y el endpoint de sesión se ejecutan de verdad con alias sintéticos de `example.invalid`. También se controla la función que determina la fecha chilena del cuidado para poder avanzar tres días sin esperar. Los ensayos del [laboratorio del servidor](auditoria.md) verifican aparte los cambios de horario con instantes UTC y la concurrencia.

Esta ejecución usa un único origen y un servidor WSGI local secuencial. No acredita OAuth externo, CORS entre dos orígenes, condiciones de red móvil, Safari ni dispositivos físicos. El tamaño táctil es una emulación y las acciones de esta prueba usan clics de Playwright. La calidad gráfica y los gestos requieren revisión separada.
