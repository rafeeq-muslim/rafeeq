/**
 * Device-level settings (PLT). Persisted locally; nothing here leaves the
 * device except the random install ID inside anonymous events (MOT-07 R4).
 */
import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Locale } from "@/app/i18n"
import { LANGS, LANG_INFO } from "@/app/i18n/langs"

export type City = { id: string; name: Record<string, string>; country: string; lat: number; lng: number; tz: string }
/** PLT-04: light, dark, or "system" (follow the device's own setting). */
export type Theme = "light" | "dark" | "system"

type DeviceState = {
  installId: string
  locale: Locale
  /** PLT-04: follows the device («حسب الجهاز») unless the learner picks light or dark in «حسابي». */
  theme: Theme
  onboarded: boolean
  placementOffered: boolean
  shareEvents: boolean
  quickExit: boolean
  discreet: boolean
  firstOpenedAt: string
  city: City | null
  askConsent: boolean // KNW-10 R5: off until the learner turns it on
  dismissedSaveSheet: boolean
  /** Team accounts: show lessons still in Sharia review (never for learners). */
  preview: boolean
  /** MOT-05: mirrors the server reminder for this device's push subscription. */
  reminderOn: boolean
  reminderTime: string
  /** PLT-06 R2: mirrors the server «replies from a person» switch of this device. */
  repliesOn: boolean
  /** PLT-07 R3: the Rafeeq tone (plays only once an approved tone exists). */
  toneOn: boolean
  /** PLT-09: the server setting PLT09_ORGANIZED_HOME as last read (on by default; offline keeps it). */
  organizedHome: boolean
  set: (patch: Partial<Omit<DeviceState, "set">>) => void
}

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)

/** PLT-01 R1: the device's language, suggested on the first screen. */
export function guessLocale(language = typeof navigator !== "undefined" ? navigator.language : "ar"): Locale {
  const l = (language || "ar").toLowerCase()
  // Every app language by its code or another name the device may give it (fil for Tagalog).
  return LANGS.find((code) => [code, ...LANG_INFO[code].device].some((p) => l.startsWith(p))) ?? "ar"
}

export const useDevice = create<DeviceState>()(
  persist(
    (set) => ({
      installId: newId(),
      locale: guessLocale(),
      theme: "system",
      onboarded: false,
      placementOffered: false,
      shareEvents: true,
      quickExit: false,
      discreet: false,
      firstOpenedAt: new Date().toISOString(),
      city: null,
      askConsent: false,
      dismissedSaveSheet: false,
      preview: false,
      reminderOn: false,
      reminderTime: "20:00",
      repliesOn: false,
      toneOn: true,
      organizedHome: true,
      set: (patch) => set(patch),
    }),
    {
      name: "rafeeq.device",
      version: 2,
      // v1 stored "light" both as the default and as a choice, so a stored
      // "light" can't be told apart; it becomes the new default, "system".
      // Dark and «حسب الجهاز» were always explicit and stay.
      migrate: (persisted, version) => {
        const s = (persisted ?? {}) as Partial<DeviceState>
        if (version < 2 && (s.theme === undefined || s.theme === "light")) s.theme = "system"
        return s as DeviceState
      },
    },
  ),
)
