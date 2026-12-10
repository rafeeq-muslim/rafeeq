# Units 2–6 review log (سجل مراجعة الوحدات 2–6)

Sharia reviewer: مهند بن صالح الفوزان. Reviewed in conversation with Claude, lesson by lesson, after the exercises were restyled (decisions.md, 2026-10-06). The approval that controls what learners see is still recorded in the app's review desk (KNW-05).

| Lesson | Date | Decision | Changes asked | Notes |
| --- | --- | --- | --- | --- |
| u2-l1 «ربي الله» | 2026-10-06 | Approved | None | Restyled: two recall-ordering exercises became meaning questions; Tagalog «Tagapagmay-ari» (المالك) added |
| u2-l2 «من أسماء ربي الحسنى» | 2026-10-06 | Approved after changes | Exercises 2, 4, 6 flipped (meaning → name: القدير، البصير، الكافي) so they no longer repeat the matching; exercise 7 wrong option grammar fixed | — |

**Lessons u2-l3 to u6-l4** were not reviewed lesson by lesson (reviewer's decision, 2026-10-06): they were restyled and double-checked by Claude, and the reviewer will test them on the live site and send any changes for this pull request. Known items for a native Tagalog speaker: the AUTHORED Tagalog in `tools/edits.py` and the restyle options, and some Tagalog meaning fragments in the u2-l2 matching exercises (e.g. «sa lahat ng kakulangan…»).

**Verses quoted in part (2026-10-06, reviewer's decision):** 10 cards in units 2–6 show only the words the book quotes, from the stored verse, with the book's translation of that part (`content/quran_excerpts.json`). Al-Hashr 22 shows in full in Filipino, because the Filipino edition quotes the whole verse.

**Pipeline fix (2026-10-06, LRN-09 R3, no text change):** the review exercise `u3-l1-e5` linked the old pipeline objective ids `u1-l1-o1`/`u1-l1-o2`; unit 1 is served from `content/units/unit-01` (`u01-l1-o1`/`u01-l1-o2`), so answering it updated nothing a learner has. Fixed in `tools/spec_u3.py` and rebuilt with `tools/build.py`; `tools/validate.py` now also knows the team units' objective ids.

**Product owner's blanket approval (2026-10-06):** ناصر بن عبدالعزيز العويمر approved everything that was waiting on an internal approval, which covers lessons u2-l3 to u6-l4 as merged, the AUTHORED Tagalog in `tools/edits.py` and the restyle options. This is the product owner's approval, not a lesson-by-lesson review by the Sharia reviewer; the reviewer can still return any version in the review desk, which withdraws it at once (rules.md §1.4). A native Tagalog read stays welcome when someone can do it (PLT-03).

## Urdu, units 2–6 (2026-12-10, product owner's request; treated like Filipino)

`tools/urdu.py` adds `ur` after the build, from `tools/urdu_u2.py` … `urdu_u6.py`. The card texts are the book's Urdu edition (`tools/source/ur.txt`). Every change to them is recorded in each lesson's `edited` list with `lang: ur`, and `validate.py` checks that the rest is the edition's text. The exercises, objectives, labels and unit titles were written for Rafeeq (AUTHORED), as for Filipino. The madhhab note cards are translated (AUTHORED).

**For the Sharia reviewer:**
- **u5-l1-c1 (wiping, condition 2):** the Urdu edition says the *feet* must be pure. The Arabic says the khuffs or socks («أن يكونا طاهرين»). Corrected to the Arabic (decision 2026-10-06 (2)).
- **u5-l1-c6 (what ends the wiping):** the Urdu edition says only what requires ghusl. Corrected to «وضو یا غسل», as you decided for Filipino.
- **u6-l1-c2 (the mahram list), kept as the Urdu edition prints it, so you can decide:** the list adds the son-in-law («بیٹی کا شوہر») and a condition on the stepfather («جو ماں کے ساتھ تنہائی میں رہ چکا ہو»). It does not name the milk brother or the wet nurse's husband, but it gives the general rule «رضاعت سے وہ سارے رشتے حرام ہو جاتے ہیں، جو نسب سے حرام ہوتے ہیں».
- **Other corrections:** editor's notes left in the Urdu text are removed (u4-l2-c8, u4-l3-c3). The word «اللہ», missing before «تعالیٰ» in the list of scriptures, is restored. Typing slips are fixed. A line of Arabic about the Prophet ﷺ that the Urdu page repeats inside the zakah tab (ur.txt 111–112) is left out.
