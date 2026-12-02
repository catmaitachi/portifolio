/** A página `/banner/`: põe o gradiente de fundo e sobe a cena por cima dele. */
import { escolherArte } from '~/motor3d/arte';
import { CARROS } from './carros';
import { escolherCarro } from './catalogo';
import { escolherHora, gradienteCss } from './hora';
import urlPosto from './modelos/posto.glb?url';
import { PECAS_URL } from './pecas';
import type { Credito } from '~/motor3d/tipos';

const consulta = new URLSearchParams(location.search);
const hora = escolherHora(consulta.get('hora'));
const arte = escolherArte(consulta.get('arte'));
// no filtro de traço o fundo é o preto do site, desde o começo e também se a cena falhar
if (arte === 'nenhum') document.body.style.backgroundImage = gradienteCss(hora);
else document.body.style.background = '#000';

const canvas = document.getElementById('cena') as HTMLCanvasElement;
const rodape = document.getElementById('creditos') as HTMLElement;

/** uma linha por modelo: título com link, autor, licença e o aviso de que foi modificado */
const creditados = new Set<string>();
function creditar(c: Credito): void {
  // várias peças do deserto vêm do mesmo pacote: uma linha por pacote
  if (creditados.has(c.url)) return;
  creditados.add(c.url);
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
Promise.all([import('./index'), import('./ceu'), import('./cenario'), import('./carro')])
  .then(([{ criarBanner }, { Ceu }, { Cenario }, { Carro }]) =>
    criarBanner(
      canvas,
      [Ceu(hora), Cenario(urlPosto, PECAS_URL, hora), Carro(CARROS[escolherCarro(consulta.get('carro'))], hora)],
      {
        reduzido: matchMedia('(prefers-reduced-motion: reduce)').matches,
        debug: consulta.has('debug'),
        hora,
        arte,
        aoCreditar: creditar,
      },
    ),
  )
  .catch((e: unknown) => {
    rodape.replaceChildren();
    console.warn('banner: a cena não subiu; fica o gradiente', e);
  });
