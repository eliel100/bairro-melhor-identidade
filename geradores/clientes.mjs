// O cliente na aplicação: a cor e o logotipo de quem a aplicação atende (a Loja da Ana, de Ana Souza, por exemplo).
//
// A dor: o cliente quer a cor dele na tela, e a cor dele quase nunca tem contraste com os fundos da identidade, num
// tema ou no outro. Ajustar a olho dá um tom diferente a cada tela. Aqui a cor vira três variáveis por tema,
// derivadas por contraste e com a origem de cada uma escrita, e a derivação para e explica quando não fecha.
//
// O destaque do cliente é forma, não texto corrido: pinta o selo do cliente no cabeçalho (com o logotipo dele) e o
// indicador de item selecionado na navegação, e mais nada. Por isso o critério é o de objeto gráfico, 3:1.
//
// Contrato: clientes/<slug>/cliente.json com cinco campos, nem mais nem menos (clientes/LEIA-ME.md).
// Saída: dist/clientes/<slug>/cliente.css, cliente.json e os dois logotipos.
import fs from 'node:fs';
import path from 'node:path';
import { contraste, misturar, razaoEmTexto } from './lib/cor.mjs';
import { AVISO, dados } from './lib/gerar.mjs';

export const CAMPOS = ['slug', 'nome', 'cor', 'logotipo', 'logotipoNegativo'];
const SLUG = /^[a-z][a-z0-9-]*$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const LOGOTIPO = /^[a-z0-9-]+\.svg$/;
const BRANCO = '#ffffff';
const MINIMO_DO_DESTAQUE = 3;
const MINIMO_DO_TEXTO = 4.5;
// O fundo suave: o destaque misturado 88 % com o fundo elevado do tema (o destaque fica com 12 %).
const SUAVE = 0.88;

/** Lê e confere clientes/<slug>/cliente.json. Devolve { cliente, erros } (cliente com a cor em minúsculas). */
export function lerCliente(pasta) {
  const slugDaPasta = path.basename(pasta);
  const arquivo = path.join(pasta, 'cliente.json');
  if (!fs.existsSync(arquivo)) return { cliente: undefined, erros: [`${arquivo}: cliente.json não encontrado`] };
  let c;
  try {
    c = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  } catch (e) {
    return { cliente: undefined, erros: [`cliente.json: JSON inválido (${e.message})`] };
  }
  if (c === null || typeof c !== 'object' || Array.isArray(c)) {
    return { cliente: undefined, erros: [`cliente.json precisa ser um objeto com os campos ${CAMPOS.join(', ')} (veio ${c === null ? 'null' : Array.isArray(c) ? 'uma lista' : typeof c})`] };
  }
  const erros = [];
  for (const campo of CAMPOS) if (!Object.hasOwn(c, campo)) erros.push(`falta o campo "${campo}"`);
  for (const campo of Object.keys(c)) if (!CAMPOS.includes(campo)) erros.push(`o campo "${campo}" não faz parte do contrato (só ${CAMPOS.join(', ')})`);
  if (Object.hasOwn(c, 'slug')) {
    if (typeof c.slug !== 'string' || !SLUG.test(c.slug)) erros.push(`"slug" precisa ter só minúsculas, dígitos e hífen, começando por letra`);
    else if (c.slug !== slugDaPasta) erros.push(`"slug" (${c.slug}) precisa ser o nome da pasta (${slugDaPasta})`);
  }
  if (Object.hasOwn(c, 'nome') && (typeof c.nome !== 'string' || c.nome.trim() === '')) erros.push('"nome" precisa ser texto');
  if (Object.hasOwn(c, 'cor') && (typeof c.cor !== 'string' || !HEX.test(c.cor))) erros.push('"cor" precisa ser "#rrggbb"');
  for (const campo of ['logotipo', 'logotipoNegativo']) {
    if (!Object.hasOwn(c, campo)) continue;
    const f = c[campo];
    // O nome vira caminho em dist/ e na aplicação: só minúsculas, dígitos e hífen, sem pasta (logotipo-negativo.svg).
    if (typeof f !== 'string' || !LOGOTIPO.test(f)) { erros.push(`"${campo}" precisa ser um arquivo .svg desta pasta, com nome só de minúsculas, dígitos e hífen (logotipo.svg)`); continue; }
    const caminho = path.join(pasta, f);
    if (!fs.existsSync(caminho)) { erros.push(`"${campo}": ${f} não existe`); continue; }
    if (!/<svg\b[^>]*\bviewBox\s*=/.test(fs.readFileSync(caminho, 'utf8'))) erros.push(`"${campo}": ${f} sem viewBox (o logotipo precisa escalar)`);
  }
  if (erros.length) return { cliente: undefined, erros };
  return { cliente: { ...c, cor: c.cor.toLowerCase() }, erros: [] };
}

// Os pares de um destaque candidato num tema: [{ par, razao, minimo }].
function pares(destaque, texto, suave, t) {
  return [
    { par: 'destaque sobre fundo.base', razao: contraste(destaque, t['fundo.base']), minimo: MINIMO_DO_DESTAQUE },
    { par: 'destaque sobre fundo.elevado', razao: contraste(destaque, t['fundo.elevado']), minimo: MINIMO_DO_DESTAQUE },
    { par: 'destaque-texto sobre o destaque', razao: contraste(texto, destaque), minimo: MINIMO_DO_TEXTO },
    { par: 'texto.principal sobre o destaque-fundo-suave', razao: contraste(t['texto.principal'], suave), minimo: MINIMO_DO_TEXTO },
  ];
}

