// A mascote do exemplo, a Baia (docs/marca.md, "A mascote"; decisão 35): a escala cor.baio, os tokens mascote.*, as
// fontes em marca/fonte/mascote/ e o gerador que as pinta com os tokens dos dois temas.
// A dor: um personagem desenhado com hex à mão sai do tema escuro com as cores do claro, e a cor dele muda num arquivo
// sem que o contraste seja conferido. Aqui cada cor da fonte é só o nome de um token (data-token), e o gerador a troca.
// O grupo que apaga a mascote (docs/trocar-a-identidade.md, passo 8) apaga marca/fonte/mascote/: os testes que leem a
// pasta pulam e dizem por quê.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar } from '../geradores/lib/carregar.mjs';
import { GERADORES, gerarTudo } from '../geradores/lib/saidas.mjs';
import { lerFontesDaMascote, saidasDaMascote, mascote } from '../geradores/mascote.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PASTA = path.join(RAIZ, 'marca/fonte/mascote');
const id = carregar(RAIZ);
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const CONFIG = JSON.parse(ler('identidade.config.json'));
const SEM_MASCOTE = fs.existsSync(PASTA) ? false : 'sem marca/fonte/mascote/ (a mascote foi apagada)';
const DO_MODELO = CONFIG.nome === 'Baia Harness' && !SEM_MASCOTE ? false : `a marca é "${CONFIG.nome}", não a do modelo, ou a mascote foi apagada`;
const fontes = SEM_MASCOTE ? {} : lerFontesDaMascote(PASTA);

const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const ARQUIVOS = [
  'mascote-bancada-negativo.svg', 'mascote-bancada.svg', 'mascote-cabeca-atenta-negativo.svg', 'mascote-cabeca-atenta.svg',
  'mascote-cabeca-firme-negativo.svg', 'mascote-cabeca-firme.svg', 'mascote-cabeca-mono.svg',
  'mascote-cabeca-neutra-negativo.svg', 'mascote-cabeca-neutra.svg',
].map(a => `marca/${a}`);

// As etiquetas de abertura de um SVG, cada uma com os atributos e se está dentro de um <mask>.
function etiquetas(svg) {
  const lista = [];
  let mascara = 0;
  for (const m of svg.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([a-zA-Z][\w:-]*)\b([^>]*?)\/?>/g)) {
    const [, fecha, nome, resto] = m;
    if (fecha) { if (nome === 'mask') mascara--; continue; }
    const atributos = Object.fromEntries([...resto.matchAll(/([\w:-]+)="([^"]*)"/g)].map(a => [a[1], a[2]]));
    lista.push({ nome, atributos, naMascara: mascara > 0 });
    if (nome === 'mask' && !/\/>$/.test(m[0])) mascara++;
  }
  return lista;
}
const CORES = ['fill', 'stroke'];

// ------------------------------------------------------------------------------------------------ tokens

test('cor.baio: a âncora 500 diz de onde veio, e os outros nove tons declaram a mistura com branco ou preto', { skip: SEM_MASCOTE }, () => {
  const ancora = id.primitivos.get('cor.baio.500');
  assert.ok(ancora, 'falta cor.baio.500');
  assert.match(ancora.descricao, /escolha do modelo/i, 'a âncora diz que é escolha do modelo (o manual não tem marrom)');
  for (const tom of ['50', '100', '200', '300', '400', '600', '700', '800', '900']) {
    const t = id.primitivos.get(`cor.baio.${tom}`);
    assert.ok(t, `falta cor.baio.${tom}`);
    const mistura = t.extensoes?.['io.github.elderbernardiifsul']?.mistura;
    assert.equal(mistura?.base, '{cor.baio.500}', `cor.baio.${tom}: a mistura parte da âncora`);
    assert.equal(mistura.com, Number(tom) < 500 ? 'branco' : 'preto', `cor.baio.${tom}`);
  }
});

test('cor.baio e mascote.*: os valores do desenho aprovado (01/12/2026)', { skip: DO_MODELO }, () => {
  assert.equal(id.valores.primitivos.get('cor.baio.500'), '#ad8146');
  const alvos = {
    'mascote.pelo': ['{cor.baio.500}', '{cor.baio.400}'],
    'mascote.sombra': ['{cor.baio.800}', '{cor.baio.700}'],
    'mascote.focinho': ['{cor.baio.50}', '{cor.baio.50}'],
    'mascote.tinta': ['{cor.cinza.900}', '{cor.cinza.950}'],
    'mascote.nariz.repouso': ['{cor.verde.700}', '{cor.verde.700}'],
    'mascote.nariz.agente': ['{cor.azul.500}', '{cor.azul.500}'],
    'mascote.maquina': ['{cor.cinza.700}', '{cor.cinza.300}'],
    'mascote.selo': ['{cor.baio.50}', '{cor.cinza.950}'],
  };
  for (const [nome, [claro, escuro]] of Object.entries(alvos)) {
    assert.equal(id.temas.claro.get(nome)?.valor, claro, `claro: ${nome}`);
    assert.equal(id.temas.escuro.get(nome)?.valor, escuro, `escuro: ${nome}`);
  }
});

