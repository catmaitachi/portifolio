# Linha de base — antes do motor genérico (01/12/2026)

Painel do app, dev, régua presa em `baixo` (localStorage), `__banner.info()` e `__banner.luz()` depois de 3,5 s.

| Cena | Tamanho | calls | triângulos | luz |
|---|---|---|---|---|
| `/banner/?debug` (traço padrão) | 1440×900 | 48 | 207136 | 0,1029 |
| `/banner/?hora=noite&debug` | 1440×900 | 49 | 207142 | 0,0809 |
| `/banner/?arte=nenhum&debug` | 1440×900 | 49 | 207138 | 0,4269 |
| `/banner/?arte=nenhum&debug` | 390×844 | 49 | 207138 | 0,4031 |

A luz varia um pouco entre leituras (céu e estrelas animados): 0,1030 e 0,1029 na mesma cena.
Rodapé: `portfolio.qualidade = 1`, rolado até o fim da Identidade (`rodape-fim-1440.jpg`).
