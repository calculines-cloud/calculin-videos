import { bib, ajustes, nueva, guardar, borrarPartida, plato, dejarPlato, boton, mandoPlay, discoHTML, progresoHTML, cartaHTML, errorHTML, seguirMotor, marcarUsada, escoger, motor, vista, entrar, aviso, confirmar, dialogo, e, t, $ } from './partida.js';
import { crearCartones, evaluarCarton, estimarBingo, barajar, TAM } from './logica.js';
import { filtroNuevo, panelMusica, accionesMusica, cabecera, opciones, listaSegura, avisoPocas } from './preparar.js';
import { imprimirBingo, imprimirControl } from './imprimir.js';
import { efecto, confeti } from './util.js';
import { ir } from './app.js';

export function preparar() {
  entrar();
  const f = { ...filtroNuevo(), navidad: true };
  const c = { cartones: 12, tam: 4, porHoja: 2, bolsa: TAM[4].bolsa, linea: true, esquinas: false, bingo: true, lineasTodas: false, segundos: 45, artista: true, ...(ajustes.bingo || {}) };
  let ocupado = '';
  const pintar = () => vista(`${cabecera(t('Bingo musical'), t('Cada persona marca en su cartón de papel las canciones que reconoce.'), 'inicio')}
    <div class="prepara">
    ${panelMusica(f)}
    <section class="panel"><h2>${t('Los cartones')}</h2><div class="campos">
      <label>${t('Cuántos cartones')}<input type="number" id="b-n" min="1" max="200" data-c="cartones" value="${c.cartones}"></label>
      <label>${t('Tamaño')}<select data-c="tam">${opciones({ 3: t('3×3 · rápido y para peques'), 4: t('4×4 · el equilibrado'), 5: t('5×5 · largo, con casilla libre') }, c.tam)}</select></label>
      <label>${t('Canciones en juego')}<input type="number" id="b-b" min="${TAM[c.tam].minimo}" max="120" data-c="bolsa" value="${c.bolsa}"></label>
      <label>${t('Cartones por hoja A4')}<select data-c="porHoja">${opciones({ 1: '1', 2: '2', 4: '4' }, c.porHoja)}</select></label>
      <label>${t('Suena cada canción')}<select data-c="segundos">${opciones({ 20: '20 s', 30: '30 s', 45: '45 s', 60: '60 s', 0: t('Entera') }, c.segundos)}</select></label>
    </div>
    <label class="marca"><input type="checkbox" data-c="artista" ${c.artista ? 'checked' : ''}> ${t('Escribir también el artista en el cartón')}</label></section>
    <section class="panel"><h2>${t('Los premios')}</h2>
      ${['linea', 'esquinas', 'bingo'].map((k) => `<label class="marca"><input type="checkbox" data-c="premio" data-k="${k}" ${c[k] ? 'checked' : ''}> ${NOMBRES()[k]}</label>`).join('')}
      <label class="marca"><input type="checkbox" data-c="lineasTodas" ${c.lineasTodas ? 'checked' : ''}> ${t('También valen líneas verticales y diagonales')}</label></section>
    <div class="arranca">${ocupado ? `<p class="ocupado" role="status">${e(ocupado)}</p>` : boton('crear', t('Crear cartones y partida'), { clase: 'pri grande' })}</div></div>`, {
    inicio: () => ir('inicio'), ...accionesMusica(f, pintar),
    cartones: (b) => { c.cartones = Math.max(1, Math.min(200, +b.value || 12)); pintar(); },
    tam: (b) => { c.tam = +b.value; c.bolsa = TAM[c.tam].bolsa; pintar(); },
    bolsa: (b) => { c.bolsa = Math.max(TAM[c.tam].minimo, Math.min(120, +b.value || TAM[c.tam].bolsa)); pintar(); },
    porHoja: (b) => { c.porHoja = +b.value; }, segundos: (b) => { c.segundos = +b.value; },
    artista: (b) => { c.artista = b.checked; }, premio: (b) => { c[b.dataset.k] = b.checked; }, lineasTodas: (b) => { c.lineasTodas = b.checked; },
    crear: async () => {
      if (!c.linea && !c.esquinas && !c.bingo) return aviso(t('Elige al menos un premio.'), 'mal');
      const estado = (x) => { ocupado = x; const p = $('.ocupado'); p ? (p.textContent = x) : pintar(); };
      estado(t('Preparando…'));
      try {
        const l = await listaSegura(c.bolsa, f, escoger, estado);
        ocupado = '';
        if (l.length < TAM[c.tam].minimo) { pintar(); return avisoPocas(l.length); }
        ajustes.bingo = c;
        const ids = l.map((x) => x.id);
        const p = nueva('bingo', { cfg: { ...c }, codigo: Array.from({ length: 4 }, () => 'ACDEFGHJKLMNPRTUVWXY34679'[Math.floor(Math.random() * 25)]).join(''), ids, orden: barajar(ids), cartones: crearCartones(ids, c.cartones, c.tam), i: -1, revelada: false, premios: [], nombres: {} });
        guardar(p); jugar(p);
      } catch (x) { ocupado = ''; pintar(); throw x.message === 'pocas-canciones' ? new Error(t('No hay bastantes canciones para tantos cartones distintos.')) : x; }
    },
  }, 'preparando');
  pintar();
}
export const NOMBRES = () => ({ linea: t('Línea'), esquinas: t('Cuatro esquinas'), bingo: t('Bingo') });

