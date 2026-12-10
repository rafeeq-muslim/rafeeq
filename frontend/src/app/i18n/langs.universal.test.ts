/**
 * PLT-03: a language is added in one place (docs/engineering/adding-a-language.md).
 *
 * The app's languages live in `i18n/langs.ts` (`LANGS`, mirrored by
 * backend/app/core/langs.py; a backend test compares the two). These guards fail
 * when a screen keeps its own copy instead:
 * - an array of three or more language codes, or a union type of them;
 * - a per-language object (three or more language-code keys, plus at most
 *   `default`) whose keys are not exactly LANGS.
 * A deliberate subset says so on the same line or the line above with a
 * `langs-subset:` comment and its reason.
 */
import ts from "typescript"
import { describe, expect, it } from "vitest"
import { ar } from "./ar"
import { en } from "./en"
import { LANGS } from "./langs"
import { tl } from "./tl"
import { ur } from "./ur"

const CODES = new Set<string>([...LANGS, "fr", "id", "ms", "tr", "bn", "hi", "es", "de", "ru", "fa", "zh"])
const MARK = "langs-subset:"

const sources = import.meta.glob(["/src/**/*.{ts,tsx}", "!/src/**/*.test.{ts,tsx}", "!/src/app/i18n/langs.ts"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>

function nameOf(p: ts.ObjectLiteralElementLike): string | null {
  if (!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) return null
  const n = p.name
  if (ts.isIdentifier(n) || ts.isStringLiteral(n)) return n.text
  return null
}

const CODE_PROPS = new Set(["code", "lang", "locale"])
function codeOf(o: ts.ObjectLiteralExpression): string | null {
  for (const p of o.properties) {
    const n = nameOf(p)
    if (n && CODE_PROPS.has(n) && ts.isPropertyAssignment(p) && ts.isStringLiteral(p.initializer) && CODES.has(p.initializer.text))
      return p.initializer.text
  }
  return null
}

export function scan(file: string, text: string): string[] {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const lines = text.split("\n")
  const marked = (node: ts.Node) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line
    return lines[line]?.includes(MARK) || (line > 0 && lines[line - 1]?.includes(MARK))
  }
  const at = (node: ts.Node) => `${file}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`
  const bad: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isArrayLiteralExpression(node)) {
      const vals = node.elements.map((e) => (ts.isStringLiteral(e) ? e.text : null))
      if (vals.length >= 3 && vals.every((v) => v !== null && CODES.has(v)) && !marked(node))
        bad.push(`${at(node)} language list [${vals.join(",")}]: use LANGS from @/app/i18n/langs`)
      // A list of { code: "ar", ... } rows (a language picker's options).
      const rowCodes = node.elements.map((e) => (ts.isObjectLiteralExpression(e) ? codeOf(e) : null))
      if (rowCodes.length >= 3 && rowCodes.every((v) => v !== null) && !marked(node))
        bad.push(`${at(node)} language rows [${rowCodes.join(",")}]: map LANGS / LANG_INFO instead`)
    } else if (ts.isUnionTypeNode(node)) {
      const vals = node.types.map((t) => (ts.isLiteralTypeNode(t) && ts.isStringLiteral(t.literal) ? t.literal.text : null))
      const codes = vals.filter((v): v is string => v !== null && CODES.has(v))
      if (codes.length >= 3 && !marked(node)) bad.push(`${at(node)} union of languages ${codes.join("|")}: use Locale`)
    } else if (ts.isObjectLiteralExpression(node)) {
      const keys = node.properties.map(nameOf)
      const langKeys = keys.filter((k): k is string => k !== null && CODES.has(k))
      const onlyLangs = keys.every((k) => k !== null && (CODES.has(k) || k === "default"))
      // With a `default`, a language not listed reads the default: that is complete.
      if (langKeys.length >= 3 && onlyLangs && !keys.includes("default") && !marked(node)) {
        const missing = LANGS.filter((l) => !langKeys.includes(l))
        const extra = langKeys.filter((k) => !(LANGS as readonly string[]).includes(k))
        if (missing.length || extra.length) bad.push(`${at(node)} per-language object misses [${missing}]${extra.length ? ` has [${extra}]` : ""}`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return bad
}

describe("PLT-03: adding a language is universal", () => {
  it("plt03_universal_no_copy_of_the_language_list_in_src", () => {
    const bad = Object.entries(sources).flatMap(([f, text]) => scan(f, text))
    expect(bad).toEqual([])
  })

  it("plt03_universal_guard_catches_an_old_three_language_copy", () => {
    const text = [
      'const a = ["ar", "en", "tl"]',
      'const b = { ar: "x", en: "y", tl: "z" }',
      'type C = "ar" | "en" | "tl"',
      '// langs-subset: source has no Urdu',
      'const d = ["ar", "en", "tl"]',
      'const e = { ar: "x", tl: "z", ur: "w", default: "v" }',
      'const f = [{ code: "ar", label: "a" }, { code: "en", label: "b" }, { code: "tl", label: "c" }]',
    ].join("\n")
    expect(scan("x.ts", text).map((s) => s.split(" ")[0])).toEqual(["x.ts:1", "x.ts:2", "x.ts:3", "x.ts:7"])
  })

  it("plt03_universal_every_dictionary_has_the_same_keys", () => {
    const keys = Object.keys(ar).sort()
    for (const [code, d] of Object.entries({ en, tl, ur })) expect(Object.keys(d).sort(), code).toEqual(keys)
  })

  it("plt03_universal_per_language_key_families_have_every_language", () => {
    // e.g. org.missing.f.<lang>: a key family named by language codes has one key per language.
    const keys = Object.keys(ar)
    const families = new Set(keys.filter((k) => /\.(ar|en|tl)$/.test(k)).map((k) => k.replace(/\.[a-z]{2}$/, "")))
    const missing = [...families].flatMap((f) => LANGS.filter((l) => !keys.includes(`${f}.${l}`)).map((l) => `${f}.${l}`))
    expect(missing).toEqual([])
  })

  it("plt03_universal_every_language_has_a_dictionary_file", () => {
    const files = Object.keys(import.meta.glob("/src/app/i18n/*.ts")).map((f) => f.split("/").pop()!.replace(".ts", ""))
    for (const l of LANGS) expect(files, l).toContain(l)
  })
})
