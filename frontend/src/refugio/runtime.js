import { completedWalks } from './memory'
import { saveVisit } from './notebook'
import { simulationClock } from './clock'
import { garden, guide, steer, paintGarden, paintKeepsake } from './firefly'
import { createWorld, step, interact, snapshotMemory, refreshMemory } from './engine'
import { rasterActor } from './art'
import { drawScene } from './paint'

function recall(key) {
  try {
    return key && JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

export function mount(canvas, pet, notify, fail, reveal, actorFactory = rasterActor) {
  const key = pet.memoria_id && 'refugio.1.' + pet.memoria_id
  const previousMemory = recall(key)
  const world = createWorld({
    atlas: pet.atlas,
    stage: pet.etapa,
    seed: Date.now(),
    memory: previousMemory,
  })
  let gardens = completedWalks(previousMemory, world.profile.id)
  const actor = actorFactory(world)
  const ctx = canvas.getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let active = true,
    visible = false,
    loaded = false,
    frame = 0
  const advance = simulationClock()
  const snapshot = () => JSON.stringify({ ...snapshotMemory(world), gardens })
  let memory = snapshot(),
    initial = true,
    pending = 0,
    temporary = !key,
    drag = null,
    lastState = '',
    lastPetTime = -Infinity
  let game = null
  function progress() {
    if (!game) return
    const result = guide(game, world, reduced.matches)
    if (result === 'deliver') {
      world.reaction = 1
      if (game.count === 3) {
        gardens = Math.min(999999, gardens + 1)
        world.toy = null
        world.until = world.tick + 45
        world.mood = 'happy'
        world.observation = 'Contempla las flores que habéis abierto'
      }
    }
    if (result) publish()
  }
  function receive() {
    if (!active || pending || temporary || snapshot() !== memory) return
    const saved = recall(key)
    if (!refreshMemory(world, saved)) return
    gardens = completedWalks(saved, world.profile.id)
    memory = snapshot()
    publish()
    if (reduced.matches) paint()
  }
  function changed(event) {
    if (event.key === key && event.newValue) receive()
  }
  function persist(base, next) {
    function unavailable() {
      pending--
      temporary = true
      if (active) publish()
    }
    pending++
    function done() {
      pending--
      if (!pending) receive()
    }
    try {
      saveVisit(key, JSON.parse(base), JSON.parse(next)).then(done, unavailable)
    } catch {
      unavailable()
    }
  }
  function publish() {
    if (!active) return
    const next = snapshot()
    if (!temporary && (initial || memory !== next)) {
      const base = memory
      initial = false
      memory = next
      persist(base, next)
    }
    const state = {
      temporary,
      mood: world.mood,
      action: world.action,
      energy: Math.round(world.energy * 100),
      comfort: Math.round(world.comfort * 100),
      affection: Math.round(world.affection * 100),
      wish: game ? null : world.wish,
      favorite: world.memory.favorite,
      pets: world.memory.pets,
      corner: world.memory.corner,
      plays: world.memory.plays,
      signature: world.profile.signature,
      temperament: world.profile.temperament,
      gardens,
      favoriteSpot: world.memory.favoriteSpot,
      favoriteTouch: world.action === 'pet' && world.favoriteTouch,
      greeting: world.greeting,
      lastToy: world.memory.lastToy,
      streak: world.memory.streak,
      observation: world.observation,
      game: game && { count: game.count, pollen: game.pollen },
      loaded,
      returns: world.toy?.returns,
      caught: world.toy?.caught,
      duos: [...world.memory.duos],
      canReturn: world.toy && !world.toy.guided && world.toy.hits > world.toy.lastReturnedHit,
    }
    const label = JSON.stringify(state)
    if (label !== lastState) {
      lastState = label
      notify(state)
    }
  }
  function paint() {
    if (!active || !loaded || !visible || document.hidden) return
    try {
      drawScene(canvas, ctx, actor, world, reduced.matches, drag, reveal)
      if (game) paintGarden(ctx, game, world, reduced.matches)
      else paintKeepsake(ctx, world, gardens, reduced.matches)
    } catch {
      loaded = false
      fail()
    }
  }
  function run(time) {
    frame = 0
    if (!active || !loaded || !visible || document.hidden) return
    const count = advance(time)
    for (let i = 0; i < count; i++) {
      progress()
      step(world)
    }
    if (count || time === 0) paint()
    if (world.tick % 12 < count || (world.toy && world.tick - world.toy.trickAt < count)) publish()
    if (!reduced.matches && loaded) frame = requestAnimationFrame(run)
  }
  // En modo reducido se resuelve solo el lanzamiento pendiente, sin
  // programar cuadros ni consumir la siguiente devolución del jugador.
  function settleThrow() {
    const toy = world.toy
    if (!toy || toy.guided || world.grabbed || toy.hits > toy.lastReturnedHit) return
    for (let i = 0; i <= 720 && world.toy && toy.hits === toy.lastReturnedHit; i++) step(world)
  }
  function settleSignal() {
    for (let i = 0; i < 800 && world.signal && world.signal.phase !== 'answer'; i++) step(world)
    // Volver a mostrar el lienzo no debe adelantar una respuesta ya resuelta.
    while (world.signal?.phase === 'answer' && world.tick - world.signal.answered < 12) step(world)
  }
  function sync() {
    cancelAnimationFrame(frame)
    advance(null)
    if (!visible || document.hidden) cancel()
    else if (active && loaded && reduced.matches) {
      if (game) progress()
      else if (world.signal) settleSignal()
      else settleThrow()
      publish()
    }
    paint()
    if (active && loaded && visible && !document.hidden && !reduced.matches)
      frame = requestAnimationFrame(run)
  }
  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    paint()
  }
  const size = new ResizeObserver(resize)
  const view = new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting
    sync()
  })
  function cancel() {
    drag = null
    if (interact(world, 'cancel') && reduced.matches) for (let i = 0; i < 60; i++) step(world)
    paint()
  }
  size.observe(canvas)
  view.observe(canvas)
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('blur', cancel)
  window.addEventListener('storage', changed)
  reduced.addEventListener('change', sync)
  actor.ready
    .then(() => {
      if (!active) return
      loaded = true
      publish()
      sync()
    })
    .catch(() => {
      if (active) fail()
    })
  function send(action, x, y, type) {
    if (reduced.matches && action === 'pet' && performance.now() - lastPetTime >= 1250) {
      for (let i = 0; i < 75; i++) step(world)
      lastPetTime = performance.now()
    }
    // Sin reloj continuo no hay una velocidad temporal fiable al soltar.
    if (reduced.matches && action === 'signal' && world.action === 'eat') {
      // La comida ya se confirmó. El modo estático no acaba por sí solo el gesto.
      for (let i = 0; i < 110 && world.action === 'eat'; i++) step(world)
    }
    const input = reduced.matches && action === 'release' ? 'cancel' : action
    const ok = interact(world, input, x, y, type)
    if (ok && reduced.matches && action === 'signal') settleSignal()
    if (ok && reduced.matches && ['release', 'cancel', 'toy', 'return'].includes(action)) {
      if (action === 'toy' || action === 'return') settleThrow()
      else {
        for (let i = 0; i < 60; i++) step(world)
        settleThrow()
      }
    }
    publish()
    paint()
    return ok
  }
  return {
    send,
    startGarden() {
      if (world.atlas === null || !loaded) return
      interact(world, 'cancel')
      const next = garden(world, game ? game.round + 1 : gardens)
      if (!interact(world, 'firefly', next.x, next.y, 'bubble')) return
      game = next
      // En modo reducido no hay reloj continuo. Resolver la anticipación
      // antes del primer gesto permite que la entrega se reconozca al tocar.
      if (reduced.matches) {
        for (let i = 0; i < 140 && world.action !== 'play'; i++) step(world)
      }
      publish()
      paint()
    },
    leaveGarden() {
      if (!game) return
      game = null
      world.toy = null
      world.observation = 'Observa el claro'
      world.mood = 'calm'
      world.until = world.tick + 1
      publish()
      paint()
    },
    guide(x, y, relative = false) {
      if (!game || game.count === 3) return
      if (relative) steer(game, game.tx + x, game.ty + y)
      else if (x === undefined) {
        if (game.pollen) steer(game, world.x, world.y, true)
        else steer(game, ...game.flowers[game.count])
      } else steer(game, x, y, game.pollen && Math.hypot(x - world.x, y - world.y) < world.radius)
      if (reduced.matches) {
        progress()
        step(world)
        publish()
        paint()
      }
    },
    drag(next) {
      if (drag?.mode === next?.mode && drag?.hit === next?.hit) return
      drag = next
      paint()
    },
    onToy(x, y) {
      const t = world.toy
      return t && Math.hypot(t.x - x, t.y - y) <= t.radius + 30
    },
    hit(x, y) {
      return Math.hypot(x - world.x, y - world.y) <= world.radius * 1.15
    },
    locate() {
      return { x: world.x, y: world.y }
    },
    dispose() {
      active = false
      cancelAnimationFrame(frame)
      size.disconnect()
      view.disconnect()
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('blur', cancel)
      window.removeEventListener('storage', changed)
      reduced.removeEventListener('change', sync)
      actor.dispose()
    },
  }
}
