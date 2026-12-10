# Interface

Como a aplicação usa a identidade na tela: o papel de cada token semântico, onde a cor de ação entra e onde não entra, as famílias de letra e a voz dos textos. As normas de situações específicas ficam em `docs/normas/`: participação de agente (`docs/normas/participacao-de-agente.md`) e telas de computador (`docs/normas/telas-de-computador.md`, com a confirmação e os cinco estados de uma tela).

**Por que existe.** O token diz o valor; este documento diz o uso. Sem ele, o mesmo vermelho vira botão de destaque, ícone de erro e título de seção, e a pessoa perde o sinal de "aqui é importante". Com ele, o agente que escreve a tela sabe qual token usar e consegue conferir a tela pronta.

## O papel de cada token

Use o token semântico, nunca o primitivo (`cor.verde.700`) nem um hex. O primitivo só aparece no tema, por alias.

| Token | Papel |
|---|---|
| `fundo.base` | fundo da página |
| `fundo.elevado` | superfície sobre a página: painel, caixa de diálogo, cartão, menu aberto |
| `fundo.sutil` | faixa de separação dentro de uma superfície: cabeçalho de tabela, área de filtro |
| `texto.principal` | todo texto de leitura |
| `texto.secundario` | texto de apoio: legenda, data, contagem, dica de campo |
| `texto.link` | link dentro de texto corrido |
| `borda.padrao` | filete entre linhas, contorno de campo, divisória |
| `borda.foco` | contorno do foco do teclado, e só ele |
| `acao.primaria.fundo`, `acao.primaria.fundo-hover`, `acao.primaria.texto` | o botão da ação principal da área (salvar, enviar, avançar) |
| `acao.destaque.fundo`, `acao.destaque.fundo-hover`, `acao.destaque.texto` | a única ação de destaque da tela (abaixo, "Um destaque por tela") |
| `acao.destrutiva.fundo`, `acao.destrutiva.fundo-hover`, `acao.destrutiva.texto` | o botão que apaga ou desfaz (quando ele pede confirmação: `docs/normas/telas-de-computador.md`, "Confirmação") |
| `estado.sucesso.fundo`, `estado.sucesso.texto`, `estado.sucesso.borda` | aviso de que algo deu certo |
| `estado.erro.fundo`, `estado.erro.texto`, `estado.erro.borda` | erro, da pessoa ou do sistema |
| `estado.aviso.fundo`, `estado.aviso.texto`, `estado.aviso.borda` | algo que precisa de atenção mas não impede o trabalho (dado parcial, prazo perto) |
| `estado.info.fundo`, `estado.info.texto`, `estado.info.borda` | informação neutra que vale destacar |
| `interacao.hover` | fundo de linha, item de menu ou controle sob o mouse |
| `interacao.pressionado` | fundo do item escolhido ou em clique (a linha aberta no painel) |
| `interacao.esqueleto` | blocos do esqueleto enquanto carrega |
| `agente.fundo`, `agente.texto`, `agente.borda` | bloco de conteúdo com participação de agente (`docs/normas/participacao-de-agente.md`) |
| `simbolo.cor` | o símbolo da marca, nos cantos e na peça "pessoa" |
| `simbolo.agente` | o losango do símbolo em estado de agente |
| `simbolo.trava` | a moldura do símbolo quando uma trava recusou |
| `mascote.pelo`, `mascote.sombra`, `mascote.focinho`, `mascote.tinta`, `mascote.nariz.repouso`, `mascote.nariz.agente`, `mascote.maquina`, `mascote.selo` | a mascote Baia, e só ela (`docs/marca.md`, "A mascote"): nunca pintam texto, botão nem fundo de tela |

Cada token existe nos dois temas, com o mesmo nome; o contraste dos pares de texto é conferido em `tokens/pares-de-contraste.json`.

## Um destaque por tela

Cada tela tem no máximo um `acao.destaque`. Ele marca a ação que a pessoa veio fazer ali, quando ela é diferente da ação principal de formulário (o "Enviar pedido" no fim do carrinho da loja, por exemplo).

- Dois destaques na mesma tela se anulam: escolha um, e o outro vira `acao.primaria` ou um botão neutro.
- `acao.destrutiva` não conta para esse limite: pode aparecer em toda linha de uma tabela ("Apagar" em cada pedido). Quando ela pede confirmação, está em `docs/normas/telas-de-computador.md`, seção "Confirmação".
- Para conferir: na tela pronta, conte os elementos visíveis cujo `background-color` computado é a cor do destaque; o resultado é 0 ou 1.

