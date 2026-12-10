// A marca Baia Harness (direção Gabarito), composta em Node: símbolo nos quatro estados, sigla, logotipo e ícones.
//
// A dor: ícone de app, favicon e logotipo refeitos à mão em cada projeto, com tamanho e zona segura errados, e a
// palavra do logotipo presa a uma ferramenta de fonte. Aqui tudo sai de três fontes, em texto puro:
//   - marca/fonte/*.svg, as partes do símbolo, escritas à mão na grade 16 × 16 com coordenadas inteiras;
//   - marca/fonte/glifos.json, o atlas de glifos (ferramentas/extrair-glifos.py), para compor qualquer nome;
//   - os tokens: nenhuma cor é escrita aqui; cada uma vem de id.valores.
// Funções puras (texto de SVG e aritmética de viewBox), salvo lerPartes e o gerador marca(), que leem marca/.
import fs from 'node:fs';
import path from 'node:path';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';
const ESTADOS = { livre: 'livre', pessoa: 'pessoa', agente: 'agente', trava: 'trava recusou' };
// Tamanho da palavra no viewBox do logotipo. Só a escala do desenho: o SVG se ajusta ao tamanho em que é usado.
const TAMANHO_DO_LOGOTIPO = 40;
// Sigla: as letras a 11 unidades na altura 16 dos colchetes, centradas; 7 de cada lado é o colchete com o respiro.
const TAMANHO_DA_SIGLA = 11;
const LADOS_DA_SIGLA = 14;
// A tinta do símbolo: de 1 a 15 na grade 16 (14 unidades); a margem de 1 em volta é vazia.
const TINTA_NA_GRADE = 14;

/** Duas casas, sem zeros à direita e sem "-0". */
const n = v => {
  const r = Math.round(v * 100) / 100;
  return String(Object.is(r, -0) ? 0 : r);
};
const escapar = t => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const abrir = (viewBox, titulo) => `<svg ${SVG} viewBox="${viewBox}" role="img"><title>${escapar(titulo)}</title>`;

/** Lê o `d` de cada parte do símbolo em marca/fonte/ (um <path> por arquivo). */
export function lerPartes(pasta) {
  const ler = nome => {
    const texto = fs.readFileSync(path.join(pasta, `${nome}.svg`), 'utf8');
    const caminhos = [...texto.matchAll(/<path d="([^"]+)"/g)];
    if (caminhos.length !== 1) throw new Error(`marca/fonte/${nome}.svg precisa de exatamente um <path d>; tem ${caminhos.length}. Faça: deixe um só caminho no arquivo`);
    return caminhos[0][1];
  };
  return Object.fromEntries(['cantos', 'pessoa', 'agente', 'moldura', 'colchetes'].map(p => [p, ler(p)]));
}

// Quantos números cada comando consome; números a mais repetem o comando (o SVGPathPen escreve "M x y x y" como
// M seguido de L implícito).
const ARIDADE = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, Z: 0 };

/**
 * Leva um caminho do atlas (unidades da fonte, eixo y para cima, só comandos absolutos M L H V Q C Z) para a tela:
 * x' = x + (px + dx)·escala e y' = y − py·escala. `dx` desloca o glifo na linha, em unidades da fonte.
 */
export function transformarCaminho(d, { dx = 0, escala, x = 0, y = 0 }) {
  const fx = px => n(x + (px + dx) * escala);
  const fy = py => n(y - py * escala);
  const saida = [];
  for (const [, comando, numeros] of d.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    const valores = numeros.trim() ? numeros.trim().split(/[\s,]+/).map(Number) : [];
    const aridade = ARIDADE[comando];
    const mapeados = valores.map((v, i) => {
      if (comando === 'H') return fx(v);
      if (comando === 'V') return fy(v);
      return (i % aridade) % 2 === 0 ? fx(v) : fy(v);
    });
    saida.push(comando + mapeados.join(' '));
  }
  return saida.join('');
}

