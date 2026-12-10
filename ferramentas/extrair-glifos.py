#!/usr/bin/env python3
"""Extrai o atlas de glifos da marca: marca/fonte/glifos.json.

A dor: compor a palavra do logotipo com a fonte exige uma biblioteca de fontes (fontTools, HarfBuzz), e trocar o
nome da marca não pode depender de ferramenta de sistema. Este script roda uma vez, com o fontTools, e grava no
atlas o contorno, o avanço, a caixa e o kerning de cada caractere que a palavra e a sigla podem usar. Daí em diante,
geradores/marca.mjs compõe qualquer nome só com Node.

    python3 ferramentas/extrair-glifos.py [--fontes dist/fontes] [--saida marca/fonte/glifos.json]

Lê as WOFF2 de dist/fontes/ (feitas por ferramentas/vendorizar-fontes.mjs). Precisa do fontTools com o brotli.
Saída determinística: mesmas fontes, mesmo arquivo.

Licença: o contorno é derivado de Font Software sob a SIL Open Font License 1.1. O atlas leva o aviso de copyright de
cada fonte (a primeira linha de cada OFL de dist/fontes/, sem mudar uma letra) e não leva o nome reservado da
monoespaçada ("Source"): ela é a chave neutra "mono-600". A instância do peso 600 da monoespaçada, que é versão
modificada, só existe em memória, durante a extração; o que sai dela é o atlas, obra derivada sob a OFL.
"""
import argparse
import json
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# As duas fontes da marca: a palavra em Open Sans Bold 700, a sigla na monoespaçada (Source Code Pro) Semibold 600.
# Cada uma: o arquivo de dist/fontes/, a instância tirada em memória (None: o arquivo já é a instância), a licença em
# dist/fontes/ e a descrição neutra que vai para o atlas.
FONTES = {
    "open-sans-700": {"arquivo": "open-sans-700.woff2", "instancia": None, "licenca": "OFL-open-sans.txt",
                      "descricao": "open-sans-700.woff2"},
    "mono-600": {"arquivo": "source-code-pro.woff2", "instancia": {"wght": 600}, "licenca": "OFL-source-code-pro.txt",
                 "descricao": "a monoespaçada de dist/fontes/ (fonte.familia.mono), na instância wght=600 tirada em memória"},
}

LICENCA = ("Os contornos, os avanços e as métricas deste atlas são derivados da Open Sans e da fonte monoespaçada de "
           "dist/fontes/, e o atlas é distribuído sob a SIL Open Font License 1.1, cujo texto está em dist/fontes/. "
           "É obra derivada das fontes, não uma fonte, e não usa o nome reservado da monoespaçada. Os avisos de "
           "copyright das duas fontes vão em avisos.")

# O ASCII imprimível e as letras acentuadas do português.
CARACTERES = [chr(c) for c in range(0x20, 0x7F)] + list("áàâãéêíóôõúüçÁÀÂÃÉÊÍÓÔÕÚÜÇ")

COMO_INSTALAR = ("Arch: sudo pacman -S python-fonttools python-brotli; Debian/Ubuntu: sudo apt install fonttools "
                 "python3-brotli; macOS: pip3 install fonttools brotli; Windows: py -m pip install fonttools brotli")


def parar(motivo, faca):
    print(f"{motivo}\nFaça: {faca}", file=sys.stderr)
    sys.exit(2)


def commit_das_fontes():
    """O commit fica num lugar só, em geradores/fontes.mjs."""
    with open(os.path.join(RAIZ, "geradores", "fontes.mjs"), encoding="utf-8") as f:
        achado = re.search(r"COMMIT_DAS_FONTES = '([0-9a-f]{40})'", f.read())
    if not achado:
        parar("não achei COMMIT_DAS_FONTES em geradores/fontes.mjs", "confira o arquivo")
    return achado.group(1)


def kerning(fonte, nomes):
    """O ajuste de avanço de cada par (primeiro, segundo) do GPOS 'kern', só entre os glifos dados, sem zeros.

    Lê os subtables PairPos de formato 1 (lista de pares) e 2 (classes). Num lookup, vale o primeiro subtable que
    trata o par; lookups diferentes se somam, como na aplicação do OpenType.
    """
    if "GPOS" not in fonte:
        return {}
    gpos = fonte["GPOS"].table
    indices = sorted({i for fr in gpos.FeatureList.FeatureRecord if fr.FeatureTag == "kern" for i in fr.Feature.LookupListIndex})
    total = {}
    alvo = set(nomes)
    for indice in indices:
        lookup = gpos.LookupList.Lookup[indice]
        # O tipo 2 é o ajuste de par; o 9 é a extensão, que embrulha um subtable de outro tipo.
        if lookup.LookupType == 9:
            subtables = [s.ExtSubTable for s in lookup.SubTable if s.ExtensionLookupType == 2]
        elif lookup.LookupType == 2:
            subtables = lookup.SubTable
        else:
            continue
        tratados = set()
        for st in subtables:
            cobertos = [g for g in st.Coverage.glyphs if g in alvo]
            if st.Format == 1:
                for primeiro, conjunto in zip(st.Coverage.glyphs, st.PairSet):
                    if primeiro not in alvo:
                        continue
                    for registro in conjunto.PairValueRecord:
                        par = (primeiro, registro.SecondGlyph)
                        if registro.SecondGlyph in alvo and par not in tratados:
                            tratados.add(par)
                            valor = getattr(registro.Value1, "XAdvance", 0) or 0
                            total[par] = total.get(par, 0) + valor
            elif st.Format == 2:
                classes1, classes2 = st.ClassDef1.classDefs, st.ClassDef2.classDefs
                for primeiro in cobertos:
                    linha = st.Class1Record[classes1.get(primeiro, 0)].Class2Record
                    for segundo in nomes:
                        par = (primeiro, segundo)
                        if par in tratados:
                            continue
                        tratados.add(par)
                        valor = getattr(linha[classes2.get(segundo, 0)].Value1, "XAdvance", 0) or 0
                        total[par] = total.get(par, 0) + valor
    return {par: v for par, v in total.items() if round(v) != 0}


