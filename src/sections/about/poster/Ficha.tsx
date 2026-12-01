import { useMemo, type CSSProperties } from 'react';
import { format, NASCIMENTO } from '~/content';
import { useLanguage } from '~/i18n/useLanguage';
import { xpDoAno } from './contas';
import { Liquido } from './Liquido';
import s from './poster.module.css';

/** onze marcas dividem a barra nos doze meses entre um aniversário e o outro */
const MESES = Array.from({ length: 11 }, (_, k) => ((k + 1) / 12) * 100);

/**
 * O Perfil como ficha de personagem, sem caixa em volta: o XP do ano (do último
 * aniversário ao próximo, calculado na hora), os quatro atributos de carreira
 * cheios de líquido até o nível, sem número à vista, e os defeitos no pé.
 */
export function Ficha() {
  const { t, lang } = useLanguage();
  const { ficha } = t.sobre;
  const xp = useMemo(() => xpDoAno(NASCIMENTO, new Date()), []);
  const data = useMemo(() => {
    const f = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' });
    // "7 de jul. de 2026": o ponto da abreviatura pesa numa linha de rótulo
    return (d: Date) => f.format(d).replace('.', '');
  }, [lang]);

  return (
    <div className={s.rpg}>
      {/* o d20 no topo: é ele que diz "ficha de personagem" antes de qualquer texto */}
      <svg className={s.dado} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.5l8.5 4.9v9.2L12 21.5l-8.5-4.9V7.4z" />
        <path d="M12 2.5L7.2 10.8h9.6zM7.2 10.8L12 21.5l4.8-10.7M3.5 7.4l3.7 3.4M20.5 7.4l-3.7 3.4M3.5 16.6l3.7-5.8M20.5 16.6l-3.7-5.8" />
      </svg>
      <div className={s.xp} style={{ '--xp': `${xp.pct}%` } as CSSProperties}>
        <div className={s.nv}>
          <b>{ficha.rotulos.nivel}</b>
          <span>{xp.nivel}</span>
        </div>
        <div className={s.meio}>
          <div className={s.rot}>
            <b>{ficha.rotulos.experiencia}</b>
            <span>
              {xp.feitos} <em>/ {xp.total} XP</em>
            </span>
          </div>
          <div className={s.barraXp} aria-hidden="true">
            {MESES.map((m) => (
              <i key={m} className={s.mes} style={{ left: `${m}%` }} />
            ))}
            <span className={s.enche} />
            <span className={s.hoje}>
              <span>{ficha.rotulos.hoje}</span>
            </span>
          </div>
          <div className={s.pe}>
            <span>{data(xp.de)}</span>
            <span>{format(ficha.rotulos.faltam, { n: String(xp.falta) })}</span>
            <span>{data(xp.ate)}</span>
          </div>
        </div>
        <div className={`${s.nv} ${s.prox}`}>
          <b>{ficha.rotulos.proximo}</b>
          <span>{xp.nivel + 1}</span>
        </div>
      </div>

      <ul className={s.atrs}>
        {ficha.atributos.map((a, i) => (
          <li key={a.key} className={s.atr} style={{ '--i': i } as CSSProperties}>
            <Liquido forma={a.key} nivel={a.nivel} i={i} />
            <span className={s.atrNome}>{a.nome}</span>
            <span className={s.atrTraco}>
              <b>{a.traco}</b>
              <small>{a.frase}</small>
            </span>
          </li>
        ))}
      </ul>

      <div className={s.defeitos}>
        <b>{ficha.defeitosTitulo}</b>
        <ul>
          {ficha.defeitos.map((d) => (
            <li key={d}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 5l14 14M19 5L5 19" />
              </svg>
              <q>{d}</q>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
