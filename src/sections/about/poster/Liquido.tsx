import { useId, type CSSProperties, type ReactNode } from 'react';
import type { Atributo } from '~/content/types';
import { nivelDoLiquido } from './contas';
import s from './poster.module.css';

type Forma = Atributo['key'];

/**
 * Cada atributo: o recorte (a forma fechada que segura a água), o contorno
 * desenhado por cima, e a faixa de y entre o fundo (`y1`) e o topo (`y0`) da
 * forma, em unidades do `viewBox` de 24.
 */
const FORMAS: Record<Forma, { recorte: string; y0: number; y1: number; contorno: ReactNode }> = {
  // o cérebro é uma silhueta fechada: as duas metades finas não seguravam o líquido
  raciocinio: {
    recorte:
      'M12 5.6C11.2 4.4 9.6 3.9 8.3 4.4 6.9 4.9 6.1 6.1 6.2 7.3 4.6 7.7 3.6 9.2 4 10.8 3 11.7 2.8 13.3 3.7 14.5 3.4 16.2 4.5 17.8 6.2 18 6.8 19.5 8.5 20.3 10 19.8 10.9 19.5 11.6 18.9 12 18.1 12.4 18.9 13.1 19.5 14 19.8 15.5 20.3 17.2 19.5 17.8 18 19.5 17.8 20.6 16.2 20.3 14.5 21.2 13.3 21 11.7 20 10.8 20.4 9.2 19.4 7.7 17.8 7.3 17.9 6.1 17.1 4.9 15.7 4.4 14.4 3.9 12.8 4.4 12 5.6Z',
    y0: 4.2,
    y1: 20,
    contorno: <path d="M12 5.6V18.1M8.3 8.6c1 .3 1.6 1.1 1.6 2.1M6.2 13c1.2-.3 2.4.2 3 1.2M15.7 8.6c-1 .3-1.6 1.1-1.6 2.1M17.8 13c-1.2-.3-2.4.2-3 1.2" />,
  },
  // os óculos de sol: as duas lentes seguram a água, a barra e as hastes não
  carisma: {
    recorte: 'M3 9h7.5v2.6c0 2.2-1.7 3.9-3.8 3.9S3 13.8 3 11.6zM13.5 9H21v2.6c0 2.2-1.7 3.9-3.8 3.9s-3.7-1.7-3.7-3.9z',
    y0: 9,
    y1: 15.5,
    contorno: <path d="M1.5 9h21M10.5 10.4c.9-.6 2.1-.6 3 0M1.5 9l.6-1.6M22.5 9l-.6-1.6" />,
  },
  criatividade: {
    recorte: 'M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V17h5.2v-1.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z',
    y0: 3,
    y1: 17,
    contorno: <path d="M9.6 19.5h4.8M10.6 21.5h2.8M10.4 11.5l1.6 1.6 1.6-1.6M12 13.1V17" />,
  },
  resiliencia: {
    recorte: 'M2 20l7-11 4 6 3-4 6 9z',
    y0: 9,
    y1: 20,
    contorno: <circle cx="18" cy="6" r="2" />,
  },
};

/** a superfície: oito cristas de 6 unidades, que andam 12 num ciclo e voltam sem emenda */
const ONDA = 'M-24 0q3-1.2 6 0t6 0 6 0 6 0 6 0 6 0 6 0 6 0V30H-24z';

/**
 * O ícone de um atributo, cheio de líquido até o nível. A água sobe do fundo
 * quando a ficha aparece (`data-visto`, no bloco), com uma segunda onda mais
 * clara atrás e bolhas subindo; o contorno inverte onde ela passa.
 */
export function Liquido({ forma, nivel, i }: { forma: Forma; nivel: number; i: number }) {
  const id = `${useId()}-liquido`;
  const { recorte, y0, y1, contorno } = FORMAS[forma];
  const estilo = {
    '--de': `${y1 + 1}px`,
    '--ate': `${nivelDoLiquido(nivel, y0, y1).toFixed(2)}px`,
    '--i': i,
  } as CSSProperties;

  return (
    <svg className={s.liq} viewBox="0 0 24 24" style={estilo} aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <path d={recorte} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <g className={s.sobe}>
          <path className={`${s.agua} ${s.tras}`} d={ONDA} transform="translate(0 -.6)" />
          <path className={s.agua} d={ONDA} />
          <circle className={s.bolha} cx="9" cy="6" r=".55" />
          <circle className={`${s.bolha} ${s.b2}`} cx="14" cy="8" r=".4" />
          <circle className={`${s.bolha} ${s.b3}`} cx="11.5" cy="10" r=".35" />
        </g>
      </g>
      <g className={s.contorno}>
        <path d={recorte} />
        {contorno}
      </g>
    </svg>
  );
}
