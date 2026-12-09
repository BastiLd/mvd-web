// MUDE – das Schwarze Loch der Geschichte-Seite (Design V3): Zeitleiste und Intro.
//
// Das ist die QUELLE. Im Browser läuft die daraus gebaute Datei js/mude-loch.shader.js.
// Nach einer Änderung hier neu bauen (Skill „weltraum-shader“, der auch die Bausteine
// hinter den #include-Zeilen und die Vorschau zum Abstimmen mitbringt):
//
//   node "%USERPROFILE%\.claude\skills\weltraum-shader\scripts\bauen.mjs" tools/shader/mude-loch.glsl --name mude-loch --aus js/mude-loch.shader.js
//
// Kamera, Farben und Helligkeit setzt js/schwarzes-loch.js je Bild (abhängig vom Scrollstand);
// die Werte hinter @regler sind nur die Startwerte.
//
// SZENE: Schwarzes Loch (Schwarzschild) mit dicker Scheibe, Lichtring, Dunst, drei Planeten, Sternen und Nebel.
// @kamera 30 0.09 0.6 3.4
// @schein 0.6 0.6
// @himmel milchstrasse
// @stufe SCHRITTE 60 400 200
// @stufe SCHRITT_K 0.05 0.2 0.085
// @stufe SCHEIBE_LAGEN 1 3 3
#ifndef SCHRITTE
#define SCHRITTE 200
#endif
#ifndef SCHRITT_K
#define SCHRITT_K 0.085
#endif
#define GRENZE 34.0
#define RIN 3.0
#define RAUS 13.5

#include "kopf.glsl"
#include "rauschen.glsl"
#include "sterne.glsl"
#include "himmelbild.glsl"
#include "schwarzkoerper.glsl"
#include "schwarzschild.glsl"
uniform float uDoppler;   // @regler 0 1 1 Doppler-Effekt (0 = beide Seiten gleich hell)
#define SCHEIBE_DOPPLER uDoppler
uniform float uRinge;     // @regler 0 1 0.85 Feine Ringe in der Scheibe
#define SCHEIBE_RINGE uRinge
#include "scheibe.glsl"
#include "planet.glsl"
#include "tonwert.glsl"

uniform vec3 uColA;       // @farbe 1.0 0.07 0.02 Scheibe Grundfarbe
uniform vec3 uColB;       // @farbe 1.0 0.40 0.10 Scheibe heiße Farbe
uniform float uTemp;      // @regler 0 12000 0 Temperatur in K (0 = die zwei Farben oben)
uniform float uDisc;      // @regler 0 30 2.6 Helligkeit Scheibe (mit Temperatur 12–20: gleißender Kern wie im Vorbild)
uniform float uDicke;     // @regler 0 1.5 0.3 Dicke der Scheibe
uniform float uHaze;      // @regler 0 2 0.35 Dunst
uniform float uExposure;  // @regler 0.2 4 1.5 Belichtung
uniform float uGlut;      // @regler 0 1 0.3 Helles wird weiß
uniform float uStars;     // @regler 0 4 1.4 Sterne
uniform vec3 uSky;        // @farbe 0.06 0.012 0.016 Milchstraße
uniform float uNebel;     // @regler 0 2.5 1.3 Gaswolken
uniform vec3 uNebA;       // @farbe 0.14 0.36 0.76 Gaswolken: Ränder
uniform vec3 uNebB;       // @farbe 0.60 0.32 0.80 Gaswolken: Kerne
uniform float uPlanets;   // @regler 0 1 1 Planeten (0 = aus)
uniform float uFoto;      // @regler 0 3 1 Himmelsfoto (0 = errechneter Himmel)
uniform float uFotoN;     // @regler -1.6 1.6 0.6 Foto: Neigung
uniform float uFotoW;     // @regler -3.14 3.14 -2.4 Foto: Drehung
uniform float uFuelle;    // @regler 0 1 0.4 Foto: Sternfülle (0 = nur die hellsten, 1 = alle, körnig)
uniform float uSchliere;  // @regler 0 3 0 Gasschlieren, die ins Loch fallen (0 = aus)

