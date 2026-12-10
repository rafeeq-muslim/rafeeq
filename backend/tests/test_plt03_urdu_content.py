"""PLT-03 R1: content that also carries Urdu (`ur`) is still served as plain text per language."""

from app.learning import content


def test_a_text_object_with_urdu_is_still_a_text_object():
    lesson = {
        "title": {"ar": "أشهد", "en": "I Bear Witness", "tl": "Ako ay Sumasaksi", "ur": "میں گواہی دیتا ہوں"},
        "cards": [{"id": "c1", "text": {"ar": "a", "en": "b", "tl": "c", "ur": "d"}}],
        "media": {"video": {"ar": "https://x/ar.mp4", "en": None, "tl": None, "ur": "https://x/ur.mp4"}},
    }
    view = content.lang_view(lesson, "en")
    assert view["title"] == "I Bear Witness"
    assert view["cards"][0]["text"] == "b"
    assert view["media"]["video"] is None
    assert content.lang_view(lesson, "ur")["media"]["video"] == "https://x/ur.mp4"

