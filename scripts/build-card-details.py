#!/usr/bin/env python3
"""Gera data/cards/{0..63}.json compactos a partir dos fragmentos públicos
da eFootball LABO (tools/data/cards/{id%64}.json), baixados UMA vez por
atualização semanal, com pausa entre requisições. Fatos de jogo transformados
para o esquema do app, com fonte atribuída; nenhum texto/layout copiado.

Uso: python3 scripts/build-card-details.py /tmp/labo
"""
import json, pathlib, sys

ATTRS = ['offensiveAwareness','ballControl','dribbling','tightPossession','lowPass',
 'loftedPass','finishing','heading','setPieceTaking','curl','speed','acceleration',
 'kickingPower','jump','physicalContact','balance','stamina','defensiveAwareness',
 'ballWinning','trackingBack','aggression','gkAwareness','gkCatching','gkClearing',
 'gkReflexes','gkReach']
STYLES = {
 'ベーシック':'Básico','ボックストゥボックス':'Box-to-Box','2列目からの飛び出し':'Infiltração',
 'チャンスメイカー':'Criador de Jogadas','ラインブレイカー':'Artilheiro','ビルドアップ':'Construtor',
 'ウイングストライカー':'Ponta Artilheiro','攻撃的サイドバック':'Lateral Ofensivo','ハードプレス':'Pressão',
 'アンカー':'Primeiro Volante','攻撃的GK':'Goleiro Ofensivo','プレーメイカー':'Armador',
 'ボックスストライカー':'Atacante de Área','リンクフォワード':'Atacante Recuado',
 'インサイドレシーバー':'Recebedor Interno','守備的GK':'Goleiro Defensivo','オーバーラップ':'Ultrapassagem',
 '守備的サイドバック':'Lateral Defensivo','インナーラップサイドバック':'Lateral Invertido',
 'クロサー':'Cruzador','ターゲットマン':'Pivô','ナンバー10':'Camisa 10','デコイラン':'Corrida Isca',
 'レーンブロッカー':'Bloqueador de Linha','ファーストディフェンダー':'Primeiro Defensor',
 'カバーシャドウ':'Cobertura Sombra','カバーリング':'Cobertura','ハードワーカー':'Trabalhador',
 'アウトレットプレイヤー':'Saída de Bola','ラインコントローラー':'Controlador de Linha',
 'プレスバック':'Pressão Reversa','ハードマーカー':'Marcador Duro','ディープラインDF':'Defensor Recuado',
 'ビルドアップGK':'Goleiro Construtor','スイーパーGK':'Goleiro Líbero'}
SKILLS = {
 'ワンタッチパス':'Passe de Primeira','闘争心':'Espírito Guerreiro','スルーパス':'Passe em Profundidade',
 'ワンタッチシュート':'Chute de Primeira','ミドルシュート':'Chute de Longe','コントロールカーブ':'Efeito Controlado',
 'インターセプト':'Interceptação','軸裏ターン':'Giro de Corpo','アウトスピンキック':'Chute com a Parte Externa',
 'ダブルタッチ':'Toque Duplo','足裏コントロール':'Controle com a Sola','ヘッダー':'Cabeceio',
 'ピンポイントクロス':'Cruzamento Preciso','エアバトル':'Superioridade Aérea','バックスピンロブ':'Passe Alto com Efeito',
 'スライディングタックル':'Carrinho','マリーシア':'Malícia','マンマーク':'Marcação Individual',
 'アクロバティックシュート':'Finalização Acrobática','キャプテンシー':'Capitão','ブロッカー':'Bloqueador',
 '低弾道ロブ':'Passe Alto Baixo','ライジングシュート':'Chute Ascendente','PKキッカー':'Especialista em Pênalti',
 'ヒールトリック':'Truque de Calcanhar','アクロバティッククリア':'Corte Acrobático','シザース':'Pedalada',
 'ドロップシュート':'Chute em Queda','ルーレット':'Roleta','チェイシング':'Perseguição',
 'スーパーサブ':'Super Substituto','エッジターン':'Giro de Borda','コントロールループ':'Loop Controlado',
 'エラシコ':'Elástico','ロングスロー':'Lateral Longo','低弾道パントキック':'Tiro de Meta Baixo',
 'GKロングスロー':'Lançamento Longo de Goleiro','シャペウ':'Chapéu','無回転シュート':'Chute sem Efeito',
 'PKストッパー':'Pegador de Pênalti','軸足当て':'Toque no Pé de Apoio','高弾道パントキック':'Tiro de Meta Alto',
 'ノールックパス':'Passe sem Olhar','ラボーナ':'Rabona','フェノミナルフィニッシュ':'Finalização Fenomenal',
 'フェノミナルパス':'Passe Fenomenal','モメンタムドリブル':'Drible de Impulso','ビジョナリーパス':'Passe Visionário',
 'ロングリーチタックル':'Desarme de Longo Alcance','フォートレス':'Fortaleza','アクセルバースト':'Explosão de Aceleração',
 'エッジクロス':'Cruzamento de Borda','ブリッツカーブ':'Curva Relâmpago','ロースクリーマー':'Chute Rasteiro Potente',
 'バレットヘッド':'Cabeçada Bala','エアリアルフォート':'Fortaleza Aérea','マグネットフィート':'Pés Ímã',
 'GKディレクティングディフェンス':'Goleiro Organizador','シャドウハント':'Caça Sombra','アタックサージ':'Impulso de Ataque',
 'ウィルパワー':'Força de Vontade','アタックトリガー':'Gatilho de Ataque','ゲームチェンジパス':'Passe Decisivo',
 'GKスピリットロア':'Rugido do Goleiro','パワータックル':'Desarme Potente','タップトリック':'Truque de Toque',
 'スナップストライク':'Chute Rápido','サージカルアシスト':'Assistência Cirúrgica'}

