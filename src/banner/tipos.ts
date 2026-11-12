/** O contrato entre o motor e os componentes. Nenhum componente importa outro. */
import type { Scene, WebGLRenderer } from 'three';
import type { Hora } from './hora';
import type { Ajustes } from './regua';

export interface Contexto {
  renderer: WebGLRenderer;
  hora: Hora;
  /** os ajustes do nível corrente no momento do `montar`; depois chegam por `aplicarNivel` */
  ajustes: Ajustes;
  reduzido: boolean;
  debug: boolean;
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
