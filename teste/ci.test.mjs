// O workflow é a única peça que não roda aqui: confere que os passos combinados continuam nele.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RAIZ } from './apoio/modelo.mjs';

test('o workflow testa em push e PR e solta release com dist/ em tag v*', () => {
  const ci = fs.readFileSync(`${RAIZ}/.github/workflows/ci.yml`, 'utf8');
  assert.match(ci, /pull_request:/);
  assert.match(ci, /tags: \['v\*'\]/);
  assert.match(ci, /run: npm test/);
  assert.match(ci, /git diff --exit-code -- dist\//);
  assert.match(ci, /node ferramentas\/mudanca\.mjs --tag "\$GITHUB_REF_NAME"/);
});

test('a release confere o dist/ com --estrito e anexa um zip com o dist/ inteiro e o livro', () => {
  const ci = fs.readFileSync(`${RAIZ}/.github/workflows/ci.yml`, 'utf8');
  const release = ci.slice(ci.indexOf('  release:'));
  assert.match(release, /node geradores\/gerar\.mjs --conferir --estrito/, 'PNG desatualizado não vai para uma versão publicada');
  assert.match(release, /npm run livro --if-present/);
  assert.match(release, /cp -R dist\/\. /, 'o dist/ inteiro, com as subpastas');
  assert.match(release, /livro\/dist\/livro\.html/);
  assert.match(release, /scripts\?\.livro[\s\S]*test -f livro\/dist\/livro\.html \|\| \{/, 'com o script livro, o livro.html tem de existir');
  assert.match(release, /zip -q -r "\$GITHUB_WORKSPACE\/identidade-\$GITHUB_REF_NAME\.zip" \./);
  assert.match(release, /gh release create "\$GITHUB_REF_NAME" "identidade-\$GITHUB_REF_NAME\.zip"/);
  assert.doesNotMatch(release, /dist\/\*/, 'dist/* solto não anexa as subpastas');
});

test('.gitattributes marca os binários de dist/ como binários', () => {
  const ga = fs.readFileSync(`${RAIZ}/.gitattributes`, 'utf8');
  for (const ext of ['png', 'ico', 'woff2']) assert.match(ga, new RegExp(`^\\*\\.${ext} binary$`, 'm'), `*.${ext}`);
});

test('o workflow tem permissão mínima, bash nos três sistemas e actions atuais', () => {
  const ci = fs.readFileSync(`${RAIZ}/.github/workflows/ci.yml`, 'utf8');
  assert.match(ci, /^permissions:\n  contents: read$/m, 'permissão de leitura por padrão; só a release escreve');
  assert.match(ci, /release:[\s\S]*permissions:\n      contents: write/);
  assert.match(ci, /^defaults:\n  run:\n    shell: bash/m, 'no Windows, o pwsh só confere o último comando de um bloco');
  assert.match(ci, /os: \[ubuntu-latest, windows-latest, macos-latest\]/);
  for (const uso of ci.matchAll(/uses: (actions\/[\w-]+)@v(\d+)/g)) assert.ok(Number(uso[2]) >= 7, `${uso[1]}@v${uso[2]} é anterior à v7 (as majors até a v4 rodam em Node 20, que o GitHub está descontinuando)`);
});
