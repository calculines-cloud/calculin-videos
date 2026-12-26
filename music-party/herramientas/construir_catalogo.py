"""Genera catalogo/catalogo_base.json fusionando catálogos abiertos.

Uso:  python herramientas/construir_catalogo.py CARPETA_CON_REPOS_CLONADOS

Fuentes (ver LICENCIAS.md): Rudi-Regentonne/hitster-playlists (MIT),
andygruber/songseeker-hitster-playlists (MIT), W0nt3x/beatster (MIT),
dElBrUk-77/hitster-web (MIT), BennoCrafter/TrackStar (MPL-2.0),
josago97/EurovisionDataset (MIT) y ibotty/hitster-playlists (MIT, solo ISRC).
De todas se toman HECHOS (título, artista, año, enlace); nunca audio ni letras.

El año se da por «contrastado» únicamente si al menos dos fuentes coinciden
(±1 año) o si está en la curación manual (catalogo/curacion.tsv).
"""
import collections
import csv
import json
import re
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AQUI))
from mp.texto import clave, limpiar_titulo, limpiar_artista, normalizar  # noqa: E402

REPOS = Path(sys.argv[1])
RUDI = REPOS / "Rudi-Regentonne_hitster-playlists" / "playlists"
SEEKER = REPOS / "songseeker-hitster-playlists"
IBOTTY = REPOS / "ibotty_hitster-playlists"

ETIQUETAS = {"Soundtracks": "bso", "Movies": "bso", "Christmas": "navidad", "Summer Party": "fiesta",
             "Celebration": "fiesta", "Guilty": "fiesta", "Rock": "rock", "Hip Hop": "hiphop"}
ISRC_ES = {"ES", "MX", "AR", "CO", "CL", "PE", "VE", "UY", "EC", "DO", "CU", "PR"}
PAL_ES = set("""el los las una mi tu yo te me que de del con sin por para amor corazon noche vida quiero eres soy
 cuando como esta este no hay si y mas nada todo siempre bailar baila fiesta beso besos cancion loco loca
 mujer nina chica ojos cielo sol luna mar playa tengo dame dime vamos solo otra otro contigo conmigo""".split())
AMBIGUAS = {"me", "no", "si", "y", "solo", "sol", "mi", "mar", "te", "de", "loco", "del", "para", "otra", "con", "como"}


