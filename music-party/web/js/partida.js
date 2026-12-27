// Estado compartido: biblioteca, ajustes, partida en curso, escenario y pantalla de la tele.
import { $, $$, api, aviso, e, vista, ponerTeclas, entrar, confirmar, dialogo, mmss, efecto, confeti, DURA } from './util.js';
import { t, idioma } from './i18n.js';
import { motor } from './motor.js';
import { elegir, fuenteDe } from './logica.js';

export const bib = {
  lista: [], por: new Map(),
  async cargar() { this.lista = await api('canciones'); this.por = new Map(this.lista.map((c) => [c.id, c])); },
  una(id) { return this.por.get(id); },
};
export const ajustes = { idioma: 'es', volumen: 0.8, fundido: true, modo: 'auto', efectos: true, animaciones: true, ayuda: true, publico: 'familia', dificultad: 'facil', edades: '', equipos: null };
export let usadas = {};
export async function cargarAjustes() { Object.assign(ajustes, await api('valor/ajustes')); usadas = await api('valor/usadas'); aplicarAjustes(); }
export function aplicarAjustes() { motor.ponerVolumen(ajustes.volumen); motor.fundido = ajustes.fundido; motor.modo = ajustes.modo; document.body.classList.toggle('quieto', !ajustes.animaciones); }
let rA;
export function guardarAjustes() { aplicarAjustes(); clearTimeout(rA); rA = setTimeout(() => api('valor/ajustes', 'PUT', ajustes).catch((x) => aviso(x.message, 'mal')), 250); }
export function marcarUsada(id) { if (!usadas[id]) { usadas[id] = Date.now(); api('valor/usadas', 'PUT', usadas).catch(() => {}); } }
export async function olvidarUsadas() { usadas = {}; await api('valor/usadas', 'PUT', {}); }

export const escoger = (n, f) => elegir(bib.lista, n, f, f.repetir ? {} : usadas, Math.random, ajustes.modo);

// ---------- partidas guardadas ----------
let rP, pendiente = null;
export function nueva(tipo, datos) { return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), tipo, creada: Date.now(), acabada: false, ...datos }; }
export function guardar(p) {
  pendiente = p;
  clearTimeout(rP);
  rP = setTimeout(volcar, 200);
}
export async function volcar() {
  clearTimeout(rP);
  if (!pendiente) return;
  const p = pendiente; pendiente = null;
  try { await api('partidas/' + p.id, 'PUT', p); } catch (x) { pendiente = p; aviso(t('No se ha podido guardar la partida: ') + x.message, 'mal'); }
}
export const borrarPartida = (id) => { if (pendiente?.id === id) pendiente = null; return api('partidas/' + id, 'DELETE'); };

// ---------- pantalla de la tele ----------
const canal = new BroadcastChannel('music-party');
let ultima = { html: '', clase: '' };
export const enviarTV = () => canal.postMessage({ tipo: 'escena', ...ultima, fx: fxAhora(), lang: idioma(), quieto: !ajustes.animaciones });

// ---------- respuesta a lo que pasa ----------
// Todo pasa por aquí para que sea proporcional: toque (un punto) < revela, bien, mal < fiesta, podio.
// Se llama justo antes de pintar; si la pantalla se repinta a medias, la animación sigue por donde iba.
const SUENA = { toque: 'punto', revela: 'revela', bien: 'bien', mal: 'mal', fiesta: 'fanfarria', podio: 'podio' };
let fx = null;
export function responder(nivel, { equipo = null, mas = 0 } = {}) {
  fx = { nivel, equipo, mas, t: performance.now() };
  efecto(SUENA[nivel], ajustes.efectos ? ajustes.volumen : 0);
  if (nivel === 'fiesta' || nivel === 'podio') { const espera = nivel === 'podio' ? 1700 : 0; confeti(espera); canal.postMessage({ tipo: 'confeti', espera }); }
}
function fxAhora() {
  const ya = fx ? Math.round(performance.now() - fx.t) : 0;
  return fx && ya < DURA[fx.nivel] ? { nivel: fx.nivel, ya, equipo: fx.equipo, mas: fx.mas } : null;
}
canal.onmessage = ({ data }) => { if (data.tipo === 'hola') { enviarTV(); canal.postMessage({ tipo: 'suena', si: motor.sonando }); } };
export function abrirTV() { const v = window.open('/pantalla.html', 'music-party-tv', 'width=1280,height=720'); if (!v) aviso(t('El navegador ha bloqueado la ventana. Permite las ventanas emergentes de esta página.'), 'mal'); else aviso(t('Arrastra la ventana nueva a la tele y haz clic en ella para verla a pantalla completa.')); }
motor.addEventListener('cambio', () => { document.body.classList.toggle('suena', motor.sonando); canal.postMessage({ tipo: 'suena', si: motor.sonando }); });
motor.addEventListener('tiempo', () => {
  const p = $('#vista .progreso i'); if (!p) return;
  const v = motor.segundos ? Math.min(100, (motor.transcurrido / motor.segundos) * 100) : motor.duracion ? (motor.tiempo / motor.duracion) * 100 : 0;
  const acaba = motor.segundos >= 10 && motor.segundos - motor.transcurrido < 3;   // se nota que se acaba
  p.style.width = v + '%'; p.parentElement.classList.toggle('acaba', acaba); canal.postMessage({ tipo: 'progreso', v, acaba });
  const r = $('#crono'); if (r) r.textContent = mmss(motor.transcurrido) + (motor.segundos ? ' / ' + mmss(motor.segundos) : '');
});

