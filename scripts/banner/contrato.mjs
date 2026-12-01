/**
 * O contrato de um modelo do banner (`scripts/banner/contratos/<id>.json`): o que
 * o pipeline precisa saber para transformar um original do Sketchfab num `.glb`
 * que a cena carrega sem conhecer o modelo.
 *
 * Puro, sem dependência: é lido pelo `banner-modelos.mjs` e pelo `check-banner.mjs`.
 */

/**
 * As nove primeiras são as fatias de um carro (`detalhe` são os frisos, na cor `detalhe` do contrato); `textura` e `neon` mantêm o mapa de origem;
 * `cor`, `esmalte` e `aceso` levam a cor de cada material para o vértice (um modelo de dezenas de
 * materiais chapados vira três primitivas): fosco, liso e emissivo.
 */
export const FATIAS = ['pintura', 'vidro', 'pneu', 'roda', 'cromo', 'escuro', 'farol', 'lanterna', 'detalhe', 'textura', 'neon', 'cor', 'esmalte', 'aceso'];

const FATIAS_CARRO = FATIAS.slice(0, 9);

export const ANCORAS_CARRO = ['encosto', 'farol_e', 'farol_d', 'lanterna_e', 'lanterna_d'];

/** O nome de um material no `.glb` pronto: uma fatia de carro, `textura_<n>` / `neon_<n>` (um por atlas), `cor`, `esmalte` ou `aceso`. */
export function nomeValido(nome) {
  return FATIAS_CARRO.includes(nome) || ['cor', 'esmalte', 'aceso'].includes(nome) || /^(textura|neon)_\d+$/.test(nome);
}

const ehTrio = (v) => Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(n));
const ehTexto = (v) => typeof v === 'string' && v.length > 0;
const ehPositivo = (v) => Number.isFinite(v) && v > 0;
const ehCor = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

/** Devolve a lista de erros do contrato; vazia quando ele vale. */
export function validarContrato(c) {
  const erros = [];
  if (!ehTexto(c.id)) erros.push('id: falta');
  if (!['carro', 'cenario', 'personagem'].includes(c.tipo)) erros.push(`tipo: "${c.tipo}" não é carro, cenario nem personagem`);
  if (!ehTexto(c.origem)) erros.push('origem: falta');
  if (!['fatias', 'textura', 'cor'].includes(c.modo)) erros.push(`modo: "${c.modo}" não é fatias, textura nem cor`);

  for (const grupo of ['porMaterial', 'porMalha']) {
    for (const [nome, fatia] of Object.entries(c.mapa?.[grupo] ?? {})) {
      if (!FATIAS.includes(fatia)) erros.push(`mapa.${grupo}.${nome}: a fatia "${fatia}" não existe`);
    }
  }
  // no modo cor o que não tem mapa vira `cor` (ou `aceso`, se o material é emissivo)
  if (c.modo !== 'cor' && !c.mapa?.porMaterial && !c.mapa?.porMalha) erros.push('mapa: falta porMaterial ou porMalha');

  if (c.remover !== undefined && !(Array.isArray(c.remover) && c.remover.every(ehTexto))) {
    erros.push('remover: tem que ser uma lista de nomes de nó, malha ou material (com * no fim, um prefixo)');
  }

  // `cores` troca a cor de um material ou de um nó no modo cor (com `corte`, uma cor abaixo e outra acima
  // dessa altura, no espaço da peça); `detalhe` é a cor da fatia de mesmo nome
  for (const [nome, cor] of Object.entries(c.cores ?? {})) {
    const corte = typeof cor === 'object' && cor !== null;
    if (corte ? !(Number.isFinite(cor.corte) && ehCor(cor.abaixo) && ehCor(cor.acima)) : !ehCor(cor)) {
      erros.push(`cores.${nome}: tem que ser #rrggbb, ou { corte, abaixo, acima }`);
    }
  }
  if (c.detalhe !== undefined && !ehCor(c.detalhe)) erros.push('detalhe: tem que ser #rrggbb');

  // o carro e o cenário medem pelo comprimento (em z); o personagem, pela altura em repouso
  const medida = c.tipo === 'personagem' ? 'altura' : 'comprimento';
  if (!ehPositivo(c.ajuste?.[medida])) erros.push(`ajuste.${medida}: tem que ser um número positivo, em metros`);
  if (c.ajuste?.rotacao !== undefined && !ehTrio(c.ajuste.rotacao)) erros.push('ajuste.rotacao: três ângulos em graus');

  for (const [osso, angulos] of Object.entries(c.pose ?? {})) {
    if (!ehTrio(angulos)) erros.push(`pose.${osso}: três ângulos em graus`);
  }

  // no personagem, uma âncora pode seguir um osso: { osso, deslocamento }, o deslocamento em metros já na cena
  for (const [nome, ponto] of Object.entries(c.ancoras ?? {})) {
    const deOsso = c.tipo === 'personagem' && ehTexto(ponto?.osso) && ehTrio(ponto?.deslocamento);
    if (!ehTrio(ponto) && !deOsso) {
      erros.push(`ancoras.${nome}: três números, em metros${c.tipo === 'personagem' ? ', ou { osso, deslocamento }' : ''}`);
    }
  }
  if (c.palco !== undefined && !['carro', 'posto'].includes(c.palco)) {
    erros.push(`palco: "${c.palco}" não é carro nem posto (a chave de PALCO, em src/banner/camera.ts)`);
  }

  if (c.tipo === 'carro') {
    for (const nome of ANCORAS_CARRO) if (!c.ancoras?.[nome]) erros.push(`ancoras.${nome}: falta`);
  }

  for (const campo of ['titulo', 'autor', 'url', 'licenca']) {
    if (!ehTexto(c.credito?.[campo])) erros.push(`credito.${campo}: falta`);
  }
  for (const campo of ['triangulos', 'bytes', 'primitivas']) {
    if (!ehPositivo(c.orcamento?.[campo])) erros.push(`orcamento.${campo}: tem que ser um número positivo`);
  }
  return erros;
}

/** A fatia de uma primitiva: o mapa por malha vale mais que o por material. `null` quando não há mapa. */
export function fatiaDe(c, { material, malha }) {
  return c.mapa?.porMalha?.[malha] ?? c.mapa?.porMaterial?.[material] ?? null;
}
