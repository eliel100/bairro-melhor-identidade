import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar } from '../geradores/lib/carregar.mjs';
import { nomeCss } from '../geradores/lib/tokens.mjs';

// As normas (docs/normas/) e o docs/interface.md são regras que um agente confere. Estes testes guardam o que
// faz delas regras conferíveis: todo token citado existe, toda regra diz como conferir, e cada norma traz o que
// o desenho pede dela.
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const id = carregar(RAIZ);
const ler = rel => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const existe = rel => fs.existsSync(path.join(RAIZ, rel));
const NORMAS = fs.existsSync(path.join(RAIZ, 'docs/normas'))
  ? fs.readdirSync(path.join(RAIZ, 'docs/normas')).filter(f => f.endsWith('.md')).sort().map(f => `docs/normas/${f}`)
  : [];
const DOCUMENTOS = [...NORMAS, ...(existe('docs/interface.md') ? ['docs/interface.md'] : [])];


const GRUPOS = ['fundo', 'texto', 'borda', 'acao', 'estado', 'agente', 'simbolo', 'interacao', 'layout', 'duracao', 'cor', 'fonte', 'espaco', 'raio', 'sombra'];
const NOME = /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/;
const nomesExistentes = [...id.primitivos.keys(), ...id.temas.claro.keys()];
// Vale o token ou o grupo dele (`acao.primaria` é o grupo de `acao.primaria.fundo`).
const vale = (nome, lista) => lista.some(n => n === nome || n.startsWith(`${nome}.`));

