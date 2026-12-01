# 047 · La luz al triple con las mismas renovables. Datos: Red Eléctrica (REE), apidatos.ree.es, leídos el 1-dic-2026
# precios-mercados-tiempo-real (hora a hora PVPC; cuartohoraria spot), generacion/estructura-generacion y evolucion-renovable-no-renovable
spot = {2025: 58.649125, 2026: 167.892823}      # €/MWh, media de los 2.880 cuartos de hora de noviembre
pvpc = {2025: 135.495611, 2026: 210.860458}     # €/MWh, término de energía PVPC, media de las 720 horas de noviembre
ren = {2025: 0.567789, 2026: 0.555874}          # cuota renovable de la generación nacional (2026: 1–26 nov, datos disponibles)
cc = {2025: 0.184432, 2026: 0.183168}           # ciclo combinado (2026: 1–26 nov)
dias_200 = 12; max_dia = ("2026-11-04", 246.01); spot_min, spot_max = -0.50, 326.49
kwh = 250
print("spot ×", round(spot[2026]/spot[2025], 3), "  +%", round((spot[2026]/spot[2025]-1)*100, 1))
print("pvpc cts/kWh", round(pvpc[2025]/10, 2), "→", round(pvpc[2026]/10, 2), " +%", round((pvpc[2026]/pvpc[2025]-1)*100, 1))
a, b = kwh*pvpc[2025]/1000, kwh*pvpc[2026]/1000
print(f"250 kWh energía: {a:.2f} → {b:.2f} €  (+{b-a:.2f} €/mes, antes de impuestos)")
print("renovable", round(ren[2025]*100, 1), "→", round(ren[2026]*100, 1), "  ciclo combinado", round(cc[2025]*100, 1), "→", round(cc[2026]*100, 1))
