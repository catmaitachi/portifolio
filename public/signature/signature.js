/**
 * A assinatura de Lucas Spiazzi, como elemento HTML.
 *
 *   <script src="https://luuspz.dev/signature/signature.js"></script>
 *   <luuspz-signature></luuspz-signature>
 *   <luuspz-signature dark-mode="false" primary-color="#c00" secondary-color="#f55"></luuspz-signature>
 *
 * Atributos, todos opcionais:
 *   dark-mode        "true" (padrão): texto branco, para fundo escuro; "false": texto escuro, para fundo claro
 *   primary-color    a cópia da direita e as fatias do glitch (padrão #002FA7)
 *   secondary-color  a cópia da esquerda (padrão #2454FF)
 *   one-line         "true": o nome numa linha só
 *   simplified       "true": "luuspz" no lugar do nome
 *   intro            "true": o nome é escrito à mão, fica 1s parado e só então vem o glitch.
 *                    Uma vez por sessão; clique ou tecla pulam. Não vale com one-line, simplified
 *                    nem com movimento reduzido: nesses casos o nome aparece pronto.
 *
 * one-line e simplified também ligam só com o nome do atributo (<luuspz-signature one-line>).
 *
 * O tamanho é o font-size do elemento (padrão 4rem). Clicar leva a https://luuspz.dev.
 * A variável CSS --luuspz-signature-estado: paused congela o glitch (fora de cena, por exemplo),
 * e --luuspz-signature-tinta troca a cor do texto (vale mais que o dark-mode).
 *
 * Script clássico, e não módulo: um <script type="module"> de outro domínio precisa de CORS.
 */
