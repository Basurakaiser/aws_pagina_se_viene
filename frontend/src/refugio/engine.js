// Una unidad de tiempo es un paso de 1/60 s. Este módulo no conoce React,
// almacenamiento, reloj civil, usuarios, cuidados diarios ni recompensas.
const HZ = 60
const FLOOR = 510
const TOYS = ['ball', 'feather', 'bubble']
const SPOTS = ['head', 'back', 'belly']
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v))
const finite = (v, fallback) => (Number.isFinite(v) ? v : fallback)
const count = (n) => Math.floor(clamp(finite(n, 0), 0, 999999))
// El mismo historial reconstruye el mismo vínculo en la siguiente visita.
const bond = (m) => clamp(0.28 + 0.15 * Math.log1p(m.pets * 0.26 + m.plays * 0.35))
const sizes = { huevo: 112, cria: 121, juvenil: 138, adulto: 152 }

// Expresión de cada temperamento en su iniciativa y su segunda intención.
// Los textos describen movimientos observables, no estados del servidor.
const character = {
  nest: ['Sensible al calor', 'El huevo responde con un pequeño vaivén', 'Vuelve a acurrucarse en el nido'],
  patrol: ['Vigilante y territorial', 'Inspecciona los límites de la colmena', 'Regresa al centro de la colmena'],
  hop: ['Curioso y sociable', 'Investiga las esporas a saltitos', 'Salta hacia otra espora'],
  scout: ['Explorador metódico', 'Recorre el borde del sendero', 'Hace una pausa para escuchar'],
  float: ['Sereno y observador', 'Se eleva siguiendo una mota', 'Traza un círculo en el aire'],
  hide: ['Prudente y reservado', 'Busca refugio en la orilla', 'Asoma la cabeza desde su refugio'],
  glide: ['Paciente y sigiloso', 'Planea hasta las hojas', 'Se posa entre las hojas'],
  dash: ['Impulsivo y veloz', 'Corre hacia el manantial', 'Se detiene a recuperar el aliento'],
  root: ['Atenta y paciente', 'Se inclina en busca de luz', 'Gira hacia el otro claro'],
  swim: ['Inquieto y juguetón', 'Nada tras las burbujas', 'Se deja llevar por la corriente'],
}

function profile(id, name, style, signature, speed, curiosity, caution, favorite) {
  const [temperament, initiative, followUp] = character[style]
  return Object.freeze({
    id, name, style, signature, speed, curiosity, caution, favorite, temperament, initiative, followUp,
  })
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

const corners = [230, 500, 770]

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
  // Un gusto reciente puede imponerse a años de conteos sin borrar el historial.
  const lastToy = species !== egg && TOYS.includes(m.lastToy) && preferences[m.lastToy] ? m.lastToy : null
  const streak = lastToy ? Math.min(count(m.streak), preferences[lastToy], count(m.plays)) : 0
  if (streak >= 3) favorite = lastToy
  return {
    version: 1,
    duos: species === egg ? [] : TOYS.filter((id) => preferences[id] && Array.isArray(m.duos) && m.duos.includes(id)),
    lastToy,
    streak,
    fireflies: species === egg ? 0 : Math.min(count(m.plays), count(m.fireflies)),
    favoriteSpot: species === egg ? null : SPOTS.includes(m.favoriteSpot) ? m.favoriteSpot : 'back',
    // Ritmo individual, independiente de la especie. El nido es siempre neutro.
    paceBias: species === egg ? 0 : clamp(finite(m.paceBias, 0), -1, 1),
    species: species.id,
    corner: species !== egg && count(m.pets) >= 2 && corners.includes(m.corner) ? m.corner : null,
    lastCorner: species !== egg && count(m.pets) && corners.includes(m.lastCorner) ? m.lastCorner : null,
    pets: count(m.pets),
    plays: count(m.plays),
    feeds: count(m.feeds),
    preferences,
    favorite,
  }
}

