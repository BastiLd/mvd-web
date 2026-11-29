// MUDE – Kristall: die Spiegelwand und die Kristallschlucht mit der Lichtsäule.
//
// Das ist die QUELLE. Im Browser läuft die daraus gebaute Datei js/kristall.shader.js.
// Nach einer Änderung hier neu bauen (Skill „weltraum-shader“):
//
//   node "%USERPROFILE%\.claude\skills\weltraum-shader\scripts\bauen.mjs" tools/shader/kristall.glsl --name kristall --aus js/kristall.shader.js
//
// Gebraucht wird der Shader als Hintergrund der Spiegelwand (js/multiversum-spiegel.js)
// und im Screensaver. Er zeichnet zwei Dinge und den Übergang dazwischen:
//
//   uBruch = 0   die Wand von vorn: Facetten in drei Größen, fest in der Welt verankert
//                (uWand), sie wandern beim Ziehen mit und teilen sich beim Hineinzoomen
//   uBruch ≥ 8   die Schlucht: zwei Kristallwände, die in der Tiefe an der Lichtsäule
//                zusammenlaufen; uKam verschiebt die Kamera darin
//   dazwischen   die Wand bricht von uOrt aus auf – Zelle für Zelle (uBruch = Halbmesser
//                der Bruchwelle in halben Bildhöhen)
//
// Nur Stimmung, Farben und Material der Vorlage – keine Figuren.
//
// SZENE: Kristallschlucht – Spiegelwand, Schlucht aus Kristallfacetten, Lichtsäule.
// @kamera 10 0 0 2
// @schein 0.9 0.52

#include "kopf.glsl"
#include "rauschen.glsl"
#include "tonwert.glsl"

uniform float uBruch;      // @regler 0 9 9 Bruchwelle: 0 = Wand ganz, 9 = Schlucht
uniform vec2 uOrt;         // wo der Bruch beginnt (halbe Bildhöhen, Bildmitte = 0)
uniform vec3 uWand;        // Wand: Mitte in Welteinheiten (x, y), Welteinheiten je halber Bildhöhe (z)
uniform vec2 uSaeule;      // Fluchtpunkt der Schlucht = Lichtsäule (halbe Bildhöhen)
uniform vec3 uKam;         // Kamera in der Schlucht: seitlich, Höhe, Flug in die Tiefe
uniform float uTon;        // @regler -0.5 0.5 0 Farbton verschieben
uniform float uGold;       // @regler 0 3 1 Gold und Bernstein
uniform float uRot;        // @regler 0 4 1 Rot
uniform float uGruen;      // @regler 0 4 1 Giftgrün
uniform vec3 uLichtFarbe;  // @farbe 1.0 0.76 0.52 Lichtsäule
uniform float uLicht;      // @regler 0 3 1 Lichtsäule
uniform float uGlanz;      // @regler 0 3 1 Glanzlichter
uniform float uFunken;     // @regler 0 3 1 Funken
uniform float uSaat;       // @regler 0 60 7 Zufall
uniform float uExposure;   // @regler 0.3 3 1.2 Belichtung

vec2 hash22(vec2 p){
  vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}

