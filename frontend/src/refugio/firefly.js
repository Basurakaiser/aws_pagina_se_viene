// Un paseo sin cronómetro. El cursor dirige un objetivo físico y nunca mueve
// directamente a la criatura. Todas las rutas son posibles para una planta fija.
export const blossoms = [
  [190, 200],
  [795, 170],
  [480, 135],
]
const limit = (n, lo, hi) => Math.max(lo, Math.min(n, hi))

export function garden(w, round = 0) {
  const x = 500,
    y = 310
  // Las primeras dos rutas reflejadas enseñan el recorrido. Después las flores
  // cambian de altura y orden de forma reproducible sin ocupar la cabecera.
  const route =
    round < 2
      ? blossoms
      : [0, 1, 2].map((i) => {
          const column = (i + round + (w.atlas ?? 0)) % 3
          return [
            180 + column * 320 + 35 * Math.sin(round + i),
            158 + Math.round(60 * (1 + Math.cos(round * 3 + i * 4))),
          ]
        })
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    tx: x,
    ty: y,
    round,
    count: 0,
    pollen: false,
    follow: false,
    litAt: -500,
    trail: [],
    flowers: route.map(([a, b]) => [round % 2 ? 1000 - a : a, b]),
    start: w.tick,
  }
}

export function steer(g, x, y, follow = false) {
  if (g.count === 3 || !Number.isFinite(x + y)) return
  g.follow = follow
  g.awaitInput = false
  g.tx = limit(x, 42, 958)
  g.ty = limit(y, 84, 530)
}

export function guide(g, w, still = false) {
  if (g.count === 3) return
  if (g.follow) {
    g.tx = w.x
    g.ty = w.y
  }
  // Aproximación amortiguada con velocidad limitada. Sin sobrepasar el tacto.
  const dx = g.tx - g.x,
    dy = g.ty - g.y
  const distance = Math.hypot(dx, dy)
  const speed = Math.min(12, distance * 0.17)
  g.vx += ((dx / (distance || 1)) * speed - g.vx) * 0.33
  g.vy += ((dy / (distance || 1)) * speed - g.vy) * 0.33
  if (still || distance < 1) {
    g.x = g.tx
    g.y = g.ty
    g.vx = g.vy = 0
  } else {
    g.x = limit(g.x + g.vx, 35, 965)
    g.y = limit(g.y + g.vy, 72, 540)
  }
  if (!still) {
    g.trail.push([g.x, g.y])
    if (g.trail.length > 14) g.trail.shift()
  }
  if (w.toy?.guided) {
    w.toy.x = g.x
    w.toy.y = g.y
  }
  const [x, y] = g.flowers[g.count]
  const fromFlower = Math.hypot(g.x - x, g.y - y)
  if (!g.pollen && fromFlower < 63) {
    g.pollen = true
    g.litAt = w.tick
    g.awaitInput = true
    return 'collect'
  }
  if (
    g.pollen &&
    !g.awaitInput &&
    (fromFlower > 75 || g.follow) &&
    Math.hypot(g.x - w.x, g.y - w.y) < w.radius * 0.92
  ) {
    g.count++
    g.pollen = false
    g.follow = false
    g.litAt = w.tick
    return 'deliver'
  }
}

function oval(c, x, y, rx, ry, fill, angle = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
}

function halo(c, x, y, r, color) {
  const glow = c.createRadialGradient(x, y, 0, x, y, r)
  glow.addColorStop(0, color)
  glow.addColorStop(1, '#ffde7300')
  oval(c, x, y, r, r, glow)
}

