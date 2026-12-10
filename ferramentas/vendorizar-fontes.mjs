#!/usr/bin/env node
// Vendoriza as fontes da identidade (a lista em geradores/fontes.mjs), cada uma de um repositório num commit fixado.
// Da Open Sans, baixa do github.com/google/fonts a fonte variável, tira a instância estática de cada peso e faz o
// subconjunto latino em WOFF2. A Source Code Pro é o WOFF2 variável publicado pela própria Adobe
// (github.com/adobe-fonts/source-code-pro), copiado byte a byte, sem conversão nossa, e conferido pelo sha256: o nome
// reservado "Source" só vale para a versão original (docs/fontes.md). Copia as licenças OFL. Ferramenta de sistema,
// opcional: precisa do Python 3 (python3, python ou py) com o fontTools e o brotli, para a Open Sans.
//   node ferramentas/vendorizar-fontes.mjs                 escreve em dist/fontes/
//   node ferramentas/vendorizar-fontes.mjs --saida <pasta> escreve noutra pasta
//   node ferramentas/vendorizar-fontes.mjs --cache <pasta> guarda os downloads noutra pasta
//
// A dor: fonte baixada de "main" muda sem aviso, e outra máquina gera outro arquivo. Aqui o commit é fixo e o
// download fica num cache; refazer dá as mesmas fontes de origem (os bytes dos WOFF2 da Open Sans podem mudar com a
// versão do fontTools, por isso os WOFF2 ficam fora da comparação de bytes do gerar --conferir). O da Source Code Pro
// não muda: é o arquivo da Adobe, e o sha256 dele está em geradores/fontes.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { FONTES, LICENCAS, COMMIT_DAS_FONTES, FAIXA_LATINA } from '../geradores/fontes.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const COMO_INSTALAR = 'Arch: sudo pacman -S python-fonttools python-brotli; '
  + 'Debian/Ubuntu: sudo apt install fonttools python3-brotli; '
  + 'macOS: brew install fonttools && pip3 install brotli; '
  + 'Windows: instale o Python 3 (python.org) e rode py -m pip install fonttools brotli';

/** O endereço "raw" de um arquivo de um repositório do GitHub num commit (colchetes do nome codificados). */
export function urlDe(origem, commit, repositorio = 'google/fonts') {
  return `https://raw.githubusercontent.com/${repositorio}/${commit}/${origem.replaceAll('[', '%5B').replaceAll(']', '%5D')}`;
}

/** O sha256, em hexadecimal, de um conteúdo. */
export const sha256 = dados => crypto.createHash('sha256').update(dados).digest('hex');

/** O id do git de um conteúdo (o que git ls-tree mostra): sha1 de "blob <tamanho>\0" e dos bytes. */
export const blobDoGit = dados => crypto.createHash('sha1').update(`blob ${dados.length}\0`).update(dados).digest('hex');

// Os nomes do interpretador, na ordem de preferência: python3 (Linux e macOS), python (Windows e alguns Linux) e py
// (o lançador do Windows).
const PYTHONS = ['python3', 'python', 'py'];

/** O primeiro interpretador Python do PATH dado (o nome, sem .exe), ou null. É ele que roda o fontTools. */
export function interpretador(caminhos = process.env.PATH ?? '') {
  const dirs = caminhos.split(path.delimiter).filter(Boolean);
  return PYTHONS.find(nome => dirs.some(d => [nome, `${nome}.exe`].some(n => fs.existsSync(path.join(d, n))))) ?? null;
}

/** As ferramentas que faltam no PATH dado, com o como instalar. Só o Python: o resto são módulos dele. */
export function faltando(caminhos = process.env.PATH ?? '') {
  return interpretador(caminhos) ? [] : [{ ferramenta: 'python3', instalar: COMO_INSTALAR }];
}

/**
 * Os comandos do fontTools de uma fonte, com o interpretador `python` que existe na máquina.
 *
 * Fonte inteira (fonte.inteira): nenhum. O arquivo é o WOFF2 do autor, copiado como veio (copiarSemMudar).
 *
 * Fonte em subconjunto: dois, a instância estática (fontTools.varLib.instancer, com os eixos de FONTES) e o
 * subconjunto latino em WOFF2 (fontTools.subset, mantendo o kerning e as demais features de layout).
 */
export function comandos(fonte, variavel, woff2, instancia, python = 'python3') {
  if (fonte.inteira) return [];
  const eixos = Object.entries(fonte.eixos).map(([eixo, valor]) => `${eixo}=${valor}`);
  return [
    [python, '-m', 'fontTools.varLib.instancer', variavel, ...eixos, '--static', '-o', instancia],
    [python, '-m', 'fontTools.subset', instancia, `--unicodes=${FAIXA_LATINA}`, '--flavor=woff2',
      '--layout-features=*', '--name-IDs=*', '--notdef-outline', '--drop-tables+=DSIG', `--output-file=${woff2}`],
  ];
}

