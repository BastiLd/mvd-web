# Filmsequenz auf der Geschichte-Seite – Quellen und Lizenzen

Stand: 09.12.2026 (Fassung 5 – ein durchgehender Flug, 33 s + Weiß)

## Bild
Eigene Fan-Animation, gemacht mit Blender 5.2 (EEVEE), per Skript gebaut (`mude/Film-Doomsday/skripte/film.py`)
und mit einem eigenen Python-Skript zusammengesetzt (`nach.py`: Leuchten, Lichtstoß beim Absprung, draußen hartes
Schwarz-Weiß mit Umkehr-Welle, der gezeichnete Comic-Riss).
**Nicht von Marvel**: kein Bild und kein Ausschnitt aus Trailern oder Filmen. Kein KI-Bild und kein KI-Video.

**Die Figur** (nur von hinten zu sehen) ist ein freies Fan-Modell von Sketchfab:

| Was | Titel (Urheber) | Lizenz | Link |
| --- | --- | --- | --- |
| 3D-Modell | „Victor von Doom“ (Little Cammie, @Ca271m) | CC BY 4.0 | https://sketchfab.com/3d-models/victor-von-doom-ad36ba22e3744acdaf4d724b58408a6a |
| darin verwendet | „Doctor Doom“ (@VLTXD) | laut Modellseite | https://skfb.ly/pPDEA |
| darin verwendet | Augen (@Dessen) | laut Modellseite | https://skfb.ly/6wByQ |

Verändert für den Film: eigene Bewegung (Hand heben, Hocke, Sprung, Flug), der Umhang wird als Stoff simuliert
(Blender Cloth), Materialien matter gestellt, Größe angepasst. Die Namensnennung steht auf `bildnachweise.html`.

**Die Energie** (grüne Glut in den Händen, schwarzer Rauch, Funken, schwarze Teilchen, glühende Risse im Fels) ist
selbst gebaut: Rauch als Volumen in EEVEE, der Rest als einfache Formen mit Treibern (`plan.py`: `anim_energie`).

**Das Wurmloch** ist ein eigener Shader (`mude/Film-Doomsday/shader/wurmloch-doom.glsl`, Lichtwege nach der
Wurmloch-Metrik aus dem Interstellar-Paper; lange Kehle, a = 1,8 → 9). Der Sternenhimmel darin ist ein echtes Foto
der Milchstraße: ESO/S. Brunier, CC BY 4.0 (steht schon auf `bildnachweise.html`).

**Das grüne Rohr** (Trichter, Kurven, die zwei Risse in der Wand, die schwarz-weiße Außenwelt) ist eine Blender-Szene
entlang einer echten Bahn im Raum (`baue_rohr`). **Der Comic-Riss** am Schluss ist als Vektor-Form gezeichnet
(`nach.py`: `comic_riss` – Tuschekontur, Rasterpunkte, Splitter, Aktionslinien).

Die Weltbilder auf den Glassplittern stammen aus `assets/welten/atlas-mittel.webp` (dieselben Bilder wie im
Multiversum, Nachweise in `bildnachweise.html`).

## Ton
Selbst gemischt mit FFmpeg (`mude/Film-Doomsday/skripte/ton.py`), Stereo 48 kHz, etwa −14,5 LUFS, Spitze −1 dB.
**Kein Ton aus Marvel-Trailern oder -Filmen.**

**Musik und Effekte, eigens für diesen Film mit KI erzeugt** (über Higgsfield, bezahlter Tarif „Plus“; es gelten die
Nutzungsbedingungen von Higgsfield und der genannten Dienste – vor einer kommerziellen Nutzung der Seite dort
nachlesen. Auf `bildnachweise.html` steht, dass Musik und Effekte mit KI erzeugt sind):

