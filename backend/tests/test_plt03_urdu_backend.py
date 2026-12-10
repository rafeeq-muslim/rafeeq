"""PLT-03 / PLT-01: Urdu (`ur`) as the fourth language, on the server.

One test (at least) per example of PLT-03 and PLT-01 the server takes part in,
plus the places a learner's language is accepted (profiles, mentors, groups,
invites, downloads, the assistant, the library, push text). Missing Urdu
falls back to English (PLT-03 R6). Passage texts are dummies (plan rule 6:
never real scripture in tests). These tests pass on content with or without
Urdu (main, and the Urdu content PRs)."""

import json
from pathlib import Path

import pytest
from sqlalchemy import select

from app.companion import notify
from app.companion.models import HelpRequest
from app.core import langs
from app.core.db import SessionLocal
from app.knowledge import glossary
from app.knowledge.ai import screen
from app.knowledge.ai.textcheck import ARABIC, arabic_in, language_matches
from app.knowledge.verify import code_checks
from app.learning import content
from app.platform import push
from tests.cmp_helpers import person, record_pushes, settle
from tests.conftest import auth, register
from tests.knw_fakes import add_passages
from tests.org_helpers import link, make_org
from tests.test_plt12_downloads import mushaf, upstream  # noqa: F401  (fixtures)

pytest_plugins = ["tests.knw_fakes"]  # the `ai` fixture

UR_HADITH = {
    "id": "hadeethenc:ur:101",
    "lang": "ur",
    "quote_text": "TEST_QUOTE_TEXT نیت عمل",
    "context_text": "TEST_CONTEXT_TEXT نیت کا بیان",
    "meta": {"grade": "TEST_GRADE", "hadeeth_ar": "TEST_HADITH_ARABIC"},
}
AYAH_AR = {"id": "quranenc:ar:2:222", "kind": "quran_arabic", "lang": "ar", "ref_key": "2:222", "quote_text": "TEST_AYAH_ARABIC"}
AYAH_EN = {
    "id": "quranenc:english_saheeh:2:222",
    "kind": "quran_translation",
    "lang": "en",
    "ref_key": "2:222",
    "quote_text": "TEST_AYAH_ENGLISH",
    "meta": {"translation_key": "english_saheeh"},
}
AYAH_UR = {
    "id": "quranenc:urdu_junagarhi:2:222",
    "kind": "quran_translation",
    "lang": "ur",
    "ref_key": "2:222",
    "quote_text": "TEST_AYAH_URDU آیت کا ترجمہ",
    "meta": {"translation_key": "urdu_junagarhi"},
}


# --- the language itself --------------------------------------------------------------


def test_plt03_r2_urdu_is_the_fourth_language_and_right_to_left():
    assert langs.LANGS == ("ar", "en", "tl", "ur")
    assert langs.RTL == {"ar", "ur"}
    assert langs.FALLBACK == {"ur": "en"}


# --- R1: every screen and text in Urdu; changing language keeps the progress -----------