def aviso(caminho):
    """A primeira linha da licença: o aviso de copyright, como os autores o escreveram."""
    with open(caminho, encoding="utf-8") as f:
        return f.readline().rstrip("\r\n")


def extrair(caminho, instancia):
    from fontTools.ttLib import TTFont
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.boundsPen import BoundsPen

    fonte = TTFont(caminho)
    if instancia:
        # A mesma instância estática que antes ia para o disco (instancer --static), agora só em memória. Gravar e reler
        # o TTF arredonda as coordenadas como a gravação em disco arredondava; sem isso, o contorno sairia com ±1 unidade.
        import io
        from fontTools.varLib import instancer
        memoria = io.BytesIO()
        instancer.instantiateVariableFont(fonte, instancia, static=True).save(memoria)
        memoria.seek(0)
        fonte = TTFont(memoria)
    cmap = fonte.getBestCmap()
    conjunto = fonte.getGlyphSet()
    faltam = [c for c in CARACTERES if ord(c) not in cmap]
    if faltam:
        parar(f"{os.path.basename(caminho)} não tem {''.join(faltam)!r}", "confira o subconjunto em ferramentas/vendorizar-fontes.mjs")
    nome_de = {c: cmap[ord(c)] for c in CARACTERES}
    glifos = {}
    for c, nome in nome_de.items():
        caneta = SVGPathPen(conjunto, ntos=lambda v: str(round(v)))
        conjunto[nome].draw(caneta)
        limites = BoundsPen(conjunto)
        conjunto[nome].draw(limites)
        caixa = [round(v) for v in limites.bounds] if limites.bounds else None
        glifos[c] = {"avanco": fonte["hmtx"][nome][0], "caixa": caixa, "d": caneta.getCommands()}
    pares = kerning(fonte, list(dict.fromkeys(nome_de.values())))
    kern = {}
    for c1, n1 in nome_de.items():
        for c2, n2 in nome_de.items():
            if (n1, n2) in pares:
                kern[c1 + c2] = round(pares[(n1, n2)])
    os2 = fonte["OS/2"]
    return {
        "unidades": fonte["head"].unitsPerEm,
        "maiuscula": os2.sCapHeight,
        "minuscula": os2.sxHeight,
        "ascendente": fonte["hhea"].ascent,
        "descendente": fonte["hhea"].descent,
        "glifos": glifos,
        "kerning": kern,
    }


def principal():
    argumentos = argparse.ArgumentParser(description="Extrai o atlas de glifos da marca.")
    argumentos.add_argument("--fontes", default=os.path.join(RAIZ, "dist", "fontes"))
    argumentos.add_argument("--saida", default=os.path.join(RAIZ, "marca", "fonte", "glifos.json"))
    opcoes = argumentos.parse_args()
    try:
        import fontTools  # noqa: F401
        import brotli  # noqa: F401
    except ImportError as e:
        parar(f"falta o fontTools com o brotli ({e})", COMO_INSTALAR)
    for f in FONTES.values():
        for arquivo in (f["arquivo"], f["licenca"]):
            if not os.path.exists(os.path.join(opcoes.fontes, arquivo)):
                parar(f"não achei {arquivo} em {opcoes.fontes}", "rode node ferramentas/vendorizar-fontes.mjs (ou aponte --fontes)")
    atlas = {
        "versao": 2,
        "licenca": {"texto": LICENCA, "avisos": [aviso(os.path.join(opcoes.fontes, f["licenca"])) for f in FONTES.values()]},
        "origem": {"commit": commit_das_fontes(), "arquivos": {nome: f["descricao"] for nome, f in FONTES.items()}},
        "fontes": {nome: extrair(os.path.join(opcoes.fontes, f["arquivo"]), f["instancia"]) for nome, f in FONTES.items()},
    }
    os.makedirs(os.path.dirname(os.path.abspath(opcoes.saida)), exist_ok=True)
    with open(opcoes.saida, "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(atlas, ensure_ascii=False, sort_keys=True, indent=1) + "\n")
    total = {n: len(f["kerning"]) for n, f in atlas["fontes"].items()}
    print(f"atlas em {os.path.relpath(opcoes.saida)}: {len(CARACTERES)} caracteres por fonte; pares de kerning {total}")


if __name__ == "__main__":
    principal()
