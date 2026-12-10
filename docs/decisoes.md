# Decisões

Cada decisão com o porquê. Quem mudar uma delas registra aqui a nova, com data.

## 1. `dist/` versionado no git (12/11/2026; em parte substituída pelas decisões 13 e 15)

`dist/` entra no commit e o teste falha se não corresponde a `tokens/`. A CI também regenera e roda `git diff --exit-code -- dist/`.

Por quê: a tag passa a conter os arquivos prontos, e o instalador lê direto do git (`git show <tag>:dist/...`), sem rede, sem build e sem depender da release do GitHub existir. O diff de um PR mostra o efeito da mudança no CSS. O custo (arquivo gerado no histórico) é pequeno: quatro arquivos de texto. A release da tag também recebe o `dist/`, para quem preferir baixar.

## 2. Formato DTCG 2025.10, com cor em texto hex (12/11/2026)

Os tokens seguem o Design Tokens Format Module 2025.10: `$value`, `$type`, herança de `$type` pelo grupo, alias `{grupo.token}`, ciclos proibidos, dimensão como `{ "value", "unit" }`, sombra como objeto ou lista.

Desvio consciente: a cor fica como texto `"#2f9e41"`, a forma dos rascunhos anteriores do DTCG que a maioria das ferramentas lê. O 2025.10 pede objeto (`{ "colorSpace": "srgb", "components": [...] }`), que é mais difícil de editar à mão. O leitor aceita as duas formas e normaliza para hex; um grupo pode migrar sem mexer no gerador.

Tipos suportados: `color`, `dimension`, `fontFamily`, `fontWeight`, `number`, `shadow`. Tipo fora da lista é erro, para o grupo saber na hora que o gerador não o conhece (acrescentar um tipo = acrescentar validação em `tokens.mjs` e formato em `formato.mjs`).

## 3. Duas camadas e dois temas em arquivos separados (12/11/2026)

`tokens/primitivos/` (valores sem papel) e `tokens/semanticos/claro.json` e `escuro.json` (papéis, sempre por alias). O DTCG 2025.10 não define modos/temas; arquivos por tema com os mesmos nomes é o jeito mais simples, e o teste confere que os nomes coincidem. Um semântico não pode ter o nome de um primitivo.

## 4. Nomes sem acento, unidos por hífen no CSS (12/11/2026)

Segmentos com minúsculas, dígitos e hífen (`medio`, `pilula`, `secundario`). Viram nomes de variável CSS e chaves de JS, onde acento atrapalha a digitação e a busca. O nome CSS é o caminho unido por hífen (`acao.primaria.fundo-hover` → `--acao-primaria-fundo-hover`); o leitor recusa colisões (`a.b-c` e `a-b.c` virariam a mesma variável), e o gerador para com o erro.

## 5. Contraste conferido por lista explícita de pares (12/11/2026)

`tokens/pares-de-contraste.json` diz quais pares texto/fundo conferir, com mínimo 4,5:1 (WCAG 2.2 AA, texto normal) ou 3:1 (contorno de foco, critério 1.4.11). Testar todas as combinações daria falsos alarmes (texto de alerta sobre fundo de botão nunca acontece). Para a lista não ficar para trás, todo token com `texto` no nome precisa estar nela.

Consequência no exemplo: o verde oficial (`#2f9e41`) tem 3,45:1 com branco e não serve de fundo de botão com texto branco; a ação primária usa o `verde.700`. A cor oficial fica no primitivo e na paleta.

## 6. Escalas derivadas por mistura simples (12/11/2026; substituída pela 16)

Os tons 50 a 900 do verde e do vermelho são a cor oficial misturada em sRGB com branco ou preto, em proporções fixas (registradas no `$description` de cada tom). É reproduzível e fácil de explicar; uma escala perceptual (OKLCH) seria mais uniforme, mas pede código ou ferramenta externa. Amarelo, azul e cinza são escolhas do modelo, porque o manual não define cores de aviso, informação nem neutros.

## 7. Saídas: CSS com `var()`, JSON e módulo planos e resolvidos (12/11/2026)

- No CSS, o semântico aponta para o primitivo com `var()`: o inspetor do navegador mostra de onde a cor vem.
- O tema escuro vale por `prefers-color-scheme` e pode ser forçado com `data-tema="escuro"` (ou desligado com `data-tema="claro"`) no `<html>`.
- JSON e `.mjs` são planos (`"cor.verde.500": "#2f9e41"`) e resolvidos, com dimensões e sombras já em texto CSS. Serve para JS na web, gráficos e testes; uma plataforma nativa precisaria de outro gerador.
- A amostra usa o próprio `identidade.css`, para provar que o CSS gerado basta.

## 8. A peça de integração: instalador com trava (12/11/2026)

