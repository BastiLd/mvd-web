// SZENE: Rotierendes Schwarzes Loch (Kerr) mit Scheibe. AUSBAUSTUFE – etwa 3–4× so teuer wie schwarzes-loch.glsl.
// @kamera 26 0.12 0.6 3.0
// @schein 0.7 0.6
// @himmel milchstrasse
// @stufe SCHRITTE 60 400 220
// @stufe SCHRITT_K 0.04 0.2 0.07
// @stufe SCHEIBE_LAGEN 1 3 3
#ifndef SCHRITTE
#define SCHRITTE 220
#endif
#ifndef SCHRITT_K
#define SCHRITT_K 0.07
#endif
#ifndef KERR_RAND
#define KERR_RAND 1.01
#endif
#define GRENZE 34.0
#define RAUS 12.0

#include "kopf.glsl"
#include "rauschen.glsl"
#include "sterne.glsl"
#include "himmelbild.glsl"
#include "schwarzkoerper.glsl"
#include "schwarzschild.glsl"
#include "kerr.glsl"
uniform float uDoppler;   // @regler 0 1 1 Doppler-Effekt (0 = beide Seiten gleich hell)
#define SCHEIBE_DOPPLER uDoppler
uniform float uRinge;     // @regler 0 1 0.85 Feine Ringe in der Scheibe
#define SCHEIBE_RINGE uRinge
#include "scheibe.glsl"
#include "tonwert.glsl"

uniform float uSpin;      // @regler 0 0.998 0.9 Drehung des Lochs (0 = keine)
uniform float uTemp;      // @regler 0 12000 4500 Temperatur in K (0 = die zwei Farben)
uniform vec3 uColA;       // @farbe 1.0 0.07 0.02 Scheibe Grundfarbe
uniform vec3 uColB;       // @farbe 1.0 0.40 0.10 Scheibe heiße Farbe
uniform float uDisc;      // @regler 0 30 9 Helligkeit Scheibe (mit Temperatur 12–20: gleißender Kern wie im Vorbild)
uniform float uDicke;     // @regler 0 1.5 0.3 Dicke der Scheibe
uniform float uHaze;      // @regler 0 2 0.3 Dunst
uniform float uExposure;  // @regler 0.2 4 1.5 Belichtung
uniform float uGlut;      // @regler 0 1 0.3 Helles wird weiß
uniform float uStars;     // @regler 0 4 1.3 Sterne
uniform vec3 uSky;        // @farbe 0.03 0.03 0.05 Milchstraße
uniform float uFoto;      // @regler 0 3 1 Himmelsfoto (0 = errechneter Himmel)
uniform float uFotoN;     // @regler -1.6 1.6 0.6 Foto: Neigung
uniform float uFotoW;     // @regler -3.14 3.14 -2.4 Foto: Drehung
uniform float uFuelle;    // @regler 0 1 0.4 Foto: Sternfülle (0 = nur die hellsten, 1 = alle, körnig)

void main(){
  vec3 v = kameraStrahl(gl_FragCoord.xy);
  vec3 x = uCamP;
  vec3 col = vec3(0.);
  float T = 1.;
  float nKreuz = 0.;
  float rMin = 1e9;        // dichteste Annäherung an das Loch
  float a = uSpin * .5 * KERR_SINN;
  float rh = kerrHorizont(a);
  float rin = kerrIsco(uSpin);
  bool heiss = uTemp > 1.;
  vec3 fDunst = heiss ? schwarzkoerper(uTemp * .5) * .6 : mix(uColA, uColB, .12);

  if (slGrenzkugel(x, v, GRENZE)) {
    vec3 p = v;
    float E = kerrEnergie(x, p, a);
    float streu = .08 + .92 * hash12(gl_FragCoord.xy);
    for (int i = 0; i < SCHRITTE; i++) {
      float r = kerrR(x, a);
      rMin = min(rMin, r);
      if (r < rh * KERR_RAND) { T = 0.; break; }
      if (dot(x, x) > GRENZE * GRENZE * 1.02 && dot(x, p) > 0.) { break; }
      vec3 xa = x;
      kerrSchritt(x, p, E, a, kerrSchrittweite(r, rh, SCHRITT_K) * (i == 0 ? streu : 1.));
      vec3 sd = x - xa;
      col += T * fDunst * dunst((xa + x) * .5) * length(sd) * uHaze;
      if (uDisc > .001 && xa.y * x.y < 0.) {      // Helligkeit 0 = gar keine Scheibe (sonst deckte sie unsichtbar den Himmel ab)
        vec3 hp = mix(xa, x, xa.y / (xa.y - x.y));
        vec4 d = scheibeDick(hp, normalize(sd), uTime, rin, RAUS, uColA, uColB, uTemp, uDisc, uDicke);
        d.rgb *= 1. / (1. + max(nKreuz - 1., 0.) * 1.6);
        nKreuz += 1.;
        col += T * d.rgb;
        T *= 1. - d.a;
        if (T < .003) { break; }
      }
    }
    v = p;                 // Endrichtung = Impuls (weit draußen gleich der Flugrichtung)
    // Wer nach allen Schritten noch am Loch kreist, gilt als verschluckt (sonst fleckiger Schattenrand).
    if (dot(x, x) < 16.) { T = 0.; }
  }
  vec3 d = normalize(v);
  float nah = 1. - smoothstep(2., 7., rMin);      // dicht am Loch vergrößert die Linse: dort die scharfen errechneten Sterne
  vec3 foto = himmelbildRuhig(himmelDrehen(d, uFotoN, uFotoW), uFuelle * (1. - nah), 2.5);    // außerhalb aller Zweige holen
  if (T > .003) {
    float f = uHimmelDa * step(.001, uFoto);
    vec3 st = sterne(d, uPix) * uStars;               // nur EINMAL aufrufen (Übersetzungszeit)
    vec3 c = vec3(0.);
    if (f < .999) {
      float ms = milchstrasse(d, vec3(.31, .52, .79));
      c = st * (.5 + 1.7 * ms) + uSky * ms;
    }
    if (f > .001) { c = mix(c, foto * uFoto + st * (1. + .8 * nah), f); }
    col += T * c;
  }
  col = tonwertGlut(col, uExposure, uGlut) + koernung(gl_FragCoord.xy);
  gl_FragColor = vec4(col, 1.) * uShow;
}
