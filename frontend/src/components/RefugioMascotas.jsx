import { useCallback, useEffect, useRef, useState } from 'react'
import { mascotasApi } from '../api/client'
import Habitat, { Portrait } from '../refugio/Habitat'
import Icon from '../refugio/Icon'
import './RefugioMascotas.css'

const phases = { huevo: 'Huevo', cria: 'Cría', juvenil: 'Juvenil', adulto: 'Adulto' }
const targets = { huevo: 3, cria: 14, juvenil: 30, adulto: 30 }
const labels = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá']
const name = (id) => id[0].toUpperCase() + id.slice(1)
const day = (date) => labels[new Date(date + 'T12:00:00').getDay()]

function Registry() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [revision, refresh] = useState(0)
  useEffect(() => {
    let active = true
    mascotasApi
      .registro()
      .then((r) => {
        if (active) setData(r)
      })
      .catch((e) => {
        if (active) {
          setData(null)
          setError(e.message)
        }
      })
    return () => {
      active = false
    }
  }, [revision])
  return (
    <section className="rf-panel rf-register">
      <header>
        <h2>Registro del gremio</h2>
        <button
          onClick={() => {
            setError('')
            refresh((n) => n + 1)
          }}
        >
          Actualizar
        </button>
      </header>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p role="status">Consultando adopciones…</p>
      ) : (
        <>
          <p>
            {data.mascotas.length} adopciones · {data.especies_disponibles} disponibles ·{' '}
            {data.mascotas.reduce((n, m) => n + m.premios, 0)} puntos
          </p>
          {Array.from(new Set([...data.integrantes, ...data.mascotas.map((m) => m.propietario)])).map(
            (id) => {
              const m = data.mascotas.find((p) => p.propietario === id)
              return (
                <article key={id}>
                  {m ? <Portrait pet={m} /> : <span className="rf-portrait">?</span>}
                  <div>
                    <b>
                      {name(id)} · {m?.nombre || m?.especie || (m ? 'Huevo misterioso' : 'Sin compañero')}
                    </b>
                    {m && (
                      <p>
                        {phases[m.etapa]} · {m.dias_cuidado} días ·{' '}
                        {m.cuidada_hoy ? 'Cuidado hoy' : 'Pendiente'} · {m.premios} pts
                      </p>
                    )}
                  </div>
                </article>
              )
            },
          )}
        </>
      )}
    </section>
  )
}

function operationId() {
  // getRandomValues también está disponible en una LAN de desarrollo sin HTTPS.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  return Array.from(
    bytes,
    (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0'),
  ).join('')
}