`ferramentas/instalar.mjs` é um arquivo só, sem dependências, que lê a tag do modelo por git (clone local ou URL) e copia o `dist/` para `<aplicação>/identidade/`. Grava `identidade.trava.json` com versão, commit da tag e sha256 de cada arquivo. `--conferir` falha (saída 1) se: falta, sobra ou foi alterado um arquivo; a trava não corresponde à tag (trava mexida ou tag movida); ou a versão travada não é a esperada (`--versao`).

Alternativas descartadas: pacote npm (exige registro e publicação, fora do escopo da disciplina), submódulo git (traz o repositório inteiro e é fácil de esquecer de atualizar), baixar a release por HTTP (exige rede e o GitHub, e não funciona antes do primeiro push).

Atualizar por cima de arquivo alterado à mão é recusado, salvo com `--forcar`: a mudança tem de voltar para os tokens do modelo.

Acréscimos de 12/11/2026, depois da revisão:

- Sem `--origem`, o instalador só usa o repositório onde está se ele for mesmo o modelo (`<raiz>/ferramentas/instalar.mjs`, com `geradores/`). Uma cópia dentro da aplicação apontaria para o git da aplicação, cujas tags e `dist/` não são da identidade; agora ela pede `--origem`. Instalar no próprio modelo também é recusado.
- O hash confere o arquivo como está ou com CRLF trocado por LF: no Windows, o git com `core.autocrlf=true` devolve os arquivos da identidade com CRLF, e isso não é edição à mão.
- Acréscimo de 27/11/2026: uma chave de `arquivos` da trava absoluta ou com `..` torna a trava ilegível, no `--conferir` e no atualizar. O instalador apaga e confere esses caminhos, e uma trava mexida não pode levá-lo a apagar um arquivo fora do destino. Com `--forcar`, a trava é substituída sem apagar o que ela listava.

## 9. Versão só pela tag (12/11/2026)

Não há `version` no `package.json`: duas fontes de versão divergem. `ferramentas/mudanca.mjs` diz o mínimo que a mudança pede, e a CI recusa a release de uma tag que sobe menos que isso. Regras em [versoes.md](versoes.md).

## 10. HEX do manual quando RGB e HEX divergem (12/11/2026)

O manual dá R50 G160 B65 e HEX #2f9e41 para o mesmo verde (e algo parecido para o vermelho). O modelo usa o HEX. Detalhes em [fontes.md](fontes.md).

## 11. Sem fonte embutida e sem marca (12/11/2026; substituída pela 20)

A Open Sans é livre, mas embutir arquivos de fonte aumentaria o `dist/` e decidiria pelo grupo como servi-la. A família vem com uma pilha do sistema de reserva. Logotipo e arquivos de marca ficam fora: pertencem ao IFSul; o `docs/fontes.md` diz onde baixar os oficiais.

## 12. CI em três sistemas (12/11/2026)

Os alunos usam Linux, macOS e Windows; o workflow roda os testes nos três, com `bash` em todos (no Windows, o `pwsh` padrão só confere o código de saída do último comando de um bloco). Permissão padrão só de leitura; o job da release pede `contents: write`. Localmente, só o Linux foi exercitado (Node 22 e 26); macOS e Windows dependem da primeira execução no GitHub.

## 13. Registro de saídas e binários de ferramenta (27/11/2026)

Substitui, na decisão 1, o "quatro arquivos de texto": `dist/` passa a ter subpastas (marca, fontes, clientes) e arquivos feitos por ferramenta de sistema.

- `geradores/lib/saidas.mjs` é a única lista do que vai para `dist/`: cada gerador é uma linha de `GERADORES` que devolve `{ caminho relativo a dist/: conteúdo }`. `gerarTudo` recusa dois geradores no mesmo caminho e caminho fora de `dist/`. O teste "em dia", o `--conferir` e o instalador passam a ver a peça nova sem mudar.
- O gerador `tipos` escreve `dist/identidade.d.mts`, os nomes dos tokens como união literal, ao lado do `identidade.mjs`. É `.d.mts`, e não `.d.ts`: o TypeScript só lê os tipos de um `.mjs` num `.d.mts` com o mesmo nome (com `.d.ts`, dá TS7016 nos modos `bundler` e `nodenext`; conferido com o tsc 6.0.3 na revisão de 27/11).
- `geradores/binarios.json` (fora de `dist/`, para não ir à aplicação) lista os arquivos de `dist/` feitos por ferramenta de sistema (PNG, ICO, WOFF2, licenças) e o comando que refaz cada um. O `--conferir` e o teste conferem que existem e, nos PNG, o tamanho (cabeçalho IHDR) e se foram refeitos depois da última mudança do SVG de origem (o sha256 do desenho dele em `dist/marca/png.json`, escrito pela ferramenta; decisão 22). A decisão 22 estende ao `favicon.ico` a conferência de desatualizado.

