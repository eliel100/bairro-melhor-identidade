// Os nomes de token que as normas de interface e a marca usam (seção 4.1 do desenho do projeto 3). Os valores são da
// identidade de cada grupo e não entram aqui: o teste continua verde depois da troca da marca. Renomear um destes é
// versão maior e pede mudar as normas junto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregar } from '../geradores/lib/carregar.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const id = carregar(RAIZ);

const PRIMITIVOS = [
  'layout.alvo-toque', 'layout.linha-densa', 'layout.menu.largura', 'layout.menu.largura-compacta', 'layout.painel.largura',
  'layout.barra.altura', 'layout.corte.estreito', 'layout.corte.medio', 'layout.corte.largo',
  'duracao.rapida', 'duracao.media', 'duracao.lenta', 'duracao.espera-agente',
];
const SEMANTICOS = [
  'interacao.hover', 'interacao.pressionado', 'interacao.esqueleto',
  'acao.destrutiva.fundo', 'acao.destrutiva.fundo-hover', 'acao.destrutiva.texto',
  'agente.fundo', 'agente.texto', 'agente.borda',
  'simbolo.cor', 'simbolo.agente', 'simbolo.trava',
];

test('os primitivos de layout e duração existem, com o tipo certo', () => {
  for (const nome of PRIMITIVOS) {
    const t = id.primitivos.get(nome);
    assert.ok(t, `falta ${nome}`);
    assert.equal(t.tipo, nome.startsWith('layout.') ? 'dimension' : 'duration', nome);
  }
});

test('os semânticos de interação, ação destrutiva, agente e símbolo existem nos dois temas', () => {
  for (const tema of ['claro', 'escuro']) for (const nome of SEMANTICOS) assert.equal(id.temas[tema].get(nome)?.tipo, 'color', `${tema}: ${nome}`);
});

test('os pares novos estão na lista de contraste, com o mínimo de cada um', () => {
  const tem = (texto, fundo, minimo) => id.pares.some(p => p.texto === texto && p.fundo === fundo && p.minimo === minimo);
  for (const fundo of ['interacao.hover', 'interacao.pressionado']) assert.ok(tem('texto.principal', fundo, 4.5), `texto.principal sobre ${fundo}`);
  for (const fundo of ['acao.destrutiva.fundo', 'acao.destrutiva.fundo-hover']) assert.ok(tem('acao.destrutiva.texto', fundo, 4.5), `acao.destrutiva.texto sobre ${fundo}`);
  assert.ok(tem('agente.texto', 'agente.fundo', 4.5), 'agente.texto sobre agente.fundo');
  // A norma de participação de agente põe o conteúdo e os links sobre agente.fundo.
  for (const texto of ['texto.principal', 'texto.link']) assert.ok(tem(texto, 'agente.fundo', 4.5), `${texto} sobre agente.fundo`);
  // O símbolo é objeto gráfico (WCAG 1.4.11): 3:1 contra os três fundos.
  for (const s of ['simbolo.cor', 'simbolo.agente', 'simbolo.trava']) {
    for (const fundo of ['fundo.base', 'fundo.elevado', 'fundo.sutil']) assert.ok(tem(s, fundo, 3), `${s} sobre ${fundo} (3)`);
  }
});
