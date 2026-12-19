"""Serve the production bundle and API on the same origin."""

from pathlib import Path
from fastapi.responses import FileResponse
from fastapi import HTTPException
from app.main import app

dist = Path(__file__).resolve().parents[1] / "dist"
# Keep the standalone API root in app.main, but let the combined server serve the website.
app.router.routes[:]=[r for r in app.routes if r.path!="/"]


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    if path.startswith("api/"):
        raise HTTPException(404)
    f = (dist / path).resolve()
    if f.is_relative_to(dist) and f.is_file():
        return FileResponse(f)
    return FileResponse(dist / "index.html")
