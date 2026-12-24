import { mergeVisit } from './memory.js'

// localStorage mantiene la lectura inmediata y la compatibilidad con 0.1.
// La transacción serializa la lectura y la modificación entre procesos.
function openNotebook() {
  return new Promise((resolve) => {
    const request = indexedDB.open('refugio.recuerdos', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('visitas')
    request.onerror = () => resolve(null)
    request.onsuccess = () => resolve(request.result)
  })
}

function combine(key, base, next, committed) {
  const mirror = JSON.parse(localStorage.getItem(key))
  // Respetar el borrado del cuaderno y las ediciones de clientes anteriores.
  const saved = mirror?.revision && committed?.revision > mirror.revision ? committed : mirror
  const record = mergeVisit(saved, base, next)
  if (!record) return null
  const revision = Number.isSafeInteger(saved?.revision) ? saved.revision : 0
  record.revision = revision + 1
  localStorage.setItem(key, JSON.stringify(record))
  return record
}

async function commit(key, base, next) {
  const db = await openNotebook().catch(() => null)
  if (!db) return combine(key, base, next)
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('visitas', 'readwrite')
      const visits = tx.objectStore('visitas')
      const read = visits.get(key)
      tx.onabort = () => reject(tx.error)
      tx.oncomplete = () => resolve()
      read.onsuccess = () => {
        try {
          const record = combine(key, base, next, read.result)
          if (record) visits.put(record, key)
        } catch {
          tx.abort()
        }
      }
    })
  } finally {
    db.close()
  }
}

export function saveVisit(key, base, next) {
  const write = () => commit(key, base, next)
  return navigator.locks?.request ? navigator.locks.request(key, write) : write()
}
