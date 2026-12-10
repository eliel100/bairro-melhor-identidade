#!/usr/bin/env node
// O livro da identidade: um livro.html autocontido (CSS, fontes e SVGs como data:), repintado dos mesmos tokens,
// com os dois temas e um botão de tema. Os capítulos ficam em livro/capitulos/ (HTML simples, com marcadores
// <!-- livro:<nome> --> que este gerador troca pelo que sai dos tokens e de dist/).
//   npm run livro                 escreve livro/dist/livro.html (fora do git; a release anexa)
//   npm run livro -- --rascunho   monta mesmo sem a marca ou as fontes, com "peça ausente" no lugar
//   npm run livro -- --pdf        também livro/dist/livro.pdf, por um navegador sem janela, se houver
// Por que fora do git: com as fontes em base64, o arquivo tem centenas de milhares de caracteres aleatórios, que
// dariam achados falsos na varredura de termos e ficariam no histórico para sempre.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { carregar, TEMAS } from './lib/carregar.mjs';
import { css as cssDaIdentidade } from './lib/gerar.mjs';
import { contraste } from './lib/cor.mjs';
import { nomeCss } from './lib/tokens.mjs';
import { lerCliente, derivarCliente } from './clientes.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SAIDA_PADRAO = 'livro/dist/livro.html';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const v = nome => `var(${nomeCss(nome)})`;
const n2 = x => x.toFixed(2).replace('.', ',');
const svgData = texto => `data:image/svg+xml;base64,${Buffer.from(texto).toString('base64')}`;

// Os arquivos de dist/marca/ que o livro mostra (a frente de marca os gera; seção 5.2 do desenho).
const ESTADOS = [
  ['simbolo-livre', 'livre', 'só os cantos'],
  ['simbolo', 'pessoa', 'cantos e quadrado: o padrão, o do logotipo'],
  ['simbolo-agente', 'agente', 'cantos e losango'],
  ['simbolo-trava', 'trava recusou', 'a moldura fechada e o quadrado'],
];
// A mascote (geradores/mascote.mjs; docs/marca.md, "A mascote"): a cabeça nos três estados e a cena da bancada.
const MASCOTE = [
  ['mascote-cabeca-neutra', 'neutra', 'em repouso'],
  ['mascote-cabeca-atenta', 'atenta', 'agente trabalhando'],
  ['mascote-cabeca-firme', 'firme', 'trava recusou'],
  ['mascote-bancada', 'na bancada', 'a cena'],
];
export const PECAS_DA_MARCA = [
  ...ESTADOS.flatMap(([n]) => [`${n}.svg`, `${n}-negativo.svg`, `${n}-mono.svg`]),
  'logotipo.svg', 'logotipo-negativo.svg', 'logotipo-mono.svg', 'sigla.svg', 'sigla-negativo.svg', 'sigla-mono.svg',
  'icone.svg', 'icone-maskable.svg', 'icone-mono.svg', 'favicon.svg',
  ...MASCOTE.flatMap(([n]) => [`${n}.svg`, `${n}-negativo.svg`]),
];

