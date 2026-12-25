// .158 Pacote 5 fatia 1: Pull to Refresh minimalista (.154) extraido de
// js/app.js sem mudar comportamento. Slot proprio abaixo do header
// (height 0->48px), spinner fino girando com o dedo; sem bolinha nem
// pilula sobre o titulo. Limiar 72px e bloqueios iguais aos da .148.
// Interface minima: initPullRefresh({ query }) — query injetado pelo
// app.js (padrao document.querySelector); nao importa app.js (sem ciclo).
import { pullRefresh, pullProgress } from '../util.js';

export function initPullRefresh({ query = s => document.querySelector(s) } = {}) {
  const $ = query;
  let pullStart = null, pulling = false, pullArmed = false, pullRefreshing = false;
  const pullBlocked = t => !t?.closest ||
    t.closest('input,select,textarea,.rail,#chips,.pitch,.ficha-page,.manager-layer,.impeto-sheet,.compare-page,#tabs,.aparencia-sheet') ||
    document.querySelector('.aparencia[open]') ||
    $('#sheet-host')?.innerHTML.trim() || $('#compare-host')?.innerHTML.trim();
  function pullReset(slot) {
    if (!slot) return;
    slot.style.height = '0px'; slot.classList.remove('is-armed', 'is-refreshing');
    slot.style.setProperty('--ptr-p', '0'); slot.style.setProperty('--ptr-rot', '0deg');
    slot.setAttribute('aria-label', '');
  }
  document.addEventListener('touchstart', e => {
    pullStart = (!pullRefreshing && window.scrollY <= 0 && e.touches.length === 1 && !pullBlocked(e.target))
      ? e.touches[0].clientY : null;
    pulling = false; pullArmed = false;
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (pullStart == null || pullRefreshing) return;
    const dy = e.touches[0].clientY - pullStart;
    const slot = $('#ptr-slot');
    if (!slot) return;
    if (dy <= 12) { if (pulling) { pulling = false; pullReset(slot); } return; }
    pulling = true;
    slot.style.height = Math.min(48, dy * 0.55).toFixed(1) + 'px';
    slot.style.setProperty('--ptr-p', String(pullProgress(dy)));
    slot.style.setProperty('--ptr-rot', `${Math.round(dy * 2.2)}deg`);
    const armed = pullRefresh(dy, window.scrollY);
    if (armed && !pullArmed) navigator.vibrate?.(10);
    pullArmed = armed;
    slot.classList.toggle('is-armed', armed);
    slot.setAttribute('aria-label', armed ? 'Solte para atualizar' : 'Puxe para atualizar');
  }, { passive: true });
  function pullFinish(dy, commit) {
    const slot = $('#ptr-slot');
    pullStart = null;
    if (commit && pulling && pullRefresh(dy, window.scrollY)) {
      pullRefreshing = true;
      if (slot) {
        slot.style.height = '48px'; slot.classList.add('is-refreshing');
        slot.style.setProperty('--ptr-p', '1');
        slot.setAttribute('aria-label', 'Atualizando');
      }
      setTimeout(() => location.reload(), 450);
    } else pullReset(slot);
    pulling = false; pullArmed = false;
  }
  document.addEventListener('touchend', e => {
    if (pullStart == null) return;
    pullFinish(e.changedTouches[0].clientY - pullStart, true);
  }, { passive: true });
  document.addEventListener('touchcancel', () => {
    if (pullStart == null) return;
    pullFinish(0, false);
  }, { passive: true });
}
