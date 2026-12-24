import { createWorld, step, interact, snapshotMemory } from './engine'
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
  const world = createWorld({ atlas: pet.atlas, stage: pet.etapa, seed: Date.now(), memory: recall(key) })
  const actor = actorFactory(world)
  const ctx = canvas.getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let active = true,
    visible = false,
    loaded = false,
    frame = 0,
    previous = null,
    debt = 0
  let memory = '',
    drag = null,
    lastState = '',
    lastPetTime = -Infinity
  function publish() {
    if (!active) return
    const next = JSON.stringify(snapshotMemory(world))
    if (key && memory !== next) {
      try {
        const saved = recall(key)
        if (world.atlas !== null || !saved || saved.species === 'huevo') {
          const record = JSON.parse(next)
          if (saved?.version === record.version) {
            for (const k of ['feeds', 'plays', 'pets'])
              record[k] = Math.max(record[k], Number(saved[k]) || 0)
            for (const k of Object.keys(record.preferences))
              record.preferences[k] = Math.max(record.preferences[k], Number(saved.preferences?.[k]) || 0)
          }
          localStorage.setItem(key, JSON.stringify(record))
        }
      } catch {
        /* almacenamiento opcional */
      }
      memory = next
    }
    const state = {
      mood: world.mood,
      action: world.action,
      energy: Math.round(world.energy * 100),
      comfort: Math.round(world.comfort * 100),
      affection: Math.round(world.affection * 100),
      favorite: world.memory.favorite,
      pets: world.memory.pets,
      plays: world.memory.plays,
      signature: world.profile.signature,
      loaded,
      returns: world.toy?.returns,
      canReturn: world.toy && world.toy.hits > world.toy.returns,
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
    } catch {
      loaded = false
      fail()
    }
  }
  function run(time) {
    frame = 0
    if (!active || !loaded || !visible || document.hidden) return
    debt += previous === null ? 0 : Math.min(100, time - previous)
    previous = time
    let count = 0
    while (debt >= 1000 / 60 && count < 5) {
      step(world)
      debt -= 1000 / 60
      count++
    }
    if (count === 5) debt %= 1000 / 60
    if (count || time === 0) paint()
    if (world.tick % 12 < count) publish()
    if (!reduced.matches && loaded) frame = requestAnimationFrame(run)
  }
  function sync() {
    cancelAnimationFrame(frame)
    previous = null
    debt = 0
    if (!visible || document.hidden) cancel()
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
    const ok = interact(world, action, x, y, type)
    if (ok && reduced.matches && ['release', 'cancel', 'toy', 'return'].includes(action)) {
      const play = action === 'toy' || action === 'return'
      const hits = world.toy?.hits
      const limit = play ? 720 : 60
      for (let i = 0; i < limit; i++) {
        step(world)
        if (play && (!world.toy || world.toy.hits > hits)) break
      }
    }
    publish()
    paint()
    return ok
  }
  return {
    send,
    drag(next) {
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
      reduced.removeEventListener('change', sync)
      actor.dispose()
    },
  }
}
