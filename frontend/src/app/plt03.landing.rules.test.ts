/**
 * PLT-03 / PLT-01 on the landing page (product owner 2026-12-10: "adding a
 * language must be universal, not only in the settings"). The landing's one
 * language list (public/landing/lang.js) must equal the app's LOCALES, and
 * every language on it needs auto-detection, a direction, a full dictionary
 * and its <head> alternates. Visual checks (Nastaliq, no clipping, no
 * horizontal scroll at 320/390/1440): screenshots/plt-03-urdu/landing-*.
 */
import { describe, expect, it } from "vitest"

import { LOCALES, dirOf } from "@/app/i18n"
import { guessLocale } from "@/app/stores/device"
import { isOnDemand } from "@/sw/plt11-precache"
import langJs from "../../public/landing/lang.js?raw"
import landingJs from "../../public/landing/landing.js?raw"
import landingHtml from "../../public/landing/index.html?raw"
import landingCss from "../../public/landing/landing.css?raw"
import bootTitleJs from "../../public/boot-title.js?raw"

type LandingLang = { code: string; dir: "rtl" | "ltr"; name: string; short: string; match: string[]; wordmark: string; og: string; font?: string }

/** Run lang.js against a fake page and return what it decided. */
function runLang(opts: { language?: string; search?: string; saved?: string | null } = {}) {
  const classes = new Set(["i18n-pending"])
  const root = { lang: "", dir: "", classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } }
  const preloads: Record<string, string>[] = []
  const doc = { documentElement: root, head: { appendChild: (el: Record<string, string>) => preloads.push(el) }, createElement: () => ({}) }
  const win: { RafeeqLandingLangs?: LandingLang[] } = {}
  new Function("window", "document", "location", "localStorage", "navigator", "matchMedia", "setTimeout", langJs)(
    win,
    doc,
    { search: opts.search ?? "" },
    { getItem: () => opts.saved ?? null },
    { language: opts.language ?? "ar" },
    () => ({ matches: false }),
    () => 0,
  )
  return { lang: root.lang, dir: root.dir, langs: win.RafeeqLandingLangs!, preloads, pending: classes.has("i18n-pending") }
}

const LANGS = runLang().langs
/** The copy object in landing.js (plain data). */
const T: Record<string, Record<string, string>> = new Function("return " + landingJs.match(/var T = (\{[\s\S]*?\n {2}\});\n/)![1])()
const doc = () => new DOMParser().parseFromString(landingHtml, "text/html")

describe("plt-03 the landing page has every language of the app", () => {
  it("plt03_r1_the_landing_language_list_is_the_apps_list", () => {
    // A new language in i18n/index.ts LOCALES fails here until lang.js has it too.
    expect(LANGS.map((l) => l.code)).toEqual(LOCALES.map((l) => l.code))
    for (const l of LANGS) {
      expect(l.dir).toBe(dirOf(l.code as never))
      expect(l.name).toBe(LOCALES.find((x) => x.code === l.code)!.label)
    }
  })

  it("plt03_r1_every_landing_language_has_the_whole_page_translated", () => {
    const d = doc()
    const keys = new Set(["title", "description"])
    d.querySelectorAll("[data-i18n]").forEach((el) => keys.add(el.getAttribute("data-i18n")!))
    d.querySelectorAll("[data-i18n-html]").forEach((el) => keys.add(el.getAttribute("data-i18n-html")!))
    d.querySelectorAll("[data-i18n-attr]").forEach((el) => el.getAttribute("data-i18n-attr")!.split(";").forEach((p) => keys.add(p.split(":")[1].trim())))
    keys.add("path.n1").add("path.start").add("mercy.paused") // drawn by landing.js
    for (const l of LANGS.slice(1)) {
      // the first language is written in the HTML
      const missing = [...keys].filter((k) => !(T[l.code]?.[k] ?? "").trim())
      expect(missing, l.code).toEqual([])
    }
    for (const k of ["title", "description", "brand", "langNav", "chaptersNav"]) expect(T[LANGS[0].code][k]).toBeTruthy()
  })

  it("plt03_r1_the_head_announces_every_language", () => {
    const d = doc()
    const hreflang = [...d.querySelectorAll('link[rel="alternate"][hreflang]')].map((e) => e.getAttribute("hreflang")).filter((h) => h !== "x-default")
    expect(hreflang).toEqual(LANGS.map((l) => l.code))
    const og = [d.querySelector('meta[property="og:locale"]')!, ...d.querySelectorAll('meta[property="og:locale:alternate"]')].map((e) => e.getAttribute("content"))
    expect(og).toEqual(LANGS.map((l) => l.og))
  })

  it("plt03_r1_the_switcher_is_written_from_the_one_list", () => {
    const d = doc()
    expect(d.getElementById("langNav")).not.toBeNull()
    expect(d.querySelectorAll(".lang a")).toHaveLength(0) // no second list in the HTML
    expect(landingJs).toMatch(/var LANGS = window\.RafeeqLandingLangs/)
    expect(landingHtml.indexOf("/landing/lang.js")).toBeLessThan(landingHtml.indexOf("/landing/landing.js"))
    expect(landingJs).not.toMatch(/LANG === "ar"|LANG !== "ar"/) // direction and wordmark come from the list
  })
})

