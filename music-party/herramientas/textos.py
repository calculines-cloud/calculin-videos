"""Lista los textos de la interfaz sin traducir al catalán. Uso: python herramientas/textos.py"""
import json, re, sys
from pathlib import Path
R = Path(__file__).resolve().parent.parent
ca = json.loads((R / "web/js/ca.json").read_text("utf-8")) if (R / "web/js/ca.json").exists() else {}
usados = []
for f in sorted((R / "web/js").glob("*.js")):
    for m in re.finditer(r"\bt\('((?:[^'\\]|\\.)*)'", f.read_text("utf-8")):
        usados.append(m[1].replace("\\'", "'").replace("\\\\", "\\"))
motor = (R / "web/js/motor.js").read_text("utf-8")
usados += re.findall(r"'([^']+)'", re.search(r"ERR_YT = \{(.*?)\}", motor)[1]) + ["YouTube no puede reproducirlo", "El vídeo ya no existe", "Sin conexión con YouTube", "No se puede leer el archivo"]
faltan = [x for x in dict.fromkeys(usados) if x not in ca]
print("\n".join(faltan))
mal = [k for k, v in ca.items() if sorted(re.findall(r"\{\w+\}", k)) != sorted(re.findall(r"\{\w+\}", v))]
sobran = [k for k in ca if k not in usados]
print(f"{len(faltan)} sin traducir, {len(mal)} con huecos distintos {mal}, {len(sobran)} sin uso {sobran[:9]}", file=sys.stderr)
sys.exit(bool(faltan or mal))
