// Cada ferramenta roda quando é chamada por um caminho com link simbólico. No macOS, a pasta
// temporária é /var/..., que é um link para /private/var/...: comparar o caminho da chamada com o do
// módulo sem resolver o link fazia a ferramenta sair com 0 sem fazer nada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FERRAMENTAS = [
  'ferramentas/mudanca.mjs',
  'ferramentas/conferir-cores.mjs',
  'ferramentas/rasterizar.mjs',
  'ferramentas/vendorizar-fontes.mjs',
  'geradores/livro.mjs',
];

test('chamada por um caminho com link simbólico: a ferramenta roda (opção desconhecida é recusada, não ignorada)', { skip: process.platform === 'win32' && 'link simbólico pede permissão no Windows' }, t => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'identidade-link-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const link = path.join(base, 'modelo');
  fs.symlinkSync(RAIZ, link, 'dir');
  for (const f of FERRAMENTAS) {
    const r = spawnSync(process.execPath, [path.join(link, f), '--opcao-que-nao-existe'], { cwd: base, encoding: 'utf8' });
    assert.notEqual(r.status, 0, `${f} saiu com 0 sem fazer nada`);
    assert.notEqual(r.stderr.trim(), '', `${f} não disse nada`);
  }
});
