import { useMemo, useState } from "react";
import "./CadenasQuests.css";

const ESTADO = {
    disponible: "Disponible", en_progreso: "En progreso", entregada: "Por revisar",
    rechazada: "Por corregir", completada: "Aprobada", bloqueada: "Bloqueada",
};
const estado = q => q.bloqueada ? "bloqueada" : q.estado;
const titulo = q => q.descripcion.split("\n")[0] || `Quest #${q.id}`;
const coincide = (q, texto) => [q.id, q.descripcion, q.categoria, q.asignado_a].join(" ").toLocaleLowerCase().includes(texto.trim().toLocaleLowerCase());

function grafoDe(quests) {
    const siguientes = new Map();
    for (const q of quests) {
        for (const p of q.prerrequisitos || []) {
            if (!siguientes.has(p.id)) siguientes.set(p.id, []);
            siguientes.get(p.id).push(q.id);
        }
    }
    return siguientes;
}

function descendientes(grafo, id) {
    if (!id) return new Set();
    const vistos = new Set();
    const pendientes = [...(grafo.get(id) || [])];
    while (pendientes.length) {
        const siguiente = pendientes.pop();
        if (vistos.has(siguiente)) continue;
        vistos.add(siguiente);
        pendientes.push(...(grafo.get(siguiente) || []));
    }
    return vistos;
}

function nombre(datos, id) {
    return id === "todos" ? "Sin responsable" : datos.miembros.find(m => m.id === id)?.nombre || id;
}

function Nodo({ quest, datos, onClick, destacado = false }) {
    return <button type="button" onClick={onClick} className={`cadena-nodo ${destacado ? "cadena-nodo-central" : ""} cadena-${estado(quest)}`}>
        <span className="cadena-nodo-categoria">#{quest.id} · {quest.categoria}</span>
        <strong>{titulo(quest)}</strong>
        <span className="cadena-nodo-meta">{ESTADO[estado(quest)]} · {nombre(datos, quest.asignado_a)}</span>
        {quest.estado === "disponible" && !quest.visible_tablon && <small>Fuera de la etapa activa</small>}
    </button>;
}

export function SelectorDependencias({ datos, objetivoId, value, onChange, disabled = false }) {
    const [buscar, setBuscar] = useState("");
    const [limite, setLimite] = useState(20);
    const grafo = useMemo(() => grafoDe(datos.misiones), [datos.misiones]);
    const imposibles = useMemo(() => descendientes(grafo, objetivoId), [grafo, objetivoId]);
    const seleccionadas = datos.misiones.filter(q => value.includes(q.id));
    const opciones = datos.misiones.filter(q => q.id !== objetivoId && !value.includes(q.id) && !imposibles.has(q.id) && coincide(q, buscar));
    return <div className="cadena-selector">
        <p className="kaiser-nota">Se deben aprobar todas las quests seleccionadas antes de aceptar esta misión.</p>
        {seleccionadas.length > 0 && <ul className="cadena-seleccionadas">{seleccionadas.map(q =>
            <li key={q.id}><span>#{q.id} · {titulo(q)}<small>{ESTADO[estado(q)]} · {nombre(datos, q.asignado_a)}</small></span>
                <button type="button" className="kaiser-cerrar cadena-quitar" aria-label={`Quitar requisito ${q.id}`} disabled={disabled} onClick={() => onChange(value.filter(id => id !== q.id))}>×</button></li>
        )}</ul>}
        <label>Buscar quest para añadir<input value={buscar} disabled={disabled} onChange={e => { setBuscar(e.target.value); setLimite(20); }} placeholder="Nombre, número o categoría" /></label>
        <div className="cadena-opciones" aria-label="Requisitos disponibles">
            {opciones.slice(0, limite).map(q => <button type="button" className="cadena-opcion" key={q.id}
                disabled={disabled || value.length >= 50} onClick={() => onChange([...value, q.id])}>
                <span><strong>#{q.id} · {titulo(q)}</strong><small>{ESTADO[estado(q)]} · {nombre(datos, q.asignado_a)}{!q.visible_tablon && q.estado === "disponible" ? " · Fuera del tablón activo" : ""}</small></span><span aria-hidden="true">＋</span>
            </button>)}
            {!opciones.length && <p className="kaiser-nota">No hay más requisitos coincidentes.</p>}
            {opciones.length > limite && <button type="button" className="kaiser-texto-boton" onClick={() => setLimite(n => n + 20)}>Mostrar más ({opciones.length - limite})</button>}
        </div>
        {objetivoId && imposibles.size > 0 && <p className="kaiser-nota">Se omiten {imposibles.size} quests dependientes para evitar ciclos.</p>}
    </div>;
}

