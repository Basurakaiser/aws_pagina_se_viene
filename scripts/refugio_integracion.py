"""Prueba local de extremo a extremo. Ejecutar con python -I scripts/refugio_integracion.py."""
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
from contextlib import contextmanager
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from unittest.mock import patch
from urllib.parse import urlsplit
from wsgiref.simple_server import make_server

ROOT = Path(__file__).resolve().parents[1]
USERS = ("lea", "kano", "kaiser")
GOOGLE = "laboratorio.invalid"
API = "/api/mascota/"
REGISTRY = "/api/kaiser/mascotas/"


def serve(tmp):
    """Solo se ejecuta en el intérprete Django aislado y en una carpeta nueva."""
    path = os.environ["PATH"]
    os.environ.clear()
    os.environ.update(PATH=path, HOME=str(tmp), PYTHON_DOTENV_DISABLED="1")
    import django
    from django.core.management import call_command
    from django.core.wsgi import get_wsgi_application
    from secrets import token_urlsafe
    from whitenoise import WhiteNoise

    sys.path.insert(0, str(ROOT))
    db = tmp / "gremio.sqlite3"
    day = tmp / "fecha"
    day.write_text("2026-12-01")
    os.environ["DJANGO_SETTINGS_MODULE"] = "mi_api.settings"
    with patch("dotenv.load_dotenv", return_value=False):
        from mi_api import settings
    settings.SECRET_KEY = token_urlsafe(48)
    settings.DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": db}}
    settings.GOOGLE_CLIENT_ID = GOOGLE
    settings.GOOGLE_AVENTUREROS = {u + "@example.invalid": u for u in USERS}
    django.setup()
    from django.db import connection
    if connection.settings_dict["NAME"] != db or db.exists():
        raise RuntimeError("Se requiere una base SQLite temporal nueva")
    call_command("migrate", interactive=False, verbosity=0)
    from nucleo.mascotas import ESPECIES

    def provider(user, request, audience):
        if user not in USERS or audience != GOOGLE:
            raise ValueError("Identidad de prueba desconocida")
        return {"iss": "accounts.google.com", "email_verified": True,
                "email": user + "@example.invalid", "sub": "qa-" + user}

    with make_server("127.0.0.1", 0, get_wsgi_application()) as server:
        origin = f"http://127.0.0.1:{server.server_port}"
        dist = tmp / "dist"
        subprocess.run([
            "node", "--input-type=module", "-e",
            """import {build} from 'vite'
            await build({envFile:false, logLevel:'silent', build:{outDir:process.argv[1]}})""",
            str(dist),
        ], cwd=ROOT / "frontend", check=True, stdout=sys.stderr, env={
            "PATH": os.environ["PATH"], "HOME": str(tmp),
            "VITE_GOOGLE_CLIENT_ID": GOOGLE, "VITE_API_URL": origin,
        })
        server.set_app(WhiteNoise(server.get_app(), root=dist, index_file=True))
        with patch("nucleo.auth_google.id_token.verify_oauth2_token", provider), \
             patch("nucleo.mascotas.dia_chile", lambda: date.fromisoformat(day.read_text())):
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            print(json.dumps([origin, str(tmp), ESPECIES]), flush=True)
            sys.stdin.readline()
            server.shutdown()
            worker.join()


@contextmanager
def lab():
    python = ROOT.parent / "quests-env/bin/python"
    with subprocess.Popen(
        [python, "-I", "-B", __file__, "--servidor"], cwd=ROOT,
        env={"PATH": os.environ["PATH"], "PYTHON_DOTENV_DISABLED": "1"},
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
    ) as server:
        try:
            ready = server.stdout.readline()
            if not ready:
                raise RuntimeError("No se pudo iniciar el laboratorio")
            origin, directory, species = json.loads(ready)
            tmp = Path(directory)
            uri = (tmp / "gremio.sqlite3").as_uri() + "?mode=ro"
            db = sqlite3.connect(uri, uri=True)
            try:
                yield origin, tmp, species, db
            finally:
                db.close()
        finally:
            server.stdin.close()
            server.wait(timeout=20)


