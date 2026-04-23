import { useState } from 'react'
import { useDB } from './hooks/useDB.js'
import { Toast, useToast } from './components/Toast.jsx'
import Modulo1 from './pages/Modulo1.jsx'
import Modulo2 from './pages/Modulo2.jsx'
import Modulo3 from './pages/Modulo3.jsx'
import Modulo4 from './pages/Modulo4.jsx'
import Modulo5 from './pages/Modulo5.jsx'

const MODULI = [
  { id: 1, label: '⚙️ Configurazione',  short: 'M1' },
  { id: 2, label: '👥 Anagrafica',      short: 'M2' },
  { id: 3, label: '📅 Disponibilità',   short: 'M3' },
  { id: 4, label: '🏫 Aule',            short: 'M4' },
  { id: 5, label: '📋 Pianificazione',  short: 'M5' },
]

export default function App() {
  const { db, loading, error, dirty, update, updateMany, flushSave } = useDB()
  const { toast, notify } = useToast()
  const [modulo, setModulo] = useState(1)

  if (loading) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 16, color: '#6b7280' }}>
      <div style={{ fontSize: 32 }}>📋</div>
      <div style={{ fontSize: 16, fontWeight: 600, color: '#1e40af' }}>CFP Planner</div>
      <div style={{ fontSize: 13 }}>Connessione a Supabase in corso…</div>
    </div>
  )

  if (error) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 16, padding: 24, textAlign: 'center' }}>
      <div style={{ fontSize: 32 }}>⚠️</div>
      <div style={{ fontSize: 16, fontWeight: 600, color: '#991b1b' }}>Errore di connessione</div>
      <div style={{ fontSize: 13, color: '#6b7280', maxWidth: 480 }}>{error}</div>
      <div style={{ fontSize: 12, color: '#9ca3af', background: '#f9fafb', padding: '12px 20px', borderRadius: 8, border: '1px solid #e5e7eb', maxWidth: 480 }}>
        Verifica che il file <code>.env</code> contenga le variabili<br/>
        <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> corrette.<br/>
        Poi ricarica la pagina.
      </div>
      <button
        style={{ padding: '8px 20px', background: '#1e40af', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 14 }}
        onClick={() => window.location.reload()}
      >
        Riprova
      </button>
    </div>
  )

  const annoAttivo = db.anniScolastici?.find(a => a.id === db.annoAttivoId)

  const props = { db, update, updateMany, notify }

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: 14, color: '#1a1a1a', minHeight: '100vh', background: '#f5f5f5' }}>

      {/* Header globale */}
      <div style={{ background: '#1e40af', color: '#fff', padding: '0 24px', display: 'flex', alignItems: 'center', gap: 16, height: 52, position: 'sticky', top: 0, zIndex: 200, boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}>
        <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.02em' }}>CFP Planner</span>
        {annoAttivo && (
          <span style={{ fontSize: 12, background: 'rgba(255,255,255,0.2)', padding: '3px 10px', borderRadius: 4 }}>
            📅 {annoAttivo.nome}
          </span>
        )}
        {dirty && (
          <span style={{ fontSize: 11, background: 'rgba(255,200,0,0.3)', padding: '2px 8px', borderRadius: 4, marginLeft: 4 }}>
            ● salvataggio…
          </span>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
          {MODULI.map(m => (
            <button
              key={m.id}
              onClick={() => setModulo(m.id)}
              style={{
                padding: '6px 14px', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 13,
                background: modulo === m.id ? 'rgba(255,255,255,0.25)' : 'transparent',
                color: '#fff',
                fontWeight: modulo === m.id ? 700 : 400,
                outline: modulo === m.id ? '2px solid rgba(255,255,255,0.5)' : 'none',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Corpo modulo attivo */}
      {modulo === 1 && <Modulo1 {...props} />}
      {modulo === 2 && <Modulo2 {...props} />}
      {modulo === 3 && <Modulo3 {...props} />}
      {modulo === 4 && <Modulo4 {...props} />}
      {modulo === 5 && <Modulo5 {...props} />}

      <Toast toast={toast} />
    </div>
  )
}
