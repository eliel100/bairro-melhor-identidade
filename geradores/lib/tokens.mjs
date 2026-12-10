// Leitura dos tokens no formato do Design Tokens Community Group (DTCG 2025.10):
// achatar a árvore, validar o esquema e resolver os alias.
// Nada aqui lê disco: o carregamento fica em carregar.mjs.
import { misturar, razaoEmTexto, sugerirTom } from './cor.mjs';

export const TIPOS = ['color', 'dimension', 'duration', 'fontFamily', 'fontWeight', 'number', 'shadow'];

const NOME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALIAS = /^\{([^{}]+)\}$/;
const HEX = /^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const CHAVES_TOKEN = new Set(['$value', '$type', '$description', '$extensions', '$deprecated']);
const CHAVES_GRUPO = new Set(['$type', '$description', '$extensions']);
const PESOS = {
  thin: 100, hairline: 100, 'extra-light': 200, 'ultra-light': 200, light: 300,
  normal: 400, regular: 400, book: 400, medium: 500, 'semi-bold': 600, 'demi-bold': 600,
  bold: 700, 'extra-bold': 800, 'ultra-bold': 800, black: 900, heavy: 900,
  'extra-black': 950, 'ultra-black': 950,
};

export const ehAlias = v => typeof v === 'string' && ALIAS.test(v);
const alvoDoAlias = v => v.match(ALIAS)[1];

/** `cor.verde.500` → `--cor-verde-500` */
export const nomeCss = nome => '--' + nome.split('.').join('-');

const ehObjeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);

function dimensaoValida(v) {
  return ehObjeto(v) && typeof v.value === 'number' && Number.isFinite(v.value) && (v.unit === 'px' || v.unit === 'rem');
}

// Duração (DTCG 2025.10, §8.5): { value, unit } com unit "ms" ou "s", como a dimensão. Para transições e animações.
function duracaoValida(v) {
  return ehObjeto(v) && typeof v.value === 'number' && Number.isFinite(v.value) && v.value >= 0 && (v.unit === 'ms' || v.unit === 's');
}

function hexDeComponentes(c, alpha) {
  const p = x => Math.round(x * 255).toString(16).padStart(2, '0');
  const a = alpha === undefined || alpha === 1 ? '' : p(alpha);
  return '#' + c.map(p).join('') + a;
}

// Valida e normaliza um valor literal (ou alias) de um tipo. Devolve { valor } ou { erro }.
function normalizar(tipo, v) {
  if (ehAlias(v)) return { valor: v };
  switch (tipo) {
    case 'color': {
      if (typeof v === 'string' && HEX.test(v)) return { valor: v.toLowerCase() };
      if (ehObjeto(v) && v.colorSpace === 'srgb' && Array.isArray(v.components) && v.components.length === 3
        && v.components.every(x => typeof x === 'number' && x >= 0 && x <= 1)
        && (v.alpha === undefined || (typeof v.alpha === 'number' && v.alpha >= 0 && v.alpha <= 1))) {
        return { valor: hexDeComponentes(v.components, v.alpha) };
      }
      return { erro: `cor inválida (use "#rrggbb", "#rrggbbaa" ou { colorSpace: "srgb", components: [r, g, b] })` };
    }
    case 'dimension':
      return dimensaoValida(v) ? { valor: { value: v.value, unit: v.unit } } : { erro: 'dimensão inválida (use { "value": 16, "unit": "px" } ou "rem")' };
    case 'duration':
      return duracaoValida(v) ? { valor: { value: v.value, unit: v.unit } } : { erro: 'duração inválida (use { "value": 120, "unit": "ms" } ou "s")' };
    case 'fontFamily': {
      const ok = (typeof v === 'string' && v.trim() !== '') || (Array.isArray(v) && v.length > 0 && v.every(x => typeof x === 'string' && x.trim() !== ''));
      return ok ? { valor: v } : { erro: 'família de fonte inválida (texto ou lista de textos, da preferida para a de reserva)' };
    }
    case 'fontWeight': {
      if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 1000) return { valor: v };
      if (typeof v === 'string' && Object.hasOwn(PESOS, v)) return { valor: PESOS[v] };
      return { erro: 'peso de fonte inválido (número de 1 a 1000 ou nome como "bold")' };
    }
    case 'number':
      return typeof v === 'number' && Number.isFinite(v) ? { valor: v } : { erro: 'número inválido' };
    case 'shadow': {
      const lista = Array.isArray(v) ? v : [v];
      if (lista.length === 0) return { erro: 'sombra inválida (lista vazia)' };
      const saida = [];
      for (const s of lista) {
        if (ehAlias(s)) { saida.push(s); continue; }
        if (!ehObjeto(s)) return { erro: 'sombra inválida (objeto com color, offsetX, offsetY, blur e spread)' };
        const cor = normalizar('color', s.color);
        const dims = ['offsetX', 'offsetY', 'blur', 'spread'].map(k => [k, ehAlias(s[k]) || dimensaoValida(s[k])]);
        if (cor.erro || dims.some(([, ok]) => !ok)) return { erro: 'sombra inválida (objeto com color, offsetX, offsetY, blur e spread)' };
        const o = { color: cor.valor };
        for (const k of ['offsetX', 'offsetY', 'blur', 'spread']) o[k] = s[k];
        if (s.inset !== undefined) o.inset = Boolean(s.inset);
        saida.push(o);
      }
      return { valor: Array.isArray(v) ? saida : saida[0] };
    }
    default:
      return { erro: `$type "${tipo}" não suportado` };
  }
}

