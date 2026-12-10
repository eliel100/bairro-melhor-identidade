#!/usr/bin/env node
// Que tipo de versão uma mudança nos tokens e nos arquivos de dist/ pede (ver docs/versoes.md).
//
//   node ferramentas/mudanca.mjs              compara a última tag com os tokens atuais e sugere a próxima versão
//   node ferramentas/mudanca.mjs --tag vX.Y.Z confere se a tag subiu o bastante em relação à tag anterior (usado na CI)
//
// Saída: 0 ok; 1 a tag não sobe o que a mudança pede; 2 uso errado.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const NIVEIS = ['nenhuma', 'correcao', 'menor', 'maior'];
const VERSAO = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const partes = v => v.match(VERSAO).slice(1).map(Number);

const comoMapa = dados => {
  const m = new Map();
  for (const [n, v] of Object.entries(dados.primitivos)) m.set(n, v);
  for (const [tema, tokens] of Object.entries(dados.temas)) for (const [n, v] of Object.entries(tokens)) m.set(`${tema}: ${n}`, v);
  return m;
};
const nomes = dados => new Set([...Object.keys(dados.primitivos), ...Object.values(dados.temas).flatMap(Object.keys)]);

/** Compara dois identidade.json ({ primitivos, temas }). */
export function classificar(antigo, novo) {
  const na = nomes(antigo);
  const nn = nomes(novo);
  const removidos = [...na].filter(n => !nn.has(n)).sort();
  const adicionados = [...nn].filter(n => !na.has(n)).sort();
  const va = comoMapa(antigo);
  const vn = comoMapa(novo);
  const alterados = [...va.keys()].filter(k => vn.has(k) && JSON.stringify(va.get(k)) !== JSON.stringify(vn.get(k))).sort();
  const nivel = removidos.length > 0 ? 'maior' : adicionados.length > 0 ? 'menor' : alterados.length > 0 ? 'correcao' : 'nenhuma';
  return { nivel, removidos, adicionados, alterados };
}

// O viewBox de um SVG, ou null.
export function viewBoxDe(svg) {
  const m = String(svg).match(/<svg\b[^>]*\bviewBox\s*=\s*["']([^"']+)["']/);
  return m ? m[1].trim().split(/[\s,]+/).join(' ') : null;
}

// Os SVG de dist/marca/ que a aplicação encaixa pelo tamanho: o viewBox inteiro conta (símbolo, ícone, favicon,
// mascote), ou só a altura (logotipo e sigla, cuja largura muda com o nome da marca).
const VIEWBOX_INTEIRO = /^marca\/(simbolo|icone|favicon|mascote)[^/]*\.svg$/;
const SO_A_ALTURA = /^marca\/(logotipo|sigla)[^/]*\.svg$/;

// Os quatro números de um viewBox. "16" e "16.0" são o mesmo número: o arquivo mudou, o encaixe não.
const numeros = vb => vb.split(' ').map(Number);
const mesmoNumero = (a, b) => a === b || Number(a) === Number(b);
const mesmoViewBox = (a, b) => a === b || (numeros(a).length === numeros(b).length && numeros(a).every((n, i) => n === numeros(b)[i]));

