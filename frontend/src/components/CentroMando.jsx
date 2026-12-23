import NotificacionesGremio from "./NotificacionesGremio";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { kaiserApi } from "../api/client";
import "./CentroMando.css";
import CadenasQuests, { SelectorDependencias } from "./CadenasQuests";

const ESTADOS = {
    disponible: "Disponible",
    bloqueada: "Bloqueada",
    en_progreso: "En progreso",
    entregada: "Por revisar",
    rechazada: "Por corregir",
    completada: "Aprobada",
};
const VISTAS = [["resumen", "Resumen"], ["quests", "Quests"], ["cadenas", "Cadenas"], ["revision", "Entregas"], ["equipo", "Equipo"]];
const fecha = (valor) => valor ? new Intl.DateTimeFormat("es-CL", {
    dateStyle: "short", timeStyle: "short", timeZone: "America/Santiago",
}).format(new Date(valor)) : "—";

function enlaceSeguro(valor) {
    try {
        const url = new URL(valor);
        return url.protocol === "https:" && ["drive.google.com", "docs.google.com"].includes(url.hostname.toLowerCase())
            ? url.href : null;
    } catch { return null; }
}

function estadoVista(q) { return q.bloqueada ? "bloqueada" : q.estado; }

function Estado({ quest }) {
    if (quest.bloqueada) return <span className="kaiser-estado estado-bloqueada">🔒 Bloqueada</span>;
    const reservada = quest.estado === "disponible" && quest.asignado_a !== "todos";
    return <span className={`kaiser-estado estado-${quest.estado}`}>{reservada ? "Reservada" : ESTADOS[quest.estado] || quest.estado}</span>;
}

function nombreMiembro(datos, id) {
    return id === "todos" ? "Sin reserva" : datos.miembros.find(m => m.id === id)?.nombre || id;
}

function Modal({ children, cerrar, ocupado, titulo }) {
    const ref = useRef(null);
    useEffect(() => {
        const dialogo = ref.current;
        dialogo.showModal();
        return () => { if (dialogo.open) dialogo.close(); };
    }, []);
    return <dialog ref={ref} className="kaiser-modal" aria-labelledby="kaiser-modal-titulo" onCancel={e => { e.preventDefault(); if (!ocupado) cerrar(); }}>
        <div className="kaiser-modal-cabecera">
            <h2 id="kaiser-modal-titulo">{titulo}</h2>
            <button type="button" className="kaiser-cerrar" aria-label="Cerrar" disabled={ocupado} onClick={cerrar}>×</button>
        </div>
        {children}
    </dialog>;
}

