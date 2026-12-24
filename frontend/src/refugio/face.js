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
    const happy = pose.action === 'pet'
    const close = happy || pose.action === 'sleep' ? 1 : pose.blink
    const [dx, dy] = pose.look
    // Brillos viajeros sobre la propia pupila. El contorno y la textura permanecen.
    const gx = dx * flip * a * 0.39
    const gy = dy * b * 0.36
    const radius = Math.max(0.88, Math.min(a, b) * (pose.attention ? 0.31 : 0.24))
    ctx.beginPath()
    ctx.arc(gx - a * 0.17, gy - b * 0.24, radius, 0, Math.PI * 2)
    ctx.fillStyle = '#fffdeb'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(gx + a * 0.22, gy + b * 0.13, radius * 0.45, 0, Math.PI * 2)
    ctx.fillStyle = '#bffbff'
    ctx.fill()
    if (close > 0.02) {
      ctx.beginPath()
      ctx.ellipse(0, 0, a * 1.12, b * 1.12, 0, 0, 2 * Math.PI)
      ctx.clip()
      const shade = [
        '#d67b51',
        '#e6c69d',
        '#aa804e',
        '#4b3f4a',
        '#deb477',
        '#b0ba69',
        '#98aab6',
        null,
        '#91a88e',
      ][atlas]
      const slit = (1 - close) * b * 1.16
      ctx.fillStyle = shade
      ctx.fillRect(-2 * a, -2 * b, 4 * a, 2 * b - slit)
      ctx.fillRect(-2 * a, slit, 4 * a, 2 * b)
      ctx.beginPath()
      ctx.moveTo(-a, -slit)
      ctx.quadraticCurveTo(0, -slit + b * (happy ? -0.94 : 0.65), a, -slit)
      ctx.strokeStyle = atlas === 3 ? '#f4d7ff' : '#35252c'
      ctx.lineWidth = Math.max(1.35, a * 0.19)
      ctx.stroke()
      if (happy && atlas !== 3) {
        ctx.beginPath()
        ctx.ellipse(a * 0.5, b * 0.53, a * 0.59, b * 0.22, 0, 0, Math.PI * 2)
        ctx.fillStyle = '#f98f8399'
        ctx.fill()
      }
    }
    ctx.restore()
  }
}
