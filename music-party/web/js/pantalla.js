// Segunda ventana (tele o proyector): copia exacta del escenario, nunca recibe las soluciones ocultas.
const $e = document.getElementById('escena');
const canal = new BroadcastChannel('music-party');
const espera = '<div class="centro"><div class="disco"></div><h1 class="enorme">MUSIC PARTY</h1></div>';
$e.innerHTML = espera;
canal.onmessage = ({ data }) => {
  if (data.tipo === 'escena') { $e.innerHTML = data.html || espera; $e.className = 'escenario ' + (data.clase || ''); document.documentElement.lang = data.lang || 'es'; }
  if (data.tipo === 'suena') document.body.classList.toggle('suena', data.si);
  if (data.tipo === 'progreso') { const p = document.querySelector('.progreso i'); if (p) p.style.width = data.v + '%'; }
};
canal.postMessage({ tipo: 'hola' });
document.addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
