'use client'
import { useEffect, useRef } from 'react'

// Orbe da IARA como um cérebro vivo (pedido do Leo, 01/12: "um cérebro pulsando", na linha dos assistentes de filme).
// Esfera de pontos que se deforma como tecido, de azul-claro a lilás (referência do Pinterest enviada pelo Leo). Canvas 2D, sem assets.
// Estados: parado respira devagar; ouvindo ondula a cada palavra reconhecida; pensando gira rápido;
// falando dobra mais e solta uma onda a cada palavra dita (evento `iara:pulso`, disparado pelo ditado e pela voz). Respeita "reduzir movimento".

export type EstadoCerebro = 'parado' | 'ouvindo' | 'pensando' | 'falando' | 'espera'

// Intensidade da voz da IARA agora (0 a 1), atualizada a cada quadro pelo áudio que está tocando (Ouvir.tsx).
let nivel = 0
/** Volume atual da fala: o orbe incha e dobra junto com a voz (pulso contínuo, não só por palavra). */
export function nivelVoz(v: number) { nivel = Math.max(0, Math.min(1, v)) }

/** Faz o cérebro pulsar uma vez (palavra ouvida ou falada). */
export function pulsar(forca = 1) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('iara:pulso', { detail: forca }))
}

const N = 3600
// giro (rad/s), deformação base (amplitude das dobras) e velocidade do "tecido"
const CONF: Record<EstadoCerebro, { giro: number; amp: number; vel: number }> = {
  espera: { giro: 0.06, amp: 0.12, vel: 0.35 },
  parado: { giro: 0.08, amp: 0.14, vel: 0.45 },
  ouvindo: { giro: 0.12, amp: 0.2, vel: 0.8 },
  pensando: { giro: 0.5, amp: 0.16, vel: 1.6 },
  falando: { giro: 0.16, amp: 0.26, vel: 1.1 },
}

type Ponto = { x: number; y: number; z: number }
type Onda = { x: number; y: number; z: number; t0: number; f: number }

/** Pontos bem distribuídos numa esfera (espiral de Fibonacci): a malha de pontos da referência. */
function esfera(n: number): Ponto[] {
  const out: Ponto[] = []
  const ouro = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const th = ouro * i
    out.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r })
  }
  return out
}

/** Azul-claro no alto, lilás e rosa embaixo (referência do Leo, 01/12). t de 0 (alto) a 1 (baixo). */
function cor(t: number): [number, number, number] {
  const a: [number, number, number] = [110, 195, 255], b: [number, number, number] = [139, 127, 240], c: [number, number, number] = [222, 140, 255]
  const [p, q, k] = t < 0.6 ? [a, b, t / 0.6] : [b, c, (t - 0.6) / 0.4]
  return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]
}

export function Cerebro({ estado, tamanho = 240 }: { estado: EstadoCerebro; tamanho?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const est = useRef(estado)
  est.current = estado

  useEffect(() => {
    const c = canvas.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    c.width = tamanho * dpr
    c.height = tamanho * dpr
    ctx.scale(dpr, dpr)
    const pts = esfera(N)
    const ondas: Onda[] = []
    const parado = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let amp = CONF[est.current].amp
    let impulso = 0
    let voz = 0
    let ang = 0.6
    let tempo = 0
    let ultimo = performance.now()
    let raf = 0

    // Cada palavra (ouvida ou dita) solta uma onda que corre pela superfície a partir de um ponto ao acaso.
    const aoPulso = (e: Event) => {
      const f = Number((e as CustomEvent).detail) || 1
      impulso = Math.min(1.2, impulso + 0.35 * f)
      const p = pts[(Math.random() * pts.length) | 0]
      ondas.push({ ...p, t0: tempo, f })
      if (ondas.length > 5) ondas.shift()
    }
    window.addEventListener('iara:pulso', aoPulso)

    const R = tamanho * 0.36
    const cx = tamanho / 2
    const cy = tamanho / 2
    const ponto = Math.max(1, tamanho / 190)

    function quadro(agora: number) {
      const dt = Math.min(0.05, (agora - ultimo) / 1000)
      ultimo = agora
      const cfg = CONF[est.current]
      tempo += dt * cfg.vel
      const resp = Math.sin(agora / 1000 * 1.4) * 0.02
      amp += (cfg.amp + resp - amp) * Math.min(1, dt * 2.5)
      impulso = Math.max(0, impulso - dt * 1.6)
      voz += (nivel - voz) * Math.min(1, dt * 18) // segue o volume sem tremer
      ang += cfg.giro * dt
      for (let i = ondas.length - 1; i >= 0; i--) if (tempo - ondas[i].t0 > 2.2) ondas.splice(i, 1)

      const cs = Math.cos(ang), sn = Math.sin(ang)
      const incl = 0.3, ci = Math.cos(incl), si = Math.sin(incl)
      const A = amp + impulso * 0.12 + voz * 0.22
      const incha = 1 + voz * 0.1 + impulso * 0.03
      const t = tempo
      ctx!.clearRect(0, 0, tamanho, tamanho)
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        // dobras de tecido: três ondas lentas em direções diferentes, mais as ondas das palavras
        let d = Math.sin(p.x * 2.1 + t * 1.3) * Math.cos(p.y * 2.7 - t * 0.9) * 0.55
          + Math.sin(p.z * 3.3 + p.y * 1.2 + t * 1.7) * 0.3
          + Math.sin((p.x + p.z) * 4.2 - t * 2.3) * 0.15
        for (const o of ondas) {
          const dist = Math.acos(Math.max(-1, Math.min(1, p.x * o.x + p.y * o.y + p.z * o.z)))
          const fr = (t - o.t0) * 2.2
          d += Math.sin((dist - fr) * 9) * Math.exp(-((dist - fr) ** 2) * 6) * 0.5 * o.f * Math.max(0, 1 - (t - o.t0) / 2.2)
        }
        const r = 1 + d * A
        const x0 = p.x * r, y0 = p.y * r, z0 = p.z * r
        const x = x0 * cs + z0 * sn
        const zr = -x0 * sn + z0 * cs
        const y = y0 * ci - zr * si
        const z = y0 * si + zr * ci
        const s = (1.25 / (2 - z * 0.45)) * incha
        const px = cx + x * R * s, py = cy + y * R * s
        const prof = (z + 1) / 2
        const [cr, cg, cb] = cor(Math.min(1, Math.max(0, (y + 1) / 2 + d * 0.25)))
        ctx!.fillStyle = `rgba(${cr | 0},${cg | 0},${cb | 0},${0.22 + prof * 0.78})`
        const tam = ponto * (0.55 + prof * 0.9)
        ctx!.fillRect(px - tam / 2, py - tam / 2, tam, tam)
      }
      if (!parado) raf = requestAnimationFrame(quadro)
    }

    const visivel = () => {
      cancelAnimationFrame(raf)
      if (document.visibilityState === 'visible') { ultimo = performance.now(); raf = requestAnimationFrame(quadro) }
    }
    document.addEventListener('visibilitychange', visivel)
    raf = requestAnimationFrame(quadro)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('iara:pulso', aoPulso)
      document.removeEventListener('visibilitychange', visivel)
    }
  }, [tamanho])

  return <canvas ref={canvas} className="cerebro" style={{ width: tamanho, height: tamanho }} aria-hidden="true" />
}