// O portão de autocontenção: tudo o que faria o navegador buscar algo fora do arquivo. Vale qualquer caixa, valor
// com ou sem aspas, cada candidato do srcset, @import, image-set(, poster, <object data>, <form action>, o refresh do
// <meta> e url( escrito com escape de CSS (u\72l(). Fica de fora só data: e âncora (#).
const dentro = valor => /^(data:|#)/i.test(valor.trim());
// Desfaz os escapes de CSS (\72 é "r"), para u\72l( ser lido como url(.
const semEscapesCss = t => t.replace(/\\([0-9a-f]{1,6})\s?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, '$1');

export function foraDoLivro(html) {
  const achados = [];
  const achar = (indice, texto) => achados.push({ indice, texto });
  // Atributos, só dentro de tags (o texto do livro pode falar de src= sem ser atributo).
  for (const tag of html.matchAll(/<[a-z][^>]*>/gi)) {
    const t = tag[0];
    // [\s/:] antes do nome: pega também <img/src=…> e xlink:href=….
    for (const a of t.matchAll(/[\s/:](src|href|srcset|poster|data|action)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
      const nome = a[1].toLowerCase();
      const valor = a[2] ?? a[3] ?? a[4];
      // No srcset, os candidatos se separam por vírgula depois do descritor (2x, 640w) ou por vírgula e espaço; a
      // vírgula de dentro de um data: (base64,…) não separa.
      const candidatos = nome === 'srcset'
        ? valor.split(/(?<=\s\d+(?:\.\d+)?[wx])\s*,\s*|,\s+/).map(c => c.trim().split(/\s+/)[0]).filter(Boolean)
        : [valor];
      for (const c of candidatos) if (!dentro(c)) achar(tag.index + a.index, `${nome}="${c}"`);
    }
    if (/^<meta\b/i.test(t) && /http-equiv\s*=\s*["']?refresh/i.test(t)) {
      const destino = /content\s*=\s*["'][^"']*url\s*=\s*['"]?([^'";]+)/i.exec(t);
      if (destino && !dentro(destino[1])) achar(tag.index, `refresh "${destino[1].trim()}"`);
    }
  }
  // CSS, no texto inteiro, sem escapes: primeiro os @import (que podem trazer url()), depois image-set( e url(.
  let css = semEscapesCss(html);
  css = css.replace(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?/gi, (m, alvo, indice) => {
    if (!dentro(alvo)) achar(indice, `@import "${alvo}"`);
    return ' '.repeat(m.length);
  });
  for (const m of css.matchAll(/image-set\(([^)]*)\)/gi)) {
    for (const c of m[1].matchAll(/["']([^"']+)["']/g)) if (!dentro(c[1])) achar(m.index, `image-set("${c[1]}")`);
  }
  for (const m of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^'")\s]*))\s*\)/gi)) {
    const valor = m[1] ?? m[2] ?? m[3];
    if (!dentro(valor)) achar(m.index, `url(${valor})`);
  }
  return achados.sort((a, b) => a.indice - b.indice).map(a => a.texto);
}

// O contexto de uma montagem: as entradas, as faltas e os auxiliares que os marcadores usam.
function contexto(e) {
  const faltas = [];
  const passos = new Map();
  // `passo`: o que fazer para a peça existir, dito no erro.
  const falta = (peca, passo = 'rode npm run gerar') => {
    if (!faltas.includes(peca)) { faltas.push(peca); passos.set(peca, passo); }
    return `<div class="ausente">peça ausente: <code>${esc(peca)}</code></div>`;
  };
  // Uma peça de marca como imagem; com o tema, a de cor no claro e a negativa no escuro.
  const img = (nome, alt = '', classe = '') => (e.marca[nome]
    ? `<img${classe ? ` class="${classe}"` : ''} src="${svgData(e.marca[nome])}" alt="${esc(alt)}">`
    : falta(`dist/marca/${nome}`));
  const imgTema = (base, alt) => `${img(`${base}.svg`, alt, 'so-claro')}${img(`${base}-negativo.svg`, alt, 'so-escuro')}`;
  // Um SVG inline (para currentColor), com os IDs internos renomeados por instância: dois SVGs iguais na mesma
  // página não podem ter o mesmo id.
  let instancias = 0;
  // `classe`: so-claro ou so-escuro, para a peça de cor e a negativa trocarem com o tema, como no <img>.
  const svgInline = (nome, classe = '') => {
    if (!e.marca[nome]) return falta(`dist/marca/${nome}`);
    const sufixo = `i${++instancias}`;
    let texto = e.marca[nome].replace(/<svg\b/, `<svg${classe ? ` class="${classe}"` : ''} aria-hidden="true" focusable="false"`);
    for (const [, idOriginal] of e.marca[nome].matchAll(/\bid="([^"]+)"/g)) {
      const novo = `${idOriginal}-${sufixo}`;
      texto = texto.split(`id="${idOriginal}"`).join(`id="${novo}"`).split(`#${idOriginal}"`).join(`#${novo}"`).split(`#${idOriginal})`).join(`#${novo})`);
    }
    return texto;
  };
  return { e, faltas, passos, falta, img, imgTema, svgInline };
}

const versaoEmTexto = versao => (!versao ? 'sem versão publicada'
  : versao.temTag ? versao.descricao : `sem versão publicada (commit ${versao.commit})`);
const dataDaTag = versao => (versao?.temTag && versao.data ? `, tag de ${versao.data}` : '');