/**
 * Achata a árvore DTCG em um Map nome → { nome, tipo, valor, descricao, extensoes, origem, grupo } (grupo: o $description
 * do grupo logo acima).
 * Os erros vêm como texto "<origem>: <nome>: <problema>"; não lança.
 */
export function achatar(arvore, origem) {
  const tokens = new Map();
  const erros = [];
  const erro = (caminho, msg) => erros.push(`${origem}: ${caminho.join('.') || '(raiz)'}: ${msg}`);

  // descGrupo: o $description do grupo logo acima (a família, para um tom), que diz a origem de um tom sem descrição
  // própria. Não é herdado de mais acima: a descrição geral da paleta não diz de onde veio um tom.
  function visitar(no, caminho, tipoHerdado, descGrupo = '') {
    if (!ehObjeto(no)) { erro(caminho, 'esperado um objeto (grupo ou token)'); return; }
    if (Object.hasOwn(no, '$value')) {
      for (const k of Object.keys(no)) {
        if (!CHAVES_TOKEN.has(k)) erro(caminho, `chave "${k}" não cabe num token (só ${[...CHAVES_TOKEN].join(', ')})`);
      }
      const tipo = no.$type ?? tipoHerdado;
      if (!tipo) { erro(caminho, 'sem $type (no token ou num grupo acima)'); return; }
      if (!TIPOS.includes(tipo)) { erro(caminho, `$type "${tipo}" não suportado (use ${TIPOS.join(', ')})`); return; }
      if (no.$description !== undefined && typeof no.$description !== 'string') erro(caminho, '$description precisa ser texto');
      const r = normalizar(tipo, no.$value);
      if (r.erro) { erro(caminho, r.erro); return; }
      const nome = caminho.join('.');
      tokens.set(nome, { nome, tipo, valor: r.valor, descricao: no.$description ?? '', extensoes: ehObjeto(no.$extensions) ? no.$extensions : {}, origem, grupo: descGrupo });
      return;
    }
    if (no.$type !== undefined && !TIPOS.includes(no.$type)) { erro(caminho, `$type "${no.$type}" não suportado (use ${TIPOS.join(', ')})`); return; }
    for (const [k, filho] of Object.entries(no)) {
      if (k.startsWith('$')) {
        if (!CHAVES_GRUPO.has(k)) erro(caminho, `chave "${k}" não cabe num grupo`);
        continue;
      }
      if (!NOME.test(k)) { erro([...caminho, `"${k}"`], 'nome inválido (minúsculas, dígitos e hífen, sem acento)'); continue; }
      visitar(filho, [...caminho, k], no.$type ?? tipoHerdado, typeof no.$description === 'string' ? no.$description : '');
    }
  }

  visitar(arvore, [], undefined);
  return { tokens, erros };
}