Por quê: sem registro, cada peça nova mexeria no gerador, nos testes e na CI, e as frentes colidiriam nos mesmos arquivos. Os binários não podem ser comparados byte a byte porque o `npm test` não pode depender de ferramenta de sistema.

## 14. O tipo `duration` (27/11/2026)

Acrescenta à decisão 2: `duration` (DTCG 2025.10, §8.5), objeto `{ "value": 120, "unit": "ms" }` com `unit` só `"ms"` ou `"s"`, validado como a dimensão e sem valor negativo. No CSS, no JSON e no módulo sai como texto (`120ms`). Serve às transições e ao ciclo da animação de espera de agente.

## 15. Release em zip e PNG desatualizado (27/11/2026)

Substitui, na decisão 1, "a release da tag também recebe o `dist/`": a release passa a anexar um zip só, `identidade-<tag>.zip`, com o `dist/` inteiro e o `livro.html` (o livro não é versionado). Anexar `dist/*` deixou de servir: o `gh release create` não anexa subpastas.

PNG desatualizado (o SVG de origem mudou e o PNG não foi refeito) não falha o `npm test` nem o `--conferir` comum: o teste fica pulado com o diagnóstico, e o `--conferir` avisa e sai com 0, porque refazer o PNG pede ferramenta de sistema. A release roda `--conferir --estrito`, que o recusa: uma versão publicada não leva ícone velho.

## 16. A mistura das escalas mora em `$extensions` e é executada (27/11/2026)

Substitui a decisão 6 no que diz onde a proporção mora: ela deixa de estar só no `$description` de cada tom.

- "Tom" é todo token `cor.<família>.<número>`. A âncora da família (o tom do manual, ou o escolhido pelo modelo para azul, amarelo e cinza) não declara mistura. Os demais declaram, em `$extensions`, na chave `io.github.elderbernardiifsul` (o DTCG pede chave em nome de domínio invertido, do dono da extensão), o objeto `{ "mistura": { "base": "{cor.<família>.<âncora>}", "com": "branco" | "preto", "proporcao": p } }`, com `p` a fração de branco ou de preto. A base é um tom da mesma família que não declara mistura (a âncora): base de outra família, ou que também é misturada, é erro, para a escala não virar cadeia de misturas.
- `misturar(base, com, p)` (`geradores/lib/cor.mjs`) faz, por canal, `c + (alvo − c) · p` e arredonda. Essa ordem reproduz os 36 tons do exemplo; `c·(1−p) + alvo·p` erra o `vermelho.700` por ponto flutuante.
- `teste/escalas.test.mjs` falha se o hex de um tom com mistura não for o recalculado (diz o token, o esperado e o encontrado), e se um tom não tiver nem mistura nem `$description`, dele ou do grupo da família, dizendo de onde veio.

Por quê: com a proporção só no texto, um tom podia ser editado à mão, fora da regra, e ninguém o reproduziria. A mistura continua simples em sRGB, como na decisão 6; a escala perceptual (OKLCH) continua fora.

## 17. O contrato de cliente (27/11/2026)

Uma aplicação do grupo pode servir a um cliente que quer aparecer nela. Contrato em `clientes/<slug>/cliente.json`, com cinco campos, nem mais nem menos: `slug`, `nome`, `cor` (um hex), `logotipo` e `logotipoNegativo` (SVG na mesma pasta, com `viewBox` e nome só de minúsculas, dígitos e hífen, porque o nome vira caminho em `dist/` e na aplicação). Um `cliente.json` que não é um objeto (`null`, lista, número) é erro de contrato. Detalhes em `clientes/LEIA-ME.md`.

- O destaque do cliente é forma: pinta o selo do cliente no cabeçalho e o indicador de item selecionado na navegação, e mais nada. Por isso o critério é o de objeto gráfico, 3:1 contra `fundo.base` e `fundo.elevado` de cada tema.
- Derivação (`geradores/clientes.mjs`, `derivarCliente`): a cor como veio, se passa (origem `oficial`); senão, misturada com preto (claro) ou branco (escuro) em passos de 1 % até passar. Texto sobre o destaque: o branco ou o `cor.cinza.950`, o de mais folga acima de 4,5:1; sem o `cor.cinza.950` nos primitivos, o gerador para e diz que o texto escuro precisa dele. Fundo suave: o destaque misturado 88 % com `fundo.elevado`, com `texto.principal` a 4,5:1 sobre ele. O que não fecha para com os pares e as razões, com 100 % de mistura e na melhor tentativa (a que chega mais perto do mínimo). As razões saem com três casas, arredondadas para baixo, também no teste de contraste dos tokens: assim `4.50 < 4.5` não aparece.
- Saída em `dist/clientes/<slug>/`: `cliente.css` (três variáveis, nos dois temas), `cliente.json` (valores e origem) e os logotipos copiados.
- O exemplo fica em `exemplos/clientes/loja/`, fora de `clientes/`: o gerador lê `clientes/` para o `dist/`, e o modelo publica `clientes/` só com o `LEIA-ME.md`. Assim nenhum cliente inventado vai para a aplicação de ninguém.

