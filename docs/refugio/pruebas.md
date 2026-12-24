# Operación Refugio · Línea base y plan de validación

## Evidencia ejecutada en fase 0

Referencia Git `0632a8abf52b54acb01045e0bd0aeeb4e85f614b`, rama local `work`. Python 3.12.14, Django 4.2.30, DRF 3.16.1, SQLite 3.53.1. Node 24.22.3, npm 11.19.1, React 19.3.0, Vite 8.3.1, ESLint 10.11.0. Se reutilizaron las dependencias de desarrollo instaladas. Los procesos de comprobación se ejecutaron con entorno vacío salvo las variables indicadas abajo. Django creó y destruyó `file:memorydb_default?mode=memory&cache=shared`. No se consultó la base del proyecto.

| Comprobación | Resultado observado | Qué demuestra |
|---|---|---|
| Django `check` | 0 incidencias, 0 silenciadas | Configuración de prueba válida |
| `makemigrations --check --dry-run` | No changes detected | Coherencia entre modelos y migraciones en Git, sin comprobar bases externas |
| `test -v 2` | 27 encontradas, 27 OK, 0 omitidas, 1,741 s de pruebas | Regresión de servidor con migraciones sobre una base vacía |
| `npm run build` | Salida 0, 50 módulos, 2,69 s | Compila. El aviso sobre salida temporal fuera de la raíz es deliberado |
| `npm run lint` | **Salida 1**, 21 archivos analizados, 4 con diagnósticos | 3468 errores y 2 advertencias heredados |

Referencia de tamaño de Vite en kB decimales, sin incluir imágenes ni dependencias compartidas. El módulo diferido RefugioMascotas pesa 9,54 JS y 7,34 CSS, comprimidos con gzip 3,27 y 2,39. El JS de entrada pesa 235,94 y 74,42 comprimido. Medir la suma de los recursos que se descargan en una visita fría al refugio para que dividir un paquete en varios no oculte su coste.

### Deuda de ESLint

Cantidades en `frontend/src/components/`. Cada columna corresponde a una regla. Las tres de React llevan el prefijo `react-hooks/`. Solo la última es advertencia.

| Archivo | no-irregular-whitespace | static-components | set-state-in-effect | no-unused-vars | exhaustive-deps |
|---|---:|---:|---:|---:|---:|
| Taberna.jsx | 3450 | 9 | 0 | 1 | 1 |
| Entrada.jsx | 0 | 0 | 1 | 1 | 1 |
| NPC/NPC.jsx | 0 | 0 | 3 | 2 | 0 |
| QuestActiva.jsx | 0 | 0 | 1 | 0 | 0 |
| Total | 3450 | 9 | 5 | 4 | 2 |

Se contaron 3450 caracteres U+00A0 en Taberna.jsx. RefugioMascotas.jsx, App.jsx, TabernaMovil.jsx y api/client.js no presentan diagnósticos. La configuración analiza JS/JSX, excluye dist y no evalúa CSS. Mantener el resultado global visible. En cada cambio volver a generar JSON en la referencia y el candidato con las mismas versiones, comparar por archivo, regla, gravedad, mensaje y fragmento afectado, respetando multiplicidad. Inspeccionar manualmente líneas movidas. Bloquear diagnósticos nuevos aunque baje el total. Tratar la limpieza de Taberna como cambio independiente y no alterar reglas para obtener un resultado verde.

### Reproducción desde la raíz del repositorio

Bash, con el entorno virtual y node_modules del entorno preparado. Usar un directorio temporal nuevo por ejecución. El último comando debe reflejar el fallo de lint. Si hay ficheros locales de Vite, detenerse y repetir en una copia temporal del código exclusivamente versionado con las dependencias del lockfile.

