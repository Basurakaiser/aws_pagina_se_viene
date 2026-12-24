import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorld, step, interact } from '../src/refugio/engine.js'
import { poseOf, portrait } from '../src/refugio/art.js'
import { withArmature } from '../src/refugio/rig.js'

test('El catálogo solo carga una ilustración de incubación y rechaza rutas desconocidas', () => {
  const unique = new Set()
  for (let atlas = 0; atlas < 9; atlas++) {
    const egg = portrait('huevo', atlas)
    assert.equal(egg.index, 0)
    unique.add(egg.url)
    for (const stage of ['cria', 'juvenil', 'adulto']) {
      const asset = portrait(stage, atlas)
      assert.equal(asset.columns, 3)
      assert.equal(asset.index, atlas)
    }
  }
  assert.equal(unique.size, 1)
  assert.equal(portrait('cria', null), null)
  assert.equal(portrait('../adulto', 4), null)
})

function rigLab(world, fail = false) {
  const calls = []
  const backup = () => ({
    ready: Promise.resolve(),
    draw: () => calls.push('png'),
    dispose: () => calls.push('png-off'),
  })
  const rig = {
    hasClip: (clip) => clip === 'quieto',
    play: (name) => calls.push(name),
    advance: (dt) => calls.push(dt),
    draw: () => {
      if (fail) throw Error('contexto perdido')
      calls.push('huesos')
    },
    dispose: () => calls.push('off'),
  }
  const factory = withArmature(
    backup,
    async () => {
      calls.push('load')
      return rig
    },
    {
      funjiggo: { cria: { armature: 'prueba', clips: { idle: 'quieto', pet: 'ausente' } } },
    },
  )
  return { actor: factory(world), calls }
}
const ctx = { save() {}, restore() {} }

test('Poses idénticas sin doble reloj, clip ausente y salida segura', async () => {
  const w = createWorld({ stage: 'cria', atlas: 1 })
  const { actor, calls } = rigLab(w)
  await actor.prepared
  interact(w, 'pet')
  for (let i = 0; i < 5; i++) {
    const before = structuredClone(w)
    actor.draw(ctx, poseOf(w, false))
    assert.deepEqual(before, w)
    step(w)
  }
  assert.equal(calls.filter((x) => x === 'quieto').length, 1)
  assert.equal(calls.filter((x) => x === 1 / 60).length, 4)
  actor.dispose()
  actor.dispose()
  assert.deepEqual(calls.slice(-2), ['off', 'png-off'])
})

test('Error de dibujo y carga tardía liberan el esqueleto', async () => {
  const w = createWorld({ stage: 'cria', atlas: 1 })
  const { actor, calls } = rigLab(w, true)
  await actor.prepared
  actor.draw(ctx, poseOf(w, false))
  actor.draw(ctx, poseOf(w, false))
  assert.deepEqual(calls.slice(-3), ['off', 'png', 'png'])
  const pending = rigLab(w)
  pending.actor.dispose()
  assert.equal(await pending.actor.prepared, false)
  assert.equal(pending.calls.at(-1), 'off')
  const egg = rigLab(createWorld({ stage: 'huevo', atlas: 1 }))
  await egg.actor.ready
  assert.deepEqual(egg.calls, [])
})
