#!/usr/bin/env node
// Gera dist/ a partir de tokens/ (e das outras peças registradas em geradores/lib/saidas.mjs).
//   node geradores/gerar.mjs                 escreve em dist/ (cria as subpastas; nunca apaga)
//   node geradores/gerar.mjs --saida <pasta> escreve noutra pasta
//   node geradores/gerar.mjs --conferir      não escreve; sai com 1 se a pasta não corresponde aos tokens
//   node geradores/gerar.mjs --conferir --estrito
//                                            como --conferir, e PNG ou ICO desatualizado também sai com 1 (a release usa)
//   --binarios <arquivo>                     outra lista de binários (só para teste; o padrão é geradores/binarios.json)
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { carregar } from './lib/carregar.mjs';
import { conferirDist, conflitosComBinarios, gerarTudo, lerBinarios, lerDist } from './lib/saidas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let opcoes;
try {
  opcoes = parseArgs({ options: {
    saida: { type: 'string' }, conferir: { type: 'boolean' }, estrito: { type: 'boolean' }, binarios: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
  } }).values;
} catch (e) {
  console.error(e.message);
  process.exit(2);
}
for (const opcao of ['estrito', 'binarios']) {
  if (opcoes[opcao] !== undefined && !opcoes.conferir) {
    console.error(`--${opcao} só vale com --conferir\nuso: node geradores/gerar.mjs [--saida <pasta>] [--conferir [--estrito]]`);
    process.exit(2);
  }
}
if (opcoes.help) {
  console.log('uso: node geradores/gerar.mjs [--saida <pasta>] [--conferir [--estrito]] [--binarios <arquivo>, só para teste]');
  process.exit(0);
}

const id = carregar(RAIZ);
if (id.erros.length > 0) {
  console.error('tokens com erro:\n  ' + id.erros.join('\n  '));
  process.exit(2);
}
let arquivos;
let binarios;
try {
  arquivos = gerarTudo(id, { raiz: RAIZ });
  binarios = lerBinarios(path.resolve(opcoes.binarios ?? path.join(RAIZ, 'geradores', 'binarios.json')));
  const conflitos = conflitosComBinarios(arquivos, binarios);
  if (conflitos.length) throw new Error(conflitos.join('\n'));
} catch (e) {
  console.error(e.message);
  process.exit(2);
}
const saida = path.resolve(opcoes.saida ?? path.join(RAIZ, 'dist'));
const rotulo = path.relative(process.cwd(), saida) || '.';

if (opcoes.conferir) {
  const { noDisco, especiais } = lerDist(saida);
  const { problemas, desatualizados } = conferirDist({ noDisco, especiais, esperados: arquivos, binarios });
  if (problemas.length > 0) {
    console.error(`${rotulo} fora de dia com tokens/ (rode npm run gerar):\n  ${problemas.join('\n  ')}`);
    if (desatualizados.length > 0) console.error(`aviso: ${desatualizados.length} PNG desatualizado(s):\n  ${desatualizados.join('\n  ')}`);
    process.exit(1);
  }
  if (desatualizados.length > 0) {
    console.error(`aviso: ${desatualizados.length} PNG ou ICO desatualizado(s)${opcoes.estrito ? ' (a release não sai assim)' : ''}:\n  ${desatualizados.join('\n  ')}`);
    if (opcoes.estrito) process.exit(1);
  }
  console.log(`${rotulo} em dia com tokens/ (${Object.keys(arquivos).length} gerados, ${Object.keys(binarios.arquivos).length} binários).`);
  process.exit(0);
}

for (const [nome, conteudo] of Object.entries(arquivos)) {
  const alvo = path.join(saida, ...nome.split('/'));
  fs.mkdirSync(path.dirname(alvo), { recursive: true });
  fs.writeFileSync(alvo, conteudo);
}
console.log(`gerados em ${rotulo}: ${Object.keys(arquivos).join(', ')}`);
