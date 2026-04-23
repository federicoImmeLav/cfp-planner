# CFP Planner

Applicativo web per la pianificazione dell'orario scolastico di un Centro di Formazione Professionale.

## Stack tecnico
- **React 18** + **Vite**
- **Supabase** per lo storage condiviso (un singolo record JSON)
- **xlsx** per import/export Excel
- Deploy su **Vercel**

---

## Setup in 5 passi

### 1. Installa le dipendenze
```bash
npm install
```

### 2. Crea il progetto Supabase
1. Vai su [supabase.com](https://supabase.com) → New project
2. Scegli un nome (es. `cfp-planner`) e una password per il DB
3. Aspetta che il progetto si avvii (~1 min)
4. Vai in **SQL Editor** → New query
5. Incolla il contenuto di `supabase_schema.sql` e clicca **Run**

### 3. Configura le variabili d'ambiente
1. In Supabase: **Project Settings** → **API**
2. Copia `Project URL` e `anon public key`
3. Crea il file `.env` nella root del progetto:
```
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 4. Avvia in locale
```bash
npm run dev
```
Apri [http://localhost:5173](http://localhost:5173)

### 5. Deploy su Vercel
```bash
npm install -g vercel
vercel
```
Oppure connetti il repo GitHub a Vercel e aggiungi le variabili d'ambiente
(`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`) nelle impostazioni del progetto Vercel.

---

## Import da pianificazione_iefp.xlsx

Vai in **Modulo 1 → 📂 Import Excel** e carica il file.

Il file deve avere questi sheet:
| Sheet    | Contenuto |
|----------|-----------|
| `Corso`  | Anagrafica classi: colonne Classe, Sede, Allievi |
| `E MAT`  | Materie per classe: Classe, Materia, Docente, OreTotali, MinConsec, MaxConsec |
| `E DOC`  | Disponibilità docenti (griglia oraria) |
| `E AULE` | Disponibilità aule (griglia oraria) |
| `Periodo`| Calendario classi: Data, poi una colonna per classe con Aula/Stage/Festività |

Puoi scegliere tra:
- **Merge**: aggiunge solo gli elementi non ancora presenti (consigliato)
- **Sostituisci**: rimpiazza tutto

---

## Struttura del progetto

```
src/
  App.jsx                  # Root: navigazione tra moduli + stato globale
  main.jsx                 # Entry point React
  hooks/
    useDB.js               # Hook centrale: carica/salva su Supabase con debounce
  lib/
    supabase.js            # Client Supabase + initDB + loadDB + saveDB
    constants.js           # Stili condivisi S, uid, costanti
    importIEFP.js          # Parser import da pianificazione_iefp.xlsx
  components/
    Toast.jsx              # Notifiche toast
    ImportIEFP.jsx         # Componente UI per import Excel
  pages/
    Modulo1.jsx            # Configurazione Base (anni, sedi, trasferimenti, utenti, import)
    Modulo2.jsx            # Anagrafica (indirizzi, materie, classi, docenti, abbinamenti)
    Modulo3.jsx            # Disponibilità e Vincoli (docenti, periodici, calendario, pedagogici)
    Modulo4.jsx            # Aule (anagrafica, idoneità, classi-aule, indisponibilità)
    Modulo5.jsx            # Pianificazione (dashboard, genera, vista, report, export Excel)
```

---

## Come funziona la sincronizzazione

Tutti i dati vengono salvati in Supabase in un **singolo record JSON** nella tabella `stato`.
Ogni modifica viene salvata automaticamente con un **debounce di 1.5 secondi**.
L'indicatore `● salvataggio…` nell'header appare quando ci sono modifiche in attesa.

Non c'è sincronizzazione in tempo reale tra browser diversi — se due persone lavorano
contemporaneamente, l'ultima modifica salvata vince. Per un uso collaborativo,
coordinarsi per lavorare su sezioni diverse.

---

## Sviluppo con Claude Code

Per continuare lo sviluppo con Claude Code:
```bash
claude
```
Il progetto è già strutturato per essere facilmente estendibile.
Ogni modulo è un file autonomo in `src/pages/`.
