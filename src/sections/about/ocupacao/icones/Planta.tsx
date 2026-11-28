import type { CSSProperties } from 'react';
import { PLANTA } from '../gerado';
import s from './icones.module.css';

export interface IconeProps {
  /** anima enquanto verdadeiro; em repouso o desenho fica completo e parado */
  vivo: boolean;
  className?: string;
}

/** a grade fica dentro do desenho: não passa da base dos módulos, que é a linha onde os ícones pisam */
const COLUNAS = [8, 16, 24, 32, 40, 48, 56];
const LINHAS = [8, 16, 24, 32, 40, 48];
const MODULOS = [
  { x: 8, y: 10, atraso: '0s' },
  { x: 38, y: 10, atraso: '0.12s' },
  { x: 23, y: 40, atraso: '0.24s' },
];

/**
 * Engenheiro de Software: a planta de um sistema. Os módulos se desenham na
 * grade, as ligações saem, a cota aparece e dois pacotes correm até a base,
 * pelo mesmo caminho que a ligação desenha.
 */
export function Planta({ vivo, className }: IconeProps) {
  return (
    <svg
      className={`${s.ic} ${className ?? ''}`}
      viewBox="-4.53 -13.25 73.06 73.06"
      style={{ '--k': 1.14 } as CSSProperties}
      data-vivo={vivo || undefined}
      aria-hidden="true"
    >
      <style>{PLANTA.pacoteA + PLANTA.pacoteB}</style>
      <g className={s.sut}>
        {COLUNAS.map((v) => (
          <path key={`c${v}`} className={s.t} d={`M${v} 2V52`} />
        ))}
        {LINHAS.map((v) => (
          <path key={`l${v}`} className={s.t} d={`M4 ${v}H60`} />
        ))}
      </g>
      {MODULOS.map(({ x, y, atraso }) => (
        <rect
          key={`${x}-${y}`}
          className={`${s.t} ${s.d} ${s.mod} ${s.tampa}`}
          style={{ animationDelay: atraso }}
          pathLength={1}
          x={x}
          y={y}
          width={18}
          height={12}
        />
      ))}
      <path className={`${s.t} ${s.apag}`} d="M11 14H18M11 17H15M41 14H50M41 17H46M26 44H34M26 47H31" />
      <path className={`${s.t} ${s.d} ${s.con}`} pathLength={1} d="M17 22V31H47V22M32 31V40" />
      <path className={`${s.t} ${s.d} ${s.linhaCota} ${s.apag}`} pathLength={1} d="M8 5H56M8 3V7M56 3V7" />
      <text className={`${s.cota} ${s.apag}`} x={32} y={4} fontSize={3.2} textAnchor="middle">
        48
      </text>
      <circle className={`${s.f} ${s.pacote}`} r={1.4} style={{ '--anim': 'plantaA', '--atraso': '1.2s' } as CSSProperties} />
      <circle className={`${s.f} ${s.pacote}`} r={1.4} style={{ '--anim': 'plantaB', '--atraso': '2s' } as CSSProperties} />
      <rect className={`${s.f} ${s.ledPlanta}`} x={37} y={49} width={2} height={1.4} />
    </svg>
  );
}
