// O registro de saídas: o que vai para dist/, os binários feitos por ferramenta de sistema e a conferência.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { conferirDist, conflitosComBinarios, dimensoesPng, gerarTudo, lerDist, listarArquivos, lerBinarios, shaDoDesenho } from '../geradores/lib/saidas.mjs';
import * as gerar from '../geradores/lib/gerar.mjs';
import { fileURLToPath } from 'node:url';

const ID = { erros: [] };
const sha = texto => crypto.createHash('sha256').update(texto).digest('hex');

// PNG mínimo: a assinatura e o pedaço IHDR com largura e altura (o resto do arquivo não importa aqui).
function png(largura, altura) {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8);
  b.write('IHDR', 12, 'latin1');
  b.writeUInt32BE(largura, 16);
  b.writeUInt32BE(altura, 20);
  return b;
}

test('gerarTudo junta os geradores e recusa caminho repetido ou fora de dist/', () => {
  const a = { nome: 'tokens', gerar: () => ({ 'b.css': 'b\n', 'a.css': 'a\n' }) };
  const m = { nome: 'marca', gerar: () => ({ 'marca/x.svg': '<svg/>\n' }) };
  assert.deepEqual(Object.keys(gerarTudo(ID, {}, [a, m])), ['a.css', 'b.css', 'marca/x.svg']);
  assert.throws(() => gerarTudo(ID, {}, [a, { nome: 'marca', gerar: () => ({ 'a.css': 'x' }) }]), /a\.css: gerado por tokens e por marca/);
  for (const ruim of ['../fora.css', '/abs.css', 'marca\\x.svg', 'marca//x.svg', './x.css', '']) {
    assert.throws(() => gerarTudo(ID, {}, [{ nome: 'marca', gerar: () => ({ [ruim]: 'x' }) }]), /marca: caminho de saída inválido/, JSON.stringify(ruim));
  }
  assert.throws(() => gerarTudo({ erros: ['x: ruim'] }, {}, [a]), /tokens com erro/);
});

test('dimensoesPng lê a largura e a altura do cabeçalho; o que não é PNG dá null', () => {
  assert.deepEqual(dimensoesPng(png(192, 180)), { largura: 192, altura: 180 });
  assert.equal(dimensoesPng(Buffer.from('não sou um png')), null);
  assert.equal(dimensoesPng(Buffer.alloc(4)), null);
});

const SVG = '<svg viewBox="0 0 16 16"/>\n';
const BINARIOS = {
  arquivos: {
    'marca/icone-192.png': { ferramenta: 'ferramentas/rasterizar.mjs', png: { origem: 'marca/icone.svg', largura: 192, altura: 192 } },
    'marca/png.json': { ferramenta: 'ferramentas/rasterizar.mjs' },
    'fontes/base-400.woff2': { ferramenta: 'ferramentas/vendorizar-fontes.mjs' },
  },
};
const ESPERADOS = { 'identidade.css': 'a\n', 'marca/icone.svg': SVG };
const emDia = () => new Map([
  ['identidade.css', Buffer.from('a\n')],
  ['marca/icone.svg', Buffer.from(SVG)],
  ['marca/icone-192.png', png(192, 192)],
  ['marca/png.json', Buffer.from(JSON.stringify({ 'marca/icone-192.png': { origem: 'marca/icone.svg', sha256: sha(SVG) } }))],
  ['fontes/base-400.woff2', Buffer.from('wOF2')],
]);
const conferir = noDisco => conferirDist({ noDisco, esperados: ESPERADOS, binarios: BINARIOS });

test('conferirDist: em dia, falta, diferente e sobra, também em subpasta', () => {
  assert.deepEqual(conferir(emDia()), { problemas: [], desatualizados: [] });
  const d = emDia();
  d.delete('marca/icone.svg');
  d.set('identidade.css', Buffer.from('à mão\n'));
  d.set('marca/velho.svg', Buffer.from(SVG));
  assert.deepEqual(conferir(d).problemas, [
    'identidade.css: diferente do que os tokens geram',
    'marca/icone.svg: falta',
    'marca/velho.svg: não é gerado nem binário registrado (apague)',
  ]);
});

