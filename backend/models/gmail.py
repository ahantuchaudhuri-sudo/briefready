from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class GmailProfile(BaseModel):
    email: str


class GmailDraftRequest(BaseModel):
    to: Optional[EmailStr] = None
    subject: str = Field(min_length=1, max_length=300)
    body: str = Field(min_length=1, max_length=50000)


class GmailDraftResponse(BaseModel):
    draft_id: str
    url: str
