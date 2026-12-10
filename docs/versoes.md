# Versões

A versão da identidade é a **tag** do git, no formato `vMAIOR.MENOR.CORRECAO` (semver), por exemplo `v1.4.2`. Não há número de versão em nenhum arquivo: a tag é a única fonte. A aplicação trava uma tag (`identidade.trava.json`) e só muda de versão quando alguém roda o instalador com outra.

## O que cada parte significa para tokens

O "contrato" da identidade com a aplicação são os **nomes** dos tokens: a aplicação escreve `var(--acao-primaria-fundo)` ou `temas.claro['texto.principal']`. Por isso:

| Mudança | Versão | Por quê |
|---|---|---|
| Remover um token | **maior** | Quem usava o nome fica sem valor (CSS cai no padrão do navegador, JS recebe `undefined`). |
| Renomear um token | **maior** | Para a aplicação, renomear é remover um nome e criar outro. |
| Mudar o `$type` de um token | **maior** | O valor muda de natureza (por exemplo, de número para dimensão). |
| Acrescentar um token | **menor** | Nada que a aplicação usa quebra. |
| Mudar a aparência de propósito (nova cor de ação, nova escala) | **menor** | Nomes intactos; a tela muda, então merece a atenção de uma versão menor. |
| Consertar um valor errado (hex digitado errado, contraste que falhava) | **correção** | Nomes intactos; a intenção da identidade não mudou. |
| Mudança só em documentação, testes ou geradores, com o mesmo `dist/` | **correção** | Ou nenhuma versão, se ninguém precisa dela. |

## O que cada parte significa para os arquivos de `dist/`

A aplicação também usa arquivos de `dist/` pelo nome e pelo tamanho (o símbolo num cabeçalho, o ícone no manifesto, o CSS de um cliente). Eles entram no contrato:

| Mudança | Versão | Por quê |
|---|---|---|
| Remover ou renomear um arquivo de `dist/` | **maior** | A aplicação que o carregava fica sem ele. |
| Acrescentar um arquivo | **menor** | Nada que a aplicação usa quebra. |
| Mudar o `viewBox` de `simbolo*`, `icone*`, `favicon*` ou `mascote*` (em `dist/marca/`) | **maior** | O desenho muda de proporção, e o lugar que a aplicação reservou para ele deixa de servir. |
| Mudar a altura do `viewBox` de `logotipo*` ou `sigla*` | **maior** | Idem, para a altura do cabeçalho. |
| Mudar só a largura do `viewBox` de `logotipo*` ou `sigla*` | **correção** | A largura muda com o nome da marca; o encaixe é pela altura. |
| Tirar o `viewBox` de um SVG de `dist/marca/` | **maior** | Sem `viewBox`, o desenho perde a proporção. |
| Mudar o conteúdo de um arquivo, com nome e `viewBox` iguais (a cor de um cliente, um traço do símbolo) | **correção** | O encaixe não muda; a ferramenta lista o arquivo em "arquivos alterados". |

O `viewBox` é comparado como número: `0 0 16 16` e `0 0 16.0 16` são o mesmo. O conteúdo é comparado pelo sha256 dos bytes.

Antes de `v1.0.0` valem as mesmas regras: assim ninguém precisa aprender exceção. A primeira tag do modelo é `v0.1.0`; o grupo lança `v1.0.0` quando a aplicação passar a depender da identidade a sério.

## A ferramenta

`node ferramentas/mudanca.mjs` compara a última tag com os tokens atuais e diz o mínimo:

```
$ node ferramentas/mudanca.mjs
desde v0.1.0: maior
  removidos: fundo.sutil
próxima versão: v1.0.0
```

Ela detecta remoção (maior), acréscimo (menor) e valor ou conteúdo alterado (correção), nos tokens e nos arquivos de `dist/` (com o `viewBox` dos SVG da marca, pelas regras acima). Sem `--tag`, compara com o `dist/` do disco: rode `npm run gerar` antes. Não sabe a intenção: se um valor mudou de propósito, suba a menor; se mudou o `$type`, ela vê só um valor alterado, e quem sobe a maior é você. Na CI, quando uma tag `v*` chega, `node ferramentas/mudanca.mjs --tag <tag>` compara com a tag anterior e **falha** se a tag sobe menos do que a mudança pede (por exemplo, removeu token numa correção).

## Lançar uma versão

```
npm test                                  # tudo verde, dist/ em dia
node ferramentas/mudanca.mjs              # qual versão a mudança pede
git tag -a v0.2.0 -m "v0.2.0: acrescenta fundo.destaque"
git push origin main v0.2.0               # a CI testa e cria a release com identidade-v0.2.0.zip
```

Tag publicada não se move nem se apaga: a aplicação travou o commit dela, e o `--conferir` acusa tag movida. Errou? Lance a próxima correção.