/**
 * Compõe um texto com o atlas de uma fonte: avanço de cada glifo, mais o kerning do par, mais o espacamento (em em)
 * entre letras. A linha de base fica em y; o texto começa em x. Devolve o caminho, a largura (até o avanço da última
 * letra) e a caixa [x0, y0, x1, y1] em coordenadas de tela (y para baixo).
 */
export function palavra(texto, fonte, { tamanho, espacamento = 0, x = 0, y = 0 }) {
  const escala = tamanho / fonte.unidades;
  const letras = [...texto];
  const caminhos = [];
  let cursor = 0;
  let caixa = null;
  letras.forEach((c, i) => {
    const g = fonte.glifos[c];
    if (!g) {
      throw new Error(`o caractere "${c}" (posição ${i + 1} de "${texto}") não está no atlas de glifos (marca/fonte/glifos.json). `
        + 'Faça: troque o caractere, ou acrescente-o em CARACTERES de ferramentas/extrair-glifos.py e rode o extrator');
    }
    if (g.d) caminhos.push(transformarCaminho(g.d, { dx: cursor, escala, x, y }));
    if (g.caixa) {
      const [a, b, c2, d] = g.caixa;
      const tela = [x + (cursor + a) * escala, y - d * escala, x + (cursor + c2) * escala, y - b * escala];
      caixa = caixa ? [Math.min(caixa[0], tela[0]), Math.min(caixa[1], tela[1]), Math.max(caixa[2], tela[2]), Math.max(caixa[3], tela[3])] : tela;
    }
    cursor += g.avanco;
    if (i < letras.length - 1) cursor += (fonte.kerning[c + letras[i + 1]] ?? 0) + espacamento * fonte.unidades;
  });
  return { d: caminhos.join(' '), largura: Number(n(cursor * escala)), caixa: caixa ? caixa.map(v => Number(n(v))) : [x, y, x, y] };
}

// Os caminhos de cada estado: [parte, papel da cor, evenodd?, classe]. A diferença entre os estados é de forma; a cor
// só reforça (azul e vermelho contra o verde dão 1,29:1 e 1,22:1). A classe é o contrato com o livro: a peça central
// (quadrado ou losango) leva ah-peca, e os cantos ou a moldura da trava, ah-moldura; o CSS de quem usa o SVG inline
// anima ou destaca a parte pelo nome dela, sem depender da ordem dos caminhos.
const PECA = 'ah-peca';
const MOLDURA = 'ah-moldura';
const PARTES_DO_ESTADO = {
  livre: [['cantos', 'cor', true, MOLDURA]],
  pessoa: [['cantos', 'cor', true, MOLDURA], ['pessoa', 'cor', false, PECA]],
  agente: [['cantos', 'cor', true, MOLDURA], ['agente', 'agente', false, PECA]],
  trava: [['moldura', 'trava', true, MOLDURA], ['pessoa', 'cor', false, PECA]],
};

function caminhosDoEstado(estado, cores, partes) {
  const lista = PARTES_DO_ESTADO[estado];
  if (!lista) throw new Error(`estado desconhecido do símbolo: ${estado}. Faça: use ${Object.keys(ESTADOS).join(', ')}`);
  const corDe = papel => (cores === 'currentColor' ? 'currentColor' : cores[papel]);
  return lista.map(([parte, papel, par, classe]) => `<path class="${classe}" fill="${corDe(papel)}"${par ? ' fill-rule="evenodd"' : ''} d="${partes[parte]}"/>`).join('');
}

/** O símbolo num estado, na grade 16, sem fundo (o fundo é de quem o usa). `cores`: {cor, agente, trava} ou 'currentColor'. */
export function simbolo({ estado, cores, partes, nome }) {
  const corpo = caminhosDoEstado(estado, cores, partes);
  return `${abrir('0 0 16 16', `${nome}: símbolo (${ESTADOS[estado]})`)}${corpo}</svg>\n`;
}

