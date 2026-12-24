# Refugio 0.1 · Procedimiento de publicación y recuperación

**Pendiente de autorización.** No se ejecutó ningún paso contra AWS. El repositorio identifica SQLite en `BASE_DIR/db.sqlite3`, WSGI, Vite y un proxy HTTPS opcional. No identifica la cuenta AWS, los servicios instalados, el volumen, DNS ni la ruta activa. Este es un procedimiento para **una EC2 Linux con EBS persistente cifrado, systemd, Nginx con TLS ya configurado y Gunicorn**. Si el inventario real no coincide, detenerse y adaptar la guía. No aplicar a RDS, contenedores efímeros, múltiples escritores o SQLite sobre EFS.

## 1. Preparar sin tráfico

Repetir primero en preproducción con cuentas y datos sintéticos. Comprobar el acceso SSH/SSM autorizado, zona y volumen. El grupo de seguridad solo debe permitir tráfico web al proxy. Puerto 8011 solo en loopback. Conservar configuración HTTPS, reglas de red y certificados del sitio. Exportar el commit aprobado mediante `git archive --format=tar "$RC" > "$RC.tar"` y registrar `sha256sum "$RC.tar"` en el canal interno de entrega. El archivo no incluye SQLite, .env, node_modules ni secretos. No usar archivos de trabajo sin seguimiento.

Supuestos para los bloques Bash del servidor, ejecutados desde una única sesión de operador con sudo. La cuenta de servicio sin privilegios se llama `gremio`. Sustituir explícitamente los parámetros del inventario. Revisar el nombre de la unidad anterior y todas las tareas, scripts, timers y procesos que escriben en SQLite. Se requiere Python 3.12, Node 24 y npm 11. El espacio libre debe cubrir como mínimo cuatro copias de la base, la versión anterior y la nueva. Conservar la aplicación y el entorno virtual anteriores.

```bash
set -euo pipefail
umask 027
: "${RC:?SHA Git aprobado}" "${SHA256:?digest aprobado}" "${HOST:?dominio sin esquema}"
: "${OLD_DB:?ruta absoluta de SQLite activa}" "${OLD_UNIT:?servicio anterior}"
: "${GOOGLE_PUBLIC_ID:?ID publico OAuth}" "${GUNICORN_VERSION:?version homologada}"
[[ "$RC" =~ ^[a-f0-9]{40}$ ]]
test -s "$OLD_DB"
sudo systemctl is-active "$OLD_UNIT"
BASE=/srv/refugio
REL="$BASE/releases/$RC"
DBDIR="$BASE/data/$RC"
BKP="$BASE/backups/$(date -u +%Y%m%dT%H%M%SZ)"
ARCHIVE="/var/tmp/$RC.tar"
printf '%s  %s\n' "$SHA256" "$ARCHIVE" | sha256sum -c -
test ! -e "$REL" && test ! -e "$DBDIR" && test ! -e "$BKP" || exit 1
sudo install -d -m 755 "$BASE" "$BASE/releases"
sudo install -d -m 755 -o gremio -g gremio "$REL"
sudo install -d -m 700 -o gremio -g gremio "$DBDIR"
sudo install -d -m 700 "$BKP"
sudo -u gremio tar -xf - -C "$REL" < "$ARCHIVE"
cd "$REL"
sudo -u gremio python3.12 -m venv .venv
PY="$REL/.venv/bin/python"
sudo -u gremio "$PY" -m pip install -r requirements.txt "gunicorn==$GUNICORN_VERSION"
sudo -u gremio "$PY" -m pip check
sudo -u gremio "$PY" -I scripts/refugio_qa.py
cd frontend
sudo -u gremio npm ci --no-audit --no-fund
sudo -u gremio node --test tests/*.mjs
sudo -u gremio env VITE_API_URL="https://$HOST" VITE_GOOGLE_CLIENT_ID="$GOOGLE_PUBLIC_ID" npm run build
cd "$REL"
```

