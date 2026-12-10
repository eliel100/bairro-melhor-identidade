#!/usr/bin/env node
// Rasteriza os ícones da marca: os PNG da instalação como aplicativo e o favicon.ico, a partir dos SVG de dist/marca/.
// Ferramenta de sistema, opcional: usa o primeiro rasterizador de SVG que existir na máquina (rsvg-convert,
// ImageMagick ou um navegador Chromium sem janela). O ICO é montado em Node, a partir dos PNG.
//   node ferramentas/rasterizar.mjs                 lê e escreve em dist/marca/
//   node ferramentas/rasterizar.mjs --pasta <pasta> noutra pasta
//
// A dor: PNG de ícone refeito à mão sai com o tamanho errado e fica velho quando o SVG muda. Aqui a lista de
// tamanhos é fixa, as dimensões de cada PNG são conferidas, e o dist/marca/png.json guarda o sha256 do desenho do SVG
// de origem (sem o <title>, que leva o nome): quando o desenho muda e o PNG não é refeito, o conferidor do gerador avisa.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { shaDoDesenho } from '../geradores/lib/saidas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Os PNG: o apple-touch (180) sai do maskable, porque o iOS arredonda sozinho; os demais, do ícone "any". */
export const PNGS = [
  { arquivo: 'icone-180.png', origem: 'icone-maskable.svg', lado: 180 },
  { arquivo: 'icone-192.png', origem: 'icone.svg', lado: 192 },
  { arquivo: 'icone-512.png', origem: 'icone.svg', lado: 512 },
  { arquivo: 'icone-maskable-512.png', origem: 'icone-maskable.svg', lado: 512 },
];

/** O favicon.ico, com três tamanhos dentro. */
export const ICO = { arquivo: 'favicon.ico', origem: 'favicon.svg', lados: [16, 32, 48] };

const COMO_INSTALAR = 'instale um destes: rsvg-convert (Arch: sudo pacman -S librsvg; Debian/Ubuntu: sudo apt install librsvg2-bin; '
  + 'macOS: brew install librsvg), ImageMagick (magick) ou o Chromium; no Windows, o ImageMagick (winget install ImageMagick.ImageMagick)';

const executavel = (dirs, nome) => dirs.some(d => [nome, `${nome}.exe`].some(n => fs.existsSync(path.join(d, n))));

/**
 * O primeiro rasterizador do PATH, na ordem de preferência, com os argumentos de cada um; null se nenhum. `argv` recebe
 * o SVG, o PNG, o lado em px e a largura do viewBox do SVG: o ImageMagick desenha o SVG na densidade em que a largura
 * do viewBox dá o lado pedido (96 dpi é 1 px por unidade), para o favicon de 16 px não sair reamostrado e borrado.
 */
export function rasterizador(caminhos = process.env.PATH ?? '') {
  const dirs = caminhos.split(path.delimiter).filter(Boolean);
  const opcoes = [
    { nome: 'rsvg-convert', argv: (svg, png, lado) => ['rsvg-convert', '-w', String(lado), '-h', String(lado), svg, '-o', png] },
    { nome: 'magick', argv: (svg, png, lado, larguraDoViewBox) => ['magick', '-background', 'none', '-density', String(Math.ceil(96 * lado / larguraDoViewBox)),
      svg, '-resize', `${lado}x${lado}`, png] },
    ...['chromium', 'chromium-browser', 'google-chrome', 'chrome'].map(nome => ({
      nome,
      argv: (svg, png, lado) => [nome, '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--default-background-color=00000000',
        `--window-size=${lado},${lado}`, `--screenshot=${png}`, pathToFileURL(svg).href],
    })),
  ];
  return opcoes.find(o => executavel(dirs, o.nome)) ?? null;
}

/** A largura do viewBox de um SVG (o terceiro número). Sem viewBox, para e diz o arquivo. */
export function larguraDoViewBox(texto, arquivo = 'o SVG') {
  const m = texto.match(/<svg[^>]*\sviewBox="([^"]+)"/);
  const largura = m ? Number(m[1].trim().split(/[\s,]+/)[2]) : NaN;
  if (!(largura > 0)) throw new Error(`${arquivo}: sem viewBox com largura; os SVG da marca saem do gerador com viewBox`);
  return largura;
}

const ASSINATURA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Largura e altura do IHDR de um PNG. */
export function dimensoesDoPng(buffer) {
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(ASSINATURA) || buffer.toString('latin1', 12, 16) !== 'IHDR') {
    throw new Error('o arquivo não é um PNG (assinatura ou IHDR ausentes)');
  }
  return { largura: buffer.readUInt32BE(16), altura: buffer.readUInt32BE(20) };
}

/**
 * Um ICO com PNG dentro (aceito desde o Windows Vista e pelos navegadores): o cabeçalho de 6 bytes, uma entrada de
 * 16 bytes por imagem (lado 256 escrito como 0) e os PNG em seguida.
 */
