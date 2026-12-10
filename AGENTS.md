# AGENTS.md

Repositório de identidade visual: tokens de design e marca → geradores → `dist/` → aplicação por tag. Node 22+, ESM `.mjs`, sem dependências de npm, testes com `node:test`. Português direto, com acentuação, em código, mensagens e documentos (nomes de token e de arquivo sem acento). Exemplos inventados (a loja de Ana Souza), nunca dados de gente real.

## Regras

1. **Os tokens são a fonte.** Toda mudança de cor, tipo, espaço, raio, sombra, layout ou duração é feita em `tokens/`. O nome da marca fica em `identidade.config.json`; um cliente, em `clientes/<slug>/cliente.json` (contrato em `clientes/LEIA-ME.md`). Semânticos (`tokens/semanticos/`) apontam para primitivos por alias `{grupo.token}`; os temas `claro` e `escuro` têm os mesmos nomes. Um tom novo de escala declara a mistura em `$extensions`, na chave `io.github.elderbernardiifsul`, objeto `mistura` (`{ "base", "com", "proporcao" }`, decisão 16), e o teste a recalcula.
2. **Nunca edite `dist/` à mão.** Rode `npm run gerar` e faça commit de `tokens/` e `dist/` juntos. PNG ou ICO desatualizado não falha o `npm test`: refaça-o com a ferramenta que `geradores/binarios.json` indica antes de lançar a versão, porque a release recusa.
3. **Rode `npm test` antes de dizer que terminou**, e mostre a saída. Contraste abaixo do mínimo se resolve trocando o alvo do alias (o teste que falha sugere um tom), não baixando o mínimo em `tokens/pares-de-contraste.json`.
4. **Token novo com `texto` no nome entra em `tokens/pares-de-contraste.json`.**
5. **Versão só por tag** `vMAIOR.MENOR.CORRECAO` ([docs/versoes.md](docs/versoes.md)). Use `node ferramentas/mudanca.mjs` para saber o mínimo. Não mova nem apague tag publicada.
6. **Não traga marca de terceiro** (o logotipo do IFSul, por exemplo); a marca do projeto mora em `marca/`, e o símbolo e a palavra saem de `marca/fonte/`. Valores oficiais citam a fonte no `$description` e em `docs/fontes.md`.
7. Decisão nova vai para `docs/decisoes.md`, com o porquê.
8. **Interface segue [docs/interface.md](docs/interface.md) e [docs/normas/](docs/normas/).** Token que a norma cita existe; regra nova vai para a norma, e o livro só aponta para ela.

## Mapa

- `geradores/gerar.mjs`: o comando (`npm run gerar`; `--conferir` não escreve e sai com 1 se `dist/` não corresponde; `--estrito` também recusa PNG ou ICO desatualizado).
- `geradores/lib/saidas.mjs`: o registro do que vai para `dist/` (cada peça é uma linha de `GERADORES`). `geradores/binarios.json`: os arquivos de `dist/` feitos por ferramenta de sistema (PNG, ICO, WOFF2, licenças), que o teste confere sem comparar bytes.
- `geradores/lib/tokens.mjs`: esquema DTCG, alias, ciclos e as escalas (`conferirEscalas`). `carregar.mjs`: leitura do disco. `gerar.mjs`: CSS, JSON, módulo e `.d.mts`. `amostra.mjs`: a página. `cor.mjs`: contraste e mistura. `formato.mjs`: valor em texto CSS.
- `geradores/marca.mjs`: símbolo, logotipo, sigla e ícones em `dist/marca/`, a partir de `marca/fonte/` e `marca/marca.json` (`docs/marca.md`).
- `geradores/mascote.mjs`: a mascote Baia em `dist/marca/mascote-*.svg`, a partir de `marca/fonte/mascote/`, com cada `data-token` trocado pelo valor do token no tema (`docs/marca.md`, "A mascote").
- `geradores/fontes.mjs`: a lista das fontes (um lugar só) e o `dist/fontes.css`.
- `geradores/clientes.mjs`: o cliente na aplicação, em `dist/clientes/<slug>/` (contrato em `clientes/LEIA-ME.md`, exemplo em `exemplos/clientes/loja/`).
- `geradores/livro.mjs`: `npm run livro`, o livro autocontido em `livro/dist/livro.html` (fora do git), a partir de `livro/capitulos/`.
- `ferramentas/instalar.mjs`: instalar e `--conferir` na aplicação. `ferramentas/conferir-cores.mjs`: cor escrita à mão na aplicação. Os dois são arquivo único, sem importar nada do repositório.
- `ferramentas/mudanca.mjs`: que versão a mudança pede, nos tokens e nos arquivos de `dist/`.
- Ferramentas de sistema, opcionais: `ferramentas/rasterizar.mjs` (PNG e ICO), `ferramentas/vendorizar-fontes.mjs` (WOFF2 e licenças), `ferramentas/extrair-glifos.py` (o atlas `marca/fonte/glifos.json`; não edite o atlas à mão).
- `docs/interface.md` e `docs/normas/`: as regras de tela, cada uma com o "Conferir".
- `teste/`: um arquivo por peça; `teste/apoio/modelo.mjs` monta um modelo temporário com tags e a aplicação fictícia `loja`.
