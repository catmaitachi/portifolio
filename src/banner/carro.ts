/**
 * O carro: um `.glb` do pipeline, lido pelo contrato dele. O componente não sabe
 * que carro é: os materiais vêm com o nome da fatia (e viram materiais que refletem o céu), as luzes saem das âncoras
 * `ancora_*`, e a cor da pintura e o crédito vêm em `asset.extras`.
 *
 * Está parado no acostamento, ligado: faróis e lanternas acesos e o tremor do motor.
 */
import {
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  type Material,
  type MeshStandardMaterial,
  type Object3D,
  type Scene,
  type ShaderMaterial,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { brilho, facho, mancha } from './brilho';
import { PALCO } from './camera';
import type { Ajustes } from './regua';
import type { Componente, Contexto } from './tipos';
import { contorno, materialAnime } from './toon';

/** como cada fatia de carro pega a luz: a cor, e o quanto é lisa e metálica. A cor da pintura vem do contrato. */
const FATIAS: Record<string, { cor: string; rugosidade: number; metal: number }> = {
  pintura: { cor: '#dddddd', rugosidade: 0.3, metal: 0.05 },
  // quase um espelho azulado: é o céu que se vê no vidro
  vidro: { cor: '#566684', rugosidade: 0.07, metal: 0.9 },
  pneu: { cor: '#141418', rugosidade: 0.95, metal: 0 },
  roda: { cor: '#9aa0ad', rugosidade: 0.35, metal: 0.8 },
  cromo: { cor: '#d6dae0', rugosidade: 0.15, metal: 1 },
  escuro: { cor: '#17181e', rugosidade: 0.55, metal: 0.1 },
  farol: { cor: '#fff1cf', rugosidade: 0.2, metal: 0 },
  lanterna: { cor: '#c8242a', rugosidade: 0.25, metal: 0 },
};
/** as fatias que ganham contorno: as que fazem a silhueta (cada casco redesenha a malha inteira) */
const COM_CONTORNO = new Set(['pintura', 'vidro']);

const FAROL = '#ffe9c2';
const LANTERNA = '#ff3b2e';
/** o tremor do motor em marcha lenta: nunca mais que 2 mm */
const TREMOR = 0.0015;
const TREMOR_HZ = 13;

export function Carro(url: string): Componente {
  const grupo = new Group();
  const cascos: Mesh[] = [];
  const descartaveis: { dispose(): void }[] = [];
  let baseY = 0;
  let reduzido = false;

  return {
    async montar(cena: Scene, ctx: Contexto) {
      const { hora } = ctx;
      reduzido = ctx.reduzido;
      const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
      const extras = (gltf.asset as { extras?: { pintura?: string } }).extras;
      ctx.creditar(extras);

      const borda = hora.clarao.cor;
      const feitos = new Map<string, MeshStandardMaterial>();
      const malhas: Mesh[] = [];
      gltf.scene.traverse((o) => {
        if ((o as Mesh).isMesh) malhas.push(o as Mesh);
      });
      for (const malha of malhas) {
        const origem = malha.material as MeshStandardMaterial;
        const fatia = origem.name;
        let toon = feitos.get(fatia);
        if (!toon) {
          if (fatia.startsWith('neon_')) {
            // o atlas das luzes: aceso pelo próprio mapa, e escuro por baixo para não estourar
            toon = materialAnime({ cor: '#3a3a40', mapa: origem.map ?? undefined, emissivo: origem.emissiveMap ?? undefined, rugosidade: 0.2, borda });
            toon.emissiveIntensity = hora.farois * 0.9;
          } else if (fatia.startsWith('textura_')) {
            toon = materialAnime({ mapa: origem.map ?? undefined, rugosidade: 0.5, metal: 0.25, borda });
          } else {
            const f = FATIAS[fatia] ?? FATIAS.escuro;
            const cor = fatia === 'pintura' ? (extras?.pintura ?? f.cor) : f.cor;
            toon = materialAnime({ cor, rugosidade: f.rugosidade, metal: f.metal, borda });
            if (fatia === 'farol' || fatia === 'lanterna') {
              toon.emissive.set(cor);
              toon.emissiveIntensity = hora.farois * 0.8;
            }
          }
          toon.name = fatia;
          feitos.set(fatia, toon);
          descartaveis.push(toon);
          if (origem.map) descartaveis.push(origem.map);
          if (origem.emissiveMap && origem.emissiveMap !== origem.map) descartaveis.push(origem.emissiveMap);
        }
        origem.dispose();
        malha.material = toon;
        descartaveis.push(malha.geometry);

        if (COM_CONTORNO.has(fatia)) {
          const casco = contorno(malha, hora.contorno);
          casco.visible = ctx.ajustes.contorno;
          malha.add(casco);
          cascos.push(casco);
          descartaveis.push(casco.geometry, casco.material as Material);
        }
      }
      grupo.add(gltf.scene);

      // ── as sombras: a de contato, debaixo do carro, e a longa do sol baixo, que cai para trás ──
      // sem elas o carro parece colado na cena; são manchas, e não shadow map
      const sombra = mancha({ cor: '#0b0912', raio: 1, forca: 0.85, aditiva: false });
      sombra.scale.set(1.25, 2.7, 1);
      sombra.position.y = 0.025;
      const longa = mancha({ cor: '#120e1c', raio: 1, forca: 0.5, aditiva: false });
      longa.scale.set(1.6, 4.6, 1);
      longa.position.set(-0.55, 0.02, -3.1);
      grupo.add(sombra, longa);

      // ── as luzes, nas âncoras do contrato ──
      const ancora = (nome: string): Object3D | undefined => gltf.scene.getObjectByName(`ancora_${nome}`);
      const aceso: Object3D[] = [sombra, longa];
      for (const lado of ['e', 'd']) {
        const farol = ancora(`farol_${lado}`);
        if (farol) {
          const luz = brilho({ cor: FAROL, tamanho: 0.8, forca: hora.farois * 0.75 });
          const feixe = facho({ cor: FAROL, comprimento: 12, abertura: 0.34 });
          (feixe.material as ShaderMaterial).uniforms.uForca.value = hora.farois * 0.09;
          // um pouco para baixo: o facho morre no chão, e não no horizonte
          feixe.rotation.x = 0.045;
          farol.add(luz, feixe);
          aceso.push(luz, feixe);
        }
        const lanterna = ancora(`lanterna_${lado}`);
        if (lanterna) {
          const luz = brilho({ cor: LANTERNA, tamanho: 0.85, forca: hora.farois * 0.8 });
          lanterna.add(luz);
          aceso.push(luz);
        }
      }
      // a luz dos faróis no chão, à frente do carro, e a das lanternas atrás
      const clarao = mancha({ cor: FAROL, raio: 1, forca: hora.farois * 0.2, aditiva: true });
      clarao.scale.set(2.8, 5.5, 1);
      clarao.position.set(0, 0.03, 7.4);
      const rubro = mancha({ cor: LANTERNA, raio: 1, forca: hora.farois * 0.22, aditiva: true });
      rubro.scale.set(2.4, 1.8, 1);
      rubro.position.set(0, 0.03, -3.4);
      grupo.add(clarao, rubro);
      aceso.push(clarao, rubro);
      for (const o of aceso) {
        const m = o as Mesh;
        // a geometria de um Sprite é uma só para todos os sprites do three: não é nossa para descartar
        if (m.isMesh) descartaveis.push(m.geometry);
        descartaveis.push(m.material as Material);
      }

      if (ctx.debug) {
        // um marcador em cada âncora, para conferir as coordenadas do contrato
        const bola = new SphereGeometry(0.045, 8, 6);
        const tinta = new MeshBasicMaterial({ color: '#ff00ff', depthTest: false });
        descartaveis.push(bola, tinta);
        gltf.scene.traverse((o) => {
          if (!o.name.startsWith('ancora_')) return;
          const marca = new Mesh(bola, tinta);
          marca.renderOrder = 2000;
          o.add(marca);
        });
      }

      grupo.position.set(...PALCO.carro.posicao);
      grupo.rotation.y = PALCO.carro.giro;
      baseY = grupo.position.y;
      cena.add(grupo);
    },

    atualizar(t) {
      if (reduzido) return;
      grupo.position.y = baseY + Math.sin(t * TREMOR_HZ * Math.PI * 2) * TREMOR;
    },

    aplicarNivel(a: Ajustes) {
      for (const casco of cascos) casco.visible = a.contorno;
    },

    descartar() {
      grupo.removeFromParent();
      for (const d of descartaveis) d.dispose();
    },
  };
}
