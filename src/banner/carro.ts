/**
 * O carro: um `.glb` do pipeline, lido pelo contrato dele. O componente não sabe
 * que carro é: os materiais vêm com o nome da fatia (e viram materiais que refletem o céu), as luzes saem das âncoras
 * `ancora_*`, e a cor da pintura e o crédito vêm em `asset.extras`.
 *
 * Está parado no acostamento, ligado: faróis e lanternas acesos e o tremor do motor.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Material,
  type MeshStandardMaterial,
  type Object3D,
  type Scene,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { brilho, facho, mancha, sopro } from './brilho';
import { PALCO } from './camera';
import type { Ajustes } from './regua';
import { CAMADA_SOBRE, type Componente, type Contexto } from './tipos';
import { INVERTIDO, contorno, excecao, materialAnime, preservaAlfa } from './toon';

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
  // os frisos (saia, difusor): a cor vem do contrato
  detalhe: { cor: '#c8242a', rugosidade: 0.35, metal: 0.1 },
};
/** as fatias que ganham contorno: as que fazem a silhueta (cada casco redesenha a malha inteira) */
const COM_CONTORNO = new Set(['pintura', 'vidro']);
/** no filtro de traço, as fatias que passam em cor (o resto vira o cinza da luz pura) */
const EM_COR = new Set(['farol']);
/** no traço o carro é branco com linha preta; pneu, chassi e a luz de freio continuam pretos */
const NO_ESCURO = new Set(['pneu', 'escuro', 'lanterna']);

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
  let fumaca: Points<BufferGeometry, ShaderMaterial> | null = null;
  let poeira: Points<BufferGeometry, ShaderMaterial> | null = null;
  // o relógio e a altura da tela em pixels, divididos pela fumaça e pela poeira
  const tempo = { value: 0 };
  const tela = { value: 900 };
  let renderer: Contexto['renderer'] | null = null;
  let arte = false;

  return {
    async montar(cena: Scene, ctx: Contexto) {
      const { hora } = ctx;
      reduzido = ctx.reduzido;
      renderer = ctx.renderer;
      arte = ctx.arte !== 'nenhum';
      const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
      const extras = (gltf.asset as { extras?: { pintura?: string; detalhe?: string } }).extras;
      ctx.creditar(extras);

      const borda = hora.clarao.cor;
      const feitos = new Map<string, Material>();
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
            const t = materialAnime({ cor: '#3a3a40', mapa: origem.map ?? undefined, emissivo: origem.emissiveMap ?? undefined, rugosidade: 0.2, borda });
            t.emissiveIntensity = hora.farois * 0.9;
            if (arte) {
              // o atlas guarda os LEDs da frente e de trás numa textura só. No traço só a frente acende e
              // passa em cor (exceção); a metade de trás fica apagada e em preto e branco, como a luz de
              // freio. A frente do carro é +Z do modelo, girada pelo palco
              const g = PALCO.carro.giro;
              const frente = `vec3(${Math.sin(g).toFixed(4)}, 0.0, ${Math.cos(g).toFixed(4)})`;
              const meio = (Math.sin(g) * PALCO.carro.posicao[0] + Math.cos(g) * PALCO.carro.posicao[2]).toFixed(4);
              const atras = `(dot(vMundoLuz, ${frente}) < ${meio})`;
              const antes = t.onBeforeCompile.bind(t);
              t.onBeforeCompile = (shader, r) => {
                antes(shader, r);
                shader.vertexShader = shader.vertexShader
                  .replace('#include <common>', '#include <common>\nvarying vec3 vMundoLuz;')
                  .replace('#include <project_vertex>', '#include <project_vertex>\nvMundoLuz = (modelMatrix * vec4(transformed, 1.0)).xyz;');
                shader.fragmentShader = shader.fragmentShader
                  .replace('#include <common>', '#include <common>\nvarying vec3 vMundoLuz;')
                  .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nif ${atras} totalEmissiveRadiance = vec3(0.0);`)
                  .replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.a = ${atras} ? 1.0 : 0.0;`);
              };
              t.customProgramCacheKey = () => 'anime-luzes-traco';
            }
            toon = t;
          } else if (fatia.startsWith('textura_')) {
            toon = materialAnime({ mapa: origem.map ?? undefined, rugosidade: 0.5, metal: 0.25, borda, arte });
            if (arte) excecao(toon, INVERTIDO);
          } else {
            const f = FATIAS[fatia] ?? FATIAS.escuro;
            const cor = (fatia === 'pintura' ? extras?.pintura : fatia === 'detalhe' ? extras?.detalhe : undefined) ?? f.cor;
            const emCor = arte && EM_COR.has(fatia);
            const t = materialAnime({ cor, rugosidade: f.rugosidade, metal: f.metal, borda, arte: arte && !emCor });
            if (emCor) excecao(t);
            else if (arte && !NO_ESCURO.has(fatia)) excecao(t, INVERTIDO);
            // no traço a luz de freio é preta: sem o emissivo, que a acenderia em hachura
            if (fatia === 'farol' || (fatia === 'lanterna' && !arte)) {
              t.emissive.set(cor);
              t.emissiveIntensity = hora.farois * 0.8;
            }
            toon = t;
          }
          toon.name = fatia;
          toon.side = origem.side;
          feitos.set(fatia, toon);
          descartaveis.push(toon);
          if (origem.map) descartaveis.push(origem.map);
          if (origem.emissiveMap && origem.emissiveMap !== origem.map) descartaveis.push(origem.emissiveMap);
        }
        origem.dispose();
        malha.material = toon;
        // no traço o vidro deixa ver o que está atrás (o LED do farol, sob a lente): desenhado primeiro e
        // sem gravar profundidade, ele é coberto pelo que fica por trás dele
        if (arte && fatia === 'vidro') {
          toon.depthWrite = false;
          malha.renderOrder = -1;
        }
        descartaveis.push(malha.geometry);

        if (COM_CONTORNO.has(fatia)) {
          const casco = contorno(malha, hora.contorno);
          // no filtro de traço quem desenha a silhueta é o passe de tela: o casco só custaria calls
          casco.visible = ctx.ajustes.contorno && !arte;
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
          const feixe = facho({ cor: FAROL, comprimento: 12, abertura: 0.34 });
          (feixe.material as ShaderMaterial).uniforms.uForca.value = hora.farois * 0.05;
          // um pouco para baixo: o facho morre no chão, e não no horizonte
          feixe.rotation.x = 0.045;
          farol.add(feixe);
          aceso.push(feixe);
          // o clarão (sprite) só no realista: no traço ele lia como uma bola de luz solta
          if (!arte) {
            const luz = brilho({ cor: FAROL, tamanho: 0.5, forca: hora.farois * 0.45 });
            farol.add(luz);
            aceso.push(luz);
          }
        }
      }
      // a luz dos faróis no chão, à frente do carro, e a das lanternas atrás
      const clarao = mancha({ cor: FAROL, raio: 1, forca: hora.farois * 0.1, aditiva: true });
      clarao.scale.set(2.8, 5.5, 1);
      clarao.position.set(0, 0.03, 7.4);
      const rubro = mancha({ cor: LANTERNA, raio: 1, forca: hora.farois * 0.06, aditiva: true });
      // colada no para-choque: mais longe, lia como uma bola de luz solta atrás do carro
      rubro.scale.set(1.7, 0.9, 1);
      rubro.position.set(0, 0.03, -2.75);
      grupo.add(clarao);
      aceso.push(clarao);
      // a luz vermelha atrás só no realista: no traço a fumaça (exceção) a deixava à mostra, laranja
      if (!arte) {
        grupo.add(rubro);
        aceso.push(rubro);
      } else rubro.geometry.dispose(), (rubro.material as Material).dispose();
      if (arte) {
        // as luzes que não são exceção somam a cor sem apagar a máscara do que está atrás (o facho sobre o farol)
        for (const o of aceso) preservaAlfa((o as Mesh).material as Material);
      }
      for (const o of aceso) {
        const m = o as Mesh;
        // a geometria de um Sprite é uma só para todos os sprites do three: não é nossa para descartar
        if (m.isMesh) descartaveis.push(m.geometry);
        descartaveis.push(m.material as Material);
      }

      // ── a fumaça do escapamento e a poeira no facho: pontos animados só no shader ──
      const escapes = ['e', 'd'].map((l) => ancora(`escape_${l}`)?.position).filter((v) => v !== undefined);
      if (escapes.length) {
        // o mínimo: sobe, vai para trás e se abre, e some antes de virar nuvem
        fumaca = sopro({ origens: escapes, por: 9, cor: '#cdc4c8', rumo: [0, 0.42, -0.95], espalha: 0.08, tamanho: [0.1, 0.5], forca: 0.085, tempo, tela });
        grupo.add(fumaca);
        if (arte) {
          // no traço a fumaça vai na camada por cima do filtro (CAMADA_SOBRE): linhas brancas somadas à
          // imagem final. Como exceção ela deixava à mostra o chão laranja por baixo, ou apagava as linhas atrás
          fumaca.material.uniforms.uCor.value.set('#ffffff');
          fumaca.material.uniforms.uForca.value = 0.7;
          fumaca.material.uniforms.uLinhas.value = 4;
          fumaca.material.blending = AdditiveBlending;
          fumaca.material.depthTest = false;
          fumaca.layers.set(CAMADA_SOBRE);
        }
        descartaveis.push(fumaca.geometry, fumaca.material);
      }
      const farolE = ancora('farol_e')?.position;
      if (farolE) {
        const N = 110;
        const base = new Float32Array(N * 3);
        const semente = new Float32Array(N);
        for (let i = 0; i < N; i++) {
          base.set([(Math.random() * 2 - 1) * 2.2, 0.15 + Math.random() * 1.3, farolE.z + 0.4 + Math.random() * 8.5], i * 3);
          semente[i] = Math.random();
        }
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(base, 3));
        g.setAttribute('semente', new BufferAttribute(semente, 1));
        poeira = new Points(
          g,
          new ShaderMaterial({
            transparent: true,
            blending: AdditiveBlending,
            depthWrite: false,
            uniforms: {
              uTempo: tempo,
              uTela: tela,
              uCor: { value: new Color(FAROL) },
              uForca: { value: hora.farois },
              // de onde sai cada facho, e a tangente da meia abertura dele
              uFarol: { value: new Vector3(Math.abs(farolE.x), farolE.y, farolE.z) },
            },
            vertexShader: /* glsl */ `
              attribute float semente;
              uniform float uTempo;
              uniform float uTela;
              uniform vec3 uFarol;
              varying float vLuz;
              void main() {
                // o vento leva a poeira de lado, devagar, e ela dá a volta na caixa
                vec3 p = position;
                p.x = mod(p.x + 2.2 + uTempo * (0.1 + semente * 0.16), 4.4) - 2.2;
                p.y += sin(uTempo * (0.3 + semente) + semente * 30.0) * 0.06;
                // só brilha o grão que está dentro de um dos dois fachos
                float aoLongo = p.z - uFarol.z;
                float raio = aoLongo * 0.17 + 0.08;
                float fora = min(length(p.xy - vec2(uFarol.x, uFarol.y)), length(p.xy - vec2(-uFarol.x, uFarol.y)));
                vLuz = (1.0 - smoothstep(raio * 0.4, raio, fora)) * (1.0 - aoLongo / 9.5);
                vLuz *= 0.55 + 0.45 * sin(uTempo * (1.5 + semente * 3.0) + semente * 60.0);
                vec4 mv = modelViewMatrix * vec4(p, 1.0);
                gl_Position = projectionMatrix * mv;
                gl_PointSize = max((0.012 + semente * 0.02) * projectionMatrix[1][1] * uTela * 0.5 / -mv.z, 1.0);
              }`,
            fragmentShader: /* glsl */ `
              uniform vec3 uCor;
              uniform float uForca;
              varying float vLuz;
              void main() {
                float disco = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
                gl_FragColor = vec4(uCor * disco * max(vLuz, 0.0) * uForca * 0.5, 1.0);
                #include <colorspace_fragment>
              }`,
          }),
        );
        poeira.frustumCulled = false;
        if (arte) preservaAlfa(poeira.material);
        grupo.add(poeira);
        descartaveis.push(g, poeira.material);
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
      tempo.value = t;
      // no traço o carro fica parado: 2 mm de tremor fazem as linhas finas da lataria vibrarem
      if (!arte) grupo.position.y = baseY + Math.sin(t * TREMOR_HZ * Math.PI * 2) * TREMOR;
    },

    redimensionar(_largura, altura) {
      tela.value = altura * (renderer?.getPixelRatio() ?? 1);
    },

    aplicarNivel(a: Ajustes) {
      for (const casco of cascos) casco.visible = a.contorno && !arte;
    },

    descartar() {
      grupo.removeFromParent();
      for (const d of descartaveis) d.dispose();
    },
  };
}
