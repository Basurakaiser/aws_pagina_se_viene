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
`npm run build`. Esta actualización no requiere una migración de base de datos.