/**
 * A sigla [ah]: os colchetes da moldura alongada, as letras na Source Code Pro, centradas. A linha de base é fixa: a
 * altura das maiúsculas fica centrada em 8, o meio dos colchetes. Centrar a caixa da tinta faria uma sigla com
 * descendente ("ag") subir e uma sem ele ("ah") descer.
 */
export function sigla({ texto, fonte, cores, partes, nome }) {
  const cor = cores === 'currentColor' ? 'currentColor' : cores.cor;
  const corTexto = cores === 'currentColor' ? 'currentColor' : cores.texto;
  const medida = palavra(texto, fonte, { tamanho: TAMANHO_DA_SIGLA });
  const largura = LADOS_DA_SIGLA + Math.ceil(medida.largura);
  const x = (largura - medida.largura) / 2;
  const y = 8 + (fonte.maiuscula * TAMANHO_DA_SIGLA / fonte.unidades) / 2;
  const letras = palavra(texto, fonte, { tamanho: TAMANHO_DA_SIGLA, x, y });
  return `${abrir(`0 0 ${largura} 16`, `${nome}: sigla`)}`
    + `<path fill="${cor}" d="${partes.colchetes}"/>`
    + `<path fill="${cor}" transform="matrix(-1 0 0 1 ${largura} 0)" d="${partes.colchetes}"/>`
    + `<path fill="${corTexto}" d="${letras.d}"/></svg>\n`;
}

// A tinta mais alta e a mais baixa entre todos os glifos do atlas, em unidades da fonte (y para cima).
function extremosDoAtlas(fonte) {
  const caixas = Object.values(fonte.glifos).map(g => g.caixa).filter(Boolean);
  return { alto: Math.max(...caixas.map(c => c[3])), baixo: Math.min(0, ...caixas.map(c => c[1])) };
}

/**
 * O logotipo: o símbolo (estado pessoa) à esquerda e o nome em uma linha, com o `espacamento` em em. Tudo é medido na
 * tinta do símbolo (de 1 a 15 na grade 16), não na caixa de 16: a tinta mede `alturaDoSimbolo` vezes a altura das
 * maiúsculas e fica centrada nelas; o espaço entre a tinta do símbolo e a da palavra é `espaco` vezes a largura da
 * tinta; a margem do viewBox é a mesma nos quatro lados, uma unidade da grade do símbolo (1/14 da tinta).
 */
export function logotipo({ nome, fonte, cores, partes, proporcoes }) {
  const escala = TAMANHO_DO_LOGOTIPO / fonte.unidades;
  const maiuscula = fonte.maiuscula * escala;
  // A escala do símbolo vai arredondada para o SVG; as medidas saem dela, para o desenho bater com a conta.
  const passo = Math.round(proporcoes.alturaDoSimbolo * maiuscula / TINTA_NA_GRADE * 10000) / 10000;
  const tinta = TINTA_NA_GRADE * passo;
  const margem = passo;
  // Com a linha de base em 0: a tinta do símbolo centrada na altura das maiúsculas, começando na margem.
  const topoDaTinta = -maiuscula / 2 - tinta / 2;
  const medida = palavra(nome, fonte, { tamanho: TAMANHO_DO_LOGOTIPO, espacamento: proporcoes.espacamento });
  const inicio = margem + tinta * (1 + proporcoes.espaco) - medida.caixa[0];
  // A altura vem da fonte, não do nome (a aplicação reserva o lugar pela altura): o fundo é o descendente mais baixo do
  // atlas, haja ou não descendente no nome. O topo é o da tinta do símbolo; se uma letra do nome passa dele (a maiúscula
  // acentuada, na Open Sans), o topo vai ao glifo mais alto do atlas, para não cortar o acento.
  const extremos = extremosDoAtlas(fonte);
  const topo = medida.caixa[1] < topoDaTinta ? Math.min(topoDaTinta, -extremos.alto * escala) : topoDaTinta;
  const fundo = Math.max(topoDaTinta + tinta, -extremos.baixo * escala);
  const base = margem - topo;
  const altura = fundo - topo + 2 * margem;
  const largura = Math.max(margem + tinta, inicio + medida.caixa[2]) + margem;
  const texto = palavra(nome, fonte, { tamanho: TAMANHO_DO_LOGOTIPO, espacamento: proporcoes.espacamento, x: inicio, y: base });
  const corDoSimbolo = cores === 'currentColor' ? 'currentColor' : cores;
  const corTexto = cores === 'currentColor' ? 'currentColor' : cores.texto;
  // A caixa de 16 começa uma unidade antes da tinta: em x, na borda (margem − passo = 0).
  return `${abrir(`0 0 ${n(largura)} ${n(altura)}`, nome)}`
    + `<g transform="translate(${n(margem - passo)} ${n(topoDaTinta - passo + base)}) scale(${passo})">${caminhosDoEstado('pessoa', corDoSimbolo, partes)}</g>`
    + `<path fill="${corTexto}" d="${texto.d}"/></svg>\n`;
}

