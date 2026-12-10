import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar } from '../geradores/lib/carregar.mjs';
import { css as cssDaIdentidade } from '../geradores/lib/gerar.mjs';
import { montarLivro, foraDoLivro, versaoDoGit, lerEntradas, clienteDeExemplo, PECAS_DA_MARCA, MARCADORES } from '../geradores/livro.mjs';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

// O livro é montado em memória, com os tokens reais e peças de marca e fonte de mentira: o teste não depende de
// dist/marca/ nem de dist/fontes/ existirem, nem de navegador.
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const id = carregar(RAIZ);
const svg = nome => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><title>${nome}</title><defs><path id="ah-a" d="M1 1h4v2H1z"/></defs><use href="#ah-a" fill="currentColor"/></svg>`;
// O estilo real do livro passa pelo portão em todo teste, não um CSS de mentira.
const ESTILO = fs.readFileSync(path.join(RAIZ, 'livro/livro.css'), 'utf8');
// O grupo pode apagar o cliente de exemplo: os testes que o leem pulam e dizem por quê.
const SEM_EXEMPLO = fs.existsSync(path.join(RAIZ, 'exemplos/clientes/loja/cliente.json')) ? false
  : 'sem exemplos/clientes/loja/cliente.json (o exemplo foi apagado): o capítulo do cliente segue sem ele';

function entradas(mudar = {}) {
  return {
    config: id.config,
    id,
    css: cssDaIdentidade(id),
    estilo: ESTILO,
    fontesCss: "@font-face { font-family: 'Open Sans'; src: url('fontes/open sans (400).woff2') format('woff2'); }",
    fontes: { 'open sans (400).woff2': Buffer.alloc(64, 7) },
    marca: Object.fromEntries(PECAS_DA_MARCA.map(n => [n, svg(n)])),
    cliente: null,
    versao: { descricao: 'v0.2.0', commit: 'abc1234', temTag: true, data: '2026-11-27' },
    capitulos: [
      { nome: '00-capa.html', html: '<section class="capa"><!-- livro:capa --></section>' },
      { nome: '01-cor.html', html: '<section id="cor"><h2>Cor</h2><!-- livro:paleta --><!-- livro:simbolo-estados --></section>' },
      { nome: '99-colofao.html', html: '<section id="colofao"><!-- livro:colofao --></section>' },
    ],
    rascunho: false,
    ...mudar,
  };
}

test('o livro monta e é autocontido', () => {
  const { html, faltas } = montarLivro(entradas());
  assert.deepEqual(faltas, []);
  assert.match(html, /^<!doctype html>/);
  assert.ok(html.includes(id.config.nome));
  assert.deepEqual(foraDoLivro(html), []);
});

test('os dois temas e o botão de tema', () => {
  const { html } = montarLivro(entradas());
  // O bloco do tema escuro redefine os semânticos (o conteúdo, não só o seletor).
  assert.match(html, /\[data-tema="escuro"\]\s*\{[^}]*--fundo-base:/);
  assert.match(html, /<button[^>]*id="trocar-tema"/);
  assert.match(html, /dataset\.tema/);
  // As peças negativas só aparecem no escuro, e as de cor só no claro.
  assert.match(html, /class="so-escuro"[^>]*src="data:image\/svg\+xml;base64,/);
  // As regras do tema só escondem (com !important), nunca dão um display: a peça que aparece fica com o display do
  // próprio estilo (block, inline), e um display do livro.css não faz as duas variantes aparecerem juntas. O escuro
  // efetivo é o mesmo do identidade.css: data-tema="escuro", ou a preferência escura sem data-tema="claro".
  assert.match(html, /\[data-tema="claro"\] \.so-escuro, \[data-tema="escuro"\] \.so-claro \{ display: none !important; \}/);
  assert.match(html, /@media not all and \(prefers-color-scheme: dark\) \{ :root:not\(\[data-tema="escuro"\]\) \.so-escuro \{ display: none !important; \} \}/);
  assert.match(html, /@media \(prefers-color-scheme: dark\) \{ :root:not\(\[data-tema="claro"\]\) \.so-claro \{ display: none !important; \} \}/);
  assert.doesNotMatch(html, /\.so-(claro|escuro) \{ display: (inline|block)/);
});

test('foraDoLivro acha src, href, srcset e url( que saem do arquivo', () => {
  const html = '<img src="a.png"> <a href="https://exemplo.test/x">x</a> <style>b { background: url(./f.woff2) }</style> <img srcset="data:image/png;base64,AA== 1x, b.png 2x"> <a href="#cor">c</a> <i style="background:url(data:image/png;base64,AA==)"></i>';
  assert.deepEqual(foraDoLivro(html), ['src="a.png"', 'href="https://exemplo.test/x"', 'url(./f.woff2)', 'srcset="b.png"']);
});

test('o portão pega maiúsculas, valor sem aspas e os outros jeitos de buscar algo fora', () => {
  const casos = {
    '<IMG SRC="a.png">': 'src="a.png"',
    '<img src=a.png>': 'src="a.png"',
    '<style>b { background: URL(f.png) }</style>': 'url(f.png)',
    '<style>@import "fora.css";</style>': '@import "fora.css"',
    '<style>@import url(fora.css);</style>': '@import "fora.css"',
    '<style>b { background: image-set("a.png" 1x, "data:image/png;base64,AA==" 2x) }</style>': 'image-set("a.png")',
    '<video poster="capa.png"></video>': 'poster="capa.png"',
    '<object data="x.svg"></object>': 'data="x.svg"',
    '<form action="https://exemplo.test/envia"></form>': 'action="https://exemplo.test/envia"',
    '<meta http-equiv="refresh" content="0; url=https://exemplo.test">': 'refresh "https://exemplo.test"',
    '<svg><image xlink:href="http://exemplo.test/y.png"/></svg>': 'href="http://exemplo.test/y.png"',
    '<img/src=x.png>': 'src="x.png"',
    '<style>b { background: u\\72l(f.png) }</style>': 'url(f.png)',
  };
  for (const [html, esperado] of Object.entries(casos)) assert.deepEqual(foraDoLivro(html), [esperado], html);
  // O que não sai: data:, âncora, atributo data-* e texto.
  assert.deepEqual(foraDoLivro('<a href="#cor" data-tema="escuro">x</a> <p>o atributo src= de um img</p>'), []);
});

test('o portão vale também no rascunho', () => {
  const e = entradas({ rascunho: true, capitulos: [{ nome: '01-x.html', html: '<section id="x"><h2>X</h2><img src="foto.png" alt=""></section>' }] });
  // Duas coisas, conferidas em separado: o capítulo e a peça que sai.
  assert.throws(() => montarLivro(e), /01-x\.html:/);
  assert.throws(() => montarLivro(e), /src="foto\.png" sai do arquivo/);
});

test('marcador desconhecido é erro com o nome e o capítulo', () => {
  const e = entradas({ capitulos: [{ nome: '01-cor.html', html: '<!-- livro:paleto -->' }] });
  assert.throws(() => montarLivro(e), /01-cor\.html: marcador desconhecido livro:paleto/);
});

test('sem a marca: recusa com o que falta e o próximo passo de cada peça, salvo em rascunho', () => {
  const semMarca = entradas({ marca: {} });
  assert.throws(() => montarLivro(semMarca), /dist\/marca\/simbolo\.svg: rode npm run gerar/);
  const { html, faltas } = montarLivro({ ...semMarca, rascunho: true });
  assert.ok(faltas.includes('dist/marca/simbolo.svg'));
  assert.match(html, /peça ausente/);
  assert.deepEqual(foraDoLivro(html), []);
});

test('a versão vem do git, não do texto', () => {
  assert.match(montarLivro(entradas()).html, /v0\.2\.0/);
  const fora = montarLivro(entradas({ versao: { descricao: 'v0.1.0-12-gabc1234-dirty', commit: 'abc1234', temTag: true } })).html;
  assert.ok(fora.includes('v0.1.0-12-gabc1234-dirty'));
  const semTag = montarLivro(entradas({ versao: { descricao: 'abc1234', commit: 'abc1234', temTag: false } })).html;
  assert.match(semTag, /sem versão publicada/);
  // O colofão traz a data da tag.
  assert.match(montarLivro(entradas()).html, /2026-11-27/);
});

test('versaoDoGit num repositório de verdade, com e sem tag', t => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'livro-git-'));
  t.after(() => fs.rmSync(pasta, { recursive: true, force: true }));
  const git = (...args) => assert.equal(spawnSync('git', args, { cwd: pasta, encoding: 'utf8' }).status, 0, args.join(' '));
  git('init', '-q');
  git('-c', 'user.name=Ana Souza', '-c', 'user.email=ana@exemplo.test', 'commit', '-q', '--allow-empty', '-m', 'um');
  const semTag = versaoDoGit(pasta);
  assert.equal(semTag.temTag, false);
  assert.match(semTag.commit, /^[0-9a-f]{7,}$/);
  git('-c', 'user.name=Ana Souza', '-c', 'user.email=ana@exemplo.test', 'tag', '-a', 'v0.1.0', '-m', 'v0.1.0');
  const naTag = versaoDoGit(pasta);
  assert.equal(naTag.temTag, true);
  assert.equal(naTag.descricao, 'v0.1.0');
  assert.match(naTag.data, /^\d{4}-\d{2}-\d{2}$/);
  git('-c', 'user.name=Ana Souza', '-c', 'user.email=ana@exemplo.test', 'commit', '-q', '--allow-empty', '-m', 'dois');
  assert.match(versaoDoGit(pasta).descricao, /^v0\.1\.0-1-g[0-9a-f]+$/);
});

test('a demonstração de currentColor vai inline, com IDs por instância', () => {
  const { html } = montarLivro(entradas({ capitulos: [{ nome: '02-x.html', html: '<section id="x"><h2>X</h2><!-- livro:logotipo --></section>' }] }));
  const ids = [...html.matchAll(/<svg[^>]*aria-hidden="true"[\s\S]*?<\/svg>/g)].flatMap(m => [...m[0].matchAll(/\bid="([^"]+)"/g)].map(x => x[1]));
  assert.ok(ids.length >= 2, 'duas instâncias inline');
  assert.equal(new Set(ids).size, ids.length, `IDs repetidos: ${ids}`);
  assert.ok(!/href="#ah-a"/.test(html), 'as referências seguem o ID renomeado');
});

test('as duas variantes de tema têm o mesmo alt', () => {
  const { html } = montarLivro(entradas());
  const alts = [...html.matchAll(/<img class="so-(?:claro|escuro)"[^>]*alt="([^"]*)"/g)].map(m => m[1]);
  assert.ok(alts.length >= 2);
  assert.ok(alts.every(a => a !== ''), 'nenhuma variante de tema sem alt');
});

test('% solto no caminho de uma fonte: mensagem clara', () => {
  const e = entradas({ fontesCss: "@font-face { src: url('fontes/cem%.woff2'); }", fontes: {} });
  assert.throws(() => montarLivro(e), /fontes\.css: o caminho fontes\/cem%\.woff2 tem um % que não é escape/);
});

test('o fontes.css real, quando existe, passa pelo portão', t => {
  const arquivo = path.join(RAIZ, 'dist/fontes.css');
  if (!fs.existsSync(arquivo)) return t.skip('dist/fontes.css ainda não existe (frente marca)');
  const fontes = Object.fromEntries(fs.readdirSync(path.join(RAIZ, 'dist/fontes')).filter(f => f.endsWith('.woff2')).map(f => [f, fs.readFileSync(path.join(RAIZ, 'dist/fontes', f))]));
  const { html } = montarLivro(entradas({ fontesCss: fs.readFileSync(arquivo, 'utf8'), fontes }));
  assert.deepEqual(foraDoLivro(html), []);
});

test('fonte com nome estranho vira data: e nenhum url( aponta para o arquivo', () => {
  const { html } = montarLivro(entradas());
  assert.match(html, /url\("data:font\/woff2;base64,/);
  assert.ok(!html.includes('open sans (400).woff2'));
});

test('a montagem é rápida', () => {
  const inicio = performance.now();
  montarLivro(entradas());
  assert.ok(performance.now() - inicio < 1000);
});

// ---------------------------------------------------------------- os capítulos (livro/capitulos/)
const CAPITULOS = [
  '00-capa.html', '01-marca.html', '02-simbolo-e-logotipo.html', '03-cor.html', '04-tipografia.html', '05-espaco-e-movimento.html',
  '06-icones.html', '07-interface.html', '08-participacao-de-agente.html', '09-cliente.html', '10-como-aplicar.html', '11-versoes.html', '12-colofao.html',
];
const capitulosDoDisco = () => CAPITULOS.map(nome => ({ nome, html: fs.readFileSync(path.join(RAIZ, 'livro/capitulos', nome), 'utf8') }));
const clienteDeMentira = {
  dados: { slug: 'loja', nome: 'Loja da Ana', cor: '#e0a800', logotipo: 'logotipo.svg', logotipoNegativo: 'logotipo-negativo.svg' },
  logotipos: { claro: svg('loja'), escuro: svg('loja negativo') },
  derivado: {
    claro: { destaque: '#8a6700', destaqueTexto: '#ffffff', destaqueFundoSuave: '#f3ead2', origem: 'misturada 38 % com preto' },
    escuro: { destaque: '#e0a800', destaqueTexto: '#101412', destaqueFundoSuave: '#3a3420', origem: 'oficial' },
  },
};

test('os capítulos existem, na ordem do desenho', () => {
  assert.deepEqual(fs.readdirSync(path.join(RAIZ, 'livro/capitulos')).filter(f => f.endsWith('.html')).sort(), CAPITULOS);
});

test('o livro com os capítulos reais monta sem faltas', () => {
  const { html, faltas } = montarLivro(entradas({ capitulos: capitulosDoDisco(), cliente: clienteDeMentira }));
  assert.deepEqual(faltas, []);
  assert.deepEqual(foraDoLivro(html), []);
  for (const [, estado] of [['', 'livre'], ['', 'pessoa'], ['', 'agente'], ['', 'trava recusou']]) assert.ok(html.includes(`<strong>${estado}</strong>`), `estado ${estado}`);
  assert.match(html, /misturada 38 % com preto/);
  assert.match(html, /oficial/);
  // O sumário lista os capítulos com âncora.
  assert.match(html, /<nav class="sumario"[^>]*>[\s\S]*href="#cor"/);
});

test('o nome da marca vem de identidade.config.json: os capítulos 2 e 4 dizem o nome configurado, e nada além dele muda com o nome', () => {
  // Monta o livro com dois nomes inventados: trocando cada nome por um marcador, os capítulos saem iguais.
  // Assim o nome só pode vir da configuração, qualquer que seja o nome atual do repositório (um grupo
  // que chame a marca de "Loja" não quebra o teste por causa de um texto de exemplo com a palavra loja).
  const montar = nome => montarLivro(entradas({ config: { ...id.config, nome }, capitulos: capitulosDoDisco(), cliente: clienteDeMentira }));
  const secao = (html, ancora) => new RegExp(`<section class="capitulo" id="${ancora}">[\\s\\S]*?</section>`).exec(html)[0];
  const [a, b] = ['Padaria Aurora', 'Oficina Boreal'];
  const livroA = montar(a), livroB = montar(b);
  assert.deepEqual(livroA.faltas, []);
  for (const ancora of ['simbolo-e-logotipo', 'tipografia']) {
    const sa = secao(livroA.html, ancora), sb = secao(livroB.html, ancora);
    assert.ok(sa.includes(a), `${ancora}: o nome configurado`);
    assert.equal(sa.replaceAll(a, '§'), sb.replaceAll(b, '§'), `${ancora}: o nome vem só da configuração`);
    // No modelo, o nome dele escrito à mão também é pego (os dois livros o teriam igual).
    if (id.config.nome === 'Baia Harness') assert.ok(!sa.includes(id.config.nome), `${ancora}: ${id.config.nome} escrito à mão`);
  }
  assert.ok(secao(livroA.html, 'simbolo-e-logotipo').includes(`"${a}" em `), 'o capítulo 2 diz o nome na frase do logotipo');
});

test('o livro.css não tem cor escrita à mão', () => {
  const css = fs.readFileSync(path.join(RAIZ, 'livro/livro.css'), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, 'cor só por var(--…) dos tokens');
});

test('o livro narra e aponta para as normas, sem repeti-las', () => {
  const caps = Object.fromEntries(capitulosDoDisco().map(c => [c.nome, c.html]));
  assert.ok(caps['07-interface.html'].includes('docs/interface.md'));
  assert.ok(caps['08-participacao-de-agente.html'].includes('docs/normas/participacao-de-agente.md'));
  assert.ok(caps['07-interface.html'].includes('docs/normas/telas-de-computador.md'));
  for (const [nome, html] of Object.entries(caps)) assert.doesNotMatch(html, /— Conferir:/, `${nome} copia uma regra da norma`);
});

test('sem o cliente de exemplo, o livro monta sem o exemplo e diz por quê', () => {
  const { html, faltas } = montarLivro(entradas({ capitulos: capitulosDoDisco() }));
  assert.deepEqual(faltas, []);
  assert.match(html, /exemplos\/clientes\/loja/);
  assert.match(html, /sem o exemplo/);
});

// ---------------------------------------------------------------- PDF (opcional, por navegador sem janela)

test('--pdf sem navegador: sai com 1 e diz o que instalar, com o livro.html já escrito', t => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'livro-'));
  t.after(() => fs.rmSync(pasta, { recursive: true, force: true }));
  const saida = path.join(pasta, 'livro.html');
  const r = spawnSync(process.execPath, [path.join(RAIZ, 'geradores/livro.mjs'), '--rascunho', '--pdf', '--saida', saida],
    { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, LIVRO_NAVEGADOR: path.join(pasta, 'nao-existe') } });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /navegador sem janela/);
  assert.match(r.stderr, /Chromium/);
  assert.match(r.stderr, /LIVRO_NAVEGADOR/);
  assert.ok(fs.existsSync(saida), 'o livro.html sai mesmo sem o PDF');
});

test('o CSS de impressão: A4, capa sem margem, cor de fundo impressa', () => {
  const css = fs.readFileSync(path.join(RAIZ, 'livro/livro.css'), 'utf8');
  assert.match(css, /@page\s*\{[^}]*size:\s*A4/);
  assert.match(css, /@page capa\s*\{[^}]*margin:\s*0/);
  assert.match(css, /print-color-adjust:\s*exact/);
  assert.match(css, /break-before:\s*page/);
  // Título não fica sozinho no pé da página, longe do que ele apresenta.
  assert.match(css, /h2, h3 \{ break-after: avoid; \}/);
});

test('guarda ampla: nenhuma frase das normas e do interface.md aparece copiada num capítulo', () => {
  const fontes = ['docs/interface.md', ...fs.readdirSync(path.join(RAIZ, 'docs/normas')).map(f => `docs/normas/${f}`)];
  const semMarcas = t => t.replace(/<[^>]+>/g, ' ').replace(/[`*]/g, '').replace(/&quot;/g, '"').replace(/\s+/g, ' ').toLowerCase();
  const frases = fontes.flatMap(f => semMarcas(fs.readFileSync(path.join(RAIZ, f), 'utf8')).split(/(?<=[.:;])\s+/)).map(x => x.trim()).filter(x => x.length >= 50);
  for (const c of capitulosDoDisco()) {
    const texto = semMarcas(c.html);
    for (const frase of frases) assert.ok(!texto.includes(frase), `${c.nome} copia da norma: "${frase.slice(0, 80)}"`);
  }
});

