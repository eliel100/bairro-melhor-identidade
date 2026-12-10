import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { carregar } from '../geradores/lib/carregar.mjs';
import zlib from 'node:zlib';
import { FONTES, LICENCAS, COMMIT_DAS_FONTES, ADOBE, FAIXA_LATINA, fontesCss } from '../geradores/fontes.mjs';
import { urlDe, comandos, faltando, interpretador, ambienteDoFontTools, cacheDaMaquina, noCache, sha256, blobDoGit } from '../ferramentas/vendorizar-fontes.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const id = carregar(RAIZ);
const VENDORIZAR = path.join(RAIZ, 'ferramentas/vendorizar-fontes.mjs');

test('a lista das fontes: quatro arquivos, pesos que existem nos tokens, licença por família e commit fixado', () => {
  assert.deepEqual(FONTES.map(f => f.arquivo), ['open-sans-400.woff2', 'open-sans-600.woff2', 'open-sans-700.woff2', 'source-code-pro.woff2']);
  const pesos = ['regular', 'semibold', 'bold'].map(p => id.valores.primitivos.get(`fonte.peso.${p}`));
  for (const f of FONTES.filter(x => !x.inteira)) {
    assert.ok(pesos.includes(f.peso), `${f.arquivo}: peso ${f.peso} fora de fonte.peso.*`);
    assert.equal(f.eixos.wght, f.peso, `${f.arquivo}: a instância é a do peso`);
  }
  for (const f of FONTES.filter(x => !x.inteira)) {
    assert.match(f.origem, /^ofl\/[a-z]+\/[A-Za-z]+\[[a-z,]+\]\.ttf$/);
    assert.deepEqual([f.repositorio, f.commit], ['google/fonts', COMMIT_DAS_FONTES]);
  }
  assert.deepEqual([...new Set(FONTES.map(f => f.licenca))], ['OFL-open-sans.txt', 'OFL-source-code-pro.txt']);
  assert.deepEqual(Object.keys(LICENCAS), ['OFL-open-sans.txt', 'OFL-source-code-pro.txt']);
  for (const f of FONTES) assert.deepEqual([LICENCAS[f.licenca].repositorio, LICENCAS[f.licenca].commit], [f.repositorio, f.commit], `${f.licenca}: do mesmo commit da fonte`);
  for (const commit of [COMMIT_DAS_FONTES, ADOBE.commit]) assert.match(commit, /^[0-9a-f]{40}$/);
  assert.match(FAIXA_LATINA, /^U\+0000-00FF,/);
});

// A OFL da Source Code Pro reserva o nome "Source": versão modificada (instância, subconjunto, conversão que não se
// prova sem perda) não pode usá-lo (OFL-FAQ 2.2.1 e 2.6 a 2.8). Por isso ela vai como a Adobe a publica: o WOFF2
// variável do repositório dela, num commit fixado, copiado byte a byte.
test('a monoespaçada é o WOFF2 da Adobe: commit fixado do ramo release, sem instância, com o sha256 do arquivo', () => {
  const inteiras = FONTES.filter(f => f.inteira);
  assert.deepEqual(inteiras.map(f => f.familia), ['Source Code Pro']);
  const [mono] = inteiras;
  assert.deepEqual(ADOBE, { repositorio: 'adobe-fonts/source-code-pro', ramo: 'release', commit: mono.commit });
  assert.equal(mono.repositorio, 'adobe-fonts/source-code-pro');
  assert.equal(mono.origem, 'WOFF2/VF/SourceCodeVF-Upright.ttf.woff2', 'a variável vertical (não a itálica), com contorno TrueType');
  assert.match(mono.sha256, /^[0-9a-f]{64}$/);
  assert.match(mono.blob, /^[0-9a-f]{40}$/);
  assert.deepEqual(LICENCAS[mono.licenca], { repositorio: ADOBE.repositorio, commit: ADOBE.commit, origem: 'LICENSE.md', sha256: LICENCAS[mono.licenca].sha256 });
  assert.match(LICENCAS[mono.licenca].sha256, /^[0-9a-f]{64}$/);
  assert.equal(mono.eixos, null, 'sem instância');
  assert.deepEqual(mono.faixa, [200, 900]);
  for (const p of ['regular', 'semibold', 'bold']) {
    const peso = id.valores.primitivos.get(`fonte.peso.${p}`);
    assert.ok(peso >= mono.faixa[0] && peso <= mono.faixa[1], `fonte.peso.${p} (${peso}) dentro da faixa`);
  }
  assert.ok(FONTES.filter(f => f.familia === 'Open Sans').every(f => !f.inteira), 'a Open Sans, sem nome reservado, segue em subconjunto');
});

