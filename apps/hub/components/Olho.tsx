'use client'
import { useEffect, useSyncExternalStore } from 'react'

// Olho do modo privado: os valores em reais nascem ocultos (data-oculto no <html>, app/layout.tsx) e só aparecem
// enquanto o Leo quiser. Voltam a se esconder sozinhos quando o app vai para segundo plano ou depois de 2 minutos,
// para nunca ficarem à mostra ao reabrir ou ao passar o aparelho para alguém.
const REESCONDER_MS = 2 * 60 * 1000

const ocultoAgora = () => document.documentElement.hasAttribute('data-oculto')
const assinar = (cb: () => void) => {
  const mo = new MutationObserver(cb)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-oculto'] })
  return () => mo.disconnect()
}
const esconder = () => document.documentElement.setAttribute('data-oculto', '')

export function Olho({ className = 'falar-btn' }: { className?: string }) {
  const oculto = useSyncExternalStore(assinar, ocultoAgora, () => true)

  useEffect(() => {
    if (oculto) return
    const t = window.setTimeout(esconder, REESCONDER_MS)
    const vis = () => { if (document.visibilityState === 'hidden') esconder() }
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('pagehide', esconder)
    return () => { window.clearTimeout(t); document.removeEventListener('visibilitychange', vis); window.removeEventListener('pagehide', esconder) }
  }, [oculto])

  const rotulo = oculto ? 'Mostrar valores' : 'Ocultar valores'
  return (
    <button type="button" className={`${className} olho`} aria-pressed={!oculto} aria-label={rotulo} title={rotulo}
      onClick={() => oculto ? document.documentElement.removeAttribute('data-oculto') : esconder()}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
        {oculto && <path d="M4 4l16 16" />}
      </svg>
    </button>
  )
}
