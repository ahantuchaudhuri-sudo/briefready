"""Gmail drafts: turn a brief's open client questions into a draft the user reviews and sends."""

import base64
import os
from email.message import EmailMessage

from fastapi import APIRouter, HTTPException

from lib.connectors import ConnectorError, call_provider
from models.gmail import GmailDraftRequest, GmailDraftResponse, GmailProfile

router = APIRouter()
API = "https://gmail.googleapis.com/gmail/v1/users/me"


def _conn() -> str:
    cid = os.environ.get("GMAIL_CONNECTION_ID")
    if not cid:
        raise HTTPException(status_code=503, detail="Gmail is not connected. Connect Gmail in the chat.")
    return cid


def _err(exc: ConnectorError) -> HTTPException:
    msg = {
        "connection_expired": "Reconnect Gmail in the chat.",
        "connection_not_found": "Connect Gmail in the chat.",
    }.get(exc.code, f"Gmail is unavailable right now ({exc.code}).")
    return HTTPException(status_code=502, detail=msg)


@router.get("/gmail/profile", response_model=GmailProfile)
async def gmail_profile():
    try:
        r = await call_provider(_conn(), "GET", f"{API}/profile")
    except ConnectorError as exc:
        raise _err(exc) from exc
    if r.status_code != 200:
        raise HTTPException(status_code=502, detail=f"Gmail error: {r.text[:200]}")
    return GmailProfile(email=r.json().get("emailAddress", ""))


@router.post("/gmail/draft", response_model=GmailDraftResponse)
async def gmail_draft(req: GmailDraftRequest):
    """Creates a draft only. Nothing is sent; the user reviews and sends it from Gmail."""
    msg = EmailMessage()
    if req.to:
        msg["To"] = str(req.to)
    msg["Subject"] = req.subject
    msg.set_content(req.body)
    raw = base64.urlsafe_b64encode(msg.as_bytes()).decode().rstrip("=")
    try:
        r = await call_provider(_conn(), "POST", f"{API}/drafts", json={"message": {"raw": raw}})
    except ConnectorError as exc:
        raise _err(exc) from exc
    if r.status_code not in (200, 201):
        raise HTTPException(status_code=502, detail=f"Gmail refused the draft: {r.text[:200]}")
    d = r.json()
    message_id = (d.get("message") or {}).get("id", "")
    url = f"https://mail.google.com/mail/u/0/#drafts?compose={message_id}" if message_id else "https://mail.google.com/mail/u/0/#drafts"
    return GmailDraftResponse(draft_id=d["id"], url=url)
