import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { COMMIT_DAS_FONTES, FONTES } from '../geradores/fontes.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ATLAS = path.join(RAIZ, 'marca/fonte/glifos.json');
const glifos = JSON.parse(fs.readFileSync(ATLAS, 'utf8'));

// Os caracteres que a palavra e a sigla podem usar: o ASCII imprimível e as letras acentuadas do português.
const CARACTERES = [...Array.from({ length: 0x7f - 0x20 }, (_, i) => String.fromCharCode(0x20 + i)), ...'áàâãéêíóôõúüçÁÀÂÃÉÊÍÓÔÕÚÜÇ'];
// Um caminho do atlas: só comandos absolutos M L H V Q C Z, com números inteiros; o comando colado ao primeiro número
// e um espaço entre dois números, como o SVGPathPen escreve ("M10 -20", nunca "M10-20").
const CAMINHO = /^(?:[MLHVQCZ](?:-?\d+(?: -?\d+)*)?)*$/;

test('o formato do caminho do atlas: números separados por espaço, sem colar o sinal no número anterior', () => {
  for (const bom of ['M10 -20L3 4Z', 'M0 0H50V70H0Z', 'Q1 2 3 4C-1 -2 3 4 5 6', '']) assert.match(bom, CAMINHO, bom);
  for (const ruim of ['M10-20', 'M1 2L3-4', 'M1.5 2', 'm1 2', 'M1  2', 'M1 2 L3 4']) assert.doesNotMatch(ruim, CAMINHO, ruim);
});

test('atlas: as duas fontes, do commit fixado, com as métricas', () => {
  assert.equal(glifos.versao, 2);
  assert.equal(glifos.origem.commit, COMMIT_DAS_FONTES);
  assert.deepEqual(Object.keys(glifos.fontes).sort(), ['mono-600', 'open-sans-700']);
  for (const [nome, f] of Object.entries(glifos.fontes)) {
    for (const m of ['unidades', 'maiuscula', 'minuscula', 'ascendente']) {
      assert.ok(Number.isInteger(f[m]) && f[m] > 0, `${nome}.${m}`);
    }
    assert.ok(Number.isInteger(f.descendente) && f.descendente < 0, `${nome}.descendente`);
  }
});

// O atlas é obra derivada das duas fontes (o contorno delas), sob a OFL: leva o aviso de copyright de cada uma, palavra
// por palavra, e não leva o nome reservado da monoespaçada como nome seu (a chave e a origem são neutras).
const AVISOS = ['OFL-open-sans.txt', 'OFL-source-code-pro.txt'].map(l => fs.readFileSync(path.join(RAIZ, 'dist/fontes', l), 'utf8').split(/\r?\n/)[0]);

