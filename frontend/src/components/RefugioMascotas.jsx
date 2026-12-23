import { useEffect, useState } from "react";
import { mascotasApi } from "../api/client";
import "./RefugioMascotas.css";

const ETAPAS = ["huevo", "cria", "juvenil", "adulto"];
const NOM_ETAPAS = { huevo: "Huevo", cria: "Cría", juvenil: "Juvenil", adulto: "Adulto" };
const METAS = { huevo: 3, cria: 14, juvenil: 30, adulto: 30 };
const DIAS = ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sá"];
const nombreMiembro = id => id ? id[0].toUpperCase() + id.slice(1) : "";
const dia = fecha => DIAS[new Date(fecha + "T12:00:00").getDay()];

function Arte({ mascota, clase = "", reaccion = "" }) {
    let i = Number(mascota.atlas);
    if (!Number.isInteger(i) || i < 0 || i > 8) i = 0;
    const fase = ETAPAS.includes(mascota.etapa) ? mascota.etapa : "huevo";
    return <div className={`refugio-retrato ${clase} ${reaccion ? "refugio-" + reaccion : ""} ${fase === "huevo" ? "refugio-huevo-arte" : "refugio-criatura-arte"}`}
        role="img" aria-label={fase === "huevo" ? "Huevo misterioso" : mascota.especie}
        style={{backgroundImage:`url("/recursos/imagenes/mascotas/${fase}.webp")`,backgroundPosition:`${i % 3 * 50}% ${Math.floor(i / 3) * 50}%`}} />;
}

function Registro({ activo }) {
    const [datos,setDatos] = useState(null), [error,setError] = useState(""), [intento,setIntento] = useState(0);
    useEffect(()=>{
        if (!activo) return;
        let vigente = true;
        mascotasApi.registro().then(r=>{if(vigente)setDatos(r);}).catch(e=>{if(vigente)setError(e.message);});
        return ()=>{vigente=false;};
    },[activo,intento]);
    if(!activo)return null;
    return <section className="refugio-registro">
        <header><div><h2>Registro del refugio</h2><p>Una especie por integrante. Las adopciones no se pueden repetir.</p></div>
            <button className="gremio-boton" onClick={()=>{setError("");setIntento(i=>i+1);}}>↻ Actualizar</button></header>
        {error && <p role="alert">{error}</p>}
        {!datos && !error && <p role="status">Consultando adopciones…</p>}
        {datos && <>
            <div className="refugio-resumen"><div><b>{datos.mascotas.length}/{datos.integrantes.length}</b><small>Adopciones</small></div>
                <div><b>{datos.especies_disponibles}</b><small>Huevos disponibles</small></div>
                <div><b>{datos.mascotas.reduce((s,m)=>s+m.premios,0)}</b><small>Puntos de mascota</small></div></div>
            <div className="refugio-lista">{datos.integrantes.map(id=>{
                const m=datos.mascotas.find(q=>q.propietario===id);
                return <article key={id}>{m ? <Arte clase="refugio-mini" mascota={m}/> : <span className="refugio-mini-vacio" aria-hidden="true">?</span>}
                    <div><h3>{nombreMiembro(id)}</h3><p>{m ? (m.nombre || m.especie || "Huevo misterioso") : "Sin compañero"}</p>
                    {m && <small>{NOM_ETAPAS[m.etapa]} · {m.dias_cuidado} días · {m.cuidada_hoy ? "Cuidado hoy" : "Pendiente hoy"} · {m.premios} pts</small>}</div>
                </article>;
            })}</div>
        </>}
    </section>;
}

