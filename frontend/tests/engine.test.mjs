import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, step, interact, snapshotMemory, PROFILES } from '../src/refugio/engine.js'

const stages = ['huevo', 'cria', 'juvenil', 'adulto']
const toys = ['ball', 'feather', 'bubble']
const make = (atlas = 1, seed = 42, stage = 'cria', memory) => createWorld({ atlas, seed, stage, memory })
function advance(w, steps) {
  for (let i = 0; i < steps; i++) step(w)
}

function safe(w) {
  const r = w.radius
  if (
    !(
      w.x >= r &&
      w.x <= 1000 - r &&
      w.y >= r &&
      w.y <= w.ground - r &&
      Math.abs(w.vx) < 400 &&
      Math.abs(w.vy) < 1100 &&
      Math.abs(w.angle) <= 0.4 &&
      w.energy >= 0 &&
      w.energy <= 1 &&
      w.comfort >= 0 &&
      w.comfort <= 1 &&
      w.curiosity >= 0 &&
      w.curiosity <= 1 &&
      w.affection >= 0 &&
      w.affection <= 1 &&
      w.reaction >= 0 &&
      w.reaction <= 1 &&
      w.blink >= 0 &&
      w.blink <= 1 &&
      Math.abs(w.lookX) <= 1 &&
      Math.abs(w.lookY) <= 1 &&
      (!w.toy || (w.toy.x >= 0 && w.toy.x <= 1000 && w.toy.y >= 0 && w.toy.y <= 510))
    )
  ) {
    assert.fail(JSON.stringify(w))
  }
}

test('el huevo comparte perfil, responde sin revelar especie y nunca eclosiona por gestos', () => {
  const egg = make(8, 9, 'huevo')
  assert.deepEqual(egg, make(0, 9, 'huevo'))
  assert.equal(egg.atlas, null)
  assert.equal(interact(egg, 'toy'), false)
  for (let i = 0; i < 300; i++) interact(egg, 'pet', 500, 380)
  assert.equal(egg.memory.pets, 1)
  assert.equal(egg.mood, 'happy')
  assert.ok(egg.reaction > 0)
  interact(egg, 'warm')
  advance(egg, 1200)
  assert.equal(egg.stage, 'huevo')
  assert.equal(egg.x, 500)
  assert.equal(egg.memory.feeds, 1)
  assert.throws(() => make(9), RangeError)
  assert.throws(() => make(null), RangeError)
  assert.throws(() => make(1, 1, 'desconocida'), RangeError)
})

test('arrastre con desplazamiento, bordes, caída acotada, cancelación e impacto único', () => {
  for (const atlas of [0, 1, 2, 4, 6, 7]) {
    const w = make(atlas)
    assert.equal(interact(w, 'grab', 0, 0), false)
    interact(w, 'grab', w.x + 10, w.y - 5)
    interact(w, 'move', 360, 220)
    assert.equal(w.x, 350)
    assert.equal(w.y, 225)
    interact(w, 'move', -1e5, -1e5)
    assert.equal(w.x, w.radius)
    assert.equal(w.y, w.radius)
    interact(w, 'release')
    let impacts = 0
    for (let i = 0; i < 80; i++) {
      const before = w.impact
      step(w)
      safe(w)
      if (w.impact > before) impacts++
    }
    assert.equal(impacts, 1)
    assert.equal(w.y, w.ground - w.radius)
    interact(w, 'grab')
    interact(w, 'move', 750, 180)
    interact(w, 'cancel')
    assert.equal(w.vx, 0)
    assert.equal(w.grabbed, false)
    assert.equal(interact(w, 'move', NaN, Infinity), false)
  }
})

test('un gesto aceptado al dormir despierta al compañero sin bloquear el cuidado', () => {
  const w = make(7)
  w.energy = 0.1
  advance(w, 120)
  assert.equal(w.action, 'sleep')
  assert.equal(w.blink, 1)
  interact(w, 'feed')
  assert.equal(w.action, 'eat')
  assert.equal(w.comfort, 1)
  assert.ok(w.energy > 0.38)
  advance(w, 120)
  assert.notEqual(w.action, 'sleep')
})

test('memoria por especie, sin referencias compartidas ni datos ajenos, solo aprende por contacto', () => {
  const w = make()
  interact(w, 'toy', 840, 130, 'feather')
  assert.equal(w.memory.plays, 0)
  advance(w, 740)
  assert.equal(w.memory.plays, 1)
  assert.equal(w.toy, null)
  assert.equal(w.memory.favorite, 'feather')
  interact(w, 'pet')
  const saved = snapshotMemory(w)
  const next = make(1, 9, 'juvenil', saved)
  assert.deepEqual(snapshotMemory(next), saved)
  assert.equal(next.affection, w.affection)
  assert.equal(make(4, 9, 'juvenil', saved).memory.plays, 0)
  saved.preferences.feather = 300
  assert.equal(next.memory.preferences.feather, 1)
  const corrupt = { ...saved, pets: Infinity, feeds: -4, secret: 'no copiar' }
  const clean = make(1, 9, 'cria', corrupt).memory
  assert.equal(clean.pets, 0)
  assert.equal(clean.feeds, 0)
  assert.equal(Object.hasOwn(clean, 'secret'), false)
})

