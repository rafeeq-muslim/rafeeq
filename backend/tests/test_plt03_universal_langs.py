"""PLT-03: a language is added in one place (docs/engineering/adding-a-language.md).

The app's languages live in `app/core/langs.py` (`LANGS`). These guards fail
when code holds its own copy instead:

- a literal tuple/list/set/frozenset of three or more language codes, or an
  `"ar|en|..."` pattern string, outside `core/langs.py`;
- a per-language dict (str keys, three or more of them language codes, the
  rest none) whose keys are not exactly `LANGS`.

A list that is deliberately a subset (a source that has no Urdu edition, the
adhkar data that has no Urdu meanings) says so on the same line, or the line
above, with a `langs-subset:` comment and the reason. The guard then skips it.
"""

import ast
import re
from pathlib import Path

from app.core.langs import FALLBACK, LANG_PATTERN, LANGS, RTL, Lang

BACKEND = Path(__file__).resolve().parents[1]
REPO = BACKEND.parent
# Every code a language list could hold: the app's, plus the ones a source
# has that the app may add next.
CODES = set(LANGS) | {"fr", "id", "ms", "tr", "bn", "hi", "es", "de", "ru", "fa", "zh"}
MARK = "langs-subset:"
PATTERN = re.compile(r"^(?:[a-z]{2}\|){2,}[a-z]{2}$")


def _sources() -> list[Path]:
    files = sorted((BACKEND / "app").rglob("*.py"))
    # content/tools/build.py and the spec_u*/urdu*.py beside it are left out: they rebuild
    # lessons from the book's own editions, one source text per language (see the doc).
    files += [REPO / "content" / "check_content.py", REPO / "content" / "tools" / "validate.py"]
    return [f for f in files if f.exists() and f.name != "langs.py"]


def _marked(lines: list[str], lineno: int) -> bool:
    here = lines[lineno - 1]
    above = lines[lineno - 2] if lineno >= 2 else ""
    return MARK in here or MARK in above


def _strs(nodes) -> list[str] | None:
    out = []
    for n in nodes:
        if not (isinstance(n, ast.Constant) and isinstance(n.value, str)):
            return None
        out.append(n.value)
    return out


def _violations() -> list[str]:
    bad: list[str] = []
    for path in _sources():
        src = path.read_text(encoding="utf-8")
        lines = src.splitlines()
        rel = path.relative_to(REPO)
        for node in ast.walk(ast.parse(src)):
            if isinstance(node, ast.Subscript) and getattr(node.value, "id", getattr(node.value, "attr", "")) == "Literal":
                args = node.slice.elts if isinstance(node.slice, ast.Tuple) else [node.slice]
                codes = [a.value for a in args if isinstance(a, ast.Constant) and a.value in CODES]
                if len(codes) >= 3 and not _marked(lines, node.lineno):
                    bad.append(f"{rel}:{node.lineno} Literal{codes}: use app.core.langs.Lang")
            elif isinstance(node, ast.Tuple | ast.List | ast.Set):
                vals = _strs(node.elts)
                if vals and len(vals) >= 3 and set(vals) <= CODES and not _marked(lines, node.lineno):
                    bad.append(f"{rel}:{node.lineno} language list {vals}: import LANGS from app.core.langs")
            elif isinstance(node, ast.Constant) and isinstance(node.value, str) and PATTERN.match(node.value):
                codes = node.value.split("|")
                if set(codes) <= CODES and not _marked(lines, node.lineno):
                    bad.append(f"{rel}:{node.lineno} pattern {node.value!r}: use LANG_PATTERN")
            elif isinstance(node, ast.Dict) and node.keys and None not in node.keys:
                keys = _strs(node.keys)
                if not keys or len(keys) < 3 or not set(keys) <= CODES:
                    continue
                if set(keys) != set(LANGS) and not _marked(lines, node.lineno):
                    missing = sorted(set(LANGS) - set(keys))
                    bad.append(f"{rel}:{node.lineno} per-language dict {sorted(keys)} misses {missing}")
    return bad


def test_plt03_universal_one_language_list_in_backend():
    assert _violations() == []


def test_plt03_universal_core_langs_agree_with_itself():
    assert set(Lang.__args__) == set(LANGS)
    assert LANG_PATTERN.split("|") == list(LANGS)
    assert RTL <= set(LANGS)


def test_plt03_universal_frontend_list_matches_backend():
    """frontend/src/app/i18n/langs.ts holds the same codes, in the same order."""
    ts = (REPO / "frontend" / "src" / "app" / "i18n" / "langs.ts").read_text(encoding="utf-8")
    m = re.search(r"export const LANGS = \[([^\]]*)\] as const", ts)
    assert m, "LANGS not found in langs.ts"
    assert re.findall(r'"([a-z]{2})"', m.group(1)) == list(LANGS)
    fb = re.search(r"export const FALLBACK[^=]*= \{([^}]*)\}", ts)
    assert fb, "FALLBACK not found in langs.ts"
    assert dict(re.findall(r'(\w+): "(\w+)"', fb.group(1))) == FALLBACK
    rtl = {code for code, d in re.findall(r'^\s*(\w+): \{[^}]*dir: "(rtl|ltr)"', ts, re.M) if d == "rtl"}
    assert rtl == set(RTL)


def test_plt03_universal_guard_catches_a_copy(tmp_path, monkeypatch):
    """The scanner itself: an old three-language dict and list are caught, a marked one is not."""
    bad = tmp_path / "bad.py"
    bad.write_text(
        'X = ("ar", "en", "tl")\nY = {"ar": "a", "en": "b", "tl": "c"}\nZ = ("ar", "en", "tl")  # langs-subset: no Urdu data\n',
        encoding="utf-8",
    )
    monkeypatch.setattr(__import__(__name__, fromlist=["_sources"]), "_sources", lambda: [bad])
    monkeypatch.setattr(__import__(__name__, fromlist=["REPO"]), "REPO", tmp_path)
    found = _violations()
    assert len(found) == 2
    assert "bad.py:1" in found[0] and "bad.py:2" in found[1]