/**
 * O ambiente do fontTools: SOURCE_DATE_EPOCH fixa a data que ele grava na tabela head, na data do commit das fontes
 * (27/11/2026). Sem isso, cada rodada daria WOFF2 com bytes diferentes, e o git veria mudança onde não houve. Vale
 * para a instância e o subconjunto da Open Sans; a fonte inteira não passa pelo fontTools.
 */
export function ambienteDoFontTools(env = process.env) {
  return { ...env, SOURCE_DATE_EPOCH: String(Date.parse('2026-11-27T00:00:00Z') / 1000) };
}

/** A pasta do cache dos downloads (o teste "sem modificação" lê dela a fonte de origem). */
export function cacheDaMaquina() {
  const base = process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache');
  return path.join(base, 'agent-harness-identidade', 'fontes');
}

function parar(codigo, motivo, faca) {
  console.error(`${motivo}\nFaça: ${faca}`);
  process.exit(codigo);
}

function rodar(argv) {
  const r = spawnSync(argv[0], argv.slice(1), { encoding: 'utf8', env: ambienteDoFontTools() });
  if (r.status !== 0) parar(1, `${argv.slice(0, 3).join(' ')} falhou: ${(r.stderr || r.error?.message || '').trim().slice(-500)}`, 'confira a instalação do fontTools e rode de novo');
}

/**
 * Baixa uma origem ({ repositorio, commit, origem, sha256? }) para o cache. Com sha256, confere o arquivo, do cache ou
 * baixado, e recusa o que não bate: o commit é fixo, e outro conteúdo é download corrompido ou cache mexido.
 */
async function baixar(o, destino) {
  let como = 'do cache';
  if (!(fs.existsSync(destino) && fs.statSync(destino).size > 0)) {
    const url = urlDe(o.origem, o.commit, o.repositorio);
    let resposta;
    try { resposta = await fetch(url); } catch (e) {
      parar(1, `não consegui baixar ${url}: ${e.message}`, 'confira a conexão com a internet e rode de novo');
    }
    if (!resposta.ok) parar(1, `o ${o.repositorio} respondeu ${resposta.status} para ${url}`, `confira o commit ${o.commit} em geradores/fontes.mjs`);
    const dados = Buffer.from(await resposta.arrayBuffer());
    if (dados.length === 0) parar(1, `o download de ${url} veio vazio`, 'rode de novo');
    fs.writeFileSync(destino, dados);
    como = 'baixado';
  }
  if (o.sha256) {
    const achado = sha256(fs.readFileSync(destino));
    if (achado !== o.sha256) {
      parar(1, `${destino} tem sha256 ${achado}, e o arquivo ${o.origem} do ${o.repositorio} no commit ${o.commit} tem ${o.sha256}`,
        `apague ${destino} e rode de novo; se repetir, confira o sha256 em geradores/fontes.mjs`);
    }
    como += ', sha256 conferido';
  }
  return como;
}

/**
 * O arquivo de uma origem no cache, com o prefixo do commit (o do google/fonts, se não for dado). O nome vem do caminho
 * inteiro: as duas licenças do google/fonts se chamam OFL.txt.
 */
export function noCache(cache, origem, commit = COMMIT_DAS_FONTES) {
  return path.join(cache, `${commit.slice(0, 12)}-${origem.replaceAll('/', '_')}`);
}

/** Copia o arquivo do autor como veio, byte a byte, e confere que a cópia tem o sha256 esperado. */
export function copiarSemMudar(origem, destino, esperado) {
  fs.copyFileSync(origem, destino);
  const achado = sha256(fs.readFileSync(destino));
  if (achado !== esperado) parar(1, `a cópia ${destino} saiu com sha256 ${achado}, não ${esperado}`, 'confira o disco e rode de novo');
}

const kb = bytes => `${(bytes / 1024).toFixed(1)} KB`;

