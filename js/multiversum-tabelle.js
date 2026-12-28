/* ==========================================================================
   Multiversum-Tabelle – alles aus js/multiversum-daten.js zum Durchgehen

   Reiter: Erden · Planeten · Reiche & Dimensionen · Orte · Kosmische Wesen ·
   Sonderorte. Suchen, nach Gruppe filtern, Unlogisches ein-/ausblenden,
   Klick auf eine Spaltenüberschrift sortiert, Klick auf eine Zeile zeigt
   alle Angaben. „Karte“ öffnet die Schublade auf der Multiversum-Karte.
   Alles auf Deutsch („Earth-“ heißt hier „Erde-“).
   ========================================================================== */
(function () {
  "use strict";
  var D = window.MUDE_MULTIVERSUM;
  var rahmen = document.getElementById("mt-rahmen");
  if (!D || !rahmen) { return; }

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]; }); }
  function de(s) { return String(s || "").replace(/Earth-(?=[0-9A-Z])/g, "Erde-"); }
  function norm(s) { return String(s || "").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss"); }

  var GRUPPE = {
    "comic-haupt": ["Comics", "Hauptwelt"], "comic-alt": ["Comics", "Alternative Realität"], "comic-corps": ["Comics", "Captain-Britain-Corps & Exiles"],
    "mcu-haupt": ["MCU", "Hauptwelt"], "mcu-zweige": ["MCU", "Zweig / Variante"], "whatif-serie": ["What If…?", "Serie"], "whatif-comic": ["What If…?", "Comic"],
    spider: ["Spider-Verse", ""], "anim-modern": ["Serien", "Animationsserie"], "anim-retro": ["Serien", "Retro & Klassiker"], "anim-kids": ["Serien", "Kids & Junior"],
    realserien: ["Serien", "Realserie"], filme: ["Filme", "außerhalb des MCU"], spiele: ["Videospiele", ""], medien: ["Weitere Medien", ""]
  };
  // „Letzte Version“ (Schalter, js/version-wahl.js): der feste Stand vom 23.12.2026 – dort hieß „inoffiziell“ in der Hauptliste noch „Fan-Wiki“
  var LETZTE = !!(window.MUDE_VERSION && window.MUDE_VERSION.letzte);
  var GRAD = { "OFF-Story": "offiziell (im Werk)", "OFF-HB": "offiziell (Handbuch)", "OFF-Extern": "offiziell (extern)", DB: LETZTE ? "Fan-Wiki" : "inoffiziell", ohne: "ohne Nummer",
    belegt: "offiziell", fandom: "inoffiziell · Fandom", inoffiziell: "inoffiziell" };
  var ZUSTAND = { aktiv: "aktiv", zerstoert: "zerstört", unbekannt: "unbekannt" };
  var SONDER = [["dunkel", "Dunkle Dimension"], ["tva", "TVA"], ["quanten", "Quantenebene"], ["anderswelt", "Anderswelt"], ["nexus", "Omniversal Nexus"]];
  /* Weitere Erden aus der Weltenbearbeitung (js/multiversum-erden-mehr.js): gleiche Spalten, nur ohne Karte. */
  var MEHR = window.MUDE_ERDEN_MEHR || { gruppen: {}, erden: [] };
  var mehrErden = MEHR.erden.map(function (e) {
    return {
      erde: e.n ? "Erde-" + e.n : e.ti, nr: e.n, id: "mehr-" + (e.n || e.ti), zu: e.z, bk: e.n ? "" : (e.i || String(e.ti || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")), untertitel: e.na, name: e.na, gr: MEHR.gruppen[e.g] || [e.g, ""], medium: e.me, typ: e.t, erst: e.e, auftritte: e.au,
      schoepfer: e.s, datum: e.d, jahr: e.j, status: e.st, helden: e.h, ereignisse: e.ev, orte: e.o, alt: e.a, extra: e.x, beschreibung: e.bs,
      grad: e.q || e.b, zustand: /zerstört|vernichtet/i.test(e.st || "") ? "zerstoert" : (!LETZTE && /^(existiert|aktiv|intakt)/i.test(e.st || "") ? "aktiv" : ""), karte: !!e.k
    };
  });
  var uniName = {};
  D.universen.forEach(function (u) { (u.nrs || []).forEach(function (n) { uniName[n] = u.erde; }); });
  function heimName(k) { return uniName[k] || ("Erde-" + k); }
  function kartenLink(key) { return '<a class="mt-karte" href="multiversum.html#erde=' + encodeURIComponent(key) + '">Karte</a>'; }
  function zahl(text) { var m = /\b(19[3-9]\d|20[0-3]\d)\b/.exec(text || ""); return m ? +m[1] : null; }
  // Zeile unter dem Namen – genau wie in der Weltenbearbeitung („Name · Medium“): das Medium, bei Serienwelten mit der Serie,
  // z. B. „TV (Ultimate Spider-Man)“. Der Name selbst bleibt, wie er in der Weltenbearbeitung steht. „Gehört zu“ steht im Aufklapp-Fenster.
  // Angezeigter Name: ohne „in der Serie“ und ohne die Welt-Klammer am Ende („(Marvel-2099-Welt)“, „(Tierwelt)“, „(Noir-Welt)“) – überall.
  // Der ganze Name steht weiter im Aufklapp-Fenster („Ganzer Name“).
  function anzeigeName(u) {
    var n = String(u.untertitel || "").replace(/\s*\([^()]*welt[^()]*\)\s*$/i, "").replace(/\s+in der Serie\b/i, "").trim();
    return n || u.untertitel;
  }
  // Nummer mit „TRN“, wenn die Welt inoffiziell ist (Liste js/multiversum-trn.js, aus der Weltenbearbeitung): Erde-66 -> Erde-TRN66.
  // Steht die Welt auf „offiziell“, fällt das TRN weg.
  function trnErde(u) {
    var T = window.MUDE_TRN || {};
    if (u.mude || !u.nr || !T[String(u.nr)] || !/^Erde-[0-9]+[A-Za-z]?$/.test(u.erde)) { return u.erde; }
    return u.erde.replace("Erde-", "Erde-TRN");
  }
  function serienZeile(u) { return u.mude ? "" : String(u.medium || ""); }
  function erstFanwert(u) { return u.mk && u.mk[0] ? u.mk[0] : null; }

  /* ---- Reiter: Spalten [Überschrift, Wert-Funktion, Sortier-Funktion?] und Details ---- */
  var REITER = [
    {
      id: "erden", name: "Erden", bildKey: bildKeyErde, liste: function () {
        // Medium wie in der Weltenbearbeitung (z. B. Erde-1610: „Comic · Videospiel“), wo es von der Hauptliste abweicht; bei Welten mit „ueber“ alle Angaben von dort
        var l = D.universen.map(function (u) {
          var m = (MEHR.medien || {})[u.nr], o = (MEHR.ueber || {})[u.nr];
          if (!m && !o) { return u; }
          var c = Object.assign({}, u);
          if (m) { c.medium = m; }
          if (o) { Object.keys(o).forEach(function (k) { c[k] = o[k]; }); }   // Angaben aus der Weltenbearbeitung (z. B. Erde-1127)
          return c;
        });
        if (D.mude && D.mude.mude) {
          var m = D.mude.mude;
          l.unshift({ erde: "Erde-31081939", untertitel: "Marvel Universe DE", unter: "mude", nr: "31081939", medium: "MUDE-Projekt", jahr: 2026,
            schoepfer: m.wer, mk: [m], zustand: "aktiv", grad: "", name: m.name, ereignisse: "Die Geschichte steht auf der Geschichte-Seite.", mude: true });
        }
        return l.concat(mehrErden);
      },
      gruppe: function (u) { return u.mude ? "MUDE" : (u.gr || GRUPPE[u.unter] || ["", ""])[0]; },
      spalten: [
        ["Erde", function (u) { return "<strong>" + esc(trnErde(u)) + "</strong>"; }, function (u) { if (u.mude) { return -1; } var n = parseInt(String(u.nr || "").replace(/\D/g, ""), 10); return isNaN(n) ? 1e15 : n; }],
        ["Name", function (u) { var s = serienZeile(u); return esc(anzeigeName(u)) + (s ? "<small>" + esc(s) + "</small>" : ""); }, function (u) { return norm(anzeigeName(u)); }],
        ["Gruppe", function (u) { var g = u.mude ? ["MUDE", "eigenes Projekt"] : (u.gr || GRUPPE[u.unter] || ["", ""]); return esc(g[0]) + (g[1] ? "<small>" + esc(g[1]) + "</small>" : ""); }, function (u) { return u.unter || ""; }],
        ["Jahr", function (u) { return u.jahr || ""; }, function (u) { return u.jahr || 9999; }],
        ["Schöpfer", function (u) { return esc(u.schoepfer || (erstFanwert(u) || {}).wer || ""); }, function (u) { return norm(u.schoepfer); }],
        ["Bewohner", function (u) { var m = erstFanwert(u); return m && m.bewohner ? esc(m.bewohner) + "<small>Fanwert</small>" : ""; }],
        ["Status", function (u) { return '<span class="mt-z mt-z--' + esc(u.zustand) + '">' + esc(ZUSTAND[u.zustand] || "") + "</span>"; }, function (u) { return u.zustand; }],
        ["Offiziell", function (u) { return esc(GRAD[u.grad] || ""); }, function (u) { return u.grad || ""; }],
        ["Sonderorte", function (u) { return (u.sonder || []).map(function (k) { return SONDER.filter(function (s) { return s[0] === k; })[0][1]; }).join(", "); }, function (u) { return -(u.sonder || []).length; }],
        ["Hinweis", function (u) { return (u.unlogisch ? '<span class="mt-tag">unlogisch</span>' : "") + (u.kids ? '<span class="mt-tag">Kids</span>' : ""); }],
        ["", function (u) { return u.karte === false ? "" : kartenLink(u.mude ? "31081939" : (u.nr || u.id)); }]
      ],
      details: function (u) {
        var m = erstFanwert(u);
        return [["Beschreibung", u.beschreibung], ["Ganzer Name", u.name], ["Gehört zu", u.zu], ["Medium", u.medium], ["Typ", u.typ], ["Erstauftritt", u.erst], ["Auftritte", u.auftritte], ["Datum", u.datum], ["Status (Text)", u.status],
          ["Bekannte Helden", u.helden], ["Wichtige Ereignisse", u.ereignisse], ["Planeten / Orte", u.orte], ["Alte / andere Namen", u.alt],
          ["Unlogisch, weil", u.unlogisch], ["Extra", u.extra], ["Welt (Fanwert)", m && m.welt], ["Sonne (Fanwert)", m && m.sonne], ["Monde (Fanwert)", m && m.monde],
          ["MittelKap schreibt", m && m.text]];
      },
      // gesucht wird in allem, was im Aufklapp-Fenster steht – auch Serie/Zugehörigkeit (z. B. „Ultimate Spider-Man“, „XD“), Auftritte und Gruppe
      suche: function (u) { return [u.erde, trnErde(u), u.untertitel, u.name, u.schoepfer, u.helden, u.ereignisse, u.medium, u.typ, (u.nrs || []).join(" "), u.alt, u.beschreibung,
        u.zu, u.erst, u.auftritte, u.datum, u.status, u.orte, u.extra, (u.gr || [])[0]].join(" "); },
      unlogisch: function (u) { return u.unlogisch || u.kids; }
    },
    {
      id: "planeten", name: "Planeten", liste: function () { return D.planeten; },
      gruppe: function (p) { return p.bereich || ""; },
      spalten: [
        ["Name", function (p) { return "<strong>" + esc(p.de || p.name) + "</strong>" + (p.de ? "<small>" + esc(p.name) + "</small>" : ""); }, function (p) { return norm(p.de || p.name); }],
        ["Universum", function (p) { return esc([p.heim].concat(p.auchin || []).map(heimName).join(", ")); }, function (p) { return p.heim; }],
        ["Typ", function (p) { return esc(p.typ); }, function (p) { return norm(p.typ); }],
        ["Sonne", function (p) { return esc(p.sonne); }],
        ["Monde", function (p) { return esc(p.monde); }],
        ["Bewohner", function (p) { return esc(p.bewohner); }],
        ["Herrscher", function (p) { return esc(p.herrscher); }],
        ["Status", function (p) { return '<span class="mt-z mt-z--' + esc(p.zustand) + '">' + esc(ZUSTAND[p.zustand] || "") + "</span>"; }, function (p) { return p.zustand; }],
        ["Jahr", function (p) { return zahl(p.datum + " " + p.erst) || ""; }, function (p) { return zahl(p.datum + " " + p.erst) || 9999; }],
        ["", function (p) { return kartenLink(p.heim); }]
      ],
      details: function (p) { return [["Bereich", p.bereich], ["Ort / Galaxie", p.ort], ["Schöpfer", p.schoepfer], ["Erstauftritt", p.erst], ["Datum", p.datum], ["Status (Text)", p.status], ["Wichtige Ereignisse", p.ereignisse], ["Film / TV / Spiele", p.medien], ["Extra", p.extra]]; },
      suche: function (p) { return [p.name, p.de, p.typ, p.universum, p.bewohner, p.herrscher, p.ereignisse].join(" "); }
    },
    {
      id: "reiche", name: "Reiche & Dimensionen", liste: function () { return D.reiche.filter(function (r) { return r.art !== "ort"; }); },
      gruppe: function (r) { return r.art === "yggdrasil" ? "Die zehn Reiche" : "Dimensionen"; },
      spalten: [
        ["Name", function (r) { return "<strong>" + esc(r.de || r.name) + "</strong>" + (r.de ? "<small>" + esc(r.name) + "</small>" : ""); }, function (r) { return norm(r.de || r.name); }],
        ["Art", function (r) { return r.art === "yggdrasil" ? "Reich von Yggdrasil" : esc(r.typ || "Dimension"); }, function (r) { return r.art; }],
        ["Heimat", function (r) { return esc(heimName(r.heim)); }, function (r) { return r.heim; }],
        ["Auch in", function (r) { return esc((r.auchin || []).map(heimName).join(", ")); }],
        ["Herrscher / Bewohner", function (r) { return esc(r.herrscher || r.bewohner); }],
        ["Erstauftritt", function (r) { return esc(r.erst); }],
        ["", function (r) { return kartenLink(r.heim); }]
      ],
      details: function (r) { return [["Typ", r.typ], ["Wichtig", r.ereignisse], ["Im MCU / Filme / Spiele", r.medien], ["Extra", r.extra]]; },
      suche: function (r) { return [r.name, r.de, r.typ, r.herrscher, r.bewohner, r.medien].join(" "); }
    },
    {
      id: "orte", name: "Orte auf der Erde", liste: function () { return D.reiche.filter(function (r) { return r.art === "ort"; }); },
      gruppe: function (r) { return heimName(r.heim); },
      spalten: [
        ["Ort", function (r) { return "<strong>" + esc(r.de || r.name) + "</strong>" + (r.de ? "<small>" + esc(r.name) + "</small>" : ""); }, function (r) { return norm(r.de || r.name); }],
        ["Lage", function (r) { return esc(r.ort); }],
        ["Universum", function (r) { return esc([r.heim].concat(r.auchin || []).map(heimName).join(", ")); }, function (r) { return r.heim; }],
        ["Wer lebt / herrscht dort", function (r) { return esc(r.herrscher); }],
        ["Erstauftritt", function (r) { return esc(r.erst); }],
        ["", function (r) { return kartenLink(r.heim); }]
      ],
      details: function (r) { return [["Im MCU / in Filmen", r.medien]]; },
      suche: function (r) { return [r.name, r.de, r.ort, r.herrscher].join(" "); }
    },
    {
      id: "wesen", name: "Kosmische Wesen", liste: function () { return D.wesen; },
      gruppe: function (w) { return w.bei ? heimName(w.bei) : "überall"; },
      spalten: [
        ["Wesen", function (w) { return "<strong>" + esc(w.de || w.name) + "</strong>" + (w.de ? "<small>" + esc(w.name) + "</small>" : ""); }, function (w) { return norm(w.de || w.name); }],
        ["Rolle", function (w) { return esc(w.typ); }],
        ["Erscheint bei", function (w) { return esc(w.bei ? heimName(w.bei) : "überall (auf der Karte bei Erde-616)"); }, function (w) { return w.bei || "zzz"; }],
        ["Erstauftritt", function (w) { return esc(w.erst); }],
        ["Schöpfer", function (w) { return esc(w.schoepfer); }],
        ["", function (w) { return kartenLink(w.bei || "616"); }]
      ],
      details: function (w) { return [["Im MCU / in Filmen", w.medien]]; },
      suche: function (w) { return [w.name, w.de, w.typ, w.schoepfer].join(" "); }
    },
    {
      id: "sonder", name: "Sonderorte", liste: function () { return D.universen.filter(function (u) { return (u.sonder || []).length; }); },
      gruppe: function () { return ""; },
      spalten: [
        ["Erde", function (u) { return "<strong>" + esc(u.erde) + "</strong><small>" + esc(u.untertitel) + "</small>"; }]
      ].concat(SONDER.map(function (s) {
        return [s[1], function (u) {
          var da = (u.sonder || []).indexOf(s[0]) >= 0;
          return da ? '<span class="mt-ja" title="' + esc((u.sonderQ || {})[s[0]] || "") + '">belegt</span>' : '<span class="mt-nein">–</span>';
        }];
      })).concat([["", function (u) { return kartenLink(u.nr || u.id); }]]),
      details: function (u) { return SONDER.filter(function (s) { return (u.sonder || []).indexOf(s[0]) >= 0; }).map(function (s) { return [s[1] + " – Quelle", (u.sonderQ || {})[s[0]]]; }); },
      suche: function (u) { return [u.erde, u.untertitel].join(" "); }
    }
  ];

  /* ---- Neue Reiter aus der Weltenbearbeitung: Wusstest du? · Zeitabweichungen · Echte Spiele ---- */
  var WELTEN = window.MUDE_WELTEN || [];
  var BELEG = { belegt: "offiziell", fandom: "inoffiziell · Fandom", inoffiziell: "inoffiziell" };
  var mehr = {};
  // Zeitabweichungen: inoffizielle Nummern ebenfalls mit TRN davor (wie im Tab Erden und in der Weltenbearbeitung)
  function trnId(w) {
    if (w.art === "zeitabw" && (w.beleg === "inoffiziell" || w.beleg === "fandom") && /^Erde-[0-9]+[A-Za-z]?$/.test(w.id)) { return w.id.replace("Erde-", "Erde-TRN"); }
    return w.id;
  }
  function weltReiter(id, name, art, hinweis) {
    return {
      id: id, name: name, startSort: -1, bildKey: bildKeyWelt, ordner: function (w) { return w.ordner; }, hinweis: hinweis,
      liste: function () { return WELTEN.filter(function (w) { return w.art === art; }); },
      gruppe: function (w) { return w.kat; },
      spalten: [
        ["Erde", function (w) { return "<strong>" + esc(trnId(w)) + "</strong>"; }, function (w) { return w.nr; }],
        ["Name", function (w) { return '<span class="mt-name2">' + esc(w.name) + "</span>"; }, function (w) { return norm(w.name); }],
        ["Medium", function (w) { return esc(w.medium); }, function (w) { return norm(w.medium); }],
        ["Offiziell", function (w) { return '<span class="mt-nowrap">' + esc(BELEG[w.beleg] || "") + "</span>"; }, function (w) { return w.beleg; }],
        ["Schöpfer", function (w) { return '<span class="mt-kurz">' + esc(w.schoepfer) + "</span>"; }, function (w) { return norm(w.schoepfer); }],
        ["Jahr", function (w) { return esc(w.datum); }, function (w) { return zahl(w.datum) || 9999; }]
      ],
      detailHtml: function (w, key) {
        var lang = w.text.length > 420, auf = !!mehr[key];
        var absaetze = w.text.split(/\n\s*\n/).map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("");
        var h = "<dt class=\"mt-beschr\">Beschreibung</dt><dd class=\"mt-beschr\"><div class=\"mt-text" + (lang && !auf ? " is-klein" : "") + "\">" + absaetze + "</div>" +
          (lang ? '<button type="button" class="mt-mehr" data-mehr="' + esc(key) + '">' + (auf ? "weniger anzeigen" : "mehr anzeigen") + "</button>" : "") + "</dd>";
        [["Bezug zu Marvel", w.warum], ["Schöpfer", w.schoepfer], ["Erstes Erscheinen", w.datum], ["Medium", w.medium],
         [w.abz ? "Gehört zu" : "", w.zu], ["Quelle", w.quelle]].forEach(function (r) {
          if (r[0] && r[1]) { h += "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>"; }
        });
        return h;
      },
      details: function () { return []; },
      suche: function (w) { return [w.id, trnId(w), w.name, w.medium, w.schoepfer, w.ordner, w.text, w.warum].join(" "); }
    };
  }
  REITER.push(
    weltReiter("wusstest", "Wusstest du?", "wusstest", "Werke anderer Marken, die auf Marvel anspielen oder mit Marvel verbunden sind – nach Marke geordnet."),
    weltReiter("zeitabw", "Zeitabweichungen", "zeitabw", "Zeitlinien aus Loki, TVA und Endgame sowie Abzweigungen der Videospiel-Welten – nach Serie und Spiel geordnet."),
    weltReiter("echt", "Echte Spiele", "echt", "Spiele, die man in echt am Tisch spielt: Brett-, Karten- und Rollenspiele.")
  );

  /* ---- Reiter „KI-Bilder“ (ganz unten, Nutzer 28.12.2026) ----
     KI-Bilder sind nur Platzhalter. Sie stehen hier, sind aber sonst nirgends auf der Webseite zu sehen (nicht in der 3D-Karte,
     nicht in der Spiegelwand, nicht im Bildwechsel, nicht in der Tabelle). Quelle: js/welten-bilder.js (W.kiListe). */
  var KIW = window.MUDE_WELTBILDER;
  function kiZeilen() {
    if (!KIW || !KIW.kiListe) { return []; }
    return KIW.kiListe().map(function (b, i) {
      var erde = /^erde-/.test(b.id) ? "Erde-" + b.id.replace(/^erde-/, "") : KIW.titel(b);
      return { id: b.id + "#" + i, erde: erde, bild: b, alt: b.alt || "", art: b.kb ? "KI-Bild (von dir markiert)" : "KI-Platzhalter", nr: b.id };
    });
  }
  var KIZ = null;
  function kiAlle() { return KIZ || (KIZ = kiZeilen()); }
  REITER.push({
    id: "ki", name: "KI-Bilder", startSort: -1, liste: kiAlle,
    hinweis: "KI-Bilder sind nur Platzhalter. Sie stehen nur hier und sind sonst nirgends auf der Webseite zu sehen.",
    gruppe: function (r) { return r.art; },
    spalten: [
      ["Bild", function (r) { return '<img class="mt-kiimg" src="' + esc(KIW.klein(r.bild)) + '" alt="" loading="lazy" width="56" height="56">'; }],
      ["Erde", function (r) { return "<strong>" + esc(r.erde) + "</strong>"; }, function (r) { return norm(r.erde); }],
      ["Was das Bild zeigt", function (r) { return '<span class="mt-name2">' + esc(r.alt) + "</span>"; }, function (r) { return norm(r.alt); }],
      ["Art", function (r) { return esc(r.art); }, function (r) { return r.art; }]
    ],
    details: function () { return []; },
    suche: function (r) { return [r.erde, r.alt, r.art].join(" "); }
  });


  /* ---- Bilder der Welten (js/welten-bilder.js): kleines Bild in der Zeile (wechselt), alle Bilder beim Aufklappen ---- */
  var WB = window.MUDE_WELTBILDER, bilderCache = {}, REDUZIERT = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function bilderFuer(id) {
    if (!WB || !id) { return []; }
    if (!bilderCache[id]) {
      bilderCache[id] = WB.alle ? WB.alle(id) : WB.liste.filter(function (b) { return b.id === id; });
    }
    return bilderCache[id];
  }
  function bildKeyErde(u) { return u.mude ? "universum-31081939" : (u.nr ? "erde-" + u.nr : (u.bk || u.id || "")); }
  function bildKeyWelt(w) { return "erde-" + String(w.id).replace(/^Erde-/, ""); }
  function bildAlt(b) { return b.alt || ""; }
  function thumbHtml(key) {
    var l = bilderFuer(key);
    if (!l.length) { return ""; }
    return '<img class="mt-bild' + (l.length > 1 ? " mt-wechsel" : "") + '" src="' + esc(WB.klein(l[0])) + '" alt="' + esc(bildAlt(l[0])) + '" width="46" height="46" loading="lazy" data-k="' + esc(key) + '" data-i="0">';
  }
  function galerieHtml(key) {
    var l = bilderFuer(key);
    if (!l.length) { return ""; }
    return '<dt class="mt-galerie-dt">Bilder</dt><dd class="mt-galerie-dd"><div class="mt-galerie">' + l.map(function (b, i) {
      return '<button type="button" class="mt-gbild" data-gk="' + esc(key) + '" data-gi="' + i + '" aria-label="Bild ' + (i + 1) + ' von ' + l.length + ' groß anzeigen"><img src="' + esc(WB.klein(b)) +
        '" alt="' + esc(bildAlt(b)) + '" loading="lazy"></button>';
    }).join("") + "</div></dd>";
  }
  var licht = null, lichtKey = "", lichtI = 0;
  // Pfeile und × als SVG – genau in der Mitte der runden Knöpfe (Schriftzeichen sitzen je nach Schrift zu tief)
  function lichtIcon(pfad, gr) {
    return '<svg viewBox="0 0 24 24" width="' + gr + '" height="' + gr + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="' + pfad + '"/></svg>';
  }
  // Groß, aber kleine Bilder höchstens 2,5-fach vergrößern (sonst nur noch Matsch)
  function lichtDeckeln() {
    var im = licht.querySelector("img"), nw = im.naturalWidth, nh = im.naturalHeight;
    im.style.maxWidth = im.style.maxHeight = "";
    if (!nw || !nh) { return; }
    var bw = im.clientWidth, bh = im.clientHeight;
    if (bw && bh && Math.min(bw / nw, bh / nh) > 2.5) {
      im.style.maxWidth = Math.round(nw * 2.5) + "px";
      im.style.maxHeight = Math.round(nh * 2.5) + "px";
    }
  }
  function lichtZeigen() {
    var l = bilderFuer(lichtKey), b = l[lichtI];
    if (!b) { return; }
    var cap = b.foto ? "Foto: " + b.foto.autor + " · " + b.foto.lizenz : (b.ki ? "Bild mit KI erstellt" : "");
    var im = licht.querySelector("img");
    im.style.maxWidth = im.style.maxHeight = "";
    im.onload = lichtDeckeln;
    im.src = WB.datei(b);
    im.alt = bildAlt(b);
    if (im.complete) { lichtDeckeln(); }
    licht.querySelector(".mt-licht__cap").textContent = (lichtI + 1) + " / " + l.length + (cap ? " · " + cap : "");
    licht.querySelector(".mt-licht__vor").hidden = licht.querySelector(".mt-licht__zur").hidden = l.length < 2;
  }
  function lichtOeffnen(key, i) {
    if (!licht) {
      licht = document.createElement("div");
      licht.className = "mt-licht";
      licht.hidden = true;
      licht.setAttribute("role", "dialog");
      licht.setAttribute("aria-label", "Bild groß");
      licht.innerHTML = '<button type="button" class="mt-licht__zu" aria-label="Schließen">' + lichtIcon("M6 6l12 12M18 6L6 18", 22) + "</button>" +
        '<button type="button" class="mt-licht__zur" aria-label="Voriges Bild">' + lichtIcon("M15.5 5l-7 7 7 7", 26) + "</button>" +
        '<figure><img alt=""><figcaption class="mt-licht__cap"></figcaption></figure>' +
        '<button type="button" class="mt-licht__vor" aria-label="Nächstes Bild">' + lichtIcon("M8.5 5l7 7-7 7", 26) + "</button>";
      document.body.appendChild(licht);
      window.addEventListener("resize", function () { if (!licht.hidden) { lichtDeckeln(); } });
      licht.addEventListener("click", function (e) {
        var n = bilderFuer(lichtKey).length;
        if (e.target.closest(".mt-licht__vor")) { lichtI = (lichtI + 1) % n; lichtZeigen(); }
        else if (e.target.closest(".mt-licht__zur")) { lichtI = (lichtI - 1 + n) % n; lichtZeigen(); }
        else if (!e.target.closest("img") || e.target.closest(".mt-licht__zu")) { licht.hidden = true; }
      });
      document.addEventListener("keydown", function (e) {
        if (licht.hidden) { return; }
        var n = bilderFuer(lichtKey).length;
        if (e.key === "Escape") { licht.hidden = true; }
        else if (e.key === "ArrowRight") { lichtI = (lichtI + 1) % n; lichtZeigen(); }
        else if (e.key === "ArrowLeft") { lichtI = (lichtI - 1 + n) % n; lichtZeigen(); }
      });
    }
    lichtKey = key; lichtI = i; licht.hidden = false; lichtZeigen();
  }
  // Welten mit mehreren Bildern wechseln das kleine Bild durch – nur die Bilder, die man gerade sieht. Deckkraft 0,99 statt 1
  // (auch in der CSS-Datei): Beim Sprung zwischen „ganz deckend“ und „durchsichtig“ berechnet der Browser sonst jedes Mal
  // die ganze Tabelle mit fast 4000 Zeilen neu (kleines Ruckeln alle 3,5 Sekunden, 25.12.2026).
  var sichtbareWechsel = [], wechselWache = null;
  if (!REDUZIERT && "IntersectionObserver" in window) {
    wechselWache = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var i = sichtbareWechsel.indexOf(e.target);
        if (e.isIntersecting) { if (i < 0) { sichtbareWechsel.push(e.target); } }
        else if (i >= 0) { sichtbareWechsel.splice(i, 1); }
      });
    });
    window.setInterval(function () {
      if (document.hidden) { return; }
      sichtbareWechsel.forEach(function (im) {
        var l = bilderFuer(im.getAttribute("data-k")), i = (+im.getAttribute("data-i") + 1) % l.length;
        im.style.opacity = "0";
        window.setTimeout(function () { im.src = WB.klein(l[i]); im.alt = bildAlt(l[i]); im.setAttribute("data-i", i); im.style.opacity = "0.99"; }, 250);
      });
    }, 3500);
  }
  function wechselBeobachten() {
    if (!wechselWache) { return; }
    wechselWache.disconnect();
    sichtbareWechsel = [];
    rahmen.querySelectorAll("img.mt-wechsel").forEach(function (im) { wechselWache.observe(im); });
  }

  var aktiv = REITER[0], sortIdx = 0, sortAuf = true, offen = {};

  function baueReiter() {
    $("mt-tabs").innerHTML = REITER.map(function (r) {
      return '<button class="mt-tab" type="button" role="tab" data-r="' + r.id + '" aria-selected="' + (r === aktiv ? "true" : "false") + '">' + esc(r.name) +
        " <small>" + r.liste().length + "</small></button>";
    }).join("");
    var gruppen = [];
    aktiv.liste().forEach(function (x) { var g = aktiv.gruppe(x); if (g && gruppen.indexOf(g) < 0) { gruppen.push(g); } });
    $("mt-gruppe").innerHTML = '<option value="">alle Gruppen</option>' + gruppen.map(function (g) { return '<option value="' + esc(g) + '">' + esc(g) + "</option>"; }).join("");
    $("mt-gruppe").hidden = gruppen.length < 2;
    $("mt-unlogisch").parentNode.hidden = !aktiv.unlogisch;
    var hn = $("mt-reiterhinweis");
    if (hn) { hn.textContent = aktiv.hinweis || ""; hn.hidden = !aktiv.hinweis; }
  }

  // Die aufgeklappte Zeile unter einer Welt
  var zeilenDaten = {};   // Schlüssel der Zeile → Eintrag (für das Aufklappen, gefüllt von zeichne())
  function detailZeile(x, key) {
    var auf = '<tr class="mt-details"><td colspan="' + aktiv.spalten.length + '">', bilder = aktiv.bildKey ? galerieHtml(aktiv.bildKey(x)) : "";
    if (aktiv.detailHtml) { return auf + '<dl class="mt-dl-text">' + bilder + aktiv.detailHtml(x, key) + "</dl></td></tr>"; }
    var det = aktiv.details(x).filter(function (r) { return r[1]; });
    return auf + "<dl>" + bilder + det.map(function (r) {
      var kl = r[0] === "Beschreibung" ? ' class="mt-beschr"' : "";
      return "<dt" + kl + ">" + esc(r[0]) + "</dt><dd" + kl + ">" + esc(de(r[1])) + "</dd>";
    }).join("") + (det.length ? "" : "<dd>Keine weiteren Angaben.</dd>") + "</dl></td></tr>";
  }
  // Auf- und Zuklappen ändert nur diese eine Zeile. Die ganze Tabelle neu zu bauen, dauerte bei jedem Klick über eine halbe Sekunde.
  function detailVon(z) { var n = z.nextElementSibling; return n && n.classList.contains("mt-details") ? n : null; }
  function klappe(z) {
    var k = z.getAttribute("data-key"), alt = detailVon(z);
    if (!zeilenDaten[k]) { return; }
    offen[k] = !offen[k];
    z.classList.toggle("is-offen", !!offen[k]);
    if (alt) { alt.parentNode.removeChild(alt); }
    if (offen[k]) { z.insertAdjacentHTML("afterend", detailZeile(zeilenDaten[k], k)); }
  }

  function zeichne() {
    var q = norm($("mt-suche").value).trim(), gr = $("mt-gruppe").value, mitUnl = $("mt-unlogisch").checked;
    var list = aktiv.liste().filter(function (x) {
      if (gr && aktiv.gruppe(x) !== gr) { return false; }
      if (!mitUnl && aktiv.unlogisch && aktiv.unlogisch(x)) { return false; }
      if (q) { var t = norm(de(aktiv.suche(x))); return q.split(/\s+/).every(function (w) { return t.indexOf(w) >= 0; }); }
      return true;
    });
    var sp = aktiv.spalten[sortIdx];
    if (sp && sp[2]) {
      list.sort(function (a, b) { var x = sp[2](a), y = sp[2](b); return (x < y ? -1 : (x > y ? 1 : 0)) * (sortAuf ? 1 : -1); });
    }
    var h = '<table class="mt-tabelle"><thead><tr>' + aktiv.spalten.map(function (s, i) {
      if (!s[2]) { return "<th>" + esc(s[0]) + "</th>"; }
      var an = i === sortIdx;
      return '<th aria-sort="' + (an ? (sortAuf ? "ascending" : "descending") : "none") + '"><button type="button" data-sort="' + i + '">' + esc(s[0]) +
        '<span aria-hidden="true">' + (an ? (sortAuf ? " ▲" : " ▼") : "") + "</span></button></th>";
    }).join("") + "</tr></thead><tbody>";
    var letzter = null;
    zeilenDaten = {};
    list.forEach(function (x, i) {
      var key = aktiv.id + ":" + (x.id || x.erde || i);
      if (aktiv.ordner && sortIdx < 0 && x.ordner !== letzter) {
        letzter = x.ordner;
        var n = list.filter(function (y) { return y.ordner === x.ordner; }).length;
        h += '<tr class="mt-kopfzeile"><td colspan="' + aktiv.spalten.length + '"><span class="mt-kopf-text">' + esc(x.ordner) + " <small>" + n + "</small></span></td></tr>";
      }
      h += '<tr class="mt-zeile' + (offen[key] ? " is-offen" : "") + '" data-key="' + esc(key) + '" tabindex="0">' +
        aktiv.spalten.map(function (s, ci) {
          var inh = de(s[1](x)), th = (ci === 1 && aktiv.bildKey) ? thumbHtml(aktiv.bildKey(x)) : "";
          return "<td>" + (th ? '<span class="mt-mit-bild">' + th + "<span>" + inh + "</span></span>" : inh) + "</td>";
        }).join("") + "</tr>";
      zeilenDaten[key] = x;
      if (offen[key]) { h += detailZeile(x, key); }
    });
    if (!list.length) { h += '<tr><td colspan="' + aktiv.spalten.length + '" class="mt-leer">Nichts gefunden.</td></tr>'; }
    h += "</tbody></table>";
    rahmen.innerHTML = h;
    wechselBeobachten();
    $("mt-zahl").textContent = list.length + " von " + aktiv.liste().length;
  }

  $("mt-tabs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-r]");
    if (!b) { return; }
    aktiv = REITER.filter(function (r) { return r.id === b.getAttribute("data-r"); })[0];
    sortIdx = aktiv.startSort === undefined ? 0 : aktiv.startSort; sortAuf = true;
    baueReiter();
    zeichne();
    try { history.replaceState(null, "", "#" + aktiv.id); } catch (err) { /* egal */ }
  });
  rahmen.addEventListener("click", function (e) {
    var s = e.target.closest("[data-sort]");
    if (s) {
      var i = +s.getAttribute("data-sort");
      if (i === sortIdx) { sortAuf = !sortAuf; } else { sortIdx = i; sortAuf = true; }
      zeichne();
      return;
    }
    if (e.target.closest("a")) { return; }
    var gb = e.target.closest("[data-gk]");
    if (gb) { lichtOeffnen(gb.getAttribute("data-gk"), +gb.getAttribute("data-gi")); return; }
    var mb = e.target.closest("[data-mehr]");
    if (mb) {
      var mk = mb.getAttribute("data-mehr"), dz = mb.closest(".mt-details"), oben = dz && dz.previousElementSibling, ok = oben && oben.getAttribute("data-key");
      mehr[mk] = !mehr[mk];
      if (!ok || !zeilenDaten[ok]) { zeichne(); return; }
      dz.parentNode.removeChild(dz);
      oben.insertAdjacentHTML("afterend", detailZeile(zeilenDaten[ok], ok));
      var wieder = detailVon(oben).querySelector("[data-mehr]");
      if (wieder) { wieder.focus({ preventScroll: true }); }
      return;
    }
    var z = e.target.closest(".mt-zeile");
    if (z) { klappe(z); }
  });
  rahmen.addEventListener("keydown", function (e) {
    // Links und Knöpfe in der Zeile behalten ihre Tasten; gedrückt halten klappt nur einmal um
    if (!e.target.closest || e.target.closest("a, button")) { return; }
    var z = e.target.closest(".mt-zeile");
    if (z && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); if (!e.repeat) { klappe(z); } }
  });
  var t = 0;
  $("mt-suche").addEventListener("input", function () { window.clearTimeout(t); t = window.setTimeout(zeichne, 120); });
  $("mt-gruppe").addEventListener("change", zeichne);
  $("mt-unlogisch").addEventListener("change", zeichne);

  var start = window.location.hash.slice(1);
  REITER.forEach(function (r) { if (r.id === start) { aktiv = r; sortIdx = r.startSort === undefined ? 0 : r.startSort; } });
  $("mt-stand").textContent = "Stand: " + D.stand + " · " + D.universen.length + " Erden, " + D.planeten.length + " Planeten, " + D.reiche.length +
    " Reiche, Dimensionen und Orte, " + D.wesen.length + " kosmische Wesen";
  $("mt-stand").textContent = $("mt-stand").textContent.replace(D.universen.length + " Erden", (D.universen.length + mehrErden.length) + " Erden");
  baueReiter();
  zeichne();
})();