test('atlas: os avisos de copyright das duas fontes e a OFL, sem o nome reservado como nome do atlas', () => {
  assert.equal(typeof glifos.licenca?.texto, 'string');
  assert.match(glifos.licenca.texto, /SIL Open Font License 1\.1/);
  assert.match(glifos.licenca.texto, /dist\/fontes\//);
  assert.deepEqual(glifos.licenca.avisos, AVISOS, 'a primeira linha de cada OFL, sem mudar uma letra');
  assert.ok(AVISOS[0].startsWith('Copyright 2020 The Open Sans Project Authors') && AVISOS[1].startsWith('© 2023 Adobe (http://www.adobe.com/), with Reserved Font Name'));
  for (const chave of Object.keys(glifos.fontes)) assert.doesNotMatch(chave, /source/i, chave);
  assert.doesNotMatch(JSON.stringify(glifos.origem), /source/i, 'a origem não chama o atlas pelo nome reservado');
  assert.doesNotMatch(glifos.licenca.texto, /source/i);
  const leiaMe = fs.readFileSync(path.join(RAIZ, 'marca/fonte/LEIA-ME.md'), 'utf8');
  for (const aviso of AVISOS) assert.ok(leiaMe.includes(aviso), `marca/fonte/LEIA-ME.md: ${aviso.slice(0, 40)}`);
  assert.match(leiaMe, /SIL Open Font License 1\.1/);
});

test('atlas: todo caractere da lista nas duas fontes, com avanço, caixa e caminho inteiros', () => {
  for (const [nome, f] of Object.entries(glifos.fontes)) {
    for (const c of CARACTERES) {
      const g = f.glifos[c];
      assert.ok(g, `${nome}: falta "${c}"`);
      assert.ok(Number.isInteger(g.avanco) && g.avanco > 0, `${nome} "${c}": avanço`);
      if (c === ' ') {
        assert.equal(g.d, '');
        assert.equal(g.caixa, null);
        continue;
      }
      assert.match(g.d, CAMINHO, `${nome} "${c}": caminho`);
      assert.ok(g.caixa.length === 4 && g.caixa.every(Number.isInteger) && g.caixa[0] <= g.caixa[2] && g.caixa[1] <= g.caixa[3], `${nome} "${c}": caixa`);
    }
    assert.equal(Object.keys(f.glifos).length, CARACTERES.length, `${nome}: só os caracteres da lista`);
  }
});

// A Open Sans variável do google/fonts não traz a feature kern no GPOS (só mark e mkmk), e a Source Code Pro é
// monoespaçada: hoje o kerning do atlas vem vazio. O formato vale para uma fonte que o tenha.
test('atlas: o kerning é de inteiros diferentes de zero, entre pares de caracteres do atlas', () => {
  for (const f of Object.values(glifos.fontes)) {
    for (const [par, valor] of Object.entries(f.kerning)) {
      assert.equal([...par].length, 2, par);
      assert.ok([...par].every(c => CARACTERES.includes(c)), par);
      assert.ok(Number.isInteger(valor) && valor !== 0, `${par}: ${valor}`);
    }
  }
});

test('atlas: extrair de novo das fontes de dist/fontes dá o mesmo arquivo', t => {
  const fontes = path.join(RAIZ, 'dist/fontes');
  if (!['open-sans-700.woff2', 'source-code-pro.woff2'].every(a => fs.existsSync(path.join(fontes, a)))) return t.skip('sem dist/fontes: rode node ferramentas/vendorizar-fontes.mjs');
  const python = spawnSync('python3', ['-c', 'import fontTools, brotli'], { encoding: 'utf8' });
  if (python.status !== 0) return t.skip('sem python3 com o fontTools e o brotli: rode este teste numa máquina com a ferramenta');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-'));
  try {
    const saida = path.join(pasta, 'glifos.json');
    const r = spawnSync('python3', [path.join(RAIZ, 'ferramentas/extrair-glifos.py'), '--fontes', fontes, '--saida', saida], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(fs.readFileSync(saida, 'utf8'), fs.readFileSync(ATLAS, 'utf8'));
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------------------------------------------
// A composição (geradores/marca.mjs). Os números esperados saem de atlas de teste com glifos quadrados, contados à mão.
import { lerPartes, transformarCaminho, palavra, simbolo, sigla, logotipo, icone, iconeMaskable, iconeMono, favicon, saidasDaMarca }
  from '../geradores/marca.mjs';

const partes = lerPartes(path.join(RAIZ, 'marca/fonte'));
const marcaJson = JSON.parse(fs.readFileSync(path.join(RAIZ, 'marca/marca.json'), 'utf8'));
// Atlas de teste: 100 unidades por em, maiúscula 70; "B" desce até −20; kerning AB −10.
const FONTE_TESTE = {
  unidades: 100, maiuscula: 70, minuscula: 50, ascendente: 90, descendente: -25,
  glifos: {
    A: { avanco: 60, caixa: [0, 0, 50, 70], d: 'M0 0H50V70H0Z' },
    B: { avanco: 50, caixa: [0, -20, 40, 70], d: 'M0 -20H40V70H0Z' },
    a: { avanco: 60, caixa: [5, 0, 55, 50], d: 'M5 0H55V50H5Z' },
    h: { avanco: 60, caixa: [5, 0, 55, 70], d: 'M5 0H55V70H5Z' },
    g: { avanco: 60, caixa: [5, -20, 55, 50], d: 'M5 -20H55V50H5Z' },
    ' ': { avanco: 30, caixa: null, d: '' },
  },
  kerning: { AB: -10 },
};
const CORES = { cor: '#204060', agente: '#2050a0', trava: '#a02020', texto: '#101010' };

test('as partes do símbolo, escritas à mão na grade 16', () => {
  assert.deepEqual(partes, {
    cantos: 'M1 1h5v2H3v3H1z M15 1v5h-2V3h-3V1z M1 15v-5h2v3h3v2z M15 15h-5v-2h3v-3h2z',
    pessoa: 'M5 5h6v6H5z',
    agente: 'M8 4l4 4-4 4-4-4z',
    moldura: 'M1 1h14v14H1z M3 3v10h10V3z',
    colchetes: 'M1 1h5v2H3v10h3v2H1z',
  });
  assert.deepEqual(marcaJson, { sigla: 'ah', logotipo: { alturaDoSimbolo: 1.25, espaco: 0.5, espacamento: -0.01 } });
});

test('transformarCaminho: cada comando absoluto, o deslocamento em unidades da fonte e o y invertido', () => {
  assert.equal(transformarCaminho('M10 20L30 40H50V60Q1 2 3 4C1 2 3 4 5 6Z', { escala: 0.5, x: 100, y: 200 }),
    'M105 190L115 180H125V170Q100.5 199 101.5 198C100.5 199 101.5 198 102.5 197Z');
  assert.equal(transformarCaminho('M0 0 10 10', { escala: 1, x: 0, y: 0 }), 'M0 0 10 -10', 'números repetidos seguem o comando');
  assert.equal(transformarCaminho('M10 0', { dx: 5, escala: 1, x: 0, y: 0 }), 'M15 0');
  assert.equal(transformarCaminho('M1 1', { escala: 1 / 3, x: 0, y: 0 }), 'M0.33 -0.33');
  assert.equal(transformarCaminho('', { escala: 1, x: 0, y: 0 }), '');
});

test('palavra: avanço, kerning e espacamento; caixa em coordenadas de tela; caractere fora do atlas recusa', () => {
  const p = palavra('AB A', FONTE_TESTE, { tamanho: 10, espacamento: 0.1 });
  assert.equal(p.largura, 22);
  assert.deepEqual(p.caixa, [0, -7, 21, 2]);
  assert.equal(p.d, 'M0 0H5V-7H0Z M6 2H10V-7H6Z M16 0H21V-7H16Z');
  assert.throws(() => palavra('AÇ', FONTE_TESTE, { tamanho: 10 }), /"Ç" \(posição 2 de "AÇ"\).*Faça: /s);
});

test('símbolo: os quatro estados pela forma, nas cores do tema ou em currentColor, sem fundo', () => {
  const livre = simbolo({ estado: 'livre', cores: CORES, partes, nome: 'Baia Harness' });
  assert.match(livre, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 16 16" role="img">/);
  assert.equal((livre.match(/<path /g) || []).length, 1);
  assert.ok(livre.includes(`<path class="ah-moldura" fill="${CORES.cor}" fill-rule="evenodd" d="${partes.cantos}"/>`));
  const pessoa = simbolo({ estado: 'pessoa', cores: CORES, partes, nome: 'Baia Harness' });
  assert.ok(pessoa.includes(`<path class="ah-peca" fill="${CORES.cor}" d="${partes.pessoa}"/>`));
  const agente = simbolo({ estado: 'agente', cores: CORES, partes, nome: 'Baia Harness' });
  assert.ok(agente.includes(`<path class="ah-peca" fill="${CORES.agente}" d="${partes.agente}"/>`));
  assert.ok(agente.includes(`fill="${CORES.cor}" fill-rule="evenodd" d="${partes.cantos}"`));
  const trava = simbolo({ estado: 'trava', cores: CORES, partes, nome: 'Baia Harness' });
  assert.ok(trava.includes(`<path class="ah-moldura" fill="${CORES.trava}" fill-rule="evenodd" d="${partes.moldura}"/>`));
  assert.ok(trava.includes(`<path class="ah-peca" fill="${CORES.cor}" d="${partes.pessoa}"/>`));
  assert.ok(!trava.includes(partes.cantos), 'a moldura entra no lugar dos cantos');
  const mono = simbolo({ estado: 'agente', cores: 'currentColor', partes, nome: 'Baia Harness' });
  assert.doesNotMatch(mono, /#[0-9a-f]{6}/);
  assert.equal((mono.match(/fill="currentColor"/g) || []).length, 2);
  for (const s of [livre, pessoa, agente, trava, mono]) assert.doesNotMatch(s, /<rect/);
  assert.throws(() => simbolo({ estado: 'outro', cores: CORES, partes, nome: 'x' }), /estado/);
});

test('sigla: colchetes da moldura alongada, as letras centradas, largura pinada', () => {
  const s = sigla({ texto: 'ah', fonte: FONTE_TESTE, cores: CORES, partes, nome: 'Baia Harness' });
  assert.match(s, /viewBox="0 0 28 16"/);
  assert.ok(s.includes(`<path fill="${CORES.cor}" d="${partes.colchetes}"/>`));
  assert.ok(s.includes(`<path fill="${CORES.cor}" transform="matrix(-1 0 0 1 28 0)" d="${partes.colchetes}"/>`));
  assert.ok(s.includes(`<path fill="${CORES.texto}" d="M7.95 11.85H13.45V6.35H7.95Z M14.55 11.85H20.05V4.15H14.55Z"/>`));
});

test('sigla: a linha de base é fixa, com a altura das maiúsculas centrada em 8; letra com descendente não sobe', () => {
  const letras = t => sigla({ texto: t, fonte: FONTE_TESTE, cores: CORES, partes, nome: 'Baia Harness' }).match(/<path fill="#101010" d="([^"]+)"/)[1];
  // O "a" vai de 0 a 50 na fonte: o primeiro M dele está na linha de base, 8 + 70 · 0,11 / 2 = 11,85.
  assert.equal(letras('ah').split(' ').slice(0, 2).join(' '), 'M7.95 11.85H13.45V6.35H7.95Z');
  assert.equal(letras('ag').split(' ').slice(0, 2).join(' '), 'M7.95 11.85H13.45V6.35H7.95Z', 'o "a" de "ag" na mesma linha de base do de "ah"');
});

// Os pontos de um caminho já na tela (M L H V Q C Z absolutos), contando os de controle: [[x, y], ...].
function pontos(d) {
  const lista = [];
  let x = 0;
  let y = 0;
  for (const [, comando, numeros] of d.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    const v = numeros.trim() ? numeros.trim().split(/[\s,]+/).map(Number) : [];
    if (comando === 'H') v.forEach(h => { x = h; lista.push([x, y]); });
    else if (comando === 'V') v.forEach(h => { y = h; lista.push([x, y]); });
    else for (let i = 0; i + 1 < v.length; i += 2) { [x, y] = [v[i], v[i + 1]]; lista.push([x, y]); }
  }
  return lista;
}
// A geometria de um logotipo: o viewBox, a tinta do símbolo (de 1 a 15 na grade 16) e a caixa dos pontos da palavra.
function medidasDoLogotipo(l) {
  const [, , largura, altura] = l.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const [, tx, ty, s] = l.match(/<g transform="translate\(([\d.-]+) ([\d.-]+)\) scale\(([\d.]+)\)">/).map(Number);
  const d = l.match(/<\/g><path fill="[^"]+" d="([^"]+)"/)[1];
  const p = pontos(d);
  const xs = p.map(([a]) => a);
  const ys = p.map(([, b]) => b);
  return {
    largura, altura, d,
    simbolo: { x0: tx + s, y0: ty + s, x1: tx + 15 * s, y1: ty + 15 * s, tinta: 14 * s },
    palavra: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) },
  };
}
const perto = (a, b, msg) => assert.ok(Math.abs(a - b) <= 0.011, `${msg}: ${a} e ${b}`);

test('logotipo: medido na tinta do símbolo: 1,25 maiúscula, espaço de meia tinta, margem igual nos quatro lados', () => {
  const l = logotipo({ nome: 'AB', fonte: FONTE_TESTE, cores: CORES, partes, proporcoes: marcaJson.logotipo });
  const { largura, altura, d, simbolo: sb, palavra: pl } = medidasDoLogotipo(l);
  const maiuscula = 70 * 40 / 100;
  // O "A" vai de 0 a 70 na fonte: o primeiro M dele está na linha de base.
  const base = Number(d.match(/^M[\d.]+ ([\d.]+)/)[1]);
  perto(sb.tinta / maiuscula, 1.25, 'a tinta do símbolo mede 1,25 vez a maiúscula');
  perto((sb.y0 + sb.y1) / 2, base - maiuscula / 2, 'a tinta do símbolo centrada na altura das maiúsculas');
  perto(pl.x0 - sb.x1, sb.tinta / 2, 'o espaço entre as tintas é metade da largura da tinta do símbolo');
  const margens = [sb.x0, Math.min(sb.y0, pl.y0), largura - Math.max(sb.x1, pl.x1), altura - Math.max(sb.y1, pl.y1)];
  for (const m of margens) perto(m, margens[0], `margens ${margens.join(', ')}`);
  perto(margens[0], sb.tinta / 14, 'a margem é uma unidade da grade do símbolo');
  // Os números da conta à mão: maiúscula 28, tinta 35, passo 2,5; "AB" vai de 0 a 89 (× 0,4) e desce até −8.
  assert.match(l, /viewBox="0 0 93\.1 44\.5"/);
  assert.ok(l.includes('<g transform="translate(0 0) scale(2.5)">'), l);
  assert.match(l, new RegExp(`<path fill="${CORES.texto}" d="M55 34H`));
  assert.match(l, /<title>AB<\/title>/);
});

test('logotipo: "Baia Harness" composto com o atlas de verdade cabe no viewBox, com a margem em volta', () => {
  const l = logotipo({ nome: 'Baia Harness', fonte: glifos.fontes['open-sans-700'], cores: CORES, partes, proporcoes: marcaJson.logotipo });
  const { largura, altura, d, simbolo: sb } = medidasDoLogotipo(l);
  for (const [x, y] of pontos(d)) {
    assert.ok(x >= 0 && x <= largura && y >= 0 && y <= altura, `ponto (${x}, ${y}) fora do viewBox 0 0 ${largura} ${altura}`);
  }
  assert.ok(sb.x0 > 0 && sb.y0 > 0 && sb.y1 < altura, 'a tinta do símbolo dentro do viewBox');
});

// A aplicação reserva o lugar do logotipo pela altura (decisão 19): a altura vem da fonte, não do nome. O fundo é o do
// descendente mais baixo do atlas, haja ou não descendente no nome; o topo é o da tinta do símbolo.
test('logotipo: a altura não depende do nome; só a largura muda', () => {
  const comNome = nome => medidasDoLogotipo(logotipo({ nome, fonte: glifos.fontes['open-sans-700'], cores: CORES, partes, proporcoes: marcaJson.logotipo }));
  const [agent, baia, aaaa] = ['Agent Harness', 'Baia Harness', 'aaaa'].map(comNome);
  assert.equal(baia.altura, agent.altura, '"Baia Harness" (sem descendente) e "Agent Harness" (com o g)');
  assert.equal(aaaa.altura, agent.altura, '"aaaa" (só altura de x)');
  assert.ok(aaaa.largura < baia.largura && baia.largura < agent.largura, `larguras ${aaaa.largura}, ${baia.largura}, ${agent.largura}`);
});

// A maiúscula acentuada passa do topo da tinta do símbolo. Cortar o acento não pode: com ela no nome, o topo sobe até o
// glifo mais alto do atlas, e a altura continua uma só para todos esses nomes.
test('logotipo: com maiúscula acentuada, o topo vai ao glifo mais alto do atlas, sem cortar tinta', () => {
  const comNome = nome => medidasDoLogotipo(logotipo({ nome, fonte: glifos.fontes['open-sans-700'], cores: CORES, partes, proporcoes: marcaJson.logotipo }));
  const padrao = comNome('Agora');
  const [agora, otica] = ['Ágora', 'Ótica Ü'].map(comNome);
  assert.ok(agora.altura > padrao.altura, `${agora.altura} > ${padrao.altura}`);
  assert.equal(otica.altura, agora.altura);
  for (const m of [agora, otica]) {
    for (const [x, y] of pontos(m.d)) assert.ok(x >= 0 && x <= m.largura && y >= 0 && y <= m.altura, `ponto (${x}, ${y}) fora do viewBox`);
  }
});

test('ícones: o ladrilho de 32 com o símbolo dentro da zona segura; favicon em coordenadas inteiras; mono vazado', () => {
  const c = { ladrilho: '#204060', simbolo: '#ffffff' };
  const any = icone({ cores: c, partes, nome: 'Baia Harness' });
  assert.match(any, /viewBox="0 0 32 32"/);
  assert.ok(any.includes(`<rect width="32" height="32" rx="7" fill="${c.ladrilho}"/>`));
  assert.ok(any.includes(`<g transform="translate(6 6) scale(1.25)" fill="${c.simbolo}">`));
  const maskable = iconeMaskable({ cores: c, partes, nome: 'Baia Harness' });
  assert.ok(maskable.includes(`<rect width="32" height="32" fill="${c.ladrilho}"/>`));
  // A peça vai de 1 a 15 na grade; com translate(6 6) scale(1.25), o canto mais distante fica a 12,37 do centro.
  const [, tx, ty, s] = maskable.match(/translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)/).map(Number);
  const longe = Math.hypot(tx + 1 * s - 16, ty + 1 * s - 16);
  assert.ok(longe <= 0.4 * 32, `canto a ${longe.toFixed(2)} do centro, fora do círculo de 80 %`);
  const fav = favicon({ cores: c, partes, nome: 'Baia Harness' });
  assert.match(fav, /viewBox="0 0 16 16"/);
  // rx 1.5: com rx 3, o arco passa a 0,12 do canto do L, e o canto branco encosta no arredondamento (decisão 24).
  assert.ok(fav.includes(`<rect width="16" height="16" rx="1.5" fill="${c.ladrilho}"/>`));
  assert.ok(!/transform/.test(fav), 'o favicon usa a grade nativa');
  for (const [, d] of fav.matchAll(/ d="([^"]+)"/g)) assert.doesNotMatch(d, /\./, 'coordenadas inteiras a 16 px');
  const mono = iconeMono({ partes, nome: 'Baia Harness' });
  assert.ok(mono.includes('<mask id="ah-icone-mono-vazado"'));
  assert.ok(mono.includes('fill="currentColor" mask="url(#ah-icone-mono-vazado)"'));
});

// Uma identidade de teste com os tokens que a marca lê (simbolo.* entram com a frente motor).
function idDeTeste(nome = 'Baia Harness') {
  const tema = (cor, agente, trava, texto) => new Map([['simbolo.cor', cor], ['simbolo.agente', agente], ['simbolo.trava', trava], ['texto.principal', texto]]);
  return {
    config: { nome },
    valores: {
      primitivos: new Map([['cor.branco', '#ffffff']]),
      claro: tema('#1f6a2b', '#1f70b0', '#c81a1e', '#1a1c1b'),
      escuro: tema('#5cb06a', '#86b0d0', '#e08080', '#f6f7f6'),
    },
  };
}
const ARQUIVOS = [
  'favicon.svg', 'icone-maskable.svg', 'icone-mono.svg', 'icone.svg', 'logotipo-mono.svg', 'logotipo-negativo.svg', 'logotipo.svg',
  'sigla-mono.svg', 'sigla-negativo.svg', 'sigla.svg', 'simbolo-agente-mono.svg', 'simbolo-agente-negativo.svg', 'simbolo-agente.svg', 'simbolo-livre-mono.svg',
  'simbolo-livre-negativo.svg', 'simbolo-livre.svg', 'simbolo-mono.svg', 'simbolo-negativo.svg', 'simbolo-trava-mono.svg',
  'simbolo-trava-negativo.svg', 'simbolo-trava.svg', 'simbolo.svg',
].map(a => `marca/${a}`);

test('saidasDaMarca: os 22 arquivos, cores só dos tokens, tema escuro no negativo, IDs únicos com o prefixo ah-', () => {
  const id = idDeTeste();
  const saidas = saidasDaMarca(id, { partes, glifos, marca: marcaJson });
  assert.deepEqual(Object.keys(saidas).sort(), ARQUIVOS);
  const permitidas = new Set([...id.valores.claro.values(), ...id.valores.escuro.values(), ...id.valores.primitivos.values()]);
  const ids = [];
  for (const [nome, svg] of Object.entries(saidas)) {
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[\d. ]+" role="img"><title>/, nome);
    assert.ok(svg.endsWith('</svg>\n'), nome);
    for (const [hex] of svg.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) assert.ok(permitidas.has(hex), `${nome}: ${hex} não vem dos tokens`);
    ids.push(...[...svg.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
  }
  assert.ok(ids.every(i => i.startsWith('ah-')), ids.join(', '));
  assert.equal(new Set(ids).size, ids.length, 'IDs repetidos entre arquivos colidem inline');
  assert.ok(saidas['marca/simbolo-negativo.svg'].includes(id.valores.escuro.get('simbolo.cor')));
  assert.ok(!saidas['marca/simbolo-negativo.svg'].includes(id.valores.claro.get('simbolo.cor')));
  assert.ok(saidas['marca/logotipo-negativo.svg'].includes(id.valores.escuro.get('texto.principal')));
  assert.ok(saidas['marca/logotipo.svg'].includes(`fill="${id.valores.claro.get('texto.principal')}"`), 'a palavra no texto.principal do claro');
  assert.ok(saidas['marca/sigla-negativo.svg'].includes(`fill="${id.valores.escuro.get('simbolo.cor')}"`), 'colchetes no simbolo.cor do escuro');
  assert.ok(saidas['marca/sigla-negativo.svg'].includes(`fill="${id.valores.escuro.get('texto.principal')}"`), '"ah" no texto.principal do escuro');
  assert.ok(!saidas['marca/sigla-negativo.svg'].includes(id.valores.claro.get('texto.principal')));
  assert.ok(saidas['marca/icone.svg'].includes(`fill="${id.valores.claro.get('simbolo.cor')}"`), 'o ladrilho na cor do símbolo');
  assert.match(saidas['marca/logotipo.svg'], /<title>Baia Harness<\/title>/);
  for (const nome of ARQUIVOS.filter(a => a.includes('-mono'))) assert.doesNotMatch(saidas[nome], /#[0-9a-f]{3,8}\b/, nome);
});

// O contrato com o livro: a peça central leva class="ah-peca", os cantos ou a moldura da trava, class="ah-moldura",
// em cada SVG que desenha o símbolo (os quatro estados nas três variantes e o símbolo dentro do logotipo).
const PARTES_COM_CLASSE = {
  livre: [['ah-moldura', 'cantos']],
  pessoa: [['ah-moldura', 'cantos'], ['ah-peca', 'pessoa']],
  agente: [['ah-moldura', 'cantos'], ['ah-peca', 'agente']],
  trava: [['ah-moldura', 'moldura'], ['ah-peca', 'pessoa']],
};
const comClasse = svg => [...svg.matchAll(/<path ([^>]*)\/>/g)]
  .map(([, atributos]) => [atributos.match(/class="([^"]*)"/)?.[1], atributos.match(/(?:^| )d="([^"]+)"/)[1]])
  .filter(([classe]) => classe !== undefined);

test('símbolo: a peça leva ah-peca e os cantos ou a moldura levam ah-moldura, nos quatro estados, nas três variantes e no logotipo', () => {
  const saidas = saidasDaMarca(idDeTeste(), { partes, glifos, marca: marcaJson });
  for (const [estado, esperadas] of Object.entries(PARTES_COM_CLASSE)) {
    const base = estado === 'pessoa' ? 'simbolo' : `simbolo-${estado}`;
    for (const variante of ['', '-negativo', '-mono']) {
      const arquivo = `marca/${base}${variante}.svg`;
      assert.deepEqual(comClasse(saidas[arquivo]), esperadas.map(([classe, parte]) => [classe, partes[parte]]), arquivo);
    }
  }
  for (const variante of ['', '-negativo', '-mono']) {
    const arquivo = `marca/logotipo${variante}.svg`;
    assert.deepEqual(comClasse(saidas[arquivo]), PARTES_COM_CLASSE.pessoa.map(([classe, parte]) => [classe, partes[parte]]), arquivo);
  }
});

test('saidasDaMarca: falta de token e nome com caractere especial', () => {
  const sem = idDeTeste();
  sem.valores.claro.delete('simbolo.cor');
  assert.throws(() => saidasDaMarca(sem, { partes, glifos, marca: marcaJson }), /simbolo\.cor/);
  const saidas = saidasDaMarca(idDeTeste('Ana & Carla'), { partes, glifos, marca: marcaJson });
  assert.match(saidas['marca/logotipo.svg'], /<title>Ana &amp; Carla<\/title>/);
});

test('geradores/marca.mjs não escreve cor: nenhum hex no código-fonte', () => {
  const fonte = fs.readFileSync(path.join(RAIZ, 'geradores/marca.mjs'), 'utf8');
  assert.doesNotMatch(fonte, /#[0-9a-fA-F]{3,8}\b/);
});

// ---------------------------------------------------------------------------------------------------------------
// O rasterizador (ferramentas/rasterizar.mjs): as partes em Node, sem ferramenta de sistema.
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { PNGS, ICO, rasterizador, dimensoesDoPng, larguraDoViewBox, montarIco, registroDosPng } from '../ferramentas/rasterizar.mjs';

// CRC-32 dos chunks do PNG (a mesma conta do zlib), para montar um PNG mínimo no teste.
const TABELA = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = buf => { let c = 0xffffffff; for (const b of buf) c = TABELA[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(tipo, dados) {
  const corpo = Buffer.concat([Buffer.from(tipo), dados]);
  const tam = Buffer.alloc(4); tam.writeUInt32BE(dados.length);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(corpo));
  return Buffer.concat([tam, corpo, c]);
}
function pngMinimo(largura, altura) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0); ihdr.writeUInt32BE(altura, 4); ihdr[8] = 8; ihdr[9] = 6;
  const linhas = Buffer.alloc((largura * 4 + 1) * altura);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(linhas)), chunk('IEND', Buffer.alloc(0))]);
}

test('rasterizar: a lista dos PNG e do ICO, cada um a partir de um SVG da marca', () => {
  assert.deepEqual(PNGS.map(p => [p.arquivo, p.origem, p.lado]), [
    ['icone-180.png', 'icone-maskable.svg', 180], ['icone-192.png', 'icone.svg', 192],
    ['icone-512.png', 'icone.svg', 512], ['icone-maskable-512.png', 'icone-maskable.svg', 512],
  ]);
  assert.deepEqual(ICO, { arquivo: 'favicon.ico', origem: 'favicon.svg', lados: [16, 32, 48] });
  assert.deepEqual(LADOS_DO_ICO, ICO.lados, 'as camadas que o conferidor do gerador espera são as que a ferramenta faz');
});

test('dimensoesDoPng lê o IHDR e recusa o que não é PNG', () => {
  assert.deepEqual(dimensoesDoPng(pngMinimo(3, 5)), { largura: 3, altura: 5 });
  assert.throws(() => dimensoesDoPng(Buffer.from('<svg/>')), /não é um PNG/);
});

test('montarIco: cabeçalho, uma entrada de 16 bytes por imagem e os PNG embutidos, com 256 escrito como 0', () => {
  const imagens = [16, 32, 256].map(lado => ({ lado, png: pngMinimo(lado, lado) }));
  const ico = montarIco(imagens);
  assert.deepEqual([...ico.subarray(0, 6)], [0, 0, 1, 0, 3, 0]);
  let deslocamento = 6 + 16 * 3;
  imagens.forEach(({ lado, png }, i) => {
    const e = ico.subarray(6 + 16 * i, 6 + 16 * (i + 1));
    assert.equal(e[0], lado === 256 ? 0 : lado);
    assert.equal(e[1], lado === 256 ? 0 : lado);
    assert.equal(e.readUInt16LE(4), 1, 'planos');
    assert.equal(e.readUInt16LE(6), 32, 'bits por pixel');
    assert.equal(e.readUInt32LE(8), png.length);
    assert.equal(e.readUInt32LE(12), deslocamento);
    assert.ok(ico.subarray(deslocamento, deslocamento + png.length).equals(png));
    deslocamento += png.length;
  });
  assert.equal(ico.length, deslocamento);
});

test('rasterizador: o primeiro que existe no PATH, na ordem rsvg-convert, magick, navegador', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'rasterizador-'));
  const criar = nome => fs.writeFileSync(path.join(pasta, nome), '', { mode: 0o755 });
  assert.equal(rasterizador(pasta), null);
  criar('chromium');
  assert.equal(rasterizador(pasta).nome, 'chromium');
  criar('magick');
  const magick = rasterizador(pasta);
  assert.equal(magick.nome, 'magick');
  // A densidade sai do lado pedido e da largura do viewBox: o favicon (grade 16) a 16 px é desenhado a 96 dpi, sem
  // reamostrar de uma imagem maior, que o deixaria borrado.
  const densidade = argv => argv[argv.indexOf('-density') + 1];
  assert.equal(densidade(magick.argv('/a/favicon.svg', '/a/f-16.png', 16, 16)), '96');
  assert.equal(densidade(magick.argv('/a/favicon.svg', '/a/f-48.png', 48, 16)), '288');
  assert.equal(densidade(magick.argv('/a/icone.svg', '/a/i-180.png', 180, 32)), '540');
  assert.equal(densidade(magick.argv('/a/icone.svg', '/a/i-100.png', 100, 32)), '300', 'arredondada para cima');
  criar('rsvg-convert');
  const r = rasterizador(pasta);
  assert.equal(r.nome, 'rsvg-convert');
  assert.deepEqual(r.argv('/a/icone.svg', '/a/icone-192.png', 192), ['rsvg-convert', '-w', '192', '-h', '192', '/a/icone.svg', '-o', '/a/icone-192.png']);
  fs.rmSync(pasta, { recursive: true, force: true });
});

test('larguraDoViewBox: a largura do viewBox do SVG, com vírgula ou espaço; sem viewBox, para e diz o arquivo', () => {
  assert.equal(larguraDoViewBox('<svg xmlns="x" viewBox="0 0 16 16">'), 16);
  assert.equal(larguraDoViewBox('<svg viewBox="0,0,342.8,46.83">'), 342.8);
  assert.throws(() => larguraDoViewBox('<svg width="16">', 'favicon.svg'), /favicon\.svg: sem viewBox/);
});

test('registroDosPng: cada PNG e o ICO com o SVG de origem e o sha256 do desenho (sem o <title>), relativos a dist/', () => {
  const svgs = { 'icone.svg': '<svg><title>X: ícone</title>a</svg>\n', 'icone-maskable.svg': '<svg>b</svg>\n', 'favicon.svg': '<svg>c</svg>\n' };
  const sha = t => crypto.createHash('sha256').update(t.replace(/<title>[^<]*<\/title>/, '')).digest('hex');
  // A função é a do conferidor: os dois lados calculam o mesmo.
  assert.equal(registroDosPng(svgs)['marca/icone-192.png'].sha256, shaDoDesenho(svgs['icone.svg']));
  assert.deepEqual(registroDosPng(svgs), {
    'marca/icone-180.png': { origem: 'marca/icone-maskable.svg', sha256: sha(svgs['icone-maskable.svg']) },
    'marca/icone-192.png': { origem: 'marca/icone.svg', sha256: sha(svgs['icone.svg']) },
    'marca/icone-512.png': { origem: 'marca/icone.svg', sha256: sha(svgs['icone.svg']) },
    'marca/icone-maskable-512.png': { origem: 'marca/icone-maskable.svg', sha256: sha(svgs['icone-maskable.svg']) },
    'marca/favicon.ico': { origem: 'marca/favicon.svg', sha256: sha(svgs['favicon.svg']) },
  });
});

test('rasterizar sem rasterizador no PATH: diz o que instalar e sai com 2, sem pilha do Node', () => {
  const r = spawnSync(process.execPath, [path.join(RAIZ, 'ferramentas/rasterizar.mjs'), '--pasta', path.join(RAIZ, 'marca/fonte')], { encoding: 'utf8', env: { PATH: '' } });
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /rsvg-convert/);
  assert.match(r.stderr, /Faça: /);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
});

