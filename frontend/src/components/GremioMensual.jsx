import { useEffect, useState } from "react";
import { proyectoApi } from "../api/client";
import "./GremioMensual.css";

const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
function Retrato({ persona, clase = "" }) {
    return <img className={clase} src={`/recursos/imagenes/podio/${persona.usuario}.png`} alt="" />;
}
export default function GremioMensual({ volver }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState("");
    const [intento, setIntento] = useState(0);
    useEffect(() => {
        let vigente = true;
        proyectoApi.rankingMensual().then(r => { if(vigente) setDatos(r); }).catch(e => { if(vigente) setError(e.message || "No se pudo cargar el ranking."); });
        return () => { vigente = false; };
    }, [intento]);
    const ranking = datos?.ranking || [];
    const mes = datos ? MESES[datos.mes - 1] : "";
    const lideres = ranking.filter(p => p.posicion === 1 && p.puntos > 0);
    const destacados = ranking.filter(p => p.puntos > 0).slice(0,3);
    const total = ranking.reduce((a,p)=>a+p.puntos,0);
    const quests = ranking.reduce((a,p)=>a+p.misiones_completadas,0);
    return <main className="honor-sala">
        <button className="gremio-boton" onClick={volver}>← Volver a la taberna</button>
        <header className="honor-cabecera"><span aria-hidden="true">⚜</span><h1>Salón de honor</h1>{datos && <p>{mes} de {datos.anio}</p>}</header>
        {!datos && !error && <p role="status" className="honor-mensaje">Consultando los registros del gremio…</p>}
        {error && <div className="honor-mensaje" role="alert">{error}<button className="gremio-boton" onClick={()=>{setError("");setIntento(i=>i+1);}}>Reintentar</button></div>}
        {datos && <div className={`honor-contenido${datos.premio ? "" : " sin-premio"}`}>
            <section className="honor-tablero">
                <h2>Campeones del mes</h2>
                <div className="honor-podio">
                    {destacados.length ? destacados.map((p,i)=><article key={p.usuario} className={`honor-campeon honor-lugar-${i+1}`}>
                        <span className="honor-medalla" aria-label={`Puesto ${p.posicion}`}>{p.posicion === 1 ? "♛" : p.posicion === 2 ? "Ⅱ" : "Ⅲ"}</span>
                        <Retrato persona={p} clase="honor-retrato" />
                        <h3>{p.nombre}</h3><strong>{p.puntos} pts</strong><small>{p.misiones_completadas} Quests aprobadas</small>
                    </article>) : <p className="honor-sin-lider">El salón espera a sus primeros campeones. Aún no hay puntos aprobados este mes.</p>}
                </div>
                {lideres.length>1 && <p className="honor-empate">Empate en primer lugar: {lideres.map(p=>p.nombre).join(", ")}</p>}
                <h2>Clasificación mensual</h2>
                <table className="honor-tabla"><thead><tr><th scope="col">Puesto</th><th scope="col">Aventurero</th><th scope="col">Quests</th><th scope="col">Pts</th></tr></thead>
                <tbody>{ranking.map(p=><tr key={p.usuario} className={p.posicion===1&&p.puntos>0?"honor-primero":""}><td>{p.puntos>0?p.posicion:"—"}</td><th scope="row"><div><Retrato persona={p}/><span>{p.nombre}</span></div></th><td>{p.misiones_completadas}</td><td><strong>{p.puntos}</strong></td></tr>)}</tbody></table>
                <div className="honor-resumen"><div><strong>{total}</strong><span>Puntos del gremio</span></div><div><strong>{quests}</strong><span>Quests aprobadas</span></div></div>
                <p className="honor-nota">Solo cuentan las Quests aprobadas este mes, según la hora de Chile. El historial completo se conserva.</p>
            </section>
            {datos.premio && <aside className="honor-recompensa"><span className="honor-sello" aria-hidden="true">⚜</span><h2>Recompensa del mes</h2><div className="honor-cofre" aria-hidden="true"><span /></div><strong>{datos.premio.descripcion}</strong><p>Para quien consiga más puntos al finalizar el mes.</p><div className="honor-fecha">{Number(datos.premio.fecha.slice(-2))} de {mes}</div><p>El vencedor se conocerá al cierre del mes.</p></aside>}
        </div>}
    </main>;
}
