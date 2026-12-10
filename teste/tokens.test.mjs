// Confere os tokens do repositório: esquema, alias, temas, nomes e contraste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar } from '../geradores/lib/carregar.mjs';
import { contraste, razaoEmTexto, sugerirTom } from '../geradores/lib/cor.mjs';
import { nomeCss, sugestaoParaPar } from '../geradores/lib/tokens.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const id = carregar(RAIZ);

test('contraste segue a fórmula da WCAG 2.x', () => {
  assert.equal(contraste('#000000', '#ffffff'), 21);
  assert.equal(contraste('#ffffff', '#ffffff'), 1);
  assert.equal(contraste('#ffffff', '#767676').toFixed(2), '4.54');
});

test('razaoEmTexto: três casas, arredondando para baixo, para "4.50 < 4.5" não aparecer', () => {
  assert.equal(razaoEmTexto(4.4996), '4.499');
  assert.equal(razaoEmTexto(4.5), '4.500');
  assert.equal(razaoEmTexto(3.4567), '3.456');
  assert.equal(razaoEmTexto(21), '21.000');
});

test('os tokens do repositório carregam sem erro (esquema, alias resolvidos, sem ciclo)', () => {
  assert.deepEqual(id.erros, []);
  assert.ok(id.primitivos.size > 0);
  for (const tema of ['claro', 'escuro']) {
    assert.equal(id.valores[tema].size, id.temas[tema].size, `tema ${tema}: todo semântico resolvido`);
  }
});

test('os dois temas têm exatamente os mesmos nomes', () => {
  assert.deepEqual([...id.temas.claro.keys()].sort(), [...id.temas.escuro.keys()].sort());
});

test('nomes CSS não colidem entre primitivos e semânticos', () => {
  const vistos = new Map();
  for (const nome of [...id.primitivos.keys(), ...id.temas.claro.keys()]) {
    const css = nomeCss(nome);
    assert.ok(!vistos.has(css), `${nome} e ${vistos.get(css)} viram ${css}`);
    vistos.set(css, nome);
  }
});

test('todo token de texto aparece em pelo menos um par de contraste', () => {
  const comPar = new Set(id.pares.map(p => p.texto));
  const deTexto = [...id.temas.claro.keys()].filter(n => n.split('.').includes('texto'));
  assert.ok(deTexto.length > 0);
  for (const n of deTexto) assert.ok(comPar.has(n), `${n} não está em tokens/pares-de-contraste.json`);
});

for (const tema of ['claro', 'escuro']) {
  test(`contraste WCAG AA dos pares no tema ${tema}`, () => {
    const falhas = [];
    for (const p of id.pares) {
      const r = contraste(id.valores[tema].get(p.texto), id.valores[tema].get(p.fundo));
      if (r < p.minimo) falhas.push(`${p.texto} sobre ${p.fundo}: ${razaoEmTexto(r)} < ${p.minimo}${sugestaoParaPar(id, tema, p)}`);
    }
    assert.ok(falhas.length === 0, `contraste abaixo do mínimo no tema ${tema}:\n  ${falhas.join('\n  ')}\n`
      + `troque o alvo do alias em tokens/semanticos/${tema}.json por um tom mais distante (não baixe o mínimo)`);
  });
}