```bash
set -eu
t=$(mktemp -d)
echo "$t"
cat > "$t/refugio_qa.py" <<'PY'
from mi_api.settings import *
DATABASES = {"default": {"ENGINE":"django.db.backends.sqlite3", "NAME":":memory:", "TEST":{"NAME":":memory:"}}}
PY
qa() {
  env -i PATH="$PATH" HOME="$t" PYTHONPATH="$t" PYTHON_DOTENV_DISABLED=1 DJANGO_SETTINGS_MODULE=refugio_qa /workspace/quests-env/bin/python -B "$@"
}
qa -c 'import dotenv.main; assert dotenv.main._load_dotenv_disabled()'
qa manage.py check
qa manage.py test -v 2
qa manage.py makemigrations --check --dry-run
cd frontend
test -z "$(find . -maxdepth 1 -name '.env*' -print -quit)"
env -i PATH="$PATH" HOME="$t" npm run build -- --outDir "$t/dist"
env -i PATH="$PATH" HOME="$t" npm run lint -- --format json --output-file "$t/lint.json"
```

Para obtener la distribución en la misma sesión, ejecutar por separado tras recoger el código de salida.

```bash
node -e 'for(const f of require(process.argv[1])) if(f.messages.length) console.log(f.filePath, Object.entries(Object.groupBy(f.messages,m=>[m.ruleId,m.severity].join("/"))).map(([k,v])=>[k,v.length]))' "$t/lint.json"
```

### Qué cubren las pruebas existentes

- `nucleo/test_mascotas.py` tiene cuatro pruebas. Validan sorteo sin elección ni repeticiones, adopción repetida, restricción del registro, doble cuidado secuencial durante 30 días, cuatro premios, tres evoluciones, omisión de un día, separación de integrantes, nombre y clasificación. Comprueban una parte de los avisos de Lea. Usan cuentas sintéticas con `example.invalid`, firma de Django de prueba y sustitución de `dia_chile`.
- Las otras 23 cubren centro de mando (4), dependencias (6), notificaciones (5), clasificación mensual y acceso (5), quests y personaje (3). Conservarlas completas porque una mascota contribuye al histórico y comparte identidad y notificaciones con estas vistas.
- No existe script de prueba de interfaz en `frontend/package.json`. No se ejecutaron pruebas de navegador, autenticación real, capturas, simulaciones ni mediciones de fluidez. Las siguientes secciones son propuestas pendientes de implementación. La cobertura de ramas y los tiempos de renderizado actuales son desconocidos.

## Matriz de regresión para los próximos ciclos

| Prioridad y área | Escenario reproducible | Condición para aceptar |
|---|---|---|
| P0 · Migración | Con MigrationExecutor crear 0016 vacío, pasar a 0017, cargar por separado una base sintética en 0017 con las nueve especies, etapas mixtas, huecos, nombres Unicode y premios. Migrar a la versión candidata, reabrir con el cliente anterior y ensayar restauración en otra base efímera | Comparar por clave todas las columnas antiguas, relaciones, conjuntos de fechas, avisos y rankings antes y después. Sin mascotas reasignadas, avisos regenerados ni puntos perdidos. Si la reversión borra campos nuevos, comprobar restauración completa desde la copia de ensayo |
| P0 · Escrituras | TransactionTestCase, conexiones separadas y barrera de inicio en SQLite temporal **de prueba** para reproducir bloqueo de archivo. Probar dos adopciones del mismo miembro, dos aspirantes a la última especie y cuidados simultáneos al día 7. Incluir primer acceso sin fila de control, error inyectado al guardar avisos y respuesta perdida después de confirmar | Una especie por dueño, una fila por pareja mascota y fecha para cuidado y premio, un aviso por destinatario y evento, 409 al agotarse, rollback total ante fallo interno. Registrar bloqueos y 5xx como fallos aunque los datos queden íntegros |
| P0 · Calendario | Simular instantes UTC que rodeen la medianoche de Santiago, cambios de horario según zoneinfo, fin de mes y año, 29 de febrero y pestaña abierta toda la noche. Probar 2→3, 13→14, 29→30 y días 6/7/8/14 de racha. Repetir con husos distintos del navegador | La fecha del servidor manda. Crecimiento acumulativo, racha reiniciable, premio separado al menos siete fechas del anterior. Comparar avance, semana y botón de cuidado al recuperar foco. El premio del día 14 puede coincidir con una evolución |
| P0 · Autorización | Probar las cinco rutas en mi_api/urls.py para anónimo, miembro, Kaiser y miembro revocado. Datos de identidad simulados. Cambiar usuario con peticiones pendientes. Enviar propietario o fecha al cuidado. Probar nombre vacío, espacios, 32/33 caracteres y texto con marcado | Sin fuga de registro ni persistencia ajena. Denegación sin efectos, texto escapado, ningún estado tardío de otra cuenta. Distinguir ocultar el nombre de especie de ocultar su identidad, hoy inferible por atlas |
| P0 · Economía | Generar mismas quests aprobadas y cambiar solo los premios de mascota con fechas dentro y fuera del mes. Simular también adopción y premio de Kaiser | Histórico suma ambos conceptos. El ganador mensual se decide solo por quests. Avisos al dueño y Kaiser una sola vez si coinciden |
| P1 · UI y red | Probar obtener, adoptar, cuidar, nombrar y registro mediante mascotasApi. Retrasar y reordenar respuestas, 403/409/500, desconexión y actualización. Intercalar caricias y doble clic | Mensajes y botones reflejan el estado confirmado. Ante resultado incierto consultar de nuevo antes de repetir. Una caricia local no hace POST. Un fallo de imagen no bloquea el formulario |
| P1 · Ciclo de vida | StrictMode de main.jsx, alternar compañero y registro, cambiar usuario, volver a taberna y desmontar 50 veces | Una sola simulación visible, ninguna tras salir, sin crecimiento de listeners, temporizadores, texturas o contextos retenidos. Verificar que el cambio de clave de Arte al reaccionar no reinicie el mundo |

