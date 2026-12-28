from typing import List, Optional

from pydantic import BaseModel, Field

from models.export import ExportBrief


class NotionParent(BaseModel):
    id: str
    title: str


class NotionParentsResponse(BaseModel):
    parents: List[NotionParent]


class NotionExportRequest(BaseModel):
    parent_id: str = Field(min_length=8)
    brief: ExportBrief


class NotionExportResponse(BaseModel):
    url: str
    page_id: str


class NotionBoardSaveRequest(BaseModel):
    parent_id: str = Field(min_length=8)
    row_id: Optional[str] = None
    brief: ExportBrief


class NotionBoardSaveResponse(BaseModel):
    row_id: str
    url: str
    database_id: str
    database_url: str
    created: bool
