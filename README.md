# agent-harness-identidade

Repositório-modelo de identidade visual. Resolve uma dor: a aplicação copia cor à mão, não sabe qual versão da identidade usa e não percebe quando alguém edita um arquivo gerado. Aqui a identidade é feita de tokens de design, geradores, testes, CI e versão por tag, e uma ferramenta a leva para a aplicação travada numa versão.

<picture><source media="(prefers-color-scheme: dark)" srcset="dist/marca/mascote-cabeca-neutra-negativo.svg"><img src="dist/marca/mascote-cabeca-neutra.svg" alt="A Baia, mascote do Baia Harness: cabeça de puma nos cantos do símbolo" width="112" align="right"></picture>

O exemplo é a identidade do Baia Harness, um agent harness para equipes de agentes de código: o símbolo "Gabarito" e a palavra são do próprio projeto, e as cores e a tipografia vêm do manual de aplicação da marca do IFSul. O logotipo do IFSul não está aqui. Feito para os grupos da disciplina de Programação Agêntica (IFSul), que clonam o modelo e trocam a identidade pela do seu projeto. Requer Node 22 ou mais novo; não tem dependências de npm.

O nome junta o baio dos gaúchos (o pelo pardo do leão baio, o puma) com a baia onde cada animal fica; a mascote é a Baia, uma puma programadora do IFSul – Câmpus Passo Fundo que segura as rédeas dos agentes. A história está em [docs/marca.md](docs/marca.md#o-nome-e-a-mascote).

```
tokens/        a fonte única (JSON no formato do Design Tokens Community Group)
marca/         as partes do símbolo, a mascote e o atlas de glifos da palavra (marca/fonte/), as proporções (marca.json)
clientes/      o cliente da aplicação, se houver (vazio no modelo; exemplo em exemplos/clientes/loja/)
geradores/     leem tokens/, marca/ e clientes/ e escrevem dist/; livro.mjs monta o livro da identidade
dist/          gerado e versionado: o que vai para a aplicação
ferramentas/   instalar na aplicação, conferir cores, versão pedida, e as ferramentas de sistema opcionais
livro/         os capítulos do livro da identidade (a saída, livro/dist/, fica fora do git)
docs/          desenho, decisões, versões, marca, fontes, interface, normas, passo a passo da troca
teste/         node --test
```

## Começar em 5 minutos

Crie o seu pelo botão "Use this template" do GitHub (vem sem as tags do modelo), ou clone:

```
git clone https://github.com/elderbernardiifsul/agent-harness-identidade.git identidade
cd identidade
npm test               # esquema, alias, escalas, contraste, marca, dist/ em dia, instalador ponta a ponta
npm run gerar          # reescreve dist/ a partir de tokens/, marca/ e clientes/
npm run livro          # escreve livro/dist/livro.html
```

Abra `dist/amostra.html` no navegador: paleta, tipos, espaço, raio, sombra, componentes e a tabela de contraste, com botões para os temas claro e escuro. Abra `livro/dist/livro.html`: a marca, as cores, a tipografia, os ícones, a interface e como aplicar, num arquivo só que abre sem rede.

Troque uma cor para ver o ciclo: em `tokens/semanticos/claro.json`, mude `acao.primaria.fundo` de `{cor.verde.700}` para `{cor.verde.500}`, rode `npm run gerar` e `npm test`. O teste de contraste falha e diz o par, a razão e um tom que passa:

```
contraste abaixo do mínimo no tema claro:
    acao.primaria.texto sobre acao.primaria.fundo: 3.449 < 4.5; tente {cor.verde.600} em acao.primaria.fundo: 4.849
  troque o alvo do alias em tokens/semanticos/claro.json por um tom mais distante (não baixe o mínimo)
```

Desfaça com `git checkout -- tokens dist`. (Sem o `npm run gerar`, falha também o teste que confere se `dist/` está em dia.)

## O que `dist/` contém

- `identidade.css`: as variáveis, com o tema claro em `:root` e o escuro por `prefers-color-scheme` ou `data-tema="escuro"`.
- `identidade.json` e `identidade.mjs`: os valores resolvidos, `{ primitivos, temas: { claro, escuro } }`; `identidade.d.mts`: os nomes dos tokens para o TypeScript.
- `amostra.html`: a vitrine dos tokens.
- `fontes.css` e `fontes/`: a Open Sans (400, 600, 700) e a Source Code Pro em WOFF2, com as licenças.
- `marca/`: o símbolo nos quatro estados (`simbolo-livre`, `simbolo`, `simbolo-agente`, `simbolo-trava`), cada um em cor, `-negativo` e `-mono`; o logotipo e a sigla, nas mesmas três variantes; os ícones (`icone.svg`, `icone-maskable.svg`, `icone-mono.svg`, `favicon.svg`), os PNG da instalação como aplicativo e o `favicon.ico`; a mascote Baia (`mascote-cabeca-{neutra,atenta,firme}` em cor e `-negativo`, `mascote-cabeca-mono.svg` e `mascote-bancada`).
- `clientes/<slug>/`: quando existe um cliente em `clientes/`, o `cliente.css`, o `cliente.json` e os dois logotipos dele.

Os PNG, o ICO e as fontes são feitos por ferramenta de sistema e commitados (ver "Ferramentas de sistema", abaixo). A construção da marca está em [docs/marca.md](docs/marca.md).

## Como trocar a identidade

Passo a passo em [docs/trocar-a-identidade.md](docs/trocar-a-identidade.md): o nome, as cores, a tipografia, os papéis dos dois temas, o cliente, a marca e as fontes, e o que apagar do exemplo. Nunca edite `dist/` à mão.

## Como lançar uma versão

A versão é a tag do git, `vMAIOR.MENOR.CORRECAO`; o que cada mudança pede está em [docs/versoes.md](docs/versoes.md).

```
npm test
node ferramentas/mudanca.mjs            # diz o mínimo que a mudança pede e sugere a próxima versão
git tag -a v0.3.0 -m "v0.3.0: <o que mudou>"
git push origin main v0.3.0
```

A CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) roda os testes e a geração em Linux, macOS e Windows, em todo push e PR. Numa tag `v*`, confere se a tag sobe o bastante, recusa PNG ou ICO desatualizado, monta o livro e cria a release com um zip só, `identidade-<tag>.zip`: o `dist/` inteiro, subpastas incluídas, e o `livro.html`.

