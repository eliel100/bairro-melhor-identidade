# A marca Baia Harness

O exemplo deste modelo traz uma marca própria, a do Baia Harness, nas cores e na fonte do manual do IFSul. O logotipo do IFSul não está aqui (é marca da instituição; veja [fontes.md](fontes.md)). Este documento conta de onde vem o nome, diz como a marca é construída, o que se gera dela e como trocá-la.

## O nome e a mascote

Baia Harness é a marca do harness da disciplina de Programação Agêntica ([agent-harness](https://github.com/elderbernardiifsul/agent-harness)), um agent harness para equipes de agentes de código. Lê-se "BAI-a", como em "baia" de cavalo, não "Baía".

A palavra "baia" junta três sentidos:

- **o pelo:** no Rio Grande do Sul, baio (baia, no feminino) é o animal de pelo pardo, como o leão baio, nome gaúcho do puma;
- **o lugar:** baia é o compartimento onde cada animal fica, e dá a ideia de organização e controle, o que o harness faz com as sessões de agente;
- **o fim da palavra:** termina em "ia".

A mascote é a Baia, uma puma programadora que segura as rédeas dos agentes para que sigam as determinações e cheguem aos objetivos. Ela é personagem; o sinal da marca continua o símbolo Gabarito, descrito abaixo.

A Baia é do IFSul – Câmpus Passo Fundo, onde a disciplina acontece. A lembrança fica nesta história: o logotipo do IFSul não entra na marca.

O nome anterior, Agent Harness, saiu porque colide com a marca registrada HARNESS, de uma empresa de software, e porque *agent harness* é termo técnico genérico; o termo continua na descrição, dizendo o que o projeto é.

## Conceito: o gabarito

Em engenharia, *harness* é também o gabarito de teste: a moldura que prende a peça para que ela seja medida sem se mexer. Quatro cantos seguram uma peça; a forma da peça diz quem trabalha; a moldura só se fecha quando uma trava recusa. É o princípio do harness desenhado: os cantos sugerem e registram, e só a trava fecha.

## Construção

Grade 16 × 16 (`viewBox="0 0 16 16"`), coordenadas inteiras, margem 1. As partes ficam em `marca/fonte/`, um caminho por arquivo, escritas à mão:

| Parte | Arquivo | Caminho |
|---|---|---|
| quatro cantos em L, braço 5 e traço 2 | `cantos.svg` | `M1 1h5v2H3v3H1z` e os três espelhos, até 15 |
| a peça "pessoa": quadrado de 5 a 11 | `pessoa.svg` | `M5 5h6v6H5z` |
| a peça "agente": losango (8,4), (12,8), (8,12), (4,8) | `agente.svg` | `M8 4l4 4-4 4-4-4z` |
| a moldura de trava: contorno fechado de traço 2, de 1 a 15 | `moldura.svg` | `M1 1h14v14H1z M3 3v10h10V3z` (par-ímpar) |
| o colchete da sigla: a moldura alongada | `colchetes.svg` | `M1 1h5v2H3v10h3v2H1z`; o direito é o espelho |

## Estados

| Estado | Forma | Cor (token) | Arquivo |
|---|---|---|---|
| livre | só os cantos | `simbolo.cor` | `simbolo-livre.svg` |
| pessoa (o padrão, o do logotipo) | cantos e quadrado | `simbolo.cor` | `simbolo.svg` |
| agente | cantos e losango | cantos `simbolo.cor`, losango `simbolo.agente` | `simbolo-agente.svg` |
| trava recusou | moldura e quadrado | moldura `simbolo.trava`, quadrado `simbolo.cor` | `simbolo-trava.svg` |

Os quatro estados se distinguem pela forma, também em uma cor. A cor só reforça: azul contra verde dá 1,29:1, e vermelho contra verde, 1,22:1; o losango é separado dos cantos pelo fundo e é julgado contra o fundo. Cada estado sai em cor (tema claro), `-negativo` (cores do tema escuro) e `-mono` (`currentColor`). O símbolo não tem fundo: o fundo é de quem o usa.

As partes têm nome, para o CSS de quem põe o SVG inline (o livro, por exemplo) destacar ou animar uma delas sem depender da ordem dos caminhos: a peça central (quadrado ou losango) leva `class="ah-peca"`, e os cantos ou a moldura da trava levam `class="ah-moldura"`. Vale em todo `simbolo*.svg`, nas três variantes, e no símbolo dentro de cada `logotipo*.svg`; o teste confere parte a parte.

## Sigla e logotipo

- **Sigla** `[ah]`: os colchetes em volta de `ah` na Source Code Pro Semibold, a 11 unidades na altura 16, centrada na horizontal. A linha de base é fixa: a altura das maiúsculas fica centrada em 8, o meio dos colchetes, e não a caixa da tinta; assim uma sigla com descendente (`ag`) fica na mesma linha de base que uma sem ele (`ah`). A largura é 14 mais a largura das letras, arredondada para cima. Arquivos: `sigla.svg`, `sigla-negativo.svg`, `sigla-mono.svg`. Usos: selo no README, cabeçalho no terminal, marca de extensão.
- **Logotipo**: o símbolo (estado pessoa) à esquerda e o nome em Open Sans Bold 700, espacamento −0,01 em, numa linha. Tudo se mede na tinta do símbolo, de 1 a 15 na grade (14/16 da caixa), e não na caixa de 16, que tem uma unidade vazia em volta:
  - a tinta do símbolo mede 1,25 vez a altura das maiúsculas e fica centrada nelas;
  - o espaço entre a tinta do símbolo e a tinta da primeira letra é metade da largura da tinta do símbolo;
  - a margem do `viewBox` é a mesma nos quatro lados, uma unidade da grade do símbolo (1/14 da tinta);
  - a altura não depende do nome: em cima, a margem conta da tinta do símbolo; embaixo, do descendente mais baixo do atlas, mesmo num nome sem descendente. Só a largura muda com o nome (da última letra). Exceção: uma letra que passa do topo do símbolo (as maiúsculas acentuadas, na Open Sans) leva o topo ao glifo mais alto do atlas, para o acento não ser cortado; todo nome com ela tem essa outra altura.

  O teste confere as três razões e a altura fixa no `viewBox` e no `transform` gerados. A palavra fica em `texto.principal`. Arquivos: `logotipo.svg`, `logotipo-negativo.svg`, `logotipo-mono.svg`. Os parâmetros ficam em `marca/marca.json`; o nome, em `identidade.config.json`.
- **Respiro**: em volta do símbolo e do logotipo, livre de outro elemento, no mínimo a largura de um braço de canto: 5 unidades da grade, cerca de um terço do símbolo.
- **Redução mínima**: o símbolo e o favicon, 16 px; o logotipo, 24 px de altura.

A palavra e a sigla são compostas em Node a partir de `marca/fonte/glifos.json`, o atlas com o contorno, o avanço, a caixa e o kerning de cada caractere (o ASCII e as letras acentuadas do português) das duas fontes. Caractere fora do atlas faz o gerador parar e dizer qual é. O atlas é obra derivada das fontes, sob a SIL Open Font License 1.1, com os avisos de copyright delas ([`marca/fonte/LEIA-ME.md`](../marca/fonte/LEIA-ME.md)).

## Ícones

| Arquivo | Construção |
|---|---|
| `icone.svg` ("any") | grade 32: ladrilho de 32 com `rx 7` em `simbolo.cor` do tema claro; o símbolo em `cor.branco` com `translate(6 6) scale(1.25)` |
| `icone-maskable.svg` | o mesmo, com o ladrilho sangrado (sem `rx`): a plataforma recorta. O canto mais distante do símbolo fica a 12,37 do centro, dentro do círculo de 80 % do lado (raio 12,8), a zona segura |
| `icone-mono.svg` | o ladrilho em `currentColor`, com o símbolo vazado por máscara (`purpose: monochrome`) |
| `favicon.svg` | grade nativa 16: ladrilho de 16 com `rx 1.5` e o símbolo nas coordenadas inteiras, nítido a 16 px |

O símbolo branco sobre o ladrilho dá 6,83:1. Os PNG (`icone-180.png`, o apple-touch, do maskable; `icone-192.png` e `icone-512.png`; `icone-maskable-512.png`) e o `favicon.ico` (16, 32 e 48) são feitos por `node ferramentas/rasterizar.mjs` (decisão 22).

## Cores e contraste

Só tokens, nunca hex num gerador (o teste confere o código-fonte). O critério é o de objeto gráfico, 3:1 (WCAG 1.4.11), sobre `fundo.base`, `fundo.elevado` e `fundo.sutil` dos dois temas, conferido pelo teste de contraste. O verde oficial `#2f9e41` dá 3,01:1 sobre `fundo.sutil` e por isso não é a cor do símbolo: ela é o `verde.700` no claro e o `verde.400` no escuro.

## Usos errados

- O símbolo nunca leva círculo, nunca repete quadrados em grade e nunca aparece ao lado da assinatura do IFSul como se fosse parte dela (a assinatura é uma grade de quadrados verdes com um círculo vermelho).
- A palavra não usa dois pesos: lembraria a assinatura institucional.
- Não mude a cor de uma parte do símbolo fora dos tokens, nem a distinga de outra só pela cor.
- Não deforme nem gire o símbolo; não acrescente contorno nem sombra.

## A mascote

A Baia é personagem, não sinal da marca: o sinal é o símbolo. A cabeça dela fica nos cantos do Gabarito e muda com o estado do harness, como a peça do símbolo.

| Estado | Quando | Olhos | Orelhas | Boca | Nariz | Moldura | Arquivo |
|---|---|---|---|---|---|---|---|
| neutra | em repouso | círculos escuros com brilho | em pé | "ω" | `mascote.nariz.repouso` | cantos, `simbolo.cor` | `mascote-cabeca-neutra.svg` |
| atenta | um agente trabalhando | esclera clara, pupila e brilho | erguidas e abertas | "ω" | `mascote.nariz.agente` | cantos, `simbolo.cor` | `mascote-cabeca-atenta.svg` |
| firme | uma trava recusou | o círculo da neutra com o alto reto, e o brilho | em pé | reta | `mascote.tinta` | moldura fechada, `simbolo.trava` | `mascote-cabeca-firme.svg` |

Como no símbolo, o estado se lê pela forma (olhos, orelhas, boca e moldura), também em uma cor; a cor do nariz só reforça.

**Construção.** Grade 64 (`viewBox="0 0 64 64"`, 4 × a grade 16 do símbolo), escrita à mão em `marca/fonte/mascote/`, sem texto e sem fonte. Na fonte, cada cor é `currentColor` com o nome do token em `data-token`, e `geradores/mascote.mjs` troca uma pelo valor do outro em cada tema (decisão 35). Saem em `dist/marca/`:

- as três cabeças em cor (tema claro) e `-negativo` (tema escuro);
- `mascote-cabeca-mono.svg`: a neutra em `currentColor`, com o interior das orelhas, o focinho e os olhos vazados por máscara;
- `mascote-bancada.svg` e `mascote-bancada-negativo.svg`: a cabeça neutra, sem os cantos, sobre o corpo sentado atrás do notebook, com a cauda em L, de ponta escura dentro do contorno do pelo (a silhueta é sempre o pelo, que tem 3:1 contra os fundos), e o Gabarito na tampa.

Os IDs levam o prefixo `ah-mascote-`, e as partes, classes próprias (`ah-mascote-moldura`, `ah-mascote-rosto`, `ah-mascote-focinho`, `ah-mascote-nariz`, `ah-mascote-boca`, `ah-mascote-olhos`, `ah-mascote-corpo`): o CSS que mexe em `ah-peca` e `ah-moldura` do símbolo não pega a mascote.

**Cores.** O pelo é a família `cor.baio`, o baio dos gaúchos (escolha do modelo: o manual não tem marrom), e a mascote só usa os tokens `mascote.*` e, nos cantos e na moldura, `simbolo.cor` e `simbolo.trava`. O focinho e os dois narizes coloridos têm o mesmo valor nos dois temas, porque o nariz se mede contra o focinho. O que dá forma é objeto gráfico, a 3:1, conferido pelo teste de contraste: o pelo e o notebook contra os três fundos, o nariz dos três estados contra o focinho, os olhos contra o pelo e o selo contra o notebook. A ponta escura da cauda fica dentro do contorno do pelo: no escuro, a `mascote.tinta` é a cor do fundo. O focinho fica dentro do pelo e não se mede contra o fundo (no escuro, focinho e pelo dão 2,34:1). O interior das orelhas e as manchas dos bigodes (`mascote.sombra`) são decorativos.

**No terminal.** `marca/fonte/mascote/cabeca.txt` é a cabeça em 12 linhas de até 34 colunas, só ASCII, para a abertura do harness; cada linha é o espelho dela mesma, e o teste confere. Fica no repositório como referência e não vai para `dist/`. Numa fonte com ligaduras (a JetBrains Mono, por exemplo), `<>` e `/\` podem sair unidos.

Uso:

- A mascote nunca é favicon, ícone de aplicação, símbolo nem parte do logotipo ou da sigla.
- **Respiro:** os cantos da cabeça a aproximam do símbolo. Entre a mascote e o logotipo ou o símbolo, deixe no mínimo o respiro do logotipo: 5 unidades da grade do símbolo (um braço de canto), no tamanho em que o logotipo está.
- O estado é verdadeiro: a atenta só com um agente trabalhando, a firme só quando uma trava recusou.
- Não mude uma cor fora dos tokens, não pinte o nariz com a cor de outro estado, não deforme nem gire a mascote.
- Em uma cor, use `mascote-cabeca-mono.svg` inline, como o símbolo mono: `currentColor` não atravessa `<img>`.

## Trocar a marca

O que pede só Node (`npm run gerar`, `npm test`):

- o nome: `nome` em `identidade.config.json`. O logotipo se recompõe com o atlas. Dois testes prendem o nome: o logotipo e o título de cada SVG da marca seguem o `identidade.config.json`, e o nome nunca é o da instituição do manual;
- a sigla e as proporções do logotipo: `marca/marca.json`;
- as cores: os tokens `simbolo.*` (e os primitivos que eles apontam);
- o símbolo: os caminhos em `marca/fonte/`, na grade 16, com coordenadas inteiras. Os testes que pinam os caminhos do Gabarito mudam junto, porque são da marca de exemplo;
- a mascote: redesenhe `marca/fonte/mascote/` com as mesmas regras (grade 64, `currentColor` e `data-token`), ou apague-a ([trocar-a-identidade.md](trocar-a-identidade.md), passo 8).

O que pede ferramenta de sistema (opcional; os arquivos commitados continuam valendo):

- os PNG e o ICO, depois de mudar um ícone: `node ferramentas/rasterizar.mjs`. Sem rodar, o `npm test` e o `gerar --conferir` avisam que o PNG ou o ICO está desatualizado; só a release da tag recusa;
- outra fonte da palavra ou da sigla: vendorizar a fonte (`ferramentas/vendorizar-fontes.mjs`, com a lista em `geradores/fontes.mjs`) e extrair o atlas de novo (`python3 ferramentas/extrair-glifos.py`).
