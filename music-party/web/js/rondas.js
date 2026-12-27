// Motor común de los juegos por rondas: temazo, trivial, letra, ruleta, año, ¿de quién es? y el Gran concurso.
import { bib, ajustes, nueva, guardar, borrarPartida, plato, dejarPlato, boton, mandoPlay, discoHTML, progresoHTML, cartaHTML, errorHTML, seguirMotor, marcarUsada, escoger, sustituta, responder, motor, vista, entrar, aviso, confirmar, e, t, $ } from './partida.js';
import { crearPregunta, puntosDe, podio, barajar, norma, fuenteDe } from './logica.js';
import { filtroNuevo, panelMusica, accionesMusica, panelEquipos, accionesEquipos, equiposDe, cabecera, opciones, listaSegura, avisoPocas } from './preparar.js';
import { imprimirHoja } from './imprimir.js';
import { efecto, quieto } from './util.js';
import { ir } from './app.js';

const NIVELES = [2, 5, 10, 20, 30];
export const JUEGOS = () => ({
  temazo: [t('Adivina el temazo'), t('Suenan dos segundos. ¿Nadie? Cinco. Cuanto antes aciertes, más puntos.')],
  letra: [t('Completa la letra'), t('La música se para… y hay que seguir cantando.')],
  trivial: [t('Trivial musical'), t('Cuatro opciones y una sola buena.')],
  ruleta: [t('Ruleta musical'), t('Gira la ruleta y que decida la suerte: cantar, bailar, mímica…')],
  dequien: [t('¿De quién es esta canción?'), t('Cada persona elige las suyas en secreto. ¿Quién ha puesto esta?')],
  ano: [t('¿De qué año es?'), t('Acercarse también puntúa.')],
  concurso: [t('El gran concurso'), t('Varias pruebas seguidas, un solo marcador y un podio.')],
});
// Retos de la ruleta: [nombre, explicación, puntos, ¿suena la canción antes de revelar?, segundos]
export const RETOS = () => [
  ['titulo', t('Título exprés'), t('Suenan 5 segundos. Decid el título.'), 3, 5],
  ['baile', t('¡A bailar!'), t('Todo el equipo a la pista hasta que pare. Los demás votan si se lo ha ganado.'), 2, 30],
  ['ano', t('Viaje en el tiempo'), t('Decid el año. Vale fallar por tres.'), 3, 25],
  ['canta', t('Seguid cantando'), t('Cuando se pare la música, el equipo sigue cantando un poco más.'), 3, 20],
  ['artista', t('¿Quién canta?'), t('Decid el artista o el grupo.'), 2, 20],
  ['mimica', t('Mímica'), t('Una persona mira el título en secreto y lo representa sin hablar. Tenéis un minuto.'), 3, 0],
  ['doble', t('Todo o nada'), t('Título, artista y década. Si falla algo, cero.'), 6, 20],
  ['tararea', t('Tarareo'), t('Una persona mira el título en secreto y lo tararea sin letra.'), 3, 0],
];
const reto = (k) => RETOS().find((x) => x[0] === k);
const PLANES = { corto: [['temazo', 4], ['trivial', 4], ['ano', 2], ['ruleta', 2]], medio: [['temazo', 5], ['trivial', 6], ['letra', 3], ['ano', 4], ['ruleta', 4]], largo: [['temazo', 8], ['trivial', 8], ['letra', 5], ['ano', 6], ['ruleta', 8]] };

function hacerRonda(tipo, c) {
  const r = { tipo, id: c.id, fase: 'jugar', logros: {} };
  if (tipo === 'temazo') r.nivel = 0;
  if (tipo === 'trivial') r.q = crearPregunta(c, bib.lista) || undefined;
  if (tipo === 'letra') r.k = c.pausas.length ? Math.floor(Math.random() * c.pausas.length) : -1;
  if (tipo === 'ruleta') r.fase = 'girar';
  return r;
}
async function crearRondas(plan, f, estado) {
  // Primero las que tienen requisitos (letra, año); el resto se reparte la selección general.
  const ids = new Set(), salen = {};
  const coger = async (n, extra) => {
    const l = (await listaSegura(n + ids.size, { ...f, ...extra }, escoger, estado)).filter((c) => !ids.has(c.id)).slice(0, n);
    l.forEach((c) => ids.add(c.id)); return l;
  };
  for (const [tipo, n] of plan) {
    if (tipo === 'letra') {
      const con = escoger(n, { ...f, publico: '', decadas: [], edades: '', dificultad: 'normal', pausas: true }).filter((c) => !ids.has(c.id));
      const prep = con.slice(0, f.soloHuecos ? n : Math.ceil(n / 2)); prep.forEach((c) => ids.add(c.id));
      salen.letra = [...prep, ...(f.soloHuecos ? [] : await coger(n - prep.length, {}))];
    } else salen[tipo] = await coger(n, tipo === 'ano' || tipo === 'ruleta' ? { anoOk: true } : {});
  }
  return plan.flatMap(([tipo]) => salen[tipo].map((c) => hacerRonda(tipo, c)));
}

