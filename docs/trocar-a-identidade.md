# Trocar a identidade: passo a passo para o grupo

O modelo vem com uma identidade de exemplo: a marca Baia Harness, nas cores e na fonte do manual do IFSul. Siga na ordem; cada passo termina com um comando que diz se deu certo.

## 1. Clonar e rodar uma vez

```
git clone <url do modelo> identidade
cd identidade
npm test
```

Precisa do Node 22 ou mais novo. Não há `npm install`: o modelo não tem dependências. Abra `dist/amostra.html` no navegador para ver o ponto de partida.

Crie o repositório do grupo (GitHub) e aponte o `origin` para ele (`git remote set-url origin <url do grupo>`). Apague as tags que vieram do modelo, porque as versões do grupo começam do zero e a ferramenta de versão compara com a última tag:

```
git tag -l 'v*' | xargs git tag -d                     # bash, Git Bash, macOS
git tag -l "v*" | ForEach-Object { git tag -d $_ }    # PowerShell
```

(Criar pelo botão "Use this template" do GitHub já vem sem tags.)

## 2. Dar nome

Em `identidade.config.json`, troque `nome` e `descricao`. O nome aparece no cabeçalho do CSS, na amostra, no logotipo, no título de cada SVG da marca e na capa do livro.

## 3. Trocar as cores primitivas

Em `tokens/primitivos/cor.json`:

- Troque o `$value` da âncora de cada família: o tom que não declara mistura (no exemplo, o `500` do verde, do vermelho, do amarelo e do azul; os cinzas são todos escolhidos à mão, com a origem no `$description` do grupo `cinza`). Formato: `"#rrggbb"` (ou `"#rrggbbaa"`).
- Os outros tons declaram em `$extensions` a mistura da âncora com branco ou preto, e o teste os recalcula (decisão 16). Depois de trocar a âncora, rode `npm test`: o teste de escalas lista cada tom como `cor.verde.600: esperado #… pela mistura, encontrado #…`; copie o esperado para o `$value` do tom. Para um tom escolhido à mão, apague o `$extensions` dele e escreva no `$description` de onde veio.
- Renomeie grupos à vontade (`verde` → `laranja`), trocando junto o `base` de cada mistura (`{cor.laranja.500}`); o teste diz qual alias ou base ficou sem alvo.
- Escreva no `$description` de onde veio cada valor ("manual da marca, p. 3" ou "escolha do grupo"). Se a marca do seu projeto tem manual, cite-o num `docs/fontes.md` como o deste exemplo.

## 4. Trocar a tipografia, o espaço, o raio e a sombra

- `tokens/primitivos/tipografia.json`: a família vem em lista, da preferida para a reserva. Mantenha uma reserva do sistema no fim (`system-ui`, `sans-serif`), para a tela não depender do carregamento da fonte. Prefira fonte de licença livre (OFL, Apache) e diga a licença no `$description`.
- `espaco.json`, `raio.json`, `sombra.json`: dimensões como `{ "value": 8, "unit": "px" }` (ou `"rem"`).
- `layout.json`: as medidas da norma de telas (alvo de toque, linha densa, larguras do menu e do painel, altura da barra, cortes de largura). Mude os valores se a sua aplicação pedir; os nomes são os que as normas usam.
- `duracao.json`: as durações de transição e o ciclo da espera de agente, como `{ "value": 120, "unit": "ms" }` (ou `"s"`).

## 5. Ajustar os semânticos e os dois temas

`tokens/semanticos/claro.json` e `escuro.json` dão o **papel** de cada cor (fundo, texto, ação, estado, interação, agente, símbolo). Em geral você só troca o **alvo** do alias (`"{cor.verde.700}"` → `"{cor.laranja.700}"`), não o nome. Os papéis que vieram com a marca Baia Harness:

- `interacao.hover`, `.pressionado`, `.esqueleto`: fundos de linha, item de menu e bloco que carrega; aponte para os neutros vizinhos do fundo.
- `acao.destrutiva.*`: apagar e cancelar de vez, que pode repetir na tela; `acao.destaque.*` aparece no máximo uma vez por tela.
- `agente.*`: o que um agente sugeriu ou escreveu; fica na família da informação, não do aviso.
- `simbolo.cor`, `.agente`, `.trava`: as cores do símbolo da marca, julgadas como objeto gráfico (3:1).
- `mascote.*`: as cores da mascote Baia, que é do exemplo (passo 8).

Regras que o teste confere:

- os dois temas têm exatamente os mesmos nomes;
- todo token com `texto` no nome está em `tokens/pares-de-contraste.json`;
- todo par tem contraste de pelo menos 4,5:1 (texto) ou 3:1 (contorno de foco e símbolo da marca), nos dois temas.

