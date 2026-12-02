/**
 * O motor 3D: monta os componentes numa cena three e cuida do que é de todos (o laço, a régua, a pausa,
 * o filtro de traço e os créditos). A câmera é de quem monta a cena (`Rig`), e a luz também: aqui não há
 * céu, hora nem enquadramento. Não conhece React: recebe um canvas e devolve `destruir`.
 */
import {
  Box3,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector4,
  WebGLRenderer,
  type ColorRepresentation,
  type InstancedMesh,
  type Object3D,
} from 'three';
import type { Arte } from './arte';
import { linkSeguro } from './creditos';
import { retanguloDe, type Retangulo } from './projetar';
import { criarRealce, type Realce } from './realce';
import { NIVEIS, iniciarRegua, julgarJanela, type Nivel } from './regua';
import type { Componente, Contexto, Credito, Rig } from './tipos';
import { criarTraco } from './traco';

export interface OpcoesMotor {
  reduzido?: boolean;
  debug?: boolean;
  /** a variante do filtro de traço; sem ela, a cena realista (`nenhum`) */
  arte?: Arte;
  /** fundo transparente: quem está atrás do canvas aparece onde não há geometria */
  transparente?: boolean;
  /** a cor de limpeza quando não é transparente */
  fundo?: ColorRepresentation;
  /** nasce pausada: monta e compila, e só anda depois de `pausar(false)` */
  pausado?: boolean;
  /** abortado durante a montagem: destrói tudo e rejeita antes de compilar e desenhar */
  sinal?: AbortSignal;
  /** onde a hachura do traço se prende (repassado a `criarTraco`) */
  ancoraTraco?: readonly [number, number, number];
  /** chamado uma vez por modelo carregado, com o crédito dele */
  aoCreditar?(credito: Credito): void;
  /** com os créditos abertos: o pacote (a `url`) do modelo sob o ponteiro, ou `null` */
  aoApontar?(url: string | null): void;
  /** com os créditos abertos: o clique num modelo, com o link (https) do pacote dele */
  aoAbrir?(url: string): void;
}

export interface Motor {
  destruir(): void;
  /** para a cena por fora (a tela que saiu de vista), somando à aba oculta e ao canvas fora da tela */
  pausar(sim: boolean): void;
  /** liga o modo dos créditos (ponteiro, raycast e destaque); desligado, nada disso existe */
  creditos(abertos: boolean): void;
  /** a linha apontada na lista: acende todas as cópias do pacote, ou nada com `null` */
  realcar(url: string | null): void;
  /** desenha agora se a cena está parada e à vista (quem mexe nela por fora chama) */
  redesenhar(): void;
  /**
   * O retângulo do objeto, em pixels de CSS relativos ao canvas, a cada mudança (depois do desenho e do
   * resize), e uma vez na hora. Sem recorte; `null` com algum canto atrás da câmera. Devolve o cancelar.
   */
  acompanhar(objeto: Object3D, aoMudar: (r: Retangulo | null) => void): () => void;
  readonly camera: PerspectiveCamera;
}

export interface Info {
  calls: number;
  triangulos: number;
  nivel: Nivel;
  fps: number;
  /** quadros desenhados desde o início: parado, não anda */
  quadros: number;
}

/** o que o `?debug` expõe em `window.__motor` */
export interface Depuracao {
  info(): Info;
  /** a claridade média do quadro (0 a 1) */
  luz(): number;
  acompanhar: Motor['acompanhar'];
  /** a cena, para achar um objeto pelo console */
  cena: Scene;
}

const CHAVE = 'motor3d.qualidade';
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

