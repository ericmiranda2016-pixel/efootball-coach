#!/usr/bin/env python3
"""Gera data/catalog_index.json (índice local enxuto e pesquisável de cartas).

Fonte: índice público da eFootball LABO (ef-labo.com/tools/data/index.json),
o mesmo que alimenta a ferramenta de comparação deles. Sem CORS no servidor,
o navegador do usuário não consegue consultar a fonte direto; por isso o app
carrega este índice local versionado. Arte continua automática por ID em
boooost.jp/img/p/{id}.webp — nenhuma imagem é baixada ou commitada.

Uso respeitoso: baixar o índice UMA vez por atualização (semanal, junto da
atualização do jogo), nunca em loop, e rodar:
    python3 scripts/build-catalog-index.py caminho/para/index.json

Cada linha: [id, nome_en, posicao, tipo, overall_max_labo, slug_ou_null]
overall_max_labo = overall máximo publicado pela LABO (com o técnico de
referência deles); pode diferir do overall com outro técnico/ficha.
slug = página da carta na LABO (identifica a versão/box), quando existe.
"""
import json, sys, datetime, pathlib

TYPE_MAP = {
    'ハイライト': 'highlight', 'トレンド': 'trending', 'スタンダード': 'standard',
    'エピック': 'epic', 'ショータイム': 'show_time', 'フィーチャー': 'featured',
    'レジェンド': 'legendary', 'ビックタイム': 'big_time',
}

def main(src):
    raw = json.load(open(src, encoding='utf-8'))
    rows, seen = [], set()
    for r in raw:
        cid = str(r['id'])
        if cid in seen or r['t'] not in TYPE_MAP:
            continue
        seen.add(cid)
        slug = r['u'].rstrip('/').rsplit('/', 1)[-1] if r.get('u') else None
        rows.append([cid, r['e'], r['p'], TYPE_MAP[r['t']], int(r['o']), slug])
    rows.sort(key=lambda x: (-x[4], x[1]))
    out = {
        'schema_version': '1.0.0',
        'generated_at': datetime.date.today().isoformat(),
        'source': 'eFootball LABO — índice público ef-labo.com/tools/data/index.json (baixado 1x, sem imagens)',
        'overall_note': 'Overall máximo publicado pela LABO com técnico de referência; pode variar com outro técnico/ficha.',
        'columns': ['id', 'name', 'position', 'card_type', 'overall_max_labo', 'labo_slug'],
        'count': len(rows),
        'cards': rows,
    }
    dest = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'catalog_index.json'
    dest.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{len(rows)} cartas -> {dest} ({dest.stat().st_size // 1024} KB)')

if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('uso: build-catalog-index.py <index.json da LABO baixado manualmente>')
    main(sys.argv[1])
