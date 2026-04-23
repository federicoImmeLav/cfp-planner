import { useState } from 'react'
import { S, uid, TIPI_ATTIVITA, ANNUALITA, LETTERE } from '../lib/constants.js'

// ─────────────────────────────────────────────
// MODULO 2 — Anagrafica
// Props: db, update, notify
// ─────────────────────────────────────────────
export default function Modulo2({ db, update, notify }) {
  const [tab, setTab] = useState('indirizzi')
  const tabs = [
    { id:'indirizzi', label:'📚 Indirizzi' },
    { id:'materie',   label:'📖 Materie' },
    { id:'classi',    label:'🏫 Classi' },
    { id:'docenti',   label:'👨‍🏫 Docenti' },
    { id:'abbinamenti', label:'🔗 Abbinamenti' },
  ]
  return (
    <div>
      <div style={S.nav}>
        {tabs.map(t => <button key={t.id} style={S.navBtn(tab === t.id)} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>
      {db.sedi?.length === 0 && (
        <div style={{ ...S.alert('info'), margin:'10px 20px 0' }}>⚠️ Nessuna sede configurata. Completa prima il Modulo 1 (Configurazione Base).</div>
      )}
      <div style={S.page}>
        {tab==='indirizzi'   && <TabIndirizzi   db={db} update={update} notify={notify} />}
        {tab==='materie'     && <TabMaterie     db={db} update={update} notify={notify} />}
        {tab==='classi'      && <TabClassi      db={db} update={update} notify={notify} />}
        {tab==='docenti'     && <TabDocenti     db={db} update={update} notify={notify} />}
        {tab==='abbinamenti' && <TabAbbinamenti db={db} update={update} notify={notify} />}
      </div>
    </div>
  )
}


// ─────────────────────────────────────────────
// TAB: INDIRIZZI
// ─────────────────────────────────────────────
function TabIndirizzi({ db, update, notify }) {
  const [form, setForm] = useState({ nome:"", sedeId:"" });
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState("");

  function salva() {
    if (!form.nome.trim()) { setErr("Il nome dell'indirizzo è obbligatorio."); return; }
    if (!form.sedeId) { setErr("Seleziona una sede."); return; }
    if (editId) {
      update("indirizzi", db.indirizzi.map(i => i.id===editId ? { ...i, ...form } : i));
      notify("Indirizzo aggiornato."); setEditId(null);
    } else {
      update("indirizzi", [...db.indirizzi, { id:uid(), ...form }]);
      notify("Indirizzo aggiunto.");
    }
    setForm({ nome:"", sedeId:"" }); setErr("");
  }

  function elimina(id) {
    const haMaterie = db.materie.some(m => m.indirizzoId===id);
    const haClassi = db.classi.some(c => c.indirizzoId===id);
    if (haMaterie||haClassi) { notify("Impossibile eliminare: esistono materie o classi collegate a questo indirizzo.", "error"); return; }
    update("indirizzi", db.indirizzi.filter(i => i.id!==id));
    notify("Indirizzo eliminato.");
  }

  function modifica(ind) { setForm({ nome:ind.nome, sedeId:ind.sedeId }); setEditId(ind.id); setErr(""); }
  function annulla() { setForm({ nome:"", sedeId:"" }); setEditId(null); setErr(""); }

  const sedeName = (id) => db.sedi?.find(s => s.id===id)?.nome || "—";

  // Raggruppa per sede
  const perSede = {};
  (db.sedi||[]).forEach(s => { perSede[s.id] = { sede:s, indirizzi: db.indirizzi.filter(i => i.sedeId===s.id) }; });

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>{editId ? "✏️ Modifica Indirizzo" : "➕ Nuovo Indirizzo"}</div>
        <p style={{ fontSize:13, color:"#6b7280", marginBottom:14 }}>Gli indirizzi sono specifici per sede (es. "Operatore Meccanico" può esistere in Sede A ma non in Sede B).</p>
        {err && <div style={S.alert("error")}>{err}</div>}
        <div style={S.row}>
          <div style={S.col(3)}>
            <label style={S.label}>Nome indirizzo *</label>
            <input style={S.input} value={form.nome} onChange={e => setForm(f=>({...f,nome:e.target.value}))} placeholder="es. Operatore Meccanico" />
          </div>
          <div style={S.col(2)}>
            <label style={S.label}>Sede *</label>
            <select style={S.select} value={form.sedeId} onChange={e => setForm(f=>({...f,sedeId:e.target.value}))}>
              <option value="">— Seleziona sede —</option>
              {(db.sedi||[]).map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <button style={S.btn("primary")} onClick={salva}>{editId?"Salva":"Aggiungi"}</button>
          {editId && <button style={S.btn("ghost")} onClick={annulla}>Annulla</button>}
        </div>
      </div>

      {Object.values(perSede).map(({ sede, indirizzi }) => (
        <div key={sede.id} style={S.card}>
          <div style={S.h2}>🏫 {sede.nome} <span style={{ fontSize:13, fontWeight:400, color:"#6b7280" }}>— {indirizzi.length} indirizzo/i</span></div>
          {indirizzi.length===0
            ? <div style={S.empty}>Nessun indirizzo per questa sede.</div>
            : <table style={S.table}>
                <thead><tr><th style={S.th}>Indirizzo</th><th style={S.th}>Materie</th><th style={S.th}>Classi</th><th style={S.th}>Azioni</th></tr></thead>
                <tbody>
                  {indirizzi.map(ind => (
                    <tr key={ind.id}>
                      <td style={S.td}><strong>{ind.nome}</strong></td>
                      <td style={S.td}><span style={S.badge("blue")}>{db.materie.filter(m=>m.indirizzoId===ind.id).length}</span></td>
                      <td style={S.td}><span style={S.badge("green")}>{db.classi.filter(c=>c.indirizzoId===ind.id).length}</span></td>
                      <td style={S.td}>
                        <div style={{ display:"flex", gap:6 }}>
                          <button style={S.btn("ghost")} onClick={()=>modifica(ind)}>Modifica</button>
                          <button style={S.btn("danger")} onClick={()=>elimina(ind.id)}>Elimina</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
          }
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB: MATERIE
// ─────────────────────────────────────────────
const materiaVuota = () => ({ nome:"", indirizzoId:"", tipoAttivita:"Lezione teorica" });

function TabMaterie({ db, update, notify }) {
  const [form, setForm] = useState(materiaVuota());
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState("");
  const [filtroSede, setFiltroSede] = useState("");
  const [filtroIndirizzo, setFiltroIndirizzo] = useState("");

  // Import massivo
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [importIndirizzoId, setImportIndirizzoId] = useState("");
  const [importTipo, setImportTipo] = useState("Lezione teorica");

  const indirizziDisp = (db.indirizzi||[]).filter(i => !filtroSede || db.sedi?.find(s=>s.id===i.sedeId)?.id===filtroSede);

  function salva() {
    if (!form.nome.trim()) { setErr("Il nome della materia è obbligatorio."); return; }
    if (!form.indirizzoId) { setErr("Seleziona un indirizzo."); return; }
    if (editId) {
      update("materie", db.materie.map(m => m.id===editId ? { ...m, ...form } : m));
      notify("Materia aggiornata."); setEditId(null);
    } else {
      update("materie", [...db.materie, { id:uid(), ...form }]);
      notify("Materia aggiunta.");
    }
    setForm(materiaVuota()); setErr("");
  }

  function elimina(id) {
    const usata = (db.abbinamenti||[]).some(a=>a.materiaId===id);
    if (usata) { notify("Impossibile: materia presente in abbinamenti docente.", "error"); return; }
    update("materie", db.materie.filter(m=>m.id!==id));
    // rimuove dal monte ore classi
    update("classi", db.classi.map(c => ({ ...c, monteOre: c.monteOre.filter(o=>o.materiaId!==id) })));
    notify("Materia eliminata.");
  }

  function modifica(m) { setForm({ nome:m.nome, indirizzoId:m.indirizzoId, tipoAttivita:m.tipoAttivita }); setEditId(m.id); setErr(""); }
  function annulla() { setForm(materiaVuota()); setEditId(null); setErr(""); }

  function importaMassivo() {
    if (!importIndirizzoId) { notify("Seleziona un indirizzo per l'import.", "error"); return; }
    const righe = importText.split("\n").map(r=>r.trim()).filter(Boolean);
    if (righe.length===0) { notify("Nessuna materia da importare.", "error"); return; }
    const nuove = righe.map(nome => ({ id:uid(), nome, indirizzoId:importIndirizzoId, tipoAttivita:importTipo }));
    update("materie", [...db.materie, ...nuove]);
    notify(`${nuove.length} materie importate.`);
    setImportText(""); setShowImport(false);
  }

  const materieVisibili = db.materie.filter(m => {
    if (filtroIndirizzo) return m.indirizzoId===filtroIndirizzo;
    if (filtroSede) {
      const ind = db.indirizzi.find(i=>i.id===m.indirizzoId);
      return ind && ind.sedeId===filtroSede;
    }
    return true;
  });

  const nomeSede = (indirizzoId) => {
    const ind = db.indirizzi.find(i=>i.id===indirizzoId);
    return db.sedi?.find(s=>s.id===ind?.sedeId)?.nome || "—";
  };
  const nomeIndirizzo = (id) => db.indirizzi.find(i=>i.id===id)?.nome || "—";
  const tipoColor = { "Lezione teorica":"blue","Laboratorio":"green","Esame":"red","Stage":"yellow","Esercitazione":"purple","Seminario":"","Altro":"" };

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>{editId?"✏️ Modifica Materia":"➕ Nuova Materia"}</div>
        {err && <div style={S.alert("error")}>{err}</div>}
        <div style={S.row}>
          <div style={S.col(3)}>
            <label style={S.label}>Nome materia *</label>
            <input style={S.input} value={form.nome} onChange={e=>setForm(f=>({...f,nome:e.target.value}))} placeholder="es. Matematica" />
          </div>
          <div style={S.col(2)}>
            <label style={S.label}>Indirizzo *</label>
            <select style={S.select} value={form.indirizzoId} onChange={e=>setForm(f=>({...f,indirizzoId:e.target.value}))}>
              <option value="">— Seleziona —</option>
              {(db.indirizzi||[]).map(i => {
                const sede = db.sedi?.find(s=>s.id===i.sedeId);
                return <option key={i.id} value={i.id}>{i.nome} ({sede?.nome||"?"})</option>;
              })}
            </select>
          </div>
          <div style={S.col(2)}>
            <label style={S.label}>Tipo attività *</label>
            <select style={S.select} value={form.tipoAttivita} onChange={e=>setForm(f=>({...f,tipoAttivita:e.target.value}))}>
              {TIPI_ATTIVITA.map(t=><option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <button style={S.btn("primary")} onClick={salva}>{editId?"Salva":"Aggiungi"}</button>
          {editId && <button style={S.btn("ghost")} onClick={annulla}>Annulla</button>}
        </div>

        <div style={S.divider} />
        <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
          <button style={S.btn(showImport?"ghost":"warning")} onClick={()=>setShowImport(v=>!v)}>
            {showImport?"✕ Chiudi import":"📋 Import massivo"}
          </button>
          <span style={{ fontSize:12, color:"#6b7280" }}>Incolla più materie in una volta (una per riga)</span>
        </div>

        {showImport && (
          <div style={{ ...S.section, marginTop:12 }}>
            <div style={S.h3}>Import massivo materie</div>
            <div style={S.row}>
              <div style={S.col(2)}>
                <label style={S.label}>Indirizzo *</label>
                <select style={S.select} value={importIndirizzoId} onChange={e=>setImportIndirizzoId(e.target.value)}>
                  <option value="">— Seleziona —</option>
                  {(db.indirizzi||[]).map(i=>{
                    const sede=db.sedi?.find(s=>s.id===i.sedeId);
                    return <option key={i.id} value={i.id}>{i.nome} ({sede?.nome||"?"})</option>;
                  })}
                </select>
              </div>
              <div style={S.col(2)}>
                <label style={S.label}>Tipo attività (uguale per tutte)</label>
                <select style={S.select} value={importTipo} onChange={e=>setImportTipo(e.target.value)}>
                  {TIPI_ATTIVITA.map(t=><option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <label style={S.label}>Materie (una per riga) *</label>
            <textarea
              style={{ ...S.input, height:120, resize:"vertical", fontFamily:"monospace" }}
              value={importText}
              onChange={e=>setImportText(e.target.value)}
              placeholder={"Italiano\nMatematica\nScienze\nInglese"}
            />
            <button style={{ ...S.btn("success"), marginTop:8 }} onClick={importaMassivo}>Importa {importText.split("\n").filter(r=>r.trim()).length} materie</button>
          </div>
        )}
      </div>

      {/* Filtri */}
      <div style={{ ...S.card, padding:"12px 20px" }}>
        <div style={S.row}>
          <div>
            <label style={S.label}>Filtra per sede</label>
            <select style={S.select} value={filtroSede} onChange={e=>{ setFiltroSede(e.target.value); setFiltroIndirizzo(""); }}>
              <option value="">Tutte le sedi</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Filtra per indirizzo</label>
            <select style={S.select} value={filtroIndirizzo} onChange={e=>setFiltroIndirizzo(e.target.value)}>
              <option value="">Tutti gli indirizzi</option>
              {indirizziDisp.map(i=><option key={i.id} value={i.id}>{i.nome}</option>)}
            </select>
          </div>
          <div style={{ alignSelf:"flex-end" }}>
            <span style={{ fontSize:13, color:"#6b7280" }}>{materieVisibili.length} materie visualizzate</span>
          </div>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.h2}>Elenco Materie</div>
        {materieVisibili.length===0
          ? <div style={S.empty}>Nessuna materia trovata.</div>
          : <table style={S.table}>
              <thead><tr><th style={S.th}>Materia</th><th style={S.th}>Indirizzo</th><th style={S.th}>Sede</th><th style={S.th}>Tipo attività</th><th style={S.th}>Azioni</th></tr></thead>
              <tbody>
                {materieVisibili.map(m=>(
                  <tr key={m.id}>
                    <td style={S.td}><strong>{m.nome}</strong></td>
                    <td style={S.td}>{nomeIndirizzo(m.indirizzoId)}</td>
                    <td style={S.td}>{nomeSede(m.indirizzoId)}</td>
                    <td style={S.td}><span style={S.badge(tipoColor[m.tipoAttivita]||"")}>{m.tipoAttivita}</span></td>
                    <td style={S.td}>
                      <div style={{ display:"flex", gap:6 }}>
                        <button style={S.btn("ghost")} onClick={()=>modifica(m)}>Modifica</button>
                        <button style={S.btn("danger")} onClick={()=>elimina(m.id)}>Elimina</button>
                      </div>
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

// ─────────────────────────────────────────────
// TAB: CLASSI
// ─────────────────────────────────────────────
function TabClassi({ db, update, notify }) {
  const [step, setStep] = useState("lista"); // "lista" | "crea" | "monteore"
  const [form, setForm] = useState({ annualita:1, lettera:"A", indirizzoId:"", sedeId:"" });
  const [editId, setEditId] = useState(null);
  const [classeMonteOreId, setClasseMonteOreId] = useState(null);
  const [err, setErr] = useState("");
  const [filtroSede, setFiltroSede] = useState("");

  function nomeClasse(c) {
    const ind = db.indirizzi.find(i=>i.id===c.indirizzoId);
    return `${c.annualita}${c.lettera} — ${ind?.nome||"?"}`;
  }

  function salva() {
    if (!form.indirizzoId) { setErr("Seleziona un indirizzo."); return; }
    const dup = db.classi.find(c=>c.annualita===form.annualita && c.lettera===form.lettera && c.indirizzoId===form.indirizzoId && c.id!==editId);
    if (dup) { setErr("Esiste già una classe con questa combinazione."); return; }
    if (editId) {
      update("classi", db.classi.map(c=>c.id===editId?{...c,...form}:c));
      notify("Classe aggiornata.");
    } else {
      const ind = db.indirizzi.find(i=>i.id===form.indirizzoId);
      update("classi", [...db.classi, { id:uid(), ...form, sedeId:ind?.sedeId||"", monteOre:[] }]);
      notify("Classe aggiunta.");
    }
    setForm({ annualita:1, lettera:"A", indirizzoId:"", sedeId:"" });
    setEditId(null); setErr(""); setStep("lista");
  }

  function elimina(id) {
    const usata = (db.abbinamenti||[]).some(a=>a.classeId===id);
    if (usata) { notify("Impossibile: classe presente in abbinamenti.", "error"); return; }
    update("classi", db.classi.filter(c=>c.id!==id));
    notify("Classe eliminata.");
  }

  function apriMonteOre(c) { setClasseMonteOreId(c.id); setStep("monteore"); }

  const classiVisibili = filtroSede ? db.classi.filter(c=>c.sedeId===filtroSede) : db.classi;

  if (step==="monteore" && classeMonteOreId) {
    return <MonteOreEditor
      db={db} update={update} notify={notify}
      classeId={classeMonteOreId}
      onBack={() => { setClasseMonteOreId(null); setStep("lista"); }}
    />;
  }

  return (
    <div>
      {/* Form creazione */}
      {step==="crea" && (
        <div style={S.card}>
          <div style={S.h2}>{editId?"✏️ Modifica Classe":"➕ Nuova Classe"}</div>
          {err && <div style={S.alert("error")}>{err}</div>}
          <div style={S.row}>
            <div style={{ minWidth:100 }}>
              <label style={S.label}>Annualità *</label>
              <select style={S.select} value={form.annualita} onChange={e=>setForm(f=>({...f,annualita:Number(e.target.value)}))}>
                {ANNUALITA.map(a=><option key={a} value={a}>{a}° anno</option>)}
              </select>
            </div>
            <div style={{ minWidth:80 }}>
              <label style={S.label}>Lettera *</label>
              <select style={S.select} value={form.lettera} onChange={e=>setForm(f=>({...f,lettera:e.target.value}))}>
                {LETTERE.map(l=><option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <div style={S.col(3)}>
              <label style={S.label}>Indirizzo (e sede) *</label>
              <select style={S.select} value={form.indirizzoId} onChange={e=>setForm(f=>({...f,indirizzoId:e.target.value}))}>
                <option value="">— Seleziona —</option>
                {(db.indirizzi||[]).map(i=>{
                  const sede=db.sedi?.find(s=>s.id===i.sedeId);
                  return <option key={i.id} value={i.id}>{i.nome} — {sede?.nome||"?"}</option>;
                })}
              </select>
            </div>
          </div>
          <div style={{ display:"flex", gap:8 }}>
            <button style={S.btn("primary")} onClick={salva}>{editId?"Salva modifiche":"Crea classe"}</button>
            <button style={S.btn("ghost")} onClick={()=>{ setStep("lista"); setEditId(null); setErr(""); }}>Annulla</button>
          </div>
        </div>
      )}

      {/* Lista */}
      <div style={S.card}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, flexWrap:"wrap", gap:8 }}>
          <div style={S.h2}>Classi ({classiVisibili.length})</div>
          <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
            <select style={{ ...S.select, width:"auto" }} value={filtroSede} onChange={e=>setFiltroSede(e.target.value)}>
              <option value="">Tutte le sedi</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
            {step!=="crea" && <button style={S.btn("primary")} onClick={()=>{ setForm({annualita:1,lettera:"A",indirizzoId:"",sedeId:""}); setEditId(null); setStep("crea"); }}>+ Nuova classe</button>}
          </div>
        </div>

        {classiVisibili.length===0
          ? <div style={S.empty}>Nessuna classe inserita.</div>
          : <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Classe</th>
                  <th style={S.th}>Sede</th>
                  <th style={S.th}>Indirizzo</th>
                  <th style={S.th}>Monte ore materie</th>
                  <th style={S.th}>Azioni</th>
                </tr>
              </thead>
              <tbody>
                {classiVisibili.map(c=>{
                  const ind = db.indirizzi.find(i=>i.id===c.indirizzoId);
                  const sede = db.sedi?.find(s=>s.id===c.sedeId);
                  const oreCompilate = c.monteOre?.filter(o=>o.ore>0).length||0;
                  const totMaterie = db.materie.filter(m=>m.indirizzoId===c.indirizzoId).length;
                  return (
                    <tr key={c.id}>
                      <td style={S.td}><strong style={{ fontSize:15 }}>{c.annualita}{c.lettera}</strong></td>
                      <td style={S.td}>{sede?.nome||"—"}</td>
                      <td style={S.td}>{ind?.nome||"—"}</td>
                      <td style={S.td}>
                        <span style={S.badge(oreCompilate===totMaterie&&totMaterie>0?"green":oreCompilate>0?"yellow":"")}>
                          {oreCompilate}/{totMaterie} materie con ore
                        </span>
                      </td>
                      <td style={S.td}>
                        <div style={{ display:"flex", gap:6 }}>
                          <button style={S.btn("success")} onClick={()=>apriMonteOre(c)}>📋 Monte ore</button>
                          <button style={S.btn("ghost")} onClick={()=>{ setForm({annualita:c.annualita,lettera:c.lettera,indirizzoId:c.indirizzoId,sedeId:c.sedeId}); setEditId(c.id); setStep("crea"); }}>Modifica</button>
                          <button style={S.btn("danger")} onClick={()=>elimina(c.id)}>Elimina</button>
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
// EDITOR MONTE ORE (sotto-componente di TabClassi)
// ─────────────────────────────────────────────
function MonteOreEditor({ db, update, notify, classeId, onBack }) {
  const classe = db.classi.find(c=>c.id===classeId);
  if (!classe) return null;

  const ind = db.indirizzi.find(i=>i.id===classe.indirizzoId);
  const materieIndirizzo = db.materie.filter(m=>m.indirizzoId===classe.indirizzoId);

  const [monteOre, setMonteOre] = useState(() => {
    const existing = {};
    (classe.monteOre||[]).forEach(o=>{ existing[o.materiaId]=o.ore; });
    return existing;
  });

  const [note, setNote] = useState(() => {
    const n = {};
    (classe.monteOre||[]).forEach(o=>{ if(o.note) n[o.materiaId]=o.note; });
    return n;
  });

  function setOre(materiaId, val) {
    const n = parseInt(val);
    setMonteOre(m=>({ ...m, [materiaId]: isNaN(n)||n<0 ? 0 : n }));
  }

  function salva() {
    const nuovoMonteOre = materieIndirizzo.map(m=>({
      materiaId: m.id,
      ore: monteOre[m.id]||0,
      note: note[m.id]||"",
    }));
    update("classi", db.classi.map(c=>c.id===classeId?{...c,monteOre:nuovoMonteOre}:c));
    notify("Monte ore salvato.");
    onBack();
  }

  const totaleOre = Object.values(monteOre).reduce((a,b)=>a+(b||0),0);
  const tipoColor = { "Lezione teorica":"blue","Laboratorio":"green","Esame":"red","Stage":"yellow","Esercitazione":"purple","Seminario":"","Altro":"" };

  return (
    <div>
      <div style={S.card}>
        <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:14 }}>
          <button style={S.btn("ghost")} onClick={onBack}>← Torna alle classi</button>
          <div style={S.h2}>Monte Ore — Classe <strong>{classe.annualita}{classe.lettera}</strong> {ind?.nome}</div>
        </div>

        <div style={{ display:"flex", gap:16, marginBottom:16, flexWrap:"wrap" }}>
          <div style={{ background:"#eff6ff", borderRadius:6, padding:"8px 14px", fontSize:13 }}>
            <strong>{totaleOre}</strong> ore totali annuali
          </div>
          <div style={{ background:"#f0fdf4", borderRadius:6, padding:"8px 14px", fontSize:13 }}>
            <strong>{materieIndirizzo.length}</strong> materie nell'indirizzo
          </div>
        </div>

        {materieIndirizzo.length===0
          ? <div style={S.empty}>Nessuna materia definita per questo indirizzo. Vai alla sezione Materie.</div>
          : <>
              <table style={S.table}>
                <thead>
                  <tr>
                    <th style={S.th}>Materia</th>
                    <th style={S.th}>Tipo</th>
                    <th style={S.th}>Ore annuali</th>
                    <th style={S.th}>Note / vincoli temporali</th>
                  </tr>
                </thead>
                <tbody>
                  {materieIndirizzo.map(m=>(
                    <tr key={m.id} style={{ background: monteOre[m.id]>0?"#fff":"#fffbeb" }}>
                      <td style={S.td}><strong>{m.nome}</strong></td>
                      <td style={S.td}><span style={S.badge(tipoColor[m.tipoAttivita]||"")}>{m.tipoAttivita}</span></td>
                      <td style={S.td}>
                        <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                          <input
                            type="number" min={0} max={999}
                            style={{ ...S.input, width:80, textAlign:"right" }}
                            value={monteOre[m.id]||""}
                            onChange={e=>setOre(m.id,e.target.value)}
                            placeholder="0"
                          />
                          <span style={{ fontSize:12, color:"#9ca3af" }}>h</span>
                        </div>
                      </td>
                      <td style={S.td}>
                        <input
                          style={{ ...S.input, fontSize:12 }}
                          value={note[m.id]||""}
                          onChange={e=>setNote(n=>({...n,[m.id]:e.target.value}))}
                          placeholder="es. solo 2° quadrimestre, preferibilmente al mattino…"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ marginTop:16, display:"flex", gap:8 }}>
                <button style={S.btn("primary")} onClick={salva}>💾 Salva monte ore</button>
                <button style={S.btn("ghost")} onClick={onBack}>Annulla</button>
              </div>
            </>
        }
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB: DOCENTI
// ─────────────────────────────────────────────
const docenteVuoto = () => ({
  nome:"", cognome:"", email:"", telefono:"",
  tipo:"interno",
  sediIds:[],
  maxGiornaliero:"", maxSettimanale:"", maxAnnuale:"",
  note:""
});

function TabDocenti({ db, update, notify }) {
  const [form, setForm] = useState(docenteVuoto());
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState("");
  const [expanded, setExpanded] = useState(null);

  function valida() {
    if (!form.nome.trim()||!form.cognome.trim()) return "Nome e cognome obbligatori.";
    if (form.email && !form.email.includes("@")) return "Email non valida.";
    if (form.sediIds.length===0) return "Seleziona almeno una sede.";
    const dup = db.docenti.find(d=>d.email&&d.email===form.email&&d.id!==editId);
    if (dup) return "Email già presente.";
    return null;
  }

  function salva() {
    const e=valida(); if(e){setErr(e);return;}
    if (editId) {
      update("docenti", db.docenti.map(d=>d.id===editId?{...d,...form}:d));
      notify("Docente aggiornato."); setEditId(null);
    } else {
      update("docenti", [...db.docenti, { id:uid(), ...form }]);
      notify("Docente aggiunto.");
    }
    setForm(docenteVuoto()); setErr("");
  }

  function elimina(id) {
    const usato=(db.abbinamenti||[]).some(a=>a.docenteId===id);
    if(usato){notify("Impossibile: docente presente in abbinamenti.","error");return;}
    update("docenti", db.docenti.filter(d=>d.id!==id));
    notify("Docente eliminato.");
  }

  function modifica(d) { setForm({...d}); setEditId(d.id); setErr(""); window.scrollTo(0,0); }
  function annulla() { setForm(docenteVuoto()); setEditId(null); setErr(""); }
  function toggleSede(id) { setForm(f=>({ ...f, sediIds: f.sediIds.includes(id)?f.sediIds.filter(x=>x!==id):[...f.sediIds,id] })); }

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>{editId?"✏️ Modifica Docente":"➕ Nuovo Docente"}</div>
        {err && <div style={S.alert("error")}>{err}</div>}

        <div style={S.row}>
          <div style={S.col(2)}>
            <label style={S.label}>Nome *</label>
            <input style={S.input} value={form.nome} onChange={e=>setForm(f=>({...f,nome:e.target.value}))} />
          </div>
          <div style={S.col(2)}>
            <label style={S.label}>Cognome *</label>
            <input style={S.input} value={form.cognome} onChange={e=>setForm(f=>({...f,cognome:e.target.value}))} />
          </div>
          <div style={S.col(2)}>
            <label style={S.label}>Email</label>
            <input type="email" style={S.input} value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} />
          </div>
          <div style={S.col(1.5)}>
            <label style={S.label}>Telefono</label>
            <input style={S.input} value={form.telefono} onChange={e=>setForm(f=>({...f,telefono:e.target.value}))} />
          </div>
          <div style={{ minWidth:130 }}>
            <label style={S.label}>Tipo *</label>
            <select style={S.select} value={form.tipo} onChange={e=>setForm(f=>({...f,tipo:e.target.value}))}>
              <option value="interno">Interno</option>
              <option value="esterno">Esterno</option>
            </select>
          </div>
        </div>

        <div style={S.divider}/>
        <div style={S.h3}>Sedi di operatività *</div>
        <div style={S.checkGrid}>
          {(db.sedi||[]).map(s=>(
            <label key={s.id} style={{ ...S.checkLabel, background: form.sediIds.includes(s.id)?"#eff6ff":"#fff", borderColor: form.sediIds.includes(s.id)?"#93c5fd":"#e5e7eb" }}>
              <input type="checkbox" checked={form.sediIds.includes(s.id)} onChange={()=>toggleSede(s.id)} />
              {s.nome}
            </label>
          ))}
        </div>

        <div style={S.divider}/>
        <div style={S.h3}>Massimali orari <span style={{ fontWeight:400, color:"#9ca3af", fontSize:12 }}>(opzionali — lascia vuoto per nessun limite)</span></div>
        <div style={S.row}>
          <div>
            <label style={S.label}>Max ore/giorno</label>
            <input type="number" min={1} style={{ ...S.input, width:110 }} value={form.maxGiornaliero} onChange={e=>setForm(f=>({...f,maxGiornaliero:e.target.value}))} placeholder="es. 6" />
          </div>
          <div>
            <label style={S.label}>Max ore/settimana</label>
            <input type="number" min={1} style={{ ...S.input, width:110 }} value={form.maxSettimanale} onChange={e=>setForm(f=>({...f,maxSettimanale:e.target.value}))} placeholder="es. 24" />
          </div>
          <div>
            <label style={S.label}>Max ore/anno</label>
            <input type="number" min={1} style={{ ...S.input, width:110 }} value={form.maxAnnuale} onChange={e=>setForm(f=>({...f,maxAnnuale:e.target.value}))} placeholder="es. 500" />
          </div>
          <div style={S.col(3)}>
            <label style={S.label}>Note</label>
            <input style={S.input} value={form.note} onChange={e=>setForm(f=>({...f,note:e.target.value}))} placeholder="es. disponibile solo 1° quadrimestre" />
          </div>
        </div>

        <div style={{ display:"flex", gap:8, marginTop:8 }}>
          <button style={S.btn("primary")} onClick={salva}>{editId?"Salva modifiche":"Aggiungi docente"}</button>
          {editId && <button style={S.btn("ghost")} onClick={annulla}>Annulla</button>}
        </div>
      </div>

      <div style={S.card}>
        <div style={S.h2}>Docenti ({db.docenti?.length||0})</div>
        {(!db.docenti||db.docenti.length===0)
          ? <div style={S.empty}>Nessun docente inserito.</div>
          : <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Docente</th>
                  <th style={S.th}>Tipo</th>
                  <th style={S.th}>Sedi</th>
                  <th style={S.th}>Max g/s/a</th>
                  <th style={S.th}>Materie abbinate</th>
                  <th style={S.th}>Azioni</th>
                </tr>
              </thead>
              <tbody>
                {db.docenti.map(d=>{
                  const abbinati = (db.abbinamenti||[]).filter(a=>a.docenteId===d.id);
                  const materieUniche = [...new Set(abbinati.map(a=>a.materiaId))];
                  return (
                    <tr key={d.id}>
                      <td style={S.td}>
                        <strong>{d.cognome} {d.nome}</strong>
                        {d.email && <div style={{ fontSize:12, color:"#6b7280" }}>{d.email}</div>}
                      </td>
                      <td style={S.td}><span style={S.badge(d.tipo==="interno"?"blue":"yellow")}>{d.tipo}</span></td>
                      <td style={S.td}>
                        <div style={{ display:"flex", flexWrap:"wrap", gap:2 }}>
                          {d.sediIds.map(id=>(
                            <span key={id} style={S.tag}>{db.sedi?.find(s=>s.id===id)?.nome||id}</span>
                          ))}
                        </div>
                      </td>
                      <td style={{ ...S.td, fontSize:12 }}>
                        {[d.maxGiornaliero,d.maxSettimanale,d.maxAnnuale].map((v,i)=>v?`${v}h`:"—").join(" / ")}
                      </td>
                      <td style={S.td}><span style={S.badge(materieUniche.length>0?"green":"")}>{materieUniche.length} materie</span></td>
                      <td style={S.td}>
                        <div style={{ display:"flex", gap:6 }}>
                          <button style={S.btn("ghost")} onClick={()=>modifica(d)}>Modifica</button>
                          <button style={S.btn("danger")} onClick={()=>elimina(d.id)}>Elimina</button>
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
// TAB: ABBINAMENTI (con ore assegnate per docente)
// ─────────────────────────────────────────────
function TabAbbinamenti({ db, update, notify }) {
  const [form, setForm] = useState({ docenteId:"", materiaId:"", classeId:"", oreAssegnate:"" });
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState("");
  const [filtroDocente, setFiltroDocente] = useState("");
  const [filtroSede, setFiltroSede] = useState("");

  const materiePerDocente = () => {
    if (!form.docenteId) return db.materie||[];
    const doc = (db.docenti||[]).find(d=>d.id===form.docenteId);
    if (!doc) return [];
    const indirizziSediDoc = (db.indirizzi||[]).filter(i=>doc.sediIds.includes(i.sedeId));
    return (db.materie||[]).filter(m=>indirizziSediDoc.some(i=>i.id===m.indirizzoId));
  };

  const classiPerMateria = () => {
    if (!form.materiaId) return [];
    const mat = (db.materie||[]).find(m=>m.id===form.materiaId);
    if (!mat) return [];
    return (db.classi||[]).filter(c=>c.indirizzoId===mat.indirizzoId);
  };

  // Calcola ore già assegnate ad altri docenti per stessa materia/classe
  function oreGiaAssegnate(materiaId, classeId, escludi=null) {
    return (db.abbinamenti||[])
      .filter(a=>a.materiaId===materiaId && a.classeId===classeId && a.id!==escludi)
      .reduce((s,a)=>s+(Number(a.oreAssegnate)||0), 0);
  }

  // Monte ore totale della materia per la classe
  function monteOreTotale(materiaId, classeId) {
    const classe = (db.classi||[]).find(c=>c.id===classeId);
    return classe?.monteOre?.find(o=>o.materiaId===materiaId)?.ore || 0;
  }

  function valida() {
    if (!form.docenteId||!form.materiaId||!form.classeId) return "Compila tutti i campi obbligatori.";
    const dup = (db.abbinamenti||[]).find(a=>
      a.docenteId===form.docenteId && a.materiaId===form.materiaId &&
      a.classeId===form.classeId && a.id!==editId
    );
    if (dup) return "Abbinamento già esistente per questo docente/materia/classe.";
    if (form.oreAssegnate) {
      const ore = Number(form.oreAssegnate);
      if (isNaN(ore)||ore<=0) return "Le ore assegnate devono essere un numero positivo.";
      const totale = monteOreTotale(form.materiaId, form.classeId);
      const altreOre = oreGiaAssegnate(form.materiaId, form.classeId, editId);
      if (totale>0 && altreOre+ore > totale) {
        return `Ore eccedenti: ${altreOre}h già assegnate + ${ore}h = ${altreOre+ore}h > ${totale}h (monte ore totale).`;
      }
    }
    return null;
  }

  function salva() {
    const e=valida(); if(e){setErr(e);return;}
    const payload = { docenteId:form.docenteId, materiaId:form.materiaId, classeId:form.classeId, oreAssegnate:form.oreAssegnate?Number(form.oreAssegnate):"" };
    if (editId) {
      update("abbinamenti",(db.abbinamenti||[]).map(a=>a.id===editId?{...a,...payload}:a));
      notify("Abbinamento aggiornato."); setEditId(null);
    } else {
      update("abbinamenti",[...(db.abbinamenti||[]),{id:uid(),...payload}]);
      notify("Abbinamento aggiunto.");
    }
    setForm(f=>({...f,materiaId:"",classeId:"",oreAssegnate:""})); setErr("");
  }

  function modifica(a) {
    setForm({ docenteId:a.docenteId, materiaId:a.materiaId, classeId:a.classeId, oreAssegnate:a.oreAssegnate||"" });
    setEditId(a.id); setErr("");
  }

  function elimina(id) {
    update("abbinamenti",(db.abbinamenti||[]).filter(a=>a.id!==id));
    notify("Abbinamento rimosso.");
  }

  function annulla() { setForm({ docenteId:"", materiaId:"", classeId:"", oreAssegnate:"" }); setEditId(null); setErr(""); }

  const abbFiltrati = (db.abbinamenti||[]).filter(a=>{
    if(filtroDocente && a.docenteId!==filtroDocente) return false;
    if(filtroSede){
      const classe=(db.classi||[]).find(c=>c.id===a.classeId);
      if(!classe||classe.sedeId!==filtroSede) return false;
    }
    return true;
  });

  const nomeDocente = id=>{ const d=(db.docenti||[]).find(d=>d.id===id); return d?`${d.cognome} ${d.nome}`:"—"; };
  const nomeMateria = id=>(db.materie||[]).find(m=>m.id===id)?.nome||"—";
  const nomeClasse  = id=>{ const c=(db.classi||[]).find(c=>c.id===id); if(!c) return "—"; const i=(db.indirizzi||[]).find(x=>x.id===c.indirizzoId); return `${c.annualita}${c.lettera} ${i?.nome||""}`; };
  const nomeSede    = classeId=>{ const c=(db.classi||[]).find(c=>c.id===classeId); return (db.sedi||[]).find(s=>s.id===c?.sedeId)?.nome||"—"; };

  // Preview ore per la coppia materia/classe selezionata nel form
  const previewOre = form.materiaId && form.classeId ? (() => {
    const totale   = monteOreTotale(form.materiaId, form.classeId);
    const altreOre = oreGiaAssegnate(form.materiaId, form.classeId, editId);
    const rimanenti = totale - altreOre;
    return { totale, altreOre, rimanenti };
  })() : null;

  // Raggruppa abbinamenti per materia+classe per mostrare alert bilanciamento
  const gruppiMatClasse = {};
  (db.abbinamenti||[]).forEach(a=>{
    const k=`${a.materiaId}__${a.classeId}`;
    if(!gruppiMatClasse[k]) gruppiMatClasse[k]={ materiaId:a.materiaId, classeId:a.classeId, abbinamenti:[] };
    gruppiMatClasse[k].abbinamenti.push(a);
  });

  const alertBilanciamento = Object.values(gruppiMatClasse).filter(g=>{
    if(g.abbinamenti.length<2) return false; // solo gruppi con più docenti
    const totale = monteOreTotale(g.materiaId, g.classeId);
    if(!totale) return false;
    const assegnate = g.abbinamenti.reduce((s,a)=>s+(Number(a.oreAssegnate)||0),0);
    return assegnate !== totale;
  });

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>{editId?"✏️ Modifica Abbinamento":"➕ Nuovo Abbinamento Docente → Materia → Classe"}</div>
        <p style={{ fontSize:13, color:"#6b7280", marginBottom:14 }}>
          Se più docenti coprono la stessa materia/classe, inserisci le <strong>ore assegnate</strong> a ciascuno.
          La somma deve corrispondere al monte ore totale della materia.
        </p>
        {err && <div style={S.alert("error")}>{err}</div>}

        <div style={S.row}>
          <div style={S.col(2)}>
            <label style={S.label}>Docente *</label>
            <select style={S.select} value={form.docenteId} onChange={e=>setForm(f=>({...f,docenteId:e.target.value,materiaId:"",classeId:"",oreAssegnate:""}))}>
              <option value="">— Seleziona docente —</option>
              {(db.docenti||[]).map(d=><option key={d.id} value={d.id}>{d.cognome} {d.nome}</option>)}
            </select>
          </div>
          <div style={S.col(2)}>
            <label style={S.label}>Materia *</label>
            <select style={S.select} value={form.materiaId} onChange={e=>setForm(f=>({...f,materiaId:e.target.value,classeId:"",oreAssegnate:""}))} disabled={!form.docenteId}>
              <option value="">— Seleziona materia —</option>
              {materiePerDocente().map(m=>{
                const ind=(db.indirizzi||[]).find(i=>i.id===m.indirizzoId);
                return <option key={m.id} value={m.id}>{m.nome} ({ind?.nome||"?"})</option>;
              })}
            </select>
          </div>
          <div style={S.col(2)}>
            <label style={S.label}>Classe *</label>
            <select style={S.select} value={form.classeId} onChange={e=>setForm(f=>({...f,classeId:e.target.value,oreAssegnate:""}))} disabled={!form.materiaId}>
              <option value="">— Seleziona classe —</option>
              {classiPerMateria().map(c=>{
                const sede=(db.sedi||[]).find(s=>s.id===c.sedeId);
                return <option key={c.id} value={c.id}>{c.annualita}{c.lettera} — {sede?.nome||"?"}</option>;
              })}
            </select>
          </div>
          <div style={{ minWidth:130 }}>
            <label style={S.label}>Ore assegnate</label>
            <input type="number" min={1} style={S.input} value={form.oreAssegnate}
              onChange={e=>setForm(f=>({...f,oreAssegnate:e.target.value}))}
              placeholder="es. 20" disabled={!form.classeId} />
          </div>
        </div>

        {/* Preview bilanciamento ore */}
        {previewOre && previewOre.totale > 0 && (
          <div style={{ ...S.alert(previewOre.rimanenti===0?"success":previewOre.rimanenti>0?"":"error"), marginBottom:12 }}>
            Monte ore materia: <strong>{previewOre.totale}h</strong> totali —
            già assegnate ad altri docenti: <strong>{previewOre.altreOre}h</strong> —
            disponibili per questo docente: <strong>{previewOre.rimanenti}h</strong>
          </div>
        )}

        <div style={{ display:"flex", gap:8 }}>
          <button style={S.btn("primary")} onClick={salva}>{editId?"Salva modifiche":"Aggiungi"}</button>
          {editId && <button style={S.btn("ghost")} onClick={annulla}>Annulla</button>}
        </div>
      </div>

      {/* Alert bilanciamento multi-docente */}
      {alertBilanciamento.length > 0 && (
        <div style={S.card}>
          <div style={S.h2}>⚠️ Ore non bilanciate ({alertBilanciamento.length} casi)</div>
          <p style={{ fontSize:13, color:"#6b7280", marginBottom:12 }}>
            Le seguenti materie hanno più docenti assegnati ma le ore non tornano con il monte ore.
          </p>
          <table style={S.table}>
            <thead><tr>
              <th style={S.th}>Materia</th><th style={S.th}>Classe</th>
              <th style={S.th}>Monte ore totale</th><th style={S.th}>Ore assegnate</th><th style={S.th}>Differenza</th>
            </tr></thead>
            <tbody>
              {alertBilanciamento.map(g=>{
                const tot = monteOreTotale(g.materiaId, g.classeId);
                const ass = g.abbinamenti.reduce((s,a)=>s+(Number(a.oreAssegnate)||0),0);
                return (
                  <tr key={`${g.materiaId}${g.classeId}`}>
                    <td style={S.td}>{nomeMateria(g.materiaId)}</td>
                    <td style={S.td}>{nomeClasse(g.classeId)}</td>
                    <td style={S.td}>{tot}h</td>
                    <td style={S.td}>{ass}h</td>
                    <td style={S.td}>
                      <span style={S.badge(ass>tot?"red":"yellow")}>
                        {ass>tot?`+${ass-tot}h eccedente`:`-${tot-ass}h mancante`}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Filtri */}
      <div style={{ ...S.card, padding:"12px 20px" }}>
        <div style={S.row}>
          <div>
            <label style={S.label}>Filtra per docente</label>
            <select style={S.select} value={filtroDocente} onChange={e=>setFiltroDocente(e.target.value)}>
              <option value="">Tutti i docenti</option>
              {(db.docenti||[]).map(d=><option key={d.id} value={d.id}>{d.cognome} {d.nome}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Filtra per sede</label>
            <select style={S.select} value={filtroSede} onChange={e=>setFiltroSede(e.target.value)}>
              <option value="">Tutte le sedi</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div style={{ alignSelf:"flex-end", fontSize:13, color:"#6b7280" }}>{abbFiltrati.length} abbinamenti</div>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.h2}>Abbinamenti ({abbFiltrati.length})</div>
        {abbFiltrati.length===0
          ? <div style={S.empty}>Nessun abbinamento trovato.</div>
          : <table style={S.table}>
              <thead><tr>
                <th style={S.th}>Docente</th>
                <th style={S.th}>Tipo</th>
                <th style={S.th}>Materia</th>
                <th style={S.th}>Classe</th>
                <th style={S.th}>Sede</th>
                <th style={S.th}>Ore assegnate</th>
                <th style={S.th}>Stato ore</th>
                <th style={S.th}>Azioni</th>
              </tr></thead>
              <tbody>
                {abbFiltrati.map(a=>{
                  const doc = (db.docenti||[]).find(d=>d.id===a.docenteId);
                  const totale = monteOreTotale(a.materiaId, a.classeId);
                  // Tutti gli abbinamenti della stessa materia/classe
                  const altriAbb = (db.abbinamenti||[]).filter(x=>x.materiaId===a.materiaId&&x.classeId===a.classeId);
                  const multiDocente = altriAbb.length > 1;
                  const totAssegnate = altriAbb.reduce((s,x)=>s+(Number(x.oreAssegnate)||0),0);
                  const bilanciato = !multiDocente || !totale || totAssegnate===totale;
                  return (
                    <tr key={a.id} style={{ background: multiDocente&&!bilanciato?"#fffbeb":"#fff" }}>
                      <td style={S.td}><strong>{nomeDocente(a.docenteId)}</strong></td>
                      <td style={S.td}><span style={S.badge(doc?.tipo==="interno"?"blue":"yellow")}>{doc?.tipo||"—"}</span></td>
                      <td style={S.td}>
                        {nomeMateria(a.materiaId)}
                        {multiDocente && <span style={{ ...S.badge("purple"), marginLeft:4 }}>multi-docente</span>}
                      </td>
                      <td style={S.td}><strong>{nomeClasse(a.classeId)}</strong></td>
                      <td style={S.td}>{nomeSede(a.classeId)}</td>
                      <td style={S.td}>
                        {a.oreAssegnate
                          ? <strong>{a.oreAssegnate}h</strong>
                          : <span style={{ color:"#9ca3af", fontSize:12 }}>
                              {multiDocente ? "⚠️ non specificato" : `${totale||"?"}h (totale)`}
                            </span>
                        }
                      </td>
                      <td style={S.td}>
                        {multiDocente
                          ? <span style={S.badge(bilanciato?"green":"yellow")}>
                              {bilanciato?"✓ bilanciato":`${totAssegnate}/${totale}h`}
                            </span>
                          : <span style={{ color:"#9ca3af", fontSize:12 }}>docente unico</span>
                        }
                      </td>
                      <td style={S.td}>
                        <div style={{ display:"flex", gap:6 }}>
                          <button style={S.btn("ghost")} onClick={()=>modifica(a)}>Modifica</button>
                          <button style={S.btn("danger")} onClick={()=>elimina(a.id)}>Rimuovi</button>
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
