import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, interact, snapshotMemory, step } from '../src/refugio/engine.js'

const world = (atlas, memory) => createWorld({ atlas, stage: 'juvenil', seed: 91, memory })
const advance = (w, n) => {
  for (let i = 0; i < n; i++) step(w)
}

test('Las invitaciones ignoradas caducan sin alimentar, alterar el vínculo ni modificar la física', () => {
  for (let atlas = 0; atlas < 9; atlas++) {
    const w = world(atlas)
    const other = world(atlas)
    other.nextWish = Infinity
    const before = snapshotMemory(w)
    for (let i = 0; i < 1200 && !w.wish; i++) step(w)
    assert.equal(w.wish.type, w.memory.favorite)
    const until = w.wishUntil
    advance(w, until - w.tick)
    assert.equal(w.wish, null)
    advance(other, w.tick)
    for (const key of ['x', 'y', 'rng', 'affection', 'energy', 'comfort', 'action'])
      assert.equal(w[key], other[key])
    assert.deepEqual(snapshotMemory(w), before)
  }
})

test('Reencuentro, propuesta alternativa, caricia e interrupción', () => {
  const memory = { ...world(1).memory, plays: 2, duos: ['ball'], preferences: { ball: 1, bubble: 1 } }
  const w = world(1, memory)
  assert.deepEqual(w.wish, { type: 'ball', reunion: true })
  interact(w, 'toy', 900, 210, 'ball')
  assert.equal(w.wish, null)
  assert.equal(w.mood, 'happy')
  assert.equal(w.memory.plays, 2)
  const v = world(1, { ...memory, plays: 3, streak: 3, lastToy: 'ball', preferences: { ball: 3 } })
  assert.notEqual(v.wish.type, 'ball')
  interact(v, 'pet')
  assert.equal(v.wish, null)
  advance(v, 600)
  assert.equal(v.wish, null)
  const egg = createWorld({ stage: 'huevo', atlas: null, memory })
  advance(egg, 5000)
  assert.equal(egg.wishes, 0)
})

test('La luciérnaga no se confunde con la burbuja que pidió', () => {
  const w = world(1, { ...world(1).memory, plays: 1, preferences: { bubble: 1 } })
  assert.equal(w.wish.type, 'bubble')
  assert.ok(interact(w, 'firefly', 500, 310, 'bubble'))
  assert.equal(w.wish, null)
  assert.equal(w.toy.guided, true)
  assert.notEqual(w.mood, 'happy')
  advance(w, 5000)
  assert.equal(w.wish, null)
  assert.equal(w.memory.preferences.bubble, 1)
})

test('Tras dos invitaciones sin respuesta deja espacio hasta el siguiente gesto', () => {
  for (let atlas = 0; atlas < 9; atlas++) {
    const w = createWorld({ atlas, stage: 'adulto', seed: 21 })
    for (let n = 0; n < 36000; n++) {
      step(w)
      if (w.action === 'sleep') assert.equal(w.wish, null)
    }
    assert.equal(w.wishes, 2)
    assert.equal(w.wish, null)
    assert.ok(interact(w, 'pet'))
    assert.equal(w.unanswered, 0)
    advance(w, 18000)
    assert.ok(w.wishes > 2)
  }
})
