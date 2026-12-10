"""The app's languages, in one place (PLT-01, PLT-03).

Arabic, English, Tagalog and Urdu (added 2026-12-10, PLT-03 R1). Arabic and
Urdu are written right to left (R2). Missing Urdu falls back to English
(R6): `pick` is the one helper every per-language view uses for that.
"""

from typing import Any, Literal

LANGS: tuple[str, ...] = ("ar", "en", "tl", "ur")
Lang = Literal["ar", "en", "tl", "ur"]
# For regex `pattern=` fields and route patterns.
LANG_PATTERN = "ar|en|tl|ur"
RTL = frozenset({"ar", "ur"})
# PLT-03 R6: a language whose missing text is shown in another one.
FALLBACK: dict[str, str] = {"ur": "en"}


def fallback(lang: str) -> str | None:
    return FALLBACK.get(lang)


def chain(lang: str) -> tuple[str, ...]:
    """`lang`, then the language its missing text falls back to."""
    fb = FALLBACK.get(lang)
    return (lang, fb) if fb else (lang,)


def _empty(v: Any) -> bool:
    return v is None or (isinstance(v, str) and not v.strip())


def pick(text: Any, lang: str, default: Any = "") -> Any:
    """`text[lang]` from a {lang: value} mapping; for Urdu, the English value
    when the Urdu one is missing or empty (PLT-03 R6). Other languages keep
    their old behaviour: the value itself (or `default` when the key is absent)."""
    if not isinstance(text, dict):
        return default
    if lang in FALLBACK and _empty(text.get(lang)):
        return text.get(FALLBACK[lang], default)
    return text.get(lang, default)


def has(text: Any, lang: str) -> bool:
    """True when `text` has a non-empty value in `lang` (no fallback)."""
    return isinstance(text, dict) and bool(text.get(lang))


def known(lang: str | None) -> str | None:
    """`lang` if it is one of the app's languages, else None."""
    return lang if lang in LANGS else None
