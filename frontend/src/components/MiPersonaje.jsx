import { useEffect, useState } from "react";
import { publicacionesApi } from "../api/client";
import { PERSONAJES } from "./NPC/personajes";
import "./MiPersonaje.css";

let siguienteClave = 0;
function opcionNueva() {
    return { clave: `nueva-${++siguienteClave}`, id: null, texto: "", dialogo_destino: "", activo: true };
}
function borrador(tipo = "dialogo") {
    return { id: null, tipo, titulo: "", contenido: "", activo: true, opciones: [] };
}
function cargarBorrador(item) {
    return {
        id: item.id, tipo: item.tipo, titulo: item.titulo || "", contenido: item.contenido || "",
        activo: item.activo !== false,
        opciones: (item.opciones || []).map((o) => ({ ...o, clave: `opcion-${o.id}`, dialogo_destino: o.dialogo_destino || "" })),
    };
}
function nombrePublicacion(p) {
    return p.titulo || p.contenido || "Sin título";
}
export default function MiPersonaje({ cambiarPantalla, verComoMeVen, usuarioActivo }) {
    const usuario = String(usuarioActivo || "").trim().toLowerCase();
    const personaje = PERSONAJES[usuario] || { nombre: "Aventurero", rol: "", imagenTaberna: "" };
    const [publicaciones, setPublicaciones] = useState([]);
    const [editor, setEditor] = useState(null);
    const [editado, setEditado] = useState(false);
    const [cargando, setCargando] = useState(true);
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [intento, setIntento] = useState(0);
    const destinoOtros = publicaciones.filter((p) => p.tipo === "dialogo" && p.id !== editor?.id);

    useEffect(() => {
        let vigente = true;
        publicacionesApi.listarPorAutor(usuario)
            .then((datos) => {
                if (!vigente) return;
                const lista = Array.isArray(datos) ? datos : [];
                setPublicaciones(lista);
                setEditor(lista.length ? cargarBorrador(lista[0]) : null);
                setEditado(false);
            })
            .catch((err) => { if (vigente) setError(err.message || "No se pudieron consultar las conversaciones."); })
            .finally(() => { if (vigente) setCargando(false); });
        return () => { vigente = false; };
    }, [usuario, intento]);

    function puedeSalir() {
        return !editado || window.confirm("Tienes cambios sin guardar. ¿Quieres descartarlos?");
    }
    function elegir(item) {
        if (ocupado || !puedeSalir()) return;
        setEditor(cargarBorrador(item)); setError(""); setMensaje(""); setEditado(false);
    }
    function crear(tipo) {
        if (ocupado || !puedeSalir()) return;
        setEditor(borrador(tipo)); setEditado(false); setError(""); setMensaje("");
    }
    function cambiar(cambio) {
        setEditor((anterior) => ({ ...anterior, ...cambio }));
        setEditado(true);
        setMensaje("");
    }
    function modificarOpcion(clave, campo, valor) {
        cambiar({ opciones: editor.opciones.map((o) => o.clave === clave ? { ...o, [campo]: valor } : o) });
    }
    async function guardar(e) {
        e.preventDefault();
        if (!editor || ocupado) return;
        if (!editor.contenido.trim()) { setError("Escribe la frase del personaje."); return; }
        if (editor.opciones.some((o) => !o.texto.trim())) { setError("Completa o elimina las respuestas vacías."); return; }
        setOcupado(true); setError(""); setMensaje("");
        try {
            const guardado = await publicacionesApi.guardarConversacion({
                id: editor.id, tipo: editor.tipo, titulo: editor.titulo, contenido: editor.contenido.trim(),
                activo: editor.activo,
                opciones: editor.tipo === "dialogo" ? editor.opciones.map((o) => ({
                    id: o.id, texto: o.texto.trim(), dialogo_destino: o.dialogo_destino ? Number(o.dialogo_destino) : null, activo: o.activo,
                })) : [],
            });
            setPublicaciones((anteriores) => [guardado, ...anteriores.filter((p) => p.id !== guardado.id)]);
            setEditor(cargarBorrador(guardado)); setEditado(false);
            setMensaje("Cambios guardados.");
        } catch (err) { setError(err.message || "No fue posible guardar los cambios."); }
        finally { setOcupado(false); }
    }
    async function eliminar() {
        if (!editor?.id || ocupado || !window.confirm("¿Eliminar esta publicación? Las respuestas que la enlazan quedarán sin destino.")) return;
        setOcupado(true); setError("");
        try {
            const id = editor.id;
            await publicacionesApi.eliminar(id);
            const restantes = publicaciones.filter((p) => p.id !== id).map((p) => ({
                ...p, opciones: (p.opciones || []).map((o) => Number(o.dialogo_destino) === id ? { ...o, dialogo_destino: null, dialogo_destino_contenido: "" } : o),
            }));
            setPublicaciones(restantes);
            setEditor(restantes.length ? cargarBorrador(restantes[0]) : null);
            setEditado(false); setMensaje("Publicación eliminada.");
        } catch (err) { setError(err.message || "No se pudo eliminar la publicación."); }
        finally { setOcupado(false); }
    }

    return (
        <main className="personaje-editor">
            <aside className="personaje-editor-identidad">
                <button className="gremio-boton" onClick={() => { if (puedeSalir()) cambiarPantalla("taberna"); }} disabled={ocupado}>← Volver a la taberna</button>
                <header><h1>Mi personaje</h1><strong>{personaje.nombre}</strong><p>{personaje.rol}</p></header>
                <div className="personaje-editor-figura">
                    <img src={personaje.imagenTaberna} alt={personaje.nombre} />
                </div>
                <blockquote>{editor?.contenido || "¡Bienvenido al gremio!"}</blockquote>
                <button className="gremio-boton gremio-boton-principal" onClick={() => { if (puedeSalir()) verComoMeVen(); }} disabled={ocupado}>Vista previa</button>
            </aside>
            <section className="personaje-editor-libro">
                <header className="personaje-editor-libro-titulo"><h2>Mis conversaciones</h2></header>
                {error && <div role="alert" className="personaje-editor-error">{error}{!editor && <button className="gremio-boton" onClick={() => { setError(""); setCargando(true); setIntento((i) => i + 1); }}>Reintentar</button>}</div>}
                {mensaje && <p className="personaje-editor-exito" role="status">{mensaje}</p>}
                {cargando ? <p role="status">Abriendo el libro…</p> : <div className="personaje-editor-paginas">
                    <nav className="personaje-editor-indice" aria-label="Lista de publicaciones">
                        <div className="personaje-editor-indice-lista">
                            {publicaciones.map((p) => <button type="button" key={p.id} className={`personaje-editor-item ${editor?.id === p.id ? "seleccionado" : ""}`} aria-pressed={editor?.id === p.id} onClick={() => elegir(p)} disabled={ocupado}>
                                <span aria-hidden="true">{p.tipo === "dialogo" ? "💬" : "●"}</span><span>{nombrePublicacion(p)}<small>{p.tipo === "estado" ? "Estado" : "Diálogo"}{!p.activo ? " · Oculto" : ""}</small></span>
                            </button>)}
                            {!publicaciones.length && <p>Aún no has escrito ninguna conversación.</p>}
                        </div>
                        <button className="gremio-boton gremio-boton-principal" onClick={() => crear("dialogo")} disabled={ocupado}>+ Crear diálogo</button>
                        <button className="gremio-boton" onClick={() => crear("estado")} disabled={ocupado}>+ Publicar estado</button>
                    </nav>
                    {editor ? <form className="personaje-editor-formulario" onSubmit={guardar}>
                        <h2>{editor.id ? "Editar" : "Crear"} {editor.tipo === "estado" ? "estado" : "diálogo"}</h2>
                        <label htmlFor="personaje-titulo">Título (opcional)</label>
                        <input id="personaje-titulo" value={editor.titulo} onChange={(e) => cambiar({ titulo: e.target.value })} maxLength={100} disabled={ocupado} placeholder="Saludo, despedida…" />
                        <label htmlFor="personaje-frase">{editor.tipo === "estado" ? "Estado del personaje" : "Frase del personaje"}</label>
                        <textarea id="personaje-frase" rows={4} value={editor.contenido} onChange={(e) => cambiar({ contenido: e.target.value })} disabled={ocupado} required />
                        <label className="personaje-editor-check"><input type="checkbox" checked={editor.activo} onChange={(e) => cambiar({ activo: e.target.checked })} disabled={ocupado} /> Visible para otros aventureros</label>
                        {editor.tipo === "dialogo" && <fieldset>
                            <legend>Respuestas del visitante</legend>
                            {editor.opciones.map((o, i) => <div className="personaje-editor-opcion" key={o.clave}>
                                <label htmlFor={`respuesta-${o.clave}`}>Respuesta {i + 1}</label>
                                <input id={`respuesta-${o.clave}`} value={o.texto} onChange={(e) => modificarOpcion(o.clave, "texto", e.target.value)} maxLength={200} required disabled={ocupado} />
                                <label htmlFor={`destino-${o.clave}`}>Continúa hacia</label>
                                <select id={`destino-${o.clave}`} value={o.dialogo_destino} onChange={(e) => modificarOpcion(o.clave, "dialogo_destino", e.target.value)} disabled={ocupado}>
                                    <option value="">Finalizar conversación</option>
                                    {destinoOtros.map((p) => <option key={p.id} value={p.id}>{nombrePublicacion(p).slice(0, 80)}</option>)}
                                </select>
                                <label className="personaje-editor-check"><input type="checkbox" checked={o.activo} onChange={(e) => modificarOpcion(o.clave, "activo", e.target.checked)} disabled={ocupado} /> Visible</label>
                                <button type="button" className="gremio-boton gremio-boton-peligro" onClick={() => cambiar({ opciones: editor.opciones.filter((x) => x.clave !== o.clave) })} disabled={ocupado}>Quitar respuesta</button>
                            </div>)}
                            <button type="button" className="gremio-boton" onClick={() => cambiar({ opciones: [...editor.opciones, opcionNueva()] })} disabled={ocupado || editor.opciones.length >= 30}>+ Añadir respuesta</button>
                            <small>Para enlazar una respuesta, crea primero el diálogo de destino.</small>
                        </fieldset>}
                        <div className="personaje-editor-acciones">
                            {editor.id && <button type="button" className="gremio-boton gremio-boton-peligro" onClick={eliminar} disabled={ocupado}>Eliminar</button>}
                            <button type="submit" className="gremio-boton gremio-boton-principal" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar cambios"}</button>
                        </div>
                    </form> : <div className="personaje-editor-vacio">Selecciona una conversación o crea una nueva.</div>}
                </div>}
            </section>
        </main>
    );
}