export function refreshMemory(w, saved) {
  if (saved?.version !== 1 || saved.species !== w.profile.id) return false
  const memory = readMemory(saved, w.profile)
  if (memory.corner && memory.corner !== w.memory.corner) {
    w.home = memory.corner
    w.nextVisit = w.tick + 900
  }
  w.memory = memory
  w.affection = bond(memory)
  return true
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
    landing: null,
    comfort: 0.68,
    energy: 0.82,
    curiosity: species.curiosity,
    affection: bond(history),
    toy: null,
    signal: null,
    wish: null,
    nextWish: history.plays ? 0 : 480,
    wishUntil: 0,
    wishes: 0,
    unanswered: 0,
    lastPet: -120,
    strokeLength: 0,
    handLean: 0,
    handSpeed: 0,
    lastStroke: -120,
    returnAt: 0,
    phase: 0,
    intent: 'idle',
    greeting: history.pets > 0 || history.plays > 0,
    favoriteTouch: false,
    observation: species === egg ? 'Descansa en el nido' : 'Observa su entorno',
    gazeX: 500,
    gazeY: FLOOR - radius,
    trust: bond(history),
    interest: species.curiosity,
    valence: 0.3,
    arousal: 0.32,
    anticipation: 0,
    stretch: 0,
    breath: 0,
    breathPhase: 0,
    phaseProgress: 0,
    lastTurn: -60,
    turnSpeed: 0,
    initiativeSide: 1,
    gait: 1,
    home: history.corner ?? 500,
    nextVisit: history.corner ? 105 : Infinity,
    headingHome: false,
    lastSpecial: -720,
  }
  // Mezclar semillas consecutivas antes de elegir la primera dirección.
  random(w)
  w.phase = random(w) * Math.PI * 2
  if (species !== egg && (memory?.version !== 1 || memory?.species !== species.id ||
      !Number.isFinite(memory?.paceBias))) history.paceBias = Math.cos(w.phase)
  if (species !== egg && (memory?.species !== species.id || memory?.version !== 1 ||
      !SPOTS.includes(memory?.favoriteSpot))) {
    history.favoriteSpot = SPOTS[Math.floor(3 * w.phase / (Math.PI * 2))]
  }
  if (w.greeting) {
    w.intent = 'bond'
    w.mood = 'happy'
    w.observation = species === egg ? 'Reconoce tu calor' : 'Te reconoce y te saluda'
    w.reaction = 0.72
    w.valence = 0.58
  }
  considerPlay(w)
  w.gait = (1 + 0.06 * history.paceBias) * (stage === 'cria' ? 1.04 : stage === 'adulto' ? 0.96 : 1)
  w.breathPhase = w.phase
  w.targetX = random(w) < 0.5 ? 270 : 730
  return w
}

const intentions = {
  idle: ['idle', 'Observa su entorno'],
  look: ['inspect', 'Se detiene a observar'],
  walk: ['explore', 'Explora los alrededores'],
  sleep: ['rest', 'Descansa para recuperar energía'],
  pet: ['bond', 'Disfruta de tu caricia'],
  grab: ['hold', 'Busca el equilibrio en tu mano'],
  fall: ['recover', 'Se prepara para aterrizar'],
  eat: ['bond', 'Saborea su alimento'],
  warm: ['bond', 'Se acurruca con tu calor'],
}

function describe(w) {
  if (w.action === 'special') {
    w.intent = w.profile.style === 'hide' ? 'retreat' : 'explore'
    w.observation = w.profile.initiative
  } else if (w.action === 'play') {
    w.intent = 'pursue'
    if (w.toy?.guided) w.observation = 'Sigue el brillo de la luciérnaga'
    else if (w.profile.style === 'root') w.observation = 'Atrae el juguete hasta sus hojas'
    else if (w.toy?.type === w.memory.favorite) w.observation = 'Persigue su juguete favorito'
    else w.observation = 'Investiga el juguete'
  } else if (w.mood === 'shy') {
    w.intent = 'retreat'
    w.observation = 'Toma distancia antes de jugar'
  } else if (w.action === 'look' && w.mood === 'happy') {
    w.intent = 'bond'
    w.observation = 'Recuerda tu caricia y busca tu mano'
  } else {
    const [intent, observation] = intentions[w.action]
    w.intent = intent
    w.observation = observation
  }
}

function begin(w, action, mood, ticks, targetX = w.x, targetY = w.y) {
  if (['grab', 'pet', 'eat', 'warm', 'sleep'].includes(action)) {
    w.wish = null
    w.nextWish = Math.max(w.nextWish, w.tick + 900)
  }
  w.signal = null
  w.headingHome = false
  w.greeting = false
  if (action !== 'pet') w.favoriteTouch = false
  w.action = action
  w.mood = mood
  w.since = w.tick
  w.until = w.tick + ticks
  w.targetX = targetX
  w.targetY = targetY
  w.phaseProgress = 0
  describe(w)
}

