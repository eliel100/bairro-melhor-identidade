# Fontes da identidade de exemplo

Consulta feita em 12/11/2026. Do IFSul, a identidade de exemplo usa só **valores** (cores e família tipográfica). O logotipo, a assinatura e os arquivos de marca do IFSul não estão neste repositório: a marca pertence ao IFSul e se usa a partir dos arquivos oficiais, conforme as regras do próprio IFSul. A marca do exemplo é a do Baia Harness ([marca.md](marca.md)), e as fontes embutidas estão na seção "Fontes embutidas", abaixo.

## Fontes oficiais

1. **Manual de aplicação da marca IFSul**, versão 01 (arquivo "Manual de aplicação da marca IFSul DEZ23", PDF de 13/11/2023). Instituto Federal Sul-rio-grandense.
   Baixado do banco de arquivos de identidade visual do IFSul: <https://www.ifsul.edu.br/identidade-visual-banco-de-arquivos> (item "Manual de aplicação da marca IFSul": <https://www.ifsul.edu.br/identidade-visual-banco-de-arquivos/item/3002-manual-de-aplicacao-da-marca-ifsul>).
   - p. 24, "Cores": verde R50 G160 B65, HEX #2f9e41, C75 M0 Y100 K15, Pantone 362 C; vermelho R200 G25 B30, HEX #cd191e, C0 M100 Y100 K15, Pantone 187 C; preto R0 G0 B0, HEX #000000, Pantone Process Black C.
   - p. 26, "Tipografia": família Open Sans, bold e regular na marca; a família inteira (light a extrabold) pode ser usada em textos complementares.
2. **Manual de Aplicação da Marca Instituto Federal**, edição 2015, Secretaria de Educação Profissional e Tecnológica do MEC: <https://redefederal.mec.gov.br/images/pdf/manual.pdf>. Seções "Cores" e "Tipografia" (p. 15 e 16 do sumário): os mesmos valores e a mesma família do manual do IFSul. O manual do IFSul segue o da Rede Federal.

**Onde baixar a marca oficial:** no mesmo banco de arquivos do IFSul (marca em vetor, PDF e Corel; assinaturas setoriais; pacote por câmpus). A mesma página lista a Instrução Normativa nº 15, de 15/10/2024, com as diretrizes de uso da marca; ela não foi lida para este modelo, e quem for usar a marca deve lê-la.

## Valor a valor

| Token | Valor | Origem |
|---|---|---|
| `cor.verde.500` | `#2f9e41` | Oficial (IFSul p. 24; MEC 2015) |
| `cor.vermelho.500` | `#cd191e` | Oficial (IFSul p. 24; MEC 2015) |
| `cor.preto` | `#000000` | Oficial (IFSul p. 24; MEC 2015) |
| `cor.branco` | `#ffffff` | Do manual (versões negativas da marca), sem especificação própria |
| `cor.verde.*`, `cor.vermelho.*` fora do 500 | derivados | Escolha do modelo: mistura do oficial com branco ou preto |
| `cor.amarelo.*`, `cor.azul.*`, `cor.cinza.*` | | Escolha do modelo: o manual não define cores de aviso, informação, foco nem cinzas |
| `cor.baio.*` | âncora `#ad8146` | Escolha do modelo: o pelo da mascote; o manual não define marrom (decisão 35) |
| `fonte.familia.base` | Open Sans e a pilha do sistema | Open Sans: oficial (IFSul p. 26). Pilha de reserva: escolha do modelo |
| `fonte.peso.regular`, `fonte.peso.bold` | 400, 700 | Oficial: regular e bold, os pesos da marca (IFSul p. 26) |
| `fonte.peso.semibold` | 600 | Escolha do modelo, dentro da família que o manual libera para textos complementares (IFSul p. 26) |
| `fonte.familia.mono` | Source Code Pro e a pilha do sistema | Escolha do modelo: o manual não define monoespaçada (decisão 23) |
| `fonte.tamanho.*`, `fonte.altura-linha.*`, `espaco.*`, `raio.*`, `sombra.*` | | Escolha do modelo: o manual não define |
| todos os semânticos | | Escolha do modelo, conferida pelo teste de contraste |

## Divergência no próprio manual

Os dois manuais dão RGB e HEX que não coincidem: R50 G160 B65 seria `#32a041`, e R200 G25 B30 seria `#c8191e`. O modelo usa o **HEX** escrito no manual (`#2f9e41` e `#cd191e`), porque é o formato que a web consome, e registra a diferença aqui. A diferença é pequena (no máximo 5 unidades num canal) e não aparece a olho nu.

## Fontes embutidas

Consulta feita em 27/11/2026. As fontes de `dist/fontes/` vêm de dois repositórios, cada um num commit fixado, baixadas e preparadas por `node ferramentas/vendorizar-fontes.mjs` (decisão 26). O `dist/fontes/LEIA-ME.md` traz a tabela arquivo a arquivo.

