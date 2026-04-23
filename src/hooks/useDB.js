import { useState, useEffect, useCallback, useRef } from 'react'
import { loadDB, saveDB, initDB } from '../lib/supabase'

// Debounce per evitare troppe scritture su Supabase
function useDebounce(fn, delay) {
  const timer = useRef(null)
  return useCallback((...args) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => fn(...args), delay)
  }, [fn, delay])
}

export function useDB() {
  const [db, setDB]         = useState(null)       // null = ancora in caricamento
  const [loading, setLoading] = useState(true)
  const [error, setError]   = useState(null)
  const [dirty, setDirty]   = useState(false)      // modifiche non ancora salvate

  // Caricamento iniziale
  useEffect(() => {
    loadDB()
      .then(data => {
        setDB(data ? { ...initDB(), ...data } : initDB())
        setLoading(false)
      })
      .catch(err => {
        setError('Impossibile connettersi a Supabase. Controlla la configurazione.')
        setLoading(false)
        console.error(err)
      })
  }, [])

  // Salvataggio su Supabase con debounce 1.5s
  const persistDB = useDebounce((data) => {
    saveDB(data)
      .then(() => setDirty(false))
      .catch(err => console.error('Errore salvataggio:', err))
  }, 1500)

  // Aggiorna una chiave del DB
  function update(key, value) {
    setDB(prev => {
      const next = { ...prev, [key]: value }
      setDirty(true)
      persistDB(next)
      return next
    })
  }

  // Aggiorna più chiavi in una volta
  function updateMany(changes) {
    setDB(prev => {
      const next = { ...prev, ...changes }
      setDirty(true)
      persistDB(next)
      return next
    })
  }

  // Salvataggio immediato (es. prima di navigare)
  function flushSave() {
    if (db && dirty) saveDB(db).then(() => setDirty(false))
  }

  return { db, loading, error, dirty, update, updateMany, flushSave }
}