test('conferirDist: binário faltando, PNG com outro tamanho e PNG ilegível são erro', () => {
  const falta = emDia();
  falta.delete('fontes/base-400.woff2');
  assert.deepEqual(conferir(falta).problemas, ['fontes/base-400.woff2: falta (binário feito por ferramenta: rode node ferramentas/vendorizar-fontes.mjs)']);
  const torto = emDia();
  torto.set('marca/icone-192.png', png(191, 192));
  assert.deepEqual(conferir(torto).problemas, ['marca/icone-192.png: tem 191 × 192, esperado 192 × 192 (rode node ferramentas/rasterizar.mjs)']);
  const ilegivel = emDia();
  ilegivel.set('marca/icone-192.png', Buffer.from('texto'));
  assert.deepEqual(conferir(ilegivel).problemas, ['marca/icone-192.png: não é um PNG legível (rode node ferramentas/rasterizar.mjs)']);
});

test('conferirDist: SVG de origem mudou e o PNG não foi refeito: desatualizado, não erro', () => {
  const d = emDia();
  const novo = '<svg viewBox="0 0 16 16"><rect/></svg>\n';
  const r = conferirDist({ noDisco: new Map([...d, ['marca/icone.svg', Buffer.from(novo)]]), esperados: { ...ESPERADOS, 'marca/icone.svg': novo }, binarios: BINARIOS });
  assert.deepEqual(r.problemas, []);
  assert.deepEqual(r.desatualizados, ['marca/icone-192.png: PNG desatualizado (marca/icone.svg mudou): rode node ferramentas/rasterizar.mjs']);
  // png.json ilegível ou sem a entrada: também desatualizado.
  const semRegistro = emDia();
  semRegistro.set('marca/png.json', Buffer.from('{'));
  assert.equal(conferir(semRegistro).desatualizados.length, 1);
});

test('shaDoDesenho: o sha256 do SVG sem o <title>; o mesmo nos dois lados (o gerador e a ferramenta de rasterizar)', () => {
  const com = nome => `<svg viewBox="0 0 16 16" role="img"><title>${nome}: ícone</title><rect fill="#1f682b"/></svg>\n`;
  assert.equal(shaDoDesenho(com('Baia Harness')), shaDoDesenho(com('Outra Marca')));
  assert.equal(shaDoDesenho(com('Baia Harness')), sha('<svg viewBox="0 0 16 16" role="img"><rect fill="#1f682b"/></svg>\n'));
  assert.notEqual(shaDoDesenho(com('A')), shaDoDesenho(com('A').replace('#1f682b', '#2f9e41')));
});

test('conferirDist: o SVG de origem que muda só no <title> (o nome da marca) não desatualiza o PNG', () => {
  const antes = '<svg viewBox="0 0 16 16"><title>Antiga</title><rect/></svg>\n';
  const depois = antes.replace('Antiga', 'Nova');
  const noDisco = new Map([...emDia(), ['marca/icone.svg', Buffer.from(depois)],
    ['marca/png.json', Buffer.from(JSON.stringify({ 'marca/icone-192.png': { origem: 'marca/icone.svg', sha256: shaDoDesenho(antes) } }))]]);
  const r = conferirDist({ noDisco, esperados: { ...ESPERADOS, 'marca/icone.svg': depois }, binarios: BINARIOS });
  assert.deepEqual(r, { problemas: [], desatualizados: [] });
});

// ICO mínimo: o cabeçalho e uma entrada de 16 bytes por camada (lado 256 escrito como 0); a conferência só lê o diretório.
function ico(lados) {
  const b = Buffer.alloc(6 + 16 * lados.length);
  b.writeUInt16LE(1, 2);
  b.writeUInt16LE(lados.length, 4);
  lados.forEach((lado, i) => { b[6 + 16 * i] = lado % 256; b[7 + 16 * i] = lado % 256; });
  return b;
}
const FAVICON = '<svg viewBox="0 0 16 16"><rect rx="1.5"/></svg>\n';
const COM_ICO = {
  arquivos: { ...BINARIOS.arquivos, 'marca/favicon.ico': { ferramenta: 'ferramentas/rasterizar.mjs', origem: 'marca/favicon.svg' } },
};
const emDiaComIco = () => new Map([
  ...emDia(),
  ['marca/favicon.svg', Buffer.from(FAVICON)],
  ['marca/favicon.ico', ico([16, 32, 48])],
  ['marca/png.json', Buffer.from(JSON.stringify({
    'marca/icone-192.png': { origem: 'marca/icone.svg', sha256: sha(SVG) },
    'marca/favicon.ico': { origem: 'marca/favicon.svg', sha256: sha(FAVICON) },
  }))],
]);
const conferirComIco = (noDisco, favicon = FAVICON) => conferirDist({
  noDisco: new Map([...noDisco, ['marca/favicon.svg', Buffer.from(favicon)]]),
  esperados: { ...ESPERADOS, 'marca/favicon.svg': favicon },
  binarios: COM_ICO,
});