function QuestEditor({ datos, editor, cerrar, guardar, ocupado, error }) {
    const categorias = datos.categorias.filter(c => c.activa && c.etapa_estado !== "completada");
    const inicial = editor.quest;
    const esEdicion = editor.modo === "editar";
    const lote = editor.modo === "lote";
    const [form, setForm] = useState(() => ({
        categoria_id: String(inicial?.categoria_id || categorias[0]?.id || ""),
        descripcion: inicial?.descripcion || "",
        prioridad: inicial?.prioridad ?? 2,
        recompensa_puntos: inicial?.recompensa_puntos ?? 3,
        roles_permitidos: inicial?.roles_permitidos || [],
        asignado_a: esEdicion ? inicial.asignado_a : "todos",
        cuenta_para_progreso: inicial?.cuenta_para_progreso ?? true,
        prerrequisitos_ids: esEdicion ? (inicial.prerrequisitos || []).map(q => q.id) : [],
    }));
    const [localError, setLocalError] = useState("");
    const cat = categorias.find(c => String(c.id) === form.categoria_id);
    const miembros = datos.miembros.filter(m => form.roles_permitidos.includes(m.rol));
    const textos = lote ? form.descripcion.split("\n").map(s => s.trim()).filter(Boolean) : [form.descripcion.trim()];
    const cambiar = (campo, valor) => { setLocalError(""); setForm(prev => ({ ...prev, [campo]: valor })); };
    function alternarRol(id) {
        const roles = form.roles_permitidos.includes(id) ? form.roles_permitidos.filter(r => r !== id) : [...form.roles_permitidos, id];
        const reservado = datos.miembros.find(m => m.id === form.asignado_a);
        setLocalError("");
        setForm(prev => ({ ...prev, roles_permitidos: roles,
            asignado_a: reservado && !roles.includes(reservado.rol) ? "todos" : prev.asignado_a }));
    }
    function enviar(e) {
        e.preventDefault();
        if (!cat || !form.roles_permitidos.length || !textos.length || textos.some(t => !t || t.length > 10000) || textos.length > 30) {
            setLocalError("Selecciona categoría y roles, y escribe de 1 a 30 descripciones válidas (máx. 10.000 caracteres por quest).");
            return;
        }
        const base = { ...form, categoria_id: Number(form.categoria_id), prioridad: Number(form.prioridad), recompensa_puntos: Number(form.recompensa_puntos) };
        guardar(textos.map(descripcion => ({ ...base, descripcion })));
    }
    return <Modal cerrar={cerrar} ocupado={ocupado} titulo={esEdicion ? `Editar quest #${inicial.id}` : lote ? "Crear quests en lote" : "Nueva quest"}>
        <form className="kaiser-form" onSubmit={enviar}>
            {(localError || error) && <p role="alert" className="kaiser-alerta">{localError || error}</p>}
            <label>Descripción {lote && "(una quest por línea)"}
                <textarea autoFocus rows={lote ? 7 : 5} required value={form.descripcion} onChange={e => cambiar("descripcion", e.target.value)} maxLength={lote ? 150000 : 10000}
                    placeholder={lote ? "Animación de vuelo del Stinger\nAnimación de ataque del Stinger" : "Qué hay que hacer y qué se espera de la entrega."} />
            </label>
            {lote && <p className="kaiser-nota">{textos.length} de 30 quests. Todas compartirán las opciones de abajo.</p>}
            <label>Categoría y etapa
                <select required value={form.categoria_id} onChange={e => cambiar("categoria_id", e.target.value)}>
                    <option value="">Selecciona la categoría</option>
                    {categorias.map(c => <option key={c.id} value={String(c.id)}>Etapa {c.etapa} · {c.nombre}{c.etapa_estado !== "activa" ? " (planificación)" : ""}</option>)}
                </select>
            </label>
            {cat?.etapa_estado === "pendiente" && <p className="kaiser-nota">Se guardará en una etapa futura; todavía no aparecerá en el tablón.</p>}
            <div className="kaiser-form-doble">
                <label>Prioridad
                    <select value={form.prioridad} onChange={e => cambiar("prioridad", e.target.value)}>
                        {[0, 1, 2, 3, 4, 5].map(p => <option value={p} key={p}>{p === 0 ? "Sin prioridad" : `${p} ${"★".repeat(p)}`}</option>)}
                    </select>
                </label>
                <label>Recompensa
                    <select value={form.recompensa_puntos} onChange={e => cambiar("recompensa_puntos", e.target.value)}>
                        {datos.puntos_validos.map(p => <option value={p} key={p}>{p} pts</option>)}
                    </select>
                </label>
            </div>
            <fieldset><legend>Roles permitidos</legend><div className="kaiser-roles">
                {datos.roles.map(r => <label key={r.id} className="kaiser-check"><input type="checkbox" checked={form.roles_permitidos.includes(r.id)} onChange={() => alternarRol(r.id)} />{r.nombre}</label>)}
            </div></fieldset>
            <label>Reservar para
                <select value={form.asignado_a} onChange={e => cambiar("asignado_a", e.target.value)}>
                    <option value="todos">Cualquier aventurero autorizado</option>
                    {form.asignado_a !== "todos" && !miembros.some(m => m.id === form.asignado_a) && <option value={form.asignado_a} disabled>{form.asignado_a} (ajusta los roles o libera la reserva)</option>}
                    {miembros.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                </select>
            </label>
            <label className="kaiser-check"><input type="checkbox" checked={form.cuenta_para_progreso} onChange={e => cambiar("cuenta_para_progreso", e.target.checked)} /> Cuenta para el avance de la etapa</label>
            <details className="kaiser-dep-detalle">
                <summary>Dependencias ({form.prerrequisitos_ids.length})</summary>
                <SelectorDependencias datos={datos} objetivoId={esEdicion ? inicial.id : null}
                    value={form.prerrequisitos_ids} onChange={ids => cambiar("prerrequisitos_ids", ids)} disabled={ocupado} />
            </details>
            <div className="kaiser-modal-acciones">
                <button type="button" className="gremio-boton" onClick={cerrar} disabled={ocupado}>Cancelar</button>
                <button type="submit" className="gremio-boton gremio-boton-principal" disabled={ocupado || !categorias.length}>{ocupado ? "Guardando…" : esEdicion ? "Guardar cambios" : lote ? `Crear ${textos.length} quests` : "Crear quest"}</button>
            </div>
        </form>
    </Modal>;
}

function Revision({ datos, quest, cerrar, guardar, ocupado, error }) {
    const [accion, setAccion] = useState("");
    const [motivo, setMotivo] = useState("");
    const enlace = enlaceSeguro(quest.enlace_drive);
    return <Modal titulo={`Revisar entrega #${quest.id}`} cerrar={cerrar} ocupado={ocupado}>
        <div className="kaiser-revision">
            <p className="kaiser-nota">{nombreMiembro(datos, quest.asignado_a)} · {quest.recompensa_puntos} pts · {fecha(quest.fecha_entregada)}</p>
            <p className="kaiser-descripcion">{quest.descripcion}</p>
            {enlace ? <a className="gremio-boton" href={enlace} target="_blank" rel="noopener noreferrer">Abrir entrega en Drive ↗</a> : <p className="kaiser-nota">No hay un enlace válido de Google Drive o Docs registrado.</p>}
            {quest.comentario && <div className="kaiser-comentario"><strong>Comentario del aventurero</strong><p>{quest.comentario}</p></div>}
            {error && <p className="kaiser-alerta" role="alert">{error}</p>}
            {!quest.fecha_entregada && <p className="kaiser-alerta">Esta entrega no tiene fecha registrada. Revísala desde Django Admin.</p>}
            <div className="kaiser-form-doble">
                <button type="button" className={`gremio-boton ${accion === "aprobar" ? "gremio-boton-principal" : ""}`} aria-pressed={accion === "aprobar"} disabled={ocupado} onClick={() => setAccion("aprobar")}>Aprobar</button>
                <button type="button" className={`gremio-boton ${accion === "rechazar" ? "gremio-boton-peligro" : ""}`} aria-pressed={accion === "rechazar"} disabled={ocupado} onClick={() => setAccion("rechazar")}>Pedir correcciones</button>
            </div>
            {accion === "aprobar" && <p className="kaiser-nota">Se registrará la aprobación y los {quest.recompensa_puntos} puntos correspondientes.</p>}
            {accion === "rechazar" && <label className="kaiser-form">Correcciones necesarias
                <textarea rows={4} maxLength={2000} value={motivo} onChange={e => setMotivo(e.target.value)} placeholder="Especifica qué debe corregir el aventurero." />
            </label>}
            <div className="kaiser-modal-acciones">
                <button className="gremio-boton" onClick={cerrar} disabled={ocupado}>Cancelar</button>
                <button className={`gremio-boton ${accion === "rechazar" ? "gremio-boton-peligro" : "gremio-boton-principal"}`}
                    disabled={!accion || ocupado || !quest.fecha_entregada || (accion === "rechazar" && !motivo.trim())}
                    onClick={() => guardar({ accion, motivo: motivo.trim(), fecha_entregada: quest.fecha_entregada })}>
                    {ocupado ? "Guardando…" : accion === "rechazar" ? "Confirmar correcciones" : accion === "aprobar" ? "Confirmar aprobación" : "Confirmar"}
                </button>
            </div>
        </div>
    </Modal>;
}

function DependenciasEditor({ datos, quest, cerrar, guardar, ocupado, error }) {
    const [ids, setIds] = useState(() => (quest.prerrequisitos || []).map(q => q.id));
    return <Modal titulo={`Dependencias de quest #${quest.id}`} cerrar={cerrar} ocupado={ocupado}>
        <form className="kaiser-form" onSubmit={e => { e.preventDefault(); guardar(ids); }}>
            <p className="kaiser-descripcion">{quest.descripcion}</p>
            {error && <p role="alert" className="kaiser-alerta">{error}</p>}
            <SelectorDependencias datos={datos} objetivoId={quest.id} value={ids} onChange={setIds} disabled={ocupado} />
            <div className="kaiser-modal-acciones">
                <button type="button" className="gremio-boton" disabled={ocupado} onClick={cerrar}>Cancelar</button>
                <button type="submit" className="gremio-boton gremio-boton-principal" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar dependencias"}</button>
            </div>
        </form>
    </Modal>;
}

function QuestCard({ quest, datos, editar, revisar, duplicar, verCadena }) {
    const enlace = enlaceSeguro(quest.enlace_drive);
    return <article className="kaiser-quest">
        <div className="kaiser-quest-superior"><span>#{quest.id} · {quest.categoria}</span><Estado quest={quest} /></div>
        <details>
            <summary><span className="kaiser-quest-titulo">{quest.descripcion.split("\n")[0]}</span></summary>
            <p className="kaiser-descripcion">{quest.descripcion}</p>
            <p className="kaiser-nota">Roles: {quest.roles_lista.join(", ") || "Sin roles asignados"}</p>
            <p className="kaiser-nota">Tomada: {fecha(quest.fecha_tomada)} · Entregada: {fecha(quest.fecha_entregada)}</p>
            {quest.motivo_rechazo && <p className="kaiser-alerta">{quest.motivo_rechazo}</p>}
            {quest.comentario && <p className="kaiser-descripcion">Comentario: {quest.comentario}</p>}
            {enlace && <a href={enlace} target="_blank" rel="noopener noreferrer">Abrir archivo de entrega ↗</a>}
        </details>
        <div className="kaiser-quest-meta">
            <span>{nombreMiembro(datos, quest.asignado_a)}</span><span title={`Prioridad ${quest.prioridad} de 5`}>{"★".repeat(Math.max(0, Math.min(5, quest.prioridad)))} {quest.prioridad === 0 && "Sin prioridad"}</span><strong>{quest.recompensa_puntos} pts</strong>
            {!quest.visible_tablon && quest.estado === "disponible" && <small>Fuera del tablón activo</small>}
        </div>
        {quest.bloqueada && <div className="kaiser-quest-bloqueo">
            <strong>Bloqueada por {quest.bloqueantes.length} quest(s)</strong>
            <ul>{quest.bloqueantes.slice(0, 3).map(q => <li key={q.id}>#{q.id} · {q.descripcion} — {nombreMiembro(datos, q.asignado_a)} ({ESTADOS[q.estado]})</li>)}</ul>
        </div>}
        <div className="kaiser-quest-acciones">
            {quest.estado === "disponible" && <button className="gremio-boton" onClick={() => editar(quest)}>Editar / reservar</button>}
            {quest.estado === "entregada" && <button className="gremio-boton gremio-boton-principal" onClick={() => revisar(quest)}>Revisar entrega</button>}
            <button className="kaiser-texto-boton" onClick={() => verCadena(quest)}>Ver cadena</button>
            <button className="kaiser-texto-boton" onClick={() => duplicar(quest)}>Duplicar</button>
        </div>
    </article>;
}

export default function CentroMando({ volver, abrirRefugio }) {
    const [datos, setDatos] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [vista, setVista] = useState("resumen");
    const [editor, setEditor] = useState(null);
    const [revision, setRevision] = useState(null);
    const [cadenaId, setCadenaId] = useState(null);
    const [dependencias, setDependencias] = useState(null);
    const [errorModal, setErrorModal] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const [filtros, setFiltros] = useState({ texto: "", estado: "", miembro: "", categoria: "" });
    const [limite, setLimite] = useState(12);
    const contenedor = useRef(null);

    const cargar = useCallback(async () => {
        setCargando(true);
        setError("");
        try { setDatos(await kaiserApi.centro()); }
        catch (e) { setDatos(null); setError(e.message || "No se pudo cargar el centro de mando."); }
        finally { setCargando(false); }
    }, []);
    useEffect(() => {
        let vigente = true;
        kaiserApi.centro().then(resultado => { if (vigente) setDatos(resultado); })
            .catch(e => { if (vigente) { setDatos(null); setError(e.message || "No se pudo cargar el centro de mando."); } })
            .finally(() => { if (vigente) setCargando(false); });
        return () => { vigente = false; };
    }, []);
    const misiones = useMemo(() => datos?.misiones || [], [datos]);
    const conteos = useMemo(() => Object.fromEntries(Object.keys(ESTADOS).map(e => [e, misiones.filter(q => estadoVista(q) === e).length])), [misiones]);
    const eventos = useMemo(() => misiones.flatMap(q => [
        q.fecha_tomada && { q, fecha: q.fecha_tomada, tipo: "Tomó la quest" },
        q.fecha_entregada && { q, fecha: q.fecha_entregada, tipo: "Entregó la quest" },
        q.fecha_revision && { q, fecha: q.fecha_revision, tipo: q.estado === "completada" ? "Entrega aprobada" : "Correcciones solicitadas" },
    ].filter(Boolean)).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).slice(0, 8), [misiones]);

    const abrirEditor = (modo, quest = null) => { setErrorModal(""); setEditor({ modo, quest }); };
    const abrirRevision = (quest) => { setErrorModal(""); setRevision(quest); };
    const navegar = (nueva, filtro = {}) => {
        setVista(nueva); setFiltros({ texto: "", estado: "", miembro: "", categoria: "", ...filtro }); setLimite(12);
        contenedor.current?.scrollTo({ top: 0 });
    };
    function filtrar(campo, valor) {
        setFiltros(prev => ({ ...prev, [campo]: valor }));
        setLimite(12);
    }
    async function guardarQuests(quests) {
        setOcupado(true); setErrorModal(""); setMensaje("");
        try {
            if (editor.modo === "editar") await kaiserApi.editar(editor.quest.id, quests[0]);
            else await kaiserApi.crear(quests);
            setMensaje(editor.modo === "editar" ? "Quest actualizada." : `${quests.length} quest(s) creadas.`);
            setEditor(null); navegar("quests"); await cargar();
        } catch (e) { setErrorModal(e.message); }
        finally { setOcupado(false); }
    }
    async function guardarRevision(decision) {
        setOcupado(true); setErrorModal(""); setMensaje("");
        try {
            const resultado = await kaiserApi.revisar(revision.id, decision);
            const liberadas = resultado.desbloqueadas?.length || 0;
            setMensaje(decision.accion === "aprobar" ? `Quest aprobada. Los puntos quedaron registrados.${liberadas ? ` ${liberadas} quest(s) desbloqueadas.` : ""}` : "Quest devuelta para correcciones.");
            setRevision(null); await cargar();
        } catch (e) { setErrorModal(e.message); }
        finally { setOcupado(false); }
    }

    async function guardarDependencias(ids) {
        setOcupado(true); setErrorModal(""); setMensaje("");
        try {
            await kaiserApi.dependencias(dependencias.id, ids);
            setMensaje("Dependencias actualizadas.");
            setDependencias(null); await cargar();
        } catch (e) { setErrorModal(e.message); }
        finally { setOcupado(false); }
    }
    const verCadena = q => { setCadenaId(q.id); navegar("cadenas"); };
    const editarDependencias = q => { setErrorModal(""); setDependencias(q); };

    const lista = misiones.filter(q => (
        (!filtros.estado || estadoVista(q) === filtros.estado) &&
        (!filtros.miembro || q.asignado_a === filtros.miembro) &&
        (!filtros.categoria || String(q.categoria_id) === filtros.categoria) &&
        (!filtros.texto || [q.id, q.descripcion, q.categoria, q.asignado_a].join(" ").toLocaleLowerCase().includes(filtros.texto.trim().toLocaleLowerCase()))
    ));
    const cards = (quests) => quests.length ? <div className="kaiser-quest-lista">{quests.map(q => <QuestCard key={q.id} quest={q} datos={datos} editar={q => abrirEditor("editar", q)} revisar={abrirRevision} duplicar={q => abrirEditor("nueva", q)} verCadena={verCadena} />)}</div>
        : <p className="kaiser-vacio">No hay quests que coincidan.</p>;

    return <main className="kaiser-panel" ref={contenedor}>
        <header className="kaiser-header">
            <div><p className="kaiser-subtitulo">Maestro del gremio · Kaiser</p><h1>Centro de mando</h1></div>
            <div className="kaiser-header-acciones">
                <NotificacionesGremio usuarioActivo="kaiser" />
                <button className="gremio-boton" onClick={abrirRefugio} disabled={ocupado}>♧ Refugio</button>
                <button className="gremio-boton" onClick={volver} disabled={ocupado}>← Taberna</button>
                <button className="gremio-boton gremio-boton-principal" disabled={!datos || cargando || ocupado} onClick={() => abrirEditor("nueva")}>＋ Nueva quest</button>
            </div>
        </header>
        <div className="kaiser-contenido">
            {datos && <nav className="kaiser-nav" aria-label="Centro de mando">{VISTAS.map(([id, nombre]) => <button key={id} type="button" aria-current={vista === id ? "page" : undefined} className={vista === id ? "seleccionada" : ""} onClick={() => navegar(id)}>{nombre}{id === "revision" && conteos.entregada > 0 && <span>{conteos.entregada}</span>}</button>)}</nav>}
            {mensaje && <p role="status" className="kaiser-exito">{mensaje}</p>}
            {error && <div role="alert" className="kaiser-alerta">{error} <button className="gremio-boton" onClick={cargar}>Reintentar</button></div>}
            {cargando && <p role="status" className="kaiser-nota">Consultando el registro del gremio…</p>}
            {datos && !cargando && <>
                {vista === "resumen" && <>
                    <div className="kaiser-kpis">{[
                        ["Por revisar", conteos.entregada, "revision", {}], ["En progreso", conteos.en_progreso, "quests", { estado: "en_progreso" }],
                        ["Disponibles", conteos.disponible, "quests", { estado: "disponible" }], ["Bloqueadas", conteos.bloqueada, "quests", { estado: "bloqueada" }], ["Por corregir", conteos.rechazada, "quests", { estado: "rechazada" }],
                        ["Aprobadas", conteos.completada, "quests", { estado: "completada" }],
                    ].map(([etiqueta, valor, destino, filtro]) => <button key={etiqueta} className="kaiser-kpi" onClick={() => navegar(destino, filtro)}><span>{etiqueta}</span><strong>{valor}</strong></button>)}</div>
                    <div className="kaiser-resumen-grid">
                        <section className="kaiser-seccion">
                            <div className="kaiser-seccion-titulo"><h2>Entregas por revisar</h2><button className="kaiser-texto-boton" onClick={() => navegar("revision")}>Ver todas</button></div>
                            {cards(misiones.filter(q => q.estado === "entregada").slice(0, 3))}
                        </section>
                        <div className="kaiser-columna">
                            <section className="kaiser-seccion">
                                <h2>Progreso del proyecto</h2>
                                {datos.etapa_activa ? <><p>{datos.etapa_activa.nombre || `Etapa ${datos.etapa_activa.numero}`}</p><div className="kaiser-progreso"><strong>{datos.etapa_activa.progreso}%</strong><progress value={datos.etapa_activa.progreso} max="100" aria-label="Progreso de la etapa activa" /></div></> : <p className="kaiser-nota">No hay etapa activa.</p>}
                                <button className="gremio-boton" onClick={() => abrirEditor("lote")}>Crear quests en lote</button>
                            </section>
                            <section className="kaiser-seccion">
                                <h2>Actividad reciente</h2>
                                <ul className="kaiser-actividad">{eventos.map((e, i) => <li key={`${e.q.id}-${e.tipo}-${i}`}>
                                    <span>{nombreMiembro(datos, e.q.asignado_a)} · {e.tipo}</span><small>#{e.q.id} · {e.q.descripcion.split("\n")[0]}</small><time dateTime={e.fecha}>{fecha(e.fecha)}</time>
                                </li>)}</ul>
                                {!eventos.length && <p className="kaiser-nota">Todavía no hay actividad registrada.</p>}
                            </section>
                        </div>
                    </div>
                </>}
                {vista === "quests" && <section>
                    <div className="kaiser-seccion-titulo"><h2>Gestión de quests</h2><button className="gremio-boton" onClick={() => abrirEditor("lote")}>Crear en lote</button></div>
                    <div className="kaiser-filtros">
                        <label>Buscar<input placeholder="Descripción, ID o aventurero" value={filtros.texto} onChange={e => filtrar("texto", e.target.value)} /></label>
                        <label>Estado<select value={filtros.estado} onChange={e => filtrar("estado", e.target.value)}><option value="">Todos</option>{Object.entries(ESTADOS).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}</select></label>
                        <label>Aventurero<select value={filtros.miembro} onChange={e => filtrar("miembro", e.target.value)}><option value="">Todos</option><option value="todos">Sin reserva</option>{datos.miembros.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>
                        <label>Categoría<select value={filtros.categoria} onChange={e => filtrar("categoria", e.target.value)}><option value="">Todas</option>{datos.categorias.map(c => <option key={c.id} value={String(c.id)}>Etapa {c.etapa} · {c.nombre}</option>)}</select></label>
                    </div>
                    <p className="kaiser-nota">{lista.length} quests encontradas · ordenadas por prioridad</p>
                    {cards(lista.slice(0, limite))}
                    {lista.length > limite && <button className="gremio-boton kaiser-mas" onClick={() => setLimite(i => i + 12)}>Mostrar más</button>}
                </section>}
                {vista === "cadenas" && <CadenasQuests datos={datos} seleccion={cadenaId} seleccionar={setCadenaId} editar={editarDependencias} />}
                {vista === "revision" && <section><h2>Entregas pendientes de revisión ({conteos.entregada})</h2>
                    {cards(misiones.filter(q => q.estado === "entregada"))}
                </section>}
                {vista === "equipo" && <section><h2>Carga de trabajo y progreso</h2><div className="kaiser-equipo">
                    {datos.miembros.map(m => {
                        const propias = misiones.filter(q => q.asignado_a === m.id);
                        const total = e => propias.filter(q => q.estado === e).length;
                        return <article key={m.id} className="kaiser-seccion kaiser-miembro"><h3>{m.nombre}</h3><p className="kaiser-nota">{datos.roles.find(r => r.id === m.rol)?.nombre}</p>
                            <dl><div><dt>En progreso</dt><dd>{total("en_progreso")}</dd></div><div><dt>Por revisar</dt><dd>{total("entregada")}</dd></div><div><dt>Por corregir</dt><dd>{total("rechazada")}</dd></div><div><dt>Reservadas</dt><dd>{total("disponible")}</dd></div><div><dt>Aprobadas</dt><dd>{total("completada")}</dd></div></dl>
                            <button className="gremio-boton" onClick={() => navegar("quests", { miembro: m.id })}>Ver sus quests</button>
                        </article>;
                    })}
                </div></section>}
                <button className="kaiser-texto-boton kaiser-recargar" disabled={ocupado} onClick={cargar}>Actualizar registro ↻</button>
            </>}
        </div>
        {datos && editor && <QuestEditor datos={datos} editor={editor} cerrar={() => setEditor(null)} guardar={guardarQuests} ocupado={ocupado} error={errorModal} />}
        {datos && dependencias && <DependenciasEditor datos={datos} quest={dependencias} cerrar={() => setDependencias(null)} guardar={guardarDependencias} ocupado={ocupado} error={errorModal} />}
        {datos && revision && <Revision datos={datos} quest={revision} cerrar={() => setRevision(null)} guardar={guardarRevision} ocupado={ocupado} error={errorModal} />}
    </main>;
}
