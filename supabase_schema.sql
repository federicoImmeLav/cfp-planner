-- ============================================================
-- CFP Planner — Schema Supabase
-- Esegui questo script nell'SQL Editor di Supabase
-- (Dashboard → SQL Editor → New query → incolla e Run)
-- ============================================================

-- Tabella principale: un singolo record JSON per tutto il DB
CREATE TABLE IF NOT EXISTS stato (
  chiave        TEXT PRIMARY KEY,
  payload       JSONB NOT NULL DEFAULT '{}',
  aggiornato_il TIMESTAMPTZ DEFAULT NOW()
);

-- Abilita Row Level Security (RLS)
ALTER TABLE stato ENABLE ROW LEVEL SECURITY;

-- Policy: chiunque abbia la anon key può leggere e scrivere
-- (adatta in futuro con autenticazione utenti)
CREATE POLICY "accesso_pubblico" ON stato
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Inserisci il record iniziale (evita errore "no rows" al primo caricamento)
INSERT INTO stato (chiave, payload)
VALUES ('cfp_planner_v1', '{}')
ON CONFLICT (chiave) DO NOTHING;
