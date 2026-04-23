import { useState } from 'react'
import { S, uid, GIORNI, TIPI_AULA } from '../lib/constants.js'

// ─────────────────────────────────────────────
// MODULO 4 — Aule
// Props: db, update, notify
// ─────────────────────────────────────────────
export default function Modulo4({ db, update, notify }) {
  const [tab, setTab] = useState('aule')
  const tabs = [
    { id:'aule',            label:'🏫 Aule' },
    { id:'idoneita',        label:'🔗 Idoneità Materie' },
    { id:'classi_aule',     label:'🏷 Aule per Classe' },
    { id:'indisponibilita', label:'⛔ Indisponibilità' },
  ]
  return (
    <div>
      <div style={S.nav}>
        {tabs.map(t => <button key={t.id} style={S.navBtn(tab === t.id)} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>
      <div style={S.page}>
        {tab==='aule'            && <TabAule           db={db} update={update} notify={notify} />}
        {tab==='idoneita'        && <TabIdoneita       db={db} update={update} notify={notify} />}
        {tab==='classi_aule'     && <TabClassiAule     db={db} update={update} notify={notify} />}
        {tab==='indisponibilita' && <TabIndisponibilita db={db} update={update} notify={notify} />}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────
// TAB 1: ANAGRAFICA AULE
// ─────────────────────────────────────────────
const aulaVuota = () => ({
  nome:"", sedeId:"", tipo:"teorica", capienza:"",
  dotazioni:[], nuovaDotazione:"", note:""
});

function TabAule({ db, update, notify }) {
  const [form, setForm] = useState(aulaVuota())
  const [editId, setEditId] = useState(null)
  const [err, setErr] = useState("")
  const [filtroSede, setFiltroSede] = useState("")
  const [filtroTipo, setFiltroTipo] = useState("")
  const [showImport, setShowImport] = useState(false)
  const [importSedeId, setImportSedeId] = useState("")
  const [importTipo, setImportTipo] = useState("teorica")
  const [importCapienza, setImportCapienza] = useState("")
  const [importText, setImportText] = useState("")

  function valida() {
    if (!form.nome.trim()) return "Inserisci il nome dell'aula."
    if (!form.sedeId) return "Seleziona una sede."
    return null
  }

  function salva() {
    const e = valida(); if (e) { setErr(e); return; }
    const payload = { nome: form.nome.trim(), sedeId: form.sedeId, tipo: form.tipo, capienza: form.capienza ? Number(form.capienza) : "", dotazioni: form.dotazioni, note: form.note }
    if (editId) {
      update("aule", (db.aule||[]).map(a => a.id===editId ? { ...a, ...payload } : a))
      notify("Aula aggiornata."); setEditId(null)
    } else {
      update("aule", [...(db.aule||[]), { id: uid(), ...payload }])
      notify("Aula aggiunta.")
    }
    setForm(aulaVuota()); setErr("")
  }

  function modifica(a) {
    setForm({ nome: a.nome, sedeId: a.sedeId, tipo: a.tipo, capienza: a.capienza||"", dotazioni: a.dotazioni||[], nuovaDotazione: "", note: a.note||"" })
    setEditId(a.id); setErr("")
  }

  function elimina(id) {
    update("aule", (db.aule||[]).filter(a => a.id!==id))
    update("auleMaterie", (db.auleMaterie||[]).filter(am => am.aulaId!==id))
    notify("Aula eliminata.")
  }

  function aggiungiDotazione() {
    if (!form.nuovaDotazione.trim()) return
    setForm(f => ({ ...f, dotazioni: [...f.dotazioni, f.nuovaDotazione.trim()], nuovaDotazione: "" }))
  }

  function rimuoviDotazione(d) {
    setForm(f => ({ ...f, dotazioni: f.dotazioni.filter(x => x!==d) }))
  }

  function annulla() { setForm(aulaVuota()); setEditId(null); setErr(""); }

  function importaMassivo() {
    if (!importSedeId) { notify("Seleziona una sede.", "error"); return; }
    const righe = importText.split("\n").map(r=>r.trim()).filter(Boolean);
    if (!righe.length) { notify("Nessuna aula da importare.", "error"); return; }
    const nuove = righe.map(nome => ({
      id:uid(), nome, sedeId:importSedeId, tipo:importTipo,
      capienza: importCapienza ? Number(importCapienza) : "",
      dotazioni:[], note:""
    }));
    update("aule", [...(db.aule||[]), ...nuove]);
    notify(`${nuove.length} aule importate.`);
    setImportText(""); setShowImport(false);
  }

  const auleFiltrate = (db.aule||[]).filter(a => {
    if (filtroSede && a.sedeId!==filtroSede) return false;
    if (filtroTipo && a.tipo!==filtroTipo)   return false;
    return true;
  });

  const tipoInfo = (v) => TIPI_AULA.find(t=>t.value===v)||TIPI_AULA[0];
  const nomeSede = id => db.sedi?.find(s=>s.id===id)?.nome||"—";

  // Raggruppa aule per sede per la vista
  const perSede = {};
  (db.sedi||[]).forEach(s => {
    perSede[s.id] = { sede:s, aule: auleFiltrate.filter(a=>a.sedeId===s.id) };
  });
  const sedeVisibili = Object.values(perSede).filter(g => g.aule.length>0 || (!filtroSede && !filtroTipo));

  return (
    <div>
      {/* FORM */}
      <div style={S.card}>
        <div style={S.h2}>{editId ? "✏️ Modifica Aula" : "➕ Nuova Aula"}</div>
        {err && <div style={S.alert("error")}>{err}</div>}

        <div style={S.row}>
          <div style={S.col(2)}>
            <label style={S.label}>Nome aula *</label>
            <input style={S.input} value={form.nome} onChange={e=>setForm(f=>({...f,nome:e.target.value}))} placeholder="es. Aula 1, Lab Meccanica, Sala A" />
          </div>
          <div style={S.col(1.5)}>
            <label style={S.label}>Sede *</label>
            <select style={S.select} value={form.sedeId} onChange={e=>setForm(f=>({...f,sedeId:e.target.value}))}>
              <option value="">— Seleziona —</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div style={S.col(1.5)}>
            <label style={S.label}>Tipo *</label>
            <select style={S.select} value={form.tipo} onChange={e=>setForm(f=>({...f,tipo:e.target.value}))}>
              {TIPI_AULA.map(t=><option key={t.value} value={t.value}>{t.icon} {t.label}</option>)}
            </select>
          </div>
          <div style={{ minWidth:100 }}>
            <label style={S.label}>Capienza (posti)</label>
            <input type="number" min={1} style={S.input} value={form.capienza} onChange={e=>setForm(f=>({...f,capienza:e.target.value}))} placeholder="es. 25" />
          </div>
        </div>

        {/* Dotazioni */}
        <div style={S.divider}/>
        <div style={S.h3}>Dotazioni dell'aula <span style={{ fontWeight:400, color:"#9ca3af", fontSize:12 }}>(aggiungile liberamente: LIM, proiettore, tornio, PC, ecc.)</span></div>
        <div style={{ display:"flex", gap:8, marginBottom:8, flexWrap:"wrap" }}>
          {(form.dotazioni||[]).map(d => (
            <span key={d} style={{ ...S.tagGray, cursor:"default" }}>
              {d}
              <button onClick={()=>rimuoviDotazione(d)} style={{ background:"none", border:"none", cursor:"pointer", color:"#9ca3af", padding:"0 0 0 4px", fontSize:13, lineHeight:1 }}>✕</button>
            </span>
          ))}
          {form.dotazioni.length===0 && <span style={{ fontSize:12, color:"#9ca3af" }}>Nessuna dotazione aggiunta.</span>}
        </div>
        <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:4 }}>
          <input
            style={{ ...S.input, maxWidth:260 }}
            value={form.nuovaDotazione}
            onChange={e=>setForm(f=>({...f,nuovaDotazione:e.target.value}))}
            onKeyDown={e=>{ if(e.key==="Enter"){ e.preventDefault(); aggiungiDotazione(); }}}
            placeholder="Scrivi dotazione e premi Invio o +"
          />
          <button style={S.btn("ghost")} onClick={aggiungiDotazione}>+ Aggiungi</button>
        </div>

        <div style={S.divider}/>
        <div style={S.row}>
          <div style={S.col(4)}>
            <label style={S.label}>Note</label>
            <input style={S.input} value={form.note} onChange={e=>setForm(f=>({...f,note:e.target.value}))} placeholder="es. accessibile solo al piano terra, manutenzione prevista…" />
          </div>
        </div>

        <div style={{ display:"flex", gap:8 }}>
          <button style={S.btn("primary")} onClick={salva}>{editId?"Salva modifiche":"Aggiungi aula"}</button>
          {editId && <button style={S.btn("ghost")} onClick={annulla}>Annulla</button>}
        </div>

        {/* Import massivo */}
        <div style={S.divider}/>
        <div style={{ display:"flex", gap:8, alignItems:"center" }}>
          <button style={S.btn(showImport?"ghost":"warning")} onClick={()=>setShowImport(v=>!v)}>
            {showImport?"✕ Chiudi":"📋 Import massivo aule"}
          </button>
          <span style={{ fontSize:12, color:"#6b7280" }}>Incolla una lista di nomi aula (una per riga)</span>
        </div>
        {showImport && (
          <div style={{ ...S.section, marginTop:12 }}>
            <div style={S.h3}>Import massivo</div>
            <div style={S.row}>
              <div style={S.col(2)}>
                <label style={S.label}>Sede *</label>
                <select style={S.select} value={importSedeId} onChange={e=>setImportSedeId(e.target.value)}>
                  <option value="">— Seleziona —</option>
                  {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
                </select>
              </div>
              <div style={S.col(1.5)}>
                <label style={S.label}>Tipo (uguale per tutte)</label>
                <select style={S.select} value={importTipo} onChange={e=>setImportTipo(e.target.value)}>
                  {TIPI_AULA.map(t=><option key={t.value} value={t.value}>{t.icon} {t.label}</option>)}
                </select>
              </div>
              <div style={{ minWidth:120 }}>
                <label style={S.label}>Capienza (uguale per tutte)</label>
                <input type="number" min={1} style={S.input} value={importCapienza} onChange={e=>setImportCapienza(e.target.value)} placeholder="es. 25" />
              </div>
            </div>
            <label style={S.label}>Nomi aule (una per riga) *</label>
            <textarea
              style={{ ...S.input, height:120, resize:"vertical", fontFamily:"monospace" }}
              value={importText}
              onChange={e=>setImportText(e.target.value)}
              placeholder={"Aula 1\nAula 2\nLab Informatica\nLab Meccanica\nPalestra"}
            />
            <button style={{ ...S.btn("success"), marginTop:8 }} onClick={importaMassivo}>
              Importa {importText.split("\n").filter(r=>r.trim()).length} aule
            </button>
          </div>
        )}
      </div>

      {/* Filtri */}
      <div style={{ ...S.card, padding:"12px 20px" }}>
        <div style={S.row}>
          <div>
            <label style={S.label}>Filtra per sede</label>
            <select style={S.select} value={filtroSede} onChange={e=>setFiltroSede(e.target.value)}>
              <option value="">Tutte le sedi</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Filtra per tipo</label>
            <select style={S.select} value={filtroTipo} onChange={e=>setFiltroTipo(e.target.value)}>
              <option value="">Tutti i tipi</option>
              {TIPI_AULA.map(t=><option key={t.value} value={t.value}>{t.icon} {t.label}</option>)}
            </select>
          </div>
          <div style={{ alignSelf:"flex-end", fontSize:13, color:"#6b7280" }}>{auleFiltrate.length} aule</div>
        </div>
      </div>

      {/* Lista raggruppata per sede */}
      {auleFiltrate.length === 0
        ? <div style={S.card}><div style={S.empty}>Nessuna aula trovata.</div></div>
        : Object.values(perSede).filter(g=>g.aule.length>0).map(({ sede, aule }) => (
          <div key={sede.id} style={S.card}>
            <div style={S.h2}>🏫 {sede.nome} <span style={{ fontSize:13, fontWeight:400, color:"#6b7280" }}>— {aule.length} aule</span></div>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Aula</th>
                  <th style={S.th}>Tipo</th>
                  <th style={S.th}>Capienza</th>
                  <th style={S.th}>Dotazioni</th>
                  <th style={S.th}>Materie idonee</th>
                  <th style={S.th}>Classe di casa</th>
                  <th style={S.th}>Note</th>
                  <th style={S.th}>Azioni</th>
                </tr>
              </thead>
              <tbody>
                {aule.map(a => {
                  const tipo = tipoInfo(a.tipo);
                  const nMaterie = (db.auleMaterie||[]).filter(am=>am.aulaId===a.id).length;
                  const classeDefault = (db.classi||[]).find(c=>c.classeDefaultAulaId===a.id);
                  const nomeClasseDefault = classeDefault
                    ? `${classeDefault.annualita}${classeDefault.lettera}`
                    : "—";
                  return (
                    <tr key={a.id}>
                      <td style={S.td}><strong>{a.nome}</strong></td>
                      <td style={S.td}><span style={S.badge(a.tipo==="laboratorio"?"green":a.tipo==="informatica"?"blue":a.tipo==="palestra"?"yellow":"")}>{tipo.icon} {tipo.label}</span></td>
                      <td style={S.td}>{a.capienza ? `${a.capienza} posti` : "—"}</td>
                      <td style={S.td}>
                        <div style={{ display:"flex", flexWrap:"wrap" }}>
                          {(a.dotazioni||[]).length===0
                            ? <span style={{ color:"#9ca3af", fontSize:12 }}>—</span>
                            : (a.dotazioni||[]).map(d=><span key={d} style={S.tagGray}>{d}</span>)
                          }
                        </div>
                      </td>
                      <td style={S.td}><span style={S.badge(nMaterie>0?"teal":"")}>{nMaterie} materie</span></td>
                      <td style={S.td}><span style={S.badge(classeDefault?"purple":"")}>{nomeClasseDefault}</span></td>
                      <td style={{ ...S.td, fontSize:12, color:"#6b7280", fontStyle:"italic" }}>{a.note||"—"}</td>
                      <td style={S.td}>
                        <div style={{ display:"flex", gap:6 }}>
                          <button style={S.btn("ghost")} onClick={()=>modifica(a)}>Modifica</button>
                          <button style={S.btn("danger")} onClick={()=>elimina(a.id)}>Elimina</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))
      }
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB 2: IDONEITÀ AULE → MATERIE
// ─────────────────────────────────────────────
function TabIdoneita({ db, update, notify }) {
  const [aulaId, setAulaId] = useState("");
  const [filtroSede, setFiltroSede] = useState("");

  const aula = (db.aule||[]).find(a=>a.id===aulaId);
  const materieAula = new Set((db.auleMaterie||[]).filter(am=>am.aulaId===aulaId).map(am=>am.materiaId));

  // Materie della stessa sede dell'aula
  const materieDisp = aula
    ? (db.materie||[]).filter(m => {
        const ind = (db.indirizzi||[]).find(i=>i.id===m.indirizzoId);
        return ind && ind.sedeId===aula.sedeId;
      })
    : [];

  function toggleMateria(materiaId) {
    if (materieAula.has(materiaId)) {
      update("auleMaterie", (db.auleMaterie||[]).filter(am=>!(am.aulaId===aulaId&&am.materiaId===materiaId)));
    } else {
      update("auleMaterie", [...(db.auleMaterie||[]), { id:uid(), aulaId, materiaId }]);
    }
  }

  function selezionaTutte() {
    const esistenti = new Set((db.auleMaterie||[]).filter(am=>am.aulaId===aulaId).map(am=>am.materiaId));
    const nuove = materieDisp.filter(m=>!esistenti.has(m.id)).map(m=>({ id:uid(), aulaId, materiaId:m.id }));
    update("auleMaterie", [...(db.auleMaterie||[]), ...nuove]);
    notify(`${nuove.length} materie aggiunte.`);
  }

  function deselezionaTutte() {
    update("auleMaterie", (db.auleMaterie||[]).filter(am=>am.aulaId!==aulaId));
    notify("Tutte le materie rimosse da questa aula.");
  }

  // Raggruppa materie per indirizzo
  const perIndirizzo = {};
  materieDisp.forEach(m => {
    if (!perIndirizzo[m.indirizzoId]) perIndirizzo[m.indirizzoId] = [];
    perIndirizzo[m.indirizzoId].push(m);
  });

  const auleFiltrate = (db.aule||[]).filter(a => !filtroSede || a.sedeId===filtroSede);

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>🔗 Idoneità Aule per Materia</div>
        <p style={{ fontSize:13, color:"#6b7280", marginBottom:14 }}>
          Indica quali materie possono essere svolte in ciascuna aula. Il sistema terrà conto di questo nella pianificazione
          (es. Laboratorio Meccanica → solo materie di laboratorio meccanico).
          Le aule senza restrizioni specifiche sono considerate idonee a qualsiasi materia.
        </p>
        <div style={S.row}>
          <div>
            <label style={S.label}>Filtra per sede</label>
            <select style={S.select} value={filtroSede} onChange={e=>{ setFiltroSede(e.target.value); setAulaId(""); }}>
              <option value="">Tutte le sedi</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div style={S.col(2)}>
            <label style={S.label}>Seleziona aula</label>
            <select style={S.select} value={aulaId} onChange={e=>setAulaId(e.target.value)}>
              <option value="">— Seleziona un'aula —</option>
              {auleFiltrate.map(a=>{
                const tipoI = TIPI_AULA.find(t=>t.value===a.tipo);
                const sede = (db.sedi||[]).find(s=>s.id===a.sedeId);
                const n = (db.auleMaterie||[]).filter(am=>am.aulaId===a.id).length;
                return <option key={a.id} value={a.id}>{tipoI?.icon} {a.nome} — {sede?.nome||"?"} ({n} materie)</option>;
              })}
            </select>
          </div>
        </div>
      </div>

      {aulaId && aula && (
        <div style={S.card}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:8, marginBottom:14 }}>
            <div>
              <div style={S.h2}>
                {TIPI_AULA.find(t=>t.value===aula.tipo)?.icon} {aula.nome}
                <span style={{ fontSize:13, fontWeight:400, color:"#6b7280", marginLeft:8 }}>— {(db.sedi||[]).find(s=>s.id===aula.sedeId)?.nome}</span>
              </div>
              <div style={{ fontSize:13, color:"#6b7280" }}>
                {materieAula.size} materie abilitate su {materieDisp.length} disponibili per questa sede
              </div>
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <button style={S.btn("success")} onClick={selezionaTutte}>✓ Seleziona tutte</button>
              <button style={S.btn("ghost")} onClick={deselezionaTutte}>✕ Deseleziona tutte</button>
            </div>
          </div>

          {materieDisp.length===0
            ? <div style={S.empty}>Nessuna materia configurata per questa sede nel Modulo 2.</div>
            : Object.entries(perIndirizzo).map(([indirizzoId, materie]) => {
                const ind = (db.indirizzi||[]).find(i=>i.id===indirizzoId);
                return (
                  <div key={indirizzoId} style={{ marginBottom:16 }}>
                    <div style={S.h3}>{ind?.nome||"Indirizzo sconosciuto"}</div>
                    <div style={S.checkGrid}>
                      {materie.map(m => {
                        const checked = materieAula.has(m.id);
                        return (
                          <label key={m.id} style={S.checkLabel(checked)}>
                            <input type="checkbox" checked={checked} onChange={()=>toggleMateria(m.id)} />
                            <span>{m.nome}</span>
                            <span style={{ fontSize:11, color:"#9ca3af", marginLeft:"auto" }}>{m.tipoAttivita}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })
          }
        </div>
      )}

      {/* Riepilogo */}
      {!aulaId && (
        <div style={S.card}>
          <div style={S.h2}>Riepilogo idoneità</div>
          {auleFiltrate.length===0
            ? <div style={S.empty}>Nessuna aula configurata. Vai alla sezione Aule.</div>
            : <table style={S.table}>
                <thead><tr>
                  <th style={S.th}>Aula</th>
                  <th style={S.th}>Sede</th>
                  <th style={S.th}>Tipo</th>
                  <th style={S.th}>Materie abilitate</th>
                  <th style={S.th}>Azioni</th>
                </tr></thead>
                <tbody>
                  {auleFiltrate.map(a=>{
                    const n=(db.auleMaterie||[]).filter(am=>am.aulaId===a.id).length;
                    const tipo=TIPI_AULA.find(t=>t.value===a.tipo);
                    return (
                      <tr key={a.id}>
                        <td style={S.td}><strong>{a.nome}</strong></td>
                        <td style={S.td}>{(db.sedi||[]).find(s=>s.id===a.sedeId)?.nome||"—"}</td>
                        <td style={S.td}>{tipo?.icon} {tipo?.label}</td>
                        <td style={S.td}>
                          {n===0
                            ? <span style={{ color:"#9ca3af", fontSize:12 }}>Nessuna restrizione (idonea a tutte)</span>
                            : <span style={S.badge("teal")}>{n} materie</span>
                          }
                        </td>
                        <td style={S.td}><button style={S.btn("primary")} onClick={()=>setAulaId(a.id)}>Gestisci</button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
          }
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB 3: CLASSI E AULE DI CASA
// ─────────────────────────────────────────────
function TabClassiAule({ db, update, notify }) {
  const [filtroSede, setFiltroSede] = useState("");

  const classiFiltrate = (db.classi||[]).filter(c => !filtroSede || c.sedeId===filtroSede);

  function setAulaDefault(classeId, aulaId) {
    update("classi", (db.classi||[]).map(c => c.id===classeId ? { ...c, classeDefaultAulaId: aulaId||"" } : c));
  }

  function setAuleSecondarie(classeId, aulaId, checked) {
    update("classi", (db.classi||[]).map(c => {
      if (c.id!==classeId) return c;
      const curr = c.auleSecondarie||[];
      return { ...c, auleSecondarie: checked ? [...curr.filter(x=>x!==aulaId), aulaId] : curr.filter(x=>x!==aulaId) };
    }));
  }

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>🎓 Classi e Aule di Casa</div>
        <p style={{ fontSize:13, color:"#6b7280", marginBottom:14 }}>
          Assegna ad ogni classe un'<strong>aula principale</strong> (dove la classe sta di default) e
          un set di <strong>aule secondarie</strong> preferite (es. laboratori che usa abitualmente).
          Il sistema minimizzerà gli spostamenti cercando di usare prima queste aule.
        </p>
        <div style={S.row}>
          <div>
            <label style={S.label}>Filtra per sede</label>
            <select style={S.select} value={filtroSede} onChange={e=>setFiltroSede(e.target.value)}>
              <option value="">Tutte le sedi</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
        </div>
      </div>

      {classiFiltrate.length===0
        ? <div style={S.card}><div style={S.empty}>Nessuna classe trovata. Configurale nel Modulo 2.</div></div>
        : classiFiltrate.map(c => {
            const ind  = (db.indirizzi||[]).find(i=>i.id===c.indirizzoId);
            const sede = (db.sedi||[]).find(s=>s.id===c.sedeId);
            const auleSede = (db.aule||[]).filter(a=>a.sedeId===c.sedeId);
            const aulaDefault = auleSede.find(a=>a.id===c.classeDefaultAulaId);
            const auleSecondarie = c.auleSecondarie||[];

            return (
              <div key={c.id} style={S.card}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, flexWrap:"wrap", gap:8 }}>
                  <div style={{ ...S.h2, marginBottom:0 }}>
                    <span style={{ fontSize:20, fontWeight:800 }}>{c.annualita}{c.lettera}</span>
                    <span style={{ fontSize:14, fontWeight:400, color:"#6b7280", marginLeft:8 }}>{ind?.nome||"?"} — {sede?.nome||"?"}</span>
                  </div>
                  {aulaDefault && <span style={S.badge("green")}>✓ Aula assegnata: {aulaDefault.nome}</span>}
                </div>

                <div style={S.row}>
                  <div style={S.col(2)}>
                    <label style={S.label}>Aula principale (di casa)</label>
                    <select style={S.select} value={c.classeDefaultAulaId||""} onChange={e=>setAulaDefault(c.id, e.target.value)}>
                      <option value="">— Nessuna aula principale —</option>
                      {auleSede.filter(a=>a.tipo==="teorica"||a.tipo==="altro"||a.tipo==="magna").map(a=>(
                        <option key={a.id} value={a.id}>{a.nome}{a.capienza?` (${a.capienza} posti)`:""}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {auleSede.length > 0 && (
                  <>
                    <label style={{ ...S.label, marginTop:8 }}>Aule secondarie preferite (laboratori, informatica, ecc.)</label>
                    <div style={S.checkGrid}>
                      {auleSede.filter(a=>a.id!==(c.classeDefaultAulaId||"")).map(a=>{
                        const tipo=TIPI_AULA.find(t=>t.value===a.tipo);
                        const checked=auleSecondarie.includes(a.id);
                        return (
                          <label key={a.id} style={S.checkLabel(checked)}>
                            <input type="checkbox" checked={checked} onChange={e=>setAuleSecondarie(c.id, a.id, e.target.checked)} />
                            <span>{tipo?.icon} {a.nome}</span>
                          </label>
                        );
                      })}
                    </div>
                  </>
                )}

                {auleSede.length===0 && (
                  <div style={{ fontSize:13, color:"#9ca3af", fontStyle:"italic" }}>Nessuna aula configurata per questa sede.</div>
                )}
              </div>
            );
          })
      }
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB 4: INDISPONIBILITÀ AULE
// ─────────────────────────────────────────────
function TabIndisponibilita({ db, update, notify }) {
  const vuoto = { aulaId:"", tipo:"manutenzione", dataInizio:"", dataFine:"", ricorrente:false, giorni:[], fasciaInizio:"", fasciaFine:"", nota:"" };
  const [form, setForm] = useState(vuoto);
  const [editId, setEditId] = useState(null);
  const [err, setErr] = useState("");
  const [filtroSede, setFiltroSede] = useState("");
  const [filtroAula, setFiltroAula] = useState("");

  const TIPI_INDISP = [
    { value:"manutenzione", label:"Manutenzione / Lavori" },
    { value:"evento",       label:"Evento speciale" },
    { value:"prenotata",    label:"Prenotazione esterna" },
    { value:"chiusura",     label:"Chiusura" },
    { value:"altro",        label:"Altro" },
  ];

  function valida() {
    if (!form.aulaId)    return "Seleziona un'aula.";
    if (!form.dataInizio || !form.dataFine) return "Inserisci date inizio e fine.";
    if (form.dataInizio > form.dataFine)    return "La data inizio deve precedere la data fine.";
    if (form.ricorrente && form.giorni.length===0) return "Seleziona almeno un giorno per l'indisponibilità ricorrente.";
    return null;
  }

  function salva() {
    const e=valida(); if(e){setErr(e);return;}
    const payload = { aulaId:form.aulaId, tipo:form.tipo, dataInizio:form.dataInizio, dataFine:form.dataFine, ricorrente:form.ricorrente, giorni:form.giorni, fasciaInizio:form.fasciaInizio, fasciaFine:form.fasciaFine, nota:form.nota };
    if (editId) {
      update("indisponibilitaAule", (db.indisponibilitaAule||[]).map(i=>i.id===editId?{...i,...payload}:i));
      notify("Indisponibilità aggiornata."); setEditId(null);
    } else {
      update("indisponibilitaAule", [...(db.indisponibilitaAule||[]), { id:uid(), ...payload }]);
      notify("Indisponibilità aggiunta.");
    }
    setForm(vuoto); setErr("");
  }

  function elimina(id) {
    update("indisponibilitaAule", (db.indisponibilitaAule||[]).filter(i=>i.id!==id));
    notify("Indisponibilità eliminata.");
  }

  function modifica(i) {
    setForm({ aulaId:i.aulaId, tipo:i.tipo, dataInizio:i.dataInizio, dataFine:i.dataFine, ricorrente:i.ricorrente||false, giorni:i.giorni||[], fasciaInizio:i.fasciaInizio||"", fasciaFine:i.fasciaFine||"", nota:i.nota||"" });
    setEditId(i.id); setErr("");
  }

  function annulla() { setForm(vuoto); setEditId(null); setErr(""); }
  function toggleGiorno(g) { setForm(f=>({ ...f, giorni: f.giorni.includes(g)?f.giorni.filter(x=>x!==g):[...f.giorni,g] })); }

  const auleFiltrate = (db.aule||[]).filter(a=>!filtroSede||a.sedeId===filtroSede);
  const inDispFiltrate = (db.indisponibilitaAule||[]).filter(i=>{
    if (filtroAula && i.aulaId!==filtroAula) return false;
    if (filtroSede) { const a=(db.aule||[]).find(a=>a.id===i.aulaId); if(!a||a.sedeId!==filtroSede) return false; }
    return true;
  });

  const nomeAula = id => { const a=(db.aule||[]).find(a=>a.id===id); return a?a.nome:"—"; };
  const nomeSede = aulaId => { const a=(db.aule||[]).find(a=>a.id===aulaId); return (db.sedi||[]).find(s=>s.id===a?.sedeId)?.nome||"—"; };
  const labelTipo = v => TIPI_INDISP.find(t=>t.value===v)?.label||v;

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>{editId?"✏️ Modifica Indisponibilità":"➕ Nuova Indisponibilità Aula"}</div>
        <p style={{ fontSize:13, color:"#6b7280", marginBottom:14 }}>
          Registra i periodi in cui un'aula non è disponibile (manutenzione, eventi, ecc.). Il sistema escluderà automaticamente questi slot.
        </p>
        {err && <div style={S.alert("error")}>{err}</div>}

        <div style={S.row}>
          <div style={S.col(2)}>
            <label style={S.label}>Aula *</label>
            <select style={S.select} value={form.aulaId} onChange={e=>setForm(f=>({...f,aulaId:e.target.value}))}>
              <option value="">— Seleziona aula —</option>
              {(db.aule||[]).map(a=>{
                const sede=(db.sedi||[]).find(s=>s.id===a.sedeId);
                return <option key={a.id} value={a.id}>{a.nome} — {sede?.nome||"?"}</option>;
              })}
            </select>
          </div>
          <div style={S.col(1.5)}>
            <label style={S.label}>Tipo *</label>
            <select style={S.select} value={form.tipo} onChange={e=>setForm(f=>({...f,tipo:e.target.value}))}>
              {TIPI_INDISP.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}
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

        {/* Fascia oraria opzionale */}
        <div style={S.row}>
          <div>
            <label style={S.label}>Fascia oraria (opzionale — se tutta la giornata lascia vuoto)</label>
            <div style={{ display:"flex", gap:8, alignItems:"center" }}>
              <input type="time" style={{ ...S.input, width:110 }} value={form.fasciaInizio} onChange={e=>setForm(f=>({...f,fasciaInizio:e.target.value}))} />
              <span style={{ fontSize:13 }}>–</span>
              <input type="time" style={{ ...S.input, width:110 }} value={form.fasciaFine} onChange={e=>setForm(f=>({...f,fasciaFine:e.target.value}))} />
            </div>
          </div>
        </div>

        {/* Ricorrenza settimanale */}
        <div style={{ ...S.row, alignItems:"center" }}>
          <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer", fontSize:13 }}>
            <input type="checkbox" checked={form.ricorrente} onChange={e=>setForm(f=>({...f,ricorrente:e.target.checked}))} />
            <strong>Indisponibilità ricorrente</strong> (si ripete ogni settimana nei giorni selezionati, nel periodo indicato)
          </label>
        </div>

        {form.ricorrente && (
          <div style={{ marginBottom:12 }}>
            <label style={S.label}>Giorni *</label>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              {GIORNI.map(g=>(
                <label key={g} style={{ display:"flex", alignItems:"center", gap:4, cursor:"pointer", fontSize:13, padding:"4px 10px", borderRadius:4, border:`1px solid ${form.giorni.includes(g)?"#93c5fd":"#e5e7eb"}`, background:form.giorni.includes(g)?"#eff6ff":"#fff" }}>
                  <input type="checkbox" checked={form.giorni.includes(g)} onChange={()=>toggleGiorno(g)} />
                  {g}
                </label>
              ))}
            </div>
          </div>
        )}

        <div style={S.row}>
          <div style={S.col(4)}>
            <label style={S.label}>Nota</label>
            <input style={S.input} value={form.nota} onChange={e=>setForm(f=>({...f,nota:e.target.value}))} placeholder="es. ristrutturazione, evento aziendale, chiusura straordinaria…" />
          </div>
        </div>

        <div style={{ display:"flex", gap:8 }}>
          <button style={S.btn("primary")} onClick={salva}>{editId?"Salva modifiche":"Aggiungi indisponibilità"}</button>
          {editId && <button style={S.btn("ghost")} onClick={annulla}>Annulla</button>}
        </div>
      </div>

      {/* Filtri */}
      <div style={{ ...S.card, padding:"12px 20px" }}>
        <div style={S.row}>
          <div>
            <label style={S.label}>Filtra per sede</label>
            <select style={S.select} value={filtroSede} onChange={e=>{ setFiltroSede(e.target.value); setFiltroAula(""); }}>
              <option value="">Tutte</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Filtra per aula</label>
            <select style={S.select} value={filtroAula} onChange={e=>setFiltroAula(e.target.value)}>
              <option value="">Tutte</option>
              {auleFiltrate.map(a=><option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </div>
          <div style={{ alignSelf:"flex-end", fontSize:13, color:"#6b7280" }}>{inDispFiltrate.length} indisponibilità</div>
        </div>
      </div>

      <div style={S.card}>
        <div style={S.h2}>Indisponibilità aule ({inDispFiltrate.length})</div>
        {inDispFiltrate.length===0
          ? <div style={S.empty}>Nessuna indisponibilità registrata.</div>
          : <table style={S.table}>
              <thead><tr>
                <th style={S.th}>Aula</th>
                <th style={S.th}>Sede</th>
                <th style={S.th}>Tipo</th>
                <th style={S.th}>Dal</th>
                <th style={S.th}>Al</th>
                <th style={S.th}>Fascia</th>
                <th style={S.th}>Ricorrente</th>
                <th style={S.th}>Nota</th>
                <th style={S.th}>Azioni</th>
              </tr></thead>
              <tbody>
                {inDispFiltrate.sort((a,b)=>a.dataInizio.localeCompare(b.dataInizio)).map(i=>(
                  <tr key={i.id}>
                    <td style={S.td}><strong>{nomeAula(i.aulaId)}</strong></td>
                    <td style={S.td}>{nomeSede(i.aulaId)}</td>
                    <td style={S.td}><span style={S.badge("red")}>{labelTipo(i.tipo)}</span></td>
                    <td style={S.td}>{i.dataInizio}</td>
                    <td style={S.td}>{i.dataFine}</td>
                    <td style={S.td}>{i.fasciaInizio&&i.fasciaFine?`${i.fasciaInizio}–${i.fasciaFine}`:"Tutto il giorno"}</td>
                    <td style={S.td}>{i.ricorrente?<span style={S.badge("yellow")}>Sì — {(i.giorni||[]).map(g=>g.slice(0,3)).join(", ")}</span>:"No"}</td>
                    <td style={{ ...S.td, fontSize:12, color:"#6b7280", fontStyle:"italic" }}>{i.nota||"—"}</td>
                    <td style={S.td}>
                      <div style={{ display:"flex", gap:6 }}>
                        <button style={S.btn("ghost")} onClick={()=>modifica(i)}>Modifica</button>
                        <button style={S.btn("danger")} onClick={()=>elimina(i.id)}>Elimina</button>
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