export function preparar(juego) {
  if (juego === 'dequien') return prepararDeQuien();
  entrar();
  const f = filtroNuevo(), eq = equiposDe();
  const c = { n: { temazo: 10, letra: 6, trivial: 12, ruleta: 10, ano: 10 }[juego], largo: 'medio', marcador: true, soloHuecos: false, ...(ajustes['r_' + juego] || {}) };
  let ocupado = '';
  const huecos = bib.lista.filter((x) => x.pausas.length && fuenteDe(x, ajustes.modo)).length;
  const pintar = () => vista(`${cabecera(...JUEGOS()[juego])}<div class="prepara">
    ${panelMusica(f)}
    <section class="panel"><h2>${t('La partida')}</h2><div class="campos">
      ${juego === 'concurso'
        ? `<label>${t('Duración')}<select data-c="largo">${opciones({ corto: t('Corto · 12 pruebas, unos 20 minutos'), medio: t('Medio · 22 pruebas, unos 40 minutos'), largo: t('Largo · 35 pruebas, más de una hora') }, c.largo)}</select></label>`
        : `<label>${t('Cuántas canciones')}<input type="number" id="r-n" min="1" max="60" data-c="n" value="${c.n}"></label>`}</div>
      <label class="marca"><input type="checkbox" data-c="marcador" ${c.marcador ? 'checked' : ''}> ${t('Llevar marcador')}</label>
      ${juego === 'letra' ? `<label class="marca"><input type="checkbox" data-c="soloHuecos" ${c.soloHuecos ? 'checked' : ''}> ${t('Solo canciones con el hueco ya preparado')} (${huecos})</label><p class="nota">${t('En las demás paras tú la música cuando quieras y sigues para comprobar. Puedes preparar huecos con su solución desde la Biblioteca, editando la canción.')}</p>` : ''}
      ${juego === 'trivial' ? boton('abcd', t('Imprimir tarjetas A-B-C-D'), { clase: 'mini' }) : ''}
      ${['temazo', 'ano', 'concurso', 'letra'].includes(juego) ? boton('hoja', t('Imprimir hojas de respuestas'), { clase: 'mini' }) : ''}</section>
    ${c.marcador ? panelEquipos(eq) : ''}
    <div class="arranca">${ocupado ? `<p class="ocupado" role="status">${e(ocupado)}</p>` : boton('crear', t('¡A jugar!'), { clase: 'pri grande' })}</div></div>`, {
    inicio: () => ir('inicio'), ...accionesMusica(f, pintar), ...accionesEquipos(eq, pintar),
    n: (b) => { c.n = Math.max(1, Math.min(60, +b.value || 10)); pintar(); }, largo: (b) => { c.largo = b.value; },
    marcador: (b) => { c.marcador = b.checked; pintar(); }, soloHuecos: (b) => { c.soloHuecos = b.checked; },
    abcd: () => imprimirHoja('abcd'), hoja: () => imprimirHoja('respuestas'),
    crear: () => crear(juego, f, c, c.marcador ? eq : [], (x) => { ocupado = x; const p = $('.ocupado'); x && p ? (p.textContent = x) : pintar(); }),
  }, 'preparando');
  pintar();
}
export async function crear(juego, f, c, eq, estado) {
  estado(t('Preparando…'));
  const plan = juego === 'concurso' ? PLANES[c.largo] : [[juego, c.n]];
  let rondas;
  try { rondas = await crearRondas(plan, { ...f, soloHuecos: c.soloHuecos }, estado); } finally { estado(''); }
  if (!rondas.length || (rondas.length < plan.reduce((s, x) => s + x[1], 0) / 2 && !c.soloHuecos)) return avisoPocas(rondas.length);
  ajustes['r_' + juego] = c;
  const p = nueva('rondas', { juego, equipos: [...eq], rondas, i: 0, filtro: f, tabla: juego === 'concurso' });
  guardar(p); jugar(p);
}

