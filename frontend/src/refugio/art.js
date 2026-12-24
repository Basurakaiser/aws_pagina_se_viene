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
      ctx.drawImage(
        image,
        sx + 1,
        sy + 1,
        sw - 2,
        sh - 2,
        (-r * sw) / sh,
        -r,
        (2 * r * sw) / sh,
        2 * r,
      )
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
  const r = w.radius
  const t = w.tick / 60
  const ticks = w.tick - w.since
  const age = ticks / 60
  const floor = !w.grabbed && w.y >= w.ground - r - 1
  const moving = Math.min(1, Math.abs(w.vx) / 120)
  const pace = [11, 8, 7, 4, 9, 6, 14, 3, 5][w.atlas] ?? 3
  const cycle = t * pace + w.phase
  const breath = w.breath ?? Math.sin(t * 2.5 + w.phase)
  const attention = w.toy && !w.grabbed && !['sleep', 'pet', 'eat'].includes(w.action)
  const target = attention ? w.toy : null
  const unit = (n) => Math.max(-1, Math.min(1, n))
  const look = target
    ? [unit((target.x - w.x) / 175), unit((target.y - w.y) / 140)]
    : [w.lookX, w.lookY]
  const anchored = w.atlas === null || w.atlas === 7
  // El apoyo es el pivote para respirar, inclinarse y recibir una caricia.
  const stride = floor && !anchored ? moving : 0
  const nod = w.action === 'eat' ? Math.sin(Math.min(Math.PI, age * 3.8)) * 0.19 * w.facing : 0
  const lean = w.action === 'pet' ? 0.085 * Math.cos(age * 5) * Math.exp(-age) * w.facing : 0
  const tracking = target || w.action === 'look' ? look[0] * 0.053 + look[1] * w.facing * 0.04 : 0
  const gesture =
    reduced || w.grabbed
      ? 0
      : nod + lean + (w.handLean ?? 0) + tracking + 0.021 * breath + stride * 0.049 * Math.sin(cycle)
  const pivot = floor ? 0.71 * r : 0.12 * r
  const bound = stride * 8 * Math.sin(cycle) ** 2 + Math.max(0, w.stretch ?? 0) * 4
  return {
    x: w.x + Math.sin(gesture) * pivot,
    y: w.y + groundOffset(w) - (reduced ? 0 : bound) + (1 - Math.cos(gesture)) * pivot,
    radius: r,
    facing: w.facing,
    angle: reduced ? 0 : w.angle + gesture,
    tick: w.tick,
    still: reduced,
    look,
    blink: reduced ? Number(w.action === 'sleep') : w.blink,
    mood: w.mood,
    action: w.action,
    ticks,
    attention: Boolean(attention),
    valence: w.valence ?? 0,
    arousal: w.arousal ?? 0,
  }
}
