'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import { callFunction } from '@/lib/functions'
import { supabaseBrowser } from '@/lib/supabase/client'
import { minutosAte, useAgora } from '@/lib/useAgora'
import { construtor, useDitado } from '@/lib/useDitado'
import { lerTela } from '@/lib/tela'
import { destravarVoz, falar, pararVoz, temVoz } from './Ouvir'
import { Cerebro } from './Cerebro'
import { oculta } from '@/lib/din'

type Pendente = { tipo: 'pergunta' | 'confirmacao'; pergunta?: string; opcoes?: string[]; acao_id?: number; expira_em?: string } | null
type Desfazer = { acao_id: number; ate: string } | null
type Resp = {
  fala?: string
  tela?: { executou?: boolean } | null
  pendente?: Pendente
  desfazer?: Desfazer
  intencao?: string | null
  slots?: unknown
}
type Turno = { texto: string; fala: string; erro?: boolean }
type Estado = 'parado' | 'ouvindo' | 'pensando' | 'falando'

const ROTULO: Record<Estado, { texto: string; acao: string }> = {
  parado: { texto: 'Toque e fale. Eu continuo ouvindo depois de responder.', acao: 'Falar com a IARA' },
  ouvindo: { texto: 'Ouvindo…', acao: 'Parar de ouvir' },
  pensando: { texto: 'Pensando…', acao: 'Pensando' },
  falando: { texto: 'Toque para interromper', acao: 'Interromper' },
}

/** Frases que encerram a conversa por voz (respondidas aqui, sem IA). */
const ENCERRA = /^(?:(?:ok|tá|ta|beleza|certo)[\s,]+)?(?:obrigad[oa]|valeu|brigad[oa]|só isso|e só|é só|nada|nada não|não,? obrigad[oa]|tchau|até mais|pode parar|para|pare|chega|deixa|deixa pra lá|esquece)[\s.!,]*(?:iara)?[\s.!]*$/i
export const encerraConversa = (t: string) => ENCERRA.test(t.trim())
/** Turnos que a conversa mostra na tela (a IARA lembra 30 min de turnos no servidor). */
const TURNOS_NA_TELA = 6

const MSG: Record<number, string> = {
  400: 'Não entendi o pedido. Reescreva em outras palavras.',
  401: 'Sessão expirada: entre de novo.',
  403: 'Sem permissão para isso.',
  405: 'Pedido não aceito.',
}