function moveHeld(w, x, y) {
  const nextX = clamp(x + w.offsetX, w.radius, 1000 - w.radius)
  const nextY = clamp(y + w.offsetY, w.radius, FLOOR - w.radius)
  // Todos los eventos de un mismo paso comparten el origen. El último
  // representa el desplazamiento completo incluso en pantallas rápidas.
  if (w.tick !== w.lastMove) {
    w.sampleX = w.x
    w.sampleY = w.y
    w.sampleTick = w.lastMove
  }
  const elapsed = Math.max(1, w.tick - w.sampleTick)
  w.vx = clamp(((nextX - w.sampleX) * HZ) / elapsed, -260, 260)
  w.vy = clamp(((nextY - w.sampleY) * HZ) / elapsed, -210, 210)
  w.x = nextX
  w.y = nextY
  w.lastMove = w.tick
}

// La propuesta acompaña la actividad espontánea sin reservar el turno
// ni consumir la secuencia aleatoria que gobierna el movimiento.
function considerPlay(w) {
  if (w.atlas === null || w.signal || w.headingHome) return
  if (!w.wish && (w.tick < w.nextWish || w.unanswered >= 2)) return
  if (w.toy || w.grabbed || w.energy < 0.4 || w.action === 'sleep' || (w.wish && w.tick >= w.wishUntil)) {
    w.wish = null
    return
  }
  if (w.wish || !['idle', 'look', 'walk'].includes(w.action) || w.returnAt > w.tick) return
  const { duos, favorite, streak, lastToy, plays } = w.memory
  const options = TOYS.filter((id) => id !== lastToy && id !== favorite)
  const familiar = duos.includes(favorite) ? favorite : duos[0]
  const explore = streak >= 3 || w.wishes % 2 === 1
  const type = explore ? options[(plays + w.atlas + w.wishes) % options.length] : familiar || favorite
  w.wish = { type, reunion: duos.includes(type) }
  w.wishes++
  w.unanswered++
  w.wishUntil = w.tick + 600
  w.nextWish = w.tick + Math.round(3600 - 900 * w.profile.curiosity)
}

function invite(w, x, y, type, guided = false) {
  if (!TOYS.includes(type)) type = w.memory.favorite
  const accepted = !guided && w.wish?.type === type
  w.wish = null
  w.unanswered = 0
  w.nextWish = w.tick + 1800
  const familiar = type === w.memory.favorite
  const caution = w.profile.caution * (1 - w.trust * 0.32)
  const familiarPlay = type === w.memory.lastToy
  const novelty = familiarPlay ? 1 / (1 + w.memory.streak * 0.3) : 1
  w.interest = clamp(0.35 * w.profile.curiosity + 0.45 * novelty + (familiar ? 0.25 : 0))
  // Reconocer un favorito acelera la respuesta. La repetición continuada
  // añade una pequeña pausa para inspeccionar antes de volver a jugar.
  const pause = familiarPlay ? Math.min(24, w.memory.streak * 4) : 0
  const delay = Math.round(12 + caution * 90 + random(w) * 24 - (familiar ? 8 : 0)) + pause
  w.toy = {
    type,
    guided,
    touching: false,
    radius: type === 'ball' ? 35 : 29,
    x: clamp(x, 40, 960),
    y: clamp(y, 40, FLOOR - 40),
    vx: x > w.x ? -42 : 42,
    vy: 0,
    age: 0,
    hits: 0,
    returns: 0,
    lastReturnedHit: 0,
    caught: 0,
    trickAt: -Infinity,
    lastHit: -90,
  }
  const shy = w.profile.style === 'hide' && !familiar
  begin(w, 'look', shy ? 'shy' : 'curious', delay, x, y)
  if (accepted) {
    w.mood = 'happy'
    w.intent = 'bond'
    w.observation = '¡Era justo el juguete que pedía!'
  }
  w.arousal = clamp(w.arousal + 0.21)
  if (shy) w.valence = Math.min(w.valence, -0.12)
  w.reaction = 0.65
}