| Família | Origem | Em `dist/fontes/` | Licença |
|---|---|---|---|
| Open Sans | github.com/google/fonts, commit `5026800714d07231937d92eb4cceabf06e05d74e` (o `main` daquela data), arquivo `ofl/opensans/OpenSans[wdth,wght].ttf` | instâncias 400, 600 e 700, com `wdth=100`, em subconjunto latino | SIL Open Font License 1.1, "Copyright 2020 The Open Sans Project Authors" (`dist/fontes/OFL-open-sans.txt`, de `ofl/opensans/OFL.txt`) |
| Source Code Pro | github.com/adobe-fonts/source-code-pro, o repositório da Adobe, commit `803b7e23ec97ae58b6232ea76519a76d428ba268` (o ramo `release` daquela data), arquivo `WOFF2/VF/SourceCodeVF-Upright.ttf.woff2` | o arquivo da Adobe, byte a byte, em `source-code-pro.woff2` (90.124 bytes, sha256 `d95dc751b4d82141259f5c00c9838addaadd3b4eac30dd7db4a0da4921d77792`) | SIL Open Font License 1.1, "© 2023 Adobe", com o nome reservado "Source" (`dist/fontes/OFL-source-code-pro.txt`: o `LICENSE.md` do mesmo commit, byte a byte, sha256 `7c940e28a5388e9bba866cf0e408edda45fe0899ba98665b8f6ab31dc5e4b8ff`) |

**Open Sans:** cada WOFF2 é a instância estática do peso, com o subconjunto latino (o ASCII, o Latin-1 com as letras do português e a pontuação comum). A OFL permite embutir e redistribuir a fonte com o software, desde que a licença vá junto, e permite modificá-la. A Open Sans não declara nome reservado: a versão modificada pode manter o nome.

**Source Code Pro:** a OFL dela reserva o nome "Source", e uma versão modificada não pode usá-lo (a definição de "Modified Version" e a condição 3, em `dist/fontes/OFL-source-code-pro.txt`, o texto que vale). O OFL-FAQ (versão 1.1-update8, consultada em 27/11/2026, <https://openfontlicense.org/ofl-faq/>) diz, no item 2.6, que tirar partes da fonte servida na web, glifos ou recursos não usados, é modificação; no item 2.2.1, que uma versão WOFF de uma fonte OFL pode manter o nome só se os dados da fonte original ficarem iguais, salvo a compressão do WOFF, e os metadados forem os da original; no item 2.2.2, que nem toda ferramenta de conversão cumpre isso. Por isso o arquivo não é conversão nossa: `dist/fontes/source-code-pro.woff2` é o WOFF2 variável que a própria Adobe publica no repositório dela, copiado byte a byte, sem instância, sem subconjunto e sem passar pelo fontTools; só o nome do arquivo é nosso. Distribuído pelo detentor do copyright, ele é a versão original, e o uso do nome reservado não depende de provar que uma conversão não perdeu nada. É a variável vertical (não a itálica), versão 1.026, com contorno TrueType (`glyf` e `gvar`, a forma de fonte variável com mais suporte nos navegadores) e o eixo `wght` de 200 a 900, a faixa do `font-weight` do `fontes.css`. O `teste/fontes.test.mjs` confere o sha256 e o id do git do arquivo (`fa87db30cd176c10c945754a50f9b1353eb1a122`, o que o `git ls-tree` do repositório da Adobe mostra no commit fixado), o sha256 da licença, e lê a faixa do `fvar`; com o cache do download, confere também que os dois são os baixados. O arquivo tem 88,0 KB (antes, a nossa conversão da fonte do google/fonts tinha 95,6 KB).

Os contornos e o `gvar` do arquivo da Adobe são os da fonte do google/fonts que ia antes, glifo a glifo. Mudam os campos de métrica vertical do `OS/2`, não a métrica que o navegador usa: a do google/fonts ligava o bit `USE_TYPO_METRICS`, e o navegador lia o `sTypoAscender` e o `sTypoDescender` (984 e −273); a da Adobe não o liga, e o navegador lê o `hhea` (984 e −273; no Windows, o `usWinAscent` e o `usWinDescent`, 984 e 273, os mesmos números). O `hhea` das duas é o mesmo (984 e −273).

**O atlas da marca:** a palavra do logotipo e a sigla usam o contorno das duas fontes, extraído para `marca/fonte/glifos.json` (decisão 21). O atlas é obra derivada das fontes sob a OFL: leva, palavra por palavra, o aviso de copyright de cada uma, diz que é distribuído sob a SIL Open Font License 1.1, cujo texto está em `dist/fontes/`, e não usa o nome reservado; nele, a monoespaçada é a chave neutra `mono-600` (`marca/fonte/LEIA-ME.md`). O contorno da sigla vem da instância 600 da monoespaçada, tirada em memória só durante a extração, e é o mesmo de antes, unidade por unidade.

A aplicação copia `dist/fontes/` com o `dist/fontes.css` (os caminhos são relativos a ele), ou fica com a pilha do sistema, que continua no fim de cada família.

## Normas e formato

- Design Tokens Format Module 2025.10, Design Tokens Community Group: <https://www.designtokens.org/tr/2025.10/format/>.
- WCAG 2.2, critérios 1.4.3 (contraste mínimo, 4,5:1 para texto) e 1.4.11 (contraste de elementos não textuais, 3:1): <https://www.w3.org/TR/WCAG22/>.