Por quê o texto do destaque não precisa de 4,5:1 contra o fundo: exigir isso no escuro, junto com o texto principal sobre o fundo suave, é impossível com qualquer cor (as duas condições pedem luminância ≥ 0,228 e ≤ 0,169). A forma não leva texto corrido.

## 18. O conferidor de cores da aplicação (27/11/2026)

`ferramentas/conferir-cores.mjs` acha cor escrita à mão no código da aplicação: um arquivo só, sem importar nada do repositório (como o `instalar.mjs`), para rodar do clone da identidade ou copiado para a aplicação, e pela extensão do harness (`tools/ah identidade cores`).

- Conta como cor: em `.css`, `.scss`, `.html`, `.vue` e `.svelte`, hex de 3, 4, 6 e 8 dígitos e `rgb(`, `rgba(`, `hsl(`, `hsla(`; em `.js`, `.mjs`, `.jsx`, `.ts` e `.tsx`, só hex de 6 e 8 dígitos e as funções, porque `#123` em JS é quase sempre número de ticket. Hex com limite dos dois lados.
- Em CSS e SCSS, o hex conta só em posição de valor (depois do `:` de uma declaração, ou dentro de uma função): `#add {` e `#facade` como seletor não contam. Nesse lugar não há exceção para hex só com dígitos, porque `#000`, `#333` e `#999` são as cores mais copiadas à mão. Em HTML, Vue e Svelte, o hex só com dígitos conta em posição de valor (`fill="#fff"`, `style="color: #333"`); no texto, `#123` é número.
- `rgb(` e `hsl(` cujo primeiro argumento é `var(` usam um token e não contam. `url(#id)`, `href="#topo"` e `to="#topo"` (Vue) são âncoras.
- Limites declarados no topo da ferramenta, para a regra continuar curta: `fill="#fff"` de 3 dígitos em JSX e TSX não é pego; `.less`, `.sass`, `.astro`, `.cjs` e `.mts` não são lidos; `oklch(`, `lab(`, `hwb(` e nomes de cor não são detectados. Em CSS, uma linha de seletor com pseudo-classe e o `{` na linha seguinte (`a:hover #cafe,`) é lida como declaração e achada: o `{` na mesma linha ou o `cor-permitida:` resolvem.
- Ignora, pelo nome em qualquer nível, `identidade/`, `node_modules/`, `.git/`, `.harness/`, `.claude/`, `.agents/`, `.opencode/`, `tools/`, `dist/` e `build/`, e as pastas de `--ignorar`, resolvidas a partir do diretório atual, como a pasta da aplicação (no Windows, comparadas sem distinguir maiúsculas).
- A linha com `cor-permitida: <motivo>` passa. Cor em string de teste conta.
- Saída 1 com `arquivo:linha` (relativo à pasta da aplicação) e o `Faça:`; 0 sem achado; 2 uso errado. O teste prova a expressão com casos que devem e não devem casar.

Por quê na aplicação, e não só no repositório de identidade: o repositório garante que os tokens estão certos; só a aplicação sabe se ela os usa. Uma cor copiada à mão não muda quando a identidade muda.

## 19. A superfície de contrato cresce com os arquivos de `dist/` (27/11/2026)

Acrescenta à decisão 9: o contrato com a aplicação deixa de ser só os nomes dos tokens. `ferramentas/mudanca.mjs` compara também, entre a última tag e o `dist/` do disco (ou entre duas tags, com `--tag`), a lista de arquivos de `dist/` e o `viewBox` dos SVG de `dist/marca/`: arquivo removido ou renomeado é maior; novo, menor; `viewBox` mudado de `simbolo*`, `icone*` e `favicon*`, maior; de `logotipo*` e `sigla*`, só a altura conta (maior), e a largura, que muda com o nome da marca, é correção; SVG de marca que perde o `viewBox`, maior. Os números do `viewBox` são comparados como número (`16` e `16.0` são o mesmo). Arquivo com conteúdo mudado e contrato igual é correção, comparado pelo sha256 dos bytes (na tag, pelo `git show`; no disco, pelo arquivo) e listado em "arquivos alterados": a cor de um cliente que muda não mexe em nome de token, mas muda o `cliente.css`. A lista da tag vem do `git ls-tree -z`, para o nome com acento chegar como é. A versão pedida é a maior entre a dos tokens e a dos arquivos. Regras em [versoes.md](versoes.md).