test('mascote.*: todo token aponta para um primitivo por alias, nos dois temas', { skip: SEM_MASCOTE }, () => {
  const nomes = [...id.temas.claro.keys()].filter(n => n.startsWith('mascote.'));
  assert.ok(nomes.length >= 8, nomes.join(', '));
  for (const tema of ['claro', 'escuro']) {
    for (const n of nomes) assert.match(String(id.temas[tema].get(n)?.valor), /^\{cor\.[a-z0-9-]+\.\d+\}$/, `${tema}: ${n}`);
  }
});

test('o que dá forma à mascote está na lista de contraste, a 3:1 (objeto gráfico)', { skip: SEM_MASCOTE }, () => {
  const tem = (texto, fundo) => id.pares.some(p => p.texto === texto && p.fundo === fundo && p.minimo === 3);
  for (const fundo of ['fundo.base', 'fundo.elevado', 'fundo.sutil']) {
    assert.ok(tem('mascote.pelo', fundo), `mascote.pelo sobre ${fundo}`);
    assert.ok(tem('mascote.maquina', fundo), `mascote.maquina sobre ${fundo}`);
  }
  // O nariz se mede contra o focinho, nos três estados (a recusa usa a tinta); os olhos, contra o pelo.
  for (const nariz of ['mascote.nariz.repouso', 'mascote.nariz.agente', 'mascote.tinta']) assert.ok(tem(nariz, 'mascote.focinho'), `${nariz} sobre mascote.focinho`);
  assert.ok(tem('mascote.tinta', 'mascote.pelo'), 'mascote.tinta sobre mascote.pelo (os olhos)');
  assert.ok(tem('mascote.selo', 'mascote.maquina'), 'mascote.selo sobre mascote.maquina (o Gabarito na tampa)');
});

// ------------------------------------------------------------------------------------------------ fontes

test('as fontes: cinco SVG e a cabeça em texto', { skip: SEM_MASCOTE }, () => {
  assert.deepEqual(Object.keys(fontes), ['bancada', 'cabeca-atenta', 'cabeca-firme', 'cabeca-mono', 'cabeca-neutra']);
  assert.ok(fs.existsSync(path.join(PASTA, 'cabeca.txt')));
});

test('fontes: nenhum hex; cada cor fora das máscaras é o nome de um token que existe nos dois temas', { skip: SEM_MASCOTE }, () => {
  for (const [base, svg] of Object.entries(fontes)) {
    assert.doesNotMatch(svg, HEX, `${base}.svg: hex escrito à mão; escreva currentColor e o token em data-token`);
    const colorido = svg.includes('data-token=');
    for (const { nome, atributos, naMascara } of etiquetas(svg)) {
      const cores = CORES.filter(c => atributos[c] !== undefined && atributos[c] !== 'none');
      if (naMascara) {
        // Na máscara, branco mostra e preto esconde: são valores da máscara, não cores da marca.
        for (const c of cores) assert.match(atributos[c], /^(white|black)$/, `${base}.svg: <${nome}> na máscara com ${c}="${atributos[c]}"`);
        assert.equal(atributos['data-token'], undefined, `${base}.svg: data-token dentro da máscara`);
        continue;
      }
      for (const c of cores) assert.equal(atributos[c], 'currentColor', `${base}.svg: <${nome}> com ${c}="${atributos[c]}"`);
      const token = atributos['data-token'];
      if (token !== undefined) {
        assert.ok(colorido);
        for (const tema of ['claro', 'escuro']) assert.ok(id.temas[tema].has(token), `${base}.svg: data-token="${token}" não existe no tema ${tema}`);
        assert.ok(cores.length > 0, `${base}.svg: <${nome}> com data-token="${token}" e sem cor para trocar`);
      } else if (colorido) {
        assert.equal(cores.length, 0, `${base}.svg: <${nome}> com cor e sem data-token`);
      }
    }
  }
});

test('fontes: IDs com o prefixo ah-mascote-<arquivo>, sem repetir', { skip: SEM_MASCOTE }, () => {
  const todos = [];
  for (const [base, svg] of Object.entries(fontes)) {
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    for (const i of ids) assert.ok(i.startsWith(`ah-mascote-${base}`), `${base}.svg: id "${i}"`);
    todos.push(...ids);
  }
  assert.equal(new Set(todos).size, todos.length);
});

