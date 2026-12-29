"""Optional AI assist: suggests extra client questions. It never adds facts to the brief."""

import json
import logging
import os
import re

import httpx
from fastapi import APIRouter, HTTPException

from models.ai import AiSuggestRequest, AiSuggestResponse, AiSuggestedQuestion

router = APIRouter()
logger = logging.getLogger(__name__)

MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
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
        if not isinstance(q, dict):
            continue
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

    provider = os.environ.get("AI_PROVIDER", "gemini").strip().lower()
    if provider == "gemini":
        key = os.environ.get("GEMINI_API_KEY")
        if not key:
            raise HTTPException(status_code=503, detail="AI assist requires GEMINI_API_KEY.")
        model = MODEL
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        headers = {"x-goog-api-key": key, "Content-Type": "application/json"}
        body = {
            "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "maxOutputTokens": 1024},
        }
    elif provider == "anthropic":
        key = os.environ.get("ANTHROPIC_API_KEY")
        if not key:
            raise HTTPException(status_code=503, detail="AI_PROVIDER is anthropic but ANTHROPIC_API_KEY is missing.")
        model = os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-5-6")
        url = "https://api.anthropic.com/v1/messages"
        headers = {"Authorization": f"Bearer {key}", "anthropic-version": "2026-10-21"}
        body = {"model": model, "max_tokens": 1024, "system": SYSTEM_PROMPT,
                "messages": [{"role": "user", "content": prompt}]}
    else:
        raise HTTPException(status_code=503, detail="AI_PROVIDER must be gemini or anthropic.")

    try:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(url, headers=headers, json=body)
            if response.is_error:
                logger.error("AI provider rejected suggestion request (provider=%s, status=%s)",
                             provider, response.status_code)
            response.raise_for_status()
            payload = response.json()
        if provider == "gemini":
            candidates = payload.get("candidates", [])
            parts = candidates[0].get("content", {}).get("parts", []) if candidates else []
            raw = "".join(part.get("text", "") for part in parts)
        else:
            raw = "".join(block.get("text", "") for block in payload.get("content", []))
        questions = _parse(raw)
    except Exception as exc:
        logger.exception("AI suggestion failed (provider=%s)", provider)
        raise HTTPException(status_code=502, detail="AI assist is currently unavailable.") from exc

    existing_lower = {q.strip().lower() for q in req.existing_questions}
    questions = [q for q in questions if q.text.strip().lower() not in existing_lower]
    return AiSuggestResponse(questions=questions, model=model)
