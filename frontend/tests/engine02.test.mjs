import test from 'node:test'
import assert from 'node:assert/strict'
import { PROFILES, createWorld, interact, snapshotMemory, step } from '../src/refugio/engine.js'

const make = (atlas, seed = 37, memory, stage = 'cria') =>
  createWorld({ stage, atlas, seed, memory })

function run(world, n) {
  for (let i = 0; i < n; i++) step(world)
}

test('Una luciérnaga conserva su trayectoria, no expira ni altera las preferencias de juguetes', () => {
  for (const atlas of PROFILES.keys()) {
    const w = make(atlas)
    const before = snapshotMemory(w)
    interact(w, 'toy', 500, 300, 'bubble')
    const t = w.toy
    t.guided = true
    // El controlador del jardín no comparte velocidades con las físicas.
    Object.assign(t, { vx: -32, vy: 51 })
    for (let i = 0; i < 960; i++) {
      t.x = w.x
      t.y = w.y
      const position = [t.x, t.y, t.vx, t.vy]
      step(w)
      assert.equal(w.toy, t)
      assert.deepEqual([t.x, t.y, t.vx, t.vy], position)
    }
    assert.equal(t.hits, 1)
    assert.equal(w.intent, 'pursue')
    assert.equal(interact(w, 'return'), false)
    t.x = w.x < 500 ? 900 : 100
    step(w)
    assert.equal(w.gazeX, t.x)
    t.x = w.x
    t.y = w.y
    step(w)
    assert.equal(t.hits, 2)
    assert.deepEqual(snapshotMemory(w), { ...before, plays: 1, fireflies: 1 })
    assert.deepEqual(make(atlas, 9, snapshotMemory(w)).memory, w.memory)
    t.guided = false
    step(w)
    assert.equal(w.toy, null)
  }
})

test('Memoria 0.1, personalidad al crecer, zona favorita y bienvenida interrumpible', () => {
  const legacy = {
    version: 1, species: 'planta', pets: 17, feeds: 8, plays: 12,
    preferences: { ball: 10, bubble: 1, feather: 1 }, favorite: 'ball',
  }
  const w = make(7, 94, legacy)
  assert.equal(w.greeting, true)
  assert.equal(w.observation, 'Te reconoce y te saluda')
  assert.equal(w.memory.lastToy, null)
  assert.equal(w.memory.streak, 0)
  assert.equal(w.memory.fireflies, 0)
  assert.equal(w.memory.plays, 12)
  assert.equal(w.memory.favorite, 'ball')
  assert.deepEqual(w.memory.preferences, legacy.preferences)
  const next = make(7, 189, snapshotMemory(w), 'adulto')
  assert.equal(w.memory.favoriteSpot, next.memory.favoriteSpot)
  assert.equal(w.memory.paceBias, next.memory.paceBias)
  assert.ok(next.gait < w.gait)
  const pos = { head: -0.5, back: 0, belly: 0.5 }
  const favorites = Object.keys(pos).filter((spot) => {
    const v = make(7, 654, snapshotMemory(w))
    interact(v, 'pet', v.x, v.y + v.radius * pos[spot])
    assert.equal(v.greeting, false)
    assert.equal(v.memory.pets, 18)
    assert.equal(v.memory.feeds, 8)
    return v.favoriteTouch
  })
  assert.deepEqual(favorites, [w.memory.favoriteSpot])
  const button = make(7, 94, legacy)
  interact(button, 'pet')
  assert.equal(button.favoriteTouch, true)
  run(next, 105)
  assert.equal(next.greeting, false)
  assert.equal(next.memory.pets, 17)
  assert.equal(make(4, 189, w.memory).greeting, false)
  const hidden = make(7, 94, legacy, 'huevo')
  assert.equal(hidden.memory.favoriteSpot, null)
  assert.equal(hidden.memory.paceBias, 0)
  assert.equal(hidden.memory.favorite, null)
  assert.equal(hidden.greeting, false)
})

test('Preferencias recientes permiten adoptar otra rutina sin borrar el histórico', () => {
  const w = make(2, 7, {
    version: 1, species: 'belcebu', plays: 500, preferences: { ball: 500 },
  })
  const interest = []
  for (let i = 1; i <= 3; i++) {
    interact(w, 'toy', 205, 160, 'bubble')
    interest.push(w.interest)
    run(w, 721)
    assert.equal(w.memory.streak, i)
    assert.equal(w.memory.lastToy, 'bubble')
    assert.equal(w.memory.favorite, i < 3 ? 'ball' : 'bubble')
  }
  assert.ok(interest[0] > interest[1] && interest[1] > interest[2])
  assert.equal(w.memory.preferences.ball, 500)
  assert.equal(w.memory.preferences.bubble, 3)
  const next = make(2, 99, snapshotMemory(w))
  assert.equal(next.memory.favorite, 'bubble')
  interact(next, 'toy', 220, 200, 'feather')
  assert.deepEqual(next.memory, w.memory)
  run(next, 721)
  assert.equal(next.memory.streak, 1)
  assert.equal(next.memory.lastToy, 'feather')
  assert.equal(next.memory.feeds, 0)
})

