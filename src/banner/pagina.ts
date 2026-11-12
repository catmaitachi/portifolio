/** A página `/banner/`: põe o gradiente de fundo e sobe a cena por cima dele. */
import { CREPUSCULO, gradienteCss } from './hora';

document.body.style.backgroundImage = gradienteCss(CREPUSCULO);
