/** A página `/banner/`: põe o gradiente de fundo e sobe a cena por cima dele. */
import { CARROS } from './carros';
import { escolherCarro } from './catalogo';
import { ligarFita, lerDose } from './fita';
import { escolherHora, gradienteCss } from './hora';
import urlLucas from './modelos/lucas.glb?url';
import urlPosto from './modelos/posto.glb?url';
import type { Credito } from './tipos';

const consulta = new URLSearchParams(location.search);
const hora = escolherHora(consulta.get('hora'));
document.body.style.backgroundImage = gradienteCss(hora);

const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dose = lerDose(consulta);
// antes da cena, e sem depender dela: se o WebGL falhar, o gradiente fica com a fita por cima
ligarFita(document.getElementById('fita') as HTMLElement, dose, reduzido);

const canvas = document.getElementById('cena') as HTMLCanvasElement;
const rodape = document.getElementById('creditos') as HTMLElement;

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
Promise.all([import('./index'), import('./ceu'), import('./cenario'), import('./carro'), import('./personagem')])
  .then(([{ criarBanner }, { Ceu }, { Cenario }, { Carro }, { Personagem }]) =>
    criarBanner(
      canvas,
      [Ceu(), Cenario(urlPosto), Carro(CARROS[escolherCarro(consulta.get('carro'))]), Personagem(urlLucas)],
      {
        reduzido,
        debug: consulta.has('debug'),
        hora,
        dose,
        aoCreditar: creditar,
      },
    ),
  )
  .catch((e: unknown) => {
    rodape.replaceChildren();
    console.warn('banner: a cena não subiu; fica o gradiente', e);
  });
