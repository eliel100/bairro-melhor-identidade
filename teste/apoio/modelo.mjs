// Monta, numa pasta temporária, uma cópia do modelo com git e tags, e uma aplicação fictícia.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { carregar } from '../../geradores/lib/carregar.mjs';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const CONFIG_VAZIA = fileURLToPath(new URL('./gitconfig-vazio', import.meta.url));
const ENV_GIT = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Teste', GIT_AUTHOR_EMAIL: 'teste@exemplo.invalid',
  GIT_COMMITTER_NAME: 'Teste', GIT_COMMITTER_EMAIL: 'teste@exemplo.invalid',
  // Um arquivo vazio, e não os.devNull: o git do Windows não abre o \\.\nul como configuração.
  GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: CONFIG_VAZIA,
};

export function rodar(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: ENV_GIT });
  return { status: r.status, saida: r.stdout, erro: r.stderr };
}

export const node = (args, cwd) => rodar(process.execPath, args, cwd);

/** Lê e reescreve um JSON. */
export function editarJson(arquivo, f) {
  const d = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  f(d);
  fs.writeFileSync(arquivo, JSON.stringify(d, null, 2) + '\n');
}

/** Token semântico que a v0.2.0 do modelo de teste acrescenta (nome que nenhuma identidade usa). */
export const EXTRA = 'teste-extra.fundo';
export const EXTRA_CSS = '--teste-extra-fundo';

/**
 * Cópia do modelo (sem .git) com dois commits marcados:
 * v0.1.0 = tokens atuais; v0.2.0 = mais um token semântico (EXTRA), que aponta para a primeira
 * cor primitiva. Não depende dos nomes da identidade de exemplo: vale depois da troca.
 */
export function criarModelo() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-teste-'));
  const raiz = path.join(base, 'modelo');
  fs.cpSync(RAIZ, raiz, { recursive: true, filter: f => path.basename(f) !== '.git' });
  const git = args => {
    const r = rodar('git', args, raiz);
    if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.erro}`);
    return r.saida;
  };
  const gerar = () => {
    const r = node(['geradores/gerar.mjs'], raiz);
    if (r.status !== 0) throw new Error(r.erro);
  };
  git(['init', '-q', '-b', 'main']);
  gerar();
  git(['add', '-A']);
  git(['commit', '-q', '-m', 'v0.1.0']);
  git(['tag', 'v0.1.0']);
  const cor = [...carregar(raiz).primitivos.values()].find(t => t.tipo === 'color')?.nome;
  if (!cor) throw new Error('o modelo de teste precisa de pelo menos uma cor primitiva');
  const [grupo, nome] = EXTRA.split('.');
  for (const tema of ['claro', 'escuro']) {
    editarJson(path.join(raiz, `tokens/semanticos/${tema}.json`), d => { d[grupo] = { $type: 'color', [nome]: { $value: `{${cor}}` } }; });
  }
  gerar();
  git(['commit', '-q', '-am', 'v0.2.0']);
  git(['tag', 'v0.2.0']);
  const app = path.join(base, 'loja');
  fs.mkdirSync(app);
  fs.writeFileSync(path.join(app, 'index.html'), '<link rel="stylesheet" href="identidade/identidade.css">\n');
  return { base, raiz, app, git, gerar, limpar: () => fs.rmSync(base, { recursive: true, force: true }) };
}
