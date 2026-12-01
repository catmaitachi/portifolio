# Sobre: o Pôster (Humilde + Ficha + Selos)

Data: 29/11/2026 · Branch: `nova-direcao`
Ensaio: `docs/superpowers/refs/sobre/ensaio-sobre.html`, aba "A+ · Pôster trabalhado", com as escolhas
Humilde, Ficha de personagem e Selos.

## Intenção

O Lucas sente que o Sobre tem texto demais, e quase ninguém vai ler os parágrafos. A seção fica
**direta e com apelo visual**: quem só passa os olhos entende quem ele é. Não sobra parágrafo, e o
tom pessoal passa para formas (a ficha de RPG, os selos).

## Objetivos, não objetivos e anti-objetivos

- **Objetivos:** trocar o dossiê de duas colunas por uma coluna só, com muito ar e um vão igual
  entre as seções. A ordem é Abertura, Perfil, Competências, Propósito, Valores e Formação.
- **Não objetivos:** mexer no Início, na Esteira (que entra como está) e nas outras seções.
- **Anti-objetivos:**
  - parágrafo de texto corrido em qualquer seção;
  - número de "nota" à vista nos atributos;
  - cor fora da paleta monocromática.

## O que o Lucas decidiu

- **Abertura:** o retrato com uma moldura deslocada atrás. Ao lado, "Um humilde *desenvolvedor*.",
  com "desenvolvedor" aceso, e embaixo os dados (nome completo, residência, aniversário) em colunas
  separadas por fios.
  - Saem o nome em título, o cargo e a ficha presa à esquerda.
- **Perfil é uma ficha de personagem**, sem caixa em volta:
  - **XP:** o nível 21 cheio de um lado e o 22 em contorno do outro. Entre eles, a barra do último
    aniversário (7 de julho) ao próximo, com os doze meses marcados, o ponto "hoje" pulsando, as
    duas datas e "faltam N dias". Calculado na hora.
  - **Quatro atributos de carreira**, cada um com um ícone que se enche de líquido até o nível:
    | Atributo | Ícone | Nível | Traço | Frase |
    |---|---|---|---|---|
    | Raciocínio | cérebro | 75% | Penso demais | e às vezes isso é bom |
    | Carisma | óculos de sol | 67% | Bom humor | pra aliviar a tensão |
    | Criatividade | lâmpada | 83% | Arte | música, filmes, jogos e livros |
    | Resiliência | montanha | 50% | Natureza | a estrada pra sair da rotina |
  - **Sem números, sem modificadores e sem abreviações.**
  - **O líquido** é branco quase cheio, com uma segunda onda mais clara atrás e bolhas subindo. O
    contorno inverte onde a água passa (`mix-blend-mode: difference`), e o líquido sobe quando a
    ficha aparece.
  - **Defeitos**, em itálico e entre aspas, numa linha no pé: "Sem controle, sem ânimo", "Versão
    final_final_v3", "Sem café, sem código" e "Bateria social em 0%" (até 23 caracteres, para
    caberem numa linha). Ficam em
    quatro colunas, as mesmas dos atributos (duas no celular), para a linha não deixar buraco.
- **Competências:** a Esteira de hoje, na largura toda, sem frase de efeito.
- **Propósito:** uma frase grande, com as palavras-chave acesas: "Tecnologia que cuida das
  *pessoas* e do *planeta*, construída junto com a *IA*."
- **Valores são selos:** três carimbos redondos, com o valor escrito em volta do círculo, girando
  devagar (mais rápido sob o mouse), e o desenho no meio:
  - Pessoas em primeiro lugar, com um coração;
  - Cuidado com o ambiente, com uma folha;
  - Poder com responsabilidade, com uma balança.
- **Formação:** o logo, o estado, o curso e uma barra contínua com a **porcentagem** (PUC 50%,
  SENAC 100%). Nada de períodos à vista.
- **Entrada:** cada bloco chega da profundidade (desfoque e escala) quando aparece na tela.

## Restrições

- **Paleta e tipo:** monocromática, traço de 1px, IBM Plex Mono, tokens de `reset.css`, chanfro
  conforme `direcao-visual.md`.
- **Itálico de verdade:** o `index.html` passa a pedir a face itálica 400 da IBM Plex Mono. Sem
  ela, o itálico dos defeitos sairia como inclinação falsa.
- **Textos em pt e en,** paralelos (`npm run check:i18n`). Os de en são traduções.
- **Movimento reduzido:** ícones cheios no nível final, selos parados, entradas sem transição.
- **Fora de cena:** a regra de pausa de `.bloco` não basta para animações com shorthand (ver a
  Esteira). As animações infinitas novas (onda, bolhas, selos, ponto "hoje") pausam com
  `data-ativo` ausente.
- **Celular:** uma coluna, atributos dois por dois, selos empilhados ou em fila que quebra, e nada
  de rolagem lateral.

## O que fica para quem constrói (decisões minhas)

- **Saem dos dicionários os parágrafos de Perfil, Propósito e Valores** (`sobre.secoes`). O texto
  do Lucas fica no git. Os traços, a frase e os valores novos entram em chaves próprias.
- **A data de nascimento entra como dado** (`shared.json`, `2005-07-07`), para o nível e o XP
  saírem da conta. O "7 Jul, 2005" do dicionário continua sendo o texto exibido.
- **O progresso da formação vira porcentagem na tela**, a partir de `progresso.feito/total` (ou 100
  quando concluído). O dado continua como está.
- **O componente:** `AboutSection` vira o Pôster. Ficha, selos e formação ficam em arquivos
  próprios na pasta do Sobre. Os ícones de líquido vão num componente só, com a forma de recorte de
  cada atributo.
- **O retrato atual** (`PortraitCard`, com a inclinação) continua, só com a moldura deslocada.

## Pendente do Lucas

- **Os níveis dos atributos são de brincadeira:** conferir se as proporções estão como ele quer.
- **As traduções em inglês** dos traços, da frase e dos defeitos saem de mim; ele revisa.