def button(page, label):
    return page.get_by_role("button", name=label, exact=True)


def click_response(page, label, path, code, method="POST"):
    with page.expect_response(lambda r: urlsplit(r.url).path == path and r.request.method == method) as event:
        button(page, label).click()
    response = event.value
    assert response.status == code, (path, response.status)
    return response.json()


def egg(pet):
    assert pet["etapa"] == "huevo"
    assert all(pet[k] is None for k in ("atlas", "especie", "alimento", "descripcion"))
    assert "google_sub" not in pet


def enter(browser, origin, user, errors, images):
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844} if user == "kano" else {"width": 1366, "height": 768},
        has_touch=user == "kano", service_workers="block",
    )
    ctx.route("**/*", lambda route: route.continue_() if route.request.url.startswith(origin + "/") else route.abort())
    ctx.add_init_script("""
        window.google = {accounts:{id:{
            initialize({callback}) {this.callback=callback},
            renderButton(container) {
                const button = document.createElement('button')
                button.innerText='Cuenta de laboratorio'
                button.onclick=()=>this.callback({credential:%s})
                container.appendChild(button)
            }
        }}}
    """ % json.dumps(user))
    page = ctx.new_page()
    page.set_default_timeout(12000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: images.add(urlsplit(r.url).path)
            if "/imagenes/mascotas/" in r.url else None)
    page.on("response", lambda r: errors.append((r.status, urlsplit(r.url).path))
            if r.status >= 500 or ("/imagenes/mascotas/" in r.url and not r.ok) else None)
    page.goto(origin)
    button(page, "Entrar a la taberna").click()
    login = click_response(page, "Cuenta de laboratorio", "/api/auth/google/", 200)
    assert login["aventurero"] == user
    page.get_by_role("button", name=re.compile("Refugio de criaturas")).click()
    button(page, "Recibir mi huevo").wait_for()
    if user != "kaiser":
        assert button(page, "Registro del gremio").count() == 0
    return page


