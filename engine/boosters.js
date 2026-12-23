// Decodificação do ímpeto fixo (booster slot1) a partir do código numérico
// dos fragmentos públicos da LABO. Blocos regulares conferidos em 22/12/2026
// contra o simulador público da LABO e a ordem oficial dos 17 ímpetos
// regulares (Konami v4.0.0): Shooting, Free-kick Taking, Aerial, Passing,
// Ball-carrying, Technique, Defending, Duelling, Agility, Physicality,
// Goalkeeping, Striker's Instinct, Shutdown, Hard Worker, Saving, Crossing,
// Fantasista.
// Bloco A: códigos 1001–1055 = 11 tipos × níveis +1..+5 (passo 11 por nível).
//   Âncoras: 1012 Shooting +2, 1034 Shooting +4, 1045 Shooting +5,
//   1037 Passing +4, 1018 Defending +2, 1029 Defending +3, 1040 Defending +4,
//   1030 Duelling +3, 1042 Agility +4.
// Bloco B: códigos 1064–1093 = 6 tipos × níveis +1..+5 (passo 6 por nível).
//   Âncoras: 1071 Shutdown +2, 1079 Saving +3, 1084 Hard Worker +4.
// Bloco C (23/12/2026): códigos 1104–1120 = os 17 tipos regulares, todos +3,
//   na ordem oficial. Âncoras lidas no simulador LABO: 1104 Shooting +3,
//   1105 Free-kick Taking +3, 1115 Striker's Instinct +3, 1120 Fantasista +3.
// Fora dos blocos, cada código temático é uma definição própria (o mesmo
// nome+nível repete em vários códigos, ex.: Total Package +3 em 1096, 1101,
// 1133 e 1164): só entram os códigos lidos um a um no simulador LABO em
// 23/12/2026, rodadas 2-6 (mapa CONFIRMED abaixo, carta representativa em
// docs/booster-reps.json). Código sem confirmação retorna null
// (ficha mostra "a confirmar") — nunca chute por vizinhança.
const BLOCK_A = ['Shooting', 'Free-kick Taking', 'Aerial', 'Passing',
  'Ball-carrying', 'Technique', 'Defending', 'Duelling', 'Agility',
  'Physicality', 'Goalkeeping'];
const BLOCK_B = ["Striker's Instinct", 'Shutdown', 'Hard Worker', 'Saving',
  'Crossing', 'Fantasista'];
const BLOCK_C = [...BLOCK_A, ...BLOCK_B]; // 17 regulares, ordem oficial, +3

const CONFIRMED = {
  1096: 'Total Package +3',
  1101: 'Total Package +3',
  1122: 'Shooting +3',
  1133: 'Total Package +3',
  1151: 'Strength +4',
  1153: 'Rebuilding +3',
  1154: 'Accuracy +3',
  1155: 'Offence Creator +3',
  1156: 'Ball Protection +3',
  1157: 'Balancer +3',
  1159: 'Aerial Block +3',
  1160: 'Breakthrough +3',
  1161: 'Strength +3',
  1162: 'Off the Ball +3',
  1164: 'Total Package +3',
  1179: 'Rebuilding +3',
  1180: 'Accuracy +3',
  1181: 'Offence Creator +3',
  1182: 'Ball Protection +3',
  1183: 'Balancer +3',
  1184: 'Counter +3',
  1187: 'Strength +3',
  1188: 'Off the Ball +3',
  1189: 'Stealing +3',
  1193: 'Offence Creator +4',
  1200: 'Stealing +4',
  1139: 'Regista +2',
  1140: 'Rebuilding +2',
  1142: 'Offence Creator +2',
  1144: 'Balancer +2',
  1195: 'Balancer +4',
  1198: 'Off the Ball +4',
  1201: 'Total Package +3',
  1186: 'Breakthrough +3',
  1178: 'Regista +3',
  1163: 'Stealing +3',
  1192: 'Accuracy +4',
  1194: 'Ball Protection +4',
  1132: 'Total Package +3',
  1141: 'Accuracy +2',
  1196: 'Counter +4',
  1191: 'Rebuilding +4',
  1199: 'Off the Ball +4',
  1147: 'Breakthrough +2',
  1185: 'Aerial Block +3',
  1143: 'Ball Protection +2',
  1190: 'Regista +4',
  1197: 'Aerial Block +4',
  990004: 'Off the Ball +4',
  990008: 'Stealing +4',
  1258: 'Shooting +3',
  1148: 'Strength +2',
  1268: 'Off the Ball +3',
  1389: 'Defending +3',
  1282: "Striker's Instinct +3",
  1246: 'Shooting +3',
  1371: 'Off the Ball +3',
  1354: 'Aerial +3',
  1388: 'Offence Creator +3',
  1336: 'Technique +3',
  1361: 'Shooting +3',
  1257: 'Accuracy +3',
  1306: 'Shooting +3',
  1385: 'Goalkeeping +3',
  1137: 'Striking +4',
  990006: 'Aerial Block +4',
  1202: 'Accuracy +6',
  1135: 'Le Petit Prince +3',
  1335: 'Crossing +3',
  1333: 'Physicality +3',
  1313: 'Fantasista +3',
};

export function decodeBooster(code) {
  if (!code) return null;
  if (code >= 1001 && code <= 1055) {
    const i = code - 1001;
    return `${BLOCK_A[i % 11]} +${Math.floor(i / 11) + 1}`;
  }
  if (code >= 1064 && code <= 1093) {
    const i = code - 1064;
    return `${BLOCK_B[i % 6]} +${Math.floor(i / 6) + 1}`;
  }
  if (code >= 1104 && code <= 1120) {
    return `${BLOCK_C[code - 1104]} +3`;
  }
  return CONFIRMED[code] || null;
}
