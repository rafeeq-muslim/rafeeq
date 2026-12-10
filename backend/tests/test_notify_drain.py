"""CI hang (2026-12-10): `notify.drain()` (the tests' `settle()`) must always
return or fail, never spin.

Python 3.12's `asyncio.gather` completes at once, without giving the event
loop a turn, when every future it is given is already done. A notification
task that has just finished is still in `notify._pending` until its done
callback (`_pending.discard`) runs on the loop's next turn, so the old
`while _pending: await gather(*_pending)` looped forever without yielding:
one CPU at 100 %, nothing else on the loop ran, and the job reached its
30-minute limit."""

import asyncio
import signal
from contextlib import contextmanager

import pytest

from app.companion import notify


@contextmanager
def interrupts_after(seconds: float):
    """Fails the test if the code inside never gives control back: a signal
    handler runs between bytecodes even in a loop that never yields."""

    def stuck(signum, frame):
        raise AssertionError(f"still running after {seconds} s without yielding")

    previous = signal.signal(signal.SIGALRM, stuck)
    signal.setitimer(signal.ITIMER_REAL, seconds)
    try:
        yield
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)
        signal.signal(signal.SIGALRM, previous)


async def nothing(session):
    return None


async def test_drain_returns_when_a_finished_task_is_still_listed():
    notify.later(nothing)
    (task,) = notify._pending
    while not task.done():  # noqa: ASYNC110 - one loop turn at a time: stop right as it finishes
        await asyncio.sleep(0)
    # The task has finished; its `_pending.discard` callback waits for the loop's next turn.
    assert task in notify._pending
    with interrupts_after(5):
        await notify.drain()
    assert not notify._pending


async def test_drain_fails_naming_a_task_that_does_not_finish():
    never = asyncio.Event()

    async def stuck_push(session):
        await never.wait()

    notify.later(stuck_push)
    with pytest.raises(notify.DrainTimeout) as e:
        await notify.drain(within=0.2)
    text = str(e.value)
    assert "stuck_push" in text  # the coroutine that does not finish
    assert "never.wait()" in text  # where it waits
    assert "test_drain_fails_naming_a_task_that_does_not_finish" in text  # who started it
    never.set()
    await notify.drain()
