import { bib, ajustes, api, aviso, e, vista, entrar, confirmar, dialogo, boton, motor, t, $ } from './partida.js';
import { disponibilidad, decada, norma } from './logica.js';
import { cabecera, opciones, fichas, DECADAS } from './preparar.js';
import { mmss } from './util.js';
import { ir } from './app.js';

const NIVEL = () => ({
  local: [t('En el ordenador'), t('Suena seguro, sin Internet')], comprobada: [t('YouTube comprobado'), t('El enlace funcionaba en la última comprobación')],
  enlazada: [t('YouTube sin comprobar'), t('Tiene enlace; falta probarlo')], rota: [t('No suena'), t('El archivo o el enlace han fallado')], catalogada: [t('Solo catalogada'), t('Tiene ficha, pero ni archivo ni enlace')],
});
const IDIOMAS = () => ({ '': t('Todos los idiomas'), es: t('Castellano'), ca: t('Catalán'), en: t('Inglés'), fr: t('Francés'), it: t('Italiano'), otro: t('Otros') });
const ETIQ = () => ({ '': t('Todas las categorías'), infantil: t('Infantil'), bso: t('Cine'), tv: t('Televisión'), fiesta: t('Fiesta'), rumba: t('Rumba'), clasico: t('Clásicos'), catalana: t('Catalana'), navidad: t('Navidad'), nochevieja: t('Nochevieja'), eurovision: 'Eurovisión', tradicional: t('Tradicional'), 'mi-musica': t('Mi música'), adultos: t('Lenguaje adulto') });
const POR = 40;
const est = { q: '', nivel: '', idioma: '', etiqueta: '', decada: '', orden: 'fama', pag: 0 };

function filtradas() {
  const p = norma(est.q).split(' ').filter(Boolean);
  const l = bib.lista.filter((c) => (!est.nivel || disponibilidad(c) === est.nivel)
    && (!est.idioma || (est.idioma === 'otro' ? !['es', 'ca', 'en', 'fr', 'it'].includes(c.idioma) : c.idioma === est.idioma))
    && (!est.etiqueta || c.etiquetas.includes(est.etiqueta) || c.genero === est.etiqueta) && (!est.decada || decada(c.ano) === +est.decada)
    && p.every((w) => norma(`${c.titulo} ${c.artista} ${c.ano || ''} ${c.etiquetas.join(' ')}`).includes(w)));
  const f = { fama: (a, b) => b.fama - a.fama || a.id - b.id, titulo: (a, b) => a.titulo.localeCompare(b.titulo), artista: (a, b) => a.artista.localeCompare(b.artista), ano: (a, b) => (a.ano || 9999) - (b.ano || 9999), nuevas: (a, b) => b.id - a.id };
  return l.sort(f[est.orden]);
}

