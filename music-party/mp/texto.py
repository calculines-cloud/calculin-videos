"""Normalización de textos: claves para detectar duplicados y limpieza de títulos.

La idea de «normalizar a un núcleo comparable» procede de beatster (MIT, W0nt3x).
"""
import re
import unicodedata

_COLA = re.compile(
    r"\s+[-–]\s+(?=[^-]*\b(remaster\w*|version|versión|edit|remix|mix|mono|stereo|live|single|from|desde|en directo|"
    r"en vivo|radio|feat|ft|soundtrack|original|operación triunfo|bonus|album|acoustic|\d{4})\b).*$", re.I)
_PAREN = re.compile(
    r"\s*[\(\[][^)\]]*\b(remaster\w*|version|versión|edit|remix|mix|mono|stereo|live|single|from|desde|en directo|"
    r"en vivo|radio|feat|ft|with|con|soundtrack|motion picture|canción oficial|official|album|\d{4})\b[^)\]]*[\)\]]", re.I)
_ARTICULOS = {"the", "a", "an", "el", "la", "los", "las", "les", "els"}


def normalizar(s):
    s = unicodedata.normalize("NFKD", (s or "").lower().replace("&", " and ").replace("ß", "ss"))
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r"['’´`]", "", s)
    s = " ".join(re.sub(r"[^\w]+|_", " ", s).split())
    # siglas: «y m c a» -> «ymca»
    return re.sub(r"\b(?:\w ){2,}\w\b", lambda m: m[0].replace(" ", ""), s)


def limpiar_titulo(t):
    t = (t or "").strip()
    previo = None
    while previo != t:
        previo = t
        t = _PAREN.sub("", _COLA.sub("", t)).strip()
    return t or previo


def limpiar_artista(a):
    partes = [p.strip() for p in re.split(r"\s+-\s+", (a or "").strip()) if p.strip()]
    return ", ".join(partes[:3])


def _primer_artista(a):
    a = re.split(r"\s+-\s+|,|;|/|\bfeat\b\.?|\bft\b\.?|\bfeaturing\b|\bwith\b", a or "", flags=re.I)[0]
    p = [w for w in normalizar(a).split() if w not in _ARTICULOS]
    return " ".join(p) or normalizar(a)


def clave(titulo, artista):
    """Dos canciones con la misma clave se consideran la misma."""
    t = re.sub(r"[\(\[].*?[\)\]]", " ", limpiar_titulo(titulo))
    t = [w for w in normalizar(t if t.strip() else titulo).split() if w not in _ARTICULOS]
    return (" ".join(t) or normalizar(titulo)) + "|" + _primer_artista(artista)