El ID OAuth es público. Nunca poner claves secretas en variables VITE. No añadir /api al origen. Registrar el origen HTTPS exacto en el cliente OAuth autorizado. El repositorio no fija Gunicorn. Usar la versión aprobada por el operador tras verificar compatibilidad. Si sudo no encuentra Node, preparar la misma versión en el PATH del usuario de servicio antes de continuar. Comprobar que el ID coincide con `GOOGLE_CLIENT_ID`.

## 2. Configuración de la candidata

Provisionar `/etc/refugio/$RC.env` de forma segura, solo root, modo 0600, formato EnvironmentFile de systemd. Conservar la clave de firma existente si es segura. No copiarla en el repositorio. Configurar `DJANGO_DEBUG=False`, `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS` con el dominio exacto, `DJANGO_FRONTEND_ORIGINS=https://<dominio>`, `DJANGO_TRUST_PROXY_HTTPS=True` únicamente con el proxy de confianza descrito abajo, `GOOGLE_CLIENT_ID` y `GOOGLE_AVENTUREROS` como JSON válido. Verificar que el JSON conserva las comillas internas al leerlo systemd. Los sujetos históricos no se deducen de esa lista.

Crear un módulo de operaciones específico de la versión, fuera de Git, para que cada proceso abra la **copia** de trabajo en EBS. Evitar que dos versiones escriban en el mismo archivo. No introducir una copia de la base en el directorio público.

```bash
test ! -e "$REL/refugio_aws.py"
sudo tee "$REL/refugio_aws.py" >/dev/null <<PY
from mi_api.settings import *
DATABASES['default']['NAME'] = '$DBDIR/db.sqlite3'
PY
sudo chmod 644 "$REL/refugio_aws.py"
ops_django() {
  sudo systemd-run --wait --pipe --collect --quiet --uid=gremio \
    --working-directory="$REL" -p "EnvironmentFile=/etc/refugio/$RC.env" \
    --setenv=DJANGO_SETTINGS_MODULE=refugio_aws "$PY" manage.py "$@"
}
ops_django check --deploy
ops_django collectstatic --noinput
```

Revisar cada advertencia de seguridad. No habilitar HSTS para subdominios sin comprobar antes su TLS. Conservar la ruta pública de archivos estáticos de administración. Permitir a Nginx lectura de `frontend/dist` y `staticfiles` y recorrido de los directorios padre. No dar acceso a datos, código privado, entorno o respaldos.

## 3. Corte, respaldo y verificación

Primero salvar el archivo activo de Nginx y la definición de servicio en un destino protegido. Registrar sus rutas fuera del paquete. Activar mantenimiento en el sitio o balanceador para todos los usuarios y comprobar un 503 externo. Drenar peticiones, detener tareas de escritura y la unidad anterior. No continuar si sigue habiendo escritores. Si ya se usa un volumen dedicado, crear además una instantánea EBS cifrada después de inmovilizarlo, anotar su ID y comprobar finalización. Esperar confirmación de una copia protegida fuera de la instancia según la política de respaldo de la cuenta. La instantánea no sustituye al respaldo SQLite.

```bash
sudo systemctl stop "$OLD_UNIT"
sudo test -s "$OLD_DB"
sudo python3 -I scripts/refugio_respaldo.py copiar "$OLD_DB" "$BKP/original.sqlite3"
sudo python3 -I scripts/refugio_respaldo.py copiar "$BKP/original.sqlite3" "$BKP/ensayo.sqlite3"
sudo python3 -I scripts/refugio_respaldo.py comparar "$OLD_DB" "$BKP/ensayo.sqlite3"
sudo python3 -I scripts/refugio_respaldo.py copiar "$BKP/original.sqlite3" "$DBDIR/db.sqlite3"
sudo chown gremio:gremio "$DBDIR/db.sqlite3"
ops_django shell -c "from django.db import connection; assert str(connection.settings_dict['NAME']) == '$DBDIR/db.sqlite3'"
ops_django showmigrations nucleo
ops_django migrate --plan
```

