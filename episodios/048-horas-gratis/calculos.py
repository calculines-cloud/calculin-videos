# 048 · Horas extra sin cobrar. Datos INE leídos el 4-dic-2026 (API servicios.ine.es/wstempus)
# EPA tabla 65217: horas extraordinarias en la semana de todos los asalariados (miles de horas/semana)
# EPA tabla 65211: asalariados según realicen horas extra (miles)
# ETCL tabla 6040: coste salarial ordinario por hora efectiva (€); tabla 6057: coste por hora extraordinaria (€)
T = ["4T25", "1T26", "2T26", "3T26"]
no_pag = [2767.3, 2508.2, 3092.0, 2214.2]          # miles h/semana, horas extra NO pagadas
pag    = [3909.1, 3389.0, 4092.0, 3927.2]          # miles h/semana, horas extra pagadas
solo_no = [392.5, 351.6, 419.4, 289.3]             # miles de asalariados: sólo no pagadas
ambos   = [62.0, 71.2, 87.6, 63.6]                 # miles: ambos tipos
asal    = [19159.1, 19056.2, 19585.4, 19675.4]     # miles de asalariados
h_ord = {"3T25": 17.12, "4T25": 16.31, "1T26": 15.93, "2T26": 16.34}   # ETCL coste salarial ordinario/hora
h_extra_2T26 = 21.30                                                   # ETCL coste por hora extraordinaria
m = lambda v: sum(v)/len(v)
np_ = m(no_pag); p_ = m(pag); pers = m([a+b for a, b in zip(solo_no, ambos)]); hord = m(list(h_ord.values()))
print(f"horas no pagadas/semana (media 4 trim.): {np_:.1f} mil  | 3T26: {no_pag[-1]} mil")
print(f"pagadas/semana media: {p_:.1f} mil  -> % no pagadas: {np_/(np_+p_)*100:.1f} %")
print(f"asalariados con horas no pagadas (media): {pers:.1f} mil = {pers/m(asal)*100:.2f} % de los asalariados")
hs = np_/pers; ha = hs*52
print(f"por persona: {hs:.2f} h/semana -> {ha:.0f} h/año -> {ha/8:.1f} jornadas de 8 h -> {ha/80:.2f} veces el máximo legal de 80 h")
print(f"coste salarial ordinario/hora (media 3T25-2T26): {hord:.3f} €")
print(f"por persona: {ha*hord:,.0f} € al año a precio de hora normal | a precio de hora extra (21,30): {ha*h_extra_2T26:,.0f} €")
print(f"total España: {np_*1000*52/1e6:.1f} M h/año -> {np_*1000*52*hord/1e6:,.0f} M€/año")
# Escenario del vídeo: 45 semanas de trabajo al año (52 menos vacaciones y festivos)
h45 = hs*45
print(f"ESCENARIO 45 semanas: {h45:.0f} h/año = {h45/8:.1f} jornadas = {h45/80:.2f}× el tope de 80 h -> {h45*hord:,.0f} € brutos a hora ordinaria")
