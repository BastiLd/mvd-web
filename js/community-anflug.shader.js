/* ==========================================================================
   Community-Seite: die MUDE-Welt für den Anflug (Shader, 21.12.2026)

   Eigener Planet für den Abschnitt „Anflug auf die MUDE-Welt“ (js/community-anflug.js).
   Vorher stand dort ein unscharfes, gemaltes Video-Standbild; jetzt rechnet die
   Grafikkarte die Welt in jedem Bild neu – darum bleibt sie scharf, egal wie nah
   man herankommt:

     · Kontinente aus verbogenem Rauschen, Gebirge, Küsten mit Flachwasser,
       Wüsten, Wälder, Tundra und Eiskappen; je näher man kommt, desto mehr
       Einzelheiten werden dazugerechnet (Zahl der Rauschstufen hängt davon ab,
       wie groß ein Bildpunkt auf dem Boden ist – nichts flimmert, nichts wird matschig)
     · Meer mit Sonnenglanz, Wolken mit Schatten auf dem Boden
     · Lufthülle mit Streulicht (blauer Saum, orange Dämmerung, Sonnenaufgang am Horizont)
     · Nachtseite mit Stadtlichtern; am Ziel des Anflugs die große MUDE-Stadt mit dem
       roten Ring (dorthin führt danach das Video)
     · Sternenhimmel

   Benutzt die Hülle js/webgl-huelle.js (Auflösung regelt sich selbst, Leistungs-Zentrale,
   Schärfe bei hoher Pixeldichte). Die Kamera setzt js/community-anflug.js.
   Rauschen: Hash-Funktionen nach Dave Hoskins ("Hash without Sine", MIT-Lizenz).
   ========================================================================== */
