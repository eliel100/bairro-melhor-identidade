import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { carregar } from '../geradores/lib/carregar.mjs';
import { GERADORES, conferirDist, gerarTudo, lerBinarios, listarArquivos } from '../geradores/lib/saidas.mjs';
import { emCss } from '../geradores/lib/formato.mjs';
import { ehAlias, nomeCss } from '../geradores/lib/tokens.mjs';

// Estes testes valem para qualquer identidade: conferem a forma da saída a partir dos tokens
// do repositório, sem valores fixos do exemplo, para continuarem verdes depois da troca.
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const id = carregar(RAIZ);
const arquivos = gerarTudo(id, { raiz: RAIZ });
const gerar = (...args) => spawnSync(process.execPath, [path.join(RAIZ, 'geradores/gerar.mjs'), ...args], { cwd: RAIZ, encoding: 'utf8' });
const json = JSON.parse(arquivos['identidade.json']);

test('gera o que o registro diz, e é determinístico', () => {
  const doRegistro = GERADORES.flatMap(g => Object.keys(g.gerar(id, { raiz: RAIZ }))).sort();
  assert.deepEqual(Object.keys(arquivos), doRegistro);
  assert.ok(doRegistro.includes('identidade.css'), 'os tokens estão no registro');
  assert.deepEqual(gerarTudo(carregar(RAIZ), { raiz: RAIZ }), arquivos);
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    if (typeof conteudo !== 'string') continue;
    assert.ok(!conteudo.includes(RAIZ), `${nome} não pode ter caminho absoluto`);
    assert.ok(conteudo.endsWith('\n'), `${nome} termina com quebra de linha`);
  }
});

test('formato CSS de cada tipo: cor, dimensão, família, peso, número e sombra', () => {
  assert.equal(emCss('color', '#2f9e41'), '#2f9e41');
  assert.equal(emCss('dimension', { value: 1, unit: 'rem' }), '1rem');
  assert.equal(emCss('fontFamily', ['Open Sans', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif']), '"Open Sans", system-ui, -apple-system, "Segoe UI", sans-serif');
  assert.equal(emCss('fontFamily', 'Inter'), 'Inter');
  assert.equal(emCss('fontWeight', 700), 700);
  assert.equal(emCss('number', 1.5), 1.5);
  assert.equal(emCss('duration', { value: 120, unit: 'ms' }), '120ms');
  assert.equal(emCss('duration', { value: 0.2, unit: 's' }), '0.2s');
  const px = value => ({ value, unit: 'px' });
  assert.equal(emCss('shadow', [
    { color: '#0000001a', offsetX: px(0), offsetY: px(4), blur: px(8), spread: px(-2) },
    { color: '#0000000f', offsetX: px(0), offsetY: px(2), blur: px(4), spread: px(-2), inset: true },
  ]), '0px 4px 8px -2px #0000001a, inset 0px 2px 4px -2px #0000000f');
});

test('CSS: primitivos e tema claro no :root, escuro por preferência e por data-tema, alias como var()', () => {
  const css = arquivos['identidade.css'];
  assert.match(css, /Não edite à mão/);
  assert.match(css, /color-scheme: light dark;/);
  const bloco = re => { const m = css.match(re); assert.ok(m, `bloco ${re} no CSS`); return m[1]; };
  const raiz = bloco(/^:root \{([^}]*)\}/m);
  const escuroPreferido = bloco(/@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-tema="claro"\]\) \{([^}]*)\}/);
  const escuroForcado = bloco(/:root\[data-tema="escuro"\] \{([^}]*)\}/);
  const linha = (t, resolvido) => `${nomeCss(t.nome)}: ${ehAlias(t.valor) ? `var(${nomeCss(t.valor.slice(1, -1))})` : resolvido};`;
  for (const t of id.primitivos.values()) assert.ok(raiz.includes(linha(t, json.primitivos[t.nome])), `:root sem ${t.nome}`);
  for (const t of id.temas.claro.values()) assert.ok(raiz.includes(linha(t, json.temas.claro[t.nome])), `:root sem ${t.nome} (claro)`);
  for (const t of id.temas.escuro.values()) {
    for (const b of [escuroPreferido, escuroForcado]) assert.ok(b.includes(linha(t, json.temas.escuro[t.nome])), `tema escuro sem ${t.nome}`);
  }
});