/** O que a comparação guarda de um arquivo de dist/: o sha256 dos bytes e, nos SVG de dist/marca/, o viewBox. */
export function descrever(rel, bytes) {
  const svgDeMarca = rel.startsWith('marca/') && rel.endsWith('.svg');
  return { viewBox: svgDeMarca ? viewBoxDe(Buffer.from(bytes).toString('utf8')) : null, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
}

/**
 * Compara as listas de arquivos de dist/ de duas versões: Map caminho → { viewBox, sha256 } (viewBox null no que não é
 * SVG de marca). Arquivo removido ou renomeado: maior (a aplicação que o usava fica sem ele); novo: menor; viewBox
 * mudado do símbolo, do ícone e do favicon: maior; do logotipo e da sigla, a altura mudada é maior e só a largura,
 * correção; SVG de marca que perde o viewBox: maior. Conteúdo mudado com o contrato igual: correção, em `alterados`.
 */
export function classificarArquivos(antigos, novos) {
  const removidos = [...antigos.keys()].filter(c => !novos.has(c)).sort();
  const adicionados = [...novos.keys()].filter(c => !antigos.has(c)).sort();
  const viewBox = [];
  const alterados = [];
  for (const [arquivo, antes] of antigos) {
    if (!novos.has(arquivo)) continue;
    const depois = novos.get(arquivo);
    const [de, para] = [antes.viewBox, depois.viewBox];
    const encaixe = VIEWBOX_INTEIRO.test(arquivo) || SO_A_ALTURA.test(arquivo);
    if (encaixe && de !== null && para === null) viewBox.push({ arquivo, de, para, nivel: 'maior' });
    else if (encaixe && de !== null && !mesmoViewBox(de, para)) {
      const nivel = VIEWBOX_INTEIRO.test(arquivo) || !mesmoNumero(de.split(' ')[3], para.split(' ')[3]) ? 'maior' : 'correcao';
      viewBox.push({ arquivo, de, para, nivel });
    } else if (antes.sha256 !== depois.sha256) alterados.push(arquivo);
  }
  viewBox.sort((a, b) => (a.arquivo < b.arquivo ? -1 : 1));
  alterados.sort();
  const niveis = [removidos.length ? 'maior' : 'nenhuma', adicionados.length ? 'menor' : 'nenhuma', alterados.length ? 'correcao' : 'nenhuma', ...viewBox.map(v => v.nivel)];
  return { nivel: niveis.reduce(maiorNivel, 'nenhuma'), removidos, adicionados, alterados, viewBox };
}

const maiorNivel = (a, b) => (NIVEIS.indexOf(b) > NIVEIS.indexOf(a) ? b : a);

/** Tipo de salto entre duas versões, ou undefined se não sobe. */
export function salto(de, para) {
  const [a, b] = [partes(de), partes(para)];
  if (b[0] > a[0]) return 'maior';
  if (b[0] < a[0]) return undefined;
  if (b[1] > a[1]) return 'menor';
  if (b[1] < a[1]) return undefined;
  return b[2] > a[2] ? 'correcao' : undefined;
}

export function proxima(v, nivel) {
  const [x, y, z] = partes(v);
  if (nivel === 'maior') return `v${x + 1}.0.0`;
  if (nivel === 'menor') return `v${x}.${y + 1}.0`;
  return `v${x}.${y}.${z + 1}`;
}

const ROTULO = { nenhuma: 'nenhuma', correcao: 'correção', menor: 'menor', maior: 'maior' };

function relatorio(r, a) {
  const linhas = [];
  if (r.removidos.length) linhas.push(`  removidos: ${r.removidos.join(', ')}`);
  if (r.adicionados.length) linhas.push(`  acrescentados: ${r.adicionados.join(', ')}`);
  if (r.alterados.length) linhas.push(`  valores alterados: ${r.alterados.join(', ')}`);
  if (a?.removidos.length) linhas.push(`  arquivos removidos: ${a.removidos.join(', ')}`);
  if (a?.adicionados.length) linhas.push(`  arquivos acrescentados: ${a.adicionados.join(', ')}`);
  if (a?.alterados.length) linhas.push(`  arquivos alterados: ${a.alterados.join(', ')}`);
  for (const v of a?.viewBox ?? []) linhas.push(`  viewBox mudado (${ROTULO[v.nivel]}): ${v.arquivo} (${v.de} → ${v.para ?? 'sem viewBox'})`);
  return linhas.join('\n');
}

async function principal() {
  const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  // Os bytes que o git devolve (maxBuffer grande: dist/ pode ter fonte e PNG).
  const gitBytes = args => execFileSync('git', args, { cwd: RAIZ, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
  const git = args => gitBytes(args).toString();
  let tags;
  try {
    tags = git(['tag', '--list', 'v*', '--sort=v:refname']).split('\n').filter(t => VERSAO.test(t));
  } catch (e) {
    console.error(`a ferramenta precisa de um clone git do modelo, com as tags (${RAIZ}): ${String(e.stderr || e.message).trim()}`);
    return 2;
  }
  const naTag = t => {
    try {
      return JSON.parse(git(['show', `${t}:dist/identidade.json`]));
    } catch {
      throw new Error(`a tag ${t} não tem um dist/identidade.json legível`);
    }
  };

  // Os arquivos de dist/ numa tag, com o sha256 e o viewBox dos SVG de marca. Com -z, o nome com acento vem como é
  // (sem -z, o git o devolve entre aspas e com escapes).
  const arquivosDaTag = t => new Map(git(['ls-tree', '-r', '-z', '--name-only', t, '--', 'dist/']).split('\0').filter(Boolean).map(f => {
    const rel = f.slice('dist/'.length);
    return [rel, descrever(rel, gitBytes(['show', `${t}:${f}`]))];
  }));
  let o;
  try {
    o = parseArgs({ options: { tag: { type: 'string' }, help: { type: 'boolean', short: 'h' } } }).values;
  } catch (e) {
    console.error(e.message);
    return 2;
  }
  if (o.help) { console.log('uso: node ferramentas/mudanca.mjs [--tag vX.Y.Z]'); return 0; }

  if (o.tag) {
    if (!VERSAO.test(o.tag)) { console.error(`tag fora do semver: ${o.tag} (use vMAIOR.MENOR.CORRECAO)`); return 2; }
    if (!tags.includes(o.tag)) { console.error(`a tag ${o.tag} não existe`); return 2; }
    const anteriores = tags.filter(t => salto(t, o.tag) !== undefined);
    if (anteriores.length === 0) { console.log(`${o.tag}: primeira versão`); return 0; }
    const ant = anteriores.at(-1);
    const r = classificar(naTag(ant), naTag(o.tag));
    const a = classificarArquivos(arquivosDaTag(ant), arquivosDaTag(o.tag));
    const nivel = maiorNivel(r.nivel, a.nivel);
    const s = salto(ant, o.tag);
    const det = relatorio(r, a);
    if (NIVEIS.indexOf(s) < NIVEIS.indexOf(nivel)) {
      console.error(`${ant} → ${o.tag} é ${ROTULO[s]}, mas a mudança pede ${ROTULO[nivel]} (use ${proxima(ant, nivel)})${det ? '\n' + det : ''}`);
      return 1;
    }
    console.log(`${ant} → ${o.tag}: ${ROTULO[nivel]} (salto ${ROTULO[s]})${det ? '\n' + det : ''}`);
    return 0;
  }

  const { carregar } = await import('../geradores/lib/carregar.mjs');
  const { dados } = await import('../geradores/lib/gerar.mjs');
  const id = carregar(RAIZ);
  if (id.erros.length) { console.error('tokens com erro:\n  ' + id.erros.join('\n  ')); return 2; }
  if (tags.length === 0) { console.log('nenhuma tag ainda: a primeira versão é v0.1.0 (ou v1.0.0, se já for estável)'); return 0; }
  const ultima = tags.at(-1);
  const r = classificar(naTag(ultima), dados(id));
  // Os arquivos de dist/ do disco (rode npm run gerar antes, para o disco ter o que os tokens geram).
  const { listarArquivos } = await import('../geradores/lib/saidas.mjs');
  const dist = path.join(RAIZ, 'dist');
  const noDisco = new Map(listarArquivos(dist).map(rel => [rel, descrever(rel, fs.readFileSync(path.join(dist, rel)))]));
  const a = classificarArquivos(arquivosDaTag(ultima), noDisco);
  const nivel = maiorNivel(r.nivel, a.nivel);
  const det = relatorio(r, a);
  console.log(`desde ${ultima}: ${ROTULO[nivel]}${det ? '\n' + det : ''}`);
  if (nivel === 'nenhuma') return 0;
  console.log(`próxima versão: ${proxima(ultima, nivel)}`);
  if (nivel === 'correcao') console.log(`(se a mudança altera a aparência de propósito, prefira menor: ${proxima(ultima, 'menor')})`);
  return 0;
}

// Chamada direta, também por um caminho com link simbólico (no macOS, /var é link para /private/var).
const chamadaDireta = () => { try { return fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(fileURLToPath(import.meta.url)); } catch { return false; } };
if (process.argv[1] && chamadaDireta()) {
  try {
    process.exitCode = await principal();
  } catch (e) {
    console.error(e.message);
    process.exitCode = 2;
  }
}
