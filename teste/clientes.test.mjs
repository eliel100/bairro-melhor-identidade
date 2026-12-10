// O cliente na aplicação: contrato do cliente.json, derivação da cor por contraste e a saída em dist/clientes/.
// O exemplo (exemplos/clientes/loja/) é lido em memória: ele não vai para o dist/ de ninguém.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar } from '../geradores/lib/carregar.mjs';
import { contraste, misturar } from '../geradores/lib/cor.mjs';
import { dados } from '../geradores/lib/gerar.mjs';
import { gerarTudo } from '../geradores/lib/saidas.mjs';
import { derivarCliente, lerCliente } from '../geradores/clientes.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXEMPLO = path.join(RAIZ, 'exemplos/clientes/loja');
// O grupo pode apagar o exemplo: os testes que o leem pulam e dizem por quê; os outros continuam valendo.
const SEM_EXEMPLO = fs.existsSync(path.join(EXEMPLO, 'cliente.json')) ? false
  : 'sem exemplos/clientes/loja/cliente.json (o exemplo foi apagado): os testes do contrato que partem dele ficam de fora; a derivação da cor continua conferida';
const d = dados(carregar(RAIZ));
const CINZA_950 = d.primitivos['cor.cinza.950'];

function pastaDeTeste(t) {
  const p = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-cliente-'));
  t.after(() => fs.rmSync(p, { recursive: true, force: true }));
  return p;
}
// Uma pasta de cliente com o exemplo e as trocas dadas no cliente.json.
function cliente(t, troca = {}, slug = 'loja') {
  const pasta = path.join(pastaDeTeste(t), slug);
  fs.cpSync(EXEMPLO, pasta, { recursive: true });
  const j = JSON.parse(fs.readFileSync(path.join(pasta, 'cliente.json'), 'utf8'));
  fs.writeFileSync(path.join(pasta, 'cliente.json'), JSON.stringify({ ...j, ...troca }, null, 2));
  return pasta;
}

test('o exemplo cumpre o contrato: os cinco campos, logotipos SVG com viewBox', { skip: SEM_EXEMPLO }, () => {
  const r = lerCliente(EXEMPLO);
  assert.deepEqual(r.erros, []);
  assert.deepEqual(Object.keys(r.cliente).sort(), ['cor', 'logotipo', 'logotipoNegativo', 'nome', 'slug']);
});