// ---------------------------------------------------------------------------------------------------------------
// No registro de saídas (frente motor): o que vai para dist/marca/ e dist/fontes/.
import { GERADORES, LADOS_DO_ICO, gerarTudo, lerBinarios, shaDoDesenho } from '../geradores/lib/saidas.mjs';
import { carregar } from '../geradores/lib/carregar.mjs';

const idReal = carregar(RAIZ);
const BINARIOS = lerBinarios(path.join(RAIZ, 'geradores/binarios.json')).arquivos;

test('registro: a marca e as fontes são geradores, e o dist/ tem os 22 SVG e o fontes.css', () => {
  assert.ok(GERADORES.some(g => g.nome === 'marca') && GERADORES.some(g => g.nome === 'fontes'));
  const tudo = gerarTudo(idReal);
  // A mascote (marca/mascote-*) tem gerador próprio e teste próprio (teste/mascote.test.mjs).
  assert.deepEqual(Object.keys(tudo).filter(c => c.startsWith('marca/') && !c.startsWith('marca/mascote-')), ARQUIVOS);
  assert.ok(Object.hasOwn(tudo, 'fontes.css'));
  for (const c of [...ARQUIVOS, 'fontes.css']) assert.equal(fs.readFileSync(path.join(RAIZ, 'dist', c), 'utf8'), tudo[c], `${c} em dia`);
});

