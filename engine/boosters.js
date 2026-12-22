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
// Fora desses blocos ficam ímpetos temáticos/especiais e tipos mais novos,
// ainda não decodificados: retorna null (ficha mostra "a confirmar").
const BLOCK_A = ['Shooting', 'Free-kick Taking', 'Aerial', 'Passing',
  'Ball-carrying', 'Technique', 'Defending', 'Duelling', 'Agility',
  'Physicality', 'Goalkeeping'];
const BLOCK_B = ["Striker's Instinct", 'Shutdown', 'Hard Worker', 'Saving',
  'Crossing', 'Fantasista'];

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
  return null;
}
