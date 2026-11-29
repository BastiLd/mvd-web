// MUDE-Screensaver – Planet aus der Nähe.
// Quelle; gebaut wird js/screensaver-szenen.js (tools/build-screensaver-szenen.mjs).
//
// Ausbau der Skill-Szene planet-nah: zwei Wolkenschichten mit Schatten auf dem Boden,
// Streulicht-Saum der Lufthülle (blau, zur Sonne hin orange – der Sonnenaufgang über dem
// Horizont), Stadtlichter auf der Nachtseite, Ringe mit Schatten in beide Richtungen,
// zwei Monde, die Sonne selbst – und auf Wunsch ein Zeichen auf der Oberfläche (uLogo).
//
// SZENE: Planet nah – Wolkenschichten, Lufthülle, Stadtlichter, Ringe, Monde, Sonne.
// @kamera 3.4 0.2 0.8 2.2
// @schein 0.7 0.55
// @himmel milchstrasse

#include "kopf.glsl"
#include "rauschen.glsl"
#include "sterne.glsl"
#include "himmelbild.glsl"
#include "planet.glsl"
#include "tonwert.glsl"

uniform float uGas;       // @regler 0 1 0 Art (0 = Gestein, 1 = Gasriese)
uniform vec3 uColA;       // @farbe 0.30 0.36 0.16 Land / Gas-Band 1
uniform vec3 uColB;       // @farbe 0.03 0.12 0.32 Meer / Gas-Band 2
uniform vec3 uLuft;       // @farbe 0.30 0.55 1.00 Lufthülle
uniform float uWolken;    // @regler 0 1 0.75 Wolken
uniform float uSonne;     // @regler -3.14 3.14 0.9 Sonne: Winkel
uniform float uSonneH;    // @regler -1 1 0.25 Sonne: Höhe
uniform float uSonneHell; // @regler 0 3 1 Sonne: Scheibe und Strahlen
uniform float uDrehung;   // @regler 0 0.3 0.02 Eigendrehung
uniform float uRinge;     // @regler 0 1 0 Ringe
uniform float uStadt;     // @regler 0 2 1 Stadtlichter
uniform vec4 uMond;       // erster Mond: Ort (xyz) und Radius (w, 0 = keiner)
uniform vec4 uMond2;      // zweiter Mond
uniform float uSaat;      // @regler 0 50 4 Zufall (anderer Planet)
uniform float uExposure;  // @regler 0.2 4 1.5 Belichtung
uniform float uStars;     // @regler 0 4 1 Sterne
uniform float uFoto;      // @regler 0 3 1.1 Himmelsfoto (0 = errechneter Himmel)
uniform float uFotoN;     // @regler -1.6 1.6 0.6 Foto: Neigung
uniform float uFotoW;     // @regler -3.14 3.14 1.2 Foto: Drehung
uniform float uFuelle;    // @regler 0 1 0.45 Foto: Sternfülle
uniform sampler2D uLogo;  // ein Zeichen auf der Oberfläche (MUDE-Erde)
uniform float uLogoAn;    // @regler 0 1 0 Zeichen zeigen

// Dichte der Ringe im Abstand rr von der Achse (0 außerhalb)
float ringDichte(float rr){
  float baender = vnoise(vec3(rr * 23., 1., uSaat)) * .6 + vnoise(vec3(rr * 71., 5., uSaat)) * .4;
  float luecke = smoothstep(.0, .04, abs(rr - 1.95) - .03);
  return smoothstep(1.35, 1.5, rr) * (1. - smoothstep(2.3, 2.45, rr)) * (.25 + .75 * baender) * luecke * uRinge;
}