export function montarIco(imagens) {
  const cabecalho = Buffer.alloc(6);
  cabecalho.writeUInt16LE(0, 0);
  cabecalho.writeUInt16LE(1, 2);
  cabecalho.writeUInt16LE(imagens.length, 4);
  let deslocamento = 6 + 16 * imagens.length;
  const entradas = imagens.map(({ lado, png }) => {
    const e = Buffer.alloc(16);
    e[0] = lado >= 256 ? 0 : lado;
    e[1] = lado >= 256 ? 0 : lado;
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(deslocamento, 12);
    deslocamento += png.length;
    return e;
  });
  return Buffer.concat([cabecalho, ...entradas, ...imagens.map(i => i.png)]);
}

/** O dist/marca/png.json: para cada PNG (e o ICO), o SVG de origem e o sha256 do desenho dele (shaDoDesenho), relativos a dist/. */
export function registroDosPng(svgs) {
  const registro = {};
  for (const p of [...PNGS, ICO]) registro[`marca/${p.arquivo}`] = { origem: `marca/${p.origem}`, sha256: shaDoDesenho(svgs[p.origem]) };
  return registro;
}

function parar(codigo, motivo, faca) {
  console.error(`${motivo}\nFaça: ${faca}`);
  process.exit(codigo);
}

function rasterizar(r, svg, png, lado) {
  let viewBox;
  try { viewBox = larguraDoViewBox(fs.readFileSync(svg, 'utf8'), path.basename(svg)); } catch (e) { parar(2, e.message, 'rode npm run gerar e tente de novo'); }
  const argv = r.argv(svg, png, lado, viewBox);
  const s = spawnSync(argv[0], argv.slice(1), { encoding: 'utf8' });
  if (s.status !== 0 || !fs.existsSync(png)) parar(1, `${r.nome} falhou em ${path.basename(svg)} (${lado} px): ${(s.stderr || s.error?.message || '').trim().slice(-300)}`, 'confira o rasterizador ou instale outro da lista');
  const { largura, altura } = dimensoesDoPng(fs.readFileSync(png));
  if (largura !== lado || altura !== lado) parar(1, `${path.basename(png)} saiu com ${largura} × ${altura}; o esperado é ${lado} × ${lado}`, `use outro rasterizador (${COMO_INSTALAR})`);
}

function principal() {
  let opcoes;
  try {
    opcoes = parseArgs({ options: { pasta: { type: 'string' }, help: { type: 'boolean', short: 'h' } } }).values;
  } catch (e) {
    parar(2, e.message, 'use node ferramentas/rasterizar.mjs [--pasta <pasta>]');
  }
  if (opcoes.help) {
    console.log('uso: node ferramentas/rasterizar.mjs [--pasta <pasta com os SVG da marca>]');
    return;
  }
  const r = rasterizador();
  if (!r) parar(2, 'não achei rasterizador de SVG (rsvg-convert, magick ou Chromium) no PATH', COMO_INSTALAR);
  const pasta = path.resolve(opcoes.pasta ?? path.join(RAIZ, 'dist', 'marca'));
  const svgs = {};
  for (const origem of new Set([...PNGS.map(p => p.origem), ICO.origem])) {
    const arquivo = path.join(pasta, origem);
    if (!fs.existsSync(arquivo)) parar(2, `não achei ${origem} em ${pasta}`, 'rode npm run gerar antes');
    svgs[origem] = fs.readFileSync(arquivo, 'utf8');
  }
  for (const p of PNGS) rasterizar(r, path.join(pasta, p.origem), path.join(pasta, p.arquivo), p.lado);
  const temporaria = fs.mkdtempSync(path.join(os.tmpdir(), 'favicon-'));
  try {
    const imagens = ICO.lados.map(lado => {
      const png = path.join(temporaria, `favicon-${lado}.png`);
      rasterizar(r, path.join(pasta, ICO.origem), png, lado);
      return { lado, png: fs.readFileSync(png) };
    });
    fs.writeFileSync(path.join(pasta, ICO.arquivo), montarIco(imagens));
  } finally {
    fs.rmSync(temporaria, { recursive: true, force: true });
  }
  fs.writeFileSync(path.join(pasta, 'png.json'), `${JSON.stringify(registroDosPng(svgs), null, 2)}\n`);
  console.log(`rasterizado com ${r.nome}: ${[...PNGS.map(p => p.arquivo), ICO.arquivo].join(', ')} e o png.json.`);
}

// Chamada direta, também por um caminho com link simbólico (no macOS, /var é link para /private/var).
const chamadaDireta = () => { try { return fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(fileURLToPath(import.meta.url)); } catch { return false; } };
if (process.argv[1] && chamadaDireta()) principal();
