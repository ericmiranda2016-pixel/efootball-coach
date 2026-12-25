// E3: roteiro de tela 390px sem ferramenta nova (node puro).
// Nao substitui a prova no iPhone: confere o que da para conferir
// sem navegador — viewport, 4 abas, trava de rolagem lateral,
// alvos de toque e ausencia de undefined/NaN no HTML inicial.
// Uso: node scripts/screen-check.mjs (sai != 0 se algo quebrar)
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const html = read('index.html'), css = read('css/app.css'), app = read('js/app.js');
const checks = [
  ['viewport 390px (width=device-width)', html.includes('width=device-width')],
  ['4 abas', (html.match(/data-view=/g) || []).length === 4],
  ['overflow-x travado', /overflow-x:\s*(hidden|clip)/.test(css)],
  ['alvo de toque >= 44px (token)', css.includes('--tap-min:44px')],
  ['sem undefined/NaN no HTML', !/undefined|NaN/.test(html)],
  ['sem largura fixa > 390px no CSS', ![...css.matchAll(/(?:^|[;{])\s*width:\s*(\d+)px/g)].some(m => +m[1] > 390)],
  ['dock nao cobre o fim (padding-bottom)', /padding-bottom:\s*(8[4-9]|9\d|\d{3,})px/.test(css)],
  ['app.js importa textos.js (E5)', app.includes("from './textos.js'")],
  ['zoom livre (sem maximum-scale/user-scalable=no)', !/maximum-scale|user-scalable=no/.test(html)],
  // .145 larguras 320/390/768/1280: fluido conferido no CSS
  ['320px: breakpoint estreito', css.includes('@media (max-width:360px)')],
  ['390px: clamp fluido', css.includes('clamp(')],
  ['768px: breakpoint tablet', css.includes('@media (min-width:768px)')],
  ['1280px: desktop contido 1120', css.includes('@media (min-width:1024px)') && css.includes('max-width:min(1120px')],
  ['container queries', css.includes('@container')],
  ['dock clearance fluido', css.includes('--dock-clear')],
];
let fail = 0;
for (const [name, ok] of checks) { console.log((ok ? 'ok  ' : 'FALHA') + ' ' + name); if (!ok) fail++; }
console.log(fail ? `${fail} falha(s) em 390px` : 'tela 390px: checks estaticos verdes (prova no aparelho pendente)');
process.exit(fail ? 1 : 0);