export function biblioteca() {
  let vigila = null;
  const tablaHTML = () => {
    const l = filtradas(), N = NIVEL(), pags = Math.max(1, Math.ceil(l.length / POR));
    est.pag = Math.min(est.pag, pags - 1);
    return `<p class="cuenta"><b>${l.length}</b> ${t('canciones')}</p><ul class="canciones">${l.slice(est.pag * POR, est.pag * POR + POR).map((c) => { const d = disponibilidad(c), yo = motor.cancion?.id === c.id && motor.sonando; return `<li class="${c.oculta ? 'oculta' : ''}">
      <button class="toca" data-a="tocar" data-id="${c.id}" ${d === 'catalogada' ? 'disabled' : ''} aria-label="${yo ? t('Parar') : t('Escuchar')} ${e(c.titulo)}">${yo ? '⏸' : '▶'}</button>
      <div><b>${e(c.titulo)}</b><span>${e(c.artista) || '—'}</span></div><span class="ano" title="${c.ano_ok ? t('Año contrastado') : t('Año sin contrastar')}">${c.ano || '—'}${c.ano && !c.ano_ok ? '?' : ''}</span>
      <span class="estado e-${d}" title="${e(c.motivo ? t(c.motivo) : N[d][1])}">${N[d][0]}</span><button class="b mini" data-a="editar" data-id="${c.id}">${t('Editar')}</button></li>`; }).join('')}</ul>
      ${pags > 1 ? `<nav class="paginas"><button class="b mini" data-a="pag" data-v="-1" ${est.pag ? '' : 'disabled'}>←</button> ${t('Página {i} de {n}', { i: est.pag + 1, n: pags })} <button class="b mini" data-a="pag" data-v="1" ${est.pag < pags - 1 ? '' : 'disabled'}>→</button></nav>` : ''}`;
  };
  const refrescar = () => { const x = $('#tabla'); if (x) x.innerHTML = tablaHTML(); };
  const sel = (k, o) => `<select data-c="f" data-k="${k}" aria-label="${k}">${opciones(o, est[k])}</select>`;
  function pintar() {
    const cuenta = {};
    for (const c of bib.lista) { const d = disponibilidad(c); cuenta[d] = (cuenta[d] || 0) + 1; }
    vista(`${cabecera(t('Biblioteca'), t('Todo lo que puede sonar, y lo que solo está apuntado.'))}
      <div class="niveles-b">${Object.entries(NIVEL()).map(([k, [n, x]]) => `<button class="e-${k}" data-a="nivel" data-v="${k}" aria-pressed="${est.nivel === k}"><b>${cuenta[k] || 0}</b>${n}<small>${x}</small></button>`).join('')}</div>
      <div class="acciones-b">${boton('traer', '+ ' + t('Añadir mi música'), { clase: 'pri' })}${boton('nueva', t('Añadir una canción'))}${boton('comprobar', t('Comprobar enlaces'))}${boton('dup', t('Buscar repetidas'))}${boton('donde', t('¿Dónde consigo música?'))}</div>
      <div id="tarea" role="status"></div>
      <div class="filtros"><input id="b-q" type="search" data-i="q" value="${e(est.q)}" placeholder="${t('Busca por título, artista o año…')}" aria-label="${t('Buscar')}">
        ${sel('idioma', IDIOMAS())}${sel('etiqueta', ETIQ())}${sel('decada', { '': t('Todas las décadas'), ...Object.fromEntries([1950, ...DECADAS].map((d) => [d, t('Años {d}', { d: d < 2000 ? String(d).slice(2) : d })])) })}${sel('orden', { fama: t('Más conocidas'), titulo: t('Título'), artista: t('Artista'), ano: t('Año'), nuevas: t('Últimas añadidas') })}</div>
      <div id="tabla">${tablaHTML()}</div><input type="file" id="archivos" multiple hidden accept=".mp3,.flac,.wav,.m4a,.aac,.ogg,.opus,.csv,.json,.m3u,.m3u8,.txt">`, {
      inicio: () => ir('inicio'), q: (b) => { est.q = b.value; est.pag = 0; refrescar(); },
      f: (b) => { est[b.dataset.k] = b.value; est.pag = 0; refrescar(); }, nivel: (b) => { est.nivel = est.nivel === b.dataset.v ? '' : b.dataset.v; est.pag = 0; pintar(); },
      pag: (b) => { est.pag += +b.dataset.v; refrescar(); $('#tabla').scrollIntoView(); },
      tocar: (b) => { const c = bib.una(+b.dataset.id); if (motor.cancion?.id === c.id && motor.sonando) return motor.parar(); return motor.poner({ ...c }, { segundos: 40 }); },
      editar: (b) => ir('editar', +b.dataset.id), nueva: () => ir('editar', 0), traer, donde,
      dup: duplicadas,
      comprobar: async () => {
        const l = filtradas().filter((c) => c.youtube || c.archivo);
        if (!l.length) return;
        const r = await api('comprobar', 'POST', { ids: l.map((c) => c.id) });
        if (!r.iniciada) aviso(t('Ya hay una comprobación en marcha.'));
        vigilar();
      },
    }, 'biblio');
    $('#archivos').addEventListener('change', (ev) => subir([...ev.target.files]));
  }
  async function vigilar() {
    clearTimeout(vigila);
    const r = await api('tarea'), x = $('#tarea');
    if (!x) return;
    if (r.activa) { x.innerHTML = `<p class="ocupado">${t('Comprobando… {h} de {n}', { h: r.hechas, n: r.total })}</p>`; vigila = setTimeout(vigilar, 700); } else if (r.resumen) {
      const s = r.resumen;
      await bib.cargar(); pintar();
      $('#tarea').innerHTML = `<p class="resultado">${s.sin_red ? t('No hay conexión con YouTube: {n} enlaces siguen sin comprobar.', { n: s.sin_red }) + ' ' : ''}${t('Suenan {a} · fallan {b} · {c} arregladas con otro vídeo', { a: s.ok, b: s.error, c: s.sustituidas })}</p>`;
    }
  }
  async function traer() {
    const r = await dialogo(`<h2>${t('Añadir mi música')}</h2>
      <p><b>${t('Archivos')}</b> — ${t('MP3, FLAC, WAV o M4A, y también listas CSV, JSON o M3U. Los audios se copian a la carpeta «musica». También puedes arrastrarlos a esta ventana.')}</p>
      <label><b>${t('O una carpeta entera')}</b> — ${t('se leen los archivos donde están, sin copiarlos')}<input id="ruta" placeholder="C:\\Users\\…\\Music"></label>`, {
      ancho: 'ancha', botones: [[t('Cancelar'), null], [t('Leer esa carpeta'), (d) => ({ ruta: d.querySelector('#ruta').value })], [t('Elegir archivos'), 'archivos']] });
    if (r === 'archivos') $('#archivos').click();
    else if (r) { if (!r.ruta.trim()) return aviso(t('Escribe la ruta de la carpeta.'), 'mal'); $('#tarea').innerHTML = `<p class="ocupado">${t('Leyendo la carpeta…')}</p>`; try { resumen(await api('carpeta', 'POST', r)); } catch (x) { $('#tarea').innerHTML = ''; throw x; } }
  }
  async function subir(archivos) {
    const tot = { nuevas: 0, fusionadas: 0, sin_cambios: 0, descartadas: 0, sin_audio: 0, fallos: [] };
    let i = 0;
    for (const f of archivos) {
      $('#tarea').innerHTML = `<p class="ocupado">${t('Añadiendo {i} de {n}: ', { i: ++i, n: archivos.length })}${e(f.name)}</p>`;
      try {
        const r = /\.(csv|json|m3u8?|txt)$/i.test(f.name) ? await api('importar', 'POST', { nombre: f.name, texto: await leerTexto(f) }) : await api('subir?nombre=' + encodeURIComponent(f.name), 'POST', f);
        for (const k of ['nuevas', 'fusionadas', 'sin_cambios', 'descartadas', 'sin_audio']) tot[k] += r[k] || 0;
        if (r.legible === false) tot.fallos.push(f.name + ': ' + t('no se puede leer'));
      } catch (x) { tot.fallos.push(f.name + ': ' + x.message); }
    }
    await resumen(tot);
  }
  // CSV de Excel en español suele venir en Windows-1252
  const leerTexto = async (f) => { const b = await f.arrayBuffer(); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } };
  async function resumen(r) {
    await bib.cargar(); est.orden = 'nuevas'; est.pag = 0; pintar();
    const mal = [...(r.fallos || []), ...(r.ilegibles || []).map((x) => x + ': ' + t('no se puede leer'))];
    $('#tarea').innerHTML = `<div class="resultado"><b>${t('{n} canciones nuevas', { n: r.nuevas })}</b> · ${t('{n} completan una que ya estaba', { n: r.fusionadas })} · ${t('{n} ya estaban', { n: r.sin_cambios })}${r.descartadas ? ' · ' + t('{n} filas sin título', { n: r.descartadas }) : ''}${r.sin_audio ? `<br>${t('{n} solo están catalogadas: les falta archivo o enlace.', { n: r.sin_audio })}` : ''}${mal.length ? `<ul class="mal">${mal.slice(0, 12).map((x) => `<li>${e(x)}</li>`).join('')}</ul>` : ''}</div>`;
  }
  async function duplicadas() {
    const g = await api('duplicados');
    if (!g.length) return aviso(t('No hay canciones repetidas.'));
    vista(`${cabecera(t('Canciones repetidas'), t('Al unirlas se conserva lo mejor de cada una.'), 'volver')}<div class="prepara">${g.slice(0, 40).map((x, i) => { const l = x.map((y) => (typeof y === 'object' ? y : bib.una(y))); return `<section class="panel"><ul>${l.map((c) => `<li><b>${e(c.titulo)}</b> ${e(c.artista)} (${c.ano || '—'}) · ${NIVEL()[disponibilidad(c)][0]}</li>`).join('')}</ul>${boton('unir', t('Unir en una'), { extra: `data-i="${i}"` })}</section>`; }).join('')}</div>`, {
      volver: pintar, unir: async (b) => { await api('duplicados/unir', 'POST', { ids: g[+b.dataset.i].map((y) => y.id ?? y) }); await bib.cargar(); const q = await api('duplicados'); q.length ? duplicadas() : pintar(); },
    }, 'preparando');
  }
  const soltar = (ev) => { ev.preventDefault(); document.body.classList.remove('soltando'); if (ev.type === 'drop' && ev.dataTransfer.files.length) subir([...ev.dataTransfer.files]); };
  const encima = (ev) => { ev.preventDefault(); document.body.classList.add('soltando'); };
  const f = () => refrescar();
  addEventListener('drop', soltar); addEventListener('dragleave', soltar); addEventListener('dragover', encima); motor.addEventListener('cambio', f);
  const avisarError = () => motor.estado === 'error' && aviso(motor.error, 'mal');
  motor.addEventListener('cambio', avisarError);
  entrar(() => { clearTimeout(vigila); removeEventListener('drop', soltar); removeEventListener('dragleave', soltar); removeEventListener('dragover', encima); motor.removeEventListener('cambio', f); motor.removeEventListener('cambio', avisarError); motor.parar(); });
  pintar();
  api('tarea').then((r) => r.activa && vigilar());
}

