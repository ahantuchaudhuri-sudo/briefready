"""Optional AI assist: suggests extra client questions. It never adds facts to the brief."""

import json
import logging
import os
import re
import uuid

from fastapi import APIRouter, HTTPException
import httpx

from models.ai import AiSuggestRequest, AiSuggestResponse, AiSuggestedQuestion

router = APIRouter()
logger = logging.getLogger(__name__)

MODEL = os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-5-6")

SYSTEM_PROMPT = """You help freelancers turn vague client project requests into clear briefs.
You will receive the client's original request, the points a rules engine already extracted
(labelled confirmed / unclear / missing / excluded) and the questions already drafted.

Your only job: suggest up to 5 ADDITIONAL questions the freelancer should ask the client
before quoting. Rules:
- Never state or assume facts that are not in the request. Ask, don't tell.
- Do not repeat or rephrase questions already drafted.
- Each question must be short, specific and answerable by the client.
- topic must be one of: deliverable, pages, features, content, deadline, budget, design,
  platform, integrations, done, other.
- priority is high (blocks quoting), medium, or low.
Reply with JSON only, no prose, in this exact shape:
{"questions": [{"text": "...", "topic": "...", "priority": "high"}]}"""

TOPICS = {"deliverable", "pages", "features", "content", "deadline", "budget", "design",
          "platform", "integrations", "done", "other"}


def _parse(raw: str) -> list[AiSuggestedQuestion]:
    match = re.search(r"\{.*\}", raw, re.S)
    if not match:
        raise ValueError("no JSON object in model reply")
    data = json.loads(match.group(0))
    out: list[AiSuggestedQuestion] = []
    for q in data.get("questions", [])[:5]:
        text = str(q.get("text", "")).strip()
        if not text:
            continue
        topic = q.get("topic") if q.get("topic") in TOPICS else "other"
        priority = q.get("priority") if q.get("priority") in ("high", "medium", "low") else "medium"
        out.append(AiSuggestedQuestion(text=text, topic=topic, priority=priority))
    return out


@router.post("/ai/suggest-questions", response_model=AiSuggestResponse)
async def suggest_questions(req: AiSuggestRequest):
    points = "\n".join(f"- [{p.label}] {p.topic}: {p.value}" for p in req.points) or "(none)"
    existing = "\n".join(f"- {q}" for q in req.existing_questions) or "(none)"
    prompt = (
        f"CLIENT REQUEST (verbatim):\n\"\"\"\n{req.request_text}\n\"\"\"\n\n"
        f"EXTRACTED POINTS:\n{points}\n\nQUESTIONS ALREADY DRAFTED:\n{existing}"
    )
    key = os.environ.get("ANTHROPIC_API_KEY")
    if not key:
        raise HTTPException(status_code=503, detail="AI assist requires ANTHROPIC_API_KEY.")
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={"Authorization": f"Bearer {key}", "anthropic-version": "2026-10-21"},
                json={
                    "model": MODEL,
                    "max_tokens": 4096,
                    "system": SYSTEM_PROMPT,
                    "output_config": {"effort": "low"},
                    "messages": [{"role": "user", "content": prompt}],
                },
            )
            if response.is_error:
                # Log provider diagnostics without logging the key or the client's request text.
                try:
                    error = response.json().get("error", {})
                except ValueError:
                    error = {}
                logger.error(
                    "Anthropic rejected AI suggestion request (status=%s, type=%s, message=%s)",
                    response.status_code,
                    str(error.get("type", "unknown"))[:100],
                    str(error.get("message", "no provider message"))[:300],
                )
            response.raise_for_status()
            raw = "".join(block.get("text", "") for block in response.json()["content"])
        questions = _parse(raw)
    except Exception as exc:  # surface a clean error to the UI
        logger.exception("AI suggest failed")
        raise HTTPException(status_code=502, detail="AI assist is currently unavailable.") from exc
    existing_lower = {q.strip().lower() for q in req.existing_questions}
    questions = [q for q in questions if q.text.strip().lower() not in existing_lower]
    return AiSuggestResponse(questions=questions, model=MODEL)
