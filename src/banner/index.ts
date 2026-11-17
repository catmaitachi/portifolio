/**
 * O motor do banner: monta os componentes numa cena three e cuida do que é
 * de todos (o laço, a régua, a pausa, a câmera e a entrada). Não conhece React:
 * recebe um canvas e devolve `destruir`.
 */
import {
  AmbientLight,
  BackSide,
  Color,
  DirectionalLight,
  Mesh,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import type { Arte } from './arte';
import { enquadrar } from './camera';
import { CREPUSCULO, type Hora } from './hora';
import { criarTraco } from './traco';
import { NIVEIS, iniciarRegua, julgarJanela, type Nivel } from './regua';
import type { Componente, Contexto, Credito } from './tipos';

export interface OpcoesBanner {
  reduzido?: boolean;
  debug?: boolean;
  /** a hora da cena; sem ela, o crepúsculo */
  hora?: Hora;
  /** a variante do filtro de traço; sem ela, a cena realista (`nenhum`) */
  arte?: Arte;
  /** chamado uma vez por modelo carregado, com o crédito dele */
  aoCreditar?(credito: Credito): void;
}

export interface Banner {
  destruir(): void;
}

interface Info {
  calls: number;
  triangulos: number;
  nivel: Nivel;
  fps: number;
  /** quadros desenhados desde o início: parado, não anda */
  quadros: number;
}

const CHAVE = 'banner.qualidade';
/** parallax: só translação, em metros, e o tempo da suavização exponencial */
const PARALLAX_X = 0.12;
const PARALLAX_Y = 0.06;
const TAU = 0.25;
/** um `dt` maior que isto é um engasgo ou uma volta: a animação não dá o salto */
const DT_MAX = 0.1;

function lerNivel(): Nivel | null {
  try {
    const v = localStorage.getItem(CHAVE);
    return v === 'alto' || v === 'medio' || v === 'baixo' ? v : null;
  } catch {
    return null;
  }
}

function salvarNivel(n: Nivel): void {
  try {
    localStorage.setItem(CHAVE, n);
  } catch {
    // navegação privada ou armazenamento cheio: a régua recomeça do meio na próxima visita
  }
}

/**
 * O navegador está preso a 30 quadros (iPhone em economia)? Conta 24 `rAF` sem
 * desenhar nada. Tem que ser aqui, e não na régua: 33 ms regulares no meio da cena
 * também é o que uma cena pesada faz ao perder um vsync, e essa precisa descer.
 */
function sondarPreso30(): Promise<boolean> {
  return new Promise((resolver) => {
    const intervalos: number[] = [];
    let antes = 0;
    const passo = (agora: number) => {
      if (antes) intervalos.push(agora - antes);
      antes = agora;
      if (intervalos.length < 24) return void requestAnimationFrame(passo);
      intervalos.sort((a, b) => a - b);
      const mediana = intervalos[12];
      resolver(mediana >= 31 && mediana <= 36);
    };
    requestAnimationFrame(passo);
  });
}

/**
 * O mapa de ambiente: o céu da `Hora` (o gradiente, o clarão e o chão por baixo),
 * filtrado uma vez. É o que os materiais refletem, e é por ele que um modelo pega
 * a luz da cena em vez de parecer colado nela. Custa um render na subida, e nada
 * por quadro além da amostragem.
 */
function ambienteDaHora(renderer: WebGLRenderer, hora: Hora): WebGLRenderTarget {
  const az = hora.clarao.azimute;
  const domo = new Mesh(
    new SphereGeometry(10, 32, 16),
    new ShaderMaterial({
      side: BackSide,
      uniforms: {
        uCor: { value: hora.ceu.map((p) => new Color(p.cor)) },
        uAltura: { value: hora.ceu.map((p) => p.altura) },
        uClarao: { value: new Color(hora.clarao.cor).multiplyScalar(hora.clarao.forca) },
        uClaraoDir: { value: new Vector3(-Math.sin(az), 0, -Math.cos(az)) },
        uChao: { value: new Color(hora.asfalto).lerp(new Color(hora.ceu[0].cor), 0.25) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCor[4];
        uniform float uAltura[4];
        uniform vec3 uClarao;
        uniform vec3 uClaraoDir;
        uniform vec3 uChao;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          // o gradiente inteiro em 50° de elevação: é o trecho de céu que a cena mostra
          float h = clamp(asin(d.y) / 0.87, 0.0, 1.0);
          vec3 cor = uCor[0];
          for (int i = 0; i < 3; i++) {
            cor = mix(cor, uCor[i + 1], clamp((h - uAltura[i]) / (uAltura[i + 1] - uAltura[i]), 0.0, 1.0));
          }
          float lado = max(dot(normalize(d.xz + 1e-5), uClaraoDir.xz), 0.0);
          cor += uClarao * pow(lado, 3.0) * exp(-h * 4.0) * 1.6;
          gl_FragColor = vec4(mix(uChao, cor, smoothstep(-0.03, 0.03, d.y)), 1.0);
        }`,
    }),
  );
  const cena = new Scene().add(domo);
  const gerador = new PMREMGenerator(renderer);
  const alvo = gerador.fromScene(cena, 0.02);
  gerador.dispose();
  domo.geometry.dispose();
  domo.material.dispose();
  return alvo;
}

export async function criarBanner(
  canvas: HTMLCanvasElement,
  componentes: Componente[],
  opcoes: OpcoesBanner = {},
): Promise<Banner> {
  const reduzido = opcoes.reduzido ?? false;
  const debug = opcoes.debug ?? false;
  const hora = opcoes.hora ?? CREPUSCULO;
  const salvo = lerNivel();

  // sem WebGL isto lança, e a promessa rejeita: fica o gradiente da página
  const renderer = new WebGLRenderer({ canvas, antialias: (salvo ?? 'medio') !== 'baixo', alpha: false });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(hora.ceu[hora.ceu.length - 1].cor);
  // os passes do traço são desenhos à parte: a conta de draw calls é zerada por quadro, e não por desenho
  renderer.info.autoReset = false;
  const traco = criarTraco(renderer, opcoes.arte ?? 'nenhum', NIVEIS[salvo ?? 'medio']);

  const cena = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.5, 1400);
  const luz = new DirectionalLight(hora.luz.cor, hora.luz.forca);
  luz.position.set(...hora.luz.direcao);
  cena.add(luz, new AmbientLight(hora.ambiente.cor, hora.ambiente.forca));
  const ambiente = ambienteDaHora(renderer, hora);
  cena.environment = ambiente.texture;

  const ctx: Contexto = {
    renderer,
    hora,
    arte: opcoes.arte ?? 'nenhum',
    ajustes: NIVEIS[salvo ?? 'medio'],
    reduzido,
    debug,
    creditar(extras) {
      const c = (extras as { credito?: Partial<Credito> } | undefined)?.credito;
      if (c?.titulo && c.autor && c.url && c.licenca) opcoes.aoCreditar?.(c as Credito);
      else console.warn('banner: modelo sem crédito em asset.extras');
    },
  };

  let vivo = true;
  let perdido = false;
  let rodando = false;
  let regua = iniciarRegua(salvo, 0, false);

  // a posição do enquadramento, sem o parallax
  let baseX = 0;
  let baseY = 0;
  let baseZ = 0;
  let px = 0;
  let py = 0;
  let alvoPx = 0;
  let alvoPy = 0;

  const info: Info = { calls: 0, triangulos: 0, nivel: regua.nivel, fps: 0, quadros: 0 };

  function redimensionar(): void {
    const largura = canvas.clientWidth;
    const altura = canvas.clientHeight;
    if (!largura || !altura) return;
    const a = NIVEIS[regua.nivel];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, a.dprMax) * a.escala);
    renderer.setSize(largura, altura, false);
    // o nível entra aqui também: a régua recomeça depois de os componentes montarem
    traco.aplicarNivel(a);
    traco.redimensionar();
    const q = enquadrar(largura / altura);
    [baseX, baseY, baseZ] = q.posicao;
    camera.fov = q.fov;
    camera.aspect = largura / altura;
    camera.updateProjectionMatrix();
    // a orientação se decide aqui e não muda mais: o parallax só translada
    camera.position.set(baseX, baseY, baseZ);
    camera.lookAt(q.alvo[0], q.alvo[1], q.alvo[2]);
    camera.position.set(baseX + px * PARALLAX_X, baseY + py * PARALLAX_Y, baseZ);
    for (const c of componentes) c.redimensionar?.(largura, altura);
  }

  function desenhar(): void {
    renderer.info.reset();
    traco.desenhar(cena, camera);
    info.calls = renderer.info.render.calls;
    info.triangulos = renderer.info.render.triangles;
    info.quadros++;
  }

  function aplicarNivel(): void {
    const a = NIVEIS[regua.nivel];
    ctx.ajustes = a;
    info.nivel = regua.nivel;
    for (const c of componentes) c.aplicarNivel?.(a);
    redimensionar();
    salvarNivel(regua.nivel);
  }

  // ── o laço ──
  let ultimo = 0;
  let t = 0;
  let inicioJanela = 0;
  const intervalos: number[] = [];
  const janela = { t: 0, intervalos };

  function quadro(agora: number): void {
    if (!ultimo) {
      // primeiro quadro, ou a volta de uma pausa: sem `dt` e sem intervalo para a régua
      ultimo = inicioJanela = agora;
      intervalos.length = 0;
      desenhar();
      return;
    }
    const passou = agora - ultimo;
    // pula vsync: 60 numa tela de 120 Hz, e 30 no nível baixo
    if (passou < 1000 / NIVEIS[regua.nivel].fps - 4) return;
    ultimo = agora;
    const dt = Math.min(passou / 1000, DT_MAX);
    t += dt;

    const k = 1 - Math.exp(-dt / TAU);
    px += (alvoPx - px) * k;
    py += (alvoPy - py) * k;
    camera.position.set(baseX + px * PARALLAX_X, baseY + py * PARALLAX_Y, baseZ);

    for (const c of componentes) c.atualizar?.(t, dt);
    desenhar();

    intervalos.push(passou);
    if (agora - inicioJanela >= 1000) {
      info.fps = Math.round((intervalos.length * 1000) / (agora - inicioJanela));
      janela.t = agora / 1000;
      const antes = regua.nivel;
      regua = julgarJanela(regua, janela);
      if (regua.nivel !== antes) aplicarNivel();
      painel?.atualizar();
      inicioJanela = agora;
      intervalos.length = 0;
    }
  }

  function ligar(): void {
    if (!vivo || perdido || reduzido || rodando || document.hidden || !naTela) return;
    rodando = true;
    ultimo = 0;
    renderer.setAnimationLoop(quadro);
  }

  function desligar(): void {
    if (!rodando) return;
    rodando = false;
    info.fps = 0;
    renderer.setAnimationLoop(null);
    painel?.atualizar();
  }

  // ── pausa: aba oculta ou canvas fora da tela ──
  let naTela = true;
  const aoMudarVisibilidade = () => (document.hidden ? desligar() : ligar());
  const observadorTela = new IntersectionObserver((entradas) => {
    naTela = entradas[entradas.length - 1].isIntersecting;
    if (naTela) ligar();
    else desligar();
  });

  const observadorTamanho = new ResizeObserver(() => {
    if (!vivo || perdido || !pronto) return;
    redimensionar();
    // parado, o quadro só é refeito aqui; rodando, sem isto o canvas piscaria até o próximo quadro
    desenhar();
  });

  // ── parallax: só com mouse e com movimento ──
  const comParallax = !reduzido && matchMedia('(pointer: fine)').matches;
  const aoMover = (e: PointerEvent) => {
    alvoPx = (e.clientX / window.innerWidth) * 2 - 1;
    alvoPy = 1 - (e.clientY / window.innerHeight) * 2;
  };

  // shortcut: contexto perdido não é restaurado, fica o gradiente; restaurar se aparecer no campo
  const aoPerderContexto = (e: Event) => {
    e.preventDefault();
    perdido = true;
    desligar();
    canvas.style.opacity = '0';
    console.warn('banner: o contexto WebGL foi perdido; fica o gradiente');
  };

  // ── painel do ?debug ──
  const painel = debug ? criarPainel(canvas, info) : null;
  type Trio = [number, number, number];
  const janelaGlobal = window as unknown as { __banner?: { info(): Info; olhar(posicao: Trio, alvo: Trio, fov?: number): void; luz(): number } };
  if (debug) {
    janelaGlobal.__banner = {
      info: () => ({ ...info }),
      // a claridade média do quadro (0 a 1): o filtro de traço tem de ficar abaixo de 0,03
      luz() {
        desenhar();
        // logo depois do desenho, antes de o navegador apresentar e limpar o buffer
        const gl = renderer.getContext();
        const [l, a] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
        const px = new Uint8Array(l * a * 4);
        gl.readPixels(0, 0, l, a, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let soma = 0;
        for (let i = 0; i < px.length; i += 4) soma += px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114;
        return soma / (l * a * 255);
      },
      // aproxima a câmera, para acertar uma pose ou um detalhe; um resize volta ao enquadramento
      olhar(posicao, alvo, fov = camera.fov) {
        [baseX, baseY, baseZ] = posicao;
        camera.fov = fov;
        camera.updateProjectionMatrix();
        camera.position.set(...posicao);
        camera.lookAt(...alvo);
        desenhar();
      },
    };
  }

  function destruir(): void {
    if (!vivo) return;
    vivo = false;
    desligar();
    observadorTela.disconnect();
    observadorTamanho.disconnect();
    document.removeEventListener('visibilitychange', aoMudarVisibilidade);
    window.removeEventListener('pointermove', aoMover);
    canvas.removeEventListener('webglcontextlost', aoPerderContexto);
    for (const c of componentes) c.descartar();
    traco.descartar();
    ambiente.dispose();
    renderer.dispose();
    painel?.remover();
    if (debug) delete janelaGlobal.__banner;
  }

  let pronto = false;
  try {
    // a sondagem corre enquanto os componentes montam; parado, não há régua para alimentar
    const sondagem = reduzido ? Promise.resolve(false) : sondarPreso30();
    // espera todos, mesmo com um já rejeitado: destruir com um componente ainda montando deixaria
    // para trás o que ele criasse depois do descarte
    const montagens = await Promise.allSettled(componentes.map((c) => c.montar(cena, ctx)));
    const falha = montagens.find((m) => m.status === 'rejected');
    if (falha) throw falha.reason;
    regua = iniciarRegua(salvo, performance.now() / 1000, await sondagem);
    redimensionar();
    await renderer.compileAsync(cena, camera);
    // um quadro inteiro com o canvas ainda oculto: sobe texturas e geometrias para a GPU
    desenhar();
  } catch (e) {
    destruir();
    throw e;
  }
  pronto = true;

  canvas.addEventListener('webglcontextlost', aoPerderContexto);
  observadorTamanho.observe(canvas);
  observadorTela.observe(canvas);
  document.addEventListener('visibilitychange', aoMudarVisibilidade);
  if (comParallax) window.addEventListener('pointermove', aoMover, { passive: true });
  painel?.atualizar();

  requestAnimationFrame(() => {
    if (!vivo || perdido) return;
    canvas.style.opacity = '1';
    ligar();
  });

  return { destruir };
}

function criarPainel(canvas: HTMLCanvasElement, info: Info) {
  const el = document.createElement('pre');
  el.style.cssText =
    'position:fixed;top:8px;right:8px;margin:0;padding:6px 8px;font:11px/1.4 ui-monospace,monospace;' +
    'color:#fff;background:rgb(0 0 0 / 0.55);pointer-events:none;z-index:1';
  canvas.after(el);
  return {
    atualizar() {
      el.textContent = `calls ${info.calls}\ntris  ${info.triangulos}\nnível ${info.nivel}\nfps   ${info.fps}`;
    },
    remover() {
      el.remove();
    },
  };
}