# .149: proficiencia por posicao (campo apt dos fragmentos LABO) em
# arquivo proprio enxuto, carregado so na aba Time. Codigo compacto:
# 1 caractere por posicao na ordem APT_POSITIONS, 2=fit 1=sub 0=sem cor.
# Espelha aptCodeFromLabo em engine/position-rating.js.
APT_POSITIONS = ['GK','LB','CB','RB','DMF','LMF','CMF','RMF','AMF','LWF','SS','CF','RWF']
LABO_TO_POS = {'GK':'GK','LSB':'LB','CB':'CB','RSB':'RB','DMF':'DMF','LMF':'LMF',
 'CMF':'CMF','RMF':'RMF','OMF':'AMF','LWG':'LWF','ST':'SS','CF':'CF','RWG':'RWF'}
def apt_code(apt):
    if not isinstance(apt, dict) or not apt:
        return None
    chars = ['0'] * len(APT_POSITIONS)
    any_ = False
    for code, tier in apt.items():
        pos = LABO_TO_POS.get(code)
        if not pos:
            continue
        chars[APT_POSITIONS.index(pos)] = '2' if tier == 'fit' else '1' if tier == 'sub' else '0'
        any_ = True
    return ''.join(chars) if any_ else None

def main(src):
    src = pathlib.Path(src)
    out = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'cards'
    out.mkdir(parents=True, exist_ok=True)
    total = 0
    apt_cards = {}
    for i in range(64):
        raw = json.loads((src / f'{i}.json').read_text(encoding='utf-8'))
        cards = {}
        for cid, v in raw.items():
            cards[cid] = [
                [v['base'][a] for a in ATTRS], v['level_cap'], v['height'],
                STYLES.get(v['ps_atk'], v['ps_atk']), STYLES.get(v['ps_def'], v['ps_def']),
                [SKILLS.get(s, s) for s in v['skills']], v.get('pack') or '',
                v['slot1'], v['slot2'], v['position']]
            code = apt_code(v.get('apt'))
            if code:
                apt_cards[cid] = code
            total += 1
        (out / f'{i}.json').write_text(json.dumps(
            {'source': 'eFootball LABO — fragmentos públicos tools/data/cards (fatos de jogo, 1 download por atualização)',
             'attrs': ATTRS, 'cards': cards}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    apt_out = out.parent / 'apt.json'
    apt_out.write_text(json.dumps(
        {'source': 'eFootball LABO — campo apt dos fragmentos públicos tools/data/cards (proficiência por posição, 1 download por atualização)',
         'positions': APT_POSITIONS, 'legend': {'2': 'fit (verde forte)', '1': 'sub (verde fraco)', '0': 'sem cor'},
         'cards': apt_cards}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{total} fichas -> {out}; apt {len(apt_cards)}/{total} -> {apt_out}')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '/tmp/labo')