export default function RefugioMascotas({ usuarioActivo, volver, inicioRegistro=false }) {
    const [datos,setDatos] = useState(null), [error,setError] = useState(""), [mensaje,setMensaje] = useState("");
    const [ocupado,setOcupado] = useState(false), [intento,setIntento] = useState(0), [nombre,setNombre] = useState("");
    const [vista,setVista] = useState(inicioRegistro ? "registro" : "compañero");
    const [reaccion,setReaccion] = useState("");
    const [efecto,setEfecto] = useState(0);
    useEffect(()=>{
        let vigente=true;
        mascotasApi.obtener().then(r=>{if(vigente){setDatos(r);setNombre(r.mascota?.nombre || "");setError("");}}).catch(e=>{if(vigente)setError(e.message);});
        return ()=>{vigente=false;};
    },[intento,usuarioActivo]);
    useEffect(()=>{
        if(!reaccion)return;
        const t=setTimeout(()=>setReaccion(""),850);
        return ()=>clearTimeout(t);
    },[reaccion,efecto]);
    const animar = tipo => {setReaccion(tipo);setEfecto(e=>e+1);};
    const accion = async tipo => {
        if(ocupado)return;
        setError("");setMensaje("");setOcupado(true);
        try {
            const r=await (tipo==="adoptar" ? mascotasApi.adoptar() : tipo==="cuidar" ? mascotasApi.cuidar() : mascotasApi.nombrar(nombre.trim()));
            setDatos(d=>({...d,mascota:r.mascota}));
            if(tipo==="adoptar"){setNombre(r.mascota.nombre || "");setMensaje("¡El destino eligió tu compañero!");animar("feliz");}
            else if(tipo==="cuidar"){
                animar("feliz");
                setMensaje(r.premio_nuevo ? "¡Siete días de cuidado! Ganaste 1 punto de mascota." : r.cuidado_nuevo ? "¡Cuidado registrado!" : "Ya cuidaste a tu compañero hoy.");
            }else setMensaje("Nombre guardado.");
        }catch(e){setError(e.message);}finally{setOcupado(false);}
    };
    const m=datos?.mascota;
    const progreso=m ? Math.min(100,m.dias_cuidado / METAS[m.etapa]*100) : 0;
    const huevo=m?.etapa==="huevo";
    return <main className="refugio">
        <header className="refugio-cabecera">
            <button type="button" className="gremio-boton" onClick={volver}>← Volver</button>
            <div><p>Gremio · Continente Oscuro</p><h1>Refugio de criaturas</h1></div>
            <span className="refugio-nombre">{nombreMiembro(usuarioActivo)}</span>
        </header>
        {usuarioActivo==="kaiser" && <nav className="refugio-tabs" aria-label="Refugio">
            <button className="gremio-boton" aria-pressed={vista==="compañero"} onClick={()=>setVista("compañero")}>Mi compañero</button>
            <button className="gremio-boton" aria-pressed={vista==="registro"} onClick={()=>setVista("registro")}>Registro del gremio</button>
        </nav>}
        {vista==="registro" ? <Registro activo/> : <section className="refugio-pantalla">
            {error && <div role="alert" className="refugio-mensaje error">{error}<button className="gremio-boton" onClick={()=>{setError("");setIntento(i=>i+1);}}>↻ Actualizar</button></div>}
            {mensaje && <p role="status" className="refugio-mensaje">{mensaje}</p>}
            {!datos && !error && <p role="status" className="refugio-mensaje">Abriendo el refugio…</p>}
            {datos && !m && <article className="refugio-adopcion">
                <div className="refugio-caja-huevos" aria-hidden="true">{[0,4,7].map(i=><Arte key={i} mascota={{atlas:i,etapa:"huevo"}} />)}</div>
                <h2>Tu compañero te espera</h2>
                <p>El gremio te asignará al azar un huevo de una especie que ningún integrante tenga todavía. Solo recibirás uno y la adopción será permanente.</p>
                <p className="refugio-detalle">{datos.adopciones_disponibles} especies disponibles · Todas tienen las mismas recompensas.</p>
                <button type="button" className="gremio-boton gremio-boton-principal" disabled={ocupado || !datos.adopciones_disponibles} onClick={()=>accion("adoptar")}>{ocupado?"Asignando…":"Recibir mi huevo"}</button>
            </article>}
            {m && <div className="refugio-contenido">
                <article className="refugio-visor">
                    <header><div><p>{NOM_ETAPAS[m.etapa]} · {m.dias_cuidado} días de cuidado</p><h2>{m.nombre || m.especie || "Huevo misterioso"}</h2></div>
                        <span className={`refugio-estado ${m.cuidada_hoy?"ok":""}`}>{m.cuidada_hoy ? "♥ Cuidado hoy" : huevo ? "Necesita calor" : "Tiene apetito"}</span></header>
                    <div className={`refugio-habitat ${huevo?"refugio-incubadora":""}`}>
                        <div className="refugio-luz" aria-hidden="true"/>
                        <Arte key={efecto} mascota={m} reaccion={reaccion}/>
                        {reaccion && <span className="refugio-corazon" aria-hidden="true">♥</span>}
                    </div>
                    <div className="refugio-acciones">
                        <button className="gremio-boton gremio-boton-principal" disabled={ocupado || m.cuidada_hoy} onClick={()=>accion("cuidar")}>{m.cuidada_hoy ? "✓ Cuidado registrado" : huevo ? "♨ Incubar huevo" : "✦ Alimentar"}</button>
                        <button className="gremio-boton" onClick={()=>{animar("feliz");setMensaje(huevo?"El huevo responde a tu cariño.":"¡Tu compañero disfrutó la caricia!");}}>{huevo?"♥ Acariciar huevo":"♥ Acariciar"}</button>
                    </div>
                    <p className="refugio-detalle">{huevo ? "Con tres días de cuidado, descubrirás qué criatura hay dentro." : m.descripcion}</p>
                    {!huevo && <p className="refugio-detalle"><b>Cuidado:</b> {m.alimento}</p>}
                    <form className="refugio-nombrar" onSubmit={e=>{e.preventDefault();accion("nombre");}}>
                        <label htmlFor="nombre-compañero">Nombre de tu compañero</label>
                        <div><input id="nombre-compañero" value={nombre} onChange={e=>setNombre(e.target.value)} maxLength={32} placeholder="Elige un nombre" required />
                        <button className="gremio-boton" disabled={ocupado || !nombre.trim() || nombre.trim()===m.nombre}>Guardar</button></div>
                    </form>
                </article>
                <aside className="refugio-datos">
                    <section><h3>Crecimiento</h3><div className="refugio-progreso-label"><b>{NOM_ETAPAS[m.etapa]}</b><span>{m.etapa==="adulto"?"Completado":`${m.dias_cuidado}/${METAS[m.etapa]} días`}</span></div>
                        <progress max={100} value={progreso} aria-label="Progreso de crecimiento"/>
                        <ol className="refugio-etapas">{ETAPAS.map((e,i)=><li key={e} className={i<=ETAPAS.indexOf(m.etapa)?"alcanzada":""}>{NOM_ETAPAS[e]} <small>{[0,3,14,30][i]} días</small></li>)}</ol>
                    </section>
                    <section><h3>Cuidados semanales</h3><div className="refugio-semana">{m.semana.map(d=><div key={d.fecha} title={d.fecha}><span>{dia(d.fecha)}</span><b className={d.cuidada?"hecho":""} aria-label={d.fecha + (d.cuidada ? ": cuidado" : ": no cuidado")}>{d.cuidada?"✓":"·"}</b></div>)}</div>
                        <p className="refugio-ritmo"><b>{m.premio_hoy ? "¡Premio conseguido!" : `${m.avance_semana}/7 días hacia el próximo punto`}</b></p>
                        <p className="refugio-detalle">Cuida a tu compañero durante siete días consecutivos para ganar 1 punto. Si olvidas un día, la criatura conserva su crecimiento. El día cambia a medianoche de Chile.</p>
                    </section>
                    <section><h3>Puntos de compañero</h3><strong className="refugio-puntos">{m.premios} pts</strong><p className="refugio-detalle">Se registran en el total histórico, separados de los puntos de Quests. No afectan el premio mensual.</p></section>
                </aside>
            </div>}
        </section>}
    </main>;
}