Separar pruebas rápidas del motor con Vitest, componentes con Testing Library y navegadores con Playwright. Evaluar su compatibilidad con Vite y Node antes de añadir dependencias. Para UI aislada interceptar peticiones con respuestas derivadas del cliente Django de prueba. Para integración completa usar un servidor de pruebas local con base desechable y sustituir únicamente el proveedor de identidad dentro del entorno de pruebas. El flujo de Entrada.jsx requiere inicialización y callback de Google, además del usuario local. Simular ambos desde el navegador de prueba, con el servidor verificando una identidad sintética. Bloquear toda conexión externa. No introducir accesos alternativos en la aplicación distribuible.

## Simulación y evaluación del comportamiento

1. Guardar versión de reglas, semilla, instante inicial, perfil, dimensiones lógicas y eventos ordenados por paso. Separar la aleatoriedad de la animación de la elección de conducta. No modificar la selección de especie del servidor. Reproducir un fallo desde su registro y reducirlo hasta el primer paso divergente.
2. Por cambio ejecutar las nueve especies por cuatro etapas con tres semillas fijas durante 60 segundos simulados por caso. Repetir la misma secuencia con render a 30/60/120 Hz y sin render. Comparar estado lógico por paso, decisiones y contadores exactamente bajo el mismo motor. Entre plataformas comparar posiciones con tolerancia inicial de 0,5 píxel lógico. Probar aparte pérdida de cuadros y suspensión, donde se permite descartar tiempo visual.
3. En ciclos largos ampliar a 100 semillas por especie y etapa durante 10 minutos simulados, por lotes y sin GPU. Para horas o días avanzar el reloj de necesidades por eventos, comparando con pasos pequeños en intervalos cortos. Casos de 1 h, 24 h y 30 días ausente. Prohibir ráfagas al reconectar, puntos automáticos y retrocesos de etapa.
4. Entradas adversas incluyen toque mantenido, liberación fuera del hábitat, cancelación del puntero, dos dedos, desplazamiento vertical, rotación, contacto con esquinas y objetivo inalcanzable. Exigir valores finitos dentro de dominio, restitución sin energía creciente en reposo, recuperación tras cancelación y cero criaturas irrecuperables fuera del área. El huevo no camina ni ejecuta acciones de adulto.
5. Medir tiempo en cada estado, latencia a estímulo, repeticiones, interrupciones, transiciones por minuto y tiempo de recuperación. Marcar cambios de ida y vuelta tres veces en dos segundos y acciones que superen su duración máxima sin salida válida. Revisar bucles deliberados de sueño por separado. Comparar perfiles con semillas emparejadas y mismo entorno. Por ejemplo, ante un objeto nuevo, comprobar que el perfil curioso se aproxima antes que el cauteloso en al menos 70 de 100 pares como hipótesis inicial. Si fracasa, revisar la legibilidad de la personalidad antes de endurecer umbrales.

