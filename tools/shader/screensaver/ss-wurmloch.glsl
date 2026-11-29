// SZENE: Wurmloch – eine Kugel, in der man den Himmel einer anderen Gegend sieht.
// @kamera 5.5 0.15 0.5 2.2
// @schein 0.9 0.5
// @himmel milchstrasse
// @stufe SCHRITTE 60 400 180
// @stufe SCHRITT_K 0.03 0.15 0.07
#ifndef SCHRITTE
#define SCHRITTE 180
#endif
#ifndef SCHRITT_K
#define SCHRITT_K 0.07
#endif

#include "kopf.glsl"
#include "rauschen.glsl"
#include "sterne.glsl"
#include "himmelbild.glsl"
#include "wurmloch.glsl"
#include "tonwert.glsl"

uniform float uRho;       // @regler 0.3 3 1 Radius der Kehle
uniform float uLaenge;    // @regler 0 4 0.08 Länge des Tunnels
uniform float uMasse;     // @regler 0.02 2 0.08 Linsenweite (klein = scharfe Kante)
uniform float uFlug;      // @regler -25 5 0 Durchflug (negativ = hinein und hindurch)
uniform float uExposure;  // @regler 0.2 4 1.4 Belichtung
uniform float uStars;     // @regler 0 4 1.8 Sterne
uniform float uHier;      // @regler 0 2 0.55 Gaswolken auf unserer Seite
uniform vec3 uHierA;      // @farbe 0.10 0.30 0.58 Unsere Seite: Ränder der Gaswolken
uniform vec3 uHierB;      // @farbe 0.80 0.24 0.46 Unsere Seite: Kerne der Gaswolken
uniform float uDort;      // @regler 0 3 1 Nebel auf der anderen Seite
uniform vec3 uDortA;      // @farbe 0.05 0.09 0.45 Andere Seite: Grundton
uniform vec3 uDortB;      // @farbe 0.45 0.24 0.85 Andere Seite: Fasern
uniform float uFoto;      // @regler 0 3 1.2 Himmelsfoto (0 = errechneter Himmel)
uniform float uFotoN;     // @regler -1.6 1.6 0.5 Foto: Neigung
uniform float uFotoW;     // @regler -3.14 3.14 -2 Foto: Drehung
uniform float uFuelle;    // @regler 0 1 0.45 Foto: Sternfülle (0 = nur die hellsten, 1 = alle, körnig)

// Unser Himmel und der Himmel hinter dem Wurmloch. foto… = was himmelbild() liefert (in main() geholt).
vec3 himmelHier(vec3 d, vec3 foto){
  float f = uHimmelDa * step(.001, uFoto);
  vec3 st = sterne(d, uPix) * uStars;                 // nur EINMAL aufrufen (Übersetzungszeit)
  vec3 c = vec3(0.);
  if (f < .999) {
    float ms = milchstrasse(d, vec3(.31, .52, .79));
    c = st * (.5 + 1.7 * ms) + uHierA * ms * .5;
  }
  if (f > .001) { c = mix(c, foto * uFoto + st, f); }
  vec4 g = nebelBunt(d * .8, uHierA, uHierB, 3., 0.);     // farbige Gaswolken, ihr Staub deckt den Himmel ab
  return c * (1. - g.a * min(uHier, 1.)) + g.rgb * uHier;
}
vec3 himmelDort(vec3 d, vec3 foto){
  float f = uHimmelDa * step(.001, uFoto);
  // d * .33: der Nebel dort in großen Formen – die Kugel zeigt den GANZEN anderen Himmel verkleinert.
  // uPix * 3: aus demselben Grund die Sterne dort größer zeichnen.
  return sterne(d.zxy, uPix * 3.) * uStars * 2.5 * (1. - .5 * f) + foto * uFoto * f
       + nebel(d * .33, uDortA, uDortB, 41.) * uDort;
}

void main(){
  vec3 v = kameraStrahl(gl_FragCoord.xy);
  vec3 n = normalize(uCamP);
  float l = length(uCamP) + uFlug;
  float pl = dot(v, n);
  vec3 vt = v - pl * n;
  float vtl = max(length(vt), 1e-6);
  vec3 e = vt / vtl;
  float b = wlRadius(l, uRho, uLaenge, uMasse) * vtl;
  float phi = 0.;
  float lmax = max(abs(l) + 1., 30. * uRho);
  for (int i = 0; i < SCHRITTE; i++) {
    if (abs(l) > lmax && l * pl > 0.) { break; }
    wlSchritt(l, pl, phi, b, uRho, uLaenge, uMasse, SCHRITT_K);
  }
  vec3 d = wlRichtung(l, pl, phi, b, n, e, uRho, uLaenge, uMasse);
  vec3 col;
  // Am Rand der Kugel wiederholt sich der Himmel in immer dünneren Ringen (der Strahl läuft
  // mehrmals um die Kehle). Ab gut einer Umrundung ausblenden – sonst flimmert der Rand.
  float ruhe = 1. - smoothstep(4.5, 7.5, phi);
  // Beide Fotos außerhalb der Zweige holen; drüben derselbe Himmel, aber in eine andere Gegend gedreht.
  vec3 fotoHier = himmelbildRuhig(himmelDrehen(d, uFotoN, uFotoW), uFuelle, 2.5);
  vec3 fotoDort = himmelbildRuhig(himmelDrehen(d, uFotoN + 1.2, uFotoW + 2.6), uFuelle, 2.5);
  // Sterne bleiben Punkte, statt am Rand der Kugel zu Strichen zu werden (drüben wird der Himmel als d.zxy gelesen)
  if (l > 0.) { sterneLinse(n, v, d); } else { sterneLinse(n.zxy, v.zxy, d.zxy); }
  if (l > 0.) { col = himmelHier(d, fotoHier); } else { col = himmelDort(d, fotoDort); }
  col *= ruhe;
  col = tonwert(col, uExposure) + koernung(gl_FragCoord.xy);
  gl_FragColor = vec4(col, 1.) * uShow;
}
