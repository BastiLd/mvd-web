// MUDE-Screensaver – eine Spiralgalaxie von schräg oben, dahinter ein Galaxienhaufen.
// Quelle; gebaut wird js/screensaver-szenen.js (tools/build-screensaver-szenen.mjs).
//
// Die Scheibe besteht aus wenigen dünnen Lagen übereinander (oben Sterne, in der Mitte
// zusätzlich Staub, unten wieder Sterne). Der Sehstrahl trifft sie von vorn nach hinten:
// Sterne VOR dem Staub leuchten frei, Sterne dahinter werden abgedunkelt – so entstehen
// die dunklen Staubbahnen an der Innenseite der Arme, ohne den Raum schrittweise
// durchzurechnen. Der Kern ist eine weiche Kugel aus alten, gelben Sternen.
//
// SZENE: Spiralgalaxie von schräg oben mit Staubbahnen und hellem Kern, Galaxienhaufen in der Ferne.
// @kamera 3.3 0.62 0.6 2.6
// @schein 0.9 0.5
// @stufe GAL_LAGEN 3 7 5
#ifndef GAL_LAGEN
#define GAL_LAGEN 5
#endif

#include "kopf.glsl"
#include "rauschen.glsl"
#include "sterne.glsl"
#include "tonwert.glsl"

uniform float uArme;      // @regler 2 4 2 Zahl der Arme
uniform float uWindung;   // @regler 1.2 5 2.6 Windung der Arme
uniform float uDreh;      // @regler 0 6.28 0 Drehung
uniform vec3 uKern;       // @farbe 1.0 0.84 0.6 Kern (alte Sterne)
uniform vec3 uArmFarbe;   // @farbe 0.4 0.6 1.0 Arme (junge Sterne)
uniform vec3 uGas;        // @farbe 1.0 0.22 0.42 Sternentstehung (leuchtendes Gas)
uniform float uStaub;     // @regler 0 3 1.2 Staubbahnen
uniform float uHaufen;    // @regler 0 3 1 Galaxienhaufen in der Ferne
uniform vec3 uHaufenOrt;  // Richtung, in der der Haufen am Himmel steht
uniform float uSaat;      // @regler 0 50 5 Zufall
uniform float uExposure;  // @regler 0.2 4 1.25 Belichtung
uniform float uStars;     // @regler 0 4 0.8 Sterne im Vordergrund

// Ferne Galaxien: kleine, verschieden geneigte Lichtflecken. Die meisten stehen dicht
// beieinander (der Haufen), einige einzeln am Himmel.
vec3 ferneGalaxien(vec3 d){
  vec3 col = vec3(0.);
  vec3 mitte = normalize(uHaufenOrt + vec3(0., 1e-4, 0.));
  float nah = dot(d, mitte);
  if (nah > .55) {                                              // nur in dieser Himmelsgegend rechnen
    for (int k = 0; k < 20; k++) {
      float fk = float(k);
      vec3 h = hash33(vec3(fk * 1.37 + 2., uSaat, 4.1));
      vec3 h2 = hash33(vec3(fk * 2.11 + 5., 7.3, uSaat));
      float streu = k < 14 ? .15 : .42;
      vec3 c = normalize(mitte + (h - .5) * streu * 2.);        // Ort am Himmel
      vec3 q = d - c * dot(d, c);                               // Versatz quer zur Blickrichtung
      vec3 lang = normalize(cross(c, h2 - .5 + vec3(.013)));
      float a = dot(q, lang), b = length(q - lang * a);
      float gr = .005 + .019 * h2.x * h2.x;
      float flach = .25 + .75 * h2.y;                           // von der Kante oder von oben gesehen
      float e = (a * a + b * b / (flach * flach)) / (gr * gr);
      vec3 farbe = mix(vec3(1., .8, .58), vec3(.68, .8, 1.), step(.55, h2.z));
      col += farbe * (exp(-e * .8) * .42 + exp(-e * 6.) * 1.1) * (.35 + .65 * h.x);
    }
    col *= smoothstep(.55, .62, nah);
    col += vec3(.5, .56, .85) * exp(-(1. - nah) * 70.) * .035;  // schwaches Licht zwischen ihnen
  }
  return col * uHaufen;
}

