// Efectos en coordenadas de escena. No dependen de la implementación del actor.
const tau = Math.PI * 2
function mote(c, x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}

function leaf(c, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(-r, 0)
  c.quadraticCurveTo(0, -r, r, 0)
  c.quadraticCurveTo(0, r * 0.85, -r, 0)
  c.fill()
  c.beginPath()
  c.moveTo(-r * 0.7, 0)
  c.lineTo(r * 0.78, 0)
  c.strokeStyle = '#fff3ab'
  c.lineWidth = 1.4
  c.stroke()
}

function mark(c, index, r, at) {
  const a = at * tau
  c.lineWidth = 2.8
  switch (index) {
    case 0: // Celdas de ámbar
      c.beginPath()
      for (let i = 0; i < 6; i++) c.lineTo(Math.cos((i * tau) / 6) * r, Math.sin((i * tau) / 6) * r)
      c.closePath()
      c.strokeStyle = '#ffe376'
      c.stroke()
      mote(c, 0, 0, r * 0.32, '#fff4a6')
      break
    case 1: // Esporas con filamento
      c.strokeStyle = '#ffe5ac'
      c.beginPath()
      c.moveTo(0, 0)
      c.quadraticCurveTo(-r * 0.8, r, r * 0.15, r * 1.6)
      c.stroke()
      mote(c, 0, 0, r * 0.85, '#feaf83')
      mote(c, -r * 0.22, -r * 0.23, r * 0.36, '#fff9da')
      break
    case 2: // Arena y fragmentos de roca
      c.rotate(a)
      c.fillStyle = '#ffd09c'
      c.beginPath()
      c.moveTo(-r, 0)
      c.lineTo(-r * 0.1, -r * 0.6)
      c.lineTo(r, -r * 0.2)
      c.lineTo(0, r * 0.7)
      c.fill()
      mote(c, 0, r * 1.45, 2, '#fff2ad')
      break
    case 3: // Lunas de hollín
      mote(c, 0, 0, r, '#493858')
      mote(c, r * 0.25, -r * 0.25, r * 0.53, '#ddb7ff')
      mote(c, r * 0.36, -r * 0.35, r * 0.27, '#fff6da')
      break
    case 4: // Escamas iridiscentes
      c.rotate(a * 0.45)
      c.beginPath()
      c.moveTo(-r, 0)
      c.lineTo(0, -r * 1.35)
      c.lineTo(r, 0)
      c.quadraticCurveTo(0, r * 1.65, -r, 0)
      c.fillStyle = at < 0.45 ? '#99efd0' : '#ffe095'
      c.fill()
      break
    case 5:
      c.rotate(a)
      leaf(c, 1.35 * r, '#a8dc60')
      break
    case 6: // Estela de carrera
      c.strokeStyle = '#c8f8ff'
      c.beginPath()
      c.moveTo(-r * 2, r * 0.35)
      c.quadraticCurveTo(0, -r * 0.5, r, 0)
      c.stroke()
      mote(c, r, 0, 2, '#fff')
      break
    case 7: // Flores de cinco pétalos
      c.rotate(a)
      for (let i = 0; i < 5; i++) {
        c.rotate(tau / 5)
        mote(c, 0, r * 0.78, r * 0.52, '#ff9ea4')
      }
      mote(c, 0, 0, r * 0.5, '#ffe896')
      break
    case 8:
      c.strokeStyle = '#abfaff'
      c.beginPath()
      c.arc(0, 0, r, 0, tau)
      c.stroke()
      mote(c, -r * 0.31, -r * 0.4, r * 0.27, '#fff')
      break
    default:
      mote(c, 0, 0, r * 0.72, '#ffd671')
      mote(c, 0, 0, r * 0.32, '#fffbd9')
  }
}

export function flourish(c, w, pose) {
  if (pose.still || w.grabbed) return
  const chance = w.action === 'special' || w.action === 'play'
  const joy = ['eat', 'pet', 'warm'].includes(w.action)
  if (!chance && !joy) return
  const elapsed = pose.action === 'pet' ? w.tick - w.lastPet : pose.ticks
  const side = pose.facing
  const r = pose.radius
  const drift = w.atlas === 6 || w.atlas === 2
  const orbit = w.atlas === 3
  for (let i = 0; i < 6; i++) {
    const delay = 6 * i
    if (elapsed <= delay) continue
    const k = (elapsed - delay) / 65
    if (!chance && k >= 1) continue
    const f = k % 1
    const ease = Math.sin(f * Math.PI)
    const angle = (orbit ? f * tau : Math.sin(i * 7.5) * 0.3) + (i * tau) / 6
    let x = pose.x + Math.cos(angle) * r * (0.79 + 0.57 * f)
    let y = pose.y + Math.sin(angle) * r * (0.82 + 0.28 * f) - f * (orbit ? 0 : 75)
    if (drift && !joy) {
      x = pose.x - side * (r * 0.37 + 170 * f)
      y = pose.y + (w.atlas === 2 ? r * 0.77 : 65 * Math.sin(i * 3.8)) - 35 * f
    }
    c.save()
    c.translate(x, y)
    c.globalAlpha *= ease * 0.92
    mark(c, w.atlas, 5 + ease * (i % 2 ? 8 : 5), f)
    c.restore()
  }
}

