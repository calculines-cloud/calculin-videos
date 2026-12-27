import { bib, ajustes, nueva, guardar, borrarPartida, plato, dejarPlato, boton, mandoPlay, discoHTML, progresoHTML, cartaHTML, errorHTML, seguirMotor, marcarUsada, escoger, sustituta, responder, motor, vista, entrar, aviso, confirmar, e, t, $ } from './partida.js';
import { huecoCorrecto } from './logica.js';
import { filtroNuevo, panelMusica, accionesMusica, panelEquipos, accionesEquipos, equiposDe, cabecera, opciones, listaSegura, avisoPocas } from './preparar.js';
import { imprimirCartas } from './imprimir.js';
import { ir } from './app.js';

export function preparar() {
  entrar();
  const f = filtroNuevo(), eq = equiposDe();
  const c = { meta: 7, estilo: 'pantalla', cartas: 60, ...(ajustes.cronologia || {}) };
  let ocupado = '';
  const pintar = () => vista(`${cabecera(t('Cronología musical'), t('Escucha y coloca cada canción en su sitio: ¿antes o después?'))}
    <div class="prepara">
    <section class="panel"><h2>${t('¿Cómo jugáis?')}</h2><div class="fichas"><button class="ficha" data-a="estilo" data-v="pantalla" aria-pressed="${c.estilo === 'pantalla'}">${t('En la pantalla')}</button><button class="ficha" data-a="estilo" data-v="cartas" aria-pressed="${c.estilo === 'cartas'}">${t('Con cartas impresas en la mesa')}</button></div>
      <div class="campos">${c.estilo === 'pantalla'
        ? `<label>${t('Gana quien consiga')}<select data-c="meta">${opciones({ 5: t('{n} cartas', { n: 5 }), 7: t('{n} cartas', { n: 7 }), 10: t('{n} cartas', { n: 10 }) }, c.meta)}</select></label>`
        : `<label>${t('Cartas de la baraja')}<select data-c="cartas">${opciones({ 40: '40', 60: '60', 80: '80', 120: '120' }, c.cartas)}</select></label>`}</div></section>
    ${panelMusica(f, { anoOk: true })}${c.estilo === 'pantalla' ? panelEquipos(eq) : ''}
    <div class="arranca">${ocupado ? `<p class="ocupado">${e(ocupado)}</p>` : boton('crear', t('¡A jugar!'), { clase: 'pri grande' })}<p class="nota">${t('Solo se usan canciones con el año contrastado en varias fuentes.')}</p></div></div>`, {
    inicio: () => ir('inicio'), ...accionesMusica(f, pintar), ...accionesEquipos(eq, pintar),
    estilo: (b) => { c.estilo = b.dataset.v; pintar(); }, meta: (b) => { c.meta = +b.value; }, cartas: (b) => { c.cartas = +b.value; },
    crear: async () => {
      const estado = (x) => { ocupado = x; const p = $('.ocupado'); p ? (p.textContent = x) : pintar(); };
      estado(t('Preparando…'));
      const n = c.estilo === 'cartas' ? c.cartas : eq.length * (c.meta + 4) + 4;
      const filtro = { ...f, anoOk: true };
      const l = await listaSegura(n, filtro, escoger, estado).finally(() => { ocupado = ''; });
      if (l.length < Math.min(n, eq.length * 3 + 6)) { pintar(); return avisoPocas(l.length); }
      ajustes.cronologia = c;
      const ids = l.map((x) => x.id);
      const p = c.estilo === 'cartas'
        ? nueva('cronologia', { estilo: 'cartas', mazo: ids, carta: null, revelada: false })
        : nueva('cronologia', { estilo: 'pantalla', meta: c.meta, filtro, equipos: eq.map((nombre, i) => ({ nombre, cartas: [ids[i]], fichas: 1 })), mazo: ids.slice(eq.length), i: 0, turno: 0, hueco: null, fase: 'elegir', gana: null });
      guardar(p); jugar(p);
    },
  }, 'preparando');
  pintar();
}

export function jugar(p) { return p.estilo === 'cartas' ? conCartas(p) : enPantalla(p); }

