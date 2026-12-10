# Telas de computador

Norma para as telas da aplicação usadas com mouse e teclado, numa tela larga: a área de trabalho de quem atende os pedidos da loja, por exemplo. O celular segue as mesmas regras de cor, de letra e de voz (`docs/interface.md`); o que muda aqui é a densidade, o esqueleto da tela, o teclado, a confirmação e os estados.

**Por que existe.** Uma tela de trabalho é usada horas por dia. Sem regra, cada tela inventa a própria altura de linha, o próprio menu e o próprio jeito de confirmar, e quem usa precisa reaprender a cada uma. Com os números num lugar só (`tokens/primitivos/layout.json`), o agente que escreve a tela tem como conferir o que fez.

Cada regra traz como conferir. O estilo computado guarda o valor, não o `var(` que o produziu; por isso a conferência compara valores.

Onde a conferência compara uma cor, uma duração ou uma medida com um token, ela compara **depois de normalizar**: o token sai como foi escrito (`#edf3f9`, `2400ms`), e o estilo computado de um elemento vem em outra forma (`rgb(237, 243, 249)`, `2.4s`). A função abaixo põe o valor do token num elemento-sonda e devolve a forma computada da mesma propriedade (cor em `rgb(…)`, duração em segundos, medida em px), para a comparação ser direta. Cada conferência diz "igual a `doToken(…)`, depois de normalizar".

```js
// O valor de um token na forma do estilo computado da propriedade dada.
function doToken(variavel, propriedade) {
  const valor = getComputedStyle(document.documentElement).getPropertyValue(variavel).trim();
  const sonda = document.createElement('i');
  // Em bloco, para a altura não vir 'auto'; fora do fluxo e invisível, para não mexer na página medida.
  Object.assign(sonda.style, { display: 'block', position: 'absolute', visibility: 'hidden' });
  sonda.style.setProperty(propriedade, valor);
  document.body.append(sonda);
  const normalizado = getComputedStyle(sonda).getPropertyValue(propriedade);
  sonda.remove();
  return normalizado;
}
```

## Duas densidades

Os controles que esta norma mede são os elementos de `a:not(p a), button, input, select, [role=button], [tabindex]:not([tabindex="-1"])`. O link dentro de texto corrido (`p a`) fica isento, como a WCAG 2.5.8 permite.

- **Regra.** Fora de linha densa, todo controle tem altura de pelo menos `layout.alvo-toque`. Use `<button>` nativo para ação e `<a>` para navegação; `role="button"` só quando não houver como usar o elemento nativo. — Conferir: para cada elemento do seletor acima fora de linha densa, `getBoundingClientRect().height` é pelo menos `parseFloat(doToken('--layout-alvo-toque', 'height'))`.
- **Regra.** Linha de tabela e item de lista podem usar a densidade de `layout.linha-densa`, mas só com `pointer: fine` (mouse ou trackpad); dentro dessa linha, os controles podem ter a altura dela. Com toque, a linha e os controles voltam a `layout.alvo-toque`. — Conferir: o CSS da linha densa está dentro de `@media (pointer: fine)`; na emulação de toque do navegador, a linha e os controles dela medem pelo menos o alvo de toque.
- **Regra.** Nada do seletor acima fica abaixo de `layout.linha-densa`, nem ícone solto. — Conferir: nenhum elemento do seletor tem altura ou largura menor que `parseFloat(doToken('--layout-linha-densa', 'height'))`.
- **Regra.** Em `<table>`, a altura vai nas células (`td`, `th`), porque `min-height` não vale em linha de tabela. — Conferir: a altura de cada `tr` medida no navegador é a do token.

## Esqueleto

A tela de trabalho tem três partes: o menu lateral, a barra do topo e a área de conteúdo, que em geral é uma lista com um painel de detalhe.

