from typing import List, Optional

from pydantic import BaseModel, Field


class ExportPoint(BaseModel):
    topic: str
    label: str
    value: str
    quote: Optional[str] = None
    note: str = ""


class ExportChecklistItem(BaseModel):
    text: str
    done: bool = False


class ExportQuestion(BaseModel):
    text: str
    priority: str = "medium"
    answered: bool = False


class ExportBrief(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    request: str = Field(min_length=1, max_length=20000)
    points: List[ExportPoint] = []
    checklist: List[ExportChecklistItem] = []
    questions: List[ExportQuestion] = []
    replies: List[str] = []
