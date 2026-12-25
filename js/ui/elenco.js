// .160 Pacote 5 fatia 3: aba Elenco (grade, favoritas, estado vazio,
// swipe, speed dial, remover com desfazer e importacao de print com
// conferencia editavel) extraida de js/app.js sem mudar comportamento.
// Ficha, comparador, backup e info-sheets ficam no app.js (acionados
// de varias telas) e entram injetados. OCR: engine/print-reader.js e
// engine/squad-import.js intocados, so importados.
// Interface: initElenco({ query, state, storage, cardHTML, visibleCards,
// catalogCard, findCard, pilotByArtId, render, renderLineup,
// getRenderTools, saveLineup, setView, showToast, toggleCompare,
// EMPTY_ICONS }) -> { renderSquad, removeFromElenco, syncSpeedDial,
// startPrintImport }. state expoe getters/setters do estado do app.js
// (reatribuido no boot/refresh); nao importa app.js (sem ciclo).
import { storage as defaultStorage } from '../../engine/storage.js';
import { searchCatalog, addToSquad, removeFromSquad } from '../../engine/catalog.js';
import { FORMATIONS, assignBest, evaluateFormations } from '../../engine/coach.js';
import { matchPrintText, planPrintImport, pruneLineup, parsePosOverallPairs, matchPosOverallSlots, pairOcrWords, formatOcrDiagnostic, summarizePrintItems } from '../../engine/squad-import.js';
import { findBadgeGroups, voteBadgeGroups, badgeCropRects, yellowMask, whiteMask, WHITE_THRESHOLDS, YELLOW_THRESHOLDS, parseBadgeOcr, resolveBadgeVotes, missingStarterSlot, signatureFromPixels, matchPrintMemory } from '../../engine/print-reader.js';
import { TYPE_PT, POS_PT } from '../textos.js';
import { esc, swipeAction, printStep, speedDialVisible } from '../util.js';

export function initElenco({ query = s => document.querySelector(s), state, storage = defaultStorage, cardHTML, visibleCards, catalogCard, findCard, pilotByArtId, render, renderLineup, getRenderTools, saveLineup, setView, showToast, toggleCompare, EMPTY_ICONS }) {
  const $ = query;
  const renderTools = () => getRenderTools()();
  function renderSquad() {
  const added = state.squadRows.map(row => catalogCard(row));
  const favCards = state.favorites.map(id => findCard(id)).filter(Boolean);
  const favHost = $('#favorites');
  if (favHost) favHost.innerHTML = favCards.length
    ? `<div class="rail-head"><h2>★ Favoritas</h2><span>${favCards.length}</span></div><div class="grid">${favCards.map(cardHTML).join('')}</div>` : '';
  const squadSeen = new Set();
  $('#squad').innerHTML = [...visibleCards(), ...added]
    .filter(c => !squadSeen.has(c.card_id) && squadSeen.add(c.card_id))
    .sort((a, b) => (b.overall_max_confirmed || 0) - (a.overall_max_confirmed || 0))
    .map((c, i) => `<div class="squad-cell" data-squad-cell="${esc(c.card_id)}"><span class="swipe-actions" aria-hidden="true"><button type="button" tabindex="-1" class="swipe-compare" data-swipe-compare="${esc(c.card_id)}">Comparar</button><button type="button" tabindex="-1" class="swipe-remove" data-swipe-remove="${esc(c.card_id)}">Remover</button></span>${cardHTML(c, i)}<button type="button" class="squad-remove" data-remove-squad="${esc(c.card_id)}" aria-label="Remover ${esc(c.player_name)} do elenco">✕</button></div>`).join('')
    || `<div class="empty-state empty-elenco" role="status"><span class="empty-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${EMPTY_ICONS.elenco}</svg></span><b>Elenco vazio</b><p>Importe o print do seu time ou busque uma carta no catálogo.</p><div class="empty-actions"><label class="btn primary" for="print-import">Importar print</label><button type="button" class="btn" data-empty-search>Buscar carta</button></div></div>`;
  }
// ---- Remover do elenco + importar print do time (.109, pedido Eric) ----
// Remover vale para carta adicionada e para o elenco piloto (fica oculto,
// persistido em squad:removed, com Desfazer). Importar print: OCR roda no
// aparelho (Tesseract baixado so ao usar; a imagem nao sai do celular),
// casa nome+overall+posicao com o catalogo e abre conferencia editavel
// (titular/reserva/trocar/excluir) antes de salvar qualquer coisa.
async function removeFromElenco(c) {
  const snapshot = { removedPilot: [...state.removedPilot], squadRows: [...state.squadRows],
    lineup: state.lineup ? structuredClone(state.lineup) : null };
  const artId = c.external_refs?.efhub_id;
  if (state.cards.some(x => x.card_id === c.card_id) && !state.removedPilot.includes(c.card_id))
    state.removedPilot = [...removedPilot, c.card_id];
  if (artId) state.squadRows = removeFromSquad(state.squadRows, artId);
  if (state.lineup) state.lineup = pruneLineup(state.lineup, [c.card_id, artId ? 'cat_' + artId : '']);
  await storage.put('squad:removed', state.removedPilot);
  await storage.put('squad:added', state.squadRows);
  if (state.lineup) await storage.put('lineup:v1', state.lineup);
  state.selectedSlot = null;
  render(); renderLineup(); renderTools();
  const msg = $('#elenco-msg');
  if (msg) {
    msg.innerHTML = `${esc(c.player_name)} saiu do elenco. <button type="button" class="btn" id="elenco-undo">Desfazer</button>`;
    $('#elenco-undo')?.addEventListener('click', async () => {
      state.removedPilot = snapshot.removedPilot; state.squadRows = snapshot.squadRows; state.lineup = snapshot.lineup;
      await storage.put('squad:removed', state.removedPilot);
      await storage.put('squad:added', state.squadRows);
      if (state.lineup) await storage.put('lineup:v1', state.lineup);
      msg.textContent = ''; render(); renderLineup(); renderTools();
    });
  }
}
document.addEventListener('click', e => {
  if (e.target.closest?.('[data-empty-search]')) { setView('catalogo'); $('#search-toggle')?.click(); }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-remove-squad]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (b.dataset.armed) {
    const c = findCard(b.dataset.removeSquad);
    if (c) await removeFromElenco(c);
  } else {
    b.dataset.armed = '1'; b.textContent = 'Remover?'; b.classList.add('armed');
    setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = '✕'; b.classList.remove('armed'); } }, 3000);
  }
}, true);


