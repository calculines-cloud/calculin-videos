"""Base de datos local (SQLite): canciones, partidas y ajustes."""
import json
import sqlite3
import threading
import time

from .texto import clave

CAMPOS = {
    "titulo": "", "artista": "", "ano": None, "ano_ok": False, "genero": "", "idioma": "", "etiquetas": [], "fama": 5,
    "youtube": None, "youtube_alt": [], "archivo": None, "inicio": None, "fin": None, "pausas": [], "fuente": "",
    "estado_archivo": None, "estado_youtube": None, "motivo": "", "comprobada": None, "oculta": False, "editada": False,
}
GENEROS = ["pop", "rock", "hiphop", "latino", "electronica", "rumba", "clasica", "opera", "himno"]


class Datos:
    def __init__(self, ruta):
        self.cerrojo = threading.RLock()
        self.con = sqlite3.connect(str(ruta), check_same_thread=False)
        self.con.execute("PRAGMA journal_mode=WAL")
        self.con.executescript(
            "CREATE TABLE IF NOT EXISTS canciones(id INTEGER PRIMARY KEY, clave TEXT, datos TEXT NOT NULL);"
            "CREATE INDEX IF NOT EXISTS i_clave ON canciones(clave);"
            "CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL);")
        self.con.commit()

    # --- valores sueltos (ajustes, partidas, canciones usadas) ---
    def leer(self, k, defecto=None):
        with self.cerrojo:
            r = self.con.execute("SELECT v FROM kv WHERE k=?", (k,)).fetchone()
        return json.loads(r[0]) if r else defecto

    def guardar(self, k, v):
        with self.cerrojo, self.con:
            self.con.execute("INSERT INTO kv VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (k, json.dumps(v, ensure_ascii=False)))

    def borrar(self, k):
        with self.cerrojo, self.con:
            self.con.execute("DELETE FROM kv WHERE k=?", (k,))

    def prefijo(self, p):
        with self.cerrojo:
            f = self.con.execute("SELECT v FROM kv WHERE k >= ? AND k < ?", (p, p + "\uffff")).fetchall()
        return [json.loads(x[0]) for x in f]

    # --- canciones ---
    @staticmethod
    def _fila(r):
        return {**CAMPOS, **json.loads(r[1]), "id": r[0]}

    def canciones(self):
        with self.cerrojo:
            return [self._fila(r) for r in self.con.execute("SELECT id, datos FROM canciones ORDER BY id")]

    def cancion(self, i):
        with self.cerrojo:
            r = self.con.execute("SELECT id, datos FROM canciones WHERE id=?", (i,)).fetchone()
        return self._fila(r) if r else None

    def poner(self, c, i=None):
        d = limpiar(c)
        with self.cerrojo, self.con:
            v = (clave(d["titulo"], d["artista"]), json.dumps({k: x for k, x in d.items() if x != CAMPOS[k]}, ensure_ascii=False))
            if i is None:
                return self.con.execute("INSERT INTO canciones(clave, datos) VALUES(?,?)", v).lastrowid
            self.con.execute("UPDATE canciones SET clave=?, datos=? WHERE id=?", (*v, i))
            return i

    def quitar(self, ids):
        with self.cerrojo, self.con:
            self.con.executemany("DELETE FROM canciones WHERE id=?", [(i,) for i in ids])

    def incorporar(self, lista, catalogo=False):
        """Añade canciones fusionando duplicados. Devuelve un resumen.

        catalogo=True: actualización del catálogo de serie; nunca pisa lo que el usuario haya editado.
        """
        res = {"nuevas": 0, "fusionadas": 0, "sin_cambios": 0, "descartadas": 0}
        with self.cerrojo, self.con:
            indice, archivos, videos = {}, {}, {}
            for r in self.con.execute("SELECT id, clave, datos FROM canciones"):
                indice.setdefault(r[1], r[0])
                d = json.loads(r[2])
                if d.get("archivo"):
                    archivos[d["archivo"]] = r[0]
                if d.get("youtube"):
                    videos[d["youtube"]] = r[0]
            for bruta in lista:
                try:
                    c = limpiar(bruta)
                except ValueError:
                    res["descartadas"] += 1
                    continue
                k = clave(c["titulo"], c["artista"])
                i = archivos.get(c["archivo"]) if c["archivo"] else None
                i = i or indice.get(k) or (videos.get(c["youtube"]) if c["youtube"] else None)
                if i is None:
                    i = self.poner(c)
                    res["nuevas"] += 1
                else:
                    v = self.cancion(i)
                    n = fusionar(v, c, catalogo)
                    if n == v:
                        res["sin_cambios"] += 1
                    else:
                        self.poner(n, i)
                        res["fusionadas"] += 1
                indice.setdefault(k, i)
                if c["archivo"]:
                    archivos[c["archivo"]] = i
                if c["youtube"]:
                    videos.setdefault(c["youtube"], i)
        return res

    def duplicados(self):
        """Grupos sospechosos: mismo vídeo, o mismo título con artistas parecidos."""
        grupos, vistos = {}, set()
        for c in self.canciones():
            t, a = clave(c["titulo"], c["artista"]).split("|", 1)
            grupos.setdefault(("t", t), []).append((c["id"], a, c))
            if c["youtube"]:
                grupos.setdefault(("v", c["youtube"]), []).append((c["id"], None, c))
        sal = []
        for (tipo, _), g in grupos.items():
            if len(g) < 2:
                continue
            if tipo == "t":
                base = [x for x in g if any(y is not x and (_parecidos(x[1], y[1])) for y in g)]
            else:
                base = g
            ids = tuple(sorted(x[0] for x in base))
            if len(ids) > 1 and ids not in vistos:
                vistos.add(ids)
                sal.append([x[2] for x in base])
        return sal

    def unir(self, ids):
        cs = [c for c in (self.cancion(i) for i in ids) if c]
        if len(cs) < 2:
            raise ValueError("Hacen falta al menos dos canciones")
        n = cs[0]
        for c in cs[1:]:
            n = fusionar(n, c, False)
        self.poner(n, cs[0]["id"])
        self.quitar([c["id"] for c in cs[1:]])
        return cs[0]["id"]


def _parecidos(a, b):
    if a == b or not a or not b:
        return True
    x, y = set(a.split()), set(b.split())
    return x <= y or y <= x


def limpiar(c):
    d = {}
    for k, defecto in CAMPOS.items():
        v = c.get(k, defecto)
        if v is None or v == "":
            v = defecto
        if isinstance(defecto, list):
            v = list(v) if isinstance(v, (list, tuple)) else []
        elif isinstance(defecto, bool):
            v = bool(v)
        elif isinstance(defecto, str):
            v = str(v).strip()[:500]
        d[k] = v
    if not d["titulo"]:
        raise ValueError("Falta el título")
    try:
        a = int(str(d["ano"])[:4]) if d["ano"] else None
        d["ano"] = a if a and 1000 <= a <= time.localtime().tm_year + 1 else None
    except ValueError:
        d["ano"] = None
    if not d["ano"]:
        d["ano_ok"] = False
    for k in ("inicio", "fin"):
        try:
            d[k] = max(0.0, float(d[k])) if d[k] is not None else None
        except (TypeError, ValueError):
            d[k] = None
    d["fama"] = max(0, min(200, int(d["fama"] or 0)))
    d["etiquetas"] = sorted({str(t).strip().lower() for t in d["etiquetas"] if str(t).strip()})
    d["pausas"] = sorted(({"t": float(p["t"]), "pista": str(p.get("pista", "")), "solucion": str(p.get("solucion", ""))}
                          for p in d["pausas"] if isinstance(p, dict) and str(p.get("t", "")).replace(".", "", 1).isdigit()),
                         key=lambda p: p["t"])
    if not d["genero"]:
        d["genero"] = next((g for g in GENEROS if g in d["etiquetas"]), "")
    return d


def fusionar(v, n, catalogo):
    """Completa v con lo que aporte n. Lo editado a mano por el usuario no se pisa."""
    r = dict(v)
    for k in CAMPOS:
        if k in ("etiquetas", "youtube_alt", "editada", "fama", "ano", "ano_ok", "fuente"):
            continue
        if r[k] in (None, "", []) and n[k] not in (None, "", []):
            r[k] = n[k]
    if n["archivo"] and n["archivo"] != v["archivo"]:
        r["archivo"], r["estado_archivo"] = n["archivo"], n["estado_archivo"]
    if n["ano"] and not v["editada"] and (not v["ano"] or (n["ano_ok"] and (catalogo or not v["ano_ok"]))):
        r["ano"], r["ano_ok"] = n["ano"], n["ano_ok"]
    if catalogo and not v["editada"] and n["youtube"] and n["youtube"] != v["youtube"]:
        r["youtube"], r["estado_youtube"] = n["youtube"], None
    r["fama"] = max(v["fama"], n["fama"]) if not catalogo else n["fama"]
    if not (catalogo and v["editada"]):
        r["etiquetas"] = sorted(set(v["etiquetas"]) | set(n["etiquetas"]))
    alt = [x for x in dict.fromkeys(v["youtube_alt"] + n["youtube_alt"] + [n["youtube"], v["youtube"]]) if x and x != r["youtube"]]
    r["youtube_alt"] = alt[:4]
    if n["fuente"] and n["fuente"] not in v["fuente"]:
        r["fuente"] = (v["fuente"] + " + " + n["fuente"]).strip(" +")[:300]
    return r
