import { useEffect, useState } from 'react';
import { useReducedMotion } from '~/hooks/useReducedMotion';
import { useT } from '~/i18n/useLanguage';
import type { SectionProps } from '../types';
import styles from './HeroSection.module.css';

/**
 * Início: só o nome, e o nome é a assinatura.
 *
 * A `<luuspz-signature>` (de `public/signature/`) é escrita à mão como na
 * `/abertura/`, e a escrita entra no instante `--abertura-nome` do `reset.css`,
 * enquanto os anéis do HUD terminam de se formar (ver `Assinatura`). O glitch é
 * preto, e não o azul do componente: o site é monocromático.
 *
 * A assinatura é `inert`: o link dela para luuspz.dev, no próprio site,
 * recarregava a página e repetia a abertura, e era a primeira parada do Tab. O
 * `<h1>` leva o nome no rótulo. O pulo da escrita continua, porque o componente
 * ouve o clique e a tecla na janela.
 *
 * Numa volta ao Início a assinatura não se reescreve: chega pronta, com a `fina`.
 */
// detalhe interno de public/signature/signature.js: apagá-la faz a intro rodar em todo carregamento
const VISTA_INTRO = 'luuspz-signature:intro';

/**
 * A assinatura, montada no instante do nome.
 *
 * O componente começa a escrever assim que entra na página, e não sabe nada do
 * HUD. Então ele só entra aos `--abertura-nome`, lidos do `reset.css` para o
 * cronograma continuar num lugar só, e entra com `intro`. A câmera sai do buraco
 * negro a cada carregamento, e a escrita a acompanha: por isso a chave da sessão,
 * que faria a escrita rodar uma vez só, sai antes.
 *
 * Sem abertura (com menos movimento, ou o Início saiu de cena antes da hora,
 * como em quem chega pelo endereço de outra seção) ela monta já, pronta.
 */
function Assinatura({ abertura }: { abertura: boolean }) {
  const [montada, setMontada] = useState(!abertura);
  const [escrever, setEscrever] = useState(false);
  if (!abertura && !montada) setMontada(true);

  useEffect(() => {
    if (!abertura || montada) return;
    const s = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--abertura-nome'),
    );
    const id = setTimeout(() => {
      try {
        sessionStorage.removeItem(VISTA_INTRO);
      } catch {
        /* sem storage, o componente escreve sempre */
      }
      setEscrever(true);
      setMontada(true);
    }, s * 1000);
    return () => clearTimeout(id);
  }, [abertura, montada]);

  return montada ? (
    <luuspz-signature
      inert
      intro={escrever ? 'true' : undefined}
      primary-color="#000"
      secondary-color="#000"
    />
  ) : null;
}

export function HeroSection({ ativo }: SectionProps) {
  const t = useT();
  const reduzido = useReducedMotion();

  /**
   * Abertura ou volta?
   *
   * O que separa as duas é a seção já ter saído de cena uma vez. É estado
   * derivado durante o render, o padrão da Trajetória (ver `react.md`): o React
   * refaz o render na hora, sem pintar o quadro intermediário e sem um efeito a
   * mais. Quem chega por um endereço de outra seção começa como volta, porque a
   * abertura já terá passado quando ele rolar até aqui.
   */
  const [saiu, setSaiu] = useState(!ativo);
  if (!ativo && !saiu) setSaiu(true);

  return (
    <section
      className={styles.secao}
      aria-label={t.nav.inicio}
      data-ativo={ativo || undefined}
      data-volta={saiu || undefined}
    >
      <h1 className={styles.nome} aria-label={t.hero.nome}>
        <Assinatura abertura={!saiu && !reduzido} />
      </h1>

    </section>
  );
}