// foto = was himmelbildRuhig() in dieser Richtung liefert (in main() geholt, außerhalb aller Zweige).
// Solange das Foto lädt oder keins da ist (uHimmelDa = 0), gilt der errechnete Himmel.
// nah = 1 für Strahlen, die dicht am Loch vorbeigingen: dort vergrößert die Linse stark, das Foto
// würde weich – also mehr von den errechneten Sternen, die in jeder Vergrößerung scharf bleiben.
vec3 himmel(vec3 d, vec3 foto, float nah){
  float f = uHimmelDa * step(.001, uFoto);
  vec3 st = sterne(d, uPix) * uStars;                 // nur EINMAL aufrufen (Übersetzungszeit)
  vec3 c = vec3(0.);
  if (f < .999) {
    float ms = milchstrasse(d, vec3(.31, .52, .79));
    c = st * (.5 + 1.7 * ms) + uSky * ms;
  }
  if (f > .001) { c = mix(c, foto * uFoto + st * (1. + .8 * nah), f); }
  if (uNebel > .001) {
    vec4 g = nebelBunt(d, uNebA, uNebB, 3., nah);     // farbige Gaswolken; dicht am Loch nur ihr glatter Schleier
    c = c * (1. - g.a * min(uNebel, 1.)) + g.rgb * uNebel;
  }
  return c;
}

// Gasschlieren, die ins Loch fallen: zwei helle Fetzen laufen auf einer Spirale von außen nach innen – erst langsam,
// dann immer schneller (alle 13 s beginnt eine neue, um eine halbe Runde versetzt). Der Kopf ist am hellsten, der
// Schweif liegt weiter außen und hängt zurück (innen läuft das Gas schneller um). Drehsinn wie die Scheibe.
float schlieren(vec3 hp, float zeit){
  float r = length(hp.xz), w = atan(hp.z, hp.x);
  float s = 0.;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float lauf = zeit / 13. + fk * .5;
    float ph = fract(lauf);                                        // 0 = außen, 1 = im Loch
    float rs = mix(RAUS * .97, RIN * .92, ph * ph);                // Abstand des Kopfs
    float ws = fk * 2.4 + floor(lauf) * 1.7 + 7. * ph * ph;        // Winkel des Kopfs
    float dw = mod(ws - w, 6.2831853);                             // so weit liegt dieser Punkt HINTER dem Kopf
    float schweif = exp(-dw * 1.5) * smoothstep(0., .07, dw);
    float rr = rs + dw * .6 * (1. - ph * .7);                      // der Schweif zieht sich nach außen
    float quer = (r - rr) / (.2 + .32 * (1. - ph));
    s += schweif * exp(-quer * quer) * sin(3.14159 * ph) * (1. + 1.6 * ph);
  }
  return s;
}

