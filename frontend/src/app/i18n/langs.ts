/**
 * PLT-03: the app's languages, in one place. Every list of languages, every
 * per-language object and the `Locale` type come from here; a guard test
 * (langs.universal.test.ts) fails on a copy. backend/app/core/langs.py holds
 * the same codes in the same order (a backend test compares them).
 *
 * Adding a language: docs/engineering/adding-a-language.md.
 * No imports here, so data modules can use it without pulling in the i18n store.
 */
export const LANGS = ["ar", "en", "tl", "ur"] as const
export type Locale = (typeof LANGS)[number]

type Info = {
  /** The language's name, written in itself (pickers, the language switcher). */
  label: string
  /** R2. */
  dir: "rtl" | "ltr"
  /** Arabic-script languages show surah names (and other Arabic names) in Arabic letters. */
  script: "arab" | "latn"
  /** BCP-47 language for Intl.PluralRules / ListFormat / DisplayNames. */
  intl: string
  /** Dates and numbers, always with Latin digits (R4). */
  date: string
  /** The app's name as this language writes it (tab title). */
  appName: string
  /** Other prefixes of navigator.language that mean this language (PLT-01 R1 suggestion). */
  device: string[]
}

export const LANG_INFO: Record<Locale, Info> = {
  ar: { label: "العربية", dir: "rtl", script: "arab", intl: "ar", date: "ar-u-nu-latn", appName: "رفيق", device: [] },
  en: { label: "English", dir: "ltr", script: "latn", intl: "en", date: "en-US", appName: "Rafeeq", device: [] },
  tl: { label: "Tagalog", dir: "ltr", script: "latn", intl: "fil", date: "fil-PH", appName: "Rafeeq", device: ["fil"] },
  ur: { label: "اردو", dir: "rtl", script: "arab", intl: "ur", date: "ur-PK-u-nu-latn", appName: "رفیق", device: [] },
}

/** R6: a language whose missing text is shown in another one (same as the backend's FALLBACK). */
export const FALLBACK: Partial<Record<Locale, Locale>> = { ur: "en" }

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LANGS as readonly string[]).includes(v)
const info = (l: string): Info => (isLocale(l) ? LANG_INFO[l] : LANG_INFO.en)

export const isRtl = (l: string) => isLocale(l) && LANG_INFO[l].dir === "rtl"
export const dirOf = (l: string): "rtl" | "ltr" => (isRtl(l) ? "rtl" : "ltr")
export const isArabicScript = (l: string) => isLocale(l) && LANG_INFO[l].script === "arab"
export const intlLang = (l: string) => info(l).intl
export const dateTag = (l: string) => info(l).date

/** PLT-01 R2: the language a link carries (?lang=<code>), only when it is an app language. */
export const linkLocale = (search: URLSearchParams): Locale | null => {
  const l = search.get("lang")
  return isLocale(l) ? l : null
}
