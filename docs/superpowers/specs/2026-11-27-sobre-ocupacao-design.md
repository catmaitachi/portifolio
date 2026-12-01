# Sobre: a ocupação em cards (Esteira)

Data: 27/11/2026 · Branch: `nova-direcao` · Ensaio: `docs/superpowers/refs/sobre/ensaio-ocupacao.html`
(publicado em https://claude.ai/artifact/JJDYqBox9wjy8bhNMhU5xS)

## Intenção

O visitante, e o recrutador em particular, precisa sair pensando: **"ele domina várias áreas e entrega de
ponta a ponta"**. Quatro rótulos soltos não dizem isso. Por isso os cards formam uma corrida só, e o layout
prova a frase em vez de repeti-la.

## Objetivos, não objetivos e anti-objetivos

- **Objetivos:** destacar a ocupação no Sobre em quatro cards: Engenheiro de Software, Designer Criativo,
  Desenvolvedor Fullstack e Engenheiro de IA. Cada card tem um ícone animado e detalhado e abre por baixo
  com uma descrição curta.
- **Não objetivos:** mexer nas outras partes do dossiê (Perfil, Propósito, Valores, Formação) e criar
  página por área.
- **Anti-objetivos:**
  - **descrições intercambiáveis:** se trocar duas de lugar passar despercebido, falhou;
  - **cards que só abrem com mouse:** toque e teclado precisam abrir também;
  - **ícones de tamanhos visivelmente diferentes;**
  - **cor fora da paleta monocromática.**

## Abordagens consideradas

| | O que é | Por que sim ou não |
|---|---|---|
| Credenciais | quatro crachás lado a lado | **recusada pelo Lucas**: quatro peças paralelas não dizem "ponta a ponta" |
| **Esteira** | os quatro numa linha, ligados por um fio de 1px que acende do começo até o card apontado | **escolhida**: o fio é a frase "de ponta a ponta" em forma de layout |
| Índice | lista vertical como o sumário do arquivo | sóbria, mas o ícone fica pequeno e perde o detalhe |

## O que o Lucas decidiu

- **Ordem:** Engenheiro de Software → Designer Criativo → Desenvolvedor Fullstack → Engenheiro de IA.
- **Ícones** (todos na vitrine):
  - **Engenharia: Planta.** Os módulos se desenham na grade, as ligações saem e dois pacotes correm até
    a base.
  - **Design: Noite Estrelada.** Quadro com moldura (borda, filete, borda da tela e emendas dos
    cantos). Um lápis desenha céu, lua, estrelas, colinas, vila e cipreste em velocidade constante, e
    depois as estrelas piscam. O traço foi lido da pintura (domínio público).
  - **Fullstack: Requisição.** A janela pergunta, o servidor pisca, a resposta volta e a tela se
    preenche.
  - **IA: o mascote do Claude Code.** São os 36 quadros do GIF de referência com os tempos originais,
    em contorno fino, encaixados na grade da arte e centrados no losango do fio.
- **Mesmo tamanho:** cada ícone é enquadrado para o lado maior ocupar a mesma fração da caixa. O traço
  não engrossa com o zoom.

## Comportamento

- **Repouso:** cada ícone completo e parado. Sem nenhum card aceso, um ponto corre de uma ponta à
  outra do fio.
- **Apontar ou focar um card:**
  - o ícone anima;
  - o fio acende do primeiro card até ele, e os losangos até ali ficam cheios;
  - a descrição abre por baixo (`grid-template-rows` de `0fr` para `1fr`) e o texto chega da
    profundidade (desfoque, escala e opacidade), sem deslizar.
- **Clique ou toque:** fixa o card aberto (`aria-expanded`). Outro clique solta.
- **Celular:** os cards empilham, o fio fica em pé à esquerda e os losangos ficam sobre ele.
- **Movimento reduzido:** ícones parados, descrição abre sem transição e o ponto do fio não corre.

## Restrições

- **Paleta monocromática,** traço de 1px e IBM Plex Mono. Usar os tokens de `reset.css` e o chanfro de
  `direcao-visual.md`.
- **Sem dependência nova:** SVG e CSS.
- **Fidelidade das animações:** o que anda num traço é calculado pela mesma conta que desenha o traço
  (os pacotes, o lápis e o ponto do fio).
- **Textos em `pt.json` e `en.json`,** paralelos (`npm run check:i18n`).
- **Atualizar `.claude/rules/secoes.md`** (Sobre) ao terminar.

## O que fica para quem constrói (decisões minhas, para conferir)

- **Onde entra:** no topo do relatório do `AboutSection`, antes do Perfil. O campo "Ocupação" da ficha
  sai, porque os cards o substituem. `hero.legenda` continua no Início.
- **Dados calculados no navegador do ensaio passam a ser gerados uma vez por script e versionados:** os
  quadros do Claude (`scratchpad/scripts/clawd.py`), os quadros-chave dos percursos e os viewBox do
  enquadramento. Não há DOM no build, e o site não deve medir caminhos em tempo de execução.
- **Componente:** um `Ocupacao` na pasta do Sobre, com os quatro ícones como componentes SVG.
- **Saída do hover:** hoje a animação volta ao repouso na hora. Proposta: o ciclo em curso termina
  antes de parar.

## Pendente do Lucas

- **As quatro descrições finais,** com a prova de cada área (um projeto ou uma experiência real). As do
  ensaio são rascunho e não podem ir para o site como estão. Depois de escritas, passam pelo
  `humanizer`.
- **Uso do mascote do Claude Code:** é da Anthropic. Num site pessoal, como referência à ferramenta que
  ele usa, o risco é baixo, mas a decisão de usar é dele.
