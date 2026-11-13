/**
 * As caixas do carro e do posto, nas dimensões reais, no lugar dos modelos.
 * Temporário: sai quando os dois modelos entrarem.
 */
import { BoxGeometry, Mesh, MeshLambertMaterial, type Scene } from 'three';
import { PALCO } from './camera';
import type { Componente } from './tipos';

export function Esboco(o: { carro?: boolean } = {}): Componente {
  const malhas: Mesh[] = [];
  return {
    async montar(cena: Scene) {
      const caixa = (l: number, a: number, p: number, cor: string) => {
        const m = new Mesh(new BoxGeometry(l, a, p), new MeshLambertMaterial({ color: cor }));
        malhas.push(m);
        cena.add(m);
        return m;
      };
      if (o.carro ?? true) {
        // 4,3 de comprimento (em z no modelo) × 1,3 de altura × 1,8 de largura
        const carro = caixa(1.8, 1.3, 4.3, '#e8e2d2');
        carro.position.set(PALCO.carro.posicao[0], 0.65, PALCO.carro.posicao[2]);
        carro.rotation.y = PALCO.carro.giro;
      }
      const posto = caixa(12, 4, 8, '#c76244');
      posto.position.set(PALCO.posto.posicao[0], 2, PALCO.posto.posicao[2]);
      posto.rotation.y = PALCO.posto.giro;
    },
    descartar() {
      for (const m of malhas) {
        m.removeFromParent();
        m.geometry.dispose();
        (m.material as MeshLambertMaterial).dispose();
      }
    },
  };
}
