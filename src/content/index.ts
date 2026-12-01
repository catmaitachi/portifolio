import en from './en.json';
import pt from './pt.json';
import sharedJson from './shared.json';
import type { Dictionary, Lang, SectionKey, Shared, Tela, TelaKey } from './types';

/**
 * Ponto único de acesso ao conteúdo.
 *
 * Os `satisfies` abaixo são o portão de qualidade: se `pt.json` e `en.json`
 * divergirem da forma declarada em `types.ts` — chave faltando, estado inventado,
 * campo com o tipo errado — o build quebra aqui, e não na tela do visitante.
 */

export const DICT = {
  pt: pt as Dictionary,
  en: en as Dictionary,
} satisfies Record<Lang, Dictionary>;

const shared = sharedJson as unknown as Shared;

/** Lista canônica das seções, contra a qual `telas` é conferida por `check:i18n`. */
export const SECOES = shared.secoes;
export const TELAS = shared.telas;
export const PERFIS = shared.perfis;
export const CANAIS = shared.canais;
export const LOGO_ESCALAS = shared.logos;
/** "AAAA-MM-DD": o nível e o XP da ficha do Sobre saem daqui */
export const NASCIMENTO = shared.nascimento;

/**
 * Os repositórios da seção Projetos, escolhidos a dedo.
 *
 * Mora em `shared.json`, e não num dicionário, porque é a mesma escolha nos dois
 * idiomas; o que o GitHub diz de cada um chega em tempo de execução
 * (`api/github`). `DESTAQUES` são os que têm site e viram as abas da sessão;
 * `PROJETOS` são todos, os destaques primeiro, que é a ordem da seção.
 */
export const DESTAQUES = shared.projetos.destaques;
export const PROJETOS = [...DESTAQUES, ...shared.projetos.outros.filter((p) => !DESTAQUES.includes(p))];

/** A tela em que o site abre, e a que recebe qualquer endereço que não se entende. */
export const TELA_PADRAO: TelaKey = TELAS[0].key;

/** A tela em que uma seção mora. Cada seção está em uma tela só (`check:i18n`). */
export const telaDe = (parte: SectionKey): Tela =>
  TELAS.find((t) => t.partes.includes(parte)) ?? TELAS[0];

export const telaPorChave = (key: TelaKey): Tela => TELAS.find((t) => t.key === key) ?? TELAS[0];

export const LANGS = ['pt', 'en'] as const;

export const isLang = (v: unknown): v is Lang => v === 'pt' || v === 'en';

/**
 * Interpola `{marcadores}` de um texto do dicionário.
 *
 * Existe para que a ordem das palavras venha do próprio idioma:
 * `"Mensagem de {nome} pelo luuspz.dev"` em PT e `"Message from {nome} via luuspz.dev"` em
 * EN produzem frases corretas sem nenhuma concatenação no código.
 */
export function format(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}

export type {
  AreaOcupacao,
  Canal,
  DadoPessoal,
  Dictionary,
  EstadoFormacao,
  Experiencia,
  Formacao,
  Lang,
  Perfil,
  SectionKey,
  Shared,
  Tela,
  TelaKey,
  TipoExperiencia,
} from './types';
export { ICONES, LOGOS, RETRATO } from './assets';
export { urlExterna } from './links';