function Exchange({ data, user, blocked, mutate, refresh }) {
  const [pending, confirm] = useState(null)
  const offers = data.intercambios || []
  const partners = (data.socios || []).filter(
    (p) => !offers.some((o) => [o.origen, o.destino].includes(p.usuario)),
  )
  return (
    <details className="rf-panel rf-exchange">
      <summary>
        <Icon name="swap" />
        Intercambiar huevo {offers.length > 0 && '(' + offers.length + ')'}
      </summary>
      <p>
        Ambos debéis aceptar antes de la eclosión. Solo se intercambia la criatura por descubrir. Cada
        cual conserva su nombre, sus días de cuidado y sus puntos.
      </p>
      <button disabled={blocked} onClick={refresh}>
        Actualizar ofertas
      </button>
      {!partners.length && !offers.length && <p>No hay otros huevos disponibles.</p>}
      {offers.map((o) =>
        o.origen === user ? (
          <div key={o.id}>
            Enviada a {name(o.destino)}
            <button disabled={blocked} onClick={() => mutate('cancelar', { id: o.id })}>
              Cancelar
            </button>
          </div>
        ) : (
          <div key={o.id}>
            {name(o.origen)} propone un intercambio
            <button
              disabled={blocked}
              onClick={() => confirm({ accion: 'aceptar', id: o.id, partner: o.origen })}
            >
              Aceptar
            </button>
            <button disabled={blocked} onClick={() => mutate('rechazar', { id: o.id })}>
              Rechazar
            </button>
          </div>
        ),
      )}
      {partners.map((p) => (
        <div key={p.usuario}>
          {name(p.usuario)}
          <button
            disabled={blocked}
            onClick={() =>
              confirm({
                accion: 'solicitar',
                destino: p.usuario,
                partner: p.usuario,
                version: p.version,
                operacion: operationId(),
              })
            }
          >
            Proponer
          </button>
        </div>
      ))}
      {pending &&
        (pending.id
          ? offers.some((o) => o.id === pending.id)
          : partners.some((p) => p.usuario === pending.destino && p.version === pending.version)) && (
          <section role="group" aria-label="Confirmación">
            <p>
              ¿{pending.accion === 'aceptar' ? 'Completar el intercambio' : 'Enviar propuesta'} con{' '}
              {name(pending.partner)}? Al intercambiar caducan las otras ofertas.
            </p>
            <button
              className="rf-primary"
              disabled={blocked}
              onClick={() => {
                const body = { ...pending }
                delete body.partner
                confirm(null)
                mutate(pending.accion, body)
              }}
            >
              Confirmar
            </button>
            <button onClick={() => confirm(null)}>Volver</button>
          </section>
        )}
      <History data={data} />
    </details>
  )
}

function History({ data }) {
  return data.historial_intercambios?.length ? (
    <details>
      <summary>Últimos intercambios</summary>
      {data.historial_intercambios.map((o) => (
        <p key={o.id}>
          {name(o.origen)} → {name(o.destino)} · {o.estado}
        </p>
      ))}
    </details>
  ) : null
}

function Progress({ m }) {
  const max = targets[m.etapa]
  return (
    <>
      <section className="rf-panel">
        <h3>
          <Icon name="leaf" />
          Crecimiento
        </h3>
        <div className="rf-between">
          <b>{phases[m.etapa]}</b>
          <span>{m.etapa === 'adulto' ? 'Completado' : m.dias_cuidado + ' / ' + max + ' días'}</span>
        </div>
        <progress aria-label="Crecimiento" max={max} value={Math.min(max, m.dias_cuidado)} />
        <ol>
          {Object.entries(phases).map(([id, phase], i) => (
            <li key={id} className={m.dias_cuidado >= [0, 3, 14, 30][i] ? 'reached' : ''}>
              {phase}
              <small>{[0, 3, 14, 30][i]} d</small>
            </li>
          ))}
        </ol>
        <p>
          {m.etapa === 'huevo'
            ? 'Al tercer día de cuidado descubrirás quién vive dentro.'
            : m.descripcion}
        </p>
        {m.alimento && (
          <p>
            <b>Alimento</b> · {m.alimento}
          </p>
        )}
      </section>
      <section className="rf-panel">
        <h3>
          <Icon name="sun" />
          Cuidados semanales
        </h3>
        <div className="rf-days">
          {m.semana.map((d) => (
            <span key={d.fecha}>
              {day(d.fecha)}
              <b
                className={d.cuidada ? 'done' : ''}
                aria-label={d.fecha + (d.cuidada ? ' cuidado' : ' pendiente')}
              >
                {d.cuidada ? <Icon name="check" size={16} /> : '·'}
              </b>
            </span>
          ))}
        </div>
        <b>
          {m.premio_hoy ? '¡Hoy ganaste un punto!' : m.avance_semana + '/7 días para el próximo punto'}
        </b>
        <p>
          Cuida siete días seguidos para ganar un punto. El día cambia a medianoche en Chile. Si faltas,
          conservas tu crecimiento.
        </p>
        <div className="rf-total">
          <Icon name="star" />
          Puntos de compañero <strong>{m.premios}</strong>
        </div>
        <small>Suman al histórico sin afectar al premio mensual.</small>
      </section>
    </>
  )
}