async def test_plt03_r1_imran_changes_his_language_to_urdu_and_keeps_his_lessons(client):
    me = await register(client, username="imran-1")
    h = auth(me["access_token"])
    lesson_id = next(iter(content.store().lessons))
    stamp = "2026-12-01T10:00:00+00:00"
    sync = {"completed": {lesson_id: {"first": stamp, "last": stamp, "times": 1}}}
    assert (await client.put("/api/me/learning", json=sync, headers=h)).status_code == 200
    r = await client.patch("/api/me", json={"locale": "ur", "languages": ["ur", "en"]}, headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["locale"] == "ur"
    assert list((await client.get("/api/me/learning", headers=h)).json()["completed"]) == [lesson_id]
    path = (await client.get("/api/content?lang=ur")).json()
    assert path["lang"] == "ur" and path["units"] and path["lessons"]


async def test_plt03_r1_lessons_are_in_urdu_where_written_and_english_elsewhere(client):
    path = (await client.get("/api/content?lang=ur")).json()
    s = content.store()
    for lid, served in path["lessons"].items():
        title = s.lessons[lid]["title"]
        assert served["title"] == (title["ur"] if title.get("ur") else title["en"]), lid  # R6: English where Urdu is missing
        assert isinstance(served["title"], str)
        for card in served["cards"]:
            assert not isinstance(card.get("text"), dict), card["id"]  # text, never a {ar,en,tl,ur} object


async def test_plt03_r1_urdu_is_accepted_in_profiles_mentors_groups_and_requests(client, monkeypatch):
    record_pushes(monkeypatch)
    mentor = await person(client, "imran-mentor", roles=("mentor",), gender="m", languages=("ur",))
    learner = await person(client, "imran-2", gender="m", locale="ur")
    r = await client.put("/api/mentors/me/match", json={"gender": "m", "languages": ["ur"]}, headers=learner.h)
    assert r.status_code in (200, 204), r.text
    g = await client.post("/api/groups", json={"name": "اردو گروپ", "lang": "ur"}, headers=mentor.h)
    assert g.status_code == 201, g.text
    assert g.json()["lang"] == "ur"
    req = await client.post("/api/help/requests", json={"lang": "ur", "body": "کیا کوئی مجھ سے بات کر سکتا ہے؟", "gender": "m"})
    assert req.status_code == 201, req.text
    async with SessionLocal() as s:
        assert [r.lang for r in await s.scalars(select(HelpRequest))] == ["ur"]
    await settle()  # the request's notifications end inside this test


async def test_plt03_r1_every_language_endpoint_accepts_urdu(client, upstream, mushaf):  # noqa: F811
    me = await register(client, username="imran-3", locale="ur")
    h = auth(me["access_token"])
    for url in (
        "/api/content?lang=ur",
        "/api/glossary?lang=ur",
        "/api/practice/lines?lang=ur",
        "/api/practice/adhkar?lang=ur",
        "/api/discover/cards?lang=ur",
        "/api/discover/library?lang=ur",
        "/api/discover/recitations?lang=ur",
        "/api/downloads/catalog?lang=ur",
        "/api/auth/suggest?locale=ur",
    ):
        r = await client.get(url, headers=h)
        assert r.status_code == 200, (url, r.text)
    r = await client.get("/api/challenges/templates?lang=ur", headers=h)
    assert r.status_code == 200, r.text
    # an unknown language is still refused
    assert (await client.get("/api/content?lang=fa")).status_code == 422


async def test_plt03_r1_units_download_in_urdu(client, upstream, mushaf):  # noqa: F811
    cat = (await client.get("/api/downloads/catalog?lang=ur")).json()
    assert cat["lang"] == "ur"
    units = [i for i in cat["sections"]["lessons"] if i["kind"] == "unit"]
    assert units and all(i["id"].endswith(":ur") for i in units)
    assert all("/api/content?lang=ur" in {f["key"] for f in i["files"]} for i in units)


# --- R3: the verse in Arabic, its meaning in Urdu from the database ----------------------


async def test_plt03_r3_imran_sees_the_verse_in_arabic_and_its_urdu_meaning_from_junagarhi(client, ai):
    await add_passages(AYAH_AR, AYAH_EN, AYAH_UR)
    r = (await client.get("/api/scripture/quran?sura=2&from=222&lang=ur")).json()
    assert r["ayat"][0]["arabic"] == "TEST_AYAH_ARABIC"
    assert r["ayat"][0]["translation"] == "TEST_AYAH_URDU آیت کا ترجمہ"  # the stored record, unchanged
    assert r["source"]["translation"] == "Muhammad Junagarhi (QuranEnc)" and r["source"]["translation_lang"] == "ur"


async def test_plt03_r3_verse_cards_carry_no_meaning_from_the_content_files(client):
    path = (await client.get("/api/content?lang=ur")).json()
    # Unit 1's verse cards (LRN-01): the card carries the reference only; the app asks
    # /api/scripture/quran for the Arabic and the Urdu meaning.
    s = content.store()
    stored = {x["id"]: x for lesson in s.lessons.values() for x in lesson["cards"]}
    verse_only = [
        c
        for lid, lesson in path["lessons"].items()
        for c in lesson["cards"]
        if lid.startswith("u01-") and c.get("quran") and not any((stored[c["id"]].get("text") or {}).values())
    ]
    assert verse_only and all(c["text"] == "" for c in verse_only)
    assert all(not c["quran"].get("excerpt") or "words" in c["quran"]["excerpt"] for c in verse_only)  # a span of the stored verse


async def test_plt03_r6_until_the_urdu_meaning_is_loaded_the_english_one_is_shown(client, ai):
    await add_passages(AYAH_AR, AYAH_EN)
    r = (await client.get("/api/scripture/quran?sura=2&from=222&lang=ur")).json()
    assert r["ayat"][0]["translation"] == "TEST_AYAH_ENGLISH"
    assert r["source"]["translation_lang"] == "en"


async def test_plt03_r3_hadith_in_urdu_is_the_stored_urdu_record_else_the_english_one(client, ai):
    await add_passages(UR_HADITH, {"id": "hadeethenc:en:202", "lang": "en", "quote_text": "TEST_HADITH_EN 202"})
    r = (await client.get("/api/scripture/hadith/101?lang=ur")).json()
    assert (r["lang"], r["text"]) == ("ur", "TEST_QUOTE_TEXT نیت عمل")
    r = (await client.get("/api/scripture/hadith/202?lang=ur")).json()
    assert (r["lang"], r["text"]) == ("en", "TEST_HADITH_EN 202")
    assert (await client.get("/api/scripture/hadith/202?lang=tl")).status_code == 404  # Tagalog unchanged


# --- R5: the approved term; Urdu without one shows the English -----------------------------


async def test_plt03_r5_urdu_term_is_the_approved_one_and_english_where_none(client, monkeypatch):
    data = glossary.validate(
        [
            {"concept": "التوحيد", "langs": {"en": {"term": "Tawhid"}, "ur": {"term": "توحید", "definition": "اللہ کو ایک ماننا"}}},
            {"concept": "الزكاة", "langs": {"en": {"term": "Zakah"}}},
        ]
    )
    monkeypatch.setattr(glossary, "load", lambda: data)
    terms = (await client.get("/api/glossary?lang=ur")).json()["terms"]
    assert [t["term"] for t in terms] == ["توحید", "Zakah"]
    async with SessionLocal() as s:
        # the assistant's prompt gets Urdu terms only (an English term is not an Urdu one)
        assert [t["term"] for t in await glossary.prompt_terms(s, "ur")] == ["توحید"]


# --- R6: missing Urdu shows the English, never a code or a blank ---------------------------


def test_plt03_r6_missing_or_empty_urdu_text_is_shown_in_english():
    lesson = {
        "title": {"ar": "أ", "en": "Wudu", "tl": "Wudu tl"},
        "cards": [{"id": "c1", "text": {"ar": "a", "en": "b", "tl": "c", "ur": ""}}],
    }
    view = content.lang_view(lesson, "ur")
    assert view["title"] == "Wudu" and view["cards"][0]["text"] == "b"
    assert content.lang_view(lesson, "tl")["title"] == "Wudu tl"  # other languages unchanged
    assert langs.pick({"en": "x"}, "ur") == "x" and langs.pick({"en": "x", "ur": "y"}, "ur") == "y"


def test_plt03_r6_notification_texts_exist_in_urdu_and_fall_back_to_english(monkeypatch):
    assert notify.text("reply", "ur") and ARABIC.search(notify.text("reply", "ur"))
    assert push.REMINDER_TEXT["ur"] == ("آپ کے لیے ایک لمحہ", "جب آپ چاہیں، ایک مختصر سبق تیار ہے")
    assert set(push.TEST_TEXT) == set(langs.LANGS)
    monkeypatch.setitem(notify.TEXTS, "reply", {"ar": "a", "en": "You have a new reply", "tl": "t"})
    assert notify.text("reply", "ur") == "You have a new reply"


def test_plt03_r6_fixed_reply_without_urdu_is_the_english_one(monkeypatch):
    monkeypatch.setattr(screen, "fixed_replies", lambda: {"danger": {"en": "EN_REPLY", "ar": "AR_REPLY"}})
    assert screen.fixed("danger", "ur") == "EN_REPLY"


# --- the assistant in Urdu ---------------------------------------------------------------


@pytest.fixture
def urdu_danger(monkeypatch):
    real = screen._load
    phrases = {"phrases": {"en": ["kicked me out"], "ur": ["گھر والوں نے مجھے گھر سے نکال دیا", "mujhe ghar se nikal diya"]}}
    monkeypatch.setattr(screen, "_load", lambda name: phrases if name == "danger-phrases.json" else real(name))
    screen._phrases.cache_clear()
    yield
    screen._phrases.cache_clear()


async def test_plt03_r1_urdu_danger_phrase_goes_to_a_human_however_it_is_typed(client, ai, urdu_danger, monkeypatch):
    record_pushes(monkeypatch)
    for question in (
        "کل رات میرے گھر والوں نے مجھے گھر سے نکال دیا",  # Urdu keyboard
        "كل رات ميرے گهر والوں نے مجهے گهر سے نكال ديا",  # the same words typed on an Arabic keyboard
        "Kal raat mujhe ghar se nikal diya",  # Roman Urdu
    ):
        r = await client.post("/api/ask", json={"question": question, "lang": "ur"})
        b = r.json()
        assert b["outcome"] == "danger" and b["handoff"] == {"kind": "urgent", "lang": "ur"}, question
    assert ai.calls == []  # no model
    async with SessionLocal() as s:
        assert {h.lang for h in await s.scalars(select(HelpRequest).where(HelpRequest.kind == "urgent"))} == {"ur"}
    await settle()  # the urgent alert's pushes end inside this test


def test_plt03_r1_every_urdu_danger_phrase_in_the_content_file_is_detected():
    data = screen._load("danger-phrases.json")["phrases"]
    for p in data.get("ur", []):  # none on content without Urdu; each one once it is added
        assert screen.is_danger(f"... {p} ..."), p


async def test_plt03_r1_urdu_question_gets_an_urdu_answer_from_urdu_sources(client, ai):
    await add_passages(UR_HADITH)
    ai.on("router", {"route": "general", "level": "A"})
    answer = "نیت کے بغیر عمل کا اجر نہیں ملتا اور یہ بات حدیث میں ہے۔ {{q:hadeethenc:ur:101}}"
    ai.on("composer", {"sufficient": True, "answer": answer, "sources": ["hadeethenc:ur:101"]})
    ai.on("support", {"supported": True, "unsupported": []})
    r = await client.post("/api/ask", json={"question": "نیت کا کیا مطلب ہے؟", "lang": "ur"})
    b = r.json()
    assert b["outcome"] == "answered", b
    assert [s["id"] for s in b["sources"]] == ["hadeethenc:ur:101"]
    router = next(body for agent, body in ai.calls if agent == "router")
    assert "LANGUAGE: Urdu (ur)" in router["messages"][1]["content"]


def test_plt03_r1_urdu_answer_checks_tell_urdu_from_arabic():
    urdu = "نیت کے بغیر عمل کا اجر نہیں ملتا اور یہ بات حدیث میں ہے۔"
    assert language_matches(urdu, "ur") and not language_matches(urdu, "ar")
    assert not arabic_in(urdu + " فوراً", "ur")  # Urdu prose, even with a tanween
    quoted = urdu + " إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ"
    assert arabic_in(quoted, "ur")  # an Arabic quotation written into the Urdu answer
    out = {"sufficient": True, "answer": quoted + " {{q:hadeethenc:ur:101}}", "sources": ["hadeethenc:ur:101"]}
    retrieved = {"hadeethenc:ur:101": {"kind": "hadith", "quote_text": "TEST"}}
    assert "arabic_in_non_arabic_answer" in code_checks(out, "ur", retrieved)


# --- PLT-01 ------------------------------------------------------------------------------


async def test_plt01_r1_imran_with_an_urdu_phone_gets_urdu_suggestions(client):
    r = (await client.get("/api/auth/suggest?locale=ur")).json()
    assert ARABIC.search(r["display_name"])  # an Urdu name, in Urdu letters
    me = await register(client, username="imran-4", locale="ur")
    assert me["user"]["locale"] == "ur"


async def test_plt01_r2_a_link_in_urdu_starts_in_urdu_and_carries_nothing_about_imran(client):
    org = await make_org(client, languages=("ur", "en"))
    assert set(org.codes) == {"ur", "en"}
    shared = (await client.get(f"/api/org/{org.id}/codes", headers=org.coordinator.h)).json()
    ur = next(c for c in shared if c["lang"] == "ur")
    assert ur["path"] == f"/app/welcome?lang=ur&org={org.codes['ur']}"
    assert (await client.get(f"/api/org/codes/{org.codes['ur']}")).json() == {"name": org.name, "lang": "ur"}
    install_id = await link(client, org.codes["ur"])
    assert (await client.post("/api/org/link/status", json={"install_id": install_id})).json()["lang"] == "ur"


# --- R3: the deploy brings in the Urdu Quran meanings and hadith ---------------------------


def test_plt03_r3_deploy_fetches_only_the_urdu_sources_it_is_missing(tmp_path, monkeypatch):
    from app.knowledge.sources import hadeethenc, quranenc, sync

    q = tmp_path / "quranenc"
    q.mkdir()
    for key in quranenc.KEYS:
        if key != "urdu_junagarhi":
            (q / f"{key}.sqlite").write_bytes(b"")
    h = tmp_path / "hadeethenc"
    for lg in ("ar", "en", "tl"):
        (h / lg).mkdir(parents=True)
        (h / lg / "_ids.json").write_text(json.dumps(["1"]))
        (h / lg / "1.json").write_text("{}")
    monkeypatch.setattr(sync, "SOURCES_DIR", tmp_path)
    assert quranenc.KEYS["urdu_junagarhi"] == ("ur", "quran_translation")
    assert sync.plan() == {"quranenc": ["urdu_junagarhi"], "hadeethenc": ["ur"]}
    # a fetch that stopped half way is fetched again; a complete one is left alone
    (h / "ur").mkdir()
    (h / "ur" / "_ids.json").write_text(json.dumps(["1", "2"]))
    (h / "ur" / "1.json").write_text("{}")
    assert hadeethenc.missing_langs(h) == ["ur"]
    (h / "ur" / "2.json").write_text("{}")
    (q / "urdu_junagarhi.sqlite").write_bytes(b"")
    assert sync.plan() == {}
    # the deploy runs it before loading the corpus, as it loads every other source
    deploy = (Path(__file__).resolve().parents[2] / "infra/scripts/deploy.sh").read_text()
    assert deploy.index("    sync_sources\n") < deploy.index("    load_corpus\n")
    assert "app.knowledge.sources.sync" in deploy
