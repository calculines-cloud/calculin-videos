# 044 · La subida de la pensión que llega un año tarde.
# Fuentes: INE serie IPC290750 (variación anual, índice general; nov-2026 = indicador adelantado 27-nov-2026);
# Ley 21/2021 (art. 58 LGSS); Moncloa 12-dic-2025 (2,7 % en 2026); Ministerio de Inclusión 27-nov-2026 (3,5 % en 2027, pensión media jubilación nov-2026 1.580,6 €).
anual = {"2024-12":2.8,"2025-01":2.9,"2025-02":3.0,"2025-03":2.3,"2025-04":2.2,"2025-05":2.0,"2025-06":2.3,"2025-07":2.7,"2025-08":2.7,"2025-09":3.0,"2025-10":3.1,"2025-11":3.0,
         "2025-12":2.9,"2026-01":2.3,"2026-02":2.3,"2026-03":3.4,"2026-04":3.2,"2026-05":3.2,"2026-06":3.2,"2026-07":3.6,"2026-08":4.3,"2026-09":4.9,"2026-10":4.9,"2026-11":4.1}
k=list(anual)
m26=sum(anual[x] for x in k[0:12])/12; m27=sum(anual[x] for x in k[12:24])/12
print(f"media dic24-nov25 = {m26:.3f} % -> revalorización 2026 {round(m26,1)} %")
print(f"media dic25-nov26 = {m27:.3f} % -> revalorización 2027 {round(m27,1)} %")
r26, ipc26 = 0.027, 0.035
P26 = 1580.6                       # pensión media jubilación nov-2026 (€/mes)
P25 = P26/(1+r26)                  # la misma pensión antes de la subida de 2026
necesaria = P25*(1+ipc26)
falta = necesaria-P26
print(f"pensión 2025 equivalente {P25:.2f} €; para seguir a los precios haría falta {necesaria:.2f} €; falta {falta:.2f} €/mes")
print(f"en 14 pagas: {falta*14:.1f} €")
print(f"desfase {100*(ipc26-r26):.1f} puntos; pierde {100*(1-(1+r26)/(1+ipc26)):.2f} % de poder de compra")
print("subida 2027 por la media:", round(P26*0.035,2), "€/mes ->", round(P26*0.035*14,1), "€/año")
print("pensión 2027:", round(P26*1.035,2))
# precios de noviembre: ya suben 4,1 % y la subida es 3,5 %
print("noviembre 4,1 % vs subida 3,5 %: diferencia", round(4.1-3.5,1), "puntos")
# ejemplos históricos (nada se compensa en ninguna dirección): 2023 sube 8,5 % con IPC medio 2023 de 3,5 %
