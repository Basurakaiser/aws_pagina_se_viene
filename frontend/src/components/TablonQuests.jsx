
import { useEffect, useRef, useState } from "react";

import "./TablonQuests.css";

import { misionesApi } from "../api/client";


const INVOCADORES = { kaiser: "programador", lea: "programador", firitoz: "programador", ruoye: "dibujante", yurishin: "dibujante", walalan: "escritor", bentron: "escritor", vicho: "hibrido", kano: "musico" };
const ESTADOS = { en_progreso: "En progreso", entregada: "Pendiente de revisión", rechazada: "En correcciones" };

function SelloEstado({ mision }) {
    if (mision.reservada) return <div className="tablon-sello-estado tablon-sello-reserva">
        <span className="tablon-lacre" aria-hidden="true">✦</span><span><strong>Reservada</strong><small>Para {mision.aventurero}</small></span>
    </div>;
    if (mision.estado === "disponible") return null;
    return <div className={`tablon-sello-estado tablon-sello-${mision.estado}`}>
        {mision.estado === "en_progreso"
            ? <img className="tablon-invocador" src={`/recursos/imagenes/invocador/${INVOCADORES[mision.asignado_a] || "programador"}.png`} alt="" draggable="false" />
            : <span className="tablon-lacre" aria-hidden="true">{mision.estado === "entregada" ? "✓" : "↻"}</span>}
        <span><strong>{ESTADOS[mision.estado] || mision.estado}</strong><small>{mision.aventurero}</small></span>
    </div>;
}

