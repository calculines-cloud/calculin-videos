// Motor de reproducción común a todos los juegos.
// Fuentes: archivo local (con fundidos), YouTube (reproductor oficial y visible) y modo manual.
import { fuenteDe } from './logica.js';
import { api, $, e, aviso } from './util.js';
import { t } from './i18n.js';

const ERR_YT = { 2: 'El enlace no es válido', 5: 'El navegador no puede reproducir este vídeo', 100: 'El vídeo ya no existe', 101: 'El vídeo no permite insertarse', 150: 'El vídeo no permite insertarse', 153: 'YouTube no reconoce la página' };

class Motor extends EventTarget {
  constructor() {
    super();
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.estado = 'vacio';      // vacio | cargando | sonando | pausa | fin | manual | error
    this.cancion = null; this.fuente = null; this.error = ''; this.sinRed = false;
    this.volumen = 0.8; this.fundido = true; this.modo = 'auto';
    this.desde = 0; this.segundos = null; this.pase = 0;
    this.audio.addEventListener('playing', () => this.fuente === 'archivo' && this._arrancada());
    this.audio.addEventListener('error', () => this.fuente === 'archivo' && this.audio.getAttribute('src') && this._fallo(t('No se puede abrir el archivo'), true));
    this.audio.addEventListener('ended', () => this.fuente === 'archivo' && this._fin());
    setInterval(() => this._latido(), 100);
  }

  _poner(estado) { this.estado = estado; this.dispatchEvent(new Event('cambio')); }
  get tiempo() {
    if (this.fuente === 'archivo') return this.audio.currentTime || 0;
    if (this.fuente === 'youtube') return this.yt?.getCurrentTime?.() || 0;
    if (this.fuente === 'manual') return this._manualAcum + (this.estado === 'sonando' ? (performance.now() - this._manualDesde) / 1000 : 0);
    return 0;
  }
  get duracion() {
    if (this.fuente === 'archivo') return this.audio.duration || 0;
    if (this.fuente === 'youtube') return this.yt?.getDuration?.() || 0;
    return 0;
  }
  get transcurrido() { return Math.max(0, this.tiempo - this.desde); }
  get sonando() { return this.estado === 'sonando'; }

  // Punto de inicio recomendado: el editado; si no, donde suele estar ya el estribillo.
  inicioDe(c) { return c.inicio ?? (fuenteDe(c, this.modo) === 'youtube' ? 40 : 0); }

  /** Reproduce c. desde: segundo inicial. segundos: longitud del fragmento (null = hasta el final o «fin»). */
  async poner(c, { desde, segundos = null, manual = false } = {}) {
    const pase = ++this.pase;
    this._callar();
    this.cancion = c; this.error = ''; this.sinRed = false; this._probadas = new Set();
    this.desde = desde ?? this.inicioDe(c);
    this.segundos = segundos ?? (c.fin && c.fin > this.desde ? c.fin - this.desde : null);
    this.fuente = manual || this.modo === 'manual' ? 'manual' : fuenteDe(c, this.modo);
    if (!this.fuente) { this._fallo(t('Esta canción solo está catalogada: no tiene archivo ni enlace que funcione'), false); return; }
    await this._lanzar(pase);
  }

  async _lanzar(pase) {
    this._avisada = false;
    this._poner('cargando');
    this._cabina();
    clearTimeout(this._espera);
    if (this.fuente === 'manual') {
      this._manualAcum = 0; this._manualDesde = performance.now(); this.desde = 0;
      this._poner('sonando');
    } else if (this.fuente === 'archivo') {
      this.audio.src = '/audio/' + this.cancion.id;
      this.audio.volume = this.fundido ? 0 : this.volumen;
      const ir = () => { if (this.desde && this.desde < (this.audio.duration || Infinity) - 3) this.audio.currentTime = this.desde; else this.desde = 0; };
      this.audio.readyState >= 1 ? ir() : this.audio.addEventListener('loadedmetadata', ir, { once: true });
      await this._play(pase);
    } else {
      const v = this._video = this._video && this._probadas.has(this.cancion.youtube) ? this._video : this.cancion.youtube;
      this._probadas.add(v);
      this._espera = setTimeout(() => pase === this.pase && this.estado === 'cargando' && this._fallo(t('YouTube no responde. ¿Hay Internet?'), false, true), 15000);
      try {
        const yt = await this._youtube();
        if (pase !== this.pase) return;
        yt.setVolume(Math.round(this.volumen * 100));
        yt.loadVideoById({ videoId: v, startSeconds: this.desde, ...(this.segundos ? { endSeconds: this.desde + this.segundos + 1 } : {}) });
      } catch {
        if (pase === this.pase) this._fallo(t('No se puede conectar con YouTube. Revisa Internet o juega con música sin conexión.'), false, true);
      }
    }
  }

