"""Genera musica/incluida/*.mp3: melodías de dominio público sintetizadas desde cero.

Composiciones tradicionales o de autores fallecidos hace más de 80 años (o ya en dominio
público en la UE). Las grabaciones resultantes se ceden como CC0. Solo hace falta para
regenerarlas (numpy + ffmpeg); la aplicación no lo necesita.
Notación: nota[:pulsos], «r» silencio, «{pista=>solución}» marca una pausa de «Completa la letra».
"""
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

SR = 44100
SAL = Path(__file__).resolve().parent.parent / "musica" / "incluida"
ODA = "E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 "
C = [
 # archivo, título, autor, año, idioma, etiquetas, bpm, compás, anacrusa, menor, melodía
 ("cumpleanos-feliz","Cumpleaños feliz","Popular (Hill)",1893,"es","infantil,clasico,fiesta",120,3,1,0,"G4:.75 G4:.25 A4 G4 C5 B4:2 G4:.75 G4:.25 A4 G4 D5 C5:2 {Cumpleaños feliz, cumpleaños feliz, te deseamos todos…=>¡Cumpleaños feliz!} G4:.75 G4:.25 G5 E5 C5 B4 A4 F5:.75 F5:.25 E5 C5 D5 C5:2"),
 ("himno-alegria","Himno de la alegría (9.ª sinfonía)","Beethoven",1824,"","clasica,clasico",132,4,0,0,ODA+"E5:1.5 D5:.5 D5:2 "+ODA+"D5:1.5 C5:.5 C5:2 D5 D5 E5 C5 D5 E5:.5 F5:.5 E5 C5 D5 E5:.5 F5:.5 E5 D5 C5 D5 G4:2 "+ODA+"D5:1.5 C5:.5 C5:2"),
 ("jingle-bells","Jingle Bells (Navidad)","J. L. Pierpont",1857,"en","navidad,infantil,clasico",190,4,0,0,"G4 E5 D5 C5 G4:3 G4:.5 G4:.5 G4 E5 D5 C5 A4:4 A4 F5 E5 D5 B4:4 G5 G5 F5 D5 E5:4 G4 E5 D5 C5 G4:4 G4 E5 D5 C5 A4:3 A4 A4 F5 E5 D5 G5 G5 G5 G5 A5 G5 F5 D5 C5:2 G5:2 E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 E5 D5 D5 E5 D5:2 G5:2 E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 G5 G5 F5 D5 C5:4"),
 ("noche-de-paz","Noche de paz","F. X. Gruber",1818,"es","navidad,clasico",96,3,0,0,"G4:1.5 A4:.5 G4 E4:3 G4:1.5 A4:.5 G4 E4:3 {Noche de paz, noche de amor…=>Todo duerme en derredor} D5:2 D5 B4:3 C5:2 C5 G4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 F5:1.5 D5:.5 B4 C5:3 E5:3 C5 G4 E4 G4:1.5 F4:.5 D4 C4:6"),
 ("martinillo","Martinillo (Frère Jacques)","Popular francesa",None,"es","infantil,tradicional",132,4,0,0,"C5 D5 E5 C5 C5 D5 E5 C5 {Martinillo, Martinillo…=>¿Dónde está? ¿Dónde está?} E5 F5 G5:2 E5 F5 G5:2 G5:.5 A5:.5 G5:.5 F5:.5 E5 C5 G5:.5 A5:.5 G5:.5 F5:.5 E5 C5 C5 G4 C5:2 C5 G4 C5:2"),
 ("estrellita","Estrellita, ¿dónde estás?","Popular francesa",1761,"es","infantil,tradicional,clasico",120,4,0,0,"C5 C5 G5 G5 A5 A5 G5:2 {Estrellita, ¿dónde estás?…=>Me pregunto qué serás} F5 F5 E5 E5 D5 D5 C5:2 G5 G5 F5 F5 E5 E5 D5:2 G5 G5 F5 F5 E5 E5 D5:2 C5 C5 G5 G5 A5 A5 G5:2 F5 F5 E5 E5 D5 D5 C5:2"),
 ("para-elisa","Para Elisa","Beethoven",1810,"","clasica,clasico",140,3,1,1,"E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4 r:.5 C4:.5 E4:.5 A4:.5 B4 r:.5 E4:.5 G#4:.5 B4:.5 C5 r:.5 E4:.5 E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4 r:.5 C4:.5 E4:.5 A4:.5 B4 r:.5 E4:.5 C5:.5 B4:.5 A4:2 B4:.5 C5:.5 D5:.5 E5:1.5 G4:.5 F5:.5 E5:.5 D5:1.5 F4:.5 E5:.5 D5:.5 C5:1.5 E4:.5 D5:.5 C5:.5 B4:1.5"),
 ("la-cucaracha","La cucaracha","Popular mexicana",None,"es","fiesta,tradicional,clasico,infantil",168,4,0,0,"C4:.5 C4:.5 C4:.5 F4:1.5 A4 C4:.5 C4:.5 C4:.5 F4:1.5 A4 F4:1.5 F4:.5 E4:.5 E4:.5 D4:.5 D4:.5 C4:4 C4:.5 C4:.5 C4:.5 E4:1.5 G4 C4:.5 C4:.5 C4:.5 E4:1.5 G4 C5:1.5 D5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 F4:4"),
 ("adeste-fideles","Adeste fideles","J. F. Wade",1751,"","navidad,clasico",116,4,1,0,"C5 C5:2 G4 C5 D5:2 G4:2 E5 D5 E5 F5 E5:2 D5 C5 C5:2 B4 A4 B4 C5 D5 E5 B4:2 A4:1.5 G4:.5 G4:3 r G5:2 F5 E5 F5:2 E5:2 D5 E5 C5 D5 B4:1.5 A4:.5 G4 C5 C5 B4 C5 D5 C5:2 G4 E5 E5 D5 E5 F5 E5:2 D5 E5 F5 E5 D5 C5 B4:2 C5 F5 E5:2 D5:1.5 C5:.5 C5:3"),
 ("we-wish-you","We Wish You a Merry Christmas","Popular inglesa",None,"en","navidad,infantil,tradicional,clasico",170,3,1,0,"D4 G4 G4:.5 A4:.5 G4:.5 F#4:.5 E4 E4 E4 A4 A4:.5 B4:.5 A4:.5 G4:.5 F#4 D4 D4 B4 B4:.5 C5:.5 B4:.5 A4:.5 G4 E4 D4:.5 D4:.5 E4 A4 F#4 G4:2 D4 G4 G4 G4 F#4:2 F#4 G4 F#4 E4 D4:2 A4 B4 A4 G4 D5 D4 D4:.5 D4:.5 E4 A4 F#4 G4:2"),
 ("el-noi-de-la-mare","El noi de la mare","Popular catalana",None,"ca","navidad,catalana,tradicional,clasico",100,3,0,0,"E4:1.5 F4:.5 G4 G4:1.5 A4:.5 B4 C5:1.5 B4:.5 A4 A4:2 G4 {Què li darem a n'el Noi de la Mare?…=>Què li darem que li sàpiga bo?} E4:1.5 F4:.5 G4 G4:1.5 A4:.5 B4 C5:1.5 B4:.5 A4 G4:3 E4:1.5 F4:.5 G4 G4:1.5 F4:.5 E4 D4:1.5 C4:.5 D4 E4:2 C4 E4:1.5 F4:.5 G4 G4:1.5 F4:.5 E4 D4:1.5 E4:.5 D4 C4:3"),
 ("fum-fum-fum","Fum, fum, fum","Popular catalana",None,"ca","navidad,catalana,tradicional,clasico",112,2,0,1,"A4:.75 G#4:.25 A4:.5 C5:.5 B4:.5 A4:.5 G#4:.5 E4:.5 {A vint-i-cinc de desembre…=>Fum, fum, fum!} A4 G#4 A4 r A4:.75 G#4:.25 A4:.5 C5:.5 B4:.5 A4:.5 G#4:.5 E4:.5 A4 G#4 A4 r:.5 G4:.25 G4:.25 C5:.5 C5:.5 B4:.5 B4:.5 C5:.5 C5:.5 B4:.5 B4:.5 C5:.5 C5:.5 B4:.5 B4:.5 C5 r:.5 B4:.25 C5:.25 D5:.75 C5:.25 B4:.5 A4:.5 G#4:.5 E4:.5 A4:.5 G#4:.5 A4:.5 C5:.5 B4:.5 A4:.5 G#4:.5 E4:.5 A4 G#4 A4"),
 ("deck-the-halls","Deck the Halls (fa-la-la)","Popular galesa",None,"en","navidad,tradicional",160,4,0,0,"G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5 B4 C5:2 G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5 B4 C5:2 D5:1.5 E5:.5 F5 D5 E5:1.5 F5:.5 G5 D5 E5:.5 F#5:.5 G5 A5:.5 B5:.5 C6 B5 A5 G5:2 G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5 D5 C5:2"),
 ("o-tannenbaum","O Tannenbaum (Oh, abeto)","Popular alemana",1824,"","navidad,tradicional",108,3,1,0,"G4 C5:.75 C5:.25 C5 D5 E5:.75 E5:.25 E5:1.5 E5:.5 D5:.5 E5:.5 F5 B4 D5 C5 G4 C5:.75 C5:.25 C5 D5 E5:.75 E5:.25 E5:1.5 E5:.5 D5:.5 E5:.5 F5 B4 D5 C5 G5:.5 G5:.5 E5 A5:1.5 G5:.5 G5:.5 F5:.5 F5:1.5 F5:.5 D5 G5:1.5 F5:.5 F5:.5 E5:.5 E5 G4 C5:.75 C5:.25 C5 D5 E5:.75 E5:.25 E5:1.5 E5:.5 D5:.5 E5:.5 F5 B4 D5 C5"),
 ("joy-to-the-world","Joy to the World","L. Mason",1839,"en","navidad",112,4,0,0,"C6 B5:.75 A5:.25 G5:1.5 F5:.5 E5 D5 C5:1.5 G5:.5 A5:1.5 A5:.5 B5:1.5 B5:.5 C6:1.5 C6:.5 C6:.5 B5:.5 A5:.5 G5:.5 G5:.75 F5:.25 E5:.5 C6:.5 C6:.5 B5:.5 A5:.5 G5:.5 G5:.75 F5:.25 E5:.5 E5:.5 E5:.5 E5:.5 E5:.5 E5:.25 F5:.25 G5:1.5 F5:.25 E5:.25 D5:.5 D5:.5 D5:.5 D5:.25 E5:.25 F5:1.5 E5:.25 D5:.25 C5:.5 C6 A5:.5 G5:.75 F5:.25 E5:.5 F5:.5 E5 D5 C5:2"),
 ("danubio-azul","El Danubio azul","Johann Strauss (hijo)",1866,"","clasica,clasico,nochevieja",170,3,1,0,"C4 C4 E4 G4 G4:2 G5 G5:2 E5 E5:2 C4 C4 E4 G4 G4:2 G5 G5:2 F5 F5:2 B3 B3 D4 A4 A4:2 A5 A5:2 F5 F5:2 B3 B3 D4 A4 A4:2 A5 A5:2 E5 E5:2 C4 C4 E4 G4 C5:2 C6 C6:2 G5 G5:2 C4 C4 E4 G4 C5:2 C6 C6:2 A5 A5:2 D4 D4 F4 A4 A4:4 F#4 G4 E5:4 C5 E4 E4:2 D4 A4:2 G4 C4:2"),
 ("primavera-vivaldi","La primavera (Las cuatro estaciones)","Vivaldi",1725,"","clasica,clasico",108,4,1,0,"C5 E5 E5 E5 D5:.5 C5:.5 G5:3 G5:.5 F5:.5 E5 E5 E5 D5:.5 C5:.5 G5:3 G5:.5 F5:.5 E5 F5:.5 G5:.5 F5 E5 D5:3 C5 E5 E5 E5 D5:.5 C5:.5 G5:3 G5:.5 F5:.5 E5 E5 E5 D5:.5 C5:.5 G5:3 G5:.5 F5:.5 E5 F5:.5 G5:.5 F5 E5 D5:3"),
 ("pequena-serenata","Pequeña serenata nocturna","Mozart",1787,"","clasica,clasico",138,4,0,0,"G5 r:.5 D5:.5 G5 r:.5 D5:.5 G5:.5 D5:.5 G5:.5 B5:.5 D6 r C6 r:.5 A5:.5 C6 r:.5 A5:.5 C6:.5 A5:.5 F#5:.5 A5:.5 D5 r G5 r:.5 D5:.5 G5 r:.5 D5:.5 G5:.5 D5:.5 G5:.5 B5:.5 D6 r C6 r:.5 A5:.5 C6 r:.5 A5:.5 C6:.5 A5:.5 F#5:.5 A5:.5 G5 r"),
 ("quinta-sinfonia","Quinta sinfonía (¡ta-ta-ta-chán!)","Beethoven",1808,"","clasica,clasico",150,2,0,1,"r:.5 G4:.5 G4:.5 G4:.5 Eb4:3 r:.5 F4:.5 F4:.5 F4:.5 D4:3.5 r:.5 G4:.5 G4:.5 G4:.5 Eb4:.5 Ab4:.5 Ab4:.5 Ab4:.5 G4:.5 Eb5:.5 Eb5:.5 Eb5:.5 C5:2 r:.5 G4:.5 G4:.5 G4:.5 D4:.5 Ab4:.5 Ab4:.5 Ab4:.5 G4:.5 F5:.5 F5:.5 F5:.5 D5:2 r:.5 G5:.5 G5:.5 F5:.5 Eb5:2 r:.5 G5:.5 G5:.5 F5:.5 Eb5:2"),
 ("toreador","Toreador (Carmen)","Bizet",1875,"","clasica,opera",112,4,0,0,"C5 D5:.75 C5:.25 A4 A4 A4:.75 G4:.25 A4:.75 Bb4:.25 A4:2 Bb4 G4:.75 C5:.25 A4:2 F4 D4:.75 G4:.25 C4:2 G4:2 G4:.5 D5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 A4:.5 Bb4:.5 A4:2 E4 A4 A4 G#4:.75 B4:.25 E5:4"),
 ("la-donna-e-mobile","La donna è mobile (Rigoletto)","Verdi",1851,"it","clasica,opera,clasico",150,3,0,0,"E5 E5 E5 G5:1.5 F5:.5 D5 D5 D5 D5 F5:1.5 E5:.5 C5 E5 E5 E5 G5:1.5 F5:.5 D5 D5 D5 D5 F5:1.5 E5:.5 C5"),
 ("can-can","Can-can (Orfeo en los infiernos)","Offenbach",1858,"","clasica,clasico,fiesta",190,4,0,0,"C5:2 D5:.5 F5:.5 E5:.5 D5:.5 G5 G5 G5:.5 A5:.5 E5:.5 F5:.5 D5 D5 D5:.5 F5:.5 E5:.5 D5:.5 C5:.5 C6:.5 B5:.5 A5:.5 G5:.5 F5:.5 E5:.5 D5:.5 C5:2 D5:.5 F5:.5 E5:.5 D5:.5 G5 G5 G5:.5 A5:.5 E5:.5 F5:.5 D5 D5 D5:.5 F5:.5 E5:.5 D5:.5 C5 G5 C5:2"),
 ("guillermo-tell","Obertura de Guillermo Tell (galope)","Rossini",1829,"","clasica,clasico,fiesta",150,2,.5,0,"G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 D5:.5 E5:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 E5:.25 E5:.25 D5:.5 B4:.5 G4:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 D5:.5 E5:.5 C5:.25 E5:.25 G5:1.25 F5:.25 E5:.25 D5:.25 C5:.5 E5:.5 C5:.5"),
 ("auld-lang-syne","Auld Lang Syne (la canción de Año Nuevo)","Popular escocesa",1799,"en","nochevieja,navidad,tradicional,clasico",112,4,1,0,"G4 C5:1.5 C5:.5 C5 E5 D5:1.5 C5:.5 D5 E5 C5:1.5 C5:.5 E5 G5 A5:3 A5 G5:1.5 E5:.5 E5 C5 D5:1.5 C5:.5 D5 E5 C5:1.5 A4:.5 A4 G4 C5:3 A5 G5:1.5 E5:.5 E5 C5 D5:1.5 C5:.5 D5 A5 G5:1.5 E5:.5 E5 G5 A5:3 C6 G5:1.5 E5:.5 E5 C5 D5:1.5 C5:.5 D5 E5 C5:1.5 A4:.5 A4 G4 C5:3"),
 ("oh-susanna","Oh! Susanna","S. Foster",1848,"en","tradicional,clasico,infantil",176,4,1,0,"C4:.5 D4:.5 E4 G4 G4:1.5 A4:.5 G4 E4 C4:1.5 D4:.5 E4 E4 D4 C4 D4:3 C4:.5 D4:.5 E4 G4 G4:1.5 A4:.5 G4 E4 C4:1.5 D4:.5 E4 E4 D4 D4 C4:4 F4:2 F4:2 A4 A4:2 A4 G4 G4 E4 C4 D4:3 C4:.5 D4:.5 E4 G4 G4:1.5 A4:.5 G4 E4 C4:1.5 D4:.5 E4 E4 D4 D4 C4:3"),
 ("when-the-saints","When the Saints Go Marching In","Espiritual popular",None,"en","tradicional,fiesta,clasico",190,4,3,0,"C5 E5 F5 G5:5 C5 E5 F5 G5:5 C5 E5 F5 G5:2 E5:2 C5:2 E5:2 D5:5 E5 E5 D5 C5:3 C5 E5:2 G5 G5 F5:5 E5 F5 G5:2 E5:2 C5:2 D5:2 C5:4"),
 ("greensleeves","Greensleeves","Popular inglesa",1580,"en","tradicional",126,3,1,1,"A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:2 A4 A4:1.5 G#4:.5 A4 B4:2 G#4 E4:2 A4 C5:2 D5 E5:1.5 F5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:1.5 B4:.5 A4 G#4:1.5 F#4:.5 G#4 A4:3 A4:3 G5:3 G5:1.5 F#5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:2 A4 A4:1.5 G#4:.5 A4 B4:2 G#4 E4:3 G5:3 G5:1.5 F#5:.5 E5 D5:2 B4 G4:1.5 A4:.5 B4 C5:1.5 B4:.5 A4 G#4:1.5 F#4:.5 G#4 A4:2"),
 ("nana-de-brahms","Nana de Brahms","Brahms",1868,"","clasica,infantil,clasico",88,3,1,0,"E4:.5 E4:.5 G4:2 E4:.5 E4:.5 G4:2 E4:.5 G4:.5 C5 B4 A4 A4 G4 D4:.5 E4:.5 F4 D4 D4:.5 E4:.5 F4:2 D4:.5 F4:.5 B4:.5 A4:.5 G4 B4 C5:2 C4:.5 C4:.5 C5:2 A4:.5 F4:.5 G4:2 E4:.5 C4:.5 F4 G4 A4 G4:2 C4:.5 C4:.5 C5:2 A4:.5 F4:.5 G4:2 E4:.5 C4:.5 F4 E4 D4 C4:2"),
 ("london-bridge","London Bridge Is Falling Down","Popular inglesa",None,"en","infantil,tradicional",150,4,0,0,"G4:1.5 A4:.5 G4 F4 E4 F4 G4:2 D4 E4 F4:2 E4 F4 G4:2 G4:1.5 A4:.5 G4 F4 E4 F4 G4:2 D4:2 G4:2 E4 C4:3"),
 ("yankee-doodle","Yankee Doodle","Popular estadounidense",1755,"en","tradicional,infantil",176,4,0,0,"C5 C5 D5 E5 C5 E5 D5 G4 C5 C5 D5 E5 C5:2 B4:2 C5 C5 D5 E5 F5 E5 D5 C5 B4 G4 A4 B4 C5:2 C5:2 A4:1.5 B4:.5 A4 G4 A4 B4 C5:2 G4:1.5 A4:.5 G4 F4 E4:2 G4:2 A4:1.5 B4:.5 A4 G4 A4 B4 C5 A4 G4 C5 B4 D5 C5:2 C5:2"),
 ("la-manana-grieg","La mañana (Peer Gynt)","Grieg",1875,"","clasica",150,3,0,0,"G5 E5 D5 C5 D5 E5 G5 E5 D5 C5 D5:.5 E5:.5 D5:.5 E5:.5 G5 E5 G5 A5 E5 A5 G5 E5 D5 C5:3 G5 E5 D5 C5 D5 E5 G5 E5 D5 C5 D5:.5 E5:.5 D5:.5 E5:.5 G5 E5 G5 A5 E5 A5 B5 G#5 F#5 E5:3"),
 ("gruta-del-rey","En la gruta del rey de la montaña","Grieg",1875,"","clasica,clasico",138,4,0,1,"A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 C5:.5 E5 D#5:.5 B4:.5 D#5 D5:.5 Bb4:.5 D5 A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 C5:.5 E5:.5 A5:.5 G5:.5 E5:.5 C5:.5 E5:.5 G5:2 A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 C5:.5 E5 D#5:.5 B4:.5 D#5 D5:.5 Bb4:.5 D5 A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 C5:.5 E5:.5 A5:.5 G5:.5 E5:.5 C5:.5 E5:.5 G5:2"),
 ("la-marsellesa","La Marsellesa","Rouget de Lisle",1792,"fr","himno,clasico",116,4,1.5,0,"G4:.25 G4:.75 G4:.5 C5 C5 D5 D5 G5:1.5 E5:.5 C5:.75 C5:.25 E5:.75 C5:.25 A4 F5:2 D5:.75 B4:.25 C5:2 r C5:.75 D5:.25 E5 E5 E5 F5:.75 E5:.25 E5 D5:2 D5:.75 E5:.25 F5 F5 F5 G5:.75 F5:.25 E5:3"),
 ("lago-de-los-cisnes","El lago de los cisnes","Chaikovski",1877,"","clasica,clasico",100,4,0,1,"E5:2 A4:.5 B4:.5 C5:.5 D5:.5 E5:1.5 C5:.5 E5:1.5 C5:.5 E5:1.5 A4:.5 C5:.5 A4:.5 F4:.5 C5:.5 A4:3 D5:.5 C5:.5 B4:2 A4:.5 B4:.5 C5:.5 D5:.5 E5:1.5 C5:.5 E5:1.5 C5:.5 E5:1.5 A4:.5 C5:.5 A4:.5 F4:.5 C5:.5 A4:4"),
]
PC = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(n):
    m = re.fullmatch(r"([A-G])([#b]?)(\d)", n)
    return 12 * (int(m[3]) + 1) + PC[m[1]] + {"#": 1, "b": -1, "": 0}[m[2]]


