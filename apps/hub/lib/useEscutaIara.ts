'use client'
// Chamar a IARA pelo nome, sem tocar (Hub da casa no iPad). Ponte até a UX-26 (Picovoice, que escuta no aparelho e espera a
// chave do Leo): usa o mesmo reconhecimento de voz do navegador do ditado, em modo contínuo, e procura "IARA" no que ouviu.
// Só liga quando o Leo ativa no Hub da casa (fica salvo neste aparelho) e só com a tela visível. Custo zero.
import { useEffect, useRef, useState } from 'react'
import { construtor, soltar, type Reconhecedor } from './useDitado'
import { pulsar } from '@/components/Cerebro'

// O reconhecedor escreve o nome de vários jeitos: "IARA", "Iara", "Yara", "Iará", "Jara", "Hiara", "Ei Iara".
const NOME = /(?:^|[\s,.!?])(?:(?:ei|oi|hey|olá|ola|ô|ok)[\s,]+)?(?:iara|yara|iará|yará|jara|hiara|aiara|i\s?ara)(?=$|[\s,.!?])[\s,.!?]*/i

/** "Iara, coloca leite na lista" -> { chamou: true, resto: 'coloca leite na lista' }. */
export function detectarChamado(texto: string): { chamou: boolean; resto: string } {
  const t = ` ${texto.trim()}`
  const m = NOME.exec(t)
  if (!m) return { chamou: false, resto: '' }
  return { chamou: true, resto: t.slice(m.index + m[0].length).trim() }
}

/** Palavras mínimas depois do nome para valer como pedido na mesma frase ("IARA, que horas são" sim; "IARA?" não). */
const MIN_PALAVRAS = 2
const ESPERA_MS = 8000

/**
 * Escuta contínua pelo nome. `aoChamar(pedido)` recebe o pedido dito junto ("IARA, apaga a luz") ou, se o Leo só disse o nome,
 * a próxima frase dentro de 8 s; `aoChamar(null)` quando só chamou e ficou quieto (abre a conversa para ele tocar).
 */
export function useEscutaIara(ativo: boolean, aoChamar: (pedido: string | null) => void) {
  const [estado, setEstado] = useState<'desligada' | 'escutando' | 'chamada' | 'bloqueada'>('desligada')
  const [suportado, setSuportado] = useState(false)
  useEffect(() => { setSuportado(!!construtor()) }, [])
  const cb = useRef(aoChamar)
  cb.current = aoChamar

  useEffect(() => {
    const C = construtor()
    if (!ativo || !C) { setEstado('desligada'); return }
    let vivo = true
    let rec: Reconhecedor | null = null
    let espera: { ate: number; timer: ReturnType<typeof setTimeout> } | null = null
    let falhas = 0
    let reinicio: ReturnType<typeof setTimeout> | undefined

    const chamar = (pedido: string | null) => {
      if (espera) { clearTimeout(espera.timer); espera = null }
      vivo = false
      soltar(rec)
      rec = null
      setEstado('chamada')
      cb.current(pedido)
    }

    const iniciar = () => {
      if (!vivo || document.visibilityState !== 'visible') return
      const r = new C()
      r.lang = 'pt-BR'
      r.continuous = true
      r.interimResults = true
      r.maxAlternatives = 1
      r.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i]
          const txt = res[0].transcript.trim()
          if (!txt) continue
          if (!res.isFinal) { if (detectarChamado(txt).chamou) pulsar(0.8); continue }
          falhas = 0
          if (espera && Date.now() < espera.ate) { chamar(txt); return }
          const d = detectarChamado(txt)
          if (!d.chamou) continue
          if (d.resto.split(/\s+/).filter(Boolean).length >= MIN_PALAVRAS) { chamar(d.resto); return }
          pulsar(1)
          setEstado('chamada')
          espera = { ate: Date.now() + ESPERA_MS, timer: setTimeout(() => chamar(null), ESPERA_MS) }
        }
      }
      r.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { vivo = false; setEstado('bloqueada') }
        else if (e.error !== 'no-speech' && e.error !== 'aborted') falhas++
      }
      r.onend = () => {
        if (rec !== r) return
        rec = null
        if (!vivo) return
        // O navegador encerra a escuta contínua de tempos em tempos: religa, com pausa maior se estiver falhando.
        reinicio = setTimeout(iniciar, Math.min(10000, 300 * 2 ** falhas))
      }
      rec = r
      try { r.start(); setEstado((s) => (s === 'chamada' ? s : 'escutando')) } catch { falhas++; reinicio = setTimeout(iniciar, 2000) }
    }

    const visivel = () => {
      if (document.visibilityState === 'visible') { if (!rec && vivo) iniciar() }
      else { soltar(rec); rec = null }
    }
    document.addEventListener('visibilitychange', visivel)
    iniciar()
    return () => {
      vivo = false
      clearTimeout(reinicio)
      if (espera) clearTimeout(espera.timer)
      document.removeEventListener('visibilitychange', visivel)
      soltar(rec)
    }
  }, [ativo])

  return { suportado, estado }
}
