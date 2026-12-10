// O registro de saídas: a única lista do que vai para dist/.
//
// A dor: com um gerador só, dist/ tinha quatro arquivos no primeiro nível, e o teste e o --conferir sabiam esses nomes
// de cor. Com marca, fontes e clientes, dist/ ganha subpastas e arquivos feitos por ferramenta de sistema (PNG,
// WOFF2). Aqui, cada gerador é uma linha de GERADORES que devolve { caminho relativo a dist/: conteúdo }; o teste
// "em dia", o --conferir e o instalador passam a ver a peça nova sem mudar.
//
// Os arquivos de dist/ feitos por ferramenta de sistema ficam listados em geradores/binarios.json (fora de dist/, para
// não irem à aplicação): eles não são gerados aqui, e a conferência só confere que existem e, para os PNG e o ICO, o
// tamanho (ou as camadas) e se foram refeitos depois da última mudança do SVG de origem.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tipos, tokens } from './gerar.mjs';
import { clientes } from '../clientes.mjs';
import { marca } from '../marca.mjs';
import { mascote } from '../mascote.mjs';
import { fontes } from '../fontes.mjs';

/** Os geradores, em ordem. Peça nova: uma linha aqui, com uma função (id, { raiz }) → { caminho: conteúdo }. */
export const GERADORES = [
  { nome: 'tokens', gerar: id => tokens(id) },
  // .d.mts: o TypeScript lê os tipos de um .mjs só num .d.mts com o mesmo nome.
  { nome: 'tipos', gerar: id => ({ 'identidade.d.mts': tipos(id) }) },
  { nome: 'marca', gerar: marca },
  { nome: 'mascote', gerar: mascote },
  { nome: 'fontes', gerar: fontes },
  { nome: 'clientes', gerar: (id, contexto) => clientes(id, contexto) },
];

// Caminho de saída: relativo a dist/, com /, sem `.` nem `..` nem segmento vazio. Um gerador com erro não escreve fora.
export const caminhoValido = c => typeof c === 'string' && c !== '' && !c.startsWith('/') && !c.includes('\\')
  && !/^[a-zA-Z]:/.test(c) && c.split('/').every(s => s !== '' && s !== '.' && s !== '..');

// A raiz do repositório de identidade onde este arquivo está: o padrão de `contexto.raiz`, para quem chama
// gerarTudo(id) sem contexto não deixar sem pasta os geradores que leem arquivos (marca, clientes).
const RAIZ_DO_MODELO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** { caminho: texto | Buffer }, em ordem de caminho: tudo o que os geradores mandam para dist/. */
export function gerarTudo(id, contextoDado = {}, geradores = GERADORES) {
  if (id.erros.length > 0) throw new Error('tokens com erro:\n' + id.erros.join('\n'));
  const contexto = { raiz: RAIZ_DO_MODELO, ...contextoDado };
  const saida = {};
  // A dona de cada caminho, pela grafia em minúsculas: no Windows e no macOS, `Logo.svg` e `logo.svg` são o mesmo arquivo.
  const dono = new Map();
  for (const g of geradores) {
    for (const [caminho, conteudo] of Object.entries(g.gerar(id, contexto))) {
      if (!caminhoValido(caminho)) throw new Error(`${g.nome}: caminho de saída inválido: ${JSON.stringify(caminho)} (relativo a dist/, com /, sem ..)`);
      const chave = caminho.toLowerCase();
      if (dono.has(chave)) throw new Error(`${caminho}: gerado por ${dono.get(chave)} e por ${g.nome}; cada arquivo de dist/ tem um gerador só`);
      dono.set(chave, g.nome);
      saida[caminho] = conteudo;
    }
  }
  return Object.fromEntries(Object.keys(saida).sort().map(c => [c, saida[c]]));
}

/**
 * geradores/binarios.json: { arquivos: { caminho: { ferramenta, png?: { origem, largura, altura }, origem? } } }. O
 * `origem` de primeiro nível é o SVG de que sai um binário que não é PNG (o favicon.ico). Sem o arquivo, nenhum.
 */