/** Falar com a IARA: canal único de comando em linguagem natural (UX-23). Voz primeiro, pelo orbe (protótipo de 23/11); texto em "Digitar". */
export function PecaIara({ texto: comecarNoTexto = false, inicial = null, aoChamado = false }: { texto?: boolean; inicial?: string | null; aoChamado?: boolean } = {}) {
  const router = useRouter()
  const ditado = useDitado()
  const [texto, setTexto] = useState('')
  const [busy, setBusy] = useState(false)
  const [historico, setHistorico] = useState<Turno[]>([])
  const [falando, setFalando] = useState(false)
  const [digitar, setDigitar] = useState(comecarNoTexto)
  // Conversa por voz: depois de responder, a IARA volta a ouvir sozinha até o Leo ficar quieto, agradecer ou tocar no orbe.
  const conversa = useRef(false)
  const [aguardando, setAguardando] = useState(false)
  useEffect(() => () => { conversa.current = false; pararVoz() }, [])
  const [pendente, setPendente] = useState<Pendente>(null)
  const [desfazer, setDesfazer] = useState<Desfazer>(null)
  const [retorno, setRetorno] = useState<{ fala: string; erro: boolean } | null>(null)
  const agora = useAgora(!!(desfazer || pendente?.expira_em))
  const podeDesfazer = !!desfazer && Date.parse(desfazer.ate) > agora

  async function desfazerAcao() {
    if (!desfazer || busy) return
    setBusy(true)
    const { data, error } = await (supabaseBrowser() as unknown as SupabaseClient).rpc('hub_acao_desfazer', { p_id: desfazer.acao_id })
    const r = (data ?? {}) as { ok?: boolean; fala?: string }
    setBusy(false)
    if (error) { setRetorno({ fala: 'Não consegui desfazer agora. Tente de novo.', erro: true }); return }
    setRetorno({ fala: r.fala || (r.ok ? 'Desfeito.' : 'Não deu para desfazer.'), erro: r.ok === false })
    if (r.ok) { setDesfazer(null); atualizar() }
  }

  /** Atualiza a tela depois de uma ação: as telas leem os dados no servidor, então o refresh basta (sem recarregar). */
  const atualizar = () => router.refresh()

  function ouvirDeNovo() {
    if (!conversa.current || !construtor()) { conversa.current = false; return }
    ditado.iniciar((t) => enviar(t, true), () => { conversa.current = false; setAguardando(true) }, true)
  }

  async function enviar(t: string, porVoz = false) {
    const msg = t.trim()
    if (!msg || busy) return
    pararVoz()
    setAguardando(false)
    if (porVoz && encerraConversa(msg)) {
      conversa.current = false
      setHistorico((h) => [...h, { texto: msg, fala: 'Combinado. É só me chamar.' }].slice(-TURNOS_NA_TELA))
      if (temVoz()) { setFalando(true); falar('Combinado. É só me chamar.', () => setFalando(false)) }
      return
    }
    setBusy(true)
    setPendente(null)
    setRetorno(null)
    let turno: Turno
    try {
      // UX-23: a rota e os itens marcados na tela vão junto, para "essa meta" / "o segundo" acharem o id certo.
      // Por voz vai no canal 'voz': resposta curta para ouvir e o AIrton no modo de voz. A tela segue junto nos dois.
      const r = await callFunction<Resp>('iara-comando', { texto: msg, canal: porVoz ? 'voz' : 'hub', contexto_tela: lerTela() })
      turno = { texto: msg, fala: r.fala || 'Pronto.', erro: r.tela?.executou === false }
      setPendente(r.pendente ?? null)
      setDesfazer(r.desfazer ?? null)
      setTexto('')
      if (r.tela?.executou === true) atualizar()
    } catch (e) {
      const m = (e as Error).message || ''
      const cod = Number(/^Erro (\d{3})$/.exec(m)?.[1])
      turno = { texto: msg, fala: MSG[cod] ?? (m || 'Não consegui agora. Tente de novo.'), erro: true }
    }
    setHistorico((h) => [...h, turno].slice(-TURNOS_NA_TELA))
    setBusy(false)
    if (porVoz && temVoz()) {
      setFalando(true)
      falar(turno.fala, () => { setFalando(false); ouvirDeNovo() })
    } else if (porVoz) ouvirDeNovo()
  }

  // Chamada pelo nome (Hub da casa): o pedido já veio junto ("IARA, ...") ou a conversa abre ouvindo.
  const chamado = useRef(false)
  useEffect(() => {
    if (chamado.current || !aoChamado) return
    chamado.current = true
    conversa.current = true
    if (inicial?.trim()) enviar(inicial, true)
    else ouvirDeNovo()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aoChamado, inicial])

  const atual = historico[historico.length - 1]
  const opcoes = pendente?.tipo === 'confirmacao' ? ['Sim', 'Não'] : (pendente?.opcoes ?? []).slice(0, 3)
  const estado: Estado = ditado.ouvindo ? 'ouvindo' : busy ? 'pensando' : falando ? 'falando' : 'parado'
  const mostrarTexto = digitar || !ditado.suportado

  function tocarOrbe() {
    // Toque durante a conversa encerra: para de ouvir ou corta a fala e não volta a ouvir.
    if (ditado.ouvindo) { conversa.current = false; ditado.parar(); return }
    if (falando) { conversa.current = false; pararVoz(); setFalando(false); return }
    if (busy || !ditado.suportado) return
    conversa.current = true
    setAguardando(false)
    pararVoz(); destravarVoz(); ditado.iniciar((t) => enviar(t, true), () => { conversa.current = false })
  }

  return (
    <section className="stack peca" style={{ gap: 14 }} aria-label="Falar com a IARA">
      <button type="button" className={`orbe ${estado}`} onClick={tocarOrbe} disabled={!ditado.suportado || (busy && !ditado.ouvindo)}
        aria-label={ROTULO[estado].acao} aria-pressed={ditado.ouvindo}>
        <Cerebro estado={estado} />
      </button>
      <p className="small muted" style={{ margin: 0, textAlign: 'center' }} aria-live="polite">
        {ditado.ouvindo && ditado.parcial ? ditado.parcial
          : !ditado.suportado ? 'Escreva seu pedido.'
          : estado === 'parado' && aguardando ? 'Toque no orbe para responder.'
          : estado === 'parado' && historico.length ? 'Toque para continuar a conversa.'
          : ROTULO[estado].texto}
      </p>
      {ditado.erro && <p className="error small" style={{ margin: 0, textAlign: 'center' }} aria-live="polite">{ditado.erro}</p>}

      {historico.length > 1 && (
        <ol className="conversa" aria-label="Conversa">
          {historico.slice(0, -1).map((t, i) => (
            <li key={i}><p className="small muted">“{t.texto}”</p><p className={t.erro ? 'error small' : 'small'}>{oculta(t.fala)}</p></li>
          ))}
        </ol>
      )}
      {!busy && atual && (
        <div className="stack" style={{ gap: 8 }} aria-live="polite">
          <p className="small muted" style={{ margin: 0 }}>“{atual.texto}”</p>
          <p className={atual.erro ? 'error' : 'fala'} style={{ margin: 0 }}>{oculta(atual.fala)}</p>
          {pendente?.pergunta && <p className="small" style={{ margin: 0 }}>{oculta(pendente.pergunta)}</p>}
          {pendente?.tipo === 'confirmacao' && (
            <p className="small muted" style={{ margin: 0 }}>{pendente.expira_em ? `Vale por ${minutosAte(pendente.expira_em, agora)} min.` : 'Vale por 10 min.'}</p>
          )}
          {opcoes.length > 0 && (
            <div className="row" style={{ flexWrap: 'wrap' }}>
              {opcoes.map((o) => (
                <button key={o} className="btn ghost" onClick={() => { conversa.current = false; ditado.parar(); enviar(o === 'Sim' ? 'sim' : o === 'Não' && pendente?.tipo === 'confirmacao' ? 'não' : o) }}>{o}</button>
              ))}
            </div>
          )}
        </div>
      )}
      {!busy && podeDesfazer && (
        <div className="row" style={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="btn ghost" onClick={desfazerAcao}>Desfazer</button>
          <span className="small muted">vale por {minutosAte(desfazer!.ate, agora)} min</span>
        </div>
      )}
      {!busy && retorno && <p className={retorno.erro ? 'error small' : 'small'} style={{ margin: 0 }} aria-live="polite">{oculta(retorno.fala)}</p>}

      {mostrarTexto ? (
        <form className="row" onSubmit={(e) => { e.preventDefault(); enviar(texto) }}>
          <input aria-label="Peça à IARA" placeholder="Peça à IARA…" value={texto} disabled={busy || ditado.ouvindo} autoFocus={digitar}
            onChange={(e) => setTexto(e.target.value)} />
          <button className="btn ai" disabled={busy || ditado.ouvindo || !texto.trim()}>{busy ? '…' : 'Enviar'}</button>
        </form>
      ) : (
        <div className="row" style={{ justifyContent: 'center' }}>
          <button type="button" className="chip" onClick={() => { conversa.current = false; ditado.parar(); setDigitar(true) }}>Digitar</button>
        </div>
      )}
    </section>
  )
}