function trace(w) {
  switch (w.tick) {
    case 20:
      interact(w, 'pet')
      break
    case 180:
      interact(w, 'grab')
      break
    case 192:
      interact(w, 'move', 735, 155)
      break
    case 210:
      interact(w, 'release')
      break
    case 350:
      interact(w, 'toy', 130, 240, 'ball')
      break
    case 1090:
      interact(w, w.stage === 'huevo' ? 'warm' : 'feed')
      break
    case 1500:
      interact(w, 'toy', 760, 280, 'bubble')
      break
  }
  step(w)
}

test('36 combinaciones × 3 semillas × 60 s, mismo paso lógico con cuadros de 30/60/120 Hz', () => {
  for (const stage of stages)
    for (const atlas of PROFILES.keys())
      for (const seed of [1, 271, 98765]) {
        const reference = make(atlas, seed, stage)
        const variants = [30, 60, 120].map((hz) => ({ hz, w: make(atlas, seed, stage) }))
        for (let second = 0; second < 60; second++) {
          const checkpoints = []
          for (let i = 0; i < 60; i++) {
            trace(reference)
            safe(reference)
            checkpoints.push([reference.x, reference.y, reference.action, reference.rng, reference.mood])
          }
          for (const { hz, w } of variants) {
            for (let frame = 1; frame <= hz; frame++) {
              const end = second * 60 + Math.floor((frame * 60) / hz)
              while (w.tick < end) {
                const expected = checkpoints[w.tick % 60]
                trace(w)
                assert.deepEqual([w.x, w.y, w.action, w.rng, w.mood], expected)
              }
            }
            assert.deepEqual(w, reference)
          }
        }
      }
})

test('100 pares ante una pluma, aproximación de Funjiggo frente a retirada de LAGarto', (t) => {
  const results = []
  for (let seed = 1; seed <= 100; seed++) {
    const pair = [1, 4].map((atlas) => {
      const w = make(atlas, seed)
      interact(w, 'toy', 850, 180, 'feather')
      advance(w, 45)
      const x = w.x
      while (!w.memory.plays && w.tick < 720) step(w)
      assert.equal(w.memory.plays, 1)
      return { x, tick: w.tick }
    })
    results.push(pair)
  }
  const wins = results.filter(([a, b]) => a.x > 500 && b.x < 500 && a.tick < b.tick).length
  const median = (i) => results.map((pair) => pair[i].tick).sort((a, b) => a - b)[49]
  t.diagnostic(JSON.stringify({ wins, funjiggoTicks: median(0), lagartoTicks: median(1) }))
  assert.ok(wins >= 70)
})

test('firmas distintas con igual semilla, iniciativa sin entrada, raíz inmóvil y natación', () => {
  const paths = new Set()
  for (const atlas of PROFILES.keys()) {
    const w = make(atlas)
    const path = []
    for (let tick = 0; tick < 285; tick++) {
      step(w)
      if (atlas === 7) assert.equal(w.x, 500)
      if (tick % 15 === 0) path.push([Math.round(w.x), Math.round(w.y), Math.round(w.angle * 50)])
    }
    if (atlas === 8) assert.ok(w.y < w.ground - w.radius)
    paths.add(JSON.stringify(path))
    assert.equal(w.memory.plays + w.memory.feeds, 0)
  }
  assert.equal(paths.size, PROFILES.length)
})

test('seis semanas de visitas diarias y ausencias, la edad solo cambia al hidratar cada sesión', () => {
  for (const atlas of PROFILES.keys()) {
    let memory
    for (let day = 0; day < 42; day++) {
      const stage = day < 3 ? 'huevo' : day < 14 ? 'cria' : day < 30 ? 'juvenil' : 'adulto'
      const w = make(atlas, day + 1, stage, memory)
      interact(w, 'pet')
      advance(w, 90)
      interact(w, stage === 'huevo' ? 'warm' : 'feed')
      advance(w, 120)
      interact(w, 'toy', 310, 160, toys[day % 3])
      advance(w, 1590)
      safe(w)
      assert.equal(w.stage, stage)
      memory = snapshotMemory(w)
      assert.equal(memory.feeds, day + 1)
      assert.equal(memory.pets, memory.feeds)
    }
    const restored = make(atlas, 42, 'adulto', memory)
    assert.deepEqual(snapshotMemory(restored), memory)
    assert.equal(restored.tick, 0)
    assert.equal(restored.action, 'idle')
    assert.equal(restored.toy, null)
  }
})

