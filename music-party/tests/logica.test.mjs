import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../web/js/logica.js';

const base = { etiquetas: [], pausas: [], estado_archivo: null, estado_youtube: null, idioma: '', fama: 5 };
const lee = (f) => JSON.parse(readFileSync(new URL('../catalogo/' + f, import.meta.url))).canciones;
const CAT = [...lee('catalogo_base.json'), ...lee('incluidas.json')].map((c, i) => ({ ...base, ...c, id: i + 1 }));

test('cartones: distintos, sin repetidos y con centro libre en 5x5', () => {
  for (const tam of [3, 4, 5]) {
    const ids = [...Array(L.TAM[tam].bolsa).keys()].map((x) => x + 1);
    const cs = L.crearCartones(ids, 60, tam, L.azar(1));
    assert.equal(cs.length, 60);
    assert.equal(new Set(cs.map((c) => [...c].sort().join())).size, 60);
    for (const c of cs) { assert.equal(c.length, tam * tam); assert.equal(new Set(c).size, tam * tam); if (tam === 5) assert.equal(c[12], 0); }
  }
  assert.throws(() => L.crearCartones([1, 2, 3], 2, 3));
  assert.throws(() => L.crearCartones([...Array(10).keys()].map((x) => x + 1), 50, 3), /pocas/);
});

test('premios: línea, esquinas y bingo en el momento exacto', () => {
  const c = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  assert.equal(L.evaluarCarton(c, 3, [1, 2]).linea, null);
  assert.equal(L.evaluarCarton(c, 3, [1, 2, 50, 3]).linea, 4);
  assert.equal(L.evaluarCarton(c, 3, [1, 4, 7]).linea, null, 'la columna no vale como línea normal');
  assert.equal(L.evaluarCarton(c, 3, [1, 4, 7], true).linea, 3);
  assert.equal(L.evaluarCarton(c, 3, [1, 5, 9], true).linea, 3);
  assert.equal(L.evaluarCarton(c, 3, [9, 1, 3, 7]).esquinas, 4);
  const e = L.evaluarCarton(c, 3, [9, 8, 7, 6, 5, 4, 3, 2, 77, 1]);
  assert.equal(e.bingo, 10); assert.equal(e.linea, 3); assert.equal(e.faltan, 0);
  const libre = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 13, 14];
  assert.equal(L.evaluarCarton([...libre, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24], 5, [11, 12, 13, 14]).linea, 4);
});

test('cronología: huecos, extremos y años iguales', () => {
  const a = [1970, 1985, 1985, 2001];
  assert.ok(L.huecoCorrecto(a, 0, 1960)); assert.ok(!L.huecoCorrecto(a, 0, 1971));
  assert.ok(L.huecoCorrecto(a, 1, 1985)); assert.ok(L.huecoCorrecto(a, 2, 1985)); assert.ok(L.huecoCorrecto(a, 3, 1985));
  assert.ok(L.huecoCorrecto(a, 4, 2020)); assert.ok(!L.huecoCorrecto(a, 4, 2000)); assert.ok(L.huecoCorrecto([], 0, 1999));
});

test('trivial: 4 opciones distintas y una sola correcta, con años contrastados', () => {
  const r = L.azar(3), porId = new Map(CAT.map((c) => [c.id, c])); const vistos = new Set();
  for (const c of L.elegir(CAT, 400, { publico: 'familia' }, {}, r)) {
    const p = L.crearPregunta(c, CAT, r); assert.ok(p, c.titulo); vistos.add(p.tipo);
    assert.equal(new Set(p.opciones.map(L.norma)).size, 4, JSON.stringify(p));
    const ok = p.opciones[p.correcta];
    if (p.tipo === 'titulo') assert.equal(ok, c.titulo);
    if (p.tipo === 'artista') assert.equal(ok, c.artista);
    if (['ano', 'decada', 'antigua'].includes(p.tipo)) assert.ok(c.ano_ok);
    if (p.tipo === 'ano') assert.equal(ok, String(c.ano));
    if (p.tipo === 'antigua') for (const o of p.opciones) if (o !== ok) {
      const x = CAT.filter((k) => `${k.titulo} — ${k.artista}` === o); assert.ok(x.some((k) => k.ano_ok && k.ano > c.ano));
    }
  }
  assert.equal(vistos.size, 5); assert.ok(porId.size > 3000);
});

