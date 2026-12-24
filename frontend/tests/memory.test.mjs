import test from 'node:test'
import assert from 'node:assert/strict'
import { remember, completedWalks, mergeVisit } from '../src/refugio/memory.js'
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

test('Dúos de dos pestañas se combinan sin repetir ni aceptar juguetes desconocidos', () => {
  const one = pet(1)
  one.preferences.ball = 1
  one.duos = ['ball', 'ball', 'other', 'bubble']
  const two = pet(1)
  two.preferences.feather = 1
  two.duos = ['feather']
  const both = remember(one, two)
  assert.deepEqual(both.duos, ['ball', 'feather'])
  const grown = createWorld({ atlas: 1, stage: 'adulto', memory: both })
  assert.deepEqual(grown.memory.duos, both.duos)
  assert.deepEqual(remember(both, pet(2)).duos, [])
  assert.deepEqual(remember(both, { ...two, duos: undefined }).duos, both.duos)
  assert.deepEqual(createWorld({ stage: 'huevo', memory: both }).memory.duos, [])
})

test('Dos pestañas suman cambios nuevos sin volver a sumar los recuerdos recibidos', () => {
  const base = { ...pet(1), pets: 6, plays: 12, gardens: 3, feeds: 2, fireflies: 2 }
  const first = { ...base, pets: 7, lastCorner: 230, gardens: 4, plays: 13, fireflies: 3, feeds: 3 }
  const second = { ...first, lastCorner: 230 }
  const both = mergeVisit(first, base, second)
  assert.equal(both.pets, 8)
  assert.equal(both.gardens, 5)
  assert.equal(both.feeds, 3)
  assert.equal(both.fireflies, 4)
  assert.equal(both.plays, 14)
  assert.equal(both.corner, 230)
  assert.deepEqual(mergeVisit(both, second, second), both)
  assert.deepEqual(mergeVisit(both, both, both), both)
})

test('El orden de los lanzamientos determina la racha y se conserva el carácter', () => {
  const base = pet(1)
  const launch = (id) => ({
    ...base,
    plays: 1,
    lastToy: id,
    streak: 1,
    preferences: { ...base.preferences, [id]: 1 },
  })
  let saved = { ...base, paceBias: 0.42, favoriteSpot: 'belly' }
  for (const id of ['feather', 'bubble', 'ball', 'ball', 'ball'])
    saved = mergeVisit(saved, base, launch(id))
  assert.deepEqual(saved.preferences, { ball: 3, feather: 1, bubble: 1 })
  const other = mergeVisit(saved, base, { ...base, pets: 1, lastCorner: 500 })
  assert.equal(other.streak, 3)
  assert.equal(other.lastToy, 'ball')
  assert.equal(other.favoriteSpot, 'belly')
  assert.equal(other.paceBias, 0.42)
})

test('Los cambios de huevo atrasados quedan bloqueados tras eclosionar', () => {
  const egg = pet(null)
  const baby = pet(1)
  assert.equal(mergeVisit(baby, egg, { ...egg, pets: 1 }), null)
  assert.equal(mergeVisit({ ...baby, version: 2 }, baby, baby), null)
  const almost = { ...baby, pets: 999998 }
  assert.equal(mergeVisit(almost, baby, { ...baby, pets: 3 }).pets, 999999)
})