## Como a aplicação consome

Na pasta da aplicação, com um clone do repositório de identidade (do grupo) ao lado:

```
node ../identidade/ferramentas/instalar.mjs . --versao v0.3.0
```

Isso copia o `dist/` da tag `v0.3.0` para `identidade/` e grava `identidade.trava.json` (versão, commit da tag, sha256 de cada arquivo). Faça commit dos dois na aplicação. A aplicação não precisa ser repositório git, e o caminho pode ser relativo ou ter espaço (entre aspas). Opções: `--destino <pasta>` (padrão `identidade`), `--origem <clone ou URL do git>` (padrão: o clone onde o instalador está; se você copiou o `instalar.mjs` para dentro da aplicação, `--origem` é obrigatório), `--forcar` (sobrescreve arquivo alterado à mão ou trava ilegível).

Uso na aplicação:

```html
<link rel="stylesheet" href="identidade/fontes.css">
<link rel="stylesheet" href="identidade/identidade.css">
<button style="background: var(--acao-primaria-fundo); color: var(--acao-primaria-texto)">Salvar</button>
```

```js
import { temas } from './identidade/identidade.mjs';
temas.claro['texto.principal']; // '#1a1d1b'
```

Tema escuro: segue a preferência do sistema; para forçar, `<html data-tema="escuro">` (ou `"claro"`). Com cliente, carregue `identidade/clientes/<slug>/cliente.css` depois do `identidade.css`.

Atualizar: o mesmo comando com a nova tag. Ele recusa se alguém editou os arquivos da identidade na aplicação; a mudança tem de ir para os tokens do repositório de identidade.

Na CI da aplicação, para falhar se a identidade estiver fora da versão travada ou com arquivo alterado à mão:

```yaml
- run: git clone --quiet --depth 1 --branch v0.3.0 <url do repositório de identidade> "$RUNNER_TEMP/identidade"
- run: node "$RUNNER_TEMP/identidade/ferramentas/instalar.mjs" . --conferir --versao v0.3.0
```

O `--conferir` sai com 1 se falta, sobra ou mudou um arquivo, se a trava não corresponde à tag (trava mexida à mão ou tag movida) ou se a versão travada não é a do `--versao`.

Cor escrita à mão no código da aplicação, fora dos tokens:

```
node ../identidade/ferramentas/conferir-cores.mjs .
```

