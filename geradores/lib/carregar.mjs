// Lê tokens/ e identidade.config.json a partir da raiz do repositório.
import fs from 'node:fs';
import path from 'node:path';
import { achatar, resolver, nomeCss } from './tokens.mjs';

export const TEMAS = ['claro', 'escuro'];

function lerJson(raiz, rel, erros) {
  try {
    return JSON.parse(fs.readFileSync(path.join(raiz, rel), 'utf8'));
  } catch (e) {
    erros.push(e.code === 'ENOENT' ? `${rel}: arquivo não encontrado` : `${rel}: JSON inválido (${e.message})`);
    return undefined;
  }
}

const jsonsDa = (raiz, rel) => {
  const dir = path.join(raiz, rel);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => `${rel}/${f}`);
};

/**
 * Devolve { config, primitivos, temas, valores, pares, erros }.
 * primitivos e temas.<tema> são Map nome → token; valores.<tema> e valores.primitivos são Map nome → valor resolvido.
 */
export function carregar(raiz) {
  const erros = [];
  const config = lerJson(raiz, 'identidade.config.json', erros) ?? {};
  if (typeof config.nome !== 'string' || config.nome.trim() === '') erros.push('identidade.config.json: "nome" precisa ser texto');

  // Nome CSS → nome do token: `a.b-c` e `a-b.c` viram a mesma variável `--a-b-c`.
  const colide = (css, rel, nome) => {
    const css1 = nomeCss(nome);
    if (css.has(css1)) { erros.push(`${rel}: ${nome}: vira ${css1}, como ${css.get(css1)}; renomeie um dos dois`); return true; }
    css.set(css1, nome);
    return false;
  };
  const cssPrimitivos = new Map();
  const primitivos = new Map();
  for (const rel of jsonsDa(raiz, 'tokens/primitivos')) {
    const arvore = lerJson(raiz, rel, erros);
    if (arvore === undefined) continue;
    const r = achatar(arvore, rel);
    erros.push(...r.erros);
    for (const [nome, t] of r.tokens) {
      if (primitivos.has(nome)) erros.push(`${rel}: ${nome}: já definido em ${primitivos.get(nome).origem}`);
      else if (!colide(cssPrimitivos, rel, nome)) primitivos.set(nome, t);
    }
  }
  const rp = resolver(primitivos);
  erros.push(...rp.erros.map(e => `primitivos: ${e}`));

  const temas = {};
  const valores = { primitivos: rp.valores };
  for (const tema of TEMAS) {
    const rel = `tokens/semanticos/${tema}.json`;
    temas[tema] = new Map();
    valores[tema] = new Map();
    if (!fs.existsSync(path.join(raiz, rel))) { erros.push(`${rel}: tema obrigatório não encontrado`); continue; }
    const arvore = lerJson(raiz, rel, erros);
    if (arvore === undefined) continue;
    const r = achatar(arvore, rel);
    erros.push(...r.erros);
    const css = new Map(cssPrimitivos);
    for (const [nome, t] of r.tokens) {
      if (primitivos.has(nome)) erros.push(`${rel}: ${nome}: já existe nos primitivos`);
      else if (!colide(css, rel, nome)) temas[tema].set(nome, t);
    }
    const juntos = new Map([...primitivos, ...temas[tema]]);
    const rs = resolver(juntos);
    erros.push(...rs.erros.filter(e => !rp.erros.includes(e)).map(e => `${tema}: ${e}`));
    for (const nome of temas[tema].keys()) if (rs.valores.has(nome)) valores[tema].set(nome, rs.valores.get(nome));
  }
  for (const rel of jsonsDa(raiz, 'tokens/semanticos')) {
    if (!TEMAS.some(t => rel.endsWith(`/${t}.json`))) erros.push(`${rel}: só existem os temas ${TEMAS.join(' e ')}`);
  }

  const pares = [];
  const arq = lerJson(raiz, 'tokens/pares-de-contraste.json', erros);
  if (arq !== undefined) {
    if (!Array.isArray(arq.pares)) erros.push('tokens/pares-de-contraste.json: falta a lista "pares"');
    for (const p of arq.pares ?? []) {
      const par = { texto: p.texto, fundo: p.fundo, minimo: p.minimo ?? 4.5 };
      let ok = typeof par.minimo === 'number';
      if (!ok) erros.push(`par de contraste: ${par.texto} sobre ${par.fundo}: "minimo" precisa ser número`);
      for (const tema of TEMAS) {
        for (const lado of ['texto', 'fundo']) {
          const nome = par[lado];
          const t = temas[tema].get(nome);
          const v = valores[tema].get(nome);
          if (!t) { erros.push(`par de contraste: ${nome} não existe no tema ${tema}`); ok = false; }
          else if (t.tipo !== 'color') { erros.push(`par de contraste: ${nome} não é cor`); ok = false; }
          else if (typeof v === 'string' && v.length !== 7) { erros.push(`par de contraste: ${nome} tem transparência no tema ${tema}`); ok = false; }
        }
      }
      if (ok) pares.push(par);
    }
  }

  return { config, primitivos, temas, valores, pares, erros: [...new Set(erros)] };
}
