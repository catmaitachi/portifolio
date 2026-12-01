/**
 * O realce dos créditos: o modelo apontado (ou o pacote da linha apontada) é desenhado de novo, só numa
 * máscara (`CAMADA_REALCE`), com a profundidade dele empacotada na cor. O filtro de traço compara essa
 * profundidade com a da cena e, onde as duas batem (o que está de fato à vista), engrossa e clareia as
 * linhas. Nada aqui existe antes de a lista de créditos abrir pela primeira vez.
 */
import { InstancedMesh, Mesh, ShaderMaterial, type Material, type Object3D, type Scene } from 'three';
import { CAMADA_REALCE } from './tipos';

export interface Realce {
  /** só a cópia apontada: uma cópia de uma `InstancedMesh` (com `instancia`) ou um grupo inteiro */
  copia(alvo: Object3D, instancia?: number): void;
  /** todas as cópias de um pacote (a linha da lista apontada) */
  pacote(alvos: readonly Object3D[]): void;
  esconder(): void;
  /** há algo aceso: sem isso o filtro nem desenha a máscara */
  ativo(): boolean;
  descartar(): void;
}

/** só o corpo do modelo: o facho e os brilhos (transparentes) não acendem */
const opaca = (o: Object3D) => (o as Mesh).isMesh && !((o as Mesh).material as Material).transparent;

export function criarRealce(cena: Scene): Realce {
  const material = new ShaderMaterial({
    vertexShader: /* glsl */ `
      void main() {
        vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      #include <packing>
      void main() {
        gl_FragColor = packDepthToRGBA(gl_FragCoord.z);
      }`,
  });

  const copias: Object3D[] = [];
  const nova = <T extends Object3D>(o: T): T => {
    o.layers.set(CAMADA_REALCE);
    o.matrixAutoUpdate = false;
    o.frustumCulled = false;
    o.visible = false;
    cena.add(o);
    copias.push(o);
    return o;
  };

  // a cópia apontada de uma InstancedMesh: uma malha só, reaproveitada
  let unica: Mesh | null = null;
  // um grupo (posto, carro): uma por malha, criadas na primeira vez
  const deGrupo = new Map<Object3D, Mesh[]>();
  // o pacote inteiro de uma InstancedMesh: a mesma geometria e as mesmas matrizes
  const dePacote = new Map<InstancedMesh, InstancedMesh>();

  function doGrupo(alvo: Object3D): Mesh[] {
    const malhas: Mesh[] = [];
    alvo.traverseVisible((o) => {
      if (opaca(o)) malhas.push(o as Mesh);
    });
    let lista = deGrupo.get(alvo);
    if (!lista) {
      lista = malhas.map((m) => nova(new Mesh(m.geometry, material)));
      deGrupo.set(alvo, lista);
    }
    // o grupo pode ter andado (o tremor do motor): a matriz é a de agora
    malhas.forEach((m, i) => {
      lista![i]?.matrix.copy(m.matrixWorld);
      lista![i]?.matrixWorld.copy(m.matrixWorld);
    });
    return lista;
  }

  function esconder(): void {
    for (const c of copias) c.visible = false;
  }

  return {
    copia(alvo, instancia) {
      esconder();
      if ((alvo as InstancedMesh).isInstancedMesh && instancia !== undefined) {
        const im = alvo as InstancedMesh;
        unica ??= nova(new Mesh(im.geometry, material));
        unica.geometry = im.geometry;
        im.getMatrixAt(instancia, unica.matrix);
        unica.matrix.premultiply(im.matrixWorld);
        unica.matrixWorld.copy(unica.matrix);
        unica.visible = true;
        return;
      }
      for (const c of doGrupo(alvo)) c.visible = true;
    },
    pacote(alvos) {
      esconder();
      for (const alvo of alvos) {
        if (!(alvo as InstancedMesh).isInstancedMesh) {
          for (const c of doGrupo(alvo)) c.visible = true;
          continue;
        }
        const im = alvo as InstancedMesh;
        let todas = dePacote.get(im);
        if (!todas) {
          todas = nova(new InstancedMesh(im.geometry, material, im.count));
          todas.instanceMatrix = im.instanceMatrix;
          dePacote.set(im, todas);
        }
        todas.matrix.copy(im.matrixWorld);
        todas.matrixWorld.copy(im.matrixWorld);
        todas.visible = true;
      }
    },
    esconder,
    ativo: () => copias.some((c) => c.visible),
    descartar() {
      for (const c of copias) c.removeFromParent();
      copias.length = 0;
      material.dispose();
    },
  };
}