export async function criarMotor(
  canvas: HTMLCanvasElement,
  componentes: Componente[],
  rig: Rig,
  opcoes: OpcoesMotor = {},
): Promise<Motor> {
  const reduzido = opcoes.reduzido ?? false;
  const debug = opcoes.debug ?? false;
  const salvo = lerNivel();

  // sem WebGL isto lança, e a promessa rejeita: fica o que estiver atrás do canvas
  const transparente = opcoes.transparente ?? false;
  const renderer = new WebGLRenderer({ canvas, antialias: (salvo ?? 'medio') !== 'baixo', alpha: transparente });
  renderer.outputColorSpace = SRGBColorSpace;
  if (transparente) renderer.setClearColor(0x000000, 0);
  else if (opcoes.fundo !== undefined) renderer.setClearColor(opcoes.fundo);
  // os passes do traço são desenhos à parte: a conta de draw calls é zerada por quadro, e não por desenho
  renderer.info.autoReset = false;
  const traco = criarTraco(renderer, opcoes.arte ?? 'nenhum', NIVEIS[salvo ?? 'medio'], transparente, opcoes.ancoraTraco);

  const cena = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.5, 1400);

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
      } else console.warn('motor3d: modelo sem crédito em asset.extras');
    },
  };

  let vivo = true;
  let perdido = false;
  let rodando = false;
  let regua = iniciarRegua(salvo, 0, false);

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
    rig.redimensionar(largura, altura);
    for (const c of componentes) c.redimensionar?.(largura, altura);
    medirAcompanhados();
  }

  // ── acompanhar: o retângulo de um objeto no canvas (o HTML encaixado na tela da TV) ──
  interface Acompanhado {
    objeto: Object3D;
    aoMudar(r: Retangulo | null): void;
    /** `undefined` antes da primeira medida */
    ultimo: Retangulo | null | undefined;
  }
  const acompanhados = new Set<Acompanhado>();
  const caixa = new Box3();
  const canto = new Vector4();
  const cantos: [number, number, number][] = Array.from({ length: 8 }, () => [0, 0, 0]);

  /** os 8 cantos da caixa do objeto, no clip space da câmera */
  function projetarCaixa(objeto: Object3D): Retangulo | null {
    caixa.setFromObject(objeto);
    if (caixa.isEmpty()) return null;
    for (let i = 0; i < 8; i++) {
      canto
        .set(i & 1 ? caixa.max.x : caixa.min.x, i & 2 ? caixa.max.y : caixa.min.y, i & 4 ? caixa.max.z : caixa.min.z, 1)
        .applyMatrix4(camera.matrixWorldInverse)
        .applyMatrix4(camera.projectionMatrix);
      const c = cantos[i];
      c[0] = canto.x;
      c[1] = canto.y;
      c[2] = canto.w;
    }
    return retanguloDe(cantos, canvas.clientWidth, canvas.clientHeight);
  }

  function medir(a: Acompanhado): void {
    const r = projetarCaixa(a.objeto);
    const u = a.ultimo;
    const mudou =
      u === undefined ||
      !u !== !r ||
      (u && r && (Math.abs(u.x - r.x) > 0.5 || Math.abs(u.y - r.y) > 0.5 ||
        Math.abs(u.largura - r.largura) > 0.5 || Math.abs(u.altura - r.altura) > 0.5));
    if (!mudou) return;
    a.ultimo = r;
    a.aoMudar(r);
  }

  function medirAcompanhados(): void {
    if (!acompanhados.size) return;
    // depois de um resize sem desenho a matriz da câmera pode estar um passo atrás
    camera.updateMatrixWorld();
    for (const a of acompanhados) medir(a);
  }

  function acompanhar(objeto: Object3D, aoMudar: (r: Retangulo | null) => void): () => void {
    const a: Acompanhado = { objeto, aoMudar, ultimo: undefined };
    acompanhados.add(a);
    camera.updateMatrixWorld();
    medir(a);
    return () => acompanhados.delete(a);
  }

  function desenhar(): void {
    renderer.info.reset();
    traco.realce(!!destaque?.ativo());
    traco.desenhar(cena, camera);
    info.calls = renderer.info.render.calls;
    info.triangulos = renderer.info.render.triangles;
    info.quadros++;
    medirAcompanhados();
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

    rig.atualizar?.(dt);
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
    // parada, a inércia não anda: o rig vai direto ao alvo (não ao destruir: quem usa a cena já se desligou dela)
    if (vivo) rig.parar?.();
    painel?.atualizar();
  }

  function redesenhar(): void {
    if (!rodando && visivel()) desenhar();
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

  // shortcut: contexto perdido não é restaurado, fica o que está atrás do canvas; restaurar se aparecer no campo
  const aoPerderContexto = (e: Event) => {
    e.preventDefault();
    perdido = true;
    desligar();
    canvas.style.opacity = '0';
    console.warn('motor3d: o contexto WebGL foi perdido; a cena some');
  };

  // ── painel do ?debug ──
  const painel = debug ? criarPainel(canvas, info) : null;
  const janelaGlobal = window as unknown as { __motor?: Depuracao };
  if (debug) {
    janelaGlobal.__motor = {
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
      acompanhar: (objeto, aoMudar) => acompanhar(objeto, aoMudar),
      cena,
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
    canvas.removeEventListener('webglcontextlost', aoPerderContexto);
    acompanhados.clear();
    rig.descartar();
    for (const c of componentes) c.descartar();
    traco.descartar();
    renderer.dispose();
    painel?.remover();
    if (debug) delete janelaGlobal.__motor;
  }

  rig.ligar(camera, { redesenhar, rodando: () => rodando });

  let pronto = false;
  const abortado = () => {
    if (opcoes.sinal?.aborted) throw new DOMException('motor3d: a montagem foi cancelada', 'AbortError');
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
    redesenhar();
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
      redesenhar();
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
    redesenhar();
  }

  return { destruir, pausar, creditos, realcar, redesenhar, acompanhar, camera };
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
