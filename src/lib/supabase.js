import { createClient } from '@supabase/supabase-js'

const supabaseUrl  = import.meta.env.VITE_SUPABASE_URL
const supabaseKey  = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseKey)

// ─────────────────────────────────────────────────────────────
// SCHEMA DEL DB — struttura dati dell'applicazione
// Tutto viene salvato in Supabase nella tabella "stato"
// come un singolo record JSON (chiave = "cfp_planner_v1")
// Questo approccio evita la complessità di un DB relazionale
// e permette una migrazione semplice da localStorage.
// ─────────────────────────────────────────────────────────────

export function initDB() {
  return {
    // Modulo 1 — Configurazione Base
    anniScolastici: [],   // { id, nome, dataInizio, dataFine }
    annoAttivoId:   null,
    sedi: [],             // { id, nome, indirizzo, giorni:[], orarioInizio, orarioFine, pausaInizio, pausaFine, unitaMinuti }
    trasferimenti:  {},   // { "sedeA__sedeB": minuti }
    utenti: [],           // { id, nome, cognome, email, ruolo, sedeId, password }

    // Modulo 2 — Anagrafica
    indirizzi:    [],     // { id, nome, sedeId }
    materie:      [],     // { id, nome, indirizzoId, tipoAttivita }
    classi:       [],     // { id, annualita, lettera, indirizzoId, sedeId, monteOre:[{materiaId, ore}], classeDefaultAulaId, auleSecondarie:[] }
    docenti:      [],     // { id, nome, cognome, email, tipo, sediIds:[], maxGiornaliero, maxSettimanale, maxAnnuale, materieIds:[] }
    abbinamenti:  [],     // { id, docenteId, materiaId, classeId, oreAssegnate }

    // Modulo 3 — Disponibilità
    disponibilita:     {},  // { docenteId: { "Lunedì__08:00": "preferibile"|"disponibile"|"non_disponibile" } }
    vincoliPeriodici:  [],  // { id, docenteId, tipo, dataInizio, dataFine, nota }
    calendarioClassi:  [],  // { id, classeId, tipo, dataInizio, dataFine, nota }
    vincoliPedagogici: [],  // { id, materiaId, maxOreConsecutive, maxOreGiornaliere, periodoPreferito, dataInizioEsatta, dataFineEsatta }

    // Modulo 4 — Aule
    aule:               [],  // { id, nome, sedeId, tipo, capienza, dotazioni:[], note, classeDefaultId }
    auleMaterie:        [],  // { id, aulaId, materiaId }
    indisponibilitaAule:[],  // { id, aulaId, tipo, dataInizio, dataFine, fasciaInizio, fasciaFine, giorni:[], ricorrente, nota }

    // Modulo 5 — Pianificazione
    pianificazioni: {},   // { annoId: { lezioni:[], generataIl:str, stato:'bozza'|'confermata' } }
  }
}

// ─────────────────────────────────────────────────────────────
// CRUD SUPABASE — legge e scrive un singolo record JSON
// ─────────────────────────────────────────────────────────────

const RECORD_KEY = 'cfp_planner_v1'

export async function loadDB() {
  const { data, error } = await supabase
    .from('stato')
    .select('payload')
    .eq('chiave', RECORD_KEY)
    .single()

  if (error || !data) return null
  return data.payload
}

export async function saveDB(db) {
  const { error } = await supabase
    .from('stato')
    .upsert({ chiave: RECORD_KEY, payload: db, aggiornato_il: new Date().toISOString() })
  if (error) console.error('Errore salvataggio Supabase:', error)
}
