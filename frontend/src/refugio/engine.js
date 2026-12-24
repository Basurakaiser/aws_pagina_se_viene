// Una unidad de tiempo es un paso de 1/60 s. Este módulo no conoce React,
// almacenamiento, reloj civil, usuarios, cuidados diarios ni recompensas.
const HZ = 60
const FLOOR = 510
const TOYS = ['ball', 'feather', 'bubble']
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v))
const finite = (v, fallback) => (Number.isFinite(v) ? v : fallback)
const count = (n) => Math.floor(clamp(finite(n, 0), 0, 999999))
// El mismo historial reconstruye el mismo vínculo en la siguiente visita.
const bond = (m) => clamp(0.28 + 0.15 * Math.log1p(m.pets * 0.26 + m.plays * 0.35))
const sizes = { huevo: 112, cria: 121, juvenil: 138, adulto: 152 }

function profile(id, name, style, signature, speed, curiosity, caution, favorite) {
  return Object.freeze({ id, name, style, signature, speed, curiosity, caution, favorite })
}

// Orden de ESPECIES en nucleo/mascotas.py. Cada hábitat usa el mismo reloj.
export const PROFILES = Object.freeze([
  profile(
    'stinger',
    'Stinger',
    'patrol',
    'Patrulla la colmena y regresa al centro',
    198,
    0.68,
    0.15,
    'ball',
  ),
  profile(
    'funjiggo',
    'Funjiggo',
    'hop',
    'Investiga a saltitos entre las esporas',
    184,
    0.98,
    0.04,
    'bubble',
  ),
  profile(
    'belcebu',
    'Belcebú',
    'scout',
    'Recorre los bordes y se detiene a observar',
    138,
    0.84,
    0.22,
    'feather',
  ),
  profile(
    'ojo_horus',
    'Ojo de Horus',
    'float',
    'Flota en círculos siguiendo las motas',
    106,
    0.71,
    0.16,
    'bubble',
  ),
  profile('lagarto', 'LAGarto', 'hide', 'Busca refugio antes de acercarse', 130, 0.42, 0.96, 'ball'),
  profile(
    'cambiaformas',
    'Cambiaformas',
    'glide',
    'Planea entre las hojas y se queda inmóvil',
    148,
    0.67,
    0.39,
    'feather',
  ),
  profile('shuan', 'Shuan', 'dash', 'Alterna carreras rápidas con pausas', 302, 0.87, 0.1, 'ball'),
  profile(
    'planta',
    'Planta carnívora',
    'root',
    'Gira hacia la luz desde su raíz',
    0,
    0.55,
    0.35,
    'feather',
  ),
  profile(
    'renacuajo',
    'Renacuajo de ciénaga',
    'swim',
    'Nada por impulsos y se deja llevar',
    163,
    0.85,
    0.12,
    'bubble',
  ),
])
const egg = profile('huevo', 'Huevo misterioso', 'nest', 'Se mece en respuesta al calor', 0, 0.5, 0, null)

export function spriteFacing(stage, atlas) {
  // Funjiggo y LAGarto cambian de orientación durante el crecimiento.
  if (atlas === 1) return stage === 'cria' ? 1 : -1
  if (atlas === 4) return stage === 'juvenil' ? 1 : -1
  return [0, 2, 5, 8].includes(atlas) ? -1 : 1
}

function readMemory(source, species) {
  // El nido nunca recibe las preferencias de la especie oculta. Al salir
  // del huevo, solo se trasladan las dos acciones disponibles en el nido.
  const known = source?.version === 1
  const hatching = known && source.species === egg.id && species !== egg
  const m = hatching
    ? { pets: source.pets, feeds: source.feeds }
    : known && source.species === species.id
      ? source
      : {}
  const preferences = {}
  let favorite = species.favorite
  for (const key of TOYS) {
    preferences[key] = count(m.preferences?.[key])
    if (favorite && preferences[key] > count(m.preferences?.[favorite])) favorite = key
  }
  return {
    version: 1,
    species: species.id,
    pets: count(m.pets),
    plays: count(m.plays),
    feeds: count(m.feeds),
    preferences,
    favorite,
  }
}

export function snapshotMemory(w) {
  return readMemory(w.memory, w.profile)
}

// Dos secuencias independientes. Parpadear no cambia las decisiones.
function random(w, stream = 'rng') {
  let x = w[stream]
  x ^= x << 13
  x ^= x >>> 17
  x ^= x << 5
  w[stream] = x >>> 0
  return w[stream] / 4294967296
}

