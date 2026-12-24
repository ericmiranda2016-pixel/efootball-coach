// Helpers puros (E5): fora do app.js, sem DOM, testaveis direto.
// Comportamento identico ao que vivia inline no app.js ate a .115.
export const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
export const tier = v => v >= 90 ? '90' : v >= 80 ? '80' : v >= 70 ? '70' : v >= 60 ? '60' : 'low';
export const initials = name => name.split(/\s+/).map(w => w[0]).join('').slice(0,2).toUpperCase();
