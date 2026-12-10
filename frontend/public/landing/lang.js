/* The landing page's languages: the ONE list. Adding a language is this entry
   plus its copy in landing.js (T); the switcher, auto-detection, direction,
   wordmark, font and the links into the app all read it from here.
   src/app/plt03.landing.rules.test.ts fails when it differs from the app's
   LOCALES (frontend/src/app/i18n/index.ts), or when the static <head>
   alternates (hreflang, og:locale) or a dictionary in landing.js miss one.
     match: navigator.language prefixes (mirrors guessLocale() in stores/device.ts)
     wordmark: which logo file (rafeeq-wordmark-<x>-*.svg)
     font: a face only this language needs, preloaded only when it is active */
(function () {
  var LANGS = [
    { code: "ar", dir: "rtl", name: "العربية", short: "ع", match: ["ar"], wordmark: "ar", og: "ar_SA" },
    { code: "en", dir: "ltr", name: "English", short: "EN", match: ["en"], wordmark: "en", og: "en_US" },
    { code: "tl", dir: "ltr", name: "Tagalog", short: "TL", match: ["tl", "fil"], wordmark: "en", og: "tl_PH" },
    { code: "ur", dir: "rtl", name: "اردو", short: "اردو", match: ["ur"], wordmark: "ar", og: "ur_PK",
      font: "/fonts/noto-nastaliq-urdu/NotoNastaliqUrdu-v23-arabic-wght.woff2" }
  ];
  window.RafeeqLandingLangs = LANGS;

  /* Language before first paint: ?lang > saved choice > device language > Arabic. */
  var d = document.documentElement, q = null, s = null;
  var find = function (code) { for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i]; return null; };
  d.classList.add("js");
  try { q = new URLSearchParams(location.search).get("lang"); } catch (e) {}
  try { s = localStorage.getItem("rafeeq.landing.lang"); } catch (e) {}
  var n = (navigator.language || "ar").toLowerCase(), g = LANGS[0];
  for (var i = 0; i < LANGS.length; i++) for (var j = 0; j < LANGS[i].match.length; j++) if (n.indexOf(LANGS[i].match[j]) === 0) g = LANGS[i];
  var L = find(q) || find(s) || g;
  d.lang = L.code; d.dir = L.dir;
  if (L.font) {
    // Only this language's readers download its face (e.g. Nastaliq for Urdu).
    var f = document.createElement("link");
    f.rel = "preload"; f.as = "font"; f.type = "font/woff2"; f.crossOrigin = "anonymous"; f.href = L.font;
    document.head.appendChild(f);
  }
  if (L === LANGS[0]) d.classList.remove("i18n-pending");
  else setTimeout(function () { d.classList.remove("i18n-pending"); }, 1500);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) d.classList.add("rm");
})();
