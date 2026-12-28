"""Notion export: one Notion page per project brief, created under a page the user shared."""

import os
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from lib.connectors import ConnectorError, call_provider
from lib.db import db
from models.export import ExportBrief
from models.notion import (
    NotionBoardSaveRequest,
    NotionBoardSaveResponse,
    NotionExportRequest,
    NotionExportResponse,
    NotionParent,
    NotionParentsResponse,
)

router = APIRouter()

API = "https://api.notion.com/v1"
HEADERS = {"Notion-Version": "2022-06-28", "Content-Type": "application/json"}
SECTIONS = {
    "confirmed": ("✅", "Confirmed requirements"),
    "unclear": ("⚠️", "Unclear wording: client must define"),
    "missing": ("❓", "Missing decisions"),
    "excluded": ("🚫", "Out of scope"),
}
PRIORITY = {"high": "🔴 High", "medium": "🟡 Medium", "low": "⚪ Low"}


def _conn() -> str:
    cid = os.environ.get("NOTION_CONNECTION_ID")
    if not cid:
        raise HTTPException(status_code=503, detail="Notion is not connected. Connect Notion in the chat.")
    return cid


def _err(exc: ConnectorError) -> HTTPException:
    msg = {
        "connection_expired": "Reconnect Notion in the chat.",
        "connection_not_found": "Connect Notion in the chat.",
    }.get(exc.code, f"Notion is unavailable right now ({exc.code}).")
    return HTTPException(status_code=502, detail=msg)


def rt(text: str, bold: bool = False, italic: bool = False, color: str = "default") -> list[dict]:
    """Rich text, split into 2000-char chunks (Notion's limit)."""
    text = text or " "
    return [
        {"type": "text", "text": {"content": text[i:i + 2000]},
         "annotations": {"bold": bold, "italic": italic, "color": color}}
        for i in range(0, len(text), 2000)
    ]


def block(kind: str, rich: list[dict], **extra) -> dict:
    return {"object": "block", "type": kind, kind: {"rich_text": rich, **extra}}


def brief_blocks(b: ExportBrief) -> list[dict]:
    out: list[dict] = [
        block("callout", rt("Draft brief from BriefReady. Confirmed points quote the client's exact words; "
                            "anything not stated is 'To be confirmed'."), icon={"type": "emoji", "emoji": "🟢"},
              color="green_background"),
        block("heading_2", rt("Original request")),
        block("quote", rt(b.request)),
    ]
    for label, (emoji, title) in SECTIONS.items():
        pts = [p for p in b.points if p.label == label]
        if not pts:
            continue
        out.append(block("heading_2", rt(f"{emoji} {title} ({len(pts)})")))
        for p in pts:
            rich = rt(f"{p.topic}: ", bold=True) + rt(p.value)
            if p.quote:
                rich += rt(f'  client wrote “{p.quote}”', italic=True, color="gray")
            if label == "unclear" and p.note:
                rich += rt(f"  {p.note}", color="orange")
            out.append(block("bulleted_list_item", rich))
    if b.checklist:
        out.append(block("heading_2", rt("📋 Deliverables checklist")))
        out += [block("to_do", rt(c.text), checked=c.done) for c in b.checklist]
    if b.questions:
        out.append(block("heading_2", rt("💬 Questions for the client")))
        out += [
            block("to_do", rt(q.text) + rt(f"  {PRIORITY.get(q.priority, q.priority)}", color="gray"), checked=q.answered)
            for q in b.questions
        ]
    for i, r in enumerate(b.replies, 1):
        out.append(block("heading_3", rt(f"Client reply {i}")))
        out.append(block("quote", rt(r)))
    return out


def _title(page: dict) -> str:
    for prop in (page.get("properties") or {}).values():
        if prop.get("type") == "title":
            return "".join(t.get("plain_text", "") for t in prop.get("title", [])) or "Untitled"
    return "Untitled"