- **Regra.** O menu lateral tem a largura de `layout.menu.largura`, no máximo seis destinos, e o destino atual marcado com `aria-current="page"`, com peso de fonte maior e uma barra vertical de 3 px na cor de ação. — Conferir: a largura do menu é a do token, ele tem até seis links, e exatamente um tem `aria-current="page"`.
- **Regra.** A barra do topo tem a altura de `layout.barra.altura` e leva o nome da área, a busca e o que for da conta (a pessoa, sair). A busca abre com `Ctrl+K` (`Cmd+K` no macOS). Atalho de tecla única (como `/`) só se a pessoa puder desligá-lo ou trocá-lo nas preferências (WCAG 2.1.4). — Conferir: `Ctrl+K` fora de um campo põe o foco na busca; se houver atalho de tecla única, a tela de preferências tem a opção de desligá-lo, e com ela desligada a tecla não faz nada.
- **Regra.** A lista abre o item escolhido num painel à direita com a largura de `layout.painel.largura`, sem tirar a lista da tela. A linha aberta no painel tem `aria-current="true"`. `Esc` fecha o painel e devolve o foco à linha de onde ele veio. — Conferir: com um pedido aberto, a lista continua visível e só a linha dele tem `aria-current="true"`; `Esc` fecha o painel e `document.activeElement` volta a ser essa linha.
- **Regra.** No painel, a ação principal do item fica embaixo, sempre no mesmo lugar, e as informações vão de cima para baixo da mais usada para a menos usada. — Conferir: em dois pedidos diferentes, o botão principal tem a mesma posição.

## Tabela densa

- **Regra.** Quando a largura não cabe, a tabela esconde as colunas de menor importância (por *container query* sobre a área da tabela), e nunca rola para o lado. — Conferir: estreitando a janela, as colunas somem uma a uma, e o `scrollWidth` da tabela nunca passa da largura dela.
- **Regra.** Número que soma ou compara (valor, quantidade) fica alinhado à direita, na fonte de dado de `docs/interface.md`. — Conferir: a coluna "Total" tem `text-align: right` e a mesma `font-family` computada do código.
- **Regra.** A linha inteira abre o detalhe (clique e `Enter`). Passar o mouse pinta a linha com `interacao.hover`; a linha aberta fica com `interacao.pressionado`. — Conferir: clicar em qualquer célula abre o pedido; o `background-color` da linha aberta é igual a `doToken('--interacao-pressionado', 'background-color')`, depois de normalizar.
- **Regra.** Separe linhas por um filete em `borda.padrao`, sem listras alternadas. — Conferir: nenhuma regra `nth-child(even)` ou `nth-child(odd)` pinta o fundo das linhas.
- **Regra.** A lista não põe no DOM mais de 200 linhas de uma vez: pagina ou carrega aos poucos, e diz quantas há ao todo. — Conferir: com 1000 pedidos, `document.querySelectorAll('tbody tr').length` é no máximo 200 e o total aparece na tela.

## Teclado e foco

- **Regra.** Tudo o que se faz com o mouse se faz com o teclado: `Tab` percorre os controles na ordem da leitura; `Enter` abre; `Esc` fecha. — Conferir: dá para abrir, ler e fechar um pedido sem tocar no mouse.
- **Regra.** Navegar a lista com `↑` e `↓` é opção, e só vale com o padrão completo: a tabela com `role="grid"`, uma linha com `tabindex="0"` e as outras com `tabindex="-1"`, e o `tabindex="0"` andando com a seta. Sem isso, a lista é navegada só com `Tab`. — Conferir: se as setas movem o foco, a tabela tem `role="grid"` e exatamente uma linha com `tabindex="0"`, que é a focada.
- **Regra.** O foco do teclado é visível: contorno de 2 px em `borda.foco`, afastado 2 px do elemento. Nunca `outline: none` sem um substituto. — Conferir: navegando com `Tab`, todo controle focado tem `outline-width` de 2 px e `outline-color` igual a `doToken('--borda-foco', 'outline-color')`, depois de normalizar.

## Confirmação

A ação destrutiva **irreversível** (apaga sem volta, manda algo para fora, desfaz o trabalho de outra pessoa) pede confirmação, e a confirmação mostra o efeito antes. A ação destrutiva que se desfaz com um clique não pede confirmação: ela acontece e oferece "Desfazer" no aviso.

