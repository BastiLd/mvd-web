/* ==========================================================================
   Multiversum – der Eingang durch Yggdrasil, den Weltenbaum

   Bevor man im Spiegel-Gang steht, sieht man den Weltenbaum im dunklen Nebel:
   Sein Stamm ist ein Zopf aus leuchtenden grünen Zeitfäden, die Krone ein Nebel
   voller Welten. Scrollen (oder Wischen, Pfeil runter, Leertaste, ein Klick)
   fliegt auf ihn zu, unter der Krone hindurch an den Stamm, zwischen die
   leuchtenden Ranken und durch einen Tunnel aus Licht – erst dann zerspringt das
   Bild wie ein Spiegel, und dahinter liegt der Gang. Zurückscrollen fliegt wieder
   hinaus, solange das Bild noch ganz ist.
   ZURÜCK ZUM BAUM (04.12.2026): Wer im Gang ganz am Anfang steht und weiter
   zurückscrollt (Mausrad hoch bzw. Finger nach unten – wie beim Baum), holt
   den Baum zurück: Die Scherben fliegen wieder zusammen, dann
   fliegt man rückwärts aus den Ranken hinaus bis vor den Baum.
   MAUSRAD-RICHTUNG (19.12.2026): Die Richtung kommt aus window.MUDE_RAD (js/multiversum.js).
   faktor() = +1: Rad runter = hinein (wie früher), −1: Rad hoch = hinein. Ist sie umgedreht,
   trägt <html> die Klasse „rad-um“ und der Pfeil im Hinweis zeigt nach oben. Wischen bleibt gleich.

   Gemacht mit Higgsfield (29.11.2026), nach dem Yggdrasil aus „Loki“ (Staffel 2,
   Finale, 0:08–0:20) – nur in Gegenrichtung und ohne Figuren:
   - Standbild: GPT Image 2.6 in 4K (assets/yggdrasil/yggdrasil-4k.webp, fürs Handy
     die 1080er Fassung).
   - Flug: Kling 4.0, 14 Sekunden in 4K, aus dem Standbild, drei Etappen-Bildern
     (Stamm mit Ranken, mitten in den Fasern, Lichttunnel) als Vorlage.
   Je nach Gerät kommt der Flug in einer anderen Stufe:
     4k    das 4K-Video (assets/yggdrasil/flug-4k.mp4, 37 MB) – von selbst nur auf
           starken PCs mit großem Bildschirm (ab 2560 echten Pixeln Breite, Wunsch
           des Nutzers vom 19.12.2026: „4K, wenn der PC stark ist“)
     1080  dasselbe Video in 1920 × 1080 (flug-1080.mp4, 13 MB) – alle anderen Computer
           Die Grafikkarte entpackt das Video, die Seite spult es beim Scrollen
           vor und zurück (alle 12 Bilder ein Schlüsselbild, darum geht das flott).
     720   Einzelbilder fürs Handy und Tablet (assets/yggdrasil/720/f000 … f112.webp,
           jedes dritte Bild, nur der 4:3-Ausschnitt aus der Mitte, 6 MB) – Spulen
           in Videos ruckelt dort. Sie laden grob → fein, so kann man sofort
           losscrollen; zwischen zwei Bildern wird überblendet.
   Klappt ein Video nicht, nimmt die Seite die Einzelbilder.
   Zum Prüfen: ?ygg=4k|1080|720 erzwingt eine Stufe.

   Das Zerspringen rechnet die Seite selbst, wie der Spiegelbruch auf der Karte
   (js/multiversum.js): Voronoi-Zellen um den Aufprall, innen kleine Splitter,
   außen lange Scherben, die auf einen zufliegen.

   Der Eingang fällt weg bei „Bewegung reduzieren“, mit #… in der Adresse
   (Sprung zu einer Welt), beim Zurückblättern im Verlauf und mit ?ohne-intro.
   ?intro erzwingt ihn.
   VOR DER COMICWAND (multiversum.html, seit 09.12.2026) zerspringt nichts: Der Flug
   endet im Licht (.ygg__licht wächst auf den letzten 12 % des Wegs), dann blendet
   alles in 0,6 s in die ganze Wand über. Solange der Baum zu sehen ist, ruht die
   Wand (MUDE_WAND.sperre). Steht die Wand ganz am Anfang und man scrollt weiter
   zurück (Richtung siehe MUDE_RAD oben), kommt der Baum zurück. Zum Prüfen: MUDE_YGG.zu(0…1), .zerspringen(), .zurueck(), .zustand().
   ========================================================================== */

