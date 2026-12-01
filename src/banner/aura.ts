/**
 * A aura dos créditos: uma casca do modelo, inflada pela normal e branca fraca nas bordas (fresnel),
 * desenhada depois do filtro de traço e somada à imagem (`CAMADA_SOBRE`, como a fumaça). Nada aqui
 * existe antes de a lista de créditos abrir pela primeira vez.
 */
import {
  AdditiveBlending,
  BackSide,
  InstancedMesh,
  Mesh,
  ShaderMaterial,
  type Material,
  type Object3D,
  type Scene,
} from 'three';
import { CAMADA_SOBRE } from './tipos';

export interface Aura {
  /** só a cópia apontada: uma cópia de uma `InstancedMesh` (com `instancia`) ou um grupo inteiro */
  copia(alvo: Object3D, instancia?: number): void;
  /** todas as cópias de um pacote (a linha da lista apontada) */
  pacote(alvos: readonly Object3D[]): void;
  esconder(): void;
  descartar(): void;
}

/**
 * o quanto a casca infla, por metro de distância à câmera (o halo fica com a mesma espessura na tela,
 * perto ou longe: com um valor fixo a pedra lá no fundo ficava com menos de um pixel), e a força da
 * borda. Fracas de propósito: a regra é mexer para baixo
 */
const INFLA = 0.006;
const FORCA = 0.2;

/** a casca é do corpo do modelo: o facho e os brilhos (transparentes) não ganham aura */
const opaca = (o: Object3D) => (o as Mesh).isMesh && !((o as Mesh).material as Material).transparent;

export function criarAura(cena: Scene): Aura {
  const material = new ShaderMaterial({
    uniforms: { uInfla: { value: INFLA }, uForca: { value: FORCA } },
    vertexShader: /* glsl */ `
      uniform float uInfla;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 p = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        vec4 mundo = modelMatrix * p;
        vN = normalize(mat3(modelMatrix) * n);
        mundo.xyz += vN * uInfla * distance(cameraPosition, mundo.xyz);
        vV = normalize(cameraPosition - mundo.xyz);
        gl_Position = projectionMatrix * viewMatrix * mundo;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uForca;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float borda = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
        gl_FragColor = vec4(vec3(1.0), uForca * borda);
      }`,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: BackSide,
  });

  const cascas: Object3D[] = [];
  const nova = <T extends Object3D>(o: T): T => {
    o.layers.set(CAMADA_SOBRE);
    o.matrixAutoUpdate = false;
    o.frustumCulled = false;
    o.visible = false;
    cena.add(o);
    cascas.push(o);
    return o;
  };

  // a cópia apontada de uma InstancedMesh: uma malha só, reaproveitada
  let unica: Mesh | null = null;
  // um grupo (posto, carro): uma casca por malha, criadas na primeira vez
  const deGrupo = new Map<Object3D, Mesh[]>();
  // o pacote inteiro de uma InstancedMesh: a mesma geometria e as mesmas matrizes
  const dePacote = new Map<InstancedMesh, InstancedMesh>();

  function cascasDoGrupo(alvo: Object3D): Mesh[] {
    let lista = deGrupo.get(alvo);
    if (!lista) {
      lista = [];
      alvo.traverseVisible((o) => {
        if (opaca(o)) lista!.push(nova(new Mesh((o as Mesh).geometry, material)));
      });
      deGrupo.set(alvo, lista);
    }
    // o grupo pode ter andado (o tremor do motor): a matriz é a de agora
    const malhas: Mesh[] = [];
    alvo.traverseVisible((o) => {
      if (opaca(o)) malhas.push(o as Mesh);
    });
    malhas.forEach((m, i) => lista![i]?.matrix.copy(m.matrixWorld));
    return lista;
  }

  function esconder(): void {
    for (const c of cascas) c.visible = false;
  }

  return {
    copia(alvo, instancia) {
      esconder();
      if ((alvo as InstancedMesh).isInstancedMesh && instancia !== undefined) {
        const im = alvo as InstancedMesh;
        if (!unica) unica = nova(new Mesh(im.geometry, material));
        unica.geometry = im.geometry;
        im.getMatrixAt(instancia, unica.matrix);
        unica.matrix.premultiply(im.matrixWorld);
        unica.matrixWorld.copy(unica.matrix);
        unica.visible = true;
        return;
      }
      for (const c of cascasDoGrupo(alvo)) {
        c.matrixWorld.copy(c.matrix);
        c.visible = true;
      }
    },
    pacote(alvos) {
      esconder();
      for (const alvo of alvos) {
        if ((alvo as InstancedMesh).isInstancedMesh) {
          const im = alvo as InstancedMesh;
          let casca = dePacote.get(im);
          if (!casca) {
            casca = nova(new InstancedMesh(im.geometry, material, im.count));
            casca.instanceMatrix = im.instanceMatrix;
            dePacote.set(im, casca);
          }
          casca.matrix.copy(im.matrixWorld);
          casca.matrixWorld.copy(im.matrixWorld);
          casca.visible = true;
        } else {
          for (const c of cascasDoGrupo(alvo)) {
            c.matrixWorld.copy(c.matrix);
            c.visible = true;
          }
        }
      }
    },
    esconder,
    descartar() {
      for (const c of cascas) c.removeFromParent();
      cascas.length = 0;
      material.dispose();
    },
  };
}
