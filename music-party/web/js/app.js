import { $, arrancarAcciones, vista, entrar, api, e, aviso, confirmar } from './util.js';
import { t, idioma, ponerIdioma } from './i18n.js';
import { bib, ajustes, cargarAjustes, guardarAjustes, olvidarUsadas, usadas, volcar, borrarPartida, boton, abrirTV } from './partida.js';
import { motor } from './motor.js';
import { disponibilidad } from './logica.js';
import { filtroNuevo, equiposDe, cabecera } from './preparar.js';
import * as bingo from './bingo.js';
import * as cronologia from './cronologia.js';
import * as rondas from './rondas.js';
import { biblioteca, editar } from './biblioteca.js';

let donde = 'inicio';
const nombreDe = (p) => (p.tipo === 'bingo' ? t('Bingo musical') : p.tipo === 'cronologia' ? t('Cronología musical') : rondas.JUEGOS()[p.juego][0]);

const vistas = {
  inicio, biblioteca, editar, ajustes: verAjustes, prueba,
  jugar: (juego) => (juego === 'bingo' ? bingo : juego === 'cronologia' ? cronologia : rondas).preparar(juego),
};
export async function ir(v, arg) {
  await volcar();
  donde = v;
  document.body.classList.remove('imprimiendo');
  barra();
  window.scrollTo(0, 0);
  await vistas[v](arg);
}

function barra() {
  $('#barra').innerHTML = `<button class="logo" data-v="inicio"><img src="icono.svg" alt="" width="34" height="34"> MUSIC PARTY</button>
    <nav>${[['inicio', t('Juegos')], ['biblioteca', t('Biblioteca')], ['prueba', t('Prueba de sonido')], ['ajustes', t('Ajustes')]].map(([k, x]) => `<button data-v="${k}" ${k === donde ? 'aria-current="page"' : ''}>${x}</button>`).join('')}</nav>
    <div class="idiomas" role="group" aria-label="${t('Idioma')}"><button data-l="es" lang="es" aria-pressed="${idioma() === 'es'}">Castellano</button><button data-l="ca" lang="ca" aria-pressed="${idioma() === 'ca'}">Català</button></div>`;
  $('#sonido-barra').innerHTML = `<label>${t('Volumen')}<input type="range" id="vol" min="0" max="100" value="${Math.round(ajustes.volumen * 100)}"></label>`;
  $('#vol').addEventListener('input', (ev) => { ajustes.volumen = ev.target.value / 100; guardarAjustes(); });
  $('#nota-video').textContent = t('El vídeo puede delatar la canción. Conecta la tele como segunda pantalla y usa «Pantalla para la tele»: allí no sale.');
}
const cambiarIdioma = (l) => { ajustes.idioma = l; ponerIdioma(l); guardarAjustes(); ir(donde === 'jugar' || donde === 'editar' ? 'inicio' : donde); };

