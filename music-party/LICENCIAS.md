# Procedencias y licencias

MUSIC PARTY se distribuye con licencia **GPL-3.0** (`LICENSE`). Los textos de las licencias de terceros están en `licencias/`.

## Lo que se reutiliza

| Proyecto | Licencia | Qué aporta |
|---|---|---|
| [benattxurruka/music-bingo-card-generator](https://github.com/benattxurruka/music-bingo-card-generator) | GPL-3.0 | Planteamiento del bingo (cartones, partida y comprobación). Es el motivo de que este proyecto sea GPL |
| [W0nt3x/beatster](https://github.com/W0nt3x/beatster) | MIT | Catálogo; idea de separar las reglas del bingo |
| [dElBrUk-77/hitster-web](https://github.com/dElBrUk-77/hitster-web) | MIT | Catálogo |
| [BennoCrafter/TrackStar](https://github.com/BennoCrafter/TrackStar) | MPL-2.0 | Catálogo |
| [Rudi-Regentonne/hitster-playlists](https://github.com/Rudi-Regentonne/hitster-playlists) | MIT | La mayor parte de los enlaces de YouTube |
| [andygruber/songseeker-hitster-playlists](https://github.com/andygruber/songseeker-hitster-playlists) | MIT | Más enlaces de YouTube y años para contrastar |
| [ibotty/hitster-playlists](https://github.com/ibotty/hitster-playlists) | MIT | Años para contrastar |
| [josago97/EurovisionDataset](https://github.com/josago97/EurovisionDataset) | MIT | Eurovisión |
| [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Apache-2.0 | Idea de graduar la respuesta de la interfaz por niveles (skill «game-feel»); código propio, nada copiado |
| [tinytag](https://github.com/tinytag/tinytag) | MIT | Lectura de etiquetas (`mp/externo/tinytag`) |
| Bowlby One y Figtree | SIL OFL 1.1 | Tipografías |

La selección, las categorías y muchos años están repasados a mano en `catalogo/curacion.tsv`. Cada canción guarda su origen, visible en la Biblioteca.

## Lo que se estudió y no se copió

| Proyecto | Motivo |
|---|---|
| Born2Root/HitStar | No tiene licencia: sin permiso no se puede reutilizar |
| Grimbrok/crashtune | PolyForm Noncommercial, incompatible con la GPL |
| Waynting/GuessSong | MIT, pero no hizo falta nada suyo |

## La música

El catálogo contiene datos (título, artista, año) y enlaces. **No incluye canciones comerciales ni letras.**

- `musica/incluida`: 34 melodías tradicionales o clásicas en dominio público, sintetizadas para este proyecto (`herramientas/sintetizar_incluidas.py`). Las grabaciones se ceden con CC0.
- YouTube suena con su reproductor oficial, visible y sin nada encima.
- No se usan los avances de 30 segundos de Apple: su [API de búsqueda](https://performance-partners.apple.com/search-api) los limita a promocionar su tienda.