export default function CadenasQuests({ datos, seleccion, seleccionar, editar }) {
    const [buscar, setBuscar] = useState("");
    const [soloBloqueadas, setSoloBloqueadas] = useState(false);
    const [limite, setLimite] = useState(20);
    const misiones = datos.misiones;
    const porId = useMemo(() => new Map(misiones.map(q => [q.id, q])), [misiones]);
    const grafo = useMemo(() => grafoDe(misiones), [misiones]);
    const actual = porId.get(seleccion) || misiones.find(q => q.bloqueada) || misiones.find(q => (q.prerrequisitos || []).length > 0) || misiones[0];
    const anteriores = (actual?.prerrequisitos || []).map(p => porId.get(p.id)).filter(Boolean);
    const posteriores = (grafo.get(actual?.id) || []).map(id => porId.get(id)).filter(Boolean);
    const afectados = descendientes(grafo, actual?.id);
    const lista = misiones.filter(q => (!soloBloqueadas || q.bloqueada) && coincide(q, buscar));
    const libresAlAprobar = posteriores.filter(q => q.bloqueada && q.bloqueantes?.length === 1 && q.bloqueantes[0].id === actual?.id);
    if (!actual) return <section className="kaiser-seccion"><h2>Cadenas de quests</h2><p className="kaiser-nota">Crea una quest para comenzar a vincular misiones.</p></section>;
    return <section className="cadena-panel">
        <div className="kaiser-seccion-titulo"><h2>Cadenas de producción</h2><button className="gremio-boton gremio-boton-principal" disabled={actual.estado !== "disponible"} onClick={() => editar(actual)}>Editar dependencias</button></div>
        <div className="cadena-layout">
            <aside className="kaiser-seccion cadena-listado">
                <label>Buscar quest<input placeholder="Nombre, ID, categoría…" value={buscar} onChange={e => { setBuscar(e.target.value); setLimite(20); }} /></label>
                <label className="kaiser-check"><input type="checkbox" checked={soloBloqueadas} onChange={e => { setSoloBloqueadas(e.target.checked); setLimite(20); }} />Solo bloqueadas</label>
                <div className="cadena-lista">
                    {lista.slice(0, limite).map(q => <button className={q.id === actual.id ? "cadena-elegida" : ""} type="button" key={q.id} aria-pressed={q.id === actual.id} onClick={() => seleccionar(q.id)}>
                        <strong>#{q.id} · {titulo(q)}</strong><small>{ESTADO[estado(q)]} · {nombre(datos, q.asignado_a)}</small>
                    </button>)}
                    {!lista.length && <p className="kaiser-nota">No hay quests coincidentes.</p>}
                </div>
                {lista.length > limite && <button className="kaiser-texto-boton" onClick={() => setLimite(n => n + 20)}>Mostrar más</button>}
            </aside>
            <div className="kaiser-seccion cadena-grafo">
                <div className="cadena-impacto">
                    <div><span>Requisitos aprobados</span><strong>{anteriores.filter(q => q.estado === "completada").length}/{anteriores.length}</strong></div>
                    <div><span>Se liberarían al aprobarla</span><strong>{libresAlAprobar.length}</strong></div>
                    <div><span>Dependientes directos e indirectos</span><strong>{afectados.size}</strong></div>
                </div>
                <div className="cadena-diagrama">
                    <div className="cadena-columna"><h3>Primero</h3>
                        {anteriores.length ? anteriores.map(q => <Nodo key={q.id} quest={q} datos={datos} onClick={() => seleccionar(q.id)} />) : <p className="kaiser-nota">Sin requisitos previos.</p>}
                    </div>
                    <div className="cadena-flecha" aria-hidden="true">→</div>
                    <div className="cadena-columna"><h3>Quest seleccionada</h3>
                        <Nodo quest={actual} datos={datos} onClick={() => seleccionar(actual.id)} destacado />
                        {actual.bloqueada && <p className="cadena-aviso">{actual.bloqueantes.length} requisito(s) pendientes de aprobación.</p>}
                        {actual.estado !== "disponible" && <p className="kaiser-nota">La misión ya fue aceptada o revisada; sus requisitos no se pueden cambiar.</p>}
                    </div>
                    <div className="cadena-flecha" aria-hidden="true">→</div>
                    <div className="cadena-columna"><h3>Después</h3>
                        {posteriores.length ? posteriores.map(q => <Nodo key={q.id} quest={q} datos={datos} onClick={() => seleccionar(q.id)} />) : <p className="kaiser-nota">No hay dependientes directos.</p>}
                    </div>
                </div>
                <p className="kaiser-nota">Selecciona cualquier nodo para avanzar o retroceder por la cadena. Las misiones en etapas futuras siguen esperando su etapa aunque todos sus requisitos estén aprobados.</p>
            </div>
        </div>
    </section>;
}
