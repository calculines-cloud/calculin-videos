// Reglas puras (sin DOM ni audio): se prueban con «node --test tests/logica.test.mjs».
// La idea de separar las reglas del bingo y su generador aleatorio viene de beatster (MIT, W0nt3x).

export function azar(semilla) {           // generador reproducible (mulberry32)
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const semillaNueva = () => Math.floor(Math.random() * 2 ** 32);
export function barajar(l, r = Math.random) {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const norma = (s) => (s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/['’´`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const artistaPrincipal = (a) => norma((a || '').split(/,|;|\bfeat\b|\bft\b/i)[0]);
export const decada = (a) => (a ? Math.floor(a / 10) * 10 : null);

// ---------- disponibilidad ----------
// «local» y «youtube» suenan; null = solo está catalogada.
export function fuenteDe(c, modo = 'auto') {
  if (!c) return null;
  if (modo === 'manual') return 'manual';   // la pone el anfitrión: vale cualquiera del catálogo
  if (c.archivo && c.estado_archivo !== 'error') return 'archivo';
  if (modo !== 'local' && c.youtube && (c.estado_youtube !== 'error')) return 'youtube';
  return null;
}
export function disponibilidad(c) {
  if (c.archivo && c.estado_archivo === 'ok') return 'local';
  if (c.youtube && c.estado_youtube === 'ok') return 'comprobada';
  if (c.youtube && c.estado_youtube !== 'error') return 'enlazada';
  return c.archivo || c.youtube ? 'rota' : 'catalogada';
}

// ---------- selección automática ----------
const tiene = (c, ...t) => t.some((x) => c.etiquetas.includes(x));
export const PUBLICOS = {
  familia: (c) => !tiene(c, 'opera', 'himno'),
  peques: (c) => tiene(c, 'infantil'),
  jovenes: (c) => c.ano >= 2008,
  ochenta: (c) => c.ano >= 1978 && c.ano <= 2004,
  abuelos: (c) => c.ano && c.ano <= 1979,
  fiesta: (c) => tiene(c, 'fiesta', 'rumba'),
  espanol: (c) => c.idioma === 'es',
  catala: (c) => c.idioma === 'ca' || tiene(c, 'catalana'),
  mundo: (c) => c.idioma !== 'es' && c.idioma !== 'ca',
  cine: (c) => tiene(c, 'bso', 'tv'),
  navidad: (c) => tiene(c, 'navidad', 'nochevieja'),
  mia: (c) => tiene(c, 'mi-musica') || c.editada,
};
export function leerEdades(txt) {
  return (txt || '').split(/[^\d]+/).filter(Boolean).map(Number).filter((n) => n >= 3 && n <= 110);
}
// Años en que cada edad «vivió» la música: de los 8 a los 25.
export function sirveParaEdad(c, edad, hoy = new Date().getFullYear()) {
  if (edad < 13 && c.etiquetas.includes('infantil')) return true;
  const nac = hoy - edad;
  return !!c.ano && c.ano >= Math.min(nac + 8, hoy - 6) && c.ano <= nac + 25;
}
export function filtrar(canciones, f = {}, modo = 'auto') {
  const pub = PUBLICOS[f.publico] || (() => true);
  return canciones.filter((c) => !c.oculta
    && (f.cualquiera || fuenteDe(c, modo))
    && (f.adultos || !c.etiquetas.includes('adultos'))
    && pub(c)
    // en la mezcla general no se cuelan villancicos fuera de fechas
    && (f.publico === 'navidad' || f.navidad !== false || !c.etiquetas.includes('navidad'))
    && (!f.decadas?.length || f.decadas.includes(decada(c.ano)))
    && (!f.idiomas?.length || f.idiomas.includes(c.idioma || ''))
    && (!f.anoOk || (c.ano && c.ano_ok))
    && (!f.pausas || c.pausas.length > 0));
}
export function elegir(canciones, n, f = {}, usadas = {}, r = Math.random, modo = 'auto') {
  const todas = filtrar(canciones, f, modo);
  const exp = { facil: 1.7, normal: 0.8, dificil: 0 }[f.dificultad || 'normal'];
  const edades = leerEdades(f.edades);
  const sal = [], ids = new Set(), artistas = {};
  const tomar = (lista, maxArt) => {
    let suma = 0;
    const p = lista.map((c) => {
      const no = ids.has(c.id) || (artistas[artistaPrincipal(c.artista)] || 0) >= maxArt;
      return (suma += no ? 0 : (c.fama + 2) ** exp);
    });
    if (!suma) return false;
    const x = r() * suma;
    const c = lista[p.findIndex((v) => v > x)];
    if (!c) return false;
    sal.push(c); ids.add(c.id);
    const a = artistaPrincipal(c.artista);
    if (!/^(popular|sintonia|disney|villancico)/.test(a)) artistas[a] = (artistas[a] || 0) + 1;
    return true;
  };
  const llenar = (lista, maxArt) => {
    // cubos por edad de los jugadores o, si no se indica, por década: así nadie se queda fuera
    let cubos;
    if (edades.length) cubos = edades.map((e) => lista.filter((c) => sirveParaEdad(c, e)));
    else {
      const m = new Map();
      for (const c of lista) { const d = c.ano ? Math.max(1960, decada(c.ano)) : 0; m.has(d) ? m.get(d).push(c) : m.set(d, [c]); }
      cubos = [...m.values()];
    }
    cubos = barajar(cubos.filter((x) => x.length), r);
    while (sal.length < n && cubos.length) {
      cubos = cubos.filter((q) => sal.length >= n || tomar(q, maxArt));
    }
  };
  const frescas = todas.filter((c) => !usadas[c.id]);
  llenar(frescas, 1); llenar(frescas, 3); llenar(todas, 99);
  if (sal.length < n) while (sal.length < n && tomar(todas, 99));
  return barajar(sal, r);
}

// ---------- bingo ----------
export const TAM = { 3: { n: 9, minimo: 14, bolsa: 24 }, 4: { n: 16, minimo: 24, bolsa: 40 }, 5: { n: 24, minimo: 32, bolsa: 60 } };
export function crearCartones(ids, cuantos, tam, r = Math.random) {
  const { n } = TAM[tam];
  if (ids.length < n + 1) throw new Error('pocas-canciones');
  const vistos = new Set(), sal = [];
  let intentos = 0;
  while (sal.length < cuantos) {
    if (++intentos > cuantos * 200) throw new Error('pocas-canciones');
    const casillas = barajar(ids, r).slice(0, n);
    const firma = [...casillas].sort((a, b) => a - b).join();
    if (vistos.has(firma)) continue;
    vistos.add(firma);
    if (tam === 5) casillas.splice(12, 0, 0);   // 0 = casilla central regalada
    sal.push(casillas);
  }
  return sal;
}
export function combinaciones(tam, todas = false) {
  const R = [...Array(tam).keys()];
  const filas = R.map((f) => R.map((c) => f * tam + c));
  if (!todas) return filas;
  return [...filas, ...R.map((c) => R.map((f) => f * tam + c)), R.map((i) => i * tam + i), R.map((i) => i * tam + tam - 1 - i)];
}
// Devuelve qué premios tiene el cartón y con qué número de canción (1, 2, 3…) los completó.
export function evaluarCarton(casillas, tam, sonadas, lineasTodas = false) {
  const pos = new Map(sonadas.map((id, i) => [id, i + 1]));
  pos.set(0, 0);
  const cuando = (ix) => (ix.every((i) => pos.has(casillas[i])) ? Math.max(...ix.map((i) => pos.get(casillas[i]))) : null);
  const min = (l) => { const v = l.filter((x) => x !== null); return v.length ? Math.min(...v) : null; };
  return {
    marcadas: casillas.map((id) => pos.has(id)),
    linea: min(combinaciones(tam, lineasTodas).map(cuando)),
    esquinas: cuando([0, tam - 1, tam * (tam - 1), tam * tam - 1]),
    bingo: cuando([...casillas.keys()]),
    faltan: casillas.filter((id) => !pos.has(id)).length,
  };
}
export function estimarBingo(cartones, tam, ids, lineasTodas, r = Math.random, vueltas = 40) {
  const l = [], b = [];
  for (let v = 0; v < vueltas; v++) {
    const ord = barajar(ids, r);
    let ml = Infinity, mb = Infinity;
    for (const c of cartones) {
      const e = evaluarCarton(c, tam, ord, lineasTodas);
      ml = Math.min(ml, e.linea ?? Infinity); mb = Math.min(mb, e.bingo ?? Infinity);
    }
    l.push(ml); b.push(mb);
  }
  const media = (x) => Math.round(x.reduce((a, c) => a + c, 0) / x.length);
  return { linea: media(l), bingo: media(b) };
}

// ---------- cronología ----------
export function huecoCorrecto(anos, hueco, ano) {   // años ya colocados, en orden
  return (hueco === 0 || anos[hueco - 1] <= ano) && (hueco === anos.length || ano <= anos[hueco]);
}

// ---------- trivial ----------
const distintos = (l, k) => { const v = new Set(); return l.filter((c) => { const x = k(c); if (!x || v.has(x)) return false; v.add(x); return true; }); };
export function crearPregunta(c, todas, r = Math.random, hoy = new Date().getFullYear()) {
  const real = (x) => !x.etiquetas.some((t) => ['tradicional', 'tv', 'sin-internet'].includes(t)) && x.artista;
  const tipos = ['titulo'];
  if (real(c)) tipos.push('artista', 'artista');
  if (c.ano && c.ano_ok) tipos.push('ano', 'decada', 'antigua');
  const cerca = (x) => x.id !== c.id && x.idioma === c.idioma && (!c.ano || !x.ano || Math.abs(x.ano - c.ano) <= 12);
  let vecinas = barajar(todas.filter(cerca), r);
  if (vecinas.length < 12) vecinas = vecinas.concat(barajar(todas.filter((x) => x.id !== c.id && !cerca(x)), r));
  for (const tipo of barajar(tipos, r)) {
    let ok, malas;
    if (tipo === 'titulo') {
      ok = c.titulo;
      malas = distintos(vecinas, (x) => norma(x.titulo)).filter((x) => norma(x.titulo) !== norma(ok)).slice(0, 3).map((x) => x.titulo);
    } else if (tipo === 'artista') {
      ok = c.artista;
      const mios = norma(c.artista);
      malas = distintos(vecinas.filter(real), (x) => artistaPrincipal(x.artista))
        .filter((x) => !mios.includes(artistaPrincipal(x.artista)) && !norma(x.artista).includes(artistaPrincipal(c.artista))).slice(0, 3).map((x) => x.artista);
    } else if (tipo === 'ano') {
      ok = String(c.ano);
      const cand = barajar([-11, -8, -6, -4, -3, 3, 4, 6, 8, 11], r).map((d) => c.ano + d).filter((a) => a <= hoy);
      malas = [];
      for (const a of cand) if (malas.length < 3 && malas.every((m) => Math.abs(m - a) >= 2)) malas.push(a);
      malas = malas.map(String);
    } else if (tipo === 'decada') {
      const d = decada(c.ano);
      ok = String(d);
      malas = barajar([-30, -20, -10, 10, 20, 30].map((x) => d + x).filter((x) => x <= hoy && x >= 1900), r).slice(0, 3).map(String);
    } else {
      const mas = distintos(todas.filter((x) => x.ano_ok && x.ano - c.ano >= 3 && x.ano - c.ano <= 25 && x.id !== c.id), (x) => norma(x.titulo));
      ok = `${c.titulo} — ${c.artista}`;
      malas = barajar(mas, r).filter((x) => norma(x.titulo) !== norma(c.titulo)).slice(0, 3).map((x) => `${x.titulo} — ${x.artista}`);
    }
    if (malas.length === 3) {
      const ops = tipo === 'ano' || tipo === 'decada' ? [ok, ...malas].sort((a, b) => a - b) : barajar([ok, ...malas], r);
      return { tipo, opciones: ops, correcta: ops.indexOf(ok) };
    }
  }
  return null;
}

// ---------- marcador ----------
export const puntosDe = (rondas, equipo) => rondas.reduce((s, x) => s + Object.values(x.logros?.[equipo] || {}).reduce((a, b) => a + b, 0), 0);
export function podio(equipos, rondas) {
  const l = equipos.map((nombre, i) => ({ nombre, i, puntos: puntosDe(rondas, i) })).sort((a, b) => b.puntos - a.puntos);
  l.forEach((x, i) => { x.puesto = i && l[i - 1].puntos === x.puntos ? l[i - 1].puesto : i + 1; });
  return l;
}
