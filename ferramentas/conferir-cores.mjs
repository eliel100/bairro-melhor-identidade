#!/usr/bin/env node
// Acha cor escrita à mão no código da aplicação, fora dos tokens da identidade.
// Arquivo único e sem dependências, como o instalar.mjs: roda do clone da identidade ou copiado para a aplicação.
//
//   node conferir-cores.mjs [<pasta da aplicação>] [--ignorar <pasta>]...
//
// A pasta e cada --ignorar são resolvidos a partir do diretório atual; um arquivo é ignorado quando está dentro de uma
// pasta ignorada (no Windows, sem distinguir maiúsculas). Os achados saem com o caminho relativo à pasta da aplicação.
//
// A dor: uma cor copiada à mão numa tela não muda quando a identidade muda, e mudar a marca vira caça ao hex.
// Na aplicação, toda cor vem de uma variável do token (var(--acao-primaria-fundo)). Uma cor de propósito fora dos
// tokens (o logotipo de terceiro, um gráfico com paleta própria) passa com o comentário `cor-permitida: <motivo>`
// na mesma linha. Cor em string de teste conta: o teste da aplicação também deve usar os tokens.
//
// O que conta como cor:
//   - em .css e .scss: hex de 3, 4, 6 e 8 dígitos em posição de valor (numa declaração, depois do `:`, ou dentro de
//     uma função); hex num seletor (`#add {`) não conta;
//   - em .html, .vue e .svelte: hex de 3, 4, 6 e 8 dígitos; o hex só com números (#123, #2024) conta só em posição de
//     valor (depois de `:`, como em style="color: #333", ou como valor de atributo, fill="#000"): no texto, é número;
//   - em .js, .mjs, .jsx, .ts e .tsx: só hex de 6 e 8 dígitos (#123 em JS é quase sempre número de ticket);
//   - em todos: rgb(, rgba(, hsl(, hsla(, menos quando o primeiro argumento é var( (hsl(var(--matiz) 50% 50%)).
// url(#id), href="#topo" e, no Vue, to="#topo" são âncoras e não contam.
//
// Limites, de propósito, para a regra continuar curta: fill="#fff" de 3 dígitos em JSX e TSX não é pego; .less,
// .sass, .astro, .cjs e .mts não são lidos; oklch(, lab(, hwb( e nomes de cor (red, white) não são detectados.
// Em CSS, uma linha de seletor que termina com pseudo-classe e deixa o { para a linha seguinte (`a:hover #cafe,`) é lida
// como declaração, e o #cafe é achado: ponha o { na mesma linha ou marque a linha com cor-permitida: <motivo>.
//
// Pastas ignoradas: identidade/, node_modules/, .git/, .harness/, .claude/, .agents/, .opencode/, tools/, dist/ e
// build/ (pelo nome, em qualquer nível abaixo da pasta da aplicação) e as de --ignorar.
//
// Saída: 0 sem achado; 1 com achados (arquivo:linha e o que fazer); 2 uso errado.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

export const ESTILO = new Set(['.css', '.scss', '.html', '.vue', '.svelte']);
export const SCRIPT = new Set(['.js', '.mjs', '.jsx', '.ts', '.tsx']);
export const IGNORADAS = ['identidade', 'node_modules', '.git', '.harness', '.claude', '.agents', '.opencode', 'tools', 'dist', 'build'];

