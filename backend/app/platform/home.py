"""PLT-09: the organized home (approved; on by default, `PLT09_ORGANIZED_HOME=false`
switches it off to roll back).

- GET /api/home/config -> {"organized": bool}: the server setting the app reads
  (the app keeps the last answer, so offline it uses what it knew).
- POST /api/home/order (R4): the learning guide's model (LRN-07, KNW-10 R3)
  ranks the three main components and the whole optional list from the
  learning summary, a time-of-day bucket and the interface language only.
  The request model forbids any other field: nothing the learner opened or
  dismissed, nothing about worship, no location (PLT-08 R6). The output is
  ids only; it is checked (known ids, each main component once, no next step)
  and anything else gives {"order": null}, which the app reads as the fixed
  order. Nothing is stored (like the guide's summary, KNW-10 R4).
"""

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from app.core import clientkey, limits
from app.core.config import get_settings
from app.core.db import release
from app.core.deps import OptionalUser, Session
from app.core.langs import Lang
from app.knowledge.ai import agents, gate
from app.knowledge.ai.client import AiUnavailable
from app.knowledge.request_context import call_budget
from app.knowledge.tasks import approved_names

router = APIRouter(prefix="/api/home", tags=["home"])

MAIN = ("daily", "card", "ask")  # R1: «يومي», «بطاقة اليوم», «اسأل رفيق»
OPTIONAL = ("ramadan", "human", "save", "reciter", "library", "install")  # R3 table order (the fixed order); PLT-16 "install" last
Bucket = Literal["fajr", "morning", "dhuhr", "asr", "evening", "night"]
Id = Annotated[str, Field(max_length=24)]
# Security audit 2026-10-07 A-H3: one call in normal use; one retry or the
# fallback model at most. The app waits 4 s.
ORDER_MAX_CALLS, ORDER_SECONDS = 2, 6.0


class NextStep(BaseModel):
    model_config = ConfigDict(extra="forbid")
    lesson_id: str | None = Field(default=None, max_length=16)
    review: bool = False


class OrderIn(BaseModel):
    """The learning summary given to the guide (LRN-07), plus the bucket. Nothing else."""

    model_config = ConfigDict(extra="forbid")
    lang: Lang
    bucket: Bucket
    mastered: list[Id] = Field(default_factory=list, max_length=60)
    reviewing: list[Id] = Field(default_factory=list, max_length=60)
    next: NextStep | None = None


def enabled() -> bool:
    return get_settings().plt09_organized_home


def check_order(data: Any) -> dict[str, list[str]] | None:
    """R4: known ids only, every main component exactly once, the next step
    never in the order. The optional list may come partial; what is missing
    follows in the table order. Anything else is refused (→ fixed order)."""
    if not isinstance(data, dict):
        return None
    main, optional = data.get("main"), data.get("optional")
    if not isinstance(main, list) or not isinstance(optional, list):
        return None
    if len(main) != len(MAIN) or set(main) != set(MAIN):
        return None
    if len(set(optional)) != len(optional) or any(o not in OPTIONAL for o in optional):
        return None
    return {"main": list(main), "optional": [*optional, *(o for o in OPTIONAL if o not in optional)]}


@router.get("/config")
async def config() -> dict:
    return {"organized": get_settings().plt09_organized_home}


@router.post("/order")
async def order(body: OrderIn, session: Session, request: Request, user: OptionalUser) -> dict:
    if not enabled():
        return {"order": None}
    clientkey.hit("home-order", request, user, await limits.value("home_order_per_minute"), 60)  # admin-editable (plt-admin-limits)
    clientkey.hit("home-order:d", request, user, limits.get("home_order_per_day"), 86400)  # R5: once a day per device in normal use
    objectives, lessons = await approved_names(session, body.lang, learner=True)
    nxt: dict[str, str] | None = None
    if body.next and body.next.review:
        nxt = {"step": "review session"}
    elif body.next and body.next.lesson_id in lessons:
        nxt = {"step": "next lesson", "lesson": lessons[body.next.lesson_id]}
    summary = {
        "mastered": [objectives[i] for i in body.mastered if i in objectives],
        "needs_review": [objectives[i] for i in body.reviewing if i in objectives],
        "next": nxt,
    }
    try:
        await release(session)  # security audit A-M1: no connection is held while the model works
        async with gate.slot(clientkey.primary(request, user)):
            with call_budget(ORDER_MAX_CALLS, ORDER_SECONDS):
                raw = await agents.order_home(summary, body.bucket, body.lang)
    except AiUnavailable:
        return {"order": None}
    return {"order": check_order(raw)}  # the summary is not stored
