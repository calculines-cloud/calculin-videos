import json
E=[]
def s(tipo,voz,emo,p,**kw):
    d={"tipo":tipo,"voz":voz,"emocion":emo,"p":p}; d.update(kw); E.append(d)
s("ticket","Veinte mil novecientos euros: eso ha subido en un año un piso medio de ochenta metros.",["rabia"],
  {"titulo":"UN AÑO · PISO vs SUELDO","filas":[["Piso 80 m²","+20.920 €","rojo"],["Tu sueldo","+1.154 €"]],"total":["El piso corre","×18"],"top":360,"fs":50},
  enfasis=["Veinte"],entrada="instantanea",adelanto=1.6,calculin={"x":540,"s":1.05})
s("grande","¿Y tu sueldo? Mil ciento cincuenta euros.",["sorpresa"],{"texto":"+1.154 €","sub":"tu sueldo bruto · [en un año]","color":"azul","tam":220},enfasis=["Mil"],transicion="corte")
s("grande","Unas dieciocho veces menos que el ladrillo.",["rabia"],{"texto":"×18","sub":"sube más [el piso que tu sueldo]","color":"rojo","tam":260},enfasis=["dieciocho"])
s("precio","El metro tasado: de dos mil noventa y tres euros a dos mil trescientos cincuenta y cinco.",["explica"],
  {"titulo":"m² tasado · [vivienda libre]","antes":"2T-2025","despues":"2T-2026","desde":2093.5,"hasta":2355.0,"dec":0,"icono":"moneda"},enfasis=["trescientos"])
s("grande","Un doce y medio por ciento en un solo año.",["sorpresa"],{"texto":"+12,5 %","sub":"valor tasado · [Ministerio de Vivienda]","color":"rojo","tam":230},enfasis=["doce"])
s("cifra","El sueldo bruto medio ha subido un cuatro por ciento: noventa y seis euros al mes.",["tristeza"],
  {"intro":"Sueldo bruto medio · [al mes]","desde":0,"hasta":96.18,"dec":0,"sufijo":" €","color":"tinta","pie":"+4 % · coste salarial por trabajador · ETCL (INE)","icono":"moneda","tam":200,"retardo":0.1},enfasis=["cuatro"])
s("pregunta","¿Y eso cuánto es cada día?",["duda"],{"texto":"¿Cuánto [cada día]?","tam":90})
s("comparar","El piso sube cincuenta y siete euros al día. Tu sueldo, tres.",["rabia"],
  {"a":{"etiqueta":"tu sueldo · €/día","valor":"3","num":3.16},"b":{"etiqueta":"el piso · €/día","valor":"57"},"ratio":18.1,"unidad":" €","dec":0},enfasis=["cincuenta"],transicion="corte")
s("golpe","Fíjate: solo para pagar la subida de un año necesitas más de ocho meses de sueldo bruto.",["determinado"],
  {"texto":"8 MESES","sub":"de sueldo bruto · [solo la subida]","color":"rojo","tam":130},enfasis=["Fíjate:"])
s("grande","Sin comer, sin pagar la luz, sin gastar un euro.",["tristeza"],{"texto":"0 € DE GASTOS","sub":"[ni comida, ni luz, ni nada]","color":"tinta","tam":130},enfasis=["euro."])
s("grande","Y no es la tasación: en compraventas reales, el INE mide más del doce por ciento.",["explica"],
  {"texto":"+12,2 %","sub":"compraventas · [índice de precios del INE]","color":"azul","tam":230},enfasis=["doce"])
s("barras","Desde dos mil catorce, el metro cuadrado ha subido un sesenta y uno por ciento.",["explica"],
  {"titulo":"2014 → 2026 · [quién corre más]","sub":"% de subida · segundos trimestres","datos":[["Piso m²",61.4],["Sueldo",30.2]],"resaltar":["Piso m²"],"fmt":"+# %","dec":0},enfasis=["sesenta"])
s("grande","El sueldo, la mitad: apenas un treinta por ciento.",["rabia"],{"texto":"LA MITAD","sub":"sueldo +30 % · [piso +61 %]","color":"rojo","tam":170},enfasis=["mitad:"],transicion="corte")
s("grande","En dos mil catorce, ese piso costaba cinco años de sueldo bruto.",["explica"],{"texto":"5 AÑOS","sub":"de sueldo bruto · [2014]","color":"azul","tam":220},enfasis=["cinco"])
s("grande","Hoy, más de seis años.",["rabia"],{"texto":"6,25 AÑOS","sub":"de sueldo bruto · [2026]","color":"rojo","tam":200},enfasis=["seis"],transicion="corte")
s("ticket","Cada año que pasa, la casa se te aleja… aunque te suban el sueldo.",["determinado"],
  {"titulo":"LAS CUENTAS QUE NO TE CUENTAN","filas":[["Piso 80 m², 1 año","+20.920 €","rojo"],["Tu sueldo, 1 año","+1.154 €","verde"],["Por día","57 € vs 3 €"],["Desde 2014","+61 % vs +30 %"]],"total":["Para la subida","8 meses"],"top":390,"fs":46,"fsT":44},
  enfasis=["aleja…"],entrada="instantanea",adelanto=2.2)
s("cita","No es que tú corras poco. Es que tu casa corre dieciocho veces más que tú.",["determinado"],{"texto":"Tu casa corre [18 veces más que tú.]"},enfasis=["dieciocho"])
s("cierre","¿Cuánto ha subido el piso de tu barrio?",["determinado","explica"],{"texto":"¿Cuánto ha subido [tu barrio]?"})
ep={"id":"049-piso-vs-sueldo","titulo_corto":"Tu piso sube 20.920 € en un año; tu sueldo, 1.154 €",
 "fuente":"MIVAU, valor tasado del m² de vivienda libre (vía Banco de España, Indicadores del mercado de la vivienda); INE ETCL serie ETCL67 (coste salarial por trabajador y mes) e IPV 2T-2026",
 "vestuario":"navegante","estilo":"25d","escenas":E}
json.dump(ep,open("episode.json","w"),ensure_ascii=False,indent=1)
w=sum(len(x["voz"].split()) for x in E); c=sum(len(x["voz"]) for x in E)
print(len(E),"escenas",w,"palabras",c,"caracteres")
