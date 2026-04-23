import { useState } from 'react'
import { S, uid, GIORNI, GIORNI_SHORT, TIPI_EVENTO } from '../lib/constants.js'

const GRADI = {
  preferibile:    { label:'Preferibile',     colore:'#16a34a', bg:'#dcfce7', border:'#86efac', short:'P' },
  disponibile:    { label:'Disponibile',     colore:'#2563eb', bg:'#dbeafe', border:'#93c5fd', short:'D' },
  non_disponibile:{ label:'Non disponibile', colore:'#dc2626', bg:'#fee2e2', border:'#fca5a5', short:'✕' },
  non_impostato:  { label:'Non impostato',   colore:'#9ca3af', bg:'#f9fafb', border:'#e5e7eb', short:''  },
}

function generaFasce(orarioInizio, orarioFine, pausaInizio, pausaFine, unitaMinuti) {
  const fasce = []
  const toMin = t => { const [h,m]=t.split(':').map(Number); return h*60+m }
  const toStr = m => `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`
  let cur = toMin(orarioInizio||'08:00')
  const fine = toMin(orarioFine||'17:00')
  const pInizio = pausaInizio ? toMin(pausaInizio) : null
  const pFine   = pausaFine   ? toMin(pausaFine)   : null
  const unita   = unitaMinuti || 60
  while (cur < fine) {
    if (pInizio && pFine && cur >= pInizio && cur < pFine) { cur += unita; continue }
    fasce.push(toStr(cur)); cur += unita
  }
  return fasce
}

function chiaveDisp(giorno, fascia) { return `${giorno}__${fascia}` }

