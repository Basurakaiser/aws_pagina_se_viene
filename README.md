# Sistema de Quests — Django + React

Laboratorio N°8 de Desarrollo de Aplicaciones Web.

Proyecto que integra **React + Vite** con **Django REST Framework** utilizando el sistema de Quests de un videojuego.

## Funcionalidades

El CRUD permite:

- Listar Quests (GET)
- Crear Quests (POST)
- Editar Quests (PUT)
- Eliminar Quests (DELETE)

Las Quests se almacenan en **SQLite** y son las mismas que utiliza el tablón del juego.

## Ejecutar el proyecto

### Backend

Desde la carpeta principal:

```powershell
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Django:

```text
http://127.0.0.1:8000/
```

### Frontend

En otra terminal:

```powershell
cd frontend
npm install
npm run dev
```

Abrir:

```text
http://localhost:5173/
```

## Probar el laboratorio

En la aplicación presionar:

**⚙ Gestión de Quests**

Desde ahí se puede probar directamente el CRUD completo.

La API también está disponible en:

```text
http://127.0.0.1:8000/api/misiones/
```

## Arquitectura

```text
React → Vite Proxy → Django REST Framework → SQLite
```

Las peticiones del frontend están centralizadas en:

```text
frontend/src/api/client.js
```

Se utiliza `django-cors-headers` y el proxy de Vite para comunicar React con Django.

## Ranking mensual del gremio

- «Quiero ver cómo marcha el gremio» abre el ranking del mes calendario de Chile
  (America/Santiago). Solo se suman Quests completadas con fecha de aprobación
  dentro del mes. Las Quests antiguas sin esa fecha no se incluyen en el ranking
  mensual. El podio de la sala del gremio conserva los puntos históricos.
- El 31 de diciembre de 2026 se anuncia la recompensa de $25.000 CLP o una caja
  misteriosa. Si hay empate, se comparte el puesto; la entrega del premio y el
  desempate quedan a cargo del administrador.
- Lea reemplaza a Skere como integrante activo. Tiene el rol Beta Tester
  (`beta_tester`), disponible al configurar los roles permitidos de una Quest.
  No se eliminan misiones, publicaciones ni imágenes históricas de Skere.
- Antes de desplegar, agrega el correo de Google verificado de Lea al JSON
  `GOOGLE_AVENTUREROS` del archivo .env del servidor (valor `lea`), conservando
  los demás integrantes. Quita la entrada de Skere; el backend ya rechaza
  sesiones de ese identificador. No subas el archivo .env al repositorio.

Pruebas: `python manage.py test nucleo`, `python manage.py check`,
`python manage.py makemigrations --check --dry-run` y, en frontend,
`npm run build`. **Esta versión sí requiere una migración de base de datos**:
```powershell
python manage.py migrate
python manage.py runserver
```

## Gestión de Quests y personaje
- En «Mis Quests» se muestran en progreso, pendientes de revisión y rechazadas,
  únicamente para el usuario autenticado.
- Abandonar requiere confirmación y solo permite devolver una Quest en progreso
  sin entrega previa. Se conserva la Quest y sus puntos, categoría, prioridad y
  roles; queda disponible para los aventureros compatibles.
- Desde Django Admin → Entregas pendientes, selecciona una entrega y usa
  «Rechazar misiones seleccionadas (con motivo)». El motivo es obligatorio.
  El aventurero conserva la Quest y puede entregar una corrección. No se suman
  puntos hasta que se apruebe.
- Los avisos de revisión y rechazo se actualizan al volver a la taberna, al
  recuperar el foco y cada 45 segundos mientras está visible.
- El editor de personaje permite guardar diálogos y respuestas en una sola
  operación, publicar estados y previsualizar el personaje. Para enlazar una
  respuesta, crea primero el diálogo de destino.
- La navegación móvil dispone de las cuatro salas, registro histórico, ranking
  mensual, Quests y personajes. El diseño de exploración de escritorio se mantiene.

Antes de desplegar en AWS: respalda la base de datos, aplica las migraciones,
reconstruye el frontend y verifica el comportamiento con un teléfono real.

## Centro de mando de Kaiser

Tras iniciar sesión con la cuenta de Google autorizada como `kaiser`, el botón **Centro de mando** aparece en la taberna de escritorio y en el menú móvil. Django vuelve a verificar el token y el rol en cada operación; ocultar el botón no es la medida de seguridad.

- **Resumen:** estado general, etapa activa y actividad inferida de las fechas ya registradas.
- **Quests:** busca y filtra por descripción, categoría, estado o aventurero. Crea una quest o hasta 30 en un lote con configuración común; duplica una como borrador; edita y reserva solo quests que no se han tomado ni tienen entregas. Las etapas futuras no se publican en el tablón activo.
- **Entregas:** revisa el vínculo y comentario; aprueba o devuelve con un motivo obligatorio. Se comprueba que sea la entrega vigente.
- **Equipo:** consulta las misiones actuales, reservadas y aprobadas de cada integrante.

No requiere una migración nueva. Usa las tablas y reglas de aprobación existentes. Por seguridad no modifica recompensas ni descripción de misiones ya aceptadas. La actividad no es un historial de auditoría completo.

API: `GET /api/kaiser/centro/`, `POST /api/kaiser/quests/`, `PUT /api/kaiser/quests/<id>/`, `POST /api/kaiser/quests/<id>/revision/`.

Pruebas: `python manage.py test nucleo` y `cd frontend && npm run build`.

## Cadenas de producción y dependencias

En **Centro de mando → Cadenas**, selecciona una quest para consultar sus requisitos directos, sus dependientes y el impacto de una eventual aprobación. Usa **Editar dependencias** para añadir o quitar misiones previas. También puedes especificar requisitos al crear una quest o un lote.

- El bloqueo se calcula a partir de las aprobaciones: no es un estado independiente que haya que mantener manualmente. Se requieren **todas** las aprobaciones y una entrega rechazada o sin revisar no libera otras misiones.
- En el tablón, los requisitos y sus responsables se muestran al seleccionar un pergamino encadenado. La lista se actualiza cada 30 segundos mientras la pestaña está visible, y se puede actualizar manualmente.
- Django comprueba el bloqueo al aceptar misiones, rechaza dependencias circulares, protege los prerrequisitos contra borrado y solo permite modificar relaciones de quests aún disponibles.
- Las dependencias pueden cruzar etapas; una dependencia satisfecha no publica automáticamente una quest de una etapa futura o una categoría inactiva.
- La ruta privada para la edición rápida es `PUT /api/kaiser/quests/<id>/dependencias/`, con `{"prerrequisitos_ids": [1, 2]}`.

**Actualización de base de datos:** respaldar la base SQLite antes de desplegar en producción y ejecutar `python manage.py migrate` para aplicar la migración `0015_dependencias_quests`. Las quests existentes conservan su estado, puntos y asignaciones y no tienen dependencias hasta que Kaiser las configure.
