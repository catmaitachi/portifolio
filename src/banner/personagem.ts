/**
 * O personagem: um `.glb` do pipeline com a pose já assada na malha (`assarPose`), então chega
 * parado, sem esqueleto. Os materiais vêm como `textura_<n>`, um por estado visual, e viram
 * materiais que refletem o céu, com o mapa do VRoid.
 *
 * Na mão direita (`ancora_copo`), um copo de café com um vapor muito leve.
 */
import {
  BufferAttribute,
  Color,
  Group,
  LatheGeometry,
  Mesh,
  Vector2,
  Vector3,
  type MeshStandardMaterial,
  type Scene,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { sopro } from './brilho';
import { PALCO } from './camera';
import type { Componente, Contexto } from './tipos';
import { materialAnime } from './toon';

/** o copo, em metros: o corpo afunila para baixo, e a tampa é um pouco mais larga que a boca */
const PERFIL = [
  [0, 0],
  [0.026, 0],
  [0.034, 0.108],
  [0.037, 0.111],
  [0.036, 0.124],
  [0.012, 0.13],
  [0, 0.13],
];
const ALTURA_COPO = 0.13;
/** a luva de papelão, entre essas alturas */
const LUVA: [number, number] = [0.035, 0.085];

/** O copo, numa geometria só: branco, com a luva verde e a tampa um pouco cinza, pela cor do vértice. */
function copo(): LatheGeometry {
  const g = new LatheGeometry(PERFIL.map(([r, y]) => new Vector2(r, y)), 16);
  g.translate(0, -ALTURA_COPO / 2, 0);
  const pos = g.getAttribute('position');
  const cores = new Float32Array(pos.count * 3);
  const [branco, verde, tampa] = ['#f4f1ea', '#1f4a3c', '#dcd8d0'].map((c) => new Color(c));
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) + ALTURA_COPO / 2;
    (y > 0.109 ? tampa : y > LUVA[0] && y < LUVA[1] ? verde : branco).toArray(cores, i * 3);
  }
  g.setAttribute('color', new BufferAttribute(cores, 3));
  return g;
}

export function Personagem(url: string): Componente {
  const grupo = new Group();
  const descartaveis: { dispose(): void }[] = [];
  let reduzido = false;
  // o relógio e a altura da tela em pixels, do vapor
  const tempo = { value: 0 };
  const tela = { value: 900 };
  let renderer: Contexto['renderer'] | null = null;

  return {
    async montar(cena: Scene, ctx: Contexto) {
      reduzido = ctx.reduzido;
      renderer = ctx.renderer;
      const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
      const feitos = new Map<string, MeshStandardMaterial>();
      gltf.scene.traverse((o) => {
        const malha = o as Mesh;
        if (!malha.isMesh) return;
        const origem = malha.material as MeshStandardMaterial;
        let pele = feitos.get(origem.name);
        if (!pele) {
          pele = materialAnime({ mapa: origem.map ?? undefined, rugosidade: 0.75, borda: ctx.hora.clarao.cor });
          // cílios, sobrancelhas e pontas do cabelo são recortes na textura
          pele.alphaTest = origem.alphaTest;
          pele.side = origem.side;
          feitos.set(origem.name, pele);
          descartaveis.push(pele);
          if (origem.map) descartaveis.push(origem.map);
        }
        origem.dispose();
        malha.material = pele;
        descartaveis.push(malha.geometry);
      });
      grupo.add(gltf.scene);

      const mao = gltf.scene.getObjectByName('ancora_copo')?.position;
      if (mao) {
        const corpo = copo();
        const papel = materialAnime({ rugosidade: 0.55, borda: ctx.hora.clarao.cor });
        papel.vertexColors = true;
        const peca = new Mesh(corpo, papel);
        peca.position.copy(mao);
        // o vapor sai da tampa: sobe reto, quase sem se abrir, e some logo
        const vapor = sopro({
          origens: [mao.clone().add(new Vector3(0, ALTURA_COPO / 2 + 0.01, 0))],
          por: 7,
          cor: '#f4efe8',
          rumo: [0.01, 0.22, 0],
          espalha: 0.025,
          tamanho: [0.02, 0.07],
          forca: 0.06,
          tempo,
          tela,
        });
        grupo.add(peca, vapor);
        descartaveis.push(corpo, papel, vapor.geometry, vapor.material);
      }

      grupo.position.set(...PALCO.personagem.posicao);
      grupo.rotation.y = PALCO.personagem.giro;
      cena.add(grupo);
    },

    atualizar(t) {
      if (!reduzido) tempo.value = t;
    },

    redimensionar(_largura, altura) {
      tela.value = altura * (renderer?.getPixelRatio() ?? 1);
    },

    descartar() {
      grupo.removeFromParent();
      for (const d of descartaveis) d.dispose();
    },
  };
}
