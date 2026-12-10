/* PLT-05 R3: the tab title is right from the first moment, before the app
 * loads. In discreet mode it is «Notes» at once (before, the static title
 * showed until React replaced it). A classic script, not inline, because the
 * CSP allows scripts from 'self' only. Reads the device settings that
 * stores/device.ts persists; nothing leaves the device. Kept in step with
 * AppLayout.tsx::useDocumentLocale (title, lang, dir) and i18n/index.ts
 * (LOCALES: the names in each script, isRtl: Arabic and Urdu read right to left). */
;(function () {
  var title = "Rafeeq"
  var names = { ar: "رفيق", ur: "رفیق" }
  var rtl = { ar: true, ur: true }
  try {
    var saved = JSON.parse(localStorage.getItem("rafeeq.device") || "null")
    var s = saved && saved.state
    if (s && s.discreet) title = "Notes"
    else if (s && names[s.locale]) title = names[s.locale]
    // PLT-03 R2: the saved language and its direction before the first paint
    if (s && typeof s.locale === "string" && /^[a-z]{2}$/.test(s.locale)) {
      document.documentElement.lang = s.locale
      document.documentElement.dir = rtl[s.locale] ? "rtl" : "ltr"
    }
  } catch {
    /* blocked or unreadable storage: keep the neutral default */
  }
  document.title = title
})()