export function jugar(p) {
  const T = p.cfg.tam;
  const sonadas = () => p.orden.slice(0, p.i + 1);
  const cancion = () => bib.una(p.orden[p.i]);
  const premiosActivos = ['linea', 'esquinas', 'bingo'].filter((k) => p.cfg[k]);
  const est = p.i < 0 ? estimarBingo(p.cartones.slice(0, 40), T, p.ids, p.cfg.lineasTodas) : null;

  const sonar = (c, op) => { motor.poner(c, { segundos: p.cfg.segundos || null, ...op }); };
  const siguiente = () => {
    if (p.i >= p.orden.length - 1) return aviso(t('Ya han sonado todas las canciones.'));
    p.i++; p.revelada = false; marcarUsada(p.orden[p.i]); guardar(p); sonar(cancion());
  };
  const revelar = () => { if (p.i >= 0) { p.revelada = !p.revelada; guardar(p); pintar(); } };
  // Quién tendría ya premio sin haberlo cantado
  const vigilar = () => premiosActivos.filter((k) => !p.premios.some((x) => x.premio === k)).map((k) => {
    const n = p.cartones.map((c, i) => [i + 1, evaluarCarton(c, T, sonadas(), p.cfg.lineasTodas)[k]]).filter((x) => x[1]).map((x) => x[0]);
    return n.length ? `${NOMBRES()[k]}: ${t('cartón')} ${n.slice(0, 6).join(', ')}${n.length > 6 ? '…' : ''}` : '';
  }).filter(Boolean);

  function comprobar(num) {
    const c = p.cartones[num - 1];
    const r = evaluarCarton(c, T, sonadas(), p.cfg.lineasTodas);
    const filas = premiosActivos.map((k) => `<li class="${r[k] ? 'si' : 'no'}"><b>${NOMBRES()[k]}</b> ${r[k] ? t('Conseguido en la canción {n}', { n: r[k] }) : t('Todavía no')}</li>`).join('');
    const libres = premiosActivos.filter((k) => r[k] && !p.premios.some((x) => x.premio === k && x.carton === num));
    efecto(libres.length ? 'bien' : 'mal', ajustes.efectos ? ajustes.volumen : 0);
    return dialogo(`<h2>${t('Cartón {n}', { n: num })}</h2><ul class="veredicto">${filas}</ul>
      <div class="carton-v t${T}">${c.map((id, i) => `<span class="${r.marcadas[i] ? 'm' : ''}">${id ? e(bib.una(id)?.titulo || '?') : '★'}</span>`).join('')}</div>
      <p>${t('Le faltan {n} para el bingo.', { n: r.faltan })}</p>
      ${libres.length ? `<label>${t('¿Quién lo tiene?')} <input id="ganador" maxlength="30" value="${e(p.nombres[num] || '')}"></label>` : ''}`, {
      ancho: 'ancha',
      botones: [[t('Cerrar'), null], ...libres.map((k) => [t('¡{p}!', { p: NOMBRES()[k] }), (d) => ({ k, nombre: d.querySelector('#ganador').value.trim() })])],
    }).then((v) => {
      if (!v) return;
      if (v.nombre) p.nombres[num] = v.nombre;
      p.premios.push({ premio: v.k, carton: num, nombre: v.nombre || t('Cartón {n}', { n: num }), cancion: p.i + 1 });
      p.fiesta = p.premios.length - 1;
      if (v.k === 'bingo') { p.acabada = true; motor.pausar(); }
      guardar(p); pintar(); confeti(); efecto('fanfarria', ajustes.efectos ? ajustes.volumen : 0);
      p.fiesta = null;
    });
  }

  function escena() {
    if (p.fiesta != null) {
      const x = p.premios[p.fiesta];
      return `<div class="centro ganador"><h1 class="enorme">${t('¡{p}!', { p: NOMBRES()[x.premio] })}</h1><h2>${e(x.nombre)}</h2></div>`;
    }
    if (p.i < 0) return `<div class="centro">${discoHTML()}<h1 class="enorme">${t('Bingo musical')}</h1><p>${t('{c} cartones · {n} canciones', { c: p.cartones.length, n: p.orden.length })} · ${t('Partida')} ${p.codigo}</p></div>`;
    const prev = sonadas().slice(p.revelada ? 0 : 0, -1).slice(-6).reverse().map((id) => bib.una(id)).filter(Boolean);
    return `<div class="centro"><p class="ceja">${t('Canción {i} de {n}', { i: p.i + 1, n: p.orden.length })}</p>
      ${p.revelada ? cartaHTML(cancion()) : discoHTML(`<b>${p.i + 1}</b>`)}${progresoHTML()}
      ${prev.length ? `<ol class="previas"><li class="rot">${t('Han sonado')}</li>${prev.map((c) => `<li>${e(c.titulo)} <i>${e(c.artista)}</i></li>`).join('')}</ol>` : ''}
      ${p.premios.length ? `<p class="premios">${p.premios.map((x) => `<span>${NOMBRES()[x.premio]}: <b>${e(x.nombre)}</b></span>`).join('')}</p>` : ''}</div>`;
  }
  function pintar() {
    const c = cancion(), v = p.i >= 0 ? vigilar() : [];
    plato({
      titulo: t('Bingo musical'), ronda: `${t('Partida')} ${p.codigo}`, escena: escena(), clase: 'c1',
      mandos: p.i < 0
        ? `${boton('imprimir', t('1. Imprimir cartones'), { clase: 'grande' })}${boton('control', t('Hoja de control'))}${boton('sig', '2. ' + t('Empezar a jugar'), { clase: 'pri grande', tecla: '→' })}
           <p class="nota">${t('Con estos cartones, la primera línea suele llegar hacia la canción {l} y el bingo hacia la {b}.', { l: est?.linea ?? '–', b: est?.bingo ?? '–' })}</p>`
        : `${errorHTML()}${mandoPlay()}${boton('rep', '↺ ' + t('Desde el principio'), { tecla: 'R' })}${boton('rev', p.revelada ? t('Ocultar') : t('Revelar'), { tecla: 'Intro' })}${boton('sig', t('Siguiente') + ' →', { clase: 'grande', tecla: '→' })}
           <form class="comprueba"><label>${t('¡Han cantado! Cartón nº')} <input type="number" id="num" min="1" max="${p.cartones.length}"></label>${boton('comp', t('Comprobar'), { clase: 'pri' })}</form>
           ${boton('imprimir', t('Imprimir cartones'), { clase: 'mini' })}${boton('fin', t('Terminar partida'), { clase: 'mini' })}`,
      chivato: c ? `${e(c.titulo)} — ${e(c.artista)} (${c.ano || '?'})${v.length ? `<br>${t('Sin cantar:')} ${v.join(' · ')}` : ''}` : null,
      acciones: {
        play: () => (motor.cancion?.id === c?.id ? motor.alternar() : c ? sonar(c) : siguiente()),
        rep: () => sonar(c), sig: siguiente, rev: revelar,
        reintentar: () => sonar(c), amano: () => sonar(c, { manual: true }),
        // En el bingo no se puede cambiar por otra (los cartones están impresos): se aparta al final
        cambiar: () => { const [x] = p.orden.splice(p.i, 1); p.orden.push(x); if (p.i >= p.orden.length - 1) return aviso(t('Era la última canción.')); guardar(p); sonar(cancion()); pintar(); },
        imprimir: () => imprimirBingo(p), control: () => imprimirControl(p),
        comp: () => { const n = +$('#num').value; if (!(n >= 1 && n <= p.cartones.length)) return aviso(t('Escribe el número que sale arriba en el cartón (1 a {n}).', { n: p.cartones.length }), 'mal'); motor.pausar(); return comprobar(n); },
        fin: async () => { if (await confirmar(t('¿Terminar y borrar esta partida? Los cartones impresos dejarán de servir.'), t('Terminar'))) { await borrarPartida(p.id); ir('inicio'); } },
      },
      teclas: { Espacio: () => $('#mando-play')?.click(), ArrowRight: siguiente, Enter: revelar, r: () => c && sonar(c) },
      salir: () => ir('inicio'),
    });
    $('.comprueba')?.addEventListener('submit', (ev) => { ev.preventDefault(); $('[data-a=comp]').click(); });
  }
  const quitar = seguirMotor(pintar);
  entrar(() => { quitar(); dejarPlato(); });
  pintar();
}