// Ícones de aplicação na grade 32: o ladrilho e o símbolo (estado pessoa) em translate(6 6) scale(1.25). A peça vai
// de 7,25 a 24,75, e o canto mais distante fica a 12,37 do centro, dentro do círculo de 80 % do lado (raio 12,8),
// a zona segura do maskable.
const NO_ICONE = 'translate(6 6) scale(1.25)';
const simboloSolido = partes => `<path fill-rule="evenodd" d="${partes.cantos}"/><path d="${partes.pessoa}"/>`;

/** Ícone "any": ladrilho de cantos arredondados (rx 7) na cor do símbolo, com o símbolo na cor clara. */
export function icone({ cores, partes, nome }) {
  return `${abrir('0 0 32 32', `${nome}: ícone`)}<rect width="32" height="32" rx="7" fill="${cores.ladrilho}"/>`
    + `<g transform="${NO_ICONE}" fill="${cores.simbolo}">${simboloSolido(partes)}</g></svg>\n`;
}

/** Ícone maskable: o ladrilho sangrado (a plataforma recorta), o símbolo dentro da zona segura. */
export function iconeMaskable({ cores, partes, nome }) {
  return `${abrir('0 0 32 32', `${nome}: ícone`)}<rect width="32" height="32" fill="${cores.ladrilho}"/>`
    + `<g transform="${NO_ICONE}" fill="${cores.simbolo}">${simboloSolido(partes)}</g></svg>\n`;
}

/**
 * Ícone em uma cor (purpose: monochrome): o ladrilho em currentColor com o símbolo vazado por máscara. Na máscara,
 * branco mostra e preto esconde; são valores da máscara, não cores da marca.
 */
export function iconeMono({ partes, nome }) {
  const mascara = 'ah-icone-mono-vazado';
  return `${abrir('0 0 32 32', `${nome}: ícone`)}`
    + `<mask id="${mascara}" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32">`
    + `<rect width="32" height="32" fill="white"/><g transform="${NO_ICONE}" fill="black">${simboloSolido(partes)}</g></mask>`
    + `<rect width="32" height="32" rx="7" fill="currentColor" mask="url(#${mascara})"/></svg>\n`;
}

/**
 * Favicon na grade nativa 16: ladrilho e o símbolo nas coordenadas inteiras, nítido a 16 px. O símbolo fica a 1 da
 * borda; com rx 3 o arco passaria a 0,12 do canto do L e o canto branco encostaria no arredondamento (decisão 24).
 */
export function favicon({ cores, partes, nome }) {
  return `${abrir('0 0 16 16', `${nome}: favicon`)}<rect width="16" height="16" rx="1.5" fill="${cores.ladrilho}"/>`
    + `<g fill="${cores.simbolo}">${simboloSolido(partes)}</g></svg>\n`;
}