test('o livro.css: escala de espaço sem a cor de ação; só o losango pulsa', () => {
  const css = fs.readFileSync(path.join(RAIZ, 'livro/livro.css'), 'utf8');
  assert.doesNotMatch(css, /\.escala[^{]*\{[^}]*--acao-/, 'a cor de ação não pinta gráfico (docs/interface.md)');
  assert.doesNotMatch(css, /^\.pulsa \{/m, 'o símbolo inteiro não pulsa');
  assert.match(css, /\.pulsa-losango/);
});

test('trocar-a-identidade: os capítulos da identidade de exemplo estão na lista do que adaptar', t => {
  const passo = fs.readFileSync(path.join(RAIZ, 'docs/trocar-a-identidade.md'), 'utf8').split(/^## \d+\. Apagar o que é /m)[1]?.split('\n## ')[0];
  if (passo === undefined) return t.skip('docs/trocar-a-identidade.md sem o passo "## <n>. Apagar o que é …" (o grupo o adaptou ou apagou)');
  for (const cap of ['01-marca.html', '02-simbolo-e-logotipo.html', '03-cor.html', '06-icones.html', '12-colofao.html']) assert.ok(passo.includes(cap), `falta ${cap}`);
});

// ---------------------------------------------------------------- as peças reais (dist/ e exemplos/, depois do merge de motor e marca)

// O nome da peça de mentira de cada <img> de SVG (svg() põe o nome no <title>).
const pecasEmImg = html => [...html.matchAll(/<img\b([^>]*)src="data:image\/svg\+xml;base64,([^"]+)"/g)]
  .map(m => ({ classe: /class="([^"]*)"/.exec(m[1])?.[1] ?? '', nome: /<title>([^<]+)<\/title>/.exec(Buffer.from(m[2], 'base64').toString())?.[1] }))
  .filter(p => PECAS_DA_MARCA.includes(p.nome));

test('toda peça de cor em <img> segue o tema, e a peça em uma cor vai inline', () => {
  const { html } = montarLivro(entradas({ capitulos: capitulosDoDisco(), cliente: clienteDeMentira }));
  const pecas = pecasEmImg(html);
  assert.ok(pecas.length > 10);
  for (const p of pecas) {
    // O ícone e o favicon têm o ladrilho próprio, igual nos dois temas.
    if (/^(icone|favicon)/.test(p.nome)) continue;
    assert.ok(!p.nome.endsWith('-mono.svg'), `${p.nome} em <img> sai preto no tema escuro: currentColor não atravessa <img>; vai inline`);
    assert.equal(p.classe.split(' ').includes(p.nome.endsWith('-negativo.svg') ? 'so-escuro' : 'so-claro'), true, `${p.nome} sem a classe do tema (veio "${p.classe}")`);
  }
  // A grade da construção vai inline, para seguir a cor do texto nos dois temas.
  assert.match(html, /<svg class="grade"[^>]*stroke="currentColor"/);
});

test('a espera pulsa o losango do simbolo-agente.svg real, e só ele', () => {
  const css = fs.readFileSync(path.join(RAIZ, 'livro/livro.css'), 'utf8');
  const seletor = /^(\.pulsa-losango \.[a-z-]+) \{[^}]*animation:/m.exec(css)?.[1];
  assert.ok(seletor, 'o livro.css anima um seletor dentro de .pulsa-losango');
  const classe = seletor.split('.').at(-1);
  for (const arquivo of ['simbolo-agente.svg', 'simbolo-agente-negativo.svg']) {
    const svgReal = fs.readFileSync(path.join(RAIZ, 'dist/marca', arquivo), 'utf8');
    const animados = [...svgReal.matchAll(/<(\w+)\b[^>]*\bclass="([^"]*)"[^>]*>/g)].filter(m => m[2].split(' ').includes(classe));
    assert.equal(animados.length, 1, `${arquivo}: uma peça com a classe ${classe}`);
    // Os vértices do caminho (M, l e L, absolutos e relativos) são os do losango da seção 5.4: (8,4), (12,8), (8,12), (4,8).
    const d = /\bd="([^"]+)"/.exec(animados[0][0])[1];
    let x = 0; let y = 0; const vertices = [];
    for (const [, cmd, nums] of d.matchAll(/([MmLlZz])([^MmLlZz]*)/g)) {
      const n = (nums.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      for (let i = 0; i < n.length; i += 2) {
        if (cmd === 'M' || cmd === 'L') { x = n[i]; y = n[i + 1]; } else { x += n[i]; y += n[i + 1]; }
        vertices.push(`${x},${y}`);
      }
    }
    assert.deepEqual(vertices.sort(), ['12,8', '4,8', '8,12', '8,4'], `${arquivo}: a peça ${classe} é o losango`);
  }
});

test('o livro com as peças reais de dist/ e o cliente de exemplo: sem faltas, autocontido', { skip: SEM_EXEMPLO }, async () => {
  const e = await lerEntradas(RAIZ);
  assert.ok(e.cliente, 'o cliente de exemplo é derivado pela função do motor');
  const { html, faltas } = montarLivro(e);
  assert.deepEqual(faltas, []);
  assert.deepEqual(foraDoLivro(html), []);
  assert.doesNotMatch(html, /peça ausente/);
  assert.ok(html.includes(e.cliente.dados.nome));
  // A espera usa a peça real: o losango (ah-peca) dentro de .pulsa-losango.
  assert.match(html, /<span class="pulsa-losango">[\s\S]*?class="ah-peca"[\s\S]*?<\/span>/);
});

test('o cliente de exemplo passa pelo contrato do motor; sem a pasta, o livro segue sem ele', { skip: SEM_EXEMPLO }, t => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'livro-cliente-'));
  t.after(() => fs.rmSync(pasta, { recursive: true, force: true }));
  assert.equal(clienteDeExemplo(pasta, id), null);
  const loja = path.join(pasta, 'exemplos/clientes/loja');
  fs.mkdirSync(loja, { recursive: true });
  fs.cpSync(path.join(RAIZ, 'exemplos/clientes/loja'), loja, { recursive: true });
  const dados = JSON.parse(fs.readFileSync(path.join(loja, 'cliente.json'), 'utf8'));
  fs.writeFileSync(path.join(loja, 'cliente.json'), JSON.stringify({ ...dados, slogan: 'x' }));
  assert.throws(() => clienteDeExemplo(pasta, id), /exemplos\/clientes\/loja[\s\S]*"slogan" não faz parte do contrato/);
});

