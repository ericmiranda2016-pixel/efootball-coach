// Arte automática pela fonte, sem imagem commitada no repo público.
// Padrão verificado em 22/12/2026: boooost.jp/img/p/{card_id}.webp
// respondeu HTTP 200 image/webp para as 6 cartas identificadas do elenco.
// efootballhub.net redireciona para efhub.com e o padrão antigo de
// /images/efootball24/players/{id}_l.webp responde 404 no domínio novo.
export const RARITY_CLASS = {
  epic: 'frame-epic', big_time: 'frame-big-time', show_time: 'frame-show-time',
  highlight: 'frame-highlight', trending: 'frame-trending', standard: 'frame-standard',
  ballon_dor: 'frame-ballon-dor', featured: 'frame-featured', legendary: 'frame-legendary'
};
export const frameClass = (cardType) => RARITY_CLASS[cardType] || 'frame-standard';
export function artId(card) {
  const r = card?.external_refs || {};
  const id = r.efhub_id || r.efootbase_id || null;
  return id && /^[0-9]{4,}$/.test(String(id)) ? String(id) : null; // Standard tem ID curto (ex.: 133543), conferido 200 em 22/12/2026
}
export function artUrl(card) {
  const id = artId(card);
  return id ? `https://boooost.jp/img/p/${id}.webp` : null;
}
