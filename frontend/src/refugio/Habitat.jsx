import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { mount } from './runtime'
import { portrait } from './art'

const moods = {
  happy: 'Feliz',
  calm: 'En calma',
  sleepy: 'Con sueño',
  shy: 'Con cautela',
  curious: 'Con curiosidad',
  surprised: '¡Sorpresa!',
  playful: 'Con ganas de jugar',
}
const toys = { ball: 'Pelota', feather: 'Pluma', bubble: 'Burbuja' }
const places = { 0: 'colmena', 3: 'ceniza', 4: 'oasis', 8: 'laguna' }
const habitats = [
  'Colmena de ámbar',
  'Bosque de esporas',
  'Sendero antiguo',
  'Claro de ceniza',
  'Oasis lunar',
  'Dosel de hojas',
  'Manantial',
  'Jardín carnívoro',
  'Laguna de jade',
]

export function Portrait({ pet }) {
  const art = portrait(pet.etapa, pet.atlas)
  if (!art) return <span aria-label="Sin retrato">✦</span>
  const pos =
    art.columns === 1 ? 'center' : (art.index % 3) * 50 + '% ' + Math.floor(art.index / 3) * 50 + '%'
  return (
    <span
      className="rf-portrait"
      role="img"
      aria-label={pet.especie || 'Huevo misterioso'}
      style={{
        backgroundImage: 'url(' + art.url + ')',
        backgroundSize: art.columns === 1 ? 'contain' : '300% 300%',
        backgroundPosition: pos,
      }}
    />
  )
}

function Notebook({ status, pet }) {
  const zone =
    pet.atlas === 7
      ? { head: 'la copa', back: 'las hojas', belly: 'la base' }
      : { head: 'la parte superior', back: 'el centro', belly: 'la parte inferior' }
  const spot = zone[status.favoriteSpot]
  return (
    <details className="rf-notebook">
      <summary>
        <Icon name="leaf" size={17} />
        Cuaderno de {pet.nombre || pet.especie}
      </summary>
      <dl>
        <dt>Carácter</dt>
        <dd>
          {status.temperament}. {status.signature}.
        </dd>
        <dt>Caricias</dt>
        <dd>
          {spot
            ? 'Le gusta especialmente que le acaricies en ' + spot + '.'
            : 'Prueba a pasar la mano por distintas zonas.'}
        </dd>
        <dt>Su rincón</dt>
        <dd>
          {status.corner
            ? 'Recuerda tus caricias ' +
              { 230: 'a la izquierda', 500: 'en el centro', 770: 'a la derecha' }[status.corner] +
              ' del claro.'
            : 'Acarícialo dos veces seguidas en la misma zona del claro para que la recuerde.'}
        </dd>
        <dt>Juguetes</dt>
        <dd>
          {status.favorite &&
            'Prefiere ' +
              { ball: 'la pelota', feather: 'la pluma', bubble: 'la burbuja' }[status.favorite] +
              '. '}
          {status.lastToy && status.streak >= 2
            ? 'Últimos juegos seguidos con ' +
              toys[status.lastToy].toLowerCase() +
              ': ' +
              status.streak +
              '.'
            : 'Sus gustos cambian al jugar contigo.'}
        </dd>
        <dt>Dúos</dt>
        <dd>
          {status.duos?.length
            ? 'Recuerda el sello que dibujaron juntos con ' +
              new Intl.ListFormat('es').format(status.duos.map((id) => 'la ' + toys[id].toLowerCase())) +
              '.'
            : 'Devuelve el mismo juguete tres veces y espera a que lo atrape para descubrir su sello.'}
        </dd>
        <dt>El claro</dt>
        <dd>
          {status.gardens
            ? 'Habéis completado ' +
              status.gardens +
              (status.gardens === 1 ? ' paseo.' : ' paseos.') +
              ' Las flores quedan en vuestro rincón.'
            : 'Guía la luciérnaga por tres flores y el claro guardará el recuerdo.'}
        </dd>
      </dl>
      <small>
        {status.temporary
          ? 'No se pudieron guardar los recuerdos nuevos. Durarán hasta que cierres el refugio.'
          : 'Recuerdos de este navegador.'}{' '}
        No afectan a los cuidados ni a los puntos.
      </small>
    </details>
  )
}

function Meter({ icon, title, value }) {
  return (
    <label>
      <Icon name={icon} size={17} />
      {title}
      <meter min="0" max="100" value={value ?? 0} />
    </label>
  )
}

