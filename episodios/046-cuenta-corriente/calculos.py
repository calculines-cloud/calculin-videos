# 046 · Tu banco te paga 16 € por 10.000 € (y el BCE le paga 250 €)
# Fuentes (leídas el 30-nov-2026):
#  BdE, Boletín Estadístico, cuadro 19.7 (be1907.csv) / 19.10: TEDR nuevas operaciones, depósitos a la vista de hogares e ISFLSH
#      sep-2026 0,1601 %  ·  sep-2025 0,1450 %
#  BdE, cuadro 19.4 (be1904.csv): TEDR nuevas operaciones hogares, descubiertos y líneas de crédito sep-2026 5,6641 %
#  BdE, cuadro 19.14 (be1914.csv): importe depósitos a la vista hogares e ISFLSH sep-2026 938.774 M€
#  BCE, tipos de interés oficiales: facilidad de depósito 2,50 % desde 16-sep-2026; 2,00 % del 11-jun-2025 al 16-jun-2026
#  Retención rendimientos del capital mobiliario: 19 % (RD 439/2007 (RIRPF) art. 90.1)
vista26, vista25 = 0.1601, 0.1450
dfr26, dfr25 = 2.50, 2.00
descub = 5.6641
saldo = 938774  # M€
C = 10000
bruto = C*vista26/100; neto = bruto*(1-0.19); bce = C*dfr26/100
print(f"10.000 € en cuenta: banco paga {bruto:.2f} € brutos, {neto:.2f} € netos (retención 19 %)")
print(f"BCE paga al banco por 10.000 €: {bce:.2f} €  -> {bce/bruto:.1f} veces")
s_bce, s_vis = dfr26-dfr25, vista26-vista25
print(f"Subida en un año: BCE +{s_bce:.2f} pp ; cuenta +{s_vis:.4f} pp -> traspaso {100*s_vis/s_bce:.1f} % (céntimos por euro)")
print(f"  en euros por 10.000 €: BCE +{C*s_bce/100:.2f} € ; tú +{C*s_vis/100:.2f} €")
print(f"1.000 € en descubierto: {1000*descub/100:.2f} €/año ; 1.000 € a favor: {1000*vista26/100:.2f} €/año -> {descub/vista26:.1f} veces")
dif = saldo*(dfr26-vista26)/100
print(f"Saldo vista hogares {saldo:,} M€ x ({dfr26} - {vista26}) % = {dif:,.0f} M€/año ; BCE pagaría {saldo*dfr26/100:,.0f} ; cuentas pagan {saldo*vista26/100:,.0f}")
