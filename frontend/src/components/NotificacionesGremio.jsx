import { useCallback, useEffect, useRef, useState } from "react";
import { notificacionesApi } from "../api/client";
import "./NotificacionesGremio.css";

const TIPOS = {
    mascota_adopcion: ["🥚", "Nuevo compañero"],
    mascota_evolucion: ["✦", "Mascota creció"],
    mascota_premio: ["♥", "Punto de mascota"],
    tomada: ["⚔", "Quest tomada"],
    entregada: ["✉", "Entrega recibida"],
    aprobada: ["✓", "Quest aprobada"],
    correcciones: ["↻", "Correcciones solicitadas"],
    reservada: ["✦", "Reserva"],
    reserva_liberada: ["◇", "Reserva retirada"],
    bloqueada: ["🔒", "Quest bloqueada"],
    desbloqueada: ["🔓", "Quest desbloqueada"],
    abandonada: ["↩", "Quest devuelta"],
};

const fechaLocal = new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short" });

export default function NotificacionesGremio({ usuarioActivo, className = "" }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const dialogo = useRef(null);
    const boton = useRef(null);
    const control = useRef({ secuencia: 0, vigente: false });
    const consulta = useCallback(async () => {
        const n = ++control.current.secuencia;
        try {
            const resultado = await notificacionesApi.listar();
            if (control.current.vigente && n === control.current.secuencia) {
                setDatos({ ...resultado, usuario: usuarioActivo });
                setError("");
            }
        } catch (e) {
            if (control.current.vigente && n === control.current.secuencia) setError(e.message || "No se pudieron actualizar los avisos.");
        }
    }, [usuarioActivo]);

    useEffect(() => {
        const actual = control.current;
        const modal = dialogo.current;
        actual.vigente = true;
        const actualizar = () => { if (!document.hidden) consulta(); };
        actualizar();
        const timer = setInterval(actualizar, 30000);
        window.addEventListener("focus", actualizar);
        document.addEventListener("visibilitychange", actualizar);
        return () => {
            actual.vigente = false;
            actual.secuencia++;
            clearInterval(timer);
            window.removeEventListener("focus", actualizar);
            document.removeEventListener("visibilitychange", actualizar);
            if (modal?.open) modal.close();
        };
    }, [consulta]);

    const buzon = datos?.usuario === usuarioActivo ? datos : null;
    const sinLeer = buzon?.sin_leer || 0;
    const abrir = () => {
        if (dialogo.current && !dialogo.current.open) dialogo.current.showModal();
        consulta();
    };
    const cerrar = () => dialogo.current?.close();
    const leer = async (seleccion) => {
        if (ocupado) return;
        setOcupado(true);
        setError("");
        try {
            await notificacionesApi.leer(seleccion);
            await consulta();
        } catch (e) {
            if (control.current.vigente) setError(e.message || "No se pudo marcar como leída.");
        } finally {
            if (control.current.vigente) setOcupado(false);
        }
    };

    return <div className={`notificaciones-gremio ${className}`}>
        <button ref={boton} type="button" className="gremio-boton notificaciones-campana" onClick={abrir}
            aria-label={`Notificaciones${sinLeer ? `, ${sinLeer} sin leer` : ""}`} aria-haspopup="dialog">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 20a2 2 0 0 0 4 0" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Notificaciones {sinLeer > 0 && <span className="notificaciones-contador" aria-hidden="true">{sinLeer > 99 ? "99+" : sinLeer}</span>}
        </button>
        <dialog ref={dialogo} className="notificaciones-dialogo" aria-label="Notificaciones del gremio" onClose={() => boton.current?.focus()}>
            <header className="notificaciones-cabecera">
                <div><h2>Notificaciones del gremio</h2><p>{sinLeer ? `${sinLeer} sin leer` : "Sin avisos nuevos"}</p></div>
                <button type="button" className="gremio-boton" onClick={cerrar} aria-label="Cerrar notificaciones">✕</button>
            </header>
            <div className="notificaciones-herramientas">
                <button className="gremio-boton" type="button" onClick={consulta} disabled={ocupado}>↻ Actualizar</button>
                <button className="gremio-boton" type="button" disabled={!sinLeer || ocupado} onClick={() => leer({ todo: true })}>Marcar todas como leídas</button>
            </div>
            {error && <p className="notificaciones-error" role="alert">{error}</p>}
            {!buzon && !error && <p role="status">Consultando el registro…</p>}
            {buzon && !buzon.notificaciones.length && <p className="notificaciones-vacio">Aún no hay novedades. Aquí aparecerán las reservas, entregas, desbloqueos y demás cambios de las Quests.</p>}
            <div className="notificaciones-lista">
                {buzon?.notificaciones.map(n => {
                    const [icono, titulo] = TIPOS[n.tipo] || ["✦", "Novedad"];
                    return <article key={n.id} className={`notificaciones-evento ${n.leida ? "notificaciones-leida" : "notificaciones-nueva"} notificaciones-${n.tipo}`}>
                        <span className="notificaciones-sello" aria-hidden="true">{icono}</span>
                        <div className="notificaciones-texto">
                            <div className="notificaciones-meta"><strong>{titulo}{!n.leida && " · Nueva"}</strong><time dateTime={n.fecha}>{fechaLocal.format(new Date(n.fecha))}</time></div>
                            <h3>{n.mision_id ? `#${n.mision_id} · ` : ""}{n.titulo_quest}</h3>
                            <p>{n.mensaje}</p>
                            {!n.leida && <button className="notificaciones-marcar" type="button" disabled={ocupado} onClick={() => leer({ ids: [n.id] })}>✓ Marcar como leída</button>}
                        </div>
                    </article>;
                })}
            </div>
            {buzon?.notificaciones.length === 50 && <p className="notificaciones-pie">Se muestran 50 avisos, priorizando los no leídos.</p>}
        </dialog>
    </div>;
}
