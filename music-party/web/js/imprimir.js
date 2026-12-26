// Hojas A4. Se montan en #impresion y se abre el diálogo de impresión del navegador (también permite guardar en PDF).
import { bib, e, t } from './partida.js';
import { $ } from './util.js';

function sacar(html, titulo) {
  const antes = document.title;
  $('#impresion').innerHTML = html;
  document.title = titulo;
  requestAnimationFrame(() => setTimeout(() => { window.print(); document.title = antes; }, 60));
}
const trozos = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));
const talla = (s) => (s.length > 34 ? 'xl' : s.length > 20 ? 'l' : '');

export function imprimirBingo(p) {
  const { tam, porHoja, artista } = p.cfg;
  const carton = (c, n) => `<article class="carton t${tam}"><header><b>MUSIC PARTY</b><span>${t('Cartón')} <strong>${n}</strong></span></header>
    <div class="rejilla">${c.map((id) => { if (!id) return '<div class="libre">★</div>'; const x = bib.una(id) || { titulo: '?', artista: '' }; return `<div class="${talla(x.titulo)}"><b>${e(x.titulo)}</b>${artista ? `<i>${e(x.artista.length > 38 ? x.artista.slice(0, 36) + '…' : x.artista)}</i>` : ''}</div>`; }).join('')}</div>
    <footer><span>${t('Nombre')}: ____________________</span><span>${t('Partida')} ${p.codigo}</span></footer></article>`;
  const hojas = trozos(p.cartones.map((c, i) => carton(c, i + 1)), porHoja).map((h) => `<section class="hoja h${porHoja}">${h.join('')}</section>`).join('');
  sacar(hojas, `Bingo musical ${p.codigo}`);
}
export function imprimirControl(p) {
  const l = p.ids.map((id) => bib.una(id)).filter(Boolean).sort((a, b) => a.titulo.localeCompare(b.titulo));
  sacar(`<section class="hoja control"><h1>${t('Hoja de control')} · ${t('Partida')} ${p.codigo}</h1><p>${t('Marca cada canción cuando suene. Sirve para comprobar cartones sin mirar la pantalla.')}</p><ol>${l.map((c) => `<li><i></i>${e(c.titulo)} <small>${e(c.artista)}</small></li>`).join('')}</ol></section>`, `Control ${p.codigo}`);
}
// Cartas de Cronología: por delante el número; por detrás la solución, en espejo para imprimir a doble cara (borde largo).
export function imprimirCartas(p) {
  const cs = p.mazo.map((id, i) => ({ n: i + 1, c: bib.una(id) }));
  const hojas = trozos(cs, 12).map((h) => {
    const llena = [...h, ...Array(12 - h.length).fill(null)];
    const dorso = trozos(llena, 3).flatMap((f) => [...f].reverse());
    return `<section class="hoja cartas">${llena.map((x) => (x ? `<div class="frente"><small>MUSIC PARTY</small><b>${x.n}</b></div>` : '<div></div>')).join('')}</section>
      <section class="hoja cartas">${dorso.map((x) => (x ? `<div class="dorso"><i>${e(x.c?.artista || '')}</i><b>${x.c?.ano || ''}</b><span class="${talla(x.c?.titulo || '')}">${e(x.c?.titulo || '')}</span><small>${x.n}</small></div>` : '<div></div>')).join('')}</section>`;
  }).join('');
  sacar(hojas, 'Cronología musical');
}
export function imprimirHoja(tipo) {
  if (tipo === 'abcd') return sacar(`<section class="hoja abcd">${['A', 'B', 'C', 'D'].map((x) => `<div class="l${x}">${x}</div>`).join('')}</section>`, 'A-B-C-D');
  if (tipo === 'papeletas') return sacar(`<section class="hoja papeletas">${Array(6).fill(`<div><h2>${t('¿De quién es esta canción?')}</h2><p>${t('Tu nombre')}: ______________________</p>${[1, 2, 3].map((n) => `<p>${n}. ${t('Canción y artista')}:<br>________________________________</p>`).join('')}<small>${t('Dóblala y no se la enseñes a nadie.')}</small></div>`).join('')}</section>`, 'Papeletas');
  const filas = Array.from({ length: 15 }, (_, i) => `<tr><td>${i + 1}</td><td></td><td></td><td></td><td></td></tr>`).join('');
  return sacar(`<section class="hoja respuestas">${Array(2).fill(`<div><h2>MUSIC PARTY</h2><p>${t('Equipo')}: ______________________________</p><table><tr><th></th><th>${t('Título')}</th><th>${t('Artista')}</th><th>${t('Año')}</th><th>${t('Puntos')}</th></tr>${filas}</table></div>`).join('')}</section>`, 'Hoja de respuestas');
}