  // YouTube ha respondido pero aún no suena: casi siempre es un anuncio. Se avisa y se espera más.
  _conAnuncio() {
    const pase = this.pase, sigue = () => pase === this.pase && this.estado === 'cargando';
    clearTimeout(this._espera);
    this._espera = setTimeout(() => {
      if (!sigue()) return;
      aviso(t('Si sale un anuncio, pulsa «Omitir» en el vídeo. Si está parado, pulsa ▶ en el vídeo.'));
      this._espera = setTimeout(() => sigue() && this._fallo(t('YouTube no responde. ¿Hay Internet?'), false, true), 40000);
    }, 5000);
  }

  async _play(pase = this.pase) {
    try { await this.audio.play(); } catch (x) {
      if (pase !== this.pase || x.name === 'AbortError') return;
      if (x.name === 'NotAllowedError') { this.error = t('Pulsa ▶ para que suene'); this._poner('pausa'); }
      // los demás errores llegan por el evento «error» del elemento
    }
  }

  // ---------- controles ----------
  pausar() {
    if (this.estado !== 'sonando' && this.estado !== 'cargando') return;
    if (this.fuente === 'archivo') { this._fundir(0, .25, () => this.audio.pause()); }
    if (this.fuente === 'youtube') this.yt?.pauseVideo?.();
    if (this.fuente === 'manual') { this._manualAcum = this.tiempo; }
    this._poner('pausa');
  }
  async seguir() {
    if (this.estado !== 'pausa') return;
    if (this.fuente === 'archivo') { this._fundir(this.volumen, .25); await this._play(); if (!this.audio.paused) this._poner('sonando'); }
    if (this.fuente === 'youtube') this.yt?.playVideo?.();
    if (this.fuente === 'manual') { this._manualDesde = performance.now(); this._poner('sonando'); }
  }
  alternar() { return this.sonando ? this.pausar() : this.estado === 'pausa' ? this.seguir() : this.repetir(); }
  repetir(op) { if (this.cancion) return this.poner(this.cancion, op || { desde: this.desde, segundos: this.segundos, manual: this.fuente === 'manual' }); }
  saltar(d) {
    const x = Math.max(0, this.tiempo + d);
    if (this.fuente === 'archivo') this.audio.currentTime = x;
    if (this.fuente === 'youtube') this.yt?.seekTo?.(x, true);
    this.dispatchEvent(new Event('tiempo'));
  }
  parar() { this.pase++; this._callar(); this.cancion = null; this.fuente = null; this._poner('vacio'); this._cabina(); }
  ponerVolumen(v) {
    this.volumen = Math.max(0, Math.min(1, v));
    if (!this._rampa) this.audio.volume = this.volumen;
    this.yt?.setVolume?.(Math.round(this.volumen * 100));
  }

  _callar() {
    clearTimeout(this._espera); cancelAnimationFrame(this._rampa); this._rampa = null; this._final = null;
    this.audio.pause();
    this.yt?.stopVideo?.();
  }
  _fundir(hasta, seg, luego) {
    cancelAnimationFrame(this._rampa);
    if (!this.fundido) { this._rampa = null; this.audio.volume = hasta || this.volumen; luego?.(); return; }
    const a = this.audio.volume, t0 = performance.now(), pase = this.pase;
    const paso = () => {
      if (pase !== this.pase) return;
      const k = Math.min(1, (performance.now() - t0) / (seg * 1000));
      this.audio.volume = a + (hasta - a) * k;
      if (k < 1) this._rampa = requestAnimationFrame(paso); else { this._rampa = null; luego?.(); }
    };
    this._rampa = requestAnimationFrame(paso);
  }

