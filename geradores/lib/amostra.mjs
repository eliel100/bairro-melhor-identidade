// dist/amostra.html: a identidade à vista. Usa só o identidade.css gerado e os tokens semânticos.
import { contraste } from './cor.mjs';
import { EXTENSAO, nomeCss } from './tokens.mjs';
import { AVISO, emCss } from './formato.mjs';
import { TEMAS } from './carregar.mjs';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const v = nome => `var(${nomeCss(nome)})`;
const n2 = x => x.toFixed(2).replace('.', ',');

// A origem de um tom de escala, pela mistura declarada em $extensions (decisão 16).
function origemDaMistura(t) {
  const m = t.extensoes?.[EXTENSAO]?.mistura;
  return m ? `Mistura com ${m.com} de ${Math.round(m.proporcao * 100)}% sobre ${m.base.slice(1, -1)}.` : '';
}

function paleta(id) {
  const grupos = new Map();
  for (const t of id.primitivos.values()) {
    if (t.tipo !== 'color') continue;
    const partes = t.nome.split('.');
    const grupo = partes.length > 2 ? partes[1] : 'base';
    if (!grupos.has(grupo)) grupos.set(grupo, []);
    grupos.get(grupo).push(t);
  }
  return [...grupos].map(([grupo, tokens]) => `
      <div class="grupo-cor">
        <h3>${esc(grupo)}</h3>
        <ul class="faixa">${tokens.map(t => {
          const hex = id.valores.primitivos.get(t.nome);
          const opaco = hex.slice(0, 7);
          const tinta = contraste(opaco, '#000000') >= contraste(opaco, '#ffffff') ? '#000000' : '#ffffff';
          const oficial = /oficial/i.test(t.descricao);
          const origem = t.descricao || origemDaMistura(t);
          return `
          <li style="background: ${v(t.nome)}; color: ${tinta}"${origem ? ` title="${esc(origem)}"` : ''}>
            <span class="rotulo">${esc(t.nome.split('.').at(-1))}${oficial ? ' ★' : ''}</span>
            <code>${esc(hex)}</code>
            <code class="nome">${esc(t.nome)}</code>
          </li>`;
        }).join('')}
        </ul>
      </div>`).join('');
}

function tipos(id) {
  return [...id.primitivos.values()].filter(t => t.nome.startsWith('fonte.tamanho.')).reverse().map(t => `
      <div class="linha-tipo">
        <code>${esc(t.nome)} · ${esc(id.valores.primitivos.get(t.nome).value)}${esc(id.valores.primitivos.get(t.nome).unit)}</code>
        <p style="font-size: ${v(t.nome)}">Programação agêntica, com identidade própria</p>
      </div>`).join('');
}

// Medidas sem desenho (layout, duração): o nome e o valor em CSS de cada token.
function medidas(id, prefixo) {
  return [...id.primitivos.values()].filter(t => t.nome.startsWith(prefixo)).map(t => `
          <li><code>${esc(t.nome)}</code> · ${esc(emCss(t.tipo, id.valores.primitivos.get(t.nome)))}</li>`).join('');
}

function escala(id, prefixo, desenho) {
  return [...id.primitivos.values()].filter(t => t.nome.startsWith(prefixo)).map(t => desenho(t)).join('');
}

function tabelaContraste(id) {
  const linhas = id.pares.map(p => {
    const celulas = TEMAS.map(tema => {
      const r = contraste(id.valores[tema].get(p.texto), id.valores[tema].get(p.fundo));
      return `<td class="${r >= p.minimo ? 'ok' : 'falha'}">${n2(r)}:1</td>`;
    }).join('');
    return `
          <tr><th scope="row"><code>${esc(p.texto)}</code> sobre <code>${esc(p.fundo)}</code></th><td>${n2(p.minimo)}:1</td>${celulas}</tr>`;
  }).join('');
  return `
      <table class="contraste">
        <thead><tr><th scope="col">Par</th><th scope="col">Mínimo</th>${TEMAS.map(t => `<th scope="col">${esc(t)}</th>`).join('')}</tr></thead>
        <tbody>${linhas}
        </tbody>
      </table>`;
}

