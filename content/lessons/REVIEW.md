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
- **The Urdu edition's wording is kept even where it differs from the Arabic** (reviewer, 2026-12-10: «don't change the book even if the translations are different»). So u5-l1-c1 says the feet must be pure (the Arabic says the khuffs or socks), u5-l1-c6 lists only what requires ghusl (the Arabic says wudu or ghusl), and the mahram list in u6-l1-c2 is as printed. Only clear slips are corrected; they are listed next.
- **Other corrections:** editor's notes left in the Urdu text are removed (u4-l2-c8, u4-l3-c3). The word «اللہ», missing before «تعالیٰ» in the list of scriptures, is restored. Typing slips are fixed. A line of Arabic about the Prophet ﷺ that the Urdu page repeats inside the zakah tab (ur.txt 111–112) is left out.

## Urdu written by Rafeeq, for native review (2026-12-10, PLT-03)

None of the Urdu below is from the book. Claude wrote it; a native Urdu reader should check it. Like the Tagalog it follows, it is marked AUTHORED: the files below say so in a `language_review.ur` field (`"draft, needs native review"`). It is not covered by the product owner's approval of 2026-10-06, and nothing here is marked approved.

**Already in #133–#137 (written there, listed here so one reader can find it all):** every exercise, option, objective and label in Urdu (`units/unit-01/add_urdu.py` `BY_ARABIC`, `tools/urdu_u2.py` … `urdu_u6.py` `BY_ARABIC`); unit titles and badges (`UNIT`); the madhhab-note cards (u5-l1-c7, u5-l2-c4, u5-l3-c4); the two unit 1 steps the Urdu edition doesn't have, translated from the Arabic (u01-l5-c1 the five prayers, u01-l7-c8 the closing salam, with the meaning of «السلام عليكم ورحمة الله»); adhkar meanings the Urdu edition doesn't print (marked in each card's `edited.ur`).

**Exercises changed to agree with the Urdu card (this PR; the book text is unchanged):**
- u01-l4-e9 option a: «کسی پاک چیز سے تین یا اس سے زیادہ بار…». The card says «بشرطیکہ وہ پاک ہوں», with no «مباح», so «اور جائز» was removed.
- u2-l1-o1, u2-l1-e1 (r1), u2-l1-e4 (option a): «مالک، رازق اور مدبر». The Urdu card u2-l1-c4 has no «خالق». The Arabic says المالك الخالق الرازق المدبّر, and u4-l1-c6 in Urdu still lists «خالق», so u4-l1-e7 is unchanged.
- u6-l3-e6 option c: «راحت و سکون، خوشی و مسرت، اور اپنے رب کی معیت کا احساس», as card u6-l3-c6 words it (it had «امن», which the Urdu card doesn't say).

**Assistant and app content (new in this PR):**
- `knowledge/danger-phrases.json` `phrases.ur`: 160 phrases: 70 in Urdu script and 90 in Roman Urdu. They cover being thrown out or homeless, beatings and abuse, threats, self-harm and suicide, being locked up, forced marriage, a confiscated passport, and feeling unsafe. **Safety-critical:** the reader adds the phrasings people really use and removes any that catch ordinary messages. Over-matching is the accepted error.
- `knowledge/screen-phrases.json` `manipulation.ur` (24) and `learning_guide.ur` (13), in Urdu script and Roman Urdu.
- `knowledge/fixed-replies.json`: all 9 replies in `ur`. The danger reply names the button «مجھے انسان سے بات کرنی ہے»; it must be the app's Urdu label for «أريد إنسانًا» (`ask.human`).
- `practice/lines.json`: both Sharia lines (qibla direction, start of Ramadan) in `ur`. They also need the Sharia reviewer, and each is shown only after it is approved in the review desk (`practice_line`).
- Names in Urdu script: the reciters in `discover/verse_reciters.json`, `discover/recitations.json` (with the edition) and `quran_recitation.json`, and the Hisn al-Muslim source line in `practice/adhkar.json`.

**Not written, on purpose:**
- Adhkar meanings in Urdu: none. Hisn al-Muslim is stored only in Arabic and English (`data/hisnmuslim/raw`), and adhkar meanings are never machine-translated (PRC-07 R3, as for Tagalog).
- Approved answers in Urdu (`knowledge/approved-answers.json`): none. They are built from stored Urdu passages and approved by the Sharia reviewer.
- Daily cards and library items in Urdu: these are rebuilt from HadeethEnc and IslamHouse by the backend commands once they know `ur`.
