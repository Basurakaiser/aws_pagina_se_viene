// Puerto opcional. El cargador futuro será responsable de importar el runtime
// compatible y preparar una armadura sin reloj global ni movimiento de raíz.
export function withArmature(raster, loadRig, manifest) {
  return (world) => {
    const backup = raster(world)
    if (world.atlas === null) return backup
    const entry = manifest[world.profile.id]?.[world.stage]
    if (!entry?.clips?.idle || !entry.armature) return backup

    let rig,
      closed = false,
      previous = -1,
      previousClip
    function discard() {
      const current = rig
      rig = undefined
      current?.dispose()
    }

    // El retrato queda disponible aunque el esqueleto tarde o no se pueda abrir.
    const prepared = Promise.resolve()
      .then(() => loadRig(entry))
      .then((candidate) => {
        if (closed || !candidate.hasClip(entry.clips.idle)) {
          candidate.dispose()
          return false
        }
        rig = candidate
        return true
      })
      .catch(() => false)

    return {
      ready: backup.ready,
      prepared,
      draw(ctx, pose) {
        if (closed) return
        if (rig) {
          ctx.save()
          try {
            const requested = entry.clips[pose.action]
            const clip = requested && rig.hasClip(requested) ? requested : entry.clips.idle
            if (clip !== previousClip || (pose.ticks === 0 && previous !== pose.tick)) rig.play(clip)
            const dt = previous < 0 || pose.still ? 0 : Math.max(0, pose.tick - previous) / 60
            previous = pose.tick
            previousClip = clip
            rig.advance(dt)
            rig.draw(ctx, pose)
            return
          } catch {
            discard()
          } finally {
            ctx.restore()
          }
        }
        backup.draw(ctx, pose)
      },
      dispose() {
        if (closed) return
        closed = true
        discard()
        backup.dispose()
      },
    }
  }
}