function prepararDeQuien() {
  entrar(() => {});
  const gente = (ajustes.gente || []).map((x) => ({ nombre: x.nombre, ids: x.ids.filter((i) => bib.una(i)) }));
  if (!gente.length) gente.push({ nombre: t('Jugador {n}', { n: 1 }), ids: [] }, { nombre: t('Jugador {n}', { n: 2 }), ids: [] });
  let abierto = 0, q = '', ocupado = '';
  const salvar = () => { ajustes.gente = gente; import('./partida.js').then((m) => m.guardarAjustes()); };
  const halladas = () => { const x = norma(q).split(' ').filter(Boolean); return x.length ? bib.lista.filter((c) => fuenteDe(c, ajustes.modo) && x.every((w) => norma(c.titulo + ' ' + c.artista).includes(w))).sort((a, b) => b.fama - a.fama).slice(0, 8) : []; };
  const lista = () => halladas().map((c) => `<li><button data-a="poner" data-id="${c.id}">+ ${e(c.titulo)} <i>${e(c.artista)}</i></button></li>`).join('') || (q ? `<li class="nota">${t('No está en la biblioteca. Puedes añadirla desde Biblioteca.')}</li>` : '');
  const pintar = () => vista(`${cabecera(...JUEGOS().dequien)}<div class="prepara">
    <section class="panel"><h2>${t('Las canciones de cada uno')}</h2><p class="nota">${t('Reparte las papeletas, recógelas en secreto y apunta aquí las canciones. Lo ideal son dos o tres por persona.')} ${boton('papeletas', t('Imprimir papeletas'), { clase: 'mini' })}</p>
      ${gente.map((g, i) => `<div class="persona ${i === abierto ? 'abierta' : ''}"><input data-c="nombre" data-i="${i}" id="g-${i}" value="${e(g.nombre)}" maxlength="24" aria-label="${t('Nombre')}">
        <button class="b mini" data-a="abrir" data-i="${i}">${t('Canciones: {n}', { n: g.ids.length })} ${i === abierto ? '▾' : '▸'}</button><button class="x" data-a="echar" data-i="${i}" aria-label="${t('Quitar')}" ${gente.length < 3 ? 'disabled' : ''}>×</button>
        ${i === abierto ? `<div class="busca"><ul class="elegidas">${g.ids.map((id) => `<li>${e(bib.una(id).titulo)} <i>${e(bib.una(id).artista)}</i> <button class="x" data-a="sacar" data-id="${id}" aria-label="${t('Quitar')}">×</button></li>`).join('')}</ul>
          <input id="q-cancion" data-i="buscar" placeholder="${t('Busca por título o artista…')}" value="${e(q)}"><ul class="halladas">${lista()}</ul></div>` : ''}</div>`).join('')}
      ${boton('otra', '+ ' + t('Añadir persona'))}</section>
    <div class="arranca">${ocupado ? `<p class="ocupado">${e(ocupado)}</p>` : boton('crear', t('¡A jugar!'), { clase: 'pri grande', dis: gente.filter((g) => g.ids.length).length < 2 })}</div></div>`, {
    inicio: () => ir('inicio'), papeletas: () => imprimirHoja('papeletas'),
    nombre: (b) => { gente[+b.dataset.i].nombre = b.value.trim() || t('Jugador {n}', { n: +b.dataset.i + 1 }); salvar(); },
    abrir: (b) => { abierto = +b.dataset.i === abierto ? -1 : +b.dataset.i; q = ''; pintar(); $('#q-cancion')?.focus(); },
    echar: (b) => { gente.splice(+b.dataset.i, 1); abierto = -1; salvar(); pintar(); },
    otra: () => { gente.push({ nombre: t('Jugador {n}', { n: gente.length + 1 }), ids: [] }); abierto = gente.length - 1; q = ''; salvar(); pintar(); $('#g-' + abierto).select(); },
    buscar: (b) => { q = b.value; $('.halladas').innerHTML = lista(); },
    poner: (b) => { const id = +b.dataset.id; if (gente.some((g) => g.ids.includes(id))) return aviso(t('Esa canción ya la ha elegido alguien.'), 'mal'); gente[abierto].ids.push(id); q = ''; salvar(); pintar(); $('#q-cancion').focus(); },
    sacar: (b) => { gente[abierto].ids = gente[abierto].ids.filter((x) => x !== +b.dataset.id); salvar(); pintar(); },
    crear: () => {
      const g = gente.filter((x) => x.ids.length);
      const rondas = barajar(g.flatMap((x, i) => x.ids.map((id) => ({ ...hacerRonda('dequien', bib.una(id)), de: i }))));
      const p = nueva('rondas', { juego: 'dequien', equipos: g.map((x) => x.nombre), rondas, i: 0, filtro: filtroNuevo() });
      guardar(p); jugar(p);
    },
  }, 'preparando');
  pintar();
}

