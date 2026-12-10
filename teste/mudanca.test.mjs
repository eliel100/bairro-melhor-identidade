import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classificar, classificarArquivos, salto, proxima, viewBoxDe } from '../ferramentas/mudanca.mjs';
import { criarModelo, node, editarJson, EXTRA } from './apoio/modelo.mjs';

// O último teste usa o cliente de exemplo; sem ele (o grupo pode apagá-lo), pula e diz por quê.
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEM_EXEMPLO = fs.existsSync(path.join(RAIZ, 'exemplos/clientes/loja/cliente.json')) ? false
  : 'sem exemplos/clientes/loja/cliente.json (o exemplo foi apagado): a correção pela cor de um cliente fica sem teste';

const d = (primitivos, claro, escuro = claro) => ({ primitivos, temas: { claro, escuro } });

test('classificar: remover ou renomear é maior, acrescentar é menor, só valor é correção', () => {
  const base = d({ 'cor.a': '#000000', 'cor.b': '#ffffff' }, { 'fundo.base': '#ffffff' });
  assert.equal(classificar(base, base).nivel, 'nenhuma');
  const removido = classificar(base, d({ 'cor.a': '#000000' }, { 'fundo.base': '#ffffff' }));
  assert.equal(removido.nivel, 'maior');
  assert.deepEqual(removido.removidos, ['cor.b']);
  const renomeado = classificar(base, d({ 'cor.a': '#000000', 'cor.c': '#ffffff' }, { 'fundo.base': '#ffffff' }));
  assert.equal(renomeado.nivel, 'maior');
  assert.deepEqual(renomeado.adicionados, ['cor.c']);
  const novo = classificar(base, d({ 'cor.a': '#000000', 'cor.b': '#ffffff' }, { 'fundo.base': '#ffffff', 'fundo.alto': '#eeeeee' }));
  assert.equal(novo.nivel, 'menor');
  const valor = classificar(base, d({ 'cor.a': '#111111', 'cor.b': '#ffffff' }, { 'fundo.base': '#ffffff' }, { 'fundo.base': '#000000' }));
  assert.equal(valor.nivel, 'correcao');
  assert.deepEqual(valor.alterados, ['cor.a', 'escuro: fundo.base']);
});

