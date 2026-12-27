// Prueba de principio a fin en un navegador real. Necesita Playwright. Uso: node tests/navegador.cjs [parte|todo] [carpeta-capturas]
// Arranca su propio servidor con datos temporales. YouTube se sustituye por un doble: aquí se prueba nuestra parte.
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const TODAS = ['bingo', 'cronologia', 'temazo', 'trivial', 'letra', 'ruleta', 'dequien', 'concurso', 'biblioteca', 'general'];
const parte = process.argv[2] || 'todo';
if (parte === 'todo') {   // cada parte en su proceso, de cuatro en cuatro
  let mal = 0; const cola = TODAS.map((x, i) => [x, i]);
  const uno = () => { const x = cola.shift(); if (x) spawn(process.execPath, [__filename, x[0], process.argv[3] || ''], { stdio: 'inherit', env: { ...process.env, MP_N: x[1] } }).on('exit', (c) => { mal ||= c; process.exitCode = mal; uno(); }); };
  for (let i = 0; i < 4; i++) uno();
  return;
}
const RAIZ = path.join(__dirname, '..'), cap = process.argv[3], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mp-')), P = 8850 + (+process.env.MP_N || TODAS.indexOf(parte)) * 21;
const srv = spawn(process.env.PYTHON || 'python3', ['music_party.py', '--sin-navegador', '--puerto', P, '--datos', tmp], { cwd: RAIZ, stdio: ['ignore', 'pipe', 'inherit'] });
const YT = `window.__yt={malos:new Set(),puestos:[]};window.YT={Player:class{constructor(n,o){this.o=o;this.t=0;this.v=100;n.textContent='[YouTube]';setInterval(()=>{if(this.s===1)this.t+=.1},100);setTimeout(()=>o.events.onReady({target:this}),20)}
 ev(s){this.s=s;this.o.events.onStateChange({data:s})}loadVideoById(x){this.id=x.videoId;__yt.puestos.push(x.videoId);this.t=x.startSeconds||0;if(__yt.anuncio)this.ev(-1);setTimeout(()=>__yt.malos.has(this.id)||__yt.todosMal?this.o.events.onError({data:150}):this.ev(1),__yt.anuncio||40)}
 playVideo(){this.ev(1)}pauseVideo(){if(this.s===1)this.ev(2)}stopVideo(){this.s=5}seekTo(t){this.t=t}setVolume(v){this.v=v}getCurrentTime(){return this.t}getDuration(){return 200}}};setTimeout(()=>onYouTubeIframeAPIReady(),5)`;
let hechas = 0;
const ok = (x, m) => { assert(x, m); hechas++; };

