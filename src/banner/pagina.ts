/** A página `/banner/`: põe o gradiente de fundo e sobe a cena por cima dele. */
import { CREPUSCULO, gradienteCss } from './hora';

document.body.style.backgroundImage = gradienteCss(CREPUSCULO);

const canvas = document.getElementById('cena') as HTMLCanvasElement;
const consulta = new URLSearchParams(location.search);

// three e tudo que o importa entram por import() dinâmico: o gradiente não espera por eles
Promise.all([import('./index'), import('./ceu'), import('./esboco')])
  .then(([{ criarBanner }, { Ceu }, { Esboco }]) =>
    criarBanner(canvas, [Ceu(), Esboco()], {
      reduzido: matchMedia('(prefers-reduced-motion: reduce)').matches,
      debug: consulta.has('debug'),
    }),
  )
  .catch((e: unknown) => console.warn('banner: a cena não subiu; fica o gradiente', e));