test('fontes.css: um @font-face por fonte, com a família do primeiro nome de cada pilha e o caminho relativo', () => {
  const css = fontesCss(id);
  const blocos = css.match(/@font-face \{[^}]*\}/g);
  assert.equal(blocos.length, 4);
  const base = id.valores.primitivos.get('fonte.familia.base')[0];
  const mono = id.valores.primitivos.get('fonte.familia.mono')[0];
  assert.equal(mono, 'Source Code Pro', 'a mono começa pela Source Code Pro');
  for (const f of FONTES) {
    const bloco = blocos.find(b => b.includes(`url('./fontes/${f.arquivo}')`));
    assert.ok(bloco, f.arquivo);
    assert.match(bloco, new RegExp(`font-family: '${f.familia === base ? base : mono}';`));
    assert.match(bloco, /font-style: normal;/);
    assert.match(bloco, /font-display: swap;/);
    if (f.inteira) {
      assert.match(bloco, new RegExp(`font-weight: ${f.faixa[0]} ${f.faixa[1]};`), `${f.arquivo}: a faixa do eixo`);
      assert.doesNotMatch(bloco, /unicode-range/, `${f.arquivo}: a fonte inteira não se restringe à faixa latina`);
    } else {
      assert.match(bloco, new RegExp(`font-weight: ${f.peso};`));
      assert.ok(bloco.includes(`unicode-range: ${FAIXA_LATINA};`));
    }
  }
  assert.ok(css.includes("font-weight: 200 900;\n  font-display: swap;\n  src: url('./fontes/source-code-pro.woff2') format('woff2');"));
  assert.ok(css.endsWith('\n'));
});

test('fontes.css recusa quando uma fonte da lista não é o primeiro nome de nenhuma pilha', () => {
  const trocado = { ...id, valores: { ...id.valores, primitivos: new Map(id.valores.primitivos) } };
  trocado.valores.primitivos.set('fonte.familia.mono', ['Outra Mono', 'monospace']);
  assert.throws(() => fontesCss(trocado), /Source Code Pro.*fonte\.familia\.mono/s);
});

test('vendorizar: URL com colchetes codificados, comandos do instancer e do subconjunto', () => {
  assert.equal(urlDe('ofl/opensans/OpenSans[wdth,wght].ttf', 'abc'),
    'https://raw.githubusercontent.com/google/fonts/abc/ofl/opensans/OpenSans%5Bwdth,wght%5D.ttf');
  assert.equal(urlDe('WOFF2/VF/SourceCodeVF-Upright.ttf.woff2', 'abc', 'adobe-fonts/source-code-pro'),
    'https://raw.githubusercontent.com/adobe-fonts/source-code-pro/abc/WOFF2/VF/SourceCodeVF-Upright.ttf.woff2');
  assert.equal(path.basename(noCache('/c', 'LICENSE.md', ADOBE.commit)), `${ADOBE.commit.slice(0, 12)}-LICENSE.md`);
  assert.equal(path.basename(noCache('/c', 'ofl/opensans/OFL.txt')), `${COMMIT_DAS_FONTES.slice(0, 12)}-ofl_opensans_OFL.txt`);
  const f = FONTES.find(x => x.arquivo === 'open-sans-700.woff2');
  const [instancia, subconjunto] = comandos(f, '/c/OpenSans.ttf', '/s/open-sans-700.woff2', '/c/open-sans-700.ttf');
  assert.deepEqual(instancia.slice(0, 4), ['python3', '-m', 'fontTools.varLib.instancer', '/c/OpenSans.ttf']);
  assert.ok(instancia.includes('wght=700') && instancia.includes('wdth=100'));
  assert.deepEqual(subconjunto.slice(0, 4), ['python3', '-m', 'fontTools.subset', '/c/open-sans-700.ttf']);
  for (const opcao of ['--flavor=woff2', `--unicodes=${FAIXA_LATINA}`, '--layout-features=*', '--output-file=/s/open-sans-700.woff2']) {
    assert.ok(subconjunto.includes(opcao), opcao);
  }
});

