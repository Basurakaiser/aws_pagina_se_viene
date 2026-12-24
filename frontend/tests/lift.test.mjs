import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, interact, step } from '../src/refugio/engine.js'

function lift(atlas, events, spacing = 1) {
  const w = createWorld({ atlas, stage: 'cria', seed: 40 })
  interact(w, 'grab')
  for (let i = 0; i < 30; i += spacing) {
    for (let j = 0; j < spacing; j++) step(w)
    for (let j = 1; j <= events; j++) {
      const time = i + (spacing * j) / events
      interact(w, 'move', 500 + 4 * time, 389 - 3 * time)
    }
  }
  return w
}

test('La trayectoria al soltar es independiente de los eventos agrupados por cuadro', () => {
  for (let atlas = 0; atlas < 9; atlas++) {
    const paths = [1, 2, 4, 8].map((n) => {
      const w = lift(atlas, n)
      interact(w, 'release')
      assert.deepEqual([w.vx, w.vy], [240, -180])
      return Array.from({ length: 60 }, () => {
        step(w)
        return [w.x, w.y, w.angle, w.impact]
      })
    })
    for (const path of paths.slice(1)) assert.deepEqual(path, paths[0])
  }
})

test('Muestreo lento, pausa antes de soltar y nuevo agarre sin arrastrar impulso', () => {
  const w = lift(1, 4, 3)
  assert.deepEqual([w.vx, w.vy], [240, -180])
  for (let i = 0; i < 6; i++) step(w)
  interact(w, 'release')
  assert.deepEqual([w.vx, w.vy], [0, 0])
  interact(w, 'grab')
  interact(w, 'move', w.x - 2, w.y + 1)
  assert.deepEqual([w.vx, w.vy], [-120, 60])
  interact(w, 'cancel')
  assert.deepEqual([w.vx, w.vy], [0, 0])
})
