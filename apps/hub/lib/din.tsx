import { Fragment } from 'react'

// Mesmo formato do brl de lib/airton.ts, copiado aqui porque aquele arquivo puxa o cliente do servidor e este
// também é usado em client components.
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2 })

// Modo privado (pedido do Leo, 01/12): valores em reais ficam SEMPRE ocultos até ele tocar no olho do topo.
// O <html> nasce com data-oculto (app/layout.tsx); o CSS (packages/ui/styles.css, ".din") troca o número por "R$ ••••".
// O valor real fica no DOM, mas não aparece na tela nem em tooltip; revelar dura até o app ir para segundo plano.

/** Um valor em reais (já formatado com brl) que some no modo privado. Serve em server e client components. */
export function Din({ v, sinal = '' }: { v: number; sinal?: string }) {
  return <span className="din"><span>{sinal}{brl(v)}</span></span>
}

// "R$ 1.234", "−R$ 12,50", "+R$ 3 mil", "R$1,2 mi": o mesmo formato do brl e o que a IA escreve em texto livre.
const RS = /([+−-]?R\$\s?\d[\d.,]*(?:\s(?:mil|mi|milhões?|bi)\b)?)/g

/** Texto livre (fala da IARA, briefing, frases montadas com brl): esconde cada valor em reais. */
export function oculta(texto: string): React.ReactNode {
  const partes = texto.split(RS)
  if (partes.length === 1) return texto
  return partes.map((p, i) => i % 2 ? <span key={i} className="din"><span>{p}</span></span> : <Fragment key={i}>{p}</Fragment>)
}

/** Atalho em JSX para oculta(). */
export function Oc({ children }: { children: string }) {
  return <>{oculta(children)}</>
}
