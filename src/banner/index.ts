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
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type InstancedMesh,
  type Object3D,
  type WebGLRenderTarget,
} from 'three';
import type { Arte } from '~/motor3d/arte';
import { PALCO, PARALLAX, arfagem, curvaOlhar, enquadrar, fovDoOlhar, posicaoDoOlhar, retrato, subidaDoCeu, type Enquadramento } from './camera';
import { criarRealce, type Realce } from '~/motor3d/realce';
import { linkSeguro } from '~/motor3d/creditos';
import { CREPUSCULO, type Hora } from './hora';
import { criarTraco } from '~/motor3d/traco';
import { NIVEIS, iniciarRegua, julgarJanela, type Nivel } from '~/motor3d/regua';
import type { Componente, Contexto, Credito } from '~/motor3d/tipos';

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

interface Info {
  calls: number;
  triangulos: number;
  nivel: Nivel;
  fps: number;
  /** quadros desenhados desde o início: parado, não anda */
  quadros: number;
}

const CHAVE = 'banner.qualidade';
/** parallax: só translação (ver `PARALLAX`, em `camera.ts`), e o tempo da suavização exponencial */
const PARALLAX_X = PARALLAX.x;
const PARALLAX_Y = PARALLAX.y;
/** a inércia do olhar, em segundos: a câmera persegue a rolagem, sem andar colada a ela */
const TAU_OLHAR = 0.3;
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
  const transparente = opcoes.transparente ?? false;
  const renderer = new WebGLRenderer({ canvas, antialias: (salvo ?? 'medio') !== 'baixo', alpha: transparente });
  renderer.outputColorSpace = SRGBColorSpace;
  if (transparente) renderer.setClearColor(0x000000, 0);
  else renderer.setClearColor(hora.ceu[hora.ceu.length - 1].cor);
  // os passes do traço são desenhos à parte: a conta de draw calls é zerada por quadro, e não por desenho
  renderer.info.autoReset = false;
  const traco = criarTraco(renderer, opcoes.arte ?? 'nenhum', NIVEIS[salvo ?? 'medio'], transparente, PALCO.carro.posicao);

  const cena = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.5, 1400);
  const luz = new DirectionalLight(hora.luz.cor, hora.luz.forca);
  luz.position.set(...hora.luz.direcao);
  cena.add(luz, new AmbientLight(hora.ambiente.cor, hora.ambiente.forca));
  const ambiente = ambienteDaHora(renderer, hora);
  cena.environment = ambiente.texture;

  const ctx: Contexto = {
    renderer,
    arte: opcoes.arte ?? 'nenhum',
    transparente,
    ajustes: NIVEIS[salvo ?? 'medio'],
    reduzido,
    debug,
    creditar(extras, alvo) {
      const c = (extras as { credito?: Partial<Credito> } | undefined)?.credito;
      if (c?.titulo && c.autor && c.url && c.licenca) {
        opcoes.aoCreditar?.(c as Credito);
        if (alvo) alvo.userData.credito = c;
      } else console.warn('banner: modelo sem crédito em asset.extras');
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
  let quadroBase: Enquadramento = enquadrar(1);
  let olhar = curvaOlhar(opcoes.olhar ?? 1);
  let olharAlvo = olhar;

  /** a orientação é a do enquadramento mais a arfagem, e o campo de visão o do zoom; o parallax só translada */
  function orientar(): void {
    // o travelling: no céu a câmera está mais atrás e mais alta (ver `posicaoDoOlhar`)
    [baseX, baseY, baseZ] = posicaoDoOlhar(quadroBase, olhar);
    const alvo = quadroBase.alvo;
    camera.fov = fovDoOlhar(quadroBase.fov, olhar);
    camera.updateProjectionMatrix();
    camera.position.set(baseX, baseY, baseZ);
    camera.lookAt(alvo[0], alvo[1], alvo[2]);
    camera.rotateX(arfagem(quadroBase.fov, olhar));
    opcoes.aoOlhar?.(subidaDoCeu(quadroBase.fov, olhar));
    for (const c of componentes) c.olhar?.(olhar);
    camera.position.set(baseX + px * PARALLAX_X, baseY + py * PARALLAX_Y, baseZ);
  }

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
    const desce = (opcoes.desce ?? 0) * retrato(largura / altura) * altura;
    if (desce) camera.setViewOffset(largura, altura, 0, -desce, largura, altura);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    // a orientação se decide aqui (e no gesto do olhar): o parallax só translada
    quadroBase = q;
    orientar();
    for (const c of componentes) c.redimensionar?.(largura, altura);
  }

  function desenhar(): void {
    renderer.info.reset();
    traco.realce(!!destaque?.ativo());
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

    if (olhar !== olharAlvo) {
      olhar += (olharAlvo - olhar) * (1 - Math.exp(-dt / TAU_OLHAR));
      if (Math.abs(olharAlvo - olhar) < 1e-4) olhar = olharAlvo;
      orientar();
    }

    for (const c of componentes) c.atualizar?.(t, dt);
    if (apontar) mirar();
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

  /** a condição única de andar e de desenhar: o laço e o redesenho do resize a consultam */
  const visivel = () => vivo && !perdido && pronto && naTela && !document.hidden && !pausadoPorFora;

  function ligar(): void {
    if (reduzido || rodando || !visivel()) return;
    rodando = true;
    ultimo = 0;
    renderer.setAnimationLoop(quadro);
  }

  function desligar(): void {
    if (!rodando) return;
    rodando = false;
    info.fps = 0;
    renderer.setAnimationLoop(null);
    // parada, a inércia não anda: quem sai rápido deixaria o céu do site preso na subida do meio do gesto
    // (não ao destruir: o `Rodape` já devolveu o céu, e o aviso o subiria de novo)
    if (vivo && olhar !== olharAlvo) {
      olhar = olharAlvo;
      orientar();
    }
    painel?.atualizar();
  }

  // ── pausa: aba oculta ou canvas fora da tela ──
  let naTela = true;
  let pausadoPorFora = opcoes.pausado ?? false;
  /** de volta à vista: o tamanho pode ter mudado enquanto estava parada, e parada ela não redesenha */
  function retomar(): void {
    if (!visivel()) return;
    redimensionar();
    desenhar();
    ligar();
  }
  const aoMudarVisibilidade = () => (document.hidden ? desligar() : retomar());
  const observadorTela = new IntersectionObserver((entradas) => {
    naTela = entradas[entradas.length - 1].isIntersecting;
    if (naTela) retomar();
    else desligar();
  });

  const observadorTamanho = new ResizeObserver(() => {
    if (!visivel()) return;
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

  // os créditos só existem com a lista aberta; declarados aqui porque `destruir` os lê
  let destaque: Realce | null = null;
  let raio: Raycaster | null = null;
  let modo: AbortController | null = null;
  const ponto = new Vector2();
  /** há um movimento do ponteiro esperando o próximo quadro */
  let apontar = false;
  let fora = true;
  let apontado: { alvo: Object3D; instancia?: number; url: string } | null = null;

  function destruir(): void {
    if (!vivo) return;
    vivo = false;
    creditos(false);
    destaque?.descartar();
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
  const abortado = () => {
    if (opcoes.sinal?.aborted) throw new DOMException('banner: a montagem foi cancelada', 'AbortError');
  };
  try {
    abortado();
    // a sondagem corre enquanto os componentes montam; parado, não há régua para alimentar
    const sondagem = reduzido ? Promise.resolve(false) : sondarPreso30();
    // espera todos, mesmo com um já rejeitado: destruir com um componente ainda montando deixaria
    // para trás o que ele criasse depois do descarte
    const montagens = await Promise.allSettled(componentes.map((c) => c.montar(cena, ctx)));
    const falha = montagens.find((m) => m.status === 'rejected');
    if (falha) throw falha.reason;
    const preso30 = await sondagem;
    abortado();
    regua = iniciarRegua(salvo, performance.now() / 1000, preso30);
    redimensionar();
    await renderer.compileAsync(cena, camera);
    abortado();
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

  function pausar(sim: boolean): void {
    pausadoPorFora = sim;
    if (sim) desligar();
    else retomar();
  }

  function olharPara(progresso: number, imediato = false): void {
    olharAlvo = curvaOlhar(progresso);
    if (!(imediato || reduzido || !rodando) || olhar === olharAlvo) return;
    olhar = olharAlvo;
    orientar();
    // parada (movimento reduzido, pausa), redesenha este quadro
    if (!rodando && visivel()) desenhar();
  }

  // ── os créditos: o estado mora antes de `destruir`, que a montagem chama se falhar ──

  /** o modelo creditado de um objeto: sobe pelos pais até achar o crédito */
  function creditado(o: Object3D | null): Object3D | null {
    for (; o; o = o.parent) if (o.userData.credito) return o;
    return null;
  }

  function mostrar(novo: typeof apontado): void {
    const mesmo = novo && apontado && novo.alvo === apontado.alvo && novo.instancia === apontado.instancia;
    if (mesmo || (!novo && !apontado)) return;
    apontado = novo;
    canvas.style.cursor = novo ? 'pointer' : '';
    if (novo) destaque!.copia(novo.alvo, novo.instancia);
    else destaque!.esconder();
    opcoes.aoApontar?.(novo?.url ?? null);
    if (!rodando && visivel()) desenhar();
  }

  /** um teste por quadro, no máximo: vale o primeiro acerto visível e opaco */
  function mirar(): void {
    apontar = false;
    if (!raio || fora) return mostrar(null);
    raio.setFromCamera(ponto, camera);
    for (const h of raio.intersectObjects(cena.children, true)) {
      const m = h.object as Object3D & { isMesh?: boolean; material?: { transparent?: boolean } };
      if (!m.isMesh || !m.visible || m.material?.transparent) continue;
      const alvo = creditado(m);
      if (!alvo) return mostrar(null);
      const url = (alvo.userData.credito as Credito).url;
      return mostrar({ alvo, instancia: (alvo as InstancedMesh).isInstancedMesh ? h.instanceId : undefined, url });
    }
    mostrar(null);
  }

  function creditos(abertos: boolean): void {
    if (!abertos) {
      if (!modo) return;
      modo.abort();
      modo = null;
      apontar = false;
      fora = true;
      mostrar(null);
      destaque?.esconder();
      if (!rodando && visivel()) desenhar();
      return;
    }
    if (modo || !vivo) return;
    destaque ??= criarRealce(cena);
    raio ??= new Raycaster();
    modo = new AbortController();
    const { signal } = modo;
    canvas.addEventListener(
      'pointermove',
      (e) => {
        const r = canvas.getBoundingClientRect();
        ponto.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
        fora = false;
        apontar = true;
        // parada, ninguém roda o quadro: mira aqui
        if (!rodando) mirar();
      },
      { passive: true, signal },
    );
    canvas.addEventListener('pointerleave', () => {
      fora = true;
      mirar();
    }, { signal });
    canvas.addEventListener('click', (e) => {
      // o clique decide pelo ponto dele, e não pelo último quadro: o ponteiro pode ter saído do modelo
      const r = canvas.getBoundingClientRect();
      ponto.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      fora = false;
      mirar();
      const url = apontado && linkSeguro(apontado.url);
      if (url) opcoes.aoAbrir?.(url);
    }, { signal });
  }

  function realcar(url: string | null): void {
    if (!destaque || !modo) return;
    if (!url) destaque.esconder();
    else {
      const alvos: Object3D[] = [];
      cena.traverse((o) => {
        if ((o.userData.credito as Credito | undefined)?.url === url) alvos.push(o);
      });
      destaque.pacote(alvos);
    }
    if (!rodando && visivel()) desenhar();
  }

  return { destruir, pausar, olharPara, creditos, realcar };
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