const TIPOS = ['bingo', 'cronologia', 'temazo', 'letra', 'trivial', 'ruleta', 'dequien', 'concurso'];
async function inicio() {
  entrar();
  const J = { bingo: [t('Bingo musical'), t('Cartones de papel, línea y bingo. Para jugar todos a la vez.')], cronologia: [t('Cronología musical'), t('¿Antes o después? Ordena las canciones por su año.')], ...rondas.JUEGOS() };
  const cuenta = { suenan: 0, local: 0 };
  for (const c of bib.lista) { const d = disponibilidad(c); if (!['rota', 'catalogada'].includes(d)) cuenta.suenan++; if (d === 'local') cuenta.local++; }
  const partidas = (await api('partidas')).filter((p) => !p.acabada).slice(0, 4);
  vista(`<section class="portada"><div><h1>${t('¿A qué jugamos?')}</h1><p>${t('Una persona lleva el mando. Los demás, a escuchar, cantar y discutir de qué año es.')}</p>
      <p class="cuenta"><b>${cuenta.suenan}</b> ${t('canciones listas')} · ${t('{n} sin Internet', { n: cuenta.local })}</p></div>
      <div class="ya">${boton('ya', t('Jugar ya'), { clase: 'pri grande' })}<small>${t('Prepara solo un concurso corto con todo un poco')}</small></div></section>
    ${partidas.length ? `<section class="seguir"><h2>${t('Partidas a medias')}</h2><ul>${partidas.map((p) => `<li><button data-a="seguir" data-id="${p.id}"><b>${e(nombreDe(p))}</b><small>${new Date(p.creada).toLocaleString(idioma(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${p.codigo ? ' · ' + p.codigo : ''}</small></button><button class="x" data-a="borrar" data-id="${p.id}" aria-label="${t('Borrar')}">×</button></li>`).join('')}</ul></section>` : ''}
    <section class="juegos">${TIPOS.map((k) => `<button class="juego j-${k}" data-a="jugar" data-v="${k}"><b>${J[k][0]}</b><span>${J[k][1]}</span></button>`).join('')}</section>`, {
    jugar: (b) => ir('jugar', b.dataset.v),
    ya: (b) => rondas.crear('concurso', filtroNuevo(), { largo: 'corto', marcador: true }, equiposDe(), (x) => { b.disabled = !!x; b.textContent = x || t('Jugar ya'); }),
    seguir: async (b) => { const p = partidas.find((x) => x.id === b.dataset.id); await ({ bingo, cronologia, rondas })[p.tipo].jugar(p); },
    borrar: async (b) => { if (await confirmar(t('¿Borrar esta partida?'), t('Borrar'))) { await borrarPartida(b.dataset.id); inicio(); } },
  }, 'inicio');
}

function verAjustes() {
  entrar();
  const casilla = (k, x, n) => `<label class="marca"><input type="checkbox" data-c="c" data-k="${k}" ${ajustes[k] ? 'checked' : ''}> <span>${x}<small>${n}</small></span></label>`;
  vista(`${cabecera(t('Ajustes'), t('Se guardan solos en este ordenador.'))}<div class="prepara"><section class="panel"><h2>${t('Sonido y movimiento')}</h2>
    ${casilla('fundido', t('Fundidos suaves'), t('La música local entra y sale poco a poco.'))}
    ${casilla('efectos', t('Efectos de acierto y fallo'), t('Sonidos cortos del concurso.'))}
    ${casilla('animaciones', t('Animaciones y confeti'), t('Desactívalo si el movimiento molesta a alguien o el ordenador va lento.'))}</section>
    <section class="panel"><h2>${t('Canciones que ya han salido')}</h2><p>${t('{n} canciones han sonado ya. Los juegos intentan no repetirlas.', { n: Object.keys(usadas).length })}</p>${boton('olvidar', t('Empezar de cero'))}</section>
    <section class="panel"><h2>${t('Imprimir material')}</h2><p>${t('Los cartones de bingo y las cartas se imprimen dentro de su partida.')}</p>${boton('hoja', t('Tarjetas A-B-C-D'), { extra: 'data-v="abcd"' })}${boton('hoja', t('Hojas de respuestas'), { extra: 'data-v="respuestas"' })}${boton('hoja', t('Papeletas «¿De quién es?»'), { extra: 'data-v="papeletas"' })}</section>
    <section class="panel"><h2>${t('Teclado')}</h2><p class="atajos"><kbd>${t('Espacio')}</kbd> ${t('poner o parar')} <kbd>Intro</kbd> ${t('revelar')} <kbd>→</kbd> ${t('siguiente')} <kbd>R</kbd> ${t('desde el principio (bingo)')} <kbd>+</kbd> ${t('más tiempo (temazo)')}</p></section></div>`, {
    inicio: () => ir('inicio'), c: (b) => { ajustes[b.dataset.k] = b.checked; guardarAjustes(); },
    olvidar: async () => { await olvidarUsadas(); aviso(t('Hecho: vuelven a valer todas.')); verAjustes(); },
    hoja: async (b) => (await import('./imprimir.js')).imprimirHoja(b.dataset.v),
  }, 'preparando');
}

