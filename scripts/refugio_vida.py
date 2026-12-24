"""Chromium local y API simulada. Ejecutar python -B scripts/refugio_vida.py."""
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from refugio_visual import ROOT, server, pet

ART = ROOT / "docs/refugio/vida"

# Medir el ciclo del visor sin acceder al estado interno de React o del motor.
CLOCK = """
const frame = window.requestAnimationFrame.bind(window)
const cancel = window.cancelAnimationFrame.bind(window)
const pending = new Set()
window.measured=[]
const draw=CanvasRenderingContext2D.prototype.drawImage
CanvasRenderingContext2D.prototype.drawImage=function(...args){
  if (this.canvas.closest('.rf-stage')) window.measured.push(performance.now())
  return draw.apply(this,args)
}
window.pendingFrames = () => pending.size
window.requestAnimationFrame = fn => {
  const id = frame(t => { pending.delete(id); fn(t) })
  pending.add(id)
  return id
}
window.cancelAnimationFrame = id => { pending.delete(id); cancel(id) }
"""


def scenario(browser, origin, mobile):
    ctx = browser.new_context(
        viewport=dict(width=390, height=844) if mobile else dict(width=1366, height=900),
        is_mobile=mobile, has_touch=mobile, service_workers="block",
    )
    ctx.add_init_script(CLOCK)
    errors, posts = [], []
    m = pet("cria", 1, 6)
    m.update(racha=6, avance_semana=6)
    for d in m["semana"][:-1]:
        d["cuidada"] = True
    headers = {"Access-Control-Allow-Origin": origin,
               "Access-Control-Allow-Headers": "authorization, content-type"}

    def handle(route):
        req = route.request
        path = urlsplit(req.url).path
        if req.method == "POST":
            posts.append(path)
        if path in ("/api/mascota/", "/api/mascota/cuidar/"):
            if req.method == "POST" and path.endswith("/cuidar/"):
                m.update(cuidada_hoy=True, premio_hoy=True, premios=1, dias_cuidado=7,
                         racha=7, avance_semana=7)
                m["semana"][-1]["cuidada"] = True
                route.fulfill(json=dict(mascota=m, cuidado_nuevo=True, premio_nuevo=True), headers=headers)
            else:
                route.fulfill(json=dict(mascota=m), headers=headers)
        elif req.url.startswith(origin + "/"):
            route.continue_()
        else:
            route.abort()

    ctx.route("**/*", handle)
    p = ctx.new_page()
    p.set_default_timeout(10000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(origin)

    def button(label):
        return p.get_by_role("button", name=label, exact=True)

    def press(label):
        target = button(label)
        target.tap() if mobile else target.click()

    def close():
        press("Volver")
        expect(canvas).to_have_count(0)
        p.wait_for_function("pendingFrames() === 0", polling=50)
        p.wait_for_timeout(200)
        assert p.evaluate("pendingFrames()") == 0

    canvas = p.locator(".rf-stage canvas")
    memory = p.locator(".rf-observe")
    expect(canvas).to_be_visible()
    assert posts == []
    press("Alimentar")
    expect(button("Cuidado hoy")).to_be_disabled()
    expect(p.get_by_text("¡Hoy ganaste un punto!", exact=True)).to_be_visible()
    expect(p.locator(".rf-total strong")).to_have_text("1")
    press("Acariciar")
    expect(memory).to_contain_text("1 caricia")
    press("Jugar")
    expect(memory).to_contain_text(re.compile(r"[1-9]\d* juegos?"), timeout=15000)
    close()
    p.evaluate("window.openPet()")
    expect(memory).to_contain_text("1 caricia")
    expect(memory).to_contain_text(re.compile(r"[1-9]\d* juegos?"))
    expect(button("Cuidado hoy")).to_be_disabled()
    print("Móvil" if mobile else "PC", "cuidado, premio, juego, caricia y memoria OK", flush=True)
    firefly = p.get_by_role("button", name=re.compile("Luciérnaga"))
    expect(firefly).to_be_visible()
    firefly.tap() if mobile else firefly.click()
    expect(button("Salir del juego")).to_be_visible()
    p.evaluate("measured=[]")
    for round_number in range(3):
        if round_number:
            press("Otra ronda")
        expect(p.locator(".rf-garden b")).to_have_text("0 / 3")
        for i, (fx, fy) in enumerate(((190, 200), (795, 170), (480, 135))):
            expect(button("Ir a la flor")).to_be_visible()
            if round_number == 1:
                fx = 1000 - fx
            if i == 1 or round_number == 2:
                button("Ir a la flor").press("Enter")
            else:
                canvas.scroll_into_view_if_needed()
                b = canvas.bounding_box()
                x, y = b["x"] + b["width"] * fx / 1000, b["y"] + b["height"] * fy / 600
                if mobile:
                    p.touchscreen.tap(x, y)
                else:
                    p.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
                    p.mouse.down()
                    p.mouse.move(x, y, steps=14)
                    p.mouse.up()
            expect(button("Llevar a mi compañero")).to_be_visible(timeout=10000)
            if i == 1 and round_number == 0:
                canvas.evaluate("c => c.scrollIntoView({block:'center'})")
                p.screenshot(path=ART / ("movil.png" if mobile else "pc.png"))
            press("Llevar a mi compañero")
        expect(p.get_by_text("¡El claro floreció!", exact=False)).to_be_visible(timeout=10000)
    frames=p.evaluate("""()=>{
      const delays=measured.slice(1).map((v,i)=>v-measured[i]).sort((a,b)=>a-b)
      return [delays.length,delays[Math.ceil(delays.length*.95)-1]]
    }""")
    print("Intervalos de dibujo durante el juego y p95 en ms",frames,flush=True)
    canvas.evaluate('c=>c.scrollIntoView({block:"center"})')
    p.screenshot(path=ART / ("claro-movil.png" if mobile else "claro-pc.png"))
    press("Salir del juego")
    expect(firefly).to_be_visible()
    expect(button("Cuidado hoy")).to_be_disabled()
    expect(p.locator(".rf-total strong")).to_have_text("1")
    close()
    p.evaluate("window.openPet()")
    expect(memory).to_contain_text("1 caricia")
    journal = p.locator(".rf-notebook")
    journal.locator("summary").click()
    expect(journal).to_contain_text("3 paseos")
    expect(journal).to_contain_text("Le gusta especialmente")
    journal.scroll_into_view_if_needed()
    p.screenshot(path=ART / ("memoria-movil.png" if mobile else "memoria-pc.png"))
    canvas.evaluate('c=>c.scrollIntoView({block:"center"})')
    p.emulate_media(reduced_motion="reduce")
    press("Luciérnaga")
    for _ in range(3):
        press("Ir a la flor")
        press("Llevar a mi compañero")
    expect(p.locator(".rf-garden")).to_contain_text("¡El claro floreció!")
    press("Salir del juego")
    expect(journal).to_contain_text("4 paseos")
    close()
    assert posts == ["/api/mascota/cuidar/"], posts
    assert not errors, errors
    ctx.close()
    print("Luciérnaga, cierre y ausencia de POST adicionales OK", flush=True)


if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Ejecutar sin -O para comprobar aserciones")
    ART.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as tmp, server(Path(tmp)) as origin, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
        print(browser.version)
        for mobile in (False, True):
            scenario(browser, origin, mobile)
        browser.close()