test('conferirDist: o ICO com origem é conferido como os PNG: desatualizado quando o favicon.svg muda', () => {
  assert.deepEqual(conferirComIco(emDiaComIco()), { problemas: [], desatualizados: [] });
  const r = conferirComIco(emDiaComIco(), '<svg viewBox="0 0 16 16"><rect rx="3"/></svg>\n');
  assert.deepEqual(r.problemas, []);
  assert.deepEqual(r.desatualizados, ['marca/favicon.ico: ICO desatualizado (marca/favicon.svg mudou): rode node ferramentas/rasterizar.mjs']);
  const semEntrada = emDiaComIco();
  semEntrada.set('marca/png.json', Buffer.from(JSON.stringify({ 'marca/icone-192.png': { origem: 'marca/icone.svg', sha256: sha(SVG) } })));
  assert.deepEqual(conferirComIco(semEntrada).desatualizados.map(d => d.split(':')[0]), ['marca/favicon.ico']);
});

test('conferirDist: ICO sem as camadas 16, 32 e 48, ou ilegível, é erro', () => {
  const faltaCamada = emDiaComIco();
  faltaCamada.set('marca/favicon.ico', ico([16, 32]));
  assert.deepEqual(conferirComIco(faltaCamada).problemas, ['marca/favicon.ico: tem as camadas 16, 32, esperado 16, 32, 48 (rode node ferramentas/rasterizar.mjs)']);
  const ilegivel = emDiaComIco();
  ilegivel.set('marca/favicon.ico', Buffer.from('texto'));
  assert.deepEqual(conferirComIco(ilegivel).problemas, ['marca/favicon.ico: não é um ICO legível (rode node ferramentas/rasterizar.mjs)']);
  const origemQueNaoExiste = { arquivos: { ...COM_ICO.arquivos, 'marca/favicon.ico': { ferramenta: 'ferramentas/rasterizar.mjs', origem: 'marca/outro.svg' } } };
  const r = conferirDist({ noDisco: emDiaComIco(), esperados: { ...ESPERADOS, 'marca/favicon.svg': FAVICON }, binarios: origemQueNaoExiste });
  assert.deepEqual(r.problemas, ['marca/favicon.ico: a origem marca/outro.svg não é gerada']);
});

