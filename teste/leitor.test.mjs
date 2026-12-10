import { test } from 'node:test';
import assert from 'node:assert/strict';
import { achatar, resolver, nomeCss } from '../geradores/lib/tokens.mjs';

test('achatar herda $type do grupo e guarda descrição', () => {
  const { tokens, erros } = achatar({
    cor: {
      $type: 'color',
      verde: { 500: { $value: '#2f9e41', $description: 'oficial' } },
    },
    raio: { pequeno: { $type: 'dimension', $value: { value: 2, unit: 'px' } } },
  }, 'teste');
  assert.deepEqual(erros, []);
  assert.deepEqual([...tokens.keys()], ['cor.verde.500', 'raio.pequeno']);
  assert.equal(tokens.get('cor.verde.500').tipo, 'color');
  assert.equal(tokens.get('cor.verde.500').descricao, 'oficial');
  assert.equal(tokens.get('raio.pequeno').tipo, 'dimension');
});

test('achatar recusa token sem tipo, tipo desconhecido, nome inválido e valor fora do formato', () => {
  const { erros } = achatar({
    a: { $value: 1 },
    b: { $type: 'cor', $value: '#000000' },
    'Médio': { $type: 'number', $value: 1 },
    c: { $type: 'color', $value: 'verde' },
    d: { $type: 'dimension', $value: '16px' },
    e: { $type: 'fontWeight', $value: 1200 },
    f: { $type: 'fontFamily', $value: [] },
    g: { $type: 'shadow', $value: { color: '#000000', offsetX: { value: 0, unit: 'px' } } },
  }, 'arq.json');
  const texto = erros.join('\n');
  assert.match(texto, /arq\.json: a: sem \$type/);
  assert.match(texto, /b: \$type "cor" não suportado/);
  assert.match(texto, /"Médio": nome inválido/);
  assert.match(texto, /c: cor inválida/);
  assert.match(texto, /d: dimensão inválida/);
  assert.match(texto, /e: peso de fonte inválido/);
  assert.match(texto, /f: família de fonte inválida/);
  assert.match(texto, /g: sombra inválida/);
});

test('achatar aceita cor no formato de objeto do DTCG 2025.10 e normaliza para hex', () => {
  const { tokens, erros } = achatar({
    x: { $type: 'color', $value: { colorSpace: 'srgb', components: [1, 0, 0.5] } },
    y: { $type: 'color', $value: '#ABCDEF' },
  }, 't');
  assert.deepEqual(erros, []);
  assert.equal(tokens.get('x').valor, '#ff0080');
  assert.equal(tokens.get('y').valor, '#abcdef');
});

test('resolver segue alias em cadeia e dentro de sombra', () => {
  const { tokens } = achatar({
    cor: { $type: 'color', preto: { $value: '#000000' }, texto: { $value: '{cor.preto}' }, outro: { $value: '{cor.texto}' } },
    sombra: { $type: 'shadow', baixa: { $value: { color: '{cor.preto}', offsetX: { value: 0, unit: 'px' }, offsetY: { value: 1, unit: 'px' }, blur: { value: 2, unit: 'px' }, spread: { value: 0, unit: 'px' } } } },
  }, 't');
  const { valores, erros } = resolver(tokens);
  assert.deepEqual(erros, []);
  assert.equal(valores.get('cor.outro'), '#000000');
  assert.equal(valores.get('sombra.baixa').color, '#000000');
});

test('resolver acusa alvo inexistente, ciclo com a cadeia e tipo trocado', () => {
  const { tokens } = achatar({
    a: { $type: 'color', $value: '{b}' },
    b: { $type: 'color', $value: '{c}' },
    c: { $type: 'color', $value: '{a}' },
    d: { $type: 'color', $value: '{nada.aqui}' },
    e: { $type: 'number', $value: 2 },
    f: { $type: 'color', $value: '{e}' },
  }, 't');
  const { erros } = resolver(tokens);
  const texto = erros.join('\n');
  assert.match(texto, /ciclo: a → b → c → a/);
  assert.match(texto, /d: alias \{nada\.aqui\} não existe/);
  assert.match(texto, /f: alias \{e\} é number, esperado color/);
});

test('nomeCss une o caminho com hífen', () => {
  assert.equal(nomeCss('acao.primaria.fundo-hover'), '--acao-primaria-fundo-hover');
});

test('duration: { value, unit } com ms ou s; outra unidade, negativo ou texto é erro; alias de outro tipo também', () => {
  const ok = achatar({ duracao: { $type: 'duration', rapida: { $value: { value: 120, unit: 'ms' } }, lenta: { $value: { value: 0.32, unit: 's' } } } }, 't');
  assert.deepEqual(ok.erros, []);
  assert.deepEqual(ok.tokens.get('duracao.rapida').valor, { value: 120, unit: 'ms' });
  const ruim = achatar({ d: { $type: 'duration', a: { $value: { value: 1, unit: 'min' } }, b: { $value: { value: -1, unit: 'ms' } }, c: { $value: '120ms' } } }, 'arq.json');
  assert.equal(ruim.erros.length, 3);
  for (const e of ruim.erros) assert.match(e, /duração inválida \(use \{ "value": 120, "unit": "ms" \} ou "s"\)/);
  const misto = achatar({ espaco: { $type: 'dimension', um: { $value: { value: 4, unit: 'px' } } }, duracao: { $type: 'duration', x: { $value: '{espaco.um}' } } }, 't');
  assert.match(resolver(misto.tokens).erros.join('\n'), /duracao\.x: alias \{espaco\.um\} é dimension, esperado duration/);
});

test('achatar guarda $extensions do token', () => {
  const ext = { 'io.github.elderbernardiifsul': { mistura: { base: '{cor.a.500}', com: 'branco', proporcao: 0.5 } } };
  const { tokens, erros } = achatar({ cor: { $type: 'color', a: { 50: { $value: '#ffffff', $extensions: ext }, 500: { $value: '#000000' } } } }, 't');
  assert.deepEqual(erros, []);
  assert.deepEqual(tokens.get('cor.a.50').extensoes, ext);
  assert.deepEqual(tokens.get('cor.a.500').extensoes, {});
});
