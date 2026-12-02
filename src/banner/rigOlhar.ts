/**
 * A câmera do banner: o enquadramento por proporção, o deslocamento de lente em pé, o parallax
 * (só translação) e o olhar que desce do céu ao horizonte. Os números moram em `camera.ts`.
 */
import type { PerspectiveCamera } from 'three';
import type { Rig } from '~/motor3d/tipos';
import { PARALLAX, arfagem, curvaOlhar, enquadrar, fovDoOlhar, posicaoDoOlhar, retrato, subidaDoCeu, type Enquadramento } from './camera';

type Trio = [number, number, number];

export interface OpcoesRigOlhar {
  /** para onde a câmera olha ao nascer: 0 o céu, 1 o enquadramento */
  olhar: number;
  /** em pé, o quanto a imagem desce (fração da altura), pelo deslocamento da lente */
  desce: number;
  reduzido: boolean;
  /** a cada mudança do olhar, quanto o céu de quem está atrás deve subir (`subidaDoCeu`) */
  aoOlhar?(subida: number): void;
  /** a cada mudança do olhar, o olhar já com a curva: para o que se move com ele (as colinas) */
  aoMudarOlhar?(olhar: number): void;
}

export interface RigOlhar extends Rig {
  /** `progresso` de 0 a 1 vem da rolagem; com movimento reduzido, `imediato` ou a cena parada, é seco */
  olharPara(progresso: number, imediato?: boolean): void;
  /** o `?debug`: aproxima a câmera, para acertar uma pose; um resize volta ao enquadramento */
  debugOlhar(posicao: Trio, alvo: Trio, fov?: number): void;
}

/** a inércia do olhar, em segundos: a câmera persegue a rolagem, sem andar colada a ela */
const TAU_OLHAR = 0.3;
/** a suavização do parallax, em segundos */
const TAU = 0.25;

export function RigOlhar(o: OpcoesRigOlhar): RigOlhar {
  let camera: PerspectiveCamera | null = null;
  let motor: { redesenhar(): void; rodando(): boolean } | null = null;

  // a posição do enquadramento, sem o parallax
  let baseX = 0;
  let baseY = 0;
  let baseZ = 0;
  let px = 0;
  let py = 0;
  let alvoPx = 0;
  let alvoPy = 0;
  let quadroBase: Enquadramento = enquadrar(1);
  let olhar = curvaOlhar(o.olhar);
  let olharAlvo = olhar;

  const comParallax = !o.reduzido && matchMedia('(pointer: fine)').matches;
  const aoMover = (e: PointerEvent) => {
    alvoPx = (e.clientX / window.innerWidth) * 2 - 1;
    alvoPy = 1 - (e.clientY / window.innerHeight) * 2;
  };

  function posicionar(): void {
    camera!.position.set(baseX + px * PARALLAX.x, baseY + py * PARALLAX.y, baseZ);
  }

  /** a orientação é a do enquadramento mais a arfagem, e o campo de visão o do zoom; o parallax só translada */
  function orientar(): void {
    const c = camera!;
    // o travelling: no céu a câmera está mais atrás e mais alta (ver `posicaoDoOlhar`)
    [baseX, baseY, baseZ] = posicaoDoOlhar(quadroBase, olhar);
    const alvo = quadroBase.alvo;
    c.fov = fovDoOlhar(quadroBase.fov, olhar);
    c.updateProjectionMatrix();
    c.position.set(baseX, baseY, baseZ);
    c.lookAt(alvo[0], alvo[1], alvo[2]);
    c.rotateX(arfagem(quadroBase.fov, olhar));
    o.aoOlhar?.(subidaDoCeu(quadroBase.fov, olhar));
    o.aoMudarOlhar?.(olhar);
    posicionar();
  }

  return {
    ligar(c, m) {
      camera = c;
      motor = m;
      if (comParallax) window.addEventListener('pointermove', aoMover, { passive: true });
    },

    redimensionar(largura, altura) {
      const c = camera!;
      const q = enquadrar(largura / altura);
      [baseX, baseY, baseZ] = q.posicao;
      c.fov = q.fov;
      c.aspect = largura / altura;
      const desce = o.desce * retrato(largura / altura) * altura;
      if (desce) c.setViewOffset(largura, altura, 0, -desce, largura, altura);
      else c.clearViewOffset();
      c.updateProjectionMatrix();
      // a orientação se decide aqui (e no gesto do olhar): o parallax só translada
      quadroBase = q;
      orientar();
    },

    atualizar(dt) {
      const k = 1 - Math.exp(-dt / TAU);
      px += (alvoPx - px) * k;
      py += (alvoPy - py) * k;
      posicionar();
      if (olhar !== olharAlvo) {
        olhar += (olharAlvo - olhar) * (1 - Math.exp(-dt / TAU_OLHAR));
        if (Math.abs(olharAlvo - olhar) < 1e-4) olhar = olharAlvo;
        orientar();
      }
    },

    parar() {
      // parada, a inércia não anda: quem sai rápido deixaria o céu do site preso na subida do meio do gesto
      if (olhar === olharAlvo) return;
      olhar = olharAlvo;
      orientar();
    },

    olharPara(progresso, imediato = false) {
      olharAlvo = curvaOlhar(progresso);
      if (!(imediato || o.reduzido || !motor?.rodando()) || olhar === olharAlvo) return;
      olhar = olharAlvo;
      orientar();
      // parada (movimento reduzido, pausa), redesenha este quadro
      motor?.redesenhar();
    },

    debugOlhar(posicao, alvo, fov) {
      const c = camera!;
      [baseX, baseY, baseZ] = posicao;
      c.fov = fov ?? c.fov;
      c.updateProjectionMatrix();
      c.position.set(...posicao);
      c.lookAt(...alvo);
      motor?.redesenhar();
    },

    descartar() {
      window.removeEventListener('pointermove', aoMover);
    },
  };
}
