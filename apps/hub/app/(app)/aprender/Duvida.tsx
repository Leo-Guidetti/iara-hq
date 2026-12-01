'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseBrowser } from '@/lib/supabase/client'

/** "Não entendi": marca a dúvida de um item ou de um capítulo do podcast. O próximo episódio responde no bloco
 *  "Você perguntou" e a explicação escrita aparece em "Suas dúvidas". O texto é opcional. */
export function Duvida({ item, episodio, capitulo, rotulo = 'Não entendi' }: { item?: number; episodio?: number; capitulo?: number; rotulo?: string }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState<'livre' | 'enviando' | 'ok' | 'erro'>('livre')

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setEstado('enviando')
    const { error } = await (supabaseBrowser() as unknown as SupabaseClient).rpc('hub_sabia_duvida', {
      p_texto: texto.trim() || null, p_item: item ?? null, p_episodio: episodio ?? null, p_capitulo: capitulo ?? null,
    })
    if (error) { setEstado('erro'); return }
    setEstado('ok'); setAberto(false); setTexto('')
    router.refresh()
  }

  if (estado === 'ok') return <span className="chip on" role="status">Anotado: entra no próximo episódio</span>
  if (!aberto) return <button type="button" className="chip" onClick={() => setAberto(true)}>{rotulo}</button>
  return (
    <form onSubmit={enviar} className="stack" style={{ gap: 8, width: '100%' }}>
      <input autoFocus value={texto} maxLength={600} onChange={(e) => setTexto(e.target.value)}
        placeholder="O que ficou confuso? (opcional)" aria-label="Sua dúvida" />
      <div className="chips">
        <button className="chip on" disabled={estado === 'enviando'}>{estado === 'enviando' ? 'Enviando…' : 'Enviar'}</button>
        <button type="button" className="chip" onClick={() => { setAberto(false); setEstado('livre') }}>Cancelar</button>
      </div>
      {estado === 'erro' && <p className="error">Não deu para salvar. Tente de novo.</p>}
    </form>
  )
}

export type DuvidaItem = { id: number; texto: string | null; contexto: string | null; status: string; resposta: string | null; created_at: string }

/** Lista das dúvidas: abertas (com desistir) e respondidas (com a explicação escrita). */
export function Duvidas({ lista, Md }: { lista: DuvidaItem[]; Md: React.ComponentType<{ texto: string }> }) {
  const router = useRouter()
  async function cancelar(id: number) {
    await (supabaseBrowser() as unknown as SupabaseClient).rpc('hub_sabia_duvida_cancelar', { p_id: id })
    router.refresh()
  }
  if (!lista.length) return <p className="small muted" style={{ margin: 0 }}>Nenhuma ainda. Toque em “Não entendi” num resumo ou num capítulo.</p>
  return (
    <div className="stack" style={{ gap: 10 }}>
      {lista.map((d) => (
        <div key={d.id} className="stack" style={{ gap: 4 }}>
          <span className="small" style={{ fontWeight: 500 }}>{d.texto ?? 'Explicar melhor'}{d.contexto ? <span className="muted" style={{ fontWeight: 400 }}> · {d.contexto}</span> : null}</span>
          {d.status === 'respondida' && d.resposta
            ? <div className="small"><Md texto={d.resposta} /></div>
            : <span className="small muted">Entra no próximo episódio. <button className="chip" type="button" onClick={() => cancelar(d.id)}>Desistir</button></span>}
        </div>
      ))}
    </div>
  )
}