// Hex com limite dos dois lados: nada de letra, dígito, _, &, # ou - colado; nem depois de url(, href= ou to= (âncora;
// até duas aspas, para o :to="'#topo'" do Vue).
const HEX = /(?<![\w&#-])(?<!url\(\s*["']?)(?<!\b(?:href|to)\s*=\s*["']{0,2})#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w-])/g;
// A função de cor, menos quando o primeiro argumento é var( (a cor vem de um token).
const FUNCAO = /\b(?:rgba?|hsla?)\s*\((?!\s*var\()/gi;

// Numa linha de CSS, o hex na posição `i` é valor? Fica dentro de uma declaração (depois do `:` de uma propriedade, ou
// de uma variável $x ou --x) ou dentro de parênteses; e o resto da linha não abre um bloco antes de fechar a
// declaração, como num seletor (a:hover #cafe {).
function valorEmCss(linha, i) {
  const antes = linha.slice(0, i);
  const depois = linha.slice(i);
  if (/^[^;{}]*\{/.test(depois)) return false;
  const abertos = (antes.match(/\(/g) ?? []).length - (antes.match(/\)/g) ?? []).length;
  return abertos > 0 || /(?:^|[{;\s])(?:\$|--)?[a-zA-Z_][\w-]*\s*:[^;{}]*$/.test(antes);
}

// Em HTML, Vue e Svelte, o hex na posição `i` está em posição de valor: logo depois de `:` (CSS embutido) ou como valor
// de atributo (`="#…`).
const valorEmMarcacao = (linha, i) => /(?::\s*|=\s*["'])$/.test(linha.slice(0, i)) || valorEmCss(linha, i);
// O motivo começa por letra ou dígito: `cor-permitida: */` não tem motivo.
const PERMITIDA = /cor-permitida:\s*[\p{L}\p{N}]/u;

const CSS = new Set(['.css', '.scss']);

/** Os achados de um texto com a extensão dada: [{ linha, trecho }]. Extensão que não é de estilo nem de script: nenhum. */
export function procurar(texto, ext) {
  const estilo = ESTILO.has(ext);
  if (!estilo && !SCRIPT.has(ext)) return [];
  const achados = [];
  String(texto).split('\n').forEach((linha, i) => {
    if (PERMITIDA.test(linha)) return;
    const hex = [...linha.matchAll(HEX)].filter(m => {
      const n = m[0].length - 1;
      if (!estilo) return n === 6 || n === 8;
      if (CSS.has(ext)) return valorEmCss(linha, m.index);
      const soNumeros = /^#\d+$/.test(m[0]);
      // Em marcação, um hex com letra em seletor de <style> também não conta.
      return soNumeros ? valorEmMarcacao(linha, m.index) : !/^[^;{}]*\{/.test(linha.slice(m.index));
    }).map(m => m[0]);
    const funcoes = [...linha.matchAll(FUNCAO)].map(m => m[0]);
    const trecho = [...hex, ...funcoes];
    if (trecho.length) achados.push({ linha: i + 1, trecho: trecho.join(', ') });
  });
  return achados;
}

/** A pasta `abs` (absoluta) está numa das pastas de `ignorar` (absolutas)? No Windows, sem distinguir maiúsculas. */
export function ignorada(abs, ignorar, plataforma = process.platform) {
  const win = plataforma === 'win32';
  const sep = win ? '\\' : '/';
  const norm = p => (win ? p.toLowerCase() : p);
  return ignorar.some(p => norm(abs) === norm(p) || norm(abs).startsWith(norm(p) + sep));
}

// Os arquivos de estilo e de script da pasta, relativos a ela, com /, em ordem; sem as pastas ignoradas.
function arquivosDa(raiz, ignorar) {
  const saida = [];
  const visitar = rel => {
    for (const e of fs.readdirSync(path.join(raiz, rel), { withFileTypes: true })) {
      const filho = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) {
        const abs = path.join(raiz, filho);
        if (IGNORADAS.includes(e.name) || ignorada(abs, ignorar)) continue;
        visitar(filho);
      } else if (e.isFile() && (ESTILO.has(path.extname(e.name)) || SCRIPT.has(path.extname(e.name)))) {
        saida.push(filho);
      }
    }
  };
  visitar('');
  return saida.sort();
}

function principal(argv) {
  let a;
  try {
    a = parseArgs({ args: argv, allowPositionals: true, options: { ignorar: { type: 'string', multiple: true }, help: { type: 'boolean', short: 'h' } } });
  } catch (e) {
    console.error(`${e.message}\nuso: node conferir-cores.mjs [<pasta da aplicação>] [--ignorar <pasta>]...`);
    return 2;
  }
  if (a.values.help) { console.log('uso: node conferir-cores.mjs [<pasta da aplicação>] [--ignorar <pasta>]...'); return 0; }
  if (a.positionals.length > 1) { console.error('uso: node conferir-cores.mjs [<pasta da aplicação>] [--ignorar <pasta>]...'); return 2; }
  const raiz = path.resolve(a.positionals[0] ?? '.');
  if (!fs.existsSync(raiz) || !fs.statSync(raiz).isDirectory()) { console.error(`a pasta não existe: ${raiz}\nuso: node conferir-cores.mjs [<pasta da aplicação>]`); return 2; }
  const ignorar = (a.values.ignorar ?? []).map(p => path.resolve(p));
  const linhas = [];
  for (const rel of arquivosDa(raiz, ignorar)) {
    for (const ac of procurar(fs.readFileSync(path.join(raiz, rel), 'utf8'), path.extname(rel))) linhas.push(`${rel}:${ac.linha}: ${ac.trecho}`);
  }
  if (!linhas.length) { console.log('nenhuma cor escrita à mão: toda cor vem dos tokens.'); return 0; }
  console.log(`${linhas.length} cor(es) escrita(s) à mão:\n${linhas.join('\n')}`);
  console.log('Faça: troque pela variável do token (var(--…)), ou marque a linha com o comentário cor-permitida: <motivo> se a cor é de propósito.');
  return 1;
}

// Chamada direta, também por um caminho com link simbólico (no macOS, /var é link para /private/var).
const chamadaDireta = () => { try { return fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(fileURLToPath(import.meta.url)); } catch { return false; } };
if (process.argv[1] && chamadaDireta()) process.exitCode = principal(process.argv.slice(2));