## Revisión visual, accesibilidad y rendimiento

- **Rutas reales.** Desde Taberna en escritorio usar el botón de App.jsx y en móvil el de TabernaMovil.jsx. Probar también CentroMando → registro → volver con Kaiser. App.jsx elige móvil hasta 900 px o hasta 1100 px sin hover. RefugioMascotas.css cambia a una columna a 720 px. Revisar 719/720/721, 899/900/901 y 1099/1100/1101 px con y sin hover, incluyendo rotación en sesión.
- **Matriz.** Capturas principales a 1366×768 y 1920×1080 con ratón y teclado, 360×800 y 390×844 táctiles, 844×390 horizontal y 768×1024 tableta. Chromium, Firefox y WebKit con fuentes, escala y navegador fijados por plataforma. Confirmar al final en Android Chrome de gama media e iOS Safari reales. Si falta hardware dejar explícitamente pendiente la certificación.
- **Estados.** Antes de renovar, congelar referencias con datos falsos sin mascota, agotado, incubación, eclosión, cría, juvenil, adulto, día de premio, error, nombre de 32 caracteres y registro completo. Para arte nuevo generar una lámina de 36 combinaciones sobre claro, oscuro y damero. Contrastar atlas, PNG y adaptador esquelético en anclaje al suelo, recorte, halo, escala, orientación, sombra y zonas de toque. Probar textura ausente, atlas inválido y pérdida del contexto.
- **Comparación.** Fijar reloj, semilla y paso, esperar fuentes e imágenes decodificadas. Conservar original, candidata y diferencia por navegador. Investigar inicialmente más de 0,2 % de píxeles distintos en la región del refugio y cualquier cambio en texto crítico o controles. Jamás actualizar automáticamente la referencia. Revisar además clips de 15 s a velocidad normal y lenta para detectar deslizamientos, saltos de pose o reacciones ilegibles.
- **Accesibilidad.** Navegar sin arrastrar, probar Enter, espacio, orden de foco, lector de pantalla, zoom 200 %, teclado móvil abierto y movimiento reducido. Objetivo táctil de 44×44 píxeles CSS, contraste de texto normal ≥ 4,5:1. Preservar nombre accesible, mensajes de estado, alerta y progreso. Sin anuncios por cuadro, ni gestos que secuestren el desplazamiento de la página.
- **Medición.** En compilación optimizada medir tres sesiones de 60 s tras 10 s de estabilización por dispositivo con reposo, interacción y evolución. Registrar equipo, sistema, navegador, DPR, memoria y percentiles de tiempos separados de simulación y dibujo. Comparar con la versión anterior bajo las mismas condiciones. Medir aparte carga fría y regreso con caché. Revisar una sesión de 15 minutos por calentamiento y pausas. No extrapolar del navegador emulado al teléfono.
- **Presupuestos iniciales.** Objetivo de 60 fps en PC y suelo de 30 fps en móvil. Proponer p95 de intervalos entre cuadros presentados ≤ 20/40 ms y de trabajo JS del motor ≤ 4/8 ms respectivamente. Mantener la simulación en 60 pasos por segundo. Medir p95 desde toque o tecla hasta la primera reacción local visible con al menos 100 eventos por plataforma y exigir ≤ 100 ms. No anticipar una confirmación del servidor para cumplir esta meta. Ante sobrecoste, reducir efectos y resolución antes que frecuencia lógica.

## Decisión por ciclo

Conservar en un informe por revisión el commit, versiones, órdenes y códigos de salida, recuentos, semillas fallidas, diferencias, clips y decisión del responsable. Retirar identificadores sensibles de trazas. En cada cambio ejecutar controles de fase 0, pruebas del área y simulación corta. Al integrar ejecutar P0, navegación completa y comparación visual. Antes de cerrar una etapa ejecutar simulación larga, pruebas físicas en dispositivos y restauración sintética si cambió la persistencia. Cualquier P0 fallido, prueba omitida sin explicar, regresión reproducible o nueva deuda de lint bloquea avanzar. Un reintento exitoso conserva el fallo intermitente en el informe.
