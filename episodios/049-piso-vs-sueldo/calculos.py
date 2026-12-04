# 049 · Tu piso sube 20.920 € en un año; tu sueldo, 1.154 €
# Fuentes: MIVAU valor tasado m² vivienda libre (BdE Indicadores vivienda si_1_5, col. 4), INE ETCL serie ETCL67 (coste salarial total por trabajador y mes), INE IPV 2T-2026.
M2 = 80
m2 = {"2T-2014": 1459.3, "2T-2025": 2093.5, "2T-2026": 2355.0}
sal = {"2T-2014": 1929.58, "2T-2025": 2416.50, "2T-2026": 2512.68}  # €/mes, coste salarial total
piso = {k: v*M2 for k, v in m2.items()}
anual = {k: v*12 for k, v in sal.items()}
for k in m2: print(k, f"piso 80 m² {piso[k]:,.0f} €", f"sueldo/año {anual[k]:,.0f} €", f"años de sueldo {piso[k]/anual[k]:.2f}")
dp = piso["2T-2026"]-piso["2T-2025"]; ds_m = sal["2T-2026"]-sal["2T-2025"]; ds = ds_m*12
print(f"\nUN AÑO: piso +{dp:,.0f} € ({m2['2T-2026']/m2['2T-2025']-1:.2%}) · sueldo +{ds_m:.2f} €/mes = +{ds:,.0f} €/año ({sal['2T-2026']/sal['2T-2025']-1:.2%})")
print(f"ratio piso/sueldo {dp/ds:.1f}×  · años de subidas de sueldo para igualar: {dp/ds:.1f}")
print(f"subida del piso en meses de sueldo 2026: {dp/sal['2T-2026']:.1f} meses")
print(f"ahorro: sueldo entero sin gastar un euro → meses para pagar solo la subida: {dp/sal['2T-2026']:.1f}")
dp14 = piso["2T-2026"]-piso["2T-2014"]; ds14 = anual["2T-2026"]-anual["2T-2014"]
print(f"\n2014→2026: m² +{m2['2T-2026']/m2['2T-2014']-1:.1%}, piso +{dp14:,.0f} € · sueldo +{sal['2T-2026']/sal['2T-2014']-1:.1%}, +{ds14:,.0f} €/año")
print(f"subida diaria del piso en un año: {dp/365:.0f} €/día · sueldo +{ds/365:.2f} €/día")
print(f"entrada 20 %: {0.2*piso['2T-2025']:,.0f} → {0.2*piso['2T-2026']:,.0f} (+{0.2*dp:,.0f})")
