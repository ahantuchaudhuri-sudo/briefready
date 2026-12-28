"""Create the downloadable source archive from project files."""
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parents[1]
output = root / "frontend/public/briefready-source.zip"
excluded = {".git", "node_modules", ".vercel", "__pycache__", ".venv", "dist",
            ".pytest_cache", ".cache", ".emergent", "work", ".next"}
with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
    for path in sorted(root.rglob("*")):
        relative = path.relative_to(root)
        if not path.is_file() or path == output or any(part in excluded for part in relative.parts):
            continue
        if path.name.startswith(".env") and path.name != ".env.example":
            continue
        if path.suffix in {".pyc", ".tsbuildinfo"}:
            continue
        archive.write(path, "briefready/" + relative.as_posix())
