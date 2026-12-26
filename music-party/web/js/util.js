import { t } from './i18n.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function api(ruta, metodo = 'GET', cuerpo) {
  const op = { method: metodo, headers: {} };
  if (metodo !== 'GET') op.headers['X-Music-Party'] = '1';
  if (cuerpo !== undefined) op.body = cuerpo instanceof Blob ? cuerpo : JSON.stringify(cuerpo);
  let r;
  try { r = await fetch('/api/' + ruta, op); } catch { throw new Error(t('Se ha perdido la conexión con MUSIC PARTY. ¿Has cerrado la ventana negra? Vuelve a abrir INICIAR.bat.')); }
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || 'Error ' + r.status);
  return d;
}

let reloj;
export function aviso(txt, tipo = '') {
  const a = $('#aviso');
  a.textContent = txt; a.className = 'ver ' + tipo;
  clearTimeout(reloj); reloj = setTimeout(() => { a.className = ''; }, tipo === 'mal' ? 7000 : 3800);
}

// Ventana de diálogo propia (nada de alert/confirm, que cortan la música)
export function dialogo(html, { botones = [[t('Aceptar'), true]], ancho = '' } = {}) {
  return new Promise((ok) => {
    const d = document.createElement('dialog');
    d.className = 'dialogo ' + ancho;
    d.innerHTML = `<div class="dlg">${html}</div><footer>${botones.map(([x], i) => `<button type="button" class="b ${i === botones.length - 1 ? 'pri' : ''}" data-i="${i}">${e(x)}</button>`).join('')}</footer>`;
    document.body.append(d);
    const fin = (v) => { d.close(); d.remove(); ok(v); };
    d.addEventListener('click', (ev) => { const b = ev.target.closest('footer [data-i]'); if (b) { const v = botones[+b.dataset.i][1]; fin(typeof v === 'function' ? v(d) : v); } });
    d.addEventListener('cancel', (ev) => { ev.preventDefault(); fin(null); });
    d.showModal();
  });
}
export const confirmar = (txt, si = t('Sí')) => dialogo(`<p>${e(txt)}</p>`, { botones: [[t('Cancelar'), false], [si, true]] });

// Vista: HTML + acciones por delegación («data-a»). Repinta entera: sencillo y suficiente.
let acciones = {}, actual = null, origen = null;
export function vista(html, acc = {}, clase = '') {
  const m = $('#vista');
  // Se conserva el foco y lo que esté a medio escribir en otro campo
  const act = document.activeElement, campo = act?.id && m.contains(act) ? act : null;
  const valor = campo && campo !== origen && campo.matches('input:not([type=checkbox],[type=range])') ? campo.value : null;
  m.innerHTML = html; m.className = clase; acciones = acc;
  const f = campo && document.getElementById(campo.id);
  if (f) { if (valor !== null && valor !== f.value) { f.value = valor; f.addEventListener('blur', () => f.isConnected && f.dispatchEvent(new Event('change', { bubbles: true })), { once: true }); } f.focus(); if (campo !== origen && valor === f.defaultValue) f.select?.(); else if (f.setSelectionRange && f.type !== 'number') f.setSelectionRange(f.value.length, f.value.length); }
}
export function arrancarAcciones() {
  // Al pulsar un botón con un campo a medio editar, el navegador lanza «change» entre medias. Si repintáramos ahí,
  // el botón desaparecería bajo el ratón y el clic se perdería: se guarda y se aplica justo antes del clic.
  let pulsado = false, pendientes = [];
  const hacer = async (b, tipo, ev) => {
    const f = acciones[b.dataset[tipo]];
    if (!f) return;
    if (tipo === 'c') { origen = b; setTimeout(() => { origen = null; }); }
    try { await f(b, ev); } catch (x) { console.error(x); aviso(x.message, 'mal'); }
  };
  const soltar = () => { const l = pendientes; pendientes = []; l.forEach(([b, tipo, ev]) => hacer(b, tipo, ev)); };
  const lanzar = (ev, tipo) => {
    const b = ev.target.closest(`[data-${tipo}]`);
    const vale = b && $('#vista').contains(b) && !b.disabled;
    if (tipo === 'c' && vale) { pendientes.push([b, tipo, ev]); if (!pulsado) setTimeout(soltar); return; }
    if (tipo === 'a') soltar();
    if (vale) hacer(b, tipo, ev);
  };
  document.addEventListener('pointerdown', () => { pulsado = true; }, true);
  for (const x of ['pointerup', 'pointercancel']) document.addEventListener(x, () => { pulsado = false; setTimeout(soltar, 60); }, true);
  document.addEventListener('click', (ev) => lanzar(ev, 'a'));
  document.addEventListener('change', (ev) => lanzar(ev, 'c'));
  document.addEventListener('input', (ev) => lanzar(ev, 'i'));
}
// Navegación: cada pantalla puede registrar qué hacer al salir
export function entrar(limpiar) { const f = actual; actual = limpiar || null; if (f) f(); }
let teclas = {};
export const ponerTeclas = (m) => { teclas = m || {}; };
document.addEventListener('keydown', (ev) => {
  if (ev.target.closest('input,textarea,select,dialog') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const f = teclas[ev.key === ' ' ? 'Espacio' : ev.key];
  if (f) { ev.preventDefault(); f(); }
});

export const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Efectos cortos generados al vuelo (sin archivos)
let ctx;
export function efecto(tipo, vol = 0.5) {
  try {
    ctx ||= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    const nota = (f, t0, d, forma = 'triangle', v = .25) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = forma; o.frequency.value = f; o.connect(g).connect(ctx.destination);
      const s = ctx.currentTime + t0;
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v * vol, s + .01); g.gain.exponentialRampToValueAtTime(.0001, s + d);
      o.start(s); o.stop(s + d + .05);
    };
    if (tipo === 'bien') [523, 659, 784, 1047].forEach((f, i) => nota(f, i * .08, .35));
    if (tipo === 'mal') [220, 185].forEach((f, i) => nota(f, i * .18, .35, 'sawtooth', .16));
    if (tipo === 'tic') nota(1400, 0, .04, 'square', .1);
    if (tipo === 'fanfarria') [[392, 0], [523, .15], [659, .3], [784, .45], [659, .65], [1047, .8]].forEach(([f, s]) => { nota(f, s, .5, 'sawtooth', .12); nota(f / 2, s, .5, 'triangle', .2); });
  } catch { /* sin sonido de efectos no pasa nada */ }
}
export function confeti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const d = document.createElement('div');
  d.className = 'confeti'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = Array.from({ length: 90 }, () => `<i style="left:${Math.random() * 100}%;--d:${(Math.random() * .9).toFixed(2)}s;--g:${Math.round(Math.random() * 900 - 450)}deg;--x:${Math.round(Math.random() * 200 - 100)}px;background:var(--c${1 + Math.floor(Math.random() * 5)})"></i>`).join('');
  document.body.append(d);
  setTimeout(() => d.remove(), 4500);
}
