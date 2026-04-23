// Sistema di stili condiviso tra tutti i moduli
export const S = {
  app:    { fontFamily: 'system-ui, sans-serif', fontSize: 14, color: '#1a1a1a', minHeight: '100vh', background: '#f5f5f5' },
  header: { background: '#1e40af', color: '#fff', padding: '12px 24px', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', position: 'sticky', top: 0, zIndex: 100 },
  nav:    { display: 'flex', gap: 4, padding: '8px 16px', background: '#fff', borderBottom: '2px solid #e5e7eb', flexWrap: 'wrap', position: 'sticky', top: 57, zIndex: 99 },
  navBtn: (a) => ({ padding: '7px 14px', borderRadius: 4, border: 'none', cursor: 'pointer', fontSize: 13, background: a ? '#1e40af' : 'transparent', color: a ? '#fff' : '#374151', fontWeight: a ? 700 : 400 }),
  page:   { padding: 20, maxWidth: 1200, margin: '0 auto' },
  card:   { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: 20, marginBottom: 20 },
  h2:     { fontSize: 17, fontWeight: 700, marginBottom: 14, color: '#111827', marginTop: 0 },
  h3:     { fontSize: 14, fontWeight: 600, marginBottom: 10, color: '#374151', marginTop: 0 },
  row:    { display: 'flex', gap: 12, alignItems: 'flex-end', marginBottom: 12, flexWrap: 'wrap' },
  col:    (flex = 1) => ({ flex }),
  label:  { display: 'block', fontSize: 11, fontWeight: 700, color: '#6b7280', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.04em' },
  input:  { border: '1px solid #d1d5db', borderRadius: 4, padding: '6px 10px', fontSize: 13, width: '100%', boxSizing: 'border-box' },
  select: { border: '1px solid #d1d5db', borderRadius: 4, padding: '6px 10px', fontSize: 13, background: '#fff', width: '100%', boxSizing: 'border-box' },
  textarea: { border: '1px solid #d1d5db', borderRadius: 4, padding: '6px 10px', fontSize: 13, width: '100%', boxSizing: 'border-box', resize: 'vertical', minHeight: 72 },
  btn:    (v = 'primary') => ({
    padding: '7px 14px', borderRadius: 4, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap',
    background: v === 'primary' ? '#1e40af' : v === 'danger' ? '#dc2626' : v === 'success' ? '#16a34a' : v === 'warning' ? '#d97706' : v === 'purple' ? '#7c3aed' : '#e5e7eb',
    color: v === 'ghost' ? '#374151' : '#fff',
  }),
  badge:  (c) => ({
    display: 'inline-block', padding: '2px 8px', borderRadius: 9999, fontSize: 11, fontWeight: 600,
    background: c === 'blue' ? '#dbeafe' : c === 'green' ? '#dcfce7' : c === 'yellow' ? '#fef9c3' : c === 'red' ? '#fee2e2' : c === 'purple' ? '#f3e8ff' : c === 'teal' ? '#ccfbf1' : '#f3f4f6',
    color:      c === 'blue' ? '#1e40af' : c === 'green' ? '#16a34a' : c === 'yellow' ? '#92400e' : c === 'red' ? '#991b1b' : c === 'purple' ? '#7c3aed' : c === 'teal' ? '#0f766e' : '#374151',
  }),
  table:  { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th:     { background: '#f9fafb', borderBottom: '1px solid #e5e7eb', padding: '8px 10px', textAlign: 'left', fontWeight: 600, color: '#6b7280', whiteSpace: 'nowrap' },
  td:     { borderBottom: '1px solid #f3f4f6', padding: '8px 10px', verticalAlign: 'middle' },
  alert:  (t) => ({
    padding: '10px 14px', borderRadius: 4, marginBottom: 12, fontSize: 13,
    background: t === 'success' ? '#dcfce7' : t === 'error' ? '#fee2e2' : t === 'warning' ? '#fef9c3' : '#dbeafe',
    color:      t === 'success' ? '#166534' : t === 'error' ? '#991b1b' : t === 'warning' ? '#92400e' : '#1e40af',
    border:     `1px solid ${t === 'success' ? '#bbf7d0' : t === 'error' ? '#fecaca' : t === 'warning' ? '#fde68a' : '#bfdbfe'}`,
  }),
  divider:   { borderTop: '1px solid #e5e7eb', margin: '16px 0' },
  empty:     { textAlign: 'center', padding: '32px 20px', color: '#9ca3af', fontSize: 13 },
  section:   { background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 6, padding: 14, marginBottom: 12 },
  tag:       { display: 'inline-flex', alignItems: 'center', gap: 4, background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 4, padding: '2px 8px', fontSize: 12, color: '#1e40af', margin: '2px' },
  checkGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px,1fr))', gap: 6 },
  checkLabel:{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', padding: '4px 8px', borderRadius: 4, border: '1px solid #e5e7eb', background: '#fff' },
  pill:      (c) => ({
    display: 'inline-block', padding: '3px 10px', borderRadius: 9999, fontSize: 12, fontWeight: 600, margin: '2px',
    background: c === 'green' ? '#dcfce7' : c === 'blue' ? '#dbeafe' : c === 'red' ? '#fee2e2' : c === 'yellow' ? '#fef9c3' : c === 'purple' ? '#f3e8ff' : '#f3f4f6',
    color:      c === 'green' ? '#16a34a' : c === 'blue' ? '#1e40af' : c === 'red' ? '#991b1b' : c === 'yellow' ? '#92400e' : c === 'purple' ? '#7c3aed' : '#374151',
  }),
}

export function uid() { return Math.random().toString(36).slice(2, 10) }

export const GIORNI        = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato']
export const GIORNI_SHORT  = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab']
export const RUOLI         = ['super_admin', 'coordinatore', 'segreteria', 'docente']
export const RUOLI_LABEL   = { super_admin: 'Super Admin', coordinatore: 'Coordinatore di sede', segreteria: 'Segreteria', docente: 'Docente' }
export const ANNUALITA     = [1, 2, 3, 4]
export const LETTERE       = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
export const TIPI_ATTIVITA = ['Lezione teorica', 'Laboratorio', 'Esame', 'Stage', 'Esercitazione', 'Seminario', 'Altro']
export const TIPI_AULA     = [
  { value: 'teorica',     label: 'Aula teorica',        icon: '🏫' },
  { value: 'laboratorio', label: 'Laboratorio',          icon: '🔬' },
  { value: 'informatica', label: 'Aula informatica',     icon: '💻' },
  { value: 'palestra',    label: 'Palestra / Sala sport', icon: '🏃' },
  { value: 'magna',       label: 'Aula magna',           icon: '🎭' },
  { value: 'riunioni',    label: 'Sala riunioni',        icon: '📋' },
  { value: 'altro',       label: 'Altro',                icon: '📦' },
]
export const TIPI_EVENTO = [
  { value: 'stage',      label: 'Stage',              color: '#f59e0b' },
  { value: 'festività',  label: 'Festività/Chiusura', color: '#6b7280' },
  { value: 'esame',      label: 'Sessione esami',     color: '#7c3aed' },
  { value: 'speciale',   label: 'Settimana speciale', color: '#0891b2' },
  { value: 'altro',      label: 'Altro',              color: '#374151' },
]
