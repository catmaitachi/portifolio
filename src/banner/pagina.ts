/** A página `/banner/`: põe o gradiente de fundo e sobe a cena por cima dele. */
import { CARROS } from './carros';
import { escolherCarro } from './catalogo';
import { CREPUSCULO, gradienteCss } from './hora';
import type { Credito } from './tipos';

document.body.style.backgroundImage = gradienteCss(CREPUSCULO);

const canvas = document.getElementById('cena') as HTMLCanvasElement;
const rodape = document.getElementById('creditos') as HTMLElement;
const consulta = new URLSearchParams(location.search);

/** uma linha por modelo: título com link, autor, licença e o aviso de que foi modificado */
function creditar(c: Credito): void {
  const linha = document.createElement('p');
  const link = document.createElement('a');
  link.textContent = `“${c.titulo}”`;
  // o endereço vem do .glb: só entra como link se for https
  if (c.url.startsWith('https://')) {
    link.href = c.url;
    link.rel = 'noopener';
  }
  linha.append(link, ` por ${c.autor}, ${c.licenca}, modificado`);
  rodape.append(linha);
}

// three e tudo que o importa entram por import() dinâmico: o gradiente não espera por eles
Promise.all([import('./index'), import('./ceu'), import('./cenario'), import('./esboco'), import('./carro')])
  .then(([{ criarBanner }, { Ceu }, { Cenario }, { Esboco }, { Carro }]) =>
    criarBanner(
      canvas,
      [Ceu(), Cenario(), Esboco({ carro: false }), Carro(CARROS[escolherCarro(consulta.get('carro'))])],
      {
        reduzido: matchMedia('(prefers-reduced-motion: reduce)').matches,
        debug: consulta.has('debug'),
        aoCreditar: creditar,
      },
    ),
  )
  .catch((e: unknown) => {
    rodape.replaceChildren();
    console.warn('banner: a cena não subiu; fica o gradiente', e);
  });