void main(){
  vec3 v = kameraStrahl(gl_FragCoord.xy);
  vec3 o = uCamP;
  vec3 col = sterne(v, uPix) * uStars + ferneGalaxien(v);

  vec3 licht = vec3(0.);
  vec3 T = vec3(1.);
  float weg = min(1. / max(abs(v.y), .001), 6.);        // schräger Blick = längerer Weg durch die Scheibe
  const float HS = .045;                                 // halbe Dicke der Sternschicht
  float N = float(GAL_LAGEN);
  float cd = cos(uDreh), sd = sin(uDreh);
  if (abs(v.y) > 1e-4) {
    for (int i = 0; i < GAL_LAGEN; i++) {
      float s = 1. - 2. * (float(i) + .5) / N;           // 1 = vorderste Lage … −1 = hinterste
      float t = (-sign(v.y) * HS * s - o.y) / v.y;
      if (t > 0.) {
        vec3 p = o + v * t;
        vec2 g = vec2(cd * p.x + sd * p.z, -sd * p.x + cd * p.z);     // dreht sich mit der Galaxie
        float r = length(g);
        if (r < 2.5) {
          float lr = log(r + .05);
          float phase = uArme * (atan(g.y, g.x) - uWindung * lr);
          float n1 = vnoise(vec3(g * 4.5, uSaat));                    // große Flecken
          float n2 = vnoise(vec3(g * 15., uSaat + 9.));               // feine Flecken
          float n3 = vnoise(vec3(phase * .9, lr * 7., uSaat + 3.));   // Streifen entlang der Arme
          float welle = phase + (n1 - .5) * 1.7;
          float arm = pow(.5 + .5 * cos(welle), 3.);
          float neben = pow(.5 + .5 * cos(welle * 2. + 1.3), 2.) * .22;         // schwache Nebenarme
          float rand = 1. - smoothstep(1.5, 2.3, r + (n1 - .5) * .55);
          float scheibe = exp(-r * 1.25) * rand;
          float innen = smoothstep(.1, .38, r);
          float wS = exp(-s * s * 2.2), wD = exp(-s * s * 4.);
          float knoten = smoothstep(.8, .97, n2) * smoothstep(.3, .65, n3) * arm * arm;       // kleine, dichte Stellen auf dem Armkamm
          vec3 e = uKern * (exp(-r * 5.5) * 1.5 + scheibe * .45)                               // alte Sterne: glatt, warm
                 + uArmFarbe * (arm + neben) * scheibe * (.25 + 1.6 * n2 * n2) * innen * 3.1     // junge Sterne
                 + mix(uGas, vec3(1.), .25) * knoten * scheibe * innen * 11.;                    // Sternentstehung
          float staub = pow(.5 + .5 * cos(welle + 1.1), 5.) * (.2 + 1.6 * n3) * (.4 + 1.1 * n2)
                      * exp(-r * .5) * rand * innen;
          licht += T * e * wS * weg / N * 1.35;
          T *= exp(-staub * wD * weg / N * uStaub * 8. * vec3(.75, 1., 1.35));                 // Staub schluckt Blau stärker: die Bahnen werden braun
        }
      }
    }
  }
  // der Kern: eine weiche Kugel, die über die Scheibe hinausragt
  float bq = dot(o, v);
  float dm = length(o - v * bq);
  licht += uKern * (exp(-dm * dm * 34.) * 2.4 + exp(-dm * 8.) * .3) * step(bq, 0.) * mix(vec3(1.), T, .3);
  col = col * T + licht;
  col = tonwertGlut(col, uExposure, .15) + koernung(gl_FragCoord.xy);
  gl_FragColor = vec4(col, 1.) * uShow;
}