// ---------- estructura común de una pantalla de juego ----------
/** escena: HTML que ve todo el mundo (nunca soluciones sin revelar). mandos: botones del anfitrión. chivato: solo anfitrión, tapado. */
export function plato({ titulo, ronda = '', escena, clase = '', mandos = '', chivato = null, lateral = '', marcador = null, acciones = {}, teclas = {}, salir }) {
  ultima = { html: escena, clase, marcador };
  const f = fxAhora();
  vista(`<div class="plato ${lateral ? 'con-lateral' : ''}">
    <header class="plato-cab"><button class="b mini" data-a="salir">← ${t('Guardar y salir')}</button><b>${e(titulo)}</b><span>${e(ronda)}</span>
      <i class="hueco"></i><button class="b mini" data-a="tv">${t('Pantalla para la tele')}</button><button class="b mini" data-a="completa">${t('Pantalla completa')}</button></header>
    <div class="escenario ${clase} ${f ? 'fx-' + f.nivel : ''}" style="--ya:-${f ? f.ya : 0}ms">${escena}</div>
    ${lateral ? `<div class="lateral">${lateral}</div>` : ''}
    <div class="mandos">${mandos}</div>
    ${chivato ? `<div class="chivato"><b>${t('Solo anfitrión')}</b><div class="tapada" tabindex="0" title="${t('Pasa el ratón o mantén pulsado para mirar')}"><span>${chivato}</span></div></div>` : ''}
  </div>`, {
    tv: abrirTV,
    completa: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()),
    salir: async () => { await volcar(); salir(); },
    ...acciones,
  }, 'jugando');
  if (f && f.equipo !== null) { const x = $$('#vista .lateral .fila')[f.equipo]; if (x) { x.classList.add('sube'); x.style.setProperty('--ya', `-${f.ya}ms`); x.dataset.mas = '+' + f.mas; } }
  ponerTeclas(teclas);
  enviarTV();
}
export function dejarPlato() { motor.parar(); ponerTeclas(null); ultima = { html: '', clase: '' }; enviarTV(); }

export const boton = (a, txt, { clase = '', tecla = '', dis = false, extra = '' } = {}) =>
  `<button class="b ${clase}" data-a="${a}" ${dis ? 'disabled' : ''} ${extra}>${txt}${tecla ? `<kbd>${tecla}</kbd>` : ''}</button>`;
export const mandoPlay = () => boton('play', { sonando: '⏸ ' + t('Pausa'), cargando: '… ' + t('Cargando'), pausa: '▶ ' + t('Seguir'), fin: '↺ ' + t('Repetir') }[motor.estado] || '▶ ' + t('Reproducir'), { clase: 'pri grande', tecla: t('Espacio'), extra: 'id="mando-play"' });
export const discoHTML = (dentro = '') => `<div class="disco">${dentro}</div>`;
export const progresoHTML = () => '<div class="progreso"><i></i></div>';
export const cartaHTML = (c, extra = '') => `<div class="solucion"><small>${c.ano ? c.ano : ''}</small><h1>${e(c.titulo)}</h1><h2>${e(c.artista)}</h2>${extra}</div>`;

// Cuando algo no suena: explica por qué y ofrece salidas
export function errorHTML() {
  if (motor.estado !== 'error') return '';
  return `<div class="fallo" role="alert"><b>${t('No suena:')}</b> ${e(motor.error)} <button class="b mini" data-a="reintentar">${t('Reintentar')}</button><button class="b mini" data-a="amano">${t('Ponerla a mano')}</button><button class="b mini pri" data-a="cambiar">${t('Cambiar de canción')}</button></div>`;
}
/** Vuelve a pintar la pantalla cuando cambia el motor, mientras dure la vista. */
export function seguirMotor(pintar) {
  let previo = motor.estado;
  const f = () => { if (motor.estado !== previo) { previo = motor.estado; pintar(); } };
  motor.addEventListener('cambio', f);
  return () => motor.removeEventListener('cambio', f);
}
export function sustituta(c, f, evitar = []) {
  const no = new Set(evitar);
  const lista = bib.lista.filter((x) => !no.has(x.id));
  const cerca = c?.ano ? lista.filter((x) => x.ano && Math.abs(x.ano - c.ano) <= 5) : lista;
  return elegir(cerca, 1, f, usadas, Math.random, ajustes.modo)[0] || elegir(lista, 1, { ...f, publico: 'familia', edades: '', decadas: [] }, {}, Math.random, ajustes.modo)[0];
}
export { $, $$, api, aviso, e, vista, entrar, confirmar, dialogo, fuenteDe, t, motor };