test('Las nueve iniciativas tienen dos partes observables y límites por anatomía', () => {
  const temperaments = new Set()
  const actions = new Set()
  for (const atlas of PROFILES.keys()) {
    const w = make(atlas)
    temperaments.add(w.profile.temperament)
    run(w, 105)
    assert.equal(w.action, 'special')
    assert.equal(w.observation, w.profile.initiative)
    actions.add(w.observation)
    run(w, 89)
    assert.equal(w.observation, w.profile.followUp)
    actions.add(w.observation)
    if (atlas === 4) assert.equal(w.intent, 'inspect')
    if (atlas === 6) assert.equal(w.intent, 'recover')
    if (atlas === 7) assert.equal(w.x, 500)
    if ([0, 3, 5, 8].includes(atlas)) assert.ok(w.y < w.ground - w.radius)
  }
  assert.equal(temperaments.size, 9)
  assert.equal(actions.size, 18)
})

test('La caricia calma la alerta, el cuerpo amortigua el impacto y los valores siguen acotados', () => {
  for (const atlas of PROFILES.keys()) {
    const w = make(atlas)
    const trust = w.trust
    interact(w, 'grab')
    interact(w, 'move', 550, 150)
    run(w, 9)
    const alert = w.arousal
    interact(w, 'release')
    const phases = []
    for (let i = 0; i < 50; i++) {
      step(w)
      phases.push(w.stretch)
    }
    assert.ok(Math.min(...phases) < -0.15)
    const valence = w.valence
    interact(w, 'pet')
    assert.ok(w.valence > valence && w.arousal < alert)
    let reciprocal = false
    for (let i = 0; i < 4000; i++) {
      step(w)
      if (w.action === 'look' && w.intent === 'bond') reciprocal = true
      for (const key of ['arousal', 'anticipation', 'trust', 'interest', 'phaseProgress'])
        assert.ok(w[key] >= 0 && w[key] <= 1, key)
      for (const key of ['stretch', 'breath', 'valence']) assert.ok(Math.abs(w[key]) <= 1, key)
      assert.ok(w.gazeX >= 0 && w.gazeX <= 1000 && w.gazeY >= 0 && w.gazeY <= 600)
    }
    assert.ok(reciprocal && w.trust > trust)
  }
})

// Repetir la misma entrada sobre el motor de otra revisión para comparar.
function measure({ step, interact, createWorld }) {
  let turns = 0, reverse = 0, abrupt = 0, largest = 0, minInterval = Infinity, samples = 0
  for (let atlas = 0; atlas < 9; atlas++) for (let seed = 1; seed <= 10; seed++) {
    const w = createWorld({ atlas, seed, stage: 'cria' })
    let previousTurn = -Infinity
    let previousAcceleration = 0
    for (let i = 0; i < 3600; i++) {
      if (i % 240 === 0) interact(w, 'toy', (i / 240) % 2 ? 170 : 830, 220, 'feather')
      const facing = w.facing
      const before = w.vx
      step(w)
      if (w.facing !== facing) {
        turns++
        minInterval = Math.min(minInterval, w.tick - previousTurn)
        previousTurn = w.tick
        if (w.facing * w.vx < 0) reverse++
      }
      const acceleration = w.vx - before
      const jerk = Math.abs(acceleration - previousAcceleration)
      if (jerk > 12) abrupt++
      largest = Math.max(largest, jerk)
      previousAcceleration = acceleration
      samples++
    }
  }
  return { turns, reverse, abrupt, largest, minInterval, samples }
}

test('Frenado cerca del borde y orientación durante cambios de rumbo', (t) => {
  const report = measure({ step, interact, createWorld })
  t.diagnostic(JSON.stringify(report))
  assert.equal(report.samples, 324000)
  assert.equal(report.reverse, 0)
  assert.ok(report.turns > 900)
  assert.ok(report.minInterval >= 15)
  assert.ok(report.abrupt < 2200)
  assert.ok(report.largest <= 64)
})
