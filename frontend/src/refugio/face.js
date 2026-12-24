// Guías en una celda de 150 unidades. Cada ojo indica centro y semiejes.
// Omitimos ojos que ya están cerrados o demasiado pequeños en el original.
const landmarks = {
  cria: [
    [
      [25, 66, 4, 7],
      [54, 67, 9, 10],
    ],
    [
      [95, 43, 9, 9],
      [126, 41, 5, 7],
    ],
    [[55, 69, 5, 5]],
    [[85, 74, 18, 13]],
    [
      [21, 43, 4, 7],
      [64, 52, 11, 10],
    ],
    [[50, 76, 6, 7]],
    [
      [70, 37, 8, 6],
      [96, 34, 5, 7],
    ],
    [],
    [
      [22, 91, 4, 7],
      [62, 100, 9, 9],
    ],
  ],
  juvenil: [
    [[50, 63, 6, 5]],
    [
      [50, 31, 6, 5],
      [71, 35, 3, 4],
    ],
    [],
    [[80, 66, 14, 9]],
    [[104, 37, 6, 6]],
    [],
    [[82, 21, 3, 3]],
    [],
    [[47, 90, 5, 5]],
  ],
  adulto: [
    [[60, 55, 6, 6]],
    [
      [41, 29, 5, 5],
      [62, 32, 4, 4],
    ],
    [],
    [[88, 64, 15, 10]],
    [[51, 44, 5, 5]],
    [],
    [],
    [],
    [[46, 86, 6, 6]],
  ],
}

// Alineación de pies, raíz o vientre sobre el mismo plano de apoyo.
const bottom = {
  cria: [141, 138, 135, 135, 135, 136, 136, 132, 134],
  juvenil: [141, 136, 133, 132, 134, 136, 135, 131, 121],
  adulto: [140, 140, 139, 137, 134, 138, 132, 131, 122],
}
export function groundOffset(w) {
  const foot = bottom[w.stage]?.[w.atlas] ?? 150
  return ((150 - foot) * w.radius) / 75
}

export function expressionAtEyes(ctx, stage, atlas, pose, flip) {
  const eyes = landmarks[stage]?.[atlas]
  if (!eyes?.length) return
  ctx.scale(pose.radius / 75, pose.radius / 75)
  ctx.translate(-75, -75)
  for (const [x, y, a, b] of eyes) {
    ctx.save()
    ctx.translate(x, y)
    const close = pose.action === 'pet' ? Math.max(pose.blink, 0.95) : pose.blink
    if (close > 0.12) {
      ctx.globalAlpha *= close
      ctx.beginPath()
      ctx.ellipse(0, 0, a * 1.14, b * 1.15, 0, 0, 2 * Math.PI)
      ctx.fillStyle = atlas === 3 ? '#4b3f4a' : atlas === 6 ? '#98aab6' : '#c9976b'
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(-a, 0)
      ctx.quadraticCurveTo(0, b * (pose.action === 'pet' ? -1 : 1), a, 0)
      ctx.strokeStyle = '#372322'
      ctx.lineWidth = 1.6
      ctx.stroke()
    } else {
      const [dx, dy] = pose.look
      ctx.beginPath()
      ctx.arc(
        (dx * flip * 0.4 - 0.16) * a,
        (dy * 0.42 - 0.23) * b,
        Math.max(1, Math.min(a, b) * 0.23),
        0,
        2 * Math.PI,
      )
      ctx.fillStyle = '#fffcead9'
      ctx.fill()
    }
    ctx.restore()
  }
}