def run():
    from playwright.sync_api import sync_playwright, expect
    if not __debug__:
        raise RuntimeError("No se admite desactivar las comprobaciones con -O")
    with lab() as (origin, tmp, catalog, db), sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=shutil.which("chromium"), headless=True,
            env={"HOME": str(tmp), "PATH": os.environ["PATH"]},
        )
        print("Chromium", browser.version, flush=True)
        errors, images = [], set()
        lea, kano, kaiser = [enter(browser, origin, u, errors, images) for u in USERS]

        def inventory():
            return dict(db.execute("SELECT propietario, especie FROM nucleo_mascotagremio"))

        def decisions():
            return db.execute("SELECT estado FROM nucleo_intercambiomascota ORDER BY id").fetchall()

        def registry():
            rows = click_response(kaiser, "Actualizar", REGISTRY, 200, "GET")["mascotas"]
            return {row["propietario"]: row for row in rows}

        for page, name in [(lea, "Brisa"), (kano, "Luna")]:
            egg(click_response(page, "Recibir mi huevo", API + "adoptar/", 201)["mascota"])
            button(page, "Cambiar nombre").click()
            page.get_by_label("Nombre del compañero").fill(name)
            egg(click_response(page, "Guardar", API + "nombre/", 200)["mascota"])
            page.locator(".rf-exchange > summary").click()
        before = inventory()
        assert set(before) == {"lea", "kano"} and len(set(before.values())) == 2
        status = lea.evaluate("""async () => (await fetch('/api/kaiser/mascotas/', {
            headers:{Authorization:'Bearer '+sessionStorage.getItem('taberna_token')}
        })).status""")
        assert status == 403
        records = click_response(kaiser, "Registro del gremio", REGISTRY, 200, "GET")
        assert len(records["mascotas"]) == 2
        for pet in records["mascotas"]:
            egg(pet)
            assert "memoria_id" not in pet
        print("Adopción, nombres, permisos y registro de huevos verificados", flush=True)

        click_response(lea, "Actualizar ofertas", API, 200, "GET")
        button(lea, "Proponer").click()
        assert not decisions()
        offer = click_response(lea, "Confirmar", API + "intercambio/", 201)
        egg(offer["mascota"])
        assert decisions() == [("pendiente",)] and inventory() == before
        click_response(kano, "Actualizar ofertas", API, 200, "GET")
        button(kano, "Aceptar").click()
        button(kano, "Confirmar").wait_for()
        assert decisions() == [("pendiente",)] and inventory() == before
        accepted = click_response(kano, "Confirmar", API + "intercambio/", 200)
        egg(accepted["mascota"])
        expect(kano.locator(".rf-news")).to_contain_text("Intercambio completado")
        after = {"lea": before["kano"], "kano": before["lea"]}
        assert decisions() == [("aceptado",)] and inventory() == after
        assert dict(db.execute("SELECT propietario,nombre FROM nucleo_mascotagremio")) == {"lea":"Brisa","kano":"Luna"}
        history = click_response(lea, "Actualizar ofertas", API, 200, "GET")
        assert history["historial_intercambios"][0]["estado"] == "aceptado"
        print("Consentimiento bilateral e intercambio comprobados en SQLite", flush=True)

        for i in range(1, 4):
            if i > 1:
                (tmp / "mañana").write_text(f"2026-12-0{i}")
                (tmp / "mañana").replace(tmp / "fecha")
                click_response(kano, "Actualizar ofertas", API, 200, "GET")
            assert not any(path.endswith(("cria.webp", "juvenil.webp", "adulto.webp")) for path in images)
            care = click_response(kano, "Incubar", API + "cuidar/", 200)
            assert care["cuidado_nuevo"] and not care["premio_nuevo"]
            pet = care["mascota"]
            assert pet["dias_cuidado"] == i
            if i < 3:
                egg(pet)
            expect(button(kano, "Cuidado hoy")).to_be_disabled()

        label, atlas = catalog[after["kano"]][:2]
        assert (pet["etapa"], pet["especie"], pet["atlas"]) == ("cria", label, atlas)
        expect(kano.locator(".rf-news")).to_contain_text(label)
        expect(kano.locator(".rf-exchange")).to_have_count(0)
        expect(button(kano, "Jugar")).to_be_visible()
        duplicate = kano.evaluate("""async () => (await fetch('/api/mascota/cuidar/', {
            method:'POST', body:'{}', headers:{
                Authorization:'Bearer '+sessionStorage.getItem('taberna_token'),
                'Content-Type':'application/json'
            }
        })).json()""")
        assert duplicate["cuidado_nuevo"] is False and duplicate["premio_nuevo"] is False
        assert duplicate["mascota"] == pet
        final = registry()
        egg(final["lea"])
        assert final["kano"]["atlas"] == atlas
        assert final["kano"]["especie"] == label
        cares = db.execute("""
            SELECT m.propietario, c.fecha FROM nucleo_cuidadomascota c
            JOIN nucleo_mascotagremio m ON c.mascota_id = m.id ORDER BY c.fecha
        """).fetchall()
        assert cares == [("kano", f"2026-12-0{i}") for i in (1, 2, 3)]
        assert db.execute("SELECT COUNT(*) FROM nucleo_premiomascota").fetchone() == (0,)
        notices = db.execute("""
            SELECT destinatario FROM nucleo_notificaciongremio
            WHERE tipo='mascota_evolucion' ORDER BY destinatario
        """).fetchall()
        assert notices == [("kaiser",), ("kano",)]
        assert any(path.endswith("incubacion.png") for path in images)
        assert any(path.endswith("cria.webp") for path in images)
        assert not errors, errors
        print("Tres cuidados, eclosión, atlas, buzón y economía verificados", flush=True)
        browser.close()


if __name__ == "__main__":
    if sys.argv[1:] == ["--servidor"]:
        with TemporaryDirectory(prefix="refugio-web-") as directory:
            serve(Path(directory))
    else:
        run()