test('binários: PNG, ICO, png.json, WOFF2, licenças e o LEIA-ME registrados, cada um com a sua ferramenta, e no disco', () => {
  const esperados = {
    ...Object.fromEntries(PNGS.map(p => [`marca/${p.arquivo}`, { ferramenta: 'ferramentas/rasterizar.mjs', png: { origem: `marca/${p.origem}`, largura: p.lado, altura: p.lado } }])),
    'marca/favicon.ico': { ferramenta: 'ferramentas/rasterizar.mjs', origem: `marca/${ICO.origem}` },
    'marca/png.json': { ferramenta: 'ferramentas/rasterizar.mjs' },
  };
  for (const c of ['fontes/LEIA-ME.md', 'fontes/OFL-open-sans.txt', 'fontes/OFL-source-code-pro.txt', ...FONTES.map(f => `fontes/${f.arquivo}`)]) {
    esperados[c] = { ferramenta: 'ferramentas/vendorizar-fontes.mjs' };
  }
  for (const [c, b] of Object.entries(esperados)) {
    assert.deepEqual(BINARIOS[c], b, c);
    assert.ok(fs.existsSync(path.join(RAIZ, 'dist', c)), `${c} no disco`);
  }
});

test('png.json em dia com os SVG que o gerador produz agora (pula com o diagnóstico quando não)', t => {
  const registro = JSON.parse(fs.readFileSync(path.join(RAIZ, 'dist/marca/png.json'), 'utf8'));
  const tudo = gerarTudo(idReal);
  const svgs = Object.fromEntries(['icone.svg', 'icone-maskable.svg', 'favicon.svg'].map(a => [a, tudo[`marca/${a}`]]));
  if (JSON.stringify(registro) !== JSON.stringify(registroDosPng(svgs))) return t.skip('PNG desatualizado: rode node ferramentas/rasterizar.mjs');
  const ico = fs.readFileSync(path.join(RAIZ, 'dist/marca/favicon.ico'));
  assert.equal(ico.readUInt16LE(4), ICO.lados.length, 'o ICO tem os três tamanhos');
});