Por quê: a aplicação reserva lugar para o símbolo e o logotipo pelo tamanho e carrega arquivos pelo nome. Um `viewBox` que muda quebra o encaixe sem mudar nenhum token.

## 20. Marca própria e fontes embutidas (27/11/2026; o nome da marca substituído pela decisão 34)

Substitui a 11. O exemplo passa a ter uma marca própria, a do Agent Harness (direção Gabarito), com símbolo, sigla, logotipo e ícones em `dist/marca/`, e as fontes embutidas em `dist/fontes/` (Open Sans 400, 600 e 700; Source Code Pro inteira, variável, pela decisão 26), com o `dist/fontes.css`. O logotipo e os arquivos de marca do IFSul continuam fora: pertencem à instituição ([fontes.md](fontes.md)).

Por quê: o modelo passa a mostrar os artefatos que um repositório de identidade de verdade tem (ordem do autor de 27/11), e ícone de app, favicon e fonte deixam de ser refeitos à mão em cada aplicação. A construção e as regras estão em [marca.md](marca.md).

## 21. A palavra do logotipo composta de um atlas de glifos (27/11/2026)

A palavra e a sigla não usam `<text>` nem fonte no SVG: `geradores/marca.mjs` compõe o contorno a partir de `marca/fonte/glifos.json`, com o avanço, o kerning por par e o espacamento. O atlas guarda o contorno, o avanço e a caixa de cada caractere (o ASCII e as letras acentuadas do português) da Open Sans Bold 700 e da Source Code Pro Semibold 600 (a chave `mono-600`, instância tirada em memória), e o kerning do GPOS. Ele é extraído uma vez por `ferramentas/extrair-glifos.py` (fontTools), das fontes de `dist/fontes/`, e commitado; o teste confere que extrair de novo dá o mesmo arquivo. O atlas leva os avisos de copyright e a OFL das duas fontes (decisão 26).

Por quê: trocar o nome da marca não pode exigir ferramenta de sistema, e um SVG com `<text>` depende da fonte instalada em quem o abre. A Open Sans variável do google/fonts não traz a feature `kern` (só `mark` e `mkmk`), e a Source Code Pro é monoespaçada: hoje o kerning do atlas sai vazio. O formato já prevê os pares; uma fonte que os tenha os preenche sem mudar o código. Caractere fora do atlas faz o gerador parar e dizer qual é.

## 22. PNG e ICO opcionais, commitados, com `png.json` (27/11/2026)

Os PNG da instalação como aplicativo (`icone-180.png`, do maskable, porque o iOS arredonda sozinho; `icone-192.png` e `icone-512.png`, do ícone "any"; `icone-maskable-512.png`) e o `favicon.ico` (16, 32 e 48) são feitos por `ferramentas/rasterizar.mjs`, com o primeiro rasterizador de SVG que existir (rsvg-convert, ImageMagick ou Chromium sem janela, nessa ordem; os três conferidos em 27/11), e commitados. A ferramenta confere o lado de cada PNG e grava `dist/marca/png.json` com o sha256 do desenho de cada SVG de origem (o ICO incluído): o SVG sem o `<title>…</title>`, que leva o nome da marca e não aparece na imagem. A função é uma só, `shaDoDesenho` em `geradores/lib/saidas.mjs`, usada pela ferramenta e pelo conferidor. Atualizado em 27/11/2026: antes o sha256 era o do SVG inteiro, e trocar só o nome deixava o PNG e o ICO desatualizados. O conferidor do gerador avisa do PNG ou do ICO desatualizado (decisão 15): em `geradores/binarios.json`, o `favicon.ico` tem o `origem` do `favicon.svg`, e o conferidor lê do diretório do ICO as camadas 16, 32 e 48.

Por quê: `npm test` e a CI de push não podem depender de ferramenta de sistema, e os PNG mudam pouco.

## 23. Source Code Pro como monoespaçada (27/11/2026)

`fonte.familia.mono` passa a começar pela Source Code Pro (SIL OFL 1.1), antes da pilha do sistema. Proporções próximas às da Open Sans, zero com ponto, `l`, `1` e `I` distintos, latino completo. É escolha do modelo: o manual do IFSul não define monoespaçada. Valor mudado, não nome: correção.

## 24. A geometria dos ícones, do favicon, do logotipo e da sigla (27/11/2026)