test('classificarArquivos: arquivo removido é maior, novo é menor; viewBox do símbolo é maior; do logotipo, só a altura', () => {
  const svg = vb => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><path d="M0 0"/></svg>`;
  // Caminho → { viewBox, sha256 }; aqui o sha256 acompanha o viewBox (o arquivo muda quando o viewBox muda).
  const comoArquivos = m => new Map([...m].map(([c, viewBox]) => [c, { viewBox, sha256: `sha de ${viewBox}` }]));
  const comViewBox = (m, c, vb) => { const n = new Map(m); n.set(c, { viewBox: vb, sha256: `sha de ${vb}` }); return n; };
  const base = comoArquivos(new Map([
    ['identidade.css', null], ['marca/simbolo.svg', '0 0 16 16'], ['marca/icone.svg', '0 0 48 48'],
    ['marca/logotipo.svg', '0 0 180 24'], ['marca/sigla.svg', '0 0 40 24'],
  ]));
  assert.equal(viewBoxDe(svg('0 0 16 16')), '0 0 16 16');
  assert.equal(viewBoxDe('<svg><g/></svg>'), null);
  assert.equal(classificarArquivos(base, base).nivel, 'nenhuma');
  const sem = new Map(base); sem.delete('identidade.css');
  assert.deepEqual(classificarArquivos(base, sem), { nivel: 'maior', removidos: ['identidade.css'], adicionados: [], alterados: [], viewBox: [] });
  const com = comViewBox(base, 'marca/novo.svg', '0 0 16 16');
  assert.deepEqual(classificarArquivos(base, com).adicionados, ['marca/novo.svg']);
  assert.equal(classificarArquivos(base, com).nivel, 'menor');
  const simbolo = comViewBox(base, 'marca/simbolo.svg', '0 0 16 18');
  const r = classificarArquivos(base, simbolo);
  assert.equal(r.nivel, 'maior');
  assert.deepEqual(r.viewBox, [{ arquivo: 'marca/simbolo.svg', de: '0 0 16 16', para: '0 0 16 18', nivel: 'maior' }]);
  // O nome da marca muda a largura do logotipo e da sigla: é correção. A altura mudada quebra o encaixe: maior.
  const largura = comViewBox(comViewBox(base, 'marca/logotipo.svg', '0 0 210 24'), 'marca/sigla.svg', '0 0 44 24');
  assert.equal(classificarArquivos(base, largura).nivel, 'correcao');
  const altura = comViewBox(base, 'marca/logotipo.svg', '0 0 180 30');
  assert.equal(classificarArquivos(base, altura).nivel, 'maior');
  const favicon = comoArquivos(new Map([['marca/favicon.svg', '0 0 16 16']]));
  assert.equal(classificarArquivos(favicon, comViewBox(favicon, 'marca/favicon.svg', '0 0 32 32')).nivel, 'maior');
  // A mascote também é encaixada pelo tamanho: o viewBox inteiro conta.
  const mascote = comoArquivos(new Map([['marca/mascote-bancada.svg', '0 0 64 64']]));
  assert.equal(classificarArquivos(mascote, comViewBox(mascote, 'marca/mascote-bancada.svg', '0 0 64 72')).nivel, 'maior');
});

test('classificarArquivos: conteúdo mudado com o contrato igual é correção, em "alterados"', () => {
  const a = new Map([['identidade.css', { viewBox: null, sha256: 'a' }], ['clientes/loja/cliente.css', { viewBox: null, sha256: 'b' }]]);
  const b = new Map([['identidade.css', { viewBox: null, sha256: 'a' }], ['clientes/loja/cliente.css', { viewBox: null, sha256: 'c' }]]);
  assert.deepEqual(classificarArquivos(a, b), { nivel: 'correcao', removidos: [], adicionados: [], alterados: ['clientes/loja/cliente.css'], viewBox: [] });
  assert.equal(classificarArquivos(a, a).nivel, 'nenhuma');
});

test('classificarArquivos: viewBox comparado como número; símbolo, ícone ou favicon sem viewBox é maior', () => {
  const arq = (c, viewBox, sha256 = String(viewBox)) => new Map([[c, { viewBox, sha256 }]]);
  // 16 e 16.0 são o mesmo número: o arquivo mudou, o contrato não.
  const r = classificarArquivos(arq('marca/simbolo.svg', '0 0 16 16'), arq('marca/simbolo.svg', '0 0 16.0 16'));
  assert.deepEqual(r.viewBox, []);
  assert.equal(r.nivel, 'correcao');
  assert.equal(classificarArquivos(arq('marca/logotipo.svg', '0 0 180 24'), arq('marca/logotipo.svg', '0 0 200 24.0')).nivel, 'correcao');
  for (const c of ['marca/simbolo.svg', 'marca/icone-48.svg', 'marca/favicon-32.svg', 'marca/mascote-cabeca-neutra.svg']) {
    const p = classificarArquivos(arq(c, '0 0 16 16'), arq(c, null));
    assert.equal(p.nivel, 'maior', c);
    assert.deepEqual(p.viewBox, [{ arquivo: c, de: '0 0 16 16', para: null, nivel: 'maior' }]);
  }
});

test('salto e próxima versão seguem o semver', () => {
  assert.equal(salto('v1.2.3', 'v2.0.0'), 'maior');
  assert.equal(salto('v1.2.3', 'v1.3.0'), 'menor');
  assert.equal(salto('v1.2.3', 'v1.2.4'), 'correcao');
  assert.equal(salto('v1.2.3', 'v1.2.3'), undefined);
  assert.equal(salto('v1.2.3', 'v1.1.9'), undefined);
  assert.equal(proxima('v1.2.3', 'maior'), 'v2.0.0');
  assert.equal(proxima('v1.2.3', 'menor'), 'v1.3.0');
  assert.equal(proxima('v1.2.3', 'correcao'), 'v1.2.4');
});

let m;
before(() => { m = criarModelo(); });
after(() => m.limpar());
const mudanca = (...args) => node([path.join(m.raiz, 'ferramentas/mudanca.mjs'), ...args], m.raiz);

test('--tag aceita a v0.2.0 (acrescentou token, salto menor)', () => {
  const r = mudanca('--tag', 'v0.2.0');
  assert.equal(r.status, 0, r.erro);
  assert.match(r.saida, /v0\.1\.0 → v0\.2\.0: menor/);
});

test('sem argumento compara a última tag com os tokens atuais e sugere a versão', () => {
  for (const tema of ['claro', 'escuro']) {
    editarJson(path.join(m.raiz, `tokens/semanticos/${tema}.json`), x => { delete x[EXTRA.split('.')[0]]; });
  }
  const r = mudanca();
  assert.equal(r.status, 0, r.erro);
  assert.match(r.saida, /desde v0\.2\.0: maior/);
  assert.match(r.saida, new RegExp(`removidos: ${EXTRA.replace('.', '\\.')}`));
  assert.match(r.saida, /próxima versão: v1\.0\.0/);
});

test('--tag recusa remover token numa correção', () => {
  m.gerar();
  m.git(['commit', '-q', '-am', `remove ${EXTRA}`]);
  m.git(['tag', 'v0.2.1']);
  const r = mudanca('--tag', 'v0.2.1');
  assert.equal(r.status, 1);
  assert.match(r.erro, /v0\.2\.0 → v0\.2\.1 é correção, mas a mudança pede maior/);
});

test('fora de um clone git (modelo baixado em zip) diz o que fazer, sem pilha do Node', () => {
  const solto = path.join(m.base, 'sem-git');
  fs.cpSync(m.raiz, solto, { recursive: true, filter: f => path.basename(f) !== '.git' });
  const r = node([path.join(solto, 'ferramentas/mudanca.mjs')], solto);
  assert.equal(r.status, 2);
  assert.match(r.erro, /clone git do modelo/);
  assert.doesNotMatch(r.erro, /at .*node:internal/);
});

test('--tag e a comparação com o disco também olham os arquivos de dist/', () => {
  // Um arquivo novo em dist/ (binário registrado) numa correção: a mudança pede menor.
  const ultima = m.git(['tag', '--list', 'v*', '--sort=v:refname']).trim().split('\n').at(-1);
  editarJson(path.join(m.raiz, 'geradores/binarios.json'), x => { x.arquivos['marca/extra.bin'] = { ferramenta: 'ferramentas/teste.mjs' }; });
  fs.mkdirSync(path.join(m.raiz, 'dist/marca'), { recursive: true });
  fs.writeFileSync(path.join(m.raiz, 'dist/marca/extra.bin'), 'x');
  let r = mudanca();
  assert.equal(r.status, 0, r.erro);
  assert.match(r.saida, new RegExp(`desde ${ultima.replace(/\./g, '\\.')}: menor`));
  assert.match(r.saida, /arquivos acrescentados: marca\/extra\.bin/);
  m.git(['add', '-A']);
  m.git(['commit', '-q', '-m', 'acrescenta arquivo']);
  const correcao = proxima(ultima, 'correcao');
  m.git(['tag', correcao]);
  r = mudanca('--tag', correcao);
  assert.equal(r.status, 1);
  assert.match(r.erro, new RegExp(`é correção, mas a mudança pede menor`));
  assert.match(r.erro, /arquivos acrescentados: marca\/extra\.bin/);
});

test('arquivo de dist/ com conteúdo mudado e contrato igual é correção (a cor de um cliente); nome com acento', { skip: SEM_EXEMPLO }, () => {
  const ultima = m.git(['tag', '--list', 'v*', '--sort=v:refname']).trim().split('\n').at(-1);
  fs.cpSync(path.join(m.raiz, 'exemplos/clientes/loja'), path.join(m.raiz, 'clientes/loja'), { recursive: true });
  // Nome com acento: sem -z, o git ls-tree o devolveria entre aspas e com escapes, e ele pareceria removido.
  editarJson(path.join(m.raiz, 'geradores/binarios.json'), x => { x.arquivos['marca/função.bin'] = { ferramenta: 'ferramentas/teste.mjs' }; });
  fs.writeFileSync(path.join(m.raiz, 'dist/marca/função.bin'), 'x');
  m.gerar();
  m.git(['add', '-A']);
  m.git(['commit', '-q', '-m', 'cliente loja']);
  const t1 = proxima(ultima, 'menor');
  m.git(['tag', t1]);
  let r = mudanca();
  assert.equal(r.status, 0, r.erro);
  assert.match(r.saida, new RegExp(`desde ${t1.replace(/\./g, '\\.')}: nenhuma`));
  editarJson(path.join(m.raiz, 'clientes/loja/cliente.json'), x => { x.cor = '#1f6fb5'; });
  m.gerar();
  r = mudanca();
  assert.equal(r.status, 0, r.erro);
  assert.match(r.saida, new RegExp(`desde ${t1.replace(/\./g, '\\.')}: correção`));
  assert.match(r.saida, /arquivos alterados: clientes\/loja\/cliente\.css, clientes\/loja\/cliente\.json/);
  assert.match(r.saida, new RegExp(`próxima versão: ${proxima(t1, 'correcao').replace(/\./g, '\\.')}`));
  m.git(['commit', '-q', '-am', 'outra cor da loja']);
  const t2 = proxima(t1, 'correcao');
  m.git(['tag', t2]);
  r = mudanca('--tag', t2);
  assert.equal(r.status, 0, r.erro);
  assert.match(r.saida, new RegExp(`${t1.replace(/\./g, '\\.')} → ${t2.replace(/\./g, '\\.')}: correção`));
  assert.match(r.saida, /arquivos alterados: clientes\/loja\/cliente\.css/);
});