// feed y warm son ecos de una confirmación externa. Nunca ordenan un cuidado.
export function interact(w, action, x = w.x, y = w.y, type) {
  x = clamp(finite(x, w.x), 0, 1000)
  y = clamp(finite(y, w.y), 0, 600)
  switch (action) {
    case 'signal': {
      if (w.atlas === null || w.toy || w.grabbed || ['fall', 'eat', 'sleep'].includes(w.action)) return false
      const cautious = w.profile.caution * (1 - 0.5 * w.trust)
      const pause = Math.round(15 + 46 * cautious)
      const goal = clamp(x, w.radius, 1000 - w.radius)
      w.wish = null
      w.nextWish = w.tick + 1200
      w.returnAt = 0
      begin(w, 'look', 'curious', pause, x, y)
      w.signal = { x, y, goal, start: w.tick, phase: 'notice' }
      w.observation = cautious > 0.6 ? 'Examina la luz con cautela' : 'Ha visto tu señal'
      break
    }
    case 'return': {
      const t = w.toy
      if (!t || t.guided || !t.hits || w.grabbed || t.lastReturnedHit >= t.hits) return false
      t.lastReturnedHit = t.hits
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
      w.unanswered = 0
      w.landing = null
      w.impact = 0
      w.grabbed = true
      w.offsetX = w.x - x
      w.offsetY = w.y - y
      w.sampleX = w.x
      w.sampleY = w.y
      w.sampleTick = w.lastMove = w.tick
      w.vx = w.vy = 0
      begin(w, 'grab', 'surprised', Infinity, x, y)
      w.arousal = clamp(w.arousal + 0.35)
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
    case 'stroke':
    case 'pet': {
      if (w.grabbed) return false
      // Tres franjas relativas, también válidas para una nube o una planta.
      // El botón equivalente acierta la zona aunque no haya coordenadas.
      const height = (y - w.y) / w.radius
      const spot = height < -0.25 ? 'head' : height > 0.25 ? 'belly' : 'back'
      w.unanswered = 0
      w.favoriteTouch = w.atlas !== null && (!Number.isFinite(arguments[3]) || spot === w.memory.favoriteSpot)
      // Una sola caricia por gesto. Los movimientos posteriores guían la
      // postura sin volver a contar el contacto ni reiniciar la animación.
      const ongoing = action === 'stroke' && w.action === 'pet'
      if (ongoing) {
        const distance = Math.hypot(x - w.targetX, y - w.targetY)
        if (distance < 0.5) return true
        w.strokeLength = Math.min(4, w.strokeLength + distance / w.radius)
      } else w.strokeLength = 0
      w.lastStroke = w.tick
      if (action === 'pet' && w.tick - w.lastPet >= 75) {
        w.memory.pets = count(w.memory.pets + 1)
        w.affection = bond(w.memory)
        w.comfort = clamp(w.comfort + (w.favoriteTouch ? 0.19 : 0.13))
        w.lastPet = w.tick
        if (w.atlas !== null) {
          // Guardar solo una zona del escenario, nunca coordenadas del usuario.
          const corner = w.x < 365 ? 230 : w.x > 635 ? 770 : 500
          if (corner === w.memory.lastCorner) {
            w.memory.corner = corner
            w.nextVisit = w.tick + 900
          }
          w.memory.lastCorner = corner
          w.home = w.memory.corner ?? clamp(w.home * 0.72 + x * 0.28, 250, 750)
        }
        w.valence = clamp(w.valence + (w.favoriteTouch ? 0.5 : 0.37), -1, 1)
        w.arousal *= 0.7
      }
      w.returnAt = w.tick + Math.round(204 - 80 * w.affection)
      w.returnX = x
      if (ongoing) {
        w.until = w.tick + 64
        w.targetX = x
        w.targetY = y
        describe(w)
      } else begin(w, 'pet', 'happy', 64, x, y)
      if (w.favoriteTouch) w.observation = '¡Encontraste su zona favorita!'
      break
    }
    case 'feed':
    case 'warm':
      w.unanswered = 0
      w.memory.feeds = count(w.memory.feeds + 1)
      w.energy = clamp(w.energy + 0.28)
      w.comfort = 1
      w.valence = clamp(w.valence + 0.45, -1, 1)
      if (!w.grabbed) begin(w, action === 'feed' ? 'eat' : 'warm', 'happy', 106, x, y)
      break
    case 'firefly':
    case 'toy':
      if (w.grabbed || w.atlas === null) return false
      invite(w, x, y, type, action === 'firefly')
      return true
    default:
      return false
  }
  w.reaction = 1
  return true
}

function followSignal(w) {
  const signal = w.signal
  const distance = Math.abs(w.x - signal.goal)
  const rooted = w.profile.style === 'root'
  const tired = w.energy < 0.32
  if (signal.phase === 'notice' && !rooted && !tired && distance > 32) {
    const duration = Math.min(720, 120 + Math.ceil(120 * distance / w.profile.speed))
    begin(w, 'walk', 'curious', duration, signal.goal, signal.y)
    w.signal = { ...signal, phase: 'follow' }
    w.observation = 'Se acerca a la luz'
  } else if (signal.phase !== 'answer') {
    begin(w, 'look', 'happy', 95, signal.x, signal.y)
    w.signal = { ...signal, phase: 'answer', answered: w.tick }
    w.reaction = 1
    w.observation = rooted ? 'Inclina las hojas hacia tu señal'
      : tired ? 'Te mira desde su rincón mientras descansa'
      : distance > 40 ? 'Sigue tu señal con la mirada' : '¡Encontró la luz!'
  } else {
    begin(w, 'idle', 'calm', 75)
  }
}

function visitCorner(w) {
  const anchored = w.profile.style === 'root'
  const distance = Math.abs(w.x - w.home)
  w.nextVisit = w.tick + 3600
  w.wish = null
  if (anchored || distance < 32 || w.headingHome) {
    begin(w, 'look', 'happy', 144, w.home, 470)
    w.observation = distance < 40 ? 'Se acurruca en su rincón' : 'Mira hacia su rincón'
    w.reaction = 0.8
  } else {
    const duration = Math.ceil(120 + 120 * distance / w.profile.speed)
    begin(w, 'walk', 'calm', duration, w.home, 460)
    w.headingHome = true
    w.observation = 'Vuelve al lugar de las caricias'
  }
}

function decide(w) {
  if (w.signal) return followSignal(w)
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
  } else if (w.memory.corner && (w.headingHome || (w.tick >= w.nextVisit && !w.wish))) {
    visitCorner(w)
  } else if (w.tick - w.lastSpecial >= 600 && w.action !== 'special') {
    w.lastSpecial = w.tick
    const side = w.x > w.home ? -1 : 1
    w.initiativeSide = side
    const goal = style === 'scout' ? 500 + side * 390 : 500 + side * 250
    begin(w, 'special', style === 'hide' ? 'shy' : 'curious', 178, goal, 220)
  } else {
    const interest = 0.38 * w.curiosity + 0.32 * curiosity + 0.2 * w.interest + 0.1 * w.energy
    const moving = style !== 'nest' && style !== 'root' && w.action !== 'walk'
    const action = moving && random(w) < interest ? 'walk' : w.action === 'idle' ? 'look' : 'idle'
    const duration = Math.floor(104 + random(w) * 122)
    const target = 150 + random(w) * 700
    // Al relajarse explora cerca del lugar en que recibió caricias.
    const homeWeight = w.action === 'special' ? 0 : w.trust * (1 - w.arousal)
    const mood = action === 'idle' ? (w.valence > 0.54 ? 'happy' : 'calm') : 'curious'
    begin(
      w,
      action,
      mood,
      duration,
      target + (w.home - target) * homeWeight,
      180 + random(w) * 215,
    )
  }
}