export function lerBinarios(arquivo) {
  if (!fs.existsSync(arquivo)) return { arquivos: {} };
  const rel = path.basename(arquivo);
  let dados;
  try {
    dados = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  } catch (e) {
    throw new Error(`${rel}: JSON inválido (${e.message})`);
  }
  const arquivos = dados?.arquivos ?? {};
  for (const [caminho, b] of Object.entries(arquivos)) {
    if (!caminhoValido(caminho)) throw new Error(`${rel}: ${caminho}: caminho inválido (relativo a dist/, com /, sem ..)`);
    if (typeof b?.ferramenta !== 'string' || b.ferramenta === '') throw new Error(`${rel}: ${caminho}: falta "ferramenta" (o comando que refaz o arquivo)`);
    const dimensao = n => Number.isInteger(n) && n > 0;
    if (b.png !== undefined && !(caminhoValido(b.png?.origem) && dimensao(b.png.largura) && dimensao(b.png.altura))) {
      throw new Error(`${rel}: ${caminho}: "png" precisa de origem (o SVG em dist/), largura e altura (inteiros maiores que zero)`);
    }
    if (b.origem !== undefined && !caminhoValido(b.origem)) {
      throw new Error(`${rel}: ${caminho}: "origem" precisa ser um caminho em dist/ (o SVG de que o binário sai), relativo, com /, sem ..`);
    }
  }
  return { arquivos };
}

const ASSINATURA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Largura e altura do cabeçalho IHDR de um PNG, ou null se o buffer não é um PNG (assinatura, IHDR de 13 bytes, > 0). */
export function dimensoesPng(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 24 || !buf.subarray(0, 8).equals(ASSINATURA_PNG)) return null;
  if (buf.readUInt32BE(8) !== 13 || buf.toString('latin1', 12, 16) !== 'IHDR') return null;
  const largura = buf.readUInt32BE(16);
  const altura = buf.readUInt32BE(20);
  return largura > 0 && altura > 0 ? { largura, altura } : null;
}

// As camadas do favicon.ico, as mesmas de ICO.lados em ferramentas/rasterizar.mjs (o teste confere).
export const LADOS_DO_ICO = [16, 32, 48];

/** Os lados das imagens do diretório de um ICO (lado 0 é 256), ou null se o buffer não é um ICO. */
export function ladosDoIco(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 6 || buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) return null;
  const quantas = buf.readUInt16LE(4);
  if (quantas === 0 || buf.length < 6 + 16 * quantas) return null;
  return Array.from({ length: quantas }, (_, i) => buf[6 + 16 * i] || 256);
}

// Arquivos que o sistema do aluno cria sozinho numa pasta aberta no gerenciador de arquivos: não são sobra de ninguém.
const DO_SISTEMA = new Set(['.DS_Store', 'Thumbs.db']);

/**
 * O que há numa pasta, recursivamente, relativo a ela, com /, em ordem: arquivos e também links simbólicos e arquivos
 * especiais (que lerDist separa). Só pastas de verdade são percorridas; link para pasta não é seguido. Pasta que não
 * existe: nada.
 */
export function listarArquivos(pasta) {
  if (!fs.existsSync(pasta)) return [];
  const visitar = rel => fs.readdirSync(path.join(pasta, rel), { withFileTypes: true }).flatMap(e => {
    if (DO_SISTEMA.has(e.name)) return [];
    const filho = rel ? `${rel}/${e.name}` : e.name;
    return e.isDirectory() ? visitar(filho) : [filho];
  });
  return visitar('').sort();
}

/** Lê dist/ para a conferência: { noDisco: Map caminho → Buffer dos arquivos comuns, especiais: [links e especiais] }. */
export function lerDist(pasta) {
  const noDisco = new Map();
  const especiais = [];
  for (const rel of listarArquivos(pasta)) {
    const abs = path.join(pasta, ...rel.split('/'));
    if (fs.lstatSync(abs).isFile()) noDisco.set(rel, fs.readFileSync(abs));
    else especiais.push(rel);
  }
  return { noDisco, especiais };
}

/** Caminhos que um gerador escreve e que também estão em binarios.json (sem distinguir maiúsculas): conflito. */
export function conflitosComBinarios(esperados, binarios) {
  const doRegistro = new Set(Object.keys(binarios.arquivos).map(c => c.toLowerCase()));
  return Object.keys(esperados).filter(c => doRegistro.has(c.toLowerCase()))
    .map(c => `${c}: é gerado e também está em geradores/binarios.json (tire de um dos dois)`);
}

