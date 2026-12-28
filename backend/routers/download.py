"""Streams the project source as a zip, ready to push to a GitHub repo."""

import io
import zipfile
from pathlib import Path

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

router = APIRouter()

ROOT = Path(__file__).resolve().parents[2]  # /app
EXCLUDED_DIRS = {
    "node_modules", ".git", "__pycache__", ".venv", "venv", "dist", "build", ".emergent",
    "test_reports", ".screenshots", "test-results", "playwright-report", ".pytest_cache",
    "memory", ".cache", ".yarn", ".vite",
}
EXCLUDED_FILES = {".env", ".DS_Store"}
ENV_EXAMPLES = {
    "backend/.env.example": (
        'MONGO_URL="mongodb://localhost:27017"\nDB_NAME="briefready"\nCORS_ORIGINS="*"\n'
        "# Optional: only needed for the AI assist button and Notion export\nEMERGENT_LLM_KEY=\n"
        "# Optional: Emergent connector ids for Notion / Gmail / Google Calendar\n"
        "NOTION_CONNECTION_ID=\nGMAIL_CONNECTION_ID=\nGOOGLE_CALENDAR_CONNECTION_ID=\n"
    ),
}
GITIGNORE = "node_modules/\n__pycache__/\n.env\ndist/\n.venv/\n*.pyc\n"


def build_zip() -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for path in sorted(ROOT.rglob("*")):
            rel = path.relative_to(ROOT)
            if any(part in EXCLUDED_DIRS for part in rel.parts):
                continue
            if not path.is_file() or path.name in EXCLUDED_FILES or path.suffix in {".pyc", ".swp"}:
                continue
            zf.write(path, f"briefready/{rel.as_posix()}")
        for name, content in ENV_EXAMPLES.items():
            zf.writestr(f"briefready/{name}", content)
        if not (ROOT / ".gitignore").exists():
            zf.writestr("briefready/.gitignore", GITIGNORE)
    return buf.getvalue()


@router.get("/download/source")
async def download_source():
    data = build_zip()
    return StreamingResponse(
        io.BytesIO(data),
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="briefready-source.zip"'},
    )