export function createWorld({ atlas, stage, seed = 1, memory } = {}) {
  if (!Object.hasOwn(sizes, stage)) throw new RangeError('Etapa desconocida')
  if (stage === 'huevo') atlas = null
  else if (!Number.isInteger(atlas) || !PROFILES[atlas]) throw new RangeError('Especie desconocida')
  const species = atlas === null ? egg : PROFILES[atlas]
  const radius = sizes[stage]
  const history = readMemory(memory, species)
  const rng = seed >>> 0 || 0x9e3779b9
  const w = {
    stage,
    atlas,
    profile: species,
    memory: history,
    rng,
    blinkRng: rng ^ 0x85ebca6b || 1,
    tick: 0,
    radius,
    ground: FLOOR,
    x: 500,
    y: FLOOR - radius,
    vx: 0,
    vy: 0,
    facing: spriteFacing(stage, atlas),
    angle: 0,
    blink: 0,
    nextBlink: 110,
    lookX: 0,
    lookY: 0,
    targetX: 500,
    targetY: FLOOR - radius,
    grabbed: false,
    mood: 'calm',
    action: 'idle',
    since: 0,
    until: 105,
    reaction: 0,
    impact: 0,
    comfort: 0.68,
    energy: 0.82,
    curiosity: species.curiosity,
    affection: bond(history),
    toy: null,
    lastPet: -120,
    returnAt: 0,
    phase: 0,
    lastSpecial: -720,
  }
  // Mezclar semillas consecutivas antes de elegir la primera dirección.
  random(w)
  w.phase = random(w) * Math.PI * 2
  w.targetX = random(w) < 0.5 ? 270 : 730
  return w
}

function begin(w, action, mood, ticks, targetX = w.x, targetY = w.y) {
  w.action = action
  w.mood = mood
  w.since = w.tick
  w.until = w.tick + ticks
  w.targetX = targetX
  w.targetY = targetY
}

function moveHeld(w, x, y) {
  const nextX = clamp(x + w.offsetX, w.radius, 1000 - w.radius)
  const nextY = clamp(y + w.offsetY, w.radius, FLOOR - w.radius)
  // Estimación acotada incluso si el puntero cruza la pantalla en un evento.
  const elapsed = Math.max(1, w.tick - w.lastMove)
  w.vx = clamp(((nextX - w.x) * HZ) / elapsed, -260, 260)
  w.vy = clamp(((nextY - w.y) * HZ) / elapsed, -210, 210)
  w.x = nextX
  w.y = nextY
  w.lastMove = w.tick
}

function invite(w, x, y, type) {
  if (!TOYS.includes(type)) type = w.memory.favorite
  const familiar = type === w.memory.favorite
  const caution = w.profile.caution * (1 - w.affection * 0.32)
  const delay = Math.round(12 + caution * 90 + random(w) * 24 - (familiar ? 8 : 0))
  w.toy = {
    type,
    radius: type === 'ball' ? 35 : 29,
    x: clamp(x, 40, 960),
    y: clamp(y, 40, FLOOR - 40),
    vx: x > w.x ? -42 : 42,
    vy: 0,
    age: 0,
    hits: 0,
    returns: 0,
    lastHit: -90,
  }
  const shy = w.profile.style === 'hide' && !familiar
  begin(w, 'look', shy ? 'shy' : 'curious', delay, x, y)
  w.reaction = 0.65
}

// feed y warm son ecos de una confirmación externa. Nunca ordenan un cuidado.
export function interact(w, action, x = w.x, y = w.y, type) {
  x = clamp(finite(x, w.x), 0, 1000)
  y = clamp(finite(y, w.y), 0, 600)
  switch (action) {
    case 'return': {
      const t = w.toy
      if (!t || !t.hits || w.grabbed || t.returns >= t.hits) return false
      t.returns++
      t.vx = clamp((w.x - t.x) * 1.1, -220, 220)
      t.vy = t.type === 'ball' ? -365 : -195
      t.age = 0
      t.lastHit = 0
      begin(w, 'play', 'playful', 135, t.x, t.y)
      break
    }
    case 'grab':
      if (w.grabbed || Math.hypot(x - w.x, y - w.y) > w.radius * 1.15) return false
      w.grabbed = true
      w.offsetX = w.x - x
      w.offsetY = w.y - y
      w.lastMove = w.tick
      w.vx = w.vy = 0
      begin(w, 'grab', 'surprised', Infinity, x, y)
      break
    case 'move':
      if (!w.grabbed) return false
      moveHeld(w, x, y)
      return true
    case 'release':
    case 'cancel':
      if (!w.grabbed) return false
      if (action === 'cancel' || w.tick - w.lastMove > 5) w.vx = w.vy = 0
      w.grabbed = false
      begin(w, 'fall', 'surprised', 45)
      break
    case 'pet':
      if (w.grabbed) return false
      if (w.tick - w.lastPet >= 75) {
        w.memory.pets = count(w.memory.pets + 1)
        w.affection = bond(w.memory)
        w.comfort = clamp(w.comfort + 0.13)
        w.lastPet = w.tick
      }
      w.returnAt = w.tick + Math.round(204 - 80 * w.affection)
      w.returnX = x
      begin(w, 'pet', 'happy', 64, x, y)
      break
    case 'feed':
    case 'warm':
      w.memory.feeds = count(w.memory.feeds + 1)
      w.energy = clamp(w.energy + 0.28)
      w.comfort = 1
      if (!w.grabbed) begin(w, action === 'feed' ? 'eat' : 'warm', 'happy', 106, x, y)
      break
    case 'toy':
      if (w.grabbed || w.atlas === null) return false
      invite(w, x, y, type)
      return true
    default:
      return false
  }
  w.reaction = 1
  return true
}