- **Regra.** A caixa de confirmação diz o verbo e o objeto ("Apagar 3 pedidos de Ana Souza?"), lista o que vai acontecer e diz o que não volta ("Os pedidos somem da lista e do histórico. Não dá para desfazer."). — Conferir: o texto da caixa tem o número e o nome do que será afetado.
- **Regra.** Os dois botões são "Voltar" e o verbo repetido ("Apagar 3 pedidos"), nunca "Sim" e "Não". O botão da ação usa `acao.destrutiva.fundo` e `acao.destrutiva.texto` (`acao.destrutiva.fundo-hover` ao passar o mouse). — Conferir: o rótulo do botão de ação começa pelo verbo da pergunta, e o `background-color` dele é igual a `doToken('--acao-destrutiva-fundo', 'background-color')`, depois de normalizar.
- **Regra.** O foco abre em "Voltar". O botão da ação fica desabilitado depois da primeira ativação, até a caixa fechar, para um `Enter` segurado ou um clique duplo não confirmarem duas vezes. — Conferir: ao abrir a caixa, o foco está em "Voltar"; segurar `Enter` sobre o botão da ação apaga uma vez só.
- **Regra.** A caixa tem `role="alertdialog"`, o título ligado por `aria-labelledby` e o texto do efeito por `aria-describedby`, e o foco fica preso nela até fechar. — Conferir: com a caixa aberta, `Tab` não sai dela, e o leitor de tela lê o título e o efeito.
- **Regra.** A ação reversível mostra o aviso com "Desfazer" (um `<button>`), e o aviso dura o bastante para a pessoa achar o botão (regra do aviso temporário, abaixo). — Conferir: depois de arquivar um pedido, o aviso tem um `<button>` "Desfazer" que o traz de volta.

## Os cinco estados de uma tela

Toda tela que mostra dados passa por cinco estados. Os cinco precisam estar desenhados antes de a tela ir para o ar.

### Vazio

- **Regra.** Sem nada para mostrar, a tela diz por que e o que fazer ("Nenhum pedido hoje. Quando chegar um, ele aparece aqui."), sem ilustração que ocupe a tela. — Conferir: com a lista vazia, há uma frase com o motivo e, quando couber, o botão do próximo passo.

### Carregando

- **Regra.** Enquanto carrega, a área mostra o esqueleto do conteúdo (blocos em `interacao.esqueleto` no lugar das linhas), nunca um indicador girando sobre a página inteira. — Conferir: durante o carregamento, a área tem `aria-busy="true"` e os blocos têm `background-color` igual a `doToken('--interacao-esqueleto', 'background-color')`, depois de normalizar.
- **Regra.** O botão que enviou algo fica desabilitado e diz o que faz no gerúndio ("Salvando…") até a resposta; mandar duas vezes não cria dois registros. — Conferir: clicar duas vezes em "Salvar" grava um pedido só.

### Erro

- **Regra.** Erro da pessoa (campo inválido) fica junto do campo, com a frase do que fazer, ligado a ele por `aria-describedby` ou `aria-errormessage`, com `aria-invalid="true"` e o texto digitado preservado. — Conferir: depois do erro, o campo guarda o que foi digitado, tem `aria-invalid="true"`, e o id da mensagem está no `aria-describedby` ou no `aria-errormessage` dele.
- **Regra.** Erro do sistema (o servidor não respondeu) aparece num contêiner com `role="alert"`, em `estado.erro`, e diz o que aconteceu, o que não aconteceu e o que fazer ("O pedido não foi salvo. Tente de novo em instantes."), sem código interno nem pilha de chamadas. Erro não some sozinho. — Conferir: derrubando o servidor, a mensagem está num `role="alert"`, não tem `Error:`, `stack` nem código HTTP solto, e continua na tela até a pessoa fechá-la.

### Parcial

- **Regra.** Quando só parte dos dados chegou (um filtro que limitou, uma fonte que falhou), a tela mostra o que tem e diz o que falta ("Mostrando 50 de 312 pedidos" ou "Os pagamentos não carregaram; o resto está aqui."), em `estado.aviso`. — Conferir: com uma das fontes desligada, a lista aparece e o aviso diz qual parte faltou.

### Cheio