export const MARCADORES = {
  capa: ({ e, imgTema }) => `
    <div class="capa-marca">${imgTema('logotipo', e.config.nome)}</div>
    <h1>Livro da identidade</h1>
    <p class="capa-nome">${esc(e.config.nome)}</p>
    <p class="capa-versao"><code>${esc(versaoEmTexto(e.versao))}</code></p>`,

  colofao: ({ e }) => `
    <p>Gerado por <code>geradores/livro.mjs</code> a partir de <code>tokens/</code> e de <code>dist/</code>, na versão
      <code>${esc(versaoEmTexto(e.versao))}</code>${esc(dataDaTag(e.versao))}${e.versao?.commit ? `, commit <code>${esc(e.versao.commit)}</code>` : ''}.</p>
    <p>${esc(e.config.descricao ?? '')}</p>`,

  paleta: ({ e }) => {
    const grupos = new Map();
    for (const t of e.id.primitivos.values()) {
      if (t.tipo !== 'color') continue;
      const partes = t.nome.split('.');
      const grupo = partes.length > 2 ? partes[1] : 'base';
      if (!grupos.has(grupo)) grupos.set(grupo, []);
      grupos.get(grupo).push(t);
    }
    return [...grupos].map(([grupo, tokens]) => `
      <figure class="familia"><figcaption>${esc(grupo)}</figcaption><ul class="faixa">${tokens.map(t => {
        const hex = e.id.valores.primitivos.get(t.nome).slice(0, 7);
        const tinta = contraste(hex, '#000000') >= contraste(hex, '#ffffff') ? 'preto' : 'branco';
        return `<li class="tinta-${tinta}" style="background: ${v(t.nome)}"><span>${esc(t.nome.split('.').at(-1))}</span><code>${esc(hex)}</code></li>`;
      }).join('')}</ul></figure>`).join('');
  },

  sumario: ({ e }) => {
    const itens = e.capitulos.map(c => /<section[^>]*\bid="([^"]+)"[^>]*>\s*<h2>([^<]+)<\/h2>/.exec(c.html)).filter(Boolean);
    return `<nav class="sumario" aria-label="Sumário"><ol>${itens.map(([, ancora, titulo]) => `<li><a href="#${ancora}">${esc(titulo)}</a></li>`).join('')}</ol></nav>`;
  },

  versao: ({ e }) => `<code>${esc(versaoEmTexto(e.versao))}</code>`,

  // O nome da marca, de identidade.config.json: o capítulo não escreve o nome à mão.
  nome: ({ e }) => esc(e.config.nome),

  // O papel de cada semântico, com a amostra nos dois temas lado a lado. O identidade.css só troca o tema no :root,
  // então cada coluna mostra o valor resolvido daquele tema (que sai dos tokens, não de um hex escrito aqui).
  papeis: ({ e }) => `
    <table class="papeis"><thead><tr><th scope="col">Token</th>${TEMAS.map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${[...e.id.temas.claro.values()]
      .filter(t => t.tipo === 'color').map(t => `
      <tr><th scope="row"><code>${esc(t.nome)}</code></th>${TEMAS.map(tema => `<td><span class="amostra" style="background: ${e.id.valores[tema].get(t.nome)}"></span><code>${esc(e.id.valores[tema].get(t.nome).slice(0, 7))}</code></td>`).join('')}</tr>`).join('')}
    </tbody></table>`,

  contraste: ({ e }) => `
    <table class="contraste"><thead><tr><th scope="col">Par</th><th scope="col">Mínimo</th>${TEMAS.map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${e.id.pares.map(p => `
      <tr><th scope="row"><code>${esc(p.texto)}</code> sobre <code>${esc(p.fundo)}</code></th><td>${n2(p.minimo)}:1</td>${TEMAS.map(tema => {
        const r = contraste(e.id.valores[tema].get(p.texto), e.id.valores[tema].get(p.fundo));
        return `<td class="${r >= p.minimo ? 'passa' : 'falha'}">${n2(r)}:1</td>`;
      }).join('')}</tr>`).join('')}
    </tbody></table>`,

  tipos: ({ e }) => {
    const tamanhos = [...e.id.primitivos.values()].filter(t => t.nome.startsWith('fonte.tamanho.')).reverse();
    return `
    <div class="familias">
      <p style="font-family: ${v('fonte.familia.base')}"><code>fonte.familia.base</code> Pedido salvo. A Loja da Ana abre às 9 h.</p>
      <p style="font-family: ${v('fonte.familia.mono')}"><code>fonte.familia.mono</code> pedido 1042 · R$ 89,90 · 2026-11-27</p>
    </div>
    <div class="pesos">${[...e.id.primitivos.values()].filter(t => t.nome.startsWith('fonte.peso.')).map(t => `<p style="font-weight: ${v(t.nome)}"><code>${esc(t.nome)}</code> ${esc(e.config.nome)}</p>`).join('')}</div>
    <div class="tamanhos">${tamanhos.map(t => `<p style="font-size: ${v(t.nome)}"><code>${esc(t.nome)}</code> Pedido salvo</p>`).join('')}</div>`;
  },

  escalas: ({ e }) => {
    const de = prefixo => [...e.id.primitivos.values()].filter(t => t.nome.startsWith(prefixo));
    return `
    <h3>Espaço</h3><ul class="escala">${de('espaco.').map(t => `<li><span class="barra" style="width: ${v(t.nome)}"></span><code>${esc(t.nome)}</code></li>`).join('')}</ul>
    <h3>Raio</h3><ul class="raios">${de('raio.').map(t => `<li><span class="caixa" style="border-radius: ${v(t.nome)}"></span><code>${esc(t.nome)}</code></li>`).join('')}</ul>
    <h3>Sombra</h3><ul class="sombras">${de('sombra.').map(t => `<li><span class="caixa" style="box-shadow: ${v(t.nome)}"></span><code>${esc(t.nome)}</code></li>`).join('')}</ul>`;
  },

  // Layout e duração vêm da seção 4.1; até existirem nos tokens, são peça ausente.
  'layout-duracao': ({ e, falta }) => {
    const de = prefixo => [...e.id.primitivos.values()].filter(t => t.nome.startsWith(prefixo));
    const valor = t => { const x = e.id.valores.primitivos.get(t.nome); return typeof x === 'object' ? `${x.value}${x.unit}` : String(x); };
    const tabela = (lista, arquivo) => (lista.length
      ? `<table class="medidas"><tbody>${lista.map(t => `<tr><th scope="row"><code>${esc(t.nome)}</code></th><td><code>${esc(valor(t))}</code></td><td>${esc(t.descricao ?? '')}</td></tr>`).join('')}</tbody></table>`
      : falta(arquivo, `acrescente os tokens em ${arquivo} (seção 4.1 do desenho)`));
    return `<h3>Layout</h3>${tabela(de('layout.'), 'tokens/primitivos/layout.json')}<h3>Duração</h3>${tabela(de('duracao.'), 'tokens/primitivos/duracao.json')}`;
  },

  // A grade 16 × 16 do símbolo, desenhada aqui, por cima do símbolo da marca. A grade vai inline, para currentColor
  // seguir a cor do texto nos dois temas (num <img>, ela sairia preta no escuro).
  'simbolo-construcao': ({ imgTema }) => {
    const linhas = Array.from({ length: 17 }, (_, i) => `<path d="M${i} 0V16M0 ${i}H16"/>`).join('');
    const grade = `<svg class="grade" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="0.04">${linhas}</svg>`;
    return `<figure class="construcao"><div class="quadro">${imgTema('simbolo', 'o símbolo na grade de 16 por 16')}${grade}</div><figcaption>Grade de 16 × 16, coordenadas inteiras, margem 1.</figcaption></figure>`;
  },

  reducao: ({ imgTema }) => `<div class="reducao">${[48, 32, 24, 20, 16].map(px => `<figure>${imgTema('simbolo', `símbolo a ${px} px`).replaceAll('<img', `<img width="${px}" height="${px}"`)}<figcaption>${px} px</figcaption></figure>`).join('')}</div>`,

  // As peças em uma cor vão inline: currentColor não atravessa <img>, e num <img> elas sairiam pretas no tema escuro.
  logotipo: ({ e, imgTema, svgInline }) => `
    <div class="logotipos">
      <figure class="largo">${imgTema('logotipo', `logotipo ${e.config.nome}`)}<figcaption><code>logotipo.svg</code>, <code>logotipo-negativo.svg</code></figcaption></figure>
      <figure class="largo">${svgInline('logotipo-mono.svg')}<figcaption><code>logotipo-mono.svg</code> (uma cor, inline: segue a cor do texto)</figcaption></figure>
      <figure>${imgTema('sigla', 'sigla [ah]')}<figcaption><code>sigla.svg</code>, <code>sigla-negativo.svg</code></figcaption></figure>
      <figure>${svgInline('sigla-mono.svg')}<figcaption><code>sigla-mono.svg</code></figcaption></figure>
    </div>
    <p>Em uma cor e inline, o símbolo segue a cor do texto em volta (<code>currentColor</code>); cada cópia na página tem os próprios IDs:</p>
    <p class="mono-demo"><span class="mono-texto">${svgInline('simbolo-mono.svg')} ${esc(e.config.nome)}</span> <span class="mono-link">${svgInline('simbolo-mono.svg')} ${esc(e.config.nome)}</span></p>`,

  icones: ({ img, svgInline }) => `
    <div class="icones">${[['icone.svg', 'ícone de aplicação'], ['icone-maskable.svg', 'ícone recortável (maskable)'], ['icone-mono.svg'], ['favicon.svg', 'favicon']]
      .map(([nome, alt]) => `<figure>${alt ? img(nome, alt) : svgInline(nome)}<figcaption><code>${nome}</code></figcaption></figure>`).join('')}
      <figure>${img('favicon.svg', 'favicon a 16 px').replace('<img', '<img width="16" height="16"')}<figcaption>favicon a 16 px</figcaption></figure>
    </div>`,

  // Um exemplo de conteúdo com participação de agente, com os tokens agente.*, e a espera.
  // O símbolo é decorativo (o texto ao lado carrega o sentido) e troca com o tema, como as outras peças de cor.
  agente: ({ img, svgInline }) => `
    <div class="exemplo-agente">
      <p class="rotulo-agente">${['', '-negativo'].map((v, i) => img(`simbolo-agente${v}.svg`, '', i ? 'so-escuro' : 'so-claro').replace('alt=""', 'alt="" aria-hidden="true"')).join('')}Sugerido por agente</p>
      <p>Olá, Carla. O seu pedido 1042 sai amanhã pela manhã e chega até sexta.</p>
    </div>
    <div class="espera-agente" role="status"><span class="pulsa-losango">${svgInline('simbolo-agente.svg', 'so-claro')}${svgInline('simbolo-agente-negativo.svg', 'so-escuro')}</span><span>Escrevendo a resposta para Carla…</span></div>`,

  // O cliente de exemplo (exemplos/clientes/loja/), com as cores derivadas pela frente motor (seção 7).
  cliente: ({ e }) => {
    if (!e.cliente) return '<p class="nota">O exemplo do cliente (<code>exemplos/clientes/loja</code>) não está neste repositório; o capítulo segue sem o exemplo.</p>';
    const { dados, derivado, logotipos } = e.cliente;
    const linha = tema => {
      const d = derivado[tema];
      return `<tr><th scope="row">${tema}</th>${[d.destaque, d.destaqueTexto, d.destaqueFundoSuave].map(c => `<td><span class="amostra" style="background: ${esc(c)}"></span><code>${esc(c)}</code></td>`).join('')}<td>${esc(d.origem)}</td></tr>`;
    };
    const selo = tema => `<div class="selo" style="background: ${esc(derivado[tema].destaqueFundoSuave)}"><img src="${svgData(logotipos[tema])}" alt="${esc(dados.nome)}"></div>`;
    return `
    <p>Cor do cliente: <code>${esc(dados.cor)}</code>.</p>
    <table class="cliente"><thead><tr><th scope="col">Tema</th><th scope="col">destaque</th><th scope="col">texto sobre o destaque</th><th scope="col">fundo suave</th><th scope="col">origem</th></tr></thead>
    <tbody>${TEMAS.map(linha).join('')}</tbody></table>
    <div class="selos">${TEMAS.map(selo).join('')}</div>`;
  },

  'simbolo-estados': ({ imgTema }) => `
    <div class="estados">${ESTADOS.map(([arquivo, estado, forma]) => `
      <figure>${imgTema(arquivo, `símbolo, estado ${estado}`)}<figcaption><strong>${esc(estado)}</strong><br>${esc(forma)}<br><code>${arquivo}.svg</code></figcaption></figure>`).join('')}
    </div>`,

  // A mascote, como o símbolo: a peça de cor no claro e a negativa no escuro.
  mascote: ({ imgTema }) => `
    <div class="estados">${MASCOTE.map(([arquivo, estado, quando]) => `
      <figure>${imgTema(arquivo, `a Baia, ${estado}`)}<figcaption><strong>${esc(estado)}</strong><br>${esc(quando)}<br><code>${arquivo}.svg</code></figcaption></figure>`).join('')}
    </div>`,
};