(async () => {
  await new Promise((r) => srv.stdout.on('data', (d) => String(d).includes('lista') && r()));
  const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await nav.newContext({ viewport: { width: 1366, height: 768 }, locale: 'es-ES' });
  await ctx.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({ contentType: 'text/javascript', body: YT }));
  const p = await ctx.newPage(), errores = [];
  p.on('pageerror', (x) => errores.push(x.message)); p.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
  await p.addInitScript(() => { window.print = () => { window.impresas = (window.impresas || 0) + 1; }; });
  // La comprobación real va a YouTube desde el servidor; aquí se da por buena para no depender de la red
  let sinRed = false;
  await ctx.route('**/api/comprobar', (r) => r.fulfill({ json: { iniciada: true } }));
  await ctx.route('**/api/tarea', (r) => r.fulfill({ json: { activa: false, hechas: 1, total: 1, resumen: { ok: 1, error: 0, sin_red: sinRed ? 5 : 0, sustituidas: 0 } } }));
  const foto = async (n, op = {}) => { if (cap) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(cap, n + '.png'), ...op }); } };
  const pdf = async (n) => { await p.waitForFunction(() => window.impresas); await p.evaluate(() => { window.impresas = 0; }); await p.emulateMedia({ media: 'print' }); const b = await p.pdf({ preferCSSPageSize: true, printBackground: true }); await p.emulateMedia({ media: 'screen' }); if (cap) fs.writeFileSync(path.join(cap, n + '.pdf'), b); return (b.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length; };
  const motor = () => p.evaluate(async () => { const m = (await import('/js/motor.js')).motor; return { estado: m.estado, fuente: m.fuente, t: m.tiempo, tr: m.transcurrido, vol: m.audio.volume, c: m.cancion && { id: m.cancion.id, titulo: m.cancion.titulo, artista: m.cancion.artista, ano: m.cancion.ano, youtube: m.cancion.youtube }, seg: m.segundos }; });
  const suena = () => p.waitForFunction(() => document.body.classList.contains('suena'), null, { timeout: 6000 });
  const inicio = async () => { await p.goto(`http://localhost:${P}/`); await p.waitForSelector('.juegos'); };
  const modo = (m) => p.selectOption('[data-c=modo]', m);
  const abrir = async (j, m = 'local') => { await inicio(); await p.click('.j-' + j); await modo(m); };
  const crear = async () => { await p.click('[data-a=crear]'); await p.waitForSelector('.escenario', { timeout: 9000 }); };
  const partida = async () => { await p.waitForTimeout(350); return (await (await ctx.request.get(`http://localhost:${P}/api/partidas`)).json())[0]; };

  let g, m;
  const PARTES = {
  bingo: async () => {
  await abrir('bingo'); await foto('01-bingo-preparar', { fullPage: true });
  await p.fill('#b-n', '5'); await p.fill('#b-b', '26'); await p.check('[data-k=esquinas]'); await crear();
  g = await partida();
  ok(g.cartones.length === 5 && g.orden.length === 26, `bingo: cartones y canciones pedidos (${g.cartones.length}, ${g.orden.length})`);
  await p.click('[data-a=imprimir]'); ok(await pdf('bingo') === 3, 'bingo: 5 cartones a 2 por hoja = 3 hojas');
  await p.click('[data-a=control]'); ok(await pdf('control') === 1, 'hoja de control');
  await p.click('[data-a=sig]'); await suena();
  m = await motor(); await p.waitForTimeout(700); ok((await motor()).t > m.t + .3, 'el audio local avanza'); ok(m.c.id === g.orden[0], 'suena la primera del orden');
  ok(!(await p.textContent('.escenario')).includes(m.c.titulo), 'el escenario no enseña el título');
  await foto('02-bingo'); await p.click('#mando-play'); await p.waitForTimeout(400); m = await motor(); await p.waitForTimeout(400); ok((await motor()).t === m.t, 'pausa');
  await p.click('#mando-play'); await suena(); await p.keyboard.press('Enter'); ok((await p.textContent('.solucion h1')) === m.c.titulo, 'revelar');
  // cartón 1: se avanza hasta que tenga línea y se compara con un cálculo aparte
  const c1 = g.cartones[0], cuando = Math.min(...[0, 1, 2, 3].map((f) => Math.max(...c1.slice(f * 4, f * 4 + 4).map((id) => g.orden.indexOf(id) + 1))));
  const cantar = async (n) => { await p.fill('#num', String(n)); await p.click('[data-a=comp]'); await p.waitForSelector('.veredicto'); };
  await cantar(1); ok((await p.locator('.veredicto li.no').count()) === 3, 'aún no hay premio'); await p.click('dialog footer button');
  for (let i = 1; i < cuando; i++) await p.keyboard.press('ArrowRight');
  await cantar(1); ok((await p.textContent('.veredicto li.si')).includes(String(cuando)), 'línea en la canción ' + cuando); await foto('03-bingo-comprobar');
  await p.fill('#ganador', 'Tía Ana'); await p.click('dialog footer .pri'); await p.waitForSelector('.ganador'); await foto('04-bingo-linea'); ok(await p.locator('.escenario.fx-fiesta').count() && await p.locator('.confeti').count(), 'la línea se celebra');
  await p.click('[data-a=salir]'); await p.waitForSelector('.seguir'); await foto('05-inicio-seguir'); await p.reload(); await p.click('[data-a=seguir]'); await p.waitForSelector('.premios');
  ok((await p.textContent('.premios')).includes('Tía Ana') && (await p.textContent('.ceja')).includes(String(cuando)), 'la partida se retoma tras recargar');

  // ---- pantalla para la tele ----
  await p.click('[data-a=play]'); await suena();
  const [tv] = await Promise.all([ctx.waitForEvent('page'), p.click('[data-a=tv]')]); await tv.waitForSelector('.ceja'); m = await motor();
  ok(!(await tv.textContent('body')).includes(m.c.titulo + ' —') && !(await tv.locator('.chivato,.solucion').count()), 'la tele no recibe la solución');
  await p.keyboard.press('Enter'); await tv.waitForSelector('.solucion'); ok((await tv.textContent('.solucion')).includes(m.c.titulo), 'la tele enseña lo revelado');
  if (cap) { await tv.setViewportSize({ width: 1920, height: 1080 }); await tv.waitForTimeout(500); await tv.screenshot({ path: path.join(cap, '06-tele.png') }); } await tv.close();

  },
  cronologia: async () => {
  await abrir('cronologia', 'auto'); await crear(); g = await partida();
  await p.click('#mando-play'); await suena(); m = await motor(); ok(m.fuente === 'youtube', 'usa YouTube');
  const caja = await p.locator('#yt').boundingBox(); ok(caja.width >= 200 && caja.height >= 200, 'vídeo visible de 200×200 o más');
  const tapado = await p.evaluate(() => { const r = document.querySelector('#yt').getBoundingClientRect(); return [[.1, .1], [.5, .5], [.9, .9]].some(([x, y]) => !document.elementFromPoint(r.x + r.width * x, r.y + r.height * y)?.closest('#yt')); }); await foto('07b'); ok(!tapado, 'nada tapa el vídeo ' + JSON.stringify(caja));
  await p.keyboard.press('Enter'); ok(!(await p.locator('.sello').count()), 'exige elegir hueco');
  const anoBase = await p.evaluate(async (id) => (await import('/js/partida.js')).bib.una(id).ano, g.equipos[0].cartas[0]);
  await p.click(`[data-a=hueco][data-v="${m.c.ano >= anoBase ? 1 : 0}"]`); await foto('07-cronologia'); await p.keyboard.press('Enter'); await p.waitForSelector('.acierto'); await p.evaluate(async () => (await import('/js/fx.js')).confeti()); await p.waitForSelector('.confeti');
  ok(await p.evaluate(() => document.querySelector('.confeti').getBoundingClientRect().right <= document.querySelector('#yt').getBoundingClientRect().left), 'el confeti no cae sobre el vídeo'); await foto('08-cronologia-bien');
  g = await partida(); ok(g.equipos[0].cartas.length === 2, 'gana la carta'); await p.keyboard.press('ArrowRight'); await suena(); ok((await partida()).turno === 1, 'cambia el turno');
  // enlaces que fallan: se prueba el alternativo y, si no hay, se ofrece salida
  await p.evaluate(() => { __yt.todosMal = true; }); await p.click('[data-a=rev]').catch(() => {}); await p.click('[data-a=saltar]'); await p.waitForSelector('.fallo'); await foto('09-fallo');
  await p.click('[data-a=amano]'); await p.waitForSelector('.con-manual'); ok((await motor()).fuente === 'manual', 'modo manual'); await foto('10-manual');
  await p.evaluate(() => { __yt.todosMal = false; });
  await abrir('cronologia', 'auto'); await p.click('[data-v=cartas]'); await p.selectOption('[data-c=cartas]', '40'); await crear(); await p.click('[data-a=imprimir]'); ok(await pdf('cartas') === 8, '40 cartas = 4 hojas a doble cara');
  await p.fill('#num', '7'); await p.click('[data-a=poner]'); await suena(); g = await partida(); ok((await motor()).c.id === g.mazo[6], 'la carta 7 pone su canción');

  },
  temazo: async () => {
  await abrir('temazo', 'auto'); await p.fill('#r-n', '3'); await crear(); await p.click('#mando-play'); await suena(); await p.waitForFunction(() => !document.body.classList.contains('suena'), null, { timeout: 4000 });
  m = await motor(); ok(m.estado === 'fin' && m.tr >= 1.9 && m.tr < 2.6, 'fragmento de 2 s: ' + m.tr); await p.click('[data-a=mas]'); await suena(); ok((await motor()).seg === 5, 'pasa a 5 s'); await foto('11-temazo');
  await p.keyboard.press('Enter'); await p.click('[data-a=logro][data-i="0"][data-k=titulo]'); ok((await p.textContent('.fila.eq0 > span')) === '4', '4 puntos en el segundo intento'); ok((await p.getAttribute('.fila.eq0', 'data-mas')) === '+4' && !(await p.locator('.fx-revela').count()), 'sube el punto sin repetir la animación de revelar'); await foto('12-temazo-visto');
  await p.click('[data-a=logro][data-i="0"][data-k=titulo]'); ok((await p.textContent('.fila.eq0 > span')) === '0', 'se puede deshacer'); await p.click('[data-a=logro][data-i="1"][data-k=artista]');
  for (let i = 0; i < 2; i++) { await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); } const [tele] = await Promise.all([ctx.waitForEvent('page'), p.click('[data-a=tv]')]); await tele.waitForSelector('.marcador-tv'); ok((await tele.textContent('.marcador-tv')).includes('Equipo verde4'), 'la tele enseña el marcador'); await foto('12b');
  if (cap) { await tele.setViewportSize({ width: 1920, height: 1080 }); await tele.waitForTimeout(400); await tele.screenshot({ path: path.join(cap, '12c-tele-marcador.png') }); }
  await p.keyboard.press('ArrowRight'); await p.waitForSelector('.podio'); await tele.waitForSelector('.confeti', { timeout: 3000 }); if (cap) await tele.screenshot({ path: path.join(cap, '13b-tele-podio.png') }); ok(true, 'confeti en la tele'); await tele.close(); await p.waitForTimeout(800); ok((await p.textContent('.podio .p1')).includes('4'), 'podio'); await foto('13-podio');
  },
  trivial: async () => {
  await abrir('trivial', 'auto'); await p.fill('#r-n', '8'); await p.click('[data-a=abcd]'); ok(await pdf('abcd') === 1, 'tarjetas ABCD'); await crear(); await foto('14-trivial'); g = await partida();
  for (let i = 0; i < 8; i++) { ok((await p.locator('.op').count()) === 4 && new Set(await p.locator('.op span').allTextContents()).size === 4, 'cuatro opciones distintas'); await p.keyboard.press('Enter'); ok((await p.locator('.op.buena b').textContent()) === 'ABCD'[g.rondas[i].q.correcta], 'marca la buena'); if (!i) await foto('15-trivial-visto'); await p.keyboard.press('ArrowRight'); }
  },
  letra: async () => {
  await abrir('letra'); await p.fill('#r-n', '2'); await p.check('[data-c=soloHuecos]'); await crear(); g = await partida(); await p.click('#mando-play'); await suena(); ok((await p.locator('.letra .puntos').count()) === 1, 'solución oculta'); await foto('16-letra');
  await p.waitForFunction(() => !document.body.classList.contains('suena'), null, { timeout: 20000 }); m = await motor();
  const hueco = await p.evaluate(async ([id, k]) => (await import('/js/partida.js')).bib.una(id).pausas[k], [g.rondas[0].id, g.rondas[0].k]); ok(Math.abs(m.t - hueco.t) < .35, `se para en el hueco (${m.t} / ${hueco.t})`);
  await p.keyboard.press('Enter'); ok((await p.textContent('.letra h1')) === hueco.solucion, 'revela la solución'); await suena(); await foto('17-letra-vista');
  await abrir('letra', 'auto'); await p.fill('#r-n', '4'); await p.uncheck('[data-c=soloHuecos]'); await crear();
  },
  ruleta: async () => {
  await abrir('ruleta', 'auto'); await crear(); await foto('18-ruleta'); await p.click('[data-a=girar]'); await p.waitForSelector('.premio', { timeout: 7000 }); await foto('19-reto'); await p.keyboard.press('Enter'); await p.waitForSelector('.solucion');
  await abrir('ruleta', 'auto'); await crear(); await p.click('[data-a=girar]'); await p.waitForTimeout(4080);
  const apunta = await p.evaluate(() => { const r = document.querySelector('.rueda svg').getBoundingClientRect(); return document.elementsFromPoint(r.x + r.width / 2, r.y + r.height * .2).map((x) => x.getAttribute('class')).find((x) => /^q\d/.test(x)); }); g = await partida().catch(() => null);
  await p.waitForSelector('.premio'); const nom = await p.textContent('.escenario h1'); const idx = await p.evaluate(async (n) => (await import('/js/rondas.js')).RETOS().findIndex((x) => x[1] === n), nom);
  ok(apunta === 'q' + idx, `la aguja señala el reto que sale (${apunta} / q${idx})`);
  },
  dequien: async () => {
  await inicio(); await p.click('.j-dequien'); await p.fill('#q-cancion', 'macarena'); await p.click('.halladas button'); await p.click('[data-a=abrir][data-i="1"]'); await p.fill('#q-cancion', 'dancing queen'); await p.click('.halladas button'); await foto('20-dequien-preparar', { fullPage: true });
  await p.click('[data-a=papeletas]'); ok(await pdf('papeletas') === 1, 'papeletas'); await crear(); g = await partida(); await foto('21-dequien'); await p.keyboard.press('Enter'); ok((await p.textContent('.sello')).includes(g.equipos[g.rondas[0].de]), 'dice de quién es');
  await p.evaluate(() => { __yt.anuncio = 17000; }).catch(() => {}); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(16000); ok((await motor()).estado === 'cargando' && (await p.textContent('#aviso')).includes('Omitir'), 'un anuncio largo no se toma por un fallo'); await suena();
  },
  concurso: async () => {
  await inicio(); await p.click('[data-a=ya]'); await p.waitForSelector('.escenario', { timeout: 9000 }); await foto('22-concurso'); g = await partida(); ok(g.rondas.length === 12, 'concurso corto: 12');
  for (let i = 0; i < 60 && !(await p.locator('.podio').count()); i++) {
    if (await p.locator('[data-a=girar]').count()) { await p.click('[data-a=girar]'); await p.waitForSelector('.premio', { timeout: 7000 }); await p.keyboard.press('Enter'); await p.click('[data-a=logro]'); }
    else if (await p.locator('[data-a=rev]').count()) { await p.click('[data-a=rev]'); await p.locator('[data-a=logro]').nth(i % 2).click(); }
    if (await p.locator('.prueba').count() && i > 3) await foto('23-entre-pruebas');
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(60);
  }
  ok(await p.locator('.podio').count(), 'el concurso llega al podio'); await foto('24-podio');
  },
  biblioteca: async () => {
  await inicio(); await p.click('[data-v=biblioteca]'); await p.fill('#b-q', 'mecano'); ok((await p.locator('.canciones li').count()) >= 5, 'busca'); await foto('25-biblioteca');
  await p.setInputFiles('#archivos', [{ name: 'lista.csv', mimeType: 'text/csv', buffer: Buffer.from('T\u00edtulo;Artista;A\u00f1o;Enlace\nCanci\u00f3n de prueba;Los Inventados;1999;https://youtu.be/dQw4w9WgXcA\nSin enlace;Nadie;2001;\n', 'latin1') }]);
  await p.waitForSelector('#tarea .resultado'); ok((await p.textContent('#tarea')).includes('2 canciones nuevas') && (await p.textContent('#tarea')).includes('1 solo'), 'importa CSV de Excel y avisa de las que no suenan');
  await p.fill('#b-q', 'canción de prueba'); await p.click('[data-a=editar]'); await p.waitForSelector('#e-titulo'); ok((await p.inputValue('#e-artista')) === 'Los Inventados', 'editor'); await p.click('[data-a=tocar]'); await suena(); await p.waitForTimeout(500);
  await p.click('[data-a=aqui][data-k=inicio]'); await p.click('[data-a=hueconuevo]'); await p.fill('[data-k=pista]', 'Dale a tu cuerpo…'); await p.fill('[data-k=solucion]', 'alegría'); await foto('26-editor', { fullPage: true }); await p.click('[data-a=guardar]'); await p.waitForSelector('#b-q');
  const guardada = (await (await ctx.request.get(`http://localhost:${P}/api/canciones`)).json()).find((c) => c.titulo === 'Canción de prueba'); ok(guardada.pausas[0]?.solucion === 'alegría' && guardada.ano === 1999, 'guarda huecos');
  await p.click('[data-a=dup]'); await p.waitForTimeout(500); await foto('27-repetidas');
  },
  general: async () => {
  await inicio(); await p.click('[data-v=prueba]'); await p.click('[data-a=local]'); await suena(); await foto('28-prueba'); await p.click('[data-a=yt]'); await suena(); ok((await motor()).fuente === 'youtube', 'prueba de YouTube');
  await p.click('[data-v=ajustes]'); await foto('29-ajustes', { fullPage: true });
  await p.uncheck('[data-k=animaciones]'); ok(await p.evaluate(async () => { (await import('/js/fx.js')).confeti(); await new Promise((r) => setTimeout(r, 50)); return !document.querySelector('.confeti'); }), 'sin animaciones no hay confeti'); await p.check('[data-k=animaciones]');
  await p.click('[data-l=ca]'); await p.click('[data-v=inicio]'); await p.waitForSelector('.juegos'); await foto('30-catala');
  for (const [w, h] of [[390, 844], [820, 1180], [1920, 1080]]) { await p.setViewportSize({ width: w, height: h }); await inicio(); for (const j of ['bingo', 'trivial']) { await p.click('.j-' + j); const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(x <= 0, `${j} a ${w}px se sale ${x}px`); await p.click('[data-a=inicio]'); await p.waitForSelector('.juegos'); } await foto('31-ancho-' + w, { fullPage: true }); }
  sinRed = true; await p.setViewportSize({ width: 1366, height: 768 }); await abrir('bingo', 'auto'); await p.click('[data-a=crear]'); await p.waitForSelector('dialog'); await p.click('dialog .pri'); await p.waitForSelector('.escenario'); g = await partida(); ok(g.orden.length >= 24, 'sin conexión ofrece jugar con la música local');
  } };
  await PARTES[parte]();
  ok(!errores.length, 'errores en consola: ' + errores.join(' | '));
  await nav.close(); console.log(`${parte}: ${hechas} comprobaciones correctas`);
})().then(() => 0, (x) => { console.error(parte, 'FALLA:', x.message.split('\n').slice(0, 4).join('\n'), x.stack.split('\n').find((l) => l.includes('navegador.cjs'))); return 1; }).then((c) => { srv.kill(); srv.on('exit', () => { fs.rmSync(tmp, { recursive: true, force: true }); process.exit(c); }); });
