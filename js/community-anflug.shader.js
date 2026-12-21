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
    "uniform vec3 uFlug;       // Flugrichtung über der Stadt (zeigt im Bild nach vorne/oben)",
    "uniform float uRS;        // Radius des roten Rings (in Planetenradien)",
    "uniform float uNah;       // 0 = fern … 1 = ganz nah (Wolken über der Stadt, Turm)",
    "uniform float uWolkR;     // Abstand der Stadt-Wolken vom Mittelpunkt (Planetenradius = 1)",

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
    // Eine Linie der Breite w im Abstand d; ist sie schmaler als ein Bildpunkt, wird sie entsprechend schwächer (kein Flimmern, kein Aufblähen)
    "float strich(float d, float w, float px){ return (1. - smoothstep(w, w + px, d)) * min(1., 2. * w / max(px, 1e-6)); }",
    // Ort auf dem Planeten → Stadtkoordinaten (Einheit = Radius des roten Rings; y zeigt in Flugrichtung = im Bild nach oben, x nach rechts)
    "vec2 stadtXY(vec3 p){",
    "  vec3 e2 = normalize(uFlug - uZiel * dot(uFlug, uZiel));",
    "  vec3 e1 = cross(e2, uZiel);",
    "  return vec2(dot(p, e1), dot(p, e2)) / uRS;",
    "}",
    // farbige Bezirke wie in den Videobildern danach (Lage in Ring-Radien)
    "float bezirk(vec2 x, vec2 c, vec2 r, float n){ vec2 q = (x - c) / r; return smoothstep(1.15, .55, length(q) + n * .35); }",
    // Die MUDE-Stadt (21.12.2026 neu, nach dem Vorbild der Videobilder f036 ff.): goldenes Lichtermeer aus Häuserblöcken,
    // Prachtstraße in Flugrichtung, Strahlen-Straßen vom Zentrum, Ringstraßen, der rote Ring, bunte Bezirke, zwei Flüsse
    "vec3 stadt(vec3 p, float fp){",
    "  float d = dot(p, uZiel);",
    "  if (d < 1. - 300. * uRS * uRS) { return vec3(0.); }          // weiter als ~24 Ring-Radien: keine Stadt mehr",
    "  vec2 x = stadtXY(p);",
    "  float r = length(x), an = atan(x.x, x.y);",
    "  float px = fp / uRS;",
    "  float n1 = gn(vec3(x * .45, 3.)), n2 = gn(vec3(x * 1.3, 8.));",
    // Bebauung: dichter Kern bis etwa 6 Ring-Radien, dann ausfransende Vororte
    "  float dichte = smoothstep(8., 3., r + n1 * 2.5) + .3 * smoothstep(20., 7., r + n1 * 5.);",
    // Flüsse (links und rechts vorne, geschwungen)
    "  float fl1 = abs(x.x + 2.25 + sin(x.y * .75 + 1.) * .45 + n2 * .22);",
    "  float fl2 = abs(x.x - 1.25 + (x.y + .8) * .62 - sin(x.y * 1.2) * .25 - n2 * .2);",
    "  float wasser = max(strich(fl1, .1 + n1 * .04, px), strich(fl2, .08 + n1 * .03, px) * smoothstep(1.5, -.5, x.y));",
    // Häuserblöcke: Raster aus Blöcken (1/5 Ring-Radius), jeder Block eigene Helligkeit, dazwischen helle Gassen
    // das Raster ist leicht verbogen (keine Schachbrett-Stadt)
    "  vec2 xw = x + vec2(n2, gn(vec3(x * 1.3, 12.))) * .09;",
    "  vec2 g = xw * 5.;",
    "  float hb = hash12(floor(g) + 17.);",
    "  float gasse = raster(g, .06, px * 5.) * smoothstep(-.15, .25, gn(vec3(floor(g * .5) * 1.7, 31.)) + .1);   // nicht jede Gasse leuchtet",
    "  float gasse2 = raster(xw * 17. + .3, .07, px * 17.);",
    "  float funkel = smoothstep(.08, .42, gn(vec3(x * 46., 1.)) + hb * .25 - .1);",
    "  funkel = mix(funkel, .22, smoothstep(.15, .5, px * 46.));",
    "  float funkel2 = smoothstep(.22, .5, gn(vec3(x * 130., 7.)));",
    "  funkel2 = mix(funkel2, .15, smoothstep(.15, .5, px * 130.));",
    "  float park = max(smoothstep(.02, .22, gn(vec3(x * .9, 20.))), smoothstep(.15, .3, gn(vec3(x * 2.7, 23.))) * .8) * smoothstep(1.2, 2., r);",
    "  float bl = (.25 + .75 * hb) * (1. - park * .6);",
    "  float licht = bl * (.03 + funkel * .7 + funkel2 * 1.1 * (.4 + funkel)) + gasse * (.1 + funkel * .3) * (1. - park * .7) + gasse2 * funkel * .2;",
    // Strahlen-Straßen vom Zentrum (16 Stück), Ringstraßen, die Prachtstraße in Flugrichtung
    "  float sd = abs(fract(an * 16. / 6.2832 + .5) - .5) * 6.2832 / 16. * r;",
    "  float strahl = strich(sd, .022, px) * smoothstep(.3, .45, r) * smoothstep(9., 2., r);",
    "  float rs = strich(abs(r - .34), .02, px) + strich(abs(r - 1.75 - n2 * .06), .022, px) * .8",
    "           + strich(abs(r - 2.75 - n2 * .1), .025, px) * .7 + strich(abs(r - 4. - n2 * .15), .03, px) * .5;",
    "  float pracht = strich(abs(x.x), .035, px) * smoothstep(-24., -8., x.y) * smoothstep(4.2, 3.4, x.y);",
    "  float prachtHof = exp(-abs(x.x) * 7.) * smoothstep(-24., -8., x.y) * smoothstep(4.2, 2.5, x.y);",
    // Farben: Gold, dazu die Bezirke (türkis links, violett rechts, großer roter Bezirk rechts vorne, grün und blau hinten)
    "  vec3 gold = vec3(1., .58, .2), weiss = vec3(1., .82, .55);",
    "  vec3 farbe = gold;",
    "  float bt = bezirk(x, vec2(-3.4, .3), vec2(1., .8), n2);",
    "  float bv = max(bezirk(x, vec2(3.3, .5), vec2(1.1, .8), n2), bezirk(x, vec2(-2.6, 1.3), vec2(.7, .5), n2) * .8);",
    "  float bp = bezirk(x, vec2(-.9, 2.4), vec2(.6, .4), n2);",
    "  float bg = bezirk(x, vec2(1.3, 2.3), vec2(.55, .35), n2);",
    "  float bb = bezirk(x, vec2(3.7, 2.4), vec2(.7, .45), n2);",
    "  float br = bezirk(x, vec2(2.2, -1.9), vec2(1.15, .9), n2);",
    "  farbe = mix(farbe, vec3(.2, 1., .95), bt);",
    "  farbe = mix(farbe, vec3(.75, .35, 1.), bv);",
    "  farbe = mix(farbe, vec3(1., .35, .75), bp);",
    "  farbe = mix(farbe, vec3(.45, 1., .3), bg);",
    "  farbe = mix(farbe, vec3(.35, .6, 1.), bb);",
    "  farbe = mix(farbe, vec3(1., .12, .1), br);",
    "  float bunt = max(max(max(bt, bv), max(bp, bg)), max(bb, br));",
    "  vec3 c = farbe * dichte * licht * (2.2 + bunt * 2.2) + vec3(.012, .022, .02) * dichte;",
    "  c += mix(gold, weiss, .4) * dichte * (strahl * 1.1 + rs * 1.2) * (.6 + .6 * funkel);",
    "  c += weiss * (pracht * 3. + prachtHof * .35) * (1. - wasser);",
    // Wasser: dunkel, mit Spiegelungen der Lichter am Ufer
    "  vec3 spiegel = vec3(.02, .04, .1) + gold * .25 * smoothstep(.3, .7, gn(vec3(x * 22., 4.))) * dichte;",
    "  c = mix(c, spiegel, wasser * .92);",
    // der rote Ring (zwei helle Linien mit Schein) und der leuchtende Platz in der Mitte
    "  float rr = abs(r - 1.);",
    "  c += uRing * (strich(abs(rr - .025), .016, px) * 10. + strich(rr, .065, px) * 3. + exp(-rr * rr * 45.) * 1.2);",
    "  c += weiss * (exp(-r * r * 90.) * 6. + exp(-r * r * 5.) * .9 + strich(abs(r - .16), .012, px) * 3.);",
    // aus der Ferne: ein warmer Lichtschein über der ganzen Stadt (damit sie schon von weit oben leuchtet)
    "  c += gold * exp(-r * r / 25.) * .5 * smoothstep(.03, .4, px);",
    "  return c * smoothstep(1. - 300. * uRS * uRS, 1. - 200. * uRS * uRS, d) * uStadt;",
    "}",
    // Wolken knapp über der Stadt (nur in der Nähe; durch sie taucht man hindurch). Gibt Farbe und Deckkraft zurück.
    "vec4 stadtWolken(vec3 o, vec3 d, float tBoden){",
    "  if (uNah <= .001) { return vec4(0.); }",
    "  vec2 tw = kugel(o, d, uWolkR);",
    "  float t = tw.x > 0. ? tw.x : tw.y;",
    "  if (t <= 0. || t > tBoden || tw.x > tw.y) { return vec4(0.); }",
    "  vec3 q = normalize(o + d * t);",
    "  if (dot(q, uZiel) < 1. - 300. * uRS * uRS) { return vec4(0.); }",
    "  vec2 x = stadtXY(q);",
    // frei bleibt, was über dem Kern der Stadt liegt – gemessen an dem Punkt am Boden, auf den man durch die Wolke schaut
    "  vec2 xg = tBoden < 1e8 ? stadtXY(normalize(o + d * tBoden)) : vec2(0., 30.);",
        // (wie in Bild 36: vorne links und rechts Wolkenbänke, in der Mitte frei bis zum Ring)
    "  float grenze = 2.9 + xg.y * .6;",
    "  float frei = smoothstep(grenze - .5, grenze + .9, abs(xg.x)) * smoothstep(4.5, 1.5, xg.y);",
    "  if (frei <= .001) { return vec4(0.); }",
    "  float fp = t * uPix / uRS;",
    "  float n = fbm(vec3(x * .6, 5.), clamp(log2(1. / max(fp * .6 * 2.2, 1e-6)), 1., 6.));",
    "  float a = smoothstep(.0, .13, n + frei * .3 - .16) * frei;",
    // Wölbung der Wolken: oben hell (vom Licht der Stadt und dem Mond), unten im Schatten
    "  float hell = .25 + .75 * smoothstep(-.15, .3, fbm(vec3(x * 1.6 + .3, 9.), 4.) + n * .8);",
    "  vec3 col = vec3(.72, .76, .9) * hell * 5.5 + vec3(1., .62, .3) * .3;",
    "  return vec4(col, a * .97 * uNah);",
    "}",
    // der Turm in der Mitte der Stadt: ein leuchtender, schlanker Strich senkrecht nach oben (nur in der Nähe)
    "vec3 turm(vec3 o, vec3 d, float tBoden){",
    "  if (uNah <= .001) { return vec3(0.); }",
    "  vec3 a = uZiel, ba = uZiel * uRS * .6;",
    "  vec3 oa = o - a;",
    "  float bb = dot(ba, ba), bd = dot(ba, d), ob = dot(oa, ba), od = dot(oa, d);",
    "  float s = clamp((ob - od * bd) / max(bb - bd * bd, 1e-12), 0., 1.);",
    "  vec3 q = a + ba * s;",
    "  float t = dot(q - o, d);",
    "  if (t <= 0. || t > tBoden + uRS) { return vec3(0.); }",
    "  float dist = length(o + d * t - q);",
    "  float w = uRS * .028 * (1. - s * .75), pxw = t * uPix;",
    "  float kern = (1. - smoothstep(w, w + pxw, dist)) * min(1., 2. * w / pxw);",
    "  float hof = exp(-dist / (uRS * .12));",
    "  return vec3(1., .82, .55) * (kern * 5. + hof * .5 * (1. - s * .6)) * uNah * uStadt;",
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
    // über der MUDE-Stadt ist der Himmel klar (dort fliegt man hinein; eigene Wolken siehe stadtWolken)
    "    float klar = smoothstep(1. - 120. * uRS * uRS, 1. - 30. * uRS * uRS, dot(n, uZiel));",
    "    wk *= 1. - klar; ws *= 1. - klar;",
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
    // Turm und Wolken über der Stadt (liegen zwischen Kamera und Boden)
    "  float tB = deck > .5 ? tHit : 1e9;",
    "  col += turm(o, d, tB);",
    "  vec4 sw = stadtWolken(o, d, tB);",
    "  col = mix(col, sw.rgb, sw.a);",

    // Lufthülle darüber (bis zum Boden bzw. durch den ganzen Saum)
    "  vec3 tr;",
    "  vec3 sc = luft(o, d, deck > .5 ? tHit : 1e9, tr);",
    "  col = col * tr + sc;",
    // In der Nähe (knapp über der Stadt): Horizont wie in den Videobildern – heller blauer Saum, darüber
    // tiefblauer Himmel, links das Morgenrot; die Ferne am Boden wird bläulich
    "  if (uNah > .001) {",
    "    vec3 up = normalize(o);",
    "    float sinH = -sqrt(max(0., 1. - 1. / dot(o, o)));",
    "    float xh = dot(d, up) - sinH;                                   // > 0 über dem Horizont",
    "    vec3 dw = normalize(d - up * dot(d, up) + 1e-5), lw = normalize(L - up * dot(L, up) + 1e-5);",
    "    float morgen = pow(max(dot(dw, lw) * .5 + .5, 0.), 9.);",
    "    float ueber = step(0., xh);",
    "    vec3 saum = vec3(.55, .78, 1.) * exp(-abs(xh) / .01) * 4. + vec3(.25, .45, 1.) * exp(-abs(xh) / .05) * .8;",
    "    saum += vec3(1., .42, .18) * morgen * exp(-abs(xh - .008) / .025) * 5.;",
    "    vec3 nachtHimmel = vec3(.01, .025, .07) * exp(-max(xh, 0.) / .5) * ueber;",
    "    vec3 dunst = vec3(.15, .25, .55) * exp(-max(-xh, 0.) / .05) * (1. - ueber) * .5;",
    "    col += (saum + nachtHimmel + dunst) * uNah;",
    "  }",

    // Tonwert, leichte Gamma-Anhebung, Körnung gegen Stufen
    "  col = 1. - exp(-col * uBel);",
    "  col = pow(col, vec3(.86));",
    "  col += (hash12(gl_FragCoord.xy + fract(uTime) * 91.) - .5) / 255.;",
    "  gl_FragColor = vec4(col, 1.) * uShow;",
    "}"
  ].join("\n");

  W.vorgaben["cm-anflug-welt"] = { uniforms: {}, kamera: [4, 0, 0, 2], schein: [0.6, 0.62] };
})(window.WeltraumShader = window.WeltraumShader || {});
