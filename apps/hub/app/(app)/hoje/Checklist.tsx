'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseBrowser } from '@/lib/supabase/client'
import { Logo } from '@/components/Logo'
import type { LogoKey } from '@/lib/apps'

/** Uma linha do checklist. `ids` = todos os itens que a linha junta (ex.: a trilha do plano e a da SabIA). */
export type ItemHoje = { id: number; ids: number[]; origem: string; titulo: string; minutos: number | null; hora?: string | null; feito: boolean }
export type ItemPendente = { id: number; ids: number[]; origem: string; titulo: string; minutos: number | null; desde: string }
/** Resposta de public.hub_checklist(). */
export type DadosChecklist = { hoje: ItemHoje[]; pendentes: ItemPendente[]; expiradas: number }

const LOGO_DA_ORIGEM: Record<string, LogoKey> = { iara: 'casa', claudia: 'claudia', airton: 'airton', sabia: 'sabia' }

const rpc = (nome: string, args: Record<string, unknown>) => (supabaseBrowser() as unknown as SupabaseClient).rpc(nome, args)
const status = (ids: number[], s: string, adiar?: string) =>
  Promise.all(ids.map((id) => rpc('hub_item_status', { p_id: id, p_status: s, ...(adiar ? { p_adiar_para: adiar } : {}) })))
    .then((rs) => rs.find((r) => r.error)?.error ?? null)

/** "desde ontem", "desde sábado". */
function desde(d: string, hoje: string) {
  const dias = Math.round((Date.parse(hoje) - Date.parse(d)) / 86400000)
  if (dias <= 1) return 'de ontem'
  return 'de ' + new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z')).replace('-feira', '')
}

/** Checklist do dia (public.hub_checklist):
 * - Hoje: só o que é de hoje, sem repetição. Feito fica riscado até virar o dia.
 * - Ficou de antes: tarefas avulsas que ficaram sem registro, separadas, com o dia de origem. Dá para marcar como feita,
 *   trazer para hoje ou deixar para lá.
 * - Rotina de dia anterior (trilha, dieta, treino, recorrência da casa) não pede check: expira e só vira uma linha de rodapé.
 * `adicionar` (data de hoje): campo "Adicionar ao checklist…", só no desktop (cria uma tarefa da IARA para o dia). */
export function Checklist({ dados, adicionar, hoje, compacto }: { dados: DadosChecklist; adicionar?: string; hoje: string; compacto?: boolean }) {
  const router = useRouter()
  const [marcado, setMarcado] = useState<Record<number, boolean>>({})
  const [saiu, setSaiu] = useState<Set<number>>(new Set())
  const [erro, setErro] = useState<string | null>(null)
  const [novo, setNovo] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function criar() {
    const t = novo.trim()
    if (!t || salvando || !adicionar) return
    setSalvando(true); setErro(null)
    const { error } = await rpc('hub_tarefa_criar', { p_titulo: t, p_data: adicionar })
    setSalvando(false)
    if (error) { setErro('Não deu para adicionar. Tente de novo.'); return }
    setNovo(''); router.refresh()
  }

  async function marcar(i: ItemHoje, feito: boolean) {
    setErro(null)
    setMarcado((m) => ({ ...m, [i.id]: feito }))
    const e = await status(i.ids, feito ? 'feito' : 'pendente')
    if (e) { setMarcado((m) => ({ ...m, [i.id]: !feito })); setErro('Não deu para salvar. Tente de novo.') }
    else router.refresh()
  }

  /** feito: resolve; hoje: vira tarefa de hoje (as cópias somem); deixar: ignorado, sai da lista. */
  async function resolver(p: ItemPendente, acao: 'feito' | 'hoje' | 'deixar') {
    setErro(null)
    setSaiu((s) => new Set(s).add(p.id))
    const [primeiro, ...resto] = p.ids
    const e = acao === 'feito' ? await status(p.ids, 'feito')
      : acao === 'deixar' ? await status(p.ids, 'ignorado')
      : (await status([primeiro], 'adiado', hoje)) ?? (resto.length ? await status(resto, 'ignorado') : null)
    if (e) { setSaiu((s) => { const n = new Set(s); n.delete(p.id); return n }); setErro('Não deu para salvar. Tente de novo.') }
    else router.refresh()
  }

  const itensHoje = dados.hoje
  const pendentes = dados.pendentes.filter((p) => !saiu.has(p.id))
  const feitos = itensHoje.filter((i) => marcado[i.id] ?? i.feito).length

  const campo = adicionar ? (
    <form className="so-desktop" onSubmit={(e) => { e.preventDefault(); criar() }} style={{ marginTop: 8 }}>
      <input aria-label="Adicionar ao checklist" placeholder="Adicionar ao checklist…" value={novo} disabled={salvando} onChange={(e) => setNovo(e.target.value)} />
    </form>
  ) : null

  return (
    <>
      {itensHoje.length > 0 && !compacto && (
        <p className="small muted" style={{ margin: '0 0 2px' }}>{feitos} de {itensHoje.length} feitos hoje</p>
      )}
      {itensHoje.length ? (
        <div className="checklist">
          {itensHoje.map((i) => {
            const on = marcado[i.id] ?? i.feito
            const logo = LOGO_DA_ORIGEM[i.origem]
            return (
              <label key={i.id} className={on ? 'feito' : undefined}>
                <input type="checkbox" checked={on} onChange={(e) => marcar(i, e.target.checked)} />
                <span>{i.hora ? <span className="muted">{i.hora} · </span> : null}{i.titulo}{i.minutos && !/min\b/.test(i.titulo) ? <span className="muted"> · {i.minutos} min</span> : null}</span>
                {logo && <Logo app={logo} tamanho={18} />}
              </label>
            )
          })}
        </div>
      ) : <p className="small muted" style={{ margin: 0 }}>Nada no checklist de hoje.</p>}

      {pendentes.length > 0 && (
        <div className="checklist-antes" aria-label="Ficou de dias anteriores">
          <span className="small" style={{ color: 'var(--alert)' }}>Ficou de antes · {pendentes.length}</span>
          <div className="checklist">
            {pendentes.map((p) => {
              const logo = LOGO_DA_ORIGEM[p.origem]
              return (
                <div key={p.id} className="pend">
                  <label>
                    <input type="checkbox" checked={false} onChange={() => resolver(p, 'feito')} aria-label={`${p.titulo}: feito`} />
                    <span>{p.titulo} <span className="muted small">· {desde(p.desde, hoje)}</span></span>
                  </label>
                  {logo && <Logo app={logo} tamanho={18} />}
                  {!compacto && <button className="chip" onClick={() => resolver(p, 'hoje')} title="Trazer para hoje">Hoje</button>}
                  <button className="chip" onClick={() => resolver(p, 'deixar')}>Deixar</button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {dados.expiradas > 0 && !compacto && (
        <p className="small" style={{ margin: '8px 0 0', color: 'var(--dim)' }}>
          {dados.expiradas === 1 ? '1 rotina de dias anteriores ficou sem registro e saiu da lista' : `${dados.expiradas} rotinas de dias anteriores ficaram sem registro e saíram da lista`}: rotina não acumula.
        </p>
      )}
      {erro && <p className="error">{erro}</p>}
      {campo}
    </>
  )
}
