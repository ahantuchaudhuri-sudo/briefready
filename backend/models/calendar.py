from typing import Optional

from pydantic import BaseModel, Field


class DeadlineParseRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class DeadlineParseResponse(BaseModel):
    date: Optional[str] = None  # YYYY-MM-DD, None when the wording has no concrete date
    timezone: str
    today: str


class CalendarDeadlineRequest(BaseModel):
    event_id: Optional[str] = None
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    title: str = Field(min_length=1, max_length=300)
    description: str = Field(default="", max_length=8000)
    reminder_days: int = Field(default=2, ge=0, le=28)


class CalendarDeadlineResponse(BaseModel):
    event_id: str
    url: str
    updated: bool
