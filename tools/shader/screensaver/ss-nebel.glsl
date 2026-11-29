// MUDE-Screensaver – Flug durch einen leuchtenden Nebel, in dem Sterne entstehen.
// Quelle; gebaut wird js/screensaver-szenen.js (tools/build-screensaver-szenen.mjs).
//
// Kein teures Durchrechnen des Raums: Der Nebel besteht aus wenigen Schleiern hintereinander.
// Jeder kommt aus der Ferne näher, wird dabei größer und zieht an der Kamera vorbei – das
// wirkt wie ein Flug. Wo Gas dicht ist, leuchtet es (außen blaugrün, in den Kernen rosa),
// dunkler Staub deckt ab und bekommt zur Lichtquelle hin einen glühenden Saum, und junge,
// blauweiße Sterne stehen im Gas. Eine helle Stelle in der Ferne (uQuelle) ist die eine
// klare Lichtquelle des Bildes.
//
// SZENE: Nebelflug – leuchtende Gasschleier, Staub mit Lichtsaum, junge Sterne.
// @kamera 1 0.1 0.3 1.6
// @schein 1.0 0.48
// @himmel milchstrasse
// @stufe NEBEL_LAGEN 2 5 3
#ifndef NEBEL_LAGEN
#define NEBEL_LAGEN 3
#endif

#include "kopf.glsl"
#include "rauschen.glsl"
#include "sterne.glsl"
#include "himmelbild.glsl"
#include "tonwert.glsl"

uniform float uFlug;      // @regler 0 3 0.35 Flug in die Tiefe (wächst langsam)
uniform vec3 uColA;       // @farbe 0.08 0.32 0.58 dünne Ränder
uniform vec3 uColB;       // @farbe 0.86 0.22 0.42 dichte Kerne
uniform vec3 uColC;       // @farbe 1.0 0.66 0.36 angestrahlter Staubrand
uniform vec2 uQuelle;     // Lichtquelle im Bild (in halben Bildhöhen)
uniform float uDichte;    // @regler 0 2 1 Gas
uniform float uStaub;     // @regler 0 2 1 Staub
uniform float uJung;      // @regler 0 3 1 junge Sterne
uniform float uSaat;      // @regler 0 50 9 Zufall
uniform float uExposure;  // @regler 0.2 4 1.3 Belichtung
uniform float uStars;     // @regler 0 4 1.0 Sterne
uniform float uFoto;      // @regler 0 3 0.7 Himmelsfoto (0 = errechneter Himmel)
uniform float uFotoN;     // @regler -1.6 1.6 0.4 Foto: Neigung
uniform float uFotoW;     // @regler -3.14 3.14 -2 Foto: Drehung
uniform float uFuelle;    // @regler 0 1 0.4 Foto: Sternfülle

void main(){
  vec3 v = kameraStrahl(gl_FragCoord.xy);
  float fFoto = uHimmelDa * step(.001, uFoto);
  vec3 col = sterne(v, uPix) * uStars
           + himmelbildRuhig(himmelDrehen(v, uFotoN, uFotoW), uFuelle, 2.5) * uFoto * fFoto;
  // Ort im Bild, quer zur Flugrichtung
  vec2 q = vec2(dot(v, uCamR), dot(v, uCamU)) / max(dot(v, uCamF), .2) * uFocal;
  float zurQuelle = length(q - uQuelle);
  float hell = exp(-zurQuelle * 1.1);                         // Licht der fernen Quelle
  col += mix(uColC, vec3(1.), .55) * (exp(-zurQuelle * zurQuelle * 34.) * 1.6 + hell * hell * .14);
  float N = float(NEBEL_LAGEN);
  float lauf = uFlug * N;
  // von hinten nach vorn: so deckt der nahe Staub den fernen Nebel ab
  for (int j = 0; j < NEBEL_LAGEN; j++) {
    float fj = float(j);
    float z = (fj + fract(lauf)) / N;                         // 0 = fern … 1 = an der Kamera vorbei
    float nr = mod(floor(lauf) - fj, 61.);                    // welcher Schleier (bleibt, während er näher kommt)
    float gr = 1. / (1.12 - z);                               // er wächst beim Näherkommen
    float da = smoothstep(0., .25, z) * (1. - smoothstep(.6, .93, z));
    vec3 hz = hash33(vec3(nr, 3.7, uSaat));
    vec2 qq = (q - uQuelle * .5) / gr;                        // der Flug geht auf die Lichtquelle zu
    vec2 ort = qq * .62 + (hz.xy - .5) * 37.;
    // Das Rauschen schräg durch den Raum schneiden (sonst sieht man in der Vergrößerung sein Gitter)
    vec3 p = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6) * (normalize(vec3(qq * .2, 1.)) * 3.1)
           + vec3((hz.xy - .5) * 37., nr * 1.31 + uSaat);
    vec3 w = vec3(vnoise(p * 1.7 + 3.1), vnoise(p.yzx * 1.7 + 7.7), vnoise(p.zxy * 1.7 + 1.3)) - .5;
    float n = fbm(p * 1.2 + w * 1.7);
    float faser = grat(p * 2.4 - w * 1.5 + 9.);
    float dichte = smoothstep(.3, .8, n) * uDichte;
    float kern = smoothstep(.55, .92, n * (.72 + .55 * faser));
    float sd = vnoise(p * 2.3 + w * 2.2 + 21.) * .62 + (1. - faser) * .38;
    float staub = smoothstep(.47, .64, sd) * uStaub;
    float saum = (smoothstep(.43, .475, sd) - smoothstep(.475, .54, sd)) * uStaub;   // Rand der Staubwolken
    // junge Sterne: je Zelle höchstens einer; ihr Licht endet sicher vor dem Zellenrand
    vec2 zp = ort * 1.9, zf = fract(zp) - .5;
    vec3 h = hash33(vec3(floor(zp), nr + 3.));
    vec2 so = zf - (h.xy - .5) * .36;
    float sr = length(so);
    float fenster = (1. - smoothstep(.2, .32, sr)) * step(.6, h.z) * (1. - smoothstep(.45, .8, z));
    float stern = fenster * (exp(-sr * sr * 1500.) * 5. + .0045 / (sr * sr + .0012)
                + (exp(-abs(so.x) * 90.) * exp(-abs(so.y) * 9.) + exp(-abs(so.y) * 90.) * exp(-abs(so.x) * 9.)) * .7);
    float beleuchtet = .95 + 1.5 * hell + fenster * exp(-sr * 9.) * 2.;
    vec3 e = mix(uColA, uColA.gbr, hz.z * .3) * dichte * (.9 + .6 * faser)
           + uColB * kern * (.8 + 1.5 * faser * faser)
           + mix(uColB, vec3(1.), .5) * kern * pow(faser, 4.) * .7;
    e = e * beleuchtet * (1. - .86 * staub)
      + uColC * saum * (.14 + 1.7 * hell * hell) * (.4 + dichte) * (1. - .7 * z)
      + vec3(.8, .9, 1.) * stern * uJung * (1. - .7 * staub);
    float deckt = clamp(staub * .86 + dichte * .22, 0., .96) * da;
    col = col * (1. - deckt) + e * da * mix(.6, 1.1, z);
  }
  col = tonwertGlut(col, uExposure, .12) + koernung(gl_FragCoord.xy);
  gl_FragColor = vec4(col, 1.) * uShow;
}
