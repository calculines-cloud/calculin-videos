// Segunda ventana (tele o proyector): copia exacta del escenario, nunca recibe las soluciones ocultas.
import { confeti } from './fx.js';
const $e = document.getElementById('escena');
const canal = new BroadcastChannel('music-party');
const espera = '<div class="centro"><div class="disco"></div><h1 class="enorme">MUSIC PARTY</h1></div>';
$e.innerHTML = espera;
canal.onmessage = ({ data }) => {
  if (data.tipo === 'escena') { $e.innerHTML = data.html || espera; document.body.classList.toggle('quieto', !!data.quieto);
    $e.className = `escenario ${data.clase || ''} ${data.fx ? 'fx-' + data.fx.nivel : ''} ${data.marcador ? 'con-marcador' : ''}`; $e.style.setProperty('--ya', `-${data.fx?.ya || 0}ms`);
    if (data.marcador) {
      const d = document.createElement('div'); d.className = 'marcador-tv';
      data.marcador.forEach((x, i) => { const s = document.createElement('span'), b = document.createElement('b'); s.className = `eq${i % 6} ${x.turno ? 'turno' : ''} ${data.fx?.equipo === i ? 'sube' : ''}`; s.textContent = x.nombre; b.textContent = x.puntos; if (data.fx?.equipo === i) s.dataset.mas = '+' + data.fx.mas; s.append(b); d.append(s); });
      $e.append(d);
    } document.documentElement.lang = data.lang || 'es'; }
  if (data.tipo === 'suena') document.body.classList.toggle('suena', data.si);
  if (data.tipo === 'progreso') { const p = document.querySelector('.progreso i'); if (p) { p.style.width = data.v + '%'; p.parentElement.classList.toggle('acaba', !!data.acaba); } }
  if (data.tipo === 'confeti') confeti(data.espera);
};
canal.postMessage({ tipo: 'hola' });
document.addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