function updateToy(w) {
  const t = w.toy
  t.age++
  if (!t.guided && t.age > 720) {
    w.toy = null
    if (w.action === 'play') w.until = w.tick
    return
  }
  // En modo guiado el adaptador es dueño de la trayectoria, incluso en
  // contacto. Solo la reacción, la atención y el contador son del motor.
  if (w.action === 'play' || (t.guided && w.action === 'look')) {
    w.targetX = t.x
    w.targetY = t.y
  }
  if (!t.guided) moveToy(w, t)
  const distance = Math.hypot(t.x - w.x, t.y - w.y)
  const reach = t.radius + w.radius + 16
  if (distance > reach + 12) t.touching = false
  if (w.action !== 'play' || t.age - t.lastHit < 75 || distance > reach || (t.guided && t.touching))
    return

  const { type } = t
  if (!t.hits) {
    const m = w.memory
    m.plays = count(m.plays + 1)
    if (t.guided) {
      m.fireflies = count(m.fireflies + 1)
    } else {
      m.preferences[type] = count(m.preferences[type] + 1)
      m.streak = m.lastToy === type ? count(m.streak + 1) : 1
      m.lastToy = type
      m.favorite = readMemory(m, w.profile).favorite
    }
    w.affection = bond(m)
    w.comfort = clamp(w.comfort + 0.08)
  }
  if (!t.guided && t.returns > t.caught) {
    t.caught = t.returns
    if (t.caught % 3 === 0) {
      t.trickAt = w.tick
      if (!w.memory.duos.includes(type)) w.memory.duos.push(type)
    }
  }
  t.hits++
  w.arousal = clamp(w.arousal + 0.24)
  w.valence = clamp(w.valence + (!t.guided && type === w.memory.favorite ? 0.26 : 0.16), -1, 1)
  t.touching = true
  t.lastHit = t.age
  if (!t.guided) {
    t.vx = t.x < w.x ? -205 : 205
    t.vy = type === 'ball' ? -385 : -170
  }
  w.reaction = 1
}