(function (W) {
  "use strict";
  W.quellen = W.quellen || {};
  W.vorgaben = W.vorgaben || {};

  W.quellen["cm-anflug-welt"] = [
    "#ifdef GL_FRAGMENT_PRECISION_HIGH",
    "precision highp float;",
    "#else",
    "precision mediump float;",
    "#endif",
    "uniform vec2 uRes; uniform float uTime; uniform vec3 uCamP, uCamR, uCamU, uCamF;",
    "uniform float uFocal, uPix, uShow; uniform vec2 uCenter;",
    "uniform vec3 uL;          // Richtung zur Sonne",
    "uniform vec3 uZiel;       // Ort der MUDE-Stadt (auf dem Planeten, ungedreht)",
    "uniform float uDreh;      // Drehwinkel des Planeten",
    "uniform float uWolkDreh;  // Drehwinkel der Wolken",
    "uniform vec3 uLuft;       // Streukraft der Luft je Farbe (Blau stark = blauer Himmel)",
    "uniform float uBel;       // Belichtung",
    "uniform float uSterne;",
    "uniform float uStadt;     // Stärke der MUDE-Stadt",
    "uniform vec3 uRing;       // Farbe des Rings der Stadt",
    "uniform float uWolkAn;    // Wolken (1 = normal, 0 = keine; zum Prüfen)",

    "const float RA = 1.045;   // Außenrand der Lufthülle",
    "const float HR = .0085;   // Dicke der Luft (Rayleigh)",
    "const float HM = .0022;   // Dunst (Mie)",
    "const float SONNE = 22.;",

    "vec3 hash33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }",
    "float hash13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }",
    "float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }",
    // Gradienten-Rauschen (weicher als Wert-Rauschen, keine Kästchen)
    "float gn(vec3 p){",
    "  vec3 i = floor(p), f = fract(p);",
    "  vec3 u = f * f * f * (f * (f * 6. - 15.) + 10.);",
    "  #define G(o) dot(hash33(i + o) * 2. - 1., f - o)",
    "  return mix(mix(mix(G(vec3(0,0,0)), G(vec3(1,0,0)), u.x), mix(G(vec3(0,1,0)), G(vec3(1,1,0)), u.x), u.y),",
    "             mix(mix(G(vec3(0,0,1)), G(vec3(1,0,1)), u.x), mix(G(vec3(0,1,1)), G(vec3(1,1,1)), u.x), u.y), u.z);",
    "  #undef G",
    "}",
    "const mat3 DR = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64);",
    // fbm mit gleitender Zahl an Stufen n (die letzte wird weich eingeblendet)
    "float fbm(vec3 p, float n){",
    "  float a = .5, s = 0.;",
    "  for (int i = 0; i < 12; i++) {",
    "    float fi = float(i);",
    "    if (fi >= n) { break; }",
    "    s += a * clamp(n - fi, 0., 1.) * gn(p);",
    "    p = DR * p * 2.03 + 1.7; a *= .5;",
    "  }",
    "  return s;",
    "}",
    "float grat(vec3 p, float n){",
    "  float a = .5, s = 0., w = 1.;",
    "  for (int i = 0; i < 10; i++) {",
    "    float fi = float(i);",
    "    if (fi >= n) { break; }",
    "    float r = 1. - abs(gn(p) * 1.6);",
    "    r *= r; r *= w; w = clamp(r * 1.6, 0., 1.);",
    "    s += a * clamp(n - fi, 0., 1.) * r;",
    "    p = DR * p * 2.07 + 4.3; a *= .5;",
    "  }",
    "  return s;",
    "}",
    // Wie viele Stufen lohnen sich: Wellenlänge der Stufe soll größer als zwei Bildpunkte am Boden sein
    "float stufen(float fp, float f0, float mx){ return clamp(log2(1. / max(2.2 * fp * f0, 1e-6)), 0., mx); }",

    "vec3 dreheY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }",
    "vec2 kugel(vec3 o, vec3 d, float r){ float b = dot(o, d), c = dot(o, o) - r * r, h = b * b - c; if (h < 0.) { return vec2(1e9, -1e9); } h = sqrt(h); return vec2(-b - h, -b + h); }",

    // Weg des Sonnenlichts durch die Luft (Näherung, Chapman), mu = Sonnenhöhe am Ort
    "float weg(float mu, float h){",
    "  float muH = -sqrt(max(0., 1. - 1. / ((1. + h) * (1. + h))));",
    "  return 1. / (max(mu - muH, 0.) * 1.15 + .062);",
    "}",
    "float imLicht(float mu, float h){",
    "  float muH = -sqrt(max(0., 1. - 1. / ((1. + h) * (1. + h))));",
    "  return smoothstep(muH - .035, muH + .02, mu);",
    "}",
    "vec3 BM(){ return vec3(5.5); }",
    "vec3 sonnenLicht(vec3 p){",
    "  float h = max(length(p) - 1., 0.);",
    "  float mu = dot(normalize(p), uL);",
    "  float w = weg(mu, h);",
    "  return exp(-(uLuft * HR * exp(-h / HR) + BM() * HM * exp(-h / HM)) * w) * imLicht(mu, h);",
    "}",

    // Streulicht entlang des Blickstrahls; trans = was vom Hintergrund durchkommt
    "vec3 luft(vec3 o, vec3 d, float tmax, out vec3 trans){",
    "  trans = vec3(1.);",
    "  vec2 ta = kugel(o, d, RA);",
    "  if (ta.y < 0. || ta.x > ta.y) { return vec3(0.); }",
    "  float t0 = max(ta.x, 0.), t1 = min(ta.y, tmax);",
    "  if (t1 <= t0) { return vec3(0.); }",
    "  float dt = (t1 - t0) / 14.;",
    "  vec3 sR = vec3(0.), sM = vec3(0.); float oR = 0., oM = 0.;",
    "  for (int i = 0; i < 14; i++) {",
    "    float t = t0 + (float(i) + .5) * dt;",
    "    vec3 p = o + d * t;",
    "    float h = max(length(p) - 1., 0.);",
    "    float r = exp(-h / HR) * dt, m = exp(-h / HM) * dt;",
    "    oR += r * .5; oM += m * .5;",
    "    float mu = dot(p, uL) / (1. + h);",
    "    float w = weg(mu, h);",
    "    vec3 at = exp(-(uLuft * (oR + HR * exp(-h / HR) * w) + BM() * 1.1 * (oM + HM * exp(-h / HM) * w))) * imLicht(mu, h);",
    "    sR += r * at; sM += m * at;",
    "    oR += r * .5; oM += m * .5;",
    "  }",
    "  trans = exp(-(uLuft * oR + BM() * 1.1 * oM));",
    "  float c = dot(d, uL);",
    "  float pR = .0597 * (1. + c * c);",
    "  float g = .8, pM = .1194 * (1. - g * g) * (1. + c * c) / ((2. + g * g) * pow(1. + g * g - 2. * g * c, 1.5));",
    "  return SONNE * (sR * uLuft * pR + sM * BM() * pM);",
    "}",

    // Höhe des Bodens (über 0 = Land), dazu Feuchte und Gebirge
    "float boden(vec3 p, float fp, out float feucht, out float berg){",
    "  vec3 q = p * 1.55 + vec3(4.1, 11.3, 7.7);",
    "  vec3 w = vec3(gn(q * .8), gn(q * .8 + 5.2), gn(q * .8 + 9.7));",
    "  float k = fbm(q + w * .75, 5.) * 1.5 - .04;",
    "  feucht = fbm(p * 2.6 + w * .6 + 21., 3.);",
    "  float nb = stufen(fp, 1.55 * 7., 8.);",
    "  berg = grat(q * 7. + w * 2., nb);",
    "  float an = smoothstep(.0, .18, k);",
    "  float fein = fbm(q * 18., stufen(fp, 1.55 * 18., 6.));",
    "  return k + (berg - .3) * .16 * an + fein * .035;",
    "}",
    "float wolken(vec3 p, float fp, float mx){",
    "  vec3 q = p * 3.8 + vec3(31., 7., 2.);",
    "  vec3 w = vec3(gn(q * .5), gn(q * .5 + 4.), gn(q * .5 + 8.));",
    "  vec3 w2 = vec3(gn(q * 1.7 + w * 2.), gn(q * 1.7 + 14.), gn(q * 1.7 + 27.));",
    "  float n = fbm(q + w * 1.9 + w2 * .45, min(mx, stufen(fp, 3.8, 10.)));",
    "  float lat = abs(p.y);",
    // Wolkenbänder wie auf der Erde: dicht am Äquator und in den mittleren Breiten, klar bei 20–30 Grad
    "  float band = .07 * cos(lat * 10.5) - .02;",
    "  float dicht = smoothstep(.02, .36, n + band);",
    "  float schleier = smoothstep(-.04, .3, n + band) * .14;",
    "  return max(dicht, schleier);",
    "}",

    // Linien eines Rasters (Straßen) mit Kantenglättung: w = Breite, px = Bildpunkt (beides in Rasterzellen)
    "float raster(vec2 g, float w, float px){",
    "  vec2 f = abs(fract(g) - .5);",
    "  float d = min(f.x, f.y);",
    "  float l = 1. - smoothstep(w, w + px, d);",
    "  return mix(l, 2. * w, smoothstep(.15, .5, px));            // zu klein zum Zeichnen: Mittelwert",
    "}",
    // Die MUDE-Stadt: ein Lichtermeer mit Straßenrastern, breiten Achsen, Ringstraße und dem roten Ring
    "vec3 stadt(vec3 p, float fp){",
    "  float d = dot(p, uZiel);",
    "  if (d < .96) { return vec3(0.); }",
    "  vec3 a = abs(uZiel.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.);",
    "  vec3 e1 = normalize(cross(a, uZiel)), e2 = cross(uZiel, e1);",
    "  float R = .034;",
    "  vec2 x = vec2(dot(p, e1), dot(p, e2)) / R;",
    "  float r = length(x), an = atan(x.y, x.x);",
    "  float px = fp / R;",
    "  float kl = gn(vec3(x * 1.3, 4.)) * .5 + gn(vec3(x * 3.1, 9.)) * .25;",
    // Dichte: dichter Kern, ausfransende Vororte (Rand vom Rauschen zerrissen)
    "  float dichte = exp(-r * r * .5) * (.8 + kl) + .35 * exp(-r * r * .1) * smoothstep(-.05, .35, kl + gn(vec3(x * 6., 5.)) * .3);",
    // Viertel mit eigener Ausrichtung des Straßenrasters (nur schwach sichtbar)
    "  float dreh = gn(vec3(x * .35, 2.)) * 1.6;                     // Raster dreht sich weich von Viertel zu Viertel",
    "  vec2 xr = mat2(cos(dreh), -sin(dreh), sin(dreh), cos(dreh)) * x;",
    "  float s1 = raster(xr * 11., .03, px * 11.);",
    "  float s2 = raster(xr * 37., .05, px * 37.);",
    // einzelne Lichter: Funkeln auf zwei Größen, ungleichmäßig verteilt
    "  float f1 = smoothstep(.15, .6, gn(vec3(x * 55., 1.)) + kl * .3);",
    "  f1 = mix(f1, .3, smoothstep(.12, .45, px * 55.));",
    "  float f2 = smoothstep(.25, .7, gn(vec3(x * 150., 7.)));",
    "  f2 = mix(f2, .25, smoothstep(.12, .45, px * 150.));",
    // wenige breite Achsen vom Zentrum nach außen (heller, wie große Ausfallstraßen)
    "  float achse = 1. - smoothstep(.01 + px, .01 + 2. * px, abs(fract(an * 6. / 6.2832 + .5) - .5) * 6.2832 / 6. * r);",
    "  achse *= smoothstep(.06, .015, px) * smoothstep(.15, .4, r) * exp(-r * .9) * smoothstep(2.4, 1.2, r) * (.6 + .4 * gn(vec3(x * 8., 3.)));",
    "  vec3 warm = vec3(1., .6, .25), weiss = vec3(1., .84, .62);",
    "  float netz = s1 * .2 + s2 * .25;",
    "  // einzelne Viertel leuchten bunt (wie im Video danach): violett, türkis, rot",
    "  float vt = gn(vec3(x * .8, 11.));",
    "  vec3 farbe = mix(warm, vec3(.75, .4, 1.), smoothstep(.12, .35, vt) * .4);",
    "  farbe = mix(farbe, vec3(.35, .85, 1.), smoothstep(-.15, -.38, vt) * .35);",
    "  farbe = mix(warm, farbe, smoothstep(.3, .8, r) * smoothstep(.0, .4, f1));",
    "  vec3 c = farbe * dichte * (.06 + netz * f1 * 1.1 + f1 * .45 + f2 * .6) * 1.9;",
    "  c += weiss * achse * 1.3;",
    "  float ring = exp(-pow((r - .7) / max(.025, px * 1.2), 2.));",
    "  c += uRing * ring * 4. + uRing * exp(-pow((r - .7) / .2, 2.)) * .3;",
    "  c += weiss * (exp(-r * r * 120.) * 4. + exp(-r * r * 8.) * .4);",
    "  return c * smoothstep(.96, .985, d) * uStadt;",
    "}",

    "vec3 sterne(vec3 d){",
    "  vec3 c = vec3(0.);",
    "  for (int k = 0; k < 3; k++) {",
    "    float N = k == 0 ? 38. : (k == 1 ? 90. : 190.);",
    "    vec3 g = d * N, id = floor(g), h = hash33(id + float(k) * 7.1);",
    "    if (h.z > (k == 0 ? .35 : .55)) { continue; }",
    "    vec3 sp = id + .5 + (h - .5) * .6;",
    "    float rad = max(uPix * N * 1.1, .04);",
    "    float s = smoothstep(rad, 0., length(g - sp));",
    "    float br = pow(hash13(id * 1.9), 5.) * (k == 0 ? 5. : 1.6) + .12;",
    "    c += s * s * br * mix(vec3(1., .78, .6), vec3(.65, .78, 1.), h.x) * (.06 / rad);",
    "  }",
    "  return c * uSterne;",
    "}",

    "void main(){",
    "  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / (.5 * uRes.y) - uCenter;",
    "  vec3 d = normalize(uCamR * uv.x + uCamU * uv.y + uCamF * uFocal);",
    "  vec3 o = uCamP;",
    "  vec3 L = uL;",
    "  vec2 tp = kugel(o, d, 1.);",
    "  bool treff = tp.x < tp.y && tp.y > 0.;",
    "  float tHit = treff ? max(tp.x, 0.) : 1e9;",
    "  vec3 col;",

    // Himmel hinter allem: Sterne und die Sonne selbst
    "  float sv = max(dot(d, L), 0.);",
    "  vec3 himmel = sterne(d) + vec3(1., .94, .85) * (smoothstep(.99985, .99995, sv) * 80. + pow(sv, 2000.) * 8.);",

    // Weicher Rand der Kugel (kein Treppchen): Abstand des Strahls zum Rand in Bildpunkten
    "  float bq = -dot(o, d);",
    "  float dm = sqrt(max(dot(o, o) - bq * bq, 0.));",
    "  float randPx = (1. - dm) / max(uPix * max(bq, .01), 1e-5);",
    "  float deck = bq > 0. ? clamp(randPx + .5, 0., 1.) : (treff ? 1. : 0.);",
    "  if (deck > 0. && !treff) { tHit = bq; }",

    "  vec3 boden3 = vec3(0.);",
    "  if (deck > 0.) {",
    "    vec3 hp = o + d * tHit;",
    "    vec3 n = normalize(hp);",
    "    vec3 p = dreheY(n, -uDreh);                // Ort auf dem Planeten (dreht mit)",
    "    float fp = max(tHit * uPix, 1e-6);           // so groß ist ein Bildpunkt am Boden",
    "    float feucht, berg;",
    "    float e = boden(p, fp, feucht, berg);",
    "    float aa = max(fp * 6., .002);",
    "    float land = smoothstep(-aa, aa, e);",
    "    float lat = abs(p.y);",
    "    float eis = smoothstep(.955, .985, lat + e * .02 + feucht * .04 + gn(p * 14.) * .02);",
    // Farben des Bodens
    "    vec3 tief = vec3(.006, .026, .085), flach = vec3(.015, .12, .17);",
    "    vec3 meer = mix(tief, flach, smoothstep(-.12, -.005, e));",
    "    float warm = 1. - smoothstep(.15, .62, lat);",
    "    float trocken = smoothstep(.05, -.2, feucht) * smoothstep(.1, .35, lat + .2) * (1. - smoothstep(.45, .6, lat));",
    "    vec3 wald = vec3(.05, .1, .035), wiese = vec3(.11, .17, .05), wueste = vec3(.55, .37, .17), tundra = vec3(.2, .19, .16);",
    "    vec3 l = mix(wiese, wald, smoothstep(-.05, .2, feucht) * (.5 + .5 * warm));",
    "    l = mix(l, wueste, trocken);",
    "    l = mix(l, tundra, smoothstep(.55, .75, lat));",
    "    float fels = smoothstep(.6, .9, berg) * smoothstep(.15, .35, e);",
    "    l = mix(l, vec3(.26, .23, .2), fels * .8);",
    "    l = mix(l, vec3(.75, .78, .82), smoothstep(.8, 1., berg) * smoothstep(.42, .62, e + lat * .3) * (1. - warm * .8));",
    "    l *= .9 + .2 * berg;",
    "    vec3 alb = mix(meer, l, land);",
    "    alb = mix(alb, vec3(.55, .6, .66) * (.95 + .1 * gn(p * 30.)), eis);",

    // Licht: Sonne durch die Luft, Wolken und ihr Schatten
    "    vec3 sl = sonnenLicht(n * 1.0005);",
    "    float nl = dot(n, L);",
    "    vec3 Lt = normalize(L - n * nl + 1e-4);",
    "    vec3 pw = dreheY(n, -uWolkDreh);",
    "    float wk = wolken(pw, fp, 12.) * uWolkAn;",
    "    float ws = wolken(dreheY(normalize(n + Lt * .012), -uWolkDreh), fp * 4., 5.) * uWolkAn;",
    // Relief: ein zweiter Blick auf den Boden ein Stück zur Sonne hin (hell = Hang zur Sonne)
    "    float f2, b2;",
    "    float e2 = boden(dreheY(normalize(n + Lt * max(fp * 3., .0015)), -uDreh), fp, f2, b2);",
    "    float hang = clamp((e - e2) / max(fp * 3., .0015) * .02, -.6, .6) * land;",
    "    float diff = max(nl, 0.);",
    "    vec3 c = alb * sl * (diff * (1. + hang * 1.6) * (1. - ws * .6)) * SONNE * .3183;",
    "    c += alb * vec3(.25, .4, .8) * .25 * smoothstep(-.2, .3, nl);         // Himmelslicht",
    // Glanz auf dem Meer
    "    vec3 hv = normalize(L - d);",
    "    float fres = .02 + .98 * pow(1. - max(dot(n, -d), 0.), 5.);",
    "    float nh = max(dot(n, hv), 0.);",
    "    float glanz = pow(nh, 900.) * 9. + pow(nh, 120.) * .9 + pow(nh, 14.) * .06;          // Sonnenglanz: kleiner heller Kern, weicher Hof",
    "    c += (1. - land) * (1. - eis) * (1. - wk) * sl * glanz * (fres * 2. + .25) * diff;",
    // Wolken
    "    vec3 wc = vec3(.85, .87, .9) * sl * (smoothstep(-.05, .6, nl) * .9 + .08 * smoothstep(-.2, .1, nl)) * SONNE * .3183;",
    "    c = mix(c, wc, wk * .95);",
    // Nachtseite: Stadtlichter (nur an Land, gern an Küsten), dazu die MUDE-Stadt
    "    float nacht = smoothstep(.08, -.12, nl);",
    "    float ballung = smoothstep(.0, .4, fbm(p * 9. + 3., 4.) + smoothstep(.06, .0, e) * .3) * land * (1. - eis);",
    "    float fl = stufen(fp, 160., 4.);",
    "    float punkte = smoothstep(.25, .75, fbm(p * 160. + 7., fl) + .25) * smoothstep(1., 2.5, fl + 1.);",
    "    vec3 lichter = vec3(1., .62, .26) * ballung * (punkte * 1.3 + .12) * 1.1;",
    "    lichter += stadt(n, fp);                       // die Stadt liegt fest unter der Flugbahn",
    "    c += lichter * nacht * (1. - wk * .8);",
    "    boden3 = c;",
    "  }",
    "  col = mix(himmel, boden3, deck);",

    // Lufthülle darüber (bis zum Boden bzw. durch den ganzen Saum)
    "  vec3 tr;",
    "  vec3 sc = luft(o, d, deck > .5 ? tHit : 1e9, tr);",
    "  col = col * tr + sc;",

    // Tonwert, leichte Gamma-Anhebung, Körnung gegen Stufen
    "  col = 1. - exp(-col * uBel);",
    "  col = pow(col, vec3(.86));",
    "  col += (hash12(gl_FragCoord.xy + fract(uTime) * 91.) - .5) / 255.;",
    "  gl_FragColor = vec4(col, 1.) * uShow;",
    "}"
  ].join("\n");

  W.vorgaben["cm-anflug-welt"] = { uniforms: {}, kamera: [4, 0, 0, 2], schein: [0.6, 0.62] };
})(window.WeltraumShader = window.WeltraumShader || {});