/** As cores de um tema, lidas dos tokens. Token que falta para com o nome dele. */
function coresDoTema(id, tema) {
  const valor = (mapa, nome, onde) => {
    const v = mapa.get(nome);
    if (!v) throw new Error(`falta o token ${nome} no tema ${onde}. Faça: declare-o em tokens/semanticos/${onde}.json (seção 4.1 do desenho)`);
    return v;
  };
  const m = id.valores[tema];
  return { cor: valor(m, 'simbolo.cor', tema), agente: valor(m, 'simbolo.agente', tema), trava: valor(m, 'simbolo.trava', tema), texto: valor(m, 'texto.principal', tema) };
}

/** Os 22 arquivos de dist/marca/, com as cores dos dois temas. */
export function saidasDaMarca(id, { partes, glifos, marca }) {
  const nome = id.config.nome;
  const claro = coresDoTema(id, 'claro');
  const escuro = coresDoTema(id, 'escuro');
  const branco = id.valores.primitivos.get('cor.branco');
  if (!branco) throw new Error('falta o token cor.branco. Faça: declare-o em tokens/primitivos/cor.json');
  const palavraFonte = glifos.fontes['open-sans-700'];
  const siglaFonte = glifos.fontes['mono-600'];
  const saidas = {};
  for (const estado of Object.keys(ESTADOS)) {
    const base = estado === 'pessoa' ? 'simbolo' : `simbolo-${estado}`;
    saidas[`marca/${base}.svg`] = simbolo({ estado, cores: claro, partes, nome });
    saidas[`marca/${base}-negativo.svg`] = simbolo({ estado, cores: escuro, partes, nome });
    saidas[`marca/${base}-mono.svg`] = simbolo({ estado, cores: 'currentColor', partes, nome });
  }
  const proporcoes = marca.logotipo;
  saidas['marca/logotipo.svg'] = logotipo({ nome, fonte: palavraFonte, cores: claro, partes, proporcoes });
  saidas['marca/logotipo-negativo.svg'] = logotipo({ nome, fonte: palavraFonte, cores: escuro, partes, proporcoes });
  saidas['marca/logotipo-mono.svg'] = logotipo({ nome, fonte: palavraFonte, cores: 'currentColor', partes, proporcoes });
  saidas['marca/sigla.svg'] = sigla({ texto: marca.sigla, fonte: siglaFonte, cores: claro, partes, nome });
  saidas['marca/sigla-negativo.svg'] = sigla({ texto: marca.sigla, fonte: siglaFonte, cores: escuro, partes, nome });
  saidas['marca/sigla-mono.svg'] = sigla({ texto: marca.sigla, fonte: siglaFonte, cores: 'currentColor', partes, nome });
  const doIcone = { ladrilho: claro.cor, simbolo: branco };
  saidas['marca/icone.svg'] = icone({ cores: doIcone, partes, nome });
  saidas['marca/icone-maskable.svg'] = iconeMaskable({ cores: doIcone, partes, nome });
  saidas['marca/icone-mono.svg'] = iconeMono({ partes, nome });
  saidas['marca/favicon.svg'] = favicon({ cores: doIcone, partes, nome });
  return saidas;
}

/** O gerador do registro de saídas (geradores/lib/saidas.mjs): lê marca/ da raiz e compõe tudo. */
export function marca(id, { raiz }) {
  const pasta = path.join(raiz, 'marca');
  return saidasDaMarca(id, {
    partes: lerPartes(path.join(pasta, 'fonte')),
    glifos: JSON.parse(fs.readFileSync(path.join(pasta, 'fonte', 'glifos.json'), 'utf8')),
    marca: JSON.parse(fs.readFileSync(path.join(pasta, 'marca.json'), 'utf8')),
  });
}