describe("plt-01 r1 the landing page starts in the visitor's language", () => {
  it.each(["ur", "ur-PK", "ur-IN", "ar-SA", "en-US", "tl", "fil-PH", "fr-FR"])("plt01_r1_device_language_%s_matches_the_app", (language) => {
    const r = runLang({ language })
    expect(r.lang).toBe(guessLocale(language))
    expect(r.dir).toBe(dirOf(guessLocale(language)))
  })

  it("plt01_r1_an_urdu_phone_reads_the_landing_right_to_left", () => {
    expect(runLang({ language: "ur-PK" })).toMatchObject({ lang: "ur", dir: "rtl" })
  })

  it("plt01_r2_the_chosen_language_wins_over_the_device", () => {
    expect(runLang({ language: "en-US", search: "?lang=ur" }).lang).toBe("ur")
    expect(runLang({ language: "en-US", saved: "ur" }).lang).toBe("ur")
    expect(runLang({ language: "ur-PK", search: "?lang=xx" }).lang).toBe("ur") // unknown: the device decides
  })

  it("plt01_r2_links_into_the_app_carry_the_landing_language", () => {
    expect(landingJs).toContain('"/app/?lang=" + encodeURIComponent(LANG)')
    expect(doc().querySelector('a[href="/app/mentor-apply"]')!.hasAttribute("data-app")).toBe(true)
    expect(landingJs).toMatch(/querySelectorAll\("\[data-start\], \[data-app\]"\)/)
  })
})

describe("plt-03 r2 Urdu on the landing page", () => {
  const urText = () =>
    Object.values(T.ur)
      .join(" ")
      .replace(/<span lang="ar"[^>]*>[^<]*<\/span>/g, "") // the Arabic book title is Arabic on purpose
      .replace(/<[^>]+>/g, "")

  it("plt03_r2_the_urdu_copy_is_urdu_not_arabic_letters", () => {
    // Arabic yeh, kaf, heh and teh marbuta are Arabic-keyboard slips in Urdu (ی ک ہ).
    expect(urText()).not.toMatch(/[يكهة]/)
    expect(urText()).toMatch(/[ںےٹڈڑ]/)
    expect(T.ur["hero.title"]).toBe("اپنے سفر میں آپ اکیلے نہیں ہیں") // the app's tagline (ur.ts app.tagline)
  })

  it("plt03_r2_the_urdu_copy_is_flagged_for_native_review_like_ur_ts", () => {
    expect(landingJs).toMatch(/Urdu[^*]*needs review by a fluent Urdu speaker/)
  })

  it("plt03_r2_nastaliq_only_for_urdu_readers_and_never_precached", () => {
    const ur = runLang({ language: "ur-PK" })
    expect(ur.preloads).toHaveLength(1)
    expect(ur.preloads[0]).toMatchObject({ rel: "preload", as: "font", crossOrigin: "anonymous" })
    expect(isOnDemand(ur.preloads[0].href.slice(1))).toBe(true) // fonts/** is on demand (PLT-11 R2)
    for (const language of ["ar", "en", "tl"]) expect(runLang({ language }).preloads).toHaveLength(0)
    // every rule that names the face (apart from @font-face) applies under lang="ur" only
    const rules = [...landingCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[2].includes("Noto Nastaliq Urdu"))
    expect(rules.length).toBeGreaterThan(1)
    for (const [, selector] of rules) if (!selector.includes("@font-face")) expect(selector).toContain(":root:lang(ur)")
    expect(landingCss).toContain(`url("${LANGS.find((l) => l.code === "ur")!.font}")`)
  })

  it("plt03_r2_urdu_lines_are_taller_than_arabic", () => {
    const block = landingCss.slice(landingCss.indexOf(":root:lang(ur) {"))
    const lh = (name: string) => Number(block.match(new RegExp(`${name}: ([\\d.]+)`))![1])
    expect(lh("--lh-body")).toBeGreaterThanOrEqual(2)
    expect(lh("--lh-display")).toBeGreaterThanOrEqual(2)
  })

  it("plt03_r1_the_page_names_urdu_where_it_lists_the_languages", () => {
    expect(doc().querySelector('[data-i18n="bloom.note"]')!.textContent).toContain("الأردية")
    expect(T.en["bloom.note"]).toContain("Urdu")
    expect(T.tl["bloom.note"]).toContain("Urdu")
    expect(T.ur["bloom.note"]).toContain("اردو")
  })
})

describe("plt-03 r2 the app's boot files know Urdu", () => {
  const runBoot = (state: object) => {
    localStorage.setItem("rafeeq.device", JSON.stringify({ state, version: 2 }))
    new Function(bootTitleJs)()
    return { title: document.title, lang: document.documentElement.lang, dir: document.documentElement.dir }
  }

  it("plt03_r2_an_urdu_device_gets_its_title_and_direction_before_the_app_loads", () => {
    expect(runBoot({ locale: "ur" })).toEqual({ title: "رفیق", lang: "ur", dir: "rtl" })
    expect(runBoot({ locale: "tl" })).toEqual({ title: "Rafeeq", lang: "tl", dir: "ltr" })
    expect(runBoot({ locale: "ar" })).toEqual({ title: "رفيق", lang: "ar", dir: "rtl" })
    expect(runBoot({ locale: "ur", discreet: true }).title).toBe("Notes")
    for (const l of LOCALES) expect(runBoot({ locale: l.code }).dir, l.code).toBe(l.dir) // a new RTL language can't be forgotten here
    localStorage.clear()
  })
})
