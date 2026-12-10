// O conferidor de cores da aplicação: acha cor escrita à mão fora dos tokens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { procurar, ignorada } from '../ferramentas/conferir-cores.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FERRAMENTA = path.join(RAIZ, 'ferramentas/conferir-cores.mjs');
const casa = (texto, ext) => procurar(texto, ext).length > 0;

test('em estilo e HTML: hex de 3, 4, 6 e 8 dígitos e as funções de cor', () => {
  for (const ext of ['.css', '.scss', '.html', '.vue', '.svelte']) {
    for (const s of ['color: #fff;', 'color: #ffff;', 'color: #2f9e41;', 'color: #2f9e41cc;', 'color: rgb(0 0 0);', 'color: rgba(0,0,0,.5);', 'color: hsl(120 50% 50%);', 'color: HSLA(1,2%,3%,.4);']) {
      assert.ok(casa(s, ext), `${ext}: ${s}`);
    }
  }
});

test('em JS e TS: só hex de 6 e 8 dígitos e as funções; #123 é número de ticket', () => {
  for (const ext of ['.js', '.mjs', '.jsx', '.ts', '.tsx']) {
    assert.ok(casa("const c = '#2f9e41';", ext), ext);
    assert.ok(casa("const c = '#2f9e41cc';", ext), ext);
    assert.ok(casa('ctx.fillStyle = `rgb(${r}, 0, 0)`;', ext), ext);
    assert.ok(!casa('// conserta o #123', ext), `${ext}: #123`);
    assert.ok(!casa("const c = '#fff';", ext), `${ext}: #fff só nos arquivos de estilo`);
  }
});

test('o que não é cor não casa', () => {
  for (const [s, ext] of [
    ['fill: url(#abc);', '.css'], ['<a href="#topo">topo</a>', '.html'], ["<a href='#cafe'>x</a>", '.html'], ['<use xlink:href="#ah-canto"/>', '.html'],
    ['issue #1234 resolvida', '.css'], ['#123 e #4567', '.html'], ['&#123;', '.html'], ['.abc#def-ghi { }', '.css'],
    ['color: var(--acao-primaria-fundo);', '.css'], ['#2f9e41x', '.css'], ['a#bcdef', '.css'], ['background: hsla', '.css'],
  ]) assert.ok(!casa(s, ext), `${ext}: ${s}`);
});

test('em CSS e SCSS, hex só com dígitos também conta, em posição de valor', () => {
  for (const ext of ['.css', '.scss']) {
    for (const linha of ['color: #000;', 'color: #333;', 'border: 1px solid #999;', 'a { color: #333; }', '  background: linear-gradient(#000, #fff);']) assert.ok(casa(linha, ext), `${ext}: ${linha}`);
  }
  assert.ok(casa('$cor-borda: #999;', '.scss'));
  assert.ok(casa('@include sombra(#000);', '.scss'), 'dentro de função também é valor');
});

test('em CSS, hex em seletor não conta; rgb(var(...)) e hsl(var(...)) não contam', () => {
  for (const linha of ['#add {', '#facade, #bead {', 'a:hover #cafe {', 'nav #fade > li {']) assert.ok(!casa(linha, '.css'), linha);
  for (const linha of ['color: hsl(var(--matiz) 50% 50%);', 'background: rgb(var(--cor-rgb) / 0.5);', 'color: rgba( var(--x), .5);']) assert.ok(!casa(linha, '.css'), linha);
  assert.ok(casa('color: hsl(120 50% 50%);', '.css'));
});

test('limite conhecido: seletor com pseudo-classe e o { na linha seguinte é lido como declaração', () => {
  // Fixa o comportamento declarado no topo da ferramenta: se mudar, o comentário dos limites muda junto.
  assert.ok(casa('a:hover #cafe,', '.css'), 'a:hover #cafe, sem { na linha é achado');
  assert.deepEqual(procurar('a:hover #cafe,\nb {\n  color: var(--x);\n}\n', '.css').map(a => a.linha), [1]);
  // As saídas: o { na mesma linha, ou o comentário cor-permitida.
  assert.ok(!casa('a:hover #cafe, b {', '.css'));
  assert.ok(!casa('a:hover #cafe, /* cor-permitida: seletor por id, não é cor */', '.css'));
});

