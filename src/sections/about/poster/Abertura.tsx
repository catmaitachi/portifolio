import { useT } from '~/i18n/useLanguage';
import { PortraitCard } from '../PortraitCard';
import { Bloco } from './Bloco';
import { trechos } from './contas';
import s from './poster.module.css';

/** um texto com marcadores `{0}`…, as palavras-chave acesas (a abertura e o propósito) */
export function Aceso({ texto, destaques }: { texto: string; destaques: string[] }) {
  return trechos(texto, destaques).map((t, i) =>
    // o trecho é a posição dele na frase: não há identidade além dela
    t.aceso ? <em key={i}>{t.texto}</em> : t.texto,
  );
}

/**
 * A abertura do Pôster: o retrato com uma moldura deslocada atrás e, ao lado,
 * "Um humilde desenvolvedor." com os dados embaixo, em colunas separadas por
 * fios. Os dados saem de onde já moram: o nome completo e `sobre.dados`.
 */
export function Abertura() {
  const { sobre } = useT();
  const dados = [{ key: 'nome', rotulo: sobre.rotulos.nome, valor: sobre.nomeCompleto }, ...sobre.dados];

  return (
    <Bloco className={s.abre}>
      <div className={s.moldura}>
        <PortraitCard />
      </div>
      <div>
        <p className={s.oi}>
          <Aceso {...sobre.abertura} />
        </p>
        <dl className={s.dados}>
          {dados.map((d) => (
            <div key={d.key}>
              <dt>{d.rotulo}</dt>
              <dd>{d.valor}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Bloco>
  );
}
