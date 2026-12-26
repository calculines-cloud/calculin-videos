"""Pruebas del servidor y la biblioteca. Uso: python -m unittest tests.test_servidor   (los audios se crean con ffmpeg si está)"""
import http.client, json, shutil, subprocess, sys, tempfile, threading, time, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from mp import importar, servidor  # noqa: E402

FF = shutil.which("ffmpeg")


class Base(unittest.TestCase):
    @classmethod
    def setUpClass(c):
        c.tmp = Path(tempfile.mkdtemp())
        c.s = servidor.crear(0, c.tmp / "datos", c.tmp / "musica")
        c.app = c.s.RequestHandlerClass.app
        c.puerto = c.s.server_address[1]
        threading.Thread(target=c.s.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(c):
        c.s.shutdown(); c.s.server_close(); c.app.db.con.close()
        shutil.rmtree(c.tmp)

    def pide(self, m, ruta, cuerpo=None, cab=None, crudo=False):
        h = http.client.HTTPConnection("127.0.0.1", self.puerto)
        d = cuerpo if isinstance(cuerpo, bytes) else json.dumps(cuerpo).encode() if cuerpo is not None else None
        h.request(m, ruta, d, {**({} if m == "GET" else {"X-Music-Party": "1"}), **(cab or {})})
        r = h.getresponse(); b = r.read(); h.close()
        return (r.status, dict(r.getheaders()), b) if crudo else (r.status, json.loads(b))

    def buscar(self, titulo):
        return [c for c in self.app.db.canciones() if c["titulo"] == titulo]

    def audio(self, nombre, carpeta=None, **meta):
        p = (carpeta or self.tmp) / nombre
        p.parent.mkdir(parents=True, exist_ok=True)
        m = [x for k, v in meta.items() for x in ("-metadata", f"{k}={v}")]
        subprocess.run([FF, "-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=440:duration=2", *m, str(p)], check=True)
        return p


class Servidor(Base):
    def test_catalogo(self):
        cs = self.pide("GET", "/api/canciones")[1]
        self.assertGreater(len(cs), 3000)

    def test_seguridad(self):
        self.assertEqual(self.pide("GET", "/api/estado", cab={"Host": "malo.com"})[0], 403)
        self.assertEqual(self.pide("POST", "/api/canciones", {"titulo": "x"}, {"X-Music-Party": "no"})[0], 403)
        self.assertEqual(self.pide("POST", "/api/canciones", {"titulo": "x"}, {"Origin": "https://malo.com"})[0], 403)
        for r in ("/../music_party.py", "/%2e%2e/music_party.py", "/..%5cmusic_party.py", "/audio/../../x"):
            self.assertIn(self.pide("GET", r)[0], (400, 404), r)
        # una canción no puede apuntar a un archivo que no sea audio
        self.assertEqual(self.pide("POST", "/api/canciones", {"titulo": "x", "archivo": "/etc/passwd"})[0], 400)
        self.assertEqual(self.pide("POST", "/api/subir?nombre=x.exe", b"MZ")[0], 400)

    def test_enlace_no_valido(self):
        self.assertEqual(self.pide("POST", "/api/canciones", {"titulo": "x", "youtube": "https://malo.com/watch"})[0], 400)
        self.assertEqual(importar.id_youtube("https://youtu.be/dQw4w9WgXcQ?si=abc"), "dQw4w9WgXcQ")
        self.assertEqual(importar.id_youtube("https://www.youtube.com/watch?list=x&v=dQw4w9WgXcQ&t=3"), "dQw4w9WgXcQ")

    def test_partidas(self):
        self.pide("PUT", "/api/partidas/abc", {"tipo": "bingo"})
        self.assertEqual(self.pide("GET", "/api/partidas")[1][0]["id"], "abc")
        self.pide("DELETE", "/api/partidas/abc")
        self.assertEqual(self.pide("GET", "/api/partidas")[1], [])

    def test_importar_textos(self):
        csv = "title,artist,year,youtube\nZeta Uno,Grupo A,1984,https://youtu.be/aaaaaaaaaaa\nZeta Dos,Grupo B,,\n"
        r = self.pide("POST", "/api/importar", {"nombre": "a.csv", "texto": csv})[1]
        self.assertEqual((r["nuevas"], r["sin_audio"]), (2, 1))
        self.assertEqual(self.buscar("Zeta Uno")[0]["ano"], 1984)
        r = self.pide("POST", "/api/importar", {"nombre": "a.csv", "texto": csv})[1]
        self.assertEqual((r["nuevas"], r["sin_cambios"]), (0, 2))
        # completa la que no tenía enlace en vez de duplicarla
        r = self.pide("POST", "/api/importar", {"nombre": "b.json", "texto": json.dumps([{"titulo": "ZETA DOS", "artista": "grupo b", "youtube": "bbbbbbbbbbb"}])})[1]
        self.assertEqual((r["nuevas"], r["fusionadas"]), (0, 1))
        r = self.pide("POST", "/api/importar", {"nombre": "c.m3u", "texto": "#EXTM3U\n#EXTINF:200,Grupo C - Zeta Tres\nno-existe.mp3\n"})[1]
        self.assertEqual(self.buscar("Zeta Tres")[0]["artista"], "Grupo C")
        self.assertEqual(r["sin_audio"], 1)

    @unittest.skipUnless(FF, "sin ffmpeg")
    def test_formatos(self):
        for i, ext in enumerate(("mp3", "flac", "wav", "m4a")):
            p = self.audio(f"t{i}.{ext}", title=f"Tono {ext} ñ", artist="Laboratorio", date="1991")
            r = self.pide("POST", f"/api/subir?nombre=t{i}.{ext}", p.read_bytes())[1]
            self.assertEqual((r["nuevas"], r["legible"]), (1, True), ext)
            c = self.buscar(f"Tono {ext} ñ")[0]
            self.assertEqual((c["artista"], c["ano"]), ("Laboratorio", 1991), ext)
            est, cab, b = self.pide("GET", f"/audio/{c['id']}", cab={"Range": "bytes=10-109"}, crudo=True)
            self.assertEqual((est, len(b), b), (206, 100, p.read_bytes()[10:110]))
        self.assertEqual(self.pide("POST", "/api/subir?nombre=t0.mp3", (self.tmp / "t0.mp3").read_bytes())[1]["nuevas"], 0)
        self.assertFalse(self.pide("POST", "/api/subir?nombre=roto.mp3", b"esto no es audio" * 100)[1]["legible"])

    @unittest.skipUnless(FF, "sin ffmpeg")
    def test_carpeta_externa(self):
        d = self.tmp / "Mi música ñ"
        self.audio("sub/Los Sin Etiqueta - Cancion Suelta.mp3", d)
        r = self.pide("POST", "/api/carpeta", {"ruta": f'"{d}"'})[1]
        self.assertEqual(r["nuevas"], 1)
        c = self.buscar("Cancion Suelta")[0]
        self.assertEqual(c["artista"], "Los Sin Etiqueta")
        (d / "sub/Los Sin Etiqueta - Cancion Suelta.mp3").unlink()
        self.pide("POST", "/api/carpeta", {"ruta": str(d)})
        self.assertEqual(self.buscar("Cancion Suelta")[0]["estado_archivo"], "error")

    def test_comprobar_enlaces(self):
        """Con YouTube simulado: cambia al alternativo, marca los rotos y no culpa a la canción si no hay red."""
        db = self.app.db
        a = db.poner({"titulo": "Con repuesto", "youtube": "malomalomal", "youtube_alt": ["buenobuenob"]})
        b = db.poner({"titulo": "Rota", "youtube": "malomalomal"})
        c = db.poner({"titulo": "Sin red", "youtube": "redredredre"})
        self.app.comprobar_video = lambda v: {"m": ("error", "El vídeo ya no existe"), "b": ("ok", "")}.get(v[0], (None, "Sin conexión con YouTube"))
        for ids in ([a, b], [c]):
            self.pide("POST", "/api/comprobar", {"ids": ids})
            while (t := self.pide("GET", "/api/tarea")[1])["activa"]:
                time.sleep(.02)
        del self.app.comprobar_video
        self.assertEqual((db.cancion(a)["youtube"], db.cancion(a)["estado_youtube"]), ("buenobuenob", "ok"))
        self.assertEqual(db.cancion(b)["estado_youtube"], "error")
        self.assertIsNone(db.cancion(c)["estado_youtube"])
        self.assertEqual(t["resumen"]["sin_red"], 1)


if __name__ == "__main__":
    unittest.main()
