import { useId, type CSSProperties, type ReactNode } from 'react';
import type { Dictionary } from '~/content/types';
import { useT } from '~/i18n/useLanguage';
import comum from '../../section.module.css';
import s from './poster.module.css';

type Valor = Dictionary['sobre']['valores'][number]['key'];

/** o desenho no meio de cada selo, num quadro de 24 */
const MIOLO: Record<Valor, ReactNode> = {
  pessoas: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  ambiente: <path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14zM5 19l8-8" />,
  poder: <path d="M12 4v16M7 20h10M5 8h14M7 8l-3 6h6zM17 8l-3 6h6z" />,
};

/**
 * Os valores como selos: três carimbos redondos, o valor escrito duas vezes em
 * volta do círculo, girando devagar (mais rápido sob o mouse), e o desenho no
 * meio. O texto em volta é desenho; o valor vai escrito para o leitor de tela.
 */
export function Selos() {
  const { sobre } = useT();
  const id = useId();

  return (
    <ul className={s.selos}>
      {sobre.valores.map((v, i) => {
        const circulo = `${id}-${v.key}`;
        return (
          <li key={v.key} className={s.selo} style={{ '--i': i } as CSSProperties}>
            <svg viewBox="0 0 200 200" aria-hidden="true">
              <defs>
                <path id={circulo} d="M100 100m-74 0a74 74 0 1 1 148 0a74 74 0 1 1-148 0" />
              </defs>
              <circle className={s.borda} cx="100" cy="100" r="92" />
              <circle className={`${s.borda} ${s.in}`} cx="100" cy="100" r="58" />
              {/* dois giros somados: mudar a duração de um só fazia o anel pular de ângulo no hover */}
              <g className={s.gira}>
                <g className={s.acelera}>
                  <text>
                    <textPath href={`#${circulo}`} textLength="460">
                      {`${v.texto.toUpperCase()} · `.repeat(2)}
                    </textPath>
                  </text>
                </g>
              </g>
              <g className={s.miolo} transform="translate(76 76) scale(2)">
                {MIOLO[v.key]}
              </g>
            </svg>
            <span className={comum.oculto}>{v.texto}</span>
          </li>
        );
      })}
    </ul>
  );
}
