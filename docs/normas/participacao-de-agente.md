# Participação de agente

Norma para marcar, na interface da aplicação, o conteúdo de que um agente participou: uma sugestão, um texto, uma análise, um trecho de código mostrado na tela.

**Por que existe.** Quem usa a aplicação precisa saber o que veio de um agente, para revisar com o cuidado certo. Duas falhas são comuns: o conteúdo de agente aparece igual ao resto, e ninguém o revisa; ou a marca de agente é lida como selo de qualidade ("o sistema aprovou"). A marca desta norma **identifica participação, não aprovação**. Ela não diz que o conteúdo está certo e não substitui a revisão humana.

Cada regra traz como conferir, para que um agente que escreve a interface consiga verificar o próprio trabalho. Os tokens citados estão em `tokens/semanticos/`, e o símbolo, em `dist/marca/`. O estilo computado de um elemento guarda o valor, não o `var(` que o produziu; por isso a conferência compara valores.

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

## O que fica marcado

- **Regra.** Todo conteúdo que um agente produziu ou mudou, e que a pessoa vai ler ou usar, leva a marca: sugestão de resposta, resumo, classificação, texto preenchido, trecho de código. — Conferir: na tela de pedidos da loja, a "Resposta sugerida para Carla" tem a marca; o pedido digitado por Ana Souza não tem.
- **Regra.** Conteúdo que a pessoa editou depois da sugestão continua marcado até ela confirmar ("Usar esta resposta"); depois de confirmado, a marca sai e o registro de quem confirmou fica. — Conferir: depois de clicar em "Usar esta resposta", o texto aparece sem a marca e o histórico do pedido diz "resposta confirmada por Ana Souza".
- **Regra.** A marca não aparece em botão de aprovar, em estado de sucesso nem em selo de verificado. — Conferir: nenhum `<button>`, nenhum elemento com `role="button"` e nenhum aviso de sucesso contém o símbolo de agente.

## A forma

- **Regra.** A marca é o símbolo em estado de agente (`dist/marca/simbolo-agente.svg`: os quatro cantos com o losango no meio) e, sempre ao lado dele, um texto curto que diz a participação ("Sugerido por agente", "Escrito com agente", "Resumo feito por agente"). — Conferir: cada ocorrência do símbolo tem um texto visível no mesmo elemento pai.
- **Regra.** O bloco de conteúdo com participação de agente tem fundo `agente.fundo`, contorno de 1 px em `agente.borda` e o rótulo em `agente.texto`; o conteúdo dentro dele fica em `texto.principal`, e o link, em `texto.link`. — Conferir: o `background-color` computado do bloco é igual a `doToken('--agente-fundo', 'background-color')`, depois de normalizar; o `border-top-color` do bloco é igual a `doToken('--agente-borda', 'border-top-color')`, depois de normalizar; e a `color` do rótulo é igual a `doToken('--agente-texto', 'color')`, depois de normalizar.
- **Regra.** No símbolo, o losango usa `simbolo.agente` e os cantos usam `simbolo.cor`. A diferença entre os dois nunca depende só da cor: é a forma (o losango) que diz "agente". — Conferir: com o símbolo em uma cor (`simbolo-agente-mono.svg`), o losango continua visível.
- **Regra.** Vários conteúdos de agente na mesma tela usam a mesma marca; não há variação por agente, por modelo nem por "confiança". — Conferir: todas as ocorrências na tela usam o mesmo arquivo de símbolo e o mesmo texto de rótulo.

## Tamanhos

- **Regra.** O símbolo aparece em 16, 20, 24, 32 ou 48 px, sempre com o texto. Abaixo de 16 px ele não é usado. — Conferir: a largura renderizada de cada símbolo está nessa lista.
- **Regra.** Em lista ou tabela, o símbolo tem a altura da linha de texto (16 ou 20 px) e fica antes do rótulo, nunca sozinho numa coluna. — Conferir: na lista de pedidos, a célula "Resposta" mostra o símbolo e "sugerida" juntos.

## Espera

Quando a pessoa pede algo a um agente e espera, a tela mostra que o trabalho está em andamento.