Se espera 0017 aplicada y **solo 0018 pendiente**. Si la base no tiene esas tablas, aparece otra migración o existe una actualización parcial, detener el cambio y diagnosticar sobre la copia. El script abre el origen en modo de lectura y se niega a sobrescribir destinos. Ejecuta controles de integridad y compara todas las columnas previas del refugio y del buzón. No imprime las filas. Preservar también los archivos originales del servicio si existen recursos fuera de SQLite.

```bash
ops_django migrate --noinput
ops_django migrate --check
sudo python3 -I scripts/refugio_respaldo.py comparar "$BKP/original.sqlite3" "$DBDIR/db.sqlite3"
ops_django shell -c 'from nucleo.models import MascotaGremio as M; print("Sin verificar", M.objects.filter(google_sub__isnull=True).count())'
```

### Vinculación de titulares anteriores

Usar [el procedimiento de identidad](migracion.md) y un lote verificado independientemente con campos `mascota_id`, `propietario` y `sub`. No admitir reclamaciones por coincidencia de alias o correo. Sin evidencia suficiente dejar la fila reservada y comunicar que esa cuenta recibe 409 hasta revisión. No ofrecer readopción. Para evitar interrupciones, mantener el corte cerrado si faltan titulares cuyo acceso deba estar garantizado en el lanzamiento.

```bash
# Solo con un lote verificado, en una ruta privada fuera del sitio.
: "${LOTE:?ruta revisada}"
sudo cat "$LOTE" | ops_django vincular_refugio
# Comprobar el número previsto y la revisión humana antes de aplicar.
sudo cat "$LOTE" | ops_django vincular_refugio --aplicar
sudo cat "$LOTE" | ops_django vincular_refugio
```

La última simulación debe informar cero cambios. El comando incrementa el contador de coordinación. La comparación completa con 0017 debe realizarse antes del lote. Después contrastar en modo lectura solo las columnas históricas de mascotas, cuidados, premios y avisos, permitiendo exclusivamente los vínculos revisados y el contador técnico. No revertir 0018. Nunca hacer pruebas de adopción, negociación, cuidado o edición sobre cuentas reales como verificación de salud.

## 4. Proceso y proxy

Crear una unidad **nueva** `/etc/systemd/system/refugio@.service` si no existe. Verificar antes que no se va a sobrescribir ninguna unidad. Usar el identificador del commit como instancia.

```ini
[Unit]
Description=Refugio %i
After=network.target

[Service]
User=gremio
Group=gremio
WorkingDirectory=/srv/refugio/releases/%i
EnvironmentFile=/etc/refugio/%i.env
Environment=DJANGO_SETTINGS_MODULE=refugio_aws
ExecStart=/srv/refugio/releases/%i/.venv/bin/gunicorn --bind 127.0.0.1:8011 --workers 1 --threads 2 --timeout 45 mi_api.wsgi:application
Restart=on-failure
UMask=0077
PrivateTmp=true
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl start "refugio@$RC"
sudo systemctl is-active "refugio@$RC"
test "$(curl -sS -o /dev/null -w '%{http_code}' -H "Host: $HOST" -H 'X-Forwarded-Proto: https' http://127.0.0.1:8011/api/mascota/)" = 403
```

En el bloque HTTPS existente, conservar certificados y dominio y sustituir **SHA** por el valor de RC en estos destinos. Mantener el acceso público en mantenimiento mientras se prueba desde el canal privado. Configurar el bloque HTTP para redirigir a HTTPS. No aceptar X-Forwarded-Proto externo sin sobrescribirlo.