// Troca os marcadores de um capítulo; marcador sem função é erro com o capítulo e o nome.
function preencher(capitulo, ctx) {
  return capitulo.html.replace(/<!--\s*livro:([a-z0-9-]+)\s*-->/g, (_, nome) => {
    if (!Object.hasOwn(MARCADORES, nome)) throw new Error(`${capitulo.nome}: marcador desconhecido livro:${nome}`);
    return MARCADORES[nome](ctx);
  });
}

// As fontes de dist/fontes.css, com cada url() trocado pelo arquivo em data:.
function fontesEmbutidas(ctx) {
  const { e, falta } = ctx;
  if (!e.fontesCss) { falta('dist/fontes.css'); return ''; }
  return e.fontesCss.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^'")\s]+))\s*\)/g, (_, a, b, c) => {
    const alvo = a ?? b ?? c;
    let nome;
    try {
      nome = decodeURIComponent(alvo.split('/').at(-1));
    } catch {
      throw new Error(`dist/fontes.css: o caminho ${alvo} tem um % que não é escape de URL (como %20 ou %C3%A3)\n`
        + 'Próximo passo: renomeie o arquivo da fonte sem %, ou escreva %25 no lugar do % no fontes.css');
    }
    if (!e.fontes[nome]) { falta(`dist/fontes/${nome}`); return 'local("fonte ausente")'; }
    return `url("data:font/woff2;base64,${e.fontes[nome].toString('base64')}")`;
  });
}

