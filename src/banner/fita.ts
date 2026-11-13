/**
 * A fita: o que o filtro retrô tem de puro (as doses da URL, a hora das marcas) e a camada
 * que fica por cima da página (véu, grão, vinheta e as marcas de VHS). Sem three: o que
 * depende de distância e de luz mora em `filtro.ts`.
 */

/** multiplicadores de 0 a 2 sobre a dose padrão de cada efeito */
export interface Dose {
  grao: number;
  vinheta: number;
  veu: number;
  foco: number;
  halo: number;
  cor: number;
}

const EFEITOS = ['grao', 'vinheta', 'veu', 'foco', 'halo', 'cor'] as const;

/** `?grao=0.5&halo=2` regula cada efeito olhando a cena; `?filtro=0` desliga todos */
export function lerDose(consulta: URLSearchParams): Dose {
  const desligado = consulta.get('filtro') === '0';
  const dose = {} as Dose;
  for (const efeito of EFEITOS) {
    const texto = consulta.get(efeito);
    const n = texto ? Number(texto) : NaN;
    dose[efeito] = desligado ? 0 : Number.isFinite(n) ? Math.min(2, Math.max(0, n)) : 1;
  }
  return dose;
}

const dois = (n: number) => String(n).padStart(2, '0');

/** a hora real da marca de VHS; com movimento reduzido, sem os segundos (muda uma vez por minuto) */
export function relogio(data: Date, reduzido: boolean): string {
  const hm = `${dois(data.getHours())}:${dois(data.getMinutes())}`;
  return reduzido ? hm : `${hm}:${dois(data.getSeconds())}`;
}

/**
 * O grão da dose 1: a claridade varia 0,7% (desvio padrão). As referências medem de 1,4 a 3,5%, e a
 * ponta fraca delas (1,5%) já ficou intensa demais na cena em movimento.
 */
const ALFA_GRAO = 6;
const LADO = 128;

/** Um ladrilho de ruído: pontos brancos e pretos de alfa baixo, para clarear e escurecer sem `mix-blend-mode`. */
function ladrilho(dose: number): string {
  const tela = document.createElement('canvas');
  tela.width = tela.height = LADO;
  const ctx = tela.getContext('2d');
  if (!ctx) return 'none';
  const pontos = ctx.createImageData(LADO, LADO);
  for (let i = 0; i < pontos.data.length; i += 4) {
    const v = Math.random() * 2 - 1;
    pontos.data[i] = pontos.data[i + 1] = pontos.data[i + 2] = v > 0 ? 255 : 0;
    pontos.data[i + 3] = Math.abs(v) * ALFA_GRAO * dose;
  }
  ctx.putImageData(pontos, 0, 0);
  return `url(${tela.toDataURL()})`;
}

/**
 * Liga a camada `#fita` da página: aplica as doses, gera o grão e põe a hora para andar.
 * Não depende da cena: se o WebGL falhar, a fita continua. Devolve quem a desliga.
 */
export function ligarFita(raiz: HTMLElement, dose: Dose, reduzido: boolean): () => void {
  if (EFEITOS.every((efeito) => dose[efeito] === 0)) {
    raiz.hidden = true;
    return () => {};
  }
  raiz.style.setProperty('--veu', String(dose.veu));
  raiz.style.setProperty('--vinheta', String(dose.vinheta));
  raiz.style.setProperty('--ladrilho', dose.grao > 0 ? ladrilho(dose.grao) : 'none');

  const hora = raiz.querySelector('.hora');
  let temporizador = 0;
  const bater = () => {
    // lê o relógio a cada batida: um temporizador atrasado (aba em segundo plano) não acumula erro
    const agora = new Date();
    if (hora) hora.textContent = relogio(agora, reduzido);
    const passado = agora.getMilliseconds() + (reduzido ? agora.getSeconds() * 1000 : 0);
    temporizador = window.setTimeout(bater, (reduzido ? 60_000 : 1000) - passado + 20);
  };
  const aoVoltar = () => {
    if (document.hidden) return;
    clearTimeout(temporizador);
    bater();
  };
  bater();
  document.addEventListener('visibilitychange', aoVoltar);
  return () => {
    clearTimeout(temporizador);
    document.removeEventListener('visibilitychange', aoVoltar);
  };
}