test('carregar aponta o arquivo com JSON quebrado, tema faltando e par com token inexistente', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    fs.mkdirSync(path.join(raiz, 'tokens/primitivos'), { recursive: true });
    fs.mkdirSync(path.join(raiz, 'tokens/semanticos'), { recursive: true });
    fs.writeFileSync(path.join(raiz, 'tokens/primitivos/cor.json'), '{ "cor": ');
    fs.writeFileSync(path.join(raiz, 'tokens/semanticos/claro.json'), JSON.stringify({ fundo: { $type: 'color', base: { $value: '#ffffff' } } }));
    fs.writeFileSync(path.join(raiz, 'tokens/pares-de-contraste.json'), JSON.stringify({ pares: [{ texto: 'texto.x', fundo: 'fundo.base' }] }));
    fs.writeFileSync(path.join(raiz, 'identidade.config.json'), JSON.stringify({ nome: 'T' }));
    const r = carregar(raiz);
    const texto = r.erros.join('\n');
    assert.match(texto, /tokens\/primitivos\/cor\.json: JSON inválido/);
    assert.match(texto, /tokens\/semanticos\/escuro\.json: tema obrigatório não encontrado/);
    assert.match(texto, /par de contraste: texto\.x não existe no tema claro/);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('semântico com o mesmo nome de um primitivo é erro', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    fs.mkdirSync(path.join(raiz, 'tokens/primitivos'), { recursive: true });
    fs.mkdirSync(path.join(raiz, 'tokens/semanticos'), { recursive: true });
    const cor = { cor: { $type: 'color', preto: { $value: '#000000' } } };
    fs.writeFileSync(path.join(raiz, 'tokens/primitivos/cor.json'), JSON.stringify(cor));
    for (const t of ['claro', 'escuro']) fs.writeFileSync(path.join(raiz, `tokens/semanticos/${t}.json`), JSON.stringify(cor));
    fs.writeFileSync(path.join(raiz, 'tokens/pares-de-contraste.json'), JSON.stringify({ pares: [] }));
    fs.writeFileSync(path.join(raiz, 'identidade.config.json'), JSON.stringify({ nome: 'T' }));
    assert.match(carregar(raiz).erros.join('\n'), /claro\.json: cor\.preto: já existe nos primitivos/);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('nomes que viram a mesma variável CSS são erro no carregamento (o gerador recusa)', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    fs.mkdirSync(path.join(raiz, 'tokens/primitivos'), { recursive: true });
    fs.mkdirSync(path.join(raiz, 'tokens/semanticos'), { recursive: true });
    fs.writeFileSync(path.join(raiz, 'tokens/primitivos/cor.json'), JSON.stringify({
      cor: { $type: 'color', 'x-y': { $value: '#000000' }, x: { y: { $value: '#ffffff' } } },
    }));
    for (const t of ['claro', 'escuro']) {
      fs.writeFileSync(path.join(raiz, `tokens/semanticos/${t}.json`), JSON.stringify({ 'cor-x': { y: { $type: 'color', $value: '{cor.x.y}' } } }));
    }
    fs.writeFileSync(path.join(raiz, 'tokens/pares-de-contraste.json'), JSON.stringify({ pares: [] }));
    fs.writeFileSync(path.join(raiz, 'identidade.config.json'), JSON.stringify({ nome: 'T' }));
    const texto = carregar(raiz).erros.join('\n');
    assert.match(texto, /cor\.x\.y: vira --cor-x-y, como cor\.x-y/);
    assert.match(texto, /claro\.json: cor-x\.y: vira --cor-x-y, como cor\.x-y/);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('sugerirTom acha o vizinho mais próximo na escala que passa, para os dois lados', () => {
  const familia = [['cor.v.100', '#deefe1'], ['cor.v.300', '#8fcb98'], ['cor.v.500', '#2f9e41'], ['cor.v.700', '#1f682b'], ['cor.v.900', '#0e2f14']];
  // Texto branco sobre o 500 (3,45): o vizinho que passa é o 700.
  assert.deepEqual(Object.keys(sugerirTom({ fixo: '#ffffff', familia, atual: 'cor.v.500', minimo: 4.5 })), ['nome', 'razao']);
  assert.equal(sugerirTom({ fixo: '#ffffff', familia, atual: 'cor.v.500', minimo: 4.5 }).nome, 'cor.v.700');
  // Texto preto sobre o 700: o vizinho mais próximo que passa fica do outro lado, o 500.
  assert.equal(sugerirTom({ fixo: '#000000', familia, atual: 'cor.v.700', minimo: 4.5 }).nome, 'cor.v.500');
  // Objeto gráfico (3:1) aceita o vizinho mais perto.
  assert.equal(sugerirTom({ fixo: '#ffffff', familia, atual: 'cor.v.300', minimo: 3 }).nome, 'cor.v.500');
  assert.equal(sugerirTom({ fixo: '#808080', familia: [['cor.c.1', '#7f7f7f'], ['cor.c.2', '#818181']], atual: 'cor.c.1', minimo: 4.5 }), undefined);
  assert.equal(sugerirTom({ fixo: '#ffffff', familia, atual: 'cor.outra.500', minimo: 4.5 }), undefined);
});

test('o contraste que falha sugere o tom da mesma família que passa', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    fs.cpSync(RAIZ, raiz, { recursive: true, filter: f => !['.git', 'node_modules'].includes(path.basename(f)) });
    // O par de teste: texto branco sobre a âncora de uma família da paleta, que não passa de 4,5.
    const r0 = carregar(raiz);
    const fam = [...r0.primitivos.values()].find(t => t.tipo === 'color' && /^cor\.[a-z0-9-]+\.\d+$/.test(t.nome) && contraste(r0.valores.primitivos.get(t.nome), '#ffffff') < 4.5
      && [...r0.primitivos.values()].some(u => u.nome.startsWith(t.nome.replace(/\d+$/, '')) && contraste(r0.valores.primitivos.get(u.nome), '#ffffff') >= 4.5));
    assert.ok(fam, 'a paleta tem um tom que não passa com branco e um vizinho que passa');
    for (const tema of ['claro', 'escuro']) {
      const arq = path.join(raiz, `tokens/semanticos/${tema}.json`);
      const d = JSON.parse(fs.readFileSync(arq, 'utf8'));
      d['teste-par'] = { $type: 'color', fundo: { $value: `{${fam.nome}}` }, texto: { $value: '#ffffff' } };
      fs.writeFileSync(arq, JSON.stringify(d, null, 2));
    }
    const id2 = carregar(raiz);
    const s = sugestaoParaPar(id2, 'claro', { texto: 'teste-par.texto', fundo: 'teste-par.fundo', minimo: 4.5 });
    assert.match(s, new RegExp(`; tente \\{${fam.nome.replace(/\d+$/, '')}\\d+\\} em teste-par\\.fundo: \\d+\\.\\d{3}$`));
    assert.equal(sugestaoParaPar(id2, 'claro', { texto: 'teste-par.texto', fundo: 'teste-par.texto', minimo: 25 }), '');
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});