// A peça de cor só no claro e a negativa só no escuro, com o mesmo escuro efetivo do identidade.css (data-tema="escuro",
// ou a preferência escura sem data-tema="claro"). As regras só escondem: a peça visível fica com o display do próprio
// estilo, e um display do livro.css (block numa figura) não faz as duas variantes aparecerem juntas.
const CSS_DOS_TEMAS = `
[data-tema="claro"] .so-escuro, [data-tema="escuro"] .so-claro { display: none !important; }
@media not all and (prefers-color-scheme: dark) { :root:not([data-tema="escuro"]) .so-escuro { display: none !important; } }
@media (prefers-color-scheme: dark) { :root:not([data-tema="claro"]) .so-claro { display: none !important; } }`;

// O botão troca data-tema no <html>; ?tema=claro|escuro na URL escolhe o tema ao abrir (para a conferência por captura).
const SCRIPT_DO_TEMA = `
(() => {
  const raiz = document.documentElement;
  const pedido = new URLSearchParams(location.search).get('tema');
  if (pedido === 'claro' || pedido === 'escuro') raiz.dataset.tema = pedido;
  const botao = document.getElementById('trocar-tema');
  const atual = () => raiz.dataset.tema || (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro');
  const rotular = () => { botao.textContent = atual() === 'escuro' ? 'Tema claro' : 'Tema escuro'; };
  botao.addEventListener('click', () => { raiz.dataset.tema = atual() === 'escuro' ? 'claro' : 'escuro'; rotular(); });
  rotular();
})();`;