// ─────────────────────────────────────────────
// MODULO 3 — Disponibilità e Vincoli
// Props: db, update, notify
// ─────────────────────────────────────────────
export default function Modulo3({ db, update, notify }) {
  const [tab, setTab] = useState('disponibilita')
  const tabs = [
    { id:'disponibilita',    label:'🗓 Disponibilità Docenti' },
    { id:'vincoli_periodici',label:'⛔ Vincoli Periodici' },
    { id:'calendario',       label:'📅 Calendario Classi' },
    { id:'pedagogici',       label:'📐 Vincoli Pedagogici' },
  ]
  return (
    <div>
      <div style={S.nav}>
        {tabs.map(t => <button key={t.id} style={S.navBtn(tab === t.id)} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>
      <div style={S.page}>
        {tab==='disponibilita'     && <TabDisponibilita     db={db} update={update} notify={notify} />}
        {tab==='vincoli_periodici' && <TabVincoliPeriodici  db={db} update={update} notify={notify} />}
        {tab==='calendario'        && <TabCalendarioClassi  db={db} update={update} notify={notify} />}
        {tab==='pedagogici'        && <TabVincoliPedagogici db={db} update={update} notify={notify} />}
      </div>
    </div>
  )
}


// ─────────────────────────────────────────────
// TAB 1: DISPONIBILITÀ DOCENTI
// ─────────────────────────────────────────────
function TabDisponibilita({ db, update, notify }) {
  const [docenteId, setDocenteId] = useState("");
  const [sedeId, setSedeId]       = useState("");
  const [modalita, setModalita]   = useState("click"); // click | trascina
  const [gradoAttivo, setGradoAttivo] = useState("preferibile");
  const [mostraLeggenda, setMostraLeggenda] = useState(true);

  const docente = db.docenti?.find(d => d.id === docenteId);

  // Ricava la sede rilevante per la griglia:
  // se il docente opera su più sedi, permetti di scegliere quale sede usare per l'orario
  const sediDocente = docente ? (db.sedi||[]).filter(s => docente.sediIds?.includes(s.id)) : [];
  const sedeGriglia = sediDocente.find(s => s.id === sedeId) || sediDocente[0] || null;

  // Genera le fasce orarie dalla sede
  const fasce = sedeGriglia
    ? generaFasce(sedeGriglia.orarioInizio, sedeGriglia.orarioFine, sedeGriglia.pausaInizio, sedeGriglia.pausaFine, sedeGriglia.unitaMinuti)
    : [];

  // Giorni attivi della sede
  const giorniSede = sedeGriglia
    ? GIORNI.filter(g => sedeGriglia.giorni?.includes(g))
    : GIORNI.filter(g => g !== "Sabato");

  const dispDocente = (db.disponibilita||{})[docenteId] || {};

  function getGrado(giorno, fascia) {
    return dispDocente[chiaveDisp(giorno, fascia)] || "non_impostato";
  }

  function setGrado(giorno, fascia, grado) {
    const corrente = getGrado(giorno, fascia);
    const nuovoGrado = corrente === grado ? "non_impostato" : grado;
    const nuovaDisp = {
      ...(db.disponibilita||{}),
      [docenteId]: {
        ...dispDocente,
        [chiaveDisp(giorno, fascia)]: nuovoGrado,
      }
    };
    update("disponibilita", nuovaDisp);
  }

  function impostaTuttoGiorno(giorno, grado) {
    const updates = {};
    fasce.forEach(f => { updates[chiaveDisp(giorno, f)] = grado; });
    const nuovaDisp = {
      ...(db.disponibilita||{}),
      [docenteId]: { ...dispDocente, ...updates }
    };
    update("disponibilita", nuovaDisp);
  }

  function impostaTuttaFascia(fascia, grado) {
    const updates = {};
    giorniSede.forEach(g => { updates[chiaveDisp(g, fascia)] = grado; });
    const nuovaDisp = {
      ...(db.disponibilita||{}),
      [docenteId]: { ...dispDocente, ...updates }
    };
    update("disponibilita", nuovaDisp);
  }

  function resetTutto() {
    const nuovaDisp = { ...(db.disponibilita||{}), [docenteId]: {} };
    update("disponibilita", nuovaDisp);
    notify("Disponibilità azzerata.");
  }

  function impostaTutto(grado) {
    const updates = {};
    giorniSede.forEach(g => fasce.forEach(f => { updates[chiaveDisp(g, f)] = grado; }));
    const nuovaDisp = { ...(db.disponibilita||{}), [docenteId]: { ...dispDocente, ...updates } };
    update("disponibilita", nuovaDisp);
    notify(`Tutti gli slot impostati come: ${GRADI[grado].label}`);
  }

  // Statistiche
  const totaleSlot = giorniSede.length * fasce.length;
  const conteggi = { preferibile:0, disponibile:0, non_disponibile:0, non_impostato:0 };
  giorniSede.forEach(g => fasce.forEach(f => {
    const gr = getGrado(g, f);
    conteggi[gr] = (conteggi[gr]||0) + 1;
  }));

  // Stato di compilazione di tutti i docenti
  const riepilogoDocenti = (db.docenti||[]).map(d => {
    const disp = (db.disponibilita||{})[d.id] || {};
    const compilati = Object.keys(disp).filter(k => disp[k] !== "non_impostato").length;
    return { ...d, compilati };
  });

  if (!docenteId) {
    return (
      <div>
        <div style={S.card}>
          <div style={S.h2}>🗓 Disponibilità Docenti</div>
          <p style={{ fontSize:13, color:"#6b7280", marginBottom:16 }}>
            Seleziona un docente per compilare la sua griglia di disponibilità settimanale.
            Ogni fascia oraria può essere impostata su tre gradi: <strong>Preferibile</strong>, <strong>Disponibile</strong>, <strong>Non disponibile</strong>.
          </p>
          <div style={S.row}>
            <div style={S.col(2)}>
              <label style={S.label}>Seleziona docente</label>
              <select style={S.select} value={docenteId} onChange={e => setDocenteId(e.target.value)}>
                <option value="">— Scegli un docente —</option>
                {(db.docenti||[]).map(d => (
                  <option key={d.id} value={d.id}>{d.cognome} {d.nome} ({d.tipo})</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Riepilogo stato compilazione */}
        <div style={S.card}>
          <div style={S.h2}>Stato compilazione disponibilità</div>
          {riepilogoDocenti.length === 0
            ? <div style={S.empty}>Nessun docente inserito nel Modulo 2.</div>
            : <table style={S.table}>
                <thead>
                  <tr>
                    <th style={S.th}>Docente</th>
                    <th style={S.th}>Tipo</th>
                    <th style={S.th}>Sedi</th>
                    <th style={S.th}>Slot compilati</th>
                    <th style={S.th}>Azioni</th>
                  </tr>
                </thead>
                <tbody>
                  {riepilogoDocenti.map(d => (
                    <tr key={d.id}>
                      <td style={S.td}><strong>{d.cognome} {d.nome}</strong></td>
                      <td style={S.td}><span style={S.badge(d.tipo==="interno"?"blue":"yellow")}>{d.tipo}</span></td>
                      <td style={S.td}>{(d.sediIds||[]).map(id => db.sedi?.find(s=>s.id===id)?.nome||id).join(", ")}</td>
                      <td style={S.td}>
                        <span style={S.badge(d.compilati>0?"green":"")}>{d.compilati} slot</span>
                      </td>
                      <td style={S.td}>
                        <button style={S.btn("primary")} onClick={() => setDocenteId(d.id)}>
                          {d.compilati > 0 ? "✏️ Modifica" : "➕ Compila"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
          }
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header griglia */}
      <div style={S.card}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:12 }}>
          <div>
            <div style={S.h2}>
              Disponibilità: <strong>{docente?.cognome} {docente?.nome}</strong>
              <span style={{ ...S.badge(docente?.tipo==="interno"?"blue":"yellow"), marginLeft:8 }}>{docente?.tipo}</span>
            </div>
            {sediDocente.length > 1 && (
              <div style={{ ...S.row, marginBottom:0 }}>
                <div>
                  <label style={S.label}>Griglia oraria di</label>
                  <select style={S.select} value={sedeId || sedeGriglia?.id || ""} onChange={e => setSedeId(e.target.value)}>
                    {sediDocente.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
                  </select>
                </div>
              </div>
            )}
          </div>
          <button style={S.btn("ghost")} onClick={() => setDocenteId("")}>← Torna all'elenco</button>
        </div>

        {/* Statistiche slot */}
        <div style={{ display:"flex", gap:10, flexWrap:"wrap", margin:"12px 0" }}>
          {["preferibile","disponibile","non_disponibile","non_impostato"].map(g => (
            <div key={g} style={{ background:GRADI[g].bg, border:`1px solid ${GRADI[g].border}`, borderRadius:6, padding:"6px 12px", fontSize:12 }}>
              <span style={{ color:GRADI[g].colore, fontWeight:700 }}>{conteggi[g]}</span>
              <span style={{ color:"#6b7280", marginLeft:4 }}>{GRADI[g].label}</span>
            </div>
          ))}
          <div style={{ background:"#f3f4f6", borderRadius:6, padding:"6px 12px", fontSize:12, color:"#6b7280" }}>
            {totaleSlot} slot totali
          </div>
        </div>

        <div style={S.divider} />

        {/* Controlli */}
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
          <span style={{ fontSize:12, color:"#6b7280", fontWeight:600 }}>Imposta tutto come:</span>
          {["preferibile","disponibile","non_disponibile"].map(g => (
            <button key={g} style={{ ...S.btn("ghost"), background:GRADI[g].bg, border:`1px solid ${GRADI[g].border}`, color:GRADI[g].colore }}
              onClick={() => impostaTutto(g)}>{GRADI[g].label}</button>
          ))}
          <button style={S.btn("ghost")} onClick={resetTutto}>🔄 Azzera tutto</button>
        </div>

        <div style={{ ...S.row, marginTop:12, alignItems:"center" }}>
          <span style={{ fontSize:12, color:"#6b7280", fontWeight:600 }}>Click su cella imposta:</span>
          {["preferibile","disponibile","non_disponibile"].map(g => (
            <label key={g} style={{ display:"flex", alignItems:"center", gap:4, cursor:"pointer", fontSize:13 }}>
              <input type="radio" name="gradoAttivo" value={g} checked={gradoAttivo===g} onChange={()=>setGradoAttivo(g)} />
              <span style={{ color:GRADI[g].colore, fontWeight:600 }}>{GRADI[g].label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* GRIGLIA */}
      {!sedeGriglia
        ? <div style={S.card}><div style={S.empty}>Nessuna sede configurata per questo docente.</div></div>
        : <div style={S.card}>
            <div style={{ overflowX:"auto" }}>
              <table style={{ ...S.table, tableLayout:"fixed" }}>
                <thead>
                  <tr>
                    <th style={{ ...S.th, width:80, textAlign:"center" }}>Fascia</th>
                    {giorniSede.map((g, gi) => (
                      <th key={g} style={{ ...S.th, textAlign:"center", minWidth:90 }}>
                        <div>{g}</div>
                        {/* Bottoni colonna */}
                        <div style={{ display:"flex", gap:2, justifyContent:"center", marginTop:4 }}>
                          {["preferibile","disponibile","non_disponibile"].map(gr => (
                            <button key={gr} title={GRADI[gr].label}
                              style={{ width:18, height:18, borderRadius:3, border:`1px solid ${GRADI[gr].border}`, background:GRADI[gr].bg, cursor:"pointer", fontSize:9, color:GRADI[gr].colore, fontWeight:700, padding:0 }}
                              onClick={() => impostaTuttoGiorno(g, gr)}>{GRADI[gr].short||"—"}</button>
                          ))}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {fasce.map(fascia => (
                    <tr key={fascia}>
                      <td style={{ ...S.td, textAlign:"center", fontWeight:600, fontSize:12, color:"#374151", background:"#f9fafb" }}>
                        <div>{fascia}</div>
                        {/* Bottoni riga */}
                        <div style={{ display:"flex", gap:2, justifyContent:"center", marginTop:2 }}>
                          {["preferibile","disponibile","non_disponibile"].map(gr => (
                            <button key={gr} title={GRADI[gr].label}
                              style={{ width:18, height:18, borderRadius:3, border:`1px solid ${GRADI[gr].border}`, background:GRADI[gr].bg, cursor:"pointer", fontSize:9, color:GRADI[gr].colore, fontWeight:700, padding:0 }}
                              onClick={() => impostaTuttaFascia(fascia, gr)}>{GRADI[gr].short||"—"}</button>
                          ))}
                        </div>
                      </td>
                      {giorniSede.map(giorno => {
                        const grado = getGrado(giorno, fascia);
                        const info = GRADI[grado];
                        return (
                          <td key={giorno} style={{ ...S.td, textAlign:"center", padding:3 }}>
                            <button
                              onClick={() => setGrado(giorno, fascia, gradoAttivo)}
                              title={`${giorno} ${fascia} — ${info.label}\nClick per impostare: ${GRADI[gradoAttivo].label}`}
                              style={{
                                width:"100%", minHeight:36, borderRadius:4,
                                border:`2px solid ${info.border}`,
                                background:info.bg, color:info.colore,
                                cursor:"pointer", fontSize:12, fontWeight:700,
                                transition:"all 0.1s",
                              }}
                            >
                              {grado === "non_impostato" ? "" : grado === "non_disponibile" ? "✕" : GRADI[grado].short}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Legenda */}
            <div style={{ marginTop:16, display:"flex", gap:12, flexWrap:"wrap", alignItems:"center" }}>
              <span style={{ fontSize:12, color:"#6b7280" }}>Legenda:</span>
              {Object.entries(GRADI).map(([k,v]) => (
                <div key={k} style={{ display:"flex", alignItems:"center", gap:4 }}>
                  <div style={{ width:20, height:20, borderRadius:3, background:v.bg, border:`2px solid ${v.border}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:10, fontWeight:700, color:v.colore }}>{v.short}</div>
                  <span style={{ fontSize:12, color:"#374151" }}>{v.label}</span>
                </div>
              ))}
            </div>

            <div style={{ marginTop:16 }}>
              <button style={S.btn("primary")} onClick={() => { notify("Disponibilità salvata."); setDocenteId(""); }}>
                💾 Salva e torna all'elenco
              </button>
              <button style={{ ...S.btn("ghost"), marginLeft:8 }} onClick={() => notify("Disponibilità salvata (autosalvataggio attivo).")}>
                💾 Salva
              </button>
            </div>
          </div>
      }
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB 2: VINCOLI PERIODICI DOCENTI
// ─────────────────────────────────────────────
function TabVincoliPeriodici({ db, update, notify }) {
  const vuoto = { docenteId:"", tipo:"assenza", dataInizio:"", dataFine:"", nota:"" };
  const [form, setForm] = useState(vuoto);
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState("");
  const [filtroDocente, setFiltroDocente] = useState("");

  const TIPI_VINCOLO = [
    { value:"assenza",     label:"Assenza totale (non disponibile)" },
    { value:"riduzione",   label:"Disponibilità ridotta" },
    { value:"prioritario", label:"Periodo prioritario" },
    { value:"altro",       label:"Altro vincolo" },
  ];

  function salva() {
    if (!form.docenteId) { setErr("Seleziona un docente."); return; }
    if (!form.dataInizio || !form.dataFine) { setErr("Inserisci date inizio e fine."); return; }
    if (form.dataInizio > form.dataFine) { setErr("La data inizio deve precedere la data fine."); return; }
    if (editId) {
      update("vincoliPeriodici", (db.vincoliPeriodici||[]).map(v => v.id===editId ? { ...v, ...form } : v));
      notify("Vincolo aggiornato."); setEditId(null);
    } else {
      update("vincoliPeriodici", [...(db.vincoliPeriodici||[]), { id:uid(), ...form }]);
      notify("Vincolo aggiunto.");
    }
    setForm(vuoto); setErr("");
  }

  function elimina(id) {
    update("vincoliPeriodici", (db.vincoliPeriodici||[]).filter(v => v.id!==id));
    notify("Vincolo eliminato.");
  }

  function modifica(v) { setForm({ docenteId:v.docenteId, tipo:v.tipo, dataInizio:v.dataInizio, dataFine:v.dataFine, nota:v.nota||"" }); setEditId(v.id); setErr(""); }
  function annulla() { setForm(vuoto); setEditId(null); setErr(""); }

  const nomeDocente = id => { const d=db.docenti?.find(d=>d.id===id); return d?`${d.cognome} ${d.nome}`:"—"; };
  const labelTipo = v => TIPI_VINCOLO.find(t=>t.value===v)?.label || v;

  const vincFiltrati = (db.vincoliPeriodici||[]).filter(v => !filtroDocente || v.docenteId===filtroDocente);

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>{editId?"✏️ Modifica Vincolo Periodico":"➕ Nuovo Vincolo Periodico"}</div>
        <p style={{ fontSize:13, color:"#6b7280", marginBottom:14 }}>
          Definisci periodi specifici dell'anno in cui un docente ha vincoli particolari (es. mese di assenza, periodo di disponibilità ridotta).
          Questi vincoli si sommano alla griglia settimanale.
        </p>
        {err && <div style={S.alert("error")}>{err}</div>}
        <div style={S.row}>
          <div style={S.col(2)}>
            <label style={S.label}>Docente *</label>
            <select style={S.select} value={form.docenteId} onChange={e=>setForm(f=>({...f,docenteId:e.target.value}))}>
              <option value="">— Seleziona docente —</option>
              {(db.docenti||[]).map(d=><option key={d.id} value={d.id}>{d.cognome} {d.nome}</option>)}
            </select>
          </div>
          <div style={S.col(2)}>
            <label style={S.label}>Tipo vincolo *</label>
            <select style={S.select} value={form.tipo} onChange={e=>setForm(f=>({...f,tipo:e.target.value}))}>
              {TIPI_VINCOLO.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Dal *</label>
            <input type="date" style={S.input} value={form.dataInizio} onChange={e=>setForm(f=>({...f,dataInizio:e.target.value}))} />
          </div>
          <div>
            <label style={S.label}>Al *</label>
            <input type="date" style={S.input} value={form.dataFine} onChange={e=>setForm(f=>({...f,dataFine:e.target.value}))} />
          </div>
        </div>
        <div style={S.row}>
          <div style={S.col(4)}>
            <label style={S.label}>Nota descrittiva</label>
            <input style={S.input} value={form.nota} onChange={e=>setForm(f=>({...f,nota:e.target.value}))} placeholder="es. corso di formazione, maternità, impegno esterno…" />
          </div>
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <button style={S.btn("primary")} onClick={salva}>{editId?"Salva modifiche":"Aggiungi vincolo"}</button>
          {editId && <button style={S.btn("ghost")} onClick={annulla}>Annulla</button>}
        </div>
      </div>

      <div style={{ ...S.card, padding:"12px 20px" }}>
        <div style={S.row}>
          <div>
            <label style={S.label}>Filtra per docente</label>
            <select style={S.select} value={filtroDocente} onChange={e=>setFiltroDocente(e.target.value)}>
              <option value="">Tutti i docenti</option>
              {(db.docenti||[]).map(d=><option key={d.id} value={d.id}>{d.cognome} {d.nome}</option>)}
            </select>
          </div>
          <div style={{ alignSelf:"flex-end", fontSize:13, color:"#6b7280" }}>{vincFiltrati.length} vincoli</div>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.h2}>Vincoli periodici ({vincFiltrati.length})</div>
        {vincFiltrati.length===0
          ? <div style={S.empty}>Nessun vincolo periodico inserito.</div>
          : <table style={S.table}>
              <thead><tr>
                <th style={S.th}>Docente</th>
                <th style={S.th}>Tipo</th>
                <th style={S.th}>Dal</th>
                <th style={S.th}>Al</th>
                <th style={S.th}>Durata</th>
                <th style={S.th}>Nota</th>
                <th style={S.th}>Azioni</th>
              </tr></thead>
              <tbody>
                {vincFiltrati.map(v => {
                  const giorni = v.dataInizio && v.dataFine
                    ? Math.round((new Date(v.dataFine)-new Date(v.dataInizio))/(1000*60*60*24))+1
                    : "—";
                  const tipoColor = { assenza:"red", riduzione:"yellow", prioritario:"green", altro:"" };
                  return (
                    <tr key={v.id}>
                      <td style={S.td}><strong>{nomeDocente(v.docenteId)}</strong></td>
                      <td style={S.td}><span style={S.badge(tipoColor[v.tipo]||"")}>{labelTipo(v.tipo)}</span></td>
                      <td style={S.td}>{v.dataInizio}</td>
                      <td style={S.td}>{v.dataFine}</td>
                      <td style={S.td}>{giorni !== "—" ? `${giorni} gg` : "—"}</td>
                      <td style={{ ...S.td, color:"#6b7280", fontStyle:"italic" }}>{v.nota||"—"}</td>
                      <td style={S.td}>
                        <div style={{ display:"flex", gap:6 }}>
                          <button style={S.btn("ghost")} onClick={()=>modifica(v)}>Modifica</button>
                          <button style={S.btn("danger")} onClick={()=>elimina(v.id)}>Elimina</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
        }
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB 3: CALENDARIO CLASSI
// ─────────────────────────────────────────────
function TabCalendarioClassi({ db, update, notify }) {
  const vuoto = { classeId:"", tipo:"stage", dataInizio:"", dataFine:"", nota:"", tutteLeClassi:false };
  const [form, setForm] = useState(vuoto);
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState("");
  const [filtroClasse, setFiltroClasse] = useState("");
  const [filtroSede, setFiltroSede] = useState("");

  const nomeClasse = id => {
    const c=db.classi?.find(c=>c.id===id);
    if(!c) return "—";
    const i=db.indirizzi?.find(x=>x.id===c.indirizzoId);
    return `${c.annualita}${c.lettera} — ${i?.nome||""}`;
  };

  const nomeSede = classeId => {
    const c=db.classi?.find(c=>c.id===classeId);
    return db.sedi?.find(s=>s.id===c?.sedeId)?.nome||"—";
  };

  function salva() {
    if (!form.tutteLeClassi && !form.classeId) { setErr("Seleziona una classe o scegli 'tutte le classi'."); return; }
    if (!form.dataInizio || !form.dataFine) { setErr("Inserisci date inizio e fine."); return; }
    if (form.dataInizio > form.dataFine) { setErr("La data inizio deve precedere la data fine."); return; }

    // Se "tutte le classi" espandi in tanti eventi quante classi
    if (form.tutteLeClassi && !editId) {
      const classiTarget = filtroSede
        ? (db.classi||[]).filter(c=>c.sedeId===filtroSede)
        : (db.classi||[]);
      if (classiTarget.length===0) { setErr("Nessuna classe trovata."); return; }
      const nuovi = classiTarget.map(c => ({ id:uid(), classeId:c.id, tipo:form.tipo, dataInizio:form.dataInizio, dataFine:form.dataFine, nota:form.nota }));
      update("calendarioClassi", [...(db.calendarioClassi||[]), ...nuovi]);
      notify(`Evento aggiunto a ${nuovi.length} classi.`);
    } else if (editId) {
      update("calendarioClassi", (db.calendarioClassi||[]).map(e=>e.id===editId?{...e,...form,classeId:form.tutteLeClassi?"ALL":form.classeId}:e));
      notify("Evento aggiornato."); setEditId(null);
    } else {
      update("calendarioClassi", [...(db.calendarioClassi||[]), { id:uid(), classeId:form.classeId, tipo:form.tipo, dataInizio:form.dataInizio, dataFine:form.dataFine, nota:form.nota }]);
      notify("Evento aggiunto al calendario.");
    }
    setForm(vuoto); setErr("");
  }

  function elimina(id) {
    update("calendarioClassi", (db.calendarioClassi||[]).filter(e=>e.id!==id));
    notify("Evento eliminato.");
  }

  function modifica(e) {
    setForm({ classeId:e.classeId, tipo:e.tipo, dataInizio:e.dataInizio, dataFine:e.dataFine, nota:e.nota||"", tutteLeClassi:false });
    setEditId(e.id); setErr("");
  }

  function annulla() { setForm(vuoto); setEditId(null); setErr(""); }

  const classiFiltrate = (db.classi||[]).filter(c => !filtroSede || c.sedeId===filtroSede);

  const eventiFiltrati = (db.calendarioClassi||[]).filter(e => {
    if (filtroClasse && e.classeId!==filtroClasse) return false;
    if (filtroSede) {
      const c=db.classi?.find(c=>c.id===e.classeId);
      if (!c||c.sedeId!==filtroSede) return false;
    }
    return true;
  });

  // Raggruppa per classe per la vista calendario
  const perClasse = {};
  eventiFiltrati.forEach(e => {
    if (!perClasse[e.classeId]) perClasse[e.classeId] = [];
    perClasse[e.classeId].push(e);
  });

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>{editId?"✏️ Modifica Evento":"➕ Nuovo Evento Calendario"}</div>
        <p style={{ fontSize:13, color:"#6b7280", marginBottom:14 }}>
          Definisci periodi in cui una classe non è presente (stage, festività, esami). Il sistema escluderà automaticamente queste date dalla pianificazione.
        </p>
        {err && <div style={S.alert("error")}>{err}</div>}

        <div style={S.row}>
          <div style={S.col(2)}>
            <label style={S.label}>Tipo evento *</label>
            <select style={S.select} value={form.tipo} onChange={e=>setForm(f=>({...f,tipo:e.target.value}))}>
              {TIPI_EVENTO.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Dal *</label>
            <input type="date" style={S.input} value={form.dataInizio} onChange={e=>setForm(f=>({...f,dataInizio:e.target.value}))} />
          </div>
          <div>
            <label style={S.label}>Al *</label>
            <input type="date" style={S.input} value={form.dataFine} onChange={e=>setForm(f=>({...f,dataFine:e.target.value}))} />
          </div>
        </div>

        <div style={S.row}>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <input type="checkbox" id="tutteClassi" checked={form.tutteLeClassi}
              onChange={e=>setForm(f=>({...f,tutteLeClassi:e.target.checked, classeId:""}))} />
            <label htmlFor="tutteClassi" style={{ fontSize:13, cursor:"pointer" }}>
              Applica a <strong>tutte le classi</strong>
              {filtroSede ? ` della sede ${db.sedi?.find(s=>s.id===filtroSede)?.nome}` : " (tutte le sedi)"}
            </label>
          </div>
        </div>

        {!form.tutteLeClassi && (
          <div style={S.row}>
            <div style={S.col(2)}>
              <label style={S.label}>Sede (filtro)</label>
              <select style={S.select} value={filtroSede} onChange={e=>{ setFiltroSede(e.target.value); setForm(f=>({...f,classeId:""})); }}>
                <option value="">Tutte le sedi</option>
                {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
              </select>
            </div>
            <div style={S.col(3)}>
              <label style={S.label}>Classe *</label>
              <select style={S.select} value={form.classeId} onChange={e=>setForm(f=>({...f,classeId:e.target.value}))}>
                <option value="">— Seleziona classe —</option>
                {classiFiltrate.map(c=>{
                  const i=db.indirizzi?.find(x=>x.id===c.indirizzoId);
                  const sede=db.sedi?.find(s=>s.id===c.sedeId);
                  return <option key={c.id} value={c.id}>{c.annualita}{c.lettera} — {i?.nome||"?"} ({sede?.nome||"?"})</option>;
                })}
              </select>
            </div>
          </div>
        )}

        <div style={S.row}>
          <div style={S.col(4)}>
            <label style={S.label}>Nota</label>
            <input style={S.input} value={form.nota} onChange={e=>setForm(f=>({...f,nota:e.target.value}))} placeholder="es. stage aziendale, chiusura natalizia…" />
          </div>
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <button style={S.btn("primary")} onClick={salva}>{editId?"Salva modifiche":"Aggiungi al calendario"}</button>
          {editId && <button style={S.btn("ghost")} onClick={annulla}>Annulla</button>}
        </div>
      </div>

      {/* Filtri lista */}
      <div style={{ ...S.card, padding:"12px 20px" }}>
        <div style={S.row}>
          <div>
            <label style={S.label}>Filtra sede</label>
            <select style={S.select} value={filtroSede} onChange={e=>{ setFiltroSede(e.target.value); setFiltroClasse(""); }}>
              <option value="">Tutte</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Filtra classe</label>
            <select style={S.select} value={filtroClasse} onChange={e=>setFiltroClasse(e.target.value)}>
              <option value="">Tutte</option>
              {classiFiltrate.map(c=>{
                const i=db.indirizzi?.find(x=>x.id===c.indirizzoId);
                return <option key={c.id} value={c.id}>{c.annualita}{c.lettera} — {i?.nome||"?"}</option>;
              })}
            </select>
          </div>
          <div style={{ alignSelf:"flex-end", fontSize:13, color:"#6b7280" }}>{eventiFiltrati.length} eventi</div>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.h2}>Calendario eventi ({eventiFiltrati.length})</div>
        {eventiFiltrati.length===0
          ? <div style={S.empty}>Nessun evento nel calendario.</div>
          : <table style={S.table}>
              <thead><tr>
                <th style={S.th}>Classe</th>
                <th style={S.th}>Sede</th>
                <th style={S.th}>Tipo</th>
                <th style={S.th}>Dal</th>
                <th style={S.th}>Al</th>
                <th style={S.th}>Giorni</th>
                <th style={S.th}>Nota</th>
                <th style={S.th}>Azioni</th>
              </tr></thead>
              <tbody>
                {eventiFiltrati
                  .sort((a,b)=>a.dataInizio.localeCompare(b.dataInizio))
                  .map(e=>{
                    const tipo=TIPI_EVENTO.find(t=>t.value===e.tipo)||TIPI_EVENTO[4];
                    const giorni=e.dataInizio&&e.dataFine?Math.round((new Date(e.dataFine)-new Date(e.dataInizio))/(1000*60*60*24))+1:"—";
                    return (
                      <tr key={e.id}>
                        <td style={S.td}><strong>{nomeClasse(e.classeId)}</strong></td>
                        <td style={S.td}>{nomeSede(e.classeId)}</td>
                        <td style={S.td}><span style={{ ...S.badge(""), background:tipo.color+"22", color:tipo.color, border:`1px solid ${tipo.color}44` }}>{tipo.label}</span></td>
                        <td style={S.td}>{e.dataInizio}</td>
                        <td style={S.td}>{e.dataFine}</td>
                        <td style={S.td}>{giorni!=="—"?`${giorni} gg`:"—"}</td>
                        <td style={{ ...S.td, color:"#6b7280", fontStyle:"italic", fontSize:12 }}>{e.nota||"—"}</td>
                        <td style={S.td}>
                          <div style={{ display:"flex", gap:6 }}>
                            <button style={S.btn("ghost")} onClick={()=>modifica(e)}>Modifica</button>
                            <button style={S.btn("danger")} onClick={()=>elimina(e.id)}>Elimina</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
        }
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB 4: VINCOLI PEDAGOGICI
// ─────────────────────────────────────────────
function TabVincoliPedagogici({ db, update, notify }) {
  const vuoto = { materiaId:"", maxOreConsecutive:"", maxOreGiornaliere:"", distribuzioneNota:"", periodoPreferito:"" };
  const [form, setForm] = useState(vuoto);
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState("");
  const [filtroSede, setFiltroSede] = useState("");
  const [filtroIndirizzo, setFiltroIndirizzo] = useState("");

  function salva() {
    if (!form.materiaId) { setErr("Seleziona una materia."); return; }
    const dup = (db.vincoliPedagogici||[]).find(v=>v.materiaId===form.materiaId && v.id!==editId);
    if (dup) { setErr("Esiste già un vincolo per questa materia. Modifica quello esistente."); return; }
    if (editId) {
      update("vincoliPedagogici", (db.vincoliPedagogici||[]).map(v=>v.id===editId?{...v,...form}:v));
      notify("Vincolo aggiornato."); setEditId(null);
    } else {
      update("vincoliPedagogici", [...(db.vincoliPedagogici||[]), { id:uid(), ...form }]);
      notify("Vincolo pedagogico aggiunto.");
    }
    setForm(vuoto); setErr("");
  }

  function elimina(id) {
    update("vincoliPedagogici", (db.vincoliPedagogici||[]).filter(v=>v.id!==id));
    notify("Vincolo eliminato.");
  }

  function modifica(v) { setForm({...v}); setEditId(v.id); setErr(""); }
  function annulla() { setForm(vuoto); setEditId(null); setErr(""); }

  const materieDisp = (db.materie||[]).filter(m => {
    if (filtroIndirizzo) return m.indirizzoId===filtroIndirizzo;
    if (filtroSede) {
      const ind=db.indirizzi?.find(i=>i.id===m.indirizzoId);
      return ind&&ind.sedeId===filtroSede;
    }
    return true;
  });

  const indirizziDisp = (db.indirizzi||[]).filter(i=>!filtroSede||i.sedeId===filtroSede);

  const nomeMateria = id => db.materie?.find(m=>m.id===id)?.nome||"—";
  const nomeIndirizzo = id => { const m=db.materie?.find(m=>m.id===id); return db.indirizzi?.find(i=>i.id===m?.indirizzoId)?.nome||"—"; };
  const nomeSede = materiaId => { const m=db.materie?.find(m=>m.id===materiaId); const i=db.indirizzi?.find(i=>i.id===m?.indirizzoId); return db.sedi?.find(s=>s.id===i?.sedeId)?.nome||"—"; };

  const PERIODI = [
    { value:"",         label:"Nessuna preferenza" },
    { value:"inizio",   label:"Inizio anno (sett.–nov.)" },
    { value:"primo",    label:"1° quadrimestre" },
    { value:"secondo",  label:"2° quadrimestre" },
    { value:"fine",     label:"Fine anno (apr.–giu.)" },
  ];

  const vincoli = db.vincoliPedagogici||[];

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>{editId?"✏️ Modifica Vincolo Pedagogico":"➕ Nuovo Vincolo Pedagogico"}</div>
        <p style={{ fontSize:13, color:"#6b7280", marginBottom:14 }}>
          Definisci per ogni materia quante ore consecutive sono consentite in un giorno, il massimo giornaliero,
          e se la materia va collocata in un periodo specifico dell'anno (es. materia propedeutica → inizio anno).
        </p>
        {err && <div style={S.alert("error")}>{err}</div>}

        <div style={S.row}>
          <div>
            <label style={S.label}>Sede (filtro)</label>
            <select style={S.select} value={filtroSede} onChange={e=>{ setFiltroSede(e.target.value); setFiltroIndirizzo(""); setForm(f=>({...f,materiaId:""})); }}>
              <option value="">Tutte</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Indirizzo (filtro)</label>
            <select style={S.select} value={filtroIndirizzo} onChange={e=>{ setFiltroIndirizzo(e.target.value); setForm(f=>({...f,materiaId:""})); }}>
              <option value="">Tutti</option>
              {indirizziDisp.map(i=><option key={i.id} value={i.id}>{i.nome}</option>)}
            </select>
          </div>
          <div style={S.col(2)}>
            <label style={S.label}>Materia *</label>
            <select style={S.select} value={form.materiaId} onChange={e=>setForm(f=>({...f,materiaId:e.target.value}))}>
              <option value="">— Seleziona materia —</option>
              {materieDisp.map(m=>{
                const ind=db.indirizzi?.find(i=>i.id===m.indirizzoId);
                const haVincolo=(db.vincoliPedagogici||[]).some(v=>v.materiaId===m.id&&v.id!==editId);
                return <option key={m.id} value={m.id}>{m.nome} ({ind?.nome||"?"}) {haVincolo?"✓":""}</option>;
              })}
            </select>
          </div>
        </div>

        <div style={S.divider}/>
        <div style={S.h3}>Vincoli orari</div>
        <div style={S.row}>
          <div>
            <label style={S.label}>Max ore consecutive</label>
            <input type="number" min={1} max={8} style={{ ...S.input, width:110 }}
              value={form.maxOreConsecutive} onChange={e=>setForm(f=>({...f,maxOreConsecutive:e.target.value}))} placeholder="es. 2" />
          </div>
          <div>
            <label style={S.label}>Max ore/giorno</label>
            <input type="number" min={1} max={8} style={{ ...S.input, width:110 }}
              value={form.maxOreGiornaliere} onChange={e=>setForm(f=>({...f,maxOreGiornaliere:e.target.value}))} placeholder="es. 4" />
          </div>
          <div style={S.col(2)}>
            <label style={S.label}>Periodo preferito dell'anno</label>
            <select style={S.select} value={form.periodoPreferito} onChange={e=>setForm(f=>({...f,periodoPreferito:e.target.value}))}>
              {PERIODI.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div style={S.col(3)}>
            <label style={S.label}>Note di distribuzione</label>
            <input style={S.input} value={form.distribuzioneNota}
              onChange={e=>setForm(f=>({...f,distribuzioneNota:e.target.value}))}
              placeholder="es. propedeutica ad altre materie, concentrare nel 1° periodo…" />
          </div>
        </div>

        <div style={{ display:"flex", gap:8 }}>
          <button style={S.btn("primary")} onClick={salva}>{editId?"Salva modifiche":"Aggiungi vincolo"}</button>
          {editId && <button style={S.btn("ghost")} onClick={annulla}>Annulla</button>}
        </div>
      </div>

      <div style={S.card}>
        <div style={S.h2}>Vincoli pedagogici ({vincoli.length})</div>
        {vincoli.length===0
          ? <div style={S.empty}>Nessun vincolo pedagogico inserito.</div>
          : <table style={S.table}>
              <thead><tr>
                <th style={S.th}>Materia</th>
                <th style={S.th}>Indirizzo</th>
                <th style={S.th}>Sede</th>
                <th style={S.th}>Max consecutivi</th>
                <th style={S.th}>Max/giorno</th>
                <th style={S.th}>Periodo</th>
                <th style={S.th}>Note</th>
                <th style={S.th}>Azioni</th>
              </tr></thead>
              <tbody>
                {vincoli.map(v=>{
                  const periodo=PERIODI.find(p=>p.value===v.periodoPreferito)||PERIODI[0];
                  return (
                    <tr key={v.id}>
                      <td style={S.td}><strong>{nomeMateria(v.materiaId)}</strong></td>
                      <td style={S.td}>{nomeIndirizzo(v.materiaId)}</td>
                      <td style={S.td}>{nomeSede(v.materiaId)}</td>
                      <td style={S.td}>{v.maxOreConsecutive?`${v.maxOreConsecutive}h`:"—"}</td>
                      <td style={S.td}>{v.maxOreGiornaliere?`${v.maxOreGiornaliere}h`:"—"}</td>
                      <td style={S.td}>{v.periodoPreferito?<span style={S.badge("purple")}>{periodo.label}</span>:"—"}</td>
                      <td style={{ ...S.td, color:"#6b7280", fontStyle:"italic", fontSize:12 }}>{v.distribuzioneNota||"—"}</td>
                      <td style={S.td}>
                        <div style={{ display:"flex", gap:6 }}>
                          <button style={S.btn("ghost")} onClick={()=>modifica(v)}>Modifica</button>
                          <button style={S.btn("danger")} onClick={()=>elimina(v.id)}>Elimina</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
        }
      </div>
    </div>
  );
}
