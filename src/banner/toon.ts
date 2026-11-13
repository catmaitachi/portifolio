/**
 * O cel shading de todos os componentes: a rampa de 3 tons, o material toon
 * com a borda quente e o contorno por casco invertido.
 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  Mesh,
  MeshToonMaterial,
  NearestFilter,
  RedFormat,
  ShaderMaterial,
  type Texture,
} from 'three';

let rampaUnica: DataTexture | null = null;

/** Os 3 tons (0,45 / 0,75 / 1,0), sem filtro. Uma textura só para a cena toda, que vive enquanto a página viver. */
export function rampa(): DataTexture {
  if (!rampaUnica) {
    rampaUnica = new DataTexture(new Uint8Array([115, 191, 255]), 3, 1, RedFormat);
    rampaUnica.minFilter = rampaUnica.magFilter = NearestFilter;
    rampaUnica.needsUpdate = true;
  }
  return rampaUnica;
}

/**
 * Toon de 3 faixas. `borda` é a cor do clarão: um fresnel que acende a silhueta
 * do lado de onde a luz vem, que é o que faz o modelo pegar a luz do céu.
 */
export function materialToon(o: { cor?: string; mapa?: Texture; emissivo?: Texture; borda: string }): MeshToonMaterial {
  const m = new MeshToonMaterial({ color: o.cor ?? '#ffffff', map: o.mapa ?? null, gradientMap: rampa() });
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
        float bordaToon = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
        #if NUM_DIR_LIGHTS > 0
          bordaToon *= saturate(dot(normal, directionalLights[0].direction) * 0.5 + 0.6);
        #endif
        outgoingLight += uBorda * bordaToon * 0.55;
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'toon-borda';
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
 * Contorno por casco invertido. Devolve o casco; quem chama o pendura no alvo
 * (`alvo.add(casco)`), para ele herdar a transformação.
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
    uniforms: { uCor: { value: new Color(cor) }, uEspessura: { value: 0.0011 } },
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
