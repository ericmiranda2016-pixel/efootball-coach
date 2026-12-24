// Glossario do jogo (E5/E6): nomes da tela do eFootball em pt-BR,
// fora do app.js. Nome do print do Eric vence qualquer traducao.
export const TYPE_PT = { epic:'Epic', big_time:'Big Time', show_time:'Show Time', highlight:'Highlight', trending:'Trending', standard:'Standard', ballon_dor:'Bola de Ouro', featured:'Featured', legendary:'Legendary' };
export const POS_PT = { GK:'GOL', RB:'LD', LB:'LE', CB:'ZC', DMF:'VOL', CMF:'MLG', AMF:'MAT', SS:'SA', CF:'CA', RWF:'PTD', LWF:'PTE', RMF:'MLD', LMF:'MLE' };
export const ATTR_PT = { attacking_awareness:'Talento Ofensivo', ball_control:'Controle de Bola', dribbling:'Drible', tight_possession:'Condução Firme', low_pass:'Passe Rasteiro', lofted_pass:'Passe Alto', finishing:'Finalização', heading:'Cabeceio', set_piece_taking:'Cobrança de Bola Parada', curl:'Curva', speed:'Velocidade', acceleration:'Aceleração', kicking_power:'Força do Chute', jumping:'Salto', physical_contact:'Contato Físico', balance:'Equilíbrio', stamina:'Resistência', defensive_awareness:'Talento Defensivo', tackling:'Desarme', aggression:'Agressividade', defensive_engagement:'Dedicação Defensiva', gk_awareness:'Talento do GO', gk_catching:'Firmeza do GO', gk_clearing:'Defesa do GO', gk_reflexes:'Reflexos do GO', gk_reach:'Alcance do GO' };

// Grupos de atributos da ficha, mini-resumo por posicao e siglas das
// categorias de progressao (E5 .118: sairam do app.js, valores iguais).
export const GROUPS = [
  ['Ataque', ['attacking_awareness','ball_control','dribbling','tight_possession','low_pass','lofted_pass','finishing','heading','set_piece_taking','curl']],
  ['Defesa', ['defensive_awareness','tackling','aggression','defensive_engagement']],
  ['Força', ['speed','acceleration','kicking_power','jumping','physical_contact','balance','stamina']],
  ['Goleiro', ['gk_awareness','gk_catching','gk_clearing','gk_reflexes','gk_reach']]
];
export const MINI = { CF:[['speed','VEL'],['finishing','FIN'],['acceleration','ACE']], SS:[['dribbling','DRB'],['finishing','FIN'],['ball_control','CTR']],
  AMF:[['low_pass','PAS'],['ball_control','CTR'],['dribbling','DRB']], DMF:[['tackling','DES'],['defensive_awareness','DEF'],['low_pass','PAS']],
  CMF:[['low_pass','PAS'],['stamina','RES'],['ball_control','CTR']], CB:[['defensive_awareness','DEF'],['physical_contact','FIS'],['speed','VEL']],
  RB:[['speed','VEL'],['stamina','RES'],['lofted_pass','CRU']], LB:[['speed','VEL'],['stamina','RES'],['lofted_pass','CRU']], GK:[] };
export const CAT_SHORT = { shooting:'CHU', passing:'PAS', dribbling:'DRI', dexterity:'DES', lower_body:'PER', aerial:'AÉR', defending:'DEF', goalkeeping:'GOL' };

// Registro de habilidades (E5 .119: saiu do app.js, valores iguais).
// Vocabulario = habilidades presentes nas fichas locais (LABO PT).
export const SKILL_GROUPS = [
  ['drible','Drible','▲',['Pedalada','Toque Duplo','Elástico','Roleta','Chapéu','Corte Acrobático','Giro de Corpo','Giro de Borda','Loop Controlado','Controle com a Sola','Truque de Calcanhar','Truque de Toque','Rabona','Malícia']],
  ['finalizacao','Finalização','◎',['Chute de Longe','Chute de Primeira','Chute Ascendente','Finalização Acrobática','Cabeceio','Especialista em Pênalti','Chute com a Parte Externa','Chute sem Efeito','Efeito Controlado','Chute Rasteiro Potente','Curva Relâmpago','Finalização Fenomenal','Cabeçada Bala','Chute Rápido']],
  ['passe','Passe','⚽',['Passe de Primeira','Passe em Profundidade','Cruzamento Preciso','Passe Alto com Efeito','Passe Alto Baixo','Passe sem Olhar','Passe Fenomenal','Passe Visionário','Passe Decisivo','Assistência Cirúrgica','Cruzamento de Borda']],
  ['defesa','Defesa','🛡',['Marcação Individual','Perseguição','Interceptação','Bloqueador','Carrinho','Superioridade Aérea','Desarme de Longo Alcance','Desarme Potente','Fortaleza Aérea']],
  ['outros','Outros','⇧',['Espírito Guerreiro','Capitão','Super Substituto','Lateral Longo','Drible de Impulso','Explosão de Aceleração','Fortaleza','Pés Ímã','Caça Sombra','Impulso de Ataque','Força de Vontade','Gatilho de Ataque']],
  ['goleiro','Goleiro','🧤',['Pegador de Pênalti','Tiro de Meta Baixo','Tiro de Meta Alto','Lançamento Longo de Goleiro','Goleiro Organizador','Rugido do Goleiro']],
];

// Impetos basicos +1 (E5 .120: sairam do app.js, valores iguais).
export const BASIC_BOOSTERS = [
  { id:'accuracy', name:'Precisão', attrs:['low_pass','lofted_pass','finishing','kicking_power'] },
  { id:'aerial_duel', name:'Disputa Aérea', attrs:['finishing','heading','physical_contact','jumping'] },
  { id:'aerial_block', name:'Bloqueio Aéreo', attrs:['heading','defensive_awareness','physical_contact','jumping'] },
  { id:'agility', name:'Agilidade', attrs:['speed','acceleration','balance','stamina'] },
  { id:'shooting', name:'Chute', attrs:['ball_control','finishing','kicking_power','physical_contact'] },
  { id:'hard_worker', name:'Motor do Time', attrs:['aggression','acceleration','physical_contact','stamina'] },
  { id:'defending', name:'Defesa', attrs:['defensive_awareness','tackling','acceleration','jumping'] },
];

// Ordem dos 26 atributos no fragmento local data/cards (E5 .121:
// saiu do app.js, valores e ordem iguais). A ordem e o contrato:
// indice i do fragmento = DETAIL_ATTRS[i]; nao reordenar.
export const DETAIL_ATTRS = ['attacking_awareness','ball_control','dribbling','tight_possession','low_pass','lofted_pass','finishing','heading','set_piece_taking','curl','speed','acceleration','kicking_power','jumping','physical_contact','balance','stamina','defensive_awareness','tackling','defensive_engagement','aggression','gk_awareness','gk_catching','gk_clearing','gk_reflexes','gk_reach'];

// Areas do app na ordem do dock (E5 .122: saiu do app.js, valores e
// ordem iguais). A ordem e o contrato: indice = posicao no dock,
// direcao do deslize lateral e --tab-i do indicador; nao reordenar
// sem mudar index.html junto.
export const VIEWS = ['catalogo', 'elenco', 'time', 'ferramentas'];
