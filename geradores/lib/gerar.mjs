// Monta os arquivos de dist/ que vêm dos tokens (CSS, JSON, módulo e amostra), a partir da identidade carregada.
// Funções puras: recebem o resultado de carregar() e devolvem texto.
import { ehAlias, nomeCss } from './tokens.mjs';
import { emCss, AVISO } from './formato.mjs';
import { amostra } from './amostra.mjs';

export { AVISO };
// O registro de saídas mora em saidas.mjs; daqui, para quem já importava o gerarTudo deste arquivo.
export { gerarTudo, GERADORES } from './saidas.mjs';

const declaracao = (t, valorResolvido) => {
  const v = ehAlias(t.valor) ? `var(${nomeCss(t.valor.slice(1, -1))})` : emCss(t.tipo, valorResolvido);
  return `  ${nomeCss(t.nome)}: ${v};`;
};

const bloco = (tokens, valores) => [...tokens.values()].map(t => declaracao(t, valores.get(t.nome))).join('\n');

export function css(id) {
  const escuro = bloco(id.temas.escuro, id.valores.escuro);
  const recuado = escuro.split('\n').map(l => '  ' + l).join('\n');
  return `/* ${id.config.nome}: variáveis de design. ${AVISO} */

:root {
  color-scheme: light dark;
${bloco(id.primitivos, id.valores.primitivos)}

${bloco(id.temas.claro, id.valores.claro)}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-tema="claro"]) {
    color-scheme: dark;
${recuado}
  }
}

:root[data-tema="escuro"] {
  color-scheme: dark;
${escuro}
}

:root[data-tema="claro"] {
  color-scheme: light;
}
`;
}

const plano = (tokens, valores) => Object.fromEntries([...tokens.values()].map(t => [t.nome, emCss(t.tipo, valores.get(t.nome))]));

export function dados(id) {
  return {
    nome: id.config.nome,
    aviso: AVISO,
    primitivos: plano(id.primitivos, id.valores.primitivos),
    temas: { claro: plano(id.temas.claro, id.valores.claro), escuro: plano(id.temas.escuro, id.valores.escuro) },
  };
}

export function json(id) {
  return JSON.stringify(dados(id), null, 2) + '\n';
}

export function modulo(id) {
  const d = dados(id);
  return `// ${AVISO}
export const nome = ${JSON.stringify(d.nome)};
export const primitivos = ${JSON.stringify(d.primitivos, null, 2)};
export const temas = ${JSON.stringify(d.temas, null, 2)};
export default { nome, primitivos, temas };
`;
}

// Os tipos do identidade.mjs (dist/identidade.d.mts), para quem usa TypeScript: cada nome de token como união literal, para o editor completar
// e o compilador acusar um nome que não existe (ou que sumiu numa versão maior).
export function tipos(id) {
  const d = dados(id);
  // Os nomes de token só têm minúsculas, dígitos, ponto e hífen (tokens.mjs): entram entre aspas simples sem escape.
  const uniao = nomes => (nomes.length ? nomes.map(n => `\n  | '${n}'`).join('') : ' never');
  return `// ${AVISO}
export type NomePrimitivo =${uniao(Object.keys(d.primitivos))};
export type NomeSemantico =${uniao(Object.keys(d.temas.claro))};
export type Tema = 'claro' | 'escuro';
export declare const nome: string;
export declare const primitivos: Readonly<Record<NomePrimitivo, string | number>>;
export declare const temas: Readonly<Record<Tema, Readonly<Record<NomeSemantico, string>>>>;
declare const identidade: { nome: typeof nome; primitivos: typeof primitivos; temas: typeof temas };
export default identidade;
`;
}

/** O gerador dos tokens: { 'identidade.css': texto, ... }. O registro de todas as saídas fica em saidas.mjs. */
export function tokens(id) {
  return {
    'amostra.html': amostra(id, dados(id)),
    'identidade.css': css(id),
    'identidade.json': json(id),
    'identidade.mjs': modulo(id),
  };
}