@router.get("/notion/parents", response_model=NotionParentsResponse)
async def notion_parents():
    """Pages shared with the connection; a brief page is created under the one the user picks."""
    try:
        r = await call_provider(_conn(), "POST", f"{API}/search", headers=HEADERS,
                                json={"filter": {"property": "object", "value": "page"}, "page_size": 50})
    except ConnectorError as exc:
        raise _err(exc) from exc
    if r.status_code != 200:
        raise HTTPException(status_code=502, detail=f"Notion error: {r.text[:200]}")
    pages = [
        p for p in r.json().get("results", [])
        if not p.get("archived") and not p.get("in_trash")
        and (p.get("parent") or {}).get("type") != "database_id"  # skip database rows
    ]
    return NotionParentsResponse(parents=[NotionParent(id=p["id"], title=_title(p)) for p in pages])


@router.post("/notion/export", response_model=NotionExportResponse)
async def notion_export(req: NotionExportRequest):
    conn = _conn()
    blocks = brief_blocks(req.brief)
    body = {
        "parent": {"page_id": req.parent_id},
        "icon": {"type": "emoji", "emoji": "📝"},
        "properties": {"title": {"title": rt(req.brief.title[:200])}},
        "children": blocks[:100],
    }
    try:
        r = await call_provider(conn, "POST", f"{API}/pages", headers=HEADERS, json=body)
        if r.status_code != 200:
            raise HTTPException(status_code=502, detail=f"Notion rejected the page: {r.json().get('message', r.text)[:200]}")
        page = r.json()
        for i in range(100, len(blocks), 100):  # Notion accepts 100 children per request
            await call_provider(conn, "PATCH", f"{API}/blocks/{page['id']}/children", headers=HEADERS,
                                json={"children": blocks[i:i + 100]})
    except ConnectorError as exc:
        raise _err(exc) from exc
    return NotionExportResponse(url=page.get("url", ""), page_id=page["id"])


# ---------------------------------------------------------------- Projects board (database)

BOARD_TITLE = "BriefReady Projects"
STATUSES = [("Ready to quote", "green"), ("Needs review", "yellow"), ("Waiting on client", "red")]
BOARD_SCHEMA = {
    "Name": {"title": {}},
    "Status": {"select": {"options": [{"name": n, "color": c} for n, c in STATUSES]}},
    "Deadline": {"rich_text": {}},
    "Budget": {"rich_text": {}},
    "Open questions": {"number": {"format": "number"}},
    "High-priority open": {"number": {"format": "number"}},
    "Confirmed": {"number": {"format": "number"}},
    "Unclear": {"number": {"format": "number"}},
    "Missing": {"number": {"format": "number"}},
    "Last saved": {"date": {}},
}


def board_stats(b: ExportBrief) -> dict:
    def topic_value(name: str) -> str:
        for label in ("confirmed", "unclear"):
            for p in b.points:
                if p.topic == name and p.label == label:
                    return p.value if label == "confirmed" else f"{p.value} (unclear)"
        return "To be confirmed"

    count = lambda label: sum(1 for p in b.points if p.label == label)  # noqa: E731
    open_q = [q for q in b.questions if not q.answered]
    high = sum(1 for q in open_q if q.priority == "high")
    unclear, missing = count("unclear"), count("missing")
    status = "Waiting on client" if high else "Needs review" if (unclear or missing or open_q) else "Ready to quote"
    return {
        "deadline": topic_value("Deadline"), "budget": topic_value("Budget"), "open": len(open_q), "high": high,
        "confirmed": count("confirmed"), "unclear": unclear, "missing": missing, "status": status,
    }


def board_properties(b: ExportBrief) -> dict:
    s = board_stats(b)
    return {
        "Name": {"title": rt(b.title[:200])},
        "Status": {"select": {"name": s["status"]}},
        "Deadline": {"rich_text": rt(s["deadline"][:2000])},
        "Budget": {"rich_text": rt(s["budget"][:2000])},
        "Open questions": {"number": s["open"]},
        "High-priority open": {"number": s["high"]},
        "Confirmed": {"number": s["confirmed"]},
        "Unclear": {"number": s["unclear"]},
        "Missing": {"number": s["missing"]},
        "Last saved": {"date": {"start": datetime.now(timezone.utc).isoformat()}},
    }