  // ---------- sucesos ----------
  _arrancada() {
    clearTimeout(this._espera);
    if (this.estado === 'fin') return;
    if (this.fuente === 'archivo' && this.estado === 'cargando') this._fundir(this.volumen, .6);
    this.error = '';
    this._poner('sonando');
    if (!this._avisada) { this._avisada = true; this._informar(true); }
  }
  _informar(ok, motivo = '') {
    const c = this.cancion;
    if (!c?.id || this.fuente === 'manual') return;
    const k = 'estado_' + this.fuente;
    const cambioVideo = this.fuente === 'youtube' && this._video !== c.youtube;
    if (c[k] === (ok ? 'ok' : 'error') && !cambioVideo) return;
    c[k] = ok ? 'ok' : 'error'; c.motivo = motivo;
    if (ok && cambioVideo) { c.youtube_alt = [c.youtube, ...c.youtube_alt].filter((x) => x !== this._video); c.youtube = this._video; }
    api('canciones/estado', 'POST', { id: c.id, fuente: this.fuente, ok, motivo, youtube: this._video }).catch(() => {});
  }
  async _fallo(motivo, culpaDeLaCancion, sinRed = false) {
    clearTimeout(this._espera);
    const c = this.cancion, pase = this.pase;
    if (this.fuente === 'youtube' && culpaDeLaCancion) {
      const otra = [c.youtube, ...(c.youtube_alt || [])].find((v) => !this._probadas.has(v));
      if (otra) { this._video = otra; return this._lanzar(pase); }
    }
    if (culpaDeLaCancion) this._informar(false, motivo);
    // segunda oportunidad con la otra fuente
    if (culpaDeLaCancion && this.fuente === 'archivo' && fuenteDe(c, this.modo) === 'youtube') { this.fuente = 'youtube'; this.desde = c.inicio ?? 40; return this._lanzar(pase); }
    this.error = motivo; this.sinRed = sinRed;
    this._poner('error');
  }
  _fin() {
    if (this.estado === 'fin' || this.estado === 'vacio') return;
    this._poner('fin');
    this.dispatchEvent(new Event('fin'));
  }
  _latido() {
    if (this.estado !== 'sonando') return;
    this.dispatchEvent(new Event('tiempo'));
    if (!this.segundos) return;
    const queda = this.segundos - this.transcurrido;
    if (this.fuente === 'archivo' && this.fundido && this.segundos >= 5 && queda < .9 && !this._rampa && this.audio.volume > .01) this._fundir(0, Math.max(.05, queda));
    if (queda <= 0) {
      if (this.fuente === 'archivo') this.audio.pause();
      if (this.fuente === 'youtube') this.yt.pauseVideo();
      this._fin();
    }
  }

  // ---------- YouTube ----------
  _youtube() {
    this._ytListo ||= new Promise((ok, mal) => {
      const crear = () => {
        const nodo = document.createElement('div');
        $('#yt').replaceChildren(nodo);
        this.yt = new YT.Player(nodo, {
          width: 400, height: 225, playerVars: { playsinline: 1, rel: 0, origin: location.origin, hl: document.documentElement.lang },
          events: {
            onReady: () => ok(this.yt),
            onError: (ev) => this.fuente === 'youtube' && this._fallo(t(ERR_YT[ev.data] || 'YouTube no puede reproducirlo'), ev.data !== 153),
            onStateChange: (ev) => {
              if (this.fuente !== 'youtube') return;
              if (ev.data === 1) { if (this.estado === 'fin') this.yt.pauseVideo(); else this._arrancada(); }
              else if ((ev.data === -1 || ev.data === 3) && this.estado === 'cargando') this._conAnuncio();
              else if (ev.data === 2 && this.estado === 'sonando') this._poner('pausa');
              else if (ev.data === 0 && this.estado !== 'cargando') this._fin();
            },
          },
        });
      };
      if (window.YT?.Player) return crear();
      window.onYouTubeIframeAPIReady = crear;
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { s.remove(); mal(new Error('red')); };
      document.head.append(s);
      setTimeout(() => mal(new Error('tiempo')), 14000);
    }).catch((x) => { this._ytListo = null; throw x; });
    return this._ytListo;
  }

  // La «cabina» es el rincón fijo donde vive el vídeo. Nada lo tapa: lo exigen las normas de YouTube.
  _cabina() {
    document.body.classList.toggle('con-video', this.fuente === 'youtube');
    document.body.classList.toggle('con-manual', this.fuente === 'manual');
    if (this.fuente === 'manual') {
      const c = this.cancion, q = encodeURIComponent(`${c.titulo} ${c.artista}`);
      $('#manual').innerHTML = `<b>${t('Modo manual: ponla tú')}</b><p class="tapada" tabindex="0"><span>${e(c.titulo)} — ${e(c.artista)}</span></p>
        <div><a class="b mini" target="_blank" rel="noopener" href="${e(c.url || 'https://www.youtube.com/results?search_query=' + q)}">YouTube</a>
        <a class="b mini" target="_blank" rel="noopener" href="https://open.spotify.com/search/${q}">Spotify</a></div>`;
    }
  }
}
export const motor = new Motor();