export default function Habitat({ pet, onCare, blocked, event }) {
  const egg = pet.etapa === 'huevo'
  const canvas = useRef(null),
    runtime = useRef(null),
    gesture = useRef(null),
    ghost = useRef(null)
  const [status, show] = useState({})
  const [failed, fail] = useState(false)
  const [tip, hint] = useState('')
  const [selection, setToy] = useState('ball')
  const toy = status.wish?.type || selection
  const [tool, setTool] = useState('move')
  const [attempt, retry] = useState(0)
  const initial = useRef({ pet, reveal: event?.evolved })

  useEffect(() => {
    let instance
    try {
      instance = mount(
        canvas.current,
        initial.current.pet,
        show,
        () => fail(true),
        !attempt && initial.current.reveal,
      )
      runtime.current = instance
    } catch {
      queueMicrotask(() => fail(true))
    }
    const reset = () => {
      gesture.current = null
      ghost.current.hidden = true
      instance?.drag(null)
      instance?.send('cancel')
    }
    window.addEventListener('blur', reset)
    window.addEventListener('orientationchange', reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      window.removeEventListener('blur', reset)
      window.removeEventListener('orientationchange', reset)
      document.removeEventListener('visibilitychange', reset)
      instance?.dispose()
      runtime.current = null
    }
  }, [attempt])
  useEffect(() => {
    if (!event) return
    const timer = setTimeout(() => {
      if (event.consume()) runtime.current?.send(egg ? 'warm' : 'feed')
    }, 0)
    return () => clearTimeout(timer)
  }, [egg, event])

  function locate(e) {
    const box = canvas.current.getBoundingClientRect()
    const x = ((e.clientX - box.left) * 1000) / box.width,
      y = ((e.clientY - box.top) * 600) / box.height
    return { x, y, hit: runtime.current?.hit(x, y) }
  }
  function start(e, mode) {
    if (!e.isPrimary || e.button !== 0 || gesture.current || failed) return
    if (mode === 'toy' && waiting) return
    if (mode === 'care' && (blocked || pet.cuidada_hoy)) return
    const at = locate(e)
    if (status.game) {
      gesture.current = { id: e.pointerId, mode: 'guide' }
      e.currentTarget.setPointerCapture(e.pointerId)
      runtime.current?.guide(at.x, at.y)
      return
    }
    if (mode === 'move' && runtime.current?.onToy(at.x, at.y) && runtime.current.send('return')) return
    if (mode === 'move' && !at.hit) {
      if (egg) return
      mode = 'signal'
    }
    if (mode === 'move' && !runtime.current?.send('grab', at.x, at.y)) return
    gesture.current = { id: e.pointerId, mode, toy, startX: e.clientX, startY: e.clientY, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
    hint('')
    if (mode === 'pet' && at.hit) gesture.current.pet = runtime.current?.send('pet', at.x, at.y)
  }
  function move(e) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    if (g.mode === 'signal') {
      if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > 10) g.moved = true
      return
    }
    if (g.mode === 'guide') {
      const at = locate(e)
      runtime.current?.guide(at.x, at.y)
      return
    }
    if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > 5) g.moved = true
    if (!g.moved) return
    const at = locate(e)
    const rt = runtime.current
    if (g.mode === 'move') rt?.send('move', at.x, at.y)
    else {
      ghost.current.hidden = false
      ghost.current.style.transform = 'translate(' + (e.clientX - 25) + 'px,' + (e.clientY - 25) + 'px)'
      ghost.current.dataset.mode = g.mode
      ghost.current.dataset.contact = String(at.hit)
      rt?.drag({ mode: g.mode, hit: at.hit })
      if (g.mode === 'pet' && at.hit) {
        g.pet = rt?.send(g.pet ? 'stroke' : 'pet', at.x, at.y) || g.pet
      }
    }
  }
  function finish(e, aborted = false) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    const at = locate(e)
    const rt = runtime.current
    ghost.current.hidden = true
    rt?.drag(null)
    if (g.mode === 'signal') {
      if (!aborted && !g.moved && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) <= 10)
        signal(at.x, at.y)
      return
    }
    if (g.mode === 'move') rt?.send(aborted ? 'cancel' : 'release')
    if (aborted) {
      e.currentTarget.dataset.dragged = 'yes'
      return
    }
    if (g.mode === 'pet' && g.moved)
      hint(g.pet ? 'Disfrutó la caricia.' : 'Pasa la mano sobre tu compañero.')
    if (g.mode === 'toy' && g.moved && at.x >= 0 && at.x <= 1000 && at.y >= 0 && at.y <= 600) {
      setToy(g.toy)
      rt?.send('toy', at.x, at.y, g.toy)
      hint('Cuando te lo devuelva, toca el juguete o pulsa Devolver.')
    }
    if (g.mode === 'care' && g.moved) {
      if (at.hit && !blocked && !pet.cuidada_hoy) onCare()
      else hint('Suelta sobre tu compañero o pulsa el botón de cuidado.')
    }
    if (g.moved && g.mode !== 'move') {
      // El navegador genera un clic después de soltar sobre el botón capturado.
      e.currentTarget.dataset.dragged = 'yes'
    }
  }
  const handlers = {
    onPointerDown: (e) => {
      delete e.currentTarget.dataset.dragged
      start(e, e.currentTarget.dataset.tool || tool)
    },
    onPointerMove: move,
    onPointerUp: (e) => finish(e),
    onPointerCancel: (e) => finish(e, true),
    onLostPointerCapture: (e) => finish(e, true),
  }
  function click(e, action) {
    if (!e.detail || !e.currentTarget.dataset.dragged) action()
    delete e.currentTarget.dataset.dragged
  }
  function signal(x, y) {
    const ok = runtime.current?.send('signal', x, y)
    hint(
      ok
        ? 'Toca otro punto del claro para cambiar la señal.'
        : 'Espera a que termine lo que está haciendo.',
    )
  }
  function reposition() {
    setTool('move')
    hint(
      egg
        ? 'Usa las flechas y suelta con espacio.'
        : 'Toca el claro para llamar a tu compañero o usa Mayús y las flechas laterales.',
    )
    canvas.current.focus({ preventScroll: true })
  }
  function keyboard(e) {
    const rt = runtime.current
    const key = e.key
    const delta = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[key]
    if (!rt || (!delta && ![' ', 'Enter', 'Escape'].includes(key))) return
    e.preventDefault()
    if (status.game) {
      if (key === 'Escape') rt.leaveGarden()
      else if (delta) rt.guide(...delta, true)
      else rt.guide()
      return
    }
    if (!egg && e.shiftKey && delta?.[0]) {
      signal(delta[0] < 0 ? 180 : 820, 300)
      return
    }
    if (!delta) {
      rt.send(key === 'Escape' ? 'cancel' : 'release')
      return
    }
    const { x, y } = rt.locate()
    rt.send('grab', x, y)
    rt.send('move', x + delta[0], y + delta[1])
  }
  const waiting = status.returns > status.caught
  const disabled = blocked || pet.cuidada_hoy
  return (
    <section className="rf-habitat" aria-label="Hábitat">
      <div className="rf-stage" data-place={egg ? undefined : places[pet.atlas]}>
        <canvas
          ref={canvas}
          {...handlers}
          onKeyDown={keyboard}
          onBlur={() => runtime.current?.send('cancel')}
          tabIndex={0}
          aria-label={
            status.game
              ? 'Luciérnaga. Usa las flechas para volar, espacio para avanzar y Escape para salir.'
              : (pet.nombre || pet.especie || 'Huevo') +
                '. Mover con flechas y soltar con espacio.' +
                (egg ? '' : ' Mayús y flecha lateral para llamar.')
          }
          className={tool === 'move' ? 'rf-grab' : 'rf-hand'}
        />
        <div className="rf-location">
          <Icon name="leaf" size={15} />
          {egg ? 'Nido del bosque' : habitats[pet.atlas]}
        </div>
        <div className="rf-mood">{moods[status.mood] || 'En calma'}</div>
        {failed && (
          <div className="rf-static">
            <Portrait pet={pet} />
            <button
              onClick={() => {
                fail(false)
                retry((i) => i + 1)
              }}
            >
              Recargar ilustración
            </button>
          </div>
        )}
      </div>
      {status.game && !failed ? (
        <section className="rf-garden" aria-label="Paseo de luz">
          <p role="status">
            <b>{status.game.count} / 3</b>{' '}
            {status.game.count === 3
              ? '¡El claro floreció!'
              : status.game.pollen
                ? 'Lleva el polen hasta tu compañero.'
                : 'Toca la flor dorada o guía la luciérnaga hasta ella.'}
          </p>
          <div>
            <button
              className="rf-primary"
              onClick={() =>
                status.game.count === 3 ? runtime.current.startGarden() : runtime.current.guide()
              }
            >
              <Icon name="star" />
              {status.game.count === 3
                ? 'Otra ronda'
                : status.game.pollen
                  ? 'Llevar a mi compañero'
                  : 'Ir a la flor'}
            </button>
            <button onClick={() => runtime.current.leaveGarden()}>Salir del juego</button>
          </div>
        </section>
      ) : (
        <>
          <div className="rf-tools">
            <button
              className="rf-primary"
              disabled={disabled}
              data-tool="care"
              {...handlers}
              onClick={(e) => click(e, onCare)}
            >
              <Icon name={pet.cuidada_hoy ? 'check' : egg ? 'sun' : 'food'} />
              {pet.cuidada_hoy ? 'Cuidado hoy' : egg ? 'Incubar' : 'Alimentar'}
            </button>
            <button
              disabled={failed}
              aria-pressed={tool === 'pet'}
              data-tool="pet"
              {...handlers}
              onClick={(e) =>
                click(e, () => {
                  setTool('pet')
                  runtime.current?.send('pet')
                  hint('Desliza la mano sobre tu compañero para acariciarlo.')
                })
              }
            >
              <Icon name="hand" />
              Acariciar
            </button>
            <button disabled={failed} aria-pressed={tool === 'move'} onClick={reposition}>
              <Icon name="move" />
              Mover
            </button>
            {!egg && (
              <button
                disabled={failed}
                aria-disabled={waiting}
                data-tool="toy"
                {...handlers}
                onClick={(e) =>
                  click(e, () => {
                    if (waiting) return
                    if (status.canReturn) runtime.current?.send('return')
                    else {
                      setToy(toy)
                      runtime.current?.send('toy', runtime.current.locate().x < 500 ? 810 : 190, 185, toy)
                    }
                    hint('Toca el juguete o pulsa Devolver para mantener el juego.')
                  })
                }
              >
                <Icon name={toy} />
                {waiting ? 'En vuelo' : status.canReturn ? 'Devolver' : 'Jugar'}
              </button>
            )}
          </div>
          <p className="rf-tip">
            {status.returns > 0 && <b>Devoluciones · {status.returns} · </b>}
            {status.returns > 0 && status.caught === status.returns && status.caught % 3 === 0
              ? '¡Dúo perfecto! Tu compañero dibujó su sello.'
              : status.returns > 0
                ? status.caught < status.returns
                  ? 'Ahora le toca a tu compañero…'
                  : 'Devuelve el juguete tres veces para descubrir su sello.'
                : tip ||
                  (egg
                    ? 'Dale calor una vez al día. Puedes mover el huevo con suavidad.'
                    : pet.cuidada_hoy
                      ? 'Ya recibió su cuidado. Toca un lugar libre del claro para llamarlo.'
                      : 'Arrastra la comida hasta tu compañero o pulsa el botón. Toma su cuerpo para moverlo.')}
          </p>
          {!egg && (
            <div className="rf-toys">
              {Object.entries(toys).map(([id, label]) => (
                <button
                  key={id}
                  aria-pressed={id === toy}
                  data-wish={status.wish?.type === id || undefined}
                  onClick={() => {
                    setToy(id)
                    runtime.current?.send('toy', runtime.current.locate().x < 500 ? 810 : 190, 185, id)
                    hint(label + ' en juego. Toca el juguete o pulsa Devolver tras el contacto.')
                  }}
                  disabled={failed}
                >
                  <Icon name={id} size={17} />
                  {label}
                  {status.favorite === id && <span aria-label="favorito">♥</span>}
                </button>
              ))}
              <button
                className="rf-firefly"
                disabled={failed || !status.loaded}
                onClick={() => {
                  hint('')
                  runtime.current?.startGarden()
                }}
              >
                <Icon name="star" size={17} />
                Luciérnaga
              </button>
            </div>
          )}
        </>
      )}
      <div className="rf-meters">
        <Meter icon="bolt" title="Energía" value={status.energy} />
        <Meter icon="leaf" title="Confort" value={status.comfort} />
        <Meter icon="heart" title="Vínculo" value={status.affection} />
      </div>
      {!egg && (
        <>
          <div className="rf-observe">
            <b>
              {status.wish
                ? (status.wish.reunion ? 'Quiere repetir el dúo con la ' : 'Te invita a jugar con la ') +
                  toys[status.wish.type].toLowerCase()
                : status.favoriteTouch
                  ? '¡Encontraste su caricia favorita!'
                  : status.observation || status.signature}
            </b>{' '}
            · {status.pets || 0} {status.pets === 1 ? 'caricia' : 'caricias'} · {status.plays || 0}{' '}
            {status.plays === 1 ? 'juego' : 'juegos'} en este dispositivo
          </div>
          {status.loaded && <Notebook pet={pet} status={status} />}
        </>
      )}
      <div hidden className="rf-ghost" ref={ghost}>
        <Icon name="hand" size={35} />
        <Icon name={egg ? 'sun' : 'food'} size={35} />
        <Icon name={toy} size={35} />
      </div>
    </section>
  )
}