vec2 drehe(vec2 p, float w){ float c = cos(w), s = sin(w); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

// Farbton verschieben (um die Grauachse drehen)
vec3 tonDrehen(vec3 c, float w){
  const vec3 k = vec3(.57735);
  float cw = cos(w * 6.2832), sw = sin(w * 6.2832);
  return c * cw + cross(k, c) * sw + k * dot(k, c) * (1. - cw);
}

// Grundfarbe einer Facette aus ihrer Zufallszahl: meist Indigo und Violett,
// dazu Lavendel, fast Weiß, Gold/Bernstein – und ganz selten Rot und Giftgrün.
vec3 kristallFarbe(float h, float h2){
  vec3 c = mix(vec3(.060, .040, .220), vec3(.200, .120, .560), h2);            // tiefes Indigo
  c = mix(c, mix(vec3(.300, .180, .780), vec3(.460, .330, .980), h2), step(.40, h));   // Violett
  c = mix(c, mix(vec3(.480, .400, .940), vec3(.700, .630, 1.00), h2), step(.74, h));   // Lavendel
  c = mix(c, vec3(.860, .820, 1.00), step(.905, h));                             // fast Weiß
  c = tonDrehen(c, uTon);
  float g = 1. - .065 * uGold, r = g - .022 * uRot, n = r - .014 * uGruen;       // die seltenen Farben bleiben, wie sie sind
  c = mix(c, mix(vec3(.800, .440, .080), vec3(1.00, .760, .300), h2), step(g, h) * step(h, 1.01));
  c = mix(c, mix(vec3(.520, .040, .090), vec3(.860, .120, .160), h2), step(r, h) * step(h, g));
  c = mix(c, mix(vec3(.260, .900, .120), vec3(.620, 1.00, .300), h2), step(n, h) * step(h, r));
  return c;
}

// Eine Lage unregelmäßiger Facetten. p = Ort in Zellen.
// Erst entstehen schiefe Vielecke (Voronoi-Zellen); zwei zufällige Schnitte durch jede
// Zelle teilen sie dann in scharfkantige Dreiecke und Splitter – wie geschliffenes Glas.
// kenn = Kennung der Facette, mitte = Zellmitte relativ zu p, kante = Abstand zur nächsten Kante.
void facette(vec2 p, float saat, out vec2 kenn, out vec2 mitte, out float kante){
  vec2 i = floor(p), f = fract(p);
  float d1 = 9., d2 = 9.;
  kenn = vec2(0.); mitte = vec2(0.);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = g + hash22(i + g + saat) - f;
      float d = dot(o, o);
      if (d < d1) { d2 = d1; d1 = d; mitte = o; kenn = i + g; }
      else if (d < d2) { d2 = d; }
    }
  }
  kante = sqrt(d2) - sqrt(d1);
  vec2 hh = hash22(kenn + saat + 3.7);
  float w = hh.x * 6.2832;
  float s1 = dot(-mitte, vec2(cos(w), sin(w))) + (hh.y - .5) * .28;
  float s2 = dot(-mitte, vec2(cos(w + 1.05 + hh.y), sin(w + 1.05 + hh.y))) - (hh.x - .5) * .28;
  kante = min(kante, min(abs(s1), abs(s2)) * 1.4);
  kenn += vec2(step(0., s1) * 31.7, step(0., s2) * 57.3);
}

// Kleine Sterne, die auf manchen Facetten aufblitzen (wandernde Glanzlichter)
float glitzer(vec2 mitte, vec2 kenn, float saat, float groesse){
  vec2 h = hash22(kenn + saat + 91.7);
  float an = step(.72, h.x);
  vec2 o = mitte + (hash22(kenn + saat + 13.3) - .5) * .5;        // Ort des Sterns in der Zelle
  float t = .5 + .5 * sin(uTime * (1.1 + h.y * 2.3) + h.y * 40.);
  t = t * t * t * t;
  float d = length(o);
  float stern = exp(-d * d / (groesse * groesse)) + .5 * exp(-abs(o.x) / groesse * 3.) * exp(-abs(o.y) / groesse * .22)
              + .5 * exp(-abs(o.y) / groesse * 3.) * exp(-abs(o.x) / groesse * .22);
  return an * t * stern;
}

