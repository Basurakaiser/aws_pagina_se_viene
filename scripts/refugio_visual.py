"""Laboratorio Chromium sin OAuth ni base de datos. python scripts/refugio_visual.py"""
import argparse
import json
import os
import shutil
import subprocess
import tempfile
import threading
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from time import monotonic
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'docs/refugio/evidencia'
BUILD = """
import {build} from 'vite'
await build({envFile:false,logLevel:'silent',build:{outDir:process.argv[1]},plugins:[{
  name:'lab',enforce:'pre',
  load(id){
    if(!id.endsWith('/src/main.jsx')) return
    return `
      import {StrictMode} from 'react'
      import {createRoot} from 'react-dom/client'
      import './index.css'
      import './components/GremioUI.css'
      import Refugio from './components/RefugioMascotas'
      sessionStorage.setItem('taberna_token','simulado')
      const root=createRoot(document.getElementById('root'))
      window.openPet=()=>root.render(<StrictMode><Refugio usuarioActivo="lea" volver={()=>root.render(null)}/></StrictMode>)
      window.openPet()
    `
  }
}]})
"""
METRICS = """
const real=requestAnimationFrame, original=CanvasRenderingContext2D.prototype.drawImage
window.timing=false
window.samples=[]
window.cost=[]
window.latencies=[]
window.point=null
let pointer
document.addEventListener('pointerdown',()=>pointer=performance.now(),true)
window.requestAnimationFrame=fn=>real(t=>{
  const before=performance.now(), size=samples.length;window.timing=true
  fn(t);window.timing=false
  if(size!==samples.length) cost.push(performance.now()-before)
})
CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
  if(this.canvas.closest('.rf-stage')){
    const m=this.getTransform(), r=this.canvas.getBoundingClientRect()
    window.point=[r.x+m.e*r.width/this.canvas.width,r.y+m.f*r.height/this.canvas.height]
    if(timing) samples.push(performance.now())
    if(pointer){latencies.push(performance.now()-pointer);pointer=null}
  }
  return original.call(this,image,...args)
}
"""

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

@contextmanager
def server(tmp):
    out = tmp/'dist'
    subprocess.run(['node','--input-type=module','-e',BUILD,str(out)],cwd=ROOT/'frontend',
                   check=True,env={'HOME':str(tmp),'PATH':os.environ['PATH']})
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=out)) as http:
        worker=threading.Thread(target=http.serve_forever,daemon=True)
        worker.start()
        try:
            yield f'http://127.0.0.1:{http.server_port}'
        finally:
            http.shutdown()
            worker.join()

def pet(stage, atlas, days):
    names=['Stinger','Funjiggo','Belcebú','Ojo de Horus','LAGarto','Cambiaformas','Shuan','Planta carnívora','Renacuajo de ciénaga']
    if stage=='huevo':
        atlas=None
    return dict(memoria_id='sintetico-'+str(atlas),nombre='Bruma',especie=None if atlas is None else names[atlas],
                atlas=atlas,etapa=stage,dias_cuidado=days,cuidada_hoy=False,racha=4,avance_semana=4,
                premios=days//7,premio_hoy=False,fecha_hoy='2026-12-14',
                semana=[dict(fecha=f'2026-12-{n:02}',cuidada=10<=n<=13) for n in range(8,15)],
                descripcion='Curioso habitante de los bosques, de seis patas y ojos enormes.' if atlas==1 else None,
                alimento='Materia orgánica del bosque' if atlas==1 else None)

def center(locator):
    b=locator.bounding_box()
    return (b['x']+b['width']/2,b['y']+b['height']/2)

