// Una pestaña con un huevo antiguo no puede reemplazar los recuerdos de la cría.
function count(value) {
  return Number.isSafeInteger(value) ? Math.min(999999, Math.max(0, value)) : 0
}

export function completedWalks(saved, species) {
  return saved?.version === 1 && saved.species === species && species !== 'huevo'
    ? count(saved.gardens)
    : 0
}

export function remember(saved, next) {
  if (saved?.version > next.version) return null
  if (saved?.version !== next.version) return next
  if (saved.species !== next.species) {
    if (next.species === 'huevo') return null
    if (saved.species !== 'huevo') return next
  }
  const result = { ...next, preferences: { ...next.preferences } }
  const same = saved.species === next.species && next.species !== 'huevo'
  const keys = same ? ['feeds', 'pets', 'plays', 'gardens', 'fireflies'] : ['feeds', 'pets']
  for (const key of keys) result[key] = Math.max(count(next[key]), count(saved[key]))
  if (same) {
    if (count(saved.pets) >= count(next.pets)) {
      for (const key of ['corner', 'lastCorner']) {
        if ([230, 500, 770].includes(saved[key])) result[key] = saved[key]
      }
    }
    for (const key of Object.keys(result.preferences))
      result.preferences[key] = Math.max(count(next.preferences[key]), count(saved.preferences?.[key]))
    result.duos = Object.keys(result.preferences).filter(
      (id) => result.preferences[id] && [saved, next].some((m) => Array.isArray(m.duos) && m.duos.includes(id)),
    )
  }
  return result
}

// Aplicar solamente los cambios de esta visita sobre la última escritura.
// Los cuidados son ecos del servidor y se siguen combinando por máximo.
export function mergeVisit(saved, base, next) {
  const result = remember(saved, next)
  if (!result || saved?.version !== next.version || saved.species !== next.species) return result
  function total(previous, local, current) {
    const delta = Math.max(0, count(local) - count(previous))
    return Math.min(999999, Math.max(count(local), count(current) + delta))
  }
  result.pets = total(base.pets, next.pets, saved.pets)
  if (next.species === 'huevo') return result
  for (const key of ['plays', 'gardens', 'fireflies'])
    result[key] = total(base[key], next[key], saved[key])
  const keys = Object.keys(next.preferences)
  for (const key of keys)
    result.preferences[key] = total(base.preferences[key], next.preferences[key], saved.preferences?.[key])

  // Una pestaña abierta antes de otra caricia no conoce la zona anterior.
  const corner = [230, 500, 770].includes(saved.corner) ? saved.corner : null
  const last = [230, 500, 770].includes(saved.lastCorner) ? saved.lastCorner : null
  const touched = next.pets > base.pets
  result.lastCorner = touched ? next.lastCorner : last ?? next.lastCorner
  result.corner = touched && next.lastCorner === last ? last : corner ?? next.corner
  const played = keys.find((key) => next.preferences[key] > base.preferences[key])
  if (played) {
    result.lastToy = played
    result.streak = Math.min(999999, 1 + (saved.lastToy === played ? count(saved.streak) : 0))
  } else if (keys.includes(saved.lastToy)) {
    result.lastToy = saved.lastToy
    result.streak = count(saved.streak)
  }
  if (['head', 'back', 'belly'].includes(saved.favoriteSpot)) result.favoriteSpot = saved.favoriteSpot
  if (Number.isFinite(saved.paceBias)) result.paceBias = saved.paceBias
  return result
}