function prueba() {
  const local = bib.lista.find((c) => c.estado_archivo === 'ok' && c.etiquetas.includes('sin-internet')) || bib.lista.find((c) => c.estado_archivo === 'ok');
  const candidatas = bib.lista.filter((c) => c.youtube && c.estado_youtube !== 'error').sort((a, b) => (b.estado_youtube === 'ok') - (a.estado_youtube === 'ok') || b.fama - a.fama);
  let que = '';
  const linea = (k, c) => {
    if (que !== k) return '';
    const s = { cargando: t('Cargando…'), sonando: t('Está sonando. ¿Lo oís bien desde el fondo?'), error: motor.error, fin: t('Terminado.'), pausa: t('En pausa.') }[motor.estado] || '';
    return `<p class="resultado ${motor.estado}" role="status">${e(s)}${motor.sonando ? ` <i>${e(c.titulo)} — ${e(c.artista)}</i>` : ''}</p>`;
  };
  const pintar = () => vista(`${cabecera(t('Prueba de sonido'), t('Hazla antes de que lleguen los invitados.'))}<div class="prepara">
    <section class="panel"><h2>1. ${t('Altavoces')}</h2><p>${t('Suena una melodía guardada en el ordenador. Ajusta el volumen aquí, en Windows y en la tele.')}</p>${boton('local', '▶ ' + t('Probar sin Internet'), { clase: 'pri', dis: !local })}${que === 'local' && motor.sonando ? boton('parar', t('Parar')) : ''}${linea('local', local)}</section>
    <section class="panel"><h2>2. YouTube</h2><p>${t('Suena una canción con el reproductor de YouTube. Si sale publicidad es cosa de YouTube: pulsa «Omitir» en el vídeo.')}</p>${boton('yt', '▶ ' + t('Probar YouTube'), { clase: 'pri', dis: !candidatas.length })}${que === 'yt' && motor.sonando ? boton('parar', t('Parar')) : ''}${linea('yt', candidatas[0])}</section>
    <section class="panel"><h2>3. ${t('La tele')}</h2><p>${t('En Windows pulsa Win + P y elige «Ampliar». Luego abre esta ventana y arrástrala a la tele: enseña el juego sin las soluciones ni el vídeo.')}</p>${boton('tv', t('Pantalla para la tele'))}</section></div>`, {
    inicio: () => ir('inicio'), tv: abrirTV, parar: () => motor.parar(),
    local: () => { que = 'local'; motor.poner(local, { segundos: 25 }); }, yt: () => { que = 'yt'; motor.poner({ ...candidatas[0], archivo: null }, { segundos: 25 }); },
  }, 'preparando');
  const f = () => pintar();
  motor.addEventListener('cambio', f);
  entrar(() => { motor.removeEventListener('cambio', f); motor.parar(); });
  pintar();
}

document.addEventListener('click', (ev) => {
  const v = ev.target.closest('#barra [data-v]'), l = ev.target.closest('#barra [data-l]');
  if (v) ir(v.dataset.v).catch((x) => aviso(x.message, 'mal'));
  if (l) cambiarIdioma(l.dataset.l);
});
window.addEventListener('pagehide', volcar);
window.addEventListener('unhandledrejection', (ev) => aviso(ev.reason?.message || String(ev.reason), 'mal'));
(async () => {
  try { await Promise.all([cargarAjustes(), bib.cargar()]); ponerIdioma(ajustes.idioma); arrancarAcciones(); await ir('inicio'); document.body.dataset.lista = '1'; } catch (x) { $('#vista').innerHTML = `<div class="centro"><h1>MUSIC PARTY</h1><p>${e(x.message)}</p></div>`; }
})();
