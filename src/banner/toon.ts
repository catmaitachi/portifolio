/**
 * Os materiais dos modelos. A direção é a de Your Name: a luz é realista (o
 * material reflete o céu da cena, pelo mapa de ambiente que o motor gera da
 * `Hora`), e o que fica de anime é a borda quente do contraluz e um contorno fino.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  type Texture,
} from 'three';

/**
 * Um material que pega a luz do céu. `rugosidade` e `metal` dizem como: a pintura
 * é lisa, o pneu é fosco, o vidro é quase um espelho. `borda` é a cor do clarão, e
 * acende a silhueta do lado de onde a luz vem.
 */
export function materialAnime(o: {
  cor?: string;
  mapa?: Texture;
  emissivo?: Texture;
  rugosidade?: number;
  metal?: number;
  borda: string;
}): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    color: o.cor ?? '#ffffff',
    map: o.mapa ?? null,
    roughness: o.rugosidade ?? 0.6,
    metalness: o.metal ?? 0,
  });
  if (o.emissivo) {
    m.emissive.set('#ffffff');
    m.emissiveMap = o.emissivo;
  }
  const borda = new Color(o.borda);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uBorda = { value: borda };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uBorda;')
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        float bordaLuz = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 4.0);
        #if NUM_DIR_LIGHTS > 0
          bordaLuz *= saturate(dot(normal, directionalLights[0].direction) * 0.6 + 0.5);
        #endif
        outgoingLight += uBorda * bordaLuz * 0.5;
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'anime-borda';
  return m;
}

/**
 * Normais suavizadas: a média das normais de todos os vértices que dividem a mesma
 * posição. Num modelo de arestas vivas as normais são partidas, e o casco abriria
 * em cada quina.
 */
function normaisSuaves(alvo: Mesh): BufferAttribute {
  const pos = alvo.geometry.getAttribute('position');
  const nor = alvo.geometry.getAttribute('normal');
  const soma = new Map<string, [number, number, number]>();
  const chaves: string[] = [];
  for (let i = 0; i < pos.count; i++) {
    const chave = `${pos.getX(i)},${pos.getY(i)},${pos.getZ(i)}`;
    chaves.push(chave);
    const s = soma.get(chave);
    if (s) {
      s[0] += nor.getX(i);
      s[1] += nor.getY(i);
      s[2] += nor.getZ(i);
    } else soma.set(chave, [nor.getX(i), nor.getY(i), nor.getZ(i)]);
  }
  const dados = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = soma.get(chaves[i])!;
    const n = Math.hypot(x, y, z) || 1;
    dados.set([x / n, y / n, z / n], i * 3);
  }
  return new BufferAttribute(dados, 3);
}

/**
 * Contorno por casco invertido, fino: é o traço do anime, e não a linha grossa do
 * cartoon. Devolve o casco; quem chama o pendura no alvo (`alvo.add(casco)`), para
 * ele herdar a transformação.
 *
 * A espessura é no espaço de vista e cresce com a distância, então dá a mesma
 * linha na tela de perto e de longe, e não escala com a quantização do meshopt
 * (que põe uma escala na matriz do nó).
 */
export function contorno(alvo: Mesh, cor: string): Mesh {
  // divide a posição e os índices com o alvo: o casco só acrescenta as normais suaves
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', alvo.geometry.getAttribute('position'));
  geometria.setIndex(alvo.geometry.getIndex());
  geometria.setAttribute('normalSuave', normaisSuaves(alvo));
  const material = new ShaderMaterial({
    side: BackSide,
    uniforms: { uCor: { value: new Color(cor) }, uEspessura: { value: 0.00055 } },
    vertexShader: /* glsl */ `
      attribute vec3 normalSuave;
      uniform float uEspessura;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        p.xyz += normalize(normalMatrix * normalSuave) * uEspessura * -p.z;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor;
      void main() {
        gl_FragColor = vec4(uCor, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return new Mesh(geometria, material);
}