// ---- Die Wand von vorn -------------------------------------------------------
// w = Ort auf der Wand in Welteinheiten, m = Welteinheiten je halber Bildhöhe.
// heil (aus) = Mitte der mittleren Facette in halben Bildhöhen – daran entlang bricht die Wand auf.
vec3 wand(vec2 w, float m, out vec2 bruchMitte){
  float lage = log2(m) - .55;                 // Zoomstufe: je Stufe halbieren sich die Facetten
  float fl = floor(lage), fr = lage - fl;
  fr = smoothstep(.12, .88, fr);
  vec3 cMitte = vec3(0.), cFein = vec3(0.);
  vec3 linien = vec3(0.);
  float deck = 0.;
  float hellGrob = 1., hellMitte = 1.;
  bruchMitte = vec2(0.);
  // Drei Größen, die beim Zoomen nahtlos ineinander übergehen: Beim Hineinzoomen
  // (fr sinkt von 1 auf 0) zerspringt die mittlere in die feine, die deren Farbe
  // übernimmt; die Kanten der groben verblassen. Danach rückt jede Stufe eins auf.
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float stufe = fl + 1. - fk;               // 1 = grob, 0 = mittel, -1 = fein
    float gr = exp2(stufe);                   // Zellgröße in Welteinheiten
    float gew = k == 0 ? fr : (k == 1 ? 1. : 1. - fr);
    float saat = uSaat + stufe * 7.31;
    // jede Stufe liegt anders gedreht und ist anders gestreckt – so entstehen Platten und Nadeln
    float gerade = mod(stufe, 2.);
    float streck = mix(.74, .36, gerade);
    vec2 p = drehe(w / gr, stufe * 1.93 + uSaat);
    p.x *= streck;
    vec2 kenn, mitte; float kante;
    facette(p, saat, kenn, mitte, kante);
    vec2 h = hash22(kenn + saat);
    float h3 = hash12(kenn + saat + 5.5);
    float px = uPix * m / gr * mix(1.2, 2.2, gerade);             // ein Bildpunkt in Zellen
    // feine Kantenlinie – golden nur an manchen Facetten, sonst ein heller Lichtrand
    float linie = (1. - smoothstep(px * .3, px * 1.5, kante)) * gew * mix(.3, .9, step(.5, h3));
    vec3 gold = mix(tonDrehen(vec3(.78, .42, 1.), uTon), vec3(1., .78, .38), step(.7, h3));
    float platte = .78 + .44 * h3;                                // jede Zelle macht die feineren darin heller oder dunkler
    if (k == 0) {
      hellGrob = platte;
    } else {
      // jede Facette ist ein kleiner Spiegel mit eigener Neigung: Ein Licht wandert darüber
      vec3 n = normalize(vec3((h - .5) * 1.7, 1.));
      vec3 l = normalize(vec3(sin(uTime * .21 + w.x / m * .7) * .95, cos(uTime * .17 + w.y / m * .5) * .75, 1.15));
      float sp = pow(max(dot(n, l), 0.), 22.);
      float hell = (.20 + .52 * h3) * (.84 + .16 * dot(mitte, vec2(.7, -.7)));
      vec3 c = kristallFarbe(h.x, h.y) * hell + uLichtFarbe * sp * 1.2 * uGlanz;
      c *= .40 + .60 * smoothstep(0., .12, kante);                // dunkle Fuge
      c += uLichtFarbe * glitzer(mitte, kenn, saat, .035 + .03 * h3) * 1.4 * uGlanz;
      // feiner Glitzerstaub auf den hellen Flächen
      c += vec3(.9, .88, 1.) * step(.992, hash12(floor(w / gr * 96.) + saat)) * (.25 + sp * 2.) * step(.5, h3) * uGlanz;
      gold *= 1. + sp;
      if (k == 1) {
        cMitte = c;
        hellMitte = platte;
        bruchMitte = drehe(mitte / vec2(streck, 1.), -(stufe * 1.93 + uSaat)) * gr / m;
      } else {
        cFein = c;
      }
    }
    linien = mix(linien, gold, linie * .9);
    deck = max(deck, linie * .9);
  }
  vec3 col = mix(cMitte * mix(1., hellGrob, fr), cFein * hellMitte, 1. - fr);
  return mix(col, linien, deck * .85);
}

// ---- Die Schlucht --------------------------------------------------------------
// uv in halben Bildhöhen. Zwei Kristallwände in drei Lagen (vorn große, einzeln
// stehende Splitter, hinten dicht gepackte feine Facetten), die an der Lichtsäule
// zusammenlaufen.
vec3 schlucht(vec2 uv){
  vec2 q = uv - uSaeule;
  float seite = q.x < 0. ? -1. : 1.;
  float ax = max(abs(q.x), .0016);
  // die Lichtsäule selbst: ein gleißender Kern, darum ein weiter, warmer Schein
  float flimmer = .82 + .18 * vnoise(vec3(q.y * 1.7 - uTime * .22, uTime * .13, uSaat));
  float kern = exp(-ax * ax * 150.) * .95 + exp(-ax * 7.5) * .7 + exp(-ax * 2.1) * .2;
  vec3 violett = tonDrehen(vec3(.13, .07, .40), uTon);
  vec3 dunst = uLichtFarbe * kern * flimmer * uLicht + violett * .5;
  vec3 col = dunst;
  float frei = 1.;
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float A = .72 + fk * .46 - seite * uKam.x;                    // Abstand dieser Lage zur Kamera (seitlich)
    float t = A / ax;
    vec3 P = vec3(seite * A, q.y * t + uKam.y, 1.25 * t + uKam.z);
    float gr = mix(.44, .13, fk * .5);
    float saat = uSaat + fk * 17.3 + seite * 3.1;
    vec2 p = drehe(P.zy / gr, .5 + fk * .9);
    p.x *= mix(.30, .62, fk * .5);
    vec2 kenn, mitte; float kante;
    facette(p, saat, kenn, mitte, kante);
    vec2 h = hash22(kenn + saat);
    float h3 = hash12(kenn + saat + 5.5);
    float deckt = fk > 1.5 ? 1. : step(mix(.52, .26, fk), h3);   // vorn stehen die Splitter einzeln
    // Licht kommt von der Säule (in der Mitte, ein Stück voraus)
    float tief = 1.25 * t;
    vec3 L = vec3(-seite * A, 0., 7.5 - tief);
    float ld = dot(L, L);
    L *= inversesqrt(ld);
    vec3 n = normalize(vec3(-seite, (h.y - .5) * 1.5, (h.x - .5) * 1.9));
    vec3 V = normalize(vec3(-seite * A, -q.y * t, -tief));
    float diff = max(dot(n, L), 0.);
    float sp = pow(max(dot(n, normalize(L + V)), 0.), 30.);
    float staerke = uLicht * 6.5 / (1.5 + ld * .2);
    vec3 basis = kristallFarbe(h.x, h.y);
    // nah an der Säule färbt ihr Licht die Facetten warm (Bernstein, Gold)
    float nah = exp(-ld * .05);
    basis = mix(basis, mix(vec3(.86, .40, .10), vec3(1., .78, .40), h.y), nah * step(.7, h3) * .85 * min(uGold, 1.5));
    vec3 c = basis * (.12 + .40 * h3 + min(diff * staerke * .55, .85)) + uLichtFarbe * sp * staerke * .8 * uGlanz;
    float px = uPix * t / gr * 1.6;
    c *= .40 + .60 * smoothstep(0., .15, kante);
    float linie = (1. - smoothstep(px * .3, px * 1.6, kante)) * mix(.3, .9, step(.5, h3));
    c = mix(c, mix(vec3(1., .80, .42), vec3(.94, .9, 1.), step(.75, h3)) * (.7 + sp * 2. + diff * staerke * .3), linie * mix(.8, .45, fk * .5));
    c += uLichtFarbe * glitzer(mitte, kenn, saat, .04 + .03 * h3) * (.6 + staerke * .5) * uGlanz;
    c += vec3(.9, .88, 1.) * step(.992, hash12(floor(P.zy / gr * 84.) + saat)) * (.25 + diff * staerke * .5 + sp * 2.) * step(.4, h3) * uGlanz;
    // Dunst: je tiefer, desto mehr gehört das Bild der Lichtsäule
    float nebel = 1. - exp(-tief * .085);
    c = mix(c, dunst, nebel);
    col = mix(col, c, frei * deckt * (1. - smoothstep(26., 60., tief)));
    frei *= 1. - deckt;
  }
  return col;
}