Se o contraste falhar, o teste diz o par, a razão e o tom mais próximo da mesma família que passa, por exemplo `acao.primaria.texto sobre acao.primaria.fundo: 3.449 < 4.5; tente {cor.verde.600} em acao.primaria.fundo: 4.849` (três casas, arredondadas para baixo: uma razão que falha nunca aparece como o mínimo). A sugestão é só conselho: troque o alvo do alias no tema que falhou, ou escolha outro tom mais distante, e rode o teste de novo. Sem sugestão, nenhum vizinho da escala passa; mude a cor primitiva. A cor oficial da marca muitas vezes não passa com texto branco: foi o que aconteceu com o verde do IFSul, por isso o botão do exemplo usa o `verde.700`.

## 5a. O cliente da aplicação (se houver)

Se a aplicação atende um cliente que quer aparecer nela (o logotipo no cabeçalho e a cor dele no selo), crie `clientes/<slug>/cliente.json` com os cinco campos e os dois logotipos SVG. O contrato e a derivação da cor estão em `clientes/LEIA-ME.md`; o exemplo, em `exemplos/clientes/loja/`. O `npm run gerar` escreve `dist/clientes/<slug>/cliente.css`, e a aplicação carrega esse arquivo depois do `identidade.css`. Se a cor do cliente não fechar o contraste com mistura nenhuma, o gerador para e diz o par: troque a cor, não o mínimo.

## 6. Trocar a marca e as fontes

O exemplo traz a marca Baia Harness ([marca.md](marca.md)). Para a do seu projeto:

- **Nome:** já trocado no passo 2. O logotipo se recompõe sozinho, com a palavra composta do atlas de glifos (`marca/fonte/glifos.json`). Se o nome tiver um caractere fora do atlas (fora do ASCII e das letras do português), o `npm run gerar` para e diz qual.
- **Sigla e proporções do logotipo:** `marca/marca.json` (`sigla`, a altura do símbolo, o espaço e o espacamento).
- **Cores do símbolo e dos ícones:** os tokens `simbolo.cor`, `simbolo.agente` e `simbolo.trava`, nos dois temas. O teste de contraste confere 3:1 contra os fundos.
- **O símbolo:** os caminhos em `marca/fonte/` (`cantos`, `pessoa`, `agente`, `moldura`, `colchetes`), na grade 16 × 16, com coordenadas inteiras. Mantenha os quatro estados distinguíveis pela forma, não só pela cor. Os testes de `teste/marca.test.mjs` que pinam os caminhos do exemplo mudam junto.

Tudo isso pede só Node (`npm run gerar`, `npm test`). Com ferramenta de sistema, opcional:

- **Ícones em PNG e o `favicon.ico`:** depois de mudar a cor ou o símbolo, `node ferramentas/rasterizar.mjs` (rsvg-convert, ImageMagick ou Chromium). Sem rodar, o `npm run gerar -- --conferir` avisa que o PNG ou o ICO está desatualizado; só a release da tag recusa.
- **Outra fonte:** troque a família em `tokens/primitivos/tipografia.json` e a lista em `geradores/fontes.mjs` (repositório, commit e arquivo de origem, eixos e licença), depois `node ferramentas/vendorizar-fontes.mjs` (python3 com o fontTools e o brotli). Para a palavra do logotipo e a sigla, `python3 ferramentas/extrair-glifos.py` refaz o atlas. Cite a nova fonte e a licença em `docs/fontes.md`. Se a licença reservar um nome (a OFL diz "Reserved Font Name" na primeira linha), instância e subconjunto são versão modificada e não podem usá-lo, e a conversão de formato só não é com cuidado (OFL-FAQ, item 2.2.1): use o WOFF2 que o próprio autor publica, copiado byte a byte (`inteira: true`, com o `sha256` do arquivo, como a Source Code Pro, que vem do repositório da Adobe), ou use outro nome.

## 7. Gerar, testar, olhar

```
npm run gerar
npm test
```

Abra `dist/amostra.html` e confira os dois temas pelos botões do topo. Quem usa TypeScript tem os nomes dos tokens em `dist/identidade.d.mts`. Nunca edite `dist/` à mão: o teste compara `dist/` com o que os tokens geram.

### O livro da identidade

```
npm run livro
```

Escreve `livro/dist/livro.html`, um arquivo só, que abre sem rede: a marca, as cores, a tipografia, as medidas, os ícones, a interface, a participação de agente, o cliente de exemplo e como aplicar, nos dois temas (botão no canto). O livro sai dos mesmos tokens e de `dist/`; o texto de cada capítulo fica em `livro/capitulos/`. Os capítulos que contam a identidade de exemplo estão no passo 8.