const PREGUNTAS = () => ({ titulo: t('¿Cómo se titula esta canción?'), artista: t('¿Quién canta esta canción?'), ano: t('¿De qué año es esta canción?'), decada: t('¿De qué década es esta canción?'), antigua: t('¿Cuál de estas canciones es la más antigua?') });

export function jugar(p) {
  const r = () => p.rondas[p.i];
  const c = () => bib.una(r().id);
  const hayEq = p.equipos.length > 0;
  const turno = () => (hayEq ? p.rondas.slice(0, p.i).filter((x) => x.tipo === r().tipo).length % p.equipos.length : 0);
  const son = (k) => efecto(k, ajustes.efectos ? ajustes.volumen : 0);
  const ya = () => { guardar(p); pintar(); };
  const suena = (op) => { marcarUsada(r().id); return motor.poner(c(), op); };

  // Qué se puede conseguir en esta ronda: [clave, texto, puntos, grupo excluyente]
  function logros() {
    const x = r();
    if (x.tipo === 'temazo') return [['titulo', t('Título'), 5 - x.nivel], ['artista', t('Artista'), 5 - x.nivel]];
    if (x.tipo === 'trivial') return [['ok', t('Acierta'), 2]];
    if (x.tipo === 'letra') return [['ok', t('Bien cantada'), 3], ['casi', t('Casi'), 1]];
    if (x.tipo === 'ano') return [['exacto', t('Exacto'), 5], ['dos', '±2', 3], ['cinco', '±5', 1]];
    if (x.tipo === 'ruleta') return x.reto ? [['ok', t('Conseguido'), reto(x.reto)[3]]] : [];
    return [['ok', t('Acierta'), 2]];
  }
  const excluye = () => ['ano', 'letra'].includes(r().tipo);

  function tocar() {
    const x = r();
    if (motor.cancion?.id === x.id && ['sonando', 'pausa'].includes(motor.estado)) return motor.alternar();
    if (x.fase === 'visto') return suena({});
    if (x.tipo === 'temazo') return suena({ segundos: NIVELES[x.nivel] });
    if (x.tipo === 'letra' && x.k >= 0) { const h = c().pausas[x.k]; const d = Math.max(c().inicio ?? 0, h.t - 15); return suena({ desde: d, segundos: h.t - d }); }
    if (x.tipo === 'ruleta') return x.fase === 'jugar' && reto(x.reto)[4] ? suena({ segundos: reto(x.reto)[4] }) : aviso(t('En este reto la canción suena al revelar.'));
    if (x.tipo === 'trivial' && x.q?.tipo === 'antigua') return aviso(t('En esta pregunta la canción suena al revelar.'));
    return suena({ segundos: x.tipo === 'letra' ? null : 40 });
  }
  function mas() { const x = r(); if (x.tipo !== 'temazo' || x.nivel >= NIVELES.length - 1 || x.fase !== 'jugar') return; x.nivel++; guardar(p); suena({ segundos: NIVELES[x.nivel] }); pintar(); }
  function revelar() {
    const x = r();
    if (p.tabla || p.final || x.fase !== 'jugar') return;
    x.fase = 'visto'; responder('revela');
    if (x.tipo === 'letra' && motor.estado !== 'vacio') { const h = c().pausas[x.k]; if (h) suena({ desde: Math.max(0, h.t - 4), segundos: 14 }); else if (motor.estado === 'pausa') motor.seguir(); }
    else if (motor.estado === 'pausa') motor.seguir();
    else if (!motor.sonando && motor.estado !== 'error') suena({ segundos: 30 });
    ya();
  }
  function siguiente() {
    if (p.final) return;
    if (p.tabla) { p.tabla = false; return ya(); }
    if (r().fase !== 'visto') return aviso(t('Revela antes la respuesta (Intro) o usa «Saltar».'));
    avanzar();
  }
  function avanzar() {
    motor.parar();
    if (p.i >= p.rondas.length - 1) { p.final = true; p.acabada = true; if (hayEq) responder('podio'); return ya(); }
    const antes = r().tipo;
    p.i++;
    p.tabla = p.juego === 'concurso' && r().tipo !== antes;
    ya();
    if (!p.tabla && r().tipo !== 'ruleta' && !(r().tipo === 'trivial' && r().q?.tipo === 'antigua')) tocar();
  }
  let girando;
  function girar() {
    const x = r();
    if (x.fase !== 'girar') return;
    const l = RETOS(), recientes = p.rondas.slice(Math.max(0, p.i - 4), p.i).map((y) => y.reto);
    const k = barajar(l.map((_, i) => i).filter((i) => !recientes.includes(l[i][0])))[0];
    x.reto = l[k][0]; x.giro = 360 * 5 - (k * 45 + 22.5); x.fase = 'girando';
    let n = 0; const tic = setInterval(() => (++n > 14 ? clearInterval(tic) : son('tic')), 190);
    pintar();
    girando = setTimeout(() => { x.fase = 'jugar'; responder('bien'); ya(); }, quieto() ? 400 : 4200);
  }
  function cambiar() {
    const evitar = p.rondas.map((x) => x.id);
    const s = sustituta(c(), { ...p.filtro, anoOk: ['ano', 'ruleta'].includes(r().tipo), pausas: false }, evitar);
    if (!s) return aviso(t('No quedan más canciones con estos filtros.'), 'mal');
    motor.parar();
    if (r().tipo === 'dequien') return aviso(t('Esta canción la ha elegido alguien: ponla a mano o salta la ronda.'), 'mal');
    p.rondas[p.i] = { ...hacerRonda(r().tipo, s), ...(r().reto ? { reto: r().reto, fase: 'jugar' } : {}) };
    ya();
  }

  const rueda = (x) => {
    const l = RETOS(), pt = (g, R) => `${(R * Math.sin(g * Math.PI / 180)).toFixed(1)} ${(-R * Math.cos(g * Math.PI / 180)).toFixed(1)}`;
    return `<div class="rueda ${x.fase === 'girando' ? 'gira' : ''}" style="--giro:${x.giro || 0}deg"><svg viewBox="-105 -105 210 210" role="img" aria-label="${t('Ruleta musical')}"><g class="disco-r">${l.map((y, i) => `<path class="q${i}" d="M0 0L${pt(i * 45, 100)}A100 100 0 0 1 ${pt(i * 45 + 45, 100)}Z"/><text transform="rotate(${i * 45 + 22.5}) translate(0 -58) rotate(90)" text-anchor="middle" dominant-baseline="middle">${e(y[1])}</text>`).join('')}<circle r="13"/></g><path class="aguja" d="M-7 -105L7 -105L0 -88Z"/></svg></div>`;
  };
  const tablaHTML = (grande) => {
    const l = podio(p.equipos, p.rondas);
    return grande ? `<div class="podio">${l.slice(0, 3).map((x) => `<div class="p${x.puesto} eq${x.i % 6}"><b>${e(x.nombre)}</b><span>${x.puntos}</span></div>`).join('')}</div>${l.length > 3 ? `<ol start="4" class="resto">${l.slice(3).map((x) => `<li>${e(x.nombre)} · ${x.puntos}</li>`).join('')}</ol>` : ''}`
      : `<ol class="tabla">${l.map((x) => `<li class="eq${x.i % 6}"><i>${x.puesto}</i><b>${e(x.nombre)}</b><span>${x.puntos}</span></li>`).join('')}</ol>`;
  };
  function escena() {
    if (p.final) return `<div class="centro"><h1 class="enorme">${hayEq ? t('¡Y el podio es…!') : t('¡Hasta la próxima!')}</h1>${hayEq ? tablaHTML(true) : discoHTML()}</div>`;
    const x = r(), k = c(), visto = x.fase === 'visto', J = JUEGOS();
    if (p.tabla) return `<div class="centro prueba"><p class="ceja">${p.i ? t('Siguiente prueba') : t('Primera prueba')}</p><h1 class="enorme">${J[x.tipo][0]}</h1><p>${J[x.tipo][1]}</p>${hayEq && p.i ? tablaHTML() : ''}</div>`;
    const cabeza = `<p class="ceja">${p.juego === 'concurso' ? `${J[x.tipo][0]} · ` : ''}${t('Ronda {i} de {n}', { i: p.i + 1, n: p.rondas.length })}</p>`;
    let m = '';
    if (x.tipo === 'trivial' && x.q) {
      m = `<h1>${PREGUNTAS()[x.q.tipo]}</h1>${x.q.tipo === 'antigua' && !visto ? '' : progresoHTML()}<div class="opciones">${x.q.opciones.map((o, i) => `<div class="op ${visto ? (i === x.q.correcta ? 'buena' : 'mala') : ''}"><b>${'ABCD'[i]}</b><span>${e(x.q.tipo === 'decada' ? t('Años {d}', { d: +o < 2000 ? o.slice(2) : o }) : o)}</span></div>`).join('')}</div>${visto ? `<p class="pie-carta">${e(k.titulo)} — ${e(k.artista)}${k.ano ? ` (${k.ano})` : ''}</p>` : ''}`;
    } else if (x.tipo === 'ruleta' && ['girar', 'girando'].includes(x.fase)) {
      m = `${hayEq ? `<h1 class="turno eq${turno() % 6}">${t('Turno de {e}', { e: e(p.equipos[turno()]) })}</h1>` : ''}${rueda(x)}`;
    } else if (visto) {
      m = x.tipo === 'dequien' ? `${cartaHTML(k)}<p class="sello">${t('La ha puesto…')} <b>${e(p.equipos[x.de])}</b></p>`
        : x.tipo === 'letra' && x.k >= 0 ? `<div class="letra"><p>${e(k.pausas[x.k].pista)}</p><h1>${e(k.pausas[x.k].solucion)}</h1></div><p class="pie-carta">${e(k.titulo)} — ${e(k.artista)}</p>` : cartaHTML(k);
    } else if (x.tipo === 'temazo') {
      m = `${discoHTML(`<b>${5 - x.nivel}</b>`)}<p class="grandote">${t('{n} puntos por acierto', { n: 5 - x.nivel })}</p><div class="niveles">${NIVELES.map((s, i) => `<i class="${i < x.nivel ? 'ido' : i === x.nivel ? 'es' : ''}">${s} s</i>`).join('')}</div>${progresoHTML()}`;
    } else if (x.tipo === 'letra') {
      m = x.k >= 0 ? `<div class="letra"><p>${e(k.pausas[x.k].pista)}</p><h1 class="puntos">. . . . . .</h1></div>${progresoHTML()}` : `${discoHTML()}<h1>${motor.estado === 'pausa' ? t('¡Ahora vosotros!') : t('Atentos: se va a parar…')}</h1>`;
    } else if (x.tipo === 'ruleta') {
      const y = reto(x.reto);
      m = `${hayEq ? `<p class="turno eq${turno() % 6}">${e(p.equipos[turno()])}</p>` : ''}<h1 class="enorme">${e(y[1])}</h1><p class="grandote">${e(y[2])}</p><p class="premio">${t('{n} puntos', { n: y[3] })}</p>${y[4] ? progresoHTML() : ''}`;
    } else if (x.tipo === 'ano') m = `${discoHTML('<b>?</b>')}<h1>${t('¿De qué año es?')}</h1>${progresoHTML()}`;
    else m = `${discoHTML('<b>?</b>')}<h1>${t('¿Quién ha puesto esta canción?')}</h1>${progresoHTML()}<div class="nombres">${p.equipos.map((n, i) => `<span class="eq${i % 6}">${e(n)}</span>`).join('')}</div>`;
    return `<div class="centro r-${x.tipo}">${cabeza}${m}</div>`;
  }
  function pintar() {
    const x = r(), k = c(), visto = x.fase === 'visto', enJuego = !p.final && !p.tabla;
    if (!k && !p.final) { aviso(t('Esta canción ya no está en la biblioteca: la salto.'), 'mal'); p.rondas.splice(p.i, 1); if (!p.rondas.length) return ir('inicio'); p.i = Math.min(p.i, p.rondas.length - 1); return ya(); }
    const l = enJuego ? logros() : [];
    const puedeMimo = x.tipo === 'ruleta' && x.fase === 'jugar' && !reto(x.reto)[4];
    const lateral = hayEq && !p.final ? `<h3>${t('Marcador')}</h3>${p.equipos.map((n, i) => `<div class="fila eq${i % 6} ${x.tipo === 'ruleta' && enJuego && i === turno() ? 'turno' : ''}"><b>${e(n)}</b><span>${puntosDe(p.rondas, i)}</span>${l.length ? `<div class="logros">${l.map(([a, txt, pts]) => { const v = x.logros[i]?.[a]; return `<button class="b mini" data-a="logro" data-i="${i}" data-k="${a}" data-p="${pts}" aria-pressed="${!!v}">${txt} +${v || pts}</button>`; }).join('')}</div>` : ''}</div>`).join('')}` : '';
    let m = '';
    if (p.final) m = `${boton('inicio', t('Volver al inicio'), { clase: 'pri grande' })}`;
    else if (p.tabla) m = boton('sig', t('¡Empezar la prueba!'), { clase: 'pri grande', tecla: '→' });
    else if (x.fase === 'girar' || x.fase === 'girando') m = boton('girar', t('¡Girar!'), { clase: 'pri grande', tecla: t('Espacio'), dis: x.fase === 'girando' });
    else {
      const sinPlay = !visto && (puedeMimo || (x.tipo === 'trivial' && x.q?.tipo === 'antigua'));
      m = `${errorHTML()}${sinPlay ? '' : mandoPlay()}
        ${x.tipo === 'temazo' && !visto && x.nivel < 4 ? boton('mas', t('Más tiempo: {s} s', { s: NIVELES[x.nivel + 1] }), { tecla: '+' }) : ''}
        ${x.tipo === 'letra' && !visto && x.k < 0 && motor.sonando ? boton('parar', t('¡Parar aquí!'), { clase: 'grande' }) : ''}
        ${visto ? '' : boton('rev', x.tipo === 'letra' && x.k < 0 ? t('Seguir y comprobar') : t('Revelar'), { clase: 'grande', tecla: 'Intro' })}
        ${visto ? boton('sig', (p.i === p.rondas.length - 1 ? t('Final') : t('Siguiente')) + ' →', { clase: 'pri grande', tecla: '→' }) : boton('saltar', t('Saltar'), { clase: 'mini' })}`;
    }
    m += p.final ? '' : boton('fin', t('Terminar partida'), { clase: 'mini' });
    plato({
      titulo: JUEGOS()[p.juego][0], ronda: p.final ? '' : `${p.i + 1}/${p.rondas.length}`, escena: escena(), lateral, marcador: hayEq && !p.final ? p.equipos.map((n, i) => ({ nombre: n, puntos: puntosDe(p.rondas, i), turno: x.tipo === 'ruleta' && enJuego && i === turno() })) : null, mandos: m, clase: 'g-' + p.juego,
      chivato: enJuego && !visto && !['girar', 'girando'].includes(x.fase) ? `${e(k.titulo)} — ${e(k.artista)}${k.ano ? ` (${k.ano})` : ''}${x.q ? ` · ${t('Respuesta')}: ${'ABCD'[x.q.correcta]}` : ''}${x.tipo === 'letra' && x.k >= 0 ? ` · «${e(k.pausas[x.k].solucion)}»` : ''}` : null,
      acciones: {
        play: tocar, mas, rev: revelar, sig: siguiente, saltar: avanzar, girar, cambiar, parar: () => motor.pausar(),
        reintentar: tocar, amano: () => suena({ manual: true }), inicio: () => ir('inicio'),
        logro: (b) => {
          const i = b.dataset.i, a = b.dataset.k, g = x.logros[i] || {};
          if (g[a]) delete g[a]; else { if (excluye()) for (const z in g) delete g[z]; g[a] = +b.dataset.p; responder('toque', { equipo: +i, mas: g[a] }); }
          x.logros[i] = g; ya();
        },
        fin: async () => { if (await confirmar(t('¿Terminar y borrar esta partida?'), t('Terminar'))) { await borrarPartida(p.id); ir('inicio'); } },
      },
      teclas: { Espacio: () => (enJuego && x.fase === 'girar' ? girar() : enJuego ? $('#mando-play')?.click() : siguiente()), Enter: revelar, ArrowRight: siguiente, '+': mas },
      salir: () => ir('inicio'),
    });
  }
  if (!p.final && r().fase === 'girando') r().fase = 'jugar';
  const quitar = seguirMotor(pintar);
  entrar(() => { clearTimeout(girando); quitar(); dejarPlato(); });
  pintar();
}
