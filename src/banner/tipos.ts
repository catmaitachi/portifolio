/** O contrato entre o motor e os componentes. Nenhum componente importa outro. */
import type { Scene, WebGLRenderer } from 'three';
import type { Arte } from './arte';
import type { Hora } from './hora';
import type { Ajustes } from './regua';

/**
 * No filtro de traço, o que vai nesta camada é desenhado depois do filtro, somado à imagem final
 * (a fumaça): não passa pela máscara nem vira linha.
 */
export const CAMADA_SOBRE = 1;

/** o crédito de um modelo, como o pipeline grava em `asset.extras.credito` */
export interface Credito {
  titulo: string;
  autor: string;
  url: string;
  licenca: string;
}

export interface Contexto {
  renderer: WebGLRenderer;
  hora: Hora;
  /** a variante do filtro de traço; `nenhum` é a cena realista */
  arte: Arte;
  /** os ajustes do nível corrente no momento do `montar`; depois chegam por `aplicarNivel` */
  ajustes: Ajustes;
  reduzido: boolean;
  debug: boolean;
  /** quem carrega um modelo entrega os `asset.extras` dele: o crédito vai para o rodapé da página */
  creditar(extras: unknown): void;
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
