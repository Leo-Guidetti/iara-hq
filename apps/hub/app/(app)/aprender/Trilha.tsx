'use client'
import { useEffect, useState } from 'react'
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
  const novas = itens.filter((i) => i.status === 'pendente')
  const lidas = itens.filter((i) => i.status !== 'pendente')
  const cartao = (i: ItemTrilha) => (
    <Cartao key={i.id} i={i} busy={busy === i.id} marcar={marcar} duvidas={duvidas.filter((d) => d.item_id === i.id)} />
  )
  return (
    <div className="stack" style={{ gap: 12 }}>
      {erro && <p className="error">{erro}</p>}
      {novas.map(cartao)}
      {lidas.length > 0 && (
        <>
          <span className="small muted" style={{ marginTop: 8 }}>Lidas · {lidas.length}</span>
          {lidas.map(cartao)}
        </>
      )}
    </div>
  )
}

/** Glossário vem como "*Termo*: explicação"; o Md só entende **negrito**. */
const glossario = (t: string) => t.replace(/^\*([^*\n]+)\*:/gm, '**$1**:')

/** Cartão fechado: só o título e os botões. O chevron abre o resumo, o link da fonte, o "Aprofundar" e as respostas. */
function Cartao({ i, busy, marcar, duvidas }: { i: ItemTrilha; busy: boolean; marcar: (id: number, s: 'feito' | 'pulado' | 'pendente', r?: number) => void; duvidas: DuvidaItem[] }) {
  const recente = duvidas.some((d) => Date.now() - new Date(d.created_at).getTime() < 10 * 60_000)
  const [aberto, setAberto] = useState(recente)
  // Resposta nova do "Não entendi" chega pelo refresh: abre o cartão para ela aparecer.
  useEffect(() => { if (recente) setAberto(true) }, [recente])
  const pendente = i.status === 'pendente'
  const tem = !!(i.resumo || i.url || i.por_que || i.takeaway || i.corpo || duvidas.length)
  return (
    <section className="card" style={{ display: 'grid', gap: 10, opacity: pendente ? undefined : 0.6 }}>
      <button type="button" onClick={() => tem && setAberto(!aberto)} aria-expanded={aberto}
        style={{ all: 'unset', cursor: tem ? 'pointer' : 'default', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, flex: 'none', background: pendente ? 'var(--accent)' : 'var(--dim)' }} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontWeight: 500, display: 'block' }}>{i.titulo}</span>
          <span className="small" style={{ display: 'block', color: 'var(--dim)' }}>{[FORMATO[i.formato] ?? i.formato, i.fonte, `${i.minutos} min`].filter(Boolean).join(' · ')}{i.status === 'pulado' ? ' · pulado' : ''}</span>
        </span>
        {tem && (
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            style={{ flex: 'none', marginTop: 3, color: 'var(--dim)', transition: 'transform .2s', transform: aberto ? 'rotate(180deg)' : undefined }}>
            <path d="m6 9 6 6 6-6" />
          </svg>
        )}
      </button>
      {aberto && (
        <>
          {i.resumo && (
            <div className="small" style={{ display: 'grid', gap: 4 }}>
              <Md texto={glossario(i.resumo)} />
              {i.resumo_fonte === 'chamada' && <span style={{ color: 'var(--dim)' }}>Resumo da chamada: a página não abriu para a SabIA.</span>}
            </div>
          )}
          {i.url && <a className="small" href={i.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>Ler na fonte ↗</a>}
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
          {duvidas.map((d) => <Resposta key={d.id} d={d} />)}
        </>
      )}
      <div className="chips">
        {pendente ? (
          <>
            <button className="chip on" disabled={busy} onClick={() => marcar(i.id, 'feito')}>Lido</button>
            <button className="chip" disabled={busy} onClick={() => marcar(i.id, 'pulado')}>Pular</button>
          </>
        ) : <button className="chip" disabled={busy} onClick={() => marcar(i.id, 'pendente')}>Desfazer</button>}
        <button className={`chip${i.reacao === 1 ? ' on' : ''}`} disabled={busy} aria-label="Gostei" onClick={() => marcar(i.id, pendente ? 'feito' : (i.status as 'feito' | 'pulado'), 1)}>👍</button>
        <button className={`chip${i.reacao === -1 ? ' on' : ''}`} disabled={busy} aria-label="Não gostei" onClick={() => marcar(i.id, pendente ? 'feito' : (i.status as 'feito' | 'pulado'), -1)}>👎</button>
        <Duvida item={i.id} />
      </div>
    </section>
  )
}
