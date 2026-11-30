import { useMemo, type CSSProperties } from 'react';
import { LOGO_ESCALAS, LOGOS, type EstadoFormacao } from '~/content';
import { useT } from '~/i18n/useLanguage';
import { pctFormacao } from './contas';
import s from './poster.module.css';

/** o que está em curso primeiro, depois o concluído, e a pretensão por último */
const ORDEM: Record<EstadoFormacao, number> = { cursando: 0, concluido: 1, pretensao: 2 };

/**
 * A formação: o logo, o estado, o curso e uma barra contínua com a
 * porcentagem, calculada do progresso. Nada de períodos à vista.
 */
export function Formacao() {
  const { formacoes } = useT();
  const lista = useMemo(
    () => [...formacoes.lista].sort((a, b) => ORDEM[a.estado] - ORDEM[b.estado]),
    [formacoes.lista],
  );

  return (
    <ul className={s.cursos}>
      {lista.map((f) => {
        const logo = LOGOS[f.slot];
        const pct = pctFormacao(f);
        return (
          <li key={f.slot}>
            <span
              className={s.logo}
              role={logo ? 'img' : undefined}
              aria-label={logo ? f.instituicao : undefined}
              aria-hidden={logo ? undefined : true}
              style={
                logo
                  ? ({ '--logo': `url("${logo}")`, '--logo-escala': LOGO_ESCALAS[f.slot]?.escala ?? 1 } as CSSProperties)
                  : undefined
              }
            />
            <span className={s.txt}>
              <span className={s.onde}>{formacoes.estados[f.estado]}</span>
              <span className={s.curso}>{f.curso ? `${f.nivel} · ${f.curso}` : f.nivel}</span>
              <span className={s.barra} style={{ '--pct': `${pct}%` } as CSSProperties}>
                <span className={s.trilho}>
                  <i />
                </span>
                <b>{pct}%</b>
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
