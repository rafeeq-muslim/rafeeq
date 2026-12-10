"""Urdu (`ur`) for the pipeline units (PLT-03 R1; product owner's request 2026-12-10).

Urdu is treated like Filipino, but is added after the build instead of being cut
by line number: each unit's file `urdu_uN.py` gives
  CARDS      card id -> (Urdu text, [(from, to, why), ...]). The text is the Urdu
             edition of the book (tools/source/ur.txt) and every change to it is
             listed as an edit, so validate.py can undo the edits and prove that the
             rest is the edition's text (as for the other languages).
             An edit with `from` = '' marks text written for Rafeeq (AUTHORED).
  BY_ARABIC  every other text of the unit (titles, objectives, labels, exercises),
             keyed by its Arabic: the same Arabic gets the same Urdu.
  UNIT       the unit's title and badge name.
A unit listed in URDU_UNITS must have Urdu in every text; the others have none
and the app falls back to English (PLT-03 R6).
"""
import copy
import importlib

URDU_UNITS = ('u2', 'u3', 'u4', 'u5', 'u6')

# Arabic-script letters the Urdu edition mixes in (it writes ي and ك for ی and ک).
URDU_LETTERS = str.maketrans({'ي': 'ی', 'ك': 'ک'})

CREDIT_UR = ('اس یونٹ کے اسباق محمد بن الشیبہ الشہری کی کتاب «المختصر المفید للمسلم الجدید» '
             'کے اردو ایڈیشن سے ہیں، جو کتاب کی سرکاری ویب سائٹ newmuslimguideline.com پر ہے۔')

TRANSLATED = 'not in the Urdu edition; translated from the Arabic edition for Rafeeq (AUTHORED)'
LETTERS = 'Urdu letters ی and ک written for the edition\'s ي and ك'


def norm(t):
    return t.translate(URDU_LETTERS)


def _texts(node, skip=('cards', 'review_status', 'dropped', 'edited', 'notes', 'source')):
    if isinstance(node, dict):
        if isinstance(node.get('ar'), str) and isinstance(node.get('en'), str) and 'tl' in node:
            yield node
            return
        for k, v in node.items():
            if k not in skip:
                yield from _texts(v)
    elif isinstance(node, list):
        for v in node:
            yield from _texts(v)


def apply(docs, units):
    """Add `ur` to the lessons and units of URDU_UNITS (in place)."""
    missing = []
    shared = {}   # a text another Urdu unit already translated gets the same Urdu
    for uid in URDU_UNITS:
        shared.update(importlib.import_module(f'urdu_{uid}').BY_ARABIC)
    for uid in URDU_UNITS:
        data = importlib.import_module(f'urdu_{uid}')
        by_arabic = {**shared, **data.BY_ARABIC}
        for doc in (d for d in docs if d['unit'] == uid):
            lid = doc['id']
            # objective labels are shared dicts (objective_labels.json): copy before adding ur
            for o in doc['objectives']:
                if 'label' in o:
                    o['label'] = dict(o['label'])
            for t in _texts(doc):
                ur = by_arabic.get(t['ar'])
                if ur is None:
                    missing.append(f'{lid}: {t["ar"]}')
                else:
                    t['ur'] = ur
            for card in doc['cards']:
                if card['id'] not in data.CARDS:
                    missing.append(card['id'])
                    continue
                text, changes = data.CARDS[card['id']]
                card['text']['ur'] = text
                for frm, to, why in changes:
                    if to not in text:
                        raise SystemExit(f'urdu {card["id"]}: edit target not in the text: {to!r}')
                    doc.setdefault('edited', []).append({'card': card['id'], 'lang': 'ur', 'from': frm, 'to': to,
                                                         'why': why})
            doc['review_status']['ur'] = 'in_review'
        for u in units:
            if u['id'] == uid:
                for k in ('title', 'badge_name'):
                    u[k] = dict(u[k], ur=data.UNIT[k])
                u['source_credit'] = dict(u['source_credit'], ur=CREDIT_UR)
    if missing:
        raise SystemExit('no Urdu for:\n  ' + '\n  '.join(missing))

