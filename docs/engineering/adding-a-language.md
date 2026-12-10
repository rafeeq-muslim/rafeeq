# Adding a language

Checklist for a new app language (PLT-01, PLT-03). Urdu (`ur`, December 2026) is the worked example: search
the repo for `ur` to see each step done. Guard tests fail when a list or per-language object is copied instead
of read from the one list, so most code needs no change: what is left is the text, the sources and the review.

## 1. The two lists (code)

| Where | What to add |
| --- | --- |
| `backend/app/core/langs.py` | the code in `LANGS`, `Lang`, `LANG_PATTERN`; in `RTL` if right to left; in `FALLBACK` (e.g. `"xx": "en"`) until every text has the language (PLT-03 R6) |
| `frontend/src/app/i18n/langs.ts` | the code in `LANGS` (same order as the backend), its `LANG_INFO` row (name in itself, `dir`, `script`, Intl tag, date tag with Latin digits, app name, other `navigator.language` prefixes), and `FALLBACK` (same as the backend) |

Everything else reads these: API `?lang=` validation, columns (`String(5)`, no migration), `pick()`/`lang_view` fallback,
the content checker, pickers, the language switcher, `guessLocale`, `?lang=` links (`linkLocale`), dates, plurals' Intl tag,
surah names by script, the tab title.

## 2. Frontend

- [ ] `frontend/src/app/i18n/<code>.ts`: every key of `ar.ts`, none empty, with the native-review header (see `ur.ts`). Add it to
      `lazyDicts` in `i18n/index.ts` (its own chunk, not precached for everyone, PLT-11 R6) and to `src/test-setup.ts`.
      `scripts/i18n-add.py` writes a key to every dictionary and refuses a key missing a language.
- [ ] Key families named by language (`org.missing.f.<code>`, `org.missing.m.<code>`): one key per language.
- [ ] `i18n/plurals.ts`: forms only if counted words change form in the language.
- [ ] Font and direction: a self-hosted font under `frontend/public/fonts/` and a stylesheet scoped to `:lang(<code>)`
      (see `src/styles/urdu.css`); Quran, hadith and adhkar inside the page keep the Arabic fonts. Licence in `docs/agents/sources.md`.
- [ ] `src/sw/plt13-push.ts`: the push fallback words (must match `platform/push.py`).
- [ ] `frontend/DESIGN.md` language line; screenshot at 320px (the switcher wraps).

## 3. Landing and static pages (`frontend/public/`)

- [ ] `public/landing/`: the language in `lang.js` (list `L`, direction), the switcher links, `hreflang` alternates, every
      `data-i18n` string, and links into the app carrying `?lang=<code>`.
- [ ] `public/boot-title.js`: the tab title in the language before the app loads (kept in step with `AppLayout.tsx`).
- [ ] The PWA manifest (`vite.config.ts`) has one name, «Rafeeq», for every language (installed name out of scope, PLT-05).
      The discreet-mode title stays «Notes» in every language (PLT-05 R3).

## 4. Content pipeline and validators

- [ ] Units: a `content/units/unit-01/add_<code>.py`-style script for unit 1 and `content/tools/<lang>_uN.py` per pipeline unit
      (pattern: `content/tools/urdu.py`, from the book's edition in that language, every change listed as an edit).
- [ ] `content/check_content.py` reads `LANGS`/`FALLBACK` from `core/langs.py`: a language with a fallback is in every text of a
      unit or in none; without a fallback it is required everywhere. `content/tools/validate.py` checks each language against
      its own source snapshot (`tools/source/<code>.txt`), so a new book language is added there with its snapshot.
- [ ] `content/practice/lines.json`, `content/discover/{verse_reciters,recitations}.json`, `content/quran_recitation.json`:
      the language's entries. Adhkar meanings are never machine-translated (PRC-07 R3): without source data the language
      reads the fallback meaning and the screen says so (`practice.adhkar.meaningFallback`).
- [ ] Daily cards and library: `python -m app.knowledge.daily --build` and `python -m app.knowledge.library --fetch` (both read
      `LANGS`); the KNW owner places new library items in `discover/library-units.json`.
- [ ] Cities: `python3 content/practice/build_cities.py --add-lang <code> <GeoNames dir>` adds GeoNames names to the listed cities.
- [ ] Eval: route/action questions in `content/knowledge/eval/questions.jsonl`; reference-set lines once the language's
      passages are in the corpus.

## 5. Sources

- [ ] QuranEnc: the translation key in `backend/app/knowledge/sources/quranenc.py` and `scripture.py::TRANSLATION` (+ name).
- [ ] HadeethEnc: reads `LANGS`; check the site has the language.
- [ ] IslamHouse: live search reads `LANGS`; `sources/islamhouse_enc.py::BOOKS` lists the book's translation languages (check
      `languages` of `books/book-info/160`). Other live sources list their own languages in `live_sources/registry.py`
      (a subset is marked `langs-subset:` with the reason).
- [ ] Deploy: `infra/scripts/deploy.sh::sync_sources` fetches a missing QuranEnc key or HadeethEnc language before `load_corpus`.
- [ ] Downloads: `platform/downloads.py::VERSE_BYTES` estimate; meaning audio only where QuranEnc has it for the language.

## 6. Assistant, safety and messages (backend)

- [ ] `knowledge/ai/agents.py::LANG_NAME` and the language rules in `knowledge/ai/prompts/{composer,explainer,guide}.md` (script, quote marks).
- [ ] Function words / stopwords: `knowledge/ai/textcheck.py` (language detection, `arabic_in`, letter folding in `match_form`),
      `knowledge/search.py::_STOP`, `knowledge/query_normalization.py::_LEADING`, `knowledge/live_sources/evidence.py`.
- [ ] Danger and screen phrases, fixed replies: `content/knowledge/{danger-phrases,screen-phrases,fixed-replies}.json`, with
      `language_review`. The danger reply names the «talk to a person» button exactly as the dictionary's `ask.human`.
- [ ] Push, notification and e-mail text: `platform/push.py`, `companion/notify.py`, `motivation/challenges.py`, `platform/mailer.py`;
      suggested names: `platform/generate.py`.

## 7. Tests and review

- [ ] Guards: `backend/tests/test_plt03_universal_langs.py` (no language list, `Literal`, pattern or per-language dict outside
      `core/langs.py` that differs from `LANGS`; the frontend list, `FALLBACK` and RTL match) and
      `frontend/src/app/i18n/langs.universal.test.ts` (no copied list, union type, picker rows or per-language object; every
      dictionary has the same keys; key families have every language). A deliberate subset carries a `langs-subset:` comment.
- [ ] A feature test per language like `backend/tests/test_plt03_urdu_backend.py` and `frontend/src/app/plt03.urdu.rules.test.tsx`.
- [ ] Native review: everything written by Rafeeq/Claude is flagged (dictionary header, `language_review` in JSON, `author` in eval
      lines, a section in `content/lessons/REVIEW.md`) until a fluent speaker reviews it. Never touch Quran or hadith text.
