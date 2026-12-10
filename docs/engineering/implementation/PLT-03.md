# PLT-03 languages and direction: implementation

**Feature:** `docs/domains/platform/features/PLT-03-languages-and-direction.md` (PR #25) · **Rules touched:** `rules.md` §1.2 (approved glossary over machine translation), §1.3 (scripture from stored records) · **Written:** 2026-10-06 by Claude.

## 1. Rules → modules

| Rule | Module | Behaviour |
| --- | --- | --- |
| R1 three languages, change any time, progress kept | `frontend/src/app/i18n/*`, `stores/device.ts` (locale) apart from `stores/learning.ts` | Existing; tested |
| R2 RTL for Arabic, LTR for the others, arrows mirror | `i18n/index.ts::dirOf`, `AppLayout.tsx::useDocumentLocale` (`<html dir lang>`), arrows drawn for RTL with `ltr:rotate-180` | Existing; tested |
| R3 scripture stays Arabic RTL with its meaning after it | `lesson/VerseBlock.tsx` (`<blockquote lang="ar" dir="rtl">`, then the translation) | Existing; tested inside an LTR Tagalog page |
| R4 Latin digits | `i18n/index.ts::num` (`en-US`), dictionaries | Existing; test also checks no Arabic-Indic digit in any dictionary |
| R5 approved glossary term | KNW-03 service `GET /api/glossary`; `frontend/src/app/lesson/GlossaryText.tsx` in `pages/Lesson.tsx::CardView` | Lesson cards mark the first occurrence of each approved term (or approved alternate, whole words) as a quiet button that opens its approved definition; the text itself is never changed (KNW-03 R4) and hadith cards and verses are never marked. Terms come only from the approved snapshot of the learner's language; none → the card as it is (R5). ⚠️ `content/glossary/terms.json` is still empty (KNW-03 open question: the reviewer picks the first terms), so nothing is marked yet; it works as soon as terms are approved. The assistant's use of terms is KNW-03 R3 (KNW agent) |
| R6 missing Tagalog falls back to English, never a key | `i18n/index.ts::translate` | **Changed:** a missing or empty string falls back to English, then Arabic, and never to the key (before: an empty string showed blank and a missing one could show the key) |

Content objects picked with `pick()` are unchanged: a missing translation of approved content stays empty rather than showing another language's approved text, since approval is per language (KNW-05 R6).

## 2. Tests

Backend: `test_knw03_glossary.py::test_plt03_r5_term_is_shown_with_its_approved_translation_not_a_machine_one`.

Frontend `src/app/lesson/GlossaryText.test.tsx` (`plt03_r5_*`): «Tawhid» shown with its approved explanation, text never changed, alternates and whole words, Arabic terms, no approved term → the card as it is, terms fetched for the learner's language.

Frontend `src/app/platform.rules.test.tsx` (`plt-03 …`): change language keeps three lessons; directions and the back arrow; verse RTL with meaning after; Latin digits and «244°»; missing Tagalog → English, never a key.

## 3. Urdu, the fourth language: backend (2026-12-10, branch `plt-03-urdu-backend`)

Urdu (`ur`) is accepted wherever a language is: one list in `backend/app/core/langs.py` (`LANGS`, `Lang`, `RTL`, `FALLBACK`, `pick`, `chain`) replaces the copies of {ar, en, tl} in the backend modules. No migration: every language column is a plain `String(5)` with no check constraint.

| Rule | Module | Behaviour |
| --- | --- | --- |
| R1 four languages, progress kept | `core/langs.py`; profiles (`PATCH /api/me` locale, languages), mentors, groups, help and urgent requests, organisation codes and dashboard, challenges, push and e-mail text | `ur` valid everywhere; push, notification and e-mail texts and suggested names have Urdu (written by Claude, for native review) |
| R1 content | `learning/content.py::lang_view`, `knowledge/review.py::published` | A text object with `ur` is still text; a lesson, unit, card, term, dhikr, recitation or line with no Urdu version is served in English |
| R3 meaning under the verse | `knowledge/scripture.py` (`urdu_junagarhi`), `knowledge/sources/quranenc.py`, `hadeethenc.py` (`ur`), `sources/sync.py`, `infra/scripts/deploy.sh::sync_sources` | The Urdu meaning is the stored QuranEnc record (Muhammad Junagarhi); until it is loaded, the English one (`translation_lang` says which). The deploy fetches a key or language it has never fetched, then `load_corpus` loads the changed file |
| R3 assistant | `knowledge/ai/agents.py`, prompts (composer, explainer, guide), `ai/textcheck.py` (`arabic_in`, `language_matches`), `ai/screen.py` (`match_form`) | Urdu questions get Urdu answers from Urdu passages; an Arabic quotation inside an Urdu answer is refused (Arabic-only letters or vowel marks), Urdu prose is not; danger and screen phrases in `ur` are read, with Urdu and Arabic keyboard letters folded (ی/ي, ک/ك, ہ ۃ ھ/ه, ے/ي) |
| R6 missing Urdu → English | `core/langs.py::pick`, `review.published(fallback=True)` | Display only: the search index (`cards.py`), the glossary terms given to a model, and the glossary gap record use each language's own text (`fallback=False`) |

## 4. Urdu, the fourth language: frontend (2026-12-10, branch `plt-03-urdu-frontend`)

Docs: PR #132 (PLT-03 R1/R2/R3/R6 and PLT-01 R1 Urdu examples). Frontend only; the server side (`lang=ur` on every per-language endpoint, the ur→en fallback in `lang_view`) is `plt-03-urdu-backend`, the content is `plt-03-urdu-content`.

| Rule | Module | Behaviour |
| --- | --- | --- |
| PLT-01 R1 «اردو» in its own script, suggested on an Urdu phone | `i18n/index.ts::LOCALES`, `stores/device.ts::guessLocale` (`ur*` → `ur`), `pages/Welcome.tsx` (loads the suggested dictionary for its badge) | Fourth option on the language screen, `lang="ur" dir="rtl"`; `/welcome?lang=ur` starts in Urdu (R2) |
| R1 every screen in Urdu | `i18n/ur.ts` (every key of `en.ts`), `plurals.ts` (`ur`: one / other) | ⚠️ Written by Claude from the Arabic and English; flagged for native review like Tagalog. `ur.ts` is its own chunk (`loadLocale`), fetched only by Urdu learners and kept out of the precache (`sw/plt11-precache.ts` `assets/ur-*.js`); until it arrives, strings show in English (R6). `main.tsx` waits up to 1.5 s for it before the first render |
| R2 right to left, Nastaliq, taller lines | `i18n/index.ts::isRtl/dirOf`, `styles/urdu.css`, `public/fonts/noto-nastaliq-urdu/` (Noto Nastaliq Urdu v23, Arabic subset, 239 KB, SIL OFL 1.1, `OFL.txt` next to it) | The face is named only under `:root:lang(ur)`, so only Urdu readers download it; `fonts/**` is on demand (PLT-11 R2) and the worker keeps it after first use (offline). Type-scale line heights ≈ 2× the size under Urdu |
| R3 Sharia Arabic keeps its Arabic fonts | `styles/urdu.css` (`:root:lang(ur) :not(:lang(ur))` restores the brand stacks and leading; `[lang=ar]` gets the Arabic sans in the base layer, so `font-quran` still wins) | Verses, hadith and adhkar keep Amiri Quran / Naskh; the Urdu meaning under them reads in Nastaliq |
| R4 Latin digits | `ur.ts`, `ur-PK-u-nu-latn` date tags | No Urdu or Arabic-Indic digits |
| R6 missing Urdu → English | `translate` (UI strings); content: the server's `lang_view` | Lesson text that arrives in English inside the Urdu page is wrapped in LRI…PDI (`bidi.ts::isolateLatin`, whole Latin sentences only) so its punctuation stays in order |

Other: `ur` in the push fallback text (`sw/plt13-push.ts`; the server's `REMINDER_TEXT["ur"]` must use the same words), the source label of Rafeeq lessons in Ask, the `org.missing.{f,m}.ur` keys, saved Urdu library items, «، » as the list separator, and Arabic sura names for Urdu readers. The language switcher in «حسابي» wraps at 320 px, and the guest save button there may wrap too.

Tests: `src/app/plt03.urdu.rules.test.tsx` (one test per Urdu example of PLT-01 and PLT-03, plus keys, plurals, fallback, font and precache), and the existing «all languages» tests extended with `ur`. Screenshots at 390 and 320 px (language screen, Home, a lesson, «حسابي»), taken with the backend not yet serving `ur` (requests sent as `en`, the R6 fallback): `screenshots/plt-03-urdu/`. No horizontal scroll, and no Nastaliq line clipped.

## 5. Urdu on the landing page and the boot files (2026-12-10, branch `plt-03-urdu-landing`)

Product owner: "adding a language must be universal, not only in the settings". The landing page at `/` (static, `frontend/public/landing/`) now has Urdu as its fourth language.

| Rule | Module | Behaviour |
| --- | --- | --- |
| PLT-01 R1/R2, PLT-03 R1 one language list | `landing/lang.js` (`LANGS`: code, dir, name in its own script, phone label, `navigator.language` prefixes, wordmark, og locale, optional font) | The only language list on the landing page. The switcher (written by `landing.js`), auto-detection (`ur`, `ur-PK`, `ur-IN` → Urdu, as `guessLocale`), `dir`, the wordmark and the app links read it. A new language is one entry here plus its copy in `landing.js` (`T`); `src/app/plt03.landing.rules.test.ts` fails if the list differs from the app's `LOCALES`, or if the `<head>` alternates (`hreflang`, `og:locale`) or a dictionary miss a language |
| R1 every text in Urdu | `landing/landing.js` (`T.ur`), `index.html` (Arabic copy and `<head>` now name Urdu) | ⚠️ Written by Claude from the Arabic and English with the app's `ur.ts` vocabulary; flagged for native review like `ur.ts` and the Tagalog copy. Title, description, `og:*` and `twitter:*` are set per language at runtime; the static `<head>` lists `hreflang="ur"` and `og:locale:alternate` `ur_PK`. Links into the app (`data-start`, and now the mentor link `data-app`) carry `?lang=ur` when the visitor chose Urdu, and a new device is handed `locale: "ur"` on click |
| R2 right to left, Nastaliq, taller lines | `landing/landing.css` (URDU block), `lang.js` (preload) | The app's self-hosted `/fonts/noto-nastaliq-urdu/` face, named only under `:root:lang(ur)` and preloaded only for Urdu; the landing is outside the precache and `fonts/**` is on demand, so nobody else downloads it (precache unchanged: 123 entries, 1772.9 KiB). Leading ≈ 2× under Urdu, a slightly smaller display size, and the kinetic line masks get room for the tall strokes. Arabic marked inside the Urdu page (the book title) and the switcher keep the brand stacks. No new animation or per-frame work |
| R2 boot files | `public/boot-title.js` | The saved locale's `lang` and `dir` (Arabic and Urdu right to left) and its title («رفیق» for Urdu) before the app loads. `theme.js` has no language list |

Screenshots (Urdu, 390, 320 and 1440 px, hero and the flower after the hero; Thmanyah is not in the repo, so the Latin labels show the fallback sans): `screenshots/plt-03-urdu/landing-*.jpg`. No horizontal scroll at any width, no Nastaliq line clipped, and the hero button stays above the fold at 320×640.
