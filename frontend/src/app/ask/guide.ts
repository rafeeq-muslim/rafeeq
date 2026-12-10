/**
 * KNW-10 R3 / LRN-07: "What should I learn now?" in the Ask chat. The
 * learning summary is built here on the device (objective levels, next
 * step, review objectives, language; no identity, no question text) and
 * sent to /api/learning/guide. The server keeps nothing. When it returns no
 * text (outage, offline, checker refused), the fixed message built from the
 * same summary is shown (LRN-07 R4).
 */
import { api } from "@/app/lib/api"
import { isRtl } from "@/app/i18n"
import { levelOf, type ObjectiveState } from "@/app/learning/bkt"
import { nextLesson, type Progress } from "@/app/learning/path"
import { inReview } from "@/app/learning/review"
import type { Lesson } from "@/app/learning/types"

export type Summary = {
  lang: string
  mastered: string[]
  reviewing: string[]
  next: { lesson_id: string } | { review: true } | null
  /** LRN-07 R5: back after a pause; the message welcomes, never counts missed days. */
  returning?: boolean
}

const MAX = 5

export function buildSummary(
  lang: string,
  lessons: Lesson[],
  progress: Progress & { mastery: Record<string, ObjectiveState> },
  now = new Date(),
  /** LRN-07 R1: after a lesson or review session, only that lesson's or session's objectives. */
  scope?: string[],
): Summary {
  // Only lessons the learner has completed (issue #9: no review of lessons not yet studied).
  const known = new Set(lessons.filter((l) => progress.completed[l.id]).flatMap((l) => l.objectives.map((o) => o.id)))
  if (scope) for (const id of [...known]) if (!scope.includes(id)) known.delete(id)
  const entries = Object.entries(progress.mastery).filter(([id]) => known.has(id))
  const mastered = entries
    .filter(([, s]) => levelOf(s) === "mastered")
    .sort(([, a], [, b]) => (b.masteredAt ?? "").localeCompare(a.masteredAt ?? ""))
    .slice(0, MAX)
    .map(([id]) => id)
  const reviewing = entries
    .filter(([, s]) => inReview(s, now))
    .sort(([, a], [, b]) => a.p - b.p)
    .slice(0, MAX)
    .map(([id]) => id)
  const step = nextLesson(lessons, progress)
  const next = step ? { lesson_id: step.id } : reviewing.length ? ({ review: true } as const) : null
  return { lang, mastered, reviewing, next }
}

/** The fixed message (LRN-07 R1, R4): what was mastered, what needs a short
 * review, and the next step with its reason, written with the objectives'
 * learner names (LRN-10 R1), never their team-facing text; an empty
 * sentence is dropped. Same limits as the AI message: at most two names in a
 * sentence (more become a count) and about 25 words (else counts only). */
export type GuideKey =
  | "ask.guide.mastered"
  | "ask.guide.masteredCount"
  | "ask.guide.review"
  | "ask.guide.reviewCount"
  | "ask.guide.nextLesson"
  | "ask.guide.nextReview"
  | "ask.guide.start"
  | "ask.guide.welcome"

export const GUIDE_MAX_NAMES = 2
/** LRN-07 R1: at most three sentences. */
export const GUIDE_MAX_SENTENCES = 3
export const GUIDE_MAX_WORDS = 30

export function fixedMessage(s: Summary, lessons: Lesson[], t: (key: GuideKey, vars?: Record<string, string>) => string): string {
  const sep = isRtl(s.lang) ? "، " : ", "
  const label = new Map(lessons.flatMap((l) => l.objectives.map((o) => [o.id, o.label || l.title] as const)))
  const titles = new Map(lessons.map((l) => [l.id, l.title]))
  const names = (ids: string[]) => [...new Set(ids.map((id) => label.get(id)).filter((n): n is string => !!n))]
  const build = (countsOnly: boolean) => {
    const sentence = (ids: string[], key: "ask.guide.mastered" | "ask.guide.review", countKey: GuideKey) => {
      const n = names(ids)
      return countsOnly || n.length > GUIDE_MAX_NAMES ? t(countKey, { n: String(n.length) }) : t(key, { list: n.join(sep) })
    }
    const parts: string[] = []
    // LRN-07 R5 / MOT-02 R4: a returning learner is welcomed first, with no word about the pause.
    if (s.returning) parts.push(t("ask.guide.welcome"))
    if (names(s.mastered).length) parts.push(sentence(s.mastered, "ask.guide.mastered", "ask.guide.masteredCount"))
    const review = names(s.reviewing).length ? sentence(s.reviewing, "ask.guide.review", "ask.guide.reviewCount") : null
    const step =
      s.next && "lesson_id" in s.next
        ? t("ask.guide.nextLesson", { step: titles.get(s.next.lesson_id) ?? "" })
        : s.next
          ? t("ask.guide.nextReview")
          : null
    // R1: three sentences at most; with a welcome, the review sentence gives way to the one step.
    if (review && parts.length + (step ? 2 : 1) <= GUIDE_MAX_SENTENCES) parts.push(review)
    if (step) parts.push(step)
    return parts.join(" ")
  }
  const msg = build(false)
  if (!msg || msg === t("ask.guide.welcome")) return s.returning ? `${t("ask.guide.welcome")} ${t("ask.guide.start")}` : t("ask.guide.start")
  return msg.split(/\s+/).length > GUIDE_MAX_WORDS ? build(true) : msg
}

export function nextHref(s: Summary): string | null {
  if (!s.next) return null
  return "lesson_id" in s.next ? `/learn/lesson/${s.next.lesson_id}` : "/learn/review"
}

export async function requestGuide(s: Summary): Promise<string | null> {
  if (!s.mastered.length && !s.reviewing.length && !s.next) return null
  if (typeof navigator !== "undefined" && !navigator.onLine) return null
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 10_000)
    const r = await api<{ text: string | null }>("/api/learning/guide", { method: "POST", body: s, signal: ctrl.signal }).finally(() =>
      clearTimeout(timer),
    )
    return r.text
  } catch {
    return null
  }
}
