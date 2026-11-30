import { useT } from '~/i18n/useLanguage';
import comum from '../section.module.css';
import type { SectionProps } from '../types';
import { Ocupacao } from './ocupacao/Ocupacao';
import { Abertura, Aceso } from './poster/Abertura';
import { Bloco } from './poster/Bloco';
import { Ficha } from './poster/Ficha';
import { Formacao } from './poster/Formacao';
import s from './poster/poster.module.css';
import { Selos } from './poster/Selos';

/**
 * O Sobre como pôster: uma coluna só, direta e com apelo visual, para quem só
 * passa os olhos. Não sobra parágrafo; o tom pessoal está nas formas.
 *
 * A ordem: a abertura (o retrato e "Um humilde desenvolvedor."), o Perfil como
 * ficha de personagem, as Competências (a Esteira), o Propósito numa frase, os
 * Valores como selos e a Formação em porcentagem. Cada bloco chega da
 * profundidade quando aparece na tela (`Bloco`), e fora de cena nada anima.
 */
export function AboutSection({ ativo }: SectionProps) {
  const t = useT();
  const { sobre } = t;

  return (
    <section className={`${comum.secao} ${comum.rolavel}`} aria-label={t.nav.sobre}>
      <div className={comum.bloco} data-ativo={ativo || undefined}>
        <h2 className={comum.oculto}>{t.nav.sobre}</h2>
        <div className={s.poster} data-ativo={ativo || undefined}>
          <Abertura />
          <Bloco titulo={sobre.titulos.perfil}>
            <Ficha />
          </Bloco>
          <Bloco titulo={sobre.titulos.competencias}>
            <Ocupacao ativo={ativo} />
          </Bloco>
          <Bloco titulo={sobre.titulos.proposito}>
            <p className={s.citacao}>
              <Aceso {...sobre.proposito} />
            </p>
          </Bloco>
          <Bloco titulo={sobre.titulos.valores}>
            <Selos />
          </Bloco>
          <Bloco titulo={sobre.titulos.formacao}>
            <Formacao />
          </Bloco>
        </div>
      </div>
    </section>
  );
}
