// Um sinal por vaga. Cor nunca é o único canal: há marca e texto para leitor de tela.
export function slotFlag(fit, tier) {
  if (!fit || fit.natural || tier === 'fit') return null;
  if (tier === 'none') return { level: 'bad', mark: '!', label: 'sem aptidão nesta posição' };
  return { level: 'warn', mark: '~', label: tier === 'sub' ? 'aptidão parcial' : 'fora da posição principal' };
}