function flower(c, x, y, open, t) {
  c.save()
  c.translate(x, y)
  c.rotate(Math.sin(t) * 0.09)
  c.strokeStyle = '#775327'
  c.lineWidth = 2
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4)
    oval(c, 0, -22, 12, 22, open ? '#faa6a3' : '#ffe990')
    c.stroke()
    oval(c, 0, -19, 5, 13, open ? '#e6697b' : '#ffba44')
  }
  oval(c, 0, 0, 16, 16, '#784028')
  oval(c, 0, 0, 11, 11, open ? '#fff9c3' : '#ffbc41')
  for (let i = 0; i < 6; i++) {
    c.rotate(Math.PI / 3)
    oval(c, 0, -10, 2.8, 2.8, 'white')
  }
  c.restore()
}

export function paintGarden(c, g, w, still) {
  c.save()
  const t = still ? 0 : (w.tick - g.start) / 60
  for (let i = 0; i < g.flowers.length; i++) {
    const [x, y] = g.flowers[i]
    if (i > g.count) {
      oval(c, x, y, 11, 11, '#19322ab0')
      oval(c, x, y, 5, 5, '#fff1c3')
    } else {
      if (i === g.count && !g.pollen) halo(c, x, y, 100 + Math.sin(t * 3) * 13, '#fff983e6')
      flower(c, x, y, i < g.count || g.pollen, t + i)
    }
  }
  if (g.count === 3) {
    for (let i = 0; i < 9; i++) {
      c.save()
      c.translate(76 + i * 106, 550 + Math.cos(i * 7.4) * 14)
      c.scale(0.5, 0.5)
      flower(c, 0, 0, true, t + i)
      c.restore()
    }
  } else {
    const [tx, ty] = g.pollen ? [w.x, w.y] : g.flowers[g.count]
    const x = g.x,
      y = g.y
    for (let i = 1; i <= 7; i++) {
      const p = (i + (t % 1)) / 9
      oval(c, x + (tx - x) * p, y + (ty - y) * p - 38 * Math.sin(p * Math.PI), 3, 3, '#fff6c1cd')
    }
    if (!still) g.trail.forEach(([a, b], i) => oval(c, a, b, i * 0.64, i * 0.64, '#ffec8a75'))
    const wing = still ? 0 : Math.sin(t * 25) * 0.28
    halo(c, x, y, 76, g.pollen ? '#ffe557' : '#b8ffdc')
    oval(c, x - 17, y - 14, 11, 23, '#edfffae3', -0.83 + wing)
    oval(c, x + 17, y - 14, 11, 23, '#edfffae3', 0.83 - wing)
    oval(c, x, y, 16, 20, '#49312c')
    oval(c, x, y + 6, 14, 14, g.pollen ? '#ffd53e' : '#b5ff9c')
    oval(c, x - 4, y + 2, 5, 5, '#fffbd4')
  }
  if (!still) {
    const f = (w.tick - g.litAt) / 48
    if (f >= 0 && f < 1)
      for (let i = 0; i < 18; i++) {
        const a = (i * Math.PI) / 9
        oval(
          c,
          g.x + f * 115 * Math.cos(a),
          g.y + f * 115 * Math.sin(a) - f * 55,
          6 * (1 - f),
          4 * (1 - f),
          '#fff999',
          a,
        )
      }
  }
  c.restore()
}

// Recuerdo cosmético. Las flores quedan en el suelo de este hábitat al volver.
export function paintKeepsake(c, w, rounds, still) {
  if (!rounds || w.atlas === null) return
  for (let i = 0; i < Math.min(6, rounds); i++) {
    const x = i % 2 === 0 ? 95 + i * 44 : 905 - (i - 1) * 44
    const y = 550 + Math.sin(i * 7) * 14
    const near = Math.max(0, 1 - Math.abs(w.x - x) / 200)
    c.save()
    c.translate(x, y)
    c.rotate(still ? 0 : Math.sin(w.tick / 45 + i) * 0.13 + (w.x < x ? 0.24 : -0.24) * near)
    c.scale(0.48, 0.48)
    if (near > 0.1) halo(c, 0, 0, 65, '#ffe390')
    flower(c, 0, 0, true, still ? 0 : w.tick / 60)
    c.restore()
  }
}
