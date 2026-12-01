---
paths:
  - "src/content/**"
  - "api/**"
  - ".env.example"
---

## Pendências

- **Nada disto está publicado.** Música, Jogos, Filmes e Projetos leem `api/`, e `api/` só existe de verdade na
  Vercel: falta ligar o repositório, cadastrar as variáveis de `.env.example` e apontar o
  `luuspz.dev` para lá. O link do topo do `README` já aponta para lá, e só passa a
  resolver quando isso acontecer. Em desenvolvimento o plugin do Vite cobre isso (ver `dados.md`).
- **Girar os segredos depois de publicar.** A client secret do Spotify e a chave da Steam passaram
  por um canal de chat, então valem como comprometidas por precaução.
- **O LoL roda com a chave de desenvolvimento**, que vence a cada 24 horas; vencida, a seção mostra
  a forma com o aviso de falha. Para publicar falta a *Personal API Key* e cadastrar `RIOT_API_KEY`,
  `RIOT_ID` e `RIOT_REGIAO` na Vercel. As duas chaves de desenvolvimento passaram pelo chat.
  O site já cumpre o que a política pede (aviso legal, Riot ID inteiro, sem partida personalizada;
  ver `dados.md`). **As bordas de nível e os brasões de maestria são área cinzenta**: não vêm do
  Data Dragon, e a pergunta vai no próprio pedido; se a Riot recusar, a carta fica com o ícone e o
  nível em texto. `RIOT_ID` e `RIOT_REGIAO` também faltam no `.env.local`.
- **A biblioteca e o nível da Steam não foram vistos com a chave de verdade** (13/10/2026): a
  `STEAM_API_KEY` não está no `.env.local`, e a função foi testada com respostas simuladas. Conferir
  no preview da Vercel se o `rtime_last_played` vem.
- **`MINECRAFT_USER` falta na Vercel** (no `.env.local` já está). Sem ela o canto do Minecraft mostra
  o pedestal vazio com o aviso de falha.
- **`GITHUB_TOKEN` falta no `.env.local` e na Vercel.** Sem ele a seção Projetos mostra o estado de
  falha. Um token *fine-grained* só com leitura de repositórios públicos basta (ver `.env.example`).
- **O texto da ClinPlaY na Trajetória é rascunho**, escrito a partir do que já estava no
  dicionário: a plataforma, o papel de Scrum Master e a stack. Reescrever com o que ele quiser contar (`experiencia.lista`, nos dois dicionários). O link do
  subtítulo aponta para `https://clinplay.com`, o endereço que estava no antigo cartão de projeto:
  conferir.
- **As quatro descrições da ocupação estão vazias** (`sobre.ocupacao.areas`, nos dois dicionários), e a
  Esteira mostra o reservado. Cada uma precisa de uma prova da área (um projeto ou uma experiência
  real), escrita pelo Lucas e passada pelo `/humanizer`. As do ensaio eram rascunho.
- **Os níveis dos atributos do Perfil são de brincadeira** (`sobre.ficha.atributos[].nivel`: 75, 67,
  83 e 50): conferir se as proporções estão como o Lucas quer. **As traduções em inglês** dos
  traços, da frase da abertura, do propósito e dos valores foram escritas pelo Claude, e
  ele revisa.
- TikTok, Reddit e Dribbble estão sem `url` em `shared.json`, então aparecem como "em breve".
- **`LETTERBOXD_LIST` está no `.env.local` e falta nas variáveis da Vercel.** Sem ela lá, o bloco de
  favoritos simplesmente não aparece em produção, e a seção mostra só os vistos por último.
- **Conferir os dados das formações.** A `conclusao` do SENAC (`2022.12`) e o `progresso` da PUC
  (`4/8`) entraram como espaço reservado para a feature de hover — são dados reais sobre a vida de
  alguém e precisam ser corrigidos por quem os conhece (`formacoes.lista`, nos dois dicionários).
- **Contraste padrão abaixo do WCAG AA.** Os textos em `--tx-rotulo` (40%) e abaixo ficam entre 1,9:1
  e 3,7:1 sobre o preto. É a estética da página, e quem pede contraste ao sistema já recebe tudo acima
  de 4,5:1 (`prefers-contrast`). Subir o padrão muda o desenho da página inteira.

---

## Direção de longo prazo

Ideias já decididas, ainda não implementadas. Estão aqui e não em `secoes.md` porque descrevem o que
as seções **vão ser**, e aquele arquivo descreve o que elas são.

### Jogos divide a seção com o LoL

A Riot volta ao plano, com o perfil, as maestrias e as últimas partidas do League of Legends
embaixo da Steam. A chave de desenvolvimento expira a cada 24 horas, então isso pede uma chave
aprovada pela Riot, e não um contorno.

A divisão, o desenho e a função já existem (ver `secoes.md` e `dados.md`). Falta a *Personal API
Key*, pedida pelo Lucas no portal da Riot, e as três variáveis na Vercel.

O `PerfilExterno` de hoje é um por seção (o da Steam), e uma seção com três serviços quebra essa
premissa: o LoL e o Minecraft ainda não têm link para o perfil. Desde 14/10/2026 o da Steam fecha a
linha do título da Steam, e não a da seção; o LoL e o Minecraft teriam o deles no mesmo lugar, na
linha do título de cada um.