// A mascote (docs/marca.md, "A mascote") aparece no capítulo 1, com a peça de cor no claro e a negativa no escuro, pelo
// mesmo imgTema do logotipo. O grupo que apaga a mascote tira o marcador do capítulo (docs/trocar-a-identidade.md, passo 8).
test('capítulo 1: a cabeça da mascote nos três estados e a bancada, cada uma em cor e negativa', t => {
  const capitulo = fs.readFileSync(path.join(RAIZ, 'livro/capitulos/01-marca.html'), 'utf8');
  if (!fs.existsSync(path.join(RAIZ, 'marca/fonte/mascote'))) return t.skip('sem marca/fonte/mascote/ (a mascote foi apagada)');
  assert.match(capitulo, /<!-- livro:mascote -->/);
  const pecas = ['mascote-cabeca-neutra', 'mascote-cabeca-atenta', 'mascote-cabeca-firme', 'mascote-bancada'];
  for (const p of pecas) for (const v of ['', '-negativo']) assert.ok(PECAS_DA_MARCA.includes(`${p}${v}.svg`), `${p}${v}.svg nas peças do livro`);
  const { html } = montarLivro(entradas({ capitulos: [{ nome: '01-marca.html', html: capitulo }] }));
  const imgs = pecasEmImg(html).map(p => `${p.nome} ${p.classe}`);
  for (const p of pecas) {
    assert.ok(imgs.includes(`${p}.svg so-claro`), `${p}.svg no claro`);
    assert.ok(imgs.includes(`${p}-negativo.svg so-escuro`), `${p}-negativo.svg no escuro`);
  }
  assert.equal(typeof MARCADORES.mascote, 'function');
});