test('contrato: campo faltando ou sobrando, slug, cor e logotipo fora da regra são erro com o nome do campo', { skip: SEM_EXEMPLO }, t => {
  const erros = (troca, slug) => lerCliente(cliente(t, troca, slug)).erros.join('\n');
  const semCor = cliente(t);
  const j = JSON.parse(fs.readFileSync(path.join(semCor, 'cliente.json'), 'utf8'));
  delete j.cor;
  fs.writeFileSync(path.join(semCor, 'cliente.json'), JSON.stringify(j));
  assert.match(lerCliente(semCor).erros.join('\n'), /falta o campo "cor"/);
  assert.match(erros({ secundaria: '#000000' }), /campo "secundaria" não faz parte do contrato/);
  assert.match(erros({ slug: 'outra' }), /"slug" \(outra\) precisa ser o nome da pasta \(loja\)/);
  assert.match(erros({ slug: 'Loja' }, 'Loja'), /"slug" .*minúsculas/);
  assert.match(erros({ nome: '' }), /"nome" precisa ser texto/);
  assert.match(erros({ cor: 'roxo' }), /"cor" precisa ser "#rrggbb"/);
  assert.match(erros({ logotipo: '../fora.svg' }), /"logotipo" precisa ser um arquivo \.svg desta pasta/);
  assert.match(erros({ logotipo: 'sumiu.svg' }), /"logotipo": sumiu\.svg não existe/);
  // O nome do logotipo vira caminho na aplicação: só minúsculas, dígitos e hífen.
  for (const nome of ['Logo.svg', 'logo marca.svg', 'logotipação.svg', 'logo_1.svg', '.svg', 'logo.SVG']) {
    assert.match(erros({ logotipoNegativo: nome }), /"logotipoNegativo" precisa ser um arquivo \.svg desta pasta, com nome só de minúsculas, dígitos e hífen/, nome);
  }
  const semViewBox = cliente(t);
  fs.writeFileSync(path.join(semViewBox, 'logotipo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
  assert.match(lerCliente(semViewBox).erros.join('\n'), /"logotipo": logotipo\.svg sem viewBox/);
  assert.match(lerCliente(path.join(pastaDeTeste(t), 'nada')).erros.join('\n'), /cliente\.json não encontrado/);
});

test('contrato: cliente.json que não é um objeto (null, lista, número, texto) é erro de contrato, não TypeError', { skip: SEM_EXEMPLO }, t => {
  for (const conteudo of ['null', '[]', '42', '"loja"', 'true']) {
    const pasta = cliente(t);
    fs.writeFileSync(path.join(pasta, 'cliente.json'), conteudo);
    let r;
    assert.doesNotThrow(() => { r = lerCliente(pasta); }, conteudo);
    assert.equal(r.cliente, undefined);
    assert.match(r.erros.join('\n'), /cliente\.json precisa ser um objeto com os campos slug, nome, cor, logotipo, logotipoNegativo/, conteudo);
  }
});

test('derivarCliente: sem cor.cinza.950 nos primitivos, para e diz que o texto escuro sobre o destaque precisa dele', () => {
  const c = { slug: 'x', nome: 'X', cor: '#7a2fb5', logotipo: 'a.svg', logotipoNegativo: 'b.svg' };
  const semCinza = { ...d.primitivos };
  delete semCinza['cor.cinza.950'];
  assert.throws(() => derivarCliente(c, d.temas, semCinza), /cliente x: falta o primitivo cor\.cinza\.950.*texto escuro sobre o destaque/);
  assert.throws(() => derivarCliente(c, d.temas), /falta o primitivo cor\.cinza\.950/);
});

// Confere uma derivação: os pares que o desenho pede e a mistura mínima.
function conferirTema(cor, tema, r) {
  const t = d.temas[tema];
  const alvo = tema === 'claro' ? '#000000' : '#ffffff';
  for (const fundo of ['fundo.base', 'fundo.elevado']) assert.ok(contraste(r.destaque, t[fundo]) >= 3, `${tema}: destaque sobre ${fundo}`);
  assert.ok(['#ffffff', CINZA_950].includes(r.destaqueTexto), `${tema}: texto branco ou cor.cinza.950`);
  assert.ok(contraste(r.destaqueTexto, r.destaque) >= 4.5, `${tema}: texto sobre o destaque`);
  assert.equal(r.destaqueFundoSuave, misturar(r.destaque, t['fundo.elevado'], 0.88));
  assert.ok(contraste(t['texto.principal'], r.destaqueFundoSuave) >= 4.5, `${tema}: texto.principal sobre o fundo suave`);
  if (r.origem === 'oficial') { assert.equal(r.destaque, cor); return; }
  const m = r.origem.match(/^misturada (\d+) % com (preto|branco)$/);
  assert.ok(m, r.origem);
  assert.equal(m[2], tema === 'claro' ? 'preto' : 'branco');
  assert.equal(r.destaque, misturar(cor, alvo, Number(m[1]) / 100));
  // A mistura é a menor que fecha: um ponto a menos não passa algum dos pares.
  const antes = misturar(cor, alvo, (Number(m[1]) - 1) / 100);
  const passaria = ['fundo.base', 'fundo.elevado'].every(f => contraste(antes, t[f]) >= 3)
    && Math.max(contraste('#ffffff', antes), contraste(CINZA_950, antes)) >= 4.5
    && contraste(t['texto.principal'], misturar(antes, t['fundo.elevado'], 0.88)) >= 4.5;
  assert.ok(!passaria, `${tema}: ${Number(m[1]) - 1} % já fecharia`);
}

test('derivarCliente: a cor do exemplo fica oficial no claro e é misturada com branco no escuro', { skip: SEM_EXEMPLO }, () => {
  const { cliente: c } = lerCliente(EXEMPLO);
  const r = derivarCliente(c, d.temas, d.primitivos);
  assert.equal(r.claro.origem, 'oficial');
  assert.match(r.escuro.origem, /^misturada \d+ % com branco$/);
  for (const tema of ['claro', 'escuro']) conferirTema(c.cor, tema, r[tema]);
});

test('derivarCliente: cor clara no tema claro é misturada com preto; o texto escolhido é o de mais folga', () => {
  const c = { slug: 'x', nome: 'X', cor: '#f2c94c', logotipo: 'a.svg', logotipoNegativo: 'b.svg' };
  const r = derivarCliente(c, d.temas, d.primitivos);
  assert.match(r.claro.origem, /^misturada \d+ % com preto$/);
  for (const tema of ['claro', 'escuro']) {
    conferirTema(c.cor, tema, r[tema]);
    const outro = r[tema].destaqueTexto === '#ffffff' ? CINZA_950 : '#ffffff';
    assert.ok(contraste(r[tema].destaqueTexto, r[tema].destaque) >= contraste(outro, r[tema].destaque));
  }
});

test('derivarCliente: o que não fecha com mistura nenhuma para e diz o par e as razões', () => {
  const temas = structuredClone(d.temas);
  // Texto principal quase da cor do fundo elevado: o fundo suave nunca dá 4,5 com ele.
  temas.claro['fundo.elevado'] = '#777777';
  temas.claro['texto.principal'] = '#7a7a7a';
  const c = { slug: 'x', nome: 'X', cor: '#7a2fb5', logotipo: 'a.svg', logotipoNegativo: 'b.svg' };
  assert.throws(() => derivarCliente(c, temas, d.primitivos), e => /cliente x, tema claro: nenhuma mistura com preto fecha os pares/.test(e.message)
    && /texto\.principal sobre o destaque-fundo-suave: \d+\.\d{3} < 4\.5/.test(e.message)
    && /melhor tentativa: (oficial|misturada \d+ % com preto), destaque #[0-9a-f]{6}; falha[m]? .*\d+\.\d{3} < /.test(e.message));
});

test('a saída: cliente.css nos dois temas, cliente.json com a origem e os logotipos copiados', { skip: SEM_EXEMPLO }, t => {
  const raiz = pastaDeTeste(t);
  fs.cpSync(RAIZ, raiz, { recursive: true, filter: f => !['.git', 'node_modules'].includes(path.basename(f)) });
  fs.cpSync(EXEMPLO, path.join(raiz, 'clientes/loja'), { recursive: true });
  const arquivos = gerarTudo(carregar(raiz), { raiz });
  const nomes = Object.keys(arquivos).filter(n => n.startsWith('clientes/loja/'));
  assert.deepEqual(nomes, ['clientes/loja/cliente.css', 'clientes/loja/cliente.json', 'clientes/loja/logotipo-negativo.svg', 'clientes/loja/logotipo.svg']);
  const css = arquivos['clientes/loja/cliente.css'];
  assert.match(css, /Não edite à mão/);
  const j = JSON.parse(arquivos['clientes/loja/cliente.json']);
  for (const [bloco, tema] of [[/^:root \{([^}]*)\}/m, 'claro'], [/:root\[data-tema="escuro"\] \{([^}]*)\}/, 'escuro'], [/:root:not\(\[data-tema="claro"\]\) \{([^}]*)\}/, 'escuro']]) {
    const b = css.match(bloco)?.[1];
    assert.ok(b, `bloco do tema ${tema}`);
    assert.ok(b.includes(`--cliente-destaque: ${j.temas[tema].destaque};`), tema);
    assert.ok(b.includes(`--cliente-destaque-texto: ${j.temas[tema].destaqueTexto};`), tema);
    assert.ok(b.includes(`--cliente-destaque-fundo-suave: ${j.temas[tema].destaqueFundoSuave};`), tema);
  }
  assert.equal(j.temas.claro.origem, 'oficial');
  assert.deepEqual(Buffer.from(arquivos['clientes/loja/logotipo.svg']), fs.readFileSync(path.join(EXEMPLO, 'logotipo.svg')));
  // Cliente com erro de contrato para o gerador com a mensagem.
  fs.writeFileSync(path.join(raiz, 'clientes/loja/cliente.json'), '{}');
  assert.throws(() => gerarTudo(carregar(raiz), { raiz }), /clientes\/loja: falta o campo "slug"/);
});