export function amostra(id) {
  const nome = esc(id.config.nome);
  return `<!doctype html>
<!-- ${esc(AVISO)} -->
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Identidade ${nome}</title>
  <link rel="stylesheet" href="identidade.css">
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; background: var(--fundo-base); color: var(--texto-principal); font-family: var(--fonte-familia-base); font-size: var(--fonte-tamanho-300); line-height: var(--fonte-altura-linha-normal); }
    main { max-width: 72rem; margin: 0 auto; padding: var(--espaco-8) var(--espaco-4) var(--espaco-12); }
    header.topo { display: flex; flex-wrap: wrap; gap: var(--espaco-4); align-items: end; justify-content: space-between; border-bottom: 4px solid var(--acao-primaria-fundo); padding-bottom: var(--espaco-6); }
    h1 { font-size: var(--fonte-tamanho-700); line-height: var(--fonte-altura-linha-justa); margin: 0; font-weight: var(--fonte-peso-bold); }
    h2 { font-size: var(--fonte-tamanho-500); margin: var(--espaco-12) 0 var(--espaco-4); font-weight: var(--fonte-peso-bold); }
    h3 { font-size: var(--fonte-tamanho-300); margin: 0 0 var(--espaco-2); font-weight: var(--fonte-peso-semibold); }
    .grupo-cor h3 { text-transform: capitalize; }
    p.sub { color: var(--texto-secundario); margin: var(--espaco-2) 0 0; max-width: 48rem; }
    code { font-family: var(--fonte-familia-mono); font-size: var(--fonte-tamanho-100); }
    a { color: var(--texto-link); }
    :focus-visible { outline: 3px solid var(--borda-foco); outline-offset: 2px; }
    .temas { display: flex; gap: var(--espaco-2); }
    .temas button { font: inherit; padding: var(--espaco-1) var(--espaco-3); border-radius: var(--raio-pilula); border: 1px solid var(--borda-padrao); background: var(--fundo-elevado); color: var(--texto-principal); cursor: pointer; }
    .temas button[aria-pressed="true"] { background: var(--acao-primaria-fundo); color: var(--acao-primaria-texto); border-color: var(--acao-primaria-fundo); }
    .grupo-cor { margin-bottom: var(--espaco-4); }
    .faixa { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(7.5rem, 1fr)); border-radius: var(--raio-medio); overflow: hidden; box-shadow: var(--sombra-baixa); }
    .faixa li { padding: var(--espaco-3); min-height: 5.5rem; display: flex; flex-direction: column; gap: 2px; }
    .faixa .rotulo { font-weight: var(--fonte-peso-bold); }
    .faixa code { color: inherit; opacity: .9; }
    .faixa .nome { font-size: .65rem; opacity: .75; }
    .linha-tipo { display: grid; grid-template-columns: minmax(10rem, 14rem) 1fr; gap: var(--espaco-4); align-items: baseline; border-bottom: 1px solid var(--borda-padrao); padding: var(--espaco-2) 0; }
    .linha-tipo p { margin: 0; line-height: var(--fonte-altura-linha-justa); }
    .pesos span { margin-right: var(--espaco-6); font-size: var(--fonte-tamanho-400); }
    .grade { display: grid; gap: var(--espaco-6); grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); }
    .barra { height: var(--espaco-3); background: var(--acao-primaria-fundo); border-radius: var(--raio-pequeno); }
    .linha-esc { display: grid; grid-template-columns: 8rem 1fr; gap: var(--espaco-3); align-items: center; margin-bottom: var(--espaco-2); }
    .caixas { display: flex; flex-wrap: wrap; gap: var(--espaco-4); }
    .caixa { width: 6.5rem; height: 5rem; background: var(--fundo-elevado); border: 1px solid var(--borda-padrao); display: grid; place-items: center; text-align: center; padding: var(--espaco-1); }
    .botao { font: inherit; font-weight: var(--fonte-peso-semibold); padding: var(--espaco-2) var(--espaco-4); border-radius: var(--raio-medio); border: 0; cursor: pointer; }
    .botao-primario { background: var(--acao-primaria-fundo); color: var(--acao-primaria-texto); }
    .botao-primario:hover { background: var(--acao-primaria-fundo-hover); }
    .botao-destaque { background: var(--acao-destaque-fundo); color: var(--acao-destaque-texto); }
    .botao-destaque:hover { background: var(--acao-destaque-fundo-hover); }
    .botao-destrutivo { background: var(--acao-destrutiva-fundo); color: var(--acao-destrutiva-texto); }
    .botao-destrutivo:hover { background: var(--acao-destrutiva-fundo-hover); }
    .agente { background: var(--agente-fundo); color: var(--agente-texto); border-color: var(--agente-borda); }
    ul.medidas { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--espaco-1); }
    .botao-neutro { background: transparent; color: var(--texto-principal); border: 1px solid var(--borda-padrao); }
    .cartao { background: var(--fundo-elevado); border: 1px solid var(--borda-padrao); border-radius: var(--raio-grande); padding: var(--espaco-6); box-shadow: var(--sombra-media); }
    .cartao p { color: var(--texto-secundario); }
    .acoes { display: flex; flex-wrap: wrap; gap: var(--espaco-3); }
    label { display: block; font-weight: var(--fonte-peso-semibold); margin-bottom: var(--espaco-1); }
    input[type="text"] { font: inherit; width: 100%; padding: var(--espaco-2) var(--espaco-3); border-radius: var(--raio-pequeno); border: 1px solid var(--borda-padrao); background: var(--fundo-base); color: var(--texto-principal); }
    .ajuda { color: var(--texto-secundario); font-size: var(--fonte-tamanho-200); margin: var(--espaco-1) 0 0; }
    .alerta { border: 1px solid; border-left-width: 4px; border-radius: var(--raio-pequeno); padding: var(--espaco-3) var(--espaco-4); margin-bottom: var(--espaco-3); }
    .estado-sucesso { background: var(--estado-sucesso-fundo); color: var(--estado-sucesso-texto); border-color: var(--estado-sucesso-borda); }
    .estado-erro { background: var(--estado-erro-fundo); color: var(--estado-erro-texto); border-color: var(--estado-erro-borda); }
    .estado-aviso { background: var(--estado-aviso-fundo); color: var(--estado-aviso-texto); border-color: var(--estado-aviso-borda); }
    .estado-info { background: var(--estado-info-fundo); color: var(--estado-info-texto); border-color: var(--estado-info-borda); }
    .sutil { background: var(--fundo-sutil); border-radius: var(--raio-medio); padding: var(--espaco-4); }
    .rolagem { overflow-x: auto; }
    table.contraste { border-collapse: collapse; width: 100%; font-size: var(--fonte-tamanho-200); }
    table.contraste th, table.contraste td { text-align: left; padding: var(--espaco-2); border-bottom: 1px solid var(--borda-padrao); }
    table.contraste th[scope="row"] { font-weight: var(--fonte-peso-regular); }
    td.ok::before { content: "✓ "; color: var(--estado-sucesso-texto); }
    td.falha { color: var(--estado-erro-texto); font-weight: var(--fonte-peso-bold); }
    footer { margin-top: var(--espaco-12); color: var(--texto-secundario); font-size: var(--fonte-tamanho-200); border-top: 1px solid var(--borda-padrao); padding-top: var(--espaco-4); }
    @media (max-width: 40rem) { .linha-tipo { grid-template-columns: 1fr; gap: 0; } }
  </style>
</head>
<body>
  <main>
    <header class="topo">
      <div>
        <h1>Identidade ${nome}</h1>
        <p class="sub">${esc(id.config.descricao ?? '')}</p>
      </div>
      <div class="temas" role="group" aria-label="Tema">
        <button type="button" data-tema="" aria-pressed="true">Sistema</button>
        <button type="button" data-tema="claro" aria-pressed="false">Claro</button>
        <button type="button" data-tema="escuro" aria-pressed="false">Escuro</button>
      </div>
    </header>

    <section aria-labelledby="t-paleta">
      <h2 id="t-paleta">Paleta</h2>
      <p class="sub">Cores primitivas. ★ marca valor oficial; passe o mouse para ver a origem de cada uma. Na interface, use os tokens semânticos.</p>
      ${paleta(id)}
    </section>

    <section aria-labelledby="t-tipos">
      <h2 id="t-tipos">Tipografia</h2>
      <p class="sub"><code>fonte.familia.base</code>: ${esc(id.valores.primitivos.get('fonte.familia.base')?.join?.(', ') ?? '')}</p>
      <p class="pesos"><span style="font-weight: var(--fonte-peso-regular)">Regular</span><span style="font-weight: var(--fonte-peso-semibold)">Semibold</span><span style="font-weight: var(--fonte-peso-bold)">Bold</span></p>
      ${tipos(id)}
    </section>

    <section aria-labelledby="t-forma">
      <h2 id="t-forma">Espaço, raio e sombra</h2>
      <div class="grade">
        <div>
          <h3>Espaço</h3>
          ${escala(id, 'espaco.', t => `
          <div class="linha-esc"><code>${esc(t.nome)}</code><div class="barra" style="width: ${v(t.nome)}"></div></div>`)}
        </div>
        <div>
          <h3>Raio</h3>
          <div class="caixas">${escala(id, 'raio.', t => `
            <div class="caixa" style="border-radius: ${v(t.nome)}"><code>${esc(t.nome)}</code></div>`)}
          </div>
        </div>
        <div>
          <h3>Sombra</h3>
          <div class="caixas">${escala(id, 'sombra.', t => `
            <div class="caixa" style="box-shadow: ${v(t.nome)}; border-radius: var(--raio-medio)"><code>${esc(t.nome)}</code></div>`)}
          </div>
        </div>
      </div>
    </section>

    <section aria-labelledby="t-layout">
      <h2 id="t-layout">Layout e duração</h2>
      <p class="sub">Medidas da norma de telas e durações de transição. Os cortes de largura não entram em media query (o CSS não lê variável ali): use o valor.</p>
      <div class="grade">
        <div>
          <h3>Layout</h3>
          <ul class="medidas">${medidas(id, 'layout.')}
          </ul>
        </div>
        <div>
          <h3>Duração</h3>
          <ul class="medidas">${medidas(id, 'duracao.')}
          </ul>
        </div>
      </div>
    </section>

    <section aria-labelledby="t-comp">
      <h2 id="t-comp">Componentes</h2>
      <div class="grade">
        <div class="cartao">
          <h3>Matrícula na disciplina</h3>
          <p>Um cartão em <code>fundo.elevado</code>, com texto secundário e as ações da identidade.</p>
          <div class="acoes">
            <button type="button" class="botao botao-primario">Confirmar</button>
            <button type="button" class="botao botao-destaque">Cancelar matrícula</button>
            <button type="button" class="botao botao-destrutivo">Apagar rascunho</button>
            <button type="button" class="botao botao-neutro">Voltar</button>
          </div>
        </div>
        <div>
          <label for="campo-nome">Nome do grupo</label>
          <input id="campo-nome" type="text" placeholder="Ex.: grupo 3">
          <p class="ajuda">Texto de ajuda em <code>texto.secundario</code>. Veja também <a href="#t-contraste">a tabela de contraste</a>.</p>
          <div class="sutil" style="margin-top: var(--espaco-4)">Área em <code>fundo.sutil</code>.</div>
        </div>
        <div>
          <div class="alerta estado-sucesso" role="status">Sucesso: entrega registrada.</div>
          <div class="alerta estado-erro" role="alert">Erro: o arquivo não foi enviado.</div>
          <div class="alerta estado-aviso">Aviso: o prazo termina amanhã.</div>
          <div class="alerta estado-info">Informação: a aula de hoje é no laboratório.</div>
          <div class="alerta agente">Sugerido por agente: resumo da entrega, para revisar antes de enviar.</div>
        </div>
      </div>
    </section>

    <section aria-labelledby="t-contraste">
      <h2 id="t-contraste">Contraste (WCAG 2.2 AA)</h2>
      <p class="sub">Calculado na geração, para os pares de <code>tokens/pares-de-contraste.json</code>. O teste falha se um par fica abaixo do mínimo.</p>
      <div class="rolagem">${tabelaContraste(id)}
      </div>
    </section>

    <footer>
      <p>${esc(AVISO)}</p>
      <p>Esta página não traz logotipo nem arquivo de marca: a marca pertence à instituição dona da identidade e se usa a partir dos arquivos oficiais dela.</p>
    </footer>
  </main>
  <script>
    (() => {
      const botoes = document.querySelectorAll('.temas button');
      for (const b of botoes) {
        b.addEventListener('click', () => {
          const tema = b.dataset.tema;
          if (tema) document.documentElement.dataset.tema = tema;
          else delete document.documentElement.dataset.tema;
          for (const o of botoes) o.setAttribute('aria-pressed', String(o === b));
        });
      }
    })();
  </script>
</body>
</html>
`;
}