// Respuesta táctil ligada al último contacto, no al centro de la pantalla.
export function affection(c, w, pose) {
  if (pose.still || pose.action !== 'pet') return
  const flowing = w.strokeLength >= 1 && w.tick - w.lastStroke < 30
  const x = Math.max(pose.x - pose.radius, Math.min(pose.x + pose.radius, w.returnX ?? pose.x))
  for (let i = 0; i < 3; i++) {
    const elapsed = w.tick - w.lastPet - 8 * i
    const k = (flowing ? elapsed % 48 : elapsed) / 48
    if (k <= 0 || k >= 1) continue
    c.save()
    c.globalAlpha = Math.sin(k * Math.PI)
    c.translate(x + (i - 1) * 40 * k, pose.y - pose.radius * (0.3 + 0.8 * k))
    c.rotate((i - 1) * 0.22)
    const s = (i === 1 ? 1 : 0.7) * Math.sin(Math.PI * k) ** 0.5
    c.scale(s, s)
    c.beginPath()
    c.moveTo(0, 16)
    c.bezierCurveTo(-30, -4, -11, -23, 0, -10)
    c.bezierCurveTo(11, -23, 30, -4, 0, 16)
    c.fillStyle = flowing && w.favoriteTouch ? '#ffb344' : '#f16c79'
    c.fill()
    c.strokeStyle = '#fff2cc'
    c.lineWidth = 2.6
    c.stroke()
    c.restore()
  }
}

// El compañero traza su emblema al recibir la tercera devolución.
// El centro queda libre para que el juguete siga visible y se pueda tocar.
export function seal(c, w, reduced) {
  const t = w.toy
  if (!t || t.guided || !t.caught || t.caught % 3 || t.caught !== t.returns) return
  const phase = reduced ? 0.45 : (w.tick - t.trickAt) / 105
  if (phase >= 1 || phase < 0) return
  const spread = Math.min(1, phase * 4)
  const radius = w.radius * (0.75 + 0.48 * spread)
  c.save()
  c.globalAlpha *= Math.min(spread, (1 - phase) * 3)
  c.translate(w.x, w.y)
  for (let i = 0; i < 7; i++) {
    const angle = Math.PI * (1.12 + i * 0.76 / 6)
    c.save()
    c.translate(Math.cos(angle) * radius, Math.sin(angle) * radius)
    mark(c, w.atlas, 12 + 3 * Math.cos(phase * tau - i), phase)
    c.restore()
  }
  c.restore()
  return true
}

// La estela permanece en el lugar de contacto aunque el cuerpo vuelva a flotar.
export function landingTrace(c, w, pose) {
  const event = w.landing
  if (!event || pose.still || w.atlas === null || pose.action !== 'idle') return
  const t = (w.tick - event.tick) / 54
  if (t < 0 || t >= 1) return
  const water = w.atlas === 8
  const air = [0, 3, 5].includes(w.atlas)
  const spread = 1 - (1 - t) ** 3
  const size = pose.radius * (0.5 + event.strength * 0.5)
  c.save()
  c.translate(event.x, w.ground - 4)
  c.globalAlpha *= Math.sin(Math.PI * Math.sqrt(t)) * event.strength
  if (water || air) {
    c.beginPath()
    c.ellipse(0, 0, size * (0.5 + spread * 1.3), 9 + spread * 15, 0, 0, tau)
    c.strokeStyle = water ? '#b0faff' : '#fff6c78c'
    c.lineWidth = 3 * (1 - t)
    c.stroke()
  }
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1
    const outward = size * (0.44 + spread * (0.55 + 0.11 * i))
    const rise = water ? t * 1.65 : air ? spread * 0.75 : 1.9 * t * (1 - t)
    c.save()
    c.translate(side * outward, -size * rise * (0.6 + (i % 3) * 0.37))
    c.rotate(side * t * 1.8)
    mark(c, w.atlas, (6 + (i % 3) * 2) * (1 - t * 0.55), t)
    c.restore()
  }
  c.restore()
}

// Un lecho de hojas señala la zona aprendida sin tapar las flores del paseo.
export function restingPlace(c, w, still) {
  const x = w.memory.corner
  if (!x || w.atlas === null || w.toy?.guided) return
  const near = Math.max(0, 1 - Math.abs(w.x - x) / 200)
  const water = w.atlas === 8
  c.save()
  c.translate(x, w.ground - 10)
  const glow = c.createRadialGradient(0, 0, 3, 0, 0, 145)
  glow.addColorStop(0, water ? '#86fff6a0' : '#ffe493a0')
  glow.addColorStop(1, '#fff39800')
  c.save()
  c.scale(1, 0.32)
  c.fillStyle = glow
  c.fillRect(-145, -145, 290, 290)
  c.restore()
  for (let i = 0; i < 14; i++) {
    const a = (tau * i) / 14
    c.save()
    c.translate(122 * Math.cos(a), 24 * Math.sin(a))
    c.rotate(0.4 * Math.cos(a) - Math.sin(a) * 0.24)
    leaf(c, 25, water ? '#499f90' : i % 2 ? '#628942' : '#a7ae40')
    c.restore()
  }
  for (let i = 0; i < 6; i++) {
    const phase = (i / 6 + (still ? 0 : w.tick / 180)) % 1
    c.save()
    c.globalAlpha *= Math.sin(phase * Math.PI) * (0.48 + 0.5 * near)
    c.translate((i % 2 ? -1 : 1) * (92 + 22 * Math.sin(i * 4 + phase * 3)), -phase * (52 + 55 * near))
    mark(c, w.atlas, 7, phase)
    c.restore()
  }
  c.restore()
}
