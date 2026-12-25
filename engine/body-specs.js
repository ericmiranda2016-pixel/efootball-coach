// .169 Fatia B2 do patch externo: medidas do corpo honestas.
// So mostra o que existe e lista o que falta (a confirmar, sem numero).
// Origem so onde o dado prova: altura vem do fragmento LABO
// (scripts/build-card-details.py le v['height']); peso e digitado no
// painel "Bateu com o jogo?"; coxa/braco nao tem fonte provada no
// repo, entao origem a confirmar — nao supor LABO.
export function bodySpecs(card, check = {}) {
  const fields = [
    ['Altura', card?.height_cm, ' cm', 'referência LABO'],
    ['Peso', check?.weightKg, ' kg', 'digitado por você'],
    ['Comprimento da coxa', card?.thigh_length_cm, ' cm', 'origem a confirmar'],
    ['Comprimento do braço', card?.arm_length_cm, ' cm', 'origem a confirmar'],
  ];
  const has = v => Number.isFinite(Number(v)) && Number(v) > 0;
  return {
    shown: fields.filter(f => has(f[1])).map(([label, v, unit, origin]) => ({ label, value: v + unit, origin })),
    missing: fields.filter(f => !has(f[1])).map(f => f[0]),
  };
}