// O registro dos PNG e do ICO, escrito pela ferramenta de rasterizar: { caminho: { origem, shaDoDesenho do SVG de origem } }.
export const REGISTRO_DOS_PNG = 'marca/png.json';

/**
 * O sha256 que liga um PNG ou o ICO ao SVG de origem: o do SVG sem o `<title>…</title>`. O título leva o nome da
 * marca e não aparece na imagem; trocar só o nome não deixa o PNG velho. Esta é a função dos dois lados: o conferidor
 * e ferramentas/rasterizar.mjs, que grava o png.json.
 */
export const shaDoDesenho = svg => crypto.createHash('sha256')
  .update(String(Buffer.isBuffer(svg) ? svg.toString('utf8') : svg).replace(/<title>[\s\S]*?<\/title>/g, '')).digest('hex');
const igual = (buf, conteudo) => buf.equals(Buffer.isBuffer(conteudo) ? conteudo : Buffer.from(conteudo));

/**
 * Compara o que está em dist/ (`noDisco`: Map caminho → Buffer) com o que os geradores fazem (`esperados`) e com os
 * binários registrados. Devolve { problemas, desatualizados }: problema é erro (falta, diferente, sobra, binário
 * faltando, com outro tamanho ou sem as camadas do ICO); desatualizado é o PNG ou o ICO cujo SVG de origem mudou depois
 * de ele ser feito, que só a release recusa (refazê-lo pede ferramenta de sistema).
 */
export function conferirDist({ noDisco, esperados, binarios, especiais = [] }) {
  const problemas = especiais.map(c => `${c}: não é arquivo comum (link simbólico ou arquivo especial): apague`);
  const desatualizados = [];
  for (const [caminho, conteudo] of Object.entries(esperados)) {
    if (!noDisco.has(caminho)) problemas.push(`${caminho}: falta`);
    else if (!igual(noDisco.get(caminho), conteudo)) problemas.push(`${caminho}: diferente do que os tokens geram`);
  }
  let registro = {};
  try { registro = JSON.parse(noDisco.get(REGISTRO_DOS_PNG)?.toString('utf8') ?? '{}'); } catch { registro = {}; }
  for (const [caminho, b] of Object.entries(binarios.arquivos)) {
    const refazer = `rode node ${b.ferramenta}`;
    if (!noDisco.has(caminho)) { problemas.push(`${caminho}: falta (binário feito por ferramenta: ${refazer})`); continue; }
    const deOnde = b.png?.origem ?? b.origem;
    if (deOnde === undefined) continue;
    const tipo = b.png ? 'PNG' : path.extname(caminho).slice(1).toUpperCase();
    if (b.png) {
      const d = dimensoesPng(noDisco.get(caminho));
      if (!d) { problemas.push(`${caminho}: não é um PNG legível (${refazer})`); continue; }
      if (d.largura !== b.png.largura || d.altura !== b.png.altura) {
        problemas.push(`${caminho}: tem ${d.largura} × ${d.altura}, esperado ${b.png.largura} × ${b.png.altura} (${refazer})`);
        continue;
      }
    } else if (tipo === 'ICO') {
      const lados = ladosDoIco(noDisco.get(caminho));
      if (!lados) { problemas.push(`${caminho}: não é um ICO legível (${refazer})`); continue; }
      if (lados.join() !== LADOS_DO_ICO.join()) {
        problemas.push(`${caminho}: tem as camadas ${lados.join(', ')}, esperado ${LADOS_DO_ICO.join(', ')} (${refazer})`);
        continue;
      }
    }
    const origem = esperados[deOnde];
    if (origem === undefined) { problemas.push(`${caminho}: a origem ${deOnde} não é gerada`); continue; }
    if (registro?.[caminho]?.sha256 !== shaDoDesenho(origem)) desatualizados.push(`${caminho}: ${tipo} desatualizado (${deOnde} mudou): ${refazer}`);
  }
  for (const caminho of noDisco.keys()) {
    if (!Object.hasOwn(esperados, caminho) && !Object.hasOwn(binarios.arquivos, caminho)) problemas.push(`${caminho}: não é gerado nem binário registrado (apague)`);
  }
  problemas.push(...conflitosComBinarios(esperados, binarios));
  return { problemas: problemas.sort(), desatualizados: desatualizados.sort() };
}
