# MUSIC PARTY

Juegos musicales para fiestas en familia. Una persona maneja el ordenador; los demás juegan con papel, cartones y la voz.

## Empezar (Windows)

1. Descomprime la carpeta entera donde quieras.
2. Doble clic en **`INICIAR.bat`**. Se abre el navegador. No cierres la ventana negra mientras jugáis.
3. Entra en **Prueba de sonido** antes de que llegue la gente.

Si no tienes Python, `INICIAR.bat` te ofrece descargar la versión oficial portátil dentro de esta carpeta. No instala nada en Windows.
Si Windows avisa de «editor desconocido», es porque el archivo viene de Internet: *Más información → Ejecutar de todas formas*.

Mac o Linux: `python3 music_party.py`.

## Los juegos

| Juego | Qué necesita |
|---|---|
| **Bingo musical** | Imprimir cartones (A4). Línea, cuatro esquinas y bingo; la aplicación comprueba el cartón por su número |
| **Cronología musical** | Nada, o cartas impresas a doble cara (borde largo) |
| **Adivina el temazo** | Nada. Fragmentos de 2, 5, 10, 20 y 30 segundos |
| **Completa la letra** | Mejor preparar algún hueco antes (abajo) |
| **Trivial musical** | Opcional: tarjetas A-B-C-D |
| **Ruleta musical** | Espacio para bailar |
| **¿De quién es esta canción?** | Papeletas, para que cada persona apunte las suyas |
| **El gran concurso** | Nada: mezcla las pruebas y suma puntos |

**Prepararlo**: elige el juego, el público (o escribe las edades: «8, 16, 45, 72») y pulsa el botón amarillo. «Jugar ya» lo decide todo por ti.
Las partidas se guardan solas y aparecen en la portada como «Partidas a medias».

**Con tele**: pulsa Win + P → *Ampliar*, abre «Pantalla para la tele» y arrástrala a la tele. Enseña el juego sin soluciones ni vídeo.

**Teclas**: `Espacio` poner/parar · `Intro` revelar · `→` siguiente · `R` desde el principio (bingo) · `+` más tiempo (temazo).

## La música

La biblioteca distingue siempre lo que está apuntado de lo que suena:

| Estado | Significa |
|---|---|
| En el ordenador | Archivo tuyo o de los 34 incluidos. Suena sin Internet |
| YouTube comprobado | El enlace funcionaba en la última comprobación |
| YouTube sin comprobar | Tiene enlace, pero nadie lo ha probado todavía |
| No suena | El archivo o el enlace han fallado |
| Solo catalogada | Hay ficha, pero nada que reproducir |

Al crear una partida se comprueban sus canciones y se cambian las que fallan. Para repasarlas todas: Biblioteca → **Comprobar enlaces** (unos minutos).

### Añadir la tuya
- **Archivos** MP3, FLAC, WAV, M4A, AAC, OGG u OPUS: arrástralos a la Biblioteca, o mételos en la carpeta `musica` y vuelve a abrir la aplicación.
- **Carpeta entera** sin copiarla: Biblioteca → Añadir mi música → escribe la ruta.
- **Listas** CSV, JSON o M3U. Copia el formato de `ejemplo-canciones.csv`; solo el título es obligatorio. Excel vale: *Guardar como → CSV*.
- **De una en una**: Biblioteca → Añadir una canción, con su enlace de YouTube.

### Completa la letra
Biblioteca → Editar la canción → ponla, y en el momento justo pulsa **Marcar hueco en este momento**. Escribe la pista y la continuación.
Sin preparar también se juega: paras tú la música y sigues para comprobar. No se incluyen letras de canciones con derechos.

### Dónde conseguir música
Tus CD, tiendas sin protección (Qobuz, 7digital, Bandcamp) y catálogos libres (Jamendo, Free Music Archive, Musopen, Internet Archive). La aplicación no descarga nada de YouTube ni de Spotify.

## Cosas que conviene saber
- YouTube necesita Internet, puede poner anuncios y exige que el vídeo se vea; por eso está siempre a la vista en la pantalla del anfitrión.
- Un año con «?» viene de una sola fuente y puede ser el de una reedición. Cronología y las preguntas de años solo usan los contrastados.
- Tus datos están en la carpeta `datos`. Para una copia de seguridad, copia `datos` y `musica`.

## Para quien toque el código
Python sin dependencias que instalar y JavaScript sin compilar.

    python -m unittest tests.test_servidor     # servidor, importación, duplicados
    node --test tests/logica.test.mjs          # reglas de los juegos
    node tests/navegador.cjs todo              # todos los juegos en un navegador (necesita Playwright)

Licencia GPL-3.0. Procedencias y atribuciones en [LICENCIAS.md](LICENCIAS.md).