| Was | Dienst | Dateien (`mude/Film-Doomsday/ton/hf/`) |
| --- | --- | --- |
| Musik | ElevenLabs Music v2.5 | `v5-musik-haupt` (Auftakt, Schläge, Aufbau, Drop), `v5-leere` (draußen), `v5-anlauf-schluss` (Zeitlupe und Schlussschlag) |
| Effekte Fassung 5 | Mirelo (Text zu Klang) | `v5-hand-zuenden`, `v5-wurmloch-ringe`, `v5-trichter-sog`, `v5-tunnel-rippen`, `v5-wand-durchbruch`, `v5-vakuum`, `v5-wiedereintritt`, `v5-riss-knack`, `v5-riss-knirschen`, `v5-zeitlupe`, `v5-sturz-ins-weiss`, `v5-einschlag` |
| Effekte Fassung 4 | Mirelo | `absprung-explosion`, `braam`, `energie-laden`, `energie-schlag`, `umhang-wegflug`, `implosion`, `warp-sprung`, `wurmloch-innen`, `vorbeiflug`, `glitch-sturm`, `riser`, `schluss-schlag` |

**Selbst erzeugt** (FFmpeg `aevalsrc` / `anoisesrc` + Filter, keine fremden Rechte): Sog-Wind, Stoff-Flattern,
Knistern der Glut, Fahrtwind im Rohr, Brummen der Leere, scharfe Anschläge unter den Schlägen, heller Schimmer am Ende.

**Freie Effekte von Pixabay** (Pixabay Content License: kostenlos, auch kommerziell, Namensnennung nicht nötig,
Bearbeiten erlaubt; keiner ist Content-ID-markiert) – alle geschnitten, teils in der Tonhöhe verändert:

| Effekt | Titel (Künstler) | im Film | Link |
| --- | --- | --- | --- |
| Whoosh | Whoosh Cinematic (LordSonny) | Absprung; Umkehr-Welle beim Flug durch die Wand | https://pixabay.com/sound-effects/film-special-effects-whoosh-cinematic-161021/ |
| Glitch | Glitch Sound Effect HD (Virtual_Vibes) | drei kurze Bildstörungen draußen | https://pixabay.com/sound-effects/film-special-effects-glitch-sound-effect-hd-379466/ |
| Sub-Drop | Deep Sub Drop (DRAGON-STUDIO) | unter allen großen Schlägen | https://pixabay.com/sound-effects/musical-deep-sub-drop-450456/ |
| Reverse-Swell | Reverse Cymbal Swell 3 (floraphonic) | Sog vor Absprung, Eintritt, Trichter, Wand, Schluss | https://pixabay.com/sound-effects/film-special-effects-reverse-cymbal-swell-3-185073/ |
| Zauber | Magic Spell (Universfield) | die Hand zündet | https://pixabay.com/sound-effects/film-special-effects-magic-spell-278824/ |
| Portal-Sprung | Sci-fi Portal Jump 05 (DRAGON-STUDIO) | Eintritt in die Kehle | https://pixabay.com/sound-effects/film-special-effects-sci-fi-portal-jump-05-416165/ |
| Swoosh-Boom | Epic Swoosh Boom 1 (floraphonic) | Absprung, Drop, Wiedereintritt, Schluss | https://pixabay.com/sound-effects/film-special-effects-epic-swoosh-boom-1-183996/ |
| Elektro-Funke | Electric Spark (Virtual_Vibes) | Riss in der Wand | https://pixabay.com/sound-effects/film-special-effects-electric-spark-404229/ |

Die genauen Zeiten und Lautstärken stehen in `mude/Film-Doomsday/skripte/ton.py` (sie hängen an den Zeitmarken aus `plan.py`).

## Dateien (Stand 09.12.2026)

| Datei | Format | Größe | wer bekommt sie |
|---|---|---|---|
| doom-2160.mp4 | 3840 × 2160, AV1 10 bit, AAC | 33,7 MB | große Bildschirme (≥ 2700 echte Pixel breit), wenn der Browser AV1 flüssig abspielt |
| doom-1440.mp4 | 2560 × 1440, AV1 10 bit, AAC | 22,1 MB | ab 2000 echte Pixel breit, ebenso nur mit AV1 |
| doom-1080.mp4 | 1920 × 1080, H.264 High, AAC | 37,7 MB | alle anderen (sicherer Rückfall, auch Safari) |
| doom-handy.mp4 | 720 × 1280 (9 : 16), H.264, AAC | 17,9 MB | Handy hochkant |
| doom-poster.avif, doom-poster-handy.avif | erstes Bild | 95 / 61 KB | solange das Video lädt |

Gerendert in 4K (Blender EEVEE, Wurmloch als eigener Shader), Ton für die Seite 10 dB leiser als die
Originalmischung (−24,9 LUFS).
