import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, step, interact } from '../src/refugio/engine.js'
import { poseOf } from '../src/refugio/art.js'

test('Una pasada continua sigue la mano y recupera el equilibrio sin repetir la caricia', () => {
  for (let atlas = 0; atlas < 9; atlas++) {
    for (const stage of ['cria', 'juvenil', 'adulto']) {
      const w = createWorld({ atlas, stage, seed: 16 })
      interact(w, 'pet', w.x, w.y)
      const start = w.since
      for (const sign of [1, -1, 1, -1]) {
        for (let n = 1; n <= 60; n++) {
          interact(w, 'stroke', w.x + w.radius * sign * n / 90, w.y)
          step(w)
          assert.ok(Math.abs(w.handLean) < 0.18)
          assert.equal(poseOf(w, true).angle, 0)
          assert.equal(w.since, start)
        }
        assert.ok(w.handLean * sign > 0.04)
      }
      assert.equal(w.memory.pets, 1)
      assert.equal(w.memory.feeds, 0)
      assert.equal(w.memory.plays, 0)
      assert.ok(w.strokeLength >= 1)
      for (let i = 0; i < 150; i++) step(w)
      assert.equal(w.handLean, 0)
      interact(w, 'pet')
      assert.equal(w.memory.pets, 2)
    }
  }
})

test('Un dedo quieto no alarga el contacto por ruido de coordenadas', () => {
  const w = createWorld({ atlas: 1, stage: 'cria', seed: 61 })
  interact(w, 'pet', w.x, w.y)
  const end = w.until
  for (let i = 0; i < 50; i++) {
    interact(w, 'stroke', w.targetX + 0.1, w.targetY)
    step(w)
  }
  assert.equal(w.until, end)
  assert.equal(w.strokeLength, 0)
})