function enPantalla(p) {
  const c = () => bib.una(p.mazo[p.i]);
  const eq = () => p.equipos[p.turno];
  const anos = (x) => x.cartas.map((id) => bib.una(id)?.ano ?? 0);
  const sonar = (op) => { marcarUsada(p.mazo[p.i]); motor.poner(c(), { segundos: 60, ...op }); };
  const pintarYa = () => { guardar(p); pintar(); };
  const avanzar = () => {
    if (p.i >= p.mazo.length - 1) {
      const s = sustituta(null, p.filtro, [...p.mazo, ...p.equipos.flatMap((x) => x.cartas)]);
      if (!s) return aviso(t('Se ha acabado la baraja.'));
      p.mazo.push(s.id);
    }
    p.i++; p.hueco = null; p.fase = 'elegir';
  };
  const revelar = () => {
    if (p.fase !== 'elegir') return;
    if (p.hueco === null) return aviso(t('Primero elegid un hueco en la línea.'));
    p.bien = huecoCorrecto(anos(eq()), p.hueco, c().ano);
    p.fase = 'visto';
    if (p.bien) eq().cartas.splice(p.hueco, 0, c().id);
    if (eq().cartas.length >= p.meta) { p.gana = p.turno; p.acabada = true; }
    responder(p.gana !== null ? 'fiesta' : p.bien ? 'bien' : 'mal', p.bien ? { equipo: p.turno, mas: 1 } : {});
    pintarYa();
  };
  const siguiente = () => {
    if (p.gana !== null) return;
    if (p.fase === 'elegir') return aviso(t('Revelad antes la respuesta.'));
    p.turno = (p.turno + 1) % p.equipos.length; avanzar(); guardar(p); sonar();
  };
  function escena() {
    const x = eq(), cs = x.cartas.map((id) => bib.una(id)).filter(Boolean);
    const linea = [];
    const visto = p.fase === 'visto';
    cs.forEach((k, i) => {
      if (!visto) linea.push(`<button class="aqui ${p.hueco === i ? 'sel' : ''}" data-a="hueco" data-v="${i}" aria-label="${t('Antes de {a}', { a: k.ano })}">${p.hueco === i ? '?' : '+'}</button>`);
      linea.push(`<div class="cc ${visto && p.bien && i === p.hueco ? 'nueva' : ''}"><b>${k.ano}</b><span>${e(k.titulo)}</span><i>${e(k.artista)}</i></div>`);
    });
    if (!visto) linea.push(`<button class="aqui ${p.hueco === cs.length ? 'sel' : ''}" data-a="hueco" data-v="${cs.length}" aria-label="${t('Al final')}">${p.hueco === cs.length ? '?' : '+'}</button>`);
    return `<div class="centro crono">${p.gana !== null ? `<h1 class="enorme">${t('¡Gana {e}!', { e: e(p.equipos[p.gana].nombre) })}</h1>` : `<p class="ceja eq${p.turno % 6}">${t('Turno de {e}', { e: e(x.nombre) })}</p>`}
      ${visto ? `<div class="${p.bien ? 'acierto' : 'error'}">${cartaHTML(c())}<p class="sello">${p.bien ? t('¡Bien colocada!') : t('¡No era ahí!')}</p></div>` : discoHTML('<b>?</b>') + progresoHTML()}
      <div class="linea">${linea.join('')}</div></div>`;
  }
  function pintar() {
    const visto = p.fase === 'visto';
    plato({
      titulo: t('Cronología musical'), ronda: t('Gana quien consiga {n} cartas', { n: p.meta }), escena: escena(), clase: 'c2',
      marcador: p.equipos.map((x, i) => ({ nombre: x.nombre, puntos: x.cartas.length, turno: i === p.turno })),
      lateral: `<h3>${t('Marcador')}</h3>${p.equipos.map((x, i) => `<div class="fila eq${i % 6} ${i === p.turno ? 'turno' : ''}"><b>${e(x.nombre)}</b><span>${x.cartas.length}</span><small>${t('Fichas')}: ${x.fichas} <button class="b mini" data-a="ficha" data-i="${i}" data-d="-1" ${x.fichas ? '' : 'disabled'} aria-label="${t('Quitar ficha')}">−</button><button class="b mini" data-a="ficha" data-i="${i}" data-d="1" aria-label="${t('Dar ficha')}">+</button></small></div>`).join('')}
        <p class="nota">${t('Quien diga el título y el artista gana una ficha. Con una ficha se puede saltar una canción.')}</p>`,
      mandos: `${errorHTML()}${mandoPlay()}${visto ? boton('sig', t('Siguiente equipo') + ' →', { clase: 'pri grande', tecla: '→', dis: p.gana !== null }) : boton('rev', t('Revelar'), { clase: 'grande', tecla: 'Intro' }) + boton('saltar', t('Saltar (1 ficha)'), { dis: !eq().fichas })}${boton('fin', t('Terminar partida'), { clase: 'mini' })}`,
      chivato: `${e(c().titulo)} — ${e(c().artista)} (${c().ano})`,
      acciones: {
        play: () => (motor.cancion?.id === c().id ? motor.alternar() : sonar()),
        hueco: (b) => { p.hueco = +b.dataset.v; pintarYa(); }, rev: revelar, sig: siguiente,
        ficha: (b) => { const x = p.equipos[+b.dataset.i]; x.fichas = Math.max(0, x.fichas + +b.dataset.d); pintarYa(); },
        saltar: () => { eq().fichas--; avanzar(); guardar(p); sonar(); pintar(); },
        reintentar: () => sonar(), amano: () => sonar({ manual: true }),
        cambiar: () => { avanzar(); guardar(p); sonar(); pintar(); },
        fin: async () => { if (await confirmar(t('¿Terminar y borrar esta partida?'), t('Terminar'))) { await borrarPartida(p.id); ir('inicio'); } },
      },
      teclas: { Espacio: () => $('#mando-play')?.click(), Enter: revelar, ArrowRight: siguiente },
      salir: () => ir('inicio'),
    });
  }
  const quitar = seguirMotor(pintar);
  entrar(() => { quitar(); dejarPlato(); });
  pintar();
}

