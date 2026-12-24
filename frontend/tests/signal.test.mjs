import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, step, interact, snapshotMemory } from '../src/refugio/engine.js'

test('Señal en ambos extremos, tres etapas y nueve especies sin inventar cuidados', (t) => {
  let longest = 0
  for (const stage of ['cria', 'juvenil', 'adulto'])
    for (let atlas = 0; atlas < 9; atlas++)
      for (const x of [0, 1000])
        for (let seed = 1; seed <= 12; seed++) {
          const w = createWorld({ atlas, stage, seed })
          w.x = x ? w.radius : 1000 - w.radius
          const start = w.x
          const before = snapshotMemory(w)
          assert.ok(interact(w, 'signal', x, 175))
          const goal = w.signal.goal
          while (w.signal?.phase !== 'answer' && w.tick < 800) step(w)
          assert.equal(w.signal?.phase, 'answer')
          longest = Math.max(w.tick, longest)
          assert.ok(
            Math.abs(w.x - (atlas === 7 ? start : goal)) < 32,
            [atlas, stage, seed, w.x, goal].join('/'),
          )
          for (let i = 0; i < 100; i++) step(w)
          assert.equal(w.signal, null)
          assert.deepEqual(snapshotMemory(w), before)
        }
  t.diagnostic(JSON.stringify({ longest }))
})

test('Respeta el nido, el descanso, el agarre, la comida y el juego', () => {
  const w = createWorld({ atlas: 2, stage: 'adulto', seed: 111 })
  assert.equal(interact(createWorld({ stage: 'huevo' }), 'signal', 820, 300), false)
  w.energy = 0.27
  interact(w, 'signal', 870, 300)
  for (let i = 0; i < 75; i++) step(w)
  assert.equal(w.x, 500)
  assert.equal(w.signal.phase, 'answer')
  interact(w, 'pet')
  assert.equal(w.signal, null)
  for (const action of ['grab', 'feed', 'toy']) {
    const v = createWorld({ atlas: 1, stage: 'juvenil' })
    interact(v, 'signal', 120, 310)
    interact(v, action)
    assert.equal(v.signal, null)
    assert.equal(interact(v, 'signal', 870, 300), false)
  }
  w.energy = 0.1
  for (let i = 0; i < 70; i++) step(w)
  assert.equal(w.action, 'sleep')
  assert.equal(interact(w, 'signal', 50, 50), false)
})

test('Cambiar el destino frena la marcha y no deja una llamada pendiente', () => {
  for (let atlas = 0; atlas < 9; atlas++) {
    const w = createWorld({ atlas, stage: 'cria', seed: 9 })
    interact(w, 'signal', 960, 290)
    for (let i = 0; i < 88; i++) step(w)
    const start = w.x
    interact(w, 'signal', 60, 320)
    assert.equal(w.x, start)
    assert.equal(w.signal.x, 60)
    for (let i = 0; i < 800 && w.signal?.phase !== 'answer'; i++) {
      const before = w.x
      step(w)
      assert.ok(Math.abs(w.x - before) < 8)
    }
    assert.equal(w.signal.phase, 'answer')
    assert.ok(atlas === 7 ? w.x === start : w.x < w.radius + 32)
    interact(w, 'pet')
    assert.equal(w.signal, null)
    assert.equal(w.memory.pets, 1)
  }
})