// Os tokens citados num texto, dentro de código inline: o nome com ponto (`agente.fundo`, também no meio de um trecho
// como `background: agente.fundo`) e a variável CSS (`--agente-fundo`). Caminho de arquivo (`tokens/…/layout.json`) não
// conta. As variáveis `--cliente-*` vêm do cliente.css de cada cliente, não dos tokens.
const NOME_NO_TEXTO = new RegExp(`(?<![\\w/.-])(?:${GRUPOS.join('|')})(?:\\.[a-z0-9-]+)+(?![\\w/-])`, 'g');
export function tokensCitados(texto) {
  const citados = new Set();
  for (const m of texto.matchAll(/`([^`\n]+)`/g)) {
    for (const n of m[1].matchAll(NOME_NO_TEXTO)) if (!/\.(md|json|svg|css|mjs|png)$/.test(n[0])) citados.add(n[0]);
    for (const v of m[1].matchAll(/--[a-z][a-z0-9-]*/g)) if (!v[0].startsWith('--cliente-')) citados.add(v[0]);
  }
  return [...citados];
}
const variaveis = new Set(nomesExistentes.map(nomeCss));

test('todo token citado nas normas e no interface.md existe', () => {
  assert.ok(DOCUMENTOS.length > 0, 'nenhuma norma em docs/normas/');
  for (const rel of DOCUMENTOS) {
    for (const nome of tokensCitados(ler(rel))) {
      if (nome.startsWith('--')) assert.ok(variaveis.has(nome), `${rel}: a variável ${nome} não é de token nenhum`);
      else assert.ok(vale(nome, nomesExistentes), `${rel}: o token ${nome} não existe`);
    }
  }
});

// Os itens de lista de uma seção "## <título>" (até a próxima seção de nível 2).
const itensDaSecao = (texto, titulo) => (texto.split(`## ${titulo}\n`)[1] ?? '').split(/\n## /)[0].split('\n').filter(l => l.startsWith('- '));

test('tokensCitados lê nome com ponto, variável CSS e trecho com texto em volta', () => {
  assert.deepEqual(tokensCitados('use `agente.fundo`, `background: var(--agente-borda)`, `tokens/primitivos/layout.json` e `--cliente-destaque`').sort(),
    ['--agente-borda', 'agente.fundo']);
});

test('toda regra das normas diz como conferir', () => {
  for (const rel of NORMAS) {
    const regras = ler(rel).split('\n').filter(l => l.startsWith('- **Regra'));
    assert.ok(regras.length > 0, `${rel}: nenhuma regra no formato "- **Regra.** … — Conferir: …"`);
    for (const r of regras) assert.match(r, / — Conferir: \S/, `${rel}: regra sem "— Conferir:": ${r.slice(0, 80)}`);
    // O que não fazer também se confere.
    for (const item of itensDaSecao(ler(rel), 'O que não fazer')) assert.match(item, / — Conferir: \S/, `${rel}, "O que não fazer" sem "— Conferir:": ${item.slice(0, 80)}`);
    // Comparar token com estilo computado só depois de normalizar: o token sai como foi escrito (#edf3f9, 2400ms) e o
    // computado em outra forma (rgb(…), 2.4s). A norma define doToken uma vez, e cada comparação usa a função.
    const texto = ler(rel);
    assert.match(texto, /function doToken\(/, `${rel}: falta a função doToken na introdução`);
    for (const linha of texto.split('\n').filter(l => /igual a/.test(l) && /--[a-z]/.test(l))) {
      assert.match(linha, /igual a `doToken\('--[a-z0-9-]+', '[a-z-]+'\)`, depois de normalizar/, `${rel}: comparação sem normalizar: ${linha.slice(0, 100)}`);
    }
    // As conferências de cor leem o valor resolvido, não procuram var( no estilo computado.
    assert.doesNotMatch(ler(rel), /estilo calculado[^.]*usa as variáveis/i, `${rel}: o estilo computado não guarda var(`);
  }
});

test('participação de agente: identifica, não aprova; texto junto do símbolo; espera e movimento reduzido', () => {
  const t = ler('docs/normas/participacao-de-agente.md');
  for (const trecho of ['identifica participação, não aprovação', 'aria-hidden="true"', 'prefers-reduced-motion', 'role="status"',
    '`duracao.espera-agente`', '`agente.fundo`', '`agente.texto`', '`agente.borda`', '`simbolo.agente`', 'simbolo-agente.svg',
    'vazio', 'conclusão', '`texto.principal` sobre `agente.fundo`', '`texto.link` sobre `agente.fundo`', 'getPropertyValue', '<button>']) {
    assert.ok(t.includes(trecho), `falta ${trecho}`);
  }
  const antes = t.split('## O que não fazer')[0];
  assert.doesNotMatch(antes, /robô|faísca|cérebro/i, 'robô, faísca e cérebro só aparecem em "O que não fazer"');
});

test('telas de computador: densidades, esqueleto, cortes, confirmação e os cinco estados', () => {
  const t = ler('docs/normas/telas-de-computador.md');
  for (const nome of nomesExistentes.filter(n => n.startsWith('layout.'))) assert.ok(t.includes(`\`${nome}\``), `falta ${nome}`);
  for (const trecho of ['pointer: fine', 'a:not(p a), button, input, select, [role=button], [tabindex]:not([tabindex="-1"])', '2.5.8',
    'aria-current="true"', 'role="grid"', 'Ctrl+K', 'Cmd+K', '2.1.4', 'scrollWidth', '320', '1.4.10', '360', '`borda.foco`',
    '`acao.destrutiva.fundo`', '`interacao.esqueleto`', '`interacao.hover`', 'irreversível', 'Desfazer', 'role="alertdialog"',
    'aria-describedby', 'aria-errormessage', 'role="alert"', '5 s', 'sexto destino', 'getPropertyValue', '<button>']) {
    assert.ok(t.includes(trecho), `falta ${trecho}`);
  }
  assert.ok(!t.includes('aria-selected'), 'a linha aberta no painel é aria-current="true", não aria-selected');
  assert.ok(!t.includes('event.repeat'), 'desabilitar depois da primeira ativação, no lugar de event.repeat');
  assert.ok(!t.includes('`fonte.familia.mono`'), 'a fonte de dado mora no interface.md; a norma aponta');
  for (const estado of ['Vazio', 'Carregando', 'Erro', 'Parcial', 'Cheio']) assert.match(t, new RegExp(`^### ${estado}$`, 'm'), `falta o estado ${estado}`);
  assert.match(t, /Apagar 3 pedidos de Ana Souza/);
});

test('interface.md: o papel de cada token semântico, um destaque por tela, as listas fechadas, tipografia, voz e cliente', () => {
  const t = ler('docs/interface.md');
  const tabela = t.split('## O papel de cada token')[1]?.split('\n## ')[0] ?? '';
  const semanticos = [...id.temas.claro.keys()];
  for (const nome of semanticos) assert.ok(tabela.includes(`\`${nome}\``), `a tabela "O papel de cada token" não traz ${nome}`);
  assert.match(t, /um destaque por tela/i);
  for (const secao of ['A cor de ação pinta', 'A cor de ação nunca pinta', 'Tipografia', 'Voz', 'O destaque do cliente']) {
    assert.match(t, new RegExp(`^## ${secao}$`, 'm'), `falta a seção ${secao}`);
  }
  // A confirmação mora na norma de telas de computador: aqui e no livro, só se aponta.
  assert.ok(t.includes('docs/normas/telas-de-computador.md'));
  const capitulo = ler('livro/capitulos/07-interface.html');
  for (const [nome, texto] of [['docs/interface.md', t], ['07-interface.html', capitulo]]) {
    assert.doesNotMatch(texto, /event\.repeat|aria-modal|"Voltar"|irreversível|Desfazer/, `${nome} repete a regra da confirmação`);
  }
  // A fonte de dado mora aqui.
  assert.ok(t.includes('`fonte.familia.mono`'));
  // "Um destaque por tela" se confere pelo valor resolvido.
  assert.match(t, /getPropertyValue\('--acao-destaque-fundo'\)/);
});
