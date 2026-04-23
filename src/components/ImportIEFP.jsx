import { useState, useRef } from 'react'
import { S } from '../lib/constants.js'
import { importaPianificazioneIEFP } from '../lib/importIEFP.js'

/**
 * Pannello di import da pianificazione_iefp.xlsx
 * Props: db, updateMany, notify
 */
export default function ImportIEFP({ db, updateMany, notify }) {
  const [stato, setStato] = useState('idle') // idle | loading | preview | done | error
  const [risultato, setRisultato] = useState(null)
  const [file, setFile] = useState(null)
  const [modalitaImport, setModalitaImport] = useState('merge') // merge | replace
  const inputRef = useRef(null)

  async function gestisciFile(e) {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setStato('loading')

    try {
      const res = await importaPianificazioneIEFP(f)
      if (res.errori.length > 0) { setStato('error'); setRisultato(res); return }
      setStato('preview')
      setRisultato(res)
    } catch (err) {
      setStato('error')
      setRisultato({ errori: [`Errore durante la lettura del file: ${err.message}`], avvisi: [], db: null })
    }
  }

  function confermaImport() {
    if (!risultato?.db) return
    const imported = risultato.db

    if (modalitaImport === 'replace') {
      // Sostituisce completamente
      updateMany({
        sedi:              imported.sedi,
        indirizzi:         imported.indirizzi,
        materie:           imported.materie,
        classi:            imported.classi,
        docenti:           imported.docenti,
        abbinamenti:       imported.abbinamenti,
        vincoliPedagogici: imported.vincoliPedagogici,
        calendarioClassi:  imported.calendarioClassi,
      })
    } else {
      // Merge: aggiunge solo elementi non già presenti (per nome)
      const esistentiMaterie  = new Set(db.materie.map(m => m.nome))
      const esistentiDocenti  = new Set(db.docenti.map(d => `${d.cognome} ${d.nome}`))
      const esistentiClassi   = new Set(db.classi.map(c => `${c.annualita}${c.lettera}`))
      const esistentiSedi     = new Set(db.sedi.map(s => s.nome))
      const esistentiIndir    = new Set(db.indirizzi.map(i => i.nome))

      const nuoveSedi     = imported.sedi.filter(s => !esistentiSedi.has(s.nome))
      const nuoviIndir    = imported.indirizzi.filter(i => !esistentiIndir.has(i.nome))
      const nuoveMaterie  = imported.materie.filter(m => !esistentiMaterie.has(m.nome))
      const nuoviDocenti  = imported.docenti.filter(d => !esistentiDocenti.has(`${d.cognome} ${d.nome}`))
      const nuoveClassi   = imported.classi.filter(c => !esistentiClassi.has(`${c.annualita}${c.lettera}`))

      updateMany({
        sedi:              [...db.sedi, ...nuoveSedi],
        indirizzi:         [...db.indirizzi, ...nuoviIndir],
        materie:           [...db.materie, ...nuoveMaterie],
        classi:            [...db.classi, ...nuoveClassi],
        docenti:           [...db.docenti, ...nuoviDocenti],
        abbinamenti:       [...db.abbinamenti, ...imported.abbinamenti],
        vincoliPedagogici: [...db.vincoliPedagogici, ...imported.vincoliPedagogici],
        calendarioClassi:  [...db.calendarioClassi, ...imported.calendarioClassi],
      })
    }

    setStato('done')
    notify('Importazione completata con successo!', 'success')
  }

  function reset() {
    setStato('idle')
    setRisultato(null)
    setFile(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div style={S.card}>
      <div style={S.h2}>📂 Import da pianificazione_iefp.xlsx</div>
      <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 16 }}>
        Carica il file Excel di pianificazione per popolare automaticamente sedi, classi, materie, docenti e monte ore.
        Il file deve seguire la struttura con i sheet: <strong>Corso</strong>, <strong>E MAT</strong>, <strong>E DOC</strong>, <strong>E AULE</strong>, <strong>Periodo</strong>.
      </p>

      {stato === 'idle' && (
        <div>
          <div style={{ marginBottom: 12 }}>
            <label style={S.label}>Modalità importazione</label>
            <div style={{ display: 'flex', gap: 16, marginTop: 4 }}>
              {[
                { val: 'merge',   label: '🔀 Merge — aggiunge solo elementi nuovi (consigliato)',  desc: 'Non sovrascrive ciò che hai già inserito manualmente' },
                { val: 'replace', label: '♻️ Sostituisci — rimpiazza completamente i dati', desc: 'Attenzione: elimina tutti i dati già inseriti in questo progetto' },
              ].map(o => (
                <label key={o.val} style={{ ...S.checkLabel, flex: 1, flexDirection: 'column', alignItems: 'flex-start', gap: 4, padding: '10px 14px', background: modalitaImport === o.val ? '#eff6ff' : '#fff', borderColor: modalitaImport === o.val ? '#93c5fd' : '#e5e7eb' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input type="radio" name="modalita" checked={modalitaImport === o.val} onChange={() => setModalitaImport(o.val)} />
                    <strong style={{ fontSize: 13 }}>{o.label}</strong>
                  </div>
                  <span style={{ fontSize: 12, color: '#6b7280', paddingLeft: 20 }}>{o.desc}</span>
                </label>
              ))}
            </div>
          </div>
          <input ref={inputRef} type="file" accept=".xlsx,.xls" onChange={gestisciFile}
            style={{ display: 'none' }} id="import-file" />
          <label htmlFor="import-file" style={{ ...S.btn('primary'), display: 'inline-block', cursor: 'pointer' }}>
            📂 Scegli file Excel
          </label>
        </div>
      )}

      {stato === 'loading' && (
        <div style={S.alert('info')}>⏳ Lettura del file in corso…</div>
      )}

      {stato === 'error' && risultato && (
        <div>
          <div style={S.alert('error')}>
            <strong>Errori durante l'importazione:</strong>
            <ul style={{ margin: '8px 0 0', paddingLeft: 20 }}>
              {risultato.errori.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </div>
          <button style={S.btn('ghost')} onClick={reset}>↩ Riprova con un altro file</button>
        </div>
      )}

      {stato === 'preview' && risultato && (
        <div>
          <div style={{ ...S.alert('success'), marginBottom: 16 }}>
            <strong>✓ File letto correttamente.</strong> Controlla il riepilogo prima di confermare.
          </div>

          {risultato.avvisi.length > 0 && (
            <div style={{ ...S.alert('info'), marginBottom: 16 }}>
              <strong>Riepilogo:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>
                {risultato.avvisi.map((a, i) => <li key={i} style={{ fontSize: 13 }}>{a}</li>)}
              </ul>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px,1fr))', gap: 10, marginBottom: 20 }}>
            {[
              ['🏫 Sedi',        risultato.db.sedi.length],
              ['📚 Indirizzi',   risultato.db.indirizzi.length],
              ['🏷 Classi',      risultato.db.classi.length],
              ['📖 Materie',     risultato.db.materie.length],
              ['👨‍🏫 Docenti',    risultato.db.docenti.length],
              ['🔗 Abbinamenti', risultato.db.abbinamenti.length],
              ['📅 Evento cal.', risultato.db.calendarioClassi.length],
              ['📐 Vincoli ped.',risultato.db.vincoliPedagogici.length],
            ].map(([label, count]) => (
              <div key={label} style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 6, padding: '10px 14px', textAlign: 'center' }}>
                <div style={{ fontSize: 22, marginBottom: 2 }}>{count}</div>
                <div style={{ fontSize: 12, color: '#6b7280' }}>{label}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button style={S.btn('success')} onClick={confermaImport}>✓ Conferma importazione</button>
            <button style={S.btn('ghost')} onClick={reset}>✕ Annulla</button>
          </div>
        </div>
      )}

      {stato === 'done' && (
        <div>
          <div style={{ ...S.alert('success'), marginBottom: 16 }}>✓ Importazione completata con successo.</div>
          <button style={S.btn('ghost')} onClick={reset}>↩ Importa un altro file</button>
        </div>
      )}
    </div>
  )
}