test('em HTML, Vue e Svelte: hex só com dígitos conta em valor (fill="#fff", style="color: #333"); fora dele, não', () => {
  for (const ext of ['.html', '.vue', '.svelte']) {
    assert.ok(casa('<path fill="#fff"/>', ext), `${ext}: fill="#fff"`);
    assert.ok(casa('<rect fill="#000"/>', ext), `${ext}: fill="#000"`);
    assert.ok(casa('<p style="color: #333">x</p>', ext), `${ext}: style color #333`);
    assert.ok(!casa('<p>Pedido #123 e #4567</p>', ext), `${ext}: número no texto`);
  }
  // Em Vue, to="#..." é âncora, como href.
  assert.ok(!casa('<router-link to="#cafe">x</router-link>', '.vue'));
  assert.ok(!casa('<router-link :to="\'#bead\'">x</router-link>', '.vue'));
  // Só o atributo to= inteiro é âncora: photo="#fff" é valor de atributo.
  assert.ok(casa('<img photo="#fff">', '.html'));
});

test('--ignorar: no Windows, sem distinguir maiúsculas; nos outros sistemas, distingue', () => {
  assert.ok(ignorada('C:\\App\\Legado', ['c:\\app\\legado'], 'win32'));
  assert.ok(ignorada('C:\\App\\Legado\\velho', ['c:\\app\\LEGADO'], 'win32'));
  assert.ok(!ignorada('C:\\App\\Legado2', ['c:\\app\\legado'], 'win32'));
  assert.ok(ignorada('/app/legado/velho', ['/app/legado'], 'linux'));
  assert.ok(!ignorada('/app/Legado', ['/app/legado'], 'linux'));
});

test('a linha com cor-permitida e o motivo passa; sem motivo, não', () => {
  assert.ok(!casa('color: #fff; /* cor-permitida: logotipo do cliente, de terceiro */', '.css'));
  assert.ok(casa('color: #fff; /* cor-permitida: */', '.css'));
  // Cor em string de teste conta como qualquer outra.
  assert.ok(casa("expect(cor).toBe('#2f9e41');", '.ts'));
  assert.deepEqual(procurar('a {}\n\nb { color: #2f9e41; }\n', '.css').map(a => a.linha), [3]);
});

function aplicacao(t) {
  const app = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-app-'));
  t.after(() => fs.rmSync(app, { recursive: true, force: true }));
  const gravar = (rel, texto) => { fs.mkdirSync(path.dirname(path.join(app, rel)), { recursive: true }); fs.writeFileSync(path.join(app, rel), texto); };
  return { app, gravar };
}
const conferir = (args, cwd) => spawnSync(process.execPath, [FERRAMENTA, ...args], { cwd, encoding: 'utf8' });

test('na aplicação: saída 1 com arquivo:linha e o Faça; ignora as pastas padrão e as de --ignorar', t => {
  const { app, gravar } = aplicacao(t);
  gravar('src/estilo.css', 'body {\n  color: #2f9e41;\n}\n');
  gravar('src/app.ts', "const x = 'rgb(1, 2, 3)';\n");
  for (const p of ['identidade/identidade.css', 'node_modules/pacote/a.css', 'dist/a.css', 'build/a.css', '.harness/a.css', 'tools/a.css', 'legado/a.css']) gravar(p, 'a { color: #000000; }\n');
  gravar('src/leia.md', 'cor #2f9e41 em texto não é código\n');
  let r = conferir(['.', '--ignorar', 'legado'], app);
  assert.equal(r.status, 1, r.stderr);
  const achados = r.stdout.split('\n').filter(l => /^\S+:\d+:/.test(l));
  assert.deepEqual(achados.map(l => l.split(':').slice(0, 2).join(':')), ['src/app.ts:1', 'src/estilo.css:2']);
  assert.match(r.stdout, /Faça: troque pela variável do token \(var\(--…\)\), ou marque a linha com o comentário cor-permitida: <motivo>/);
  r = conferir([app], RAIZ);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /legado\/a\.css:1/, 'sem --ignorar, legado/ conta');
  // --ignorar e a pasta resolvidos a partir do diretório atual (o harness roda no topo do worktree).
  r = conferir([path.basename(app), '--ignorar', path.join(path.basename(app), 'legado')], path.dirname(app));
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.stdout, /legado\//);
  assert.match(r.stdout, /^src\/estilo\.css:2:/m, 'arquivo:linha relativo à pasta da aplicação');
});

test('sem achado sai com 0; pasta que não existe é uso errado (2)', t => {
  const { app, gravar } = aplicacao(t);
  gravar('src/estilo.css', 'a { color: var(--texto-principal); }\n');
  const r = conferir([app], RAIZ);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /nenhuma cor escrita à mão/);
  const e = conferir([path.join(app, 'nao-existe')], RAIZ);
  assert.equal(e.status, 2);
  assert.match(e.stderr, /a pasta não existe/);
});

test('o conferidor é um arquivo só, sem importar nada do repositório', () => {
  const fonte = fs.readFileSync(FERRAMENTA, 'utf8');
  for (const m of fonte.matchAll(/^import .* from '([^']+)';$/gm)) assert.match(m[1], /^node:/, `importa ${m[1]}`);
});