void main(){
  vec3 v = kameraStrahl(gl_FragCoord.xy);
  vec3 blick0 = v;         // Blickrichtung an der Kamera (für runde Sterne unter der Linse)
  vec3 p = uCamP;
  vec3 hv = cross(p, v);
  float h2 = dot(hv, hv);
  vec3 col = vec3(0.);
  float T = 1.;            // wie viel Licht von dahinter noch durchkommt
  float nKreuz = 0.;
  float rMin = 1e9;        // dichteste Annäherung an das Loch

  bool heiss = uTemp > 1.;
  vec3 fDunst = heiss ? schwarzkoerper(uTemp * .5) * .6 : mix(uColA, uColB, .12);
  vec3 fRing = heiss ? schwarzkoerper(uTemp * 1.2) : mix(uColA, uColB, .7);
  vec3 fLicht = heiss ? mix(vec3(1.), schwarzkoerper(uTemp), .75) : mix(vec3(1.), uColB, .75);

  // Planeten: Wasser-, Eis- und Wüstenwelt
  vec4 P0 = vec4(planetBahn(16.5, .10, .4, .050, .3, uTime), .62);
  vec4 P1 = vec4(planetBahn(20.0, -.17, 2.1, .036, 2.6, uTime), .82);
  vec4 P2 = vec4(planetBahn(23.5, .25, 4.0, .027, 4.4, uTime), .46);
  vec3 A0 = vec3(.16, .36, .72), A1 = vec3(.80, .85, .92), A2 = vec3(.80, .50, .27);
  vec4 pk = vec4(0.);      // getroffener Planet (w = 0: keiner)
  vec3 pa = vec3(0.), pOrt = vec3(0.), pBlick = vec3(0.);

  if (slGrenzkugel(p, v, GRENZE)) {
    float streu = .08 + .92 * hash12(gl_FragCoord.xy);   // erster Schritt zufällig kürzer: Körnung statt Stufen
    vec3 acc = slBeschleunigung(p, h2);
    for (int i = 0; i < SCHRITTE; i++) {
      float r = length(p);
      rMin = min(rMin, r);
      if (r < 1.015) { T = 0.; break; }
      if (r > GRENZE * 1.01 && dot(p, v) > 0.) { break; }
      float dt = slSchritt(r, SCHRITT_K);
      if (i == 0) { dt *= streu; }
      v += acc * (.5 * dt);
      vec3 np = p + v * dt;
      acc = slBeschleunigung(np, h2);
      v += acc * (.5 * dt);
      vec3 sd = np - p;
      float sl = length(sd);
      sd /= sl;

      col += T * fDunst * dunst((p + np) * .5) * sl * uHaze;
      col += T * fRing * lichtring(p, v) * sl * min(uDisc, 3.) * .032;   // nicht mit einer sehr hellen Scheibe mitwachsen lassen

      // Planeten: nur dort prüfen, wo überhaupt einer in Reichweite dieses Wegstücks liegt (spart je Schritt drei
      // Kugelschnitte und drei Lufthüllen – das war rund ein Viertel der Rechenzeit). Die Bahnen liegen zwischen
      // r = 16,5 und 23,5; der größte Planet misst mit Lufthülle 1,0.
      float pNah = sl + 1.1;
      vec3 pd0 = p - P0.xyz, pd1 = p - P1.xyz, pd2 = p - P2.xyz;
      if (uPlanets > .5 && r > 12. && r < 27.5 && (dot(pd0, pd0) < pNah * pNah || dot(pd1, pd1) < pNah * pNah || dot(pd2, pd2) < pNah * pNah)) {
        float t0 = planetTreffer(p, sd, sl, P0), t1 = planetTreffer(p, sd, sl, P1), t2 = planetTreffer(p, sd, sl, P2);
        if (t0 > 0. || t1 > 0. || t2 > 0.) {
          float tt = t0;
          pk = P0; pa = A0;
          if (t1 > 0.) { pk = P1; pa = A1; tt = t1; }
          if (t2 > 0.) { pk = P2; pa = A2; tt = t2; }
          pOrt = p + sd * tt;
          pBlick = sd;
          break;
        }
        col += T * (planetSchein(p, sd, sl, P0, A0, vec3(0.), fLicht) + planetSchein(p, sd, sl, P1, A1, vec3(0.), fLicht)
                  + planetSchein(p, sd, sl, P2, A2, vec3(0.), fLicht));
      }

      if (uDisc > .001 && p.y * np.y < 0.) {      // Helligkeit 0 = gar keine Scheibe (sonst deckte sie unsichtbar den Himmel ab)
        vec3 hp = mix(p, np, p.y / (p.y - np.y));
        vec4 d = scheibeDick(hp, sd, uTime, RIN, RAUS, uColA, uColB, uTemp, uDisc, uDicke);
        if (uSchliere > .001) { d.rgb += schlieren(hp, uTime) * uSchliere * mix(uColB, vec3(1.), .35); }
        d.rgb *= 1. / (1. + max(nKreuz - 1., 0.) * 1.6);
        nKreuz += 1.;
        col += T * d.rgb;
        T *= 1. - d.a;
        if (T < .003) { break; }
      }
      p = np;
    }
    // Wer nach allen Schritten noch am Loch kreist, gilt als verschluckt – sonst bekäme er die Farbe
    // des Himmels und der Rand des Schattens würde fleckig (vor allem bei wenigen Schritten).
    if (pk.w == 0. && dot(p, p) < 16.) { T = 0.; }
  }
  if (pk.w > 0.) {
    col += T * planetEinfach(pOrt, pBlick, pk, pa, vec3(0.), fLicht);
    T = 0.;
  }
  vec3 dHimmel = normalize(v);
  float nah = 1. - smoothstep(2., 7., rMin);
  vec3 foto = himmelbildRuhig(himmelDrehen(dHimmel, uFotoN, uFotoW), uFuelle * (1. - nah), 2.5);
  sterneLinse(normalize(uCamP), blick0, dHimmel);      // Sterne bleiben Punkte, statt zu Strichen zu werden
  if (T > .003) { col += T * himmel(dHimmel, foto, nah); }
  col = tonwertGlut(col, uExposure, uGlut) + koernung(gl_FragCoord.xy);
  gl_FragColor = vec4(col, 1.) * uShow;
}