def run(browser,origin,args,mobile):
    ctx=browser.new_context(viewport={'width':390,'height':844} if mobile else {'width':1366,'height':900},
                            has_touch=mobile, is_mobile=mobile,service_workers='block')
    errors,posts=[],[]
    data={'mascota':pet('huevo',None,2)}
    drop=[]
    def handle(route):
        req=route.request
        if req.url.endswith('/api/mascota/'):
            route.fulfill(json=data,headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'* , authorization'})
        elif req.url.endswith('/api/mascota/cuidar/'):
            if req.method=='POST':
                posts.append(req.url)
                m=data['mascota']
                data['mascota']=pet('cria',1,3) if m['etapa']=='huevo' else pet('juvenil',1,14)
                data['mascota'].update(cuidada_hoy=True,memoria_id=m['memoria_id'])
                if drop:
                    drop.pop()
                    route.abort()
                    return
            route.fulfill(json={**data,'cuidado_nuevo':True,'premio_nuevo':len(posts)>1},
                          headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, content-type'})
        elif req.url.startswith(origin+'/'):
            route.continue_()
        else:
            route.abort()
    ctx.route('**/*',handle)
    ctx.add_init_script(METRICS)
    p=ctx.new_page()
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(7000)
    dev=ctx.new_cdp_session(p)
    def drag(start,end):
        if mobile:
            for kind,points in [('touchStart',[start]),('touchMove',[end]),('touchEnd',[])]:
                dev.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[dict(x=x,y=y) for x,y in points]})
        else:
            p.mouse.move(*start)
            p.mouse.down()
            p.mouse.move(*end,steps=8)
            p.mouse.up()
    def snap(tag):
        if args.captures and not (args.rally or args.stroke or args.corner or args.tabs or args.signal or args.landings):
            p.screenshot(path=ART/(tag+('-movil' if mobile else '-pc')+'.jpg'),quality=90)
    def loaded():
        p.wait_for_function('point && samples.length>1')
    p.goto(origin)
    loaded()
    snap('huevo')
    box=p.locator('canvas').bounding_box()
    drag(center(p.locator('[data-tool=care]')),[box['x']+8,box['y']+12])
    p.get_by_text('Suelta sobre',exact=False).wait_for()
    assert not posts
    drag(center(p.locator('[data-tool=care]')),p.evaluate('point'))
    p.get_by_text('¡El huevo se abrió!',exact=False).wait_for()
    assert len(posts)==1
    p.wait_for_timeout(400)
    snap('eclosion')
    data['mascota']=pet('cria',1,13)
    p.reload()
    loaded()
    if args.tabs:
        other=ctx.new_page()
        other.on('pageerror',lambda e:errors.append(str(e)))
        other.goto(origin)
        other.wait_for_function('point && samples.length>1')
        pages=[p,other]
        key='refugio.1.'+data['mascota']['memoria_id']
        for page in pages:
            page.emulate_media(reduced_motion='reduce')
        # Retener el bloqueo mientras ambas páginas registran el primer gesto.
        p.evaluate("""key=>{
          window.gateReady=false
          navigator.locks.request(key,()=>new Promise(done=>{
            window.releaseGate=done
            window.gateReady=true
          }))
        }""",key)
        p.wait_for_function('gateReady')
        for page in pages:
            page.locator('[data-tool=pet]').click()
        for page in pages:
            page.locator('.rf-toys button').first.click()
            page.get_by_role('button',name='Devolver').wait_for()
            assert '1 juego' in page.locator('.rf-observe').inner_text()
        p.evaluate('releaseGate()')
        p.evaluate('key=>navigator.locks.request(key,()=>{})',key)
        p.wait_for_function('key=>JSON.parse(localStorage.getItem(key)).plays===2',arg=key,timeout=3000)
        record=p.evaluate('key=>JSON.parse(localStorage.getItem(key))',key)
        assert record['pets']==2,record
        assert record['plays']==record['preferences']['ball']==record['streak']==2,record
        for page in pages:
            page.get_by_text('2 caricias',exact=False).wait_for(timeout=4000)
            page.locator('.rf-notebook summary').click()
            page.get_by_text('Recuerda tus caricias en el centro del claro.',exact=True).wait_for(timeout=4000)
        other.reload()
        other.get_by_text('2 caricias',exact=False).wait_for(timeout=4000)
        assert not errors and len(posts)==1,(errors,posts)
        other.get_by_text('2 juegos',exact=False).wait_for(timeout=4000)
        # Dos ráfagas concurrentes de lanzamientos, cada una desde su propia pestaña.
        for page in pages:
            page.evaluate("""()=>{
              const ball=document.querySelector('.rf-toys button')
              for(let i=0;i<10;i++) ball.click()
            }""")
        for page in pages:
            page.get_by_text('22 juegos',exact=False).wait_for(timeout=7000)
        record=p.evaluate('key=>JSON.parse(localStorage.getItem(key))',key)
        assert record['plays']==record['preferences']['ball']==record['streak']==22,record
        # El navegador puede impedir guardar recuerdos o no admitir Web Locks.
        other.add_init_script("Object.defineProperty(navigator, 'locks', {value:undefined})")
        other.reload()
        other.locator('[data-tool=pet]').click()
        p.get_by_text('3 caricias',exact=False).wait_for(timeout=4000)
        other.add_init_script("const storeItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith('refugio.1.'))throw new DOMException('quota','QuotaExceededError');return storeItem.call(this,k,v)}")
        other.reload()
        other.locator('[data-tool=pet]').click()
        other.get_by_text('4 caricias',exact=False).wait_for(timeout=4000)
        other.locator('.rf-notebook summary').click()
        other.get_by_text('No se pudieron guardar los recuerdos nuevos',exact=False).wait_for(timeout=4000)
        assert p.evaluate('key=>JSON.parse(localStorage.getItem(key)).pets',key)==3
        assert not errors and len(posts)==1,(errors,posts)
        print('Dos pestañas, caricias, juegos, recarga, rincón y cuota',mobile,flush=True)
        ctx.close()
        return
    if args.corner:
        canvas=p.locator('canvas')
        canvas.press('Shift+ArrowRight')
        p.get_by_text('¡Encontró la luz!',exact=False).wait_for()
        hand=p.locator('[data-tool=pet]')
        for count in (1,2):
            hand.tap() if mobile else hand.click()
            p.get_by_text(f'{count} caricia',exact=False).wait_for()
            if count==1: p.wait_for_timeout(1450)
        data['mascota']=pet('juvenil',1,19)
        p.reload()
        loaded()
        p.locator('.rf-notebook summary').click()
        p.get_by_text('Recuerda tus caricias a la derecha del claro.',exact=True).wait_for()
        canvas.evaluate("c=>c.scrollIntoView({block:'center'})")
        p.get_by_text('Se acurruca en su rincón',exact=False).wait_for(timeout=12000)
        box=canvas.bounding_box()
        assert p.evaluate('point[0]')>box['x']+box['width']*.70
        if args.captures:
            p.screenshot(path=ROOT/'docs/refugio/vida'/('rincon-movil.png' if mobile else 'rincon-pc.png'))
        assert not errors and len(posts)==1, (errors,posts)
        print('Rincón aprendido y recuperado al crecer',mobile,flush=True)
        ctx.close()
        return
    if args.signal:
        canvas=p.locator('canvas')
        canvas.evaluate("c=>c.scrollIntoView({block:'center'})")
        box=canvas.bounding_box()
        x=box['x']+box['width']*.85
        y=box['y']+box['height']*.37
        if mobile: p.touchscreen.tap(x,y)
        else: p.mouse.click(x,y)
        p.get_by_text('Se acerca a la luz',exact=False).wait_for()
        if args.captures:
            p.screenshot(path=ROOT/'docs/refugio/vida'/('senal-movil.png' if mobile else 'senal-pc.png'))
        p.get_by_text('¡Encontró la luz!',exact=False).wait_for()
        assert p.evaluate('point[0]')>box['x']+box['width']*.74
        p.emulate_media(reduced_motion='reduce')
        canvas.press('Shift+ArrowLeft')
        p.wait_for_function('point[0]<'+str(box['x']+box['width']*.3))
        data['mascota']=pet('cria',7,4)
        p.emulate_media(reduced_motion='no-preference')
        p.reload()
        loaded()
        canvas.press('Shift+ArrowRight')
        p.get_by_text('Inclina las hojas hacia tu señal',exact=False).wait_for()
        assert not errors and len(posts)==1, (errors,posts)
        print('Señal, teclado, movimiento reducido y raíz',mobile,flush=True)
        ctx.close()
        return
    if args.landings:
        args.landings.mkdir(parents=True,exist_ok=True)
        for ix in range(9):
            data['mascota']=pet('cria',ix,13)
            p.reload()
            loaded()
            canvas=p.locator('canvas')
            canvas.focus()
            for _ in range(4):
                canvas.press('ArrowUp')
            p.wait_for_timeout(160)
            canvas.press('Space')
            p.wait_for_timeout(830)
            p.locator('.rf-stage').screenshot(path=args.landings/f"{'mobile' if mobile else 'pc'}-{ix}.jpg")
            assert not errors and len(posts)==1, (errors,posts)
        print('Aterrizajes de nueve especies',mobile,flush=True)
        ctx.close()
        return
    if args.stroke:
        p.locator('canvas').evaluate("c=>c.scrollIntoView({block:'center'})")
        p.wait_for_timeout(150)
        button=p.locator('[data-tool=pet]')
        x,y=center(button)
        if mobile:
            def touch(kind,x,y):
                points=[] if kind=='touchEnd' else [dict(x=x,y=y)]
                dev.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=points))
            touch('touchStart',x,y)
        else:
            p.mouse.move(x,y)
            p.mouse.down()
        r=p.locator('canvas').bounding_box()['width']*0.121
        x,y=p.evaluate('point')
        for i in range(76):
            at=x+r*(abs(i%24-12)/10-0.6)
            if mobile: touch('touchMove',at,y)
            else: p.mouse.move(at,y)
            p.wait_for_timeout(20)
        if args.captures:
            p.screenshot(path=ROOT/'docs/refugio/vida'/('mano-movil.png' if mobile else 'mano-pc.png'))
        if mobile: touch('touchEnd',x,y)
        else: p.mouse.up()
        p.get_by_text('Disfrutó la caricia.',exact=True).wait_for()
        assert '· 1 caricia ·' in p.locator('.rf-observe').inner_text()
        assert len(posts)==1 and not errors, (posts,errors)
        print('Caricia continua única',mobile,flush=True)
        ctx.close()
        return
    if args.rally:
        p.locator('.rf-toys button').first.click()
        tool=p.locator('[data-tool=toy]')
        tool.focus()
        for turn in range(1,4):
            p.get_by_role('button',name='Devolver').wait_for(timeout=15000)
            assert tool.evaluate('b=>b===document.activeElement')
            p.keyboard.press('Enter')
            p.get_by_role('button',name='En vuelo').wait_for()
            p.keyboard.press('Enter')
            assert f'Devoluciones · {turn}' in p.locator('.rf-tip').inner_text()
            if turn==2:
                p.emulate_media(reduced_motion='reduce')
                p.get_by_role('button',name='Devolver').wait_for(timeout=2500)
                p.emulate_media(reduced_motion='no-preference')
        p.get_by_text('¡Dúo perfecto!',exact=False).wait_for(timeout=15000)
        assert tool.evaluate('b=>b===document.activeElement')
        assert len(posts)==1 and not errors, (posts,errors)
        data['mascota']=pet('juvenil',1,19)
        p.reload()
        loaded()
        p.locator('.rf-notebook summary').click()
        p.get_by_text('Recuerda el sello que dibujaron juntos con la pelota.',exact=True).wait_for()
        assert len(posts)==1 and not errors
        p.get_by_text('Quiere repetir el dúo con la pelota',exact=False).wait_for()
        assert p.locator('[data-wish]').inner_text().startswith('Pelota')
        p.locator('.rf-notebook summary').click()
        p.locator('canvas').evaluate("c=>c.scrollIntoView({block:'center'})")
        if args.captures:
            p.screenshot(path=ROOT/'docs/refugio/vida'/('invitacion-movil.png' if mobile else 'invitacion-pc.png'))
        tool.press('Enter')
        p.get_by_role('button',name='Devolver').wait_for(timeout=15000)
        assert p.locator('[data-wish]').count()==0
        assert len(posts)==1 and not errors
        print('Dúo sin perder el foco ni duplicar turnos',mobile,flush=True)
        ctx.close()
        return
    if args.input:
        # Solo el dibujo síncrono del clic. Un cuadro autónomo entre el
        # contacto y la activación del botón daría un falso positivo.
        p.evaluate("""()=>{
          window.responses=[]
          let start, active=false
          document.addEventListener('pointerdown', e=>{
            if(e.target.closest('.rf-toys button')) start=performance.now()
          },true)
          document.addEventListener('click', e=>{
            active=!!e.target.closest('.rf-toys button')
          },true)
          document.addEventListener('click', ()=>{active=false})
          const proto=CanvasRenderingContext2D.prototype, draw=proto.drawImage
          proto.drawImage=function(...args){
            const result=draw.apply(this,args)
            if(active && this.canvas.closest('.rf-stage')){
              responses.push(performance.now()-start)
              active=false
            }
            return result
          }
        }""")
        for index in range(100):
            toy=p.locator('.rf-toys button').nth(index%3)
            toy.tap() if mobile else toy.click()
        times=sorted(p.evaluate('responses'))
        assert len(times)==100 and len(posts)==1 and not errors, (len(times),posts,errors)
        print('Contacto a dibujo, móvil, n, p95 y máximo en ms',mobile,len(times),times[94],times[-1],flush=True)
        ctx.close()
        return
    snap('bosque')
    drag(center(p.locator('[data-tool=pet]')),p.evaluate('point'))
    p.get_by_text('1 caricia',exact=False).wait_for()
    before=p.evaluate('point')
    drag(before,[before[0]+70,before[1]-80])
    p.wait_for_timeout(100)
    after=p.evaluate('point')
    assert after[0]>before[0]+35 and after[1]<before[1]-15,(before,after)
    p.wait_for_timeout(650)
    p.locator('.rf-toys button').first.click()
    snap('juego')
    assert len(posts)==1
    drag(center(p.locator('[data-tool=care]')),p.evaluate('point'))
    p.get_by_text('Ganaste 1 punto',exact=False).wait_for()
    assert len(posts)==2
    p.wait_for_timeout(400)
    p.emulate_media(reduced_motion='reduce')
    p.wait_for_timeout(100)
    start=p.evaluate('samples.length')
    p.wait_for_timeout(150)
    assert start==p.evaluate('samples.length')
    # Sin reloj continuo, soltar no debe añadir un empujón horizontal.
    canvas=p.locator('canvas')
    canvas.focus()
    canvas.press('ArrowUp')
    canvas.press('ArrowRight')
    held=p.evaluate('point')
    canvas.press('Space')
    landed=p.evaluate('point')
    assert abs(held[0]-landed[0])<1 and landed[1]>held[1], (held,landed)
    for _ in range(2):
        p.locator('[data-tool=pet]').click()
        p.wait_for_timeout(1300)
    p.get_by_text('3 caricias',exact=False).wait_for()
    p.locator('.rf-toys button').nth(2).click()
    p.get_by_role('button',name='Devolver').click()
    p.get_by_text('Devoluciones',exact=False).wait_for()
    for _ in range(2):
        p.get_by_role('button',name='Devolver').click()
    p.get_by_text('¡Dúo perfecto!',exact=False).wait_for()
    if args.sheet:
        p.locator('.rf-stage').screenshot(path=args.sheet/('sello-movil.jpg' if mobile else 'sello-pc.jpg'))
    assert len(posts)==2
    for width in (320,360,390,680,681,719,720,721,768,844,899,900,901,1024,1099,1100,1101,1366,1920):
        p.set_viewport_size({'width':width,'height':390 if width==844 else 844})
        assert p.locator('.rf').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),width
    p.set_viewport_size({'width':390 if mobile else 1366,'height':844 if mobile else 900})
    p.emulate_media(reduced_motion='no-preference')
    for i in range(50 if args.long else 4):
        p.locator('.rf-header button').click()
        p.wait_for_timeout(50)
        count=p.evaluate('samples.length')
        p.wait_for_timeout(70)
        assert count==p.evaluate('samples.length'),'Bucle tras desmontar'
        p.evaluate('point=null; openPet()')
        loaded()
    assert not errors,errors
    print('Gestos y ciclo de vida OK',mobile,'latencias',p.evaluate('latencies.slice(0,4)'),flush=True)
    if not args.long:
        # Un POST confirmado en servidor pierde su respuesta. El GET concilia sin repetirlo.
        data['mascota']=pet('cria',1,13)
        drop.append(True)
        p.reload()
        loaded()
        p.locator('[data-tool=care]').click()
        p.get_by_text('Estado actualizado',exact=False).wait_for()
        assert len(posts)==3 and p.locator('[data-tool=care]').is_disabled()
        assert not p.get_by_text('Ganaste 1 punto',exact=False).count()
        # Un recurso ilegible debe mantener accesibles las operaciones de servidor.
        data['mascota']=pet('adulto',2,32)
        data['mascota']['nombre']='X'*32
        p.route('**/adulto.webp',lambda r:r.abort())
        p.reload()
        p.get_by_role('button',name='Recargar ilustración').wait_for()
        assert p.locator('[data-tool=care]').is_enabled()
        assert p.locator('.rf').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        p.unroute('**/adulto.webp')
        p.get_by_role('button',name='Recargar ilustración').click()
        loaded()
        assert not errors,errors
        if args.sheet and not mobile:
            p.set_viewport_size({'width':610,'height':860})
            for stage,days in [('huevo',2),('cria',4),('juvenil',19),('adulto',32)]:
                for ix in range(9):
                    data['mascota']=pet(stage,ix,days)
                    p.reload()
                    loaded()
                    p.locator('[data-tool=pet]').click()
                    p.locator('.rf-stage').screenshot(path=args.sheet/f'{stage}-{ix}.jpg')
            assert not errors,errors
    if args.long:
        p.wait_for_timeout(10000)
        for i in range(3):
            p.evaluate('samples=[];cost=[];latencies=[]')
            start=monotonic()
            for j in range(20):
                p.locator('.rf-toys button').nth(j%3).click()
                p.wait_for_timeout(max(0,(start+(j+1)*3-monotonic())*1000))
            print('Medición',mobile,i,p.evaluate("""()=>{
              const dif=samples.slice(1).map((n,i)=>n-samples[i])
              const p95=a=>a.sort((a,b)=>a-b)[Math.ceil(a.length*.95)-1]
              return {fps:1000*(samples.length-1)/(samples.at(-1)-samples[0]),ms:p95(dif),cost:p95(cost),input:p95(latencies)}
            }"""),flush=True)
    ctx.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--captures',action='store_true')
    parser.add_argument('--tabs',action='store_true')
    parser.add_argument('--corner',action='store_true')
    parser.add_argument('--signal',action='store_true')
    parser.add_argument('--landings',type=Path)
    parser.add_argument('--stroke',action='store_true')
    parser.add_argument('--rally',action='store_true')
    parser.add_argument('--input',action='store_true')
    parser.add_argument('--long',action='store_true')
    parser.add_argument('--sheet',type=Path)
    opts=parser.parse_args()
    if not __debug__:
        raise RuntimeError('Usar Python sin -O')
    ART.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp,server(Path(tmp)) as url,sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'),env={'PATH':os.environ['PATH'],'HOME':tmp})
        print(browser.version)
        for mobile in (False,True):
            run(browser,url,opts,mobile)
        browser.close()
