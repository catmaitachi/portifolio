/** O contrato entre o motor e os componentes. Nenhum componente importa outro. */
import type { Object3D, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Arte } from './arte';
import type { Ajustes } from './regua';

/**
 * No filtro de traço, o que vai nesta camada é desenhado depois do filtro, somado à imagem final
 * (a fumaça): não passa pela máscara nem vira linha.
 */
export const CAMADA_SOBRE = 1;

/** O modelo apontado nos créditos: desenhado só numa máscara, que o filtro de traço lê para acender as linhas dele. */
export const CAMADA_REALCE = 2;

/** o crédito de um modelo, como o pipeline grava em `asset.extras.credito` */
export interface Credito {
  titulo: string;
  autor: string;
  url: string;
  licenca: string;
}

export interface Contexto {
  renderer: WebGLRenderer;
  /** a variante do filtro de traço; `nenhum` é a cena realista */
  arte: Arte;
  /** céu transparente (o banner dentro do site): a névoa vai para o preto, a cor de fundo da página */
  transparente: boolean;
  /** os ajustes do nível corrente no momento do `montar`; depois chegam por `aplicarNivel` */
  ajustes: Ajustes;
  reduzido: boolean;
  debug: boolean;
  /**
   * quem carrega um modelo entrega os `asset.extras` dele: o crédito vai para o rodapé da página e,
   * com `alvo`, fica em `alvo.userData.credito` (é por ele que a cena acha o modelo apontado)
   */
  creditar(extras: unknown, alvo?: Object3D): void;
}

export interface Componente {
  montar(cena: Scene, ctx: Contexto): Promise<void>;
  /** `t` e `dt` em segundos; nada de alocação aqui dentro */
  atualizar?(t: number, dt: number): void;
  /** em pixels de CSS */
  redimensionar?(largura: number, altura: number): void;
  aplicarNivel?(a: Ajustes): void;
  descartar(): void;
}

/**
 * A câmera de uma cena. O motor cria a `PerspectiveCamera` e a entrega no `ligar`; o rig decide onde ela
 * fica e para onde olha. Um rig por motor, para a vida toda: aproximar e voltar é estado do rig.
 */
export interface Rig {
  /**
   * chamado uma vez, logo depois de a câmera nascer. `redesenhar` desenha se a cena está parada e à vista;
   * `rodando` diz se o laço anda (parado, o que tem inércia vai direto ao alvo)
   */
  ligar(camera: PerspectiveCamera, motor: { redesenhar(): void; rodando(): boolean }): void;
  /** em pixels de CSS; ajusta campo de visão, aspecto, deslocamento de lente e a pose */
  redimensionar(largura: number, altura: number): void;
  /** por quadro, antes dos componentes; nada de alocação aqui dentro */
  atualizar?(dt: number): void;
  /** o laço parou (a cena saiu de vista): o que tem inércia vai direto ao alvo */
  parar?(): void;
  descartar(): void;
}
