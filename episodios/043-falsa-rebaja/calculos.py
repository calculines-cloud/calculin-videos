# 043 · Black Friday: la falsa rebaja. Fuentes: Consumo (DSCA) 17-nov-2025 y 26-mar-2026; CEC 30-mar-2026.
antes, subido, oferta = 626.99, 759.99, 626.99           # caso real publicado por Consumo (portátil, nov-2023)
print("subida previa:", round(subido-antes,2), "€", f"{(subido/antes-1)*100:.1f} %")
print("descuento anunciado:", round(subido-oferta,2), "€", f"{(1-oferta/subido)*100:.1f} %")
print("ahorro real frente al precio más bajo de 30 días:", round(antes-oferta,2), "€")
# ejemplo propio
base, sube, dto = 100, 130, 0.30
final = sube*(1-dto)
print("ejemplo: precio final", final, "€; descuento real", f"{(1-final/base)*100:.0f} %", "; subida previa", f"{(sube/base-1)*100:.0f} %")
tiendas, pct = 314, 0.30
print("barrido UE:", tiendas, "tiendas;", round(tiendas*pct), "con descuentos mal indicados (30 %)")
print("multas: 350.000 € / 7 empresas =", 350000/7, "€ de media")
