# 047 · ¿Qué pasa si la luz es renovable… pero la pagas a precio de gas?

## TikTok
+19 € al mes por la misma luz que hace un año ⚡ En noviembre el mercado mayorista de la luz salió a 167,89 €/MWh de media; en noviembre de 2025, a 58,65: casi el triple. Y no por falta de sol o viento: las renovables hicieron un 57 % de la luz hace un año y alrededor del 56 % este, y el gas de ciclo combinado, un 18 % los dos años. En la tarifa regulada (PVPC), la energía pasó de 13,5 a 21,1 céntimos el kWh de media (+56 %). El precio lo pone la última central que hace falta. ¿Cuánto te ha llegado a ti este mes?
#luz #facturadelaluz #pvpc #electricidad #dinero #quepasasi #españa

## YouTube Shorts
Título: La luz casi al triple… con las mismas renovables ⚡ #Shorts
Descripción: Precio medio del mercado mayorista (spot) peninsular: 167,89 €/MWh en noviembre de 2026 frente a 58,65 €/MWh en noviembre de 2025 (×2,86). Media de los 2.880 cuartos de hora de cada mes. 12 días de noviembre de 2026 con una media diaria por encima de 200 €/MWh (uno, el día 8, justo en 200,1). Hubo cuartos de hora a 0 € o en negativo y un pico de 326,49 €/MWh (5-nov, 20:15).
Quién produjo la luz: renovables 56,8 % en noviembre de 2025 y 55,6 % en noviembre de 2026 (dato provisional, hasta el 26-nov); ciclo combinado (gas) 18,4 % y 18,3 %.
Tarifa regulada (PVPC), término de energía, media simple de las 720 horas del mes: 135,50 €/MWh (13,55 cts/kWh) en noviembre de 2025 y 210,86 €/MWh (21,09 cts/kWh) en noviembre de 2026 (+55,6 %).
Ejemplo: 250 kWh al mes al precio medio de noviembre, con el consumo repartido por igual en todas las horas: 33,87 € → 52,72 € (+18,84 €/mes). Solo energía: sin término de potencia, contador, impuesto eléctrico ni IVA. Un hogar que consume más en las horas punta de la tarde puede pagar algo más.
Cómo se fija el precio: en el mercado diario todas las ofertas casadas cobran el mismo precio, el de la última oferta necesaria para cubrir la demanda (sistema marginalista). Cuando esa última es de gas, la eólica y la solar que venden en ese mercado cobran ese precio (muchas renovables tienen además contratos a precio fijado).
Fuentes: Red Eléctrica (REE), REData / apidatos.ree.es (precios de los mercados en tiempo real; estructura de la generación; renovable/no renovable). Datos leídos el 1-dic-2026. No es asesoramiento.
Música: Konoha Nights — Panda Beats (No Copyright Music)
#Shorts #luz #facturadelaluz

## Instagram Reels
La luz del mercado mayorista, casi al triple que hace un año ⚡ 167,89 frente a 58,65 €/MWh de media en noviembre. Mismas renovables (≈56 %), mismo gas (18 %)… y la energía de la tarifa regulada, un 56 % más cara: con 250 kWh al mes, de 34 a 53 € antes de impuestos. Datos de Red Eléctrica.
#luz #facturadelaluz #pvpc #electricidad #dinero #quepasasi

## Comentario fijado (el vídeo acaba con «¿Cuánto te ha llegado a ti este mes?», sin «Sígueme»)
¿Cuánto te ha llegado la factura de la luz este mes? ⚡ Cuéntalo aquí 👇

## Verificación (verificador independiente: 9/9 cifras comprobadas en la API de REE; matices aplicados)
- REE apidatos `mercados/precios-mercados-tiempo-real` (series «Precio mercado spot» cuartohoraria y «PVPC» horaria), 1–30 nov 2025 y 2026: https://apidatos.ree.es/es/datos/mercados/precios-mercados-tiempo-real
- REE apidatos `generacion/estructura-generacion` y `generacion/evolucion-renovable-no-renovable` (nacional; 2026 hasta el 26-nov).
- Matices aplicados: (1) «ratos a cero euros y picos de más de trescientos» (solo un cuarto de hora pasó de 320; 51 pasaron de 300); (2) «una docena de días» por encima de 200 (uno quedó en 200,1); (3) renovables 2026 «unos cincuenta y seis» (dato provisional); (4) «cuando el gas marca el precio, el viento y el sol del mercado cobran a precio de gas» (no toda la renovable cobra el spot: PPA, subastas REER); (5) el ejemplo de 250 kWh va como «precio medio de noviembre», «antes de impuestos» y sin potencia.
- Cálculos: calculos.py (Python).
