"""DevDock Platform API.

A small internal-developer-platform backend:
- GET  /health                 -> liveness probe (no auth)
- GET  /api/v1/services        -> service catalog
- GET  /api/v1/templates       -> list golden-path templates
- GET  /api/v1/templates/{id}  -> full template payload (files + contents)

All /api/v1 routes require an X-API-Key header.
"""

import json
import os
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

API_KEY = os.environ.get("DEVDOCK_API_KEY", "dev-local-key")
DATA_DIR = Path(__file__).parent / "data"

app = FastAPI(
    title="DevDock Platform API",
    version="0.1.0",
    description="Backend for the DevDock VS Code extension: service catalog + golden-path scaffolding.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET"],
    allow_headers=["*"],
)


def require_api_key(x_api_key: str = Header(default="")) -> None:
    """Simple shared-secret auth. In production this would be OAuth2/OIDC via the org IdP."""
    if x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="Invalid or missing API key")


def load_json(name: str):
    path = DATA_DIR / name
    with path.open() as f:
        return json.load(f)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/v1/services", dependencies=[Depends(require_api_key)])
def list_services():
    """Return the internal service catalog."""
    return {"services": load_json("services.json")}


@app.get("/api/v1/templates", dependencies=[Depends(require_api_key)])
def list_templates():
    """Return available golden-path templates (metadata only)."""
    templates = load_json("templates.json")
    return {
        "templates": [
            {"id": t["id"], "name": t["name"], "description": t["description"]}
            for t in templates
        ]
    }


@app.get("/api/v1/templates/{template_id}", dependencies=[Depends(require_api_key)])
def get_template(template_id: str):
    """Return a full template: list of files with relative paths and contents."""
    templates = load_json("templates.json")
    for t in templates:
        if t["id"] == template_id:
            return t
    raise HTTPException(status_code=404, detail=f"Template '{template_id}' not found")
