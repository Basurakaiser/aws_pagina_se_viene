import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, step, interact } from '../src/refugio/engine.js'

test('No se acumulan turnos aunque haya varios rebotes antes de devolver', () => {
  const w = createWorld({ atlas: 1, stage: 'cria', seed: 77 })
  interact(w, 'toy', 500, 320, 'ball')
  for (let j = 0; j < 720 && w.toy.hits < 2; j++) step(w)
  assert.ok(w.toy.hits >= 2)
  assert.ok(interact(w, 'return'))
  assert.equal(interact(w, 'return'), false)
  assert.equal(w.toy.caught, 0)
})

test('Cada especie completa dos sellos con cada juguete sin nuevos juegos o comida', () => {
  for (let atlas = 0; atlas < 9; atlas++)
    for (const stage of ['cria', 'juvenil', 'adulto'])
      for (const type of ['ball', 'bubble', 'feather']) {
        const w = createWorld({ atlas, stage, seed: 17 })
        interact(w, 'toy', 810, 185, type)
        for (let i = 0; i <= 6; i++) {
          for (let j = 0; j < 720 && w.toy.hits === w.toy.lastReturnedHit; j++) step(w)
          assert.equal(w.toy.caught, i, [atlas, stage, type, i].join('/'))
          assert.equal(w.toy.trickAt === w.tick, i === 3 || i === 6)
          assert.deepEqual(w.memory.duos, i >= 3 ? [type] : [])
          assert.equal(w.memory.plays, 1)
          assert.equal(w.memory.feeds, 0)
          if (i < 6) assert.ok(interact(w, 'return'))
        }
      }
})