- **`icone.svg`:** grade 32, ladrilho de 32 com `rx 7` em `simbolo.cor` do tema claro, e o símbolo branco em `translate(6 6) scale(1.25)`.
- **`icone-maskable.svg`:** a mesma posição sobre o ladrilho sangrado. O canto mais distante do símbolo fica a 12,37 do centro, dentro do círculo de 80 % do lado (raio 12,8); o teste confere a conta.
- **`icone-mono.svg`:** o ladrilho em `currentColor` com o símbolo vazado por máscara.
- **`favicon.svg`:** a grade nativa 16, para o símbolo cair em pixel inteiro a 16 px, com o ladrilho de `rx 1.5`.
- **`logotipo.svg`:** medido na tinta do símbolo (de 1 a 15 na grade), não na caixa de 16: a tinta mede 1,25 vez a altura das maiúsculas, o espaço até a palavra é meia tinta, e a margem do `viewBox` é uma unidade da grade nos quatro lados. Medido na caixa, o símbolo visível saía com 1,09 maiúscula e o espaço parecia maior que meio símbolo. Em 27/11/2026, a altura deixou de depender do nome: o fundo é o descendente mais baixo do atlas, e o topo, o da tinta do símbolo (ou o glifo mais alto do atlas, se o nome tem letra que passa do símbolo, como a maiúscula acentuada). Antes, a altura era a da tinta da palavra, e trocar "Agent Harness" (com o g) por "Baia Harness" (sem descendente) baixava o `viewBox` de 46,83 para 40,79, mudança maior pela decisão 19 sem nada mudar no desenho.
- **`sigla.svg`:** a linha de base fixa, com a altura das maiúsculas centrada em 8. Centrar a caixa da tinta fazia uma sigla com descendente subir.

Por quê o `rx 1.5`: o símbolo fica a 1 da borda. Com `rx 3`, o arco passava a 0,12 do canto do L, e o canto branco encostava no arredondamento a 32 e 48 px (comparação de `rx` 3, 2 e 1,5 nos três tamanhos e nos dois fundos). O ladrilho segue o `simbolo.cor`, e não um primitivo fixo, para acompanhar a troca de cor da marca.

## 25. O ICO montado em Node (27/11/2026)

O `favicon.ico` é montado por `montarIco` (cabeçalho, uma entrada de 16 bytes por imagem e os PNG embutidos, formato aceito desde o Windows Vista e pelos navegadores), a partir dos PNG de 16, 32 e 48 px, e não pelo ImageMagick.

Por quê: um rasterizador basta, qualquer um dos três; o formato é simples e fica testado em Node, sem ferramenta.

## 26. Fontes de um commit fixado: a Open Sans em instâncias estáticas, a Source Code Pro como a Adobe a publica (27/11/2026)

Atualizada em 27/11/2026, por decisão do autor: a Source Code Pro passa a ser o WOFF2 publicado pela própria Adobe, copiado byte a byte. Substitui o texto anterior desta decisão, em que ela era a fonte variável `SourceCodePro[wght].ttf` do github.com/google/fonts, convertida por nós para WOFF2 com `fontTools.ttLib.woff2 compress --no-glyf-transform` (e, antes disso, em instâncias estáticas de `wght` 400 e 600, com o subconjunto latino).

`ferramentas/vendorizar-fontes.mjs`:

- da Open Sans, baixa do github.com/google/fonts no commit `5026800714d07231937d92eb4cceabf06e05d74e` (o `main` de 27/11/2026), num cache da máquina, tira a instância estática de cada peso, com `fontTools.varLib.instancer` (`wght` 400, 600 ou 700 e `wdth=100`), e faz o subconjunto latino em WOFF2 com `fontTools.subset`, mantendo as features de layout;
- da Source Code Pro, baixa do github.com/adobe-fonts/source-code-pro, no commit `803b7e23ec97ae58b6232ea76519a76d428ba268` (o ramo `release` de 27/11/2026), o arquivo `WOFF2/VF/SourceCodeVF-Upright.ttf.woff2` (a variável vertical, versão 1.026, contorno TrueType, `wght` de 200 a 900) e o `LICENSE.md`; confere o sha256 de cada um contra o registrado em `geradores/fontes.mjs` e os copia byte a byte, sem fontTools, para `dist/fontes/source-code-pro.woff2` e `dist/fontes/OFL-source-code-pro.txt`. O `@font-face` declara `font-weight: 200 900`, a faixa do `fvar`;
- copia a licença da Open Sans com fim de linha LF; a da Adobe vai com o CRLF dela, e o `.gitattributes` a deixa como está no git;
- roda o fontTools com `SOURCE_DATE_EPOCH` na data do commit das fontes, para a data gravada na tabela `head` da Open Sans ser fixa e cada rodada dar o mesmo WOFF2, byte a byte.

`ferramentas/extrair-glifos.py` tira a instância 600 da monoespaçada em memória, só para o atlas, e grava nele os avisos de copyright das duas fontes e a OFL, sem o nome reservado (a chave `mono-600`; `marca/fonte/LEIA-ME.md`). Extraído do arquivo da Adobe, o contorno sai igual ao de antes, unidade por unidade, e o logotipo e a sigla de `dist/marca/` não mudam; só o aviso da monoespaçada no atlas passa a ser a primeira linha do `LICENSE.md` da Adobe.