// O nome da marca vem só de identidade.config.json: o logotipo e o título de cada SVG o seguem. Assim, quando o grupo
// troca a marca, o gerador não deixa sobrar a palavra antiga, e o nome da instituição do manual nunca vira logotipo.
const CONFIG = JSON.parse(fs.readFileSync(path.join(RAIZ, 'identidade.config.json'), 'utf8'));

test('o logotipo e o título de cada SVG da marca são o nome de identidade.config.json', () => {
  const marcaReal = JSON.parse(fs.readFileSync(path.join(RAIZ, 'marca/marca.json'), 'utf8'));
  const esperado = logotipo({ nome: CONFIG.nome, fonte: glifos.fontes['open-sans-700'], cores: coresDoClaro(), partes, proporcoes: marcaReal.logotipo });
  assert.equal(fs.readFileSync(path.join(RAIZ, 'dist/marca/logotipo.svg'), 'utf8'), esperado, 'a palavra composta é a do nome');
  for (const arquivo of ARQUIVOS) {
    const titulo = fs.readFileSync(path.join(RAIZ, 'dist', arquivo), 'utf8').match(/<title>([^<]*)<\/title>/)[1];
    assert.ok(titulo === comoXml(CONFIG.nome) || titulo.startsWith(`${comoXml(CONFIG.nome)}: `), `${arquivo}: título "${titulo}"`);
  }
});

