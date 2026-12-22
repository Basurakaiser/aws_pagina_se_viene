import { useEffect, useState } from "react";
import { misionesApi } from "../api/client";
export default function AvisoQuests({ usuarioActivo, abrir }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(false);
    useEffect(() => {
        let vigente = true, consultando = false;
        const actualizar = async () => {
            if (consultando || document.hidden) return;
            consultando = true;
            try {
                const r = await misionesApi.mias();
                if (vigente) { setDatos({ usuario: usuarioActivo, misiones: r.misiones || [] }); setError(false); }
            } catch { if (vigente) setError(true); }
            finally { consultando = false; }
        };
        actualizar();
        const timer = setInterval(actualizar, 45000);
        window.addEventListener("focus", actualizar);
        document.addEventListener("visibilitychange", actualizar);
        return () => { vigente = false; clearInterval(timer); window.removeEventListener("focus", actualizar); document.removeEventListener("visibilitychange", actualizar); };
    }, [usuarioActivo]);
    const misiones = datos?.usuario === usuarioActivo ? datos.misiones : [];
    const pendientes = misiones.filter(m => m.estado === "entregada").length;
    const rechazadas = misiones.filter(m => m.estado === "rechazada").length;
    if (!pendientes && !rechazadas && !error) return null;
    return <button type="button" className={`gremio-aviso${rechazadas ? " rechazo" : ""}`} onClick={abrir} aria-live="polite">
        {rechazadas > 0 && <strong>⚠ {rechazadas} {rechazadas === 1 ? "Quest rechazada" : "Quests rechazadas"}</strong>}
        {pendientes > 0 && <strong>⌛ {pendientes} {pendientes === 1 ? "Quest pendiente de revisión" : "Quests pendientes de revisión"}</strong>}
        {error && <small>No se pudo actualizar el estado de tus Quests.</small>}
        <small>Ver mis Quests →</small>
    </button>;
}