test('cabeca.txt: só ASCII, 12 linhas de até 34 colunas, e cada linha é o espelho dela mesma', { skip: SEM_MASCOTE }, () => {
  const texto = fs.readFileSync(path.join(PASTA, 'cabeca.txt'), 'utf8');
  assert.doesNotMatch(texto, /[^\x20-\x7e\n]/);
  const linhas = texto.replace(/\n$/, '').split('\n');
  assert.equal(linhas.length, 12);
  const PAR = { '/': '\\', '\\': '/', '(': ')', ')': '(', '<': '>', '>': '<', '`': "'", "'": '`' };
  for (const l of linhas) {
    assert.ok(l.length <= 34, l);
    const cheia = l.padEnd(34);
    assert.equal([...cheia].reverse().map(c => PAR[c] ?? c).join(''), cheia, `"${l}" não é simétrica`);
  }
});

// ------------------------------------------------------------------------------------------------ gerador

// Uma identidade de teste com os tokens que as fontes nomeiam, com valores inventados e diferentes por tema.
function idDeTeste() {
  const nomes = [...new Set(Object.values(fontes).flatMap(svg => [...svg.matchAll(/data-token="([^"]+)"/g)].map(m => m[1])))].sort();
  const tema = base => new Map(nomes.map((n, i) => [n, `#${base}${String(i).padStart(4, '0')}`]));
  return { valores: { claro: tema('aa'), escuro: tema('bb') } };
}

test('saidasDaMascote: os nove arquivos, a cor de cada data-token no tema certo, mono em currentColor', { skip: SEM_MASCOTE }, () => {
  const t = idDeTeste();
  const saidas = saidasDaMascote(t, fontes);
  assert.deepEqual(Object.keys(saidas).sort(), ARQUIVOS);
  for (const [arquivo, svg] of Object.entries(saidas)) {
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 64 64" role="img"[^>]*><title>Baia: [^<]+<\/title>/, arquivo);
    assert.ok(svg.endsWith('</svg>\n') && !svg.includes('<!--'), arquivo);
    if (arquivo.endsWith('-mono.svg')) {
      assert.doesNotMatch(svg, HEX, arquivo);
      assert.match(svg, /fill="currentColor"/, arquivo);
      continue;
    }
    const tema = arquivo.endsWith('-negativo.svg') ? 'escuro' : 'claro';
    const valores = t.valores[tema];
    assert.doesNotMatch(svg, /currentColor/, `${arquivo}: sobrou currentColor`);
    for (const [hex] of svg.matchAll(HEX)) assert.ok([...valores.values()].includes(hex), `${arquivo}: ${hex} não é do tema ${tema}`);
    for (const { atributos, naMascara } of etiquetas(svg)) {
      if (naMascara || !atributos['data-token']) continue;
      for (const c of CORES.filter(c => atributos[c] && atributos[c] !== 'none')) assert.equal(atributos[c], valores.get(atributos['data-token']), `${arquivo}: ${atributos['data-token']}`);
    }
  }
  // O nariz é o estado: verde na neutra, azul na atenta, tinta na firme.
  const nariz = svg => etiquetas(svg).find(e => e.atributos.class === 'ah-mascote-nariz').atributos['data-token'];
  assert.equal(nariz(saidas['marca/mascote-cabeca-neutra.svg']), 'mascote.nariz.repouso');
  assert.equal(nariz(saidas['marca/mascote-cabeca-atenta.svg']), 'mascote.nariz.agente');
  assert.equal(nariz(saidas['marca/mascote-cabeca-firme.svg']), 'mascote.tinta');
  assert.deepEqual(saidasDaMascote(t, fontes), saidas, 'determinístico');
});

test('saidasDaMascote: IDs únicos entre os arquivos (e os da marca), com o prefixo ah-mascote-, e as referências seguem o id', { skip: SEM_MASCOTE }, () => {
  const tudo = gerarTudo(id);
  const ids = [];
  for (const [arquivo, svg] of Object.entries(tudo).filter(([c]) => c.startsWith('marca/') && c.endsWith('.svg'))) {
    const proprios = [...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    if (arquivo.startsWith('marca/mascote-')) for (const i of proprios) assert.ok(i.startsWith('ah-mascote-'), `${arquivo}: id "${i}"`);
    for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(proprios.includes(ref), `${arquivo}: url(#${ref}) sem o id`);
    ids.push(...proprios);
  }
  assert.equal(new Set(ids).size, ids.length, 'IDs repetidos entre arquivos colidem inline');
});

test('saidasDaMascote: token que falta, cor sem data-token e hex na fonte param com o nome e o que fazer', { skip: SEM_MASCOTE }, () => {
  const sem = idDeTeste();
  sem.valores.escuro.delete('mascote.pelo');
  assert.throws(() => saidasDaMascote(sem, fontes), /mascote\.pelo[\s\S]*escuro[\s\S]*Faça:/);
  const t = idDeTeste();
  const svg = c => ({ x: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" id="ah-mascote-x"><title>Baia: x</title><path data-token="mascote.pelo" fill="currentColor" d="M0 0h1v1z"/>${c}</svg>` });
  assert.throws(() => saidasDaMascote(t, svg('<path fill="currentColor" d="M0 0h1v1z"/>')), /x\.svg: .*sem data-token[\s\S]*Faça:/);
  assert.throws(() => saidasDaMascote(t, svg('<path fill="#123456" d="M0 0h1v1z"/>')), /x\.svg: .*#123456[\s\S]*Faça:/);
  assert.throws(() => saidasDaMascote(t, svg('<path data-token="mascote.pelo" fill="none" d="M0 0h1v1z"/>')), /x\.svg: .*data-token="mascote\.pelo" sem cor/);
});

test('o gerador está no registro, sem a pasta não gera nada, e não escreve cor', () => {
  assert.ok(GERADORES.some(g => g.gerar === mascote), 'geradores/lib/saidas.mjs: uma linha para a mascote');
  const vazia = fs.mkdtempSync(path.join(os.tmpdir(), 'mascote-'));
  try {
    assert.deepEqual(mascote(id, { raiz: vazia }), {});
  } finally {
    fs.rmSync(vazia, { recursive: true, force: true });
  }
  assert.doesNotMatch(ler('geradores/mascote.mjs'), HEX);
});

test('dist/marca/ tem a mascote em dia, com as cores dos tokens reais', { skip: SEM_MASCOTE }, () => {
  const tudo = gerarTudo(id);
  for (const c of ARQUIVOS) {
    assert.ok(Object.hasOwn(tudo, c), `${c} gerado`);
    assert.equal(fs.readFileSync(path.join(RAIZ, 'dist', c), 'utf8'), tudo[c], `${c} em dia (rode npm run gerar)`);
  }
  const permitidas = new Set([...id.valores.claro.values(), ...id.valores.escuro.values()]);
  for (const c of ARQUIVOS) for (const [hex] of tudo[c].matchAll(HEX)) assert.ok(permitidas.has(hex), `${c}: ${hex} não vem dos tokens`);
});

// No escuro, mascote.tinta é a cor do fundo: a ponta escura da cauda fica dentro do contorno do pelo, que tem 3:1 contra
// os fundos. O traço da ponta é mais fino que o do pelo e acaba no mesmo ponto, e a ponta redonda do pelo a emoldura.
test('bancada: a ponta escura da cauda fica dentro do contorno do pelo', { skip: SEM_MASCOTE }, () => {
  const tracos = etiquetas(fontes.bancada).filter(e => e.nome === 'path' && e.atributos.fill === 'none' && e.atributos.stroke === 'currentColor');
  const pelo = tracos.find(e => e.atributos['data-token'] === 'mascote.pelo');
  const ponta = tracos.find(e => e.atributos['data-token'] === 'mascote.tinta');
  assert.ok(pelo && ponta, 'a cauda (pelo) e a ponta (tinta) em bancada.svg');
  assert.ok(Number(ponta.atributos['stroke-width']) < Number(pelo.atributos['stroke-width']), `a ponta (${ponta.atributos['stroke-width']}) mais fina que o pelo (${pelo.atributos['stroke-width']})`);
  const fim = d => d.match(/[A-Za-z][^A-Za-z]*$/)[0].trim();
  assert.equal(fim(ponta.atributos.d), fim(pelo.atributos.d), 'a ponta acaba onde a cauda acaba');
  assert.equal(pelo.atributos['stroke-linecap'], 'round');
});

test('trocar-a-identidade, passo 8: tudo o que é da mascote está na lista do que apagar', { skip: SEM_MASCOTE }, t => {
  const passo = ler('docs/trocar-a-identidade.md').split(/^## \d+\. Apagar o que é /m)[1]?.split('\n## ')[0];
  if (passo === undefined) return t.skip('docs/trocar-a-identidade.md sem o passo "Apagar o que é …"');
  for (const item of ['`marca/fonte/mascote/`', '`dist/marca/mascote-*.svg`', '`mascote.*`', '`tokens/pares-de-contraste.json`', '`cor.baio`', '`docs/fontes.md`',
    '`docs/interface.md`', '`marca/fonte/LEIA-ME.md`', '"A mascote"', '`README.md`', '`<!-- livro:mascote -->`', '`01-marca.html`', '`03-cor.html`']) {
    assert.ok(passo.includes(item), `passo 8 sem ${item}`);
  }
});
