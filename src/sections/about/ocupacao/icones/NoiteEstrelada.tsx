import type { CSSProperties } from 'react';
import { NOITE } from '../gerado';
import type { IconeProps } from './Planta';
import s from './icones.module.css';

export type { IconeProps };

const { x, y, w, h, borda: B } = NOITE.moldura;
const X0 = x - B, Y0 = y - B, X1 = x + w + B, Y1 = y + h + B, FILETE = B * 0.45;
const PESO: Record<string, string> = { f: s.forte, a: s.fraco };

/**
 * Designer Criativo: A Noite Estrelada (Van Gogh, 1889, domínio público), em
 * traço lido da pintura. Um lápis desenha o quadro dentro da moldura, céu, lua,
 * estrelas, colinas, vila e cipreste, em velocidade constante; o miolo de cada
 * estrela acende quando o anel fecha, e depois as estrelas piscam.
 */
export function NoiteEstrelada({ vivo, className }: IconeProps) {
  return (
    <svg
      className={`${s.ic} ${s.quadro} ${className ?? ''}`}
      viewBox="-8.28 -15.36 80.55 80.55"
      style={{ '--k': 1.26, '--total': `${NOITE.total}s` } as CSSProperties}
      data-vivo={vivo || undefined}
      aria-hidden="true"
    >
      <style>{NOITE.lapis}</style>
      {/* a moldura: a borda de fora, o filete, a borda da tela e as emendas dos cantos */}
      <rect className={s.t} x={X0} y={Y0} width={w + 2 * B} height={h + 2 * B} />
      <rect className={`${s.t} ${s.apag}`} x={X0 + FILETE} y={Y0 + FILETE} width={w + 2 * (B - FILETE)} height={h + 2 * (B - FILETE)} />
      <rect className={s.t} x={x} y={y} width={w} height={h} />
      <path
        className={`${s.t} ${s.apag}`}
        d={`M${X0} ${Y0}L${x} ${y}M${X1} ${Y0}L${x + w} ${y}M${X0} ${Y1}L${x} ${y + h}M${X1} ${Y1}L${x + w} ${y + h}`}
      />
      {NOITE.tracos.map((t) => (
        <path
          key={t.d}
          className={`${s.t} ${s.traco} ${PESO[t.peso] ?? ''}`}
          style={{ '--ini': `${t.ini}s`, '--dur': `${t.dur}s` } as CSSProperties}
          pathLength={1}
          d={t.d}
        />
      ))}
      {NOITE.estrelas.map((e, i) => (
        <circle
          key={`${e.cx}-${e.cy}`}
          className={`${s.f} ${s.estrela}`}
          style={{ '--ini': `${e.ini}s`, '--i': i, transformOrigin: `${e.cx}px ${e.cy}px` } as CSSProperties}
          cx={e.cx}
          cy={e.cy}
          r={0.4}
        />
      ))}
      <g
        className={s.lapis}
        style={{ '--anim': 'noiteLapis', transform: `translate(${NOITE.entrada.x}px, ${NOITE.entrada.y}px)` } as CSSProperties}
      >
        <g transform="rotate(35)">
          <path className={s.f} d="M0 0L-.55-1.6H.55Z" />
          <path className={`${s.t} ${s.tampa}`} d="M-.55-1.6V-8.6H.55V-1.6M-.55-7.6H.55" />
        </g>
      </g>
    </svg>
  );
}
