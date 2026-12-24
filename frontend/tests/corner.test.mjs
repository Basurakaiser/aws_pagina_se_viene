import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, interact, step, snapshotMemory } from '../src/refugio/engine.js'
import { remember } from '../src/refugio/memory.js'

const make = (atlas, memory, stage = 'cria') => createWorld({ atlas, stage, memory, seed: 74 })
function petAt(w, x) {
  interact(w, 'grab')
  interact(w, 'move', x, w.ground - w.radius)
  interact(w, 'cancel')
  step(w)
  interact(w, 'pet')
  for (let i = 0; i < 80; i++) step(w)
}

test('Las nueve especies reconocen su zona en cada etapa sin trasladar la raíz', () => {
  for (let atlas = 0; atlas < 9; atlas++) {
    for (const x of [230, 500, 770]) {
      const w = make(atlas)
      petAt(w, x)
      assert.equal(w.memory.corner, null)
      const next = make(atlas, snapshotMemory(w))
      petAt(next, x)
      const memory = snapshotMemory(next)
      assert.equal(memory.corner, x)
      for (const stage of ['cria', 'juvenil', 'adulto']) {
        const grown = make(atlas, memory, stage)
        for (let i = 0; i < 540 && !grown.observation.includes('rincón'); i++) step(grown)
        assert.ok(grown.observation.includes('rincón'), [atlas, x, stage].join('/'))
        assert.ok(Math.abs(grown.x - (atlas === 7 ? 500 : x)) < 32)
        assert.deepEqual(snapshotMemory(grown), memory)
      }
    }
  }
})

test('Cambio deliberado de rincón, duplicados, versión antigua y una pestaña atrasada', () => {
  const w = make(2)
  const old = snapshotMemory(w)
  delete old.corner
  delete old.lastCorner
  petAt(w, 230)
  petAt(w, 230)
  petAt(w, 770)
  assert.equal(w.memory.corner, 230)
  petAt(w, 770)
  assert.equal(w.memory.corner, 770)
  const fresh = snapshotMemory(w)
  assert.equal(remember(fresh, old).corner, 770)
  assert.equal(make(2, old).memory.corner, null)
  assert.equal(make(3, fresh).memory.corner, null)
  assert.equal(make(2, fresh, 'huevo').memory.corner, null)
  assert.equal(make(2, { ...fresh, corner: '770' }).memory.corner, null)
  assert.equal(make(2, { ...fresh, corner: -10 }).memory.corner, null)
  const v = make(2)
  interact(v, 'pet')
  for (let i = 0; i < 80; i++) interact(v, 'pet')
  assert.equal(v.memory.corner, null)
})

test('Una llamada interrumpe el regreso y el sueño tiene prioridad', () => {
  const w = make(1)
  petAt(w, 770)
  petAt(w, 770)
  for (const sleepy of [true, false]) {
    const v = make(1, snapshotMemory(w))
    if (sleepy) v.energy = 0.12
    for (let i = 0; i < 110; i++) step(v)
    if (sleepy) assert.equal(v.action, 'sleep')
    else {
      assert.ok(v.headingHome)
      interact(v, 'signal', 200, 200)
      assert.equal(v.headingHome, false)
      assert.equal(v.signal.goal, 200)
    }
  }
})

test('21 visitas por especie con cambio de rincón, juego, sueño y crecimiento', (t) => {
  let homes = 0
  let wakes = 0
  for (let atlas = 0; atlas < 9; atlas++) {
    let memory
    for (let day = 0; day < 21; day++) {
      const stage = ['cria', 'juvenil', 'adulto'][Math.floor(day / 7)]
      const w = createWorld({ atlas, stage, memory, seed: day + 17 })
      const corner = day < 10 ? 230 : 770
      for (let i = 0; i < 10800; i++) {
        if (i === 300 || i === 510) {
          interact(w, 'grab')
          interact(w, 'move', corner, 400)
          interact(w, 'cancel')
        }
        if (i === 380 || i === 590) interact(w, 'pet')
        if (i === 1900) interact(w, 'toy', 500, 140, 'ball')
        const old = w.action
        const visiting = w.headingHome
        step(w)
        if (old === 'sleep' && w.action !== 'sleep') wakes++
        if (!visiting && w.headingHome) homes++
        assert.ok(w.x >= w.radius && w.x <= 1000 - w.radius)
        assert.ok(w.y >= w.radius && w.y <= w.ground - w.radius)
      }
      memory = snapshotMemory(w)
      assert.equal(memory.feeds, 0)
      assert.equal(memory.pets, 2 * (day + 1))
      assert.equal(memory.corner, corner)
    }
  }
  assert.ok(homes > 0 && wakes > 0)
  t.diagnostic(JSON.stringify({ homes, wakes }))
})
