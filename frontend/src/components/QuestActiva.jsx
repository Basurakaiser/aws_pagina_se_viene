import { useEffect, useRef, useState } from "react";
import { misionesApi } from "../api/client";
import "./QuestActiva.css";

const INVOCADORES = { kaiser: "programador", ruoye: "dibujante", walalan: "escritor", vicho: "hibrido", kano: "musico", lea: "programador", firitoz: "programador", yurishin: "dibujante", bentron: "escritor" };
const ESTADO = { en_progreso: "En progreso", entregada: "Pendiente de revisión", rechazada: "Rechazada" };
const ORDEN = { en_progreso: 0, rechazada: 1, entregada: 2 };

function normalizarEnlaceDrive(valor) {
    if (!valor.trim()) throw new Error("Pega el enlace de Google Drive o Google Docs.");
    const url = new URL(/^https?:\/\//i.test(valor.trim()) ? valor.trim() : `https://${valor.trim()}`);
    if (!["drive.google.com", "docs.google.com"].includes(url.hostname.toLowerCase())) {
        throw new Error("El vínculo debe pertenecer a Google Drive o Google Docs.");
    }
    url.protocol = "https:";
    return url.toString();
}

export default function QuestActiva({ cambiarPantalla, volverDesdeQuest, usuarioActivo }) {
    const [misiones, setMisiones] = useState([]);
    const [seleccion, setSeleccion] = useState(null);
    const [enlaceDrive, setEnlaceDrive] = useState("");
    const [comentario, setComentario] = useState("");
    const [cargando, setCargando] = useState(true);
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [confirmacion, setConfirmacion] = useState("");
    const dialogo = useRef(null);
    const usuario = String(usuarioActivo || "").toLowerCase();

    const mision = misiones.find((q) => q.id === seleccion);
    const esEditable = mision && ["en_progreso", "rechazada"].includes(mision.estado);

    function aplicarLista(lista, idPreferido) {
        const ordenadas = [...lista].sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado]);
        const elegida = ordenadas.find((q) => q.id === idPreferido) || ordenadas[0];
        setMisiones(ordenadas);
        setSeleccion(elegida?.id ?? null);
        setEnlaceDrive(elegida?.enlace_drive ?? "");
        setComentario(elegida?.comentario ?? "");
    }

    useEffect(() => {
        let vigente = true;
        misionesApi.mias()
            .then((datos) => { if (vigente) aplicarLista(datos.misiones || []); })
            .catch((err) => { if (vigente) setError(err.message || "No se pudieron consultar tus Quests."); })
            .finally(() => { if (vigente) setCargando(false); });
        return () => { vigente = false; };
    }, [usuario]);

    useEffect(() => {
        if (confirmacion && dialogo.current && !dialogo.current.open) dialogo.current.showModal();
        else if (!confirmacion && dialogo.current?.open) dialogo.current.close();
    }, [confirmacion]);

    function seleccionar(q) {
        setSeleccion(q.id);
        setEnlaceDrive(q.enlace_drive || "");
        setComentario(q.comentario || "");
        setError("");
        setMensaje("");
    }

    async function confirmarAccion() {
        if (!mision || ocupado) return;
        setOcupado(true);
        setError("");
        try {
            if (confirmacion === "abandonar") {
                await misionesApi.abandonar(mision.id);
                aplicarLista(misiones.filter((q) => q.id !== mision.id));
                localStorage.removeItem("misionActivaId");
                setMensaje("Quest devuelta al tablón. Puedes aceptar otra misión.");
            } else {
                const enlace = normalizarEnlaceDrive(enlaceDrive);
                await misionesApi.entregar(mision.id, { enlaceDrive: enlace, comentario });
                aplicarLista(misiones.map((q) => q.id === mision.id ? { ...q, estado: "entregada", enlace_drive: enlace, comentario, motivo_rechazo: "" } : q), mision.id);
                localStorage.removeItem("misionActivaId");
                setMensaje("Quest entregada. Está pendiente de revisión.");
            }
            setConfirmacion("");
        } catch (err) {
            setError(err.message || "No se pudo completar la acción. Inténtalo nuevamente.");
        } finally {
            setOcupado(false);
        }
    }

    function prepararEntrega(e) {
        e.preventDefault();
        try {
            normalizarEnlaceDrive(enlaceDrive);
            setError("");
            setConfirmacion("entregar");
        } catch (err) { setError(err.message); }
    }

    return (
        <main className="quest-centro">
            <section className="quest-centro-panel">
                <header className="quest-centro-cabecera">
                    <button className="gremio-boton" onClick={volverDesdeQuest || (() => cambiarPantalla("taberna"))}>← Volver a la taberna</button>
                    <h1>Mis Quests</h1>
                    <button className="gremio-boton" onClick={() => cambiarPantalla("tablon")}>Ver tablón</button>
                </header>
                {cargando && <p role="status">Consultando el registro del gremio…</p>}
                {mensaje && <p className="quest-estado-mensaje" role="status">{mensaje}</p>}
                {error && !confirmacion && <p className="quest-estado-error" role="alert">{error}</p>}
                {!cargando && !mision && !error && <div className="quest-centro-vacio">
                    <h2>No tienes Quests en curso</h2><p>Visita el tablón para aceptar una misión.</p>
                    <button className="gremio-boton gremio-boton-principal" onClick={() => cambiarPantalla("tablon")}>Buscar una Quest</button>
                </div>}
                {misiones.length > 0 && <nav className="quest-centro-lista" aria-label="Tus Quests">
                    {misiones.map((q) => <button key={q.id} className={`quest-centro-seleccion ${q.id === seleccion ? "seleccionada" : ""}`} aria-pressed={q.id === seleccion} onClick={() => seleccionar(q)} disabled={ocupado}>
                        <span className={`quest-estado quest-estado-${q.estado}`}>{ESTADO[q.estado]}</span>
                        <strong>{q.descripcion}</strong>
                        <small>{q.recompensa_puntos} pts</small>
                    </button>)}
                </nav>}
                {mision && <div className="quest-centro-columnas">
                    <article className="quest-centro-detalle">
                        <span className={`quest-estado quest-estado-${mision.estado}`}>{ESTADO[mision.estado]}</span>
                        <h2>{mision.categoria || "Quest"}</h2>
                        <p className="quest-centro-descripcion">{mision.descripcion}</p>
                        <dl><div><dt>Recompensa</dt><dd>{mision.recompensa_puntos} pts</dd></div><div><dt>Prioridad</dt><dd>{"★".repeat(Math.min(5, Math.max(0, Number(mision.prioridad) || 0)))}</dd></div></dl>
                        {mision.estado === "rechazada" && <aside className="quest-estado-error"><strong>El maestro del gremio rechazó tu entrega.</strong><p>{mision.motivo_rechazo || "Consulta al maestro del gremio."}</p></aside>}
                        {mision.estado === "entregada" && <aside className="quest-estado-pendiente"><strong>Esperando la revisión</strong><p>Los puntos se otorgarán cuando tu entrega sea aprobada.</p></aside>}
                        {mision.estado === "en_progreso" && <button type="button" className="gremio-boton gremio-boton-peligro" disabled={ocupado} onClick={() => { setError(""); setConfirmacion("abandonar"); }}>Abandonar Quest</button>}
                    </article>
                    <section className="quest-centro-entrega">
                        <div className="quest-centro-invocador"><img src={`/recursos/imagenes/invocador/${INVOCADORES[usuario] || "programador"}.png`} alt="" /><img src="/recursos/imagenes/runa.webp" alt="" /></div>
                        <h2>{mision.estado === "rechazada" ? "Entregar corrección" : "Entrega de la Quest"}</h2>
                        {esEditable ? <form onSubmit={prepararEntrega}>
                            <label htmlFor="quest-enlace">Enlace de Google Drive o Docs</label>
                            <input id="quest-enlace" value={enlaceDrive} onChange={(e) => setEnlaceDrive(e.target.value)} type="text" required placeholder="https://drive.google.com/…" />
                            <label htmlFor="quest-comentario">Comentario (opcional)</label>
                            <textarea id="quest-comentario" rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} placeholder="Describe tu entrega o tus correcciones." />
                            <button type="submit" className="gremio-boton gremio-boton-principal" disabled={ocupado}>{mision.estado === "rechazada" ? "Reenviar Quest" : "Entregar Quest"}</button>
                        </form> : <p>Tu entrega ya está registrada. Puedes revisar su estado aquí.</p>}
                    </section>
                </div>}
            </section>
            <dialog ref={dialogo} className="quest-confirmacion" aria-labelledby="quest-confirmacion-titulo" onCancel={(e) => { e.preventDefault(); if (!ocupado) setConfirmacion(""); }}>
                <h2 id="quest-confirmacion-titulo">{confirmacion === "abandonar" ? "¿Abandonar la Quest?" : "¿Entregar la Quest?"}</h2>
                <p>{confirmacion === "abandonar" ? "La misión volverá al tablón del gremio y otro aventurero podrá aceptarla. No perderás puntos acumulados." : "Tu entrega quedará pendiente de revisión hasta que el maestro del gremio la evalúe."}</p>
                {error && confirmacion && <p role="alert" className="quest-estado-error">{error}</p>}
                <div className="quest-confirmacion-acciones">
                    <button className="gremio-boton" autoFocus disabled={ocupado} onClick={() => setConfirmacion("")}>{confirmacion === "abandonar" ? "Continuar mi Quest" : "Cancelar"}</button>
                    <button className={`gremio-boton ${confirmacion === "abandonar" ? "gremio-boton-peligro" : "gremio-boton-principal"}`} disabled={ocupado} onClick={confirmarAccion}>{ocupado ? "Procesando…" : confirmacion === "abandonar" ? "Confirmar abandono" : "Confirmar entrega"}</button>
                </div>
            </dialog>
        </main>
    );
}