test('JSON e módulo JS: planos, resolvidos e iguais entre si', async () => {
  assert.equal(json.nome, id.config.nome);
  assert.deepEqual(Object.keys(json.primitivos), [...id.primitivos.keys()]);
  for (const tema of ['claro', 'escuro']) {
    assert.deepEqual(Object.keys(json.temas[tema]), [...id.temas[tema].keys()]);
    for (const [nome, v] of Object.entries(json.temas[tema])) assert.ok(!String(v).includes('{'), `${tema}: ${nome} resolvido`);
  }
  for (const t of id.primitivos.values()) if (t.tipo === 'color') assert.equal(json.primitivos[t.nome], id.valores.primitivos.get(t.nome));
  for (const t of id.primitivos.values()) if (t.tipo === 'duration') assert.match(json.primitivos[t.nome], /^\d+(\.\d+)?(ms|s)$/, `${t.nome} como texto CSS`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    fs.writeFileSync(path.join(tmp, 'identidade.mjs'), arquivos['identidade.mjs']);
    const mod = await import(pathToFileURL(path.join(tmp, 'identidade.mjs')).href);
    assert.deepEqual({ nome: mod.nome, primitivos: mod.primitivos, temas: mod.temas }, { nome: json.nome, primitivos: json.primitivos, temas: json.temas });
    assert.deepEqual(mod.default.temas, json.temas);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('amostra: usa o CSS gerado, mostra paleta, tipos, componentes e contraste', () => {
  const html = arquivos['amostra.html'];
  assert.match(html, /<html lang="pt-BR">/);
  assert.match(html, /<link rel="stylesheet" href="identidade\.css">/);
  for (const nome of id.primitivos.keys()) {
    if (id.primitivos.get(nome).tipo === 'color' || nome.startsWith('fonte.tamanho.')) assert.ok(html.includes(nome), `amostra sem ${nome}`);
  }
  assert.match(html, /class="botao botao-primario"/);
  assert.match(html, /estado-erro/);
  for (const p of id.pares) assert.ok(html.includes(`${p.texto}</code> sobre <code>${p.fundo}`), `tabela de contraste sem ${p.texto} sobre ${p.fundo}`);
  assert.ok(!/<img|\.svg|\.png/.test(html), 'a amostra não traz marca nem imagem');
  // Layout e duração aparecem com o nome e o valor de cada token.
  for (const t of id.primitivos.values()) {
    if (t.nome.startsWith('layout.') || t.nome.startsWith('duracao.')) assert.ok(html.includes(`<code>${t.nome}</code> · ${json.primitivos[t.nome]}`), `amostra sem ${t.nome}`);
  }
});

test('dist/ está em dia com tokens/ e com os binários registrados (rode npm run gerar se falhar)', t => {
  const dist = path.join(RAIZ, 'dist');
  const noDisco = new Map(listarArquivos(dist).map(f => [f, fs.readFileSync(path.join(dist, f))]));
  const r = conferirDist({ noDisco, esperados: arquivos, binarios: lerBinarios(path.join(RAIZ, 'geradores/binarios.json')) });
  // sem comparar o texto inteiro no assert: a amostra tem dezenas de KB e esconderia a mensagem
  assert.deepEqual(r.problemas, [], `dist/ fora de dia: rode npm run gerar\n  ${r.problemas.join('\n  ')}`);
  const cli = gerar('--conferir');
  assert.equal(cli.status, 0, cli.stderr);
  // PNG desatualizado não falha o npm test (refazer pede ferramenta de sistema); só a release recusa.
  if (r.desatualizados.length) t.skip(r.desatualizados.join('; '));
});
test('gerar --saida escreve noutra pasta; --conferir falha e diz o arquivo quando diverge', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    let r = gerar('--saida', tmp);
    assert.equal(r.status, 0, r.stderr);
    for (const nome of Object.keys(arquivos)) assert.ok(fs.existsSync(path.join(tmp, nome)), `${nome} escrito, com as subpastas`);
    fs.appendFileSync(path.join(tmp, 'identidade.css'), '/* à mão */\n');
    fs.mkdirSync(path.join(tmp, 'sub'));
    fs.writeFileSync(path.join(tmp, 'sub', 'sobra.txt'), 'x');
    r = gerar('--saida', tmp, '--conferir');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /identidade\.css: diferente/);
    assert.match(r.stderr, /sub\/sobra\.txt: não é gerado nem binário registrado/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('--conferir avisa do PNG desatualizado e sai com 0; com --estrito (a release), sai com 1', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    assert.equal(gerar('--saida', tmp).status, 0);
    // Um binário de teste: o PNG de um arquivo gerado de verdade, com o sha256 de origem velho no png.json.
    const origem = Object.keys(arquivos).find(n => typeof arquivos[n] === 'string');
    const png = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
    png.writeUInt32BE(13, 8);
    png.write('IHDR', 12, 'latin1');
    png.writeUInt32BE(16, 16);
    png.writeUInt32BE(16, 20);
    fs.mkdirSync(path.join(tmp, 'marca'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'marca', 'x-16.png'), png);
    fs.writeFileSync(path.join(tmp, 'marca', 'png.json'), JSON.stringify({ 'marca/x-16.png': { origem, sha256: '0'.repeat(64) } }));
    const binarios = path.join(tmp, '..', `binarios-${path.basename(tmp)}.json`);
    fs.writeFileSync(binarios, JSON.stringify({ arquivos: {
      'marca/x-16.png': { ferramenta: 'ferramentas/rasterizar.mjs', png: { origem, largura: 16, altura: 16 } },
      'marca/png.json': { ferramenta: 'ferramentas/rasterizar.mjs' },
    } }));
    try {
      let r = gerar('--saida', tmp, '--conferir', '--binarios', binarios);
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stderr, /PNG desatualizado .*: rode node ferramentas\/rasterizar\.mjs/);
      r = gerar('--saida', tmp, '--conferir', '--estrito', '--binarios', binarios);
      assert.equal(r.status, 1);
      assert.match(r.stderr, /PNG desatualizado/);
    } finally {
      fs.rmSync(binarios, { force: true });
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// O favicon.ico entra na conferência como os PNG: o png.json guarda o sha256 do favicon.svg de que ele foi feito.
test('--conferir --estrito recusa o favicon.ico feito de um favicon.svg velho; sem --estrito, avisa e sai com 0', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    assert.equal(gerar('--saida', tmp).status, 0);
    const binarios = lerBinarios(path.join(RAIZ, 'geradores/binarios.json')).arquivos;
    for (const c of Object.keys(binarios)) {
      fs.mkdirSync(path.dirname(path.join(tmp, c)), { recursive: true });
      fs.copyFileSync(path.join(RAIZ, 'dist', c), path.join(tmp, c));
    }
    // O favicon.svg mudou depois de o ICO ser feito: no registro, o sha256 é o de outro conteúdo.
    const registro = JSON.parse(fs.readFileSync(path.join(tmp, 'marca/png.json'), 'utf8'));
    registro['marca/favicon.ico'] = { origem: 'marca/favicon.svg', sha256: '0'.repeat(64) };
    fs.writeFileSync(path.join(tmp, 'marca/png.json'), JSON.stringify(registro));
    let r = gerar('--saida', tmp, '--conferir');
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stderr, /marca\/favicon\.ico: ICO desatualizado \(marca\/favicon\.svg mudou\): rode node ferramentas\/rasterizar\.mjs/);
    r = gerar('--saida', tmp, '--conferir', '--estrito');
    assert.equal(r.status, 1);
    assert.match(r.stderr, /marca\/favicon\.ico/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// O <title> dos SVG da marca leva o nome: trocar só o nome não muda o desenho, e o PNG e o ICO continuam valendo. A
// cor do símbolo muda o desenho, e a release recusa o PNG velho.
test('trocar só o nome deixa o --conferir --estrito em 0; trocar a cor do símbolo o leva a 1', t => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-nome-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const raiz = path.join(base, 'modelo');
  fs.cpSync(RAIZ, raiz, { recursive: true, filter: f => !['.git', 'node_modules'].includes(path.basename(f)) });
  const rodar = (...args) => spawnSync(process.execPath, [path.join(raiz, 'geradores/gerar.mjs'), ...args], { cwd: raiz, encoding: 'utf8' });
  // PNG ou ICO desatualizado não falha o npm test (AGENTS.md, regra 2): só a release recusa. O teste parte de um clone em dia.
  if (rodar('--conferir', '--estrito').status !== 0) return t.skip('PNG ou ICO já desatualizado neste clone: rode node ferramentas/rasterizar.mjs');
  const editar = (rel, mudar) => {
    const arquivo = path.join(raiz, rel);
    const j = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    mudar(j);
    fs.writeFileSync(arquivo, JSON.stringify(j, null, 2));
  };
  editar('identidade.config.json', c => { c.nome = `${c.nome} Outra`; });
  assert.equal(rodar().status, 0);
  assert.notEqual(fs.readFileSync(path.join(raiz, 'dist/marca/icone.svg'), 'utf8'), fs.readFileSync(path.join(RAIZ, 'dist/marca/icone.svg'), 'utf8'), 'o título do ícone mudou');
  let r = rodar('--conferir', '--estrito');
  assert.equal(r.status, 0, r.stderr);
  // Outra cor primitiva no símbolo, no tema claro: o ícone e o favicon mudam de desenho.
  const atual = id.valores.claro.get('simbolo.cor');
  const outra = [...id.primitivos.values()].find(p => p.tipo === 'color' && id.valores.primitivos.get(p.nome) !== atual);
  assert.ok(outra, 'uma cor primitiva diferente da do símbolo');
  editar('tokens/semanticos/claro.json', j => { j.simbolo.cor.$value = `{${outra.nome}}`; });
  assert.equal(rodar().status, 0);
  r = rodar('--conferir', '--estrito');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /marca\/icone-192\.png: PNG desatualizado/);
  assert.match(r.stderr, /marca\/favicon\.ico: ICO desatualizado/);
});

test('identidade.d.mts: os nomes como união literal, iguais aos do módulo, ao lado do identidade.mjs', () => {
  // .d.mts, e não .d.ts: o TypeScript só lê os tipos de um .mjs num .d.mts com o mesmo nome (TS7016 com .d.ts, nos
  // modos bundler e nodenext).
  assert.equal(arquivos['identidade.d.ts'], undefined);
  const dts = arquivos['identidade.d.mts'];
  assert.ok(dts, 'dist/identidade.d.mts no registro');
  assert.ok(Object.hasOwn(arquivos, 'identidade.mjs'), 'ao lado do identidade.mjs');
  assert.match(dts, /Não edite à mão/);
  const uniao = tipo => {
    const m = dts.match(new RegExp(`export type ${tipo} =([^;]*);`));
    assert.ok(m, `tipo ${tipo}`);
    return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  };
  assert.deepEqual(uniao('NomePrimitivo'), Object.keys(json.primitivos));
  assert.deepEqual(uniao('NomeSemantico'), Object.keys(json.temas.claro));
  assert.deepEqual(uniao('Tema'), ['claro', 'escuro']);
  for (const declaracao of ['export declare const nome: string;', 'export declare const primitivos:', 'export declare const temas:', 'export default']) assert.ok(dts.includes(declaracao), declaracao);
});

// Com o compilador do TypeScript na máquina (no PATH, ou em IDENTIDADE_TSC), confere que os tipos valem de verdade.
// Sem ele, o teste fica pulado: o npm test não depende de ferramenta de sistema.
const NO_WINDOWS = process.platform === 'win32';
const TSC = process.env.IDENTIDADE_TSC || (spawnSync('tsc', ['--version'], { encoding: 'utf8', shell: NO_WINDOWS }).status === 0 ? 'tsc' : null);
test('com o tsc: o identidade.d.mts tipa o identidade.mjs, e nome que não existe é erro (TS2322)', { skip: TSC ? false : 'sem tsc na máquina (instale o TypeScript, ou defina IDENTIDADE_TSC)' }, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-tsc-'));
  try {
    for (const nome of ['identidade.mjs', 'identidade.d.mts']) fs.writeFileSync(path.join(tmp, nome), arquivos[nome]);
    const nomeBom = Object.keys(json.temas.claro)[0];
    const checar = codigo => {
      fs.writeFileSync(path.join(tmp, 'uso.mts'), codigo);
      return spawnSync(TSC, ['--noEmit', '--strict', '--module', 'nodenext', '--moduleResolution', 'nodenext', path.join(tmp, 'uso.mts')], { encoding: 'utf8', shell: NO_WINDOWS });
    };
    let r = checar(`import { temas, type NomeSemantico } from './identidade.mjs';\nconst n: NomeSemantico = '${nomeBom}';\nconst v: string = temas.claro[n];\nconsole.log(v);\n`);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    r = checar(`import type { NomeSemantico } from './identidade.mjs';\nconst e: NomeSemantico = 'nao.existe';\nconsole.log(e);\n`);
    assert.notEqual(r.status, 0);
    assert.match(r.stdout + r.stderr, /TS2322/);
    assert.doesNotMatch(r.stdout + r.stderr, /TS7016/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('--estrito e --binarios só valem com --conferir; com problemas, os avisos de PNG desatualizado saem também', () => {
  for (const args of [['--estrito'], ['--binarios', 'x.json']]) {
    const r = gerar('--saida', os.tmpdir(), ...args);
    assert.equal(r.status, 2, args.join(' '));
    assert.match(r.stderr, /só vale com --conferir/);
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-'));
  try {
    assert.equal(gerar('--saida', tmp).status, 0);
    const origem = Object.keys(arquivos).find(n => typeof arquivos[n] === 'string');
    const png = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
    png.writeUInt32BE(13, 8);
    png.write('IHDR', 12, 'latin1');
    png.writeUInt32BE(16, 16);
    png.writeUInt32BE(16, 20);
    fs.mkdirSync(path.join(tmp, 'marca'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'marca', 'x-16.png'), png);
    fs.writeFileSync(path.join(tmp, 'sobra.txt'), 'x');
    const binarios = path.join(tmp, '..', `binarios-${path.basename(tmp)}.json`);
    fs.writeFileSync(binarios, JSON.stringify({ arquivos: { 'marca/x-16.png': { ferramenta: 'ferramentas/rasterizar.mjs', png: { origem, largura: 16, altura: 16 } } } }));
    try {
      const r = gerar('--saida', tmp, '--conferir', '--binarios', binarios);
      assert.equal(r.status, 1);
      assert.match(r.stderr, /sobra\.txt: não é gerado/);
      assert.match(r.stderr, /PNG desatualizado/);
    } finally {
      fs.rmSync(binarios, { force: true });
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