function TablonQuests({ cambiarPantalla, usuarioActivo }) {

    // =====================================================
    // USUARIO SELECCIONADO EN LA ENTRADA
    // =====================================================

    const USUARIO_ACTUAL = String(usuarioActivo || "").trim().toLowerCase();

    const [misiones, setMisiones] = useState([]);

    const [misionSeleccionadaId, setMisionSeleccionadaId] = useState(null);
    const misionSeleccionada = misiones.find(q => q.id === misionSeleccionadaId);
    const [bloqueoAbierto, setBloqueoAbierto] = useState(false);
    const dialogoBloqueo = useRef(null);

    const [cargando, setCargando] = useState(true);

    const [tomandoMision, setTomandoMision] = useState(false);

    const [error, setError] = useState("");
    const [alcance, setAlcance] = useState("roles");
    const actualizarRef = useRef(null);


    // =====================================================
    // CARGAR MISIONES
    // =====================================================

    useEffect(() => {
        let cancelado = false, consultando = false;
        const refrescar = async (manual = false) => {
            if (consultando || document.hidden) return;
            if (!USUARIO_ACTUAL) {
                setError("Selecciona un aventurero antes de abrir el tablón.");
                setCargando(false);
                return;
            }
            consultando = true;
            try {
                const datos = await misionesApi.disponibles(alcance);
                if (cancelado) return;
                const lista = Array.isArray(datos?.lista_misiones) ? datos.lista_misiones : [];
                setMisiones(anteriores => {
                    const prev = new Map(anteriores.map(q => [q.id, q]));
                    return lista.map(q => ({
                        ...q,
                        rotacion: prev.get(q.id)?.rotacion ?? (Math.random() * 8 - 4),
                        desbloqueoAnimado: prev.get(q.id)?.bloqueada && !q.bloqueada && q.estado === "disponible",
                    }));
                });
                setError("");
            } catch (e) {
                if (!cancelado && manual) setError(e.message || "No se pudieron cargar las Quests.");
            } finally {
                consultando = false;
                if (!cancelado) setCargando(false);
            }
        };
        actualizarRef.current = () => refrescar(true);
        refrescar(true);
        const intervalo = setInterval(refrescar, 30000);
        const enfocar = () => refrescar(false);
        window.addEventListener("focus", enfocar);
        document.addEventListener("visibilitychange", enfocar);
        return () => {
            cancelado = true;
            actualizarRef.current = null;
            clearInterval(intervalo);
            window.removeEventListener("focus", enfocar);
            document.removeEventListener("visibilitychange", enfocar);
        };
    }, [USUARIO_ACTUAL, alcance]);

    useEffect(() => {
        const d = dialogoBloqueo.current;
        if (bloqueoAbierto && misionSeleccionada && d && !d.open) d.showModal();
        else if ((!bloqueoAbierto || !misionSeleccionada) && d?.open) d.close();
    }, [bloqueoAbierto, misionSeleccionada]);

    const cambiarAlcance = (nuevo) => {
        if (nuevo === alcance) return;
        setCargando(true);
        setMisiones([]);
        setMisionSeleccionadaId(null);
        setBloqueoAbierto(false);
        setError("");
        setAlcance(nuevo);
    };

    const cargarMisiones = () => {
        // Reintenta la carga sin cambiar el usuario seleccionado.
        actualizarRef.current?.();
    };

    // =====================================================
    // SELECCIONAR MISIÓN
    // =====================================================

    const seleccionarMision = (mision) => {

        if (tomandoMision) return;

        setMisionSeleccionadaId(mision.id);
        setBloqueoAbierto(Boolean(mision.bloqueada));
    };


    // =====================================================
    // TOMAR MISIÓN
    // =====================================================

    const tomarMision = async () => {

        if (!misionSeleccionada) return;
        if (misionSeleccionada.es_propia) { cambiarPantalla("questActiva"); return; }
        if (!misionSeleccionada.puede_tomar) return;
        if (tomandoMision) return;

        if (!USUARIO_ACTUAL) {
            alert("No hay un usuario seleccionado.");
            return;
        }

        setTomandoMision(true);

        try {

            // La misión se registra en Django
            // a nombre del usuario seleccionado.

            await misionesApi.tomar(
                misionSeleccionada.id,
                USUARIO_ACTUAL
            );

            /*
                Conservamos la clave original para que
                QuestActiva.jsx siga funcionando.

                Cuando adaptemos QuestActiva.jsx,
                podremos separar el almacenamiento
                por usuario.
            */

            localStorage.setItem(
                "misionActivaId",
                String(misionSeleccionada.id)
            );

            cambiarPantalla("questActiva");

        } catch (error) {

            console.error(
                "Error al tomar la misión:",
                error
            );

            alert(
                error.message ||
                "No se pudo conectar con el servidor."
            );

            setTomandoMision(false);
            cargarMisiones();
        }
    };


    // =====================================================
    // VOLVER
    // =====================================================

    const regresar = () => {

        cambiarPantalla("taberna");
    };


    // =====================================================
    // UTILIDADES
    // =====================================================

    const obtenerEstrellas = (prioridad) => {

        /*
            Si la prioridad supera 5,
            visualmente mostramos 5 estrellas.
        */

        const prioridadSegura = Math.max(
            0,
            Math.min(
                5,
                Number(prioridad) || 0
            )
        );

        return (
            "★".repeat(prioridadSegura) +
            "☆".repeat(5 - prioridadSegura)
        );
    };


    const obtenerRoles = (roles) => {

        if (
            Array.isArray(roles) &&
            roles.length > 0
        ) {
            return roles.join(" o ");
        }

        return "Cualquiera";
    };


    const obtenerImagenPergamino = (mision) => {

        /*
            Rutas originales:

            /recursos/imagenes/quest/1.png
            /recursos/imagenes/quest/2.png
            etc.
        */

        const diseno = String(mision?.numero_pergamino || '1');

        // El servidor guarda el diseño elegido para esta quest.
        return `/recursos/imagenes/quest/${encodeURIComponent(diseno)}.png`;
    };


    // =====================================================
    // JSX
    // =====================================================

    return (

        <main className="tablon-quests">

            {/* =========================
                REGRESAR
            ========================= */}

            <button
                className="tablon-boton-regresar"
                onClick={regresar}
            >
                ← Regresar
            </button>


            {/* =========================
                TOMAR MISIÓN
            ========================= */}

            <button
                className="tablon-boton-tomar"
                onClick={tomarMision}
                disabled={
                    !misionSeleccionada || (!misionSeleccionada.puede_tomar && !misionSeleccionada.es_propia) ||
                    tomandoMision ||
                    !USUARIO_ACTUAL
                }
            >
                {tomandoMision
                    ? "Tomando Quest..."
                    : misionSeleccionada?.es_propia ? "Ver mis Quests"
                    : misionSeleccionada?.bloqueada ? "🔒 Quest bloqueada"
                    : misionSeleccionada && !misionSeleccionada.puede_tomar
                        ? misionSeleccionada.reservada ? "Reservada" : ESTADOS[misionSeleccionada.estado] || "No disponible"
                        : "Tomar misión"}
            </button>


            {/* =========================
                CONTENEDOR
            ========================= */}

            <button type="button" className="tablon-boton-actualizar gremio-boton" disabled={cargando || tomandoMision} onClick={cargarMisiones}>↻ Actualizar</button>

            <div className="tablon-filtro-alcance" role="group" aria-label="Quests visibles">
                <button type="button" aria-pressed={alcance === "roles"} disabled={tomandoMision} onClick={() => cambiarAlcance("roles")}>Mi rol</button>
                <button type="button" aria-pressed={alcance === "todas"} disabled={tomandoMision} onClick={() => cambiarAlcance("todas")}>Todo el gremio</button>
            </div>

            <div className="tablon-contenido">

                {/* =========================
                    CARGANDO
                ========================= */}

                {cargando && (

                    <p className="tablon-mensaje">
                        Cargando misiones...
                    </p>

                )}


                {/* =========================
                    ERROR
                ========================= */}

                {!cargando && error && (

                    <div className="tablon-error">

                        <p>{error}</p>

                        <button onClick={cargarMisiones}>
                            Intentar de nuevo
                        </button>

                    </div>

                )}


                {/* =========================
                    SIN QUESTS
                ========================= */}

                {!cargando &&
                    !error &&
                    misiones.length === 0 && (

                        <p className="tablon-mensaje">
                            No hay Quests para mostrar.
                        </p>

                    )}


                {/* =========================
                    LISTA DE QUESTS
                ========================= */}

                {!cargando &&
                    !error &&
                    misiones.map((mision) => {

                        const seleccionada =
                            misionSeleccionada?.id ===
                            mision.id;

                        const estrellas =
                            obtenerEstrellas(
                                mision.prioridad
                            );

                        /*
                            El backend devuelve:
                            roles_lista
                        */

                        const roles =
                            obtenerRoles(
                                mision.roles_lista
                            );

                        /*
                            El backend devuelve:
                            recompensa_puntos
                        */

                        const recompensa =
                            Number(
                                mision.recompensa_puntos
                            ) || 0;

                        const imagenPergamino =
                            obtenerImagenPergamino(
                                mision
                            );

                        return (

                            <div
                                key={mision.id}

                                className={
                                    `tablon-pergamino ${
                                        seleccionada
                                            ? "seleccionada"
                                            : ""
                                    } ${mision.bloqueada ? "tablon-pergamino-bloqueado" : ""} ${mision.reservada ? "tablon-pergamino-reservado" : ""} ${mision.estado !== "disponible" ? "tablon-pergamino-ocupado" : ""}`
                                }

                                data-pergamino={String(mision.numero_pergamino || "1").toLowerCase()}

                                style={{
                                    "--rotacion":
                                        `${mision.rotacion}deg`
                                }}

                                role="button"
                                tabIndex={0}
                                aria-pressed={seleccionada}
                                aria-label={`${mision.descripcion.split("\n")[0]}${mision.bloqueada ? " — bloqueada, ver requisitos" : ""}${mision.reservada ? ` — reservada para ${mision.aventurero}` : ESTADOS[mision.estado] ? ` — ${ESTADOS[mision.estado]}, ${mision.aventurero}` : ""}`}
                                onKeyDown={(e) => { if(e.key === "Enter" || e.key === " ") { e.preventDefault(); seleccionarMision(mision); } }}
                                onClick={() =>
                                    seleccionarMision(
                                        mision
                                    )
                                }
                            >

                                {/* =========================
                                    IMAGEN PERGAMINO
                                ========================= */}

                                <img
                                    src={imagenPergamino}
                                    alt="Pergamino de Misión"
                                    className="tablon-imagen-pergamino"
                                    draggable="false"
                                />


                                {/* =========================
                                    DATOS DE LA MISIÓN
                                ========================= */}

                                <SelloEstado mision={mision} />
                                <div className="tablon-datos-mision">

                                    {/* CATEGORÍA */}

                                    <div className="tablon-categoria">
                                        {mision.categoria}
                                    </div>


                                    {/* DESCRIPCIÓN */}

                                    <div className="tablon-descripcion">
                                        {mision.descripcion}
                                    </div>


                                    {/* DETALLES */}

                                    <div className="tablon-detalles">

                                        {/* PRIORIDAD */}

                                        <div className="tablon-prioridad">
                                            Prioridad{" "}
                                            {estrellas}
                                        </div>


                                        {/* RECOMPENSA */}

                                        <div className="tablon-recompensa">
                                            Recompensa{" "}
                                            {recompensa}{" "}
                                            {recompensa === 1
                                                ? "punto"
                                                : "puntos"}
                                        </div>


                                        {/* ROLES */}

                                        <div className="tablon-roles">
                                            Exclusivo{" "}
                                            {roles}
                                        </div>

                                    </div>

                                </div>
                                {(mision.bloqueada || mision.desbloqueoAnimado) && <div className={`tablon-cadenas ${mision.desbloqueoAnimado ? "tablon-cadenas-liberadas" : ""}`} aria-hidden="true">
                                    <div className="tablon-cadena-metal tablon-cadena-a">{Array.from({length: 16}, (_, i) => <span key={i}/>)}</div>
                                    <div className="tablon-cadena-metal tablon-cadena-b">{Array.from({length: 16}, (_, i) => <span key={i}/>)}</div>
                                    {mision.bloqueada ? <div className="tablon-sello-bloqueo">
                                        <strong>🔒 Bloqueada</strong>
                                        <small>{mision.bloqueantes.length} requisito(s) · Ver cadena</small>
                                    </div> : <div className="tablon-sello-bloqueo tablon-sello-liberado">✦ Desbloqueada</div>}
                                </div>}

                            </div>

                        );
                    })}

            </div>

            <dialog className="tablon-dialogo-bloqueo" ref={dialogoBloqueo} aria-labelledby="tablon-bloqueo-titulo" onCancel={e => { e.preventDefault(); setBloqueoAbierto(false); }}>
                {misionSeleccionada && <>
                    <h2 id="tablon-bloqueo-titulo">{misionSeleccionada.bloqueada ? "🔒 Quest bloqueada" : "Quest desbloqueada"}</h2>
                    <p className="tablon-bloqueo-descripcion">{misionSeleccionada.descripcion.split("\n")[0]}</p>
                    {misionSeleccionada.bloqueada
                        ? <p>Estas misiones necesitan la aprobación de Kaiser antes de que puedas tomarla.</p>
                        : <p>Todos los requisitos fueron aprobados. Ya puedes tomar esta Quest si sigue disponible para ti.</p>}
                    <ul className="tablon-lista-requisitos">
                        {(misionSeleccionada.prerrequisitos || []).map(q => <li key={q.id} className={q.estado === "completada" ? "requisito-aprobado" : ""}>
                            <strong>{q.estado === "completada" ? "✓" : "🔗"} #{q.id} · {q.descripcion}</strong>
                            <span>{q.bloqueada ? "Bloqueada por requisitos previos" : ({ disponible: "Disponible", en_progreso: "En progreso", entregada: "Pendiente de revisión", rechazada: "Requiere correcciones", completada: "Aprobada" })[q.estado] || q.estado}</span>
                            <small>{q.aventurero ? `${q.estado === "disponible" ? "Reservada para" : "Responsable"}: ${q.aventurero}` : "Sin responsable asignado"}{!q.publicada && q.estado !== "completada" && q.estado === "disponible" ? " · Fuera de la etapa activa" : ""}</small>
                        </li>)}
                    </ul>
                    {(misionSeleccionada.bloqueantes_raiz || []).some(q => !(misionSeleccionada.bloqueantes || []).some(p => p.id === q.id)) && <>
                        <h3>Al comienzo de la cadena</h3>
                        <ul className="tablon-lista-requisitos">{misionSeleccionada.bloqueantes_raiz.map(q => <li key={q.id}>
                            <strong>#{q.id} · {q.descripcion}</strong><small>{q.aventurero || "Sin responsable"} · {({ disponible: "Disponible", en_progreso: "En progreso", entregada: "Por revisar", rechazada: "Por corregir" })[q.estado] || q.estado}</small>
                        </li>)}</ul>
                    </>}
                    <button className="gremio-boton gremio-boton-principal" type="button" onClick={() => setBloqueoAbierto(false)}>Cerrar</button>
                </>}
            </dialog>
        </main>
    );
}


export default TablonQuests;
