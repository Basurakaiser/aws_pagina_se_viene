import { useEffect, useState } from "react";
import { PERSONAJES } from "./NPC/personajes";
import { proyectoApi } from "../api/client";
import AvisoQuests from "./AvisoQuests";
import NotificacionesGremio from "./NotificacionesGremio";
import "./TabernaMovil.css";
const SALAS = [
    {n:1, nombre:"Salón principal", fondo:"taberna1.webp", miembros:["kaiser","ruoye","yurishin"]},
    {n:2, nombre:"Sala de músicos y escritores", fondo:"taberna2.webp", miembros:["kano","walalan","bentron","vicho"]},
    {n:3, nombre:"Registro del gremio", fondo:"taberna3.png", miembros:[]},
    {n:4, nombre:"Piso superior", fondo:"taberna4.png", miembros:["lea","firitoz"]},
];
function Registro() {
    const [ranking,setRanking]=useState(null), [etapa,setEtapa]=useState(null), [error,setError]=useState(""), [intento,setIntento]=useState(0);
    useEffect(()=>{
        let vigente=true;
        Promise.all([proyectoApi.ranking(),proyectoApi.dashboard()]).then(([r,d])=>{
            if(vigente){setRanking(r.ranking || []);setEtapa(d.etapa_activa);}
        }).catch(e=>{if(vigente)setError(e.message || "No se pudo cargar el registro.");});
        return ()=>{vigente=false;};
    },[intento]);
    if(error)return <div role="alert">{error}<button className="gremio-boton" onClick={()=>{setError("");setIntento(i=>i+1);}}>Reintentar</button></div>;
    if(!ranking)return <p role="status">Cargando registro…</p>;
    return <section className="taberna-movil-registro"><h2>Clasificación histórica</h2>
        <ol>{ranking.map(p=><li key={p.usuario}><span>{p.nombre}</span><strong title={`${p.puntos_quests ?? p.puntos} pts de Quests · ${p.puntos_mascotas || 0} pts de mascota`}>{p.puntos} pts{p.puntos_mascotas>0 ? ` (♥ ${p.puntos_mascotas})` : ""}</strong></li>)}</ol>
        <h2>Progreso del proyecto</h2>
        {etapa ? <><h3>{etapa.nombre || `Etapa ${etapa.numero}`}</h3><label>Progreso general: {etapa.progreso}%<progress value={Number(etapa.progreso)||0} max="100"/></label>
        {(etapa.categorias || []).map(c=><label key={c.id}>{c.nombre} · {c.progreso}%<progress value={Number(c.progreso)||0} max="100"/></label>)}</> : <p>No hay una etapa activa.</p>}
    </section>;
}
export default function TabernaMovil({ cambiarPantalla, abrirNPC, salaInicial, setSalaGuardada, usuarioActivo, regresandoDesdeQuest, terminarRegresoQuest }) {
    const sala = SALAS.find(s=>s.n===salaInicial) || SALAS[0];
    useEffect(()=>{if(regresandoDesdeQuest) terminarRegresoQuest();},[regresandoDesdeQuest,terminarRegresoQuest]);
    return <main className="taberna-movil" style={{backgroundImage:`linear-gradient(#1d1109b5,#1a0e08e8),url("/recursos/imagenes/${sala.fondo}")`}}>
        <header className="taberna-movil-cabecera"><div><h1>La taberna</h1><p>{PERSONAJES[usuarioActivo]?.nombre || usuarioActivo}</p></div><button className="gremio-boton" onClick={()=>cambiarPantalla("entrada")}>Salir</button></header>
        <AvisoQuests usuarioActivo={usuarioActivo} abrir={()=>cambiarPantalla("questActiva")}/>
        <nav className="taberna-movil-acciones" aria-label="Menú del gremio">
            <button className="gremio-boton" onClick={()=>cambiarPantalla("gremioMensual")}>♛ Salón de honor</button>
            <button className="gremio-boton" onClick={()=>cambiarPantalla("questActiva")}>📜 Mis Quests</button>
            <button className="gremio-boton" onClick={()=>cambiarPantalla("tablon")}>Tablón de Quests</button>
            <button className="gremio-boton" onClick={()=>cambiarPantalla("miPersonaje")}>Mi personaje</button>
            <button className="gremio-boton" onClick={()=>cambiarPantalla("refugioMascotas")}>♧ Refugio de criaturas</button>
            <NotificacionesGremio key={usuarioActivo} usuarioActivo={usuarioActivo} />
            {usuarioActivo === "kaiser" && <button className="gremio-boton gremio-boton-principal" onClick={()=>cambiarPantalla("centroMando")}>Centro de mando</button>}
        </nav>
        <nav className="taberna-movil-salas" aria-label="Salas de la taberna">{SALAS.map(s=><button key={s.n} aria-current={s.n===sala.n?"page":undefined} className="gremio-boton" onClick={()=>setSalaGuardada(s.n)}>{s.n===1?"Salón":s.n===2?"Compañeros":s.n===3?"Registro":"Piso superior"}</button>)}</nav>
        <h2>{sala.nombre}</h2>
        {sala.n===3 ? <Registro/> : <div className="taberna-movil-personajes">{sala.miembros.map(id=>{
            const p=PERSONAJES[id];return <button key={id} className="taberna-movil-npc" onClick={()=>id===usuarioActivo?cambiarPantalla("miPersonaje"):abrirNPC(id,sala.n)}>
                <img src={p.imagenTaberna} alt=""/><strong>{p.nombre}</strong><small>{p.rol}</small><span>{id===usuarioActivo?"Editar personaje":"Conversar →"}</span>
            </button>;
        })}</div>}
    </main>;
}
