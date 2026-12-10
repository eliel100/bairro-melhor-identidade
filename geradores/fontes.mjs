// As fontes que a identidade embute: a lista (um lugar só, lida também por ferramentas/vendorizar-fontes.mjs)
// e o dist/fontes.css com os @font-face.
//
// A dor: sem a fonte embutida, cada aplicação baixa a Open Sans de um lugar diferente (ou fica com a do sistema),
// e a monoespaçada nem existe no manual. Com os WOFF2 no dist/, a aplicação copia a pasta e usa o fontes.css.
// Os WOFF2 vêm de repositórios num commit fixado: a Open Sans do google/fonts, preparada por ferramenta de sistema
// (fontTools); a Source Code Pro, o WOFF2 publicado pela própria Adobe, copiado byte a byte. Este arquivo só descreve
// o que existe e gera o CSS, em Node.

/** Commit do github.com/google/fonts de onde vem a Open Sans (o main de 27/11/2026). */
export const COMMIT_DAS_FONTES = '5026800714d07231937d92eb4cceabf06e05d74e';

/**
 * A Source Code Pro: o repositório da Adobe e o commit fixado do ramo release (o de 27/11/2026), de onde vêm o WOFF2
 * e a licença, sem conversão nossa (decisão 26).
 */
export const ADOBE = { repositorio: 'adobe-fonts/source-code-pro', ramo: 'release', commit: '803b7e23ec97ae58b6232ea76519a76d428ba268' };

/**
 * A faixa "latin" do Google Fonts: o ASCII, o Latin-1 (com as letras acentuadas do português) e a pontuação comum.
 * Vale para o subconjunto da Open Sans (vendorizar-fontes.mjs) e para o unicode-range dela no CSS.
 */
export const FAIXA_LATINA = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,'
  + 'U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';

// A Open Sans vai em instâncias estáticas (o peso no eixo wght e a largura normal, wdth=100), com o subconjunto latino,
// tiradas da fonte variável do google/fonts: a OFL dela não declara nome reservado. A Source Code Pro vai inteira e
// sem conversão nossa: a OFL dela reserva o nome "Source", e só a versão original pode usá-lo (OFL-FAQ 2.2.1 e 2.6 a
// 2.8). O arquivo é o WOFF2 variável da Adobe, copiado byte a byte e conferido pelo sha256.
const openSans = peso => ({
  familia: 'Open Sans', peso, arquivo: `open-sans-${peso}.woff2`,
  repositorio: 'google/fonts', commit: COMMIT_DAS_FONTES,
  origem: 'ofl/opensans/OpenSans[wdth,wght].ttf', eixos: { wght: peso, wdth: 100 }, licenca: 'OFL-open-sans.txt',
});
/**
 * inteira: o arquivo do autor, sem instância (eixos null), sem subconjunto e sem conversão. faixa é a do eixo wght, lida
 * do fvar da fonte (o teste confere). sha256 é o do arquivo no commit fixado; blob, o id do git dele (git ls-tree).
 */
const sourceCodePro = {
  familia: 'Source Code Pro', inteira: true, faixa: [200, 900], arquivo: 'source-code-pro.woff2',
  repositorio: ADOBE.repositorio, commit: ADOBE.commit, origem: 'WOFF2/VF/SourceCodeVF-Upright.ttf.woff2',
  sha256: 'd95dc751b4d82141259f5c00c9838addaadd3b4eac30dd7db4a0da4921d77792', blob: 'fa87db30cd176c10c945754a50f9b1353eb1a122',
  eixos: null, licenca: 'OFL-source-code-pro.txt',
};

/** As fontes de dist/fontes/: texto em Open Sans, dado e código na Source Code Pro. */
export const FONTES = [openSans(400), openSans(600), openSans(700), sourceCodePro];

/**
 * A origem de cada licença. A da Open Sans vai com fim de linha LF; a da Source Code Pro, o LICENSE.md da Adobe do
 * mesmo commit, vai byte a byte (com o CRLF dela; .gitattributes a deixa como está), conferida pelo sha256.
 */
export const LICENCAS = {
  'OFL-open-sans.txt': { repositorio: 'google/fonts', commit: COMMIT_DAS_FONTES, origem: 'ofl/opensans/OFL.txt' },
  'OFL-source-code-pro.txt': {
    repositorio: ADOBE.repositorio, commit: ADOBE.commit, origem: 'LICENSE.md',
    sha256: '7c940e28a5388e9bba866cf0e408edda45fe0899ba98665b8f6ab31dc5e4b8ff',
  },
};

/** dist/fontes.css: um @font-face por fonte, com a família igual ao primeiro nome da pilha de fonte.familia.*. */
export function fontesCss(id) {
  const pilhas = { base: id.valores.primitivos.get('fonte.familia.base'), mono: id.valores.primitivos.get('fonte.familia.mono') };
  const primeiros = new Set(Object.values(pilhas).map(p => p?.[0]));
  for (const familia of new Set(FONTES.map(f => f.familia))) {
    if (!primeiros.has(familia)) {
      throw new Error(`a fonte ${familia} está em geradores/fontes.mjs, mas não é o primeiro nome de fonte.familia.base `
        + `nem de fonte.familia.mono (${pilhas.base?.[0]}, ${pilhas.mono?.[0]}). `
        + `Faça: ponha "${familia}" no começo da pilha em tokens/primitivos/tipografia.json, ou tire-a de FONTES`);
    }
  }
  // A fonte inteira declara a faixa de pesos do eixo e não tem unicode-range: ela cobre tudo o que o arquivo cobre.
  const blocos = FONTES.map(f => [
    '@font-face {',
    `  font-family: '${f.familia}';`,
    '  font-style: normal;',
    `  font-weight: ${f.inteira ? f.faixa.join(' ') : f.peso};`,
    '  font-display: swap;',
    `  src: url('./fontes/${f.arquivo}') format('woff2');`,
    ...(f.inteira ? [] : [`  unicode-range: ${FAIXA_LATINA};`]),
    '}',
  ].join('\n'));
  return `/* ${id.config.nome}: fontes embutidas (Open Sans em subconjunto latino; a monoespaçada inteira, variável).
   Gerado por geradores/fontes.mjs; não edite. Copie a pasta fontes/ junto com este arquivo: os caminhos são relativos
   a ele. As famílias entram na interface pelas variáveis --fonte-familia-base e --fonte-familia-mono do identidade.css. */

${blocos.join('\n\n')}
`;
}

/** O gerador do registro de saídas (geradores/lib/saidas.mjs, frente motor). */
export function fontes(id) {
  return { 'fontes.css': fontesCss(id) };
}