/**
 * Monta o livro a partir das entradas (todas em memória). Devolve { html, faltas }. Sem `rascunho`, uma peça que
 * falta é erro, com a lista e o próximo passo: uma versão publicada não leva livro incompleto calado.
 */
export function montarLivro(e) {
  const ctx = contexto(e);
  const fontes = fontesEmbutidas(ctx);
  const preenchidos = e.capitulos.map(c => ({ nome: c.nome, html: preencher(c, ctx) }));
  const corpo = preenchidos.map(c => c.html).join('\n');
  if (ctx.faltas.length && !e.rascunho) {
    throw new Error(`o livro precisa de peças que não existem:\n  ${ctx.faltas.map(f => `${f}: ${ctx.passos.get(f)}`).join('\n  ')}\n`
      + 'Próximo passo: faça o que cada linha diz e rode npm run livro de novo; para ver o livro assim mesmo, npm run livro -- --rascunho');
  }
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Livro da identidade · ${esc(e.config.nome)}</title>
<style>
${fontes}
${e.css}
${CSS_DOS_TEMAS}
${e.estilo}
</style>
</head>
<body>
<button id="trocar-tema" type="button">Tema escuro</button>
<main>
${corpo}
</main>
<script>${SCRIPT_DO_TEMA}</script>
</body>
</html>
`;
  // O portão vale sempre, também no rascunho: o livro é aberto sem rede, longe de onde foi gerado.
  // Cada achado com o capítulo de onde veio; o que não está em capítulo nenhum vem do estilo ou das fontes.
  const fora = foraDoLivro(html);
  if (fora.length) {
    const deCapitulo = preenchidos.flatMap(c => foraDoLivro(c.html).map(f => `${c.nome}: ${f}`));
    const resto = fora.filter(f => !deCapitulo.some(d => d.endsWith(`: ${f}`))).map(f => `livro.css ou fontes.css: ${f}`);
    throw new Error(`o livro buscaria algo fora do arquivo (o portão de autocontenção recusa):\n  ${[...deCapitulo, ...resto].map(f => `${f} sai do arquivo`).join('\n  ')}\n`
      + 'Próximo passo: ponha a peça em dist/ (ela entra como data:) ou tire a referência do capítulo em livro/capitulos/');
  }
  return { html, faltas: ctx.faltas };
}

// ---------------------------------------------------------------- leitura do disco e linha de comando

const git = (raiz, args) => {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
};

// A versão pelo git: a tag (ou o que o describe disser fora dela) e o commit. Nunca escrita à mão.
export function versaoDoGit(raiz) {
  const commit = git(raiz, ['rev-parse', '--short', 'HEAD']);
  if (!commit) return null;
  const tag = git(raiz, ['describe', '--tags', '--abbrev=0']);
  return {
    descricao: git(raiz, ['describe', '--tags', '--always', '--dirty']) ?? commit,
    commit,
    temTag: tag !== null,
    data: tag ? git(raiz, ['log', '-1', '--format=%cs', tag]) : null,
  };
}

const lerSe = (arquivo, modo = 'utf8') => (fs.existsSync(arquivo) ? fs.readFileSync(arquivo, modo === 'binario' ? undefined : modo) : null);
const arquivosDe = (dir, ext) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(ext)).sort() : []);

// O cliente de exemplo, lido e derivado pelas funções do motor (geradores/clientes.mjs): o mesmo contrato e a mesma
// derivação de clientes/. Sem a pasta (o grupo apagou o exemplo), null, e o capítulo diz que segue sem ele; com a
// pasta e o contrato quebrado, erro com o que o motor diz.
export function clienteDeExemplo(raiz, id) {
  const rel = 'exemplos/clientes/loja';
  const pasta = path.join(raiz, rel);
  if (!fs.existsSync(path.join(pasta, 'cliente.json'))) return null;
  const { cliente: dados, erros } = lerCliente(pasta);
  if (erros.length) throw new Error(`${rel}: o cliente de exemplo não cumpre o contrato (clientes/LEIA-ME.md):\n  ${erros.join('\n  ')}`);
  const plano = mapa => Object.fromEntries(mapa);
  const temas = Object.fromEntries(TEMAS.map(t => [t, plano(id.valores[t])]));
  return {
    dados,
    derivado: derivarCliente(dados, temas, plano(id.valores.primitivos)),
    logotipos: { claro: fs.readFileSync(path.join(pasta, dados.logotipo), 'utf8'), escuro: fs.readFileSync(path.join(pasta, dados.logotipoNegativo), 'utf8') },
  };
}

export async function lerEntradas(raiz, { rascunho = false } = {}) {
  const id = carregar(raiz);
  if (id.erros.length) throw new Error(`tokens com erro:\n  ${id.erros.join('\n  ')}`);
  const marca = Object.fromEntries(arquivosDe(path.join(raiz, 'dist/marca'), '.svg').map(f => [f, fs.readFileSync(path.join(raiz, 'dist/marca', f), 'utf8')]));
  const fontes = Object.fromEntries(arquivosDe(path.join(raiz, 'dist/fontes'), '.woff2').map(f => [f, fs.readFileSync(path.join(raiz, 'dist/fontes', f))]));
  const dirCap = path.join(raiz, 'livro/capitulos');
  return {
    config: id.config,
    id,
    css: cssDaIdentidade(id),
    estilo: lerSe(path.join(raiz, 'livro/livro.css')) ?? '',
    fontesCss: lerSe(path.join(raiz, 'dist/fontes.css')),
    fontes,
    marca,
    cliente: clienteDeExemplo(raiz, id),
    versao: versaoDoGit(raiz),
    capitulos: arquivosDe(dirCap, '.html').map(nome => ({ nome, html: fs.readFileSync(path.join(dirCap, nome), 'utf8') })),
    rascunho,
  };
}

// O navegador sem janela para o PDF: LIVRO_NAVEGADOR, se definido (e só ele), senão o primeiro do PATH.
const NAVEGADORES = ['chromium', 'chromium-browser', 'google-chrome-stable', 'google-chrome', 'chrome'];
// Onde o Chrome e o Chromium ficam quando instalados pelo instalador padrão (fora do PATH) no macOS e no Windows.
const caminhosPadrao = env => (process.platform === 'darwin'
  ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
  : process.platform === 'win32'
    ? [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean).map(base => path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'))
    : []);
function acharNavegador(env) {
  if (env.LIVRO_NAVEGADOR) return fs.existsSync(env.LIVRO_NAVEGADOR) ? env.LIVRO_NAVEGADOR : null;
  const padrao = caminhosPadrao(env).find(c => fs.existsSync(c));
  if (padrao) return padrao;
  for (const dir of (env.PATH ?? '').split(path.delimiter)) {
    for (const nome of NAVEGADORES) {
      for (const arquivo of process.platform === 'win32' ? [`${nome}.exe`] : [nome]) {
        if (dir && fs.existsSync(path.join(dir, arquivo))) return path.join(dir, arquivo);
      }
    }
  }
  return null;
}

// O PDF do livro.html, por impressão do navegador. Sem navegador, diz o que instalar; o livro.html já está escrito.
function escreverPdf(html, pdf, env) {
  const navegador = acharNavegador(env);
  if (!navegador) {
    console.error('não achei um navegador sem janela para fazer o PDF (o livro.html já foi escrito).\n'
      + 'Próximo passo: instale o Chromium (Linux: o pacote chromium; macOS: brew install --cask chromium; '
      + 'Windows: winget install Google.Chrome) ou aponte LIVRO_NAVEGADOR para o executável (necessário quando o navegador '
      + 'não está no PATH nem no lugar padrão de instalação), e rode npm run livro -- --pdf');
    return 1;
  }
  fs.rmSync(pdf, { force: true }); // um PDF velho não pode passar por novo se o navegador falhar
  const r = spawnSync(navegador, ['--headless', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${pdf}`, pathToFileURL(html).href], { encoding: 'utf8', timeout: 120000 });
  if (r.status !== 0 || !fs.existsSync(pdf)) {
    console.error(`o navegador ${navegador} não fez o PDF: ${(r.stderr || r.error?.message || `código ${r.status}`).trim().split('\n')[0]}\n`
      + 'Próximo passo: abra o livro.html no navegador e imprima em PDF, ou tente outro navegador com LIVRO_NAVEGADOR');
    return 1;
  }
  console.log(`pdf: ${path.relative(process.cwd(), pdf) || pdf}`);
  return 0;
}

