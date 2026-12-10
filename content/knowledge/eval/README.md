# KNW-04 question set

`questions.jsonl`: one question per line (plan §12.3). **Starter set drafted by Claude on 2026-10-05**
(`author: "Claude (draft)"`, `reviewed_by` empty): 31 questions covering every route in Arabic, English and
Tagalog. The team (مسلّم and مهند) completes it to the 80 of plan §5.2 and reviews every expected behaviour;
a Tagalog reader reviews the Tagalog lines. No line may copy a real user's question (KNW-04 R6).

Urdu (PLT-03, 2026-12-10): Q032–Q040 mirror the nine Tagalog lines (every route), written by Claude for
native review (`author` says so). `reference-set.jsonl` has no Urdu lines yet: its expected sources are
corpus ids (HadeethEnc `ur`, QuranEnc `urdu_junagarhi`) that exist only once the deploy sync has loaded them;
the team adds them then.

`reference-set.jsonl` is a separate draft reference set with expected sources (KNW-01 §10.2, KNW-02 §9); see
`../README.md` for its fields and who confirms it.

Run: `cd backend && uv run python -m app.knowledge.eval run` (see `docs/engineering/implementation/KNW-04.md`).