function decide(w) {
  const { style, curiosity } = w.profile
  if (w.energy < 0.22 || (w.action === 'sleep' && w.energy < 0.73)) {
    begin(w, 'sleep', 'sleepy', 120)
  } else if (w.toy) {
    begin(w, 'play', 'playful', 120, w.toy.x, w.toy.y)
  } else if (w.returnAt && w.tick >= w.returnAt && w.tick - w.returnAt < 300) {
    w.returnAt = 0
    begin(w, 'look', 'happy', 93, w.returnX, w.y)
  } else if (w.returnAt > w.tick) {
    begin(w, 'idle', 'calm', w.returnAt - w.tick)
  } else if (w.tick - w.lastSpecial >= 600 && w.action !== 'special') {
    w.lastSpecial = w.tick
    const side = w.x > 500 ? -1 : 1
    const goal = style === 'scout' ? 500 + side * 390 : 500 + side * 250
    begin(w, 'special', style === 'hide' ? 'shy' : 'curious', 178, goal, 220)
  } else {
    const interest = 0.46 * w.curiosity + 0.42 * curiosity + 0.12 * w.comfort
    const moving = style !== 'nest' && style !== 'root' && w.action !== 'walk'
    const action = moving && random(w) < interest ? 'walk' : w.action === 'idle' ? 'look' : 'idle'
    const duration = Math.floor(104 + random(w) * 122)
    begin(
      w,
      action,
      action === 'idle' ? 'calm' : 'curious',
      duration,
      150 + random(w) * 700,
      180 + random(w) * 215,
    )
  }
}

function updateToy(w) {
  const t = w.toy
  t.age++
  if (t.age > 720) {
    w.toy = null
    if (w.action === 'play') w.until = w.tick
    return
  }
  const { type, radius } = t
  if (type === 'ball') {
    t.vy += 980 / HZ
    if (t.y + t.vy / HZ >= FLOOR - radius) {
      t.vy = t.vy < 40 ? 0 : -t.vy * 0.58
      t.y = FLOOR - radius
      t.vx *= 0.975
    }
  } else if (type === 'bubble') {
    t.vy += (265 - t.y) * 0.06 - t.vy * 0.045 + Math.sin(t.age / 30) * 1.6
  } else {
    t.vy += (32 - t.vy) * 0.03
    t.vx += Math.cos(t.age / 21) * 1.3
    if (t.y >= FLOOR - radius) t.vy = -125
  }
  // Incluso un compañero enraizado puede atraer un juguete lejano.
  if (w.action === 'play') {
    w.targetX = t.x
    w.targetY = t.y
    if (w.profile.style === 'root' || t.age > 260) t.vx += clamp((w.x - t.x) * 0.025, -6, 6)
  }
  t.vx = clamp(t.vx, -240, 240)
  t.x = clamp(t.x + t.vx / HZ, radius, 1000 - radius)
  t.y = clamp(t.y + t.vy / HZ, radius, FLOOR - radius)
  if (t.x === radius || t.x === 1000 - radius) t.vx *= -0.75
  if (
    w.action !== 'play' ||
    t.age - t.lastHit < 75 ||
    Math.hypot(t.x - w.x, t.y - w.y) > radius + w.radius + 16
  )
    return

  if (!t.hits) {
    const m = w.memory
    m.plays = count(m.plays + 1)
    m.preferences[type] = count(m.preferences[type] + 1)
    m.favorite = readMemory(m, w.profile).favorite
    w.affection = bond(m)
    w.comfort = clamp(w.comfort + 0.08)
  }
  t.hits++
  t.lastHit = t.age
  t.vx = t.x < w.x ? -205 : 205
  t.vy = type === 'ball' ? -385 : -170
  w.reaction = 1
}

