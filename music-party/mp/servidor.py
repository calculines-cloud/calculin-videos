"""Servidor local de MUSIC PARTY. Solo biblioteca estándar; solo escucha en este ordenador."""
import json
import os
import re
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote, urlparse

from . import VERSION
from . import importar
from .modelo import Datos

RAIZ = Path(__file__).resolve().parent.parent
WEB = RAIZ / "web"
MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
        ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".json": "application/json; charset=utf-8",
        ".mp3": "audio/mpeg", ".flac": "audio/flac", ".wav": "audio/wav", ".m4a": "audio/mp4", ".aac": "audio/aac",
        ".ogg": "audio/ogg", ".opus": "audio/ogg"}
MAX_CUERPO = 400 * 1024 * 1024


class Aplicacion:
    def __init__(self, datos=None, musica=None):
        self.dir_datos = Path(datos or RAIZ / "datos")
        self.musica = Path(musica or RAIZ / "musica").resolve()
        self.dir_datos.mkdir(parents=True, exist_ok=True)
        self.musica.mkdir(parents=True, exist_ok=True)
        self.db = Datos(self.dir_datos / "musicparty.db")
        self.tarea = {"activa": False, "tipo": "", "hechas": 0, "total": 0, "resumen": None}
        self.cerrojo = threading.Lock()
        self.incluidas = {}
        p = RAIZ / "catalogo" / "incluidas.json"
        if p.exists():
            self.incluidas = {c["archivo"]: c for c in json.loads(p.read_text("utf-8"))["canciones"]}
        self.sembrar()

    # ---------- biblioteca ----------
    def sembrar(self):
        """Carga el catálogo de serie la primera vez y cuando cambia; después escanea la carpeta de música."""
        base = RAIZ / "catalogo" / "catalogo_base.json"
        firma = f"{base.stat().st_size}-{VERSION}" if base.exists() else None
        if firma and self.db.leer("catalogo") != firma:
            self.db.incorporar(json.loads(base.read_text("utf-8"))["canciones"], catalogo=True)
            self.db.guardar("catalogo", firma)
        self.escanear(self.musica)
        for c in self.db.leer("carpetas", []):
            if os.path.isdir(c):
                self.escanear(Path(c))

    def ruta(self, archivo):
        p = Path(archivo)
        return p if p.is_absolute() else self.musica / p

    def como(self, ruta):
        """Dentro de musica/ se guarda la ruta relativa: así la carpeta de la aplicación se puede mover."""
        try:
            return ruta.resolve().relative_to(self.musica).as_posix()
        except ValueError:
            return str(ruta.resolve())

    def escanear(self, carpeta):
        conocidas = {c["archivo"]: c for c in self.db.canciones() if c["archivo"]}
        nuevas, vistas = [], 0
        for p in importar.audios(carpeta):
            vistas += 1
            g = self.como(p)
            if g not in conocidas:
                nuevas.append((p, g))
        lista = [importar.leer_audio(p, g, self.incluidas) for p, g in nuevas]
        res = self.db.incorporar(lista) if lista else {"nuevas": 0, "fusionadas": 0, "sin_cambios": 0, "descartadas": 0}
        # archivos que han desaparecido o han vuelto
        for g, c in conocidas.items():
            est = self.estado_archivo(c)
            if est != c["estado_archivo"]:
                self.db.poner({**c, "estado_archivo": est}, c["id"])
        res.update(vistas=vistas, ilegibles=[c["archivo"] for c in lista if c.get("estado_archivo") == "error"])
        return res

    def estado_archivo(self, c):
        p = self.ruta(c["archivo"])
        try:
            if not p.is_file() or p.stat().st_size < 1000:
                return "error"
        except OSError:
            return "error"
        # un archivo dañado sigue dañado aunque exista
        if c["estado_archivo"] == "error" and "No se puede leer" in c["motivo"]:
            return importar.leer_audio(p, c["archivo"], self.incluidas)["estado_archivo"]
        return "ok"

    # ---------- comprobación de enlaces ----------
    def comprobar_video(self, v):
        """Usa oEmbed, el servicio público de YouTube para saber si un vídeo existe y se deja insertar."""
        url = "https://www.youtube.com/oembed?format=json&url=" + quote(f"https://www.youtube.com/watch?v={v}", safe="")
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "MusicParty"}), timeout=10) as r:
                r.read()
            return "ok", ""
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                return "error", "El vídeo ya no existe"
            if e.code in (401, 403):
                return "error", "El vídeo no permite insertarse"
            return None, f"YouTube respondió {e.code}"
        except (urllib.error.URLError, OSError, ValueError):
            return None, "Sin conexión con YouTube"

    def comprobar(self, ids, sustituir=True):
        with self.cerrojo:
            if self.tarea["activa"]:
                return False
            self.tarea = {"activa": True, "tipo": "comprobar", "hechas": 0, "total": len(ids), "resumen": None}
        cuenta = {"ok": 0, "error": 0, "sin_red": 0, "sustituidas": 0}
        sin_red = threading.Event()

        def una(i):
            try:
                c = self.db.cancion(i)
                if not c:
                    return
                n = dict(c)
                if c["archivo"]:
                    n["estado_archivo"] = self.estado_archivo(c)
                if c["youtube"] and not sin_red.is_set():
                    for v in [c["youtube"], *(c["youtube_alt"] if sustituir else [])]:
                        est, motivo = self.comprobar_video(v)
                        if est is None:
                            if "conexión" in motivo:
                                sin_red.set()
                            break
                        n["estado_youtube"], n["motivo"], n["comprobada"] = est, motivo, int(time.time())
                        if est == "ok":
                            if v != c["youtube"]:
                                n["youtube_alt"] = [x for x in [c["youtube"], *c["youtube_alt"]] if x != v][:4]
                                n["youtube"] = v
                                cuenta["sustituidas"] += 1
                            break
                if n != c:
                    self.db.poner(n, i)
                if n["estado_archivo"] == "ok" or n["estado_youtube"] == "ok":
                    cuenta["ok"] += 1
                elif sin_red.is_set() and n["estado_youtube"] is None:
                    cuenta["sin_red"] += 1
                else:
                    cuenta["error"] += 1
            finally:
                with self.cerrojo:
                    self.tarea["hechas"] += 1

        def todo():
            try:
                with ThreadPoolExecutor(6) as ex:
                    list(ex.map(una, ids))
            finally:
                self.tarea = {**self.tarea, "activa": False, "resumen": cuenta}

        threading.Thread(target=todo, daemon=True).start()
        return True


