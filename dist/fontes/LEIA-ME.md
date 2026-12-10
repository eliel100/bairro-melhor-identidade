# Fontes embutidas

Feitas por `node ferramentas/vendorizar-fontes.mjs`; não edite. Origem: a Open Sans do github.com/google/fonts, commit `5026800714d07231937d92eb4cceabf06e05d74e`; a Source Code Pro do github.com/adobe-fonts/source-code-pro, commit `803b7e23ec97ae58b6232ea76519a76d428ba268`.

| Arquivo | Família | Peso | Instância | Origem | Tamanho |
|---|---|---|---|---|---|
| `open-sans-400.woff2` | Open Sans | 400 | wght=400, wdth=100 | google/fonts, `ofl/opensans/OpenSans[wdth,wght].ttf` | 20.1 KB |
| `open-sans-600.woff2` | Open Sans | 600 | wght=600, wdth=100 | google/fonts, `ofl/opensans/OpenSans[wdth,wght].ttf` | 20.0 KB |
| `open-sans-700.woff2` | Open Sans | 700 | wght=700, wdth=100 | google/fonts, `ofl/opensans/OpenSans[wdth,wght].ttf` | 19.7 KB |
| `source-code-pro.woff2` | Source Code Pro | 200 a 900 | nenhuma: o WOFF2 variável do autor, sem conversão | adobe-fonts/source-code-pro, `WOFF2/VF/SourceCodeVF-Upright.ttf.woff2` | 88.0 KB |

Licenças (SIL Open Font License 1.1), cada uma do mesmo commit da sua fonte: `OFL-open-sans.txt` (de google/fonts, `ofl/opensans/OFL.txt`) e `OFL-source-code-pro.txt` (de adobe-fonts/source-code-pro, `LICENSE.md`).

Open Sans: cada WOFF2 é a instância estática do peso, tirada da fonte variável, com o subconjunto latino (`unicode-range` do `fontes.css`). A OFL dela não declara nome reservado.

Source Code Pro: `source-code-pro.woff2` é o arquivo `WOFF2/VF/SourceCodeVF-Upright.ttf.woff2` publicado pela própria Adobe, copiado byte a byte: sem instância, sem subconjunto e sem conversão nossa (sha256 `d95dc751b4d82141259f5c00c9838addaadd3b4eac30dd7db4a0da4921d77792`); só o nome do arquivo é nosso. Como é a versão original, a família mantém o nome: a licença reserva "Source", e só a versão original pode usá-lo (OFL-FAQ 1.1-update8, itens 2.2.1 e 2.6 a 2.8). `OFL-source-code-pro.txt` é o `LICENSE.md` da Adobe, também byte a byte (sha256 `7c940e28a5388e9bba866cf0e408edda45fe0899ba98665b8f6ab31dc5e4b8ff`). O `teste/fontes.test.mjs` confere os dois.

Os bytes da Open Sans podem mudar com a versão do fontTools e do brotli; por isso o `gerar --conferir` não compara estes arquivos byte a byte, só confere que existem (`geradores/binarios.json`).