(() => {
  if (customElements.get('luuspz-signature')) return;

  // @font-face declarado dentro do shadow DOM é ignorado pelo navegador: a fonte entra no documento
  let fonte = document.querySelector('link[data-luuspz-signature]');
  if (!fonte) {
    fonte = document.createElement('link');
    fonte.rel = 'stylesheet';
    fonte.href = 'https://fonts.googleapis.com/css2?family=Bonheur+Royale&display=block';
    fonte.dataset.luuspzSignature = '';
    document.head.append(fonte);
  }
  // o @font-face só existe depois que a folha chega: antes disso, fonts.load não tem o que carregar.
  // Pergunta pela face, e não por fonte.sheet: o Firefox liga o sheet ao link antes de a folha carregar
  const temFace = () => [...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'Bonheur Royale');
  const folha = new Promise((pronto) => {
    if (temFace()) return pronto();
    fonte.addEventListener('load', pronto);
    fonte.addEventListener('error', pronto);
  });

  const CSS = `
  :host {
    display: inline-block; font-size: 4rem;
    --glitch: #002FA7; --glitch-2: #2454FF; --ciclo: 3.2s; --tinta: var(--luuspz-signature-tinta, #fff);
  }
  :host([dark-mode="false"]) { --tinta: var(--luuspz-signature-tinta, #0a0a0a); }
  .assinatura {
    display: grid; font: 400 1em/.9 'Bonheur Royale', cursive;
    color: var(--tinta); white-space: pre; user-select: none;
    /* o texto herda através do shadow DOM: num pai centralizado, o "L" ia para cima do "S" do recuo */
    text-align: start; text-indent: 0; letter-spacing: normal; word-spacing: normal; text-transform: none;
    animation: tranco var(--ciclo) steps(1) infinite;
    text-decoration: none; outline-offset: .08em;
  }
  /* as cópias se empilham na mesma célula: as azuis atrás, o texto por cima, as fatias no topo */
  /* relative em todas: senão as com transform pintam acima da do texto, que não tem */
  .camada { grid-area: 1 / 1; display: flex; flex-direction: column; position: relative; }
  /* as cores do glitch a 77%: pela cor, e não por opacity, que a animação das fatias já usa */
  .r { color: color-mix(in srgb, var(--glitch-2) 77%, transparent); animation: r var(--ciclo) steps(1) infinite; }
  .c { color: color-mix(in srgb, var(--glitch) 77%, transparent); animation: c var(--ciclo) steps(1) infinite; }
  .fatia { color: color-mix(in srgb, var(--glitch) 77%, transparent); animation: fatia var(--ciclo) steps(1) infinite; }

  /* ligados pelo atributo sozinho ou com "true"; "false" desliga, que é o que o React escreve */
  .curto { display: none; }
  :host([one-line]:not([one-line="false"])) .camada { flex-direction: row; }
  :host([simplified]:not([simplified="false"])) .camada > :not(.curto) { display: none; }
  :host([simplified]:not([simplified="false"])) .curto { display: inline; }

  /* em "dois" (12 qps), como a animação do Aranhaverso: steps(1) segura cada pose */
  @keyframes r {
    0%   { transform: translate(-.03em, 0); }
    20%  { transform: translate(-.04em, .01em); }
    46%  { transform: translate(-.03em, 0); }
    60%  { transform: translate(-.12em, .02em); clip-path: inset(0 0 52% 0); }
    63%  { transform: translate(.08em, -.02em); clip-path: inset(40% 0 0 0); }
    66%  { transform: translate(-.05em, 0); clip-path: none; }
    88%  { transform: translate(-.18em, 0); clip-path: inset(22% 0 30% 0); }
    90%  { transform: translate(-.03em, 0); clip-path: none; }
  }
  @keyframes c {
    0%   { transform: translate(.03em, 0); }
    20%  { transform: translate(.04em, -.01em); }
    46%  { transform: translate(.03em, 0); }
    60%  { transform: translate(.1em, -.02em); clip-path: inset(48% 0 0 0); }
    63%  { transform: translate(-.07em, .02em); clip-path: inset(0 0 58% 0); }
    66%  { transform: translate(.05em, 0); clip-path: none; }
    88%  { transform: translate(.16em, .01em); clip-path: inset(60% 0 8% 0); }
    90%  { transform: translate(.03em, 0); clip-path: none; }
  }
  @keyframes fatia {
    0%, 66%, 92% { opacity: 0; }
    61%  { opacity: 1; transform: translateX(.2em); clip-path: inset(30% 0 62% 0); }
    64%  { opacity: 1; transform: translateX(-.15em); clip-path: inset(70% 0 18% 0); }
    88%  { opacity: 1; transform: translateX(-.25em); clip-path: inset(12% 0 80% 0); }
    90%  { opacity: 1; transform: translateX(.12em); clip-path: inset(52% 0 40% 0); }
  }
  @keyframes tranco {
    0%, 66%, 92% { transform: none; }
    60%  { transform: skewX(-6deg) translateX(.02em); }
    88%  { transform: skewX(8deg) scale(1.02); }
  }

  /* intro: o SVG mostra o texto pelos traços da caneta, e as camadas esperam escondidas e paradas */
  .intro { grid-area: 1 / 1; width: 2.484em; height: 1.8em; overflow: visible; }
  .intro text { fill: var(--tinta); }
  .escrevendo, .escrevendo .camada { animation: none; }
  .escrevendo .camada { visibility: hidden; }
  /* sem animation: none antes, o atraso não reiniciaria o ciclo: o glitch nasce no surto (60%) */
  .pos-intro, .pos-intro .camada { animation-delay: calc(var(--ciclo) * -.6); }
  /* o CSS de fora não alcança o shadow DOM, mas as variáveis o atravessam: quem usa pausa o glitch por aqui */
  .assinatura, .assinatura * { animation-play-state: var(--luuspz-signature-estado, running); }

  @media (prefers-reduced-motion: reduce) {
    .assinatura, .camada { animation: none; }
    .r { transform: translateX(-.03em); }
    .c { transform: translateX(.03em); }
    .fatia { display: none; }
  }`;

  // o sobrenome começa com um espaço: é o recuo em relação ao "L"
  const nome = '<span>Lucas</span><span> Spiazzi</span><span class="curto">luuspz</span>';
  const camadas = ['c', 'r', '', 'fatia'].map((c) => `<span class="camada ${c}" aria-hidden="true">${nome}</span>`).join('');
  const VARIAVEL = { 'primary-color': '--glitch', 'secondary-color': '--glitch-2' };

  // os traços da caneta, em em, desenhados à mão sobre os glifos da Bonheur Royale, na ordem da escrita
  const TRACOS = {
    Lucas: [
      'M.733 .129C.77 .08 .75 0 .70 .015C.62 .04 .52 .2 .45 .34C.38 .48 .33 .64 .26 .72C.2 .79 .1 .76 .06 .66C.02 .56 .02 .42 .07 .37C.13 .35 .27 .45 .40 .53C.52 .61 .66 .74 .76 .765C.8 .775 .84 .75 .80 .68',
      'M.68 .385C.65 .46 .6 .58 .615 .62C.63 .66 .72 .6 .76 .52C.79 .46 .83 .4 .845 .385C.82 .46 .77 .58 .78 .63C.79 .65 .82 .64 .84 .62',
      'M1.07 .45C1.1 .4 1.08 .37 1.03 .38C.95 .4 .87 .52 .88 .6C.89 .66 .97 .65 1.04 .6',
      'M1.36 .39C1.27 .36 1.17 .46 1.12 .57C1.09 .64 1.13 .67 1.18 .62C1.24 .55 1.32 .43 1.365 .385C1.33 .47 1.27 .6 1.285 .64C1.3 .67 1.37 .62 1.4 .59',
      'M1.63 .44C1.66 .39 1.6 .37 1.56 .38C1.49 .4 1.46 .45 1.49 .5C1.52 .54 1.58 .57 1.57 .61C1.55 .65 1.47 .67 1.4 .67C1.45 .66 1.55 .63 1.64 .62',
    ],
    Spiazzi: [
      'M.967 1.135C1.0 1.06 1.05 .97 1.07 .94C1.0 .92 .8 .93 .7 .98C.6 1.04 .6 1.12 .7 1.18C.8 1.24 .93 1.3 .925 1.42C.92 1.53 .75 1.61 .55 1.645C.42 1.665 .31 1.62 .31 1.55C.31 1.47 .42 1.39 .52 1.345',
      'M1.04 .99C1.06 1.02 1.07 1.05 1.075 1.08',
      'M1.24 1.2C1.14 1.38 .98 1.62 .94 1.8C.92 1.9 .98 1.88 1.06 1.82',
      'M1.17 1.215C1.25 1.27 1.28 1.37 1.26 1.46C1.24 1.54 1.13 1.56 1.08 1.54C1.06 1.52 1.08 1.46 1.12 1.44',
      'M1.39 1.29C1.36 1.38 1.3 1.5 1.31 1.55C1.32 1.58 1.4 1.54 1.47 1.47',
      'M1.691 1.29C1.601 1.26 1.501 1.36 1.451 1.47C1.421 1.54 1.461 1.57 1.511 1.52C1.571 1.45 1.651 1.33 1.696 1.285C1.661 1.37 1.601 1.5 1.616 1.54C1.631 1.57 1.701 1.52 1.731 1.49',
      'M1.84 1.33C1.87 1.3 1.92 1.29 1.96 1.295C2.0 1.3 2.04 1.29 2.065 1.29C1.98 1.37 1.83 1.5 1.76 1.55C1.85 1.53 1.97 1.52 2.035 1.53C2.03 1.56 2.0 1.59 1.975 1.6',
      'M2.14 1.33C2.17 1.3 2.22 1.29 2.26 1.295C2.3 1.3 2.34 1.29 2.365 1.29C2.28 1.37 2.13 1.5 2.06 1.55C2.15 1.53 2.27 1.52 2.335 1.53C2.33 1.56 2.3 1.59 2.275 1.6',
      'M2.451 1.29C2.421 1.38 2.361 1.5 2.371 1.55C2.381 1.58 2.461 1.54 2.531 1.47',
      // os pingos dos is vêm depois da palavra, como na mão
      'M1.41 1.235L1.46 1.2',
      'M2.471 1.235L2.521 1.2',
    ],
  };
  // ms de escrita de cada palavra, e a caneta levantada entre elas; depois, 1s parado antes do glitch
  const ESCRITA = { Lucas: 700, Spiazzi: 800 }, LEVANTA = 150, PARADO = 1000;
  // uma rede que descarta pacotes deixaria a fonte pendurada por 20s ou mais, com o nome invisível
  const PRAZO_FONTE = 3000;
  // em×100, com a origem no canto da .camada: linha de base a .65em, a segunda .9em abaixo
  const INTRO = `<svg class="intro" viewBox="0 0 248.4 180" aria-hidden="true">
    <mask id="tracos" maskUnits="userSpaceOnUse" x="-20" y="-20" width="300" height="240">
      <g transform="scale(100)" fill="none" stroke="#fff" stroke-width=".1" stroke-linecap="round" stroke-linejoin="round">${
        Object.entries(TRACOS).map(([palavra, ds]) => ds.map((d) => `<path data-palavra="${palavra}" d="${d}"/>`).join('')).join('')
      }</g>
    </mask>
    <text mask="url(#tracos)" font-family="Bonheur Royale" font-size="100" xml:space="preserve"><tspan x="0" y="65">Lucas</tspan><tspan x="0" y="155"> Spiazzi</tspan></text>
  </svg>`;
  const VISTA = 'luuspz-signature:intro';
  // ligado pelo atributo sozinho ou com "true"; "false" desliga, como no CSS
  const ligado = (el, nome) => el.hasAttribute(nome) && el.getAttribute(nome) !== 'false';

  customElements.define('luuspz-signature', class extends HTMLElement {
    static observedAttributes = [...Object.keys(VARIAVEL), 'simplified'];

    // null: a intro não começou; objeto: escrevendo; false: acabou (ou não vai acontecer)
    #escrita = null;

    connectedCallback() {
      if (this.#escrita !== null || !ligado(this, 'intro') || ligado(this, 'one-line') || ligado(this, 'simplified')) return;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      try { if (sessionStorage.getItem(VISTA)) return; } catch { /* sem storage, escreve sempre */ }
      this.#escrever();
    }

    disconnectedCallback() { this.#fim(); }

    async #escrever() {
      const a = this.shadowRoot.querySelector('a');
      a.classList.add('escrevendo');
      a.insertAdjacentHTML('afterbegin', INTRO);
      const tracos = [...a.querySelectorAll('.intro path')].map((p) => {
        const comp = p.getTotalLength();
        // o traço nasce todo recolhido: até a fonte chegar, o nome fica invisível
        p.style.strokeDasharray = comp;
        p.style.strokeDashoffset = comp;
        return { p, comp, palavra: p.dataset.palavra };
      });
      this.#escrita = { a, espera: 0 };
      addEventListener('click', this.#pular, true);
      addEventListener('keydown', this.#pular, true);

      // sem a fonte (ou passado o prazo), a máscara não bate com a fonte reserva: o nome aparece pronto
      const temFonte = await Promise.race([
        folha.then(() => document.fonts.load("1em 'Bonheur Royale'", 'Lucas Spiazzi')).then((f) => f.length > 0, () => false),
        new Promise((pronto) => setTimeout(pronto, PRAZO_FONTE, false)),
      ]);
      if (!this.#escrita) return;
      if (!temFonte) return this.#fim();

      let t = 0;
      const animacoes = Object.keys(ESCRITA).flatMap((palavra, i) => {
        const doMesmo = tracos.filter((x) => x.palavra === palavra);
        const total = doMesmo.reduce((s, x) => s + x.comp, 0);
        if (i) t += LEVANTA;
        return doMesmo.map(({ p, comp }) => {
          const dur = (ESCRITA[palavra] * comp) / total;
          const anim = p.animate([{ strokeDashoffset: comp }, { strokeDashoffset: 0 }], { duration: dur, delay: t, fill: 'forwards', easing: 'ease-in-out' });
          t += dur;
          return anim.finished;
        });
      });
      await Promise.all(animacoes);
      // o 1s conta do último traço, e não do começo: com a aba em segundo plano, nunca entra antes
      if (this.#escrita) this.#escrita.espera = setTimeout(() => this.#fim(), PARADO);
    }

    // qualquer clique ou tecla termina a intro; só o que mira a assinatura deixa de seguir o link,
    // para não engolir o primeiro clique de outro link ou botão da página que a usa
    #pular = (e) => {
      if ((e.type === 'click' || e.key === 'Enter') && e.composedPath().includes(this)) e.preventDefault();
      this.#fim();
    };

    #fim() {
      const escrita = this.#escrita;
      if (!escrita) return;
      this.#escrita = false;
      clearTimeout(escrita.espera);
      removeEventListener('click', this.#pular, true);
      removeEventListener('keydown', this.#pular, true);
      escrita.a.querySelector('.intro').remove();
      escrita.a.classList.replace('escrevendo', 'pos-intro');
      try { sessionStorage.setItem(VISTA, '1'); } catch { /* sem storage, a próxima visita escreve de novo */ }
    }

    constructor() {
      super();
      this.attachShadow({ mode: 'open' }).innerHTML =
        `<style>${CSS}</style><a class="assinatura" href="https://luuspz.dev" aria-label="Lucas Spiazzi">${camadas}</a>`;
    }

    attributeChangedCallback(atributo, _, valor) {
      // o nome lido pelo leitor de tela é o que está escrito na tela
      if (atributo === 'simplified') {
        const curto = valor !== null && valor !== 'false';
        this.shadowRoot.querySelector('a').setAttribute('aria-label', curto ? 'luuspz' : 'Lucas Spiazzi');
        return;
      }
      if (valor) this.style.setProperty(VARIAVEL[atributo], valor);
      else this.style.removeProperty(VARIAVEL[atributo]);
    }
  });
})();
