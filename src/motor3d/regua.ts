/**
 * A régua de qualidade: três níveis, medidos pelo atraso dos quadros.
 * Corta densidade, depois resolução, depois fps. Pura: quem mede os
 * quadros e aplica o nível é o motor (`index.ts`).
 */

export type Nivel = 'alto' | 'medio' | 'baixo';

export interface Ajustes {
  dprMax: number;
  /** multiplica o DPR já limitado: `min(devicePixelRatio, dprMax) × escala` */
  escala: number;
  /** fração do total de estrelas */
  estrelas: number;
  contorno: boolean;
  /** a hachura do filtro de traço; sem ela fica só o traço */
  hachura: boolean;
  /** quantas vezes a linha do traço é medida dentro de um pixel do carro (metade no que está perto, 1 no fundo) */
  amostras: 1 | 2 | 4;
  fps: 30 | 60;
}

export const NIVEIS: Record<Nivel, Ajustes> = {
  alto: { dprMax: 2, escala: 1, estrelas: 1, contorno: true, hachura: true, amostras: 4, fps: 60 },
  medio: { dprMax: 1.5, escala: 1, estrelas: 0.5, contorno: true, hachura: true, amostras: 2, fps: 60 },
  baixo: { dprMax: 1, escala: 0.85, estrelas: 0.5, contorno: false, hachura: false, amostras: 1, fps: 30 },
};

export interface EstadoRegua {
  nivel: Nivel;
  /** janelas atrasadas seguidas */
  atrasadas: number;
  /** instante (s) da última queda, subida ou janela atrasada */
  estavelDesde: number;
  /** segundos estáveis que uma subida pede; dobra a cada queda */
  espera: number;
  /** o navegador só entrega 30 quadros (economia de energia): vem da sondagem, nunca da régua */
  preso30: boolean;
}

const ORDEM: Nivel[] = ['baixo', 'medio', 'alto'];
const FOLGA = 1.35;
const QUEDA = 3;
const ESPERA_INICIAL = 20;
const ESPERA_MAXIMA = 160;
/** acima disto o intervalo é a volta de uma aba oculta, e não um quadro lento */
const SALTO_MS = 250;

export function iniciarRegua(salvo: Nivel | null, t: number, preso30 = false): EstadoRegua {
  return { nivel: salvo ?? 'medio', atrasadas: 0, estavelDesde: t, espera: ESPERA_INICIAL, preso30 };
}

export function alvoMs(e: EstadoRegua): number {
  return e.preso30 || NIVEIS[e.nivel].fps === 30 ? 1000 / 30 : 1000 / 60;
}

/** Julga 1 s de quadros (`intervalos` em ms, `t` em s) e devolve o estado seguinte. */
export function julgarJanela(e: EstadoRegua, janela: { t: number; intervalos: number[] }): EstadoRegua {
  const { t, intervalos } = janela;
  if (intervalos.length === 0) return e;
  let soma = 0;
  for (const ms of intervalos) {
    if (ms > SALTO_MS) return e;
    soma += ms;
  }
  const i = ORDEM.indexOf(e.nivel);

  if (soma / intervalos.length > FOLGA * alvoMs(e)) {
    const atrasadas = e.atrasadas + 1;
    if (atrasadas < QUEDA || i === 0) return { ...e, atrasadas: Math.min(atrasadas, QUEDA), estavelDesde: t };
    return {
      ...e,
      nivel: ORDEM[i - 1],
      atrasadas: 0,
      estavelDesde: t,
      espera: Math.min(e.espera * 2, ESPERA_MAXIMA),
    };
  }

  if (i < ORDEM.length - 1 && t - e.estavelDesde >= e.espera) {
    return { ...e, nivel: ORDEM[i + 1], atrasadas: 0, estavelDesde: t };
  }
  return e.atrasadas ? { ...e, atrasadas: 0 } : e;
}

/** a chave do nível no `localStorage`, uma para todas as cenas: é a mesma máquina */
export const CHAVE_NIVEL = 'motor3d.qualidade';
/** a de antes do motor genérico, quando só havia o banner (o rodapé já estava publicado com ela) */
const CHAVE_ANTIGA = 'banner.qualidade';

/** o nível salvo, pela chave nova e, sem ela, pela antiga; `null` se não há nível válido */
export function nivelSalvo(ler: (chave: string) => string | null): Nivel | null {
  const v = ler(CHAVE_NIVEL) ?? ler(CHAVE_ANTIGA);
  return v === 'alto' || v === 'medio' || v === 'baixo' ? v : null;
}
