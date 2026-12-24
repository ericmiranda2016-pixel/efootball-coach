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
