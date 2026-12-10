/**
 * PLT-03 / PLT-01 Urdu (product owner 2026-12-10, PR #132): one test per
 * example that touches the UI, named plt0x_r<rule>_…, plus the Urdu
 * dictionary, plural, fallback, font and size rules around them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter, Route, Routes } from "react-router"

import { LOCALES, dirOf, isRtl, loadLocale, translate, type Key } from "@/app/i18n"
import { en } from "@/app/i18n/en"
import { ur } from "@/app/i18n/ur"
import { tl } from "@/app/i18n/tl"
import { PLURALS } from "@/app/i18n/plurals"
import { isolateLatinDeep } from "@/app/i18n/bidi"
import { guessLocale, useDevice } from "@/app/stores/device"
import { useLearning } from "@/app/stores/learning"
import { useAuth } from "@/app/stores/auth"
import { isOnDemand } from "@/sw/plt11-precache"
import { FALLBACK_TEXT, readLocale } from "@/sw/plt13-push"
import { suraName } from "@/app/lesson/suras"
import urduCss from "@/styles/urdu.css?raw"
import indexCss from "@/index.css?raw"
import urSource from "@/app/i18n/ur.ts?raw"
import type { Content, Lesson, Unit } from "@/app/learning/types"
import { orderedLessons } from "@/app/learning/path"

function makeContent(): Content {
  const ids = ["u01-l1", "u01-l2"]
  const units: Unit[] = [{ id: "u01", order: 1, title: "پہلے دن کی رہنمائی", badge_name: "", source_credit: "", lessons: ids, approved: true }]
  const lessons: Record<string, Lesson> = {}
  ids.forEach((id, i) => {
    lessons[id] = { id, unit: "u01", order: i + 1, title: `سبق ${i + 1}`, cards: [{ id: `${id}-c`, kind: "text", text: id }], objectives: [], exercises: [], approved: true }
  })
  return { lang: "ur", preview: false, units, lessons }
}
const content = makeContent()
const lessons = orderedLessons(content.units, content.lessons)
vi.mock("@/app/learning/useContent", () => ({
  useContent: () => ({ content, isLoading: false, isError: false, refetch: () => undefined, lessons, preview: false }),
}))

const { default: Welcome } = await import("@/app/pages/Welcome")
const { default: Home } = await import("@/app/pages/Home")
const { useDocumentLocale } = await import("@/app/AppLayout")
const { VerseBlock } = await import("@/app/lesson/VerseBlock")

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })
let urls: string[] = []
function stubFetch(handler: (url: string) => Response | undefined = () => undefined) {
  urls = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      urls.push(url)
      return handler(url) ?? json({ detail: "not found" }, 404)
    }),
  )
}
function DocLocale({ children }: { children: React.ReactNode }) {
  useDocumentLocale()
  return <>{children}</>
}
const wrap = (ui: React.ReactNode, entry = "/") =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="*" element={<DocLocale>{ui}</DocLocale>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
const setLanguage = (lang: string) => Object.defineProperty(navigator, "language", { configurable: true, get: () => lang })
const JSDOM_LANG = navigator.language
const ur_ = (k: Key, v?: Record<string, string | number>) => translate("ur", k, v)

beforeEach(async () => {
  await loadLocale("ur")
  Element.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }))
  useDevice.setState({ locale: "ar", onboarded: true, placementOffered: true, city: null, organizedHome: false })
  useAuth.getState().set({ token: null, me: null, ready: true })
  stubFetch()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  setLanguage(JSDOM_LANG)
  localStorage.clear()
})

describe("plt-01-r1 the first screen: «اردو» in its own script, suggested on an Urdu phone", () => {
  it("plt01_r1_urdu_phone_sees_urdu_suggested_in_its_own_script", async () => {
    expect(guessLocale("ur-PK")).toBe("ur")
    expect(guessLocale("ur")).toBe("ur")
    setLanguage("ur-PK")
    useDevice.setState({ onboarded: false })
    wrap(<Welcome />, "/welcome")
    const urdu = screen.getByRole("button", { name: /اردو/ })
    expect(urdu.getAttribute("lang")).toBe("ur")
    expect(urdu.getAttribute("dir")).toBe("rtl")
    expect(within(urdu).getByText(ur_("onb.lang.suggested"))).toBeTruthy() // the badge in Urdu, not English
    expect(within(screen.getByRole("button", { name: /English/ })).queryByText("Suggested")).toBeNull()
    fireEvent.click(urdu)
    expect(useDevice.getState().locale).toBe("ur")
    expect(screen.getByText(ur_("onb.intro.title"))).toBeTruthy()
  })

  it("plt01_r1_urdu_is_the_fourth_language_written_in_its_own_script", () => {
    expect(LOCALES.find((l) => l.code === "ur")).toEqual({ code: "ur", label: "اردو", dir: "rtl" })
  })

  it("plt01_r2_a_link_with_lang_ur_starts_in_urdu", () => {
    useDevice.setState({ onboarded: false })
    wrap(<Welcome />, "/welcome?lang=ur")
    expect(screen.getByText(ur_("onb.intro.title"))).toBeTruthy()
    expect(useDevice.getState().locale).toBe("ur")
  })
})

describe("plt-03-r1 every screen and text in Urdu too; changing language keeps progress", () => {
  it("plt03_r1_urdu_has_every_key_of_english_none_empty", () => {
    const keys = Object.keys(en) as Key[]
    expect(keys.filter((k) => !(k in ur))).toEqual([])
    expect(Object.keys(ur).filter((k) => !(k in en))).toEqual([])
    expect(keys.filter((k) => !ur[k].trim())).toEqual([])
    // Same placeholders, so no {name} is ever shown raw.
    const ph = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join()
    expect(keys.filter((k) => ph(en[k]) !== ph(ur[k]))).toEqual([])
  })

  it("plt03_r1_urdu_is_written_in_urdu_letters_not_arabic_ones", () => {
    // ي ك ه are Arabic; Urdu writes ی ک ہ (Sharia quotes in Arabic would be exempt; there are none in UI copy).
    expect(Object.entries(ur).filter(([, v]) => /[يكه]/.test(v)).map(([k]) => k)).toEqual([])
  })

  it("plt03_r1_the_urdu_human_button_matches_the_urdu_danger_reply", () => {
    // content/knowledge/fixed-replies.json (ur) tells the learner to tap this exact label.
    expect(ur["ask.human"]).toBe("مجھے انسان سے بات کرنی ہے")
  })

  it("plt03_r1_urdu_is_flagged_for_native_review_like_tagalog", () => {
    expect(urSource).toMatch(/Needs review by a fluent Urdu speaker/)
  })

  it("plt03_r1_changing_from_urdu_to_english_keeps_the_lessons_done", () => {
    const completed = { "u01-l1": { first: "2026-12-01", last: "2026-12-01", times: 1 } }
    useLearning.setState({ completed } as Partial<ReturnType<typeof useLearning.getState>>)
    useDevice.getState().set({ locale: "ur" })
    useDevice.getState().set({ locale: "en" })
    expect(Object.keys(useLearning.getState().completed)).toEqual(["u01-l1"])
  })
})

describe("plt-03-r2 Urdu is right to left like Arabic, in Nastaliq", () => {
  it("plt03_r2_imran_opens_home_in_urdu_right_to_left_in_nastaliq", async () => {
    expect(dirOf("ur")).toBe("rtl")
    expect(isRtl("ur")).toBe(true)
    useDevice.setState({ locale: "ur" })
    wrap(<Home />, "/")
    await waitFor(() => expect(document.documentElement.lang).toBe("ur"))
    expect(document.documentElement.dir).toBe("rtl")
    expect(document.title).toBe("رفیق")
    expect(await screen.findByText(ur_("home.start"))).toBeTruthy() // Home's copy is Urdu
    // The Nastaliq face is named only under lang="ur", first in every UI stack.
    const block = urduCss.match(/:root:lang\(ur\)\s*\{([^}]*)\}/)![1]
    for (const v of ["--rf-font-sans", "--rf-font-display", "--rf-font-text"]) {
      expect(block).toMatch(new RegExp(`${v}:\\s*"Noto Nastaliq Urdu",`))
    }
    expect(indexCss).toContain('@import "./styles/urdu.css"')
  })

  it("plt03_r2_nastaliq_lines_are_taller_than_the_brand_scale", () => {
    const lh = (cls: string) => Number(urduCss.match(new RegExp(`\\.${cls}:lang\\(ur\\) \\{ line-height: var\\(--tw-leading, (\\d+)px\\)`))![1])
    const size = { "text-body": 17, "text-reading": 19, "text-label": 15, "text-h1": 40, "text-h3": 22 }
    for (const [cls, px] of Object.entries(size)) expect(lh(cls) / px, cls).toBeGreaterThanOrEqual(2)
  })

  it("plt03_r2_the_nastaliq_font_is_self_hosted_and_never_precached_for_everyone", () => {
    const src = urduCss.match(/src:\s*url\("\/(fonts\/noto-nastaliq-urdu\/[^"]+\.woff2)"\)/)![1]
    expect(isOnDemand(src)).toBe(true) // fetched on first use by Urdu readers, then kept by the worker (PLT-11 R1)
    expect(isOnDemand("assets/ur-AbC123.js")).toBe(true) // the Urdu dictionary chunk too
    expect(isOnDemand("assets/index-AbC123.js")).toBe(false)
  })
})

describe("plt-03-r3 Sharia Arabic stays in its Arabic script inside an Urdu page", () => {
  it("plt03_r3_imran_reads_a_verse_in_arabic_script_with_its_urdu_meaning_after_it", async () => {
    useDevice.setState({ locale: "ur" })
    const meaning = "کہہ دیجیے کہ وه اللہ تعالیٰ ایک (ہی) ہے"
    stubFetch(() =>
      json({
        ayat: [{ aya: 1, arabic: "قُلۡ هُوَ ٱللَّهُ أَحَدٌ", translation: meaning, url: "" }],
        source: { name: "QuranEnc", translation: "urdu_junagarhi", version: "1" },
      }),
    )
    const { container } = wrap(<VerseBlock quran={{ sura: 112, ayat: [1, 1] }} />, "/learn")
    const verse = await waitFor(() => {
      const q = container.querySelector("blockquote")
      if (!q) throw new Error("not yet")
      return q
    })
    expect(urls[0]).toContain("lang=ur") // the server sends the Junagarhi meaning
    expect(verse.getAttribute("lang")).toBe("ar")
    expect(verse.getAttribute("dir")).toBe("rtl")
    expect(verse.className).toContain("font-quran") // Amiri Quran, never Nastaliq
    expect(verse.textContent).toContain("قُلۡ هُوَ ٱللَّهُ أَحَدٌ") // unchanged
    const m = screen.getByText(meaning)
    expect(m.closest("[lang]")?.getAttribute("lang")).not.toBe("ar") // the meaning reads in Urdu (Nastaliq)
    expect(verse.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // Inside Urdu, anything marked lang="ar" gets the Arabic stacks back.
    const reset = urduCss.match(/:root:lang\(ur\) :not\(:lang\(ur\)\)\s*\{([^}]*)\}/)![1]
    expect(reset).not.toContain("Nastaliq")
    expect(reset).toMatch(/--rf-font-text:\s*"thmanyah serif text", "Noto Naskh Arabic Variable"/)
  })

  it("plt03_r3_sura_names_stay_arabic_for_urdu_readers", () => {
    expect(suraName(112, "ur")).toBe("الإخلاص")
  })
})

describe("plt-03-r4 Latin digits in Urdu too", () => {
  it("plt03_r4_no_urdu_or_arabic_indic_digits_in_the_urdu_copy", () => {
    expect(Object.values(ur).filter((s) => /[٠-٩۰-۹]/.test(s))).toEqual([])
    expect(ur_("path.lessonsCount", { n: 12 })).toContain("12")
  })
})

describe("plt-03-r6 a missing Urdu string shows in English, never a code", () => {
  it("plt03_r6_a_missing_urdu_string_shows_in_english", () => {
    const key: Key = "nav.home"
    const saved = ur[key]
    try {
      ;(ur as Record<string, string>)[key] = ""
      expect(translate("ur", key)).toBe(en[key])
    } finally {
      ;(ur as Record<string, string>)[key] = saved
    }
    expect(translate("ur", "no.such.key" as Key)).not.toBe("no.such.key")
  })

  it("plt03_r6_english_fallback_lesson_text_keeps_its_order_in_the_urdu_page", () => {
    const view = isolateLatinDeep({ id: "u01-l1", title: "I Bear Witness", text: "(To bear witness that Muhammad is the Messenger of Allah).", ur: "میں گواہی دیتا ہوں", img: "/media/a.png" })
    expect(view.title).toBe("⁦I Bear Witness⁩")
    expect(view.text.startsWith("⁦")).toBe(true)
    expect(view.id).toBe("u01-l1") // ids and links untouched
    expect(view.img).toBe("/media/a.png")
    expect(view.ur).toBe("میں گواہی دیتا ہوں")
  })
})

describe("plt-03 Urdu plurals: one / other, like English", () => {
  it("plt03_plural_one_and_other_in_urdu", () => {
    expect(ur_("path.lessonsCount", { n: 1 })).toBe("1 سبق")
    expect(ur_("path.lessonsCount", { n: 4 })).toBe("4 اسباق")
    expect(Object.keys(PLURALS.ur ?? {}).every((k) => k in en)).toBe(true)
    expect(Object.values(PLURALS.ur ?? {}).every((f) => Object.keys(f).join() === "one")).toBe(true)
  })
})

describe("plt-13 push fallback text in Urdu (MOT-05 R3 neutral words)", () => {
  it("plt13_r2_an_urdu_phone_gets_the_neutral_reminder_in_urdu", async () => {
    expect(await readLocale(undefined, "ur-PK")).toBe("ur")
    expect(FALLBACK_TEXT.ur.title).toBe("آپ کے لیے ایک لمحہ")
    expect(Object.keys(FALLBACK_TEXT)).toEqual(["ar", "en", "tl", "ur"])
    expect(tl["org.missing.f.ur"]).toBeTruthy()
  })
})
