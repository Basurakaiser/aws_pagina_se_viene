
import { useEffect, useRef, useState } from "react";

import "./QuestActiva.css";
import "./QuestActivaGestion.css";

import { misionesApi } from "../api/client";


// =====================================================
// INVOCADORES SEGÚN EL USUARIO
// =====================================================

const INVOCADORES = {
    kaiser: "programador",

    ruoye: "dibujante",
    walalan: "escritor",
    vicho: "hibrido",
    kano: "musico",
    lea: "programador",
    firitoz: "programador",
    yurishin: "dibujante",
    bentron: "escritor",
};

function obtenerInvocador(usuario) {

    const nombre = String(usuario || "")
        .trim()
        .toLowerCase();

    const rol = INVOCADORES[nombre] || "programador";

    return `/recursos/imagenes/invocador/${rol}.png`;
}


// =====================================================
// VALIDACIÓN / NORMALIZACIÓN DE ENLACES
// =====================================================

function normalizarEnlaceDrive(valor) {

    let enlace = String(valor || "").trim();

    if (!enlace) {
        throw new Error(
            "Debes pegar un enlace de Google Drive o Google Docs."
        );
    }

    if (!/^https?:\/\//i.test(enlace)) {
        enlace = `https://${enlace}`;
    }

    let url;

    try {
        url = new URL(enlace);
    } catch {
        throw new Error(
            "El vínculo ingresado no es una URL válida."
        );
    }

    const host = url.hostname.toLowerCase();

    const hostPermitido =
        host === "drive.google.com" ||
        host === "docs.google.com";

    if (!hostPermitido) {
        throw new Error(
            "El vínculo debe pertenecer a Google Drive o Google Docs."
        );
    }

    url.protocol = "https:";

    return url.toString();
}


const ESTADO = { en_progreso: "En progreso", entregada: "Pendiente de revisión", rechazada: "Rechazada" };
const ORDEN = { en_progreso: 0, rechazada: 1, entregada: 2 };

