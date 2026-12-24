// Frontera de presentación. Ningún recurso del huevo depende de su contenido.
import { spriteFacing } from './engine.js'
import { expressionAtEyes, groundOffset } from './face.js'

const base = '/recursos/imagenes/mascotas/'
export function portrait(stage, atlas) {
  if (stage === 'huevo') return { url: base + 'incubacion.png', columns: 1, index: 0 }
  if (
    !['cria', 'juvenil', 'adulto'].includes(stage) ||
    !Number.isInteger(atlas) ||
    atlas < 0 ||
    atlas > 8
  )
    return null
  return { url: base + stage + '.webp', columns: 3, index: atlas }
}

export function rasterActor(world) {
  const art = portrait(world.stage, world.atlas)
  const image = new Image()
  image.src = art.url
  const facing = spriteFacing(world.stage, world.atlas)
  return {
    ready: image.decode().then(() => {
      if (image.naturalWidth % art.columns || image.naturalHeight % art.columns)
        throw Error('Atlas inválido')
    }),
    draw(ctx, pose) {
      const r = pose.radius
      const sw = image.naturalWidth / art.columns
      const sh = image.naturalHeight / art.columns
      const sx = sw * (art.index % art.columns)
      const sy = sh * Math.floor(art.index / art.columns)
      ctx.save()
      ctx.translate(pose.x, pose.y)
      ctx.rotate(pose.angle)
      const flip = pose.facing === facing ? 1 : -1
      ctx.scale(flip, 1)
      ctx.drawImage(image, sx + 1, sy + 1, sw - 2, sh - 2, (-r * sw) / sh, -r, (2 * r * sw) / sh, 2 * r)
      expressionAtEyes(ctx, world.stage, world.atlas, pose, flip)
      ctx.restore()
    },
    dispose() {
      image.removeAttribute('src')
    },
  }
}

// Un adaptador esquelético puede interpretar esas mismas poses sin controlar el reloj.
export function poseOf(w, reduced) {
  const stride = Math.min(1, Math.abs(w.vx) / 90)
  const t = w.tick / 60
  const arch = w.atlas !== null && !w.grabbed && w.y >= w.ground - w.radius - 1
  const lift = arch ? stride * 9 * Math.abs(Math.sin(t * 9)) : 0
  const lean =
    w.action === 'eat' ? 0.16 * w.facing * Math.sin(Math.min(Math.PI, (w.tick - w.since) * 0.06)) : 0
  const breathe = arch ? 0.023 * Math.sin(t * 2.5 + w.phase) : 0
  return {
    x: w.x,
    y: w.y + groundOffset(w) - (reduced ? 0 : lift),
    radius: w.radius,
    facing: w.facing,
    angle: reduced ? 0 : w.angle + breathe + lean + (arch ? stride * 0.05 * Math.sin(t * 9) : 0),
    tick: w.tick,
    still: reduced,
    look: [w.lookX, w.lookY],
    blink: w.blink,
    mood: w.mood,
    action: w.action,
    ticks: w.tick - w.since,
  }
}