- Falta peça de `dist/` (marca, fontes): o comando diz qual e sai com 1. Rode `npm run gerar`; para ver o livro assim mesmo, `npm run livro -- --rascunho`.
- PDF: `npm run livro -- --pdf`, com o Chromium ou o Chrome instalado (ou `LIVRO_NAVEGADOR` apontando para o executável).
- O livro não vai para o git (`livro/dist/` está no `.gitignore`); a release da tag o anexa no zip.

## 8. Apagar o que é do IFSul e do exemplo

- `docs/fontes.md`: troque pelas fontes da sua identidade, ou apague.
- `$description` que citam o manual do IFSul.
- O README: a seção "Identidade de exemplo".
- O livro: os capítulos de `livro/capitulos/` que contam a identidade de exemplo. Releia-os e troque o texto pelo da sua: `01-marca.html` (a história da marca), `02-simbolo-e-logotipo.html` (a construção do símbolo, a sigla e os usos errados, que falam da assinatura institucional), `03-cor.html` (quais cores primitivas vêm do manual e quais são escolha do modelo), `06-icones.html` (o ícone de aplicação, se a construção mudou) e `12-colofao.html` (a origem das cores e da fonte).
- A marca Baia Harness, se você não a trocou no passo 6: ela é do exemplo, não do seu projeto, e o `docs/marca.md` a descreve, com a história do nome e a mascote. Troque também o parágrafo do nome no topo do `README.md` (o que começa por "O nome junta o baio dos gaúchos") e a seção "O nome e a mascote" de `docs/marca.md`.
- A mascote Baia, se o seu projeto não a usa: apague `marca/fonte/mascote/` (o gerador deixa de fazê-la, e os testes dela pulam), os `dist/marca/mascote-*.svg` (o `gerar --conferir` lista os que sobraram), os tokens `mascote.*` dos dois temas e os pares deles em `tokens/pares-de-contraste.json`, a família `cor.baio` e a linha dela em `docs/fontes.md`, a linha deles em `docs/interface.md`, o item `mascote/` de `marca/fonte/LEIA-ME.md`, a seção "A mascote" de `docs/marca.md`, a imagem do topo do `README.md`, o marcador `<!-- livro:mascote -->` e o parágrafo da cabeça da Baia em `01-marca.html`, e a frase do baio em `03-cor.html`.

Rode `npm run gerar` e confira com `git grep -i -w ifsul` (palavra inteira: a chave `io.github.elderbernardiifsul` das misturas não conta; funciona em qualquer terminal). Sobram, porque falam do modelo: `AGENTS.md` (a regra de não trazer marca de terceiro), o parágrafo do `README.md` que apresenta o modelo (o do nome, troque, como diz o item da marca acima), `docs/decisoes.md`, `docs/desenho.md`, este passo a passo e `teste/marca.test.mjs` (o teste que impede o nome da marca de ser o da instituição); e `docs/marca.md`, se a marca de exemplo ficou. Mantenha-os ou adapte.

## 9. Commit e primeira versão

```
npm run gerar && npm test
node geradores/gerar.mjs --conferir --estrito   # a release recusa PNG ou ICO desatualizado
git status                                      # confira: tokens, marca, clientes, livro, dist, docs
git add -A
git commit -m "Identidade do <projeto>"
git tag -a v0.1.0 -m "v0.1.0: primeira versão da identidade do <projeto>"
git push origin main v0.1.0
```

A CI testa e cria a release `v0.1.0` com um zip só, `identidade-v0.1.0.zip`: o `dist/` inteiro, subpastas incluídas, e o `livro.html`. Depois, na aplicação, siga "Como a aplicação consome" no README.

## Na aplicação: cor só pelos tokens

Depois de instalar a identidade na aplicação, confira que nenhuma tela usa cor escrita à mão:

```
node <clone da identidade>/ferramentas/conferir-cores.mjs <pasta da aplicação>
```

Se a identidade foi instalada fora de `identidade/` (com `--destino`), passe a pasta para o conferidor não ler os arquivos da própria identidade: `--ignorar <destino>`, por exemplo `node <clone da identidade>/ferramentas/conferir-cores.mjs . --ignorar estilo/marca`.

Ele lista `arquivo:linha` de cada hex ou `rgb(`/`hsl(` fora dos tokens. Troque pela variável (`var(--acao-primaria-fundo)`) ou, se a cor é de propósito (o logotipo de um terceiro), marque a linha com o comentário `cor-permitida: <motivo>`. Com o harness, `tools/ah identidade cores` roda o mesmo.

## Daqui para a frente

Toda mudança: tokens → `npm run gerar` → `npm test` → commit → `node ferramentas/mudanca.mjs` para saber a versão → tag. Regras em [versoes.md](versoes.md).