```nginx
root /srv/refugio/releases/SHA/frontend/dist;
location /static/ { alias /srv/refugio/releases/SHA/staticfiles/; }
location ~ ^/(api|admin)/ {
    proxy_pass http://127.0.0.1:8011;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header Authorization $http_authorization;
    proxy_no_cache 1;
    proxy_cache_bypass 1;
    add_header Cache-Control "private, no-store" always;
}
location / { try_files $uri $uri/ /index.html; add_header Cache-Control "no-cache"; }
```

```bash
sudo nginx -t
sudo systemctl reload nginx
curl -fsS --resolve "$HOST:443:127.0.0.1" "https://$HOST/" | grep -q 'id="root"'
curl -fsSI --resolve "$HOST:443:127.0.0.1" "https://$HOST/recursos/imagenes/mascotas/incubacion.png" | grep -i 'content-type: image/png'
test "$(curl -sS --resolve "$HOST:443:127.0.0.1" -o /dev/null -w '%{http_code}' "https://$HOST/api/mascota/")" = 403
```

En preproducción comprobar acceso autorizado, cuenta no vinculada, eclosión, propuesta y aceptación, historial y calendario en un teléfono real. Verificar que el cliente compilado apunta al origen autorizado, no hay caché en API, la administración carga estilos y no existen errores 5xx, bucles HTTPS o archivos 404. Invalidar HTML y recursos públicos cambiados en cualquier CDN, nunca almacenar respuestas de la API. Un 403 anónimo esperado no sustituye la prueba con identidad. Solo tras aprobar los resultados y el lanzamiento, deshabilitar el arranque automático del servicio anterior, habilitar `sudo systemctl enable "refugio@$RC"` y levantar mantenimiento. Vigilar latencia, 409 de identidad, 5xx, bloqueos SQLite y discrepancias de puntos sin registrar tokens ni cuerpos privados.

## 5. Recuperación no destructiva

- **Antes de admitir escrituras nuevas.** Mantener mantenimiento. Detener la candidata. La base original y la instalación previa siguen intactas. Revertir el encaminamiento únicamente si se puede mantener el refugio antiguo cerrado, pues el servidor 0017 revela el índice del huevo y autoriza por alias. Bloquear las rutas de mascotas y proteger también el buzón si se regresa al código anterior. Si no puede garantizarse la protección, mantener el sitio cerrado y corregir hacia delante.
- **Después de admitir escrituras.** Cerrar tráfico y escritores, detener la candidata y generar otro respaldo con ruta nueva. Conservar originales, versión 0018, configuración, lotes revisados y tiempos de corte. No apuntar a la copia antigua. Restaurar una copia de la versión más reciente en otro directorio, verificarla y probar una corrección compatible con 0018. Si hay corrupción, conservar el origen y solicitar conciliación de cambios posteriores al último corte íntegro. Comparar por ID, titular, especie, nombre, fechas de cuidado y premio, decisiones de intercambio y avisos. No sumar puntos, reasignar ni reproducir POST automáticamente.

```bash
sudo systemctl stop "refugio@$RC"
INC="$BASE/backups/incidente-$(date -u +%Y%m%dT%H%M%SZ)"
sudo install -d -m 700 "$INC"
sudo python3 -I scripts/refugio_respaldo.py copiar "$DBDIR/db.sqlite3" "$INC/ultimo.sqlite3"
sudo python3 -I scripts/refugio_respaldo.py copiar "$INC/ultimo.sqlite3" "$INC/restaurado.sqlite3"
sudo python3 -I scripts/refugio_respaldo.py comparar "$DBDIR/db.sqlite3" "$INC/restaurado.sqlite3"
```

Ante un error de integridad, parar, conservar una instantánea del volumen y escalar la recuperación. Nunca reemplazar un archivo en uso, eliminar WAL/SHM, ejecutar flush ni deshacer la migración. Reabrir solo con aprobación y tras comprobar la nueva ruta, integridad, identidad y registros posteriores al corte.