function moveToy(w, t) {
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
  if (w.action === 'play' && (w.profile.style === 'root' || t.age > 260))
    t.vx += clamp((w.x - t.x) * 0.025, -6, 6)
  t.vx = clamp(t.vx, -240, 240)
  t.x = clamp(t.x + t.vx / HZ, radius, 1000 - radius)
  t.y = clamp(t.y + t.vy / HZ, radius, FLOOR - radius)
  if (t.x === radius || t.x === 1000 - radius) t.vx *= -0.75

}

// Oscilador amortiguado compartido por agarre, vuelo y aterrizaje. El
// ángulo reacciona a la inercia, sin cambiar instantáneamente de signo.
function lean(w, target) {
  w.turnSpeed += (target - w.angle) * 0.055 - w.turnSpeed * 0.38
  w.angle = clamp(w.angle + w.turnSpeed, -0.36, 0.36)
}

// Velocidad vertical de contacto, respuesta al asentarse y observación.
// Los huevos usan siempre el mismo perfil independiente del contenido.
const arrivals = {
  nest: [570, 0.04, 'Se acomoda en el nido'],
  patrol: [420, 0.08, 'Frena con las alas y retoma la guardia'],
  hop: [680, 0.13, 'Sacude las esporas al aterrizar'],
  scout: [820, 0.05, 'Afirma las patas sobre el sendero'],
  float: [380, 0.04, 'Recupera altura en silencio'],
  hide: [620, 0.09, 'Se agazapa entre las piedras'],
  glide: [400, 0.12, 'Se posa con las alas abiertas'],
  dash: [720, 0.07, 'Clava las patas y frena'],
  root: [610, 0.16, 'Se arraiga y balancea las hojas'],
  swim: [410, 0.11, 'Se sumerge entre burbujas'],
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
  const speedScale = w.gait * (0.83 + 0.22 * w.energy + 0.08 * w.arousal)
  let pace = mobile ? speed * speedScale : 0
  let tilt = 0
  const phase = w.tick / 30 + w.phase
  const side = w.initiativeSide
  const late = special && age >= 89
  if (special && age === 89) w.observation = w.profile.followUp
  if (special && age < 10) pace *= age / 10
  switch (style) {
    case 'nest':
    case 'root':
      // Tras levantarlo, el nido o la maceta vuelven a asentarse donde se dejaron.
      if (style === 'nest') {
        const pulse = special && !late ? 0.075 : 0
        tilt = Math.sin(phase * 3) * (0.025 + pulse + w.reaction * 0.14)
      } else {
        if (special) w.targetX = late ? 500 - side * 325 : 500 + side * 325
        tilt = w.lookX * 0.16 + w.breath * 0.022
      }
      break
    case 'patrol':
      if (late) goal = 500
      if (special) lift = Math.max(0, 36 * Math.sin(Math.PI * age / 178))
      break
    case 'hop':
      if (late) goal = 500 - side * 100
      if (mobile && w.y === floor && age % 42 === 8) w.vy = -265 - 55 * w.energy
      break
    case 'scout':
      if (late) {
        pace = 0
        w.targetX = 500 + side * 100 * Math.sin(phase * 2)
        w.intent = 'inspect'
      }
      break
    case 'float':
      lift = awake ? 94 + 32 * Math.sin(phase) : 24
      if (special) {
        const orbit = age * Math.PI / 89
        goal = w.home + side * Math.cos(orbit) * 110
        lift += 40 * Math.sin(orbit)
      }
      break
    case 'hide':
      if (w.mood === 'shy' || late) {
        if (late) {
          goal = w.x
          pace = 0
          w.targetX = 500
          w.intent = 'inspect'
          w.mood = 'curious'
          w.facing = w.x > 500 ? -1 : 1
        } else {
          goal = w.targetX > w.x ? 145 : 855
          pace = speed * 1.4
        }
      }
      break
    case 'glide':
      if (mobile) {
        lift = 104 * Math.sin(Math.PI * w.phaseProgress)
        if (special && late) pace *= 1 - w.phaseProgress
      }
      break
    case 'dash':
      if (special ? late : age % 84 >= 44) pace = 0
      if (late) w.intent = 'recover'
      break
    case 'swim': {
      lift = awake ? 54 + 28 * Math.sin(phase * 1.65) : 16
      const thrust = Math.max(0, Math.sin(Math.PI * 2 * age / 50))
      pace *= late ? 0.28 : 0.45 + 0.75 * thrust
      tilt = 0.09 * Math.sin(phase * 1.65)
      break
    }
  }
  // El juguete puede llegar a la pared, el centro de la criatura solo hasta
  // su radio. Frenar hacia el punto alcanzable evita chocar a plena velocidad.
  const delta = clamp(goal, w.radius + 8, 992 - w.radius) - w.x
  if (special) w.gazeX = pace ? goal : w.targetX
  const acceleration = style === 'swim' ? 6 : style === 'dash' ? 32 : 15
  // Frenar con margen según la distancia. Una vuelta física requiere
  // velocidad en la dirección nueva y una permanencia mínima de 250 ms.
  const braking = Math.sqrt(2 * acceleration * HZ * Math.abs(delta))
  const limit = Math.min(pace, braking)
  const desired = clamp(delta * 3, -limit, limit)
  w.vx += clamp((desired - w.vx) * 0.24, -acceleration, acceleration)
  if (Math.abs(w.vx) < 0.01) w.vx = 0
  if (pace && w.tick - w.lastTurn >= 15 && Math.abs(delta) > 35 && Math.sign(delta) * w.vx > 8 &&
      w.facing !== Math.sign(delta)) {
    w.facing = Math.sign(delta)
    w.lastTurn = w.tick
  }
  w.x = clamp(w.x + w.vx / HZ, w.radius, 1000 - w.radius)
  if (w.x === w.radius || w.x === 1000 - w.radius) w.vx = 0

  if (lift > 0 && w.action !== 'fall') {
    w.vy += ((floor - lift - w.y) * 48 - w.vy * 12) / HZ
  } else if (w.y < floor || w.vy < 0) {
    w.vy += 1410 / HZ
    if (w.action === 'fall') {
      const gap = floor - w.y
      // Frenado progresivo en el último tramo del descenso.
      const contact = arrivals[style][0]
      w.vy = Math.min(w.vy, Math.sqrt(contact * contact + 2 * 4800 * gap))
    }
  }
  w.y = clamp(w.y + w.vy / HZ, w.radius, floor)
  if (w.y === w.radius && w.vy < 0) w.vy = 0
  if (w.y >= floor && w.vy > 0) {
    w.impact = clamp(w.vy / 700)
    w.vy = 0
  }
  if (w.action === 'fall' && w.y === floor && w.vy === 0) {
    const [, sway, text] = arrivals[style]
    begin(w, 'idle', 'calm', 58)
    if (w.impact > 0.12) {
      w.landing = { tick: w.tick, x: w.x, strength: w.impact, sway: sway * w.facing }
      w.observation = text
    }
    if (style === 'root' || style === 'nest') w.vx = 0
  }
  if (w.landing) {
    const elapsed = w.tick - w.landing.tick
    if (elapsed >= 54 || w.action !== 'idle') w.landing = null
    else tilt += w.landing.sway * w.landing.strength * Math.sin(elapsed * 0.28) * Math.exp(-elapsed / 17)
  }
  lean(w, tilt + 0.00035 * w.vx)
}