test('listarArquivos percorre as subpastas, com /, em ordem; lerBinarios sem arquivo é lista vazia', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    fs.mkdirSync(path.join(tmp, 'marca', 'sub'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'vazia'));
    for (const f of ['b.css', 'marca/a.svg', 'marca/sub/c.png']) fs.writeFileSync(path.join(tmp, f), 'x');
    assert.deepEqual(listarArquivos(tmp), ['b.css', 'marca/a.svg', 'marca/sub/c.png']);
    assert.deepEqual(listarArquivos(path.join(tmp, 'nao-existe')), []);
    assert.deepEqual(lerBinarios(path.join(tmp, 'nao-existe.json')), { arquivos: {} });
    fs.writeFileSync(path.join(tmp, 'b.json'), '{');
    assert.throws(() => lerBinarios(path.join(tmp, 'b.json')), /b\.json: JSON inválido/);
    fs.writeFileSync(path.join(tmp, 'b.json'), JSON.stringify({ arquivos: { '../x.png': { ferramenta: 'f' } } }));
    assert.throws(() => lerBinarios(path.join(tmp, 'b.json')), /\.\.\/x\.png: caminho inválido/);
    fs.writeFileSync(path.join(tmp, 'b.json'), JSON.stringify({ arquivos: { 'a.png': {} } }));
    assert.throws(() => lerBinarios(path.join(tmp, 'b.json')), /a\.png: falta "ferramenta"/);
    fs.writeFileSync(path.join(tmp, 'b.json'), JSON.stringify({ arquivos: { 'a.ico': { ferramenta: 'f', origem: '../a.svg' } } }));
    assert.throws(() => lerBinarios(path.join(tmp, 'b.json')), /a\.ico: "origem" precisa ser um caminho em dist\//);
    fs.writeFileSync(path.join(tmp, 'b.json'), JSON.stringify({ arquivos: { 'a.ico': { ferramenta: 'f', origem: 'marca/a.svg' } } }));
    assert.deepEqual(lerBinarios(path.join(tmp, 'b.json')).arquivos['a.ico'].origem, 'marca/a.svg');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('gerarTudo dá ao gerador a raiz do modelo quando quem chama não passa; gerar.mjs reexporta o registro', () => {
  const raizDoModelo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  let vista;
  const espiao = { nome: 'espiao', gerar: (id, { raiz }) => { vista = raiz; return {}; } };
  gerarTudo(ID, undefined, [espiao]);
  assert.equal(vista, raizDoModelo);
  gerarTudo(ID, { raiz: '/outra' }, [espiao]);
  assert.equal(vista, '/outra');
  assert.equal(typeof gerar.gerarTudo, 'function');
  assert.ok(Array.isArray(gerar.GERADORES));
});

// ---------------------------------------------------------------- revisão da parte 1 (27/11)

test('caminho repetido entre geradores é recusado sem distinguir maiúsculas', () => {
  const a = { nome: 'tokens', gerar: () => ({ 'marca/Logo.svg': 'a' }) };
  const b = { nome: 'marca', gerar: () => ({ 'marca/logo.svg': 'b' }) };
  assert.throws(() => gerarTudo(ID, {}, [a, b]), /marca\/logo\.svg: gerado por tokens e por marca/);
});

test('caminho gerado que também está em binarios.json é conflito, sem distinguir maiúsculas', () => {
  assert.deepEqual(conflitosComBinarios({ 'a.css': 'x' }, { arquivos: {} }), []);
  assert.deepEqual(conflitosComBinarios({ 'marca/x.svg': 'x' }, { arquivos: { 'marca/X.svg': { ferramenta: 'f' } } }),
    ['marca/x.svg: é gerado e também está em geradores/binarios.json (tire de um dos dois)']);
});

test('dimensoesPng exige o IHDR de 13 bytes e dimensões maiores que zero; lerBinarios recusa largura ou altura ≤ 0', () => {
  const b = png(16, 16);
  b.writeUInt32BE(12, 8);
  assert.equal(dimensoesPng(b), null, 'comprimento do IHDR diferente de 13');
  assert.equal(dimensoesPng(png(0, 16)), null);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    for (const [png, motivo] of [[{ origem: 'marca/a.svg', largura: 0, altura: 16 }, /"png" precisa de origem/], [{ origem: '../a.svg', largura: 16, altura: 16 }, /"png" precisa de origem/], ['192', /"png" precisa de origem/]]) {
      fs.writeFileSync(path.join(tmp, 'b.json'), JSON.stringify({ arquivos: { 'marca/a.png': { ferramenta: 'f', png } } }));
      assert.throws(() => lerBinarios(path.join(tmp, 'b.json')), motivo);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('conferirDist: PNG cuja origem não é gerada é erro', () => {
  const r = conferirDist({ noDisco: new Map([['marca/a.png', png(16, 16)]]), esperados: {}, binarios: { arquivos: { 'marca/a.png': { ferramenta: 'f', png: { origem: 'marca/a.svg', largura: 16, altura: 16 } } } } });
  assert.deepEqual(r.problemas, ['marca/a.png: a origem marca/a.svg não é gerada']);
});

test('lerDist: link simbólico ou arquivo especial é problema relatado, e .DS_Store e Thumbs.db ficam de fora', { skip: process.platform === 'win32' ? 'link simbólico do POSIX' : false }, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    fs.mkdirSync(path.join(tmp, 'marca'));
    fs.writeFileSync(path.join(tmp, 'a.css'), 'a');
    fs.writeFileSync(path.join(tmp, '.DS_Store'), 'x');
    fs.writeFileSync(path.join(tmp, 'marca', 'Thumbs.db'), 'x');
    fs.symlinkSync(path.join(tmp, 'marca'), path.join(tmp, 'atalho'));
    fs.symlinkSync(path.join(tmp, 'a.css'), path.join(tmp, 'marca', 'b.css'));
    assert.deepEqual(listarArquivos(tmp), ['a.css', 'atalho', 'marca/b.css']);
    const { noDisco, especiais } = lerDist(tmp);
    assert.deepEqual([...noDisco.keys()], ['a.css']);
    assert.deepEqual(especiais, ['atalho', 'marca/b.css']);
    const r = conferirDist({ noDisco, especiais, esperados: { 'a.css': 'a' }, binarios: { arquivos: {} } });
    assert.deepEqual(r.problemas, ['atalho: não é arquivo comum (link simbólico ou arquivo especial): apague', 'marca/b.css: não é arquivo comum (link simbólico ou arquivo especial): apague']);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