test('vendorizar: a monoespaçada não passa pelo fontTools (nenhum comando: é copiada como veio)', () => {
  const mono = FONTES.find(x => x.inteira);
  assert.deepEqual(comandos(mono, '/c/SourceCodeVF.woff2', '/s/source-code-pro.woff2', '/c/nao-usado.ttf'), []);
});

test('vendorizar: o sha256 e o id do git de um conteúdo', () => {
  assert.equal(sha256(Buffer.from('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(blobDoGit(Buffer.from('')), 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391', 'o blob vazio do git');
});

test('vendorizar: o interpretador é o que existe no PATH (python3, python ou py), e os comandos o usam', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'python-'));
  try {
    const criar = nome => fs.writeFileSync(path.join(pasta, nome), '', { mode: 0o755 });
    assert.equal(interpretador(pasta), null);
    criar('py');
    assert.equal(interpretador(pasta), 'py');
    criar('python');
    assert.equal(interpretador(pasta), 'python');
    criar('python3');
    assert.equal(interpretador(pasta), 'python3');
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
  const f = FONTES.find(x => x.arquivo === 'open-sans-700.woff2');
  for (const argv of comandos(f, '/c/OpenSans.ttf', '/s/open-sans-700.woff2', '/c/open-sans-700.ttf', 'py')) assert.equal(argv[0], 'py');
});

test('vendorizar com só "python" no PATH: é ele que confere os módulos, e a mensagem diz o nome dele', { skip: process.platform === 'win32' && 'script de shell' }, () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'python-'));
  try {
    fs.writeFileSync(path.join(pasta, 'python'), '#!/bin/sh\necho "python falso: $*" >&2\nexit 1\n', { mode: 0o755 });
    const r = spawnSync(process.execPath, [VENDORIZAR, '--saida', path.join(pasta, 'saida')], { encoding: 'utf8', env: { PATH: pasta } });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /o python não tem o fontTools com o brotli \(python falso: -c import fontTools/);
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});

test('vendorizar sem python3 no PATH: diz o que instalar e sai com 2, sem pilha do Node', () => {
  const ausentes = faltando('');
  assert.deepEqual(ausentes.map(a => a.ferramenta), ['python3']);
  assert.match(ausentes[0].instalar, /pacman/);
  assert.match(ausentes[0].instalar, /apt/);
  assert.match(ausentes[0].instalar, /brew/);
  const r = spawnSync(process.execPath, [VENDORIZAR, '--saida', path.join(RAIZ, 'nao-existe')], { encoding: 'utf8', env: { PATH: '' } });
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /python3/);
  assert.match(r.stderr, /Faça: /);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
});

test('vendorizar: a data gravada pelo fontTools é fixa, para o WOFF2 sair igual a cada rodada', () => {
  assert.equal(ambienteDoFontTools({ PATH: '/x' }).SOURCE_DATE_EPOCH, '1795737600');
  assert.equal(ambienteDoFontTools({ PATH: '/x' }).PATH, '/x');
});

