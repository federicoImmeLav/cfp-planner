import { useState, useCallback } from 'react'
import { S, uid, GIORNI } from '../lib/constants.js'
import * as XLSX from 'xlsx'

const GIORNI_MAP = { 'Lunedì':1,'Martedì':2,'Mercoledì':3,'Giovedì':4,'Venerdì':5,'Sabato':6 }

function toMinutes(t) { if (!t) return 0; const [h,m] = t.split(':').map(Number); return h*60+m }
function toTime(m) { return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}` }

// ─────────────────────────────────────────────
// MODULO 5 — Pianificazione
// Props: db, update, notify
// ─────────────────────────────────────────────
export default function Modulo5({ db, update, notify }) {
  const [tab, setTab] = useState('dashboard')
  const tabs = [
    { id:'dashboard', label:'📊 Dashboard' },
    { id:'genera',    label:'⚡ Genera Orario' },
    { id:'vista',     label:'📅 Vista Orario' },
    { id:'report',    label:'📈 Report Ore' },
    { id:'export',    label:'📥 Export Excel' },
  ]
  return (
    <div>
      <div style={S.nav}>
        {tabs.map(t => <button key={t.id} style={S.navBtn(tab === t.id)} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>
      <div style={S.page}>
        {tab==='dashboard' && <TabDashboard  db={db} setTab={setTab} />}
        {tab==='genera'    && <TabGenera     db={db} update={update} notify={notify} setTab={setTab} />}
        {tab==='vista'     && <TabVista      db={db} />}
        {tab==='report'    && <TabReport     db={db} />}
        {tab==='export'    && <TabExport     db={db} notify={notify} />}
      </div>
    </div>
  )
}

function generaFasce(sede) {
  if (!sede) return [];
  const fasce = [];
  let cur = toMinutes(sede.orarioInizio || "08:00");
  const fine = toMinutes(sede.orarioFine || "17:00");
  const pI = sede.pausaInizio ? toMinutes(sede.pausaInizio) : null;
  const pF = sede.pausaFine ? toMinutes(sede.pausaFine) : null;
  const u = sede.unitaMinuti || 60;
  while (cur < fine) {
    if (pI && pF && cur >= pI && cur < pF) { cur += u; continue; }
    fasce.push({ inizio: toTime(cur), fine: toTime(cur + u), minInizio: cur });
    cur += u;
  }
  return fasce;
}

function dateRange(startStr, endStr) {
  const dates = [];
  const cur = new Date(startStr);
  const end = new Date(endStr);
  while (cur <= end) { dates.push(new Date(cur)); cur.setDate(cur.getDate()+1); }
  return dates;
}

function dateToKey(d) { return d.toISOString().split("T")[0]; }

function getNomeGiorno(d) {
  const map = ["Domenica","Lunedì","Martedì","Mercoledì","Giovedì","Venerdì","Sabato"];
  return map[d.getDay()];
}

// ─────────────────────────────────────────────
// MOTORE DI PIANIFICAZIONE
// Logica: per ogni classe, per ogni giornata disponibile,
// riempie gli slot dall'alto verso il basso senza buchi.
// Se la prima fascia non ha nessuna materia pianificabile
// scala alla fascia successiva come nuovo inizio.
// ─────────────────────────────────────────────
function pianifica(db) {
  const anno = db.anniScolastici?.find(a => a.id === db.annoAttivoId);
  if (!anno) return { lezioni:[], errori:["Nessun anno scolastico attivo."], avvisi:[] };

  const lezioni = [];
  const errori  = [];
  const avvisi  = [];

  // ── Indici veloci ──
  const sediMap      = Object.fromEntries((db.sedi||[]).map(s=>[s.id,s]));
  const materieMap   = Object.fromEntries((db.materie||[]).map(m=>[m.id,m]));
  const classiMap    = Object.fromEntries((db.classi||[]).map(c=>[c.id,c]));
  const docentiMap   = Object.fromEntries((db.docenti||[]).map(d=>[d.id,d]));

  // ── Tabelle di occupazione globali ──
  const occDocente  = {}; // `${docenteId}__${data}__${fasciaInizio}` → true
  const occAula     = {}; // `${aulaId}__${data}__${fasciaInizio}`    → true
  const occClasse   = {}; // `${classeId}__${data}__${fasciaInizio}`  → true

  // Contatori ore docente
  const oreDocGiorno   = {}; // `${docenteId}__${data}`      → h
  const oreDocSettimana= {}; // `${docenteId}__${lunedì}`    → h
  const oreDocAnno     = {}; // `${docenteId}`               → h

  // Ore pianificate per abbinamento (chiave = abb.id)
  const oreAbb = {};

  // ── Helpers ──
  function getSettimana(dateStr) {
    const d = new Date(dateStr);
    const diff = d.getDay()===0 ? -6 : 1 - d.getDay();
    d.setDate(d.getDate()+diff);
    return dateToKey(d);
  }

  function classeLibera(classeId, dateStr) {
    return !(db.calendarioClassi||[]).some(ev =>
      ev.classeId===classeId && dateStr>=ev.dataInizio && dateStr<=ev.dataFine
    );
  }

  function docenteOk(docenteId, dateStr, giorno, fasciaInizio) {
    // Vincolo periodico assenza
    if ((db.vincoliPeriodici||[]).some(v=>
      v.docenteId===docenteId && v.tipo==="assenza" &&
      dateStr>=v.dataInizio && dateStr<=v.dataFine
    )) return { ok:false, punteggio:0 };

    const grado = ((db.disponibilita||{})[docenteId]||{})[`${giorno}__${fasciaInizio}`];
    if (grado==="non_disponibile") return { ok:false, punteggio:0 };
    return { ok:true, punteggio: grado==="preferibile"?2:grado==="disponibile"?1:0 };
  }

  function aulaLibera(aulaId, dateStr, giorno, fInizio, fFine) {
    return !(db.indisponibilitaAule||[]).some(ind => {
      if (ind.aulaId!==aulaId) return false;
      if (dateStr<ind.dataInizio||dateStr>ind.dataFine) return false;
      if (ind.ricorrente&&ind.giorni?.length>0&&!ind.giorni.includes(giorno)) return false;
      if (ind.fasciaInizio&&ind.fasciaFine)
        return fInizio<ind.fasciaFine && fFine>ind.fasciaInizio;
      return true;
    });
  }

  function aulaIdonea(aulaId, materiaId) {
    const ab = (db.auleMaterie||[]).filter(a=>a.aulaId===aulaId);
    return ab.length===0 || ab.some(a=>a.materiaId===materiaId);
  }

  function trovaAula(classeId, materiaId, dateStr, giorno, fascia, sedeId) {
    const cl = classiMap[classeId];
    const candidati = (db.aule||[]).filter(a=>a.sedeId===sedeId);
    const def = cl?.classeDefaultAulaId;
    const sec = cl?.auleSecondarie||[];
    const ordinate = [
      ...candidati.filter(a=>a.id===def),
      ...candidati.filter(a=>sec.includes(a.id)&&a.id!==def),
      ...candidati.filter(a=>a.id!==def&&!sec.includes(a.id)),
    ];
    for (const a of ordinate) {
      if (!aulaIdonea(a.id,materiaId)) continue;
      if (occAula[`${a.id}__${dateStr}__${fascia.inizio}`]) continue;
      if (!aulaLibera(a.id,dateStr,giorno,fascia.inizio,fascia.fine)) continue;
      return a;
    }
    return null;
  }

  function trasferimentoOk(docenteId, sedeId, dateStr, fasciaMinInizio, unitaMin) {
    const altreDoc = lezioni.filter(l=>l.docenteId===docenteId&&l.data===dateStr&&l.sedeId!==sedeId);
    for (const altra of altreDoc) {
      const chiave = [sedeId,altra.sedeId].sort().join("__");
      const minNec = (db.trasferimenti||{})[chiave]||0;
      const fineAltra   = toMinutes(altra.fasciaFine);
      const inizioAltra = toMinutes(altra.fasciaInizio);
      const fineQuesta  = fasciaMinInizio + unitaMin;
      if (Math.abs(fineAltra-fasciaMinInizio)<minNec) return false;
      if (Math.abs(fineQuesta-inizioAltra)<minNec)    return false;
    }
    return true;
  }

  function periodoValido(vp, dateStr) {
    if (!vp) return true;
    if (vp.dataInizioEsatta && vp.dataFineEsatta)
      return dateStr>=vp.dataInizioEsatta && dateStr<=vp.dataFineEsatta;
    if (!vp.periodoPreferito) return true;
    const start = new Date(anno.dataInizio);
    const end   = new Date(anno.dataFine);
    const tot   = end-start;
    let ws, we;
    if (vp.periodoPreferito==="inizio")  { ws=start; we=new Date(start.getTime()+tot*0.25); }
    else if (vp.periodoPreferito==="primo")   { ws=start; we=new Date(start.getTime()+tot*0.5); }
    else if (vp.periodoPreferito==="secondo") { ws=new Date(start.getTime()+tot*0.5); we=end; }
    else if (vp.periodoPreferito==="fine")    { ws=new Date(start.getTime()+tot*0.75); we=end; }
    else return true;
    return dateStr>=dateToKey(ws) && dateStr<=dateToKey(we);
  }

  // ── Prepara fabbisogni per abbinamento ──
  const fabbisogni = (db.abbinamenti||[]).map(abb => {
    const classe = classiMap[abb.classeId];
    const mo = classe?.monteOre?.find(o=>o.materiaId===abb.materiaId);
    const oreTot = abb.oreAssegnate ? Number(abb.oreAssegnate) : (mo?.ore||0);
    const vp = (db.vincoliPedagogici||[]).find(v=>v.materiaId===abb.materiaId);
    return { ...abb, oreTot, vp };
  }).filter(f=>f.oreTot>0);

  // ── Ciclo principale: per classe → per data → per slot ──
  const classiIds = [...new Set(fabbisogni.map(f=>f.classeId))];

  for (const classeId of classiIds) {
    const classe = classiMap[classeId];
    if (!classe) continue;
    const sede = sediMap[classe.sedeId];
    if (!sede) { errori.push(`Sede mancante per classe ${classe.annualita}${classe.lettera}`); continue; }

    const fasce      = generaFasce(sede);
    const giorniSede = sede.giorni || GIORNI.filter(g=>g!=="Sabato");
    const unitaMin   = sede.unitaMinuti||60;
    const unitaOre   = unitaMin/60;

    // Abbinamenti di questa classe, ordinati per priorità:
    // 1) materie con periodo vincolato prima
    // 2) ore residue decrescenti (pianifica prima le materie con più ore)
    const abbClasse = fabbisogni
      .filter(f=>f.classeId===classeId)
      .sort((a,b)=>(b.vp?.periodoPreferito?1:0)-(a.vp?.periodoPreferito?1:0)||b.oreTot-a.oreTot);

    // Date dell'anno scolastico
    const tutteLeDate = dateRange(anno.dataInizio, anno.dataFine);

    for (const dataObj of tutteLeDate) {
      const dateStr = dateToKey(dataObj);
      const giorno  = getNomeGiorno(dataObj);
      if (!giorniSede.includes(giorno)) continue;
      if (!classeLibera(classeId, dateStr)) continue;

      // Materie ancora da completare in questa data (con ore residue > 0
      // e il cui periodo è valido per questa data)
      const abbDisponibili = () => abbClasse.filter(abb => {
        const oreRes = abb.oreTot - (oreAbb[abb.id]||0);
        if (oreRes<=0) return false;
        if (!periodoValido(abb.vp, dateStr)) return false;
        return true;
      });

      if (abbDisponibili().length===0) continue;

      // ── Riempi la giornata slot per slot, dall'alto, senza buchi ──
      // "senza buchi" = una volta trovato il primo slot valido,
      // ogni slot successivo deve essere immediatamente consecutivo.
      // Se uno slot intermedio è impossibile → buco segnalato come avviso.

      let primoSlotTrovato = false;
      let fascePrecedenteBuco = false; // c'è stato un buco dopo il primo slot?

      for (const fascia of fasce) {
        const keyClasse = `${classeId}__${dateStr}__${fascia.inizio}`;
        if (occClasse[keyClasse]) { primoSlotTrovato = true; continue; } // già occupato da altra materia

        // Cerca la miglior materia pianificabile in questo slot
        // Ordine di selezione:
        // 1. materie con periodo vincolato attivo
        // 2. materie con punteggio disponibilità più alto (preferibile > disponibile)
        // 3. materie con più ore residue (per distribuire uniformemente)
        // 4. preferisci continuare la stessa materia dell'ora precedente (riduce cambi)

        const ultimaLezioneClasse = lezioni
          .filter(l=>l.classeId===classeId&&l.data===dateStr)
          .sort((a,b)=>b.fasciaInizio.localeCompare(a.fasciaInizio))[0];
        const materiaPrecedenteId = ultimaLezioneClasse?.materiaId;

        let migliore = null;
        let puntMigliore = -1;

        for (const abb of abbDisponibili()) {
          const { docenteId, materiaId, vp } = abb;
          const docente = docentiMap[docenteId];
          if (!docente) continue;

          // Docente occupato?
          if (occDocente[`${docenteId}__${dateStr}__${fascia.inizio}`]) continue;

          // Docente disponibile?
          const disp = docenteOk(docenteId, dateStr, giorno, fascia.inizio);
          if (!disp.ok) continue;

          // Massimali docente
          const kDG = `${docenteId}__${dateStr}`;
          const kDS = `${docenteId}__${getSettimana(dateStr)}`;
          if (docente.maxGiornaliero && (oreDocGiorno[kDG]||0)>=(Number(docente.maxGiornaliero))) continue;
          if (docente.maxSettimanale && (oreDocSettimana[kDS]||0)>=(Number(docente.maxSettimanale))) continue;
          if (docente.maxAnnuale     && (oreDocAnno[docenteId]||0)>=(Number(docente.maxAnnuale)))   continue;

          // Trasferimento inter-sede
          if (!trasferimentoOk(docenteId, classe.sedeId, dateStr, fascia.minInizio, unitaMin)) continue;

          // Vincolo ore consecutive per questa materia
          const maxConsec = vp?.maxOreConsecutive ? Number(vp.maxOreConsecutive) : 99;
          const maxGiorno = vp?.maxOreGiornaliere ? Number(vp.maxOreGiornaliere) : 99;

          const oreGiornoMat = lezioni.filter(l=>
            l.materiaId===materiaId&&l.classeId===classeId&&l.data===dateStr
          ).length * unitaOre;
          if (oreGiornoMat>=maxGiorno) continue;

          // Ore consecutive immediatamente precedenti questa fascia
          const consecPrec = lezioni.filter(l=> {
            if (l.materiaId!==materiaId||l.classeId!==classeId||l.data!==dateStr) return false;
            return toMinutes(l.fasciaFine)===fascia.minInizio ||
                   (toMinutes(l.fasciaFine) > fascia.minInizio-maxConsec*unitaMin &&
                    toMinutes(l.fasciaFine) <= fascia.minInizio);
          }).length;
          if (consecPrec>=maxConsec) continue;

          // Trova aula
          const aula = trovaAula(classeId, materiaId, dateStr, giorno, fascia, classe.sedeId);
          if (!aula) continue;

          // Calcola punteggio candidato
          const oreRes = abb.oreTot - (oreAbb[abb.id]||0);
          const continuita = materiaId===materiaPrecedenteId ? 3 : 0;
          const punteggio  = disp.punteggio*10 + continuita + (oreRes/abb.oreTot)*2;

          if (punteggio>puntMigliore) {
            puntMigliore = punteggio;
            migliore = { abb, docente, aula, disp };
          }
        }

        if (!migliore) {
          // Nessuna materia pianificabile in questo slot
          if (primoSlotTrovato) {
            // Buco nel mezzo della giornata — avviso
            avvisi.push(`Buco orario: ${classe.annualita}${classe.lettera} — ${dateStr} ${fascia.inizio} (nessuna materia disponibile)`);
          }
          // Se non avevamo ancora iniziato: scala alla fascia successiva (inizio posticipato)
          continue;
        }

        // ✅ Registra la lezione
        primoSlotTrovato = true;
        const { abb, docente, aula, disp } = migliore;
        const lezione = {
          id: uid(),
          docenteId:    abb.docenteId,
          materiaId:    abb.materiaId,
          classeId,
          aulaId:       aula.id,
          sedeId:       classe.sedeId,
          data:         dateStr,
          giorno,
          fasciaInizio: fascia.inizio,
          fasciaFine:   fascia.fine,
          punteggioDisp:disp.punteggio,
          avviso: disp.punteggio===0 ? "Disponibilità non impostata" : null,
        };

        lezioni.push(lezione);

        // Aggiorna occupazioni
        occClasse[`${classeId}__${dateStr}__${fascia.inizio}`]    = true;
        occDocente[`${abb.docenteId}__${dateStr}__${fascia.inizio}`] = true;
        occAula[`${aula.id}__${dateStr}__${fascia.inizio}`]        = true;

        // Aggiorna contatori docente
        const kDG = `${abb.docenteId}__${dateStr}`;
        const kDS = `${abb.docenteId}__${getSettimana(dateStr)}`;
        oreDocGiorno[kDG]        = (oreDocGiorno[kDG]||0)        + unitaOre;
        oreDocSettimana[kDS]     = (oreDocSettimana[kDS]||0)     + unitaOre;
        oreDocAnno[abb.docenteId]= (oreDocAnno[abb.docenteId]||0)+ unitaOre;

        // Aggiorna ore pianificate per l'abbinamento
        oreAbb[abb.id] = (oreAbb[abb.id]||0) + unitaOre;
      }
    }
  }

  // ── Verifica completamento per ogni abbinamento ──
  for (const abb of fabbisogni) {
    const pianificate = oreAbb[abb.id]||0;
    if (pianificate < abb.oreTot) {
      const cl = classiMap[abb.classeId];
      const mat = materieMap[abb.materiaId];
      const doc = docentiMap[abb.docenteId];
      const diff = abb.oreTot - pianificate;
      errori.push(`⚠️ ${cl?.annualita}${cl?.lettera} — ${mat?.nome} (${doc?.cognome}): ${pianificate}h/${abb.oreTot}h — mancano ${diff}h`);
    }
  }

  return { lezioni, errori, avvisi };
}

// ─────────────────────────────────────────────
// APP
// ─────────────────────────────────────────────
function TabDashboard({ db, setTab }) {
  const anno = db.anniScolastici?.find(a => a.id === db.annoAttivoId);

  const checks = [
    {
      label: "Anno scolastico attivo",
      ok: !!anno,
      dettaglio: anno ? `${anno.nome} (${anno.dataInizio} → ${anno.dataFine})` : "Nessun anno attivo. Vai al Modulo 1.",
    },
    {
      label: "Sedi configurate",
      ok: (db.sedi||[]).length > 0,
      dettaglio: `${(db.sedi||[]).length} sedi`,
    },
    {
      label: "Indirizzi configurati",
      ok: (db.indirizzi||[]).length > 0,
      dettaglio: `${(db.indirizzi||[]).length} indirizzi`,
    },
    {
      label: "Classi con monte ore",
      ok: (db.classi||[]).some(c => c.monteOre?.some(o=>o.ore>0)),
      dettaglio: (() => {
        const tot = (db.classi||[]).length;
        const conOre = (db.classi||[]).filter(c=>c.monteOre?.some(o=>o.ore>0)).length;
        return `${conOre}/${tot} classi con monte ore compilato`;
      })(),
    },
    {
      label: "Docenti configurati",
      ok: (db.docenti||[]).length > 0,
      dettaglio: `${(db.docenti||[]).length} docenti`,
    },
    {
      label: "Abbinamenti docente→materia→classe",
      ok: (db.abbinamenti||[]).length > 0,
      dettaglio: `${(db.abbinamenti||[]).length} abbinamenti`,
    },
    {
      label: "Aule configurate",
      ok: (db.aule||[]).length > 0,
      dettaglio: `${(db.aule||[]).length} aule`,
    },
    {
      label: "Disponibilità docenti compilate",
      ok: Object.keys(db.disponibilita||{}).length > 0,
      dettaglio: (() => {
        const tot = (db.docenti||[]).length;
        const comp = Object.keys(db.disponibilita||{}).filter(id => Object.keys((db.disponibilita||{})[id]||{}).length > 0).length;
        return `${comp}/${tot} docenti con disponibilità inserita`;
      })(),
      warning: true, // non bloccante
    },
  ];

  const bloccanti = checks.filter(c=>!c.ok && !c.warning);
  const pronto = bloccanti.length === 0;

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>🔍 Verifica prerequisiti per la pianificazione</div>
        <p style={{ fontSize:13, color:"#6b7280", marginBottom:16 }}>
          Prima di generare la pianificazione automatica, il sistema verifica che tutti i dati necessari siano presenti.
        </p>

        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {checks.map((c,i) => (
            <div key={i} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 14px", borderRadius:6,
              background: c.ok ? "#f0fdf4" : c.warning ? "#fefce8" : "#fef2f2",
              border: `1px solid ${c.ok?"#bbf7d0":c.warning?"#fde68a":"#fecaca"}` }}>
              <span style={{ fontSize:18 }}>{c.ok ? "✅" : c.warning ? "⚠️" : "❌"}</span>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600, fontSize:13 }}>{c.label}</div>
                <div style={{ fontSize:12, color:"#6b7280", marginTop:2 }}>{c.dettaglio}</div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop:20 }}>
          {pronto
            ? <div style={S.alert("success")}>✅ Tutti i dati necessari sono presenti. Puoi procedere alla pianificazione.</div>
            : <div style={S.alert("error")}>❌ {bloccanti.length} problema/i da risolvere prima di poter pianificare.</div>
          }
          <button style={{ ...S.btn("primary"), marginTop:8 }} onClick={() => setTab("genera")} disabled={!pronto}>
            ⚡ Vai alla pianificazione →
          </button>
        </div>
      </div>

      {/* Riepilogo abbinamenti senza monte ore */}
      {(() => {
        const senzaOre = (db.abbinamenti||[]).filter(abb => {
          if (abb.oreAssegnate && Number(abb.oreAssegnate) > 0) return false;
          const classe = (db.classi||[]).find(c=>c.id===abb.classeId);
          const mo = classe?.monteOre?.find(o=>o.materiaId===abb.materiaId);
          return !mo || !mo.ore || mo.ore === 0;
        });
        if (!senzaOre.length) return null;
        return (
          <div style={S.card}>
            <div style={S.h2}>⚠️ Abbinamenti senza monte ore ({senzaOre.length})</div>
            <p style={{ fontSize:13, color:"#6b7280", marginBottom:12 }}>Questi abbinamenti non verranno pianificati perché il monte ore è 0 o non compilato.</p>
            <table style={S.table}>
              <thead><tr><th style={S.th}>Docente</th><th style={S.th}>Materia</th><th style={S.th}>Classe</th></tr></thead>
              <tbody>
                {senzaOre.map(a=>{
                  const d=(db.docenti||[]).find(x=>x.id===a.docenteId);
                  const m=(db.materie||[]).find(x=>x.id===a.materiaId);
                  const c=(db.classi||[]).find(x=>x.id===a.classeId);
                  return (
                    <tr key={a.id}>
                      <td style={S.td}>{d?`${d.cognome} ${d.nome}`:"—"}</td>
                      <td style={S.td}>{m?.nome||"—"}</td>
                      <td style={S.td}>{c?`${c.annualita}${c.lettera}`:"—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })()}
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB 2: GENERA PIANIFICAZIONE
// ─────────────────────────────────────────────
function TabGenera({ db, update, notify, setTab }) {
  const [stato, setStato] = useState("idle"); // idle | running | done
  const [risultato, setRisultato] = useState(null);

  const pianAnno = db.pianificazioni?.[db.annoAttivoId];

  function avviaGenerazione() {
    setStato("running");
    // Esecuzione asincrona per non bloccare la UI
    setTimeout(() => {
      try {
        const res = pianifica(db);
        setRisultato(res);
        setStato("done");
        // Salva
        const nuovePian = {
          ...(db.pianificazioni||{}),
          [db.annoAttivoId]: {
            lezioni: res.lezioni,
            errori:  res.errori,
            avvisi:  res.avvisi,
            generataIl: new Date().toISOString(),
            stato: "bozza",
          }
        };
        update("pianificazioni", nuovePian);
        notify(`Pianificazione completata: ${res.lezioni.length} lezioni generate.`, res.errori.length>0?"warning":"success");
      } catch(e) {
        setStato("idle");
        notify("Errore durante la pianificazione: " + e.message, "error");
      }
    }, 100);
  }

  function resetta() {
    const nuovePian = { ...(db.pianificazioni||{}) };
    delete nuovePian[db.annoAttivoId];
    update("pianificazioni", nuovePian);
    setRisultato(null);
    setStato("idle");
    notify("Pianificazione azzerata.");
  }

  const res = risultato || (pianAnno ? { lezioni: pianAnno.lezioni, errori: pianAnno.errori, avvisi: pianAnno.avvisi } : null);

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>⚡ Generazione Pianificazione Automatica</div>
        <p style={{ fontSize:13, color:"#6b7280", marginBottom:16 }}>
          Il motore di pianificazione assegna ogni lezione rispettando in ordine di priorità:
        </p>
        <ol style={{ fontSize:13, color:"#374151", marginBottom:16, paddingLeft:20, lineHeight:"1.8" }}>
          <li><strong>Vincoli assoluti bloccanti</strong> — sovrapposizioni docente/classe/aula, indisponibilità totali, stage</li>
          <li><strong>Monte ore per materia</strong> — tutte le ore devono essere pianificate nell'anno</li>
          <li><strong>Preferenze disponibilità docente</strong> — slot "Preferibile" prima di "Disponibile"</li>
          <li><strong>Minimizzare spostamenti di aula</strong> — aula principale e secondarie della classe prima</li>
          <li><strong>Massimali orari docente</strong> — giornaliero, settimanale, annuale</li>
          <li><strong>Vincoli pedagogici</strong> — ore consecutive max, max giornaliero per materia, periodo preferito</li>
          <li><strong>Trasferimenti inter-sede</strong> — rispetto dei tempi minimi tra sedi diverse</li>
        </ol>

        {pianAnno && (
          <div style={S.alert("warning")}>
            ⚠️ Esiste già una pianificazione generata il {new Date(pianAnno.generataIl).toLocaleString("it-IT")}.
            Generarne una nuova sostituirà quella esistente.
          </div>
        )}

        <div style={{ display:"flex", gap:8 }}>
          <button
            style={{ ...S.btn("primary"), fontSize:15, padding:"10px 24px" }}
            onClick={avviaGenerazione}
            disabled={stato==="running"}
          >
            {stato==="running" ? "⏳ Elaborazione in corso…" : "⚡ Genera pianificazione"}
          </button>
          {pianAnno && <button style={S.btn("danger")} onClick={resetta}>🗑 Azzera pianificazione</button>}
          {res && <button style={S.btn("success")} onClick={()=>setTab("vista")}>📅 Vai alla vista orario →</button>}
        </div>
      </div>

      {res && (
        <>
          {/* Riepilogo risultato */}
          <div style={S.card}>
            <div style={S.h2}>Risultato generazione</div>
            <div style={{ display:"flex", gap:12, flexWrap:"wrap", marginBottom:16 }}>
              <div style={{ background:"#dcfce7", border:"1px solid #bbf7d0", borderRadius:8, padding:"12px 20px", textAlign:"center" }}>
                <div style={{ fontSize:28, fontWeight:800, color:"#16a34a" }}>{res.lezioni.length}</div>
                <div style={{ fontSize:12, color:"#166534" }}>Lezioni pianificate</div>
              </div>
              <div style={{ background:res.errori.length?"#fee2e2":"#f3f4f6", border:`1px solid ${res.errori.length?"#fecaca":"#e5e7eb"}`, borderRadius:8, padding:"12px 20px", textAlign:"center" }}>
                <div style={{ fontSize:28, fontWeight:800, color:res.errori.length?"#dc2626":"#9ca3af" }}>{res.errori.length}</div>
                <div style={{ fontSize:12, color:res.errori.length?"#991b1b":"#6b7280" }}>Ore non pianificate</div>
              </div>
              <div style={{ background:res.avvisi.length?"#fef9c3":"#f3f4f6", border:`1px solid ${res.avvisi.length?"#fde68a":"#e5e7eb"}`, borderRadius:8, padding:"12px 20px", textAlign:"center" }}>
                <div style={{ fontSize:28, fontWeight:800, color:res.avvisi.length?"#d97706":"#9ca3af" }}>{res.avvisi.length}</div>
                <div style={{ fontSize:12, color:res.avvisi.length?"#92400e":"#6b7280" }}>Avvisi</div>
              </div>
            </div>

            {res.errori.length>0 && (
              <div style={{ marginBottom:16 }}>
                <div style={S.h3}>❌ Ore non pianificate</div>
                <div style={{ maxHeight:200, overflowY:"auto", background:"#fff7f7", border:"1px solid #fecaca", borderRadius:6, padding:12 }}>
                  {res.errori.map((e,i)=><div key={i} style={{ fontSize:12, color:"#991b1b", padding:"2px 0" }}>{e}</div>)}
                </div>
              </div>
            )}

            {res.avvisi.length>0 && (
              <div>
                <div style={S.h3}>⚠️ Avvisi</div>
                <div style={{ maxHeight:150, overflowY:"auto", background:"#fffbeb", border:"1px solid #fde68a", borderRadius:6, padding:12 }}>
                  {res.avvisi.slice(0,50).map((a,i)=><div key={i} style={{ fontSize:12, color:"#92400e", padding:"2px 0" }}>{a}</div>)}
                  {res.avvisi.length>50 && <div style={{ fontSize:12, color:"#9ca3af", marginTop:4 }}>… e altri {res.avvisi.length-50} avvisi</div>}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB 3: VISTA ORARIO
// ─────────────────────────────────────────────
function TabVista({ db }) {
  const [filtroSede,    setFiltroSede]    = useState("");
  const [filtroClasse,  setFiltroClasse]  = useState("");
  const [filtroDocente, setFiltroDocente] = useState("");
  const [filtroMateria, setFiltroMateria] = useState("");
  const [vistaMode,     setVistaMode]     = useState("settimana"); // settimana | lista
  const [settimanaIdx,  setSettimanaIdx]  = useState(0);

  const pianAnno = db.pianificazioni?.[db.annoAttivoId];
  if (!pianAnno || !pianAnno.lezioni?.length) {
    return <div style={S.card}><div style={S.empty}>Nessuna pianificazione generata. Vai alla sezione "Genera pianificazione".</div></div>;
  }

  const lezioni = pianAnno.lezioni;

  // Filtra lezioni
  const lezioniFiltrate = lezioni.filter(l => {
    if (filtroSede    && l.sedeId    !== filtroSede)    return false;
    if (filtroClasse  && l.classeId  !== filtroClasse)  return false;
    if (filtroDocente && l.docenteId !== filtroDocente) return false;
    if (filtroMateria && l.materiaId !== filtroMateria) return false;
    return true;
  });

  // Ricava tutte le settimane
  const settimane = [...new Set(lezioniFiltrate.map(l => {
    const d = new Date(l.data);
    const day = d.getDay();
    const diff = day===0?-6:1-day;
    d.setDate(d.getDate()+diff);
    return dateToKey(d);
  }))].sort();

  const settimanaCorrente = settimane[settimanaIdx] || settimane[0];

  // Lezioni della settimana corrente
  const lezioniSettimana = lezioniFiltrate.filter(l => {
    if (!settimanaCorrente) return false;
    const d = new Date(l.data);
    const day = d.getDay();
    const diff = day===0?-6:1-day;
    d.setDate(d.getDate()+diff);
    return dateToKey(d) === settimanaCorrente;
  });

  // Raggruppa per giorno
  const perGiorno = {};
  GIORNI.forEach(g => { perGiorno[g] = []; });
  lezioniSettimana.forEach(l => {
    if (perGiorno[l.giorno]) perGiorno[l.giorno].push(l);
  });

  // Colori per materia
  const palette = ["#dbeafe","#dcfce7","#fef9c3","#f3e8ff","#fee2e2","#ccfbf1","#ffedd5","#e0f2fe","#f0fdf4","#fdf4ff"];
  const materiaColori = {};
  let ci = 0;
  lezioni.forEach(l => {
    if (!materiaColori[l.materiaId]) { materiaColori[l.materiaId] = palette[ci % palette.length]; ci++; }
  });

  const nomeDocente = id => { const d=(db.docenti||[]).find(d=>d.id===id); return d?`${d.cognome} ${d.nome}`:"—"; };
  const nomeMateria = id => (db.materie||[]).find(m=>m.id===id)?.nome||"—";
  const nomeClasse  = id => { const c=(db.classi||[]).find(c=>c.id===id); return c?`${c.annualita}${c.lettera}`:"—"; };
  const nomeAula    = id => (db.aule||[]).find(a=>a.id===id)?.nome||"—";

  const classiFiltrate = filtroSede ? (db.classi||[]).filter(c=>c.sedeId===filtroSede) : (db.classi||[]);
  const materieDisp    = filtroSede
    ? (db.materie||[]).filter(m=>{ const i=(db.indirizzi||[]).find(x=>x.id===m.indirizzoId); return i&&i.sedeId===filtroSede; })
    : (db.materie||[]);

  return (
    <div>
      {/* Filtri */}
      <div style={{ ...S.card, padding:"12px 20px" }}>
        <div style={S.row}>
          <div>
            <label style={S.label}>Sede</label>
            <select style={S.select} value={filtroSede} onChange={e=>{ setFiltroSede(e.target.value); setFiltroClasse(""); setFiltroMateria(""); }}>
              <option value="">Tutte</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Classe</label>
            <select style={S.select} value={filtroClasse} onChange={e=>setFiltroClasse(e.target.value)}>
              <option value="">Tutte</option>
              {classiFiltrate.map(c=>{ const i=(db.indirizzi||[]).find(x=>x.id===c.indirizzoId); return <option key={c.id} value={c.id}>{c.annualita}{c.lettera} — {i?.nome||"?"}</option>; })}
            </select>
          </div>
          <div>
            <label style={S.label}>Docente</label>
            <select style={S.select} value={filtroDocente} onChange={e=>setFiltroDocente(e.target.value)}>
              <option value="">Tutti</option>
              {(db.docenti||[]).map(d=><option key={d.id} value={d.id}>{d.cognome} {d.nome}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Materia</label>
            <select style={S.select} value={filtroMateria} onChange={e=>setFiltroMateria(e.target.value)}>
              <option value="">Tutte</option>
              {materieDisp.map(m=><option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </div>
          <div style={{ alignSelf:"flex-end" }}>
            <button style={S.btn(vistaMode==="settimana"?"primary":"ghost")} onClick={()=>setVistaMode("settimana")}>Settimana</button>
            <button style={{ ...S.btn(vistaMode==="lista"?"primary":"ghost"), marginLeft:4 }} onClick={()=>setVistaMode("lista")}>Lista</button>
          </div>
        </div>
        <div style={{ fontSize:12, color:"#6b7280" }}>{lezioniFiltrate.length} lezioni visualizzate su {lezioni.length} totali</div>
      </div>

      {/* Vista settimana */}
      {vistaMode==="settimana" && (
        <div style={S.card}>
          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:16 }}>
            <button style={S.btn("ghost")} onClick={()=>setSettimanaIdx(i=>Math.max(0,i-1))} disabled={settimanaIdx===0}>◀</button>
            <span style={{ fontWeight:700, fontSize:15 }}>
              Settimana del {settimanaCorrente ? new Date(settimanaCorrente+"T12:00:00").toLocaleDateString("it-IT",{day:"2-digit",month:"long",year:"numeric"}) : "—"}
            </span>
            <button style={S.btn("ghost")} onClick={()=>setSettimanaIdx(i=>Math.min(settimane.length-1,i+1))} disabled={settimanaIdx>=settimane.length-1}>▶</button>
            <span style={{ fontSize:12, color:"#9ca3af" }}>Settimana {settimanaIdx+1} di {settimane.length}</span>
          </div>

          <div style={{ display:"grid", gridTemplateColumns:`repeat(${Object.keys(perGiorno).filter(g=>perGiorno[g].length>0||lezioniSettimana.length===0).length},1fr)`, gap:8, overflowX:"auto" }}>
            {GIORNI.filter(g => lezioniSettimana.length===0 || perGiorno[g]?.length>0).map(g => (
              <div key={g}>
                <div style={{ fontWeight:700, fontSize:12, color:"#6b7280", textAlign:"center", marginBottom:6, padding:"4px 0", background:"#f9fafb", borderRadius:4 }}>{g}</div>
                <div style={{ display:"flex", flexDirection:"column", gap:4, minHeight:60 }}>
                  {(perGiorno[g]||[])
                    .sort((a,b)=>a.fasciaInizio.localeCompare(b.fasciaInizio))
                    .map(l => (
                      <div key={l.id} style={{ background:materiaColori[l.materiaId]||"#f3f4f6", border:`1px solid ${materiaColori[l.materiaId]||"#e5e7eb"}`, borderRadius:5, padding:"6px 8px", fontSize:11 }}>
                        <div style={{ fontWeight:700, marginBottom:2 }}>{l.fasciaInizio}–{l.fasciaFine}</div>
                        <div style={{ fontWeight:600 }}>{nomeMateria(l.materiaId)}</div>
                        <div style={{ color:"#374151" }}>{nomeClasse(l.classeId)}</div>
                        <div style={{ color:"#6b7280" }}>{nomeDocente(l.docenteId)}</div>
                        <div style={{ color:"#9ca3af" }}>🏫 {nomeAula(l.aulaId)}</div>
                        {l.avviso && <div style={{ color:"#d97706", fontSize:10 }}>⚠️ {l.avviso}</div>}
                      </div>
                    ))
                  }
                </div>
              </div>
            ))}
          </div>
          {lezioniSettimana.length===0 && <div style={S.empty}>Nessuna lezione in questa settimana con i filtri attivi.</div>}
        </div>
      )}

      {/* Vista lista */}
      {vistaMode==="lista" && (
        <div style={S.card}>
          <div style={S.h2}>Elenco lezioni ({lezioniFiltrate.length})</div>
          <div style={{ maxHeight:600, overflowY:"auto" }}>
            <table style={S.table}>
              <thead style={{ position:"sticky", top:0 }}>
                <tr>
                  <th style={S.th}>Data</th>
                  <th style={S.th}>Giorno</th>
                  <th style={S.th}>Fascia</th>
                  <th style={S.th}>Materia</th>
                  <th style={S.th}>Classe</th>
                  <th style={S.th}>Docente</th>
                  <th style={S.th}>Aula</th>
                  <th style={S.th}>Note</th>
                </tr>
              </thead>
              <tbody>
                {lezioniFiltrate
                  .sort((a,b)=>a.data.localeCompare(b.data)||a.fasciaInizio.localeCompare(b.fasciaInizio))
                  .map(l=>(
                    <tr key={l.id} style={{ background: l.avviso?"#fffbeb":"#fff" }}>
                      <td style={S.td}>{new Date(l.data+"T12:00:00").toLocaleDateString("it-IT")}</td>
                      <td style={S.td}>{l.giorno}</td>
                      <td style={S.td}><strong>{l.fasciaInizio}–{l.fasciaFine}</strong></td>
                      <td style={S.td}><span style={{ ...S.pill("blue") }}>{nomeMateria(l.materiaId)}</span></td>
                      <td style={S.td}><strong>{nomeClasse(l.classeId)}</strong></td>
                      <td style={S.td}>{nomeDocente(l.docenteId)}</td>
                      <td style={S.td}>{nomeAula(l.aulaId)}</td>
                      <td style={S.td}>{l.avviso?<span style={{ color:"#d97706", fontSize:11 }}>⚠️ {l.avviso}</span>:"—"}</td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB 4: REPORT ORE
// ─────────────────────────────────────────────
function TabReport({ db }) {
  const [filtroSede,   setFiltroSede]   = useState("");
  const [vistaReport,  setVistaReport]  = useState("classi"); // classi | docenti

  const pianAnno = db.pianificazioni?.[db.annoAttivoId];
  if (!pianAnno || !pianAnno.lezioni?.length) {
    return <div style={S.card}><div style={S.empty}>Nessuna pianificazione generata.</div></div>;
  }

  const lezioni = pianAnno.lezioni;

  // Report per classi
  const reportClassi = (db.classi||[])
    .filter(c=>!filtroSede||c.sedeId===filtroSede)
    .map(c => {
      const ind  = (db.indirizzi||[]).find(i=>i.id===c.indirizzoId);
      const sede = (db.sedi||[]).find(s=>s.id===c.sedeId);
      const monteOre = c.monteOre||[];
      const righe = monteOre.map(mo => {
        const materia   = (db.materie||[]).find(m=>m.id===mo.materiaId);
        const pianificate = lezioni.filter(l=>l.classeId===c.id&&l.materiaId===mo.materiaId).length;
        const sede_     = (db.sedi||[]).find(s=>s.id===c.sedeId);
        const unita     = (sede_?.unitaMinuti||60)/60;
        return { materia, orePrev:mo.ore, orePian:pianificate*unita, diff:mo.ore-(pianificate*unita) };
      }).filter(r=>r.materia);
      return { classe:c, ind, sede, righe };
    });

  // Report per docenti
  const reportDocenti = (db.docenti||[]).map(d => {
    const lezDoc = lezioni.filter(l=>l.docenteId===d.id);
    const sedeIds = [...new Set(lezDoc.map(l=>l.sedeId))];
    const oreTot  = lezDoc.length * ((db.sedi?.find(s=>s.id===d.sediIds?.[0])?.unitaMinuti||60)/60);
    const perMateria = {};
    lezDoc.forEach(l => {
      perMateria[l.materiaId] = (perMateria[l.materiaId]||0) + 1;
    });
    return { docente:d, lezDoc, oreTot:lezDoc.length, sedeIds, perMateria };
  }).filter(r=>r.lezDoc.length>0||true);

  const nomeMateria = id => (db.materie||[]).find(m=>m.id===id)?.nome||"—";

  return (
    <div>
      <div style={{ ...S.card, padding:"12px 20px" }}>
        <div style={S.row}>
          <div>
            <label style={S.label}>Filtra sede</label>
            <select style={S.select} value={filtroSede} onChange={e=>setFiltroSede(e.target.value)}>
              <option value="">Tutte</option>
              {(db.sedi||[]).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div style={{ alignSelf:"flex-end" }}>
            <button style={S.btn(vistaReport==="classi"?"primary":"ghost")} onClick={()=>setVistaReport("classi")}>Per classe</button>
            <button style={{ ...S.btn(vistaReport==="docenti"?"primary":"ghost"), marginLeft:4 }} onClick={()=>setVistaReport("docenti")}>Per docente</button>
          </div>
        </div>
      </div>

      {vistaReport==="classi" && reportClassi.map(({ classe, ind, sede, righe }) => {
        const oreTotal = righe.reduce((s,r)=>s+r.orePrev,0);
        const orePian  = righe.reduce((s,r)=>s+r.orePian,0);
        const perc     = oreTotal>0 ? Math.round(orePian/oreTotal*100) : 0;
        return (
          <div key={classe.id} style={S.card}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, flexWrap:"wrap", gap:8 }}>
              <div style={{ ...S.h2, marginBottom:0 }}>
                <strong>{classe.annualita}{classe.lettera}</strong>
                <span style={{ fontSize:13, fontWeight:400, color:"#6b7280", marginLeft:8 }}>{ind?.nome||"?"} — {sede?.nome||"?"}</span>
              </div>
              <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                <span style={S.badge(perc>=100?"green":perc>=70?"yellow":"red")}>{perc}% pianificato</span>
                <span style={{ fontSize:12, color:"#6b7280" }}>{orePian}/{oreTotal}h</span>
              </div>
            </div>
            <div style={{ background:"#f3f4f6", borderRadius:6, height:8, marginBottom:12 }}>
              <div style={{ background:perc>=100?"#16a34a":perc>=70?"#d97706":"#dc2626", height:8, borderRadius:6, width:`${Math.min(perc,100)}%`, transition:"width 0.3s" }} />
            </div>
            <table style={S.table}>
              <thead><tr>
                <th style={S.th}>Materia</th>
                <th style={S.th}>Ore previste</th>
                <th style={S.th}>Ore pianificate</th>
                <th style={S.th}>Differenza</th>
                <th style={S.th}>Stato</th>
              </tr></thead>
              <tbody>
                {righe.map((r,i)=>(
                  <tr key={i} style={{ background:r.diff>0?"#fff7f7":r.diff<0?"#fffbeb":"#fff" }}>
                    <td style={S.td}><strong>{r.materia?.nome||"—"}</strong></td>
                    <td style={S.td}>{r.orePrev}h</td>
                    <td style={S.td}>{r.orePian}h</td>
                    <td style={{ ...S.td, fontWeight:600, color:r.diff>0?"#dc2626":r.diff<0?"#d97706":"#16a34a" }}>
                      {r.diff>0?`-${r.diff}h`:r.diff<0?`+${Math.abs(r.diff)}h`:"✓"}
                    </td>
                    <td style={S.td}>
                      <span style={S.badge(r.diff===0?"green":r.diff>0?"red":"yellow")}>
                        {r.diff===0?"Completato":r.diff>0?"Incompleto":"Eccedente"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}

      {vistaReport==="docenti" && (
        <div style={S.card}>
          <div style={S.h2}>Carico orario per docente</div>
          <table style={S.table}>
            <thead><tr>
              <th style={S.th}>Docente</th>
              <th style={S.th}>Tipo</th>
              <th style={S.th}>Lezioni totali</th>
              <th style={S.th}>Materie insegnate</th>
              <th style={S.th}>Max annuale</th>
              <th style={S.th}>Stato carico</th>
            </tr></thead>
            <tbody>
              {reportDocenti.map(({ docente:d, lezDoc, oreTot, perMateria })=>{
                const nMat = Object.keys(perMateria).length;
                const maxAnn = d.maxAnnuale ? Number(d.maxAnnuale) : null;
                const perc = maxAnn ? Math.round(oreTot/maxAnn*100) : null;
                return (
                  <tr key={d.id}>
                    <td style={S.td}><strong>{d.cognome} {d.nome}</strong></td>
                    <td style={S.td}><span style={S.badge(d.tipo==="interno"?"blue":"yellow")}>{d.tipo}</span></td>
                    <td style={S.td}><strong>{lezDoc.length}</strong> lezioni</td>
                    <td style={S.td}>
                      <div style={{ display:"flex", flexWrap:"wrap" }}>
                        {Object.entries(perMateria).map(([mId,n])=>(
                          <span key={mId} style={{ ...S.pill("blue"), fontSize:11 }}>{nomeMateria(mId)} ({n})</span>
                        ))}
                      </div>
                    </td>
                    <td style={S.td}>{maxAnn ? `${oreTot}/${maxAnn}h` : `${oreTot} lez.`}</td>
                    <td style={S.td}>
                      {perc!=null
                        ? <span style={S.badge(perc>100?"red":perc>85?"yellow":"green")}>{perc}%</span>
                        : <span style={{ color:"#9ca3af", fontSize:12 }}>Nessun limite</span>
                      }
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// TAB EXPORT — esporta orario in Excel
// ─────────────────────────────────────────────
function TabExport({ db, notify }) {
  const anno = db.anniScolastici?.find(a => a.id === db.annoAttivoId)
  const pian = anno ? (db.pianificazioni?.[anno.id]) : null
  const lezioni = pian?.lezioni || []

  function esportaOrario() {
    if (lezioni.length === 0) { notify('Nessuna lezione pianificata da esportare.', 'error'); return }

    const materieMap = Object.fromEntries((db.materie||[]).map(m=>[m.id,m]))
    const classiMap  = Object.fromEntries((db.classi||[]).map(c=>[c.id,c]))
    const docentiMap = Object.fromEntries((db.docenti||[]).map(d=>[d.id,d]))
    const auleMap    = Object.fromEntries((db.aule||[]).map(a=>[a.id,a]))
    const sediMap    = Object.fromEntries((db.sedi||[]).map(s=>[s.id,s]))

    const rows = lezioni.map(l => {
      const cl  = classiMap[l.classeId]
      const doc = docentiMap[l.docenteId]
      const mat = materieMap[l.materiaId]
      const aul = auleMap[l.aulaId]
      const sed = sediMap[l.sedeId]
      return {
        'Data':          l.data,
        'Giorno':        l.giorno,
        'Fascia inizio': l.fasciaInizio,
        'Fascia fine':   l.fasciaFine,
        'Classe':        cl ? `${cl.annualita}${cl.lettera}` : '—',
        'Sede':          sed?.nome || '—',
        'Materia':       mat?.nome || '—',
        'Tipo attività': mat?.tipoAttivita || '—',
        'Docente':       doc ? `${doc.cognome} ${doc.nome}` : '—',
        'Aula':          aul?.nome || '—',
        'Avviso':        l.avviso || '',
      }
    })

    // Ordina per data → classe → fascia
    rows.sort((a, b) => {
      if (a['Data'] !== b['Data']) return a['Data'].localeCompare(b['Data'])
      if (a['Classe'] !== b['Classe']) return a['Classe'].localeCompare(b['Classe'])
      return a['Fascia inizio'].localeCompare(b['Fascia inizio'])
    })

    const wb = XLSX.utils.book_new()

    // Foglio 1: tutte le lezioni
    const ws1 = XLSX.utils.json_to_sheet(rows)
    ws1['!cols'] = [10,10,12,12,8,18,24,16,22,14,30].map(w => ({ wch: w }))
    XLSX.utils.book_append_sheet(wb, ws1, 'Orario completo')

    // Foglio 2: per docente (pivot)
    const classi = [...new Set(lezioni.map(l => l.classeId))]
      .map(id => classiMap[id]).filter(Boolean)
      .sort((a,b) => `${a.annualita}${a.lettera}`.localeCompare(`${b.annualita}${b.lettera}`))

    for (const cl of classi) {
      const lezClasse = lezioni.filter(l => l.classeId === cl.id)
      const rowsClasse = lezClasse.map(l => {
        const doc = docentiMap[l.docenteId]
        const mat = materieMap[l.materiaId]
        const aul = auleMap[l.aulaId]
        return {
          'Data': l.data, 'Giorno': l.giorno,
          'Fascia': `${l.fasciaInizio}–${l.fasciaFine}`,
          'Materia': mat?.nome || '—',
          'Docente': doc ? `${doc.cognome} ${doc.nome}` : '—',
          'Aula': aul?.nome || '—',
          'Avviso': l.avviso || '',
        }
      }).sort((a,b) => a['Data'].localeCompare(b['Data']) || a['Fascia'].localeCompare(b['Fascia']))

      const ws = XLSX.utils.json_to_sheet(rowsClasse)
      ws['!cols'] = [10,10,14,24,22,14,30].map(w => ({ wch: w }))
      XLSX.utils.book_append_sheet(wb, ws, `Classe ${cl.annualita}${cl.lettera}`)
    }

    const fileName = `orario_${anno?.nome?.replace(/\//g,'-') || 'cfp'}_${new Date().toISOString().slice(0,10)}.xlsx`
    XLSX.writeFile(wb, fileName)
    notify(`File "${fileName}" scaricato.`)
  }

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>📥 Export Excel</div>
        <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 16 }}>
          Esporta l'orario pianificato in un file Excel con due tipologie di fogli:
          un foglio unico con tutte le lezioni, e un foglio separato per ogni classe.
        </p>
        {lezioni.length === 0 ? (
          <div style={S.alert('info')}>Nessuna lezione pianificata. Genera prima l'orario nel tab "Genera Orario".</div>
        ) : (
          <>
            <div style={{ ...S.alert('success'), marginBottom: 16 }}>
              ✓ {lezioni.length} lezioni pianificate per l'anno <strong>{anno?.nome}</strong>
            </div>
            <button style={S.btn('success')} onClick={esportaOrario}>
              📥 Scarica Excel orario completo
            </button>
          </>
        )}
      </div>
    </div>
  )
}
