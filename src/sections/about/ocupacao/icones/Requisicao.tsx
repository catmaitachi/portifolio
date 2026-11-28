import type { CSSProperties } from 'react';
import { REQUISICAO } from '../gerado';
import type { IconeProps } from './Planta';
import s from './icones.module.css';

export type { IconeProps };

/** a posição de cada linha do esqueleto da página e de cada prateleira do servidor, para o escalonamento */
const i = (n: number) => ({ '--i': n }) as CSSProperties;

/**
 * Desenvolvedor Fullstack: uma requisição de ponta a ponta. A janela pergunta,
 * o pacote vai pelo arco de cima, as luzes do servidor piscam, a resposta volta
 * pelo arco de baixo e a página se preenche.
 */
export function Requisicao({ vivo, className }: IconeProps) {
  return (
    <svg
      className={`${s.ic} ${className ?? ''}`}
      viewBox="-3.62 -13.62 71.25 71.25"
      style={{ '--k': 1.11 } as CSSProperties}
      data-vivo={vivo || undefined}
      aria-hidden="true"
    >
      <style>{REQUISICAO.ida + REQUISICAO.volta}</style>
      <path className={s.t} d="M4 20H27V44H4Z" />
      <path className={s.t} d="M4 25H27" />
      {[6.8, 9, 11.2].map((cx) => (
        <circle key={cx} className={s.f} cx={cx} cy={22.5} r={0.7} />
      ))}
      <rect className={`${s.f} ${s.esq}`} style={i(0)} x={7} y={28} width={12} height={2} />
      <rect className={`${s.f} ${s.esq}`} style={i(1)} x={7} y={32} width={17} height={1.4} />
      <rect className={`${s.f} ${s.esq}`} style={i(2)} x={7} y={35} width={14} height={1.4} />
      <rect className={`${s.t} ${s.esq}`} style={i(3)} x={7} y={38.5} width={6} height={3} />
      <path className={s.t} d="M40 14H60V50H40Z" />
      <path className={s.t} d="M40 26H60M40 38H60" />
      {[0, 1, 2].map((n) => (
        <g key={n}>
          <rect className={`${s.f} ${s.led}`} style={i(n)} x={55} y={19 + n * 12} width={2} height={2} />
          <path className={`${s.t} ${s.apag}`} d={`M43 ${20 + n * 12}H50`} />
        </g>
      ))}
      <path className={`${s.t} ${s.apag}`} d="M27 27C31 18 36 18 40 24" strokeDasharray="1.5 1.5" />
      <path className={`${s.t} ${s.apag}`} d="M40 40C36 46 31 46 27 37" strokeDasharray="1.5 1.5" />
      <circle className={`${s.f} ${s.ida}`} r={1.5} style={{ '--anim': 'requisicaoIda' } as CSSProperties} />
      <circle className={`${s.f} ${s.ida}`} r={1.5} style={{ '--anim': 'requisicaoVolta' } as CSSProperties} />
      <path className={`${s.t} ${s.sut}`} d="M44 54H56M50 50V54" />
    </svg>
  );
}