/**
 * Deriva o destaque do cliente nos dois temas. `cliente`: o objeto do cliente.json; `temas`: { claro, escuro } com os
 * semânticos resolvidos (a forma de `temas` do identidade.mjs); `primitivos`: a forma de `primitivos` do
 * identidade.mjs, de onde vem o cor.cinza.950 do texto escuro.
 *
 * Em cada tema: a cor como veio, se passa (origem "oficial"); senão, misturada com preto (claro) ou branco (escuro)
 * em passos de 1 % até passar. O texto sobre o destaque é o branco ou o cor.cinza.950, o de mais folga acima de 4,5.
 * O fundo suave é o destaque misturado 88 % com fundo.elevado, e texto.principal sobre ele precisa de 4,5. O que não
 * fecha com mistura nenhuma lança um erro com os pares e as razões. Nunca ajusta calado.
 *
 * Devolve { claro: { destaque, destaqueTexto, destaqueFundoSuave, origem }, escuro: { … } }.
 */
export function derivarCliente(cliente, temas, primitivos = {}) {
  const escuroDoTexto = primitivos['cor.cinza.950'];
  if (!escuroDoTexto) {
    throw new Error(`cliente ${cliente.slug}: falta o primitivo cor.cinza.950 na identidade; ele é o texto escuro sobre o destaque do cliente `
      + '(o outro é o branco). Acrescente cor.cinza.950 em tokens/primitivos/.');
  }
  const textos = [BRANCO, escuroDoTexto];
  const r = {};
  for (const tema of ['claro', 'escuro']) {
    const t = temas[tema];
    const com = tema === 'claro' ? 'preto' : 'branco';
    const alvo = com === 'preto' ? '#000000' : BRANCO;
    let ultimo;
    // A melhor tentativa: a que chega mais perto de fechar, pela pior razão em relação ao mínimo dela.
    let melhor;
    const folga = ps => Math.min(...ps.map(p => p.razao / p.minimo));
    for (let pct = 0; pct <= 100; pct++) {
      const destaque = pct === 0 ? cliente.cor : misturar(cliente.cor, alvo, pct / 100);
      const texto = textos.reduce((a, b) => (contraste(b, destaque) > contraste(a, destaque) ? b : a));
      const suave = misturar(destaque, t['fundo.elevado'], SUAVE);
      ultimo = pares(destaque, texto, suave, t);
      const origem = pct === 0 ? 'oficial' : `misturada ${pct} % com ${com}`;
      if (ultimo.every(p => p.razao >= p.minimo)) {
        r[tema] = { destaque, destaqueTexto: texto, destaqueFundoSuave: suave, origem };
        break;
      }
      if (!melhor || folga(ultimo) > folga(melhor.pares)) melhor = { origem, destaque, pares: ultimo };
    }
    if (!r[tema]) {
      const falhas = ps => ps.filter(p => p.razao < p.minimo).map(p => `${p.par}: ${razaoEmTexto(p.razao)} < ${p.minimo}`);
      const fm = falhas(melhor.pares);
      throw new Error(`cliente ${cliente.slug}, tema ${tema}: nenhuma mistura com ${com} fecha os pares a partir de ${cliente.cor} (com 100 %: ${falhas(ultimo).join('; ')}; `
        + `melhor tentativa: ${melhor.origem}, destaque ${melhor.destaque}; ${fm.length > 1 ? 'falham' : 'falha'} ${fm.join('; ')}). `
        + 'Troque a cor do cliente ou os fundos do tema; o destaque não é ajustado calado.');
    }
  }
  return r;
}

const linhas = v => [
  `  --cliente-destaque: ${v.destaque};`,
  `  --cliente-destaque-texto: ${v.destaqueTexto};`,
  `  --cliente-destaque-fundo-suave: ${v.destaqueFundoSuave};`,
].join('\n');

// O CSS do cliente, no mesmo esquema de tema do identidade.css: claro no :root, escuro por preferência e por data-tema.
function css(c, r) {
  const recuado = linhas(r.escuro).split('\n').map(l => '  ' + l).join('\n');
  return `/* Cliente ${c.nome} (${c.slug}): destaque derivado da cor ${c.cor}. ${AVISO} */

:root {
${linhas(r.claro)}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-tema="claro"]) {
${recuado}
  }
}

:root[data-tema="escuro"] {
${linhas(r.escuro)}
}
`;
}

/** O gerador dos clientes de clientes/: { 'clientes/<slug>/cliente.css': texto, … }. Sem cliente, nada. */
export function clientes(id, { raiz } = {}) {
  const dir = raiz ? path.join(raiz, 'clientes') : undefined;
  if (!dir || !fs.existsSync(dir)) return {};
  const d = dados(id);
  const saida = {};
  for (const slug of fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort()) {
    const pasta = path.join(dir, slug);
    const { cliente: c, erros } = lerCliente(pasta);
    if (erros.length) throw new Error(`clientes/${slug}: ${erros.join('; ')}`);
    const r = derivarCliente(c, d.temas, d.primitivos);
    const base = `clientes/${c.slug}`;
    saida[`${base}/cliente.css`] = css(c, r);
    saida[`${base}/cliente.json`] = JSON.stringify({
      aviso: AVISO, slug: c.slug, nome: c.nome, cor: c.cor, logotipo: c.logotipo, logotipoNegativo: c.logotipoNegativo, temas: r,
    }, null, 2) + '\n';
    for (const f of [c.logotipo, c.logotipoNegativo]) saida[`${base}/${f}`] = fs.readFileSync(path.join(pasta, f));
  }
  return saida;
}
