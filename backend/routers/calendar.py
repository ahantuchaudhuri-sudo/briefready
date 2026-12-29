"""Google Calendar deadlines: one all-day event per brief deadline, with popup + email reminders."""

import os
import re
from datetime import date, timedelta

from fastapi import APIRouter, HTTPException

from lib.connectors import ConnectorError, call_provider
from lib.dates import today_iso
from models.calendar import (
    CalendarDeadlineRequest,
    CalendarDeadlineResponse,
    DeadlineParseRequest,
    DeadlineParseResponse,
)

router = APIRouter()
API = "https://www.googleapis.com/calendar/v3"

MONTHS = {m: i + 1 for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"])}
DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
NUMS = {"a": 1, "an": 1, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6,
        "seven": 7, "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12}
_tz_cache: dict[str, str] = {}


def _conn() -> str:
    cid = os.environ.get("GOOGLE_CALENDAR_CONNECTION_ID")
    if not cid:
        raise HTTPException(status_code=503, detail="Google Calendar is not connected. Connect it in the chat.")
    return cid


def _err(exc: ConnectorError) -> HTTPException:
    msg = {
        "connection_expired": "Reconnect Google Calendar in the chat.",
        "connection_not_found": "Connect Google Calendar in the chat.",
    }.get(exc.code, f"Google Calendar is unavailable right now ({exc.code}).")
    return HTTPException(status_code=502, detail=msg)


async def calendar_tz(conn: str) -> str:
    if conn in _tz_cache:
        return _tz_cache[conn]
    r = await call_provider(conn, "GET", f"{API}/users/me/calendarList/primary")
    tz = r.json().get("timeZone", "UTC") if r.status_code == 200 else "UTC"
    _tz_cache[conn] = tz
    return tz


def _month(word: str) -> int | None:
    return MONTHS.get(word[:3].lower())


def _future(d: date, today: date, explicit_year: bool) -> date:
    """'10 January' means the next 10 January, not one in the past."""
    if not explicit_year and d < today:
        return d.replace(year=d.year + 1)
    return d


def parse_deadline(text: str, today: date) -> date | None:
    t = text.lower()
    m = re.search(r"\b(\d{4})-(\d{2})-(\d{2})\b", t)
    if m:
        return date(int(m[1]), int(m[2]), int(m[3]))
    m = re.search(r"\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]{3,9})(?:,?\s+(\d{4}))?\b", t)
    if m and _month(m[2]):
        try:
            return _future(date(int(m[3] or today.year), _month(m[2]), int(m[1])), today, bool(m[3]))  # type: ignore[arg-type]
        except ValueError:
            pass
    m = re.search(r"\b([a-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b", t)
    if m and _month(m[1]):
        try:
            return _future(date(int(m[3] or today.year), _month(m[1]), int(m[2])), today, bool(m[3]))  # type: ignore[arg-type]
        except ValueError:
            pass
    m = re.search(r"\b(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})\b", t)  # day/month/year
    if m:
        y = int(m[3]) + (2000 if len(m[3]) == 2 else 0)
        try:
            return date(y, int(m[2]), int(m[1]))
        except ValueError:
            pass
    m = re.search(r"\b(?:within|in)\s+(\d+|" + "|".join(NUMS) + r")\s+(day|week|month)s?\b", t)
    if m:
        n = int(m[1]) if m[1].isdigit() else NUMS[m[1]]
        return today + timedelta(days=n * {"day": 1, "week": 7, "month": 30}[m[2]])
    m = re.search(r"\b(?:by|before|on|until)\s+(?:next\s+)?(" + "|".join(DAYS) + r")\b", t)
    if m:
        delta = (DAYS.index(m[1]) - today.weekday()) % 7 or 7
        return today + timedelta(days=delta)
    if re.search(r"\bend of (?:the )?week\b", t):
        return today + timedelta(days=(4 - today.weekday()) % 7 or 7)
    if re.search(r"\bend of (?:the )?month\b", t):
        nxt = (today.replace(day=28) + timedelta(days=4)).replace(day=1)
        return nxt - timedelta(days=1)
    return None


@router.post("/calendar/parse-deadline", response_model=DeadlineParseResponse)
async def calendar_parse_deadline(req: DeadlineParseRequest):
    """Suggests a concrete date from the brief's deadline wording. Vague words ("soon") give None."""
    tz = os.environ.get("APP_TZ", "UTC")
    if os.environ.get("GOOGLE_CALENDAR_CONNECTION_ID"):
        try:
            tz = await calendar_tz(_conn())
        except ConnectorError:
            tz = os.environ.get("APP_TZ", "UTC")
    today = date.fromisoformat(today_iso(tz))
    d = parse_deadline(req.text, today)
    return DeadlineParseResponse(date=d.isoformat() if d else None, timezone=tz, today=today.isoformat())


@router.post("/calendar/deadline", response_model=CalendarDeadlineResponse)
async def calendar_deadline(req: CalendarDeadlineRequest):
    """Create (or update, when event_id is given) the all-day deadline event on the primary calendar."""
    conn = _conn()
    start = date.fromisoformat(req.date)
    minutes = max(req.reminder_days * 24 * 60 - 9 * 60, 0)  # ~9am N days before
    body = {
        "summary": f"Deadline: {req.title}",
        "description": req.description,
        "start": {"date": start.isoformat()},
        "end": {"date": (start + timedelta(days=1)).isoformat()},
        "transparency": "transparent",
        "reminders": {"useDefault": False, "overrides": [
            {"method": "popup", "minutes": minutes},
            {"method": "email", "minutes": minutes},
        ]},
    }
    try:
        if req.event_id:
            r = await call_provider(conn, "PATCH", f"{API}/calendars/primary/events/{req.event_id}", json=body)
            if r.status_code == 200 and r.json().get("status") != "cancelled":
                ev = r.json()
                return CalendarDeadlineResponse(event_id=ev["id"], url=ev.get("htmlLink", ""), updated=True)
        r = await call_provider(conn, "POST", f"{API}/calendars/primary/events", json=body)
    except ConnectorError as exc:
        raise _err(exc) from exc
    if r.status_code not in (200, 201):
        raise HTTPException(status_code=502, detail=f"Google Calendar refused the event: {r.text[:200]}")
    ev = r.json()
    return CalendarDeadlineResponse(event_id=ev["id"], url=ev.get("htmlLink", ""), updated=False)