- **Regra.** A espera mostra o símbolo de agente com o losango pulsando (da opacidade 1 a 0,4 e de volta, num ciclo de `duracao.espera-agente`, linear; os cantos ficam parados) e um texto do que está sendo feito ("Escrevendo a resposta para Carla…"). — Conferir: só o losango tem `animation-name`, e a `animation-duration` computada é igual a `doToken('--duracao-espera-agente', 'animation-duration')`, depois de normalizar.
- **Regra.** Com `prefers-reduced-motion: reduce`, o símbolo fica parado e o texto continua. — Conferir: na emulação de movimento reduzido do navegador, `getAnimations()` no símbolo devolve uma lista vazia e o texto aparece.
- **Regra.** A região viva já existe antes do pedido: um contêiner com `role="status"` está no DOM, vazio, desde que a tela abre; o texto da espera entra nele depois do clique, e a conclusão também ("Resposta pronta.") ou o erro. Assim o leitor de tela anuncia cada etapa uma vez, e a animação não gera anúncio. — Conferir: antes do clique, `document.querySelector('[role="status"]')` existe e o `textContent` dele está vazio; depois, ele recebe o texto da espera e, no fim, o da conclusão.
- **Regra.** A espera mostra andamento real: erro e cancelamento aparecem como erro e cancelamento, e nunca há barra de progresso simulada nem porcentagem inventada. — Conferir: cortando a rede no meio do pedido, a tela mostra o erro ("Não consegui terminar a resposta. Tente de novo.") e a animação para.
- **Regra.** A pessoa pode cancelar a espera por um `<button>` "Cancelar" com o alvo de `layout.alvo-toque`. — Conferir: há um `<button>` "Cancelar" visível durante a espera, com pelo menos 44 px de altura.
- **Regra.** Ao terminar, a animação para e o conteúdo aparece já com a marca da seção "A forma". — Conferir: depois da resposta, `document.getAnimations()` não traz nenhuma animação do símbolo.

## Acessibilidade

- **Regra.** O símbolo é decorativo: `aria-hidden="true"` no SVG inline, ou `alt=""` no `<img>`. Quem carrega o sentido é o texto. — Conferir: o leitor de tela lê "Sugerido por agente" e não lê nada do símbolo.
- **Regra.** Os textos dentro do bloco têm contraste de texto sobre o fundo dele: `agente.texto`, `texto.principal` sobre `agente.fundo` e `texto.link` sobre `agente.fundo` estão em `tokens/pares-de-contraste.json`, com 4,5:1, nos dois temas. — Conferir: `npm test` passa com os três pares na lista.
- **Regra.** A marca de agente nunca é o único jeito de distinguir o conteúdo: o rótulo em texto também aparece no modo de alto contraste e na impressão. — Conferir: com `forced-colors: active`, o rótulo continua legível.

## Incorporação

- **Regra.** Para o símbolo seguir a cor do texto em volta (`currentColor`), use o SVG inline ou uma máscara CSS: `currentColor` não atravessa um `<img>`. — Conferir: no tema escuro, o símbolo inline muda de cor com o texto; o `<img>` usa o arquivo `-negativo`.
- **Regra.** Com o mesmo SVG inline mais de uma vez na página, os IDs internos (`ah-…`) ganham um sufixo por ocorrência, e as referências (`href="#…"`, `url(#…)`) acompanham. — Conferir: `document.querySelectorAll('[id]')` não devolve ID repetido.

## O que não fazer

- Não use robô, faísca, estrela, cérebro, varinha ou balão de conversa para indicar agente: a marca é o símbolo com o losango, e só ele. — Conferir: a busca por esses nomes nos arquivos de ícone e no texto alternativo da aplicação não acha nada usado como marca de agente.
- Não crie cor nova para agente fora de `agente.*` e `simbolo.agente`, nem gradiente, sombra ou brilho na marca. — Conferir: `node ferramentas/conferir-cores.mjs .` na aplicação não acha cor escrita à mão, e o bloco de agente não tem `box-shadow` nem `background-image`.
- Não escreva "inteligente", "mágico" nem "garantido" no rótulo; diga o que o agente fez. — Conferir: a busca por essas palavras nos rótulos da aplicação não acha nada.
- Não esconda a marca para a tela "parecer mais limpa", nem a mostre em conteúdo que só uma pessoa escreveu. — Conferir: as duas primeiras regras de "O que fica marcado" passam.
- Não simule digitação, letra a letra, de um texto que já chegou inteiro. — Conferir: o texto da resposta aparece de uma vez no DOM (um único `textContent` novo), sem atualizações por caractere.
