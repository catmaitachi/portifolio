/**
 * O rodapé da Identidade (ver `Rodape.tsx`), pela posição dele na tela. Tudo segue a rolagem.
 *
 * `topo` é a distância do topo do rodapé ao topo da tela, e `altura` a altura da tela, em px.
 * O buraco negro sai na primeira metade da entrada (topo de `altura` a `altura/2`), antes de o
 * chão aparecer. O olhar desce de 70% da tela até o rodapé assentar (topo 0): é o progresso do
 * gesto, de 0 a 1, e quem dá a curva, o zoom e a inércia é o motor (`olharPara`).
 */
const preso = (v: number) => Math.min(1, Math.max(0, v));
const COMECA = 0.7;

export function fasesRodape(topo: number, altura: number): { buraco: number; olhar: number } {
  return {
    buraco: preso((topo - altura / 2) / (altura / 2)),
    olhar: preso((altura * COMECA - topo) / (altura * COMECA)),
  };
}
