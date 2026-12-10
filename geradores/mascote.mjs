// A mascote do exemplo, a Baia (docs/marca.md, "A mascote"): a cabeça nos três estados, em cor, negativa e mono, e a
// cena da bancada, em dist/marca/mascote-*.svg.
//
// A dor: um personagem desenhado à mão chega com o hex do tema claro escrito em cada caminho; o negativo vira outra
// cópia à mão, e a cor dele muda sem passar pelo contraste. Aqui o desenho fica em marca/fonte/mascote/, na grade 64,
// e cada cor dele é só o nome de um token: o elemento traz `data-token="mascote.pelo"` e `currentColor` no fill ou no
// stroke, e o gerador troca o currentColor pelo valor do token no tema. Um arquivo sem data-token é a versão em uma cor
// e sai como está (currentColor). Nas máscaras, white e black são valores da máscara, não cores da marca.
// Funções puras, salvo lerFontesDaMascote e o gerador mascote(), que leem marca/fonte/mascote/.
import fs from 'node:fs';
import path from 'node:path';

const CORES = ['fill', 'stroke'];
const CAMINHO_DAS_FONTES = 'marca/fonte/mascote';

/** Os SVG de marca/fonte/mascote/: { nome do arquivo sem .svg: texto }, em ordem. Sem a pasta, nenhum. */
export function lerFontesDaMascote(pasta) {
  if (!fs.existsSync(pasta)) return {};
  return Object.fromEntries(fs.readdirSync(pasta).filter(f => f.endsWith('.svg')).sort()
    .map(f => [f.slice(0, -'.svg'.length), fs.readFileSync(path.join(pasta, f), 'utf8')]));
}

const semComentarios = svg => svg.replace(/<!--[\s\S]*?-->/g, '');

/**
 * Percorre as etiquetas de abertura e troca cada uma pelo que `trocar(etiqueta, { nome, naMascara })` devolve. O
 * desenho é escrito à mão, sem `>` dentro de atributo; as etiquetas que fecham só contam a profundidade das máscaras.
 */
function cadaEtiqueta(svg, trocar) {
  let mascaras = 0;
  return svg.replace(/<(\/?)([a-zA-Z][\w:-]*)\b[^>]*>/g, (etiqueta, fecha, nome) => {
    if (fecha) { if (nome === 'mask') mascaras--; return etiqueta; }
    const nova = trocar(etiqueta, { nome, naMascara: mascaras > 0 });
    if (nome === 'mask' && !etiqueta.endsWith('/>')) mascaras++;
    return nova;
  });
}

/**
 * Pinta uma fonte com as cores de um tema (`valores`: Map nome → valor) ou, sem `valores`, só confere a fonte em uma
 * cor. Para com o arquivo, o elemento e o que fazer: hex escrito à mão, cor sem data-token, data-token sem cor e
 * token que não existe no tema.
 */
function pintar(svg, { arquivo, valores, tema }) {
  return cadaEtiqueta(semComentarios(svg), (etiqueta, { nome, naMascara }) => {
    const hex = etiqueta.match(/#[0-9a-fA-F]{3,8}\b/);
    if (hex) throw new Error(`${arquivo}: <${nome}> com ${hex[0]} escrito à mão. Faça: escreva currentColor e o nome do token em data-token`);
    const cores = CORES.filter(c => new RegExp(`\\s${c}="(?!none")[^"]*"`).test(etiqueta));
    if (naMascara) {
      for (const c of cores) {
        if (!new RegExp(`\\s${c}="(white|black)"`).test(etiqueta)) throw new Error(`${arquivo}: <${nome}> na máscara com ${c} que não é white nem black. Faça: na máscara, white mostra e black esconde`);
      }
      return etiqueta;
    }
    for (const c of cores) {
      if (!new RegExp(`\\s${c}="currentColor"`).test(etiqueta)) throw new Error(`${arquivo}: <${nome}> com ${c} que não é currentColor nem none. Faça: escreva currentColor e o nome do token em data-token`);
    }
    const token = etiqueta.match(/\sdata-token="([^"]*)"/)?.[1];
    if (!valores) return etiqueta; // a versão em uma cor fica em currentColor
    if (token === undefined) {
      if (cores.length) throw new Error(`${arquivo}: <${nome}> com cor e sem data-token. Faça: diga em data-token de que token vem a cor`);
      return etiqueta;
    }
    if (!cores.length) throw new Error(`${arquivo}: <${nome}> com data-token="${token}" sem cor para trocar. Faça: escreva fill="currentColor" ou stroke="currentColor" no elemento`);
    const valor = valores.get(token);
    if (!valor) throw new Error(`${arquivo}: o token ${token} não existe no tema ${tema}. Faça: declare-o em tokens/semanticos/${tema}.json, ou corrija o data-token`);
    return etiqueta.replace(/(\s(?:fill|stroke))="currentColor"/g, `$1="${valor}"`);
  });
}

// Uma linha só, sem comentários e sem espaço entre as etiquetas, como as outras peças de dist/marca/.
const compactar = svg => `${svg.replace(/>\s+</g, '><').replace(/\s+/g, ' ').replace(/\s+(\/?>)/g, '$1').trim()}\n`;

// O negativo leva os IDs com -negativo depois do prefixo do arquivo: as duas peças inline na mesma página não colidem.
const renomear = (svg, base, sufixo) => svg.replace(new RegExp(`(\\sid="|#)(ah-mascote-${base})(?=[-")])`, 'g'), `$1$2-${sufixo}`);

/**
 * Os arquivos da mascote em dist/marca/. Cada fonte com data-token sai em cor (tema claro) e `-negativo` (tema escuro);
 * a fonte sem data-token sai como está, em currentColor. `fontes`: { nome: texto }, de lerFontesDaMascote.
 */
export function saidasDaMascote(id, fontes) {
  const saidas = {};
  for (const [base, svg] of Object.entries(fontes)) {
    const arquivo = `${CAMINHO_DAS_FONTES}/${base}.svg`;
    if (!svg.includes('data-token=')) {
      saidas[`marca/mascote-${base}.svg`] = compactar(pintar(svg, { arquivo }));
      continue;
    }
    saidas[`marca/mascote-${base}.svg`] = compactar(pintar(svg, { arquivo, valores: id.valores.claro, tema: 'claro' }));
    saidas[`marca/mascote-${base}-negativo.svg`] = compactar(renomear(pintar(svg, { arquivo, valores: id.valores.escuro, tema: 'escuro' }), base, 'negativo'));
  }
  return saidas;
}

/** O gerador do registro de saídas (geradores/lib/saidas.mjs). Sem marca/fonte/mascote/, a identidade não tem mascote. */
export function mascote(id, { raiz }) {
  return saidasDaMascote(id, lerFontesDaMascote(path.join(raiz, ...CAMINHO_DAS_FONTES.split('/'))));
}
