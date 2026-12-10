// Converte um valor resolvido em texto de CSS (também usado no JSON plano).

export const AVISO = 'Gerado por geradores/gerar.mjs a partir de tokens/. Não edite à mão: troque os tokens e rode npm run gerar.';

const GENERICAS = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'math', 'emoji', 'fangsong']);

const familia = nome => (GENERICAS.has(nome) || /^-?[a-zA-Z][\w-]*$/.test(nome) ? nome : `"${nome.replace(/"/g, '\\"')}"`);
const dimensao = d => `${d.value}${d.unit}`;
const umaSombra = s => `${s.inset ? 'inset ' : ''}${dimensao(s.offsetX)} ${dimensao(s.offsetY)} ${dimensao(s.blur)} ${dimensao(s.spread)} ${s.color}`;

/** Valor resolvido → texto ou número, como entra numa propriedade CSS. */
export function emCss(tipo, valor) {
  switch (tipo) {
    case 'color': return valor;
    case 'dimension':
    case 'duration': return dimensao(valor);
    case 'fontFamily': return (Array.isArray(valor) ? valor : [valor]).map(familia).join(', ');
    case 'fontWeight':
    case 'number': return valor;
    case 'shadow': return (Array.isArray(valor) ? valor : [valor]).map(umaSombra).join(', ');
    default: throw new Error(`tipo sem formato: ${tipo}`);
  }
}
