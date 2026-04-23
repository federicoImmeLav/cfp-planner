import { useState, useEffect, useCallback } from 'react'

export function useToast() {
  const [toast, setToast] = useState(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(t)
  }, [toast])

  const notify = useCallback((msg, type = 'success') => setToast({ msg, type }), [])

  return { toast, notify }
}

export function Toast({ toast }) {
  if (!toast) return null
  const colors = {
    success: { bg: '#dcfce7', color: '#166534', border: '#bbf7d0' },
    error:   { bg: '#fee2e2', color: '#991b1b', border: '#fecaca' },
    info:    { bg: '#dbeafe', color: '#1e40af', border: '#bfdbfe' },
    warning: { bg: '#fef9c3', color: '#92400e', border: '#fde68a' },
  }
  const c = colors[toast.type] || colors.info
  return (
    <div style={{
      position: 'fixed', bottom: 24, right: 24, zIndex: 9999,
      padding: '12px 20px', borderRadius: 8, fontSize: 14, fontWeight: 500,
      background: c.bg, color: c.color, border: `1px solid ${c.border}`,
      boxShadow: '0 4px 12px rgba(0,0,0,0.15)', maxWidth: 400,
      animation: 'fadeIn 0.2s ease',
    }}>
      {toast.msg}
    </div>
  )
}
