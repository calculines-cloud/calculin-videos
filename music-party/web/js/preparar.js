// Preparación automática: qué público, qué épocas y cuántas canciones. Compartida por todos los juegos.
import { bib, ajustes, guardarAjustes, usadas, e, t, aviso, api, boton, fuenteDe, dialogo } from './partida.js';
import { filtrar, disponibilidad, leerEdades } from './logica.js';

export const PUBLICOS = () => ({
  familia: t('Toda la familia'), espanol: t('En español'), catala: t('En catalán'), fiesta: t('Fiesta'), ochenta: t('De los 80 a los 2000'),
  jovenes: t('Lo más joven'), abuelos: t('Clásicos de los abuelos'), peques: t('Peques'), cine: t('Cine y tele'), mundo: t('Internacional'), navidad: t('Navidad'), mia: t('Mi música'),
});
export const DECADAS = [1960, 1970, 1980, 1990, 2000, 2010, 2020];
export const filtroNuevo = () => ({ publico: ajustes.publico, dificultad: ajustes.dificultad, edades: ajustes.edades, decadas: [], adultos: false, repetir: false, navidad: true });
export const opciones = (o, v) => Object.entries(o).map(([k, x]) => `<option value="${k}" ${String(v) === k ? 'selected' : ''}>${e(x)}</option>`).join('');
export const fichas = (accion, lista, dentro) => `<div class="fichas" role="group">${lista.map(([k, x]) => `<button type="button" class="ficha" data-a="${accion}" data-v="${k}" aria-pressed="${dentro(k)}">${e(x)}</button>`).join('')}</div>`;

export function panelMusica(f, extra = {}) {
  const base = { ...f, ...extra };
  const hay = filtrar(bib.lista, base, ajustes.modo);
  const locales = hay.filter((c) => fuenteDe(c, 'local')).length;
  const seguras = hay.filter((c) => ['local', 'comprobada'].includes(disponibilidad(c))).length;
  return `<section class="panel"><h2>${t('¿Qué música ponemos?')}</h2>
    ${fichas('publico', Object.entries(PUBLICOS()), (k) => k === f.publico)}
    <p class="cuenta"><b>${hay.length}</b> ${t('canciones pueden sonar')} · ${t('{n} sin Internet', { n: locales })} · ${t('{n} ya comprobadas', { n: seguras })}</p>
    <div class="campos">
      <label>${t('Dificultad')}<select id="f-dif" data-c="dificultad">${opciones({ facil: t('Fácil: las que conoce todo el mundo'), normal: t('Normal'), dificil: t('Difícil: cualquier canción') }, f.dificultad)}</select></label>
      <label>${t('Edades de la mesa (opcional)')}<input id="f-edades" data-c="edades" value="${e(f.edades)}" placeholder="${t('Ej.: 8, 16, 45, 72')}" inputmode="numeric"></label>
      <label>${t('Cómo suena')}<select id="f-modo" data-c="modo">${opciones({ auto: t('Mis archivos y YouTube'), local: t('Solo sin Internet'), manual: t('Manual: la pongo yo') }, ajustes.modo)}</select></label>
    </div>
    <details ${f.decadas.length || f.adultos || f.repetir ? 'open' : ''}><summary>${t('Afinar más')}</summary>
      <p>${t('Solo estas décadas:')}</p>${fichas('decada', DECADAS.map((d) => [d, t('Años {d}', { d: d < 2000 ? String(d).slice(2) : d })]), (k) => f.decadas.includes(k))}
      <label class="marca"><input type="checkbox" data-c="repetir" ${f.repetir ? 'checked' : ''}> ${t('Permitir canciones que ya han salido en otras partidas')} (${Object.keys(usadas).length})</label>
      <label class="marca"><input type="checkbox" data-c="adultos" ${f.adultos ? 'checked' : ''}> ${t('Incluir canciones con lenguaje adulto')}</label>
    </details></section>`;
}
export function accionesMusica(f, pintar) {
  const g = (fn) => (b) => { fn(b); Object.assign(ajustes, { publico: f.publico, dificultad: f.dificultad, edades: f.edades }); guardarAjustes(); pintar(); };
  return {
    publico: g((b) => { f.publico = b.dataset.v; }),
    decada: g((b) => { const d = +b.dataset.v; f.decadas = f.decadas.includes(d) ? f.decadas.filter((x) => x !== d) : [...f.decadas, d]; }),
    dificultad: g((b) => { f.dificultad = b.value; }),
    edades: g((b) => { f.edades = leerEdades(b.value).join(', '); }),
    modo: g((b) => { ajustes.modo = b.value; }),
    repetir: g((b) => { f.repetir = b.checked; }),
    adultos: g((b) => { f.adultos = b.checked; }),
  };
}

