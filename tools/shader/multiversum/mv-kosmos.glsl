// MUDE-Multiversum – der Weltraum hinter der Karte.
// Quelle; gebaut wird js/mv-kosmos.shader.js (tools/build-multiversum-himmel.mjs, Skill weltraum-shader).
//
// Vorbild ist das Bild des Multiversums, das die Inhaber geschickt haben: tiefes Blau und Violett,
// große Wolken in Magenta und Rosa, dazwischen dunkler Staub, helle Gasknoten und viele Sterne.
// Billig gebaut: kein Lichtweg, nur zwei Schichten farbiger Gaswolken (in einer Schleife, damit
// das teure Rauschen nur an einer Stelle im Code steht) und ein weicher Grundton, damit der
// Himmel nie ganz schwarz ist. Die Karte dreht die Kamera beim Verschieben ein klein wenig mit
// (so wirkt der Himmel weit weg), und jede Schublade bekommt eigene Farben und Wolken.
//
// SZENE: Multiversum-Himmel – bunter Nebel und Sterne hinter der Karte.
// @kamera 1 0.12 0.4 1.35
// @schein 0.55 0.6

#include "kopf.glsl"
#include "rauschen.glsl"
#include "sterne.glsl"
#include "tonwert.glsl"

uniform float uStars;     // @regler 0 4 1.15 Sterne
uniform float uNebel;     // @regler 0 3 0.95 Gaswolken
uniform vec3 uNebA;       // @farbe 0.03 0.16 0.86 erste Schicht: Ränder (Blau)
uniform vec3 uNebB;       // @farbe 0.78 0.10 0.62 erste Schicht: Kerne (Magenta)
uniform vec3 uNebC;       // @farbe 0.02 0.40 0.78 zweite Schicht: Ränder (Türkisblau)
uniform vec3 uNebD;       // @farbe 0.95 0.30 0.18 zweite Schicht: Kerne (Rot-Orange)
uniform vec3 uGrund;      // @farbe 0.02 0.025 0.075 Grundton des Himmels
uniform float uSaat;      // @regler 0 60 7 Zufall (andere Wolken)
uniform float uDrift;     // @regler 0 0.05 0.0025 Langsames Drehen
uniform float uExposure;  // @regler 0.2 4 0.8 Belichtung
uniform float uSatt;      // @regler 0 2.5 1.45 Farbsättigung (1 = wie gerechnet)

void main(){
  vec3 d = kameraStrahl(gl_FragCoord.xy);
  float w = uTime * uDrift, c = cos(w), s = sin(w);
  d = vec3(c * d.x + s * d.z, d.y, -s * d.x + c * d.z);
  vec3 st = sterne(d, uPix) * uStars;                       // nur EINMAL aufrufen (Übersetzungszeit)
  // Grundton: weiche, große Flecken in Blau und Violett – wie das Leuchten zwischen den Wolken
  float g0 = vnoise(d * 1.1 + vec3(uSaat * .37, 1.7, 4.1));
  float g1 = vnoise(d * 2.3 + vec3(5.3, uSaat * .21, 2.9));
  vec3 col = uGrund * (.45 + 1.1 * g0) + mix(uNebA, uNebC, g1) * .07 * smoothstep(.35, .9, g0 * .7 + g1 * .5)
           + st;
  // zwei Schichten Gaswolken: erst die großen blau-magentafarbenen, dann die violett-rosafarbenen
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    vec3 aussen = mix(uNebA, uNebC, fi), kern = mix(uNebB, uNebD, fi);
    vec4 g = nebelBunt(d * mix(.62, 1.05, fi) + fi * 3.7, aussen, kern, uSaat + fi * 17.3, 0.);
    float k = mix(1., .75, fi);
    col = col * (1. - g.a * min(uNebel, 1.) * k) + g.rgb * uNebel * k;
  }
  // kräftiger in der Farbe (die hellsten Gasfasern werden sonst fast weiß)
  float grau = dot(col, vec3(.3, .5, .2));
  col = max(vec3(0.), mix(vec3(grau), col, uSatt));
  col = tonwert(col, uExposure) + koernung(gl_FragCoord.xy);
  gl_FragColor = vec4(col, 1.) * uShow;
}