// Modo mesa: cartas de papel numeradas. Se roba una carta, se dice el número y la aplicación la pone.
function conCartas(p) {
  const c = () => (p.carta ? bib.una(p.mazo[p.carta - 1]) : null);
  const sonar = (op) => { marcarUsada(c().id); motor.poner(c(), { segundos: 90, ...op }); };
  function pintar() {
    const k = c();
    plato({
      titulo: t('Cronología musical'), ronda: t('Con cartas impresas en la mesa'), clase: 'c2',
      escena: `<div class="centro">${!k ? `${discoHTML()}<h1>${t('Robad una carta y decid su número')}</h1>` : `<p class="ceja">${t('Carta {n}', { n: p.carta })}</p>${p.revelada ? cartaHTML(k) : discoHTML(`<b>${p.carta}</b>`)}${progresoHTML()}`}</div>`,
      mandos: `${errorHTML()}<form class="comprueba"><label>${t('Número de carta')} <input type="number" id="num" min="1" max="${p.mazo.length}"></label>${boton('poner', '▶ ' + t('Poner'), { clase: 'pri' })}</form>${k ? mandoPlay() + boton('rev', p.revelada ? t('Ocultar') : t('Revelar'), { tecla: 'Intro' }) : ''}${boton('imprimir', t('Imprimir las cartas'), { clase: k ? 'mini' : 'grande' })}${boton('fin', t('Terminar partida'), { clase: 'mini' })}`,
      chivato: k ? `${e(k.titulo)} — ${e(k.artista)} (${k.ano})` : null,
      acciones: {
        poner: () => { const n = +$('#num').value; if (!(n >= 1 && n <= p.mazo.length)) return aviso(t('Escribe un número de carta entre 1 y {n}.', { n: p.mazo.length }), 'mal'); p.carta = n; p.revelada = false; guardar(p); sonar(); pintar(); },
        play: () => (motor.cancion?.id === k.id ? motor.alternar() : sonar()),
        rev: () => { p.revelada = !p.revelada; if (p.revelada) responder('revela'); guardar(p); pintar(); }, imprimir: () => imprimirCartas(p),
        reintentar: () => sonar(), amano: () => sonar({ manual: true }), cambiar: () => aviso(t('Esta carta ya está impresa: apartadla y robad otra.')),
        fin: async () => { if (await confirmar(t('¿Terminar y borrar esta partida? Las cartas impresas dejarán de servir.'), t('Terminar'))) { await borrarPartida(p.id); ir('inicio'); } },
      },
      teclas: { Espacio: () => $('#mando-play')?.click(), Enter: () => $('[data-a=rev]')?.click() }, salir: () => ir('inicio'),
    });
    $('.comprueba').addEventListener('submit', (ev) => { ev.preventDefault(); $('[data-a=poner]').click(); });
  }
  const quitar = seguirMotor(pintar);
  entrar(() => { quitar(); dejarPlato(); });
  pintar();
}
