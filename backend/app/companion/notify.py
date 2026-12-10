"""Neutral push notifications for CMP (rules.md §4: neutral by default).

No religious word, no app name, no mentor name and never the message text:
what shows on a lock screen must not reveal anything (CMP-01 R5, Layla).
"""

import asyncio
import logging
import traceback
import uuid
import weakref

from sqlalchemy import ARRAY, String, cast, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.platform import push
from app.platform.models import PushSubscription, User

log = logging.getLogger(__name__)

# Urdu (PLT-03, 2026-12-10) written by Claude: flagged for native review like the Tagalog.
TEXTS: dict[str, dict[str, str]] = {
    # to a learner
    "reply": {"ar": "لديك رد جديد", "en": "You have a new reply", "tl": "May bago kang sagot", "ur": "آپ کے لیے نیا جواب ہے"},
    # ORG-02 R5: the learner's mentor is no longer available. Neutral: no
    # reason, no organisation, no mentor name; the app says the rest.
    "mentor_change": {"ar": "لديك تنبيه جديد", "en": "You have a new notice", "tl": "May bago kang abiso", "ur": "آپ کے لیے نئی اطلاع ہے"},
    # CMP-08: to the team (a new mentor application) and to a signed-in
    # applicant (a decision). Says nothing about what it is.
    "notice": {"ar": "لديك تنبيه جديد", "en": "You have a new notice", "tl": "May bago kang abiso", "ur": "آپ کے لیے نئی اطلاع ہے"},
    # to a mentor
    "message": {"ar": "لديك رسالة جديدة", "en": "You have a new message", "tl": "May bago kang mensahe", "ur": "آپ کے لیے نیا پیغام ہے"},
    "urgent": {
        "ar": "طلب عاجل ينتظر ردًا",
        "en": "An urgent request is waiting",
        "tl": "May agarang kahilingang naghihintay",
        "ur": "ایک فوری درخواست جواب کی منتظر ہے",
    },
    "new_mentee": {
        "ar": "اختارك مستفيد جديد",
        "en": "A new learner chose you",
        "tl": "May bagong learner na pumili sa iyo",
        "ur": "ایک نئے سیکھنے والے نے آپ کو چنا ہے",
    },
    # to the Sharia reviewer (CMP-02 R5)
    "referral": {"ar": "لديك سؤال جديد", "en": "You have a new question", "tl": "May bago kang tanong", "ur": "آپ کے لیے نیا سوال ہے"},
    # to the team (CMP-04 R3 and its open question: dangerous reports and «خطر على أحد» alert at once)
    "report": {
        "ar": "بلاغ ينتظر المراجعة",
        "en": "A report is waiting for review",
        "tl": "May ulat na naghihintay ng pagsusuri",
        "ur": "ایک رپورٹ جائزے کی منتظر ہے",
    },
    "report_danger": {
        "ar": "بلاغ عاجل ينتظر المراجعة",
        "en": "An urgent report is waiting",
        "tl": "May agarang ulat na naghihintay",
        "ur": "ایک فوری رپورٹ جائزے کی منتظر ہے",
    },
}

_pending: set[asyncio.Task] = set()
# Security audit 2026-10-07 A-M1: background notifications are bounded. At
# most MAX_SENDING run at once (the rest wait their turn), none holds a
# database connection while a push is on its way, and past MAX_WAITING a new
# one is dropped with a log line instead of piling up without limit.
MAX_SENDING = 4
MAX_WAITING = 500
_sending: dict[int, asyncio.Semaphore] = {}  # one per event loop
# Tests (conftest): remember where each notification was started, so a
# `drain` that times out names its origin. Off in the app (no cost per push).
TRACE_ORIGIN = False
_origins: weakref.WeakKeyDictionary[asyncio.Task, traceback.StackSummary] = weakref.WeakKeyDictionary()
DRAIN_TIMEOUT_S = 30.0


def text(kind: str, locale: str | None) -> str:
    """In the person's language; English for a language with no text (PLT-03 R6)."""
    t = TEXTS[kind]
    return t.get(locale or "ar") or t["en"]


def payload(kind: str, locale: str | None, url: str) -> dict:
    return {"title": text(kind, locale), "body": "", "url": url, "tag": f"cmp-{kind}"}


async def to_user(session: AsyncSession, user_id: uuid.UUID, kind: str, url: str) -> int:
    user = await session.get(User, user_id)
    if user is None:
        return 0
    return await push.send_to_user(session, user_id, payload(kind, user.locale, url))