async function principal() {
  let opcoes;
  try {
    opcoes = parseArgs({ options: { saida: { type: 'string' }, rascunho: { type: 'boolean' }, pdf: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } }).values;
  } catch (e) {
    console.error(`${e.message}\nuso: node geradores/livro.mjs [--rascunho] [--pdf] [--saida <arquivo>]`);
    return 2;
  }
  if (opcoes.help) { console.log('uso: node geradores/livro.mjs [--rascunho] [--pdf] [--saida <arquivo>]'); return 0; }
  let resultado;
  try {
    resultado = montarLivro(await lerEntradas(RAIZ, { rascunho: opcoes.rascunho }));
  } catch (e) {
    console.error(e.message);
    return 1;
  }
  const saida = path.resolve(opcoes.saida ?? path.join(RAIZ, SAIDA_PADRAO));
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.writeFileSync(saida, resultado.html);
  const rotulo = path.relative(process.cwd(), saida) || saida;
  console.log(`livro: ${rotulo} (${Math.round(Buffer.byteLength(resultado.html) / 1024)} KB)${resultado.faltas.length ? `, rascunho sem ${resultado.faltas.length} peça(s)` : ''}`);
  if (opcoes.pdf) return escreverPdf(saida, saida.replace(/\.html$/, '') + '.pdf', process.env);
  return 0;
}

// Chamada direta, também por um caminho com link simbólico (no macOS, /var é link para /private/var).
const chamadaDireta = () => { try { return fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(fileURLToPath(import.meta.url)); } catch { return false; } };
if (process.argv[1] && chamadaDireta()) process.exitCode = await principal();
