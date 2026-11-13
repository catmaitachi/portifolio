/**
 * A hora do dia é um dado: as cores do céu, as luzes e o neon de um momento.
 * A cena é um momento parado; anoitecer depois é animar este dado.
 *
 * Eixos da cena: +X à direita da tela, +Y para cima, +Z para a câmera.
 */

/** `altura` 0 é o horizonte e 1 o zênite */
export interface Parada {
  altura: number;
  cor: string;
}

export interface Hora {
  ceu: Parada[];
  /** `azimute` em radianos a partir de −Z (o fundo da cena), positivo para a esquerda */
  clarao: { cor: string; azimute: number; forca: number };
  /** 0 a 1: quanto das estrelas já aparece */
  estrelas: number;
  /** `direcao` aponta da cena para a luz */
  luz: { cor: string; forca: number; direcao: [number, number, number] };
  ambiente: { cor: string; forca: number };
  neon: number;
  farois: number;
  contorno: string;
  /** a cor do asfalto já iluminado: é nela que a página continua, abaixo do banner */
  asfalto: string;
  /** 0 a 1: o quanto as nuvens aparecem */
  nuvens: number;
  /** 0 a 1: a força da Via Láctea */
  viaLactea: number;
  /** estrelas cadentes por minuto, mais ou menos; 0 desliga */
  cadentes: number;
}

/**
 * Amostrado das referências em `docs/superpowers/refs/banner/`: o céu da 1
 * (laranja no horizonte, a faixa rosa e lilás, azul em cima) e o chão da 5.
 */
export const CREPUSCULO: Hora = {
  ceu: [
    { altura: 0, cor: '#d98a5c' },
    { altura: 0.13, cor: '#b596ab' },
    { altura: 0.42, cor: '#5568ab' },
    { altura: 1, cor: '#142355' },
  ],
  clarao: { cor: '#ff9a5c', azimute: 1.2, forca: 0.9 },
  estrelas: 0.6,
  luz: { cor: '#ffb27a', forca: 2.6, direcao: [-0.9, 0.28, 0.2] },
  // fraca: quem ilumina a sombra é o céu, pelo mapa de ambiente
  ambiente: { cor: '#4c5c9c', forca: 0.35 },
  neon: 1,
  farois: 1,
  contorno: '#1a1830',
  asfalto: '#2e2b39',
  nuvens: 1,
  viaLactea: 0,
  cadentes: 0,
};

/**
 * A noite fechada: o céu quase preto, a Via Láctea atravessando e estrelas cadentes.
 * Sem sol, quem ilumina o carro é o posto, de trás e da direita, e a luz é a do neon.
 */
export const NOITE: Hora = {
  ceu: [
    { altura: 0, cor: '#0c0a11' },
    { altura: 0.1, cor: '#050509' },
    { altura: 0.4, cor: '#020204' },
    { altura: 1, cor: '#000001' },
  ],
  clarao: { cor: '#6b4257', azimute: 1.2, forca: 0.1 },
  estrelas: 1,
  luz: { cor: '#ff9bd6', forca: 1.5, direcao: [0.8, 0.38, -0.35] },
  ambiente: { cor: '#232c4f', forca: 0.45 },
  neon: 1.15,
  farois: 1.4,
  contorno: '#05050a',
  asfalto: '#0c0c12',
  // sem nuvens: translúcidas na frente da Via Láctea, elas liam como uma camada errada
  nuvens: 0,
  viaLactea: 1,
  cadentes: 7,
};

/** A hora pedida em `?hora=`, ou o crepúsculo. */
export function escolherHora(pedido: string | null): Hora {
  return pedido === 'noite' ? NOITE : CREPUSCULO;
}

/** o fundo da página e o que fica na tela quando a cena não sobe */
export function gradienteCss(h: Hora): string {
  const paradas = h.ceu.map((p) => `${p.cor} ${Math.round(p.altura * 100)}%`);
  return `linear-gradient(to top, ${paradas.join(', ')})`;
}
