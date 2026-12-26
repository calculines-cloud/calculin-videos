"""Importación de CSV, JSON, M3U y carpetas de audio."""
import csv
import io
import json
import os
import re
from pathlib import Path
from urllib.parse import unquote, urlparse

from .externo.tinytag import TinyTag
from .texto import normalizar

AUDIO = {".mp3", ".flac", ".wav", ".m4a", ".ogg", ".opus", ".aac"}
_ALIAS = {
    "titulo": ["titulo", "title", "cancion", "canción", "song", "track", "nom", "name", "nombre", "track name", "título", "títol", "titol"],
    "artista": ["artista", "artist", "interprete", "intérprete", "artists", "artist name", "artist name(s)", "autor", "grupo"],
    "ano": ["ano", "año", "year", "any", "release_year", "fecha", "date", "release date", "album release date"],
    "genero": ["genero", "género", "genre", "genere", "gènere"],
    "idioma": ["idioma", "language", "lang", "llengua"],
    "etiquetas": ["etiquetas", "tags", "categorias", "categorías", "categoria", "etiquetes"],
    "enlace": ["youtube", "url", "link", "enlace", "enllaç", "video", "vídeo", "archivo", "file", "path", "ruta", "fitxer"],
    "inicio": ["inicio", "start", "inici", "comienzo"],
    "fin": ["fin", "end", "final"],
    "fuente": ["fuente", "source", "font"],
}
ALIAS = {a: k for k, v in _ALIAS.items() for a in v}


def id_youtube(s):
    s = (s or "").strip()
    m = re.search(r"(?:[?&]v=|youtu\.be/|/embed/|/shorts/|/live/)([\w-]{11})(?![\w-])", s)
    return m[1] if m else (s if re.fullmatch(r"[\w-]{11}", s) and re.search(r"[\d_\-A-Z]", s) else None)


def segundos(v):
    """Acepta 75, «75.5» o «1:15»."""
    if v in (None, ""):
        return None
    try:
        if isinstance(v, str) and ":" in v:
            r = 0.0
            for p in v.split(":"):
                r = r * 60 + float(p)
            return r
        return float(str(v).replace(",", "."))
    except ValueError:
        return None


def _registro(d, fuente, base):
    c = {}
    for k, v in d.items():
        campo = ALIAS.get(str(k or "").strip().lower())
        if campo and v not in (None, "") and campo not in c:
            c[campo] = v
    if isinstance(d.get("pausas"), list):
        c["pausas"] = d["pausas"]
    for k in ("ano_ok", "fama", "youtube_alt"):
        if k in d:
            c[k] = d[k]
    enlace = str(c.pop("enlace", "") or "")
    for x in (d.get("youtube"), d.get("archivo"), enlace):
        if not x:
            continue
        y = id_youtube(str(x))
        if y:
            c["youtube"] = y
        elif Path(str(x)).suffix.lower() in AUDIO:
            c["archivo"] = _ruta(str(x), base)
    if isinstance(c.get("artista"), list):
        c["artista"] = ", ".join(map(str, c["artista"]))
    if isinstance(c.get("etiquetas"), str):
        c["etiquetas"] = re.split(r"[,;|]", c["etiquetas"])
    if "ano" in c:
        m = re.search(r"\d{4}", str(c["ano"]))
        c["ano"] = int(m[0]) if m else None
    for k in ("inicio", "fin"):
        if k in c:
            c[k] = segundos(c[k])
    c["fuente"] = str(c.get("fuente") or fuente)
    if not c.get("titulo") and c.get("archivo"):
        c["titulo"], c["artista"] = de_nombre(Path(c["archivo"]).stem, c.get("artista", ""))
    return c


def _ruta(x, base):
    if x.lower().startswith("file:"):
        x = unquote(urlparse(x).path)
        x = re.sub(r"^/([A-Za-z]:)", r"\1", x)
    if re.match(r"^[A-Za-z]:[\\/]", x) or x.startswith(("/", "\\\\")):
        return x
    return str(Path(base) / x.replace("\\", "/")) if base else x.replace("\\", "/")


def de_nombre(nombre, artista=""):
    """«03 - Mecano - Hijo de la Luna» -> (título, artista)."""
    n = re.sub(r"^\s*\d{1,3}\s*[-._)]\s*", "", nombre.replace("_", " ")).strip()
    p = re.split(r"\s+[-–]\s+", n, maxsplit=1)
    return (p[1].strip(), p[0].strip()) if len(p) == 2 else (n, artista)


