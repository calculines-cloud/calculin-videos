# 045 · El 1 de enero tu depósito sube 12 €: se acaba la rebaja del impuesto de la gasolina
# Fuentes: Ley 38/1992 art. 50 (BOE, epígrafe 1.2.2 gasolina 95: 400,69 + 72 €/1000 l; 1.3 gasóleo: 307 + 72)
#          RDL 25/2026 arts. 13-15 (BOE-A-2026-20265): rebaja temporal oct-dic 2026; AEAT 20-oct-2026: en noviembre rebaja de 20 cts
#          Ley 37/1992 art. 78.Dos.4º (BOE): la base del IVA incluye los impuestos especiales; IVA general 21 %
#          MITECO Geoportal (API REST precios carburantes) 29-nov-2026 11:42: media simple de estaciones, sin Canarias, Ceuta y Melilla
P_gas, P_die = 1.4943, 1.7280      # €/l hoy (media de 10.461 y 10.810 estaciones)
IE_gas_nov = (231.15+41.54)/1000   # €/l noviembre (rebaja de 20 cts aplicada, AEAT)
IE_gas_ene = (400.69+72)/1000      # €/l tipo normal de la ley desde el 1-ene si no se prorroga
IE_die_nov = (144.99+34.01)/1000
IE_die_ene = (307+72)/1000
IVA = 0.21; L = 50
for n,P,a,b in [("gasolina 95",P_gas,IE_gas_nov,IE_gas_ene),("gasóleo",P_die,IE_die_nov,IE_die_ene)]:
    base = P/(1+IVA) - a              # precio sin impuestos
    Pj = (base+b)*(1+IVA)
    d = (b-a)*(1+IVA)
    print(f"== {n}: hoy {P:.4f} €/l · sin impuestos {base:.4f} · enero {Pj:.4f} €/l (+{d:.4f} €/l)")
    for tag,pp,ie in [("nov",P,a),("ene",Pj,b)]:
        tot=pp*L; iva=tot*IVA/(1+IVA); iee=ie*L; ivaie=iee*IVA
        print(f"  {tag}: depósito {L} l = {tot:.2f} € · impuesto hidrocarburos {iee:.2f} · IVA {iva:.2f} (de ello sobre el impuesto {ivaie:.2f}) · impuestos {iee+iva:.2f} = {100*(iee+iva)/tot:.1f} % · producto {base*L:.2f}")
    print(f"  subida por depósito: {d*L:.2f} € · 26 depósitos/año (cada 2 semanas): {d*L*26:.0f} €")
    print(f"  IVA sobre el impuesto en enero, 26 depósitos: {b*L*IVA*26:.0f} €")