// Funken und Glitzer, die aus der Lichtsäule treiben
vec3 funken(vec2 uv){
  vec2 q = uv - uSaeule;
  vec3 col = vec3(0.);
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float gr = mix(.085, .05, fk);
    vec2 p = vec2(q.x, q.y + uTime * mix(.035, .06, fk)) / gr;
    p.x += sin(p.y * .7 + uTime * .3 + fk) * .35;
    vec2 i = floor(p), f = fract(p) - .5;
    vec2 h = hash22(i + uSaat + fk * 31.);
    float an = step(.78, h.x) * exp(-abs(q.x) * mix(2.2, 1.3, fk));
    vec2 o = f - (h - .5) * .7;
    float tw = .5 + .5 * sin(uTime * (2. + h.y * 4.) + h.y * 60.);
    float d = dot(o, o);
    col += uLichtFarbe * an * tw * tw * exp(-d / (.0016 + .003 * h.y)) * 1.5;
  }
  return col * uFunken;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / (.5 * uRes.y);
  vec3 col = vec3(0.);
  float m = uWand.z > 0. ? uWand.z : 1200.;
  vec2 bm = vec2(0.);
  // Die Bruchwelle läuft vom Bruchort (uOrt) über das Bild: uBruch = ihr Halbmesser in halben
  // Bildhöhen. 0 = die Wand ist ganz, ab etwa 8 ist auch die letzte Ecke weg.
  float welle = uBruch;
  float heil = 1.;
  if (welle < 8.) {
    col = wand(vec2(uWand.x + uv.x * m, uWand.y - uv.y * m), m, bm);
    vec2 zm = uv + vec2(bm.x, -bm.y);                              // Mitte der Facette, in der dieser Bildpunkt liegt
    float e = length(zm - uOrt) + (hash12(floor(zm * 40.) + uSaat) - .5) * .22;
    heil = welle <= 0. ? 1. : smoothstep(welle - .16, welle, e);
    // kurz bevor eine Facette fällt, glühen ihre Ränder auf – das sind die Risse
    col += uLichtFarbe * (1. - smoothstep(0., .5, abs(e - welle - .1))) * step(.0001, welle) * .5;
  } else {
    heil = 0.;
  }
  if (heil < .999) {
    vec3 s = schlucht(uv) + funken(uv);
    col = mix(s, col, heil);
  }
  col = tonwert(col, uExposure) + koernung(gl_FragCoord.xy);
  gl_FragColor = vec4(col, 1.) * uShow;
}
