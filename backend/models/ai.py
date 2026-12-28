from typing import List, Literal

from pydantic import BaseModel, Field


class AiPointIn(BaseModel):
    topic: str
    label: str
    value: str


class AiSuggestRequest(BaseModel):
    request_text: str = Field(min_length=3, max_length=8000)
    points: List[AiPointIn] = []
    existing_questions: List[str] = []


class AiSuggestedQuestion(BaseModel):
    text: str
    topic: str
    priority: Literal["high", "medium", "low"]


class AiSuggestResponse(BaseModel):
    questions: List[AiSuggestedQuestion]
    model: str
