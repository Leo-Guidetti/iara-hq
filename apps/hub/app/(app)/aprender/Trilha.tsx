'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseBrowser } from '@/lib/supabase/client'
import { Md } from '@/lib/md'
import { Duvida, Resposta, type DuvidaItem } from './Duvida'

export type ItemTrilha = { id: number; ordem: number; tema: string | null; titulo: string; fonte: string | null; url: string | null; formato: string; minutos: number; por_que: string | null; takeaway: string | null; corpo: string | null; status: string; reacao: number | null; resumo?: string | null; resumo_fonte?: string | null }

const FORMATO: Record<string, string> = { artigo: 'Artigo', newsletter: 'Newsletter', podcast: 'Podcast', video: 'Vídeo', paper: 'Paper', recap: 'Recap', livro: 'Livro' }

/** Itens da trilha: resumo pocket aberto (entende sem abrir o link), ações lido / pular / reação (alimenta os pesos da
 *  SabIA) e "Não entendi", com a resposta da SabIA logo abaixo do item. */
export function Trilha({ itens, duvidas = [] }: { itens: ItemTrilha[]; duvidas?: DuvidaItem[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState<number | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  async function marcar(id: number, status: 'feito' | 'pulado' | 'pendente', reacao?: number) {
    setBusy(id); setErro(null)
    const { error } = await (supabaseBrowser() as unknown as SupabaseClient).rpc('hub_sabia_item', { p_id: id, p_status: status, p_reacao: reacao ?? null })
    setBusy(null)
    if (error) setErro('Não deu para salvar. Tente de novo.')
    else router.refresh()
  }

  if (!itens.length) return null
  return (
    <div className="stack" style={{ gap: 12 }}>
      {erro && <p className="error">{erro}</p>}
      {itens.map((i) => (
        <section key={i.id} className="card" style={{ display: 'grid', gap: 8, opacity: i.status !== 'pendente' ? 0.55 : undefined }}>
          <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, flex: 'none', background: i.status === 'pendente' ? 'var(--accent)' : 'var(--dim)' }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              {i.url ? <a href={i.url} target="_blank" rel="noreferrer" style={{ color: 'inherit', fontWeight: 500 }}>{i.titulo}</a> : <span style={{ fontWeight: 500 }}>{i.titulo}</span>}
              <span className="small" style={{ display: 'block', color: 'var(--dim)' }}>{[FORMATO[i.formato] ?? i.formato, i.fonte, `${i.minutos} min`].filter(Boolean).join(' · ')}{i.status === 'feito' ? ' · lido' : i.status === 'pulado' ? ' · pulado' : ''}</span>
            </span>
          </div>
          {i.resumo && (
            <div className="small" style={{ display: 'grid', gap: 4 }}>
              <Md texto={i.resumo} />
              {i.resumo_fonte === 'chamada' && <span style={{ color: 'var(--dim)' }}>Resumo da chamada: a página não abriu para a SabIA.</span>}
            </div>
          )}
          {(i.por_que || i.takeaway || i.corpo) && (
            <details className="mais">
              <summary>{i.resumo ? 'Aprofundar' : 'Por que ler'}</summary>
              <div className="small" style={{ display: 'grid', gap: 6, marginTop: 6 }}>
                {i.por_que && <p style={{ margin: 0 }}>{i.por_que}</p>}
                {i.takeaway && <p className="muted" style={{ margin: 0 }}>{i.takeaway}</p>}
                {i.corpo && <Md texto={i.corpo} />}
              </div>
            </details>
          )}
          <div className="chips">
            {i.status === 'pendente' ? (
              <>
                <button className="chip on" disabled={busy === i.id} onClick={() => marcar(i.id, 'feito')}>Lido</button>
                <button className="chip" disabled={busy === i.id} onClick={() => marcar(i.id, 'pulado')}>Pular</button>
              </>
            ) : <button className="chip" disabled={busy === i.id} onClick={() => marcar(i.id, 'pendente')}>Desfazer</button>}
            <button className={`chip${i.reacao === 1 ? ' on' : ''}`} disabled={busy === i.id} aria-label="Gostei" onClick={() => marcar(i.id, i.status === 'pendente' ? 'feito' : (i.status as 'feito' | 'pulado'), 1)}>👍</button>
            <button className={`chip${i.reacao === -1 ? ' on' : ''}`} disabled={busy === i.id} aria-label="Não gostei" onClick={() => marcar(i.id, i.status === 'pendente' ? 'feito' : (i.status as 'feito' | 'pulado'), -1)}>👎</button>
            <Duvida item={i.id} />
          </div>
          {duvidas.filter((d) => d.item_id === i.id).map((d) => <Resposta key={d.id} d={d} />)}
        </section>
      ))}
    </div>
  )
}
