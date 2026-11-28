import type { CSSProperties } from 'react';
import { CLAWD } from '../gerado';
import type { IconeProps } from './Planta';
import s from './icones.module.css';

export type { IconeProps };

/**
 * Engenheiro de IA: o mascote do Claude Code, os 36 quadros do GIF de
 * referência com os tempos originais, em contorno fino (`scripts/ocupacao/clawd.py`).
 * Em repouso fica o primeiro quadro.
 *
 * Os quadros são marcação gerada pelo próprio projeto, e não entrada de
 * ninguém: por isso entram como HTML.
 */
export function Claude({ vivo, className }: IconeProps) {
  return (
    <svg
      className={`${s.ic} ${s.claude} ${className ?? ''}`}
      viewBox="7.58 7.71 48.85 48.85"
      style={{ '--k': 0.76, '--total': `${CLAWD.total}s` } as CSSProperties}
      data-vivo={vivo || undefined}
      aria-hidden="true"
    >
      <style>{CLAWD.keyframes}</style>
      {CLAWD.quadros.map((q, k) => (
        <g
          // o quadro é a posição dele no GIF: não há identidade além dela
          key={k}
          className={s.quadroClaude}
          style={{ '--anim': `clawd${k}` } as CSSProperties}
          dangerouslySetInnerHTML={{ __html: q }}
        />
      ))}
    </svg>
  );
}