// Os slugs com saída em dist/clientes/ e as pastas de clientes/: cada pasta vira dist/clientes/<slug>/, e nada mais.
const slugsGerados = raiz => new Set(Object.keys(gerarTudo(carregar(raiz), { raiz }))
  .filter(n => n.startsWith('clientes/')).map(n => n.split('/')[1]));
const pastasDeCliente = raiz => new Set(fs.readdirSync(path.join(raiz, 'clientes'), { withFileTypes: true })
  .filter(e => e.isDirectory()).map(e => e.name));

test('cada pasta de clientes/ vira dist/clientes/<slug>/, e nada mais: no repositório e com um cliente a mais', t => {
  assert.deepEqual(slugsGerados(RAIZ), pastasDeCliente(RAIZ));
  // Uma cópia do repositório com um cliente feito aqui, sem o exemplo: o grupo que acrescenta um cliente não quebra o teste.
  const raiz = pastaDeTeste(t);
  fs.cpSync(RAIZ, raiz, { recursive: true, filter: f => !['.git', 'node_modules'].includes(path.basename(f)) });
  const pasta = path.join(raiz, 'clientes/padaria');
  fs.mkdirSync(pasta, { recursive: true });
  const logotipo = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
  for (const f of ['logotipo.svg', 'logotipo-negativo.svg']) fs.writeFileSync(path.join(pasta, f), logotipo);
  fs.writeFileSync(path.join(pasta, 'cliente.json'), JSON.stringify({
    slug: 'padaria', nome: 'Padaria do Bairro', cor: '#1f6fb5', logotipo: 'logotipo.svg', logotipoNegativo: 'logotipo-negativo.svg',
  }));
  const gerados = slugsGerados(raiz);
  assert.ok(gerados.has('padaria'));
  assert.deepEqual(gerados, pastasDeCliente(raiz));
});