// .131 Etapa 1 Swipe Actions no elenco: deslizar revela Comparar (direita)
// ou Remover (esquerda); nada apaga no gesto — Remover arma o mesmo 2o
// toque do ✕. Etapa 2 Pull to Refresh no catalogo (so no topo).
let squadSwipe = null, suppressCardClickUntil = 0;
document.addEventListener('touchstart', e => {
  const cell = e.target.closest?.('[data-squad-cell]');
  if (cell && e.touches.length === 1) {
    const t = e.touches[0];
    squadSwipe = { cell, x: t.clientX, y: t.clientY, dx: 0 };
  } else squadSwipe = null;
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!squadSwipe) return;
  const t = e.touches[0];
  squadSwipe.dx = t.clientX - squadSwipe.x;
  const dy = t.clientY - squadSwipe.y;
  if (Math.abs(squadSwipe.dx) > 12 && Math.abs(squadSwipe.dx) > Math.abs(dy) * 1.6) {
    const card = squadSwipe.cell.querySelector('.card');
    if (card) card.style.transform = `translateX(${Math.max(-96, Math.min(96, squadSwipe.dx))}px)`;
  }
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!squadSwipe) return;
  const { cell, dx } = squadSwipe;
  const t = e.changedTouches[0];
  const action = swipeAction(dx, t.clientY - squadSwipe.y);
  squadSwipe = null;
  const card = cell.querySelector('.card');
  if (card) card.style.transform = '';
  document.querySelectorAll('.squad-cell.swipe-open').forEach(x => { if (x !== cell) x.classList.remove('swipe-open', 'swipe-left', 'swipe-right'); });
  if (!action) { cell.classList.remove('swipe-open', 'swipe-left', 'swipe-right'); return; }
  suppressCardClickUntil = Date.now() + 400;
  cell.classList.add('swipe-open', action === 'remover' ? 'swipe-left' : 'swipe-right');
}, { passive: true });
document.addEventListener('click', e => {
  const cmp = e.target.closest?.('[data-swipe-compare]');
  if (cmp) { e.preventDefault(); e.stopPropagation(); toggleCompare(cmp.dataset.swipeCompare); showToast('Carta na comparação'); return; }
  const rem = e.target.closest?.('[data-swipe-remove]');
  if (rem) {
    e.preventDefault(); e.stopPropagation();
    // Mesmo contrato do ✕: 1o toque arma, 2o confirma. Nunca apaga direto.
    const x = rem.closest('[data-squad-cell]')?.querySelector('[data-remove-squad]');
    if (x) x.click();
    return;
  }
  if (Date.now() < suppressCardClickUntil && e.target.closest?.('[data-card]')) {
    e.preventDefault(); e.stopPropagation();
  }
}, true);
// .131 Etapa 6 Speed Dial do Elenco: + expande carta/print/backup.
// So aparece na aba Elenco (nao polui as outras); acoes reusam os
// controles que ja existem, sem duplicar fluxo.
function syncSpeedDial() {
  const dial = $('#speed-dial'); if (!dial) return;
  dial.hidden = !speedDialVisible(state.currentView, !!($('#sheet-host')?.innerHTML.trim() || $('#compare-host')?.querySelector('.compare-page'))) || !!state.printDraft;
  if (dial.hidden) dial.classList.remove('open');
}
document.addEventListener('click', e => {
  const dial = $('#speed-dial'); if (!dial) return;
  if (e.target.closest?.('#speed-dial-main')) {
    const open = dial.classList.toggle('open');
    $('#speed-dial-main').setAttribute('aria-expanded', String(open));
    return;
  }
  const act = e.target.closest?.('[data-dial]')?.dataset.dial;
  if (!act) { if (!e.target.closest?.('#speed-dial')) dial.classList.remove('open'); return; }
  dial.classList.remove('open');
  if (act === 'carta') setView('catalogo');
  else if (act === 'print') $('#print-import')?.click();
  else if (act === 'backup') $('#elenco-export')?.click();
});
let tesseractLoading = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tesseractLoading) tesseractLoading = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    sc.onload = () => window.Tesseract ? res(window.Tesseract) : rej(new Error('ocr'));
    sc.onerror = () => { tesseractLoading = null; rej(new Error('ocr')); };
    document.head.appendChild(sc);
  });
  return tesseractLoading;
}
// Print real da tela do time: carta sem nome, so posicao+overall+rosto.
// Recorta campo e reservas, AMPLIA (antes reduzia p/ 1600 e sumia tudo) e
// le com OCR esparso (psm 11) + whitelist; o texto inteiro vai pro
// casamento por nome quando o print tem nome (tela de elenco).
// Carrega respeitando a orientacao EXIF (createImageBitmap no iOS pode
// entregar o print deitado de lado: OCR le texto girado e da zero).
async function loadPrintImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    if (img.decode) await img.decode().catch(() => {});
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    canvas.getContext('2d').drawImage(img, 0, 0);
    return canvas;
  } finally { URL.revokeObjectURL(url); }
}
function cropCanvas(src, fx, fy, fw, fh, targetW, mode = 'mask') {
  const sx = Math.round(src.width * fx), sy = Math.round(src.height * fy);
  const sw = Math.max(1, Math.round(src.width * fw)), sh = Math.max(1, Math.round(src.height * fh));
  const scale = Math.min(5, Math.max(1, targetW / sw));
  const pad = mode === 'mask' ? 28 : 0;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(sw * scale) + pad * 2;
  canvas.height = Math.round(sh * scale) + pad * 2;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (mode === 'gray') ctx.filter = 'grayscale(1) contrast(1.5) brightness(1.1)';
  ctx.drawImage(src, sx, sy, sw, sh, pad, pad, canvas.width - pad * 2, canvas.height - pad * 2);
  if (mode === 'mask') badgeMaskCanvas(canvas);
  return canvas;
}
// Selo da carta: posicao branca + overall amarelo sobre fundo colorido.
// Mascara isola branco/amarelo e entrega texto preto em fundo branco,
// que e o que o Tesseract le bem; foto/rosto/gramado somem.
function badgeMaskCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const white = Math.min(r, g, b) > 190 && Math.max(r, g, b) - Math.min(r, g, b) < 55;
    const yellow = r > 175 && g > 150 && b < 120 && r - b > 70 && g - b > 45;
    const v = white || yellow ? 0 : 255;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