async def ensure_board(conn: str, parent_id: str) -> dict:
    """Find (or create once) the BriefReady Projects database under the chosen parent page."""
    saved = await db.app_settings.find_one({"key": "notion_board", "parent_id": parent_id})
    if saved:
        r = await call_provider(conn, "GET", f"{API}/databases/{saved['database_id']}", headers=HEADERS)
        if r.status_code == 200 and not r.json().get("archived") and not r.json().get("in_trash"):
            d = r.json()
            # make sure every column exists (adds any the user deleted)
            missing = {k: v for k, v in BOARD_SCHEMA.items() if k not in d.get("properties", {})}
            if missing:
                await call_provider(conn, "PATCH", f"{API}/databases/{d['id']}", headers=HEADERS,
                                    json={"properties": missing})
            return d
    r = await call_provider(conn, "POST", f"{API}/databases", headers=HEADERS, json={
        "parent": {"type": "page_id", "page_id": parent_id},
        "icon": {"type": "emoji", "emoji": "🟢"},
        "title": rt(BOARD_TITLE),
        "properties": BOARD_SCHEMA,
    })
    if r.status_code != 200:
        raise HTTPException(status_code=502, detail=f"Could not create the Notion board: {r.json().get('message', r.text)[:200]}")
    d = r.json()
    await db.app_settings.update_one(
        {"key": "notion_board", "parent_id": parent_id},
        {"$set": {"database_id": d["id"], "url": d.get("url", "")}}, upsert=True,
    )
    return d


async def replace_content(conn: str, page_id: str, blocks: list[dict]) -> None:
    cursor = None
    old: list[str] = []
    while True:
        params = {"page_size": 100, **({"start_cursor": cursor} if cursor else {})}
        r = await call_provider(conn, "GET", f"{API}/blocks/{page_id}/children", headers=HEADERS, params=params)
        if r.status_code != 200:
            break
        body = r.json()
        old += [b["id"] for b in body.get("results", [])]
        if not body.get("has_more"):
            break
        cursor = body.get("next_cursor")
    for bid in old:
        await call_provider(conn, "DELETE", f"{API}/blocks/{bid}", headers=HEADERS)
    for i in range(0, len(blocks), 100):
        await call_provider(conn, "PATCH", f"{API}/blocks/{page_id}/children", headers=HEADERS,
                            json={"children": blocks[i:i + 100]})


@router.post("/notion/board/save", response_model=NotionBoardSaveResponse)
async def notion_board_save(req: NotionBoardSaveRequest):
    """Save the brief as one row of the Projects board. Re-saving the same brief updates its row."""
    conn = _conn()
    try:
        board = await ensure_board(conn, req.parent_id)
        props = board_properties(req.brief)
        blocks = brief_blocks(req.brief)
        if req.row_id:
            r = await call_provider(conn, "PATCH", f"{API}/pages/{req.row_id}", headers=HEADERS,
                                    json={"properties": props})
            row = r.json() if r.status_code == 200 else None
            if row and not row.get("archived") and not row.get("in_trash") \
                    and (row.get("parent") or {}).get("database_id", "").replace("-", "") == board["id"].replace("-", ""):
                await replace_content(conn, row["id"], blocks)
                return NotionBoardSaveResponse(row_id=row["id"], url=row.get("url", ""), database_id=board["id"],
                                               database_url=board.get("url", ""), created=False)
        r = await call_provider(conn, "POST", f"{API}/pages", headers=HEADERS, json={
            "parent": {"database_id": board["id"]},
            "icon": {"type": "emoji", "emoji": "📝"},
            "properties": props,
            "children": blocks[:100],
        })
        if r.status_code != 200:
            raise HTTPException(status_code=502, detail=f"Notion rejected the row: {r.json().get('message', r.text)[:200]}")
        row = r.json()
        for i in range(100, len(blocks), 100):
            await call_provider(conn, "PATCH", f"{API}/blocks/{row['id']}/children", headers=HEADERS,
                                json={"children": blocks[i:i + 100]})
    except ConnectorError as exc:
        raise _err(exc) from exc
    return NotionBoardSaveResponse(row_id=row["id"], url=row.get("url", ""), database_id=board["id"],
                                   database_url=board.get("url", ""), created=True)