test('selección: cantidad, sin repetir canción ni artista y evitando las usadas', () => {
  const r = L.azar(9);
  for (const publico of Object.keys(L.PUBLICOS)) {
    if (publico === 'mia') continue;
    const n = publico === 'peques' ? 30 : 40;
    const s = L.elegir(CAT, n, { publico }, {}, r);
    assert.ok(s.length >= Math.min(n, 30), `${publico}: ${s.length}`);
    assert.equal(new Set(s.map((c) => c.id)).size, s.length);
    assert.ok(s.every((c) => !c.etiquetas.includes('adultos')));
  }
  const a = L.elegir(CAT, 60, { publico: 'familia' }, {}, r);
  assert.equal(a.length, 60);
  const arts = a.map((c) => L.artistaPrincipal(c.artista)).filter((x) => !/^(popular|sintonia|disney|villancico)/.test(x));
  assert.equal(new Set(arts).size, arts.length);
  assert.ok(new Set(a.map((c) => L.decada(c.ano))).size >= 6, 'debe repartir por décadas');
  const usadas = Object.fromEntries(a.map((c) => [c.id, 1]));
  assert.ok(L.elegir(CAT, 60, { publico: 'familia' }, usadas, r).every((c) => !usadas[c.id]));
});

test('selección por edades: cada generación tiene canciones suyas', () => {
  const s = L.elegir(CAT, 40, { publico: 'familia', edades: '8, 16, 45 y 72' }, {}, L.azar(4));
  for (const e of [8, 16, 45, 72]) assert.ok(s.filter((c) => L.sirveParaEdad(c, e)).length >= 8, String(e));
  assert.deepEqual(L.leerEdades('8, 16; 45 y 200'), [8, 16, 45]);
});

test('sin Internet solo salen canciones con archivo', () => {
  const s = L.elegir(CAT, 30, { publico: 'familia' }, {}, L.azar(5), 'local');
  assert.equal(s.length, 30); assert.ok(s.every((c) => c.archivo));
});

test('disponibilidad: catalogada no es lo mismo que reproducible', () => {
  const c = { ...base, id: 1, titulo: 'x' };
  assert.equal(L.disponibilidad(c), 'catalogada'); assert.equal(L.fuenteDe(c), null);
  assert.equal(L.disponibilidad({ ...c, youtube: 'a' }), 'enlazada');
  assert.equal(L.disponibilidad({ ...c, youtube: 'a', estado_youtube: 'ok' }), 'comprobada');
  assert.equal(L.disponibilidad({ ...c, youtube: 'a', estado_youtube: 'error' }), 'rota');
  assert.equal(L.fuenteDe({ ...c, youtube: 'a', estado_youtube: 'error' }), null);
  assert.equal(L.fuenteDe({ ...c, youtube: 'a' }, 'local'), null);
  assert.equal(L.fuenteDe({ ...c, youtube: 'a', archivo: 'f.mp3', estado_archivo: 'ok' }), 'archivo');
});

test('podio con empates', () => {
  const rondas = [{ logros: { 0: { t: 5 }, 1: { t: 3, a: 2 } } }, { logros: { 2: { x: 1 } } }];
  assert.deepEqual(L.podio(['A', 'B', 'C'], rondas).map((x) => [x.nombre, x.puntos, x.puesto]), [['A', 5, 1], ['B', 5, 1], ['C', 1, 3]]);
});