// Ejecutar la matriz completa con REFUGIO_LONG=1. El modo normal también
// cubre la autonomía y la recuperación después de agotar energía.
test('simulación continua, sin abandono de límites ni cambios de estado oscilantes', (t) => {
  const extended = process.env.REFUGIO_LONG === '1'
  const seeds = extended ? 100 : 1
  const seconds = extended ? 600 : 180
  let total = 0,
    transitions = 0,
    flicker = 0,
    sleep = 0,
    wakes = 0
  const states = {}
  for (const stage of stages)
    for (const atlas of PROFILES.keys())
      for (let seed = 1; seed <= seeds; seed++) {
        const w = make(atlas, seed, stage)
        const changes = []
        for (let tick = 0; tick < seconds * 60; tick++) {
          const before = w.action
          step(w)
          safe(w)
          total++
          states[w.action] = (states[w.action] || 0) + 1
          if (before === w.action) continue
          if (w.action === 'sleep') sleep++
          if (before === 'sleep') wakes++
          transitions++
          changes.push(tick)
          if (changes.length > 3) changes.shift()
          if (changes.length === 3 && tick - changes[0] < 120) flicker++
        }
        assert.equal(w.memory.plays + w.memory.pets + w.memory.feeds, 0)
        assert.equal(w.stage, stage)
      }
  t.diagnostic(JSON.stringify({ seeds, seconds, total, transitions, flicker, sleep, wakes, states }))
  assert.ok(sleep > 0 && wakes > 0)
  assert.equal(flicker, 0)
})

test('100 sueltas desde reposo, gravedad frente a reposición instantánea', (t) => {
  const samples = []
  for (const stage of stages)
    for (let i = 0; i < 25; i++) {
      const w = make(i % 9, i + 1, stage)
      interact(w, 'grab')
      interact(w, 'move', 500, w.radius + i * 3)
      advance(w, 10)
      interact(w, 'release')
      const distance = w.ground - w.radius - w.y
      let maxStep = 0
      while (w.y < w.ground - w.radius && w.tick < 70) {
        const prev = w.y
        step(w)
        safe(w)
        maxStep = Math.max(maxStep, w.y - prev)
      }
      assert.equal(w.y + w.radius, w.ground)
      assert.ok(maxStep < 15)
      assert.ok(w.tick - 10 <= 40)
      samples.push({ distance, maxStep, steps: w.tick - 10 })
    }
  for (const key of ['distance', 'maxStep', 'steps']) {
    const a = samples.map((o) => o[key]).sort((a, b) => a - b)
    t.diagnostic(JSON.stringify({ key, median: a[49], p95: a[94], max: a[99] }))
  }
})

test('1000 invitaciones sin dibujo intermedio, comparar 160 pasos frente al primer contacto', (t) => {
  let late = 0,
    max = 0
  for (let i = 0; i < 1000; i++) {
    const w = make(Math.floor(i / 3) % 9, i + 1, stages[(i % 3) + 1])
    const type = toys[Math.floor(i / 27) % 3]
    interact(w, 'toy', 1000 * (((i * 51) % 499) / 499), 600 * (((i * 47) % 499) / 499), type)
    while (!w.memory.plays && w.tick < 720) {
      step(w)
      safe(w)
    }
    assert.equal(w.memory.plays, 1, JSON.stringify({ i, type, atlas: w.atlas, stage: w.stage }))
    if (w.tick > 160) late++
    max = Math.max(max, w.tick)
  }
  t.diagnostic(JSON.stringify({ late, max }))
})

test('sesión con gestos sucesivos, pausas largas y dos semanas de actividad en modo extenso', (t) => {
  const w = make(8, 224, 'adulto')
  const days = process.env.REFUGIO_LONG === '1' ? 14 : 0
  const n = days ? days * 86400 * 60 : 36000
  const before = structuredClone(w)
  // No existe reloj de pared en el núcleo. Incluso al restaurar la memoria
  // después de una ausencia se inicia una sesión sin deuda de pasos.
  for (const hours of [1, 24, 720]) {
    const restored = make(8, 224, 'adulto', { ...snapshotMemory(w), hours })
    assert.deepEqual(restored, before)
  }
  for (let i = 0; i < n; i++) {
    const cycle = i % 18000
    const turn = Math.floor(i / 18000)
    if (cycle === 0) interact(w, 'toy', turn % 2 ? 820 : 180, 180, toys[turn % 3])
    if (cycle === 810) interact(w, 'grab')
    if (cycle === 814) interact(w, 'move', 500, 165)
    if (cycle === 820) interact(w, 'release')
    if (cycle === 900) interact(w, 'pet')
    step(w)
    safe(w)
  }
  assert.equal(w.stage, 'adulto')
  assert.equal(w.memory.feeds, 0)
  assert.equal(w.memory.pets, n / 18000)
  assert.ok(w.memory.plays > 0)
  assert.equal(w.grabbed, false)
  t.diagnostic(JSON.stringify({ n, memory: snapshotMemory(w) }))
})

test('Devolver exige contacto nuevo y conserva una sola partida', () => {
  for (let i = 0; i < 9; i++) {
    const w = make(i, 108)
    interact(w, 'toy', 780, 210, 'ball')
    assert.equal(interact(w, 'return'), false)
    for (let n = 1; n <= 3; n++) {
      for (let j = 0; j < 720 && w.toy?.hits < n; j++) step(w)
      assert.equal(interact(w, 'return'), true)
      assert.equal(interact(w, 'return'), false)
      assert.equal(w.toy.returns, n)
      assert.equal(w.memory.plays, 1)
      assert.equal(w.memory.feeds, 0)
      safe(w)
    }
  }
})
