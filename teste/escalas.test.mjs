// As escalas de cor são executadas: cada tom que declara a mistura é recalculado e tem de bater com o hex.
// A dor: com a mistura escrita só no $description, um tom podia ser editado à mão, fora da regra, e ninguém
// conseguiria reproduzi-lo. Vale para qualquer identidade: lê os tokens do repositório.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar } from '../geradores/lib/carregar.mjs';
import { misturar } from '../geradores/lib/cor.mjs';
import { conferirEscalas } from '../geradores/lib/tokens.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('misturar: c + (alvo − c) · p, por canal, arredondado', () => {
  assert.equal(misturar('#2f9e41', '#ffffff', 0.92), '#eef7f0');
  assert.equal(misturar('#2f9e41', '#000000', 0.18), '#278235');
  // A ordem importa: c·(1−p) + alvo·p erra este tom por ponto flutuante.
  assert.equal(misturar('#cd191e', '#000000', 0.34), '#871114');
  assert.equal(misturar('#123456', '#ffffff', 0), '#123456');
  assert.equal(misturar('#123456', '#ffffff', 1), '#ffffff');
});

// As escalas de uma identidade batem: cada tom com mistura é recalculado, e cada tom sem mistura tem $description,
// dele ou do grupo da família, dizendo de onde veio (desenho §4.2). Identidade sem mistura nenhuma também passa.
function conferirIdentidade(raiz) {
  const id = carregar(raiz);
  assert.deepEqual(id.erros, []);
  assert.deepEqual(conferirEscalas(id.primitivos, id.valores.primitivos), []);
  const tons = [...id.primitivos.values()].filter(t => t.tipo === 'color' && /^cor\.[a-z0-9-]+\.\d+$/.test(t.nome));
  for (const t of tons.filter(t => !t.extensoes?.['io.github.elderbernardiifsul']?.mistura)) {
    assert.ok(t.descricao || t.grupo, `${t.nome}: sem mistura nem $description, dele ou do grupo da família`);
  }
}

test('as escalas do repositório batem com a mistura declarada, e todo tom diz de onde veio', () => {
  conferirIdentidade(RAIZ);
});

test('identidade com todo tom descrito à mão, sem mistura nenhuma, também passa', () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    fs.cpSync(RAIZ, raiz, { recursive: true, filter: f => !['.git', 'node_modules'].includes(path.basename(f)) });
    const arquivo = path.join(raiz, 'tokens/primitivos/cor.json');
    const cor = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    for (const [familia, grupo] of Object.entries(cor.cor)) {
      if (familia.startsWith('$')) continue;
      for (const [numero, tom] of Object.entries(grupo)) {
        if (numero.startsWith('$') || !tom?.$extensions) continue;
        delete tom.$extensions;
        tom.$description = 'Tom escolhido à mão, do manual da marca.';
      }
    }
    fs.writeFileSync(arquivo, JSON.stringify(cor, null, 2));
    conferirIdentidade(raiz);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('conferirEscalas diz o token, o esperado e o encontrado; tom sem origem também falha', () => {
  // Famílias de teste acrescentadas a uma cópia: o caso não depende de a identidade declarar mistura nem de ter uma
  // família sem $description.
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    fs.cpSync(RAIZ, raiz, { recursive: true, filter: f => !['.git', 'node_modules'].includes(path.basename(f)) });
    const arquivo = path.join(raiz, 'tokens/primitivos/cor.json');
    const cor = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    cor.cor['teste-escala'] = {
      500: { $value: '#2f9e41', $description: 'âncora de teste' },
      50: { $value: '#000001', $extensions: { 'io.github.elderbernardiifsul': { mistura: { base: '{cor.teste-escala.500}', com: 'branco', proporcao: 0.92 } } } },
    };
    cor.cor['teste-sem-origem'] = { 500: { $value: '#123456' } };
    fs.writeFileSync(arquivo, JSON.stringify(cor, null, 2));
    const id = carregar(raiz);
    assert.deepEqual(id.erros, []);
    const falhas = conferirEscalas(id.primitivos, id.valores.primitivos).join('\n');
    assert.match(falhas, /cor\.teste-escala\.50: esperado #eef7f0 pela mistura, encontrado #000001/);
    assert.match(falhas, /cor\.teste-escala\.50: .*Faça: copie #eef7f0 para o \$value do tom; se ele é escolhido à mão, apague o \$extensions dele e escreva no \$description de onde veio/);
    assert.match(falhas, /cor\.teste-sem-origem\.500: sem mistura nem \$description dizendo de onde veio/);
    assert.doesNotMatch(falhas, /cor\.teste-escala\.500/);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
});

test('mistura mal declarada é erro com o motivo', () => {
  const comMistura = mistura => ({ 'io.github.elderbernardiifsul': { mistura } });
  const t = (mistura, valor = '#ffffff') => new Map([
    ['cor.a.500', { nome: 'cor.a.500', tipo: 'color', valor: '#2f9e41', descricao: 'âncora', extensoes: {} }],
    ['cor.a.100', { nome: 'cor.a.100', tipo: 'color', valor: '#97cfa0', descricao: '', extensoes: comMistura({ base: '{cor.a.500}', com: 'branco', proporcao: 0.5 }) }],
    ['cor.b.500', { nome: 'cor.b.500', tipo: 'color', valor: '#1f5fae', descricao: 'âncora', extensoes: {} }],
    ['fundo.x', { nome: 'fundo.x', tipo: 'color', valor: '#ffffff', descricao: 'não é tom', extensoes: {} }],
    ['cor.a.50', { nome: 'cor.a.50', tipo: 'color', valor, descricao: '', extensoes: comMistura(mistura) }],
  ]);
  const v = m => new Map([...m].map(([n, x]) => [n, x.valor]));
  for (const [mistura, motivo] of [
    [{ base: '{cor.c.500}', com: 'branco', proporcao: 0.5 }, /a base \{cor\.c\.500\} não existe/],
    [{ base: '{cor.a.500}', com: 'cinza', proporcao: 0.5 }, /"com" é "branco" ou "preto"/],
    [{ base: '{cor.a.500}', com: 'branco', proporcao: 1.5 }, /"proporcao" de 0 a 1/],
    // A base é a âncora: um tom da mesma família, sem mistura.
    [{ base: '{cor.b.500}', com: 'branco', proporcao: 0.5 }, /a base \{cor\.b\.500\} precisa ser um tom da família cor\.a/],
    [{ base: '{fundo.x}', com: 'branco', proporcao: 0.5 }, /a base \{fundo\.x\} precisa ser um tom da família cor\.a/],
    [{ base: '{cor.a.100}', com: 'branco', proporcao: 0.5 }, /a base \{cor\.a\.100\} também declara mistura; a base é a âncora da família/],
  ]) {
    const m = t(mistura);
    assert.match(conferirEscalas(m, v(m)).join('\n'), motivo);
  }
});
