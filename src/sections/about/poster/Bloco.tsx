import type { ReactNode } from 'react';
import s from './poster.module.css';
import { useVisto } from './useVisto';

/**
 * Um bloco do Pôster: chega da profundidade quando aparece na tela, e o
 * `data-visto` que ele liga é o mesmo que dispara as entradas de dentro (o
 * líquido que sobe, a barra do XP, a da formação).
 */
export function Bloco({ titulo, className, children }: { titulo?: string; className?: string; children: ReactNode }) {
  const [ref, visto] = useVisto<HTMLDivElement>();
  return (
    <div ref={ref} className={className ? `${s.bloco} ${className}` : s.bloco} data-visto={visto || undefined}>
      {titulo ? (
        <h3 className={s.cab}>
          {titulo}
          <i aria-hidden="true" />
        </h3>
      ) : null}
      {children}
    </div>
  );
}