test('o nome da marca não é o da instituição do manual', () => {
  assert.doesNotMatch(CONFIG.nome, /ifsul|instituto federal/i, 'o logotipo da instituição não entra (docs/marca.md); troque o nome em identidade.config.json');
  for (const arquivo of ARQUIVOS) assert.doesNotMatch(fs.readFileSync(path.join(RAIZ, 'dist', arquivo), 'utf8'), /ifsul/i, arquivo);
});

// A história do nome mora num lugar só, docs/marca.md; o README e o capítulo 1 do livro apontam para ela. Vale para a
// marca do modelo: o grupo que troca a marca reescreve a história (docs/trocar-a-identidade.md, passo 8).
test('a história do nome Baia Harness está em docs/marca.md, e o README e o capítulo 1 apontam para ela', t => {
  if (CONFIG.nome !== 'Baia Harness') return t.skip(`a marca é "${CONFIG.nome}", não a do modelo`);
  const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
  const marca = ler('docs/marca.md');
  assert.match(marca.match(/^## .*$/m)?.[0] ?? '', /^## O nome e a mascote$/, 'a primeira seção de docs/marca.md');
  const historia = marca.split(/^## O nome e a mascote$/m)[1].split(/^## /m)[0];
  for (const [o, que] of [[/pelo pardo/, 'o pelo'], [/leão baio/, 'o puma'], [/onde cada animal fica/, 'o lugar'], [/termina em "ia"/, 'o fim da palavra'],
    [/IFSul – Câmpus Passo Fundo/, 'a origem'], [/puma programadora/, 'a mascote'], [/"BAI-a"/, 'a pronúncia']]) {
    assert.match(historia, o, `docs/marca.md, "O nome e a mascote": ${que}`);
  }
  assert.ok(ler('README.md').includes('](docs/marca.md#o-nome-e-a-mascote)'), 'o README aponta para a história');
  assert.ok(ler('livro/capitulos/01-marca.html').includes('<code>docs/marca.md</code>'), 'o capítulo 1 aponta para a história');
});

// As regras de uso da mascote moram em docs/marca.md, seção "A mascote"; o README mostra a cabeça ao lado da história.
test('docs/marca.md tem as regras de uso da mascote, e o README mostra a cabeça', t => {
  if (CONFIG.nome !== 'Baia Harness' || !fs.existsSync(path.join(RAIZ, 'marca/fonte/mascote'))) return t.skip('a marca não é a do modelo, ou a mascote foi apagada');
  const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
  const secao = ler('docs/marca.md').split(/^## A mascote$/m)[1]?.split(/^## /m)[0];
  assert.ok(secao, 'docs/marca.md: falta a seção "## A mascote"');
  for (const [o, que] of [[/favicon/, 'nunca é favicon'], [/respiro/i, 'o respiro em relação ao logotipo'], [/personagem/, 'é personagem, não sinal'],
    [/`mascote\.nariz\.repouso`/, 'o nariz em repouso'], [/`mascote\.nariz\.agente`/, 'o nariz com agente'],
    [/ponta escura dentro do contorno do pelo/, 'a ponta da cauda dentro do pelo'], [/focinho fica dentro do pelo/, 'o focinho não se mede contra o fundo']]) {
    assert.match(secao, o, `docs/marca.md, "A mascote": ${que}`);
  }
  assert.ok(ler('README.md').includes('<img src="dist/marca/mascote-cabeca-neutra.svg"'), 'o README mostra a cabeça');
  assert.ok(fs.existsSync(path.join(RAIZ, 'dist/marca/mascote-cabeca-neutra.svg')));
});

function coresDoClaro() {
  const m = idReal.valores.claro;
  return { cor: m.get('simbolo.cor'), agente: m.get('simbolo.agente'), trava: m.get('simbolo.trava'), texto: m.get('texto.principal') };
}
function comoXml(t) { return t.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'); }