function Rename({ m, mutate, blocked }) {
  const [value, edit] = useState(m.nombre)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        mutate('nombre', value.trim())
      }}
    >
      <input
        aria-label="Nombre del compañero"
        maxLength={32}
        required
        value={value}
        onChange={(e) => edit(e.target.value)}
      />
      <button disabled={blocked || !value.trim() || value.trim() === m.nombre}>Guardar</button>
    </form>
  )
}

const messages = {
  adoptar: '¡Tu huevo ya está en el nido!',
  nombre: 'Nombre guardado.',
  solicitar: 'Propuesta enviada.',
  aceptar: 'Intercambio completado.',
  rechazar: 'Propuesta rechazada.',
  cancelar: 'Propuesta cancelada.',
}
function careMessage(r, previous) {
  if (!r.cuidado_nuevo) return 'Ya cuidaste a tu compañero hoy.'
  const now = r.mascota
  const result =
    previous === now.etapa
      ? '¡Cuidado registrado!'
      : previous === 'huevo'
        ? '¡El huevo se abrió! Conociste a ' + now.especie + '.'
        : '¡Tu compañero creció! Etapa ' + phases[now.etapa] + '.'
  return result + (r.premio_nuevo ? ' Ganaste 1 punto de compañero.' : '')
}

function Companion({ user }) {
  const [data, setData] = useState(null)
  const [error, warn] = useState('')
  const [message, say] = useState('')
  const [event, celebrate] = useState(null)
  const [busy, setBusy] = useState(false)
  const [editing, toggle] = useState(false)
  const serial = useRef({ id: 0 }),
    lock = useRef(false),
    lastDay = useRef(null)
  const m = data?.mascota
  const refresh = useCallback(async () => {
    if (lock.current) return
    const id = ++serial.current.id
    try {
      const r = await mascotasApi.obtener()
      if (id === serial.current.id) {
        if (lastDay.current !== r.mascota?.fecha_hoy) say('')
        lastDay.current = r.mascota?.fecha_hoy
        setData(r)
        warn('')
        celebrate(null)
      }
    } catch (e) {
      if (id === serial.current.id) {
        warn(e.message)
        setData(null)
      }
    }
  }, [])
  useEffect(() => {
    const reload = () => {
      if (!document.hidden) refresh()
    }
    const interval = setInterval(reload, 60000)
    document.addEventListener('visibilitychange', reload)
    window.addEventListener('focus', reload)
    const order = serial.current
    const first = setTimeout(refresh, 0)
    return () => {
      order.id++
      clearTimeout(first)
      clearInterval(interval)
      document.removeEventListener('visibilitychange', reload)
      window.removeEventListener('focus', reload)
    }
  }, [refresh])
  async function mutate(action, payload) {
    if (lock.current) return
    lock.current = true
    const id = ++serial.current.id
    setBusy(true)
    warn('')
    say('')
    celebrate(null)
    try {
      const r = await (action === 'adoptar'
        ? mascotasApi.adoptar()
        : action === 'cuidar'
          ? mascotasApi.cuidar()
          : action === 'nombre'
            ? mascotasApi.nombrar(payload)
            : mascotasApi.intercambio({ ...payload, accion: action }))
      if (id !== serial.current.id) return
      setData({ ...data, ...r })
      if (action === 'nombre') toggle(false)
      if (action === 'cuidar' && r.cuidado_nuevo) {
        let used = false
        celebrate({
          evolved: r.mascota.etapa !== m.etapa,
          consume() {
            if (used) return false
            used = true
            return true
          },
        })
      }
      say(action === 'cuidar' ? careMessage(r, m.etapa) : messages[action])
    } catch (e) {
      if (id !== serial.current.id) return
      warn(e.message + ' Verificando estado…')
      try {
        const latest = await mascotasApi.obtener()
        if (id === serial.current.id) {
          setData(latest)
          warn(e.message + ' Estado actualizado. Comprueba el resultado antes de repetir.')
        }
      } catch {
        if (id === serial.current.id) {
          setData(null)
          warn('No pudimos confirmar la operación. Actualiza para verificar el resultado.')
        }
      }
    } finally {
      lock.current = false
      if (id === serial.current.id) setBusy(false)
    }
  }
  return (
    <>
      {error && (
        <div className="rf-error" role="alert">
          {error}{' '}
          <button disabled={busy} onClick={refresh}>
            Actualizar
          </button>
        </div>
      )}
      {!data && !error && <p role="status">Abriendo el refugio…</p>}
      {data && !m && (
        <section className="rf-panel rf-adopt">
          <div className="rf-stage">
            <Portrait pet={{ etapa: 'huevo' }} />
          </div>
          <h2>Un compañero para toda la vida</h2>
          <p>
            El gremio te asignará un solo huevo al azar, sin repetir especie. La adopción es permanente.
            Puedes intercambiarlo por acuerdo mutuo antes de la eclosión.
          </p>
          <button
            disabled={busy || !data.adopciones_disponibles}
            className="rf-primary"
            onClick={() => mutate('adoptar')}
          >
            {busy ? 'Asignando…' : 'Recibir mi huevo'}
          </button>
          <p>
            {data.adopciones_disponibles} disponibles · Todas las especies tienen las mismas recompensas.
          </p>
        </section>
      )}
      {m && (
        <div className="rf-layout">
          <article>
            <div className="rf-title">
              <h2>{m.nombre || m.especie || 'Huevo misterioso'}</h2>
              <button
                aria-label="Cambiar nombre"
                aria-expanded={editing}
                onClick={() => toggle(!editing)}
              >
                <Icon name="pen" size={17} />
              </button>
              <span>
                {m.nombre && m.especie ? m.especie + ' · ' : ''}
                {phases[m.etapa]} · {m.dias_cuidado} días
              </span>
            </div>
            {editing && <Rename key={m.nombre} m={m} mutate={mutate} blocked={busy} />}
            <div className="rf-news" role="status">
              {busy
                ? 'Guardando…'
                : message ||
                  (m.cuidada_hoy
                    ? '✓ Ya recibió su cuidado de hoy'
                    : m.etapa === 'huevo'
                      ? 'Tu huevo necesita calor'
                      : 'Tu compañero tiene apetito')}
            </div>
            <Habitat
              key={m.memoria_id + m.etapa}
              pet={m}
              blocked={busy}
              event={event}
              onCare={() => mutate('cuidar')}
            />
          </article>
          <aside>
            <Progress m={m} />
            {m.etapa === 'huevo' ? (
              <Exchange data={data} user={user} blocked={busy} mutate={mutate} refresh={refresh} />
            ) : (
              <History data={data} />
            )}
          </aside>
        </div>
      )}
    </>
  )
}

export default function RefugioMascotas({ usuarioActivo, volver, inicioRegistro = false }) {
  const [register, change] = useState(inicioRegistro && usuarioActivo === 'kaiser')
  return (
    <main className="rf">
      <div className="rf-wrap">
        <header className="rf-header">
          <button onClick={volver}>
            <Icon name="left" size={17} />
            Volver
          </button>
          <div>
            <small>Gremio · Continente Oscuro</small>
            <h1>Refugio de criaturas</h1>
          </div>
          <b>{name(usuarioActivo)}</b>
        </header>
        {usuarioActivo === 'kaiser' && (
          <nav aria-label="Refugio">
            <button aria-pressed={!register} onClick={() => change(false)}>
              Mi compañero
            </button>
            <button aria-pressed={register} onClick={() => change(true)}>
              Registro del gremio
            </button>
          </nav>
        )}
        {register ? <Registry /> : <Companion key={usuarioActivo} user={usuarioActivo} />}
      </div>
    </main>
  )
}
