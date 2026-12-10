/** The path in the learner's language (GET /api/content). Cached by the
 * service worker for offline use (LRN-03 R5); team accounts may switch on
 * preview to see lessons still in review. */
import { useQuery } from "@tanstack/react-query"
import { api } from "@/app/lib/api"
import { isRtl, useT } from "@/app/i18n"
import { useAuth } from "@/app/stores/auth"
import { useDevice } from "@/app/stores/device"
import { orderedLessons } from "./path"
import type { Content } from "./types"
import { isolateDeep, isolateLatinDeep } from "@/app/i18n/bidi"
import { FALLBACK } from "@/app/i18n/langs"

// Module-level, so React Query keeps the result until the data changes.
const isolateContent = (c: Content): Content => isolateDeep(c)
const isolateFallback = (c: Content): Content => isolateLatinDeep(c)

export function useContent() {
  const { locale } = useT()
  const team = useAuth((s) => s.has("team") || s.has("sharia_reviewer") || s.has("admin"))
  const preview = useDevice((s) => s.preview) && team
  const q = useQuery({
    queryKey: ["content", locale, preview],
    queryFn: () => api<Content>(`/api/content?lang=${locale}${preview ? "&preview=true" : ""}`),
    staleTime: 5 * 60_000,
    // Issue #9 item 18: Arabic quoted in English or Filipino text keeps its own direction.
    // PLT-03: Urdu is right to left like Arabic; only its fallback (English) sentences (R6) need isolating.
    select: isRtl(locale) ? (FALLBACK[locale] ? isolateFallback : undefined) : isolateContent,
  })
  const lessons = q.data ? orderedLessons(q.data.units, q.data.lessons) : []
  return { ...q, content: q.data, lessons, preview }
}