export const equiposDe = () => ajustes.equipos?.length ? [...ajustes.equipos] : [t('Equipo rojo'), t('Equipo verde')];
export function panelEquipos(eq, titulo = t('¿Quién juega?')) {
  return `<section class="panel"><h2>${titulo}</h2><div class="equipos">${eq.map((n, i) => `<div class="equipo eq${i % 6}"><input id="eq-${i}" aria-label="${t('Nombre')}" data-c="equipo" data-i="${i}" value="${e(n)}" maxlength="24"><button class="x" data-a="menos" data-i="${i}" aria-label="${t('Quitar')}" ${eq.length < 2 ? 'disabled' : ''}>×</button></div>`).join('')}
    ${eq.length < 12 ? boton('mas', '+ ' + t('Añadir')) : ''}</div></section>`;
}
export function accionesEquipos(eq, pintar) {
  const g = () => { ajustes.equipos = eq.filter(Boolean); guardarAjustes(); pintar(); };
  return {
    equipo: (b) => { eq[+b.dataset.i] = b.value.trim() || t('Equipo {n}', { n: +b.dataset.i + 1 }); g(); },
    menos: (b) => { eq.splice(+b.dataset.i, 1); g(); },
    mas: () => { eq.push(t('Equipo {n}', { n: eq.length + 1 })); g(); document.getElementById('eq-' + (eq.length - 1))?.select(); },
  };
}

export const cabecera = (tit, sub, atras = 'inicio') => `<header class="cab"><button class="b mini" data-a="${atras}">← ${t('Volver')}</button><div><h1>${tit}</h1><p>${sub}</p></div></header>`;

/** Comprueba en YouTube los enlaces de estas canciones antes de empezar. Devuelve las que NO van a sonar. */
export async function comprobarLista(lista, alAvanzar) {
  const dudosas = lista.filter((c) => fuenteDe(c, ajustes.modo) === 'youtube' && c.estado_youtube !== 'ok');
  if (!dudosas.length) return { malas: [], sinRed: false };
  await api('comprobar', 'POST', { ids: dudosas.map((c) => c.id) });
  let r;
  do { await new Promise((k) => setTimeout(k, 350)); r = await api('tarea'); alAvanzar?.(r.hechas, r.total); } while (r.activa);
  await bib.cargar();
  return { malas: dudosas.filter((c) => !fuenteDe(bib.una(c.id), ajustes.modo)).map((c) => c.id), sinRed: r.resumen.sin_red > 0 };
}
/** Elige n canciones, las comprueba y sustituye las que fallan. */
export async function listaSegura(n, f, escoger, estado) {
  let l = escoger(n, f);
  if (ajustes.modo !== 'auto') return l;
  for (let v = 0; v < 4; v++) {
    const { malas, sinRed } = await comprobarLista(l, (h, tot) => estado(t('Comprobando que las canciones suenan… {h} de {n}', { h, n: tot })));
    if (sinRed) {
      const seguir = await dialogo(`<h2>${t('Sin conexión con YouTube')}</h2><p>${t('Ahora mismo no llego a YouTube. Puedes jugar con la música que suena sin Internet o seguir, por si la conexión vuelve.')}</p>`, { botones: [[t('Seguir igualmente'), 'si'], [t('Jugar sin Internet'), 'local']] });
      if (seguir === 'local') { ajustes.modo = 'local'; guardarAjustes(); return escoger(n, f); }
      return l;
    }
    const no = new Set(malas);
    if (!no.size) return l.map((c) => bib.una(c.id));
    const buenas = l.filter((c) => !no.has(c.id)).map((c) => bib.una(c.id));
    const ya = new Set(buenas.map((c) => c.id));
    const nuevas = escoger(n + buenas.length, f).filter((c) => !ya.has(c.id)).slice(0, n - buenas.length);
    l = [...buenas, ...nuevas];
  }
  return l;
}
export const avisoPocas = (hay) => aviso(t('Con estos filtros solo hay {n} canciones. Prueba con otro público o quita décadas.', { n: hay }), 'mal');