const donde = () => {
  const enlace = (u, n, x) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a> — ${x}</li>`;
  return dialogo(`<h2>${t('¿Dónde consigo música?')}</h2><p>${t('MUSIC PARTY no descarga de YouTube ni de Spotify: no lo permiten. Estas vías sí son legítimas:')}</p>
  <h3>${t('Lo que ya es tuyo')}</h3><p>${t('Tus CD: con el Reproductor de Windows Media, «Copiar desde CD» en MP3. Y lo que compraste en iTunes, Amazon o similares.')}</p>
  <h3>${t('Comprar y descargar')}</h3><ul>${enlace('https://www.qobuz.com/es-es/shop', 'Qobuz', t('MP3 y FLAC sin protección'))}${enlace('https://es.7digital.com', '7digital', t('canciones sueltas'))}${enlace('https://bandcamp.com', 'Bandcamp', t('pagas al artista; mucha música en catalán'))}</ul>
  <h3>${t('Gratis y legal')}</h3><ul>${enlace('https://www.jamendo.com', 'Jamendo', t('licencias Creative Commons'))}${enlace('https://freemusicarchive.org', 'Free Music Archive', t('mira la licencia de cada tema'))}${enlace('https://musopen.org', 'Musopen', t('clásica en dominio público'))}${enlace('https://archive.org/details/audio', 'Internet Archive', t('grabaciones antiguas; comprueba los derechos'))}</ul>`, { ancho: 'ancha' });
};

export function editar(id) {
  const c = id ? JSON.parse(JSON.stringify(bib.una(id))) : { titulo: '', artista: '', ano: null, ano_ok: false, idioma: 'es', genero: '', etiquetas: ['mi-musica'], youtube: '', archivo: '', inicio: null, fin: null, pausas: [], youtube_alt: [], fama: 6, fuente: '' };
  const n = (s) => { const x = String(s).trim(); if (!x) return null; const p = x.split(':').map(Number); return p.some(isNaN) ? null : p.reduce((a, b) => a * 60 + b, 0); };
  const v = (x) => (x === null || x === undefined ? '' : mmss(x) + (x % 1 ? '.' + Math.round((x % 1) * 10) % 10 : ''));
  const campo = (k, x, ex = '') => `<label>${x}<input id="e-${k}" data-c="campo" data-k="${k}" value="${e(k === 'inicio' || k === 'fin' ? v(c[k]) : c[k] ?? '')}" ${ex}></label>`;
  const ahora = () => Math.round(motor.tiempo * 10) / 10;
  const pintar = () => vista(`${cabecera(id ? e(c.titulo) : t('Añadir una canción'), c.fuente ? t('Origen de los datos: ') + e(c.fuente) : t('Con el título y un enlace de YouTube ya basta.'), 'volver')}<div class="prepara">
    <section class="panel"><h2>${t('La ficha')}</h2><div class="campos">${campo('titulo', t('Título'))}${campo('artista', t('Artista'))}${campo('ano', t('Año'), 'type="number" min="1000" max="2100"')}
      <label>${t('Idioma')}<select data-c="campo" data-k="idioma">${opciones({ es: t('Castellano'), ca: t('Catalán'), en: t('Inglés'), fr: t('Francés'), it: t('Italiano'), pt: t('Portugués'), '': t('Otro o instrumental'), ...(['es', 'ca', 'en', 'fr', 'it', 'pt', ''].includes(c.idioma) ? {} : { [c.idioma]: c.idioma }) }, c.idioma)}</select></label>${campo('genero', t('Género'))}
      <label>${t('Lo conocida que es')}<input type="range" min="1" max="30" data-c="campo" data-k="fama" value="${Math.min(30, c.fama)}"></label></div>
      <p>${t('Categorías')}</p>${fichas('etiqueta', Object.entries(ETIQ()).filter(([k]) => k), (k) => c.etiquetas.includes(k))}
      <label class="marca"><input type="checkbox" data-c="campo" data-k="ano_ok" ${c.ano_ok ? 'checked' : ''}> ${t('He comprobado el año (se podrá usar en Cronología)')}</label>
      <label class="marca"><input type="checkbox" data-c="campo" data-k="oculta" ${c.oculta ? 'checked' : ''}> ${t('No usarla en los juegos')}</label></section>
    <section class="panel"><h2>${t('De dónde suena')}</h2><div class="campos ancho">${campo('youtube', t('Enlace de YouTube'), 'placeholder="https://www.youtube.com/watch?v=…"')}${campo('archivo', t('Archivo de audio (dentro de «musica» o ruta completa)'))}</div>${c.motivo ? `<p class="nota">${e(t(c.motivo))}</p>` : ''}</section>
    <section class="panel"><h2>${t('El mejor trozo')}</h2><p>${t('Ponla, busca el estribillo y marca el momento. Los juegos empezarán ahí.')}</p>
      <div class="sonando"><button class="b pri" data-a="tocar">${motor.sonando ? '⏸ ' + t('Pausa') : '▶ ' + t('Escuchar')}</button>${boton('atras', '−5 s', { clase: 'mini' })}${boton('alante', '+5 s', { clase: 'mini' })}<b id="reloj">${mmss(motor.tiempo)}</b></div>
      <div class="campos">${campo('inicio', t('Empieza en (min:seg)'), 'placeholder="0:45"')}${campo('fin', t('Acaba en (opcional)'))}</div>${boton('aqui', t('Empezar aquí'), { clase: 'mini', extra: 'data-k="inicio"' })}${boton('aqui', t('Acabar aquí'), { clase: 'mini', extra: 'data-k="fin"' })}</section>
    <section class="panel"><h2>${t('Huecos para «Completa la letra»')}</h2><p>${t('Marca el momento justo en que debe pararse, escribe la pista que se verá y la continuación.')}</p>
      ${c.pausas.map((h, i) => `<div class="pausa"><label>${t('Se para en')}<input data-c="hueco" data-i="${i}" data-k="t" value="${v(h.t)}"></label><label>${t('Pista')}<input data-c="hueco" data-i="${i}" data-k="pista" value="${e(h.pista)}"></label><label>${t('Solución')}<input data-c="hueco" data-i="${i}" data-k="solucion" value="${e(h.solucion)}"></label><button class="x" data-a="sinhueco" data-i="${i}" aria-label="${t('Quitar')}">×</button></div>`).join('')}
      ${boton('hueconuevo', t('Marcar hueco en este momento'))}</section>
    <div class="arranca">${boton('guardar', t('Guardar'), { clase: 'pri grande' })}${id ? boton('borrar', t('Borrar de la biblioteca'), { clase: 'mini' }) : ''}</div></div>`, {
    volver: () => ir('biblioteca'),
    campo: (b) => { const k = b.dataset.k; c[k] = b.type === 'checkbox' ? b.checked : k === 'inicio' || k === 'fin' ? n(b.value) : k === 'ano' || k === 'fama' ? (+b.value || null) : b.value.trim(); if (k === 'youtube') { c.estado_youtube = null; } if (k === 'archivo') c.estado_archivo = null; },
    etiqueta: (b) => { const k = b.dataset.v; c.etiquetas = c.etiquetas.includes(k) ? c.etiquetas.filter((x) => x !== k) : [...c.etiquetas, k]; pintar(); },
    tocar: async () => { if (motor.sonando) return motor.pausar(); if (motor.estado === 'pausa') return motor.seguir(); const yt = (c.youtube || '').match(/(?:v=|be\/|shorts\/|embed\/|^)([\w-]{11})(?:$|[?&#/])/)?.[1]; if (!id && !yt) return aviso(t('Escribe el enlace o guarda la canción para poder escucharla.'), 'mal'); await motor.poner({ ...c, youtube: yt || null, archivo: id ? c.archivo : null }, { desde: c.inicio ?? 0 }); },
    atras: () => motor.saltar(-5), alante: () => motor.saltar(5),
    aqui: (b) => { c[b.dataset.k] = ahora(); pintar(); },
    hueconuevo: () => { const s = ahora(); motor.pausar(); c.pausas.push({ t: s, pista: '', solucion: '' }); c.pausas.sort((a, b) => a.t - b.t); pintar(); },
    hueco: (b) => { const h = c.pausas[+b.dataset.i], k = b.dataset.k; h[k] = k === 't' ? n(b.value) ?? h.t : b.value.trim(); }, sinhueco: (b) => { c.pausas.splice(+b.dataset.i, 1); pintar(); },
    guardar: async () => { if (!c.titulo) return aviso(t('Falta el título.'), 'mal'); await api('canciones', 'POST', { ...c, id: id || undefined, youtube: c.youtube || null, archivo: c.archivo || null }); await bib.cargar(); aviso(t('Guardada.')); ir('biblioteca'); },
    borrar: async () => { if (await confirmar(t('¿Borrar «{x}» de la biblioteca? El archivo de audio no se toca.', { x: c.titulo }), t('Borrar'))) { await api('canciones/borrar', 'POST', { ids: [id] }); await bib.cargar(); ir('biblioteca'); } },
  }, 'preparando');
  const f = () => { if (motor.estado === 'error') aviso(motor.error, 'mal'); const b = $('[data-a=tocar]'); if (b) b.textContent = motor.sonando ? '⏸ ' + t('Pausa') : '▶ ' + t('Escuchar'); };
  const g = () => { const x = $('#reloj'); if (x) x.textContent = mmss(motor.tiempo); };
  motor.addEventListener('cambio', f); motor.addEventListener('tiempo', g);
  entrar(() => { motor.removeEventListener('cambio', f); motor.removeEventListener('tiempo', g); motor.parar(); });
  pintar();
}
