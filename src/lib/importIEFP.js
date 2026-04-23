/**
 * importaPianificazioneIEFP.js
 *
 * Legge il file pianificazione_iefp.xlsx e popola il DB di CFP Planner.
 *
 * Struttura attesa del file:
 *  - Sheet "Corso"      → anagrafica classi (colonne: Classe, Sede, Allievi)
 *  - Sheet "E MAT"      → materie per classe (colonne: Classe, Materia, Docente, OreTotali, MinConsec, MaxConsec)
 *  - Sheet "E DOC"      → disponibilità docenti (griglia oraria settimanale)
 *  - Sheet "E AULE"     → disponibilità aule (griglia oraria settimanale)
 *  - Sheet "Periodo"    → calendario classi (colonne: Data, Classe, Tipo: Aula|Stage|Festività)
 */

import * as XLSX from 'xlsx'

function uid() { return Math.random().toString(36).slice(2, 10) }

/**
 * Parsa il file xlsx e restituisce un oggetto con i dati da importare nel DB.
 * @param {File} file - File caricato dall'utente
 * @returns {Promise<{db: object, avvisi: string[], errori: string[]}>}
 */
export async function importaPianificazioneIEFP(file) {
  const avvisi = []
  const errori = []

  // Leggi il file
  const buffer = await file.arrayBuffer()
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true })

  const sheetNames = wb.SheetNames
  const avail = (name) => sheetNames.includes(name)

  if (!avail('Corso'))  errori.push('Sheet "Corso" non trovato.')
  if (!avail('E MAT'))  errori.push('Sheet "E MAT" non trovato.')
  if (errori.length > 0) return { db: null, avvisi, errori }

  // ── Leggi sheet Corso ──
  const rawCorso = XLSX.utils.sheet_to_json(wb.Sheets['Corso'], { defval: '' })

  // Ricava la sede dal file (prima riga non vuota del campo Sede)
  const nomeSede = rawCorso.find(r => r['Sede'] || r['sede'])?.['Sede'] || rawCorso.find(r => r['sede'])?.['sede'] || 'Sede importata'

  const sede = { id: uid(), nome: String(nomeSede), indirizzo: '', giorni: ['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì'], orarioInizio: '08:00', orarioFine: '17:00', pausaInizio: '12:00', pausaFine: '13:00', unitaMinuti: 60 }

  // Classi: es. "1D26" → annualita=1, lettera="D"
  const classiRaw = rawCorso.filter(r => r['Classe'] || r['classe'])
  const classeMap = {} // codiceClasse → {id, annualita, lettera, codice}

  for (const r of classiRaw) {
    const codice = String(r['Classe'] || r['classe']).trim()
    if (!codice) continue
    const match = codice.match(/^(\d)([A-Z])/)
    if (!match) { avvisi.push(`Classe ignorata (formato non riconosciuto): "${codice}"`); continue }
    const id = uid()
    classeMap[codice] = { id, annualita: Number(match[1]), lettera: match[2], codice, sedeId: sede.id, indirizzoId: null, monteOre: [], allievi: Number(r['Allievi'] || r['allievi'] || 0) }
  }

  // ── Leggi sheet E MAT ──
  const rawMat = XLSX.utils.sheet_to_json(wb.Sheets['E MAT'], { defval: '' })

  // Indirizzo unico (da creare — nel file non c'è distinzione per indirizzo)
  const indirizzoId = uid()
  const indirizzo = { id: indirizzoId, nome: 'Importato', sedeId: sede.id }

  // Assegna indirizzoId a tutte le classi
  for (const k of Object.keys(classeMap)) classeMap[k].indirizzoId = indirizzoId

  const materieMap = {}   // nomeMateria → {id, nome}
  const docentiMap = {}   // nomeDocente → {id, nome, cognome}
  const abbinamenti = []
  const vincoliPedagogici = []

  let classeCorrente = null

  for (const r of rawMat) {
    // Identifica la classe corrente (colonna "Classe" o prima colonna non vuota)
    const codice = String(r['Classe'] || r['Sezione'] || Object.values(r)[0] || '').trim()
    if (codice && classeMap[codice]) { classeCorrente = codice; continue }
    if (!classeCorrente) continue

    const nomeMateria = String(r['Materia'] || r['materia'] || r['MATERIA'] || '').trim()
    if (!nomeMateria) continue

    const nomeDocente = String(r['Docente'] || r['docente'] || r['DOCENTE'] || '').trim()
    const oreStr = r['OreTotali'] || r['Ore'] || r['ore'] || r['ORE'] || ''
    const ore = Number(oreStr) || 0
    const minConsec = Number(r['MinConsec'] || r['MinOreConsecutive'] || 0)
    const maxConsec = Number(r['MaxConsec'] || r['MaxOreConsecutive'] || 0)

    // Crea materia se non esiste
    if (!materieMap[nomeMateria]) {
      materieMap[nomeMateria] = { id: uid(), nome: nomeMateria, indirizzoId, tipoAttivita: 'Lezione teorica' }
    }
    const materia = materieMap[nomeMateria]

    // Aggiorna monte ore della classe
    const cl = classeMap[classeCorrente]
    const moEsistente = cl.monteOre.find(m => m.materiaId === materia.id)
    if (!moEsistente) cl.monteOre.push({ materiaId: materia.id, ore, note: '' })

    // Crea docente se non esiste
    if (nomeDocente) {
      if (!docentiMap[nomeDocente]) {
        const parti = nomeDocente.split(' ')
        const cognome = parti[0] || nomeDocente
        const nome = parti.slice(1).join(' ') || ''
        docentiMap[nomeDocente] = { id: uid(), nome, cognome, email: '', tipo: 'interno', sediIds: [sede.id], maxGiornaliero: '', maxSettimanale: '', maxAnnuale: '', note: '' }
      }
      const docente = docentiMap[nomeDocente]
      // Abbinamento docente-materia-classe
      const abbEsistente = abbinamenti.find(a => a.docenteId === docente.id && a.materiaId === materia.id && a.classeId === cl.id)
      if (!abbEsistente) {
        abbinamenti.push({ id: uid(), docenteId: docente.id, materiaId: materia.id, classeId: cl.id, oreAssegnate: ore > 0 ? ore : '' })
      }
    }

    // Vincolo pedagogico se presenti min/maxConsec
    if (maxConsec > 0) {
      const vEsistente = vincoliPedagogici.find(v => v.materiaId === materia.id)
      if (!vEsistente) {
        vincoliPedagogici.push({ id: uid(), materiaId: materia.id, maxOreConsecutive: maxConsec || '', maxOreGiornaliere: maxConsec > 0 ? maxConsec * 2 : '', periodoPreferito: '', distribuzioneNota: '' })
      }
    }
  }

  // ── Leggi sheet Periodo (calendario classi) ──
  const calendarioClassi = []
  if (avail('Periodo')) {
    const rawPeriodo = XLSX.utils.sheet_to_json(wb.Sheets['Periodo'], { defval: '' })
    // Raggruppa per classe e tipo, creando intervalli
    // Formato atteso: colonna Data, poi una colonna per ogni classe con valore Aula|Stage|Festività
    const classiCodici = Object.keys(classeMap)
    const periodi = {} // `${classeId}__${tipo}` → [{data}]

    for (const r of rawPeriodo) {
      const dataRaw = r['Data'] || r['data'] || Object.values(r)[0]
      if (!dataRaw) continue
      const dataStr = formatData(dataRaw)
      if (!dataStr) continue

      for (const codice of classiCodici) {
        const tipo = String(r[codice] || '').trim()
        if (tipo === 'Stage' || tipo === 'Festività' || tipo === 'Esame') {
          const cl = classeMap[codice]
          const key = `${cl.id}__${tipo}`
          if (!periodi[key]) periodi[key] = []
          periodi[key].push(dataStr)
        }
      }
    }

    // Comprimi date consecutive in intervalli
    for (const [key, date] of Object.entries(periodi)) {
      const [classeId, tipo] = key.split('__')
      date.sort()
      const intervalli = comprimiDate(date)
      for (const [inizio, fine] of intervalli) {
        calendarioClassi.push({ id: uid(), classeId, tipo: tipo.toLowerCase(), dataInizio: inizio, dataFine: fine, nota: 'Importato da file' })
      }
    }
    if (calendarioClassi.length > 0) avvisi.push(`${calendarioClassi.length} eventi calendario importati.`)
  }

  // ── Composizione DB finale ──
  const classi = Object.values(classeMap).map(c => ({
    id: c.id, annualita: c.annualita, lettera: c.lettera,
    indirizzoId: c.indirizzoId, sedeId: c.sedeId,
    monteOre: c.monteOre, classeDefaultAulaId: null, auleSecondarie: [],
  }))

  const db = {
    sedi:              [sede],
    indirizzi:         [indirizzo],
    materie:           Object.values(materieMap),
    classi,
    docenti:           Object.values(docentiMap),
    abbinamenti,
    vincoliPedagogici,
    calendarioClassi,
  }

  avvisi.push(`Importate: ${classi.length} classi, ${db.materie.length} materie, ${db.docenti.length} docenti, ${abbinamenti.length} abbinamenti.`)

  return { db, avvisi, errori }
}

// Formatta una data da Excel in stringa YYYY-MM-DD
function formatData(raw) {
  if (!raw) return null
  if (raw instanceof Date) return raw.toISOString().split('T')[0]
  if (typeof raw === 'string' && raw.match(/^\d{4}-\d{2}-\d{2}/)) return raw.slice(0, 10)
  if (typeof raw === 'number') {
    // Numero seriale Excel
    const d = XLSX.SSF.parse_date_code(raw)
    if (!d) return null
    return `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`
  }
  // Prova parsing
  const d = new Date(raw)
  if (!isNaN(d.getTime())) return d.toISOString().split('T')[0]
  return null
}

// Comprime array di date in intervalli [inizio, fine]
function comprimiDate(date) {
  if (date.length === 0) return []
  const sorted = [...date].sort()
  const intervals = []
  let start = sorted[0]
  let prev = sorted[0]

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i]
    const prevDate = new Date(prev)
    const currDate = new Date(curr)
    const diff = (currDate - prevDate) / 86400000
    if (diff > 3) { // gap > 3 giorni → nuovo intervallo
      intervals.push([start, prev])
      start = curr
    }
    prev = curr
  }
  intervals.push([start, prev])
  return intervals
}
