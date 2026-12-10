// Contraste pela fórmula da WCAG 2.x (luminância relativa no sRGB).
// https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio

const canal = c => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export function rgb(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}

export function luminancia(hex) {
  const [r, g, b] = rgb(hex).map(canal);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste entre duas cores opacas "#rrggbb", de 1 a 21. */
export function contraste(a, b) {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

/**
 * A razão de contraste para uma mensagem: três casas, arredondando para baixo. Arredondar para o mais próximo faria
 * um 4,4996 que falha aparecer como "4.50 < 4.5"; para baixo, a razão escrita nunca passa do mínimo sem passar de fato.
 */
export const razaoEmTexto = r => (Math.floor(r * 1000) / 1000).toFixed(3);

const hex2 = n => n.toString(16).padStart(2, '0');

/**
 * Mistura `base` com `alvo` na proporção `p` (0 a 1), por canal no sRGB: c + (alvo − c) · p, arredondado. É assim
 * que as escalas da identidade são feitas (um tom = a âncora da família misturada com branco ou preto). A ordem da
 * conta importa: c·(1 − p) + alvo·p dá o mesmo na matemática, mas erra um tom do exemplo por ponto flutuante.
 */
export function misturar(base, alvo, p) {
  const a = rgb(alvo);
  return '#' + rgb(base).map((c, i) => hex2(Math.round(c + (a[i] - c) * p))).join('');
}

/**
 * O tom mais próximo de `atual` na escala da família (`familia`: [[nome, hex], ...] em ordem) que dá pelo menos
 * `minimo` de contraste contra `fixo`. Procura um passo para cada lado, depois dois, e assim por diante; no empate,
 * o de número menor. Devolve { nome, razao } ou undefined. Só conselho: quem troca o alias é a pessoa.
 */
export function sugerirTom({ fixo, familia, atual, minimo }) {
  const i = familia.findIndex(([nome]) => nome === atual);
  if (i < 0) return undefined;
  for (let passo = 1; passo < familia.length; passo++) {
    for (const j of [i - passo, i + passo]) {
      if (j < 0 || j >= familia.length) continue;
      const razao = contraste(fixo, familia[j][1]);
      if (razao >= minimo) return { nome: familia[j][0], razao };
    }
  }
  return undefined;
}
