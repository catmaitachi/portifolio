/**
 * Contrato do motor de cena.
 *
 * Uma camada não conhece as outras: tudo o que compartilham passa pelo `StageEnv`
 * — inclusive publicações pontuais, que vão no `bus`. Trocar, remover ou
 * reordenar uma camada nunca exige tocar nas demais.
 */

/** Estado que o buraco negro publica e o campo de estrelas consome. */
export interface Gravity {
  x: number;
  y: number;
  /** raio do horizonte, em px */
  radius: number;
  /** alcance da atração, em px — fora dele o cálculo é pulado */
  reach: number;
  /** intensidade 0..1 (acompanha o `strength` da camada) */
  k: number;
}

/**
 * Onda de choque de uma supernova: publicada pela camada `nova`, consumida pelo
 * campo de estrelas.
 *
 * `inner2`/`outer2` vêm prontos porque o consumidor os testa **por estrela**, e
 * são milhares por quadro: elevar o raio ao quadrado uma vez na origem custa uma
 * multiplicação, fazê-lo no laço custa mil.
 */
export interface Shock {
  x: number;
  y: number;
  /** raio da frente de onda, em px */
  radius: number;
  /** meia-espessura do anel que empurra, em px */
  width: number;
  /** impulso máximo na crista, em px/s */
  force: number;
  /** `(radius − width)²` e `(radius + width)²` */
  inner2: number;
  outer2: number;
}

/** Barramento entre camadas. Cada publicação é opcional por definição. */
export interface StageBus {
  gravity?: Gravity | null;
  /**
   * Poço da carga da supernova: nasce sob o ponteiro pressionado, aperta enquanto
   * o gesto dura e some quando ele termina.
   *
   * É o **mesmo tipo** da gravidade do buraco negro de propósito: quem consome
   * soma os dois com o mesmo `puxar`, e `engine/gravity` não precisa saber que
   * existem dois poços. Um campo separado, e não uma lista, porque os ciclos de
   * vida são diferentes — o buraco negro é permanente e a carga é um gesto.
   */
  well?: Gravity | null;
  shock?: Shock | null;
}

/** Estado da câmera durante a introdução (zoom de dentro do horizonte para fora). */
export interface CameraState {
  /** fator de escala aplicado às posições (1 = repouso) */
  k: number;
  /** true enquanto o zoom acontece — camadas desligam efeitos caros */
  moving: boolean;
  /** 0..1 do trajeto */
  progress: number;
  /** 0..1, entra entre 35% e 85% do trajeto — controla a entrada da nebulosa */
  fade: number;
  /**
   * Quanto a câmera andou para dentro do céu, em unidades de profundidade: a
   * rolagem da tela, uma deriva lenta e o que os saltos somaram. Só o campo de
   * estrelas a lê; em 0 o céu é exatamente o de repouso.
   */
  avanco: number;
  /**
   * Só a parte do avanço que vem da rolagem, sem a deriva e sem os saltos. É o que
   * as figuras seguem: elas não dão a volta como as estrelas, então a deriva as
   * faria crescer para fora da tela de quem fica parado lendo, e um salto as
   * jogaria longe logo ao aparecer.
   */
  rolagem: number;
  /** 0..1..0 durante um salto entre telas; as estrelas viram riscos radiais */
  salto: number;
  /**
   * Quanto o céu subiu na tela, em fração da altura: a câmera do rodapé 3D baixando
   * os olhos ao horizonte (ver `scene/camera.ts`, `camera.ceu`). As estrelas sobem e
   * dão a volta; as figuras sobem sem dar a volta. Em 0, o céu de sempre.
   */
  subida: number;
  /**
   * O quanto as figuras (as constelações) estão presentes, de 0 a 1: o rodapé 3D as
   * tira junto com o buraco negro, antes de o chão chegar (`camera.horizonte`).
   */
  figuras: number;
}

/** Tudo o que uma camada pode ler em `update`/`draw`/`resize`. */
export interface StageEnv {
  W: number;
  H: number;
  dpr: number;
  /** centro da cena, em px de layout */
  cx: number;
  cy: number;
  /** relógio acumulado, em segundos */
  t: number;
  /** delta do quadro, em segundos (limitado a 50ms) */
  dt: number;
  mouse: { x: number; y: number; active: boolean };
  camera: CameraState;
  bus: StageBus;
  /**
   * O degrau mais baixo da qualidade (ver `stage.ts`): a cena começa nele e só
   * sai quando a máquina prova que aguenta, e volta a ele se deixar de aguentar.
   * A supernova tira o halo da estrela (o céu mais ralo é a `densidade`).
   */
  leve: boolean;
  /**
   * Quanto do céu está aceso, de 0 a 1 (ver `stage.ts`): o `Starfield` mantém um
   * quarto sempre aceso e acende as outras estrelas uma a uma conforme ele sobe.
   */
  densidade: number;
}

/**
 * Camada da cena.
 *
 * Contrato de desempenho — obrigatório para qualquer camada nova:
 * - zero alocação por quadro (TypedArrays criados no `resize`);
 * - trigonometria pesada em LUT (`fastSin`);
 * - efeitos de pixel em buffer pequeno + `drawImage` ampliado, abaixo de 60fps;
 * - desenho em lote (agrupar por opacidade, um `fill()` por grupo);
 * - camada desligada (`enabled: false`, `opacity: 0`, `strength: 0`) custa zero.
 */
export interface Layer {
  /** identidade estável — é por ela que `stage.layer(name)` acha a camada */
  readonly name: string;
  /** ordem de desenho (a ordem do array é a ordem de `update`) */
  readonly z: number;
  enabled?: boolean;
  resize?(env: StageEnv): void;
  update?(env: StageEnv): void;
  draw?(ctx: CanvasRenderingContext2D, env: StageEnv): void;
}

/** Camada com presença animável por `tween` (buraco negro, constelações). */
export interface FadableLayer extends Layer {
  opacity?: number;
  strength?: number;
}