def nota(freq, dur, tipo):
    n = int(SR * dur)
    t = np.arange(n) / SR
    if tipo == "voz":       # campana/piano suave
        arm = [(1, 1, 2.2), (2, .45, 3.2), (3, .22, 4.5), (4, .1, 6), (6.01, .05, 9)]
        x = sum(a * np.sin(2 * np.pi * freq * k * t) * np.exp(-d * t) for k, a, d in arm)
        x += .28 * np.sin(2 * np.pi * freq * t + .25 * np.sin(2 * np.pi * 5 * t)) * np.exp(-.7 * t)
    elif tipo == "bajo":
        x = (np.sin(2 * np.pi * freq * t) + .35 * np.sin(4 * np.pi * freq * t)) * np.exp(-3 * t)
    else:                   # colchón de acordes
        x = sum(np.sin(2 * np.pi * freq * k * t) / k ** 1.8 for k in (1, 2, 3)) * np.exp(-1.6 * t)
    a = min(int(.006 * SR), n // 2)
    r = min(int(.05 * SR), n // 2)
    x[:a] *= np.linspace(0, 1, a)
    x[-r:] *= np.linspace(1, 0, r)
    return x


def f(m):
    return 440 * 2 ** ((m - 69) / 12)


def hacer(c):
    arch, tit, autor, ano, idioma, tags, bpm, comp, anac, menor, mel = c
    seg = 60 / bpm
    ev, t, pausas = [], 0.0, []
    for tok in re.findall(r"\{[^}]*\}|\S+", mel):
        if tok[0] == "{":
            p, s = tok[1:-1].split("=>")
            pausas.append((t, p, s))
            continue
        n, _, d = tok.partition(":")
        d = float(d or 1)
        if n != "r":
            ev.append((t, d, midi(n)))
        t += d
    largo = t
    vueltas = max(1, round(38 / (largo * seg)))
    # la repetición conserva el compás: la anacrusa se rellena si hace falta
    resto = (largo - anac) % comp
    ciclo = largo + ((comp - anac - resto) % comp)
    # tonalidad: la nota final de la melodía, salvo clásicos en menor marcados
    tonica = ev[-1][2] % 12
    if arch in ("quinta-sinfonia",):
        tonica = 0
    elif menor:
        tonica = 9
    elif arch in ("primavera-vivaldi", "la-manana-grieg"):
        tonica = 0
    elif arch == "toreador":
        tonica = 5
    grados = [(0, 0), (5, 0), (7, 1), (8, 1), (3, 1)] if menor else [(0, 1), (5, 1), (7, 1), (9, 0), (2, 0)]
    tri = [[(tonica + g + i) % 12 for i in ((0, 4, 7) if may else (0, 3, 7))] for g, may in grados]
    total = int(SR * (ciclo * vueltas * seg + 2.5))
    mix = np.zeros(total)

    def poner(x, seg0, g):
        i = int(seg0 * SR)
        x = x[: total - i]
        mix[i:i + len(x)] += g * x

    compases = []
    b = anac if anac else 0
    while b < largo - .01:
        peso = np.zeros(12)
        for t0, d, m in ev:
            s = max(0, min(t0 + d, b + comp) - max(t0, b))
            peso[m % 12] += s * (1.4 if abs(t0 - b) < .01 else 1)
        punt = [sum(peso[p] for p in tr) - .04 * i for i, tr in enumerate(tri)]
        compases.append((b, tri[int(np.argmax(punt))]))
        b += comp
    rng = np.random.default_rng(7)
    for v in range(vueltas):
        base = v * ciclo
        for t0, d, m in ev:
            alto = m + (12 if max(e[2] for e in ev) < 74 else 0)
            poner(nota(f(alto), max(d * seg * 1.6, .35), "voz"), (base + t0) * seg, .5)
            if v % 2:   # segunda vuelta: octava doblada, da sensación de «todos»
                poner(nota(f(alto + 12), max(d * seg, .3), "voz"), (base + t0) * seg, .13)
        for b0, tr in compases:
            poner(nota(f(36 + tr[0] if tr[0] > 3 else 48 + tr[0]), seg * 1.5, "bajo"), (base + b0) * seg, .42)
            for k in range(1, int(comp)):
                if comp == 4 and k == 2:
                    poner(nota(f(36 + tr[2] if tr[2] > 3 else 48 + tr[2]), seg * 1.2, "bajo"), (base + b0 + k) * seg, .3)
                    continue
                for p in tr:
                    poner(nota(f(60 + p if p < 7 else 48 + p), seg * .9, "acorde"), (base + b0 + k) * seg, .09)
            if "nana" not in arch and "noche" not in arch:
                for k in range(int(comp)):
                    n = int(.05 * SR)
                    poner(rng.normal(size=n) * np.exp(-np.linspace(0, 9, n)), (base + b0 + k) * seg, .03 if k else .055)
    eco = int(.17 * SR)      # un poco de sala
    for _ in range(2):
        mix[eco:] += .16 * mix[:-eco]
    mix /= np.abs(mix).max() * 1.15
    pcm = (mix * 32767).astype("<i2").tobytes()
    sal = SAL / f"{arch}.mp3"
    meta = ["-metadata", f"title={tit}", "-metadata", f"artist={autor}", "-metadata", "genre=" + tags.split(",")[0],
            "-metadata", "comment=MUSIC PARTY - CC0"] + (["-metadata", f"date={ano}"] if ano else [])
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", "loudnorm=I=-15:TP=-1.5",
                    "-ar", str(SR), "-b:a", "72k", *meta, str(sal)], input=pcm, check=True)
    return {"titulo": tit, "artista": autor, "ano": ano, "ano_ok": bool(ano), "idioma": idioma,
            "etiquetas": sorted(set(tags.split(",")) | {"instrumental", "sin-internet"}), "fama": 12,
            "archivo": f"incluida/{arch}.mp3", "inicio": 0, "fuente": "MUSIC PARTY (melodía de dominio público, grabación CC0)",
            "pausas": [{"t": round(p * seg, 2), "pista": a, "solucion": s} for p, a, s in pausas]}


if __name__ == "__main__":
    SAL.mkdir(parents=True, exist_ok=True)
    solo = set(sys.argv[1:])
    with ThreadPoolExecutor(4) as ex:
        r = list(ex.map(hacer, [c for c in C if not solo or c[0] in solo]))
    if not solo:
        (SAL.parent.parent / "catalogo" / "incluidas.json").write_text(json.dumps({"version": 1, "canciones": r}, ensure_ascii=False, indent=1), "utf-8")
    print(len(r), "canciones")
