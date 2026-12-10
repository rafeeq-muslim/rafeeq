/**
 * PLT-03: every screen in Arabic, English, Tagalog and Urdu, RTL and LTR.
 * Dictionaries are plain objects shipped with the app (no runtime CDN).
 * UI copy only: Sharia text never lives here; it comes from approved content.
 *
 * Urdu (added 2026-12-10) is its own chunk, fetched only for a learner who
 * picks it (or whose phone suggests it), so the shell everyone precaches does
 * not grow (PLT-11 R6). Until it arrives a string shows in English (R6).
 */
import { create } from "zustand"
import { useDevice } from "@/app/stores/device"
import { ar } from "./ar"
import { en } from "./en"
import { tl } from "./tl"
import { pluralForm } from "./plurals"

export type Locale = "ar" | "en" | "tl" | "ur"
export type Dict = Record<keyof typeof ar, string>
export type Key = keyof Dict

const dicts: Partial<Record<Locale, Dict>> = { ar, en, tl }

/** Dictionaries loaded on demand (one chunk each, not precached for everyone). */
const lazyDicts: Partial<Record<Locale, () => Promise<Dict>>> = {
  ur: () => import("./ur").then((m) => m.ur),
}

export const LOCALES: { code: Locale; label: string; dir: "rtl" | "ltr" }[] = [
  { code: "ar", label: "العربية", dir: "rtl" },
  { code: "en", label: "English", dir: "ltr" },
  { code: "tl", label: "Tagalog", dir: "ltr" },
  { code: "ur", label: "اردو", dir: "rtl" },
]

/** PLT-03 R2: Arabic and Urdu read right to left. */
export const isRtl = (l: string) => l === "ar" || l === "ur"
export const dirOf = (l: Locale): "rtl" | "ltr" => (isRtl(l) ? "rtl" : "ltr")

/** Bumped when a lazy dictionary arrives, so screens re-render in it. */
const useLoaded = create<{ loaded: Locale[] }>()(() => ({ loaded: [] }))
const pending = new Map<Locale, Promise<void>>()

/** Fetch a lazy dictionary once (no-op for the bundled ones). */
export function loadLocale(locale: Locale): Promise<void> {
  const load = lazyDicts[locale]
  if (dicts[locale] || !load) return Promise.resolve()
  if (!pending.has(locale)) {
    pending.set(
      locale,
      load().then(
        (d) => {
          dicts[locale] = d
          useLoaded.setState((s) => ({ loaded: [...s.loaded, locale] }))
        },
        // Offline before it was ever fetched: English for now (R6), retried on the next change.
        () => void pending.delete(locale),
      ),
    )
  }
  return pending.get(locale)!
}

// Whatever the learner picks is fetched at once.
void loadLocale(useDevice.getState().locale)
useDevice.subscribe((s) => void loadLocale(s.locale))

/** Replace {name} placeholders. */
function fill(s: string, vars?: Record<string, string | number>) {
  if (!vars) return s
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""))
}

export function translate(locale: Locale, key: Key, vars?: Record<string, string | number>) {
  // Numbers arrive formatted ("1,200"); the plural form needs the value.
  const n = vars?.n !== undefined ? Number(String(vars.n).replace(/,/g, "")) : NaN
  const form = Number.isFinite(n) && (dicts[locale] || locale === "ar" || locale === "en") ? pluralForm(locale, key, n) : undefined
  // PLT-03 R6: a string missing (or left empty) in Tagalog or Urdu shows in
  // English, then Arabic (the source of every key); never the key itself.
  return fill(form ?? (dicts[locale]?.[key] || en[key] || ar[key] || ""), vars)
}

export function useT() {
  const locale = useDevice((s) => s.locale)
  useLoaded((s) => s.loaded.length) // re-render once a lazy dictionary arrives
  return {
    locale,
    dir: dirOf(locale),
    t: (key: Key, vars?: Record<string, string | number>) => translate(locale, key, vars),
    /** Pick the learner's language from a {ar,en,tl,ur} content object. */
    pick: (obj: Partial<Record<Locale, string>> | undefined | null) => (obj ? obj[locale] ?? "" : ""),
  }
}

/** Latin digits everywhere (brand guide), with locale grouping. */
export const num = (n: number) => n.toLocaleString("en-US")