def leer_texto(nombre, bruto, base=None):
    """Devuelve la lista de canciones de un archivo CSV/TSV/TXT, JSON o M3U."""
    if isinstance(bruto, bytes):
        for cod in ("utf-8-sig", "cp1252"):
            try:
                bruto = bruto.decode(cod)
                break
            except UnicodeDecodeError:
                continue
        else:
            bruto = bruto.decode("latin-1")
    bruto = bruto.lstrip("\ufeff")
    ext = Path(nombre).suffix.lower()
    fuente = "Importado: " + Path(nombre).name
    if ext == ".json" or (ext not in (".csv", ".m3u", ".m3u8") and bruto.lstrip()[:1] in "[{"):
        d = json.loads(bruto)
        if isinstance(d, dict):
            d = next((d[k] for k in ("canciones", "songs", "tracks", "items") if isinstance(d.get(k), list)), None)
        if not isinstance(d, list):
            raise ValueError("El JSON debe ser una lista de canciones, o llevar «canciones», «songs» o «tracks»")
        return [_registro(x, fuente, base) for x in d if isinstance(x, dict)]
    if ext in (".m3u", ".m3u8") or bruto.lstrip().startswith("#EXTM3U"):
        sal, info = [], None
        for ln in map(str.strip, bruto.splitlines()):
            if ln.startswith("#EXTINF:"):
                info = ln.split(",", 1)[1].strip() if "," in ln else None
            elif ln and not ln.startswith("#"):
                t, a = de_nombre(info or Path(ln.replace("\\", "/")).stem)
                sal.append(_registro({"titulo": t, "artista": a, "enlace": ln}, fuente, base))
                info = None
        return sal
    muestra = bruto[:4000]
    try:
        dial = csv.Sniffer().sniff(muestra.splitlines()[0] if muestra else "", delimiters=",;\t|")
        sep = dial.delimiter
    except (csv.Error, IndexError):
        sep = ","
    filas = [f for f in csv.reader(io.StringIO(bruto), delimiter=sep) if any(x.strip() for x in f)]
    if not filas:
        return []
    cab = [ALIAS.get(x.strip().lower()) for x in filas[0]]
    if "titulo" in cab:
        return [_registro(dict(zip(filas[0], f)), fuente, base) for f in filas[1:]]
    # sin cabecera: «Título - Artista» por línea (formato de music-bingo-card-generator) o título,artista,año
    sal = []
    for f in filas:
        if len(f) == 1:
            p = re.split(r"\s+[-–]\s+", f[0].strip(), maxsplit=1)
            f = [p[0], p[1] if len(p) > 1 else ""]
        sal.append(_registro(dict(zip(("titulo", "artista", "ano", "enlace"), f)), fuente, base))
    return sal


def audios(carpeta):
    for raiz, dirs, nombres in os.walk(carpeta):
        dirs[:] = [d for d in dirs if not d.startswith((".", "$"))]
        for n in sorted(nombres):
            if Path(n).suffix.lower() in AUDIO and not n.startswith("."):
                yield Path(raiz) / n


def leer_audio(ruta, guardar_como, incluidas=None):
    """Metadatos de un archivo de audio. Nunca lanza: un archivo ilegible se marca como tal."""
    if incluidas and guardar_como in incluidas:
        return {**incluidas[guardar_como], "estado_archivo": "ok"}
    t2, a2 = de_nombre(ruta.stem)
    c = {"archivo": guardar_como, "fuente": "Archivo propio", "estado_archivo": "ok", "fama": 12}
    try:
        t = TinyTag.get(str(ruta))
        c.update(titulo=t.title or t2, artista=t.artist or t.albumartist or a2 or (ruta.parent.name if not t.title else ""))
        m = re.search(r"(1[6-9]|20)\d\d", str(t.year or ""))
        c["ano"] = int(m[0]) if m else None
        g = normalizar(t.genre or "")
        c["genero"] = {"hip hop": "hiphop", "rap": "hiphop", "latin": "latino", "electronic": "electronica", "dance": "electronica",
                       "classical": "clasica"}.get(g, g)[:40]
        if not t.duration or t.duration < 1:
            raise ValueError("sin audio")
        c["inicio"] = round(t.duration * .25) if t.duration > 100 else 0
    except Exception as e:  # noqa: BLE001 - tinytag lanza tipos muy variados con archivos dañados
        c.setdefault("titulo", t2)
        c.setdefault("artista", a2)
        c.update(estado_archivo="error", motivo=f"No se puede leer el archivo ({type(e).__name__})")
    c["etiquetas"] = ["mi-musica"]
    return c
