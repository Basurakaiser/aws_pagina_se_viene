import { useEffect, useState } from "react";
import { proyectoApi } from "../api/client";
import "./GremioMensual.css";

const MESES = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function GremioMensual({ volver }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState("");
    const [intento, setIntento] = useState(0);

    useEffect(() => {
        let vigente = true;
        proyectoApi.rankingMensual()
            .then((respuesta) => {
                if (vigente) setDatos(respuesta);
            })
            .catch((err) => {
                if (vigente) setError(err.message || "No se pudo cargar el ranking.");
            });
        return () => { vigente = false; };
    }, [intento]);

    const ranking = datos?.ranking ?? [];
    const mes = datos ? MESES[datos.mes - 1] : "";
    const lideres = ranking.filter((persona) => persona.posicion === 1 && persona.puntos > 0);
    const totalPuntos = ranking.reduce((total, persona) => total + persona.puntos, 0);
    const totalQuests = ranking.reduce((total, persona) => total + persona.misiones_completadas, 0);

    return (
        <main className="gremio-mensual">
            <section className="gremio-mensual-panel">
                <header className="gremio-mensual-cabecera">
                    <button type="button" className="gremio-mensual-volver" onClick={volver}>
                        ← Volver a la taberna
                    </button>
                    <h1>Estadísticas del gremio</h1>
                    {datos && <p className="gremio-mensual-periodo">{mes} de {datos.anio}</p>}
                </header>

                {!datos && !error && <p role="status">Cargando estadísticas del gremio…</p>}
                {error && (
                    <div role="alert" className="gremio-mensual-error">
                        <p>{error}</p>
                        <button type="button" onClick={() => {
                            setError("");
                            setDatos(null);
                            setIntento((n) => n + 1);
                        }}>Reintentar</button>
                    </div>
                )}

                {datos && (
                    <>
                        <div className="gremio-mensual-resumen">
                            <div className="gremio-mensual-lider">
                                <span>Liderazgo del mes</span>
                                <strong>{lideres.length ? lideres.map((p) => p.nombre).join(" / ") : "Sin líder todavía"}</strong>
                                {lideres.length > 0 && <small>{lideres[0].puntos} puntos{lideres.length > 1 ? " · Empate" : ""}</small>}
                            </div>
                            <div><span>Puntos del gremio</span><strong>{totalPuntos}</strong></div>
                            <div><span>Quests aprobadas</span><strong>{totalQuests}</strong></div>
                        </div>

                        {datos.premio && (
                            <aside className="gremio-mensual-premio">
                                <div className="gremio-mensual-premio-icono" aria-hidden="true">🎁</div>
                                <div>
                                    <h2>Recompensa · {Number(datos.premio.fecha.slice(-2))} de {mes}</h2>
                                    <strong>{datos.premio.descripcion}</strong>
                                    <p>Para quien consiga más puntos al finalizar el mes.</p>
                                </div>
                            </aside>
                        )}

                        <h2 className="gremio-mensual-titulo-ranking">Clasificación mensual</h2>
                        <table className="gremio-mensual-tabla">
                            <thead>
                                <tr>
                                    <th scope="col">Puesto</th>
                                    <th scope="col">Aventurero</th>
                                    <th scope="col">Quests</th>
                                    <th scope="col">Puntos</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ranking.map((persona) => (
                                    <tr key={persona.usuario} className={persona.posicion === 1 && persona.puntos > 0 ? "gremio-mensual-primero" : ""}>
                                        <td>{persona.puntos > 0 ? persona.posicion : "—"}</td>
                                        <th scope="row">
                                            <img src={`/recursos/imagenes/podio/${persona.usuario}.png`} alt="" loading="lazy" />
                                            {persona.nombre}
                                        </th>
                                        <td>{persona.misiones_completadas}</td>
                                        <td><strong>{persona.puntos}</strong></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <p className="gremio-mensual-nota">Solo cuentan las Quests aprobadas durante este mes, según la hora de Chile. Los puntos históricos se conservan.</p>
                    </>
                )}
            </section>
        </main>
    );
}

export default GremioMensual;
