import { useState } from 'react'
import { S, uid, GIORNI, RUOLI, RUOLI_LABEL } from '../lib/constants.js'
import ImportIEFP from '../components/ImportIEFP.jsx'

// ─────────────────────────────────────────────
// MODULO 1 — Configurazione Base
// Props: db, update, updateMany, notify
// ─────────────────────────────────────────────
export default function Modulo1({ db, update, updateMany, notify }) {
  const [tab, setTab] = useState('anni')
  const tabs = [
    ['anni','📅 Anno Scolastico'],['sedi','🏫 Sedi'],
    ['trasferimenti','🚗 Trasferimenti'],['utenti','👤 Utenti'],
    ['import','📂 Import Excel'],
  ]
  return (
    <div>
      <div style={S.nav}>
        {tabs.map(([id, label]) => <button key={id} style={S.navBtn(tab === id)} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <div style={S.page}>
        {tab === 'anni'          && <TabAnni          db={db} update={update} notify={notify} />}
        {tab === 'sedi'          && <TabSedi          db={db} update={update} notify={notify} />}
        {tab === 'trasferimenti' && <TabTrasferimenti db={db} update={update} notify={notify} />}
        {tab === 'utenti'        && <TabUtenti        db={db} update={update} notify={notify} />}
        {tab === 'import'        && <ImportIEFP       db={db} updateMany={updateMany} notify={notify} />}
      </div>
    </div>
  )
}

function TabAnni({ db, update, notify }) {
  const [form, setForm] = useState({ nome: '', dataInizio: '', dataFine: '' })
  const [err, setErr] = useState('')

  function aggiungi() {
    if (!form.nome.trim() || !form.dataInizio || !form.dataFine) { setErr('Compila tutti i campi.'); return }
    if (form.dataInizio >= form.dataFine) { setErr('La data di inizio deve precedere quella di fine.'); return }
    const nuovo = { id: uid(), ...form }
    update('anniScolastici', [...db.anniScolastici, nuovo])
    if (!db.annoAttivoId) update('annoAttivoId', nuovo.id)
    setForm({ nome: '', dataInizio: '', dataFine: '' }); setErr('')
    notify('Anno scolastico aggiunto.')
  }

  function elimina(id) {
    if (db.annoAttivoId === id) { notify("Non puoi eliminare l'anno attivo.", 'error'); return }
    update('anniScolastici', db.anniScolastici.filter(a => a.id !== id))
    notify('Anno eliminato.')
  }

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>Anni Scolastici</div>
        <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 16 }}>Il primo anno inserito diventa automaticamente l'anno attivo.</p>
        {err && <div style={S.alert('error')}>{err}</div>}
        <div style={S.row}>
          <div style={{ flex: 2 }}><label style={S.label}>Nome anno *</label><input style={S.input} value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="es. 2025/2026" /></div>
          <div style={{ flex: 1.5 }}><label style={S.label}>Data inizio *</label><input type="date" style={S.input} value={form.dataInizio} onChange={e => setForm(f => ({ ...f, dataInizio: e.target.value }))} /></div>
          <div style={{ flex: 1.5 }}><label style={S.label}>Data fine *</label><input type="date" style={S.input} value={form.dataFine} onChange={e => setForm(f => ({ ...f, dataFine: e.target.value }))} /></div>
          <button style={S.btn('primary')} onClick={aggiungi}>+ Aggiungi</button>
        </div>
      </div>
      <div style={S.card}>
        <div style={S.h2}>Anni inseriti ({db.anniScolastici.length})</div>
        {db.anniScolastici.length === 0 ? <div style={S.empty}>Nessun anno scolastico inserito.</div> : (
          <table style={S.table}><thead><tr><th style={S.th}>Nome</th><th style={S.th}>Inizio</th><th style={S.th}>Fine</th><th style={S.th}>Stato</th><th style={S.th}>Azioni</th></tr></thead>
            <tbody>{db.anniScolastici.map(a => (
              <tr key={a.id}>
                <td style={S.td}><strong>{a.nome}</strong></td><td style={S.td}>{a.dataInizio}</td><td style={S.td}>{a.dataFine}</td>
                <td style={S.td}>{db.annoAttivoId === a.id ? <span style={S.badge('green')}>✓ Attivo</span> : <span style={S.badge('')}>Inattivo</span>}</td>
                <td style={S.td}><div style={{ display: 'flex', gap: 6 }}>
                  {db.annoAttivoId !== a.id && <button style={S.btn('success')} onClick={() => { update('annoAttivoId', a.id); notify('Anno attivo aggiornato.') }}>Imposta attivo</button>}
                  <button style={S.btn('danger')} onClick={() => elimina(a.id)}>Elimina</button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  )
}

const sedeVuota = () => ({ nome: '', indirizzo: '', giorni: ['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì'], orarioInizio: '08:00', orarioFine: '17:00', pausaInizio: '12:00', pausaFine: '13:00', unitaMinuti: 60 })

function TabSedi({ db, update, notify }) {
  const [form, setForm] = useState(sedeVuota())
  const [editId, setEditId] = useState(null)
  const [err, setErr] = useState('')

  function valida() {
    if (!form.nome.trim()) return 'Il nome della sede è obbligatorio.'
    if (form.giorni.length === 0) return 'Seleziona almeno un giorno attivo.'
    if (!form.orarioInizio || !form.orarioFine) return 'Inserisci orario inizio e fine.'
    if (form.orarioInizio >= form.orarioFine) return 'Orario inizio deve precedere orario fine.'
    if (form.pausaInizio && form.pausaFine && form.pausaInizio >= form.pausaFine) return 'La pausa pranzo non è valida.'
    return null
  }

  function salva() {
    const e = valida(); if (e) { setErr(e); return }
    if (editId) { update('sedi', db.sedi.map(s => s.id === editId ? { ...form, id: editId } : s)); notify('Sede aggiornata.') }
    else { update('sedi', [...db.sedi, { ...form, id: uid() }]); notify('Sede aggiunta.') }
    setForm(sedeVuota()); setEditId(null); setErr('')
  }

  function elimina(id) {
    update('sedi', db.sedi.filter(s => s.id !== id))
    const t = { ...db.trasferimenti }
    Object.keys(t).forEach(k => { if (k.includes(id)) delete t[k] })
    update('trasferimenti', t)
    notify('Sede eliminata.')
  }

  function modifica(s) { setForm({ ...s }); setEditId(s.id); setErr(''); window.scrollTo(0, 0) }
  function annulla() { setForm(sedeVuota()); setEditId(null); setErr('') }
  function toggleGiorno(g) { setForm(f => ({ ...f, giorni: f.giorni.includes(g) ? f.giorni.filter(x => x !== g) : [...f.giorni, g] })) }

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>{editId ? '✏️ Modifica Sede' : '➕ Nuova Sede'}</div>
        {err && <div style={S.alert('error')}>{err}</div>}
        <div style={S.row}>
          <div style={{ flex: 2 }}><label style={S.label}>Nome sede *</label><input style={S.input} value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} placeholder="es. Sede Centrale" /></div>
          <div style={{ flex: 3 }}><label style={S.label}>Indirizzo</label><input style={S.input} value={form.indirizzo} onChange={e => setForm(f => ({ ...f, indirizzo: e.target.value }))} placeholder="Via, Città" /></div>
        </div>
        <div style={S.divider} />
        <div style={S.h3}>Giorni attivi *</div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
          {GIORNI.map(g => <label key={g} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}><input type="checkbox" checked={form.giorni.includes(g)} onChange={() => toggleGiorno(g)} /> {g}</label>)}
        </div>
        <div style={S.divider} />
        <div style={S.h3}>Orari giornalieri</div>
        <div style={S.row}>
          <div style={{ minWidth: 110 }}><label style={S.label}>Inizio lezioni *</label><input type="time" style={S.input} value={form.orarioInizio} onChange={e => setForm(f => ({ ...f, orarioInizio: e.target.value }))} /></div>
          <div style={{ minWidth: 110 }}><label style={S.label}>Fine lezioni *</label><input type="time" style={S.input} value={form.orarioFine} onChange={e => setForm(f => ({ ...f, orarioFine: e.target.value }))} /></div>
          <div style={{ minWidth: 110 }}><label style={S.label}>Inizio pausa</label><input type="time" style={S.input} value={form.pausaInizio} onChange={e => setForm(f => ({ ...f, pausaInizio: e.target.value }))} /></div>
          <div style={{ minWidth: 110 }}><label style={S.label}>Fine pausa</label><input type="time" style={S.input} value={form.pausaFine} onChange={e => setForm(f => ({ ...f, pausaFine: e.target.value }))} /></div>
          <div style={{ minWidth: 140 }}>
            <label style={S.label}>Unità didattica</label>
            <select style={S.select} value={form.unitaMinuti} onChange={e => setForm(f => ({ ...f, unitaMinuti: Number(e.target.value) }))}>
              <option value={45}>45 minuti</option><option value={50}>50 minuti</option>
              <option value={60}>60 minuti (1h)</option><option value={90}>90 minuti</option><option value={120}>120 minuti</option>
            </select>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={S.btn('primary')} onClick={salva}>{editId ? 'Salva modifiche' : 'Aggiungi sede'}</button>
          {editId && <button style={S.btn('ghost')} onClick={annulla}>Annulla</button>}
        </div>
      </div>
      <div style={S.card}>
        <div style={S.h2}>Sedi configurate ({db.sedi.length})</div>
        {db.sedi.length === 0 ? <div style={S.empty}>Nessuna sede inserita.</div> : (
          <table style={S.table}><thead><tr><th style={S.th}>Nome</th><th style={S.th}>Indirizzo</th><th style={S.th}>Orario</th><th style={S.th}>Giorni</th><th style={S.th}>Unità</th><th style={S.th}>Azioni</th></tr></thead>
            <tbody>{db.sedi.map(s => (
              <tr key={s.id}>
                <td style={S.td}><strong>{s.nome}</strong></td>
                <td style={S.td}>{s.indirizzo || '—'}</td>
                <td style={S.td}>{s.orarioInizio}–{s.orarioFine}{s.pausaInizio ? ` (pausa ${s.pausaInizio}–${s.pausaFine})` : ''}</td>
                <td style={S.td}><span style={{ fontSize: 12 }}>{(s.giorni || []).map(g => g.slice(0, 3)).join(', ')}</span></td>
                <td style={S.td}>{s.unitaMinuti} min</td>
                <td style={S.td}><div style={{ display: 'flex', gap: 6 }}>
                  <button style={S.btn('ghost')} onClick={() => modifica(s)}>Modifica</button>
                  <button style={S.btn('danger')} onClick={() => elimina(s.id)}>Elimina</button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  )
}

function trasfKey(a, b) { return [a, b].sort().join('__') }

function TabTrasferimenti({ db, update, notify }) {
  const sedi = db.sedi
  if (sedi.length < 2) return <div style={S.card}><div style={S.h2}>Tempi di Trasferimento tra Sedi</div><div style={S.empty}>Inserisci almeno 2 sedi per configurare i tempi di trasferimento.</div></div>
  const coppie = []
  for (let i = 0; i < sedi.length; i++) for (let j = i + 1; j < sedi.length; j++) coppie.push([sedi[i], sedi[j]])
  function getMin(a, b) { return db.trasferimenti[trasfKey(a, b)] ?? '' }
  function setMin(a, b, val) { const t = { ...db.trasferimenti }; const k = trasfKey(a, b); const n = parseInt(val); if (isNaN(n) || n < 0) delete t[k]; else t[k] = n; update('trasferimenti', t) }
  return (
    <div style={S.card}>
      <div style={S.h2}>Tempi di Trasferimento tra Sedi</div>
      <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 16 }}>Inserisci i minuti necessari per spostarsi tra sedi. Il sistema impedirà di assegnare un docente a due sedi con tempo insufficiente.</p>
      <table style={S.table}><thead><tr><th style={S.th}>Da sede</th><th style={S.th}>A sede</th><th style={S.th}>Minuti (bidirezionale)</th></tr></thead>
        <tbody>{coppie.map(([a, b]) => (
          <tr key={trasfKey(a.id, b.id)}>
            <td style={S.td}><strong>{a.nome}</strong></td><td style={S.td}><strong>{b.nome}</strong></td>
            <td style={S.td}><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="number" min={0} style={{ ...S.input, width: 90 }} value={getMin(a.id, b.id)} onChange={e => setMin(a.id, b.id, e.target.value)} placeholder="es. 20" />
              <span style={{ fontSize: 12, color: '#9ca3af' }}>min</span>
            </div></td>
          </tr>
        ))}</tbody>
      </table>
      <div style={{ marginTop: 14 }}><button style={S.btn('primary')} onClick={() => notify('Tempi di trasferimento salvati.')}>✓ Conferma salvataggio</button></div>
    </div>
  )
}

const utenteVuoto = () => ({ nome: '', cognome: '', email: '', ruolo: 'docente', sedeId: '', password: '' })

function TabUtenti({ db, update, notify }) {
  const [form, setForm] = useState(utenteVuoto())
  const [editId, setEditId] = useState(null)
  const [err, setErr] = useState('')
  const [showPwd, setShowPwd] = useState(false)

  function valida() {
    if (!form.nome.trim() || !form.cognome.trim()) return 'Nome e cognome obbligatori.'
    if (!form.email.trim() || !form.email.includes('@')) return 'Email non valida.'
    if (!editId && !form.password.trim()) return 'Password iniziale obbligatoria.'
    if (form.ruolo !== 'super_admin' && !form.sedeId) return 'Seleziona una sede per questo ruolo.'
    if (db.utenti.find(u => u.email === form.email && u.id !== editId)) return 'Email già in uso.'
    return null
  }

  function salva() {
    const e = valida(); if (e) { setErr(e); return }
    if (editId) { update('utenti', db.utenti.map(u => u.id === editId ? { ...form, id: editId, password: form.password || u.password } : u)); notify('Utente aggiornato.') }
    else { update('utenti', [...db.utenti, { ...form, id: uid() }]); notify('Utente aggiunto.') }
    setForm(utenteVuoto()); setEditId(null); setErr('')
  }

  function modifica(u) { setForm({ ...u, password: '' }); setEditId(u.id); setErr('') }
  function elimina(id) { update('utenti', db.utenti.filter(u => u.id !== id)); notify('Utente eliminato.') }
  function annulla() { setForm(utenteVuoto()); setEditId(null); setErr('') }
  const badgeColor = { super_admin: 'blue', coordinatore: 'yellow', segreteria: 'green', docente: '' }

  return (
    <div>
      <div style={S.card}>
        <div style={S.h2}>{editId ? '✏️ Modifica Utente' : '➕ Nuovo Utente'}</div>
        {err && <div style={S.alert('error')}>{err}</div>}
        <div style={S.row}>
          <div style={{ flex: 1 }}><label style={S.label}>Nome *</label><input style={S.input} value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} /></div>
          <div style={{ flex: 1 }}><label style={S.label}>Cognome *</label><input style={S.input} value={form.cognome} onChange={e => setForm(f => ({ ...f, cognome: e.target.value }))} /></div>
          <div style={{ flex: 2 }}><label style={S.label}>Email *</label><input type="email" style={S.input} value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
        </div>
        <div style={S.row}>
          <div style={{ flex: 1 }}>
            <label style={S.label}>Ruolo *</label>
            <select style={S.select} value={form.ruolo} onChange={e => setForm(f => ({ ...f, ruolo: e.target.value, sedeId: e.target.value === 'super_admin' ? '' : f.sedeId }))}>
              {RUOLI.map(r => <option key={r} value={r}>{RUOLI_LABEL[r]}</option>)}
            </select>
          </div>
          {form.ruolo !== 'super_admin' && (
            <div style={{ flex: 1 }}>
              <label style={S.label}>Sede *</label>
              <select style={S.select} value={form.sedeId} onChange={e => setForm(f => ({ ...f, sedeId: e.target.value }))}>
                <option value="">— Seleziona —</option>
                {db.sedi.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
              </select>
            </div>
          )}
          <div style={{ flex: 1.5 }}>
            <label style={S.label}>{editId ? 'Nuova password (vuoto = invariata)' : 'Password iniziale *'}</label>
            <div style={{ display: 'flex', gap: 4 }}>
              <input type={showPwd ? 'text' : 'password'} style={S.input} value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
              <button style={{ ...S.btn('ghost'), padding: '7px 10px' }} onClick={() => setShowPwd(v => !v)}>{showPwd ? '🙈' : '👁'}</button>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button style={S.btn('primary')} onClick={salva}>{editId ? 'Salva modifiche' : 'Aggiungi utente'}</button>
          {editId && <button style={S.btn('ghost')} onClick={annulla}>Annulla</button>}
        </div>
      </div>
      <div style={S.card}>
        <div style={S.h2}>Utenti registrati ({db.utenti.length})</div>
        {db.utenti.length === 0 ? <div style={S.empty}>Nessun utente inserito.</div> : (
          <table style={S.table}><thead><tr><th style={S.th}>Nominativo</th><th style={S.th}>Email</th><th style={S.th}>Ruolo</th><th style={S.th}>Sede</th><th style={S.th}>Azioni</th></tr></thead>
            <tbody>{db.utenti.map(u => (
              <tr key={u.id}>
                <td style={S.td}><strong>{u.cognome} {u.nome}</strong></td>
                <td style={S.td}>{u.email}</td>
                <td style={S.td}><span style={S.badge(badgeColor[u.ruolo])}>{RUOLI_LABEL[u.ruolo]}</span></td>
                <td style={S.td}>{u.sedeId ? (db.sedi.find(s => s.id === u.sedeId)?.nome || '—') : 'Tutte le sedi'}</td>
                <td style={S.td}><div style={{ display: 'flex', gap: 6 }}>
                  <button style={S.btn('ghost')} onClick={() => modifica(u)}>Modifica</button>
                  <button style={S.btn('danger')} onClick={() => elimina(u.id)}>Elimina</button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  )
}
