import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Arte } from '~/motor3d/arte';
// só tipos: somem no build, e o motor continua chegando por `import()` (ver `rodapeCena.ts`)
import type { Banner } from '~/banner/index';
// puro e sem three: entra no pacote do site sem trazer o motor
import { licenca } from '~/motor3d/creditos';
import { useReducedMotion } from '~/hooks/useReducedMotion';
import { useT } from '~/i18n/useLanguage';
import { camera } from './camera';
import { creditos, useCreditos } from './creditos';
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

/** o realce dos créditos só com mouse e movimento; sem eles, fica a lista do menu de opções */
const comRealce = (reduzido: boolean) => !reduzido && matchMedia('(hover: hover)').matches;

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
  /** o switch do menu de opções, a lista e o pacote apontado (ver `creditos.ts`) */
  const { ligado, lista, linha, apontada } = useCreditos();
  const rotulo = useRef<HTMLParagraphElement>(null);
  // shortcut: lido uma vez; um mouse ligado depois só vale ao recarregar
  const [mouse] = useState(() => matchMedia('(hover: hover)').matches);
  const realce = mouse && !reduzido;
  const banner = useRef<Banner | null>(null);
  const aVista = useRef(false);
  /** o último quanto o céu subiu e o quanto o buraco negro e as figuras ficam (`camera.ceu`, `camera.horizonte`): só valem com a Identidade na tela */
  const subida = useRef(0);
  const presenca = useRef(1);
  const ativaRef = useRef(ativa);
  const abertoRef = useRef(false);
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
          aoCreditar: creditos.creditar,
          aoApontar: creditos.apontar,
          aoAbrir: (url) => window.open(url, '_blank', 'noopener,noreferrer'),
          aoOlhar: (v) => {
            subida.current = v;
            if (ativaRef.current) camera.ceu(v);
          },
        });
        if (controle.signal.aborted) return b.destruir();
        banner.current = b;
        // a lista pode ter aberto antes de a cena chegar
        if (abertoRef.current && comRealce(reduzido)) b.creditos(true);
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

  // o switch do menu liga o modo, mas só com a Identidade na tela: fora dela, nada roda
  const aberto = ligado && ativa;
  useLayoutEffect(() => {
    abertoRef.current = aberto;
  });
  useEffect(() => {
    const b = banner.current;
    if (!aberto || !comRealce(reduzido)) {
      b?.creditos(false);
      creditos.apontar(null);
      return;
    }
    b?.creditos(true);
    // o rótulo segue o ponteiro, escrito direto no estilo (um estado por movimento renderizaria o rodapé).
    // Perto da borda direita ele vai para o outro lado do ponteiro, para não ser cortado
    const el = rodape.current;
    const aoMover = (e: PointerEvent) => {
      const caixa = el?.getBoundingClientRect();
      const r = rotulo.current;
      if (!caixa || !r) return;
      const x = e.clientX - caixa.left;
      r.style.translate = `${x}px ${e.clientY - caixa.top}px`;
      r.toggleAttribute('data-esquerda', x > caixa.width - r.offsetWidth - 40);
    };
    el?.addEventListener('pointermove', aoMover, { passive: true });
    return () => el?.removeEventListener('pointermove', aoMover);
  }, [aberto, reduzido]);

  // a linha apontada no menu acende o pacote inteiro
  useEffect(() => {
    banner.current?.realcar(aberto ? linha : null);
  }, [aberto, linha]);

  const credito = lista.find((c) => c.url === apontada);

  return (
    <footer ref={rodape} className={styles.rodape}>
      <canvas ref={tela} className={styles.cena} role="img" aria-label={t.a11y.rodape} />
      {/* só na faixa 0 da qualidade, quando a cena não sobe (ver o CSS) */}
      <p className={styles.pesado}>{t.rodape.pesado}</p>
      {/* o crédito do modelo apontado, junto do ponteiro: desenho (a lista do menu é o caminho do teclado) */}
      {aberto && realce && (
        <p ref={rotulo} className={styles.rotulo} hidden={!credito} aria-hidden="true">
          {credito && `“${credito.titulo}” · ${credito.autor} · ${licenca(credito.licenca).nome}`}
        </p>
      )}
    </footer>
  );
}
