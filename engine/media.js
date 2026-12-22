// Moldura procedural por raridade: zero imagem protegida no repo.
export const RARITY_CLASS = {
  epic: 'frame-epic', big_time: 'frame-big-time', show_time: 'frame-show-time',
  highlight: 'frame-highlight', trending: 'frame-trending', standard: 'frame-standard',
  ballon_dor: 'frame-ballon-dor'
};
export const frameClass = (cardType) => RARITY_CLASS[cardType] || 'frame-standard';