def leer(p):
    with open(p, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def vid(url):
    m = re.search(r"(?:v=|embed/|youtu\.be/)([\w-]{11})", url or "")
    return m[1] if m else None


class Cancion:
    def __init__(self):
        self.anos = {}           # fuente -> año
        self.listas = set()
        self.videos = collections.Counter()
        self.tags = set()
        self.votos = collections.Counter()
        self.titulos = collections.Counter()
        self.artistas = collections.Counter()
        self.fuentes = set()
        self.isrc = None
        self.genero = None
        self.fijo = None


S = collections.defaultdict(Cancion)


def poner(fuente, titulo, artista, ano, video=None, lista=None, tags=()):
    c = S[clave(titulo, artista)]
    t, a = limpiar_titulo(titulo), limpiar_artista(artista)
    c.titulos[t] += 1
    c.artistas[a] += 1
    c.fuentes.add(fuente)
    if ano and str(ano).isdigit() and 1900 < int(ano) < 2100:
        c.anos[fuente] = min(int(ano), c.anos.get(fuente, 9999))
    if video:
        c.videos[video] += 1
    if lista:
        c.listas.add(lista)
    for t in tags:
        c.votos[t] += 1
    c.tags.update(t for t in tags if t != "fiesta" or fuente != "hitster-playlists")
    return c


juegos = {r["File"]: r["Game"] for r in leer(RUDI.parent / "playlists.csv")}
for p in sorted(RUDI.glob("*.csv")):
    juego = juegos.get(p.name, "")
    tags = {v for k, v in ETIQUETAS.items() if k in juego}
    for r in leer(p):
        poner("hitster-playlists", r["Title"], r["Artist"], r["Year"], vid(r["URL"]), p.stem[8:], tags)
for p in sorted(SEEKER.glob("hitster-*.csv")):
    for r in leer(p):
        k = clave(r["Title"], r["Artist"])
        if k in S:
            poner("songseeker", r["Title"], r["Artist"], r["Year"])
for r in json.loads((REPOS / "beatster/data/catalog.json").read_text("utf-8"))["tracks"]:
    poner("beatster", r["title"], r["artist"], r["year"], tags={"bso"} if r["category"] == "film_tv" else ())
for r in json.loads((REPOS / "hitster-web/songs.json").read_text("utf-8"))["songs"]:
    poner("hitster-web", r["title"], r["artist"], r["year"]).genero = r["genre"]
for p in (REPOS / "TrackStar/datasets").glob("*/songs.json"):
    if p.parent.name == "hitster":   # misma procedencia que songseeker: no cuenta como fuente independiente
        continue
    for r in json.loads(p.read_text("utf-8")):
        if clave(r["title"], r["artist"]) in S:
            poner("trackstar", r["title"], r["artist"], r["year"])
for ed in json.loads((REPOS / "josago97_EurovisionDataset/dataset/eurovision.json").read_text("utf-8")):
    for r in ed["contestants"]:
        k = clave(r["song"], r["artist"])
        if r["country"] == "ES" or k in S:
            urls = r.get("videoUrls") or []
            c = poner("eurovision", r["song"], r["artist"], ed["year"],
                      vid(urls[0]) if urls and k not in S else None, tags={"eurovision"})
            if r["country"] == "ES":
                c.listas.add("eurovision-es")
for r in leer(IBOTTY / "all_songs.csv"):
    k = clave(r["title"], r["artist"])
    if k in S and r["isrc"]:
        S[k].isrc = r["isrc"]

# Curación manual: título, artista, año, idioma, etiquetas, vídeo. Manda sobre todo lo demás.
cur = AQUI / "catalogo" / "curacion.tsv"
if cur.exists():
    for ln in cur.read_text("utf-8").splitlines():
        if not ln.strip() or ln.startswith("#"):
            continue
        t, a, ano, idioma, tags, video = (ln.split("\t") + [""] * 6)[:6]
        k = clave(t, a)
        nueva = k not in S
        if nueva and not video:
            print("  curación sin correspondencia:", t, "-", a)
            continue
        c = poner("curación", t, a, None, video or None, tags=[x for x in tags.split(",") if x])
        c.fijo = {"ano": int(ano) if ano else None, "idioma": idioma, "titulo": t, "artista": a, "video": video, "nueva": nueva}


def resolver_ano(c):
    if c.fijo and c.fijo["ano"]:
        return c.fijo["ano"], True
    if not c.anos:
        return None, False
    orden = ["eurovision", "beatster", "songseeker", "trackstar", "hitster-web", "hitster-playlists"]
    v = [(f, c.anos[f]) for f in orden if f in c.anos]
    for i, (_, y) in enumerate(v):
        if any(abs(y - z) <= 1 for j, (_, z) in enumerate(v) if j != i):
            return y, True
    return min(y for _, y in v), False


def idioma(c, titulo):
    if c.fijo and c.fijo["idioma"]:
        return c.fijo["idioma"]
    pal = normalizar(titulo).split()
    fuertes = sum(p in PAL_ES and p not in AMBIGUAS for p in pal)
    pref = (c.isrc or "")[:2]
    if re.search(r"[ñ¿¡]", titulo) or fuertes >= 1 or (pref in ISRC_ES and any(p in PAL_ES for p in pal)):
        return "es"
    if "es-aaaa0030" in c.listas or "eurovision-es" in c.listas or (c.genero or "").endswith("español"):
        return "es"
    if pref in ISRC_ES:
        return "es"
    for l in c.listas:
        if l in ("it-aaac0002",):
            return "it"
        if l in ("fr-aaaa0010",):
            return "fr"
    return "en" if len(c.listas) >= 3 or c.genero in ("Rock", "Pop", "Hip-hop") else ""


ADULTOS = re.compile(r"marihuana|cannabis|\bjod|mierda|zorra|puta|puto|mandanga|cocaine|cocaina|fuck|bitch|sexy? back|"
                     r"guisky|macarra|perreo|\bsafaera|rakata|suicid|killing in|vulpes|polla|\bwap\b|sex bomb|i want your sex", re.I)
sal = []
for k, c in S.items():
    es = sum(l.startswith("es") for l in c.listas) + ("eurovision-es" in c.listas)
    fama = es * 3 + len(c.listas)
    if not (es or len(c.listas) >= 7 or c.fijo or ("beatster" in c.fuentes and "hitster-web" in c.fuentes)):
        continue
    if not c.videos and not c.fijo:
        continue
    titulo = c.fijo["titulo"] if c.fijo and c.fijo["nueva"] else min(c.titulos, key=lambda t: (-c.titulos[t], t.isupper(), len(t)))
    artista = c.fijo["artista"] if c.fijo and c.fijo["nueva"] else c.artistas.most_common(1)[0][0]
    ano, ok = resolver_ano(c)
    lang = idioma(c, titulo)
    tags = set(c.tags)
    if c.votos["fiesta"] >= 3 or "es-aaaa0013" in c.listas:
        tags.add("fiesta")
    if ok and ano and ano <= 2005 and (fama >= 16 or (es >= 2)):
        tags.add("clasico")
    if lang in ("es", "ca"):
        tags.add("catalana" if lang == "ca" else "en-espanol")
    if ADULTOS.search(titulo + " " + artista):
        tags.add("adultos")
    if c.genero:
        g = {"Rock": "rock", "Rock español": "rock", "Pop": "pop", "Pop español": "pop", "Hip-hop": "hiphop",
             "Latino": "latino", "Electrónica": "electronica"}.get(c.genero)
        if g:
            tags.add(g)
    video = (c.fijo or {}).get("video") or (c.videos.most_common(1)[0][0] if c.videos else None)
    alt = [v for v, _ in c.videos.most_common(4) if v != video][:3]
    if c.fijo and "clasico" in tags:
        fama += 8
    sal.append({"titulo": titulo, "artista": artista, "ano": ano, "ano_ok": ok, "idioma": lang,
                "etiquetas": sorted(tags), "fama": fama, "youtube": video, "youtube_alt": alt,
                "fuente": "+".join(sorted(c.fuentes))})
sal.sort(key=lambda s: (-s["fama"], s["titulo"]))
# Revisión de enlaces: fuera los que llevan a otra cosa
rev = json.loads((AQUI / "catalogo" / "enlaces.json").read_text("utf-8"))
malos = set(rev["malos"])
sal = [c for c in sal if (c["titulo"], c["artista"]) != ("Europe's Living A Celebration", "Rosa López")]   # la misma que la de Rosa (2002)
for c in sal:
    v = [x for x in [rev["buenos"].get(c["titulo"]), c["youtube"], *c["youtube_alt"]] if x and x not in malos]
    v = list(dict.fromkeys(v))
    c["youtube"], c["youtube_alt"] = (v[0] if v else None), v[1:]
(AQUI / "catalogo" / "catalogo_base.json").write_text(
    json.dumps({"version": 1, "canciones": sal}, ensure_ascii=False, separators=(",", ":")).replace('{"titulo"', '\n{"titulo"'), "utf-8")
print("canciones", len(sal), "| con vídeo", sum(bool(s["youtube"]) for s in sal), "| año contrastado", sum(s["ano_ok"] for s in sal))
print("idiomas", collections.Counter(s["idioma"] for s in sal))
print("décadas (contrastadas)", sorted(collections.Counter(s["ano"] // 10 * 10 for s in sal if s["ano_ok"]).items()))
print("etiquetas", collections.Counter(t for s in sal for t in s["etiquetas"]))
