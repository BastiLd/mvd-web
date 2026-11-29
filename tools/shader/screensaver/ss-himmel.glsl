// SZENE: Sternenhimmel – echtes Foto der Milchstraße, darüber wahlweise errechneter Nebel.
// Der billigste Hintergrund (kein Lichtweg). Ohne Foto gilt der errechnete Himmel.
// @kamera 1 0.2 0.6 1.6
// @schein 0.8 0.5
// @himmel milchstrasse

#include "kopf.glsl"
#include "rauschen.glsl"
#include "sterne.glsl"
#include "himmelbild.glsl"
#include "tonwert.glsl"

uniform float uStars;     // @regler 0 4 1.4 Sterne
uniform vec3 uSky;        // @farbe 0.05 0.05 0.09 Milchstraße (nur ohne Foto)
uniform float uNebel;     // @regler 0 3 0.9 Gaswolken
uniform vec3 uNebA;       // @farbe 0.10 0.30 0.58 Gaswolken: Ränder
uniform vec3 uNebB;       // @farbe 0.80 0.24 0.46 Gaswolken: Kerne
uniform float uSaat;      // @regler 0 60 3 Zufall (anderer Nebel)
uniform float uDrift;     // @regler 0 0.05 0.004 Langsames Drehen
uniform float uExposure;  // @regler 0.2 4 1.4 Belichtung
uniform float uFoto;      // @regler 0 3 1.4 Himmelsfoto (0 = errechneter Himmel)
uniform float uFotoN;     // @regler -1.6 1.6 0.35 Foto: Neigung
uniform float uFotoW;     // @regler -3.14 3.14 -2.2 Foto: Drehung
uniform float uFuelle;    // @regler 0 1 0.45 Foto: Sternfülle (0 = nur die hellsten, 1 = alle, körnig)

void main(){
  vec3 d = kameraStrahl(gl_FragCoord.xy);
  float w = uTime * uDrift, c = cos(w), s = sin(w);
  d = vec3(c * d.x + s * d.z, d.y, -s * d.x + c * d.z);
  float f = uHimmelDa * step(.001, uFoto);
  vec3 foto = himmelbildRuhig(himmelDrehen(d, uFotoN, uFotoW), uFuelle, 2.5);     // außerhalb aller Zweige holen
  vec3 st = sterne(d, uPix) * uStars;                 // nur EINMAL aufrufen (Übersetzungszeit)
  vec3 col = vec3(0.);
  if (f < .999) {
    float ms = milchstrasse(d, vec3(.31, .52, .79));
    col = st * (.5 + 1.7 * ms) + uSky * ms;
  }
  if (f > .001) { col = mix(col, foto * uFoto + st, f); }
  if (uNebel > .001) {
    vec4 g = nebelBunt(d, uNebA, uNebB, uSaat, 0.);       // farbige Gaswolken, ihr Staub deckt den Himmel ab
    col = col * (1. - g.a * min(uNebel, 1.)) + g.rgb * uNebel;
  }
  col = tonwert(col, uExposure) + koernung(gl_FragCoord.xy);
  gl_FragColor = vec4(col, 1.) * uShow;
}