function QuestActiva({ cambiarPantalla, volverDesdeQuest, usuarioActivo }) {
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
    const [regresando, setRegresando] = useState(false);
    const temporizadorRegreso = useRef(null);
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
        setCargando(true);
        setError("");
        setMensaje("");
        aplicarLista([]);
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
        if (!mision || ocupado || (confirmacion === "entregar" && !esEditable)) return;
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
        e?.preventDefault();
        if (!esEditable || ocupado || regresando) return;
        try {
            normalizarEnlaceDrive(enlaceDrive);
            setError("");
            setConfirmacion("entregar");
        } catch (err) { setError(err.message); }
    }


    // Recuperados del componente visual anterior (3ed36e9).
    const imagenInvocador = obtenerInvocador(usuario);
    const entregada = mision?.estado === "entregada";
    const entregando = ocupado && confirmacion === "entregar";
    const vinculoActivo = enlaceDrive.trim().length > 0;
    const textoCircular = vinculoActivo
        ? `${enlaceDrive.trim()}  ✦  ${enlaceDrive.trim()}  ✦  `
        : "✦ VÍNCULO SIN ESTABLECER ✦ VÍNCULO SIN ESTABLECER ✦ ";

    useEffect(() => {
        const imagenes = ["/recursos/imagenes/runa.png", "/recursos/imagenes/runa2.png"];
        imagenes.forEach((src) => { const imagen = new Image(); imagen.src = src; });
        return () => clearTimeout(temporizadorRegreso.current);
    }, []);

    const regresarTaberna = () => {
        if (regresando || ocupado) return;
        setRegresando(true);
        temporizadorRegreso.current = setTimeout(() => {
            if (volverDesdeQuest) volverDesdeQuest();
            else cambiarPantalla("taberna");
        }, 700);
    };

    // =====================================================
    // CLASE GENERAL
    // =====================================================

    const claseQuest = `
        quest-activa
        ${regresando ? "quest-regresando-taberna" : ""}
    `;


    // =====================================================
    // CARGANDO
    // =====================================================

    if (cargando) {

        return (
            <main className={claseQuest}>

                <div className="quest-cargando">
                    Consultando el registro del gremio...
                </div>

                <div
                    className="quest-capa-transicion"
                    aria-hidden="true"
                />

            </main>
        );
    }


    // =====================================================
    // SIN MISIÓN
    // =====================================================

    if (!mision) {

        return (
            <main className={claseQuest}>

                <button
                    className="quest-boton-regresar"
                    onClick={regresarTaberna}
                    disabled={regresando}
                >
                    ← Regresar
                </button>

                <div className="quest-sin-mision">

                    <div className="quest-mensaje-sin-mision">

                        <div className="quest-icono-sin-mision">
                            ⚔
                        </div>

                        <h1>
                            No tienes una Quest activa
                        </h1>

                        <p>
                            {error || mensaje || "Ve al tablero del gremio y elige una misión."}
                        </p>

                        <button
                            className="quest-boton-buscar"
                            onClick={() =>
                                cambiarPantalla("tablon")
                            }
                            disabled={regresando}
                        >
                            Ver tablero de Quests
                        </button>

                    </div>

                </div>

                <div
                    className="quest-capa-transicion"
                    aria-hidden="true"
                />

            </main>
        );
    }


    // =====================================================
    // DATOS DE LA QUEST
    // =====================================================

    const prioridadSegura = Math.max(
        0,
        Math.min(
            5,
            Number(mision.prioridad) || 0
        )
    );

    const estrellas =
        "★".repeat(prioridadSegura) +
        "☆".repeat(5 - prioridadSegura);

    const textoRoles =
        Array.isArray(mision.roles_lista) &&
        mision.roles_lista.length > 0
            ? mision.roles_lista.join(" o ")
            : "Cualquiera";

    const recompensa =
        Number(mision.recompensa_puntos) || 0;

    const numeroPergamino =
        String(mision.numero_pergamino || "1");


    // =====================================================
    // QUEST
    // =====================================================

    return (

        <main className={claseQuest}>

            <button
                className="quest-boton-regresar"
                onClick={regresarTaberna}
                disabled={regresando || ocupado}
            >
                ← Regresar
            </button>


            <aside className="quest-gestion" aria-label="Gestión de tus Quests">
                {misiones.length > 1 && (
                    <label className="quest-gestion-selector">
                        Tus quests
                        <select value={seleccion ?? ""} disabled={ocupado || regresando} onChange={(e) => {
                            const elegida = misiones.find((q) => String(q.id) === e.target.value);
                            if (elegida) seleccionar(elegida);
                        }}>
                            {misiones.map((q) => (
                                <option key={q.id} value={q.id}>{q.categoria || "Quest"} — {String(q.descripcion || '').slice(0, 65)} — {ESTADO[q.estado]}</option>
                            ))}
                        </select>
                    </label>
                )}
                <p className="quest-gestion-estado" role="status">{ESTADO[mision.estado]}</p>
                {mensaje && <p role="status">{mensaje}</p>}
                {mision.estado === "rechazada" && <p role="alert"><strong>Correcciones solicitadas:</strong> {mision.motivo_rechazo || "Consulta al maestro del gremio."}</p>}
                {entregada && <p>Los puntos se otorgarán cuando tu entrega sea aprobada.</p>}
                {esEditable && (
                    <label className="quest-gestion-selector">
                        Comentario (opcional)
                        <textarea rows={3} value={comentario} disabled={ocupado || regresando} onChange={(e) => setComentario(e.target.value)} placeholder="Describe tu entrega o tus correcciones." />
                    </label>
                )}
                {entregada && comentario && <p>Comentario: {comentario}</p>}
                {mision.estado === "en_progreso" && <button type="button" className="gremio-boton gremio-boton-peligro" disabled={ocupado || regresando} onClick={() => { setError(""); setConfirmacion("abandonar"); }}>Abandonar Quest</button>}
                <button type="button" className="gremio-boton" disabled={ocupado || regresando} onClick={() => cambiarPantalla("tablon")}>Ver tablón</button>
            </aside>

            <div className={`quest-pergamino ${numeroPergamino === "1_dragon" ? "quest-pergamino-dragon" : ""}`}>

                <img
                    src={`/recursos/imagenes/quest/${numeroPergamino}.png`}
                    alt="Pergamino de la Quest"
                    className="quest-imagen-pergamino"
                    draggable="false"
                />

                <div className="quest-datos">

                    <h4 className="quest-categoria">
                        {mision.categoria}
                    </h4>

                    <p className="quest-descripcion">
                        {mision.descripcion}
                    </p>

                    <div className="quest-datos-inferiores">

                        <div className="quest-prioridad">
                            Prioridad {estrellas}
                        </div>

                        <div className="quest-recompensa">
                            Recompensa{" "}
                            {recompensa}{" "}
                            {recompensa === 1
                                ? "punto"
                                : "puntos"}
                        </div>

                        <div className="quest-roles">
                            Exclusivo {textoRoles}
                        </div>

                    </div>

                </div>

            </div>


            {/* =========================================
                ZONA DE ENTREGA
            ========================================= */}

            <div className="quest-zona-entrega">

                <div
                    className={`quest-circulo-vinculo ${
                        vinculoActivo ? "activo" : ""
                    }`}
                >

                    <div className="quest-capas-runa">

                        <img
                            src="/recursos/imagenes/runa.png"
                            alt=""
                            className="
                                quest-imagen-circulo
                                quest-runa-base
                            "
                            draggable="false"
                        />

                        <img
                            src="/recursos/imagenes/runa2.png"
                            alt="Circuito mágico de vínculo"
                            className="
                                quest-imagen-circulo
                                quest-runa-final
                            "
                            draggable="false"
                        />

                    </div>


                    {/* TEXTO CIRCULAR */}

                    <svg
                        className="quest-texto-circular"
                        viewBox="0 0 500 500"
                        aria-hidden="true"
                    >

                        <defs>
                            <path
                                id="quest-ruta-vinculo"
                                d="
                                    M 250,250
                                    m -185,0
                                    a 185,185 0 1,1 370,0
                                    a 185,185 0 1,1 -370,0
                                "
                            />
                        </defs>

                        <text>
                            <textPath
                                href="#quest-ruta-vinculo"
                                startOffset="0%"
                            >
                                {textoCircular}
                            </textPath>
                        </text>

                    </svg>


                    {/* INPUT GOOGLE DRIVE */}

                    <input
                        type="url"
                        aria-label="Enlace de Google Drive o Docs"
                        value={enlaceDrive}
                        onChange={(event) => {

                            setEnlaceDrive(
                                event.target.value
                            );

                            if (error) {
                                setError("");
                            }
                        }}
                        className="quest-input-vinculo"
                        placeholder="Pega aquí el vínculo de Google Drive"
                        disabled={
                            !esEditable || ocupado || regresando
                        }
                    />

                </div>


                {/* =========================================
                    INVOCADOR DEL USUARIO
                ========================================= */}

                <div className="quest-zona-sellar">

                    <button
                        type="button"
                        className={`
                            quest-boton-invocador
                            ${vinculoActivo ? "activo" : ""}
                            ${entregando ? "entregando" : ""}
                            ${entregada ? "entregada" : ""}
                        `}
                        onClick={prepararEntrega}
                        disabled={
                            !vinculoActivo || !esEditable ||
                            ocupado || regresando
                        }
                        aria-label="Sellar y entregar Quest"
                    >

                        <img
                            src={imagenInvocador}
                            alt={`Invocador de ${usuario}`}
                            className="quest-imagen-invocador"
                            draggable="false"
                        />

                    </button>


                    <div className="quest-texto-sellar">

                        {entregada
                            ? "✦ QUEST SELLADA ✦"
                            : entregando
                                ? "SELLANDO VÍNCULO..."
                                : vinculoActivo
                                    ? (mision.estado === "rechazada" ? "SELLAR CORRECCIÓN" : "SELLAR QUEST")
                                    : "ESTABLECE EL VÍNCULO"
                        }

                    </div>

                </div>


                {error && !confirmacion && (

                    <div className="quest-error" role="alert">
                        {error}
                    </div>

                )}

            </div>


            <dialog ref={dialogo} className="quest-confirmacion" aria-labelledby="quest-confirmacion-titulo" onCancel={(e) => { e.preventDefault(); if (!ocupado) setConfirmacion(""); }}>
                <h2 id="quest-confirmacion-titulo">{confirmacion === "abandonar" ? "¿Abandonar la Quest?" : "¿Entregar la Quest?"}</h2>
                <p>{confirmacion === "abandonar" ? "La misión volverá al tablón del gremio y otro aventurero podrá aceptarla. No perderás puntos acumulados." : "Tu entrega quedará pendiente de revisión hasta que el maestro del gremio la evalúe."}</p>
                {error && confirmacion && <p role="alert" className="quest-estado-error">{error}</p>}
                <div className="quest-confirmacion-acciones">
                    <button className="gremio-boton" autoFocus disabled={ocupado} onClick={() => setConfirmacion("")}>{confirmacion === "abandonar" ? "Continuar mi Quest" : "Cancelar"}</button>
                    <button className={`gremio-boton ${confirmacion === "abandonar" ? "gremio-boton-peligro" : "gremio-boton-principal"}`} disabled={ocupado} onClick={confirmarAccion}>{ocupado ? "Procesando…" : confirmacion === "abandonar" ? "Confirmar abandono" : "Confirmar entrega"}</button>
                </div>
            </dialog>

            <div
                className="quest-capa-transicion"
                aria-hidden="true"
            />

        </main>
    );
}

export default QuestActiva;