Sai com 1 e lista `arquivo:linha` de cada achado; o que conta como cor e como marcar uma exceção está em [docs/trocar-a-identidade.md](docs/trocar-a-identidade.md#na-aplicação-cor-só-pelos-tokens).

Com o harness ([agent-harness](https://github.com/elderbernardiifsul/agent-harness)), a extensão `identidade` faz o mesmo pelo agente: `tools/ah identidade instalar`, `conferir` e `cores` (o README do harness diz como ligá-la).

## Normas e livro

- [docs/interface.md](docs/interface.md): o papel de cada token semântico, o que a cor de ação pinta e o que nunca pinta, um destaque por tela, voz.
- [docs/normas/participacao-de-agente.md](docs/normas/participacao-de-agente.md): como marcar o que um agente sugeriu ou escreveu.
- [docs/normas/telas-de-computador.md](docs/normas/telas-de-computador.md): densidade, esqueleto da tela, estados, confirmação, cortes de largura.
- O livro (`npm run livro`) narra o conjunto e aponta para essas normas; as opções (`--rascunho`, `--pdf`) estão em [docs/trocar-a-identidade.md](docs/trocar-a-identidade.md#o-livro-da-identidade).

## O cliente de exemplo

Uma aplicação pode servir a um cliente que quer o logotipo e a cor dele na tela. O contrato e a derivação da cor por contraste estão em [clientes/LEIA-ME.md](clientes/LEIA-ME.md); o exemplo, a "Loja da Ana", em [exemplos/clientes/loja/](exemplos/clientes/loja/). O modelo publica `clientes/` vazio, para nenhum cliente inventado chegar à aplicação de ninguém.

## Identidade de exemplo

As cores (verde `#2f9e41`, vermelho `#cd191e`, preto) e a família Open Sans são do manual de aplicação da marca do IFSul; o resto é escolha do modelo, marcada como tal. Fontes, páginas e data da consulta em [docs/fontes.md](docs/fontes.md), com o endereço dos arquivos oficiais da marca do IFSul. A marca do exemplo é a do Baia Harness ([docs/marca.md](docs/marca.md)).

## Ferramentas de sistema (opcionais)

`npm test`, `npm run gerar` e a CI precisam só do Node: os arquivos feitos pelas ferramentas abaixo estão commitados e continuam valendo. Elas servem para refazê-los depois de uma troca.

| O que refaz | Comando | Precisa de |
|---|---|---|
| os PNG e o `favicon.ico` de `dist/marca/` | `node ferramentas/rasterizar.mjs` | rsvg-convert, ImageMagick ou Chromium sem janela |
| as fontes de `dist/fontes/` | `node ferramentas/vendorizar-fontes.mjs` | Python 3 com o fontTools e o brotli |
| o atlas de glifos `marca/fonte/glifos.json` | `python3 ferramentas/extrair-glifos.py` | Python 3 com o fontTools e o brotli |
| o livro em PDF | `npm run livro -- --pdf` | Chromium ou Chrome |

PNG ou ICO desatualizado (o SVG mudou e o binário não foi refeito) não falha o `npm test`: o teste fica pulado com o diagnóstico, e `node geradores/gerar.mjs --conferir` avisa e sai com 0. A release da tag recusa (`--conferir --estrito`). O teste que confere o `identidade.d.mts` com o `tsc` também fica pulado sem o TypeScript na máquina.

## Referência

- [docs/desenho.md](docs/desenho.md): as peças e o fluxo, em uma página.
- [docs/decisoes.md](docs/decisoes.md): o que foi decidido e por quê.
- [docs/versoes.md](docs/versoes.md): o que cada mudança pede de versão.
- [docs/trocar-a-identidade.md](docs/trocar-a-identidade.md): o passo a passo da troca.
- [docs/marca.md](docs/marca.md): de onde vem o nome, a construção da marca, os estados, os ícones, os usos errados e a mascote.
- [docs/fontes.md](docs/fontes.md): de onde vêm as cores, a tipografia e as fontes embutidas.
- [docs/interface.md](docs/interface.md), [docs/normas/participacao-de-agente.md](docs/normas/participacao-de-agente.md), [docs/normas/telas-de-computador.md](docs/normas/telas-de-computador.md): as normas de interface.
- [clientes/LEIA-ME.md](clientes/LEIA-ME.md): o contrato do cliente.
- [marca/fonte/LEIA-ME.md](marca/fonte/LEIA-ME.md): as partes do símbolo e a licença do atlas.
- [dist/fontes/LEIA-ME.md](dist/fontes/LEIA-ME.md): as fontes embutidas, arquivo a arquivo.
- [AGENTS.md](AGENTS.md): regras para agentes de código.

Testes: `npm test` (o mesmo que `node --test "teste/*.test.mjs"`; no Node 22, `node --test teste/` não acha os arquivos).

## Licença

- O código, os tokens, as partes do símbolo e os documentos: MIT, em [LICENSE](LICENSE).
- As fontes de `dist/fontes/`: SIL Open Font License 1.1, com o texto de cada uma ao lado (`OFL-open-sans.txt`, `OFL-source-code-pro.txt`).
- O atlas de glifos `marca/fonte/glifos.json`, obra derivada das fontes: SIL Open Font License 1.1 ([marca/fonte/LEIA-ME.md](marca/fonte/LEIA-ME.md)).
