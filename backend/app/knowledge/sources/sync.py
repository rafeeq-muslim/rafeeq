"""Fetch what the corpus is missing, then re-normalize (KNW-02; PLT-03 Urdu).

The full fetch of a source is done by hand (docs/DATA_PIPELINE.md). When code
adds a QuranEnc key or a HadeethEnc language (Urdu, 2026-12-10: QuranEnc
`urdu_junagarhi`, HadeethEnc `ur`), the deploy runs this module before it
loads the corpus (infra/scripts/deploy.sh), so the new translation reaches
the database the way the others do: the corpus file changes, and the deploy's
`load_corpus` loads it.

Only what was never downloaded is fetched: a QuranEnc key without its SQLite
file, a HadeethEnc language without its id list. A source whose raw folder
does not exist on this machine is left alone (its first fetch stays a manual
step). Nothing is written to the database here.

Run:  cd backend && uv run python -m app.knowledge.sources.sync [--dry-run]
"""

from __future__ import annotations

import argparse
import sys

from app.knowledge.sources import hadeethenc, quranenc
from app.knowledge.sources._common import SOURCES_DIR, write_jsonl


def plan() -> dict[str, list[str]]:
    """source id -> what it is missing (keys or languages), for sources set up here."""
    out: dict[str, list[str]] = {}
    q = SOURCES_DIR / quranenc.SOURCE_ID
    if q.is_dir() and (missing := quranenc.missing_keys(q)):
        out[quranenc.SOURCE_ID] = missing
    h = SOURCES_DIR / hadeethenc.SOURCE_ID
    if h.is_dir() and (missing := hadeethenc.missing_langs(h)):
        out[hadeethenc.SOURCE_ID] = missing
    return out


def run(dry_run: bool = False) -> dict[str, list[str]]:
    todo = plan()
    for source_id, missing in todo.items():
        print(f"{source_id}: missing {', '.join(missing)}", flush=True)
        if dry_run:
            continue
        raw = SOURCES_DIR / source_id
        if source_id == quranenc.SOURCE_ID:
            quranenc.fetch(raw, missing)
            write_jsonl(source_id, quranenc.iter_passages(raw))
        else:
            hadeethenc.fetch(raw, tuple(missing))
            write_jsonl(source_id, hadeethenc.iter_passages(raw))
    if not todo:
        print("sources complete; nothing to fetch")
    return todo


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    try:
        run(a.dry_run)
    except Exception as e:  # a failed fetch leaves the corpus files as they were (write_jsonl is all-or-nothing)
        print(f"source sync failed: {type(e).__name__}: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