void main(){
  vec3 v = kameraStrahl(gl_FragCoord.xy);
  vec3 o = uCamP;
  vec3 L = normalize(vec3(cos(uSonne), uSonneH, sin(uSonne)));
  float fFoto = uHimmelDa * step(.001, uFoto);
  vec3 col = sterne(v, uPix) * uStars
           + himmelbildRuhig(himmelDrehen(v, uFotoN, uFotoW), uFuelle, 2.5) * uFoto * fFoto;
  vec2 ts = kugelSchnitt(o, v, 1.);
  float tPlanet = ts.x < ts.y && ts.x > 0. ? ts.x : 1e9;

  // Ort auf der Kugel schon hier bestimmen: Das Zeichen wird AUSSERHALB aller Zweige geholt
  vec3 hp0 = o + v * (tPlanet < 1e8 ? tPlanet : 0.);
  vec3 n0 = normalize(hp0);
  vec3 ns0 = dreheY(n0, uTime * uDrehung);
  // (das Zeichen liegt etwas nördlich des Äquators, 1,2 Bogenmaß breit)
  vec2 luv = vec2(.5 - atan(ns0.z, ns0.x) / 1.2, .5 - (asin(clamp(ns0.y, -1., 1.)) - .2) / .6);
  vec4 logo = texture2D(uLogo, clamp(luv, 0., 1.)) * step(abs(luv.x - .5), .5) * step(abs(luv.y - .5), .5) * uLogoAn * step(0., ns0.x);

  // ---- Die Sonne: Scheibe, gleißender Hof, weiter Schein ----
  float sv = max(dot(v, L), 0.);
  vec3 sonnenFarbe = vec3(1., .93, .82);
  vec3 sonne = sonnenFarbe * (smoothstep(.99985, .99996, sv) * 60. + pow(sv, 900.) * 6. + pow(sv, 60.) * .5 + pow(sv, 8.) * .08) * uSonneHell;

  // ---- Schein der Lufthülle knapp außerhalb des Rands ----
  float bq = dot(o, v);
  float dm = sqrt(max(dot(o, o) - bq * bq, 0.));
  vec3 nq = normalize(o - v * bq);
  float tag = smoothstep(-.35, .5, dot(nq, L));
  float hoehe = max(dm - 1., 0.);
  if (tPlanet > 1e8) {
    col += sonne;
    if (bq < 0.) {
      // blauer Saum; dort, wo die Sonne dicht hinter dem Rand steht, glüht er orange und weiß auf
      // Schichten wie beim echten Sonnenaufgang: dicht am Boden rot-orange (das Licht läuft
      // lange durch die Luft), darüber gelb, ganz außen das Blau der Lufthülle
      float zurSonne = pow(sv, 10.);
      vec3 unten = mix(uLuft, vec3(1., .4, .1), zurSonne * .92);
      vec3 oben = mix(uLuft, mix(vec3(1., .82, .55), uLuft, .4), zurSonne);
      vec3 saum = mix(unten, oben, smoothstep(0., .05, hoehe)) * (1. + zurSonne * 1.4 * uSonneHell);
      col += saum * exp(-hoehe * 30.) * (tag + zurSonne * 1.2) * .95;
      col += uLuft * exp(-hoehe * 9.) * (tag * .12 + zurSonne * .22);
    }
  }

  if (tPlanet < 1e8) {
    vec3 hp = hp0, n = n0, ns = ns0;
    float nl = dot(n, L);
    float diff = smoothstep(-.08, .55, nl);
    float wasser = 0.;
    vec3 fest = planetGestein(ns, uColA, uColB, uSaat, wasser);
    vec3 gas = planetGas(ns, uColA, uColB, uSaat);
    float istGas = step(.5, uGas);
    vec3 surf = mix(fest, gas, istGas);
    float land = (1. - wasser) * (1. - istGas);
    wasser *= 1. - istGas;

    // Relief: Berge und Täler werfen Licht und Schatten (vorher wirkte der Boden flach).
    // Steigung aus vier billigen Rauschwerten, zurückgedreht in die Welt (der Planet dreht sich).
    // Zwei Größen übereinander (Gebirgszüge und Hügel), damit kein Raster sichtbar wird.
    float re = .004;
    vec3 rq = ns * 9. + uSaat;
    float h0 = 0.;
    vec3 hd = vec3(0.);
    for (int a = 0; a < 4; a++) {
      vec3 dq = a == 1 ? vec3(re, 0., 0.) : (a == 2 ? vec3(0., re, 0.) : (a == 3 ? vec3(0., 0., re) : vec3(0.)));
      float hh = vnoise(rq + dq * 9.) * .65 + vnoise(rq * 2.7 + dq * 24.3 + 7.) * .35;
      if (a == 0) { h0 = hh; } else if (a == 1) { hd.x = hh; } else if (a == 2) { hd.y = hh; } else { hd.z = hh; }
    }
    vec3 grad = (hd - h0) / re;
    grad = dreheY(grad, -uTime * uDrehung);
    vec3 nb = normalize(n - (grad - n * dot(grad, n)) * .0045);
    diff = mix(diff, smoothstep(-.08, .55, dot(nb, L)), land * smoothstep(-.1, .25, nl));

    // Wolken in zwei Schichten und der Schatten der unteren auf dem Boden.
    // (eine Schleife statt drei Aufrufen: so steht das Rauschen nur einmal im Shader)
    vec3 zurSonneFlach = normalize(L - n * nl + vec3(1e-4));
    float tief = 0., hoch = 0., schatten = 0.;
    for (int k = 0; k < 3; k++) {
      vec3 q = k == 0 ? dreheY(n, uTime * uDrehung * 1.3)
             : (k == 1 ? dreheY(normalize(n + zurSonneFlach * .035), uTime * uDrehung * 1.3)
                       : dreheY(n, uTime * uDrehung * 1.9 + 2.) * 1.7);
      float w = planetWolken(q, uSaat + (k == 2 ? 13. : 0.));
      if (k == 0) { tief = w; } else if (k == 1) { schatten = w; } else { hoch = w; }
    }
    float wolkenAn = uWolken * (1. - istGas);
    tief *= wolkenAn; schatten *= wolkenAn; hoch *= wolkenAn * .45;

    // Schatten der Ringe auf dem Planeten
    float ringSchatten = 0.;
    if (uRinge > .01 && abs(L.y) > 1e-3) {
      float tr = -hp.y / L.y;
      if (tr > 0.) { ringSchatten = ringDichte(length((hp + L * tr).xz)) * .8; }
    }

    vec3 c = surf * diff * (1. - schatten * .55 * (1. - tief)) * (1. - ringSchatten);
    vec3 hv = normalize(L - v);
    c += wasser * (1. - tief) * pow(max(dot(n, hv), 0.), 55.) * .7 * diff;           // Sonnenglanz auf dem Meer (weich, kein Spiegel)
    c *= mix(1., .82 + .36 * h0, land);                                                // Täler etwas dunkler, Höhen heller
    c = mix(c, vec3(.95, .96, 1.) * diff * (1. - ringSchatten * .7), tief * .92);     // untere Wolken
    c = mix(c, vec3(1.) * diff, hoch);                                                // hohe Schleier
    c = mix(c, logo.rgb * (.2 + diff) * vec3(.96, .97, 1.), logo.a * .9 * (1. - tief * .75));   // das Zeichen (liegt unter den Wolken)

    // Nachtseite: Städte leuchten entlang der Küsten und in Ballungsräumen
    float nacht = smoothstep(.1, -.16, nl);
    float ballung = smoothstep(.46, .7, vnoise(ns * 7. + uSaat * 1.3)) * land;
    float lichter = smoothstep(.62, .95, vnoise(ns * 150. + uSaat)) * (.5 + .5 * vnoise(ns * 60. + 9.));
    c += vec3(1., .74, .36) * lichter * ballung * nacht * (1. - tief * .85) * 2.2 * uStadt;
    c += logo.rgb * logo.a * nacht * .5;

    float rim = pow(1. - max(dot(n, -v), 0.), 2.6);
    c *= .72 + .28 * max(dot(n, -v), 0.);                                              // Randverdunklung: die Kugel wirkt rund
    c += uLuft * rim * diff * .5;                                                      // Lufthülle am Rand – nur auf der Tagseite, kein Glasschimmer
    c = mix(c, c * mix(vec3(1.), uLuft, .35) + vec3(.5, .22, .08) * rim * .5, smoothstep(.0, .5, diff) * (1. - diff));   // Dämmerung
    col = c;
  }

  // ---- Monde (gerade Strahlen, einfache Oberfläche) ----
  float tNah = tPlanet;
  vec4 treffer = vec4(0.);
  for (int m = 0; m < 2; m++) {
    vec4 s = m == 0 ? uMond : uMond2;
    if (s.w > .0005) {
      float tm = planetTreffer(o, v, tNah, s);
      if (tm > 0.) { tNah = tm; treffer = s; }
    }
  }
  if (treffer.w > 0.) {
    vec3 mp = o + v * tNah;
    // steht der Mond im Schatten des Planeten?
    vec2 sch = kugelSchnitt(mp, L, 1.);
    float licht = sch.x < sch.y && sch.y > 0. ? .03 : 1.;
    col = planetEinfach(mp, v, treffer, vec3(.62, .6, .58), treffer.xyz + L * 100., vec3(1., .97, .92) * licht);
  }

  // ---- Ringe in der Ebene y = 0 ----
  if (uRinge > .01 && abs(v.y) > 1e-4) {
    float tr2 = -o.y / v.y;
    if (tr2 > 0. && tr2 < tNah) {
      vec3 rp = o + v * tr2;
      float rr = length(rp.xz);
      if (rr > 1.35 && rr < 2.45) {
        float dichte = ringDichte(rr);
        vec2 sch2 = kugelSchnitt(rp, L, 1.);                       // Schatten des Planeten auf den Ringen
        float licht2 = sch2.x < sch2.y && sch2.y > 0. ? .04 : 1.;
        float durch = .55 + .45 * abs(dot(v, L));                  // im Gegenlicht leuchten sie durch
        vec3 rc = mix(uColA, vec3(.86, .8, .7), .62) * (.5 + .6 * dichte) * licht2 * durch;
        col = mix(col, rc, clamp(dichte, 0., .93));
      }
    }
  }
  col = tonwert(col, uExposure) + koernung(gl_FragCoord.xy);
  gl_FragColor = vec4(col, 1.) * uShow;
}
