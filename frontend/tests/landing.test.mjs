import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, interact, step, snapshotMemory } from '../src/refugio/engine.js'
import { landingTrace } from '../src/refugio/flourish.js'

function drop(atlas, stage, height) {
  const w = createWorld({ atlas, stage, seed: 22 })
  interact(w, 'grab')
  interact(w, 'move', 610, w.ground - w.radius - height)
  for (let i = 0; i < 8; i++) step(w)
  interact(w, 'release')
  for (let i = 0; i < 40 && w.action === 'fall'; i++) step(w)
  assert.equal(w.action, 'idle')
  return w
}

test('El contacto es único, breve, interrumpible y conserva el historial', () => {
  for (const stage of ['cria', 'juvenil', 'adulto']) {
    const descriptions = new Set()
    for (let atlas = 0; atlas < 9; atlas++) {
      const w = drop(atlas, stage, 200)
      descriptions.add(w.observation)
      assert.equal(w.landing.x, 610)
      const memory = snapshotMemory(w)
      const arrival = w.landing
      landingTrace(null, w, { still: true })
      for (let i = 0; i < 54; i++) {
        assert.equal(w.landing, arrival)
        step(w)
      }
      assert.equal(w.landing, null)
      assert.deepEqual(snapshotMemory(w), memory)
      if ([3, 8].includes(atlas)) assert.ok(w.y < w.ground - w.radius - 15)
      if (atlas === 7) assert.equal(w.x, 610)
      const second = drop(atlas, stage, 150)
      interact(second, 'grab')
      assert.equal(second.landing, null)
      assert.equal(second.impact, 0)
    }
    assert.equal(descriptions.size, 9)
  }
})

test('Frenado final, suelta a ras de suelo y nido neutro', () => {
  const ground = drop(2, 'cria', 250)
  for (const atlas of [0, 3, 5, 8]) {
    const w = drop(atlas, 'cria', 250)
    assert.ok(w.impact < ground.impact * 0.8)
    assert.equal(drop(atlas, 'cria', 0).landing, null)
  }
  const nest = drop(0, 'huevo', 200)
  landingTrace(null, nest, { still: false })
  for (let i = 1; i < 9; i++) assert.deepEqual(drop(i, 'huevo', 200), nest)
})
