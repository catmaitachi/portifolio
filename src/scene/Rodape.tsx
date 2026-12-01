import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Arte } from '~/banner/arte';
// só tipos: somem no build, e o motor continua chegando por `import()` (ver `rodapeCena.ts`)
import type { Banner } from '~/banner/index';
import type { Credito } from '~/banner/tipos';
import { useReducedMotion } from '~/hooks/useReducedMotion';
import { useT } from '~/i18n/useLanguage';
import { camera } from './camera';
import { fasesRodape } from './fasesRodape';
import { qualidade } from './qualidade';
import styles from './Rodape.module.css';

/**
 * O visual da cena: o filtro de traço, variante `luz` (a luz vira linha), a linguagem do site.
 * Escolhido pelo Lucas por captura em 24/11/2026 (`docs/superpowers/refs/rodape/`).
 */
export const ARTE: Arte = 'luz';

/** a régua do céu na faixa 0 esconde o rodapé (CSS), e aí ele não pesa em nada */
const faixaZero = () => document.querySelector<HTMLCanvasElement>('canvas[data-qualidade]')?.dataset.qualidade === '0';

/** uma linha por pacote: título com link, autor, licença e o aviso de que foi modificado */
function creditar(rodape: HTMLElement | null, c: Credito): void {
  if (!rodape || rodape.querySelector(`[data-url="${CSS.escape(c.url)}"]`)) return;
  const linha = document.createElement('p');
  linha.dataset.url = c.url;
  const link = document.createElement('a');
  link.textContent = `“${c.titulo}”`;
  // o endereço vem do .glb: só entra como link se for https
  if (c.url.startsWith('https://')) {
    link.href = c.url;
    link.rel = 'noopener';
  }
  linha.append(link, ` por ${c.autor}, ${c.licenca}, modificado`);
  rodape.append(linha);
}

/**
 * O chão da Identidade: a cena do `/banner/` à noite, depois do Contato.
 *
 * O canvas é transparente acima do horizonte, e o que aparece ali é o céu 2D do
 * site, que está atrás de tudo. O motor só chega quando o rodapé está a uma tela
 * de distância (o observador tem a `Tela` como raiz: é ela que rola e recorta),
 * nasce pausado se a tela não é a ativa, e para quando ela sai de vista.
 *
 * Enquanto o 3D trabalha a régua do céu não julga: ele disputa a mesma GPU, e o
 * céu cairia de nível sem ganhar nada (`qualidade.suspender`).
 *
 * **O olhar que desce** (pedido do Lucas): quem olha admirava o espaço distante e,
 * de repente, volta os olhos ao horizonte. Tudo segue a rolagem: o buraco negro sai
 * primeiro, e depois a câmera baixa os olhos, fechando o zoom até o enquadramento
 * aprovado (`fasesRodape`, `olharPara`). Quem dá a curva e uma inércia curta é o
 * motor: presa direto ao dedo, a descida lia linear. Com movimento reduzido é seca.
 */
export function Rodape({ ativa }: { ativa: boolean }) {
  const t = useT();
  const reduzido = useReducedMotion();
  const rodape = useRef<HTMLElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const creditos = useRef<HTMLDivElement>(null);
  const banner = useRef<Banner | null>(null);
  const aVista = useRef(false);
  /** o último quanto o céu subiu e o quanto o buraco negro e as figuras ficam (`camera.ceu`, `camera.horizonte`): só valem com a Identidade na tela */
  const subida = useRef(0);
  const presenca = useRef(1);
  const ativaRef = useRef(ativa);
  useLayoutEffect(() => {
    ativaRef.current = ativa;
  });

  useEffect(() => {
    banner.current?.pausar(!ativa);
    qualidade.suspender(!!banner.current && ativa && aVista.current && !faixaZero());
    // nas outras telas o céu e as figuras são os de sempre; de volta, voltam para onde a rolagem os deixou
    camera.ceu(ativa ? subida.current : 0);
    camera.horizonte(ativa ? presenca.current : 1);
  }, [ativa]);

  useEffect(() => {
    const el = rodape.current;
    const cv = tela.current;
    const raiz = el?.parentElement;
    if (!el || !cv || !raiz) return;
    const controle = new AbortController();
    const regua = () =>
      qualidade.suspender(!!banner.current && ativaRef.current && aVista.current && !faixaZero());

    let olhar = 0;
    let raf = 0;
    const medir = () => {
      raf = 0;
      const fases = fasesRodape(el.getBoundingClientRect().top - raiz.getBoundingClientRect().top, raiz.clientHeight);
      // na faixa 0 não há chão para chegar: o buraco negro e as figuras ficam onde a rolagem os deixou
      presenca.current = faixaZero() ? 1 : fases.buraco;
      if (ativaRef.current) camera.horizonte(presenca.current);
      olhar = fases.olhar;
      banner.current?.olharPara(olhar);
    };
    const agendar = () => {
      if (!raf) raf = requestAnimationFrame(medir);
    };
    medir();
    raiz.addEventListener('scroll', agendar, { passive: true, signal: controle.signal });
    const tamanho = new ResizeObserver(agendar);
    tamanho.observe(raiz);

    let pedido = false;
    const carregar = async () => {
      try {
        const { montarCena } = await import('./rodapeCena');
        // a espera pode ter levado o componente, ou a qualidade ao mínimo: confere de novo
        if (controle.signal.aborted) return;
        if (faixaZero()) {
          pedido = false;
          return;
        }
        const b = await montarCena(cv, {
          arte: ARTE,
          reduzido,
          pausado: !ativaRef.current,
          olhar,
          sinal: controle.signal,
          aoCreditar: (c) => creditar(creditos.current, c),
          aoOlhar: (v) => {
            subida.current = v;
            if (ativaRef.current) camera.ceu(v);
          },
        });
        if (controle.signal.aborted) return b.destruir();
        banner.current = b;
        // a tela e a rolagem podem ter mudado enquanto ela compilava
        b.pausar(!ativaRef.current);
        b.olharPara(olhar, true);
        regua();
      } catch (e) {
        if (!controle.signal.aborted) console.warn('rodapé: a cena não subiu; fica o céu', e);
      }
    };

    const perto = new IntersectionObserver(
      (entradas) => {
        if (pedido || !entradas.some((e) => e.isIntersecting)) return;
        pedido = true;
        void carregar();
      },
      { root: raiz, rootMargin: `${raiz.clientHeight}px 0px` },
    );
    const naTela = new IntersectionObserver(
      (entradas) => {
        aVista.current = entradas[entradas.length - 1].isIntersecting;
        regua();
      },
      { root: raiz },
    );
    perto.observe(el);
    naTela.observe(el);

    return () => {
      controle.abort();
      if (raf) cancelAnimationFrame(raf);
      tamanho.disconnect();
      perto.disconnect();
      naTela.disconnect();
      camera.horizonte(1);
      camera.ceu(0);
      banner.current?.destruir();
      banner.current = null;
      qualidade.suspender(false);
    };
  }, [reduzido]);

  return (
    <footer ref={rodape} className={styles.rodape}>
      <canvas ref={tela} className={styles.cena} role="img" aria-label={t.a11y.rodape} />
      {/* só na faixa 0 da qualidade, quando a cena não sobe (ver o CSS) */}
      <p className={styles.pesado}>{t.rodape.pesado}</p>
      {/* PENDENTE: os créditos saíram da tela a pedido do Lucas e voltam antes de publicar (ver o CSS) */}
      <div ref={creditos} className={styles.creditos} />
    </footer>
  );
}
