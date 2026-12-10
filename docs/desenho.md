# Desenho

Uma página. Escrita antes do código em 12/11/2026 e atualizada em 27/11/2026 com a marca, as fontes, os clientes, as normas e o livro. As decisões e os porquês ficam em [decisoes.md](decisoes.md).

## Problema

Cada grupo da disciplina tem uma aplicação e precisa de uma identidade visual que a aplicação consuma sem copiar cores à mão. A identidade muda ao longo do semestre; a aplicação tem de saber exatamente qual versão usa e perceber quando alguém editou um arquivo gerado. Ícone, favicon e logotipo não podem ser refeitos à mão em cada projeto, o cliente da aplicação quer a cor dele com contraste, e o agente que escreve a interface precisa de regras que consiga seguir e conferir.

## Peças

```
tokens/            fonte única (JSON no formato do DTCG)
  primitivos/      valores crus: cor (escalas com a mistura em $extensions), tipografia, espaço, raio, sombra, layout, duração
  semanticos/      papéis por tema: claro.json e escuro.json, com alias para os primitivos
  pares-de-contraste.json   pares que o teste confere (WCAG AA: 4,5:1 texto, 3:1 foco e símbolo)
marca/             fonte da marca: as partes do símbolo, a mascote e o atlas de glifos (fonte/), as proporções (marca.json)
clientes/          o cliente da aplicação, clientes/<slug>/cliente.json (vazio no modelo; exemplo em exemplos/clientes/)
geradores/         leem tokens/, marca/ e clientes/ e escrevem dist/, pelo registro lib/saidas.mjs;
                   binarios.json lista o que vem de ferramenta de sistema; livro.mjs monta o livro
dist/              gerado e versionado: o que vai para a aplicação (ver Saídas)
ferramentas/       instalar.mjs (leva dist/ de uma tag para a aplicação, com trava), conferir-cores.mjs (cor à mão
                   na aplicação), mudanca.mjs (que versão a mudança pede); opcionais: rasterizar.mjs, vendorizar-fontes.mjs,
                   extrair-glifos.py
docs/normas/, docs/interface.md   as regras de tela, cada uma com o "Conferir"
livro/             capítulos do livro da identidade; a saída, livro/dist/livro.html, fica fora do git
teste/             node --test
.github/workflows/ CI em push e PR; em tag v*, release com identidade-<tag>.zip (dist/ inteiro e o livro)
```

## Fluxo

1. O grupo edita `tokens/` (e o nome em `identidade.config.json`; a marca em `marca/`; o cliente em `clientes/`).
2. `npm run gerar` reescreve `dist/`. `npm test` confere esquema, alias, ciclos, escalas, contraste, a marca, e que `dist/` corresponde ao que os geradores produzem. PNG ou ICO desatualizado só avisa; refazê-lo pede ferramenta de sistema.
3. Commit, tag `vX.Y.Z` (semver; `node ferramentas/mudanca.mjs` diz o mínimo). A CI confere a tag, recusa PNG ou ICO desatualizado, monta o livro e cria a release com um zip só, `identidade-<tag>.zip`, com o `dist/` inteiro (subpastas incluídas) e o `livro.html`.
4. Na aplicação: `node <clone do modelo>/ferramentas/instalar.mjs <pasta da aplicação> --versao vX.Y.Z` copia `dist/` daquela tag para `<aplicação>/identidade/` e grava `identidade.trava.json` (versão, commit, sha256 de cada arquivo).
5. Na CI da aplicação: o mesmo comando com `--conferir` falha se um arquivo mudou à mão, falta, sobra, ou não corresponde à tag travada; `conferir-cores.mjs` falha com cor escrita à mão fora dos tokens.

## Leitura dos tokens

- Cada token é um objeto com `$value`; `$type` vem do próprio token ou do grupo mais próximo. Sem tipo, o token é inválido.
- Alias: `{grupo.token}`. Resolve-se recursivamente; ciclo e alvo inexistente são erro com a cadeia no texto.
- Semânticos enxergam os primitivos; os dois temas precisam ter exatamente os mesmos nomes.
- Nomes: minúsculas, dígitos e hífen, sem acento (viram nomes de variável CSS); o nome CSS é o caminho unido por hífen (`cor.verde.500` → `--cor-verde-500`), e o leitor recusa colisões (`a.b-c` e `a-b.c`), então o gerador não escreve variável repetida.
- Um tom de escala que não é a âncora declara a mistura em `$extensions`, e o teste a recalcula (decisão 16).

## Saídas

- `identidade.css`: `:root` com primitivos e o tema claro; tema escuro em `@media (prefers-color-scheme: dark)` (salvo `data-tema="claro"`) e em `[data-tema="escuro"]`. Semânticos apontam para primitivos com `var()`.
- `identidade.json` e `identidade.mjs`: valores resolvidos e planos, `{ primitivos, temas: { claro, escuro } }`; `identidade.d.mts`, os nomes dos tokens para o TypeScript.
- `amostra.html`: paleta, tipos, espaço, raio, sombra, componentes básicos e a tabela de contraste, nos dois temas.
- `fontes.css` e `fontes/`: as fontes em WOFF2 e as licenças OFL ([fontes.md](fontes.md)).
- `marca/`: o símbolo nos quatro estados, o logotipo e a sigla, cada um em cor, negativo e mono; os ícones, os PNG e o `favicon.ico`; a mascote Baia (`mascote-cabeca-{neutra,atenta,firme}` em cor e `-negativo`, `mascote-cabeca-mono.svg` e `mascote-bancada`) ([marca.md](marca.md)).
- `clientes/<slug>/`: `cliente.css`, `cliente.json` e os logotipos, quando há cliente ([../clientes/LEIA-ME.md](../clientes/LEIA-ME.md)).

Geração determinística: mesma entrada, mesmos bytes (sem data, sem caminho absoluto). Os binários de ferramenta de sistema (PNG, ICO, WOFF2) são conferidos sem comparar bytes (decisão 13).

## Fora do escopo

Publicação em npm, plataformas nativas (Android/iOS), componentes prontos de um framework. A marca de terceiros (o logotipo do IFSul) fica fora do repositório: o [fontes.md](fontes.md) diz onde baixar a oficial.
