/**
 * A fita: o que o filtro retrô tem de puro (as doses da URL, a hora das marcas) e a camada
 * que fica por cima da página (véu, vinheta e as marcas de VHS). Sem three: o que
 * depende de distância e de luz mora em `filtro.ts`.
 */

/** multiplicadores de 0 a 2 sobre a dose padrão de cada efeito */
export interface Dose {
  vinheta: number;
  veu: number;
  foco: number;
  halo: number;
  cor: number;
}

const EFEITOS = ['vinheta', 'veu', 'foco', 'halo', 'cor'] as const;

/** `?vinheta=0.5&halo=2` regula cada efeito olhando a cena; `?filtro=0` desliga todos */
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
 * Liga a camada `#fita` da página: aplica as doses e põe a hora para andar.
 * Não depende da cena: se o WebGL falhar, a fita continua. Devolve quem a desliga.
 */
export function ligarFita(raiz: HTMLElement, dose: Dose, reduzido: boolean): () => void {
  if (EFEITOS.every((efeito) => dose[efeito] === 0)) {
    raiz.hidden = true;
    return () => {};
  }
  raiz.style.setProperty('--veu', String(dose.veu));
  raiz.style.setProperty('--vinheta', String(dose.vinheta));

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
