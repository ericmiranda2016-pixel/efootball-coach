export function bodySpecs(card, check = {}) {
  const fields = [
    ['Altura', card?.height_cm, ' cm', 'labo'],
    ['Peso', check?.weightKg, ' kg', 'digitado'],
    ['Comprimento da coxa', card?.thigh_length_cm, ' cm', 'labo'],
    ['Comprimento do braço', card?.arm_length_cm, ' cm', 'labo'],
  ];
  return {
    shown: fields.filter(f => f[1]).map(([label, v, unit, origin]) => ({ label, value: v + unit, origin })),
    missing: fields.filter(f => !f[1]).map(f => f[0]),
  };
}
