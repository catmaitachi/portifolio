/**
 * O banner: a cena do deserto montada no motor 3D (`~/motor3d`), com a câmera que desce do céu
 * (`RigOlhar`) e a luz da `Hora` (`Luz`). Não conhece React: recebe um canvas e devolve `destruir`.
 */
import type { Arte } from '~/motor3d/arte';
import { criarMotor, type Depuracao } from '~/motor3d/index';
import type { Componente, Credito } from '~/motor3d/tipos';
import { PALCO } from './camera';
import { CREPUSCULO, type Hora } from './hora';
import { Luz } from './luz';
import { RigOlhar } from './rigOlhar';

export interface OpcoesBanner {
  reduzido?: boolean;
  debug?: boolean;
  /** a hora da cena; sem ela, o crepúsculo */
  hora?: Hora;
  /** a variante do filtro de traço; sem ela, a cena realista (`nenhum`) */
  arte?: Arte;
  /** chamado uma vez por modelo carregado, com o crédito dele */
  aoCreditar?(credito: Credito): void;
  /** céu transparente: sem cor de fundo, e quem está atrás do canvas aparece acima do horizonte */
  transparente?: boolean;
  /** nasce pausada: monta e compila, e só anda depois de `pausar(false)` */
  pausado?: boolean;
  /** abortado durante a montagem: destrói tudo e rejeita antes de compilar e desenhar */
  sinal?: AbortSignal;
  /** para onde a câmera olha ao nascer: 0 o céu, 1 (padrão) o enquadramento (ver `olharPara`) */
  olhar?: number;
  /** a cada mudança do olhar, quanto o céu de quem está atrás deve subir (`subidaDoCeu`) */
  aoOlhar?(subida: number): void;
  /** em pé, o quanto a imagem desce (fração da altura), pelo deslocamento da lente: a perspectiva não muda */
  desce?: number;
  /** com os créditos abertos: o pacote (a `url`) do modelo sob o ponteiro, ou `null` */
  aoApontar?(url: string | null): void;
  /** com os créditos abertos: o clique num modelo, com o link (https) do pacote dele */
  aoAbrir?(url: string): void;
}

export interface Banner {
  destruir(): void;
  /** para a cena por fora (a tela que saiu de vista), somando à aba oculta e ao canvas fora da tela */
  pausar(sim: boolean): void;
  /**
   * O olhar que desce do céu ao horizonte: `progresso` de 0 a 1 vem da rolagem, e o motor põe a
   * curva (`curvaOlhar`), o zoom (`fovDoOlhar`) e uma inércia curta, para a câmera não andar colada
   * ao dedo. Com movimento reduzido, ou `imediato`, é seco.
   */
  olharPara(progresso: number, imediato?: boolean): void;
  /** liga o modo dos créditos (ponteiro, raycast e destaque); desligado, nada disso existe */
  creditos(abertos: boolean): void;
  /** a linha apontada na lista: acende todas as cópias do pacote, ou nada com `null` */
  realcar(url: string | null): void;
}

/** um componente do banner que se move com o olhar (as colinas do `Cenario`) */
type ComOlhar = Componente & { olhar?(olhar: number): void };

type Trio = [number, number, number];
type JanelaDebug = { __motor?: Depuracao; __banner?: Depuracao & { olhar(posicao: Trio, alvo: Trio, fov?: number): void } };

export async function criarBanner(
  canvas: HTMLCanvasElement,
  componentes: ComOlhar[],
  opcoes: OpcoesBanner = {},
): Promise<Banner> {
  const reduzido = opcoes.reduzido ?? false;
  const hora = opcoes.hora ?? CREPUSCULO;
  const rig = RigOlhar({
    olhar: opcoes.olhar ?? 1,
    desce: opcoes.desce ?? 0,
    reduzido,
    aoOlhar: opcoes.aoOlhar,
    aoMudarOlhar(olhar) {
      for (const c of componentes) c.olhar?.(olhar);
    },
  });
  const motor = await criarMotor(canvas, [Luz(hora), ...componentes], rig, {
    reduzido,
    debug: opcoes.debug,
    arte: opcoes.arte,
    transparente: opcoes.transparente,
    fundo: hora.ceu[hora.ceu.length - 1].cor,
    pausado: opcoes.pausado,
    sinal: opcoes.sinal,
    ancoraTraco: PALCO.carro.posicao,
    aoCreditar: opcoes.aoCreditar,
    aoApontar: opcoes.aoApontar,
    aoAbrir: opcoes.aoAbrir,
  });

  // o `?debug` de antes continua: `__banner` repassa o do motor e soma a câmera do rig
  const janela = window as unknown as JanelaDebug;
  if (opcoes.debug && janela.__motor) janela.__banner = { ...janela.__motor, olhar: rig.debugOlhar };

  return {
    destruir() {
      motor.destruir();
      if (opcoes.debug) delete janela.__banner;
    },
    pausar: motor.pausar,
    olharPara: rig.olharPara,
    creditos: motor.creditos,
    realcar: motor.realcar,
  };
}