class Error(Exception):
    def __init__(self, texto, codigo=400):
        super().__init__(texto)
        self.codigo = codigo


class Manejador(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    app: Aplicacion = None

    def log_message(self, *a):
        pass

    # ---------- respuestas ----------
    def cabeceras(self, codigo, tipo, largo, extra=()):
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(largo))
        self.send_header("X-Content-Type-Options", "nosniff")
        # YouTube exige conocer la página que inserta el reproductor (error 153 si falta)
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        for k, v in extra:
            self.send_header(k, v)
        self.end_headers()

    def json(self, d, codigo=200):
        b = json.dumps(d, ensure_ascii=False).encode()
        self.cabeceras(codigo, "application/json; charset=utf-8", len(b), [("Cache-Control", "no-store")])
        if self.command != "HEAD":
            self.wfile.write(b)

    def archivo(self, p, cache="no-cache"):
        try:
            tam = p.stat().st_size
            f = open(p, "rb")
        except OSError:
            return self.json({"error": "No encontrado"}, 404)
        with f:
            ini, fin, codigo, extra = 0, tam - 1, 200, [("Accept-Ranges", "bytes"), ("Cache-Control", cache)]
            m = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
            if m and (m[1] or m[2]):
                if m[1]:
                    ini, fin = int(m[1]), min(int(m[2] or tam - 1), tam - 1)
                else:
                    ini = max(0, tam - int(m[2]))
                if ini >= tam or ini > fin:
                    return self.cabeceras(416, "text/plain", 0, [("Content-Range", f"bytes */{tam}")])
                codigo = 206
                extra.append(("Content-Range", f"bytes {ini}-{fin}/{tam}"))
            queda = fin - ini + 1
            self.cabeceras(codigo, MIME.get(p.suffix.lower(), "application/octet-stream"), max(0, queda), extra)
            if self.command == "HEAD":
                return
            f.seek(ini)
            while queda > 0:
                b = f.read(min(262144, queda))
                if not b:
                    break
                self.wfile.write(b)
                queda -= len(b)

    # ---------- entrada ----------
    def permitido(self):
        """Solo esta máquina, y solo peticiones de nuestra propia página (evita que otra web toque los datos)."""
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0]
        if host not in ("localhost", "127.0.0.1"):
            return False
        if self.command in ("GET", "HEAD"):
            return True
        o = self.headers.get("Origin")
        return self.headers.get("X-Music-Party") == "1" and (not o or urlparse(o).netloc == self.headers.get("Host"))

    def cuerpo(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_CUERPO:
            self.close_connection = True
            raise Error("El archivo es demasiado grande", 413)
        return self.rfile.read(n)

    def atender(self):
        try:
            if not self.permitido():
                self.close_connection = True
                return self.json({"error": "Petición no permitida"}, 403)
            u = urlparse(self.path)
            ruta = unquote(u.path)
            if ruta.startswith("/api/"):
                q = {k: v[0] for k, v in parse_qs(u.query).items()}
                return self.json(self.api(self.command, ruta[5:].strip("/"), q))
            if self.command not in ("GET", "HEAD"):
                raise Error("Método no permitido", 405)
            if ruta.startswith("/audio/"):
                c = self.app.db.cancion(int(ruta[7:])) if ruta[7:].isdigit() else None
                if not c or not c["archivo"]:
                    raise Error("Canción sin archivo", 404)
                p = self.app.ruta(c["archivo"])
                if p.suffix.lower() not in importar.AUDIO:
                    raise Error("No es un archivo de audio", 403)
                return self.archivo(p)
            p = (WEB / ("index.html" if ruta == "/" else ruta.lstrip("/"))).resolve()
            if WEB not in p.parents:
                raise Error("No encontrado", 404)
            return self.archivo(p)
        except Error as e:
            return self.json({"error": str(e)}, e.codigo)
        except (BrokenPipeError, ConnectionError):
            self.close_connection = True
        except (ValueError, KeyError, TypeError) as e:
            return self.json({"error": str(e) or "Datos no válidos"}, 400)
        except Exception as e:  # noqa: BLE001 - que un fallo no tumbe la fiesta
            print("Error interno:", type(e).__name__, e, file=sys.stderr)
            return self.json({"error": f"Error interno: {e}"}, 500)

    do_GET = do_HEAD = do_POST = do_PUT = do_DELETE = atender

    # ---------- API ----------
    def api(self, metodo, ruta, q):
        app, db = self.app, self.app.db
        datos = {}
        crudo = self.cuerpo() if metodo in ("POST", "PUT") else b""
        if crudo and ruta != "subir":
            datos = json.loads(crudo)
        r = (metodo, ruta)
        if r == ("GET", "estado"):
            return {"app": "music-party", "version": VERSION, "carpeta": str(app.musica), "carpetas": db.leer("carpetas", []), "windows": os.name == "nt"}
        if r == ("GET", "canciones"):
            return db.canciones()
        if r == ("POST", "canciones"):
            i = datos.get("id")
            previa = db.cancion(i) if i else None
            if i and not previa:
                raise Error("Esa canción ya no existe", 404)
            c = {**(previa or {"fuente": "Añadida a mano"}), **datos, "editada": True}
            if c.get("youtube"):
                c["youtube"] = importar.id_youtube(c["youtube"])
                if not c["youtube"]:
                    raise Error("Ese enlace de YouTube no es válido")
            if previa and c.get("youtube") != previa["youtube"]:
                c["estado_youtube"], c["motivo"] = None, ""
            if c.get("archivo"):
                c["archivo"] = app.como(app.ruta(c["archivo"]))
                if app.ruta(c["archivo"]).suffix.lower() not in importar.AUDIO:
                    raise Error("Ese archivo no es de audio")
                c["estado_archivo"] = app.estado_archivo({**c, "motivo": "", "estado_archivo": None})
            return db.cancion(db.poner(c, i))
        if r == ("POST", "canciones/estado"):      # lo que de verdad pasó al reproducir
            c = db.cancion(datos["id"])
            if not c or datos["fuente"] not in ("archivo", "youtube"):
                raise Error("Canción o fuente desconocida", 404)
            c["estado_" + datos["fuente"]] = "ok" if datos["ok"] else "error"
            c["motivo"] = "" if datos["ok"] else str(datos.get("motivo", ""))
            c["comprobada"] = int(time.time())
            if datos.get("youtube") in c["youtube_alt"]:       # ha funcionado un enlace alternativo: pasa a titular
                c["youtube_alt"] = [x for x in [c["youtube"], *c["youtube_alt"]] if x != datos["youtube"]]
                c["youtube"] = datos["youtube"]
            db.poner(c, c["id"])
            return db.cancion(c["id"])
        if r == ("POST", "canciones/borrar"):
            db.quitar([int(i) for i in datos["ids"]])
            return {"ok": True}
        if r == ("GET", "duplicados"):
            return db.duplicados()
        if r == ("POST", "duplicados/unir"):
            return {"id": db.unir([int(i) for i in datos["ids"]])}
        if r == ("POST", "importar"):
            lista = importar.leer_texto(datos["nombre"], datos["texto"], datos.get("base"))
            for c in lista:
                if c.get("archivo"):
                    c["archivo"] = app.como(app.ruta(c["archivo"]))
                    c["estado_archivo"] = "ok" if app.ruta(c["archivo"]).is_file() else "error"
            res = db.incorporar(lista)
            res["sin_audio"] = sum(not c.get("youtube") and c.get("estado_archivo") != "ok" for c in lista)
            return res
        if r == ("POST", "carpeta"):
            p = Path(str(datos.get("ruta") or app.musica).strip().strip('"'))
            if not p.is_dir():
                raise Error("No encuentro esa carpeta: " + str(p))
            res = app.escanear(p)
            if app.musica != p.resolve() and app.musica not in p.resolve().parents:
                db.guardar("carpetas", sorted({*db.leer("carpetas", []), str(p.resolve())}))
            return res
        if r == ("POST", "abrir-carpeta"):
            if os.name == "nt":
                os.startfile(app.musica)  # noqa: S606
            else:
                subprocess.Popen(["open" if sys.platform == "darwin" else "xdg-open", str(app.musica)])
            return {"ok": True}
        if r == ("POST", "subir"):
            nombre = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", Path(q["nombre"].replace("\\", "/")).name).strip(". ")
            if Path(nombre).suffix.lower() not in importar.AUDIO:
                raise Error("Formato no admitido: " + nombre)
            dest = app.musica / nombre
            n = 2
            while dest.exists():
                if dest.stat().st_size == len(crudo) and dest.read_bytes() == crudo:
                    break
                dest = app.musica / f"{Path(nombre).stem} ({n}){Path(nombre).suffix}"
                n += 1
            else:
                dest.write_bytes(crudo)
            c = importar.leer_audio(dest, app.como(dest))
            return {**db.incorporar([c]), "legible": c["estado_archivo"] == "ok"}
        if r == ("POST", "comprobar"):
            return {"iniciada": app.comprobar([int(i) for i in datos["ids"]])}
        if r == ("GET", "tarea"):
            return app.tarea
        if r == ("GET", "partidas"):
            return sorted(db.prefijo("partida:"), key=lambda p: -p.get("actualizada", 0))
        m = re.fullmatch(r"partidas/([\w-]{1,40})", ruta)
        if m and metodo == "PUT":
            db.guardar("partida:" + m[1], {**datos, "id": m[1], "actualizada": time.time()})
            return {"ok": True}
        if m and metodo == "DELETE":
            db.borrar("partida:" + m[1])
            return {"ok": True}
        m = re.fullmatch(r"valor/(ajustes|usadas|letras)", ruta)
        if m and metodo == "GET":
            return db.leer("v:" + m[1], {})
        if m and metodo == "PUT":
            db.guardar("v:" + m[1], datos)
            return {"ok": True}
        raise Error("No encontrado", 404)


class Servidor(ThreadingHTTPServer):
    daemon_threads = True
    # En Windows, SO_REUSEADDR permitiría que dos programas compartan puerto: mejor fallar y probar otro.
    allow_reuse_address = os.name != "nt"

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):
            super().handle_error(request, client_address)


def ya_abierta(puerto):
    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f"http://127.0.0.1:{puerto}/api/estado", timeout=1.5) as r:
            return json.load(r).get("app") == "music-party"
    except (OSError, ValueError):
        return False


def crear(puerto, datos=None, musica=None):
    m = type("M", (Manejador,), {"app": Aplicacion(datos, musica)})
    return Servidor(("127.0.0.1", puerto), m)


def puerto_libre(desde):
    for p in range(desde, desde + 20):
        with socket.socket() as s:
            if os.name != "nt":
                s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                s.bind(("127.0.0.1", p))
                return p
            except OSError:
                continue
    raise SystemExit("No encuentro ningún puerto libre entre 8765 y 8784.")
