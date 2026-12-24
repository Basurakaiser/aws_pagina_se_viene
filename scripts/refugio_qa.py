"""Pruebas aisladas. Ejecutar con python -I scripts/refugio_qa.py [nucleo.test_…]."""
import re
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
SETTINGS = """
from pathlib import Path
from secrets import token_urlsafe
from unittest.mock import patch

with patch("dotenv.load_dotenv", return_value=False):
    from mi_api.settings import *

SECRET_KEY = token_urlsafe(48)
GOOGLE_CLIENT_ID = ""
GOOGLE_AVENTUREROS = {}
DATABASES = {"default": {
    "ENGINE": "django.db.backends.sqlite3",
    "NAME": ":memory:",
    "TEST": {"NAME": str(Path(__file__).with_name("laboratorio.sqlite3"))},
}}
"""


def main(labels):
    if any(not re.fullmatch(r"nucleo(?:\.\w+)*", label) for label in labels):
        raise SystemExit("Se admiten solo etiquetas Django de nucleo.")
    with TemporaryDirectory(prefix="refugio-") as tmp:
        Path(tmp, "refugio_qa_settings.py").write_text(SETTINGS, encoding="utf-8")
        env = {
            "HOME": tmp,
            "PYTHONPATH": tmp,
            "PYTHON_DOTENV_DISABLED": "1",
            "PYTHONNOUSERSITE": "1",
            "DJANGO_SETTINGS_MODULE": "refugio_qa_settings",
        }
        for args in [
            ["check"],
            ["makemigrations", "--check", "--dry-run", "--noinput"],
            ["test", "-v", "2", "--noinput", *labels],
        ]:
            command = [sys.executable, "-B", "manage.py", *args]
            result = subprocess.run(command, cwd=ROOT, env=env)
            if result.returncode:
                return result.returncode
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
