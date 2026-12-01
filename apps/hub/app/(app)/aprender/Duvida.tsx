'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseBrowser } from '@/lib/supabase/client'
import { callFunction } from '@/lib/functions'
import { Md } from '@/lib/md'

export type DuvidaItem = { id: number; item_id: number | null; texto: string | null; contexto: string | null; status: string; resposta: string | null; created_at: string }

const sb = () => supabaseBrowser() as unknown as SupabaseClient

/** "Não entendi": marca a dúvida de um item (texto opcional) e a SabIA responde por escrito na hora.
 *  Se a resposta falhar, a dúvida fica aberta e a SabIA responde no cron da próxima trilha. */
export function Duvida({ item }: { item?: number }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState<'livre' | 'pensando' | 'erro'>('livre')
  const [aviso, setAviso] = useState<string | null>(null)

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!item && !texto.trim()) return
    setEstado('pensando'); setAviso(null)
    const { data: id, error } = await sb().rpc('hub_sabia_duvida', { p_texto: texto.trim() || null, p_item: item ?? null })
    if (error || !id) { setEstado('erro'); return }
    try {
      await callFunction('sabia-trilha', { action: 'duvida', id })
    } catch (err) {
      setAviso((err as Error).message)
    }
    setEstado('livre'); setAberto(false); setTexto('')
    router.refresh()
  }

  if (!aberto) return (
    <>
      <button type="button" className="chip" onClick={() => setAberto(true)}>{item ? 'Não entendi' : 'Perguntar à SabIA'}</button>
      {aviso && <p className="small muted" style={{ margin: 0, width: '100%' }}>{aviso}</p>}
    </>
  )
  return (
    <form onSubmit={enviar} className="stack" style={{ gap: 8, width: '100%' }}>
      <input autoFocus value={texto} maxLength={600} onChange={(e) => setTexto(e.target.value)} required={!item}
        placeholder={item ? 'O que ficou confuso? (opcional)' : 'Sua pergunta'} aria-label="Sua dúvida" />
      <div className="chips">
        <button className="chip on" disabled={estado === 'pensando'}>{estado === 'pensando' ? 'A SabIA está explicando…' : 'Enviar'}</button>
        <button type="button" className="chip" disabled={estado === 'pensando'} onClick={() => { setAberto(false); setEstado('livre') }}>Cancelar</button>
      </div>
      {estado === 'erro' && <p className="error">Não deu para salvar. Tente de novo.</p>}
    </form>
  )
}

/** Resposta de uma dúvida (ou o aviso de que ainda está aberta), com "Desistir"/"Ocultar". */
export function Resposta({ d, contexto = false }: { d: DuvidaItem; contexto?: boolean }) {
  const router = useRouter()
  async function cancelar() {
    await sb().rpc('hub_sabia_duvida_cancelar', { p_id: d.id })
    router.refresh()
  }
  return (
    <div className="stack" style={{ gap: 4, borderLeft: '2px solid var(--accent)', paddingLeft: 10 }}>
      <span className="small" style={{ fontWeight: 500 }}>
        {d.texto ?? 'Explicar melhor'}{contexto && d.contexto ? <span className="muted" style={{ fontWeight: 400 }}> · {d.contexto}</span> : null}
      </span>
      {d.status === 'respondida' && d.resposta
        ? <div className="small"><Md texto={d.resposta} /></div>
        : <span className="small muted">A SabIA responde na próxima trilha.</span>}
      <span><button className="chip" type="button" onClick={cancelar}>{d.status === 'respondida' ? 'Ocultar' : 'Desistir'}</button></span>
    </div>
  )
}