// Reservas: grade fixa 2x6 na direita da tela do time. Recorte por carta
// (so o selo, canto superior esquerdo) ampliado le muito melhor que a
// coluna inteira de uma vez.
function benchCellCrops(src) {
  const cells = [];
  for (let row = 0; row < 6; row++) for (let col = 0; col < 2; col++) {
    cells.push(cropCanvas(src, 0.786 + col * 0.064, 0.025 + row * 0.1615,
      0.046, 0.105, 560, 'mask'));
  }
  return cells;
}
function rotateCanvas(src, deg) {
  const canvas = document.createElement('canvas');
  canvas.width = src.height; canvas.height = src.width;
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(deg * Math.PI / 180);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return canvas;
}
async function ocrPrint(file, onProgress) {
  const emit = (stage, pct, detail = '') => { try { onProgress?.({ stage, pct, detail }); } catch {} };
  emit('Preparando a imagem do print', 4, 'abrindo a foto neste aparelho');
  const src = await loadPrintImage(file);
  emit('Carregando o leitor de print', 8, `imagem ${src.width}×${src.height} · primeira vez baixa o leitor, depois fica no aparelho`);
  const Tesseract = await loadTesseract();
  let worker = null, workerError = '';
  try {
    worker = await Tesseract.createWorker('eng');
  } catch (e) { worker = null; workerError = String(e?.message || e || 'worker'); }
  emit('Leitor pronto', 12, worker ? 'lendo selo por selo (posição + overall)' : 'leitor avançado falhou — usando o simples, pode ler menos');
  const passes = [];
  const read = async (label, canvas, psm = '11', whitelist = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') => {
    emit(`Lendo ${label}`, 55, 'passada extra de conferência');
    let data;
    if (worker) {
      await worker.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: whitelist });
      ({ data } = await worker.recognize(canvas));
    } else {
      ({ data } = await Tesseract.recognize(canvas, 'eng'));
    }
    const byWords = pairOcrWords(data.words || []);
    const byText = parsePosOverallPairs(data.text || '');
    const pairs = byWords.length >= byText.length ? byWords : byText;
    passes.push({ label, pairs: pairs.length, raw: data.text || '' });
    emit(`Lendo ${label}`, 60, `${pairs.length} vaga(s) nesta passada`);
    return { text: data.text || '', pairs };
  };
  const scanLandscape = async (img, tag) => {
    const pitchMask = await read(`campo ${tag} mascara`, cropCanvas(img, 0.20, 0, 0.60, 1, 2400, 'mask'));
    let pitch = pitchMask;
    if (pitch.pairs.length < 8) {
      const pitchColor = await read(`campo ${tag} cor`, cropCanvas(img, 0.20, 0, 0.60, 1, 2400, 'color'));
      if (pitchColor.pairs.length > pitch.pairs.length) pitch = pitchColor;
    }
    if (pitch.pairs.length < 8) {
      const halves = [];
      for (const fy of [0, 0.48]) {
        const h = await read(`campo ${tag} metade ${fy ? 'baixo' : 'cima'}`,
          cropCanvas(img, 0.20, fy, 0.60, 0.52, 2400, 'mask'));
        halves.push(...h.pairs);
      }
      if (halves.length > pitch.pairs.length) pitch = { text: pitch.text, pairs: halves };
    }
    const benchMask = await read(`reservas ${tag} mascara`, cropCanvas(img, 0.785, 0, 0.215, 1, 1500, 'mask'));
    let bench = benchMask;
    if (bench.pairs.length < 10) {
      const cells = [];
      const crops = benchCellCrops(img);
      for (let i = 0; i < crops.length; i++) {
        const c = await read(`reserva ${tag} carta ${i + 1}`, crops[i], '6');
        if (c.pairs.length) cells.push(c.pairs[0]);
      }
      if (cells.length > bench.pairs.length) bench = { text: bench.text, pairs: cells };
    }
    return {
      text: pitch.text + '\n' + bench.text,
      pairs: [...pitch.pairs.slice(0, 11).map(p2 => ({ ...p2, role: 'titular' })),
              ...bench.pairs.slice(0, 12).map(p2 => ({ ...p2, role: 'reserva' }))],
    };
  };
  // Leitor por selo (.112): acha cada selo pela mascara do amarelo
  // (votacao entre limiares) e le um recorte ampliado 3x por vez
  // (numero psm 7 so digitos, posicao psm 7 so letras). Mandar a tela
  // inteira pro OCR esparso achava 5/23 no print real; por selo, 21/23.
  const maskCrop = (mask, rect) => {
    const x0 = Math.max(0, rect.x0), y0 = Math.max(0, rect.y0);
    const x1 = Math.min(src.width, rect.x1), y1 = Math.min(src.height, rect.y1);
    const scale = 3, pad = 30;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, x1 - x0) * scale + pad * 2;
    canvas.height = Math.max(1, y1 - y0) * scale + pad * 2;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++)
      if (mask[y * src.width + x])
        ctx.fillRect(pad + (x - x0) * scale, pad + (y - y0) * scale, scale, scale);
    return canvas;
  };
  const readBadge = async (canvas, whitelist) => {
    if (worker) {
      await worker.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: whitelist });
      const { data } = await worker.recognize(canvas);
      return data.text || '';
    }
    const { data } = await Tesseract.recognize(canvas, 'eng');
    return data.text || '';
  };
  const scanBadges = async () => {
    emit('Achando os selos das cartas', 16, 'procurando posição + overall amarelo de cada carta');
    const pixels = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
    const vagas = voteBadgeGroups(findBadgeGroups(pixels, src.width, src.height), src.width, src.height);
    passes.push({ label: 'selos achados (votacao)', pairs: vagas.length, raw: vagas.map(v => v.role[0] + v.votes).join(' ') });
    emit('Achando os selos das cartas', 20, vagas.length >= 5
      ? `${vagas.length} selo(s) achado(s) — agora leio um por um`
      : `só ${vagas.length} selo(s) achado(s) — vou tentar o campo inteiro`);
    if (vagas.length < 5) return null;
    const whiteByThr = WHITE_THRESHOLDS.map(t => whiteMask(pixels, src.width, src.height, t));
    const yellowByThr = new Map();
    const yellow = thr => {
      if (!yellowByThr.has(thr)) yellowByThr.set(thr, yellowMask(pixels, src.width, src.height, YELLOW_THRESHOLDS[thr]));
      return yellowByThr.get(thr);
    };
    const pairs = [];
    for (let i = 0; i < vagas.length; i++) {
      const vaga = vagas[i], rects = badgeCropRects(vaga.box);
      emit(`Lendo vaga ${i + 1} de ${vagas.length}`, 20 + Math.round(65 * i / vagas.length),
        `${vaga.role === 'reserva' ? 'reserva' : 'titular'} — posição e overall do selo`);
      let posText = '';
      // Vota entre limiares sem estourar o tempo no aparelho: le de novo
      // com outro limiar se a 1a leitura falhar, se a vaga teve poucos
      // votos de deteccao ou se as leituras discordarem (desempate).
      const thrOrder = [...vaga.thresholds].sort((a, b) => Math.abs(a - 4) - Math.abs(b - 4));
      const readings = [];
      for (let vi = 0; vi < thrOrder.slice(0, 3).length; vi++) {
        const thr = thrOrder[vi];
        // E2: posicao relida a cada limiar do branco e votada junto
        // com o overall (antes: 1 leitura, 1 limiar, vaga descartada).
        posText = await readBadge(maskCrop(whiteByThr[vi % whiteByThr.length], rects.position), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
        const numText = await readBadge(maskCrop(yellow(thr), rects.number), '0123456789');
        const reading = parseBadgeOcr(numText, posText);
        if (reading) readings.push(reading);
        const resolved = resolveBadgeVotes(readings);
        if (resolved && !resolved.overallDoubt.length && !resolved.posDoubt.length && (readings.length >= 2 || vaga.votes >= 5)) break;
        if (readings.length >= 2 && resolved && !resolved.overallDoubt.length && !resolved.posDoubt.length) break;
      }
      const resolved = resolveBadgeVotes(readings);
      passes.push({ label: `selo ${i + 1} ${vaga.role}`, pairs: resolved ? 1 : 0,
        raw: resolved ? `${resolved.pos} ${resolved.overall ?? 'a confirmar'}` : `pos="${posText.trim()}" sem leitura valida` });
      emit(`Lendo vaga ${i + 1} de ${vagas.length}`, 20 + Math.round(65 * (i + 1) / vagas.length),
        resolved
          ? `li ${resolved.pos ? (POS_PT[resolved.pos] || resolved.pos) : 'posição a confirmar'} ${resolved.overall ?? 'overall a confirmar'}${resolved.posDoubt.length ? ' · posição em dúvida' : ''}${resolved.overallDoubt.length ? ' · overall em dúvida' : ''}`
          : 'não li esta vaga — ela vai para você escolher na conferência');
      if (!resolved) continue;
      pairs.push({ ...resolved, role: vaga.role, x: vaga.x, y: vaga.y,
        sig: signatureFromPixels(pixels, src.width, src.height, rects.face) });
    }
    return pairs.length >= 5 ? { text: '', pairs } : null;
  };
  let result = { text: '', pairs: [] };
  try {
    emit('Conferindo o formato do print', 14, src.width > src.height * 1.3 ? 'print deitado (tela do time)' : 'print em pé — lendo a imagem inteira');
    if (src.width > src.height * 1.3) {
      result = await scanBadges() || await scanLandscape(src, 'deitado');
    } else {
      const whole = await read('imagem inteira mascara', cropCanvas(src, 0, 0, 1, 1, 2200, 'mask'));
      result = { text: whole.text, pairs: whole.pairs.map(p2 => ({ ...p2, role: 'titular' })) };
      if (result.pairs.length < 5) {
        // Print deitado salvo em pe (EXIF): tenta os dois giros.
        for (const deg of [90, -90]) {
          const turned = await scanLandscape(rotateCanvas(src, deg), `girado ${deg}`);
          if (turned.pairs.length > result.pairs.length) result = turned;
          if (result.pairs.length >= 11) break;
        }
      }
    }
    if (result.pairs.length < 11) {
      emit('Procurando nomes das cartas', 90, `li ${result.pairs.length} vaga(s) — passada extra pelos nomes`);
      const names = await read('nomes imagem inteira', cropCanvas(src, 0, 0, 1, 1, 2400, 'color'), '11', '');
      result.text += '\n' + names.text;
    }
  } finally {
    if (worker) await worker.terminate().catch(() => {});
  }
  emit('Leitura terminada', 100, `${result.pairs.length} vaga(s) lida(s) — casando com o catálogo`);
  const diagnostic = formatOcrDiagnostic({
    version: window.__efBaseVersion || '', width: src.width, height: src.height,
    passes, pairs: result.pairs.length,
    error: workerError ? 'leitor avancado falhou (' + workerError + '), usei o simples' : '',
  });
  return { ...result, diagnostic };
}
// .129: resumo em linguagem clara do que a leitura entregou/falhou.
function printSummaryText(sum) {
  if (!sum) return '';
  const parts = []; parts.push(`✓ ${sum.chosen}`); parts.push(`? ${sum.pending}`);
  if (sum.posDoubt || sum.overallDoubt) parts.push(`dúvida ${sum.posDoubt + sum.overallDoubt}`);
  if (sum.noCandidate) parts.push(`sem candidato ${sum.noCandidate}`);
  if (sum.missing) parts.push(`não lida ${sum.missing}`);
  return parts.join(' · ');
}
function renderPrintDraft() {
  const host = $('#print-host'); if (!host) return;
  if (!state.printDraft) { host.innerHTML = ''; syncSpeedDial(); return; }
  const d = state.printDraft;
  const plan = planPrintImport(d.items);
  const inDraft = new Set(d.items.filter(x => x.row).map(x => x.row[0]));
  const results = d.query.trim() && state.catalogRows
    ? searchCatalog(state.catalogRows, d.query, { limit: 24 }).page.filter(r => !inDraft.has(r[0])).slice(0, 8) : [];
  const step = printStep(d); syncSpeedDial();
  host.innerHTML = `<section class="print-import" aria-label="Conferir time do print">
    <h3>Conferir print</h3>
    <ol class="print-stepper" aria-label="Etapas da importação">${['Ler','Conferir','Salvar'].map((label, i) =>
      `<li class="${i < step ? 'done' : i === step ? 'current' : ''}" ${i === step ? 'aria-current="step"' : ''}><span>${i < step ? '✓' : i + 1}</span>${label}</li>`).join('')}</ol>
    ${d.previewUrl ? `<img class="print-preview" src="${d.previewUrl}" alt="Print do time enviado">` : ''}
    ${d.reading ? `<p class="hint" role="status">${esc(d.status)}</p>` : ''}
    ${d.reading && d.progress ? `<div class="print-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${d.progress.pct}" aria-label="Progresso da leitura do print">
      <div class="print-progress-head"><b>${esc(d.progress.stage)}</b><span>${d.progress.pct}%</span></div>
      <div class="print-progress-track"><i style="--pct:${d.progress.pct}"></i></div>
      <div class="bar-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      ${d.progress.detail ? `<p class="hint">${esc(d.progress.detail)}</p>` : ''}
      ${d.progress.log?.length ? `<ol class="print-progress-log">${d.progress.log.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
      <p class="hint">No aparelho · imagem não sai do celular</p>
    </div>` : ''}
    ${!d.reading && d.summary ? `<p class="print-summary" role="status">${esc(printSummaryText(d.summary))}</p>` : ''}
    ${d.diagnostic ? `<details class="print-diagnostic"><summary>Diagnóstico</summary><pre>${esc(d.diagnostic)}</pre></details>` : ''}
    <div class="print-list">
      ${d.items.map((x, i) => x.row ? `<div class="print-row">
        <img src="https://boooost.jp/img/p/${esc(x.row[0])}.webp" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">
        <span class="print-main"><b>${esc(x.row[1])}</b>
        <small>${esc(POS_PT[x.row[2]] || x.row[2])} · Máx ${x.row[4]}${x.printedOverall ? ' · no print ' + x.printedOverall : ''} · ${esc(TYPE_PT[x.row[3]] || x.row[3])}${x.fromMemory ? ' · reconhecida da sua confirmação anterior' : ''}</small></span>
        <span class="print-role" role="group" aria-label="Papel de ${esc(x.row[1])}">
          <button type="button" data-print-role="${i}:titular" class="${x.role !== 'reserva' ? 'active' : ''}">Titular</button>
          <button type="button" data-print-role="${i}:reserva" class="${x.role === 'reserva' ? 'active' : ''}">Reserva</button>
        </span>
        <button type="button" class="btn" data-print-swap="${i}">Trocar</button>
        <button type="button" class="btn danger" data-print-del="${i}" aria-label="Excluir ${esc(x.row[1])}">✕</button>
      </div>` : `<div class="print-row print-slot">
        <span class="print-main"><span class="print-slot-head"><b>${x.slot.pos ? esc(POS_PT[x.slot.pos] || x.slot.pos) : 'Vaga'}</b><strong>${x.slot.overall ?? '?'}</strong><span class="print-face-chip" title="Toque na carta com o mesmo rosto" aria-label="Toque na carta com o mesmo rosto">◉ rosto</span>${x.slot.missing ? '<span class="print-face-chip warn">não lida</span>' : ''}${x.slot.overallDoubt?.length ? `<span class="print-face-chip warn">${x.slot.overallDoubt.join('/') }?</span>` : ''}${x.slot.posDoubt?.length ? `<span class="print-face-chip warn">${x.slot.posDoubt.map(p => POS_PT[p] || p).join('/') }?</span>` : ''}</span>
        <label class="print-pos-label"><span class="sr-only">Posição lida</span>
          <select data-print-pos="${i}" aria-label="Trocar posição lida da vaga">
            ${x.slot.pos ? '' : '<option value="" selected>escolha a posição</option>'}
            ${Object.entries(POS_PT).map(([id, pt]) => `<option value="${id}" ${x.slot.pos === id ? 'selected' : ''}>${pt}</option>`).join('')}
          </select></label></span>
        <span class="print-role" role="group" aria-label="Papel da vaga">
          <button type="button" data-print-role="${i}:titular" class="${x.role !== 'reserva' ? 'active' : ''}">Titular</button>
          <button type="button" data-print-role="${i}:reserva" class="${x.role === 'reserva' ? 'active' : ''}">Reserva</button>
        </span>
        <button type="button" class="btn" data-print-swap="${i}">Buscar</button>
        <button type="button" class="btn danger" data-print-del="${i}" aria-label="Excluir vaga">✕</button>
        <span class="print-cands">${x.slot.candidates.filter(r => !inDraft.has(r[0])).map(r => `<button type="button" class="print-cand" data-print-pick="${i}:${esc(r[0])}">
          <img src="https://boooost.jp/img/p/${esc(r[0])}.webp" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">
          <span>${esc(r[1])}</span><small>${esc(POS_PT[r[2]] || r[2])} · Máx ${r[4]}</small></button>`).join('')
          || '<small>Sem candidato — busque abaixo.</small>'}</span>
      </div>`).join('') || '<p class="hint">Nenhuma carta — busque abaixo.</p>'}
    </div>
    <label class="print-search-label">${d.swapIndex != null ? 'Trocar por' : 'Buscar carta'}
      <input id="print-search" type="search" placeholder="Nome do jogador…" value="${esc(d.query)}" aria-label="Buscar carta para o time do print" ${d.reading ? 'disabled' : ''}></label>
    <div class="print-results">${results.map(r => `<button type="button" class="row-card" data-print-add="${esc(r[0])}">
      <img class="row-art" src="https://boooost.jp/img/p/${esc(r[0])}.webp" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">
      <span class="row-main"><strong>${esc(r[1])}</strong><small>${esc(POS_PT[r[2]] || r[2])} · ${esc(TYPE_PT[r[3]] || r[3])}</small></span>
      <span class="row-ovr-pill">${r[4]} OVR</span></button>`).join('')}</div>
    <div class="actions">
      <button type="button" class="btn primary liquid" id="print-confirm" ${d.items.some(x => x.row) ? '' : 'disabled'}>
        Adicionar ao elenco — ${plan.starters.length} titulares + ${plan.bench.length} reservas</button>
      <button type="button" class="btn" id="print-cancel">Cancelar</button>
    </div>
    <p class="hint">Nada salvo até confirmar.</p>
  </section>`;
  host.querySelectorAll('[data-print-pick]').forEach(b => b.addEventListener('click', () => {
    const [i, id] = b.dataset.printPick.split(':');
    const item = d.items[Number(i)];
    const row = item?.slot?.candidates.find(r => r[0] === id);
    if (item && row) { item.row = row; item.printedOverall = item.slot.overall; renderPrintDraft(); }
  }));
  host.querySelectorAll('[data-print-pos]').forEach(sel => sel.addEventListener('change', () => {
    const item = d.items[Number(sel.dataset.printPos)];
    if (!item?.slot) return;
    item.slot = matchPosOverallSlots(state.catalogRows || [], [{ ...item.slot, pos: sel.value }], { excludeIds: d.items.filter(x => x.row).map(x => x.row[0]) })[0];
    renderPrintDraft();
  }));
  host.querySelectorAll('[data-print-role]').forEach(b => b.addEventListener('click', () => {
    const [i, role] = b.dataset.printRole.split(':');
    d.items[Number(i)].role = role; renderPrintDraft();
  }));
  host.querySelectorAll('[data-print-del]').forEach(b => b.addEventListener('click', () => {
    d.items.splice(Number(b.dataset.printDel), 1); d.swapIndex = null; renderPrintDraft();
  }));
  host.querySelectorAll('[data-print-swap]').forEach(b => b.addEventListener('click', () => {
    d.swapIndex = Number(b.dataset.printSwap); d.query = ''; renderPrintDraft();
    $('#print-search')?.focus();
  }));
  host.querySelectorAll('[data-print-add]').forEach(b => b.addEventListener('click', () => {
    const row = (state.catalogRows || []).find(r => r[0] === b.dataset.printAdd);
    if (!row) return;
    if (d.swapIndex != null && d.items[d.swapIndex]) {
      d.items[d.swapIndex] = { ...d.items[d.swapIndex], row, printedOverall: null };
      d.swapIndex = null;
    } else {
      d.items.push({ row, role: d.items.filter(x => x.role !== 'reserva').length < 11 ? 'titular' : 'reserva', printedOverall: null });
    }
    d.query = ''; renderPrintDraft();
  }));
  const search = $('#print-search');
  if (search) search.addEventListener('input', () => {
    d.query = search.value;
    const pos = search.selectionStart;
    renderPrintDraft();
    const again = $('#print-search');
    if (again) { again.focus(); again.setSelectionRange(pos, pos); }
  });
  $('#print-cancel')?.addEventListener('click', () => {
    if (d.previewUrl) URL.revokeObjectURL(d.previewUrl);
    state.printDraft = null; renderPrintDraft();
  });
  $('#print-confirm')?.addEventListener('click', confirmPrintImport);
}
async function confirmPrintImport() {
  const d = state.printDraft; if (!d) return;
  const plan = planPrintImport(d.items);
  const pilotByArt = pilotByArtId();
  for (const item of [...plan.starters, ...plan.bench]) {
    const pilot = pilotByArt.get(item.row[0]);
    if (pilot) {
      // Carta do piloto: volta ao elenco em vez de duplicar.
      state.removedPilot = state.removedPilot.filter(id => id !== pilot.card_id);
      state.squadRows = removeFromSquad(state.squadRows, item.row[0]);
    } else {
      state.squadRows = addToSquad(state.squadRows, item.row);
    }
  }
  await storage.put('squad:added', state.squadRows);
  await storage.put('squad:removed', state.removedPilot);
  // Memoria das confirmacoes: assinatura rosto+fundo -> carta confirmada.
  const learned = d.items.filter(x => x.row && x.sig)
    .map(x => ({ sig: x.sig, cardId: x.row[0] }));
  if (learned.length) {
    const byId = new Map(state.printMemory.map(m => [m.cardId, m]));
    for (const m of learned) byId.set(m.cardId, m);
    state.printMemory = [...byId.values()].slice(-200);
    await storage.put('print-memory:v1', state.printMemory);
  }
  squadDetailsLoaded = false;
  let mounted = false;
  if (plan.starters.length === 11) {
    const starterCards = plan.starters.map(x => catalogCard(x.row));
    const formation = d.formation && FORMATIONS[d.formation]
      ? d.formation : evaluateFormations(starterCards)[0].formation;
    const prev = state.lineup ? structuredClone({ formation: state.lineup.formation, slots: state.lineup.slots }) : null;
    state.lineup = { ...lineupFromAssignment(assignBest(starterCards, formation)), prev };
    state.selectedSlot = null;
    await saveLineup();
    mounted = true;
  }
  if (d.previewUrl) URL.revokeObjectURL(d.previewUrl);
  state.printDraft = null; renderPrintDraft();
  render(); renderLineup(); renderTools();
  const msg = $('#elenco-msg');
  if (msg) msg.textContent = `Time importado ✓ ${plan.starters.length} titulares + ${plan.bench.length} reservas no elenco${mounted ? ' e escalação montada no Time' : ''}.`;
  showToast(`Time importado: ${plan.starters.length} titulares + ${plan.bench.length} reservas`);
  if (mounted) setView('time');
}
async function startPrintImport(file) {
  if (!file) return;
  state.printDraft = { items: [], previewUrl: URL.createObjectURL(file), query: '', swapIndex: null,
    formation: null, diagnostic: '', reading: true, summary: null,
    progress: { stage: 'Preparando a imagem do print', pct: 2, detail: '', log: ['Preparando a imagem do print'] },
    status: 'Lendo o print neste aparelho, etapa por etapa…' };
  const draft = state.printDraft;
  renderPrintDraft();
  $('#print-host')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  try {
    if (!state.catalogRows) throw new Error('catalogo');
    const { text, pairs, diagnostic } = await ocrPrint(file, prog => {
      if (state.printDraft !== draft) return;
      const log = draft.progress?.log || [];
      if (prog.stage && log[log.length - 1] !== prog.stage) log.push(prog.stage);
      draft.progress = { ...prog, log: log.slice(-8) };
      draft.status = prog.stage + (prog.detail ? ' — ' + prog.detail : '');
      renderPrintDraft();
    });
    if (state.printDraft !== draft) return; // cancelou durante a leitura
    draft.diagnostic = diagnostic;
    draft.progress = { stage: 'Casando com o catálogo', pct: 100,
      detail: 'posição + overall × cartas do catálogo', log: [...(draft.progress?.log || []), 'Casando com o catálogo'].slice(-8) };
    draft.status = 'Casando com o catálogo — posição + overall de cada vaga…';
    renderPrintDraft();
    const hits = matchPrintText(state.catalogRows, text);
    const formationMatch = text.match(/\b[3-5]-\d-\d(?:-\d)?\b/);
    draft.formation = formationMatch && FORMATIONS[formationMatch[0]] ? formationMatch[0] : null;
    if (hits.length >= 5) {
      draft.items = hits.map((h, i) => ({ row: h.row, printedOverall: h.printedOverall,
        role: i < 11 ? 'titular' : 'reserva' }));
      draft.status = `${hits.length} carta(s) reconhecida(s) pelo nome${draft.formation ? ' · formação ' + draft.formation : ''}. Confira nome, versão e papel — a leitura pode errar.`;
    } else if (pairs.length) {
      const missing = missingStarterSlot(pairs);
      const allPairs = missing ? [...pairs, missing] : pairs;
      const slots = matchPosOverallSlots(state.catalogRows, allPairs);
      draft.items = slots.map((slot, i) => {
        const sig = allPairs[i].sig || null;
        const remembered = sig ? matchPrintMemory(sig, state.printMemory) : null;
        const row = remembered ? (state.catalogRows || []).find(r => r[0] === remembered.cardId) : null;
        return { row: row || null, slot, sig, fromMemory: !!row,
          printedOverall: slot.overall, role: allPairs[i].role };
      });
      const tit = pairs.filter(p2 => p2.role !== 'reserva').length;
      draft.status = `Li ${pairs.length} vaga(s) do print (${tit} titulares + ${pairs.length - tit} reservas) pela posição e overall — nesse print a carta não tem nome, então toque na carta com o mesmo rosto em cada vaga.`;
    } else {
      draft.items = [];
      draft.status = 'Não reconheci nenhuma vaga neste print. O diagnóstico abaixo mostra o que cada passada leu — me mande print dele, ou monte pela busca manual.';
    }
    draft.summary = summarizePrintItems(draft.items);
  } catch (e) {
    if (state.printDraft !== draft) return;
    const stage = draft.progress?.stage || 'leitura do print';
    const reason = e?.message === 'catalogo'
      ? 'o catálogo ainda não carregou — espere a tela inicial terminar e tente de novo'
      : e?.message === 'ocr'
        ? 'não consegui baixar o leitor (sem internet na primeira leitura?) — conecte uma vez e tente de novo'
        : 'a imagem não abriu ou o leitor falhou neste aparelho';
    draft.diagnostic = formatOcrDiagnostic({ version: window.__efBaseVersion || '', pairs: 0,
      passes: [], error: `etapa "${stage}": ${String(e?.message || e || 'desconhecido')}` });
    draft.status = `Falhou na etapa “${stage}”: ${reason}. Nada foi salvo — a busca manual abaixo funciona igual.`;
    draft.summary = summarizePrintItems(draft.items);
  }
  draft.reading = false;
  renderPrintDraft();
}
  return { renderSquad, removeFromElenco, syncSpeedDial, startPrintImport };
}