// Tres escalas de tiempo. Los reflejos responden en el propio gesto, la
// activación en segundos y la confianza se adapta con más lentitud.
function express(w, sleeping, active) {
  const age = w.tick - w.since
  const alert = w.grabbed || w.action === 'fall' || w.intent === 'retreat'
  const excitement = sleeping ? 0.08 : alert ? 0.84 : active ? 0.64 : 0.24
  const safety = w.affection * 0.72 + w.comfort * 0.28
  const ease = 0.45 * w.comfort + 0.3 * w.trust + 0.25 * w.energy
  w.trust += (safety - w.trust) * 0.002
  w.arousal += (excitement + w.profile.curiosity * 0.08 - w.arousal) * 0.022
  w.valence += (ease - 0.22 - (alert ? w.profile.caution * 0.48 : 0) - w.valence) * 0.009
  w.interest += ((sleeping ? 0 : w.curiosity * 0.62 + w.arousal * 0.38) - w.interest) * 0.006

  // Cada impulso prepara el siguiente contacto, incluso con dibujo estático.
  const hop = w.profile.style === 'hop' && active
  const preparation = hop ? age % 42 : active ? age : 60
  w.anticipation = preparation < 8 ? Math.sin(Math.PI * preparation / 8) : 0
  const elongation = w.grabbed ? 0.32 : clamp(-w.vy / 620, -0.42, 0.68)
  w.stretch += (elongation - 0.43 * w.anticipation - 0.48 * w.impact - w.stretch) * 0.27
  w.stretch = clamp(w.stretch, -1, 1)
  w.breathPhase = (w.breathPhase + (0.018 + w.arousal * 0.021) * w.gait) % (2 * Math.PI)
  w.breath = Math.sin(w.breathPhase)

  if (w.greeting) w.gazeX = 500 + 110 * Math.sin(w.tick * Math.PI / 50)
  if (w.grabbed) w.gazeX = w.x + w.vx * 0.3
  w.gazeX = clamp(w.gazeX, 0, 1000)
  w.gazeY = clamp(w.grabbed ? w.y - 95 : w.targetY, 0, 600)
  w.lookX += (clamp((w.gazeX - w.x) / 190, -1, 1) - w.lookX) * 0.1
  w.lookY += (clamp((w.gazeY - w.y) / 180, -1, 1) - w.lookY) * 0.1
}

