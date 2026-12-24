import test from 'node:test'
import assert from 'node:assert/strict'
import { remember, completedWalks } from '../src/refugio/memory.js'
import { createWorld, snapshotMemory } from '../src/refugio/engine.js'

const pet = (atlas) => ({
  ...snapshotMemory(createWorld({ atlas, stage: atlas === null ? 'huevo' : 'cria', seed: 1 })),
  gardens: 0,
})

test('La pestaña del huevo conserva cuidados al eclosionar y no borra la cría', () => {
  const egg = { ...pet(null), feeds: 3, pets: 5, gardens: 9, preferences: { ball: 7 } }
  const baby = pet(1)
  const result = remember(egg, baby)
  assert.deepEqual(result, { ...baby, feeds: 3, pets: 5 })
  assert.equal(remember(result, egg), null)
  assert.equal(completedWalks(egg, egg.species), 0)
})

test('El paseo se reanuda solo con memoria compatible de la misma especie', () => {
  const saved = { ...pet(1), gardens: 4, plays: 6, preferences: { ball: 6 } }
  const other = pet(2)
  assert.deepEqual(remember(saved, other), other)
  assert.equal(completedWalks(saved, other.species), 0)
  const merged = remember(saved, pet(1))
  assert.equal(completedWalks(merged, saved.species), 4)
  assert.equal(merged.preferences.ball, 6)
  assert.equal(remember({ ...saved, version: 2 }, pet(1)), null)
  assert.equal(completedWalks({ ...saved, gardens: '4' }, saved.species), 0)
})