function leiaMe(tamanhos) {
  const peso = f => (f.inteira ? `${f.faixa[0]} a ${f.faixa[1]}` : f.peso);
  const instancia = f => (f.inteira ? 'nenhuma: o WOFF2 variável do autor, sem conversão' : Object.entries(f.eixos).map(([e, v]) => `${e}=${v}`).join(', '));
  const linhas = FONTES.map(f => `| \`${f.arquivo}\` | ${f.familia} | ${peso(f)} | ${instancia(f)} | ${f.repositorio}, \`${f.origem}\` | ${kb(tamanhos[f.arquivo])} |`);
  const mono = FONTES.find(f => f.inteira);
  const licencas = Object.entries(LICENCAS).map(([arquivo, o]) => `\`${arquivo}\` (de ${o.repositorio}, \`${o.origem}\`)`);
  return `# Fontes embutidas

Feitas por \`node ferramentas/vendorizar-fontes.mjs\`; não edite. Origem: a Open Sans do github.com/google/fonts, commit \`${COMMIT_DAS_FONTES}\`; a Source Code Pro do github.com/${mono.repositorio}, commit \`${mono.commit}\`.

| Arquivo | Família | Peso | Instância | Origem | Tamanho |
|---|---|---|---|---|---|
${linhas.join('\n')}

Licenças (SIL Open Font License 1.1), cada uma do mesmo commit da sua fonte: ${licencas.join(' e ')}.

Open Sans: cada WOFF2 é a instância estática do peso, tirada da fonte variável, com o subconjunto latino (\`unicode-range\` do \`fontes.css\`). A OFL dela não declara nome reservado.

Source Code Pro: \`${mono.arquivo}\` é o arquivo \`${mono.origem}\` publicado pela própria Adobe, copiado byte a byte: sem instância, sem subconjunto e sem conversão nossa (sha256 \`${mono.sha256}\`); só o nome do arquivo é nosso. Como é a versão original, a família mantém o nome: a licença reserva "Source", e só a versão original pode usá-lo (OFL-FAQ 1.1-update8, itens 2.2.1 e 2.6 a 2.8). \`OFL-source-code-pro.txt\` é o \`LICENSE.md\` da Adobe, também byte a byte (sha256 \`${LICENCAS['OFL-source-code-pro.txt'].sha256}\`). O \`teste/fontes.test.mjs\` confere os dois.

Os bytes da Open Sans podem mudar com a versão do fontTools e do brotli; por isso o \`gerar --conferir\` não compara estes arquivos byte a byte, só confere que existem (\`geradores/binarios.json\`).
`;
}

async function principal() {
  let opcoes;
  try {
    opcoes = parseArgs({ options: { saida: { type: 'string' }, cache: { type: 'string' }, help: { type: 'boolean', short: 'h' } } }).values;
  } catch (e) {
    parar(2, e.message, 'use node ferramentas/vendorizar-fontes.mjs [--saida <pasta>] [--cache <pasta>]');
  }
  if (opcoes.help) {
    console.log('uso: node ferramentas/vendorizar-fontes.mjs [--saida <pasta>] [--cache <pasta>]');
    return;
  }
  for (const f of faltando()) parar(2, `falta ${f.ferramenta} para vendorizar as fontes`, f.instalar);
  const python = interpretador();
  const modulos = spawnSync(python, ['-c', 'import fontTools.subset, fontTools.varLib.instancer, brotli'], { encoding: 'utf8' });
  if (modulos.status !== 0) parar(2, `o ${python} não tem o fontTools com o brotli (${(modulos.stderr || modulos.error?.message || '').trim().split('\n').at(-1)})`, COMO_INSTALAR);

  const saida = path.resolve(opcoes.saida ?? path.join(RAIZ, 'dist', 'fontes'));
  const cache = path.resolve(opcoes.cache ?? cacheDaMaquina());
  fs.mkdirSync(saida, { recursive: true });
  fs.mkdirSync(cache, { recursive: true });
  const prefixo = COMMIT_DAS_FONTES.slice(0, 12);

  const origens = new Map([...FONTES, ...Object.values(LICENCAS)].map(o => [`${o.repositorio}/${o.commit}/${o.origem}`, o]));
  for (const o of origens.values()) {
    console.log(`${o.repositorio} ${o.origem}: ${await baixar(o, noCache(cache, o.origem, o.commit))}`);
  }
  const tamanhos = {};
  for (const f of FONTES) {
    const instancia = path.join(cache, `${prefixo}-${f.arquivo.replace(/\.woff2$/, '.ttf')}`);
    const woff2 = path.join(saida, f.arquivo);
    if (f.inteira) copiarSemMudar(noCache(cache, f.origem, f.commit), woff2, f.sha256);
    for (const argv of comandos(f, noCache(cache, f.origem, f.commit), woff2, instancia, python)) rodar(argv);
    tamanhos[f.arquivo] = fs.statSync(woff2).size;
    console.log(`${f.arquivo}: ${kb(tamanhos[f.arquivo])}`);
  }
  // A licença com sha256 (a da Adobe) vai byte a byte, com o CRLF dela (.gitattributes a deixa assim no git); a outra,
  // com fim de linha LF.
  for (const [arquivo, o] of Object.entries(LICENCAS)) {
    const origem = noCache(cache, o.origem, o.commit);
    if (o.sha256) copiarSemMudar(origem, path.join(saida, arquivo), o.sha256);
    else fs.writeFileSync(path.join(saida, arquivo), fs.readFileSync(origem, 'utf8').replaceAll('\r\n', '\n'));
  }
  fs.writeFileSync(path.join(saida, 'LEIA-ME.md'), leiaMe(tamanhos));
  console.log(`fontes em ${path.relative(process.cwd(), saida) || '.'}: ${FONTES.length} WOFF2, ${Object.keys(LICENCAS).length} licenças e o LEIA-ME.md.`);
}

// Chamada direta, também por um caminho com link simbólico (no macOS, /var é link para /private/var).
const chamadaDireta = () => { try { return fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(fileURLToPath(import.meta.url)); } catch { return false; } };
if (process.argv[1] && chamadaDireta()) await principal();
