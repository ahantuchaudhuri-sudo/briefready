"""Vercel ASGI entry point for the BriefReady API."""
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlencode

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from server import app

@app.middleware("http")
async def restore_api_path(request, call_next):
    # Vercel routes all API URLs to this function. Restore the original route
    # before FastAPI selects a handler.
    route = request.query_params.get("_brief_route")
    if route is not None:
        request.scope["path"] = "/api/" + route
        request.scope["raw_path"] = request.scope["path"].encode()
        query = parse_qs(request.scope["query_string"].decode(), keep_blank_values=True)
        query.pop("_brief_route", None)
        request.scope["query_string"] = urlencode(query, doseq=True).encode()
    return await call_next(request)