function moveBody(w) {
  const { style, speed } = w.profile
  const age = w.tick - w.since
  const floor = FLOOR - w.radius
  const special = w.action === 'special'
  const awake = w.action !== 'sleep'
  const mobile = w.action === 'walk' || special || w.action === 'play'
  let goal = w.targetX
  let lift = 0
  let pace = mobile ? speed : 0
  let tilt = 0
  const phase = w.tick / 30 + w.phase
  switch (style) {
    case 'nest':
    case 'root':
      // Tras levantarlo, el nido o la maceta vuelven a asentarse donde se dejaron.
      tilt = style === 'nest' ? Math.sin(phase * 3) * (0.025 + w.reaction * 0.14) : w.lookX * 0.16
      break
    case 'patrol':
      if (special && age > 85) goal = 500
      break
    case 'hop':
      if (mobile && w.y === floor && age % 42 === 8) w.vy = -304
      break
    case 'scout':
      if (special && age % 100 > 74) pace = 0
      break
    case 'float':
      lift = awake ? 94 + 32 * Math.sin(phase) : 24
      if (special) goal = 500 + Math.cos(age / 30) * 130
      break
    case 'hide':
      if (w.mood === 'shy') {
        goal = w.targetX > w.x ? 145 : 855
        pace = speed * 1.4
      }
      break
    case 'glide':
      if (mobile) lift = 104 * Math.sin((Math.PI * age) / (w.until - w.since))
      break
    case 'dash':
      if (age % 84 >= 44) pace = 0
      break
    case 'swim':
      lift = awake ? 54 + 28 * Math.sin(phase * 1.65) : 16
      if (age % 50 > 27) pace *= 0.35
      tilt = 0.09 * Math.sin(phase * 1.65)
      break
  }
  const delta = goal - w.x
  if (pace && Math.abs(delta) > 35) w.facing = Math.sign(delta)
  const desired = clamp(delta * 3, -pace, pace)
  const acceleration = style === 'swim' ? 6 : style === 'dash' ? 32 : 15
  w.vx += clamp(desired - w.vx, -acceleration, acceleration)
  w.x = clamp(w.x + w.vx / HZ, w.radius, 1000 - w.radius)
  if (w.x === w.radius || w.x === 1000 - w.radius) w.vx = 0

  if (lift > 0 && w.action !== 'fall') {
    w.vy += ((floor - lift - w.y) * 48 - w.vy * 12) / HZ
  } else if (w.y < floor || w.vy < 0) {
    w.vy += 1410 / HZ
  }
  w.y = clamp(w.y + w.vy / HZ, w.radius, floor)
  if (w.y === w.radius && w.vy < 0) w.vy = 0
  if (w.y >= floor && w.vy > 0) {
    w.impact = clamp(w.vy / 700)
    w.vy = 0
    if (w.action === 'fall') begin(w, 'idle', 'calm', 58)
  }
  w.angle += (tilt + 0.00035 * w.vx - w.angle) * 0.13
}

export function step(w) {
  w.tick++
  w.reaction *= 0.963
  w.impact *= 0.83
  if (w.toy) updateToy(w)
  if (w.grabbed) {
    w.angle += (clamp(-w.vx * 0.0008, -0.18, 0.18) - w.angle) * 0.14
    w.vx *= 0.83
    w.vy *= 0.83
  } else {
    if (w.tick >= w.until) decide(w)
    moveBody(w)
  }

  const sleeping = w.action === 'sleep'
  const active = w.action === 'play' || w.action === 'walk' || w.action === 'special'
  const rate = sleeping ? 0.045 : w.action === 'play' ? -0.021 : active ? -0.012 : -0.002
  w.energy = clamp(w.energy + rate / HZ)
  w.comfort = clamp(w.comfort + ((sleeping ? 0.82 : 0.6) - w.comfort) * 0.0004)
  w.curiosity = clamp(w.curiosity + (active ? -0.033 : 0.021) / HZ)
  w.lookX += (clamp((w.targetX - w.x) / 190, -1, 1) - w.lookX) * 0.1
  w.lookY += (clamp((w.targetY - w.y) / 180, -1, 1) - w.lookY) * 0.1
  if (w.tick > w.nextBlink + 6) w.nextBlink = w.tick + 115 + Math.floor(random(w, 'blinkRng') * 190)
  w.blink = sleeping ? 1 : clamp(1 - Math.abs(w.tick - w.nextBlink) / 6)
  return w
}