A lista, os commits, os sha256, a faixa latina e a faixa de pesos ficam em `geradores/fontes.mjs`, um lugar só, também lido pela ferramenta. O `teste/fontes.test.mjs` confere o sha256 e o id do git do arquivo de `dist/fontes/` (o que o `git ls-tree` do repositório da Adobe mostra), e, com o cache do download, que ele é o baixado; a faixa de pesos, ele a lê do `fvar` do WOFF2 com o Node.

Por quê: fonte baixada de `main` muda sem aviso, e outra máquina gera outra coisa. A instância estática deixa cada WOFF2 da Open Sans com um peso só (20 KB cada, em vez de uma variável maior); a OFL dela não declara nome reservado. A da Source Code Pro reserva o nome "Source" e não deixa uma versão modificada usá-lo. Instância e subconjunto são modificação (OFL-FAQ 1.1-update8, item 2.6), e a conversão para WOFF2 só não é modificação se os dados da fonte ficarem iguais, salvo a compressão, e os metadados forem os da original (item 2.2.1); o item 2.2.2 avisa que nem toda ferramenta de conversão cumpre isso. A nossa conversão guardava cada tabela, salvo o que o formato exige, mas quem provava era o nosso teste. Com o WOFF2 que a própria Adobe publica no repositório dela, o arquivo é a versão original, distribuída pelo detentor do copyright, e não resta dúvida sobre o nome reservado. Custa 88,0 KB, contra 95,6 KB da conversão de antes. Como o arquivo não depende do fontTools, os bytes não mudam de uma máquina para outra; a Open Sans ainda pode mudar com a versão do fontTools e do brotli, e por isso as fontes continuam entre os binários (decisão 13), sem comparação de bytes no `gerar --conferir`.

## 27. Normas escritas como itens que um agente confere (27/11/2026)

`docs/normas/participacao-de-agente.md` e `docs/normas/telas-de-computador.md` escrevem cada regra como `- **Regra.** … — Conferir: …`: o que fazer e como verificar na tela pronta (altura calculada, atributo `aria-*`, ausência de rolagem lateral em 360 px). `teste/normas.test.mjs` confere que toda regra tem o "Conferir" e que todo token citado nas normas e no `docs/interface.md` existe.

Por quê: o agente que escreve a interface precisa de regra que ele consiga seguir e conferir sozinho. Regra sem verificação vira opinião, e token citado que não existe (renomeado depois) faz a regra apontar para o nada sem ninguém perceber.

## 28. O livro narra e aponta; a regra mora na norma (27/11/2026)

Os capítulos do livro explicam o porquê e mostram a peça, e para a regra apontam o arquivo (`docs/interface.md`, `docs/normas/…`) em texto. O teste falha se um capítulo copia uma regra no formato da norma.

Por quê: uma regra em dois lugares diverge. O livro é para quem quer entender o conjunto (o dono da aplicação, o cliente, alguém novo no grupo); a norma é para quem faz a tela.

## 29. O livro fora do git, anexado à release (27/11/2026)

`npm run livro` escreve `livro/dist/livro.html`, que está no `.gitignore`; a release da tag o monta e o anexa no zip.

Por quê: com as fontes em base64, o arquivo tem centenas de milhares de caracteres aleatórios, que dariam achados falsos na varredura de termos e ficariam no histórico para sempre. O livro é sempre remontável dos tokens e de `dist/`.

## 30. A versão no livro vem do git (27/11/2026)

A capa e o colofão mostram o que `git describe --tags --always --dirty` diz (a tag, ou a distância até ela e o commit) e, sem tag nenhuma, "sem versão publicada". Nunca escrita à mão.

Por quê: versão escrita à mão num documento fica para trás na primeira versão nova.

## 31. Portão de autocontenção (27/11/2026)

`geradores/livro.mjs` recusa o livro, também no rascunho, com qualquer referência que não seja `data:` nem `#` (função `foraDoLivro`, testada): os atributos `src`, `href` (também `xlink:href`), `srcset` (cada candidato), `poster`, `data` do `<object>` e `action` do `<form>`, o `refresh` do `<meta>`, e no CSS `url(` (também escrito com escape), `@import` e `image-set(`. O erro diz o capítulo de onde veio cada achado. Fontes e SVGs entram como `data:`; as peças de marca de cor, como `<img>`, para os IDs internos dos SVGs não colidirem, e o tema troca as versões de cor e negativa por CSS. As peças em uma cor (`-mono`) e a grade da construção vão inline, com os IDs renomeados por instância: `currentColor` não atravessa `<img>`, e num `<img>` elas sairiam pretas no tema escuro.

