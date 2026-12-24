import { flourish, affection, seal, landingTrace, restingPlace } from './flourish.js'
import { poseOf } from './art.js'

const tau = Math.PI * 2
function ellipse(c, x, y, a, b, color, stroke = false) {
  c.beginPath()
  c.ellipse(x, y, a, b, 0, 0, tau)
  if (stroke) {
    c.strokeStyle = color
    c.lineWidth = 3
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}
function spark(c, x, y, r) {
  c.fillStyle = '#fff2a9'
  c.beginPath()
  for (let i = 0; i < 8; i++) {
    const d = i % 2 ? r * 0.24 : r
    c.lineTo(x + Math.cos((i * tau) / 8) * d, y + Math.sin((i * tau) / 8) * d)
  }
  c.fill()
}

function toy(c, { x, y, type, radius: r }) {
  c.save()
  c.translate(x, y)
  if (type === 'feather') {
    c.rotate(0.65)
    ellipse(c, 0, -5, r * 0.55, r * 1.3, '#f7b98c')
    ellipse(c, 5, -8, r * 0.34, r * 1.16, '#d66750')
    ellipse(c, 0, 9, 2, r * 1.5, '#fff4cf')
  } else if (type === 'ball') {
    const g = c.createRadialGradient(-13, -14, 1, 0, 0, r)
    g.addColorStop(0, '#fff6b9')
    g.addColorStop(0.42, '#f79053')
    g.addColorStop(1, '#922441')
    ellipse(c, 0, 0, r, r, g)
    c.rotate(0.7 + x / 38)
    ellipse(c, 0, 0, r * 0.46, r - 1, '#ffe6ac', true)
  } else {
    ellipse(c, 0, 0, r, r, '#72dbff55')
    ellipse(c, 0, 0, r, r, '#b5fbff', true)
    ellipse(c, -r * 0.45, -r * 0.42, r * 0.17, r * 0.17, '#fff')
    spark(c, r * 0.8, r * 0.3, 11)
  }
  c.restore()
}

const hues = [
  '#ffd051',
  '#ffe8c2',
  '#ee9e60',
  '#d8b6ff',
  '#ffc47b',
  '#baff80',
  '#aee8ff',
  '#f78096',
  '#82d6ff',
]
function biome(c, w, t) {
  const color = hues[w.atlas] || '#ffde80'
  const watery = w.atlas === 8
  if (w.atlas === 7) {
    const light = c.createLinearGradient(0, 0, 0, 520)
    light.addColorStop(0, '#ffde9159')
    light.addColorStop(1, '#ffde9100')
    c.fillStyle = light
    c.beginPath()
    c.moveTo(670, 0)
    c.lineTo(780, 0)
    c.lineTo(600 + Math.sin(t) * 48, 520)
    c.lineTo(260 + Math.sin(t) * 48, 520)
    c.fill()
  }
  for (let i = 0; i < 22; i++) {
    const x = (i * 397 + 32 * Math.sin(t * 0.62 + i) + 50) % 1000
    const y = 545 - ((i * 57 + t * (8 + (i % 5) * 3)) % 495)
    const size = 2 + Math.sin(i + t * 1.8) * 1.4
    if (watery) ellipse(c, x, y, size * 2, size * 2, '#bbfff880', true)
    else if (w.atlas === 6 && i % 3 === 0) ellipse(c, x, 600 - y, 2, 6, '#aae6fbb3')
    else if (w.atlas === 5 && i % 3 === 0) ellipse(c, x, 600 - y, 9, 3, '#d7ee7dbb')
    else {
      ellipse(c, x, y, size * 3, size * 3, color + '1e')
      ellipse(c, x, y, size, size, color)
    }
  }
}

function expression(c, w, pose, reduced) {
  const p = w.reaction
  const symbol = {
    sleepy: 'zZ',
    happy: '♥',
    shy: '…',
    curious: '?',
    surprised: '!',
    playful: '♪',
  }[w.mood]
  // La luciérnaga, la comida y la mirada quedan libres delante del rostro.
  const behind = pose.x > 810 ? -1 : pose.x < 190 ? 1 : -pose.facing
  const x = Math.min(944, Math.max(56, pose.x + behind * pose.radius * 0.77))
  const y = Math.max(50, pose.y - pose.radius - 16)
  // Reservar el gesto de cariño para los corazones que brotan al contacto.
  const touching = !reduced && pose.action === 'pet' && w.tick - w.lastStroke < 54
  if ((symbol || w.wish) && !touching) {
    c.save()
    const side = x < pose.x ? 1 : -1
    c.translate(x, y - (reduced ? 0 : Math.sin(pose.ticks / 13) * 3))
    ellipse(c, 19 * side, 37, 7, 6, '#ffefd1')
    ellipse(c, 31 * side, 48, 4, 4, '#ffefd1')
    ellipse(c, 0, 4, 39, 36, '#523e2944')
    ellipse(c, 0, 0, 38, 35, w.wish ? '#164144' : '#ffefd1')
    if (w.wish) ellipse(c, 0, 0, 38, 35, '#ffdb89', true)
    c.fillStyle = '#402838'
    if (w.mood === 'happy') c.fillStyle = '#bb3850'
    c.textAlign = 'center'
    c.font = 'bold 42px Georgia'
    if (w.wish) toy(c, { x: 0, y: 0, radius: w.wish.type === 'feather' ? 15 : 21, type: w.wish.type })
    else c.fillText(symbol, 0, 13)
    c.restore()
  }
  if (!reduced && p > 0.04 && !['pet', 'play', 'eat', 'warm'].includes(w.action)) {
    for (let i = 0; i < 9; i++) {
      const a = (i * tau) / 9,
        d = pose.radius * (1.02 + (1 - p) * 0.6)
      spark(c, pose.x + d * Math.cos(a), pose.y + d * Math.sin(a), p * 18)
    }
  }
}

function offering(c, w, pose) {
  if (w.action !== 'eat' && w.action !== 'warm') return
  const k = Math.min(1, (w.tick - w.since) / 52)
  const direction = pose.facing
  const x = pose.x + direction * pose.radius * (1.35 - k * 0.95)
  const y = pose.y - pose.radius * (0.18 + Math.sin(k * Math.PI) * 0.58)
  const size = 28 * (1 - k * k)
  if (size <= 0) return
  if (w.action === 'warm') {
    const g = c.createRadialGradient(pose.x, pose.y, 0, pose.x, pose.y, 190)
    g.addColorStop(0, '#ffd97688')
    g.addColorStop(1, '#ffd97600')
    ellipse(c, pose.x, pose.y, 190, 190, g)
  } else if ([5, 7].includes(w.atlas)) {
    ellipse(c, x, y, size, size * 0.54, '#beef69')
    ellipse(c, x, y, size * 0.84, size * 0.065, '#4b9638')
  } else if ([6, 8].includes(w.atlas)) {
    toy(c, { x, y, type: 'bubble', radius: size })
  } else {
    ellipse(c, x, y, size, size, '#ea6848')
    ellipse(c, x + size * 0.3, y - size, size * 0.53, size * 0.24, '#dbfb7e')
    ellipse(c, x - size * 0.3, y - size * 0.32, size * 0.22, size * 0.17, '#ffca84')
  }
}

function signalLight(c, w, still) {
  const { x, y, start, answered } = w.signal
  const age = still ? 0 : w.tick - start
  const pulse = 0.5 + 0.5 * Math.cos(age / 12)
  const progress = answered === undefined || still ? 0 : (w.tick - answered) / 95
  c.save()
  c.globalAlpha *= 1 - progress
  const glow = c.createRadialGradient(x, y, 0, x, y, 66)
  glow.addColorStop(0, '#fff9adcf')
  glow.addColorStop(1, '#ffc55300')
  ellipse(c, x, y, 66, 66, glow)
  ellipse(c, x, y, 26 + pulse * 9, 26 + pulse * 9, '#ffedaccc', true)
  spark(c, x, y, 15 + pulse * 6)
  if (answered !== undefined) {
    const distance = Math.hypot(w.x - x, w.y - y)
    for (let i = 0; i < 8; i++) {
      const t = (i + (age % 32) / 32) / 8
      if (t * distance < w.radius) continue
      spark(c, w.x + (x - w.x) * t, w.y + (y - w.y) * t - 65 * Math.sin(Math.PI * t), 6)
    }
  }
  c.restore()
}

export function drawScene(canvas, c, actor, w, reduced, drag, reveal) {
  c.setTransform(canvas.width / 1000, 0, 0, canvas.height / 600, 0, 0)
  c.clearRect(0, 0, 1000, 600)
  biome(c, w, reduced ? 0 : w.tick / 60)
  const pose = poseOf(w, reduced)
  const r = w.radius
  const depth = Math.max(0.32, 1 - (w.ground - w.y - r) / 450)
  ellipse(c, w.x, 507, r * depth, 19 * depth, '#10211260')
  ellipse(c, w.x, 507, r * 0.71 * depth, 11 * depth, '#10211285')
  restingPlace(c, w, reduced)
  landingTrace(c, w, pose)
  if (!w.landing && (w.atlas === 8 || w.impact > 0.05))
    ellipse(c, w.x, 508, r * (1.35 - w.impact * 0.4), 16, '#e9ffcc80', true)
  if (drag?.mode === 'care' || (drag?.mode === 'pet' && !drag.hit))
    ellipse(c, w.x, w.y, r * 1.12, r * 1.12, drag.hit ? '#fff2a9' : '#ffffff70', true)
  if (reveal && !reduced && w.tick < 66) {
    const k = w.tick / 66
    const light = c.createRadialGradient(w.x, w.y, 0, w.x, w.y, 300)
    light.addColorStop(0, '#ffffda')
    light.addColorStop(1, '#facd4700')
    c.globalAlpha = 1 - k
    ellipse(c, w.x, w.y, 300, 300, light)
    c.globalAlpha = Math.min(1, k * 2)
  }
  flourish(c, w, pose)
  const celebrating = w.action === 'play' && seal(c, w, reduced)
  if (w.signal) signalLight(c, w, reduced)
  actor.draw(c, pose)
  c.globalAlpha = 1
  if (!reduced && (!reveal || w.tick >= 112)) offering(c, w, pose)
  if (w.toy && !w.toy.guided) toy(c, w.toy)
  affection(c, w, pose)
  if (!celebrating) expression(c, w, pose, reduced)
  if (reveal && w.tick < 112 && !reduced) {
    const k = w.tick / 112
    c.globalAlpha = 1 - k
    for (let i = 0; i < 28; i++) {
      const a = (i * tau) / 28
      spark(
        c,
        w.x + (36 + k * 360) * Math.cos(a),
        w.y + (36 + k * 360) * Math.sin(a) - k * 95,
        9 + (i % 4) * 4,
      )
    }
    c.globalAlpha = 1
  }
}
