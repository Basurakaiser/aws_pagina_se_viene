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