/**
 * Resolve os alias. Devolve { valores: Map nome → valor resolvido, erros }.
 * Ciclos são relatados com a cadeia inteira, para cada token que cai neles.
 */
export function resolver(tokens) {
  const valores = new Map();
  const erros = [];
  const falhou = new Set();

  // Resolve um alias a partir do token `dono`; devolve o valor ou undefined (com erro registrado).
  function seguir(dono, alias, tipoEsperado, pilha) {
    const alvo = alvoDoAlias(alias);
    if (!tokens.has(alvo)) { erros.push(`${dono}: alias {${alvo}} não existe`); return undefined; }
    if (pilha.includes(alvo)) {
      erros.push(`${pilha[0]}: ciclo: ${[...pilha.slice(pilha.indexOf(alvo)), alvo].join(' → ')}`);
      return undefined;
    }
    const t = tokens.get(alvo);
    if (t.tipo !== tipoEsperado) { erros.push(`${dono}: alias {${alvo}} é ${t.tipo}, esperado ${tipoEsperado}`); return undefined; }
    return valorDe(alvo, pilha);
  }

  function valorDe(nome, pilha = []) {
    if (valores.has(nome)) return valores.get(nome);
    if (falhou.has(nome)) return undefined;
    const t = tokens.get(nome);
    const p = [...pilha, nome];
    let v;
    if (ehAlias(t.valor)) {
      v = seguir(nome, t.valor, t.tipo, p);
    } else if (t.tipo === 'shadow') {
      const lista = Array.isArray(t.valor) ? t.valor : [t.valor];
      const saida = [];
      for (const s of lista) {
        if (ehAlias(s)) {
          const r = seguir(nome, s, 'shadow', p);
          if (r === undefined) { saida.length = 0; v = undefined; break; }
          saida.push(...(Array.isArray(r) ? r : [r]));
          continue;
        }
        const o = { ...s };
        for (const [k, tipo] of [['color', 'color'], ['offsetX', 'dimension'], ['offsetY', 'dimension'], ['blur', 'dimension'], ['spread', 'dimension']]) {
          if (ehAlias(o[k])) o[k] = seguir(nome, o[k], tipo, p);
        }
        if (Object.values(o).some(x => x === undefined)) { saida.length = 0; break; }
        saida.push(o);
      }
      v = saida.length === 0 ? undefined : (Array.isArray(t.valor) ? saida : saida[0]);
    } else {
      v = t.valor;
    }
    // só memoriza no nível de cima, para que cada token num ciclo relate o próprio ciclo
    if (pilha.length === 0) {
      if (v === undefined) falhou.add(nome); else valores.set(nome, v);
    }
    return v;
  }

  for (const nome of tokens.keys()) valorDe(nome);
  return { valores, erros: [...new Set(erros)] };
}

// A chave do modelo em $extensions (DTCG: chave em nome de domínio invertido, do dono da extensão).
export const EXTENSAO = 'io.github.elderbernardiifsul';
const TOM = /^cor\.[a-z0-9-]+\.\d+$/;
const ALVO_DA_MISTURA = { branco: '#ffffff', preto: '#000000' };

/**
 * Confere as escalas: "tom" é todo token cor.<família>.<número>. O tom que declara a mistura
 * ($extensions."io.github.elderbernardiifsul".mistura = { base: "{cor.<família>.<âncora>}", com: "branco" | "preto",
 * proporcao }) tem de ter o hex recalculado por misturar(), e a base é um tom da mesma família que não declara
 * mistura (a âncora); o que não declara precisa de um $description, dele ou do grupo, dizendo de onde veio (a âncora
 * da família, por exemplo). Devolve a lista de falhas, vazia quando tudo bate.
 */