```js
const destaque = getComputedStyle(document.documentElement).getPropertyValue('--acao-destaque-fundo').trim();
const amostra = Object.assign(document.createElement('i'), { style: `color: ${destaque}` });
document.body.append(amostra);
const cor = getComputedStyle(amostra).color; // a mesma forma rgb(…) do estilo computado
amostra.remove();
[...document.querySelectorAll('body *')].filter(el => el.checkVisibility() && getComputedStyle(el).backgroundColor === cor).length; // 0 ou 1
```

## A cor de ação pinta

Lista fechada. Fora dela, a cor de ação (`acao.primaria`, `acao.destaque`) não aparece.

- o fundo do botão da ação principal e do botão de destaque;
- o indicador do destino atual no menu lateral (a barra vertical) e da aba atual;
- a caixa de seleção e o botão de opção marcados;
- o link de texto, pela variante `texto.link`.

## A cor de ação nunca pinta

- texto corrido, título, rótulo de seção;
- ícone decorativo, ilustração, gráfico;
- fundo de área grande (cabeçalho, faixa, cartão);
- erro, aviso ou sucesso: esses têm `estado.*`;
- a marca de agente: essa tem `agente.*`;
- contorno de foco: esse é `borda.foco`.

## Tipografia

- Todo texto de interface é na família `fonte.familia.base` (Open Sans): títulos, rótulos, botões, parágrafos.
- Dado e código vão em `fonte.familia.mono` (Source Code Pro): número de pedido, valor em tabela, data em coluna, chave, trecho de código, comando.
- Pesos: `fonte.peso.regular` no texto, `fonte.peso.semibold` em rótulo e botão, `fonte.peso.bold` em título. Sem itálico para dar ênfase em interface.
- Tamanhos só da escala `fonte.tamanho.*`; o texto de leitura não fica abaixo de `fonte.tamanho.200`.
- Caixa-alta só em rótulo de seção (o título curto de um grupo no menu ou num painel), com espaçamento entre letras; nunca em botão, título de tela ou frase.

## Movimento

- Transições de estado (hover, abrir e fechar) usam `duracao.rapida`; painel e gaveta que entram usam `duracao.media`; mudança grande de área usa `duracao.lenta`. O ciclo da espera de agente é `duracao.espera-agente`.
- Com `prefers-reduced-motion: reduce`, as transições somem (ficam instantâneas) e nada se anima em ciclo.

## Voz

A interface fala como alguém da loja que sabe o que faz: frase curta, verbo no presente, sem jargão.

| Em vez de | Escreva |
|---|---|
| "Operação concluída com sucesso." | "Pedido salvo." |
| "Ocorreu um erro inesperado." | "O pedido não foi salvo. Tente de novo." |
| "Deseja realmente prosseguir com a exclusão?" | "Apagar 2 pedidos de Carla?" |
| "Nenhum registro encontrado." | "Nenhum pedido com esse nome." |
| "Processando…" | "Salvando o pedido…" |

- O botão diz o verbo da ação ("Salvar", "Enviar pedido"), não "OK".
- Datas perto de hoje em palavras ("hoje", "ontem", "há 3 dias"); a data completa fica na dica ou no detalhe.
- Sem exclamação, sem "por favor" em mensagem de erro, sem culpa da pessoa ("Você digitou errado" → "Falta o número da casa").

## O destaque do cliente

Quando a aplicação serve a um cliente que quer aparecer nela (a Loja da Ana, de Ana Souza), a identidade gera, por cliente, as variáveis `--cliente-destaque`, `--cliente-destaque-texto` e `--cliente-destaque-fundo-suave` (`dist/clientes/<slug>/cliente.css`; o contrato está em `clientes/LEIA-ME.md`).

O destaque do cliente pinta duas coisas, e mais nada:

- o selo do cliente no cabeçalho: o logotipo dele sobre `--cliente-destaque-fundo-suave` (ou sobre `--cliente-destaque`);
- o indicador do item selecionado na navegação, no lugar da cor de ação (a barra vertical do menu e a aba atual).

Nunca pinta: texto corrido, botão, ação destrutiva, erro, aviso, sucesso, a marca de agente, gráfico. A cor do cliente foi derivada para ter contraste de objeto gráfico (3:1), não de texto; por isso ela não pinta texto, e o texto sobre ela é sempre `--cliente-destaque-texto`.