export function step(w) {
  w.tick++
  w.reaction = w.reaction < 0.0001 ? 0 : w.reaction * 0.963
  w.impact = w.impact < 0.0001 ? 0 : w.impact * 0.83
  if (w.toy) updateToy(w)
  if (w.grabbed) {
    lean(w, clamp(-w.vx * 0.0008, -0.18, 0.18))
    w.vx *= 0.83
    w.vy *= 0.83
  } else {
    if (w.headingHome && Math.abs(w.x - w.home) < 25) visitCorner(w)
    if (w.signal?.phase === 'follow' && Math.abs(w.x - w.signal.goal) < 25) followSignal(w)
    if (w.tick >= w.until) decide(w)
    w.phaseProgress = clamp((w.tick - w.since) / (w.until - w.since))
    w.gazeX = w.targetX
    moveBody(w)
  }

  const sleeping = w.action === 'sleep'
  const active = w.action === 'play' || w.action === 'walk' || w.action === 'special'
  const rate = sleeping ? 0.045 : w.action === 'play' ? -0.021 : active ? -0.012 : -0.002
  w.energy = clamp(w.energy + rate / HZ)
  w.comfort = clamp(w.comfort + ((sleeping ? 0.82 : 0.6) - w.comfort) * 0.0004)
  w.curiosity = clamp(w.curiosity + (active ? -0.033 : 0.021) / HZ)
  considerPlay(w)
  if (w.action === 'pet' || w.handLean || w.handSpeed) {
    const fade = w.action === 'pet' ? clamp((w.until - w.tick) / 36) : 0
    const offset = clamp((w.targetX - w.x) / w.radius, -1, 1)
    const reach = w.atlas === null ? 0.035 : w.favoriteTouch ? 0.14 : 0.1
    w.handSpeed = 0.73 * w.handSpeed + 0.055 * (fade * reach * offset - w.handLean)
    w.handLean += w.handSpeed
    if (!fade && Math.abs(w.handLean) + Math.abs(w.handSpeed) < 0.0001) w.handLean = w.handSpeed = 0
  }
  express(w, sleeping, active)
  if (w.tick > w.nextBlink + 6) w.nextBlink = w.tick + 115 + Math.floor(random(w, 'blinkRng') * 190)
  w.blink = sleeping ? 1 : clamp(1 - Math.abs(w.tick - w.nextBlink) / 6)
  return w
}
