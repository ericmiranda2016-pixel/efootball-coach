const rep = (n, h) => Array.from({ length: n }, (_, i) => h(i)).join('');
const SPOTS = [[36,7],[64,7],[18,26],[82,26],[39,47],[61,47],[13,72],[36,74],[64,74],[87,72],[50,90]];
const KINDS = {
  row: n => rep(n, () => '<div class="sk-row"><i class="sk sk-avatar"></i><span><i class="sk sk-line"></i><i class="sk sk-line sk-short"></i></span><i class="sk sk-pill"></i></div>'),
  pitch: () => '<div class="sk-pitch">' + SPOTS.map(([x, y]) => `<i class="sk sk-slot" style="left:${x}%;top:${y}%"></i>`).join('') + '</div>',
  ficha: () => '<div class="sk-ficha"><i class="sk sk-art"></i><i class="sk sk-line"></i><i class="sk sk-line sk-short"></i>' + rep(6, () => '<i class="sk sk-attr"></i>') + '</div>',
};
export const skeleton = (kind, n = 4, label = 'Carregando…') =>
  `<div class="sk-wrap" role="status" aria-label="${label}" aria-busy="true">${(KINDS[kind] || KINDS.row)(n)}</div>`;