(function () {
  "use strict";

  if (!document.body) { return; }
  // WAND = vor der Comicwand (multiversum.html): kein Zerspringen, der Flug endet im Licht
  var WAND = document.body.classList.contains("page-mv-wand");
  if (!WAND && !document.body.classList.contains("page-mv-spiegel")) { return; }
  var W = WAND ? window.MUDE_WAND : null;
  if (WAND && !(W && W.sperre)) { return; }

  var TAU = Math.PI * 2;
  var N = 113;                       // Einzelbilder der Handy-Stufe (jedes dritte Bild des Clips)
  var PFAD = "assets/yggdrasil/";
  var RAD_WEG = 4600;                // so viele Pixel Mausrad für den ganzen Flug
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  var such = window.location.search || "";
  var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var nav = (window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0]) || {};
  if (!/[?&]intro\b/.test(such) &&
      (ruhig || /[?&]ohne-intro\b/.test(such) || window.location.hash.length > 1 || nav.type === "back_forward")) { return; }

  var grob = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

  /* ------------------------------------------------------------------ Stufe wählen */
  var dprEcht = window.devicePixelRatio || 1;
  var physBreite = window.innerWidth * dprEcht;
  var netz = navigator.connection || {};
  var sparen = !!netz.saveData || /(^|-)2g$|^3g$/.test(netz.effectiveType || "");
  function videoGeht() {
    try { return !!document.createElement("video").canPlayType('video/mp4; codecs="avc1.640033"'); } catch (e) { return false; }
  }
  var erzwungen = /[?&]ygg=(4k|1080|720)\b/.exec(such);
  // Leistungs-Zentrale (js/leistung.js): Stufe nach Gerätegruppe und Einstellung. Beim Spulen schafft 4K nur etwa
  // 14 Bildwechsel je Sekunde (1080: etwa 49) – darum bekommen es von selbst nur starke PCs mit großem Bildschirm.
  var LEI = window.MUDE_LEISTUNG;
  var stufeAlt = grob || sparen || !videoGeht() ? "720" : "1080";
  var stufe = erzwungen ? erzwungen[1] :
    (grob || sparen || !videoGeht() ? "720" : (LEI ? LEI.videoStufe(stufeAlt) : stufeAlt));
  // Standard-PC oder starker PC (LEI.gruppe ist ein Text, siehe js/leistung.js): größere Zeichenfläche, mehr Geduld beim Video
  function istPc() { return !!(LEI && (LEI.gruppe === "pc" || LEI.gruppe === "stark")); }
  // Hat jemand die Video-Stufe für DIESES Gerät ausdrücklich gewählt (Dashboard „nur dieses Gerät“ oder ?l-video=…)?
  // Dann gilt genau diese Stufe. Der Standard für alle Besucher („1080“) zählt nicht als ausdrücklich.
  function videoVonHand() {
    var v = "", m = /[?&]l-video=([^&#]*)/.exec(such);
    try {
      var lo = LEI.lokal() || {}, sl = (lo.seiten || {})[LEI.seite], gl = (lo.gruppen || {})[LEI.gruppe];
      v = (sl && sl.video) || (gl && gl.video) || (lo.global && lo.global.video) || "";
    } catch (e) { v = ""; }
    if (m) { v = m[1]; }
    return v === "4k" || v === "1080" || v === "720";
  }
  // 4K, wenn der PC stark ist (Nutzer, 19.12.2026): starker PC mit großem Bildschirm (ab 2560 echten Pixeln Breite)
  // bekommt statt 1080 das 4K-Video. Normale PCs behalten das scharfe 1080er Video, damit nichts ruckelt.
  var schirmBreite = Math.max(physBreite, ((window.screen && screen.width) || 0) * dprEcht);
  if (!erzwungen && stufe === "1080" && LEI && LEI.gruppe === "stark" && schirmBreite >= 2560 && !videoVonHand()) {
    stufe = "4k";
  }

  /* ------------------------------------------------------------------ Aufbau */
  var el = document.createElement("div");
  el.className = WAND ? "ygg ygg--wand" : "ygg";
  el.setAttribute("role", "region");
  el.setAttribute("aria-label", "Eingang ins Multiversum: Yggdrasil, der Weltenbaum");
  el.innerHTML =
    '<canvas class="ygg__bild" aria-hidden="true"></canvas>' +
    '<div class="ygg__text">' +
      '<p class="ygg__kicker">Multiversum</p>' +
      '<p class="ygg__titel">Yggdrasil</p>' +
      '<p class="ygg__unter">Der Weltenbaum</p>' +
    "</div>" +
    '<p class="ygg__hinweis"><span>' + (grob ? "Wische nach oben" : "Scrolle") +
      ", um in den Weltenbaum zu fliegen</span><span class=\"ygg__pfeil\" aria-hidden=\"true\"></span></p>" +
    '<button class="ygg__weiter" type="button">Intro überspringen</button>';
  var licht = null;
  if (WAND) {
    licht = document.createElement("div");
    licht.className = "ygg__licht";
    licht.setAttribute("aria-hidden", "true");
    el.insertBefore(licht, el.querySelector(".ygg__text"));
    W.sperre(true);
  }
  document.body.appendChild(el);
  document.documentElement.classList.add("ygg-an");

  var canvas = el.querySelector(".ygg__bild");
  var ctx = canvas.getContext("2d");
  var cw = 0, ch = 0;
  function groesse() {
    var w = window.innerWidth, h = window.innerHeight;
    // in voller Schärfe rechnen: auf PCs bis 3840 Pixel Breite (das 4K-Standbild ohne Verkleinern),
    // auf Handy, Tablet und schwachen PCs bis 2560 (beim Video zeigt das Video selbst seine Schärfe)
    var pc = istPc();
    var s = Math.min(LEI ? LEI.dpr(pc ? 3 : 2) : Math.min(dprEcht, 2), (pc ? 3840 : 2560) / Math.max(1, w));
    cw = canvas.width = Math.round(w * s);
    ch = canvas.height = Math.round(h * s);
    // Neue Größe setzt die Zeichen-Einstellungen zurück: Bilder immer in bester Qualität verkleinern/vergrößern
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    schmutzig = true;
  }

  /* ------------------------------------------------------------------ Standbild */
  var still = new Image();
  still.decoding = "async";
  still.onload = function () { schmutzig = true; el.classList.add("ygg--da"); starteFlug(); };
  still.onerror = function () { el.classList.add("ygg--da"); starteFlug(); };
  still.src = PFAD + (physBreite > 1700 && !sparen ? "yggdrasil-4k.webp" : "yggdrasil-1080.webp");

  /* ------------------------------------------------------------------ Flug: Video (4K) */
  var video = null, videoDa = false, sucht = false, dauer = 14;
  function videoStart() {
    video = document.createElement("video");
    video.className = "ygg__film";
    video.muted = true;
    video.setAttribute("muted", "");
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.preload = "auto";
    video.setAttribute("aria-hidden", "true");
    // Spulen geht nur, wenn der Server Teilstücke liefert (GitHub Pages kann das). Sonst laden wir
    // das Video einmal ganz in den Speicher – dann ist es überall spulbar.
    function spulbar() { return video.seekable && video.seekable.length && video.seekable.end(0) > 1; }
    video.addEventListener("loadedmetadata", function () { if (!spulbar() && !alsBlob) { ganzLaden(); } });
    video.addEventListener("loadeddata", function () {
      if (!spulbar()) { return; }
      videoDa = true;
      dauer = video.duration || dauer;
      schmutzig = true;
    });
    video.addEventListener("seeked", function () { sucht = false; schmutzig = true; });
    video.addEventListener("error", aufBilderWechseln);
    // kommt das Video nicht in Gang, lieber die Einzelbilder. Auf PCs länger warten (20 statt 9 Sekunden):
    // dort ist das scharfe Video viel besser als die kleinen Einzelbilder.
    frist = window.setTimeout(function () { if (!videoDa && modus === "video") { aufBilderWechseln(); } }, istPc() ? 20000 : 9000);
    el.insertBefore(video, canvas);
    video.src = PFAD + (stufe === "4k" ? "flug-4k.mp4" : "flug-1080.mp4");
  }
  var alsBlob = false, frist = 0;
  function ganzLaden() {
    alsBlob = true;
    window.clearTimeout(frist);
    frist = window.setTimeout(function () { if (!videoDa && modus === "video") { aufBilderWechseln(); } }, 40000);
    var url = video.currentSrc || video.src;
    fetch(url).then(function (r) { if (!r.ok) { throw new Error("HTTP " + r.status); } return r.blob(); })
      .then(function (b) { if (video && modus === "video") { video.src = URL.createObjectURL(b); video.load(); } })
      .catch(aufBilderWechseln);
  }
  function aufBilderWechseln() {
    if (modus !== "video") { return; }
    modus = "bilder";
    stufe = "720";
    if (video && video.parentNode) { video.parentNode.removeChild(video); }
    video = null;
    bilderStart();
  }
  // Das Video folgt dem Scrollen: immer nur einen Sprung auf einmal, dann den nächsten
  function videoFolgen() {
    if (!video || !videoDa || sucht) { return; }
    var t = clamp(p, 0, 1) * Math.max(0, dauer - 0.05);
    if (Math.abs(video.currentTime - t) > 1 / 60) {
      sucht = true;
      try { video.currentTime = t; } catch (e) { sucht = false; }
    }
  }

  /* ------------------------------------------------------------------ Flug: Einzelbilder */
  var bilder = new Array(N);
  var reihe = [];
  [16, 8, 4, 2, 1].forEach(function (s) {
    for (var i = 0; i < N; i += s) { if (reihe.indexOf(i) < 0) { reihe.push(i); } }
  });
  if (reihe.indexOf(N - 1) < 0) { reihe.splice(1, 0, N - 1); }
  var naechster = 0, laufend = 0;
  function ladeWeiter() {
    while (laufend < 4 && naechster < reihe.length) {
      (function (i) {
        var im = new Image();
        im.decoding = "async";
        laufend++;
        im.onload = function () { bilder[i] = im; laufend--; schmutzig = true; ladeWeiter(); };
        im.onerror = function () { laufend--; ladeWeiter(); };
        im.src = PFAD + stufe + "/f" + ("00" + i).slice(-3) + ".webp";
      })(reihe[naechster++]);
    }
  }
  function bilderStart() { ladeWeiter(); }

  var modus = stufe === "720" ? "bilder" : "video";
  var gestartet = false;
  function starteFlug() {
    if (gestartet) { return; }
    gestartet = true;
    if (modus === "video") { videoStart(); } else { bilderStart(); }
  }

  function bildBei(i, richtung) {
    for (var j = i; j >= 0 && j < N; j += richtung) { if (bilder[j]) { return j; } }
    return -1;
  }
  // Bild oder Video bildschirmfüllend (wie object-fit: cover), mit Zoom um die Mitte
  function cover(im, alpha, zoom) {
    if (!im || alpha <= 0.002) { return; }
    var iw = im.videoWidth || im.naturalWidth || im.width, ih = im.videoHeight || im.naturalHeight || im.height;
    if (!iw || !ih) { return; }
    var s = Math.max(cw / iw, ch / ih) * (zoom || 1);
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, (cw - iw * s) / 2, (ch - ih * s) / 2, iw * s, ih * s);
    ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ Flug */
  var ziel = 0, p = 0, zeit = 0, autoFlug = false, aktiv = true, schmutzig = true;
  var autoRueck = false;   // nach der Rückkehr aus dem Gang: von selbst rückwärts hinausfliegen
  var sperreBis = 0;       // kurz nach der Rückkehr zählen Eingaben nicht (der Schwung des Scrollens)

  function zeichneFlug(fuerBruch) {
    var stand;
    if (modus === "video") {
      // Das Video liegt unter dem Canvas; das Canvas zeigt nur am Anfang das scharfe Standbild.
      // Für den Bruch kommt das aktuelle Videobild ins Canvas.
      stand = videoDa ? 1 - sstep(0.004, 0.04, p) : 1;
      if (fuerBruch && videoDa) {
        ctx.fillStyle = "#03100c";
        ctx.fillRect(0, 0, cw, ch);
        cover(video, 1);
        if (stand > 0) { cover(still, stand); }
        return;
      }
      ctx.clearRect(0, 0, cw, ch);
      if (!videoDa) { ctx.fillStyle = "#03100c"; ctx.fillRect(0, 0, cw, ch); }
      if (stand > 0 && still.naturalWidth) { cover(still, stand, 1.012 + 0.012 * Math.sin(zeit * 0.45) * (1 - p * 20)); }
      return;
    }
    ctx.fillStyle = "#03100c";
    ctx.fillRect(0, 0, cw, ch);
    var f = p * (N - 1), i0 = Math.floor(f);
    var j0 = bildBei(i0, -1), j1 = bildBei(Math.min(N - 1, i0 + 1), 1);
    // am Anfang das scharfe Standbild, es geht weich in die Bilder des Flugs über
    stand = (j0 < 0 && j1 < 0) ? 1 : 1 - sstep(0.004, 0.04, p);
    if (stand < 1) {
      if (j0 >= 0) { cover(bilder[j0], 1); }
      if (j1 >= 0 && j1 !== j0) { cover(bilder[j1], j0 < 0 ? 1 : clamp((f - j0) / Math.max(1, j1 - j0), 0, 1)); }
    }
    if (stand > 0 && still.naturalWidth) {
      // solange man wartet, atmet das Bild ganz leicht
      cover(still, stand, 1.012 + 0.012 * Math.sin(zeit * 0.45));
    }
  }

  function schub(d) {
    if (!aktiv || bruch || endet || zeit < sperreBis) { return; }
    autoRueck = false;
    ziel = clamp(ziel + d, 0, 1);
    if (d < 0) { autoFlug = false; }
  }

  /* ------------------------------------------------------------------ Zerspringen
     Bruchmuster wie auf der Karte und der Geschichte-Seite: ein Nest winziger Splitter
     am Aufprall, Speichen nach außen, Ringe dazwischen, außen große Scherben. */
  function zellenSchnitt(poly, nx, ny, c) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length];
      var da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
      if (da <= 0) { out.push(a); }
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        var t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  }
  function zellen(seeds, w, h) {
    var rect = [[0, 0], [w, 0], [w, h], [0, h]], out = [];
    seeds.forEach(function (s, i) {
      var order = [];
      seeds.forEach(function (o, j) { if (j !== i) { var dx = o[0] - s[0], dy = o[1] - s[1]; order.push([dx * dx + dy * dy, j]); } });
      order.sort(function (a, b) { return a[0] - b[0]; });
      var poly = rect;
      for (var k = 0; k < order.length && poly.length >= 3; k++) {
        var far = 0;
        for (var v = 0; v < poly.length; v++) { var ex = poly[v][0] - s[0], ey = poly[v][1] - s[1]; far = Math.max(far, ex * ex + ey * ey); }
        if (order[k][0] > 4 * far) { break; }
        var o = seeds[order[k][1]], nx = o[0] - s[0], ny = o[1] - s[1];
        poly = zellenSchnitt(poly, nx, ny, (nx * (o[0] + s[0]) + ny * (o[1] + s[1])) / 2);
      }
      if (poly.length < 3) { return; }
      var cx = 0, cy = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      poly.forEach(function (q) { cx += q[0]; cy += q[1]; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
      out.push({ poly: poly, cx: cx / poly.length, cy: cy / poly.length, box: [x0, y0, x1, y1] });
    });
    return out;
  }
  function muster(w, h, ix, iy, anzahl) {
    var seeds = [], m = Math.min(w, h), R = Math.hypot(w, h), rnd = Math.random;
    function add(x, y) { if (x > 1 && x < w - 1 && y > 1 && y < h - 1) { seeds.push([x, y]); } }
    for (var i = 0; i < Math.round(anzahl * 0.14); i++) {
      var a = rnd() * TAU, r = m * (0.008 + Math.pow(rnd(), 0.8) * 0.07);
      add(ix + Math.cos(a) * r, iy + Math.sin(a) * r);
    }
    var sp = [], nSp = 9 + Math.floor(rnd() * 5);
    for (var k = 0; k < nSp; k++) { sp.push(k / nSp * TAU + (rnd() - 0.5) * 0.45); }
    var rr = m * 0.11, guard = 0;
    while (rr < R && guard++ < 12) {
      for (var j = 0; j < sp.length; j++) {
        if (rnd() < 0.2) { continue; }
        var a0 = sp[j], a1 = j + 1 < sp.length ? sp[j + 1] : sp[0] + TAU;
        var am = a0 + (a1 - a0) * (0.35 + rnd() * 0.3), r2 = rr * (0.85 + rnd() * 0.3);
        add(ix + Math.cos(am) * r2, iy + Math.sin(am) * r2);
      }
      rr *= 1.42 + rnd() * 0.35;
    }
    while (seeds.length < anzahl * 0.75) { add(rnd() * w, rnd() * h); }
    return zellen(seeds, w, h);
  }

  var bruch = null;
  // Vor der Comicwand: ins Licht, dann in die Wand überblenden
  var endet = false;
  function lichtEnde(schnell) {
    if (endet || !aktiv) { return; }
    endet = true;
    if (!schnell) { licht.style.opacity = "1"; }
    W.sperre(false);
    el.classList.add("ygg--blendet");
    window.setTimeout(ende, 620);
  }
  function zerspringen(schnell) {
    if (WAND) { lichtEnde(schnell); return; }
    if (bruch || !aktiv) { return; }
    if (!cw) { groesse(); }
    zeichneFlug(true);
    if (video) { video.style.visibility = "hidden"; }   // ab jetzt zeigen nur noch die Scherben das Bild
    var bild = document.createElement("canvas");
    bild.width = cw; bild.height = ch;
    bild.getContext("2d").drawImage(canvas, 0, 0);
    var ix = cw * 0.5, iy = ch * 0.46, rnd = Math.random;
    var z = muster(cw, ch, ix, iy, cw < 900 ? 34 : 58);
    var maxD = 1;
    z.forEach(function (c) { c.d = Math.hypot(c.cx - ix, c.cy - iy); maxD = Math.max(maxD, c.d); });
    z.forEach(function (c) {
      var dn = c.d / maxD, l = c.d || 1;
      c.verz = 0.16 + dn * 0.2 + rnd() * 0.05;
      c.ux = (c.cx - ix) / l + (rnd() - 0.5) * 0.5; c.uy = (c.cy - iy) / l + (rnd() - 0.5) * 0.5;
      c.weit = Math.max(cw, ch) * (0.35 + rnd() * 0.5);
      c.fall = ch * (0.05 + rnd() * 0.12);
      c.gross = 0.9 + rnd() * 2.2 - dn * 0.6;
      c.dreh = (rnd() - 0.5) * 3.2;
      c.kipp = (1 + rnd() * 2.5) * (rnd() < 0.5 ? -1 : 1);
      c.phase = rnd() * TAU;
    });
    var kanten = [], gesehen = {};
    z.forEach(function (c) {
      for (var i = 0; i < c.poly.length; i++) {
        var a = c.poly[i], b = c.poly[(i + 1) % c.poly.length];
        if ((a[0] < 2 && b[0] < 2) || (a[1] < 2 && b[1] < 2) || (a[0] > cw - 2 && b[0] > cw - 2) || (a[1] > ch - 2 && b[1] > ch - 2)) { continue; }
        var k1 = [Math.round(a[0]), Math.round(a[1]), Math.round(b[0]), Math.round(b[1])].join(",");
        var k2 = [Math.round(b[0]), Math.round(b[1]), Math.round(a[0]), Math.round(a[1])].join(",");
        if (gesehen[k1] || gesehen[k2]) { continue; }
        gesehen[k1] = true;
        kanten.push({ a: a, b: b, d: Math.max(Math.hypot(a[0] - ix, a[1] - iy), Math.hypot(b[0] - ix, b[1] - iy)) });
      }
    });
    bruch = { bild: bild, zellen: z, kanten: kanten, t: 0, dauer: schnell ? 1.0 : 1.5, ix: ix, iy: iy, maxD: maxD };
    el.classList.add("ygg--bricht");
    weiterLaufen();
    var K = window.MudeKlang;
    if (K && K.bereit && K.bereit()) { try { K.klirr(1.15); } catch (e) { /* ohne Klang */ } }
  }

  function pfad(poly) {
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (var i = 1; i < poly.length; i++) { ctx.lineTo(poly[i][0], poly[i][1]); }
    ctx.closePath();
  }
  function zeichneBruch(dt) {
    var b = bruch;
    b.t += (b.rueck ? -dt * 1.25 : dt) / b.dauer;
    if (b.rueck && b.t <= 0) { zusammen(); return; }
    var t = Math.min(1, b.t);
    ctx.clearRect(0, 0, cw, ch);
    b.zellen.forEach(function (z) {
      var q = clamp((t - z.verz) / (1 - z.verz), 0, 1), e = q * q;
      var alpha = 1 - sstep(0.62, 1, q);
      if (alpha <= 0.01) { return; }
      var sc = 1 + e * z.gross, kipp = Math.cos(z.kipp * e * 1.6);
      ctx.save();
      ctx.imageSmoothingQuality = "low";   // fliegende Scherben: Tempo vor Feinheit (wie früher), restore() stellt „high“ wieder her
      ctx.globalAlpha = alpha;
      ctx.translate(z.cx + z.ux * e * z.weit, z.cy + z.uy * e * z.weit + e * e * z.fall);
      ctx.rotate(z.dreh * e);
      ctx.scale(sc * (0.22 + 0.78 * Math.abs(kipp)), sc);
      ctx.translate(-z.cx, -z.cy);
      pfad(z.poly);
      ctx.save();
      ctx.clip();
      ctx.drawImage(b.bild, 0, 0, cw, ch);
      var glanz = (q > 0 ? 0.07 : 0) + Math.pow(Math.max(0, Math.sin(z.kipp * e * 2 + z.phase)), 8) * 0.6 * Math.min(1, q * 5);
      if (glanz > 0.01) {
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = "rgba(200,255,220," + glanz.toFixed(3) + ")";
        ctx.fillRect(z.box[0], z.box[1], z.box[2] - z.box[0], z.box[3] - z.box[1]);
      }
      ctx.restore();
      if (q > 0) {
        ctx.lineWidth = 2 / Math.max(0.5, sc);
        ctx.strokeStyle = "rgba(226,255,236," + (0.7 * alpha).toFixed(3) + ")";
        ctx.stroke();
      }
      ctx.restore();
    });
    // die Risse laufen vom Aufprall nach außen
    var rRiss = b.maxD * 1.08 * sstep(0, 0.2, t), aRiss = 1 - sstep(0.26, 0.46, t);
    if (aRiss > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      [[7, "rgba(120,255,170,0.22)"], [2.6, "rgba(190,255,120,0.6)"], [1.1, "rgba(255,255,255,0.95)"]].forEach(function (st) {
        ctx.lineWidth = st[0];
        ctx.strokeStyle = st[1];
        ctx.globalAlpha = aRiss;
        ctx.beginPath();
        b.kanten.forEach(function (k) { if (k.d < rRiss) { ctx.moveTo(k.a[0], k.a[1]); ctx.lineTo(k.b[0], k.b[1]); } });
        ctx.stroke();
      });
      ctx.restore();
    }
    // Lichtblitz am Aufprall
    var bl = Math.sin(Math.PI * clamp(t / 0.3, 0, 1));
    if (bl > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = bl * 0.9;
      var rg = Math.min(cw, ch) * (0.08 + t * 0.6);
      var g = ctx.createRadialGradient(b.ix, b.iy, 0, b.ix, b.iy, rg);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(0.3, "rgba(190,255,160,0.45)");
      g.addColorStop(1, "rgba(40,200,120,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();
    }
    if (b.t >= 1 && !b.rueck) { ende(); }
  }

  /* ------------------------------------------------------------------ Gang anhalten
     Solange der Baum zu sehen ist, braucht der Gang nicht zu rechnen. Er darf aber
     erst ein paar Bilder zeichnen (damit seine Shader fertig sind), dann hält er an. */
  var gangHalt = false;
  window.setTimeout(function () {
    var mv = window.MUDE_MV;
    if (!WAND && aktiv && !bruch && mv && mv.halt) { mv.halt(true); gangHalt = true; }
  }, 1800);
  function weiterLaufen() {
    var mv = window.MUDE_MV;
    if (gangHalt && mv && mv.halt) { mv.halt(false); }
    gangHalt = false;
  }

  function ende() {
    aktiv = false;
    weiterLaufen();
    window.removeEventListener("wheel", rad, true);
    window.removeEventListener("touchstart", tStart, true);
    window.removeEventListener("touchmove", tZug, true);
    window.removeEventListener("keydown", taste, true);
    window.removeEventListener("resize", groesse);
    document.documentElement.classList.remove("ygg-an");
    el.hidden = true;          // bleibt da (mit Video und Bildern), damit man zurück kann
    randZaehler = 0;
    var mvc = WAND ? document.querySelector(".mvw__bild") : document.getElementById("mv-canvas");
    if (mvc && mvc.focus) { try { mvc.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
    try { window.dispatchEvent(new CustomEvent("mude:ygg-ende")); } catch (e) { /* alter Browser */ }
  }

  /* ------------------------------------------------------------------ Eingaben
     Alles, was sonst den Gang bewegen würde, fliegt jetzt in den Baum. */
  // Mausrad in Pixeln, schon mit der eingestellten Richtung (MUDE_RAD): positiv = vorwärts/hinein, negativ = zurück
  function radWeg(e) {
    var dy = e.deltaY * (e.deltaMode === 1 ? 16 : (e.deltaMode === 2 ? window.innerHeight : 1));
    var r = (window.MUDE_RAD && window.MUDE_RAD.faktor) ? window.MUDE_RAD.faktor() : 1;
    return dy * (r < 0 ? -1 : 1);
  }
  function rad(e) {
    if (!aktiv) { return; }
    if (e.ctrlKey) { e.preventDefault(); return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    schub(radWeg(e) / RAD_WEG);
  }
  var tY = null;
  function tStart(e) {
    if (!aktiv || e.target.closest(".ygg__weiter") || e.target.closest(".topbar, .menu")) { tY = null; return; }
    tY = e.touches[0].clientY;
  }
  function tZug(e) {
    if (!aktiv || tY === null) { return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    var y = e.touches[0].clientY;
    schub((tY - y) / (window.innerHeight * 3.2));
    tY = y;
  }
  function taste(e) {
    if (!aktiv || e.altKey || e.ctrlKey || e.metaKey) { return; }
    var t = e.target;
    if (t && (t.closest(".topbar, .menu") || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) { return; }
    var k = e.key, d = 0;
    if (k === "ArrowDown" || k === "PageDown" || k === " " || k === "Spacebar") { d = 0.035; }
    else if (k === "ArrowUp" || k === "PageUp") { d = -0.035; }
    else if (k === "End") { d = 1; }
    else if (k === "Escape") { zerspringen(true); }
    else if (k === "ArrowLeft" || k === "ArrowRight" || k === "Home") { d = 0; }
    else { return; }
    if (t && t.closest && t.closest(".ygg__weiter") && (k === " " || k === "Enter")) { return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (d) { schub(d); }
  }
  function anmelden() {
    window.addEventListener("wheel", rad, { passive: false, capture: true });
    window.addEventListener("touchstart", tStart, { passive: true, capture: true });
    window.addEventListener("touchmove", tZug, { passive: false, capture: true });
    window.addEventListener("keydown", taste, true);
    window.addEventListener("resize", groesse);
  }
  anmelden();

  /* ------------------------------------------------------------------ Zurück zum Baum
     Im Gang: Steht man ganz am Anfang (Kamera am hinteren Ende, z ≥ 3,95) und
     scrollt weiter zurück, zählt das mit. Ist genug zusammengekommen, kommt der Baum. */
  var randZaehler = 0, randZeit = 0, randY = null;
  var FLAECHE = WAND ? ".mvw__bild" : "#mv-canvas";
  function amAnfang() {
    if (WAND) { return !aktiv && W.amAnfang(); }
    var mv = window.MUDE_MV, s = mv && mv.spiegel;
    if (aktiv || !s || !s.zustand || document.body.classList.contains("mv-gang-zu")) { return false; }
    var z = s.zustand();
    return z.modus === "gang" && z.kamera && z.kamera.z >= 3.95;
  }
  function randSchub(menge) {
    var jetzt = performance.now();
    if (jetzt - randZeit > 900) { randZaehler = 0; }
    randZeit = jetzt;
    randZaehler += menge;
    if (randZaehler >= 1) { randZaehler = 0; rueckkehr(); }
  }
  window.addEventListener("wheel", function (e) {
    if (aktiv || e.ctrlKey || !e.target.closest || !e.target.closest(FLAECHE)) { return; }
    var dy = radWeg(e);          // erst die Richtung einrechnen (MUDE_RAD), dann prüfen: nur „zurück“ zählt
    if (dy >= 0) { return; }
    if (!amAnfang()) { randZaehler = 0; return; }
    randSchub(-dy / 700);
  }, { passive: true });
  window.addEventListener("touchstart", function (e) {
    randY = (!aktiv && e.touches.length === 1 && e.target.closest && e.target.closest(FLAECHE)) ? e.touches[0].clientY : null;
  }, { passive: true });
  window.addEventListener("touchmove", function (e) {
    if (aktiv || randY === null || e.touches.length !== 1) { return; }
    var y = e.touches[0].clientY, d = y - randY;
    randY = y;
    if (d <= 0 || !amAnfang()) { return; }
    randSchub(d / (window.innerHeight * 0.45));
  }, { passive: true });

  function rueckkehr() {
    if (aktiv) { return; }
    aktiv = true;
    autoFlug = false;
    el.hidden = false;
    document.documentElement.classList.add("ygg-an");
    groesse();
    anmelden();
    sperreBis = zeit + 1.4;
    if (WAND) {
      // das Licht blendet wieder ein, dann fliegt man von selbst rückwärts hinaus
      endet = false;
      p = ziel = 0.97;
      autoRueck = true;
      schmutzig = true;
      licht.style.opacity = "1";
      void el.offsetWidth;
      el.classList.remove("ygg--blendet");
      W.sperre(true);
    } else if (bruch && bruch.bild.width === cw && bruch.bild.height === ch) {
      // die Scherben fliegen wieder zusammen (der Bruch läuft rückwärts)
      bruch.rueck = true;
      bruch.t = 1;
      var K = window.MudeKlang;
      if (K && K.bereit && K.bereit()) { try { K.klirr(0.6); } catch (e) { /* ohne Klang */ } }
    } else {
      zusammen();
    }
    last = 0;
    window.requestAnimationFrame(bild);
  }
  // Bild ist wieder ganz: zurück in die Ranken, dann von selbst rückwärts hinaus
  function zusammen() {
    bruch = null;
    el.classList.remove("ygg--bricht");
    if (video) { video.style.visibility = ""; }
    p = ziel = 0.97;
    autoRueck = true;
    schmutzig = true;
    var mv = window.MUDE_MV;
    if (mv && mv.halt) { mv.halt(true); gangHalt = true; }
  }
  el.querySelector(".ygg__weiter").addEventListener("click", function () { zerspringen(true); });
  canvas.addEventListener("click", function () { if (!bruch) { autoFlug = true; } });

  /* ------------------------------------------------------------------ Schleife */
  var last = 0;
  function bild(now) {
    if (!aktiv) { return; }
    window.requestAnimationFrame(bild);
    var dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
    last = now;
    zeit += dt;
    if (bruch) { zeichneBruch(dt); return; }
    if (endet) { return; }
    if (autoFlug) { ziel = Math.min(1, ziel + dt * 0.08); }        // ein Klick: der ganze Flug in gut 12 Sekunden
    if (autoRueck) { ziel = Math.max(0, ziel - dt * 0.2); if (!ziel) { autoRueck = false; } }   // rückwärts hinaus in 5 Sekunden
    var vorher = p;
    p += (ziel - p) * (1 - Math.exp(-dt * 7));
    if (Math.abs(ziel - p) < 0.0004) { p = ziel; }
    el.classList.toggle("ygg--fliegt", p > 0.015);
    if (p >= 0.995 && ziel >= 1) { zerspringen(false); return; }
    // das Standbild atmet, darum zeichnen wir am Anfang immer; später nur, wenn sich etwas tut
    if (modus === "video") { videoFolgen(); }
    if (schmutzig || p !== vorher || p < 0.05) { zeichneFlug(false); schmutzig = false; }
    if (licht) { licht.style.opacity = sstep(0.88, 0.995, p).toFixed(3); }
  }
  groesse();
  window.requestAnimationFrame(bild);

  window.MUDE_YGG = {
    zu: function (x) { ziel = p = clamp(+x || 0, 0, 1); schmutzig = true; return p; },
    zerspringen: function () { zerspringen(false); },
    ueberspringen: function () { zerspringen(true); },
    zurueck: function () { rueckkehr(); },
    zustand: function () {
      return { stufe: stufe, modus: modus, p: p, ziel: ziel, aktiv: aktiv, wand: WAND, endet: endet, bruch: bruch ? bruch.t : null, rueck: autoRueck, geladen: bilder.filter(Boolean).length,
        video: video ? { da: videoDa, t: +video.currentTime.toFixed(3), dauer: dauer, sucht: sucht, bereit: video.readyState, spult: video.seeking } : null };
    }
  };
})();