// A prova de que a monoespaçada não foi modificada: o arquivo de dist/fontes tem o sha256 registrado para o arquivo da
// Adobe no commit fixado, e o mesmo id do git que o git ls-tree do repositório dela mostra. A licença, idem. Conferir
// que o registro é o do arquivo da Adobe pede o download: sem o cache do vendorizar, essa parte pula.
test('a monoespaçada e a licença dela em dist/fontes são os arquivos da Adobe, byte a byte', t => {
  const mono = FONTES.find(x => x.inteira);
  const woff2 = fs.readFileSync(path.join(RAIZ, 'dist/fontes', mono.arquivo));
  assert.equal(sha256(woff2), mono.sha256, `${mono.arquivo}: sha256 do ${mono.origem} da Adobe`);
  assert.equal(blobDoGit(woff2), mono.blob, `${mono.arquivo}: o blob do git no commit ${mono.commit}`);
  const licenca = LICENCAS[mono.licenca];
  const texto = fs.readFileSync(path.join(RAIZ, 'dist/fontes', mono.licenca));
  assert.equal(sha256(texto), licenca.sha256, `${mono.licenca}: sha256 do LICENSE.md da Adobe`);
  assert.match(texto.toString('utf8'), /^© 2023 Adobe .*Reserved Font Name 'Source'.*\r\n/, 'o aviso da Adobe, com o CRLF de lá');
  const noCacheDaMaquina = [[mono, woff2], [licenca, texto]].map(([o, dados]) => [noCache(cacheDaMaquina(), o.origem, o.commit), dados]);
  const faltam = noCacheDaMaquina.filter(([c]) => !fs.existsSync(c)).map(([c]) => c);
  if (faltam.length) return t.skip(`sem ${faltam.join(' e ')}: rode node ferramentas/vendorizar-fontes.mjs`);
  for (const [cache, dados] of noCacheDaMaquina) assert.ok(fs.readFileSync(cache).equals(dados), `${cache}: o download e o de dist/fontes, byte a byte`);
});

/** As tabelas de um WOFF2 (só a leitura de que o teste precisa: o diretório e o fluxo brotli, sem tabela transformada). */
function tabelasDoWoff2(dados) {
  assert.equal(dados.toString('latin1', 0, 4), 'wOF2');
  const numero = dados.readUInt16BE(12);
  const comprimido = dados.readUInt32BE(20);
  const TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT',
    'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT',
    'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty',
    'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];
  let p = 48;
  const base128 = () => { let v = 0; for (;;) { const b = dados[p++]; v = v * 128 + (b & 127); if (!(b & 128)) return v; } };
  const diretorio = [];
  for (let i = 0; i < numero; i++) {
    const flags = dados[p++];
    const tag = (flags & 63) === 63 ? dados.toString('latin1', p, (p += 4)) : TAGS[flags & 63];
    const versao = flags >> 6;
    const tamanho = base128();
    const transformada = ['glyf', 'loca'].includes(tag) ? versao !== 3 : versao !== 0;
    diretorio.push({ tag, tamanho: transformada ? base128() : tamanho });
  }
  const fluxo = zlib.brotliDecompressSync(dados.subarray(p, p + comprimido));
  const tabelas = {};
  let inicio = 0;
  for (const { tag, tamanho } of diretorio) { tabelas[tag] = fluxo.subarray(inicio, inicio + tamanho); inicio += tamanho; }
  return tabelas;
}

// O font-weight do fontes.css é a faixa do eixo wght do arquivo: lida do fvar do WOFF2 de dist/fontes, só com o Node.
test('a faixa de pesos da monoespaçada é a do eixo wght do fvar do arquivo', () => {
  const mono = FONTES.find(x => x.inteira);
  const { fvar } = tabelasDoWoff2(fs.readFileSync(path.join(RAIZ, 'dist/fontes', mono.arquivo)));
  const inicio = fvar.readUInt16BE(4);
  const eixos = Array.from({ length: fvar.readUInt16BE(8) }, (_, i) => {
    const e = inicio + i * fvar.readUInt16BE(10);
    return [fvar.toString('latin1', e, e + 4), fvar.readInt32BE(e + 4) / 65536, fvar.readInt32BE(e + 12) / 65536];
  });
  assert.deepEqual(eixos, [['wght', ...mono.faixa]]);
});
