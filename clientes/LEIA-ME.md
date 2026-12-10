# Clientes

Uma aplicação feita pelo grupo pode servir a um cliente que quer aparecer nela: o logotipo dele no cabeçalho e a cor dele na tela. Cada cliente é uma pasta aqui, `clientes/<slug>/`, e o `npm run gerar` escreve o que a aplicação usa em `dist/clientes/<slug>/`.

O modelo publica esta pasta vazia: nenhum cliente inventado vai para a aplicação de ninguém. O exemplo fica em `exemplos/clientes/loja/`, fora daqui; para ver a saída dele, copie a pasta para cá e rode `npm run gerar` (e apague antes de lançar a versão).

## O contrato: `clientes/<slug>/cliente.json`

Cinco campos, nem mais nem menos. Campo faltando ou sobrando para o gerador com o nome do campo.

| Campo | O que é |
|---|---|
| `slug` | O nome da pasta: minúsculas, dígitos e hífen, começando por letra |
| `nome` | O nome do cliente, como aparece na tela |
| `cor` | A cor do cliente, uma só, em `#rrggbb` |
| `logotipo` | O logotipo para uso sobre fundo claro: um `.svg` nesta pasta, com `viewBox` e nome só de minúsculas, dígitos e hífen (`logotipo.svg`) |
| `logotipoNegativo` | O logotipo para uso sobre fundo escuro, idem |

```json
{
  "slug": "loja",
  "nome": "Loja da Ana",
  "cor": "#7a2fb5",
  "logotipo": "logotipo.svg",
  "logotipoNegativo": "logotipo-negativo.svg"
}
```

## O que a cor do cliente pinta

O destaque do cliente é forma, não texto corrido. Ele pinta o selo do cliente no cabeçalho (com o logotipo dele) e o indicador de item selecionado na navegação, e mais nada: nunca ação destrutiva, erro, aviso ou texto corrido. A lista fechada está em `docs/interface.md`.

## Como a cor vira variáveis

Para cada tema, o gerador (`geradores/clientes.mjs`):

1. testa a cor como veio contra `fundo.base` e `fundo.elevado`: com 3:1 nos dois (critério de objeto gráfico), ela fica, com a origem `oficial`;
2. se não passa, mistura-a com preto (tema claro) ou branco (tema escuro) em passos de 1 % até passar, com a origem `misturada 12 % com preto`, por exemplo;
3. escolhe o texto sobre o destaque: o branco ou o `cor.cinza.950`, o de mais folga acima de 4,5:1 (se nenhum passa, a mistura continua); sem `cor.cinza.950` nos primitivos, o gerador para e pede o tom;
4. faz o fundo suave: o destaque misturado 88 % com `fundo.elevado`, e `texto.principal` sobre ele precisa de 4,5:1.

O que não fecha com mistura nenhuma para e diz os pares e as razões, com 100 % de mistura e na melhor tentativa: o gerador nunca ajusta calado. Troque a cor do cliente (ou os fundos do tema).

## A saída: `dist/clientes/<slug>/`

- `cliente.css`: `--cliente-destaque`, `--cliente-destaque-texto` e `--cliente-destaque-fundo-suave`, nos dois temas, no mesmo esquema de tema do `identidade.css`;
- `cliente.json`: os valores resolvidos e a origem de cada um;
- os dois logotipos, copiados.
