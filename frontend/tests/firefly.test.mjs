import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, step, interact } from '../src/refugio/engine.js'
import { garden, guide, steer } from '../src/refugio/firefly.js'

test('Luciérnaga: todos los perfiles alcanzan las tres flores sin solicitudes de cuidado', (t) => {
  let loops = 0,
    max = 0
  for (let atlas = 0; atlas < 9; atlas++)
    for (const stage of ['cria', 'juvenil', 'adulto'])
      for (const still of [true, false])
        for (let seed = 1; seed <= 20; seed++) {
          const w = createWorld({ atlas, stage, seed })
          const g = garden(w, seed % 5)
          interact(w, 'toy', g.x, g.y, 'bubble')
          w.toy.guided = true
          for (let i = 0; i < 3; i++) {
            for (const follow of [false, true]) {
              if (follow) steer(g, w.x, w.y, true)
              else steer(g, ...g.flowers[i])
              let transition
              for (let n = 1; n <= 180; n++) {
                transition = guide(g, w, still)
                step(w)
                assert.ok(g.x >= 35 && g.y >= 72 && g.x <= 965 && g.y <= 540)
                assert.equal(w.toy.x, g.x)
                if (transition) {
                  max = Math.max(n, max)
                  break
                }
              }
              assert.equal(transition, follow ? 'deliver' : 'collect')
              assert.equal(g.count, i + Number(follow))
            }
          }
          assert.equal(w.memory.feeds, 0)
          loops++
        }
  t.diagnostic(JSON.stringify({ loops, max }))
})

test('El polen espera una nueva intención incluso si la criatura se acerca sola', () => {
  const w = createWorld({ stage: 'cria', atlas: 3 })
  const g = garden(w)
  steer(g, ...g.flowers[0])
  assert.equal(guide(g, w, true), 'collect')
  w.x = g.x
  w.y = g.y
  for (let i = 0; i < 300; i++) guide(g, w)
  assert.equal(g.count, 0)
  steer(g, w.x, w.y, true)
  assert.equal(guide(g, w, true), 'deliver')
  assert.equal(g.count, 1)
})

test('El vuelo amortiguado acota el salto, converge, descarta coordenadas inválidas y tolera reversión', (t) => {
  const w = createWorld({ stage: 'adulto', atlas: 7 })
  const g = garden(w)
  let max = 0
  for (const x of [940, 50, 780, 120]) {
    steer(g, x, 340)
    steer(g, Infinity, NaN)
    for (let i = 0; i < 110; i++) {
      const before = g.x
      guide(g, w)
      max = Math.max(max, Math.abs(g.x - before))
    }
    assert.ok(Math.abs(g.x - x) < 1)
    assert.equal(g.trail.length, 14)
  }
  t.diagnostic(JSON.stringify({ max, instant: 890 }))
  assert.ok(max <= 12)
})