async def to_endpoint(session: AsyncSession, endpoint: str, kind: str, locale: str, url: str) -> int:
    """A guest's own device (CMP-01 R5): the endpoint it gave with its request."""
    sub = await session.scalar(
        select(PushSubscription).where(
            PushSubscription.endpoint == endpoint,
            PushSubscription.failed_at.is_(None),
            PushSubscription.replies_enabled.is_(True),  # PLT-06 R2: the replies switch
        )
    )
    if sub is None:
        return 0
    await push.release_for_send(session)
    return int(await push.send(sub, payload(kind, locale, url)))


async def to_responders(session: AsyncSession, kind: str, url: str) -> int:
    """Every mentor and team member (urgent requests, CMP-01 R6)."""
    users = await session.scalars(select(User).where(User.roles.op("&&")(cast(["mentor", "team", "admin"], ARRAY(String(20))))))
    sent = 0
    for u in users:
        sent += await push.send_to_user(session, u.id, payload(kind, u.locale, url))
    return sent


async def to_role(session: AsyncSession, roles: list[str], kind: str, url: str) -> int:
    """Everyone holding one of `roles` (the team for reports, the Sharia reviewer for referrals)."""
    users = await session.scalars(select(User).where(User.roles.op("&&")(cast(roles, ARRAY(String(20))))))
    sent = 0
    for u in users:
        sent += await push.send_to_user(session, u.id, payload(kind, u.locale, url))
    return sent


def later(fn, *args) -> None:
    """Run `fn(session, *args)` in its own session after the current request,
    without delaying it (the danger path must answer the learner first).
    Errors are logged only."""

    if len(_pending) >= MAX_WAITING:
        log.warning("cmp notification dropped: %d already waiting", len(_pending))
        return
    loop = asyncio.get_running_loop()
    turn = _sending.setdefault(id(loop), asyncio.Semaphore(MAX_SENDING))

    async def run():
        from app.core.db import SessionLocal

        await turn.acquire()
        try:
            async with SessionLocal(info={push.RELEASE_FOR_SEND: True}) as session:
                await fn(session, *args)
                await session.commit()  # push marks gone subscriptions
        except Exception as e:  # logged, never raised to the user
            # Security audit M3: the type only (an error can carry a push endpoint or a statement's values).
            log.warning("cmp notification failed: %s", type(e).__name__)
        finally:
            turn.release()

    task = loop.create_task(run(), name=f"notify:{getattr(fn, '__qualname__', fn)}")
    if TRACE_ORIGIN:
        _origins[task] = traceback.extract_stack(limit=12)[:-1]
    _pending.add(task)
    task.add_done_callback(_pending.discard)


class DrainTimeout(AssertionError):
    """Tests: background notifications still running when `drain` gave up."""


def _describe(task: asyncio.Task) -> str:
    frames, aw = [], task.get_coro()
    while aw is not None and getattr(aw, "cr_frame", None) is not None:  # down the chain of awaits
        frames.append((aw.cr_frame, aw.cr_frame.f_lineno))
        aw = aw.cr_await
    where = "".join(traceback.format_list(traceback.StackSummary.extract(frames))) or "  (no frame)\n"
    origin = "".join(traceback.format_list(_origins.get(task) or [])) or "  (not recorded)\n"
    return f"{task.get_name()}\n  waiting at:\n{where}  started by:\n{origin}"


async def drain(within: float = DRAIN_TIMEOUT_S) -> None:
    """Tests: wait for background notifications, at most `within` seconds,
    then fail naming every one still running (its coroutine, where it waits
    and who started it) instead of hanging the suite.

    CI hang 2026-12-10: a task that has finished stays in `_pending` until its
    done callback (`_pending.discard`) runs on the loop's next turn. Python
    3.12's `gather` of futures that are all done returns without giving the
    loop that turn, so `while _pending: await gather(*_pending)` spun forever.
    Finished tasks are dropped here, and only unfinished ones are awaited
    (`asyncio.wait` always yields). A task of another (closed) event loop can
    never finish and is dropped too."""
    loop = asyncio.get_running_loop()
    deadline = loop.time() + within
    while True:
        for t in [t for t in _pending if t.done() or t.get_loop() is not loop]:
            _pending.discard(t)
        if not _pending:
            return
        left = deadline - loop.time()
        if left <= 0:
            stuck = sorted(_pending, key=lambda t: t.get_name())
            raise DrainTimeout(f"{len(stuck)} notification(s) still running after {within} s:\n" + "\n".join(map(_describe, stuck)))
        await asyncio.wait(set(_pending), timeout=left)