export function conferirEscalas(primitivos, valores) {
  const falhas = [];
  for (const t of primitivos.values()) {
    if (t.tipo !== 'color' || !TOM.test(t.nome)) continue;
    const m = t.extensoes?.[EXTENSAO]?.mistura;
    if (m === undefined) {
      if (!t.descricao && !t.grupo) falhas.push(`${t.nome}: sem mistura nem $description dizendo de onde veio`);
      continue;
    }
    const base = typeof m?.base === 'string' && ehAlias(m.base) ? m.base.slice(1, -1) : undefined;
    if (!base || !valores.has(base)) { falhas.push(`${t.nome}: a base ${m?.base} não existe`); continue; }
    // A base é a âncora: um tom da mesma família que não declara mistura (senão a escala vira cadeia de misturas).
    const familia = t.nome.replace(/\.\d+$/, '');
    if (!TOM.test(base) || base.replace(/\.\d+$/, '') !== familia) { falhas.push(`${t.nome}: a base ${m.base} precisa ser um tom da família ${familia} (${familia}.<número>)`); continue; }
    if (primitivos.get(base)?.extensoes?.[EXTENSAO]?.mistura !== undefined) { falhas.push(`${t.nome}: a base ${m.base} também declara mistura; a base é a âncora da família, sem mistura`); continue; }
    if (!Object.hasOwn(ALVO_DA_MISTURA, m.com)) { falhas.push(`${t.nome}: "com" é "branco" ou "preto", não ${JSON.stringify(m.com)}`); continue; }
    if (typeof m.proporcao !== 'number' || m.proporcao < 0 || m.proporcao > 1) { falhas.push(`${t.nome}: "proporcao" de 0 a 1, não ${JSON.stringify(m.proporcao)}`); continue; }
    const esperado = misturar(valores.get(base), ALVO_DA_MISTURA[m.com], m.proporcao);
    const encontrado = valores.get(t.nome);
    if (encontrado !== esperado) {
      falhas.push(`${t.nome}: esperado ${esperado} pela mistura, encontrado ${encontrado}. Faça: copie ${esperado} para o $value do tom; `
        + 'se ele é escolhido à mão, apague o $extensions dele e escreva no $description de onde veio');
    }
  }
  return falhas;
}

// A escala da família de um tom (cor.<família>.<número>), em ordem de número: [[nome, hex], ...].
function escalaDa(id, tom) {
  const prefixo = tom.replace(/\d+$/, '');
  return [...id.primitivos.values()]
    .filter(t => t.tipo === 'color' && t.nome.startsWith(prefixo) && /^\d+$/.test(t.nome.slice(prefixo.length)))
    .sort((a, b) => Number(a.nome.slice(prefixo.length)) - Number(b.nome.slice(prefixo.length)))
    .map(t => [t.nome, id.valores.primitivos.get(t.nome)]);
}

/**
 * Para um par de contraste que falha no `tema`: o conselho de troca, como texto para a mensagem do teste
 * ("; tente {cor.verde.700} em acao.primaria.fundo: 5.121"), ou "" se nenhum lado aponta para um tom de escala que
 * passe. Tenta trocar o fundo primeiro, depois o texto, e fica com o que pede menos passos na escala.
 */
export function sugestaoParaPar(id, tema, par) {
  const valor = nome => id.valores[tema].get(nome);
  const opcoes = [];
  for (const [lado, outro] of [['fundo', 'texto'], ['texto', 'fundo']]) {
    const t = id.temas[tema].get(par[lado]);
    if (!t || !ehAlias(t.valor)) continue;
    const tom = alvoDoAlias(t.valor);
    if (!/^cor\.[a-z0-9-]+\.\d+$/.test(tom)) continue;
    const familia = escalaDa(id, tom);
    const s = sugerirTom({ fixo: valor(par[outro]), familia, atual: tom, minimo: par.minimo });
    if (s) opcoes.push({ ...s, token: par[lado], passos: Math.abs(familia.findIndex(([n]) => n === s.nome) - familia.findIndex(([n]) => n === tom)) });
  }
  if (!opcoes.length) return '';
  const melhor = opcoes.reduce((a, b) => (b.passos < a.passos ? b : a));
  return `; tente {${melhor.nome}} em ${melhor.token}: ${razaoEmTexto(melhor.razao)}`;
}
