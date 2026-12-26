"""Arranque de MUSIC PARTY:  python music_party.py [--puerto N] [--sin-navegador]"""
import argparse
import sys
import threading
import webbrowser

if sys.version_info < (3, 9):
    sys.exit("MUSIC PARTY necesita Python 3.9 o posterior.")

from mp import servidor  # noqa: E402


def main():
    for s in (sys.stdout, sys.stderr):
        if s and hasattr(s, "reconfigure"):
            s.reconfigure(errors="replace")
    a = argparse.ArgumentParser()
    a.add_argument("--puerto", type=int, default=8765)
    a.add_argument("--sin-navegador", action="store_true")
    a.add_argument("--datos", help="carpeta de datos alternativa (pruebas)")
    a.add_argument("--musica", help="carpeta de música alternativa (pruebas)")
    o = a.parse_args()

    def abrir(url):
        if not o.sin_navegador:
            webbrowser.open(url)

    if servidor.ya_abierta(o.puerto):
        print("MUSIC PARTY ya estaba abierta: vuelvo a mostrarla en el navegador.")
        return abrir(f"http://localhost:{o.puerto}/")
    print("Preparando la biblioteca musical...")
    puerto = servidor.puerto_libre(o.puerto)
    s = servidor.crear(puerto, o.datos, o.musica)
    url = f"http://localhost:{puerto}/"
    print(f"\n   MUSIC PARTY esta lista en  {url}\n\n   No cierres esta ventana mientras jugais.\n   Para salir: cierra esta ventana.\n", flush=True)
    threading.Timer(.4, abrir, [url]).start()
    try:
        s.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