Por quê: o livro é enviado por e-mail, anexado e aberto sem rede. Um caminho relativo que funciona na máquina de quem gerou some na de quem recebe. As fontes embutidas no livro são as de `dist/fontes/`, que existem pela decisão 20 (fonte embutida e marca própria).

## 32. PDF opcional, por navegador sem janela (27/11/2026)

`npm run livro -- --pdf` usa o Chromium ou o Chrome da máquina (ou `LIVRO_NAVEGADOR`) para imprimir o livro em PDF A4. Sem navegador, o comando diz o que instalar e sai com 1, com o `livro.html` já escrito.

Por quê: `npm test` e a geração não podem depender de ferramenta de sistema; o PDF é comodidade, não requisito.

## 33. Livro incompleto não sai calado (27/11/2026)

Sem as peças de `dist/marca/`, `dist/fontes/` ou dos tokens de layout e duração, `npm run livro` sai com 1 e lista o que falta, com o próximo passo. `--rascunho` monta assim mesmo, com "peça ausente" no lugar. O cliente de exemplo é outro caso: o grupo pode apagar `exemplos/clientes/loja/`, e então o capítulo do cliente diz que segue sem o exemplo, e os testes que leem o exemplo (em `teste/clientes.test.mjs`, `teste/livro.test.mjs` e `teste/mudanca.test.mjs`) pulam e dizem por quê; se a pasta existe, o livro a lê e deriva pelas funções do motor (`lerCliente` e `derivarCliente`), e um contrato quebrado é erro. Os clientes de verdade, em `clientes/`, não quebram teste: cada pasta vira `dist/clientes/<slug>/`, e o teste confere só isso.

Por quê: uma versão publicada não leva livro com buraco; quem só quer olhar o andamento tem o rascunho.

## 34. A marca do exemplo se chama Baia Harness (27/11/2026)

Substitui o nome da decisão 20: a marca do exemplo passa de Agent Harness a Baia Harness, e ganha uma mascote, a Baia (ordem do autor de 27/11). Ficam o símbolo Gabarito, a sigla `[ah]`, o comando `tools/ah` e os nomes dos repositórios (`agent-harness`, `agent-harness-identidade`); "agent harness" continua na descrição, como o que o projeto é. O nome muda só em `identidade.config.json`, e o logotipo se recompõe do atlas.

Por quê: na seção "O nome e a mascote" de [marca.md](marca.md#o-nome-e-a-mascote).

## 35. A mascote Baia, com a escala `cor.baio` (01/12/2026)

A mascote da decisão 34 entra no repositório com o desenho aprovado pelo autor em 01/12/2026: a cabeça de frente nos cantos do Gabarito, nos três estados (neutra, atenta com o agente trabalhando, firme quando uma trava recusou), em uma cor, e a cena da bancada. O desenho fica em `marca/fonte/mascote/`, escrito à mão na grade 64; `geradores/mascote.mjs` faz `dist/marca/mascote-*.svg`, em cor (tema claro), `-negativo` (tema escuro) e `-mono` (só a cabeça neutra). Na fonte, cada cor é `currentColor` com o nome do token em `data-token`, e o gerador troca uma pelo valor do outro em cada tema; nas máscaras ficam `white` e `black`, valores da máscara. As regras de uso ficam em [marca.md](marca.md#a-mascote).

O pelo pede um marrom, e o manual do IFSul não tem: `cor.baio` é escolha do modelo, âncora 500 `#ad8146`, com os outros nove tons misturados com branco ou preto nas mesmas proporções das outras famílias (o teste recalcula; os valores do estudo do desenho bateram com a mistura do repositório, sem diferença). A família só pinta a mascote, pelos semânticos `mascote.*` (pelo, sombra, focinho, tinta, nariz em repouso e com agente, máquina e selo), nos dois temas. O nariz segue o estado como o símbolo: `verde.700` em repouso, `azul.500` com agente, a tinta na recusa; é o mesmo nos dois temas porque se mede contra o focinho, que também é. O que dá forma à mascote entra em `tokens/pares-de-contraste.json` a 3:1, como objeto gráfico: o pelo e o notebook contra os três fundos, o nariz dos três estados contra o focinho, os olhos contra o pelo e o selo contra o notebook.

Por quê: com o hex do tema claro escrito em cada caminho, como no estudo, o negativo seria uma segunda cópia à mão e a cor da mascote mudaria sem passar pelo teste de contraste. Com o nome do token na fonte, a cor mora num lugar só, e o grupo que troca a paleta troca a mascote junto. A mascote é personagem e não sinal: o sinal continua o símbolo, e os cantos da cabeça a aproximam dele; por isso a regra do respiro e a de nunca usá-la como favicon ou ícone.