- **Regra.** Com muitos itens, vale a regra das 200 linhas da tabela densa, e a tela diz o total. — Conferir: com 1000 pedidos, o total aparece e a lista tem no máximo 200 linhas no DOM.
- **Regra.** Um aviso de que deu certo ("Pedido salvo") aparece perto de onde a ação foi feita, com `role="status"`, fica pelo menos 5 s, e pausa enquanto o mouse está sobre ele ou o foco está dentro dele. — Conferir: o aviso tem `role="status"`; com o mouse em cima, ele não some depois de 5 s.

## Os cortes de largura

Os cortes ficam nos tokens `layout.corte.estreito` (640 px), `layout.corte.medio` (1024 px) e `layout.corte.largo` (1280 px). O CSS não lê variável dentro de `@media`, então a media query escreve o número e cita o token num comentário; o JSON e o módulo da identidade trazem o valor para o código.

- **Regra.** A partir de `layout.corte.largo`: menu lateral, lista e painel, lado a lado. — Conferir: com 1280 px de largura, as três partes aparecem juntas.
- **Regra.** De `layout.corte.medio` até o largo: o menu encolhe para os ícones (`layout.menu.largura-compacta`), com o nome no `aria-label` e na dica, e o detalhe abre na área inteira, com "Voltar" para a lista. — Conferir: com 1100 px, a largura do menu é a do token compacto e cada ícone tem `aria-label`.
- **Regra.** De `layout.corte.estreito` até o médio: o menu vira uma gaveta, aberta por um botão na barra do topo. — Conferir: com 800 px, o menu só aparece ao apertar o botão, e `Esc` fecha a gaveta.
- **Regra.** Abaixo de `layout.corte.estreito`: barra de navegação embaixo, com até cinco destinos, e cada item da lista em duas linhas. Se o menu tem seis destinos, o sexto destino vai para um item "Mais", o último da barra, que abre a lista dos que não couberam. — Conferir: com 400 px, a navegação fica no rodapé com no máximo cinco itens, e o sexto destino aparece dentro de "Mais".
- **Regra.** Em nenhuma largura a página rola para o lado, nem em 320 px de largura (WCAG 1.4.10, refluxo): a guarda dos testes de ponta a ponta confere `document.documentElement.scrollWidth <= window.innerWidth` em 320 × 640 e em 360 × 740. — Conferir: o teste roda nas duas janelas e passa.
- **Regra.** Media query com número cita o token num comentário (`@media (min-width: 1280px) /* layout.corte.largo */`). — Conferir: a busca por `min-width:` no CSS só acha linhas com o comentário do token.

## Tokens da norma

| Token | Uso |
|---|---|
| `layout.alvo-toque` | altura mínima de controle |
| `layout.linha-densa` | linha de tabela e lista com `pointer: fine` |
| `layout.menu.largura` | menu lateral aberto |
| `layout.menu.largura-compacta` | menu de ícones |
| `layout.painel.largura` | painel de detalhe |
| `layout.barra.altura` | barra do topo |
| `layout.corte.estreito`, `layout.corte.medio`, `layout.corte.largo` | cortes de largura |

## O que não fazer

- Não ponha a tabela dentro de uma caixa com rolagem lateral; esconda colunas. — Conferir: nenhum ancestral da tabela tem `overflow-x: auto` ou `scroll`.
- Não abra o detalhe numa janela por cima da lista, a não ser abaixo de `layout.corte.medio`. — Conferir: com 1280 px, abrir um pedido não cria `role="dialog"` nem `role="alertdialog"`.
- Não use "Sim" e "Não" na confirmação, nem confirmação para ação que se desfaz com um clique. — Conferir: nenhum botão de caixa de confirmação tem o rótulo "Sim" ou "Não", e arquivar (reversível) não abre caixa.
- Não troque o esqueleto por um indicador girando sobre a página. — Conferir: durante o carregamento, nenhum elemento com animação cobre a área inteira da página.
- Não esconda o foco do teclado. — Conferir: a busca por `outline: none` e `outline: 0` no CSS só acha regras com um substituto em `:focus-visible`.
- Não invente altura de linha, largura de menu ou corte fora dos tokens. — Conferir: `node ferramentas/conferir-cores.mjs .` não acha cor solta, e a busca por `232px`, `468px`, `52px`, `64px`, `36px` e `44px` no CSS da aplicação não acha nada fora de comentário de token.
