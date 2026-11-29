// MUDE-Screensaver – ein Stern aus der Nähe.
// Quelle; gebaut wird js/screensaver-szenen.js (tools/build-screensaver-szenen.mjs).
//
// Ausbau der Skill-Szene stern-nah: brodelnde Oberfläche, Korona – dazu Protuberanzen
// (Bögen aus glühendem Gas am Rand) und ein dunkler Planet im Vordergrund, der vor dem
// Stern vorbeizieht. Lebt vom Leuchtschein.
//
// SZENE: Stern nah – brodelnde Oberfläche, Korona, Protuberanzen, Planet im Gegenlicht.
// @kamera 3.2 0.1 0.4 2.2
// @schein 1.1 0.5
// @himmel milchstrasse

#include "kopf.glsl"
#include "rauschen.glsl"
#include "sterne.glsl"
#include "himmelbild.glsl"
#include "schwarzkoerper.glsl"
#include "planet.glsl"
#include "stern.glsl"
#include "tonwert.glsl"

uniform float uTemp;      // @regler 2500 15000 5600 Temperatur in K
uniform float uKorona;    // @regler 0 3 1.1 Korona
uniform float uBogen;     // @regler 0 3 1.2 Protuberanzen
uniform float uHell;      // @regler 0.2 5 2.0 Helligkeit Oberfläche
uniform float uDrehung;   // @regler 0 0.2 0.015 Eigendrehung
uniform float uTempo;     // @regler 0 4 1.6 Brodeln
uniform vec4 uPlanet;     // Planet im Vordergrund: Ort (xyz) und Radius (w, 0 = keiner)
uniform float uSaat;      // @regler 0 50 7 Zufall
uniform float uExposure;  // @regler 0.2 4 1.05 Belichtung
uniform float uStars;     // @regler 0 4 0.8 Sterne im Hintergrund
uniform float uFoto;      // @regler 0 3 0.7 Himmelsfoto (0 = errechneter Himmel)
uniform float uFotoN;     // @regler -1.6 1.6 0.6 Foto: Neigung
uniform float uFotoW;     // @regler -3.14 3.14 1.2 Foto: Drehung
uniform float uFuelle;    // @regler 0 1 0.45 Foto: Sternfülle

// Protuberanzen: Bögen aus Gas, die über den Rand hinausragen. x = Höhe über dem Rand
// (in Sternradien), w = Winkel rund um den Rand, zeit = langsames Atmen.
float bogen(float x, float w, float zeit){
  float sum = 0.;
  for (int k = 0; k < 6; k++) {
    float fk = float(k);
    float h1 = hash12(vec2(fk * 7.3 + uSaat, 1.7)), h2 = hash12(vec2(fk * 3.1 + uSaat, 9.4)), h3 = hash12(vec2(fk * 5.9, uSaat + 4.2));
    float wo = h1 * 6.2832;                                   // wo am Rand
    float breit = .10 + .22 * h2;                             // halbe Breite (Bogenmaß)
    float hoch = (.06 + .34 * h3 * h3) * (.82 + .18 * sin(zeit * (.25 + h2 * .4) + h1 * 20.));
    float dw = atan(sin(w - wo), cos(w - wo)) / breit;        // −1 … 1 über den Bogen
    if (abs(dw) < 1.) {
      float schief = dw + (h1 - .5) * .7 * (1. - dw * dw);    // schief gewachsen, nicht spiegelgleich
      float scheitel = hoch * pow(max(1. - schief * schief, 0.), .75);   // die Bogenlinie
      float dicke = (.014 + .034 * h2) * (1.4 - .7 * x / max(hoch, .01));  // am Fuß dicker
      float linie = exp(-pow((x - scheitel) / max(dicke, .006), 2.));
      float schleier = smoothstep(scheitel, 0., x) * .3 * (1. - dw * dw);     // leuchtender Vorhang darunter
      float fuss = exp(-pow((1. - abs(dw)) / .2, 2.)) * exp(-x * 30.) * .6;   // helle Fußpunkte
      sum += (linie + schleier + fuss) * (.5 + .5 * h3);
    }
  }
  return sum;
}

void main(){
  vec3 v = kameraStrahl(gl_FragCoord.xy);
  vec3 o = uCamP;
  vec3 col;
  float fFoto = uHimmelDa * step(.001, uFoto);
  vec3 foto = himmelbildRuhig(himmelDrehen(v, uFotoN, uFotoW), uFuelle, 2.5) * uFoto * fFoto;   // außerhalb der Zweige holen
  vec2 ts = kugelSchnitt(o, v, 1.);
  float bq = dot(o, v);
  vec3 nq = o - v * bq;                       // dem Mittelpunkt nächster Punkt des Sehstrahls
  float dm = length(nq);
  float zeit = uTime * uTempo;
  if (ts.x < ts.y && ts.x > 0.) {
    vec3 n = normalize(o + v * ts.x);
    col = sternOberflaeche(dreheY(n, uTime * uDrehung), dot(n, -v), uTemp, zeit) * uHell;
  } else {
    col = sterne(v, uPix) * uStars + foto;
    if (bq < 0.) {
      vec3 w = nq / dm;
      col += sternKorona(dm, 1., w, uTemp, zeit) * uKorona;
      // Winkel rund um den Rand, gemessen im Bild (rechts/oben der Kamera)
      float wi = atan(dot(w, uCamU), dot(w, uCamR));
      // die Bögen sind keine sauberen Linien: Rauschen verbiegt und zerfasert sie
      float stoer = vnoise(vec3(wi * 7., dm * 11., zeit * .12)) - .5;
      float flacker = .55 + .9 * vnoise(vec3(wi * 23., dm * 30., zeit * .3));
      col += schwarzkoerper(uTemp * .62) * vec3(1.25, .7, .75)
           * bogen(dm - 1. + stoer * .05, wi + stoer * .07, zeit) * flacker * 1.5 * uBogen;
    }
  }
  // Planet im Vordergrund: eine dunkle Scheibe mit hauchdünnem Lichtrand
  if (uPlanet.w > .0005) {
    float tp = planetTreffer(o, v, 1e6, uPlanet);
    vec3 oc = o - uPlanet.xyz;
    float tc = -dot(oc, v);
    float pd = sqrt(max(dot(oc, oc) - tc * tc, 0.));
    if (tp > 0. && (tp < ts.x || ts.x > ts.y || ts.x < 0.)) {
      vec3 pn = normalize(o + v * tp - uPlanet.xyz);
      float rand = pow(1. - max(dot(pn, -v), 0.), 5.);
      col = schwarzkoerper(uTemp * .8) * rand * .35 + vec3(.004, .005, .008);
    } else if (tc > 0.) {
      col += schwarzkoerper(uTemp * .8) * exp(-max(pd - uPlanet.w, 0.) / uPlanet.w * 40.) * .25;   // Lufthülle im Gegenlicht
    }
  }
  col = tonwertGlut(col, uExposure, .2) + koernung(gl_FragCoord.xy);
  gl_FragColor = vec4(col, 1.) * uShow;
}
