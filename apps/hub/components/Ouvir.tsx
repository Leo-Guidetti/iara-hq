'use client'
import { useEffect, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseBrowser } from '@/lib/supabase/client'
import { FUNCTIONS_URL, SUPABASE_KEY } from '@/lib/env'
import { nivelVoz, pulsar } from './Cerebro'

const sb = () => supabaseBrowser() as unknown as SupabaseClient

const semMarkdown = (t: string) => t
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/https?:\/\/\S+/g, '')
  .replace(/^\s{0,3}#{1,6}\s*/gm, '')
  .replace(/[*_`#>]/g, '')
  .replace(/\n{2,}/g, '. ')
  .trim()

type CtxAudio = AudioContext
let ctxAudio: CtxAudio | null = null
let fonteAtual: AudioBufferSourceNode | null = null
let simulacao: ReturnType<typeof setInterval> | null = null
let geracao = 0
/** Depois de um "sem chave"/teto/erro da voz neural, fala direto com a voz do aparelho por um tempo (sem esperar a rede). */
let neuralDesligadaAte = 0

function contexto(): CtxAudio | null {
  if (typeof window === 'undefined') return null
  if (!ctxAudio) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!C) return null
    ctxAudio = new C()
  }
  return ctxAudio
}

export const temVoz = () => typeof window !== 'undefined' && ('speechSynthesis' in window || !!contexto())
function pararSimulacao() { if (simulacao) { clearInterval(simulacao); simulacao = null } }
/** Para qualquer fala em andamento (voz neural ou do aparelho). */
export function pararVoz() {
  geracao++
  try { window.speechSynthesis?.cancel() } catch { /* sem voz */ }
  const f = fonteAtual
  fonteAtual = null
  try { f?.stop() } catch { /* já parou */ }
  pararSimulacao()
  nivelVoz(0)
}
/** iOS Safari só toca som depois de um toque: chame no gesto (clique do microfone) para liberar a fala que vem depois da rede. */
export function destravarVoz() {
  try { if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u) } } catch { /* sem voz */ }
  try {
    const c = contexto()
    if (!c) return
    if (c.state === 'suspended') void c.resume()
    const b = c.createBuffer(1, 1, 22050)
    const src = c.createBufferSource()
    src.buffer = b; src.connect(c.destination); src.start(0)
  } catch { /* sem áudio */ }
}

/** Voz neural (iara-voz, ElevenLabs). null = usar a voz do aparelho (sem chave, teto, erro ou rede lenta). */
async function audioNeural(texto: string): Promise<ArrayBuffer | null> {
  if (Date.now() < neuralDesligadaAte || !contexto()) return null
  const { data } = await supabaseBrowser().auth.getSession()
  const token = data.session?.access_token
  if (!token) return null
  const ctrl = new AbortController()
  const limite = setTimeout(() => ctrl.abort(), 8000)
  try {
    const r = await fetch(`${FUNCTIONS_URL}/iara-voz`, {
      method: 'POST', signal: ctrl.signal,
      headers: { Authorization: `Bearer ${token}`, apikey: SUPABASE_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ texto }),
    })
    if (r.ok && (r.headers.get('content-type') ?? '').includes('audio')) return await r.arrayBuffer()
    const j = (await r.json().catch(() => ({}))) as { fallback?: string }
    neuralDesligadaAte = Date.now() + (j.fallback === 'sem_chave' || j.fallback === 'teto' ? 30 : 5) * 60_000
    return null
  } catch {
    neuralDesligadaAte = Date.now() + 2 * 60_000
    return null
  } finally { clearTimeout(limite) }
}

/** Toca o áudio e mede o volume a cada quadro para o orbe pulsar junto com a voz. */
async function tocar(buf: ArrayBuffer, g: number, fim: () => void) {
  const c = contexto()!
  if (c.state === 'suspended') await c.resume()
  const audio = await c.decodeAudioData(buf)
  if (g !== geracao) { fim(); return }
  const src = c.createBufferSource()
  const an = c.createAnalyser()
  an.fftSize = 512
  src.buffer = audio
  src.connect(an); an.connect(c.destination)
  src.onended = () => { if (fonteAtual === src) fonteAtual = null; fim() }
  fonteAtual = src
  src.start()
  pulsar(0.8)
  const amostras = new Uint8Array(an.fftSize)
  const medir = () => {
    if (fonteAtual !== src) return
    an.getByteTimeDomainData(amostras)
    let soma = 0
    for (const v of amostras) { const x = (v - 128) / 128; soma += x * x }
    nivelVoz(Math.min(1, Math.sqrt(soma / amostras.length) * 4.5))
    requestAnimationFrame(medir)
  }
  requestAnimationFrame(medir)
}

/**
 * A voz padrão do navegador costuma ser a mais robótica (Microsoft Maria no Windows, Luciana compacta no iPhone).
 * Escolhe a melhor voz pt-BR instalada: neurais/online (Edge "Francisca Online (Natural)", "Google português do Brasil")
 * e as versões Premium/Enhanced do iOS e do macOS vêm antes das compactas.
 */
export function melhorVoz(vozes: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const nota = (v: SpeechSynthesisVoice) => {
    const lang = v.lang.toLowerCase().replace('_', '-')
    const nome = v.name.toLowerCase()
    let n = lang.startsWith('pt-br') ? 100 : lang.startsWith('pt') ? 40 : -1000
    if (/natural|neural|online/.test(nome)) n += 50
    if (/premium/.test(nome)) n += 45
    if (/enhanced|aprimorad|melhorad/.test(nome)) n += 35
    if (/google/.test(nome)) n += 30
    if (/compact|espeak|maria\b/.test(nome)) n -= 20
    if (v.localService === false) n += 5
    return n
  }
  return [...vozes].sort((a, b) => nota(b) - nota(a)).find((v) => nota(v) > 0)
}

/**
 * Fala o texto com a voz neural da IARA (iara-voz) e, sem ela, com a melhor voz pt-BR do aparelho.
 * aoFim é chamado uma vez: ao terminar, ao ser interrompida (pararVoz) ou se nada puder falar.
 */
export function falar(texto: string, aoFim?: () => void) {
  const t = texto.trim()
  pararVoz()
  const g = geracao
  let feito = false
  const fim = () => { if (feito) return; feito = true; pararSimulacao(); nivelVoz(0); aoFim?.() }
  if (!t || !temVoz()) { fim(); return }
  void audioNeural(t).then(async (buf) => {
    if (g !== geracao) { fim(); return }
    if (buf) { try { await tocar(buf, g, fim); return } catch { /* áudio inválido: voz do aparelho */ } }
    if (g !== geracao) { fim(); return }
    falarAparelho(t, fim)
  })
}

/** Voz do aparelho. Como ela não dá o volume, o orbe segue um ritmo de sílabas simulado enquanto ela fala. */
function falarAparelho(texto: string, fim: () => void) {
  if (!('speechSynthesis' in window)) { fim(); return }
  const ss = window.speechSynthesis
  const u = new SpeechSynthesisUtterance(texto)
  u.lang = 'pt-BR'
  const v = melhorVoz(ss.getVoices())
  if (v) { u.voice = v; u.lang = v.lang }
  u.onstart = () => {
    pulsar(0.8)
    const t0 = performance.now()
    pararSimulacao()
    simulacao = setInterval(() => {
      const s = (performance.now() - t0) / 1000
      // sílabas ~5 por segundo, com respiro entre frases: parece fala, sem depender do onboundary (que o iOS não manda)
      const silaba = Math.abs(Math.sin(s * Math.PI * 5)) * (0.55 + 0.45 * Math.sin(s * 1.7) ** 2)
      nivelVoz(0.12 + silaba * 0.6 * (0.8 + Math.random() * 0.4))
    }, 60)
  }
  u.onboundary = (e) => { if (e.name !== 'sentence') pulsar(0.5) }
  // O Safari às vezes não dispara onend: um teto pelo tamanho do texto garante que a conversa siga.
  const palavras = texto.split(/\s+/).length
  const teto = setTimeout(fim, 3000 + palavras * 600)
  const acabar = () => { clearTimeout(teto); fim() }
  u.onend = acabar
  u.onerror = acabar
  ss.speak(u)
}

/** Lê o briefing em voz alta com a voz da IARA (neural se configurada; senão a do aparelho). Segundo toque para. */
export function Ouvir({ id, fala, texto }: { id: number; fala?: string | null; texto: string }) {
  const [ok, setOk] = useState(false)
  const [lendo, setLendo] = useState(false)
  const marcado = useRef(false)

  useEffect(() => {
    setOk(temVoz())
    // O Chrome carrega a lista de vozes depois da página: pedir agora deixa a melhor pronta no toque.
    if ('speechSynthesis' in window) { window.speechSynthesis.getVoices(); window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices() }
    return () => pararVoz()
  }, [])

  if (!ok) return null

  const fim = () => {
    setLendo(false)
    if (marcado.current) return
    marcado.current = true
    Promise.resolve(sb().rpc('hub_briefing_lido', { p_id: id })).catch(() => {})
  }

  const alternar = () => {
    if (lendo) { pararVoz(); fim(); return }
    setLendo(true)
    destravarVoz()
    falar(fala?.trim() || semMarkdown(texto), fim)
  }

  return <button type="button" className="chip" onClick={alternar} aria-pressed={lendo}>{lendo ? 'Parar' : 'Ouvir'}</button>
}
